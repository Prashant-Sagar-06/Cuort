import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from redis.asyncio import Redis

from backend.app.config import settings
from backend.app.database import init_db
from backend.app.api import auth, tickets, knowledge, admin
from backend.app.security.deps import ACCESS_TOKEN_COOKIE_NAME
from backend.app.agents.utils import is_groq_key_configured

logger = logging.getLogger(__name__)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize DB tables and pgvector extension on startup
    init_db()
    redis_client = Redis.from_url(settings.REDIS_URL, decode_responses=True)
    app.state.redis = redis_client
    try:
        if settings.APP_ENV.lower() == "production":
            await redis_client.ping()
        yield
    finally:
        try:
            await redis_client.aclose()
        finally:
            app.state.redis = None

app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    description="Cuort: AI-Powered Customer Support Orchestrator API",
    docs_url=None if settings.APP_ENV.lower() == "production" else "/docs",
    redoc_url=None if settings.APP_ENV.lower() == "production" else "/redoc",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    response.headers["Content-Security-Policy"] = "default-src 'self'; frame-ancestors 'none';"
    return response

@app.middleware("http")
async def enforce_request_origin(request: Request, call_next):
    if request.method not in {"GET", "HEAD", "OPTIONS"}:
        origin = request.headers.get("origin")
        has_cookie_session = bool(request.cookies.get(ACCESS_TOKEN_COOKIE_NAME))
        is_bearer_request = bool(request.headers.get("authorization"))
        if origin and origin not in settings.CORS_ORIGINS:
            return JSONResponse(status_code=403, content={"detail": "Origin not allowed"})
        if has_cookie_session and not is_bearer_request and origin not in settings.CORS_ORIGINS:
            return JSONResponse(status_code=403, content={"detail": "Origin not allowed"})
    return await call_next(request)

@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    if isinstance(exc, HTTPException):
        return JSONResponse(
            status_code=exc.status_code,
            content={"detail": exc.detail},
            headers=getattr(exc, "headers", None)
        )
    logger.exception("Unhandled server exception: %s", exc)
    return JSONResponse(
        status_code=500,
        content={"detail": "An internal server error occurred. Please try again later."}
    )

# Include Routers
app.include_router(auth.router, prefix="/api/v1/auth", tags=["Authentication"])
app.include_router(tickets.router, prefix="/api/v1/tickets", tags=["Tickets"])
app.include_router(knowledge.router, prefix="/api/v1/knowledge", tags=["Knowledge Base"])
app.include_router(admin.router, prefix="/api/v1/admin", tags=["Admin Analytics"])

@app.get("/")
def root():
    return {
        "message": f"Welcome to {settings.APP_NAME} AI API",
        "docs": None if settings.APP_ENV.lower() == "production" else "/docs",
        "health": "/api/v1/health"
    }

async def _run_dependency_checks() -> dict:
    """Run database, Redis, and LLM configuration checks."""
    import time
    from sqlalchemy import text

    checks = {}
    ready = True

    try:
        from backend.app.database import engine
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        checks["database"] = {"status": "ok"}
    except Exception:
        checks["database"] = {"status": "error", "error": "DB unavailable"}
        ready = False

    try:
        redis = getattr(app.state, "redis", None)
        if redis is not None:
            start = time.time()
            await redis.ping()
            latency = round((time.time() - start) * 1000, 2)
            checks["redis"] = {"status": "ok", "latency_ms": latency}
        else:
            checks["redis"] = {"status": "not_configured"}
            if settings.APP_ENV.lower() == "production":
                ready = False
    except Exception:
        checks["redis"] = {"status": "error", "error": "Redis unavailable"}
        if settings.APP_ENV.lower() == "production":
            ready = False

    if is_groq_key_configured(settings.GROQ_API_KEY):
        checks["llm_api_key"] = {"status": "configured"}
    else:
        checks["llm_api_key"] = {
            "status": "missing",
            "warning": "GROQ_API_KEY not set or using placeholder",
        }

    return {"ready": ready, "checks": checks, "timestamp": time.time()}


@app.get("/api/v1/health")
async def health_check():
    """Comprehensive system health check - validates db, redis, and LLM key configuration."""
    result = await _run_dependency_checks()
    payload = {
        "status": "ok" if result["ready"] else "degraded",
        "app": settings.APP_NAME,
        "checks": result["checks"],
        "timestamp": result["timestamp"],
    }
    return JSONResponse(content=payload, status_code=200)


@app.get("/api/v1/ready")
async def readiness_check():
    """Readiness probe - returns 200 only when required dependencies are accessible."""
    result = await _run_dependency_checks()
    status_code = 200 if result["ready"] else 503
    payload = {
        "status": "ready" if result["ready"] else "not_ready",
        "app": settings.APP_NAME,
        "checks": result["checks"],
        "timestamp": result["timestamp"],
    }
    return JSONResponse(content=payload, status_code=status_code)
