import uuid
from datetime import datetime, timezone
from typing import Any, Optional

from pymongo.database import Database


def log_activity(
    db: Database,
    *,
    user_id: str,
    action_type: str,
    summary: str,
    project_id: Optional[str] = None,
    project_name: Optional[str] = None,
) -> dict[str, Any]:
    doc: dict[str, Any] = {
        "activityId": str(uuid.uuid4()),
        "userId": user_id,
        "projectId": project_id,
        "projectName": project_name,
        "actionType": action_type,
        "summary": summary,
        "createdAt": datetime.now(timezone.utc).isoformat(),
    }
    db.activities.insert_one(dict(doc))
    return doc


def list_recent_activities(db: Database, user_id: str, limit: int = 12) -> list[dict[str, Any]]:
    cursor = (
        db.activities.find({"userId": user_id}, {"_id": 0})
        .sort("createdAt", -1)
        .limit(limit)
    )
    return list(cursor)
