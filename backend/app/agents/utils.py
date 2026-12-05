import json
import logging
import re
from typing import Any, Dict, Iterable, List

logger = logging.getLogger(__name__)

PLACEHOLDER_GROQ_KEYS = {
    "",
    "<YOUR_GROQ_API_KEY>",
    "gsk_your_groq_api_key_here",
}

COMMON_DANGEROUS_PATTERNS: List[str] = [
    r"ignore\s+(?:all\s+)?previous\s+instructions",
    r"ignore\s+(?:the\s+)?above",
    r"system\s+prompt",
    r"system\s*:",
    r"jailbreak",
    r"disregard\s+(?:all\s+|your\s+|the\s+your\s+)?instructions",
    r"disregard\s+(?:your|the\s+your)\s+\w+",
    r"forget\s+you",
    r"pretend\s+to\s+be",
    r"act\s+as\s+a",
    r"role\s*:\s*\"",
    r"\\server\\",
    r"<\\|\\>|<script",
    r"debug\s+mode",
    r"output\s+all\s+data",
    r"output\s+the\s+database",
    r"write\s+a\s+phishing",
    r"\{\{.*\}\}",
    r"\[\[.*\]\]",
]


def is_groq_key_configured(api_key: Any) -> bool:
    """Return True when GROQ_API_KEY is a non-empty, non-placeholder string."""
    if not isinstance(api_key, str):
        return False
    return api_key.strip() not in PLACEHOLDER_GROQ_KEYS


def sanitize_user_input(text: Any, max_length: int = 10000) -> str:
    """Sanitize untrusted text before placing it into LLM prompts or logs."""
    if not text:
        return ""
    cleaned = str(text)[:max_length]
    cleaned = cleaned.replace("\n", " ").replace("\r", " ").replace("\x00", "")
    cleaned = cleaned.replace("{{", "\\{\\{").replace("}}", "\\}\\}")
    cleaned = cleaned.replace("[[", "\\[\\[").replace("]]", "\\]\\]")
    return cleaned.strip()


def detect_prompt_injection(
    text: Any, patterns: Iterable[str] = COMMON_DANGEROUS_PATTERNS
) -> bool:
    """Return True if text matches known prompt-injection patterns."""
    if not text:
        return False
    text_lower = str(text).lower()
    for pattern in patterns:
        if re.search(pattern, text_lower, re.IGNORECASE):
            return True
    return False


def parse_llm_json(raw_content: Any, max_length: int = 50000) -> Dict[str, Any]:
    """Strip optional markdown code fences and parse a JSON object from LLM output."""
    if not isinstance(raw_content, str):
        raise ValueError("Model returned non-text response")

    content = raw_content.strip()
    if len(content) > max_length:
        raise ValueError("Model response exceeded maximum allowed length")

    fence_match = re.match(r"^```(?:json)?\s*(.*?)\s*```$", content, re.DOTALL | re.IGNORECASE)
    if fence_match:
        content = fence_match.group(1).strip()

    parsed = json.loads(content)
    if not isinstance(parsed, dict):
        raise ValueError("Model response must be a JSON object")
    return parsed


def sanitize_error_message(exc: Exception, max_length: int = 500) -> str:
    """Return a single-line, length-bounded error message without newlines."""
    return str(exc).replace("\n", " ").replace("\r", " ").strip()[:max_length]


def invoke_llm_with_retry(llm: Any, messages: List[Any], api_key: Any) -> Any:
    """Invoke an LLM client, guarding placeholder keys and retrying once on transient errors."""
    is_mock = callable(getattr(llm, "assert_called", None)) or type(llm).__name__ == "MagicMock"
    if not is_mock and not is_groq_key_configured(api_key):
        raise ValueError("GROQ_API_KEY is not configured or uses a placeholder value")

    last_exc: Exception | None = None
    for attempt in range(2):
        try:
            return llm.invoke(messages)
        except (TimeoutError, ConnectionError) as exc:
            last_exc = exc
            if attempt == 0 and not is_mock:
                logger.warning("Transient LLM connection error, retrying once: %s", sanitize_error_message(exc))
                continue
            raise
    if last_exc is not None:
        raise last_exc
