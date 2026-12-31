import copy
import re
import uuid
from datetime import datetime, timezone
from typing import Any, Optional

from fastapi import status
from pymongo.database import Database

from app.agents.workflow import run_requirement_analysis
from app.core.exceptions import AppError
from app.services.activity_service import log_activity
from app.services.question_service import list_questions, replace_ai_questions


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _get_owned_project_doc(db: Database, *, user_id: str, project_id: str) -> dict[str, Any]:
    doc = db.projects.find_one({"projectId": project_id, "userId": user_id}, {"_id": 0})
    if not doc:
        raise AppError(
            status_code=status.HTTP_404_NOT_FOUND,
            message="Project not found.",
            error_code="PROJECT_NOT_FOUND",
        )
    return doc


def _enrich_project_summary(db: Database, doc: dict[str, Any]) -> dict[str, Any]:
    analysis = doc.get("analysisResults") or {}
    confirmed = analysis.get("confirmedRequirements") or []
    unresolved_count = db.questions.count_documents({
        "userId": doc["userId"],
        "projectId": doc["projectId"],
        "status": "unanswered",
    })
    blocker_count = db.questions.count_documents({
        "userId": doc["userId"],
        "projectId": doc["projectId"],
        "status": "unanswered",
        "priority": "blocker",
    })
    deliverables = analysis.get("deliverables") or []
    completed_deliverables = sum(1 for d in deliverables if d.get("completed"))

    return {
        "projectId": doc["projectId"],
        "projectName": doc["projectName"],
        "description": doc.get("description", ""),
        "analysisStatus": doc.get("analysisStatus", "pending"),
        "analysisError": doc.get("analysisError"),
        "confirmedCount": len(confirmed),
        "unresolvedQuestionsCount": unresolved_count,
        "unresolvedBlockerCount": blocker_count,
        "deliverablesTotal": len(deliverables),
        "deliverablesCompleted": completed_deliverables,
        "createdAt": doc["createdAt"],
        "updatedAt": doc["updatedAt"],
        "lastAnalysedAt": doc.get("lastAnalysedAt"),
    }


def list_projects(
    db: Database,
    *,
    user_id: str,
    search: str = "",
) -> list[dict[str, Any]]:
    query: dict[str, Any] = {"userId": user_id}
    if search.strip():
        escaped = re.escape(search.strip())
        query["$or"] = [
            {"projectName": {"$regex": escaped, "$options": "i"}},
            {"description": {"$regex": escaped, "$options": "i"}},
            {"originalRequest": {"$regex": escaped, "$options": "i"}},
        ]
    docs = list(db.projects.find(query, {"_id": 0}).sort("updatedAt", -1))
    return [_enrich_project_summary(db, d) for d in docs]


def create_project(
    db: Database,
    *,
    user_id: str,
    project_name: str,
    original_request: str,
    description: str = "",
) -> dict[str, Any]:
    now = _now_iso()
    project_id = str(uuid.uuid4())
    doc = {
        "projectId": project_id,
        "userId": user_id,
        "projectName": project_name,
        "originalRequest": original_request,  # Immutable client statement
        "description": description,
        "analysisResults": None,
        "originalAnalysisSnapshot": None,  # Immutable snapshot of latest AI run
        "analysisStatus": "pending",
        "analysisError": None,
        "lastAnalysedAt": None,
        "analysisRuns": [],
        "createdAt": now,
        "updatedAt": now,
    }
    db.projects.insert_one(dict(doc))
    log_activity(
        db,
        user_id=user_id,
        project_id=project_id,
        project_name=project_name,
        action_type="project_created",
        summary=f"Created project '{project_name}'.",
    )
    return doc


def get_project_detail(db: Database, *, user_id: str, project_id: str) -> dict[str, Any]:
    doc = _get_owned_project_doc(db, user_id=user_id, project_id=project_id)
    questions = list_questions(db, user_id=user_id, project_id=project_id)
    doc["questions"] = questions
    doc["summary"] = _enrich_project_summary(db, doc)
    return doc


def update_project_details(
    db: Database,
    *,
    user_id: str,
    project_id: str,
    project_name: Optional[str] = None,
    description: Optional[str] = None,
) -> dict[str, Any]:
    existing = _get_owned_project_doc(db, user_id=user_id, project_id=project_id)
    updates: dict[str, Any] = {"updatedAt": _now_iso()}
    if project_name is not None:
        updates["projectName"] = project_name
    if description is not None:
        updates["description"] = description

    db.projects.update_one(
        {"projectId": project_id, "userId": user_id},
        {"$set": updates},
    )
    final_name = updates.get("projectName", existing["projectName"])
    log_activity(
        db,
        user_id=user_id,
        project_id=project_id,
        project_name=final_name,
        action_type="project_updated",
        summary=f"Updated project details for '{final_name}'.",
    )
    return get_project_detail(db, user_id=user_id, project_id=project_id)


def run_analysis_for_project(
    db: Database,
    *,
    user_id: str,
    project_id: str,
) -> dict[str, Any]:
    project = _get_owned_project_doc(db, user_id=user_id, project_id=project_id)
    started_at = _now_iso()

    db.projects.update_one(
        {"projectId": project_id, "userId": user_id},
        {
            "$set": {
                "analysisStatus": "running",
                "analysisError": None,
                "updatedAt": started_at,
            }
        },
    )

    try:
        result = run_requirement_analysis(
            original_request=project["originalRequest"],
            project_description=project.get("description", ""),
        )
    except Exception as exc:
        err_msg = f"Unexpected analysis workflow error: {exc}"
        finished_at = _now_iso()
        db.projects.update_one(
            {"projectId": project_id, "userId": user_id},
            {
                "$set": {
                    "analysisStatus": "failed",
                    "analysisError": err_msg,
                    "updatedAt": finished_at,
                },
                "$push": {
                    "analysisRuns": {
                        "runId": str(uuid.uuid4()),
                        "status": "failed",
                        "startedAt": started_at,
                        "finishedAt": finished_at,
                        "error": err_msg,
                        "trace": [],
                    }
                },
            },
        )
        log_activity(
            db,
            user_id=user_id,
            project_id=project_id,
            project_name=project["projectName"],
            action_type="analysis_failed",
            summary=f"Requirement analysis failed for '{project['projectName']}'.",
        )
        return get_project_detail(db, user_id=user_id, project_id=project_id)

    finished_at = _now_iso()
    fatal_error = result.get("fatal_error")
    trace = result.get("execution_trace") or []

    if fatal_error:
        db.projects.update_one(
            {"projectId": project_id, "userId": user_id},
            {
                "$set": {
                    "analysisStatus": "failed",
                    "analysisError": fatal_error,
                    "updatedAt": finished_at,
                },
                "$push": {
                    "analysisRuns": {
                        "runId": str(uuid.uuid4()),
                        "status": "failed",
                        "startedAt": started_at,
                        "finishedAt": finished_at,
                        "error": fatal_error,
                        "trace": trace,
                    }
                },
            },
        )
        log_activity(
            db,
            user_id=user_id,
            project_id=project_id,
            project_name=project["projectName"],
            action_type="analysis_failed",
            summary=f"Requirement analysis failed for '{project['projectName']}'.",
        )
        return get_project_detail(db, user_id=user_id, project_id=project_id)

    # Save structured verified analysis results
    analysis_payload: dict[str, Any] = {
        "confirmedRequirements": result.get("confirmed_requirements") or [],
        "unclearRequirements": result.get("unclear_requirements") or [],
        "missingDecisions": result.get("missing_decisions") or [],
        "demotedRequirements": result.get("demoted_requirements") or [],
        "rejectedRequirements": result.get("rejected_requirements") or [],
        "verificationSummary": result.get("verification_summary") or {},
        "brief": result.get("brief") or {},
        "deliverables": result.get("deliverables") or [],
        "executionTrace": trace,
        "generatedAt": finished_at,
    }

    ai_questions = result.get("clarification_questions") or []
    snapshot = copy.deepcopy(analysis_payload)
    snapshot["clarificationQuestions"] = copy.deepcopy(ai_questions)

    db.projects.update_one(
        {"projectId": project_id, "userId": user_id},
        {
            "$set": {
                "analysisResults": analysis_payload,
                "originalAnalysisSnapshot": snapshot,
                "analysisStatus": "completed",
                "analysisError": None,
                "lastAnalysedAt": finished_at,
                "updatedAt": finished_at,
            },
            "$push": {
                "analysisRuns": {
                    "runId": str(uuid.uuid4()),
                    "status": "completed",
                    "startedAt": started_at,
                    "finishedAt": finished_at,
                    "error": None,
                    "confirmedCount": len(analysis_payload["confirmedRequirements"]),
                    "unclearCount": len(analysis_payload["unclearRequirements"]),
                    "retriesUsed": (analysis_payload["verificationSummary"] or {}).get("retriesUsed", 0),
                    "trace": trace,
                }
            },
        },
    )

    replace_ai_questions(
        db,
        user_id=user_id,
        project_id=project_id,
        ai_questions=ai_questions,
    )

    log_activity(
        db,
        user_id=user_id,
        project_id=project_id,
        project_name=project["projectName"],
        action_type="analysis_completed",
        summary=(
            f"Completed analysis for '{project['projectName']}' "
            f"({len(analysis_payload['confirmedRequirements'])} confirmed, "
            f"{len(analysis_payload['unclearRequirements'])} unclear)."
        ),
    )
    return get_project_detail(db, user_id=user_id, project_id=project_id)


def update_project_brief(
    db: Database,
    *,
    user_id: str,
    project_id: str,
    brief_data: dict[str, Any],
) -> dict[str, Any]:
    project = _get_owned_project_doc(db, user_id=user_id, project_id=project_id)
    if not project.get("analysisResults"):
        raise AppError(
            status_code=status.HTTP_400_BAD_REQUEST,
            message="Run requirement analysis before editing the project brief.",
            error_code="NO_ANALYSIS",
        )
    now = _now_iso()
    updated_brief = {
        "objective": brief_data["objective"].strip(),
        "confirmedSummary": [s.strip() for s in brief_data["confirmedSummary"] if s.strip()],
        "scope": brief_data["scope"].strip(),
        "knownConstraints": [s.strip() for s in brief_data["knownConstraints"] if s.strip()],
        "unresolvedDecisions": [s.strip() for s in brief_data["unresolvedDecisions"] if s.strip()],
        "userEdited": True,
        "userEditedAt": now,
    }
    db.projects.update_one(
        {"projectId": project_id, "userId": user_id},
        {
            "$set": {
                "analysisResults.brief": updated_brief,
                "updatedAt": now,
            }
        },
    )
    log_activity(
        db,
        user_id=user_id,
        project_id=project_id,
        project_name=project["projectName"],
        action_type="brief_updated",
        summary=f"Edited project brief for '{project['projectName']}'.",
    )
    return get_project_detail(db, user_id=user_id, project_id=project_id)


def add_deliverable(
    db: Database,
    *,
    user_id: str,
    project_id: str,
    title: str,
    linked_requirement: str = "",
) -> dict[str, Any]:
    project = _get_owned_project_doc(db, user_id=user_id, project_id=project_id)
    if not project.get("analysisResults"):
        raise AppError(
            status_code=status.HTTP_400_BAD_REQUEST,
            message="Run requirement analysis before managing deliverables.",
            error_code="NO_ANALYSIS",
        )
    now = _now_iso()
    item = {
        "id": f"del-{uuid.uuid4().hex[:8]}",
        "title": title.strip(),
        "linkedRequirement": linked_requirement.strip(),
        "completed": False,
        "source": "user",
        "userEdited": True,
        "updatedAt": now,
    }
    db.projects.update_one(
        {"projectId": project_id, "userId": user_id},
        {
            "$push": {"analysisResults.deliverables": item},
            "$set": {"updatedAt": now},
        },
    )
    log_activity(
        db,
        user_id=user_id,
        project_id=project_id,
        project_name=project["projectName"],
        action_type="deliverable_added",
        summary=f"Added deliverable '{item['title']}'.",
    )
    return get_project_detail(db, user_id=user_id, project_id=project_id)


def update_deliverable(
    db: Database,
    *,
    user_id: str,
    project_id: str,
    deliverable_id: str,
    title: Optional[str] = None,
    linked_requirement: Optional[str] = None,
    completed: Optional[bool] = None,
) -> dict[str, Any]:
    project = _get_owned_project_doc(db, user_id=user_id, project_id=project_id)
    analysis = project.get("analysisResults") or {}
    deliverables = list(analysis.get("deliverables") or [])

    target = None
    for d in deliverables:
        if d.get("id") == deliverable_id:
            target = d
            break
    if target is None:
        raise AppError(
            status_code=status.HTTP_404_NOT_FOUND,
            message="Deliverable item not found.",
            error_code="DELIVERABLE_NOT_FOUND",
        )

    now = _now_iso()
    action_summary = f"Updated deliverable '{target.get('title', '')}'."
    action_type = "deliverable_updated"
    if title is not None:
        target["title"] = title.strip()
        target["userEdited"] = True
    if linked_requirement is not None:
        target["linkedRequirement"] = linked_requirement.strip()
        target["userEdited"] = True
    if completed is not None and completed != target.get("completed"):
        target["completed"] = completed
        action_type = "deliverable_completed" if completed else "deliverable_reopened"
        action_summary = (
            f"Marked deliverable '{target['title']}' as completed."
            if completed
            else f"Reopened deliverable '{target['title']}'."
        )
    target["updatedAt"] = now

    db.projects.update_one(
        {"projectId": project_id, "userId": user_id},
        {
            "$set": {
                "analysisResults.deliverables": deliverables,
                "updatedAt": now,
            }
        },
    )
    log_activity(
        db,
        user_id=user_id,
        project_id=project_id,
        project_name=project["projectName"],
        action_type=action_type,
        summary=action_summary,
    )
    return get_project_detail(db, user_id=user_id, project_id=project_id)


def delete_deliverable(
    db: Database,
    *,
    user_id: str,
    project_id: str,
    deliverable_id: str,
) -> dict[str, Any]:
    project = _get_owned_project_doc(db, user_id=user_id, project_id=project_id)
    analysis = project.get("analysisResults") or {}
    deliverables = list(analysis.get("deliverables") or [])
    new_list = [d for d in deliverables if d.get("id") != deliverable_id]
    if len(new_list) == len(deliverables):
        raise AppError(
            status_code=status.HTTP_404_NOT_FOUND,
            message="Deliverable item not found.",
            error_code="DELIVERABLE_NOT_FOUND",
        )
    now = _now_iso()
    db.projects.update_one(
        {"projectId": project_id, "userId": user_id},
        {
            "$set": {
                "analysisResults.deliverables": new_list,
                "updatedAt": now,
            }
        },
    )
    log_activity(
        db,
        user_id=user_id,
        project_id=project_id,
        project_name=project["projectName"],
        action_type="deliverable_deleted",
        summary="Removed a deliverable item.",
    )
    return get_project_detail(db, user_id=user_id, project_id=project_id)


def delete_project(db: Database, *, user_id: str, project_id: str) -> None:
    project = _get_owned_project_doc(db, user_id=user_id, project_id=project_id)
    db.questions.delete_many({"projectId": project_id, "userId": user_id})
    db.projects.delete_one({"projectId": project_id, "userId": user_id})
    log_activity(
        db,
        user_id=user_id,
        project_id=None,
        project_name=project["projectName"],
        action_type="project_deleted",
        summary=f"Deleted project '{project['projectName']}'.",
    )
