import pytest

from backend.app.security.rate_limit import _local_lock, _local_requests


@pytest.fixture(autouse=True)
def clear_local_rate_limits():
    with _local_lock:
        _local_requests.clear()
