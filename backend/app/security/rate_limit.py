import hashlib
import time
from collections import defaultdict, deque
from threading import Lock

from fastapi import HTTPException, Request, status
from redis.exceptions import RedisError

from backend.app.config import settings

_local_requests: dict[tuple[str, str], deque[float]] = defaultdict(deque)
_local_lock = Lock()


class RateLimiter:
    def __init__(self, scope: str, limit: int, window_seconds: int):
        self.scope = scope
        self.limit = limit
        self.window_seconds = window_seconds

    async def __call__(self, request: Request) -> None:
        client_host = request.client.host if request.client else "unknown"
        now = time.time()
        if settings.APP_ENV.lower() == "production":
            await self._check_redis(request, client_host, now)
        else:
            self._check_local(client_host, now)

    async def _check_redis(self, request: Request, client_host: str, now: float) -> None:
        redis_client = getattr(request.app.state, "redis", None)
        if redis_client is None:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Rate limiting is unavailable",
                headers={"Retry-After": str(self.window_seconds)},
            )

        bucket = int(now // self.window_seconds)
        ip_digest = hashlib.sha256(client_host.encode("utf-8")).hexdigest()
        key = f"cuort:rate:{self.scope}:{ip_digest}:{bucket}"
        try:
            count = int(await redis_client.eval(
                "local count = redis.call('INCR', KEYS[1]); "
                "if count == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]); end; "
                "return count",
                1,
                key,
                self.window_seconds + 1,
            ))
        except RedisError as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Rate limiting is unavailable",
                headers={"Retry-After": str(self.window_seconds)},
            ) from exc

        if count > self.limit:
            retry_after = self.window_seconds - int(now % self.window_seconds)
            raise self._limit_exceeded(retry_after)

    def _check_local(self, client_host: str, now: float) -> None:
        key = (self.scope, client_host)
        cutoff = now - self.window_seconds
        with _local_lock:
            requests = _local_requests[key]
            while requests and requests[0] <= cutoff:
                requests.popleft()
            if len(requests) >= self.limit:
                retry_after = max(1, int(self.window_seconds - (now - requests[0])))
                raise self._limit_exceeded(retry_after)
            requests.append(now)

    @staticmethod
    def _limit_exceeded(retry_after: int) -> HTTPException:
        return HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many requests. Please try again later.",
            headers={"Retry-After": str(retry_after)},
        )


REGISTER_LIMITER = RateLimiter("register", limit=3, window_seconds=3600)
LOGIN_LIMITER = RateLimiter("login", limit=10, window_seconds=60)
TICKET_CREATE_LIMITER = RateLimiter("ticket-create", limit=10, window_seconds=60)
KNOWLEDGE_UPLOAD_LIMITER = RateLimiter("knowledge-upload", limit=5, window_seconds=3600)
KNOWLEDGE_SEARCH_LIMITER = RateLimiter("knowledge-search", limit=30, window_seconds=60)
TICKET_ANALYZE_LIMITER = RateLimiter("ticket-analyze", limit=5, window_seconds=60)
TICKET_MESSAGE_LIMITER = RateLimiter("ticket-message", limit=30, window_seconds=60)
TICKET_ESCALATE_LIMITER = RateLimiter("ticket-escalate", limit=10, window_seconds=60)
