from typing import Any

from fastapi import APIRouter, Depends
from pymongo.database import Database

from app.config import settings
from app.core.deps import get_current_user, get_db
from app.database import db_manager
from app.models.schemas import ChangePasswordRequest, UpdateProfileRequest
from app.services.auth_service import change_user_password, update_user_profile

router = APIRouter(prefix="/api/settings", tags=["Settings"])


@router.get("")
def get_settings_info(
    current_user: dict[str, Any] = Depends(get_current_user),
) -> dict[str, Any]:
    return {
        "user": current_user,
        "system": {
            "databaseConnected": db_manager.ping(),
            "databaseName": settings.MONGODB_DB_NAME,
            "geminiConfigured": settings.is_gemini_configured(),
            "geminiModel": settings.GEMINI_MODEL,
            "maxVerificationRetries": settings.MAX_VERIFICATION_RETRIES,
        },
    }


@router.patch("/profile")
def update_profile(
    payload: UpdateProfileRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
    db: Database = Depends(get_db),
) -> dict[str, Any]:
    updated = update_user_profile(db, user_id=current_user["userId"], name=payload.name)
    return {"user": updated}


@router.post("/password")
def update_password(
    payload: ChangePasswordRequest,
    current_user: dict[str, Any] = Depends(get_current_user),
    db: Database = Depends(get_db),
) -> dict[str, Any]:
    change_user_password(
        db,
        user_id=current_user["userId"],
        current_password=payload.current_password,
        new_password=payload.new_password,
    )
    return {"updated": True}
