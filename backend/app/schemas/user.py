import uuid
from datetime import datetime
from pydantic import BaseModel, EmailStr, Field, ConfigDict
from backend.app.models.user import UserRole

class UserBase(BaseModel):
    email: EmailStr
    full_name: str

class UserCreate(UserBase):
    password: str = Field(..., min_length=12, max_length=128, description="Password must be 12 to 128 characters")

    model_config = ConfigDict(extra="forbid")

class StaffCreate(BaseModel):
    email: EmailStr
    full_name: str = Field(..., min_length=2, max_length=100)
    password: str = Field(..., min_length=12, max_length=128, description="Password must be 12 to 128 characters")
    role: UserRole = Field(default=UserRole.SUPPORT_AGENT)

    model_config = ConfigDict(extra="forbid")

class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(..., max_length=128)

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
