import time
from typing import Dict, Any, Optional

def run_escalation_agent(
    priority: str,
    category: str,
    sentiment: str,
    is_critical: bool,
    is_sensitive: bool,
    has_relevant_evidence: bool,
    response_confidence: float,
    suggested_reply: Optional[str] = None,
    entities: Optional[Dict[str, Any]] = None
) -> Dict[str, Any]:
    """
    Agent 5: Escalation Manager.
    Enforces deterministic safety policies, compliance rules, and risk routing.
    
    Principles:
    - Never auto-authorize financial refunds or security/password changes.
    - Escalate critical complaints and low-confidence predictions immediately.
    - Route safe, high-confidence policy inquiries for automated customer replies.
    """
    start_time = time.time()
    entities = entities or {}
    p_lower = (priority or "medium").lower()
    cat_lower = (category or "general").lower()
    sent_lower = (sentiment or "neutral").lower()

    requires_escalation = False
    is_safe_to_send = False
    decision = "human_review"
    target_team = "Customer Support Tier 1"
    reason = "Standard support case"
    recommended_action = "Review customer request and respond."

    # Rule 1: Critical Priority or Severe Outage / Safety Threat
    if is_critical or p_lower == "critical" or "critical" in sent_lower:
        decision = "urgent_escalation"
        requires_escalation = True
        is_safe_to_send = False
        target_team = "Tier 2 Escalations / Senior Support"
        reason = "Critical priority or severe disruption requiring senior intervention."
        recommended_action = "Contact customer via priority channel and investigate system status."

    # Rule 2: Financial, Billing, or Refund Requests (Safety Critical)
    elif is_sensitive or "refund" in cat_lower or "billing" in cat_lower or entities.get("customer_goal") == "refund":
        decision = "human_review"
        requires_escalation = True
        is_safe_to_send = False
        target_team = "Billing & Financial Operations"
        reason = "Financial adjustments, charge disputes, or refund requests require human verification."
        recommended_action = "Verify customer invoice and eligibility in payment gateway before issuing credit."

    # Rule 3: Account Credentials or Security Concerns
    elif "security" in cat_lower or "account" in cat_lower or "password" in cat_lower:
        decision = "human_review"
        requires_escalation = True
        is_safe_to_send = False
        target_team = "Security & Identity Support"
        reason = "Account access and security-sensitive inquiries require human agent authentication."
        recommended_action = "Verify account ownership via two-factor confirmation before resetting credentials."

    # Rule 4: No Knowledge Evidence Found
    elif not has_relevant_evidence or not suggested_reply:
        decision = "human_review"
        requires_escalation = True
        is_safe_to_send = False
        target_team = "Customer Support Tier 1"
        reason = "Internal knowledge base lacks verified documentation or policies for this issue."
        recommended_action = "Review issue manually and draft response with updated company procedures."

    # Rule 5: Low Confidence in Groundedness
    elif response_confidence < 0.75:
        decision = "human_review"
        requires_escalation = True
        is_safe_to_send = False
        target_team = "Customer Support Tier 1"
        reason = f"Response confidence score ({response_confidence:.2f}) is below the automated delivery threshold (0.75)."
        recommended_action = "Review AI draft, make necessary edits, and approve for sending."

    # Rule 6: Safe, Grounded, High-Confidence Policy Answer
    else:
        decision = "auto_send"
        requires_escalation = False
        is_safe_to_send = True
        target_team = "Automated AI Support"
        reason = "Response is fully grounded in company knowledge with high confidence and minimal operational risk."
        recommended_action = "Automatically sent to customer. Await customer acknowledgment."

    execution_time_ms = int((time.time() - start_time) * 1000)

    return {
        "status": "success",
        "execution_time_ms": max(1, execution_time_ms),
        "data": {
            "decision": decision,
            "requires_escalation": requires_escalation,
            "is_safe_to_send": is_safe_to_send,
            "target_team": target_team,
            "reason": reason,
            "recommended_action": recommended_action
        }
    }
