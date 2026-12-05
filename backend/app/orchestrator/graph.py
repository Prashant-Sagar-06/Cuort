import uuid
import logging
from typing import Dict, Any
from sqlalchemy.orm import Session
from langgraph.graph import StateGraph, START, END

from backend.app.config import settings
from backend.app.database import SessionLocal
from backend.app.orchestrator.state import TicketWorkflowState
from backend.app.agents.intake_agent import run_intake_agent
from backend.app.agents.classification_agent import run_classification_agent
from backend.app.agents.knowledge_agent import run_knowledge_agent
from backend.app.agents.response_agent import run_response_agent
from backend.app.agents.escalation_agent import run_escalation_agent
from backend.app.models.ticket import (
    Ticket,
    TicketMessage,
    TicketPriority,
    TicketStatus,
    MessageSenderType,
)
from backend.app.models.agent_run import AgentRun

logger = logging.getLogger(__name__)


def _record_step_result(
    state: TicketWorkflowState,
    agent_name: str,
    input_data: Dict[str, Any],
    output_data: Dict[str, Any],
    agent_res: Dict[str, Any],
) -> tuple[list[Dict[str, Any]], list[str]]:
    """Append an agent execution log and any error message without overwriting prior steps."""
    status = agent_res.get("status", "success")
    if status not in {"success", "failed"}:
        status = "success"

    logs = list(state.get("agent_logs") or [])
    logs.append({
        "agent_name": agent_name,
        "input": input_data,
        "output": output_data,
        "status": status,
        "execution_time_ms": int(agent_res.get("execution_time_ms") or 0),
    })

    errors = list(state.get("errors") or [])
    if status == "failed" and agent_res.get("error"):
        errors.append(f"{agent_name}: {agent_res['error']}")

    return logs, errors


def intake_node(state: TicketWorkflowState) -> Dict[str, Any]:
    """LangGraph node: Executes Agent 1 (Intake)."""
    subject = state.get("subject") or ""
    description = state.get("description") or ""

    agent_res = run_intake_agent(subject, description)
    data = agent_res.get("data") or {}
    logs, errors = _record_step_result(
        state,
        "agent_1_intake",
        {"subject": subject, "description": description},
        data,
        agent_res,
    )

    return {
        "cleaned_complaint": data.get("cleaned_complaint"),
        "summary": data.get("summary"),
        "extracted_entities": data.get("extracted_entities") or {},
        "prompt_injection_detected": bool(data.get("prompt_injection_detected")),
        "agent_logs": logs,
        "errors": errors,
    }


def classification_node(state: TicketWorkflowState) -> Dict[str, Any]:
    """LangGraph node: Executes Agent 2 (Classification & Priority)."""
    cleaned = state.get("cleaned_complaint") or ""
    summary = state.get("summary") or ""
    entities = state.get("extracted_entities") or {}

    agent_res = run_classification_agent(cleaned, summary, entities)
    data = agent_res.get("data") or {}
    logs, errors = _record_step_result(
        state,
        "agent_2_classification",
        {"cleaned_complaint": cleaned, "summary": summary, "entities": entities},
        data,
        agent_res,
    )

    return {
        "category": data.get("category"),
        "priority": data.get("priority"),
        "sentiment": data.get("sentiment"),
        "confidence": data.get("confidence"),
        "is_critical": bool(data.get("is_critical")),
        "is_sensitive": bool(data.get("is_sensitive")),
        "prompt_injection_detected": bool(
            state.get("prompt_injection_detected") or data.get("prompt_injection_detected")
        ),
        "agent_logs": logs,
        "errors": errors,
    }


def knowledge_retriever_node(state: TicketWorkflowState) -> Dict[str, Any]:
    """LangGraph node: Executes Agent 3 (Knowledge Retriever)."""
    subject = state.get("subject") or ""
    summary = state.get("summary") or ""
    category = state.get("category") or "General"

    with SessionLocal() as db:
        agent_res = run_knowledge_agent(
            subject=subject,
            summary=summary,
            category=category,
            db=db,
            top_k=settings.KNOWLEDGE_SEARCH_TOP_K,
            min_similarity=settings.KNOWLEDGE_SEARCH_MIN_SIMILARITY,
        )

    data = agent_res.get("data") or {}
    passages = data.get("passages") or []
    has_evidence = bool(data.get("has_relevant_evidence"))
    logs, errors = _record_step_result(
        state,
        "agent_3_knowledge_retriever",
        {"subject": subject, "summary": summary, "category": category},
        {"total_matches": len(passages), "has_relevant_evidence": has_evidence},
        agent_res,
    )

    return {
        "knowledge_references": passages,
        "agent_logs": logs,
        "errors": errors,
    }


def response_generator_node(state: TicketWorkflowState) -> Dict[str, Any]:
    """LangGraph node: Executes Agent 4 (Response Generator)."""
    passages = state.get("knowledge_references") or []
    if not passages:
        logger.warning(
            "Response generator early return: no knowledge passages found for ticket %s",
            state.get("ticket_id", "unknown"),
        )
        logs, errors = _record_step_result(
            state,
            "agent_4_response_generator",
            {"passages_count": 0},
            {"reason": "no_passages_found", "skipped_generation": True},
            {"status": "success", "execution_time_ms": 1},
        )
        return {
            "suggested_reply": None,
            "response_confidence": 0.0,
            "is_fully_grounded": False,
            "agent_logs": logs,
            "errors": errors,
        }

    agent_res = run_response_agent(
        customer_name=state.get("customer_name") or "Valued Customer",
        subject=state.get("subject") or "",
        cleaned_complaint=state.get("cleaned_complaint") or "",
        summary=state.get("summary") or "",
        passages=passages,
    )
    data = agent_res.get("data") or {}
    suggested_reply = data.get("suggested_reply") or ""
    raw_conf = data.get("confidence")
    resp_confidence = float(raw_conf) if isinstance(raw_conf, (int, float)) and not isinstance(raw_conf, bool) else 0.0

    logs, errors = _record_step_result(
        state,
        "agent_4_response_generator",
        {"passages_used": len(passages)},
        {
            "suggested_reply": suggested_reply,
            "citations": data.get("citations") or [],
            "confidence": resp_confidence,
            "is_fully_grounded": data.get("is_fully_grounded") is True,
        },
        agent_res,
    )

    return {
        "suggested_reply": suggested_reply,
        "response_confidence": resp_confidence,
        "is_fully_grounded": data.get("is_fully_grounded") is True,
        "agent_logs": logs,
        "errors": errors,
    }


def escalation_manager_node(state: TicketWorkflowState) -> Dict[str, Any]:
    """
    LangGraph node: Executes Agent 5 (Escalation Manager).
    Applies comprehensive safety checks, confidence thresholding, and team routing.
    """
    priority = state.get("priority") or "medium"
    category = state.get("category") or "General"
    sentiment = state.get("sentiment") or "Neutral"
    is_critical = bool(state.get("is_critical"))
    is_sensitive = bool(state.get("is_sensitive"))
    passages = state.get("knowledge_references") or []
    has_evidence = len(passages) > 0
    suggested_reply = state.get("suggested_reply")
    confidence = state.get("response_confidence") if state.get("response_confidence") is not None else 0.0
    classification_confidence = state.get("confidence") if state.get("confidence") is not None else 0.0
    entities = state.get("extracted_entities") or {}

    agent_res = run_escalation_agent(
        priority=priority,
        category=category,
        sentiment=sentiment,
        is_critical=is_critical,
        is_sensitive=is_sensitive,
        has_relevant_evidence=has_evidence,
        response_confidence=confidence,
        suggested_reply=suggested_reply,
        entities=entities,
        is_fully_grounded=state.get("is_fully_grounded") is True,
        classification_confidence=classification_confidence,
        customer_message=f"{state.get('subject') or ''}\n{state.get('description') or ''}",
        prompt_injection_detected=bool(state.get("prompt_injection_detected")),
    )
    data = agent_res.get("data") or {}
    logs, errors = _record_step_result(
        state,
        "agent_5_escalation_manager",
        {
            "priority": priority,
            "category": category,
            "sentiment": sentiment,
            "has_evidence": has_evidence,
            "confidence": confidence,
        },
        data,
        agent_res,
    )

    return {
        "decision": data.get("decision"),
        "requires_escalation": bool(data.get("requires_escalation")),
        "target_team": data.get("target_team"),
        "escalation_reason": data.get("reason"),
        "recommended_action": data.get("recommended_action"),
        "agent_logs": logs,
        "errors": errors,
    }


def build_ticket_graph():
    """Build and compile the complete 5-agent LangGraph workflow."""
    graph = StateGraph(TicketWorkflowState)

    graph.add_node("intake", intake_node)
    graph.add_node("classification", classification_node)
    graph.add_node("knowledge_retrieval", knowledge_retriever_node)
    graph.add_node("response_generator", response_generator_node)
    graph.add_node("escalation_manager", escalation_manager_node)

    graph.add_edge(START, "intake")
    graph.add_edge("intake", "classification")
    graph.add_edge("classification", "knowledge_retrieval")
    graph.add_edge("knowledge_retrieval", "response_generator")
    graph.add_edge("response_generator", "escalation_manager")
    graph.add_edge("escalation_manager", END)

    return graph.compile()


# Global compiled instance
ticket_orchestrator = build_ticket_graph()


def execute_ticket_workflow(ticket_id: uuid.UUID, db: Session) -> TicketWorkflowState:
    """
    Executes the full 5-Agent LangGraph pipeline for a ticket and persists
    all agent outputs, telemetry, routing, and status changes in PostgreSQL.
    """
    ticket = db.query(Ticket).filter(Ticket.id == ticket_id).first()
    if not ticket:
        raise ValueError(f"Ticket {ticket_id} not found")

    customer_name = ticket.customer.full_name if ticket.customer else "Valued Customer"

    initial_state: TicketWorkflowState = {
        "ticket_id": str(ticket.id),
        "customer_name": customer_name,
        "subject": ticket.subject,
        "description": ticket.description,
        "prompt_injection_detected": False,
        "agent_logs": [],
        "errors": [],
    }

    final_state = ticket_orchestrator.invoke(initial_state)

    # Persist all Agent Runs to PostgreSQL audit log
    for log in final_state.get("agent_logs", []):
        run = AgentRun(
            ticket_id=ticket.id,
            agent_name=log["agent_name"],
            input_data=log["input"],
            output_data=log["output"],
            status=log["status"],
            execution_time_ms=log["execution_time_ms"],
        )
        db.add(run)

    # Update Ticket entity with AI insights
    if final_state.get("summary"):
        ticket.summary = final_state["summary"]
    if final_state.get("category"):
        ticket.category = final_state["category"]
    if final_state.get("sentiment"):
        ticket.sentiment = final_state["sentiment"]
    if isinstance(final_state.get("priority"), str):
        p_val = final_state["priority"].lower()
        if p_val in [p.value for p in TicketPriority]:
            ticket.priority = TicketPriority(p_val)
    if final_state.get("target_team"):
        ticket.target_team = final_state["target_team"]
    if final_state.get("escalation_reason"):
        ticket.escalation_reason = final_state["escalation_reason"]

    decision = final_state.get("decision") or "human_review"
    suggested_reply = final_state.get("suggested_reply")

    # Routing actions based on Agent 5 decision
    if decision == "urgent_escalation":
        ticket.status = TicketStatus.ESCALATED
        ticket.needs_human_approval = True
        ticket.suggested_reply = suggested_reply
        alert = (
            f"URGENT ESCALATION to [{final_state.get('target_team')}]: "
            f"Reason: {final_state.get('escalation_reason')}. "
            f"Action Required: {final_state.get('recommended_action')}"
        )
        db.add(TicketMessage(
            ticket_id=ticket.id,
            sender_id=None,
            sender_type=MessageSenderType.SYSTEM,
            message=alert,
            is_internal_note=True,
        ))
    elif decision == "auto_send" and suggested_reply:
        ticket.status = TicketStatus.RESOLVED
        ticket.needs_human_approval = False
        ticket.suggested_reply = None
        db.add(TicketMessage(
            ticket_id=ticket.id,
            sender_id=None,
            sender_type=MessageSenderType.AI,
            message=suggested_reply,
            is_internal_note=False,
        ))
        recommended_action = final_state.get("recommended_action", "")
        db.add(TicketMessage(
            ticket_id=ticket.id,
            sender_id=None,
            sender_type=MessageSenderType.SYSTEM,
            message=f"Auto-sent grounded AI response (decision: {decision})."
            + (f" Action: {recommended_action}" if recommended_action else ""),
            is_internal_note=True,
        ))
    else:
        ticket.status = TicketStatus.IN_PROGRESS
        ticket.needs_human_approval = True
        ticket.suggested_reply = suggested_reply
        guidance = (
            f"Agent 5 Handoff [{final_state.get('target_team')}]: "
            f"Reason: {final_state.get('escalation_reason')}. "
            f"Recommended Action: {final_state.get('recommended_action')}"
        )
        db.add(TicketMessage(
            ticket_id=ticket.id,
            sender_id=None,
            sender_type=MessageSenderType.SYSTEM,
            message=guidance,
            is_internal_note=True,
        ))

    db.commit()
    db.refresh(ticket)
    return final_state
