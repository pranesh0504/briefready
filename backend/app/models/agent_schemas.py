from typing import Literal
from pydantic import BaseModel, Field


# --- Agent 1: Requirement Extraction Agent ---

class ExtractedRequirementItem(BaseModel):
    description: str = Field(
        ...,
        description="A concise, factual requirement explicitly stated in the client's original text. Never infer unstated features.",
    )
    supporting_text: str = Field(
        ...,
        description="Exact verbatim substring copied directly from the original client request supporting this requirement.",
    )
    evidence_reference: str = Field(
        ...,
        description="Short reference label indicating where in the request the quote appears, e.g. 'Sentence 1' or 'Paragraph 1'.",
    )


class ExtractionOutput(BaseModel):
    requirements: list[ExtractedRequirementItem] = Field(
        default_factory=list,
        description="Only requirements explicitly stated in the client request. Do not include assumptions or industry defaults.",
    )


# --- Agent 2: Ambiguity Detection Agent ---

class UnclearItemOutput(BaseModel):
    term_or_statement: str = Field(
        ...,
        description="Exact vague word, phrase, or contradictory statement from the client request.",
    )
    category: Literal[
        "vague_terminology",
        "ambiguous_statement",
        "conflicting_requirement",
        "unclear_functionality",
        "unclear_deadline",
        "unclear_expectation",
    ]
    explanation: str = Field(
        ...,
        description="Clear, practical explanation of why this needs clarification before development starts.",
    )
    supporting_text: str = Field(
        default="",
        description="Verbatim quote from the original client request, if applicable.",
    )


class MissingDecisionItemOutput(BaseModel):
    area: str = Field(
        ...,
        description="Short decision area relevant specifically to this project, e.g. 'Payment integration' or 'Product catalog management'.",
    )
    reason: str = Field(
        ...,
        description="Why this missing decision matters for building this specific project.",
    )


class AmbiguityOutput(BaseModel):
    unclear_requirements: list[UnclearItemOutput] = Field(default_factory=list)
    missing_decisions: list[MissingDecisionItemOutput] = Field(default_factory=list)


# --- Agent 3: Evidence Verification Agent ---

class SemanticCheckItem(BaseModel):
    index: int = Field(..., description="Zero-based index of the extracted requirement being verified.")
    supported: bool = Field(
        ...,
        description="True ONLY if the supporting_text semantically and completely entails the requirement description without extrapolation, added features, or altered numbers/dates.",
    )
    confidence: Literal["high", "medium", "low"] = Field(
        ...,
        description="Verification confidence.",
    )
    verdict: Literal["confirmed", "demoted_unclear", "rejected"] = Field(
        ...,
        description="'confirmed' if strictly entailed; 'demoted_unclear' if partially grounded or vague; 'rejected' if unsupported or invented.",
    )
    reason: str = Field(
        ...,
        description="Concise justification comparing the requirement claim against the verbatim quote and original request.",
    )
    refined_description: str = Field(
        default="",
        description="Optional tighter phrasing strictly matching the quote if the original claim slightly overreached. Leave empty if verdict is rejected or claim is already exact.",
    )


class SemanticVerificationOutput(BaseModel):
    checks: list[SemanticCheckItem] = Field(default_factory=list)


# --- Agent 4: Brief Generation Agent ---

class DeliverableItemOutput(BaseModel):
    title: str = Field(
        ...,
        description="Concrete deliverable directly tied to at least one verified confirmed requirement. Never invent unrequested deliverables.",
    )
    linked_requirement: str = Field(
        ...,
        description="Exact description of the confirmed requirement this deliverable fulfills.",
    )


class BriefOutput(BaseModel):
    objective: str = Field(
        ...,
        description="Single clear project objective strictly grounded in verified requirements and the original request.",
    )
    confirmed_summary: list[str] = Field(
        default_factory=list,
        description="Verified confirmed requirements summarized faithfully without adding assumptions.",
    )
    scope: str = Field(
        ...,
        description="Concise scope statement limited strictly to what is confirmed, explicitly noting exclusions/unknowns.",
    )
    known_constraints: list[str] = Field(
        default_factory=list,
        description="Only constraints explicitly stated in the original request (e.g. stated deadlines or tech). Empty if none.",
    )
    unresolved_decisions: list[str] = Field(
        default_factory=list,
        description="Important unresolved items and ambiguities that must be decided before full implementation.",
    )
    deliverables: list[DeliverableItemOutput] = Field(
        default_factory=list,
        description="Deliverables checklist derived exclusively from verified confirmed requirements.",
    )


# --- Agent 5: Clarification Agent ---

class ClarificationQuestionItem(BaseModel):
    question_text: str = Field(
        ...,
        description="Specific, concise, non-redundant question to ask the client.",
    )
    priority: Literal["blocker", "important", "later"] = Field(
        ...,
        description="'blocker' if work cannot safely start without this answer; 'important' if it strongly affects scope/effort; 'later' if it can be resolved during development.",
    )
    rationale: str = Field(
        ...,
        description="Brief reason why asking this helps remove risk or ambiguity.",
    )


class ClarificationOutput(BaseModel):
    questions: list[ClarificationQuestionItem] = Field(default_factory=list)
