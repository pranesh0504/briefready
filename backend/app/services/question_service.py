import uuid
from datetime import datetime, timezone
from typing import Any, Optional

from fastapi import status
from pymongo.database import Database

from app.core.exceptions import AppError
from app.services.activity_service import log_activity


def _touch_project(db: Database, project_id: str, user_id: str) -> None:
    now = datetime.now(timezone.utc).isoformat()
    db.projects.update_one(
        {"projectId": project_id, "userId": user_id},
        {"$set": {"updatedAt": now}},
    )


def list_questions(db: Database, *, user_id: str, project_id: str) -> list[dict[str, Any]]:
    return list(
        db.questions.find({"userId": user_id, "projectId": project_id}, {"_id": 0})
        .sort("createdAt", 1)
    )


def replace_ai_questions(
    db: Database,
    *,
    user_id: str,
    project_id: str,
    ai_questions: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    """Replace only previously AI-generated unanswered questions, preserving user-added or answered questions."""
    db.questions.delete_many({
        "userId": user_id,
        "projectId": project_id,
        "source": "ai",
        "status": "unanswered",
    })
    existing_texts = {
        q["questionText"].strip().lower()
        for q in db.questions.find(
            {"userId": user_id, "projectId": project_id},
            {"questionText": 1, "_id": 0},
        )
    }
    now = datetime.now(timezone.utc).isoformat()
    docs: list[dict[str, Any]] = []
    for item in ai_questions:
        text = item["questionText"].strip()
        if not text or text.lower() in existing_texts:
            continue
        existing_texts.add(text.lower())
        docs.append({
            "questionId": str(uuid.uuid4()),
            "projectId": project_id,
            "userId": user_id,
            "questionText": text,
            "priority": item.get("priority", "important"),
            "rationale": item.get("rationale", ""),
            "answer": "",
            "status": "unanswered",
            "source": "ai",
            "userEdited": False,
            "createdAt": now,
            "updatedAt": now,
        })
    if docs:
        db.questions.insert_many([dict(d) for d in docs])
    return list_questions(db, user_id=user_id, project_id=project_id)


def create_question(
    db: Database,
    *,
    user_id: str,
    project_id: str,
    project_name: str,
    question_text: str,
    priority: str,
    rationale: str = "",
) -> dict[str, Any]:
    now = datetime.now(timezone.utc).isoformat()
    doc = {
        "questionId": str(uuid.uuid4()),
        "projectId": project_id,
        "userId": user_id,
        "questionText": question_text.strip(),
        "priority": priority,
        "rationale": rationale.strip(),
        "answer": "",
        "status": "unanswered",
        "source": "user",
        "userEdited": True,
        "createdAt": now,
        "updatedAt": now,
    }
    db.questions.insert_one(dict(doc))
    _touch_project(db, project_id, user_id)
    log_activity(
        db,
        user_id=user_id,
        project_id=project_id,
        project_name=project_name,
        action_type="question_added",
        summary=f"Added a {priority} clarification question.",
    )
    return doc


def update_question(
    db: Database,
    *,
    user_id: str,
    project_id: str,
    project_name: str,
    question_id: str,
    question_text: Optional[str] = None,
    priority: Optional[str] = None,
    rationale: Optional[str] = None,
    answer: Optional[str] = None,
    status_val: Optional[str] = None,
) -> dict[str, Any]:
    existing = db.questions.find_one(
        {"questionId": question_id, "projectId": project_id, "userId": user_id},
        {"_id": 0},
    )
    if not existing:
        raise AppError(
            status_code=status.HTTP_404_NOT_FOUND,
            message="Clarification question not found.",
            error_code="QUESTION_NOT_FOUND",
        )

    updates: dict[str, Any] = {"updatedAt": datetime.now(timezone.utc).isoformat()}
    if question_text is not None:
        updates["questionText"] = question_text.strip()
        updates["userEdited"] = True
    if priority is not None:
        updates["priority"] = priority
        updates["userEdited"] = True
    if rationale is not None:
        updates["rationale"] = rationale.strip()
        updates["userEdited"] = True
    if answer is not None:
        updates["answer"] = answer.strip()
    if status_val is not None:
        updates["status"] = status_val
    elif answer is not None and answer.strip() and existing.get("status") != "answered":
        updates["status"] = "answered"

    db.questions.update_one(
        {"questionId": question_id, "projectId": project_id, "userId": user_id},
        {"$set": updates},
    )
    _touch_project(db, project_id, user_id)

    action = "question_answered" if updates.get("status") == "answered" and existing.get("status") != "answered" else "question_updated"
    log_activity(
        db,
        user_id=user_id,
        project_id=project_id,
        project_name=project_name,
        action_type=action,
        summary=(
            "Marked a clarification question as answered."
            if action == "question_answered"
            else "Updated a clarification question."
        ),
    )

    updated = db.questions.find_one(
        {"questionId": question_id, "projectId": project_id, "userId": user_id},
        {"_id": 0},
    )
    assert updated is not None
    return updated


def delete_question(
    db: Database,
    *,
    user_id: str,
    project_id: str,
    project_name: str,
    question_id: str,
) -> None:
    res = db.questions.delete_one(
        {"questionId": question_id, "projectId": project_id, "userId": user_id}
    )
    if res.deleted_count == 0:
        raise AppError(
            status_code=status.HTTP_404_NOT_FOUND,
            message="Clarification question not found.",
            error_code="QUESTION_NOT_FOUND",
        )
    _touch_project(db, project_id, user_id)
    log_activity(
        db,
        user_id=user_id,
        project_id=project_id,
        project_name=project_name,
        action_type="question_deleted",
        summary="Removed a clarification question.",
    )
