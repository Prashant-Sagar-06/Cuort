from typing import TypedDict, Optional, List, Dict, Any

class TicketWorkflowState(TypedDict, total=False):
    # Initial ticket inputs
    ticket_id: str
    subject: str
    description: str

    # Agent 1: Complaint Intake outputs
    cleaned_complaint: Optional[str]
    summary: Optional[str]
    extracted_entities: Optional[Dict[str, Any]]

    # Agent 2: Classification & Priority outputs
    category: Optional[str]
    sentiment: Optional[str]
    priority: Optional[str]
    confidence: Optional[float]
    is_fully_grounded: Optional[bool]
    is_critical: Optional[bool]
    is_sensitive: Optional[bool]

    # Escalation & routing flags
    requires_escalation: Optional[bool]
    escalation_reason: Optional[str]

    # Agent 4: Response Generator
    suggested_reply: Optional[str]
    response_confidence: Optional[float]
    knowledge_references: Optional[List[Dict[str, Any]]]

    # Agent 5: Escalation Manager outputs
    decision: Optional[str]
    target_team: Optional[str]
    recommended_action: Optional[str]
    is_safe_to_send: Optional[bool]
    needs_human_approval: Optional[bool]

    # Execution telemetry & audit trail
    agent_logs: List[Dict[str, Any]]
    errors: List[str]
