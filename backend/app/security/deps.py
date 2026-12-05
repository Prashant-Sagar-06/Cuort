import time
import uuid
from typing import List, Optional
from fastapi import Cookie, Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordBearer
from redis.exceptions import RedisError
from sqlalchemy.orm import Session

from backend.app.config import settings
from backend.app.database import get_db
from backend.app.models.user import User, UserRole
from backend.app.security.jwt import decode_access_token

ACCESS_TOKEN_COOKIE_NAME = "cuort_access_token"
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/token", auto_error=False)


async def revoke_token_in_redis(request: Request, token: Optional[str]) -> None:
    """Record a token's jti in Redis until its expiration when Redis is available."""
    if not token:
        return
    payload = decode_access_token(token)
    if not payload or not payload.get("jti"):
        return

    redis_client = getattr(request.app.state, "redis", None)
    if redis_client is None:
        return

    exp = payload.get("exp")
    ttl = max(1, int(exp - time.time())) if isinstance(exp, (int, float)) else settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60
    try:
        await redis_client.setex(f"cuort:revoked:{payload['jti']}", ttl, "1")
    except RedisError:
        if settings.APP_ENV.lower() == "production":
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Session revocation service is unavailable",
            )


async def get_current_user(
    request: Request,
    token: Optional[str] = Depends(oauth2_scheme),
    access_token: Optional[str] = Cookie(default=None, alias=ACCESS_TOKEN_COOKIE_NAME),
    db: Session = Depends(get_db)
) -> User:
    """Validate a Bearer token or the browser's HttpOnly session cookie."""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )

    auth_token = token or access_token
    if not auth_token:
        raise credentials_exception

    payload = decode_access_token(auth_token)
    if payload is None:
        raise credentials_exception

    jti = payload.get("jti")
    redis_client = getattr(request.app.state, "redis", None)
    if jti and redis_client is not None:
        try:
            if await redis_client.get(f"cuort:revoked:{jti}"):
                raise credentials_exception
        except RedisError:
            if settings.APP_ENV.lower() == "production":
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail="Session verification service is unavailable",
                )

    user_id_str: Optional[str] = payload.get("sub")
    if not user_id_str:
        raise credentials_exception

    try:
        user_id = uuid.UUID(user_id_str)
    except ValueError:
        raise credentials_exception

    user = db.query(User).filter(User.id == user_id).first()
    if user is None:
        raise credentials_exception
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Inactive user account",
        )
    return user


def require_role(allowed_roles: List[UserRole]):
    """Role-based access control dependency factory."""
    def role_checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Operation not permitted. Required role: {[r.value for r in allowed_roles]}",
            )
        return current_user
    return role_checker
