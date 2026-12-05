import math
import re
import time
from typing import Dict, Any, Optional

# Thresholds for auto-send (no human review required)
AUTO_SEND_CONFIDENCE_THRESHOLD = 0.85
AUTO_SEND_CLASSIFICATION_THRESHOLD = 0.85


def _coerce_confidence(value: Any) -> float:
    """Safely coerce a confidence value to a finite float in [0.0, 1.0]."""
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value):
        return 0.0
    return max(0.0, min(1.0, float(value)))


def run_escalation_agent(
    priority: str,
    category: str,
    sentiment: str,
    is_critical: bool,
    is_sensitive: bool,
    has_relevant_evidence: bool,
    response_confidence: float,
    suggested_reply: Optional[str] = None,
    entities: Optional[Dict[str, Any]] = None,
    is_fully_grounded: bool = False,
    classification_confidence: float = 0.0,
    customer_message: str = "",
    prompt_injection_detected: bool = False,
) -> Dict[str, Any]:
    """
    Agent 5: Escalation Manager.
    Enforces deterministic safety policies, compliance rules, and risk routing.

    Decision hierarchy:
    - urgent_escalation: immediate human intervention required (safety/legal/financial)
    - human_review: draft requires human approval before sending
    - auto_send: fully grounded, high-confidence, non-sensitive — safe to send automatically
    """
    start_time = time.time()
    entities = entities if isinstance(entities, dict) else {}

    safe_priority = (priority or "medium").replace("\n", " ").replace("\r", " ")[:20]
    safe_category = (category or "general").replace("\n", " ").replace("\r", " ")[:50]
    safe_sentiment = (sentiment or "neutral").replace("\n", " ").replace("\r", " ")[:20]
    safe_customer_message = (customer_message or "").replace("\n", " ").replace("\r", " ")[:2000]

    safe_resp_conf = _coerce_confidence(response_confidence)
    safe_cls_conf = _coerce_confidence(classification_confidence)

    p_lower = safe_priority.lower()
    cat_lower = safe_category.lower()
    sent_lower = safe_sentiment.lower()
    message_lower = safe_customer_message.lower()
    has_sensitive_terms = re.search(
        r"\b(refund|billing|invoice|payment|chargeback|charged|credit card|"
        r"password|account|security|fraud|unauthorized|unauthorised)\b",
        message_lower,
    ) is not None
    has_critical_terms = re.search(
        r"\b(lawsuit|legal action|lawyer|fraud|identity theft|data breach|"
        r"hacked|injury|unsafe|safety emergency|service outage)\b",
        message_lower,
    ) is not None

    decision = "human_review"
    requires_escalation = True
    target_team = "Customer Support Tier 1"
    reason = "Standard support case"
    recommended_action = "Review customer request and respond."

    # Rule 1: Critical Priority or Severe Outage / Safety Threat
    if bool(is_critical) or p_lower == "critical" or "critical" in sent_lower or has_critical_terms:
        decision = "urgent_escalation"
        target_team = "Tier 2 Escalations / Senior Support"
        reason = "Critical priority or severe disruption requiring senior intervention."
        recommended_action = "Contact customer via priority channel and investigate system status."

    # Rule 2: Financial, Billing, or Refund Requests (Safety Critical)
    elif (
        bool(is_sensitive)
        or has_sensitive_terms
        or "refund" in cat_lower
        or "billing" in cat_lower
        or entities.get("customer_goal") == "refund"
    ):
        target_team = "Billing & Financial Operations"
        reason = "Financial adjustments, charge disputes, or refund requests require human verification."
        recommended_action = "Verify customer invoice and eligibility in payment gateway before issuing credit."

    # Rule 3: Account Credentials or Security Concerns
    elif "security" in cat_lower or "account" in cat_lower or "password" in cat_lower:
        target_team = "Security & Identity Support"
        reason = "Account access and security-sensitive inquiries require human agent authentication."
        recommended_action = "Verify account ownership via two-factor confirmation before resetting credentials."

    # Rule 3b: Potential prompt injection flagged in customer text
    elif bool(prompt_injection_detected):
        reason = "Potential prompt-injection pattern detected in ticket input; requiring human review."
        recommended_action = "Review customer message manually and verify intent before replying."

    # Rule 4: No Knowledge Evidence Found
    elif not bool(has_relevant_evidence) or not (suggested_reply and str(suggested_reply).strip()):
        reason = "Internal knowledge base lacks verified documentation or policies for this issue."
        recommended_action = "Review issue manually and draft response with updated company procedures."

    # Rule 5: Response not fully grounded (citations unverified)
    elif not bool(is_fully_grounded):
        reason = "The response citations could not be verified against retrieved knowledge."
        recommended_action = "Review the AI draft and its cited source passages before sending."

    # Rule 6: Low classification confidence
    elif safe_cls_conf < AUTO_SEND_CLASSIFICATION_THRESHOLD:
        reason = f"Complaint classification confidence ({safe_cls_conf:.2f}) below automated threshold ({AUTO_SEND_CLASSIFICATION_THRESHOLD})."
        recommended_action = "Review the complaint classification and draft before sending."

    # Rule 7: Low response confidence
    elif safe_resp_conf < AUTO_SEND_CONFIDENCE_THRESHOLD:
        reason = f"Response confidence score ({safe_resp_conf:.2f}) below automated threshold ({AUTO_SEND_CONFIDENCE_THRESHOLD})."
        recommended_action = "Review AI draft, make necessary edits, and approve for sending."

    # Rule 8: Auto-send path — fully grounded, high confidence, non-sensitive
    else:
        decision = "auto_send"
        requires_escalation = False
        target_team = "Customer Support Tier 1"
        reason = "Fully grounded, high-confidence response with no sensitive content."
        recommended_action = "Safe to send automatically; human review optional."

    execution_time_ms = int((time.time() - start_time) * 1000)

    return {
        "status": "success",
        "execution_time_ms": max(1, execution_time_ms),
        "data": {
            "decision": decision,
            "requires_escalation": requires_escalation,
            "target_team": target_team,
            "reason": reason,
            "recommended_action": recommended_action,
        },
    }
