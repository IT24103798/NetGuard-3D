
from datetime import datetime, timezone, timedelta

import pytest
import database


# Create an isolated temporary database for testing
@pytest.fixture
def test_db(tmp_path, monkeypatch):

    monkeypatch.setattr(database, "DATA_DIR", tmp_path)

    monkeypatch.setattr(
        database,
        "DB_PATH",
        tmp_path / "test_netguard.db"
    )

    database.init_db()


# Generate a test measurement
def create_sample(days_old):

    checked_at = (
        datetime.now(timezone.utc)
        - timedelta(days=days_old)
    ).isoformat()

    return [{
        "device_id": "pc-01",
        "name": "Test Computer",
        "ip": "127.0.0.1",
        "status": "online",
        "latency_ms": 1.0,
        "checked_at": checked_at,
        "source": "simulation",
        "reason": None
    }]


# Test 01: Detect expired samples
def test_count_expired_samples(test_db):

    database.save_measurements(
        create_sample(8)
    )

    database.save_measurements(
        create_sample(1)
    )

    assert database.count_expired_samples(7) == 1


# Test 02: Delete expired samples
def test_cleanup_expired_samples(test_db):

    database.save_measurements(
        create_sample(8)
    )

    database.save_measurements(
        create_sample(1)
    )

    deleted = database.cleanup_expired_samples(7)

    assert deleted == 1

    assert database.count_expired_samples(7) == 0


# Test 03: Preserve recent records
def test_preserve_recent_samples(test_db):

    database.save_measurements(
        create_sample(1)
    )

    deleted = database.cleanup_expired_samples(7)

    assert deleted == 0

    assert len(database.get_history()) == 1


# Test 04: Remove related device measurements
def test_cleanup_related_measurements(test_db):

    database.save_measurements(
        create_sample(8)
    )

    database.cleanup_expired_samples(7)

    connection = database.get_connection()

    try:

        count = connection.execute(
            "SELECT COUNT(*) FROM device_measurements"
        ).fetchone()[0]

        assert count == 0

    finally:

        connection.close()


# Test 05: Reject invalid retention settings
def test_invalid_retention(test_db):

    with pytest.raises(ValueError):

        database.cleanup_expired_samples(0)
