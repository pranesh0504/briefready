import re
from typing import Literal, Optional
from pydantic import BaseModel, Field, field_validator

EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


# --- Auth Schemas ---

class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: str = Field(..., min_length=5, max_length=254)
    password: str = Field(..., min_length=8, max_length=128)

    @field_validator("name")
    @classmethod
    def clean_name(cls, v: str) -> str:
        s = v.strip()
        if len(s) < 2:
            raise ValueError("Name must be at least 2 characters.")
        return s

    @field_validator("email")
    @classmethod
    def clean_email(cls, v: str) -> str:
        s = v.strip().lower()
        if not EMAIL_REGEX.match(s):
            raise ValueError("Please enter a valid email address.")
        return s


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=254)
    password: str = Field(..., min_length=1, max_length=128)

    @field_validator("email")
    @classmethod
    def clean_email(cls, v: str) -> str:
        return v.strip().lower()


class UpdateProfileRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)

    @field_validator("name")
    @classmethod
    def clean_name(cls, v: str) -> str:
        s = v.strip()
        if len(s) < 2:
            raise ValueError("Name must be at least 2 characters.")
        return s


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1, max_length=128)
    new_password: str = Field(..., min_length=8, max_length=128)


# --- Project Schemas ---

class CreateProjectRequest(BaseModel):
    projectName: str = Field(..., min_length=2, max_length=160)
    originalRequest: str = Field(..., min_length=10, max_length=15000)
    description: str = Field(default="", max_length=2000)
    runAnalysis: bool = Field(default=True)

    @field_validator("projectName")
    @classmethod
    def clean_project_name(cls, v: str) -> str:
        s = v.strip()
        if len(s) < 2:
            raise ValueError("Project name must be at least 2 characters.")
        return s

    @field_validator("originalRequest")
    @classmethod
    def clean_original_request(cls, v: str) -> str:
        s = v.strip()
        if len(s) < 10:
            raise ValueError("Client request must be at least 10 characters to analyse.")
        return s

    @field_validator("description")
    @classmethod
    def clean_description(cls, v: str) -> str:
        return v.strip()


class UpdateProjectRequest(BaseModel):
    projectName: Optional[str] = Field(default=None, min_length=2, max_length=160)
    description: Optional[str] = Field(default=None, max_length=2000)

    @field_validator("projectName")
    @classmethod
    def clean_project_name(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        s = v.strip()
        if len(s) < 2:
            raise ValueError("Project name must be at least 2 characters.")
        return s

    @field_validator("description")
    @classmethod
    def clean_description(cls, v: Optional[str]) -> Optional[str]:
        return v.strip() if v is not None else None


class UpdateBriefRequest(BaseModel):
    objective: str = Field(..., min_length=1, max_length=3000)
    confirmedSummary: list[str] = Field(default_factory=list)
    scope: str = Field(..., min_length=1, max_length=5000)
    knownConstraints: list[str] = Field(default_factory=list)
    unresolvedDecisions: list[str] = Field(default_factory=list)


class DeliverableCreateRequest(BaseModel):
    title: str = Field(..., min_length=2, max_length=300)
    linkedRequirement: str = Field(default="", max_length=500)


class DeliverableUpdateRequest(BaseModel):
    title: Optional[str] = Field(default=None, min_length=2, max_length=300)
    linkedRequirement: Optional[str] = Field(default=None, max_length=500)
    completed: Optional[bool] = None


# --- Question Schemas ---

class QuestionCreateRequest(BaseModel):
    questionText: str = Field(..., min_length=5, max_length=1000)
    priority: Literal["blocker", "important", "later"] = "important"
    rationale: str = Field(default="", max_length=500)

    @field_validator("questionText")
    @classmethod
    def clean_text(cls, v: str) -> str:
        s = v.strip()
        if len(s) < 5:
            raise ValueError("Question text must be at least 5 characters.")
        return s


class QuestionUpdateRequest(BaseModel):
    questionText: Optional[str] = Field(default=None, min_length=5, max_length=1000)
    priority: Optional[Literal["blocker", "important", "later"]] = None
    rationale: Optional[str] = Field(default=None, max_length=500)
    answer: Optional[str] = Field(default=None, max_length=3000)
    status: Optional[Literal["unanswered", "answered"]] = None
