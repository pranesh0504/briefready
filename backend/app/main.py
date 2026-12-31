import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pymongo.errors import PyMongoError

from app.config import settings
from app.database import db_manager
from app.routes import auth, dashboard, health, projects, questions, settings as settings_route

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
logger = logging.getLogger("briefready")


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        db_manager.connect()
    except PyMongoError as exc:
        logger.warning(
            "MongoDB is not reachable at startup (%s). Endpoints will retry on request.",
            exc,
        )
    if not settings.JWT_SECRET_FROM_ENV:
        logger.warning(
            "JWT_SECRET_KEY not set in backend/.env; using ephemeral secret for this session."
        )
    if not settings.is_gemini_configured():
        logger.warning(
            "GEMINI_API_KEY not configured in backend/.env; AI analysis calls will fail with a clear configuration error."
        )
    yield
    db_manager.close()


app = FastAPI(
    title="BriefReady API",
    version="1.0.0",
    description="Dynamic Agentic AI Requirement Analysis Platform",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    messages = []
    for err in exc.errors():
        loc = ".".join(str(x) for x in err.get("loc", []) if x != "body")
        msg = err.get("msg", "Invalid value")
        messages.append(f"{loc}: {msg}" if loc else msg)
    return JSONResponse(
        status_code=422,
        content={"detail": {"message": "; ".join(messages), "code": "VALIDATION_ERROR"}},
    )


@app.exception_handler(PyMongoError)
async def pymongo_exception_handler(request: Request, exc: PyMongoError):
    logger.error("MongoDB error: %s", exc)
    return JSONResponse(
        status_code=503,
        content={
            "detail": {
                "message": "Database operation failed. Ensure MongoDB is running and reachable.",
                "code": "DATABASE_ERROR",
            }
        },
    )


app.include_router(health.router)
app.include_router(auth.router)
app.include_router(dashboard.router)
app.include_router(projects.router)
app.include_router(questions.router)
app.include_router(settings_route.router)


@app.get("/")
def root():
    return {"name": "BriefReady API", "status": "running"}
