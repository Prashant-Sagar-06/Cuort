import logging
import time
from typing import Dict, Any
from sqlalchemy.orm import Session
from backend.app.services.knowledge_service import search_knowledge_chunks
from backend.app.agents.utils import sanitize_error_message, sanitize_user_input

logger = logging.getLogger(__name__)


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

    safe_category = sanitize_user_input(category, 100) or "General"
    safe_summary = sanitize_user_input(summary or subject, 1000)

    top_k = max(1, min(int(top_k), 50))
    min_similarity = max(0.0, min(float(min_similarity), 1.0))

    if not safe_summary:
        execution_time_ms = max(1, int((time.time() - start_time) * 1000))
        return {
            "status": "success",
            "execution_time_ms": execution_time_ms,
            "data": {
                "query": "",
                "has_relevant_evidence": False,
                "total_matches": 0,
                "passages": [],
            },
        }

    search_query = f"{safe_category}: {safe_summary}"

    try:
        matches = search_knowledge_chunks(
            query=search_query,
            db=db,
            top_k=top_k,
            min_similarity=min_similarity,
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
                "passages": matches,
            },
        }
    except Exception as exc:
        execution_time_ms = int((time.time() - start_time) * 1000)
        safe_error = sanitize_error_message(exc)
        logger.warning("Agent 3 (Knowledge Retriever) failed: %s", safe_error)
        return {
            "status": "failed",
            "execution_time_ms": execution_time_ms,
            "error": safe_error,
            "data": {
                "query": search_query,
                "has_relevant_evidence": False,
                "total_matches": 0,
                "passages": [],
            },
        }
