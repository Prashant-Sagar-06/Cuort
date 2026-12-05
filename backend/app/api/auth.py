from typing import Optional
from fastapi import APIRouter, Cookie, Depends, HTTPException, Request, Response, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from backend.app.database import get_db
from backend.app.models.user import User, UserRole
from backend.app.schemas.user import UserCreate, UserLogin, UserResponse, SessionResponse, Token
from backend.app.security.passwords import hash_password, verify_password
from backend.app.security.jwt import create_access_token
from backend.app.security.deps import (
    ACCESS_TOKEN_COOKIE_NAME,
    get_current_user,
    oauth2_scheme,
    revoke_token_in_redis,
)
from backend.app.security.rate_limit import LOGIN_LIMITER, REGISTER_LIMITER
from backend.app.config import settings

router = APIRouter()

@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(REGISTER_LIMITER)]
)
def register(user_in: UserCreate, db: Session = Depends(get_db)):
    """Register a new user account."""
    existing_user = db.query(User).filter(User.email == user_in.email).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A user with this email already exists"
        )
    
    new_user = User(
        email=user_in.email,
        full_name=user_in.full_name,
        hashed_password=hash_password(user_in.password),
        role=UserRole.CUSTOMER
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return new_user

@router.post(
    "/login",
    response_model=SessionResponse,
    dependencies=[Depends(LOGIN_LIMITER)]
)
def login(
    login_data: UserLogin,
    response: Response,
    db: Session = Depends(get_db)
):
    """Authenticate a browser session using an HttpOnly cookie."""
    user = db.query(User).filter(User.email == login_data.email).first()
    if not user or not verify_password(login_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Inactive user account"
        )
    
    token = create_access_token(
        data={"sub": str(user.id), "role": user.role.value, "email": user.email}
    )
    response.set_cookie(
        key=ACCESS_TOKEN_COOKIE_NAME,
        value=token,
        httponly=True,
        secure=settings.APP_ENV.lower() == "production",
        samesite="strict",
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        path="/api/v1",
    )
    response.headers["Cache-Control"] = "no-store"
    response.headers["Pragma"] = "no-cache"
    return {"user": user}

@router.post(
    "/token",
    response_model=Token,
    dependencies=[Depends(LOGIN_LIMITER)]
)
def login_for_access_token(
    response: Response,
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db)
):
    """
    OAuth2 compatible token login for Swagger UI Authorize modal.
    Accepts 'username' (which is the email) and 'password'.
    """
    normalized_username = (form_data.username or "").strip().lower()
    user = db.query(User).filter(User.email == normalized_username).first()
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Inactive user account"
        )
    
    token = create_access_token(
        data={"sub": str(user.id), "role": user.role.value, "email": user.email}
    )
    response.headers["Cache-Control"] = "no-store"
    response.headers["Pragma"] = "no-cache"
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": user
    }

@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(
    request: Request,
    response: Response,
    token: Optional[str] = Depends(oauth2_scheme),
    access_token: Optional[str] = Cookie(default=None, alias=ACCESS_TOKEN_COOKIE_NAME),
):
    await revoke_token_in_redis(request, token or access_token)
    response.delete_cookie(
        key=ACCESS_TOKEN_COOKIE_NAME,
        path="/api/v1",
        httponly=True,
        secure=settings.APP_ENV.lower() == "production",
        samesite="strict",
    )


@router.post("/refresh", response_model=SessionResponse)
async def refresh_access_token(
    request: Request,
    response: Response,
    token: Optional[str] = Depends(oauth2_scheme),
    access_token: Optional[str] = Cookie(default=None, alias=ACCESS_TOKEN_COOKIE_NAME),
    current_user: User = Depends(get_current_user),
):
    """
    Refresh access token for authenticated user.
    Revokes the prior token, clears the old cookie, and issues a fresh HttpOnly cookie.
    """
    await revoke_token_in_redis(request, token or access_token)
    response.delete_cookie(
        key=ACCESS_TOKEN_COOKIE_NAME,
        path="/api/v1",
        httponly=True,
        secure=settings.APP_ENV.lower() == "production",
        samesite="strict",
    )

    new_token = create_access_token(
        data={"sub": str(current_user.id), "role": current_user.role.value, "email": current_user.email}
    )
    response.set_cookie(
        key=ACCESS_TOKEN_COOKIE_NAME,
        value=new_token,
        httponly=True,
        secure=settings.APP_ENV.lower() == "production",
        samesite="strict",
        max_age=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        path="/api/v1",
    )
    response.headers["Cache-Control"] = "no-store"
    response.headers["Pragma"] = "no-cache"
    return {"user": current_user}

@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(get_current_user)):
    """Retrieve current authenticated user profile."""
    return current_user
