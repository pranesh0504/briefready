import uuid
from datetime import datetime, timezone
from typing import Any

from fastapi import status
from pymongo.database import Database
from pymongo.errors import DuplicateKeyError

from app.core.exceptions import AppError
from app.core.security import create_access_token, hash_password, verify_password
from app.services.activity_service import log_activity


def register_user(db: Database, *, name: str, email: str, password: str) -> dict[str, Any]:
    user_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc).isoformat()
    user_doc = {
        "userId": user_id,
        "name": name,
        "email": email,
        "passwordHash": hash_password(password),
        "createdAt": now,
    }
    try:
        db.users.insert_one(dict(user_doc))
    except DuplicateKeyError as exc:
        raise AppError(
            status_code=status.HTTP_409_CONFLICT,
            message="An account with this email already exists.",
            error_code="EMAIL_EXISTS",
        ) from exc

    log_activity(
        db,
        user_id=user_id,
        action_type="account_created",
        summary="Created BriefReady account.",
    )
    token = create_access_token(user_id, email)
    return {
        "accessToken": token,
        "user": {
            "userId": user_id,
            "name": name,
            "email": email,
            "createdAt": now,
        },
    }


def login_user(db: Database, *, email: str, password: str) -> dict[str, Any]:
    user = db.users.find_one({"email": email})
    if not user or not verify_password(password, user.get("passwordHash", "")):
        raise AppError(
            status_code=status.HTTP_401_UNAUTHORIZED,
            message="Invalid email or password.",
            error_code="INVALID_CREDENTIALS",
        )
    token = create_access_token(user["userId"], user["email"])
    return {
        "accessToken": token,
        "user": {
            "userId": user["userId"],
            "name": user["name"],
            "email": user["email"],
            "createdAt": user["createdAt"],
        },
    }


def update_user_profile(db: Database, *, user_id: str, name: str) -> dict[str, Any]:
    db.users.update_one({"userId": user_id}, {"$set": {"name": name}})
    updated = db.users.find_one({"userId": user_id}, {"passwordHash": 0, "_id": 0})
    if not updated:
        raise AppError(
            status_code=status.HTTP_404_NOT_FOUND,
            message="Account not found.",
            error_code="NOT_FOUND",
        )
    log_activity(
        db,
        user_id=user_id,
        action_type="profile_updated",
        summary="Updated account display name.",
    )
    return updated


def change_user_password(
    db: Database,
    *,
    user_id: str,
    current_password: str,
    new_password: str,
) -> None:
    user = db.users.find_one({"userId": user_id})
    if not user or not verify_password(current_password, user.get("passwordHash", "")):
        raise AppError(
            status_code=status.HTTP_400_BAD_REQUEST,
            message="Current password is incorrect.",
            error_code="INVALID_PASSWORD",
        )
    db.users.update_one(
        {"userId": user_id},
        {"$set": {"passwordHash": hash_password(new_password)}},
    )
    log_activity(
        db,
        user_id=user_id,
        action_type="password_changed",
        summary="Changed account password.",
    )
