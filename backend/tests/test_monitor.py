from network.monitor import check_device
from network.monitor import real_ping
from network.monitor import is_local_address


# Sample device for unit testing
DEVICE = {
    "device_id": "pc-01",
    "name": "Test Computer",
    "ip": "127.0.0.1",
    "type": "Workstation",
    "position": [0, 0, 0]
}


# Test 01: Successful response
def test_online_device():

    def fake_ping(ip):
        return 2.5

    result = check_device(DEVICE, fake_ping)

    assert result["status"] == "online"
    assert result["latency_ms"] == 2.5
    assert result["source"] == "simulation"


# Test 02: Request timeout
def test_unreachable_device():

    def fake_ping(ip):
        raise TimeoutError()

    result = check_device(DEVICE, fake_ping)

    assert result["status"] == "unreachable"
    assert result["latency_ms"] is None


# Test 03: Internal monitoring error
def test_unknown_device():

    def fake_ping(ip):
        raise RuntimeError("Test error")

    result = check_device(DEVICE, fake_ping)

    assert result["status"] == "unknown"
    assert result["latency_ms"] is None


# Test 04: No ICMP response
def test_no_response():

    def fake_ping(ip):
        return None

    result = check_device(DEVICE, fake_ping)

    assert result["status"] == "unreachable"
    assert result["latency_ms"] is None


# Test 05: Rounded latency of zero
def test_zero_latency():

    def fake_ping(ip):
        return 0.0

    result = check_device(DEVICE, fake_ping)

    assert result["status"] == "online"
    assert result["latency_ms"] == 0.0


# Test 06: Timestamp generation
def test_timestamp():

    def fake_ping(ip):
        return 1.5

    result = check_device(DEVICE, fake_ping)

    assert result["checked_at"] is not None
    assert result["checked_at"].endswith("+00:00")


# Test 07: Local address validation
def test_local_address():

    assert is_local_address("127.0.0.1") is True


# Test 08: Actual loopback measurement
def test_real_loopback():

    result = check_device(
        DEVICE,
        real_ping,
        source="real"
    )

    assert result["status"] == "online"
    assert result["latency_ms"] is not None
    assert result["source"] == "real"
