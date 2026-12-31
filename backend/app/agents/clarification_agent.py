import json
from datetime import datetime, timezone
from typing import Any

from app.agents.state import AnalysisState
from app.core.exceptions import AIConfigurationError, AIExecutionError
from app.models.agent_schemas import ClarificationOutput
from app.services.gemini_client import generate_structured

SYSTEM_INSTRUCTION = """You are the Clarification Agent for BriefReady.
Your job is to generate practical, concise, non-redundant questions that a developer or freelancer should ask the client before writing code.

Strict rules:
1. Base every question directly on an actual ambiguity, vague term, or missing decision identified for this specific project.
2. Do NOT ask about requirements that are already clearly confirmed in the original request.
3. Do NOT duplicate or paraphrase the same question twice.
4. Classify priority accurately:
   - "blocker": Implementation, architecture, or estimation cannot safely proceed without this answer (e.g. target launch date when client said "ASAP", payment processing, core scope).
   - "important": Strongly affects effort, UX, or scope but initial planning can begin.
   - "later": Nice-to-resolve details that can wait until later phases.
5. Keep wording polite, plain-language, and directly usable in an email to a non-technical client.
6. Generate only genuinely useful questions (typically 4 to 10 depending on how vague the request is)."""


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def generate_clarifications_node(state: AnalysisState) -> dict[str, Any]:
    if state.get("fatal_error"):
        return {}

    original = state["original_request"]
    confirmed = state.get("confirmed_requirements", [])
    unclear = state.get("unclear_requirements", [])
    missing = state.get("missing_decisions", [])

    prompt = (
        "Original client request:\n"
        '"""\n'
        f"{original}\n"
        '"""\n\n'
        "Already confirmed requirements (DO NOT ask redundant questions about these):\n"
        f"{json.dumps([c['description'] for c in confirmed], indent=2)}\n\n"
        "Unclear requirements to clarify:\n"
        f"{json.dumps([{'term': u['termOrStatement'], 'why': u['explanation']} for u in unclear], indent=2)}\n\n"
        "Missing decisions to resolve:\n"
        f"{json.dumps([{'area': m['area'], 'why': m['reason']} for m in missing], indent=2)}\n\n"
        "Generate a prioritised, non-redundant set of client clarification questions."
    )

    try:
        output = generate_structured(
            system_instruction=SYSTEM_INSTRUCTION,
            prompt=prompt,
            schema=ClarificationOutput,
            temperature=0.2,
            agent_name="Clarification Agent",
        )
    except (AIConfigurationError, AIExecutionError) as exc:
        return {
            "fatal_error": str(exc),
            "errors": [str(exc)],
            "execution_trace": [
                {
                    "agent": "Clarification Agent",
                    "status": "failed",
                    "timestamp": _now_iso(),
                    "detail": str(exc),
                }
            ],
        }

    # Deduplicate normalized questions
    seen: set[str] = set()
    questions: list[dict[str, Any]] = []
    for item in output.questions:
        text = item.question_text.strip()
        norm = text.lower()
        if not text or norm in seen:
            continue
        seen.add(norm)
        questions.append({
            "questionText": text,
            "priority": item.priority,
            "rationale": item.rationale.strip(),
        })

    return {
        "clarification_questions": questions,
        "execution_trace": [
            {
                "agent": "Clarification Agent",
                "status": "completed",
                "timestamp": _now_iso(),
                "detail": f"Generated {len(questions)} prioritised clarification question(s).",
            }
        ],
    }
