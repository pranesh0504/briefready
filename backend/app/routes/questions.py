from typing import Any

from fastapi import APIRouter, Depends, status
from pymongo.database import Database

from app.core.deps import get_current_user, get_db
from app.models.schemas import QuestionCreateRequest, QuestionUpdateRequest
from app.services.project_service import _get_owned_project_doc
from app.services.question_service import (
    create_question,
    delete_question,
    list_questions,
    update_question,
)

router = APIRouter(prefix="/api/projects/{project_id}/questions", tags=["Questions"])


@router.get("")
def get_project_questions(
    project_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
    db: Database = Depends(get_db),
) -> dict[str, Any]:
    _get_owned_project_doc(db, user_id=current_user["userId"], project_id=project_id)
    items = list_questions(db, user_id=current_user["userId"], project_id=project_id)
    return {"questions": items}


@router.post("", status_code=status.HTTP_201_CREATED)
def add_question(
    project_id: str,
    payload: QuestionCreateRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
    db: Database = Depends(get_db),
) -> dict[str, Any]:
    project = _get_owned_project_doc(db, user_id=current_user["userId"], project_id=project_id)
    item = create_question(
        db,
        user_id=current_user["userId"],
        project_id=project_id,
        project_name=project["projectName"],
        question_text=payload.questionText,
        priority=payload.priority,
        rationale=payload.rationale,
    )
    return {"question": item}


@router.patch("/{question_id}")
def edit_question(
    project_id: str,
    question_id: str,
    payload: QuestionUpdateRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
    db: Database = Depends(get_db),
) -> dict[str, Any]:
    project = _get_owned_project_doc(db, user_id=current_user["userId"], project_id=project_id)
    item = update_question(
        db,
        user_id=current_user["userId"],
        project_id=project_id,
        project_name=project["projectName"],
        question_id=question_id,
        question_text=payload.questionText,
        priority=payload.priority,
        rationale=payload.rationale,
        answer=payload.answer,
        status_val=payload.status,
    )
    return {"question": item}


@router.delete("/{question_id}")
def remove_question(
    project_id: str,
    question_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
    db: Database = Depends(get_db),
) -> dict[str, Any]:
    project = _get_owned_project_doc(db, user_id=current_user["userId"], project_id=project_id)
    delete_question(
        db,
        user_id=current_user["userId"],
        project_id=project_id,
        project_name=project["projectName"],
        question_id=question_id,
    )
    return {"deleted": True, "questionId": question_id}
