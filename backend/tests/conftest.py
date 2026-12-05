"""
Pytest configuration and fixtures for backend tests.
"""

import pytest
from unittest.mock import AsyncMock, MagicMock, patch, Mock
from fastapi.testclient import TestClient
import os
import sys
import uuid

# Add the project root to the path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from backend.app.security.rate_limit import _local_lock, _local_requests
from backend.app.main import app
from backend.app.database import SessionLocal
from backend.app.models.user import User, UserRole
from backend.app.security.passwords import hash_password


@pytest.fixture(autouse=True)
def clear_local_rate_limits():
    """Clear local rate limit state before each test."""
    with _local_lock:
        _local_requests.clear()


@pytest.fixture
def mock_llm():
    """Mock all LLM-related calls for tests.

    This prevents:
    - Slow test execution due to network latency
    - Non-deterministic LLM responses
    - External API calls
    - Cost from LLM usage

    Use this fixture when testing code that calls LLM agents.
    """
    with patch('backend.app.agents.intake_agent.ChatGroq') as mock_intake, \
         patch('backend.app.agents.classification_agent.ChatGroq') as mock_classify, \
         patch('backend.app.agents.response_agent.ChatGroq') as mock_response, \
         patch('sentence_transformers.SentenceTransformer') as mock_embeddings:

        yield {
            'intake': mock_intake,
            'classify': mock_classify,
            'response': mock_response,
            'embeddings': mock_embeddings
        }


@pytest.fixture
def test_client(mock_llm):
    """Create a test client with LLM calls mocked.

    This fixture automatically patches all LLM-related calls
    to prevent external API dependencies.
    """
    return TestClient(app)


@pytest.fixture
def authenticated_customer_client():
    """Create a test client authenticated as a customer user."""
    client = TestClient(app)

    with SessionLocal() as db:
        email = f"test-customer-{uuid.uuid4().hex}@test.com"
        user = User(
            email=email,
            full_name="Test Customer",
            hashed_password=hash_password("SecurePassword123!"),
            role=UserRole.CUSTOMER,
            is_active=True
        )
        db.add(user)
        db.commit()
        db.refresh(user)

    # Login to get token
    login_res = client.post("/api/v1/auth/token", data={
        "username": email,
        "password": "SecurePassword123!"
    })

    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    return client, headers


@pytest.fixture
def authenticated_agent_client():
    """Create a test client authenticated as a support agent."""
    client = TestClient(app)

    with SessionLocal() as db:
        email = f"test-agent-{uuid.uuid4().hex}@test.com"
        user = User(
            email=email,
            full_name="Test Agent",
            hashed_password=hash_password("SecurePassword123!"),
            role=UserRole.SUPPORT_AGENT,
            is_active=True
        )
        db.add(user)
        db.commit()
        db.refresh(user)

    # Login to get token
    login_res = client.post("/api/v1/auth/token", data={
        "username": email,
        "password": "SecurePassword123!"
    })

    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    return client, headers


@pytest.fixture
def authenticated_admin_client():
    """Create a test client authenticated as an admin user."""
    client = TestClient(app)

    with SessionLocal() as db:
        email = f"test-admin-{uuid.uuid4().hex}@test.com"
        user = User(
            email=email,
            full_name="Test Admin",
            hashed_password=hash_password("SecurePassword123!"),
            role=UserRole.ADMIN,
            is_active=True
        )
        db.add(user)
        db.commit()
        db.refresh(user)

    # Login to get token
    login_res = client.post("/api/v1/auth/token", data={
        "username": email,
        "password": "SecurePassword123!"
    })

    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    return client, headers


@pytest.fixture
def auth_headers():
    """Generate authentication headers for testing.

    Returns a dict with valid-looking headers for authenticated requests.
    """
    return {
        'Authorization': 'Bearer test-token-for-testing-only',
        'Content-Type': 'application/json'
    }


@pytest.fixture
def customer_user():
    """Sample customer user data."""
    return {
        'id': str(uuid.uuid4()),
        'email': 'customer@test.com',
        'full_name': 'Test Customer',
        'role': 'customer',
        'is_active': True
    }


@pytest.fixture
def support_agent_user():
    """Sample support agent user data."""
    return {
        'id': str(uuid.uuid4()),
        'email': 'agent@test.com',
        'full_name': 'Test Agent',
        'role': 'support_agent',
        'is_active': True
    }


@pytest.fixture
def admin_user():
    """Sample admin user data."""
    return {
        'id': str(uuid.uuid4()),
        'email': 'admin@test.com',
        'full_name': 'Test Admin',
        'role': 'admin',
        'is_active': True
    }


@pytest.fixture
def sample_ticket():
    """Sample ticket data for testing."""
    return {
        'subject': 'Test ticket subject',
        'description': 'Test ticket description',
        'priority': 'medium',
        'category': 'general'
    }


@pytest.fixture
def sample_knowledge_document():
    """Sample knowledge document for testing."""
    return {
        'title': 'Test Knowledge Base Article',
        'content': 'This is test knowledge base content.',
        'category': 'general',
        'tags': ['test', 'kb']
    }


# Session-scoped fixtures for shared setup
@pytest.fixture(scope='session')
def test_db_session():
    """Create a test database session.

    WARNING: In-memory SQLite for tests only.
    For integration tests, use a separate test database.
    """
    # This would be implemented with actual test DB setup
    yield None


@pytest.fixture(scope='session')
def mock_embedding_service():
    """Mock the embedding service to avoid external API calls."""
    with patch('sentence_transformers.SentenceTransformer') as mock:
        # Configure mock embedding service
        mock_model = MagicMock()
        mock_model.encode.return_value = [[0.1] * 384]  # Mock embedding vector
        mock.return_value = mock_model
        yield mock


def create_user_and_login(email: str, role: str):
    """Helper to create a user and get their auth token.

    This function is used by several test files and handles
    database setup and authentication.
    """
    client = TestClient(app)

    with SessionLocal() as db:
        user = db.query(User).filter(User.email == email).first()
        if not user:
            db.add(User(
                email=email,
                full_name=f"User {role}",
                hashed_password=hash_password("Password123!"),
                role=UserRole(role)
            ))
            db.commit()

    res = client.post("/api/v1/auth/token", data={
        "username": email,
        "password": "Password123!"
    })

    if res.status_code != 200:
        # Try registration if login fails
        reg_res = client.post("/api/v1/auth/register", json={
            "email": email,
            "password": "Password123!",
            "full_name": f"User {role}"
        })
        if reg_res.status_code == 201:
            login_res = client.post("/api/v1/auth/token", data={
                "username": email,
                "password": "Password123!"
            })
            return login_res.json()["access_token"], login_res.json()["user"]

    return res.json()["access_token"], res.json()["user"]