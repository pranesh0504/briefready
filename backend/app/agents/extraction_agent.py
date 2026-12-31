from datetime import datetime, timezone
from typing import Any

from app.agents.state import AnalysisState
from app.core.exceptions import AIConfigurationError, AIExecutionError
from app.models.agent_schemas import ExtractionOutput
from app.services.gemini_client import generate_structured

SYSTEM_INSTRUCTION = """You are the Requirement Extraction Agent for BriefReady.
Your sole job is to extract requirements that are EXPLICITLY stated in the client's original request.

Strict rules:
1. Extract ONLY facts, goals, constraints, features, or timelines explicitly written in the original client request.
2. NEVER assume, infer, extrapolate, or add common industry features (for example, if the client says "e-commerce website for selling clothes", do NOT extract "payment gateway", "shopping cart", "user login", "search bar", "mobile responsiveness", or "admin dashboard" unless those words are actually written).
3. For every extracted requirement, copy `supporting_text` as an EXACT verbatim substring from the original client request. Do not paraphrase, fix typos, or combine separate sentences with ellipses.
4. Keep each `description` tight and faithful to the quote. Do not introduce numbers, dates, technologies, or adjectives that are not in `supporting_text`.
5. Use `evidence_reference` like "Sentence 1", "Sentence 2", etc. based on the original request.
6. If the request is very vague and contains only 1-2 explicit facts, return only those 1-2 items. Returning fewer accurate items is always better than inventing items."""


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _run_extraction(state: AnalysisState, is_retry: bool) -> dict[str, Any]:
    original = state["original_request"]
    description = state.get("project_description", "").strip()
    retry_feedback = state.get("retry_feedback", "").strip()
    retry_count = state.get("retry_count", 0)

    parts = [
        "Original client request (preserve exact wording for supporting_text quotes):",
        '"""',
        original,
        '"""',
    ]
    if description:
        parts.extend([
            "",
            "Optional developer context note (DO NOT cite this as client-confirmed requirement; only use it to avoid misreading domain terms):",
            description,
        ])
    if is_retry and retry_feedback:
        parts.extend([
            "",
            "IMPORTANT — Previous extraction failed evidence verification for these exact reasons:",
            retry_feedback,
            "Fix every issue above. Remove unsupported claims and tighten descriptions strictly to verbatim quotes from the original client request.",
        ])

    prompt = "\n".join(parts)
    agent_label = "Requirement Extraction Agent (Retry)" if is_retry else "Requirement Extraction Agent"

    try:
        output = generate_structured(
            system_instruction=SYSTEM_INSTRUCTION,
            prompt=prompt,
            schema=ExtractionOutput,
            temperature=0.05,
            agent_name=agent_label,
        )
    except (AIConfigurationError, AIExecutionError) as exc:
        return {
            "fatal_error": str(exc),
            "errors": [str(exc)],
            "execution_trace": [
                {
                    "agent": agent_label,
                    "status": "failed",
                    "timestamp": _now_iso(),
                    "detail": str(exc),
                }
            ],
        }

    items = [item.model_dump() for item in output.requirements]
    update: dict[str, Any] = {
        "extracted_requirements": items,
        "execution_trace": [
            {
                "agent": agent_label,
                "status": "completed",
                "timestamp": _now_iso(),
                "detail": f"Extracted {len(items)} explicit candidate requirement(s).",
            }
        ],
    }
    if is_retry:
        update["retry_count"] = retry_count + 1
    return update


def extract_requirements_node(state: AnalysisState) -> dict[str, Any]:
    return _run_extraction(state, is_retry=False)


def retry_extract_node(state: AnalysisState) -> dict[str, Any]:
    return _run_extraction(state, is_retry=True)
