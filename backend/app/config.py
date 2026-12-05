from pathlib import Path
from typing import Optional
from urllib.parse import urlsplit
from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# Base directory of the project
BASE_DIR = Path(__file__).resolve().parent.parent.parent

class Settings(BaseSettings):
    APP_NAME: str = "Cuort"
    APP_ENV: str = "development"
    CORS_ORIGINS: list[str] = Field(
        default_factory=lambda: [
            "http://localhost:5173",
            "http://127.0.0.1:5173",
        ]
    )
    REDIS_URL: str = "redis://localhost:6379/0"

    # Groq API
    GROQ_API_KEY: Optional[str] = None
    GROQ_MODEL: str = "openai/gpt-oss-120b"

    # PostgreSQL + pgvector
    DATABASE_URL: str = Field(min_length=1)

    # Security & JWT
    JWT_SECRET_KEY: str = Field(min_length=32)
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = Field(default=60, gt=0, le=1440)

    # Embeddings
    EMBEDDING_MODEL: str = "sentence-transformers/all-MiniLM-L6-v2"

    # Knowledge search configuration
    KNOWLEDGE_SEARCH_TOP_K: int = 4
    KNOWLEDGE_SEARCH_MIN_SIMILARITY: float = 0.35

    # Database connection pool configuration
    DB_POOL_SIZE: int = 10
    DB_MAX_OVERFLOW: int = 20
    DB_POOL_TIMEOUT: int = 30
    DB_POOL_RECYCLE: int = 3600

    model_config = SettingsConfigDict(
        env_file=(BASE_DIR / ".env", Path(".env")),
        env_file_encoding="utf-8",
        extra="ignore"
    )

    @model_validator(mode="after")
    def validate_production_origins(self):
        if self.JWT_ALGORITHM != "HS256":
            raise ValueError("JWT_ALGORITHM must be HS256")
        if self.APP_ENV.lower() == "production":
            if not self.CORS_ORIGINS:
                raise ValueError("Production requires at least one CORS origin")
            for origin in self.CORS_ORIGINS:
                # Guard against wildcard CORS in production
                if origin == "*":
                    raise ValueError("Production CORS_ORIGINS must not contain wildcard '*'")
                parsed_origin = urlsplit(origin)
                if (
                    parsed_origin.scheme != "https"
                    or not parsed_origin.hostname
                    or parsed_origin.path not in ("", "/")
                    or parsed_origin.query
                    or parsed_origin.fragment
                ):
                    raise ValueError("Production CORS_ORIGINS must contain exact HTTPS origins")
        return self

settings = Settings()
