from typing import Any

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pymongo.database import Database
from pymongo.errors import PyMongoError

from app.core.exceptions import DatabaseUnavailableError
from app.core.security import decode_access_token
from app.database import db_manager

bearer_scheme = HTTPBearer(auto_error=False)


def get_db() -> Database:
    try:
        return db_manager.get_db()
    except PyMongoError as exc:
        raise DatabaseUnavailableError(
            "Unable to connect to MongoDB. Ensure the database service is running."
        ) from exc


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Database = Depends(get_db),
) -> dict[str, Any]:
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"message": "Authentication required.", "code": "UNAUTHORIZED"},
        )
    try:
        payload = decode_access_token(credentials.credentials)
    except jwt.ExpiredSignatureError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"message": "Your session has expired. Please sign in again.", "code": "TOKEN_EXPIRED"},
        ) from exc
    except jwt.InvalidTokenError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"message": "Invalid authentication token.", "code": "INVALID_TOKEN"},
        ) from exc

    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"message": "Invalid token payload.", "code": "INVALID_TOKEN"},
        )

    try:
        user = db.users.find_one({"userId": user_id}, {"passwordHash": 0, "_id": 0})
    except PyMongoError as exc:
        raise DatabaseUnavailableError() from exc

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail={"message": "Account not found.", "code": "UNAUTHORIZED"},
        )
    return user
