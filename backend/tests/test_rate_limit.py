import asyncio
from types import SimpleNamespace

import pytest
from fastapi import HTTPException, Request

from backend.app.config import settings
from backend.app.security.rate_limit import RateLimiter


def make_request(app=None):
    scope = {
        "type": "http",
        "method": "POST",
        "scheme": "http",
        "path": "/test",
        "headers": [],
        "client": ("192.0.2.10", 12345),
    }
    if app is not None:
        scope["app"] = app
    return Request(scope)


def test_development_rate_limiter_rejects_excess_requests(monkeypatch):
    monkeypatch.setattr(settings, "APP_ENV", "development")
    limiter = RateLimiter("test-development", limit=2, window_seconds=60)
    request = make_request()

    asyncio.run(limiter(request))
    asyncio.run(limiter(request))
    with pytest.raises(HTTPException) as exc_info:
        asyncio.run(limiter(request))

    assert exc_info.value.status_code == 429
    assert "Retry-After" in exc_info.value.headers


def test_production_rate_limiter_uses_redis_and_fails_closed(monkeypatch):
    monkeypatch.setattr(settings, "APP_ENV", "production")

    class FakeRedis:
        count = 0

        async def eval(self, _script, _key_count, _key, _ttl):
            self.count += 1
            return self.count

    redis_client = FakeRedis()
    app = SimpleNamespace(state=SimpleNamespace(redis=redis_client))
    limiter = RateLimiter("test-production", limit=1, window_seconds=60)
    request = make_request(app)

    asyncio.run(limiter(request))
    with pytest.raises(HTTPException) as exc_info:
        asyncio.run(limiter(request))

    assert redis_client.count == 2
    assert exc_info.value.status_code == 429
