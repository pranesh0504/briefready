import os
import secrets
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


class Settings:
    MONGODB_URI: str = os.getenv("MONGODB_URI", "mongodb://127.0.0.1:27017").strip()
    MONGODB_DB_NAME: str = os.getenv("MONGODB_DB_NAME", "briefready").strip()

    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "").strip()
    GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip()

    # Fallback ephemeral secret prevents silent hardcoded secret risk; users should set JWT_SECRET_KEY in .env
    JWT_SECRET_KEY: str = os.getenv("JWT_SECRET_KEY", "").strip() or secrets.token_urlsafe(32)
    JWT_SECRET_FROM_ENV: bool = bool(os.getenv("JWT_SECRET_KEY", "").strip())
    JWT_ALGORITHM: str = os.getenv("JWT_ALGORITHM", "HS256").strip()
    JWT_EXPIRE_MINUTES: int = int(os.getenv("JWT_EXPIRE_MINUTES", "1440"))

    CORS_ORIGINS: list[str] = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        ).split(",")
        if origin.strip()
    ]

    MAX_VERIFICATION_RETRIES: int = max(0, min(3, int(os.getenv("MAX_VERIFICATION_RETRIES", "2"))))

    def is_gemini_configured(self) -> bool:
        key = self.GEMINI_API_KEY
        return bool(key) and key != "your_gemini_api_key_here"


settings = Settings()
