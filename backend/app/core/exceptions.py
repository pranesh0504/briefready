from fastapi import HTTPException, status


class AppError(HTTPException):
    def __init__(self, status_code: int, message: str, error_code: str = "APP_ERROR") -> None:
        super().__init__(
            status_code=status_code,
            detail={"message": message, "code": error_code},
        )


class DatabaseUnavailableError(AppError):
    def __init__(self, message: str = "Database connection is currently unavailable.") -> None:
        super().__init__(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            message=message,
            error_code="DATABASE_UNAVAILABLE",
        )


class AIConfigurationError(Exception):
    """Raised when Gemini API is not configured."""


class AIExecutionError(Exception):
    """Raised when Gemini API call or structured parsing fails."""


class VerificationError(Exception):
    """Raised when evidence verification fails unrecoverably."""
