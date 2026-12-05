import uuid
from datetime import datetime
from pydantic import BaseModel, EmailStr, Field, ConfigDict, field_validator
from backend.app.models.user import UserRole


def _normalize_email(value: object) -> object:
    if isinstance(value, str):
        return value.strip().lower()
    return value


def _strip_text(value: object) -> object:
    if isinstance(value, str):
        return value.replace("\n", " ").replace("\r", " ").strip()
    return value


class UserBase(BaseModel):
    email: EmailStr
    full_name: str = Field(..., min_length=1, max_length=255)

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, v):
        return _normalize_email(v)

    @field_validator("full_name", mode="before")
    @classmethod
    def normalize_full_name(cls, v):
        return _strip_text(v)


class UserCreate(UserBase):
    password: str = Field(..., min_length=12, max_length=128, description="Password must be 12 to 128 characters")

    model_config = ConfigDict(extra="forbid")


class StaffCreate(BaseModel):
    email: EmailStr
    full_name: str = Field(..., min_length=2, max_length=100)
    password: str = Field(..., min_length=12, max_length=128, description="Password must be 12 to 128 characters")
    role: UserRole = Field(default=UserRole.SUPPORT_AGENT)

    model_config = ConfigDict(extra="forbid")

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, v):
        return _normalize_email(v)

    @field_validator("full_name", mode="before")
    @classmethod
    def normalize_full_name(cls, v):
        return _strip_text(v)


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(..., max_length=128)

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, v):
        return _normalize_email(v)


class UserResponse(UserBase):
    id: uuid.UUID
    role: UserRole
    is_active: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class SessionResponse(BaseModel):
    user: UserResponse


class TokenPayload(BaseModel):
    sub: str
    role: str
    exp: int
