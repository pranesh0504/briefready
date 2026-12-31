import json
import logging
from typing import Type, TypeVar

from google import genai
from google.genai import types
from pydantic import BaseModel, ValidationError

from app.config import settings
from app.core.exceptions import AIConfigurationError, AIExecutionError

logger = logging.getLogger("briefready.gemini")

T = TypeVar("T", bound=BaseModel)


def _strip_json_fences(raw: str) -> str:
    text = raw.strip()
    if text.startswith("```"):
        lines = text.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        text = "\n".join(lines).strip()
    return text


def get_gemini_client() -> genai.Client:
    if not settings.is_gemini_configured():
        raise AIConfigurationError(
            "GEMINI_API_KEY is not configured. Add a valid Google Gemini API key to backend/.env and restart the server."
        )
    return genai.Client(api_key=settings.GEMINI_API_KEY)


def generate_structured(
    *,
    system_instruction: str,
    prompt: str,
    schema: Type[T],
    temperature: float = 0.1,
    agent_name: str = "Agent",
) -> T:
    """Call Gemini with structured JSON output validated strictly by Pydantic."""
    client = get_gemini_client()
    try:
        response = client.models.generate_content(
            model=settings.GEMINI_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                temperature=temperature,
                response_mime_type="application/json",
                response_schema=schema,
            ),
        )
    except Exception as exc:
        logger.error("[%s] Gemini API call failed: %s", agent_name, exc)
        raise AIExecutionError(f"{agent_name} failed to reach Gemini API: {exc}") from exc

    raw_text = getattr(response, "text", None)
    if not raw_text or not raw_text.strip():
        raise AIExecutionError(f"{agent_name} received an empty response from Gemini API.")

    cleaned = _strip_json_fences(raw_text)
    try:
        parsed_json = json.loads(cleaned)
    except json.JSONDecodeError as exc:
        logger.error("[%s] Invalid JSON returned: %s", agent_name, cleaned[:400])
        raise AIExecutionError(f"{agent_name} returned invalid JSON from Gemini API.") from exc

    try:
        return schema.model_validate(parsed_json)
    except ValidationError as exc:
        logger.error("[%s] Schema validation failed: %s", agent_name, exc)
        raise AIExecutionError(
            f"{agent_name} returned JSON that failed schema validation."
        ) from exc
