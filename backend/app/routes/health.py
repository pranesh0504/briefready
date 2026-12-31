from typing import Any

from fastapi import APIRouter

from app.config import settings
from app.database import db_manager

router = APIRouter(prefix="/api/health", tags=["Health"])


@router.get("")
def health_check() -> dict[str, Any]:
    mongo_ok = db_manager.ping()
    gemini_ok = settings.is_gemini_configured()
    return {
        "status": "ok" if mongo_ok else "degraded",
        "databaseConnected": mongo_ok,
        "databaseName": settings.MONGODB_DB_NAME,
        "geminiConfigured": gemini_ok,
        "geminiModel": settings.GEMINI_MODEL,
    }
