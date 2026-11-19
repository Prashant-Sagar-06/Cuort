import uuid
from typing import List
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status
from sqlalchemy.orm import Session

from backend.app.database import get_db
from backend.app.models.user import User, UserRole
from backend.app.models.knowledge import KnowledgeDocument, KnowledgeChunk
from backend.app.schemas.knowledge import (
    KnowledgeDocumentResponse,
    KnowledgeSearchResult,
    KnowledgeSearchRequest
)
from backend.app.security.deps import get_current_user, require_role
from backend.app.services.knowledge_service import ingest_pdf_bytes, search_knowledge_chunks

router = APIRouter()

@router.post("/upload", response_model=KnowledgeDocumentResponse, status_code=status.HTTP_201_CREATED)
async def upload_knowledge_document(
    file: UploadFile = File(...),
    title: str = Form(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ADMIN, UserRole.SUPPORT_AGENT]))
):
    """
    Upload a PDF policy or FAQ document.
    Extracts text using PyMuPDF, chunks it, generates local 384-dim embeddings,
    and stores chunks in PostgreSQL pgvector.
    """
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only PDF documents are supported at this time"
        )

    file_bytes = await file.read()
    if len(file_bytes) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty"
        )
    if len(file_bytes) > 25 * 1024 * 1024:  # 25 MB limit
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File size exceeds maximum limit of 25MB"
        )

    doc_title = title.strip() if title and title.strip() else file.filename

    try:
        document = ingest_pdf_bytes(
            file_bytes=file_bytes,
            filename=file.filename,
            title=doc_title,
            db=db
        )
        return document
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to process and embed document: {str(e)}"
        )

@router.get("", response_model=List[KnowledgeDocumentResponse])
def list_knowledge_documents(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """List all uploaded knowledge documents and processing statuses."""
    docs = db.query(KnowledgeDocument).order_by(KnowledgeDocument.created_at.desc()).all()
    return docs

@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_knowledge_document(
    document_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_role([UserRole.ADMIN]))
):
    """Delete a knowledge document and all its embedded vector chunks (Admin only)."""
    doc = db.query(KnowledgeDocument).filter(KnowledgeDocument.id == document_id).first()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")

    db.delete(doc)
    db.commit()
    return None

@router.post("/search", response_model=List[KnowledgeSearchResult])
def search_knowledge_base(
    search_req: KnowledgeSearchRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Test vector similarity search over embedded knowledge chunks."""
    results = search_knowledge_chunks(
        query=search_req.query,
        db=db,
        top_k=search_req.top_k,
        min_similarity=0.25
    )
    return results
