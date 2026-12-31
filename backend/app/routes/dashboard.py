from typing import Any

from fastapi import APIRouter, Depends
from pymongo.database import Database

from app.core.deps import get_current_user, get_db
from app.services.dashboard_service import get_dashboard_overview

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("")
def dashboard(
    current_user: dict[str, Any] = Depends(get_current_user),
    db: Database = Depends(get_db),
) -> dict[str, Any]:
    return get_dashboard_overview(db, user_id=current_user["userId"])
