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

logger = logging.getLogger(__name__)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize DB tables and pgvector extension on startup
    init_db()
    app.state.redis = Redis.from_url(settings.REDIS_URL, decode_responses=True)
    try:
        if settings.APP_ENV.lower() == "production":
            await app.state.redis.ping()
        yield
    finally:
        await app.state.redis.aclose()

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
    response.headers["X-XSS-Protection"] = "1; mode=block"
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
        "docs": "/docs",
        "health": "/api/v1/health"
    }

@app.get("/api/v1/health")
def health_check():
    return {"status": "ok", "app": settings.APP_NAME, "env": settings.APP_ENV}
