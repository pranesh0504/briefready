from typing import Any

from fastapi import APIRouter, Depends, status
from pymongo.database import Database

from app.core.deps import get_current_user, get_db
from app.models.schemas import LoginRequest, RegisterRequest
from app.services.auth_service import login_user, register_user

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Database = Depends(get_db)) -> dict[str, Any]:
    return register_user(db, name=payload.name, email=payload.email, password=payload.password)


@router.post("/login")
def login(payload: LoginRequest, db: Database = Depends(get_db)) -> dict[str, Any]:
    return login_user(db, email=payload.email, password=payload.password)


@router.get("/me")
def me(current_user: dict[str, Any] = Depends(get_current_user)) -> dict[str, Any]:
    return {"user": current_user}
