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
    MessageSenderType
)
from backend.app.models.agent_run import AgentRun

logger = logging.getLogger(__name__)

def intake_node(state: TicketWorkflowState) -> Dict[str, Any]:
    """LangGraph node: Executes Agent 1 (Intake)."""
    subject = state.get("subject", "")
    description = state.get("description", "")

    agent_res = run_intake_agent(subject, description)
    data = agent_res.get("data", {})

    log = {
        "agent_name": "agent_1_intake",
        "input": {"subject": subject, "description": description},
        "output": data,
        "status": agent_res.get("status", "success"),
        "execution_time_ms": agent_res.get("execution_time_ms", 0)
    }
    logs = list(state.get("agent_logs", []))
    logs.append(log)

    return {
        "cleaned_complaint": data.get("cleaned_complaint"),
        "summary": data.get("summary"),
        "extracted_entities": data.get("extracted_entities"),
        "agent_logs": logs
    }

def classification_node(state: TicketWorkflowState) -> Dict[str, Any]:
    """LangGraph node: Executes Agent 2 (Classification & Priority)."""
    cleaned = state.get("cleaned_complaint", "")
    summary = state.get("summary", "")
    entities = state.get("extracted_entities", {})

    agent_res = run_classification_agent(cleaned, summary, entities)
    data = agent_res.get("data", {})

    log = {
        "agent_name": "agent_2_classification",
        "input": {"cleaned_complaint": cleaned, "summary": summary, "entities": entities},
        "output": data,
        "status": agent_res.get("status", "success"),
        "execution_time_ms": agent_res.get("execution_time_ms", 0)
    }
    logs = list(state.get("agent_logs", []))
    logs.append(log)

    return {
        "category": data.get("category"),
        "priority": data.get("priority"),
        "sentiment": data.get("sentiment"),
        "confidence": data.get("confidence"),
        "is_critical": data.get("is_critical"),
        "is_sensitive": data.get("is_sensitive"),
        "agent_logs": logs
    }

def knowledge_retriever_node(state: TicketWorkflowState) -> Dict[str, Any]:
    """LangGraph node: Executes Agent 3 (Knowledge Retriever)."""
    subject = state.get("subject", "")
    summary = state.get("summary", "")
    category = state.get("category", "General")

    with SessionLocal() as db:
        agent_res = run_knowledge_agent(
            subject=subject,
            summary=summary,
            category=category,
            db=db,
            top_k=settings.KNOWLEDGE_SEARCH_TOP_K,
            min_similarity=settings.KNOWLEDGE_SEARCH_MIN_SIMILARITY
        )

    data = agent_res.get("data", {})
    passages = data.get("passages", [])
    has_evidence = data.get("has_relevant_evidence", False)

    log = {
        "agent_name": "agent_3_knowledge_retriever",
        "input": {"subject": subject, "summary": summary, "category": category},
        "output": {"total_matches": len(passages), "has_relevant_evidence": has_evidence},
        "status": agent_res.get("status", "success"),
        "execution_time_ms": agent_res.get("execution_time_ms", 0)
    }
    logs = list(state.get("agent_logs", []))
    logs.append(log)

    return {
        "knowledge_references": passages,
        "agent_logs": logs
    }

def response_generator_node(state: TicketWorkflowState) -> Dict[str, Any]:
    """LangGraph node: Executes Agent 4 (Response Generator)."""
    passages = state.get("knowledge_references", [])
    if not passages:
        # Log the early return case for debugging and audit trail
        logger.warning(
            "Response generator early return: no knowledge passages found for ticket "
            f"{state.get('ticket_id', 'unknown')}"
        )
        return {
            "suggested_reply": None,
            "response_confidence": 0.0,
            "is_fully_grounded": False,
            "agent_logs": [{
                "agent_name": "agent_4_response_generator",
                "input": {"passages_count": 0},
                "output": {"reason": "no_passages_found"},
                "status": "completed_early",
                "execution_time_ms": 1
            }]
        }

    agent_res = run_response_agent(
        customer_name=state.get("customer_name", "Valued Customer"),
        subject=state.get("subject", ""),
        cleaned_complaint=state.get("cleaned_complaint", ""),
        summary=state.get("summary", ""),
        passages=passages
    )
    data = agent_res.get("data", {})
    suggested_reply = data.get("suggested_reply", "")
    resp_confidence = float(data.get("confidence", 0.85))

    log = {
        "agent_name": "agent_4_response_generator",
        "input": {"passages_used": len(passages)},
        "output": {
            "suggested_reply": suggested_reply,
            "citations": data.get("citations", []),
            "confidence": resp_confidence
        },
        "status": agent_res.get("status", "success"),
        "execution_time_ms": agent_res.get("execution_time_ms", 0)
    }
    logs = list(state.get("agent_logs", []))
    logs.append(log)

    return {
        "suggested_reply": suggested_reply,
        "response_confidence": resp_confidence,
        "is_fully_grounded": data.get("is_fully_grounded") is True,
        "agent_logs": logs
    }

def escalation_manager_node(state: TicketWorkflowState) -> Dict[str, Any]:
    """
    LangGraph node: Executes Agent 5 (Escalation Manager).
    Applies comprehensive safety checks, confidence thresholding, and team routing.
    """
    priority = state.get("priority", "medium")
    category = state.get("category", "General")
    sentiment = state.get("sentiment", "Neutral")
    is_critical = state.get("is_critical", False)
    is_sensitive = state.get("is_sensitive", False)
    passages = state.get("knowledge_references", [])
    has_evidence = len(passages) > 0
    suggested_reply = state.get("suggested_reply")
    confidence = state.get("response_confidence", 0.0)
    classification_confidence = state.get("confidence", 0.0)
    entities = state.get("extracted_entities", {})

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
        is_fully_grounded=state.get("is_fully_grounded", False) is True,
        classification_confidence=classification_confidence,
        customer_message=f"{state.get('subject', '')}\n{state.get('description', '')}"
    )
    data = agent_res.get("data", {})

    log = {
        "agent_name": "agent_5_escalation_manager",
        "input": {
            "priority": priority,
            "category": category,
            "sentiment": sentiment,
            "has_evidence": has_evidence,
            "confidence": confidence
        },
        "output": data,
        "status": agent_res.get("status", "success"),
        "execution_time_ms": agent_res.get("execution_time_ms", 0)
    }
    logs = list(state.get("agent_logs", []))
    logs.append(log)

    return {
        "decision": data.get("decision"),
        "requires_escalation": data.get("requires_escalation"),
        "target_team": data.get("target_team"),
        "escalation_reason": data.get("reason"),
        "recommended_action": data.get("recommended_action"),
        "agent_logs": logs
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
        "agent_logs": [],
        "errors": []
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
            execution_time_ms=log["execution_time_ms"]
        )
        db.add(run)

    # Update Ticket entity with AI insights
    if final_state.get("summary"):
        ticket.summary = final_state["summary"]
    if final_state.get("category"):
        ticket.category = final_state["category"]
    if final_state.get("sentiment"):
        ticket.sentiment = final_state["sentiment"]
    if final_state.get("priority"):
        p_val = final_state["priority"].lower()
        if p_val in [p.value for p in TicketPriority]:
            ticket.priority = TicketPriority(p_val)
    if final_state.get("target_team"):
        ticket.target_team = final_state["target_team"]
    if final_state.get("escalation_reason"):
        ticket.escalation_reason = final_state["escalation_reason"]

    decision = final_state.get("decision", "human_review") or "human_review"
    suggested_reply = final_state.get("suggested_reply")

    # Routing actions based on Agent 5 decision
    if decision == "urgent_escalation":
        ticket.status = TicketStatus.ESCALATED
        ticket.needs_human_approval = True
        ticket.suggested_reply = suggested_reply
        # Add high-priority alert note
        alert = (
            f"URGENT ESCALATION to [{final_state.get('target_team')}]: "
            f"Reason: {final_state.get('escalation_reason')}. "
            f"Action Required: {final_state.get('recommended_action')}"
        )
        note = TicketMessage(
            ticket_id=ticket.id,
            sender_id=None,
            sender_type=MessageSenderType.SYSTEM,
            message=alert,
            is_internal_note=True
        )
        db.add(note)
    elif decision == "auto_send":
        # Auto-send: high confidence, fully grounded, non-sensitive response
        ticket.status = TicketStatus.RESOLVED
        ticket.needs_human_approval = False
        ticket.suggested_reply = suggested_reply
        # Add auto-send confirmation note
        recommended_action = final_state.get("recommended_action", "")
        auto_note = TicketMessage(
            ticket_id=ticket.id,
            sender_id=None,
            sender_type=MessageSenderType.AI,
            message=f"Auto-sended response (decision: {decision})" +
                    (f" Action: {recommended_action}" if recommended_action else ""),
            is_internal_note=True
        )
        db.add(auto_note)
    else:
        # human_review or any other fallback
        decision = "human_review"
        ticket.status = TicketStatus.IN_PROGRESS
        ticket.needs_human_approval = True
        ticket.suggested_reply = suggested_reply
        # Add internal guidance note for the support agent
        guidance = (
            f"Agent 5 Handoff [{final_state.get('target_team')}]: "
            f"Reason: {final_state.get('escalation_reason')}. "
            f"Recommended Action: {final_state.get('recommended_action')}"
        )
        note = TicketMessage(
            ticket_id=ticket.id,
            sender_id=None,
            sender_type=MessageSenderType.SYSTEM,
            message=guidance,
            is_internal_note=True
        )
        db.add(note)

    db.commit()
    db.refresh(ticket)
    return final_state