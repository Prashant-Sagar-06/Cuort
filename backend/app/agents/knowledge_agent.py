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
    
    # Formulate a rich search query combining summary, subject, and category
    search_query = f"{category}: {summary or subject}"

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
        return {
            "status": "failed",
            "execution_time_ms": execution_time_ms,
            "error": str(e),
            "data": {
                "query": search_query,
                "has_relevant_evidence": False,
                "total_matches": 0,
                "passages": []
            }
        }
