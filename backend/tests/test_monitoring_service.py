
import pytest

from threading import Event
from monitoring_service import MonitoringService


# Sample local endpoint measurement
SAMPLE = [
    {
        "device_id": "pc-01",
        "ip": "127.0.0.1",
        "status": "online",
        "latency_ms": 0.0,
        "source": "simulation"
    }
]


# Test 01: Measurement collection
def test_collect_measurements():

    service = MonitoringService(
        collector=lambda: SAMPLE,
        saver=lambda results: None
    )

    service.collect_once()

    assert service.get_results() == SAMPLE


# Test 02: Saving measurements
def test_save_measurements():

    saved = []

    service = MonitoringService(
        collector=lambda: SAMPLE,
        saver=lambda results: saved.extend(results)
    )

    service.collect_once()

    assert saved == SAMPLE


# Test 03: Monitoring error handling
def test_monitoring_error():

    def failed_collector():

        raise RuntimeError("Test monitoring error")

    service = MonitoringService(
        collector=failed_collector,
        saver=lambda results: None
    )

    service.collect_once()

    with pytest.raises(RuntimeError):

        service.get_results()


# Test 04: Independent monitoring and shutdown
def test_background_monitoring():

    completed = Event()

    def fake_saver(results):

        completed.set()

    service = MonitoringService(
        interval=0.05,
        collector=lambda: SAMPLE,
        saver=fake_saver
    )

    service.start()

    try:

        assert completed.wait(timeout=2)

    finally:

        service.stop()

    assert not service.thread.is_alive()


# Test 05: Prevent duplicate threads
def test_prevent_duplicate_threads():

    service = MonitoringService(
        interval=0.05,
        collector=lambda: SAMPLE,
        saver=lambda results: None
    )

    service.start()

    try:

        original_thread = service.thread

        service.start()

        assert service.thread is original_thread

    finally:

        service.stop()


# Test 06: Protect shared measurement results
def test_shared_data_protection():

    service = MonitoringService(
        collector=lambda: SAMPLE,
        saver=lambda results: None
    )

    service.collect_once()

    results = service.get_results()

    results[0]["status"] = "unknown"

    assert (
        service.get_results()[0]["status"]
        == "online"
    )


# Test 07: Execute retention cleanup
def test_retention_cleanup():

    calls = []

    def fake_cleaner(days):
        calls.append(days)
        return 0

    service = MonitoringService(
        collector=lambda: SAMPLE,
        saver=lambda results: None,
        cleaner=fake_cleaner,
        retention_days=7
    )

    service.run_cleanup()

    assert calls == [7]


# Test 08: Prevent repeated cleanup
def test_cleanup_interval():

    calls = []

    def fake_cleaner(days):
        calls.append(days)
        return 0

    service = MonitoringService(
        collector=lambda: SAMPLE,
        saver=lambda results: None,
        cleaner=fake_cleaner,
        cleanup_interval=3600
    )

    service.run_cleanup()
    service.run_cleanup()

    assert len(calls) == 1


# Test 09: Cleanup error handling
def test_cleanup_error():

    def failed_cleaner(days):
        raise RuntimeError("Test cleanup error")

    service = MonitoringService(
        collector=lambda: SAMPLE,
        saver=lambda results: None,
        cleaner=failed_cleaner
    )

    service.run_cleanup()

    # Monitoring must continue after cleanup failure
    service.collect_once()

    assert service.get_results() == SAMPLE


# Test 10: Cleanup becomes due again
def test_cleanup_due_again():

    calls = []

    def fake_cleaner(days):
        calls.append(days)
        return 0

    service = MonitoringService(
        cleaner=fake_cleaner,
        cleanup_interval=3600
    )

    service.run_cleanup()

    # Simulate passage of one hour
    service.last_cleanup -= 3601

    service.run_cleanup()

    assert len(calls) == 2

