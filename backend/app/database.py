import logging
from pathlib import Path
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import declarative_base, sessionmaker
from backend.app.config import settings

logger = logging.getLogger(__name__)

# Production-grade connection pool configuration
# pool_size: Number of connections to keep open
# max_overflow: Additional connections to allow during peak
# pool_timeout: Seconds to wait for a connection from the pool
# pool_recycle: Recycle connections after this many seconds (prevents stale connections)
# pool_pre_ping: Validate connections before use
engine = create_engine(
    settings.DATABASE_URL,
    pool_size=getattr(settings, "DB_POOL_SIZE", 10),
    max_overflow=getattr(settings, "DB_MAX_OVERFLOW", 20),
    pool_timeout=getattr(settings, "DB_POOL_TIMEOUT", 30),
    pool_recycle=getattr(settings, "DB_POOL_RECYCLE", 3600),
    pool_pre_ping=True,
    echo=False
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def init_db():
    """Ensure pgvector extension is enabled and initialize schema via Alembic on fresh databases."""
    import backend.app.models  # noqa: F401

    with engine.connect() as conn:
        conn.execute(text("CREATE EXTENSION IF NOT EXISTS vector;"))
        conn.commit()

    inspector = inspect(engine)
    if not inspector.has_table("users"):
        from alembic import command
        from alembic.config import Config

        alembic_ini = Path(__file__).resolve().parent.parent / "alembic" / "alembic.ini"
        alembic_cfg = Config(str(alembic_ini))
        command.upgrade(alembic_cfg, "head")
        logger.info("Fresh database detected - applied Alembic migrations to head.")
    else:
        logger.info("Database initialized - pgvector extension enabled.")

def get_db():
    """Dependency that provides a database session per request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
