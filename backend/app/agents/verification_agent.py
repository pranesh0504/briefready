import json
import re
from datetime import datetime, timezone
from typing import Any

from app.agents.state import AnalysisState
from app.core.exceptions import AIConfigurationError, AIExecutionError
from app.models.agent_schemas import SemanticVerificationOutput
from app.services.gemini_client import generate_structured

SYSTEM_INSTRUCTION = """You are the Evidence Verification Agent for BriefReady.
Your job is to rigorously verify each extracted requirement against its verbatim quote and the full original client request.

CRITICAL: Finding a matching quotation alone does NOT prove the quotation supports the requirement.
You must perform strict semantic entailment verification:
- verdict = "confirmed": ONLY if the supporting_text genuinely and completely entails every claim in the requirement description, with NO added features, NO invented technical details, NO altered numbers/dates/quantities, and NO vague assumptions turned into concrete specs.
- verdict = "demoted_unclear": If the quote touches on the topic, OR if the requirement is actually vague/subjective (e.g. "modern", "fast", "as soon as possible", "high quality") without measurable criteria, OR if the description overreaches slightly past what the quote explicitly states. Provide a concise reason explaining why.
- verdict = "rejected": If the supporting_text does not support the requirement, contradicts it, or the requirement introduces unstated features (e.g. inferring payment gateways, user accounts, responsive design, admin panel, SEO, etc. when not written).

If a claim is slightly broader than the quote but has a core explicit fact, you may set verdict = "demoted_unclear" and optionally put the strictly faithful wording in `refined_description`.
Be skeptical and conservative. Never let an AI assumption pass as "confirmed"."""

NUMBER_PATTERN = re.compile(r"\b\d+(?:[.,:/-]\d+)*%?(?!\w)")
QUOTE_TRANSLATION = str.maketrans({
    "\u2018": "'",
    "\u2019": "'",
    "\u201c": '"',
    "\u201d": '"',
    "\u2013": "-",
    "\u2014": "-",
})


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _normalize_text(text: str) -> str:
    return re.sub(r"\s+", " ", text.translate(QUOTE_TRANSLATION)).strip().lower()


def _split_sentences(text: str) -> list[tuple[int, int, str]]:
    spans: list[tuple[int, int, str]] = []
    for match in re.finditer(r"[^.!?\n]+(?:[.!?]+|\n|$)", text):
        raw = match.group(0)
        if raw.strip():
            spans.append((match.start(), match.end(), raw.strip()))
    return spans


def _locate_quote_reference(original: str, quote: str, fallback_ref: str) -> tuple[bool, str]:
    if not quote or not quote.strip():
        return False, "Missing supporting quote"

    # Try exact substring first
    idx = original.find(quote)
    match_pos = idx
    if idx == -1:
        # Case/whitespace normalized fallback
        norm_orig = _normalize_text(original)
        norm_quote = _normalize_text(quote)
        if not norm_quote or norm_quote not in norm_orig:
            return False, "Supporting quote not found verbatim in original request"
        # Approximate locate for sentence label using first word chunk
        first_token = quote.strip().split()[0]
        match_pos = original.lower().find(first_token.lower())

    if match_pos >= 0:
        sentences = _split_sentences(original)
        for i, (s_start, s_end, _) in enumerate(sentences, start=1):
            if s_start <= match_pos < s_end:
                return True, f"Sentence {i}"
    return True, fallback_ref or "Original request"


def _verify_numbers_and_dates(description: str, quote: str, original: str) -> list[str]:
    """Detect any numbers, percentages, currencies, or numeric dates in description absent from source text."""
    claimed_tokens = set(NUMBER_PATTERN.findall(description))
    if not claimed_tokens:
        return []
    quote_tokens = set(NUMBER_PATTERN.findall(quote))
    orig_tokens = set(NUMBER_PATTERN.findall(original))
    unsupported = []
    for tok in sorted(claimed_tokens):
        if tok not in quote_tokens and tok not in orig_tokens:
            unsupported.append(tok)
    return unsupported


def verify_evidence_node(state: AnalysisState) -> dict[str, Any]:
    if state.get("fatal_error"):
        return {
            "verification_passed": False,
            "needs_retry": False,
        }

    original = state["original_request"]
    extracted = state.get("extracted_requirements", [])
    existing_unclear = list(state.get("unclear_requirements", []))
    retry_count = state.get("retry_count", 0)
    max_retries = state.get("max_retries", 2)

    if not extracted:
        summary = {
            "totalCandidates": 0,
            "confirmedCount": 0,
            "demotedCount": 0,
            "rejectedCount": 0,
            "programmaticFailures": 0,
            "semanticChecksRun": False,
            "retriesUsed": retry_count,
            "status": "verified",
            "note": "No explicit requirements were extracted from the client request.",
        }
        return {
            "confirmed_requirements": [],
            "demoted_requirements": [],
            "rejected_requirements": [],
            "verification_summary": summary,
            "verification_passed": True,
            "needs_retry": False,
            "execution_trace": [
                {
                    "agent": "Evidence Verification Agent",
                    "status": "completed",
                    "timestamp": _now_iso(),
                    "detail": "No candidate requirements to verify; 0 confirmed.",
                }
            ],
        }

    # Layer 1: Programmatic quote + numeric/date checks
    prog_passed: list[dict[str, Any]] = []
    rejected: list[dict[str, Any]] = []
    retry_reasons: list[str] = []
    prog_failures = 0

    for idx, item in enumerate(extracted):
        desc = (item.get("description") or "").strip()
        quote = (item.get("supporting_text") or "").strip()
        fallback_ref = (item.get("evidence_reference") or "").strip()

        if not desc:
            prog_failures += 1
            rejected.append({
                "id": f"rej-{len(rejected) + 1}",
                "description": "(empty description)",
                "supportingText": quote,
                "reason": "Empty requirement description.",
                "layer": "programmatic",
            })
            continue

        matched, ref_label = _locate_quote_reference(original, quote, fallback_ref)
        if not matched:
            prog_failures += 1
            rejected.append({
                "id": f"rej-{len(rejected) + 1}",
                "description": desc,
                "supportingText": quote,
                "reason": ref_label,
                "layer": "programmatic",
            })
            retry_reasons.append(
                f"- Requirement '{desc}' cited quote '{quote}' which does NOT appear verbatim in the original request."
            )
            continue

        bad_nums = _verify_numbers_and_dates(desc, quote, original)
        if bad_nums:
            prog_failures += 1
            reason = f"Requirement contains numeric/date value(s) not present in original request: {', '.join(bad_nums)}."
            rejected.append({
                "id": f"rej-{len(rejected) + 1}",
                "description": desc,
                "supportingText": quote,
                "reason": reason,
                "layer": "programmatic",
            })
            retry_reasons.append(f"- Requirement '{desc}': {reason}")
            continue

        prog_passed.append({
            "candidateIndex": idx,
            "description": desc,
            "supportingText": quote,
            "evidenceReference": ref_label,
        })

    # Layer 2: Semantic entailment verification via Gemini
    confirmed: list[dict[str, Any]] = []
    demoted: list[dict[str, Any]] = []

    if prog_passed:
        payload_for_llm = [
            {
                "index": i,
                "description": item["description"],
                "supporting_text": item["supportingText"],
                "evidence_reference": item["evidenceReference"],
            }
            for i, item in enumerate(prog_passed)
        ]
        prompt = (
            "Original client request:\n"
            '"""\n'
            f"{original}\n"
            '"""\n\n'
            "Candidate requirements that passed exact-quote and number checks:\n"
            f"{json.dumps(payload_for_llm, indent=2)}\n\n"
            "Verify every candidate index strictly for semantic entailment. "
            "Do NOT accept an extrapolation merely because its quote appears in the text."
        )
        try:
            sem_output = generate_structured(
                system_instruction=SYSTEM_INSTRUCTION,
                prompt=prompt,
                schema=SemanticVerificationOutput,
                temperature=0.0,
                agent_name="Evidence Verification Agent",
            )
        except (AIConfigurationError, AIExecutionError) as exc:
            # Never claim verification succeeded when semantic verification failed
            return {
                "verification_passed": False,
                "needs_retry": False,
                "fatal_error": f"Evidence verification failed: {exc}",
                "errors": [f"Evidence verification failed: {exc}"],
                "verification_summary": {
                    "totalCandidates": len(extracted),
                    "confirmedCount": 0,
                    "demotedCount": 0,
                    "rejectedCount": len(rejected),
                    "programmaticFailures": prog_failures,
                    "semanticChecksRun": False,
                    "retriesUsed": retry_count,
                    "status": "failed",
                    "note": str(exc),
                },
                "execution_trace": [
                    {
                        "agent": "Evidence Verification Agent",
                        "status": "failed",
                        "timestamp": _now_iso(),
                        "detail": str(exc),
                    }
                ],
            }

        checks_by_index = {c.index: c for c in sem_output.checks}
        for i, item in enumerate(prog_passed):
            check = checks_by_index.get(i)
            if check is None:
                # Fail closed: unverified requirement cannot be marked confirmed
                demoted.append({
                    "id": f"dem-{len(demoted) + 1}",
                    "description": item["description"],
                    "supportingText": item["supportingText"],
                    "evidenceReference": item["evidenceReference"],
                    "reason": "Semantic verifier did not return a verdict for this item; demoted for safety.",
                    "confidence": "low",
                })
                continue

            if check.supported and check.verdict == "confirmed":
                confirmed.append({
                    "id": f"req-{len(confirmed) + 1}",
                    "description": item["description"],
                    "supportingText": item["supportingText"],
                    "evidenceReference": item["evidenceReference"],
                    "verificationStatus": "verified",
                    "confidence": check.confidence,
                    "verificationNote": check.reason,
                })
            elif check.verdict == "demoted_unclear":
                demoted_item = {
                    "id": f"dem-{len(demoted) + 1}",
                    "description": item["description"],
                    "supportingText": item["supportingText"],
                    "evidenceReference": item["evidenceReference"],
                    "reason": check.reason,
                    "confidence": check.confidence,
                    "refinedDescription": check.refined_description.strip(),
                }
                demoted.append(demoted_item)
                retry_reasons.append(
                    f"- Requirement '{item['description']}' was demoted as unclear/overreaching: {check.reason}"
                )
            else:
                rejected.append({
                    "id": f"rej-{len(rejected) + 1}",
                    "description": item["description"],
                    "supportingText": item["supportingText"],
                    "reason": check.reason,
                    "layer": "semantic",
                })
                retry_reasons.append(
                    f"- Requirement '{item['description']}' was REJECTED as unsupported: {check.reason}"
                )

    # Decide if a controlled retry is warranted
    has_fixable_issues = bool(retry_reasons) and (prog_failures > 0 or len(rejected) > 0)
    should_retry = has_fixable_issues and retry_count < max_retries

    if should_retry:
        return {
            "needs_retry": True,
            "retry_feedback": "\n".join(retry_reasons),
            "verification_passed": False,
            "execution_trace": [
                {
                    "agent": "Evidence Verification Agent",
                    "status": "retry_triggered",
                    "timestamp": _now_iso(),
                    "detail": (
                        f"Attempt {retry_count + 1}: {len(confirmed)} confirmed, "
                        f"{len(demoted)} demoted, {len(rejected)} rejected. Triggering extraction retry."
                    ),
                }
            ],
        }

    # Merge demoted requirements into unclear_requirements (deduped by term)
    merged_unclear = list(existing_unclear)
    seen_terms = {u.get("termOrStatement", "").strip().lower() for u in merged_unclear}
    for d in demoted:
        term = d["description"].strip()
        if term.lower() not in seen_terms:
            merged_unclear.append({
                "id": f"unc-{len(merged_unclear) + 1}",
                "termOrStatement": term,
                "category": "ambiguous_statement",
                "explanation": f"Demoted during evidence verification: {d['reason']}",
                "supportingText": d["supportingText"],
                "source": "verification_demotion",
            })
            seen_terms.add(term.lower())

    summary = {
        "totalCandidates": len(extracted),
        "confirmedCount": len(confirmed),
        "demotedCount": len(demoted),
        "rejectedCount": len(rejected),
        "programmaticFailures": prog_failures,
        "semanticChecksRun": bool(prog_passed),
        "retriesUsed": retry_count,
        "status": "verified",
        "note": (
            f"Verified {len(confirmed)} confirmed requirement(s); "
            f"{len(demoted)} demoted to unclear; {len(rejected)} rejected as unsupported."
        ),
    }

    return {
        "confirmed_requirements": confirmed,
        "demoted_requirements": demoted,
        "rejected_requirements": rejected,
        "unclear_requirements": merged_unclear,
        "verification_summary": summary,
        "verification_passed": True,
        "needs_retry": False,
        "execution_trace": [
            {
                "agent": "Evidence Verification Agent",
                "status": "completed",
                "timestamp": _now_iso(),
                "detail": summary["note"],
            }
        ],
    }
