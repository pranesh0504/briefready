import operator
from typing import Annotated, Any, Optional, TypedDict


def _keep_first_error(left: Optional[str], right: Optional[str]) -> Optional[str]:
    if left:
        return left
    return right


class AnalysisState(TypedDict, total=False):
    original_request: str
    project_description: str
    retry_count: int
    max_retries: int
    retry_feedback: str

    extracted_requirements: list[dict[str, Any]]
    unclear_requirements: list[dict[str, Any]]
    missing_decisions: list[dict[str, Any]]

    confirmed_requirements: list[dict[str, Any]]
    demoted_requirements: list[dict[str, Any]]
    rejected_requirements: list[dict[str, Any]]
    verification_summary: dict[str, Any]
    verification_passed: bool
    needs_retry: bool

    brief: dict[str, Any]
    deliverables: list[dict[str, Any]]
    clarification_questions: list[dict[str, Any]]

    execution_trace: Annotated[list[dict[str, Any]], operator.add]
    errors: Annotated[list[str], operator.add]
    fatal_error: Annotated[Optional[str], _keep_first_error]
