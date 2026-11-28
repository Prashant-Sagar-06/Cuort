import pytest

from backend.app.cli import provision_privileged_user
from backend.app.models.user import User, UserRole
from backend.app.security.passwords import verify_password


class FakeQuery:
    def filter(self, _condition):
        return self

    def first(self):
        return None


class FakeDatabase:
    def __init__(self):
        self.added = None
        self.committed = False

    def query(self, _model):
        return FakeQuery()

    def add(self, user):
        self.added = user

    def commit(self):
        self.committed = True

    def refresh(self, _user):
        return None

    def rollback(self):
        return None


def test_cli_provisions_privileged_account_without_plaintext_password():
    db = FakeDatabase()
    password = "LongSecurePassword123!"
    user = provision_privileged_user(
        db=db,
        email="  ADMIN@example.com ",
        full_name=" Cuort Admin ",
        password=password,
        role=UserRole.ADMIN,
    )

    assert db.committed
    assert user.email == "admin@example.com"
    assert user.full_name == "Cuort Admin"
    assert user.role == UserRole.ADMIN
    assert user.hashed_password != password
    assert verify_password(password, user.hashed_password)


def test_cli_refuses_customer_roles_and_short_privileged_passwords():
    db = FakeDatabase()
    with pytest.raises(ValueError, match="Only admin"):
        provision_privileged_user(db, "user@example.test", "User", "LongSecurePassword123!", UserRole.CUSTOMER)
    with pytest.raises(ValueError, match="12 characters"):
        provision_privileged_user(db, "user@example.test", "User", "short", UserRole.SUPPORT_AGENT)
