import uuid
from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field, ConfigDict, validator
from backend.app.models.ticket import TicketPriority, TicketStatus, MessageSenderType

# Allowed target teams for ticket escalation
ALLOWED_ESCALATION_TEAMS = [
    "Tier 2 Escalations / Senior Support",
    "Billing & Financial Operations",
    "Security & Identity Support",
    "Customer Support Tier 1",
]

class TicketCreate(BaseModel):
    subject: str = Field(..., min_length=3, max_length=255)
    description: str = Field(..., min_length=10, max_length=10000)
    category: Optional[str] = Field(default="General", max_length=100)

    @validator("subject")
    def sanitize_subject(cls, v):
        if v:
            return v.replace("\n", " ").replace("\r", " ").strip()[:255]
        return v

    @validator("description")
    def sanitize_description(cls, v):
        if v:
            return v.replace("\n", " ").replace("\r", " ").strip()[:10000]
        return v

    @validator("category")
    def normalize_category(cls, v):
        if v:
            return v.replace("\n", " ").replace("\r", " ").strip()[:100]
        return "General"

class TicketStatusUpdate(BaseModel):
    status: TicketStatus

class TicketAssignRequest(BaseModel):
    agent_id: uuid.UUID

class TicketMessageCreate(BaseModel):
    message: str = Field(..., min_length=1, max_length=10000)
    is_internal_note: bool = False

class TicketMessageResponse(BaseModel):
    id: uuid.UUID
    ticket_id: uuid.UUID
    sender_id: Optional[uuid.UUID] = None
    sender_name: Optional[str] = None
    sender_type: MessageSenderType
    message: str
    is_internal_note: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class TicketApproveRequest(BaseModel):
    edited_message: Optional[str] = Field(None, min_length=1, max_length=10000)

    @validator("edited_message")
    def sanitize_edited_message(cls, v):
        if v:
            return v.replace("\n", " ").replace("\r", " ").strip()[:10000]
        return v

class TicketEscalateRequest(BaseModel):
    reason: str = Field(..., min_length=5, max_length=500)
    target_team: Optional[str] = Field(default="Customer Support Tier 1")

    @validator("target_team")
    def validate_target_team(cls, v):
        if v and v not in ALLOWED_ESCALATION_TEAMS:
            raise ValueError(f"target_team must be one of: {ALLOWED_ESCALATION_TEAMS}")
        return v or "Customer Support Tier 1"

    model_config = ConfigDict(extra="forbid")

class TicketResponse(BaseModel):
    id: uuid.UUID
    ticket_number: str
    customer_id: uuid.UUID
    customer_name: Optional[str] = None
    customer_email: Optional[str] = None
    assigned_agent_id: Optional[uuid.UUID] = None
    assigned_agent_name: Optional[str] = None
    subject: str
    description: str
    category: str
    priority: TicketPriority
    status: TicketStatus
    sentiment: Optional[str] = None
    summary: Optional[str] = None
    suggested_reply: Optional[str] = None
    escalation_reason: Optional[str] = None
    target_team: Optional[str] = "General Support"
    needs_human_approval: bool = False
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)

class TicketDetailResponse(TicketResponse):
    messages: List[TicketMessageResponse] = []

class AgentRunResponse(BaseModel):
    id: uuid.UUID
    agent_name: str
    input_data: Optional[Dict[str, Any]] = None
    output_data: Optional[Dict[str, Any]] = None
    status: str
    execution_time_ms: int
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class TicketTimelineResponse(BaseModel):
    ticket_id: uuid.UUID
    ticket_number: str
    agent_runs: List[AgentRunResponse] = []
    messages: List[TicketMessageResponse] = []
