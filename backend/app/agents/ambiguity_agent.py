from datetime import datetime, timezone
from typing import Any

from app.agents.state import AnalysisState
from app.core.exceptions import AIConfigurationError, AIExecutionError
from app.models.agent_schemas import AmbiguityOutput
from app.services.gemini_client import generate_structured

SYSTEM_INSTRUCTION = """You are the Ambiguity Detection Agent for BriefReady.
Your job is to inspect the client's original request and identify:
1. `unclear_requirements`: vague terminology (e.g. "modern", "fast", "user-friendly"), ambiguous statements, conflicting requirements, unclear functionality, unclear deadlines (e.g. "as soon as possible"), or unclear expectations.
2. `missing_decisions`: critical project decisions the client did NOT supply that are SPECIFICALLY relevant to building this project (e.g. for an e-commerce site: payment integration, shipping rules, product catalog ownership, user accounts; do NOT dump an irrelevant generic checklist unrelated to the request).

Strict rules:
- Base everything directly on what is actually written (or concretely absent) in the client's request.
- Do not fabricate fake requirements or pretend vague words have concrete meaning.
- For `supporting_text` in `unclear_requirements`, copy the exact phrase from the original request when referencing specific wording.
- Keep explanations concise, neutral, and practical for a software developer."""


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def detect_ambiguities_node(state: AnalysisState) -> dict[str, Any]:
    original = state["original_request"]
    description = state.get("project_description", "").strip()

    prompt_parts = [
        "Analyze the following original client request for ambiguities, vague terminology, contradictions, unclear deadlines/expectations, and project-specific missing decisions:",
        '"""',
        original,
        '"""',
    ]
    if description:
        prompt_parts.extend([
            "",
            "Optional developer context note (use only for domain awareness, not as client statement):",
            description,
        ])

    try:
        output = generate_structured(
            system_instruction=SYSTEM_INSTRUCTION,
            prompt="\n".join(prompt_parts),
            schema=AmbiguityOutput,
            temperature=0.15,
            agent_name="Ambiguity Detection Agent",
        )
    except (AIConfigurationError, AIExecutionError) as exc:
        return {
            "fatal_error": str(exc),
            "errors": [str(exc)],
            "execution_trace": [
                {
                    "agent": "Ambiguity Detection Agent",
                    "status": "failed",
                    "timestamp": _now_iso(),
                    "detail": str(exc),
                }
            ],
        }

    unclear = []
    for idx, item in enumerate(output.unclear_requirements):
        unclear.append(
            {
                "id": f"unc-{idx + 1}",
                "termOrStatement": item.term_or_statement,
                "category": item.category,
                "explanation": item.explanation,
                "supportingText": item.supporting_text,
                "source": "ambiguity_agent",
            }
        )

    missing = []
    for idx, item in enumerate(output.missing_decisions):
        missing.append(
            {
                "id": f"mis-{idx + 1}",
                "area": item.area,
                "reason": item.reason,
                "status": "unresolved",
            }
        )

    return {
        "unclear_requirements": unclear,
        "missing_decisions": missing,
        "execution_trace": [
            {
                "agent": "Ambiguity Detection Agent",
                "status": "completed",
                "timestamp": _now_iso(),
                "detail": f"Identified {len(unclear)} unclear item(s) and {len(missing)} missing decision(s).",
            }
        ],
    }
