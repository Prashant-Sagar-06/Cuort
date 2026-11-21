import io
import re
from typing import List, Dict, Any, Optional
import pymupdf  # PyMuPDF
from sentence_transformers import SentenceTransformer
from sqlalchemy.orm import Session
from sqlalchemy import select

from backend.app.config import settings
from backend.app.models.knowledge import KnowledgeDocument, KnowledgeChunk

# Singleton model cache
_embedding_model: Optional[SentenceTransformer] = None

def get_embedding_model() -> SentenceTransformer:
    """Lazy load and cache the SentenceTransformer embedding model."""
    global _embedding_model
    if _embedding_model is None:
        _embedding_model = SentenceTransformer(settings.EMBEDDING_MODEL)
    return _embedding_model

def generate_embedding(text: str) -> List[float]:
    """Generate normalized 384-dimensional dense vector."""
    model = get_embedding_model()
    embedding = model.encode(text, normalize_embeddings=True)
    return embedding.tolist()

def extract_text_from_pdf(file_bytes: bytes) -> List[Dict[str, Any]]:
    """Extract text page-by-page from PDF bytes using PyMuPDF."""
    doc = pymupdf.open(stream=file_bytes, filetype="pdf")
    pages_data = []
    for page_num in range(len(doc)):
        page = doc[page_num]
        text = page.get_text("text").strip()
        if text:
            pages_data.append({
                "page": page_num + 1,
                "text": text
            })
    doc.close()
    return pages_data

def split_text_into_chunks(text: str, chunk_size: int = 500, chunk_overlap: int = 80) -> List[str]:
    """
    Split text into overlapping character chunks while respecting sentence boundaries.
    """
    if len(text) <= chunk_size:
        return [text]

    # Split roughly by sentences / paragraphs
    sentences = re.split(r'(?<=[.!?\n])\s+', text)
    chunks = []
    current_chunk = ""

    for sentence in sentences:
        if len(current_chunk) + len(sentence) <= chunk_size:
            current_chunk = (current_chunk + " " + sentence).strip()
        else:
            if current_chunk:
                chunks.append(current_chunk)
            # Retain overlap from end of previous chunk if possible
            if len(sentence) > chunk_size:
                # Long sentence: slice it
                for i in range(0, len(sentence), chunk_size - chunk_overlap):
                    sub = sentence[i:i + chunk_size]
                    if sub.strip():
                        chunks.append(sub.strip())
                current_chunk = ""
            else:
                current_chunk = sentence

    if current_chunk:
        chunks.append(current_chunk)

    return chunks

def ingest_pdf_bytes(
    file_bytes: bytes,
    filename: str,
    title: str,
    db: Session
) -> KnowledgeDocument:
    """
    Complete ingestion pipeline:
    1. Saves KnowledgeDocument metadata
    2. Extracts pages with PyMuPDF
    3. Chunks text with overlap
    4. Computes 384-dim embeddings locally
    5. Saves KnowledgeChunk records with vector data into PostgreSQL
    """
    doc_record = KnowledgeDocument(
        title=title or filename,
        filename=filename,
        file_size_bytes=len(file_bytes),
        status="processing"
    )
    db.add(doc_record)
    db.flush()

    try:
        pages = extract_text_from_pdf(file_bytes)
        chunk_idx = 0
        total_chunks = 0

        for page in pages:
            page_chunks = split_text_into_chunks(page["text"], chunk_size=500, chunk_overlap=80)
            for chunk_text in page_chunks:
                embedding = generate_embedding(chunk_text)
                chunk_record = KnowledgeChunk(
                    document_id=doc_record.id,
                    chunk_index=chunk_idx,
                    content=chunk_text,
                    embedding=embedding,
                    metadata_json={
                        "page": page["page"],
                        "filename": filename
                    }
                )
                db.add(chunk_record)
                chunk_idx += 1
                total_chunks += 1

        doc_record.total_chunks = total_chunks
        doc_record.status = "processed"
        db.commit()
        db.refresh(doc_record)
        return doc_record

    except Exception as e:
        doc_record.status = "failed"
        db.commit()
        raise e

def search_knowledge_chunks(
    query: str,
    db: Session,
    top_k: int = 4,
    min_similarity: float = 0.35
) -> List[Dict[str, Any]]:
    """
    Performs cosine similarity vector search in pgvector using <=> operator.
    Returns matching chunks, document title, and similarity score.
    """
    query_vector = generate_embedding(query)

    # In pgvector: cosine distance <=>
    # cosine similarity = 1 - (embedding <=> query_vector)
    distance_expr = KnowledgeChunk.embedding.cosine_distance(query_vector)

    results = (
        db.query(KnowledgeChunk, KnowledgeDocument.title, distance_expr.label("distance"))
        .join(KnowledgeDocument, KnowledgeChunk.document_id == KnowledgeDocument.id)
        .order_by("distance")
        .limit(top_k)
        .all()
    )

    matches = []
    for chunk, doc_title, distance in results:
        similarity = 1.0 - float(distance) if distance is not None else 0.0
        if similarity >= min_similarity:
            matches.append({
                "chunk_id": chunk.id,
                "document_id": chunk.document_id,
                "document_title": doc_title,
                "content": chunk.content,
                "similarity_score": round(similarity, 4),
                "metadata_json": chunk.metadata_json
            })

    return matches
