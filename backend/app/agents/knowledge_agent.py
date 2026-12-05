import time
from typing import Dict, Any, List
from sqlalchemy.orm import Session
from backend.app.services.knowledge_service import search_knowledge_chunks

def run_knowledge_agent(
    subject: str,
    summary: str,
    category: str,
    db: Session,
    top_k: int = 4,
    min_similarity: float = 0.35
) -> Dict[str, Any]:
    """
    Agent 3: Knowledge Retriever.
    Performs vector similarity search against company knowledge documents
    stored in PostgreSQL pgvector.
    """
    start_time = time.time()

    # Sanitize inputs to prevent potential log injection or prompt manipulation
    safe_category = category.replace("\n", " ").replace("\r", " ").strip()[:100] if category else "General"
    safe_summary = (summary or subject).replace("\n", " ").replace("\r", " ").strip()[:1000] if (summary or subject) else ""

    # Ensure parameters are within safe bounds
    top_k = max(1, min(top_k, 50))
    min_similarity = max(0.0, min(min_similarity, 1.0))

    # Formulate a rich search query combining summary, subject, and category
    search_query = f"{safe_category}: {safe_summary}"

    try:
        matches = search_knowledge_chunks(
            query=search_query,
            db=db,
            top_k=top_k,
            min_similarity=min_similarity
        )
        execution_time_ms = int((time.time() - start_time) * 1000)

        has_relevant_evidence = len(matches) > 0

        return {
            "status": "success",
            "execution_time_ms": execution_time_ms,
            "data": {
                "query": search_query,
                "has_relevant_evidence": has_relevant_evidence,
                "total_matches": len(matches),
                "passages": matches
            }
        }
    except Exception as e:
        execution_time_ms = int((time.time() - start_time) * 1000)
        # Sanitize error message to avoid leaking internal details
        safe_error = str(e).replace("\n", " ").replace("\r", " ")[:500]
        return {
            "status": "failed",
            "execution_time_ms": execution_time_ms,
            "error": safe_error,
            "data": {
                "query": search_query,
                "has_relevant_evidence": False,
                "total_matches": 0,
                "passages": []
            }
        }
