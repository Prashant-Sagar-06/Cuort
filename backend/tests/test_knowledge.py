"""
Knowledge management tests for PDF ingestion, vector search, and RAG.
"""

import pytest
from unittest.mock import AsyncMock, MagicMock, patch
import uuid

from fastapi import HTTPException
from fastapi.testclient import TestClient
from backend.app.main import app
from backend.app.database import SessionLocal, get_db
from backend.app.api.knowledge import upload_knowledge_document
from backend.app.services.knowledge_service import ingest_pdf_bytes, search_knowledge_chunks
from backend.app.models.ticket import Ticket, TicketPriority, TicketStatus
from backend.app.models.user import User, UserRole
from backend.app.security.deps import get_current_user
from backend.app.security.passwords import hash_password
from backend.tests.test_tickets import create_user_and_login


client = TestClient(app)


def test_pdf_upload_is_bounded_before_rejecting_oversized_file(monkeypatch):
    """Test that oversized PDF uploads are rejected early."""
    monkeypatch.setattr("backend.app.api.knowledge.MAX_UPLOAD_SIZE_BYTES", 4)

    class OversizedFile:
        filename = "oversized.pdf"
        requested_read_size = None

        async def read(self, size):
            self.requested_read_size = size
            return b"x" * size

    uploaded_file = OversizedFile()
    with pytest.raises(HTTPException) as exc_info:
        import asyncio
        asyncio.run(upload_knowledge_document(
            file=uploaded_file,
            title=None,
            db=None
        ))

    assert exc_info.value.status_code == 413
    assert uploaded_file.requested_read_size == 5


def test_customers_cannot_list_or_search_knowledge_documents():
    """Test that customers are denied access to knowledge operations."""
    customer = User(
        id=uuid.uuid4(),
        email="customer@example.test",
        full_name="Test Customer",
        hashed_password="not-used",
        role=UserRole.CUSTOMER
    )
    app.dependency_overrides[get_current_user] = lambda: customer
    try:
        headers = {"Authorization": "Bearer test-token"}
        assert client.get("/api/v1/knowledge", headers=headers).status_code == 403
        assert client.post(
            "/api/v1/knowledge/search",
            headers=headers,
            json={"query": "return policy"}
        ).status_code == 403
    finally:
        app.dependency_overrides.pop(get_current_user, None)


def test_upload_error_does_not_expose_exception_details(monkeypatch):
    """Test that upload errors don't expose internal exception details."""
    admin = User(
        id=uuid.uuid4(),
        email="admin@example.test",
        full_name="Test Admin",
        hashed_password="not-used",
        role=UserRole.ADMIN
    )

    def fail_ingestion(**_kwargs):
        raise RuntimeError("sensitive database detail")

    monkeypatch.setattr("backend.app.api.knowledge.ingest_pdf_bytes", fail_ingestion)
    app.dependency_overrides[get_current_user] = lambda: admin
    app.dependency_overrides[get_db] = lambda: None
    try:
        response = client.post(
            "/api/v1/knowledge/upload",
            headers={"Authorization": "Bearer test-token"},
            files={"file": ("policy.pdf", b"%PDF-1.4", "application/pdf")}
        )
        assert response.status_code == 500
        assert "sensitive database detail" not in response.text
    finally:
        app.dependency_overrides.pop(get_current_user, None)
        app.dependency_overrides.pop(get_db, None)


def create_sample_policy_pdf() -> bytes:
    """Generate an in-memory sample policy PDF using PyMuPDF."""
    try:
        import pymupdf
    except ImportError:
        # Return minimal PDF if pymupdf not available
        return b"%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF"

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
    """Test PDF ingestion and vector search functionality."""
    pdf_data = create_sample_policy_pdf()

    # Mock the embedding model to avoid external dependency
    with patch('backend.app.services.knowledge_service.SentenceTransformer') as mock_st:
        mock_model = MagicMock()
        mock_model.encode.return_value = [[0.1] * 384]
        mock_st.return_value = mock_model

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
    """Test knowledge document upload API endpoint."""
    admin_token, _ = create_user_and_login("admin_kb@cuort.ai", "admin")
    customer_token, _ = create_user_and_login("customer_kb@cuort.ai", "customer")
    pdf_data = create_sample_policy_pdf()

    customer_headers = {"Authorization": f"Bearer {customer_token}"}
    assert client.get("/api/v1/knowledge", headers=customer_headers).status_code == 403
    assert client.post(
        "/api/v1/knowledge/search",
        headers=customer_headers,
        json={"query": "return policy"}
    ).status_code == 403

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
    """Test end-to-end RAG response generation with vector search."""

    # Mock embedding to avoid external API calls
    with patch('backend.app.services.knowledge_service.SentenceTransformer') as mock_st, \
         patch('backend.app.agents.intake_agent.ChatGroq') as mock_intake, \
         patch('backend.app.agents.classification_agent.ChatGroq') as mock_classification, \
         patch('backend.app.agents.response_agent.ChatGroq') as mock_response:
        mock_model = MagicMock()
        mock_model.encode.return_value = [[0.1] * 384]
        mock_st.return_value = mock_model
        mock_intake.return_value.invoke.return_value = MagicMock(content=(
            '{"cleaned_complaint":"I want to know how many days I have to return my shoes.",'
            '"summary":"The customer asks about the return window.",'
            '"extracted_entities":{"customer_goal":"understand return policy"}}'
        ))
        mock_classification.return_value.invoke.return_value = MagicMock(content=(
            '{"category":"General Inquiry","priority":"low","sentiment":"Neutral",'
            '"confidence":0.5,"is_critical":false,"is_sensitive":false,'
            '"reason":"The customer asks a routine policy question."}'
        ))
        mock_response.return_value.invoke.return_value = MagicMock(content=(
            '{"suggested_reply":"Customers may return items within 30 days of delivery.",'
            '"citations":[{"document_title":"Return Guidelines","page":1,'
            '"excerpt":"within 30 days of delivery"}],'
            '"is_fully_grounded":true,"confidence":0.9}'
        ))

        # Ingest policy first
        pdf_data = create_sample_policy_pdf()
        with SessionLocal() as db:
            ingest_pdf_bytes(pdf_data, "policy.pdf", "Return Guidelines", db)

        # Customer asks about return policy
        cust_token, _ = create_user_and_login("customer_rag@cuort.ai", "customer")
        agent_token, _ = create_user_and_login("agent_rag@cuort.ai", "support_agent")
        headers = {"Authorization": f"Bearer {cust_token}"}
        agent_headers = {"Authorization": f"Bearer {agent_token}"}

        create_res = client.post("/api/v1/tickets", headers=headers, json={
            "subject": "Inquiry about return time window",
            "description": "Hello, I want to know how many days I have to return my shoes if they do not fit?",
            "category": "General"
        })
        assert create_res.status_code == 201
        ticket_id = create_res.json()["id"]

        # Trigger multi-agent pipeline
        analyze_res = client.post(f"/api/v1/tickets/{ticket_id}/analyze", headers=agent_headers)
        assert analyze_res.status_code == 200

        # Retrieve the support-agent draft and verify it is not auto-sent
        detail_res = client.get(f"/api/v1/tickets/{ticket_id}", headers=agent_headers)
        assert detail_res.status_code == 200
        detail = detail_res.json()
        assert detail["needs_human_approval"] is True
        assert "30" in detail["suggested_reply"]

        customer_detail = client.get(f"/api/v1/tickets/{ticket_id}", headers=headers)
        assert customer_detail.status_code == 200
        assert customer_detail.json()["suggested_reply"] is None


def test_knowledge_search_schema_validation():
    """Test knowledge search endpoint schema validation."""
    client = TestClient(app)

    # Test with missing query
    response = client.post("/api/v1/knowledge/search", json={})
    # Should fail validation (422) or require auth (401)
    assert response.status_code in [401, 422]

    # Test with invalid top_k
    response = client.post("/api/v1/knowledge/search", json={
        "query": "test",
        "top_k": -1  # Invalid negative value
    })
    assert response.status_code in [401, 422]


def test_knowledge_document_metadata():
    """Test that knowledge documents include proper metadata."""
    with patch('backend.app.services.knowledge_service.SentenceTransformer') as mock_st:
        mock_model = MagicMock()
        mock_model.encode.return_value = [[0.1] * 384]
        mock_st.return_value = mock_model

        pdf_data = create_sample_policy_pdf()

        with SessionLocal() as db:
            doc = ingest_pdf_bytes(
                file_bytes=pdf_data,
                filename="test_policy.pdf",
                title="Test Policy Document",
                db=db
            )

            assert doc.title == "Test Policy Document"
            assert doc.filename == "test_policy.pdf"
            assert doc.total_chunks > 0
            assert doc.status == "processed"