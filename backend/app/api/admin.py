from typing import Dict, Any, List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import func

from backend.app.database import get_db
from backend.app.models.user import User, UserRole
from backend.app.models.ticket import Ticket, TicketStatus, TicketPriority
from backend.app.models.agent_run import AgentRun
from backend.app.models.knowledge import KnowledgeDocument
from backend.app.schemas.user import UserResponse, StaffCreate
from backend.app.security.passwords import hash_password
from backend.app.security.deps import require_role

router = APIRouter()

@router.get("/users", response_model=List[UserResponse])
def get_users(
    role: Optional[UserRole] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ADMIN]))
):
    """
    List registered users. Supports optional filtering by role.
    Only accessible by administrators.
    """
    query = db.query(User).order_by(User.created_at.desc())
    if role:
        query = query.filter(User.role == role)
    return query.all()

@router.post("/users", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def create_staff_user(
    staff_in: StaffCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ADMIN]))
):
    """
    Allows business owners/admins to onboard support agents and co-admins.
    """
    if staff_in.role not in [UserRole.SUPPORT_AGENT, UserRole.ADMIN]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Staff role must be either 'support_agent' or 'admin'"
        )

    existing_user = db.query(User).filter(User.email == staff_in.email).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A user with this email address already exists"
        )

    new_staff = User(
        email=staff_in.email,
        full_name=staff_in.full_name,
        hashed_password=hash_password(staff_in.password),
        role=staff_in.role,
        is_active=True
    )
    db.add(new_staff)
    db.commit()
    db.refresh(new_staff)
    return new_staff

@router.get("/analytics")
def get_admin_analytics(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SUPPORT_AGENT]))
) -> Dict[str, Any]:
    """
    Administrative analytics dashboard:
    Ticket volumes, resolution rates, escalation breakdown, and AI telemetry.
    """
    total_tickets = db.query(func.count(Ticket.id)).scalar() or 0
    open_tickets = db.query(func.count(Ticket.id)).filter(Ticket.status == TicketStatus.OPEN).scalar() or 0
    in_progress = db.query(func.count(Ticket.id)).filter(Ticket.status == TicketStatus.IN_PROGRESS).scalar() or 0
    escalated = db.query(func.count(Ticket.id)).filter(Ticket.status == TicketStatus.ESCALATED).scalar() or 0
    waiting_customer = db.query(func.count(Ticket.id)).filter(Ticket.status == TicketStatus.WAITING_CUSTOMER).scalar() or 0
    resolved = db.query(func.count(Ticket.id)).filter(Ticket.status.in_([TicketStatus.RESOLVED, TicketStatus.CLOSED])).scalar() or 0
    needs_approval = db.query(func.count(Ticket.id)).filter(Ticket.needs_human_approval == True).scalar() or 0

    # Category breakdown
    cat_rows = db.query(Ticket.category, func.count(Ticket.id)).group_by(Ticket.category).all()
    categories = {cat: count for cat, count in cat_rows if cat}

    # Priority breakdown
    pri_rows = db.query(Ticket.priority, func.count(Ticket.id)).group_by(Ticket.priority).all()
    priorities = {p.value if hasattr(p, "value") else str(p): count for p, count in pri_rows if p}

    # Total AI Agent Runs
    total_agent_runs = db.query(func.count(AgentRun.id)).scalar() or 0
    total_knowledge_docs = db.query(func.count(KnowledgeDocument.id)).scalar() or 0

    return {
        "overview": {
            "total_tickets": total_tickets,
            "open_tickets": open_tickets,
            "in_progress": in_progress,
            "escalated": escalated,
            "waiting_customer": waiting_customer,
            "resolved": resolved,
            "needs_human_approval": needs_approval,
            "total_knowledge_documents": total_knowledge_docs,
            "total_agent_runs": total_agent_runs
        },
        "breakdown": {
            "by_category": categories,
            "by_priority": priorities
        }
    }
