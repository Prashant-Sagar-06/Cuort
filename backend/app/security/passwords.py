from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError, VerificationError, InvalidHashError

ph = PasswordHasher()
MAX_PASSWORD_LENGTH = 128

def hash_password(password: str) -> str:
    """Hash a plain text password using Argon2."""
    if len(password) > MAX_PASSWORD_LENGTH:
        raise ValueError(f"Passwords must be no more than {MAX_PASSWORD_LENGTH} characters")
    return ph.hash(password)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plain password against an Argon2 hash."""
    if len(plain_password) > MAX_PASSWORD_LENGTH:
        return False
    try:
        return ph.verify(hashed_password, plain_password)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False
