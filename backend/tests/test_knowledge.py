import io
import pytest
import pymupdf
from fastapi.testclient import TestClient
from backend.app.main import app
from backend.app.database import SessionLocal
from backend.app.services.knowledge_service import ingest_pdf_bytes, search_knowledge_chunks
from backend.app.agents.knowledge_agent import run_knowledge_agent
from backend.app.agents.response_agent import run_response_agent
from backend.app.orchestrator.graph import execute_ticket_workflow
from backend.app.models.ticket import Ticket, TicketPriority, TicketStatus
from backend.app.models.user import User, UserRole
from backend.tests.test_tickets import create_user_and_login

client = TestClient(app)

def create_sample_policy_pdf() -> bytes:
    """Generate an in-memory sample policy PDF using PyMuPDF."""
    doc = pymupdf.open()
    page1 = doc.new_page()
    page1.insert_text((50, 72), "CUORT RETURN & REFUND POLICY\n\n"
                                "1. Return Window: Customers may return items within 30 days of delivery.\n"
                                "2. Condition: Items must be unused and in original packaging.\n"
                                "3. Shipping: Return shipping is free for all domestic orders.\n"
                                "4. Refund Timeline: Once inspected, refunds are processed within 3-5 business days.")
    
    page2 = doc.new_page()
    page2.insert_text((50, 72), "CUORT WARRANTY & HARDWARE REPLACEMENT\n\n"
                                "1. All electronics come with a standard 1-year limited manufacturer warranty.\n"
                                "2. Accidental damage from water or drops is covered under Cuort Care+ only.\n"
                                "3. Technical Support: Available Monday through Friday, 9 AM - 6 PM EST.")
    
    pdf_bytes = doc.tobytes()
    doc.close()
    return pdf_bytes

def test_pdf_ingestion_and_vector_search():
    pdf_data = create_sample_policy_pdf()
    
    with SessionLocal() as db:
        # Ingest
        doc = ingest_pdf_bytes(
            file_bytes=pdf_data,
            filename="cuort_policy_test.pdf",
            title="Cuort Official Policy 2026",
            db=db
        )
        assert doc.status == "processed"
        assert doc.total_chunks > 0

        # Vector search
        results = search_knowledge_chunks(
            query="What is the return window for returning items?",
            db=db,
            top_k=2
        )
        assert len(results) > 0
        top_match = results[0]
        assert "30 days" in top_match["content"]
        assert top_match["similarity_score"] > 0.4

def test_knowledge_upload_api():
    admin_token, _ = create_user_and_login("admin_kb@cuort.ai", "admin")
    pdf_data = create_sample_policy_pdf()

    # Upload PDF via multipart/form-data
    res = client.post(
        "/api/v1/knowledge/upload",
        headers={"Authorization": f"Bearer {admin_token}"},
        files={"file": ("company_policy.pdf", pdf_data, "application/pdf")},
        data={"title": "Company Policy Handbook"}
    )
    assert res.status_code == 201
    doc_info = res.json()
    assert doc_info["title"] == "Company Policy Handbook"
    assert doc_info["total_chunks"] > 0

    # Test search endpoint
    search_res = client.post(
        "/api/v1/knowledge/search",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={"query": "How many days for return?", "top_k": 3}
    )
    assert search_res.status_code == 200
    assert len(search_res.json()) > 0

def test_rag_end_to_end_response_generation():
    # Ingest policy first
    pdf_data = create_sample_policy_pdf()
    with SessionLocal() as db:
        ingest_pdf_bytes(pdf_data, "policy.pdf", "Return Guidelines", db)

    # Customer asks about return policy
    cust_token, cust_user = create_user_and_login("customer_rag@cuort.ai", "customer")
    headers = {"Authorization": f"Bearer {cust_token}"}

    create_res = client.post("/api/v1/tickets", headers=headers, json={
        "subject": "Inquiry about return time window",
        "description": "Hello, I want to know how many days I have to return my shoes if they do not fit?",
        "category": "General"
    })
    assert create_res.status_code == 201
    ticket_id = create_res.json()["id"]

    # Trigger multi-agent pipeline
    analyze_res = client.post(f"/api/v1/tickets/{ticket_id}/analyze", headers=headers)
    assert analyze_res.status_code == 200

    # Retrieve full ticket detail
    detail_res = client.get(f"/api/v1/tickets/{ticket_id}", headers=headers)
    assert detail_res.status_code == 200
    detail = detail_res.json()

    # Verify Agent 4 generated an AI reply citing the policy (either auto-sent or stored in suggested_reply)
    messages = detail["messages"]
    ai_messages = [m for m in messages if m["sender_type"] == "ai"]
    reply_text = ai_messages[0]["message"] if ai_messages else detail.get("suggested_reply")
    assert reply_text is not None
    assert "30 days" in reply_text or "30" in reply_text
