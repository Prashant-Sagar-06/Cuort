import logging
import uuid
from typing import List
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status
from sqlalchemy.orm import Session

from backend.app.database import get_db
from backend.app.models.user import UserRole
from backend.app.models.knowledge import KnowledgeDocument
from backend.app.schemas.knowledge import (
    KnowledgeDocumentResponse,
    KnowledgeSearchResult,
    KnowledgeSearchRequest
)
from backend.app.security.deps import require_role
from backend.app.security.rate_limit import KNOWLEDGE_SEARCH_LIMITER, KNOWLEDGE_UPLOAD_LIMITER
from backend.app.services.knowledge_service import ingest_pdf_bytes, search_knowledge_chunks

router = APIRouter()
logger = logging.getLogger(__name__)
MAX_UPLOAD_SIZE_BYTES = 25 * 1024 * 1024

@router.post(
    "/upload",
    response_model=KnowledgeDocumentResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[
        Depends(require_role([UserRole.ADMIN, UserRole.SUPPORT_AGENT])),
        Depends(KNOWLEDGE_UPLOAD_LIMITER),
    ]
)
async def upload_knowledge_document(
    file: UploadFile = File(...),
    title: str = Form(None),
    db: Session = Depends(get_db)
):
    """
    Upload a PDF policy or FAQ document.
    Extracts text using PyMuPDF, chunks it, generates local 384-dim embeddings,
    and stores chunks in PostgreSQL pgvector.
    """
    filename = (file.filename or "").strip()
    if not filename.lower().endswith(".pdf"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only PDF documents are supported at this time"
        )

    file_bytes = await file.read(MAX_UPLOAD_SIZE_BYTES + 1)
    if len(file_bytes) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty"
        )
    if len(file_bytes) > MAX_UPLOAD_SIZE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail="File size exceeds maximum limit of 25MB"
        )
    if not file_bytes.lstrip().startswith(b"%PDF-"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid PDF file header"
        )

    # Sanitize title - remove newlines, control chars, and limit length
    safe_title = title.strip().replace("\n", " ").replace("\r", " ").strip()[:200] if title and title.strip() else None
    # Sanitize filename as fallback title - remove newlines and control chars
    safe_filename = filename.replace("\n", " ").replace("\r", " ").strip()[:200] if filename else "uploaded_document"
    doc_title = safe_title if safe_title else safe_filename

    try:
        document = ingest_pdf_bytes(
            file_bytes=file_bytes,
            filename=filename,
            title=doc_title,
            db=db
        )
        return document
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc)
        )
    except Exception:
        logger.exception("Knowledge document processing failed")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to process document. Please try again."
        )

@router.get(
    "",
    response_model=List[KnowledgeDocumentResponse],
    dependencies=[Depends(require_role([UserRole.ADMIN, UserRole.SUPPORT_AGENT]))]
)
def list_knowledge_documents(
    db: Session = Depends(get_db)
):
    """List all uploaded knowledge documents and processing statuses."""
    docs = db.query(KnowledgeDocument).order_by(KnowledgeDocument.created_at.desc()).all()
    return docs

@router.delete(
    "/{document_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(require_role([UserRole.ADMIN]))]
)
def delete_knowledge_document(
    document_id: uuid.UUID,
    db: Session = Depends(get_db)
):
    """Delete a knowledge document and all its embedded vector chunks (Admin only)."""
    doc = db.query(KnowledgeDocument).filter(KnowledgeDocument.id == document_id).first()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")

    db.delete(doc)
    db.commit()
    return None

@router.post(
    "/search",
    response_model=List[KnowledgeSearchResult],
    dependencies=[
        Depends(require_role([UserRole.ADMIN, UserRole.SUPPORT_AGENT])),
        Depends(KNOWLEDGE_SEARCH_LIMITER),
    ]
)
def search_knowledge_base(
    search_req: KnowledgeSearchRequest,
    db: Session = Depends(get_db)
):
    """Test vector similarity search over embedded knowledge chunks."""
    results = search_knowledge_chunks(
        query=search_req.query,
        db=db,
        top_k=search_req.top_k,
        min_similarity=search_req.min_similarity
    )
    return results
