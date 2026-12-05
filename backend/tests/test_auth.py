import uuid
from datetime import datetime, timezone
from unittest.mock import patch, MagicMock

import pytest
from pydantic import ValidationError
from fastapi.testclient import TestClient
from backend.app.main import app
from backend.app.database import get_db
from backend.app.config import settings
from backend.app.models.user import User, UserRole
from backend.app.security.deps import get_current_user
from backend.app.security.passwords import hash_password
from backend.app.schemas.user import StaffCreate, UserCreate, UserLogin


@pytest.fixture
def client():
    """Create test client for auth tests."""
    return TestClient(app)


def test_registration_input_rejects_privileged_role():
    with pytest.raises(ValidationError):
        UserCreate.model_validate({
            "email": "new-user@cuort.ai",
            "password": "SecurePassword123",
            "full_name": "New User",
            "role": "admin"
        })

def test_account_passwords_require_twelve_to_128_characters():
    with pytest.raises(ValidationError):
        UserCreate.model_validate({
            "email": "new-user@cuort.ai",
            "password": "Short123!",
            "full_name": "New User"
        })
    with pytest.raises(ValidationError):
        StaffCreate.model_validate({
            "email": "staff@cuort.ai",
            "password": "Short123!",
            "full_name": "Staff User"
        })
    with pytest.raises(ValidationError):
        UserLogin.model_validate({
            "email": "user@cuort.ai",
            "password": "x" * 129
        })

def test_health_check():
    """Test health endpoint returns ok status with comprehensive checks."""
    # Mock the database engine to avoid external dependency
    mock_engine = MagicMock()
    mock_conn = MagicMock()
    mock_engine.connect.return_value.__enter__.return_value = mock_conn
    mock_conn.execute.return_value = None

    # Mock redis attribute on app.state
    app.state.redis = None

    # Patch the engine module-level variable where health_check imports it
    import backend.app.database as db_module
    original_engine = db_module.engine
    db_module.engine = mock_engine

    try:
        with TestClient(app) as test_client:
            response = test_client.get("/api/v1/health")
            assert response.status_code == 200
            data = response.json()
            assert data["status"] == "ok"
            assert "app" in data
            assert "checks" in data
            assert "database" in data["checks"]
            assert "redis" in data["checks"]
            assert "llm_api_key" in data["checks"]
            assert "env" not in data
    finally:
        db_module.engine = original_engine

def test_register_and_login_flow():
    test_client = TestClient(app)
    email = f"customer-{uuid.uuid4().hex}@cuort.ai"
    password = "SuperSecretPassword123"

    # 1. Register
    reg_res = test_client.post("/api/v1/auth/register", json={
        "email": email,
        "password": password,
        "full_name": "Test Customer"
    })
    assert reg_res.status_code == 201
    assert reg_res.json()["role"] == "customer"

    privileged_reg_res = test_client.post("/api/v1/auth/register", json={
        "email": f"admin-{uuid.uuid4().hex}@cuort.ai",
        "password": password,
        "full_name": "Unprivileged Registration",
        "role": "admin"
    })
    assert privileged_reg_res.status_code == 422

    # 2. Login
    login_res = test_client.post("/api/v1/auth/login", json={
        "email": email,
        "password": password
    })
    assert login_res.status_code == 200
    data = login_res.json()
    assert "access_token" not in data
    assert "httponly" in login_res.headers["set-cookie"].lower()
    assert "samesite=strict" in login_res.headers["set-cookie"].lower()
    assert data["user"]["email"] == email
    assert data["user"]["role"] == "customer"

    # 3. Authenticated /me uses the browser's HttpOnly cookie.
    me_res = test_client.get("/api/v1/auth/me")
    assert me_res.status_code == 200
    assert me_res.json()["email"] == email

def test_login_cookie_logout_origin_checks(monkeypatch):
    monkeypatch.setattr(settings, "APP_ENV", "development")
    user = User(
        id=uuid.uuid4(),
        email="cookie-session@example.com",
        full_name="Cookie Session",
        hashed_password=hash_password("LongSecurePassword123!"),
        role=UserRole.CUSTOMER,
        is_active=True,
        created_at=datetime.now(timezone.utc),
        updated_at=datetime.now(timezone.utc),
    )

    class FakeQuery:
        def filter(self, _condition):
            return self

        def first(self):
            return user

    class FakeDatabase:
        def query(self, _model):
            return FakeQuery()

    app.dependency_overrides[get_db] = lambda: FakeDatabase()
    test_client = TestClient(app)
    try:
        login = test_client.post("/api/v1/auth/login", json={
            "email": user.email,
            "password": "LongSecurePassword123!",
        })
        assert login.status_code == 200
        assert "access_token" not in login.json()
        assert "httponly" in login.headers["set-cookie"].lower()
        assert login.headers["cache-control"] == "no-store"

        token_login = TestClient(app).post("/api/v1/auth/token", data={
            "username": user.email,
            "password": "LongSecurePassword123!",
        })
        assert token_login.status_code == 200
        assert token_login.headers["cache-control"] == "no-store"

        assert test_client.get("/api/v1/auth/me").status_code == 200
        rejected = test_client.post(
            "/api/v1/auth/logout",
            headers={"Origin": "https://attacker.example"},
        )
        assert rejected.status_code == 403

        logged_out = test_client.post(
            "/api/v1/auth/logout",
            headers={"Origin": "http://localhost:5173"},
        )
        assert logged_out.status_code == 204
        assert test_client.get("/api/v1/auth/me").status_code == 401
    finally:
        app.dependency_overrides.pop(get_db, None)

def test_login_invalid_password():
    client = TestClient(app)
    res = client.post("/api/v1/auth/login", json={
        "email": "test@cuort.ai",
        "password": "wrong_password"
    })
    assert res.status_code == 401
