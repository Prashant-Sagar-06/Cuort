import pytest
from fastapi.testclient import TestClient
from backend.app.main import app
from backend.app.agents.escalation_agent import run_escalation_agent
from backend.app.agents.response_agent import has_verifiable_citations
from backend.tests.test_tickets import create_user_and_login

client = TestClient(app)

def test_escalation_agent_deterministic_rules():
    # 1. Critical Priority
    res_crit = run_escalation_agent(
        priority="critical",
        category="General",
        sentiment="Angry",
        is_critical=True,
        is_sensitive=False,
        has_relevant_evidence=True,
        response_confidence=0.9
    )
    assert res_crit["data"]["decision"] == "urgent_escalation"
    assert res_crit["data"]["requires_escalation"] is True
    assert res_crit["data"]["is_safe_to_send"] is False

    # 2. Refund / Financial Request
    res_refund = run_escalation_agent(
        priority="high",
        category="Billing & Refund",
        sentiment="Neutral",
        is_critical=False,
        is_sensitive=True,
        has_relevant_evidence=True,
        response_confidence=0.9,
        suggested_reply="We can refund $50."
    )
    assert res_refund["data"]["decision"] == "human_review"
    assert res_refund["data"]["is_safe_to_send"] is False
    assert "Billing" in res_refund["data"]["target_team"]

    # 3. Even safe, grounded, high-confidence drafts require human approval
    res_safe = run_escalation_agent(
        priority="low",
        category="General Inquiry",
        sentiment="Neutral",
        is_critical=False,
        is_sensitive=False,
        has_relevant_evidence=True,
        response_confidence=0.95,
        suggested_reply="Here are the hours of operation.",
        is_fully_grounded=True,
        classification_confidence=0.95
    )
    assert res_safe["data"]["decision"] == "human_review"
    assert res_safe["data"]["requires_escalation"] is True
    assert res_safe["data"]["is_safe_to_send"] is False

def test_escalation_requires_verified_grounding_and_classification():
    res_ungrounded = run_escalation_agent(
        priority="low",
        category="General Inquiry",
        sentiment="Neutral",
        is_critical=False,
        is_sensitive=False,
        has_relevant_evidence=True,
        response_confidence=0.95,
        suggested_reply="Here are the hours of operation.",
        is_fully_grounded=False,
        classification_confidence=0.95
    )
    assert res_ungrounded["data"]["decision"] == "human_review"
    assert res_ungrounded["data"]["is_safe_to_send"] is False

    res_low_classification = run_escalation_agent(
        priority="low",
        category="General Inquiry",
        sentiment="Neutral",
        is_critical=False,
        is_sensitive=False,
        has_relevant_evidence=True,
        response_confidence=0.95,
        suggested_reply="Here are the hours of operation.",
        is_fully_grounded=True,
        classification_confidence=0.5
    )
    assert res_low_classification["data"]["decision"] == "human_review"

def test_customer_text_can_force_human_review_even_if_classifier_misses_sensitivity():
    result = run_escalation_agent(
        priority="low",
        category="General Inquiry",
        sentiment="Neutral",
        is_critical=False,
        is_sensitive=False,
        has_relevant_evidence=True,
        response_confidence=0.95,
        suggested_reply="Your refund is being processed.",
        is_fully_grounded=True,
        classification_confidence=0.95,
        customer_message="I was charged twice and need a refund."
    )
    assert result["data"]["decision"] == "human_review"
    assert result["data"]["is_safe_to_send"] is False

def test_citations_must_match_retrieved_excerpt():
    passages = [{
        "document_title": "Return Policy",
        "content": "Customers may return items within 30 days of delivery.",
        "metadata_json": {"page": 2}
    }]
    valid_citation = [{
        "document_title": "Return Policy",
        "page": 2,
        "excerpt": "within 30 days"
    }]
    invalid_citation = [{
        "document_title": "Return Policy",
        "page": 2,
        "excerpt": "within 90 days"
    }]

    assert has_verifiable_citations(valid_citation, passages)
    assert not has_verifiable_citations(invalid_citation, passages)

def test_support_agent_approval_flow():
    agent_token, agent_user = create_user_and_login("agent_approver@cuort.ai", "support_agent")
    cust_token, _ = create_user_and_login("cust_approval@cuort.ai", "customer")

    # Customer creates a ticket
    create_res = client.post(
        "/api/v1/tickets",
        headers={"Authorization": f"Bearer {cust_token}"},
        json={"subject": "Inquiry needing approval", "description": "Please check my warranty."}
    )
    assert create_res.status_code == 201
    ticket_id = create_res.json()["id"]

    # Simulate AI leaving a draft suggested reply
    with client:
        from backend.app.database import SessionLocal
        from backend.app.models.ticket import Ticket
        import uuid
        with SessionLocal() as db:
            t = db.query(Ticket).filter(Ticket.id == uuid.UUID(ticket_id)).first()
            t.suggested_reply = "AI Draft: Your warranty is valid until Dec 2026."
            t.needs_human_approval = True
            db.commit()

    # Support Agent approves with edits
    approve_res = client.post(
        f"/api/v1/tickets/{ticket_id}/approve",
        headers={"Authorization": f"Bearer {agent_token}"},
        json={"edited_message": "Hello! Your warranty is valid until Dec 2026. Let us know if you need anything else!"}
    )
    assert approve_res.status_code == 200
    t_data = approve_res.json()
    assert t_data["needs_human_approval"] is False
    assert t_data["suggested_reply"] is None
    assert t_data["status"] == "waiting_customer"

def test_admin_analytics_endpoint():
    admin_token, _ = create_user_and_login("admin_metrics@cuort.ai", "admin")
    res = client.get(
        "/api/v1/admin/analytics",
        headers={"Authorization": f"Bearer {admin_token}"}
    )
    assert res.status_code == 200
    data = res.json()
    assert "overview" in data
    assert "total_tickets" in data["overview"]
    assert "total_agent_runs" in data["overview"]
    assert "breakdown" in data
