from datetime import datetime, timezone
import json
import subprocess
import socket
import re

from network.devices import get_devices


# ==========================================
# Verify that the address belongs to this PC
# ==========================================

def is_local_address(ip):

    try:
        with socket.socket(
            socket.AF_INET,
            socket.SOCK_STREAM
        ) as sock:

            sock.bind((ip, 0))

        return ip != "0.0.0.0"

    except OSError:
        return False


# ==========================================
# Real local ICMP measurement
# ==========================================

def real_ping(ip):

    # Only monitor registered local addresses
    approved_ips = {
        device["ip"]
        for device in get_devices()
    }

    if not ip or ip not in approved_ips:
        raise ValueError("Endpoint is not registered")

    if not is_local_address(ip):
        raise ValueError("Endpoint is not local")


    # Execute Windows ping
    try:

        response = subprocess.run(
            ["ping", "-n", "1", "-w", "1000", ip],
            capture_output=True,
            text=True,
            errors="replace",
            timeout=2
        )

    except subprocess.TimeoutExpired:

        raise TimeoutError("Ping request timed out")


    # Extract ICMP response latency
    match = re.search(
        r"time\s*([=<])\s*(\d+)\s*ms",
        response.stdout,
        re.IGNORECASE
    )


    # No successful echo reply
    if match is None:

        if response.returncode != 0:
            return None

        if "unreachable" in response.stdout.lower():
            return None

        raise RuntimeError("Unable to parse ping result")


    # Windows reports sub-millisecond latency as <1 ms
    # Use its rounded millisecond representation
    if match.group(1) == "<":
        return 0.0


    # Return measured latency
    return float(match.group(2))


# ==========================================
# Process a device health measurement
# ==========================================

def check_device(
    device,
    ping_function,
    source="simulation"
):

    result = {
        **device,
        "status": "unknown",
        "latency_ms": None,
        "checked_at": None,
        "source": source,
        "reason": None
    }


    try:

        latency = ping_function(device["ip"])


        if latency is None:

            result["status"] = "unreachable"
            result["reason"] = "No ICMP response"

        else:

            result["status"] = "online"
            result["latency_ms"] = latency


    except TimeoutError:

        result["status"] = "unreachable"
        result["reason"] = "Request timed out"


    except ValueError:

        result["status"] = "unknown"
        result["reason"] = "Invalid local endpoint"


    except Exception:

        result["status"] = "unknown"
        result["reason"] = "Monitoring error"


    # Record UTC measurement timestamp
    result["checked_at"] = datetime.now(
        timezone.utc
    ).isoformat()


    return result


# ==========================================
# Simulation function for development tests
# ==========================================

def demo_ping(ip):

    responses = {
        "127.0.0.1": 0.5
    }

    return responses.get(ip)


# ==========================================
# Collect actual local health measurements
# ==========================================

def collect_measurements():

    return [
        check_device(
            device,
            real_ping,
            source="real"
        )
        for device in get_devices()
    ]


# ==========================================
# Run monitoring module independently
# ==========================================

if __name__ == "__main__":

    results = collect_measurements()

    print(json.dumps(results, indent=4))
