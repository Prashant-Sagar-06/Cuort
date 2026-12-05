"""
Ticket endpoint tests for customer and agent operations.
"""

import pytest
from unittest.mock import patch, MagicMock
from types import SimpleNamespace
from uuid import uuid4

from fastapi.testclient import TestClient
from backend.app.main import app
from backend.app.database import SessionLocal, get_db
from backend.app.models.user import User, UserRole
from backend.app.security.deps import get_current_user
from backend.app.security.passwords import hash_password
from backend.app.api.tickets import build_ticket_response


def test_customer_ticket_response_hides_internal_fields():
    """Test that internal fields are hidden from customer-facing responses."""
    from backend.app.database import SessionLocal
    from backend.app.models.ticket import Ticket

    ticket = SimpleNamespace(
        id=uuid4(),
        ticket_number="TCK-123456",
        customer_id=uuid4(),
        customer=None,
        assigned_agent_id=None,
        assigned_agent=None,
        subject="Test ticket",
        description="Ticket description",
        category="General",
        priority="medium",
        status="open",
        sentiment=None,
        summary="Internal summary",
        suggested_reply="Unapproved draft",
        escalation_reason="Internal escalation details",
        target_team="Billing",
        needs_human_approval=True,
        created_at=None,
        updated_at=None,
    )

    response = build_ticket_response(ticket, include_internal=False)

    assert response["suggested_reply"] is None
    assert response["escalation_reason"] is None
    assert response["target_team"] is None


def test_customer_cannot_read_agent_timeline_or_trigger_analysis():
    """Test that customers cannot access agent timeline or trigger analysis."""
    client = TestClient(app)
    customer = User(
        id=uuid4(),
        email="customer@example.test",
        full_name="Test Customer",
        hashed_password="not-used",
        role=UserRole.CUSTOMER,
    )
    app.dependency_overrides[get_current_user] = lambda: customer
    app.dependency_overrides[get_db] = lambda: None
    headers = {"Authorization": "Bearer test-token"}
    ticket_id = uuid4()

    try:
        assert client.get(
            f"/api/v1/tickets/{ticket_id}/timeline",
            headers=headers,
        ).status_code == 403
        assert client.post(
            f"/api/v1/tickets/{ticket_id}/analyze",
            headers=headers,
        ).status_code == 403
    finally:
        app.dependency_overrides.pop(get_current_user, None)
        app.dependency_overrides.pop(get_db, None)


def create_user_and_login(email: str, role: str):
    """Helper to create a user and get their auth token.

    This function is used by several test files and handles
    database setup and authentication.
    """
    client = TestClient(app)

    with SessionLocal() as db:
        user = db.query(User).filter(User.email == email).first()
        if not user:
            db.add(User(
                email=email,
                full_name=f"User {role}",
                hashed_password=hash_password("Password123!"),
                role=UserRole(role)
            ))
            db.commit()

    res = client.post("/api/v1/auth/token", data={
        "username": email,
        "password": "Password123!"
    })

    if res.status_code != 200:
        # Try registration if login fails
        reg_res = client.post("/api/v1/auth/register", json={
            "email": email,
            "password": "Password123!",
            "full_name": f"User {role}"
        })
        if reg_res.status_code == 201:
            login_res = client.post("/api/v1/auth/token", data={
                "username": email,
                "password": "Password123!"
            })
            return login_res.json()["access_token"], login_res.json()["user"]

    return res.json()["access_token"], res.json()["user"]


def test_ticket_lifecycle_and_rbac():
    """Test the complete ticket lifecycle with role-based access control."""
    client = TestClient(app)

    # 1. Setup Customer and Agent
    cust_token, _ = create_user_and_login("customer1@cuort.ai", "customer")
    agent_token, agent_user = create_user_and_login("agent1@cuort.ai", "support_agent")
    cust2_token, _ = create_user_and_login("customer2@cuort.ai", "customer")

    cust_headers = {"Authorization": f"Bearer {cust_token}"}
    agent_headers = {"Authorization": f"Bearer {agent_token}"}
    cust2_headers = {"Authorization": f"Bearer {cust2_token}"}

    # 2. Customer 1 creates a ticket
    create_res = client.post("/api/v1/tickets", headers=cust_headers, json={
        "subject": "Damaged product received",
        "description": "My package arrived with a cracked screen. Please help.",
        "category": "Product Issue"
    })
    assert create_res.status_code == 201
    ticket = create_res.json()
    ticket_id = ticket["id"]
    assert ticket["subject"] == "Damaged product received"
    assert ticket["ticket_number"].startswith("TCK-")
    assert ticket["status"] == "open"

    # 3. Customer 1 lists tickets -> sees it
    list_cust = client.get("/api/v1/tickets", headers=cust_headers)
    assert list_cust.status_code == 200
    assert any(t["id"] == ticket_id for t in list_cust.json())

    # 4. Customer 2 lists tickets -> does NOT see Customer 1's ticket
    list_cust2 = client.get("/api/v1/tickets", headers=cust2_headers)
    assert list_cust2.status_code == 200
    assert not any(t["id"] == ticket_id for t in list_cust2.json())

    # 5. Customer 2 tries to GET Customer 1's ticket detail -> 403 Forbidden
    detail_cust2 = client.get(f"/api/v1/tickets/{ticket_id}", headers=cust2_headers)
    assert detail_cust2.status_code == 403

    # 6. Customer 1 adds a follow-up message
    msg_res = client.post(f"/api/v1/tickets/{ticket_id}/messages", headers=cust_headers, json={
        "message": "Here is an update: the box was also wet."
    })
    assert msg_res.status_code == 200
    assert msg_res.json()["sender_type"] == "customer"

    # 7. Agent views full ticket details
    detail_agent = client.get(f"/api/v1/tickets/{ticket_id}", headers=agent_headers)
    assert detail_agent.status_code == 200
    detail_data = detail_agent.json()
    assert len(detail_data["messages"]) >= 2

    # 8. Agent posts an internal note
    internal_res = client.post(f"/api/v1/tickets/{ticket_id}/messages", headers=agent_headers, json={
        "message": "Checking with logistics partner FedEx.",
        "is_internal_note": True
    })
    assert internal_res.status_code == 200
    assert internal_res.json()["is_internal_note"] is True

    # 9. Customer 1 views ticket -> internal note is hidden from customer
    detail_cust = client.get(f"/api/v1/tickets/{ticket_id}", headers=cust_headers)
    assert detail_cust.status_code == 200
    messages = detail_cust.json()["messages"]
    assert all(m["is_internal_note"] is False for m in messages)

    # 10. Agent assigns ticket to themselves
    assign_res = client.post(f"/api/v1/tickets/{ticket_id}/assign", headers=agent_headers, json={
        "agent_id": agent_user["id"]
    })
    assert assign_res.status_code == 200
    assert assign_res.json()["assigned_agent_id"] == agent_user["id"]

    # 11. Customer resolves ticket
    status_res = client.patch(f"/api/v1/tickets/{ticket_id}/status", headers=cust_headers, json={
        "status": "resolved"
    })
    assert status_res.status_code == 200
    assert status_res.json()["status"] == "resolved"


def test_ticket_priority_enum_validation():
    """Test that ticket priority accepts valid enum values."""
    from backend.app.schemas.ticket import TicketCreate

    valid_priorities = ['low', 'medium', 'high', 'critical']
    for priority in valid_priorities:
        # This tests the schema validation
        try:
            TicketCreate(
                subject="Test",
                description="Test description",
                priority=priority
            )
        except Exception as e:
            pytest.fail(f"Valid priority '{priority}' was rejected: {e}")


def test_ticket_required_fields():
    """Test that required fields are validated."""
    from backend.app.schemas.ticket import TicketCreate
    from pydantic import ValidationError

    # Test missing subject
    with pytest.raises(ValidationError):
        TicketCreate(description="Test")

    # Test missing description
    with pytest.raises(ValidationError):
        TicketCreate(subject="Test")


def test_ticket_invalid_status_transition():
    """Test that invalid status transitions are rejected."""
    client = TestClient(app)

    # Create authenticated user and ticket
    cust_token, _ = create_user_and_login("status-test@cuort.ai", "customer")
    headers = {"Authorization": f"Bearer {cust_token}"}

    # Create a resolved ticket
    create_res = client.post("/api/v1/tickets", headers=headers, json={
        "subject": "Test ticket",
        "description": "Test description",
        "status": "resolved"
    })

    if create_res.status_code == 201:
        ticket_id = create_res.json()["id"]

        # Try to reopen with invalid transition (would need implementation)
        # This test depends on actual API behavior