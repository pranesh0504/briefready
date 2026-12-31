import json
from datetime import datetime, timezone
from typing import Any

from app.agents.state import AnalysisState
from app.core.exceptions import AIConfigurationError, AIExecutionError
from app.models.agent_schemas import BriefOutput
from app.services.gemini_client import generate_structured

SYSTEM_INSTRUCTION = """You are the Brief Generation Agent for BriefReady.
Your job is to create a concise, accurate, structured project brief and deliverables checklist using ONLY verified confirmed requirements and explicitly stated facts.

Strict rules:
1. NEVER present unresolved decisions, vague words, or unstated assumptions as confirmed requirements or deliverables.
2. `confirmed_summary` must contain ONLY facts from the supplied verified confirmed requirements.
3. `known_constraints` must contain ONLY constraints explicitly stated in the original client request (e.g. a stated deadline like "as soon as possible"). If none are explicitly stated, return an empty list.
4. `unresolved_decisions` must summarize the unclear requirements and missing decisions so the team sees what is still open.
5. `deliverables`: every deliverable MUST be directly derived from at least one verified confirmed requirement. Do NOT invent deliverables (e.g. do NOT add "Payment gateway integration", "Admin panel", "SEO optimization", or "Deployment pipeline" unless present in confirmed requirements). If there are 0 confirmed requirements, return an empty deliverables list.
6. Set `linked_requirement` to the exact text of the confirmed requirement that supports each deliverable."""


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def generate_brief_node(state: AnalysisState) -> dict[str, Any]:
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
        "Verified Confirmed Requirements (ONLY these may be treated as confirmed or turned into deliverables):\n"
        f"{json.dumps([c['description'] for c in confirmed], indent=2)}\n\n"
        "Unclear Requirements (must stay separated as unresolved):\n"
        f"{json.dumps([{'item': u['termOrStatement'], 'why': u['explanation']} for u in unclear], indent=2)}\n\n"
        "Missing Decisions (must stay separated as unresolved):\n"
        f"{json.dumps([{'area': m['area'], 'reason': m['reason']} for m in missing], indent=2)}\n\n"
        "Produce the structured project brief and strictly grounded deliverables checklist."
    )

    try:
        output = generate_structured(
            system_instruction=SYSTEM_INSTRUCTION,
            prompt=prompt,
            schema=BriefOutput,
            temperature=0.1,
            agent_name="Brief Generation Agent",
        )
    except (AIConfigurationError, AIExecutionError) as exc:
        return {
            "fatal_error": str(exc),
            "errors": [str(exc)],
            "execution_trace": [
                {
                    "agent": "Brief Generation Agent",
                    "status": "failed",
                    "timestamp": _now_iso(),
                    "detail": str(exc),
                }
            ],
        }

    # Extra safeguard: if there are zero confirmed requirements, prevent invented deliverables
    deliverables: list[dict[str, Any]] = []
    if confirmed:
        confirmed_texts = [c["description"].strip().lower() for c in confirmed]
        for idx, item in enumerate(output.deliverables):
            linked = item.linked_requirement.strip()
            # Keep deliverable only if linked requirement actually matches or closely references a confirmed requirement
            if linked and any(
                linked.lower() in ct or ct in linked.lower() for ct in confirmed_texts
            ):
                deliverables.append({
                    "id": f"del-{idx + 1}",
                    "title": item.title.strip(),
                    "linkedRequirement": linked,
                    "completed": False,
                    "source": "ai",
                    "userEdited": False,
                })

    brief = {
        "objective": output.objective.strip(),
        "confirmedSummary": [s.strip() for s in output.confirmed_summary if s.strip()],
        "scope": output.scope.strip(),
        "knownConstraints": [s.strip() for s in output.known_constraints if s.strip()],
        "unresolvedDecisions": [s.strip() for s in output.unresolved_decisions if s.strip()],
        "userEdited": False,
    }

    return {
        "brief": brief,
        "deliverables": deliverables,
        "execution_trace": [
            {
                "agent": "Brief Generation Agent",
                "status": "completed",
                "timestamp": _now_iso(),
                "detail": f"Generated brief and {len(deliverables)} verified deliverable(s).",
            }
        ],
    }
