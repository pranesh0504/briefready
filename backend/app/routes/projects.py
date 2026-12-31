from typing import Any

from fastapi import APIRouter, Depends, Query, status
from pymongo.database import Database

from app.core.deps import get_current_user, get_db
from app.models.schemas import (
    CreateProjectRequest,
    DeliverableCreateRequest,
    DeliverableUpdateRequest,
    UpdateBriefRequest,
    UpdateProjectRequest,
)
from app.services.project_service import (
    add_deliverable,
    create_project,
    delete_deliverable,
    delete_project,
    get_project_detail,
    list_projects,
    run_analysis_for_project,
    update_deliverable,
    update_project_brief,
    update_project_details,
)

router = APIRouter(prefix="/api/projects", tags=["Projects"])


@router.get("")
def get_projects(
    search: str = Query(default="", max_length=200),
    current_user: dict[str, Any] = Depends(get_current_user),
    db: Database = Depends(get_db),
) -> dict[str, Any]:
    items = list_projects(db, user_id=current_user["userId"], search=search)
    return {"projects": items}


@router.post("", status_code=status.HTTP_201_CREATED)
def create_new_project(
    payload: CreateProjectRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
    db: Database = Depends(get_db),
) -> dict[str, Any]:
    project = create_project(
        db,
        user_id=current_user["userId"],
        project_name=payload.projectName,
        original_request=payload.originalRequest,
        description=payload.description,
    )
    if payload.runAnalysis:
        detail = run_analysis_for_project(
            db,
            user_id=current_user["userId"],
            project_id=project["projectId"],
        )
        return {"project": detail}

    detail = get_project_detail(
        db,
        user_id=current_user["userId"],
        project_id=project["projectId"],
    )
    return {"project": detail}


@router.get("/{project_id}")
def get_project(
    project_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
    db: Database = Depends(get_db),
) -> dict[str, Any]:
    detail = get_project_detail(db, user_id=current_user["userId"], project_id=project_id)
    return {"project": detail}


@router.patch("/{project_id}")
def patch_project(
    project_id: str,
    payload: UpdateProjectRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
    db: Database = Depends(get_db),
) -> dict[str, Any]:
    detail = update_project_details(
        db,
        user_id=current_user["userId"],
        project_id=project_id,
        project_name=payload.projectName,
        description=payload.description,
    )
    return {"project": detail}


@router.delete("/{project_id}", status_code=status.HTTP_200_OK)
def remove_project(
    project_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
    db: Database = Depends(get_db),
) -> dict[str, Any]:
    delete_project(db, user_id=current_user["userId"], project_id=project_id)
    return {"deleted": True, "projectId": project_id}


@router.post("/{project_id}/analyse")
def analyse_project(
    project_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
    db: Database = Depends(get_db),
) -> dict[str, Any]:
    detail = run_analysis_for_project(
        db,
        user_id=current_user["userId"],
        project_id=project_id,
    )
    return {"project": detail}


@router.put("/{project_id}/brief")
def edit_brief(
    project_id: str,
    payload: UpdateBriefRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
    db: Database = Depends(get_db),
) -> dict[str, Any]:
    detail = update_project_brief(
        db,
        user_id=current_user["userId"],
        project_id=project_id,
        brief_data=payload.model_dump(),
    )
    return {"project": detail}


@router.post("/{project_id}/deliverables", status_code=status.HTTP_201_CREATED)
def create_deliverable(
    project_id: str,
    payload: DeliverableCreateRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
    db: Database = Depends(get_db),
) -> dict[str, Any]:
    detail = add_deliverable(
        db,
        user_id=current_user["userId"],
        project_id=project_id,
        title=payload.title,
        linked_requirement=payload.linkedRequirement,
    )
    return {"project": detail}


@router.patch("/{project_id}/deliverables/{deliverable_id}")
def patch_deliverable(
    project_id: str,
    deliverable_id: str,
    payload: DeliverableUpdateRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
    db: Database = Depends(get_db),
) -> dict[str, Any]:
    detail = update_deliverable(
        db,
        user_id=current_user["userId"],
        project_id=project_id,
        deliverable_id=deliverable_id,
        title=payload.title,
        linked_requirement=payload.linkedRequirement,
        completed=payload.completed,
    )
    return {"project": detail}


@router.delete("/{project_id}/deliverables/{deliverable_id}")
def remove_deliverable(
    project_id: str,
    deliverable_id: str,
    current_user: dict[str, Any] = Depends(get_current_user),
    db: Database = Depends(get_db),
) -> dict[str, Any]:
    detail = delete_deliverable(
        db,
        user_id=current_user["userId"],
        project_id=project_id,
        deliverable_id=deliverable_id,
    )
    return {"project": detail}
