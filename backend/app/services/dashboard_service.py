from typing import Any

from pymongo.database import Database

from app.services.activity_service import list_recent_activities
from app.services.project_service import _enrich_project_summary


def get_dashboard_overview(db: Database, *, user_id: str) -> dict[str, Any]:
    total_projects = db.projects.count_documents({"userId": user_id})
    analysed_projects = db.projects.count_documents({
        "userId": user_id,
        "analysisStatus": "completed",
    })
    failed_projects = db.projects.count_documents({
        "userId": user_id,
        "analysisStatus": "failed",
    })

    # Projects with at least one unanswered blocker question
    blocker_project_ids = db.questions.distinct(
        "projectId",
        {
            "userId": user_id,
            "priority": "blocker",
            "status": "unanswered",
        },
    )
    pending_clarification_count = len(blocker_project_ids)

    recently_created_docs = list(
        db.projects.find({"userId": user_id}, {"_id": 0})
        .sort("createdAt", -1)
        .limit(5)
    )
    recently_updated_docs = list(
        db.projects.find({"userId": user_id}, {"_id": 0})
        .sort("updatedAt", -1)
        .limit(5)
    )

    activities = list_recent_activities(db, user_id=user_id, limit=12)

    return {
        "stats": {
            "totalProjects": total_projects,
            "analysedProjects": analysed_projects,
            "pendingClarification": pending_clarification_count,
            "failedAnalyses": failed_projects,
        },
        "recentlyCreated": [_enrich_project_summary(db, d) for d in recently_created_docs],
        "recentlyUpdated": [_enrich_project_summary(db, d) for d in recently_updated_docs],
        "recentActivity": activities,
    }
