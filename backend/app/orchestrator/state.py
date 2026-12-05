from typing import TypedDict, Optional, List, Dict, Any

class TicketWorkflowState(TypedDict, total=False):
    # Initial ticket inputs
    ticket_id: str
    subject: str
    description: str
    customer_name: str

    # Agent 1: Complaint Intake outputs
    cleaned_complaint: Optional[str]
    summary: Optional[str]
    extracted_entities: Optional[Dict[str, Any]]
    prompt_injection_detected: bool

    # Agent 2: Classification & Priority outputs
    category: Optional[str]
    sentiment: Optional[str]
    priority: Optional[str]
    confidence: Optional[float]
    is_critical: bool
    is_sensitive: bool

    # Agent 3: Knowledge Retriever outputs
    knowledge_references: Optional[List[Dict[str, Any]]]

    # Agent 4: Response Generator outputs
    suggested_reply: Optional[str]
    response_confidence: Optional[float]
    is_fully_grounded: bool

    # Agent 5: Escalation Manager outputs
    decision: Optional[str]
    target_team: Optional[str]
    recommended_action: Optional[str]
    requires_escalation: bool
    escalation_reason: Optional[str]
    needs_human_approval: bool

    # Execution telemetry & audit trail
    agent_logs: List[Dict[str, Any]]
    errors: List[str]