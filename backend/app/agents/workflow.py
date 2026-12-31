from typing import Any

from langgraph.graph import END, START, StateGraph

from app.agents.ambiguity_agent import detect_ambiguities_node
from app.agents.brief_agent import generate_brief_node
from app.agents.clarification_agent import generate_clarifications_node
from app.agents.extraction_agent import extract_requirements_node, retry_extract_node
from app.agents.state import AnalysisState
from app.agents.verification_agent import verify_evidence_node
from app.config import settings


def _route_after_verification(state: AnalysisState) -> str:
    if state.get("fatal_error"):
        return END
    if state.get("needs_retry"):
        return "retry_extract"
    return "generate_brief"


def _route_after_brief(state: AnalysisState) -> str:
    if state.get("fatal_error"):
        return END
    return "generate_clarifications"


def build_analysis_graph():
    graph = StateGraph(AnalysisState)

    graph.add_node("extract_requirements", extract_requirements_node)
    graph.add_node("detect_ambiguities", detect_ambiguities_node)
    graph.add_node("verify_evidence", verify_evidence_node)
    graph.add_node("retry_extract", retry_extract_node)
    graph.add_node("generate_brief", generate_brief_node)
    graph.add_node("generate_clarifications", generate_clarifications_node)

    # Parallel fan-out: Agent 1 (Extraction) and Agent 2 (Ambiguity Detection)
    graph.add_edge(START, "extract_requirements")
    graph.add_edge(START, "detect_ambiguities")

    # Fan-in to Agent 3 (Evidence Verification)
    graph.add_edge("extract_requirements", "verify_evidence")
    graph.add_edge("detect_ambiguities", "verify_evidence")

    # Controlled retry loop or forward progression
    graph.add_conditional_edges(
        "verify_evidence",
        _route_after_verification,
        {
            "retry_extract": "retry_extract",
            "generate_brief": "generate_brief",
            END: END,
        },
    )
    graph.add_edge("retry_extract", "verify_evidence")

    # Sequential generation: Agent 4 (Brief) -> Agent 5 (Clarifications)
    graph.add_conditional_edges(
        "generate_brief",
        _route_after_brief,
        {
            "generate_clarifications": "generate_clarifications",
            END: END,
        },
    )
    graph.add_edge("generate_clarifications", END)

    return graph.compile()


_compiled_graph = None


def get_analysis_graph():
    global _compiled_graph
    if _compiled_graph is None:
        _compiled_graph = build_analysis_graph()
    return _compiled_graph


def run_requirement_analysis(
    original_request: str,
    project_description: str = "",
) -> dict[str, Any]:
    """Execute the full LangGraph multi-agent requirement analysis pipeline."""
    initial_state: AnalysisState = {
        "original_request": original_request,
        "project_description": project_description,
        "retry_count": 0,
        "max_retries": settings.MAX_VERIFICATION_RETRIES,
        "retry_feedback": "",
        "extracted_requirements": [],
        "unclear_requirements": [],
        "missing_decisions": [],
        "confirmed_requirements": [],
        "demoted_requirements": [],
        "rejected_requirements": [],
        "verification_summary": {},
        "verification_passed": False,
        "needs_retry": False,
        "brief": {},
        "deliverables": [],
        "clarification_questions": [],
        "execution_trace": [],
        "errors": [],
        "fatal_error": None,
    }
    graph = get_analysis_graph()
    result = graph.invoke(initial_state)
    return dict(result)
