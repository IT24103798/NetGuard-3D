"""Read-only host measurements. Only the sampler thread touches psutil."""
import os
import time
import logging
from copy import deepcopy
from datetime import datetime, timezone
from threading import Event, Lock, Thread

import psutil

from network.devices import get_devices

INTERVAL = 3
MAX_AGE = 10
logger = logging.getLogger("uvicorn.error")


def read(operation):
    """A missing OS counter should only affect its own measurement."""
    try:
        return operation()
    except (OSError, RuntimeError, ValueError, AttributeError, KeyError, psutil.Error):
        return None


def system_volume():
    if os.name == "nt":
        return os.path.splitdrive(os.environ.get("SystemRoot") or "C:")[0] + os.sep
    return "/"


def memory():
    info = psutil.virtual_memory()
    used = info.total - info.available
    return dict(total_bytes=info.total, available_bytes=info.available, used_bytes=used,
                percent=round(100 * used / info.total, 2) if info.total else None)


def capacity(info):
    return dict(total_bytes=info.total, used_bytes=info.used, free_bytes=info.free,
                percent=info.percent if info.total else None)


def interfaces(previous, elapsed):
    names = [d["name"] for d in get_devices() if d["type"] == "Interface"]
    status = read(psutil.net_if_stats)
    counters = read(lambda: psutil.net_io_counters(pernic=True, nowrap=False))
    rows = []
    current = {}
    for name in names:
        state = (status or {}).get(name)
        up = state.isup if state else None
        io = (counters or {}).get(name)
        rx = io.bytes_recv if io else None
        tx = io.bytes_sent if io else None
        rx_rate = tx_rate = None
        if up and io:
            current[name] = (rx, tx)
            if name in previous and 0 < elapsed <= MAX_AGE:
                old_rx, old_tx = previous[name]
                if rx >= old_rx:
                    rx_rate = (rx - old_rx) / elapsed
                if tx >= old_tx:
                    tx_rate = (tx - old_tx) / elapsed
        rows.append(dict(name=name, up=up, rx_bytes=rx, tx_bytes=tx,
                         rx_bytes_per_second=rx_rate, tx_bytes_per_second=tx_rate))
    return rows, current


class Collector:
    def __init__(self):
        self.previous = {}
        self.last = None
        self.primed = False

    def sample(self):
        now = time.monotonic()
        elapsed = now - self.last if self.last is not None else 0
        self.last = now
        cpu = read(lambda: psutil.cpu_percent(interval=None))
        percent = cpu if self.primed else None
        self.primed = cpu is not None
        network = read(lambda: interfaces(self.previous, elapsed))
        rows, self.previous = network if network is not None else (None, {})
        return dict(
            source="local", measured_at_utc=datetime.now(timezone.utc),
            uptime_seconds=read(lambda: max(0, int(time.time() - psutil.boot_time()))),
            cpu=dict(percent=percent,
                     physical_cores=read(lambda: psutil.cpu_count(logical=False)),
                     logical_processors=read(lambda: psutil.cpu_count(logical=True))),
            ram=read(memory), swap=read(lambda: capacity(psutil.swap_memory())),
            disk=read(lambda: capacity(psutil.disk_usage(system_volume()))),
            interfaces=rows,
        )


class ResourceSampler:
    def __init__(self):
        self.lock = Lock()
        self.stop_event = Event()
        self.thread = None
        self.latest = None
        self.started = None

    def start(self):
        if self.thread and self.thread.is_alive():
            return
        self.stop_event.clear()
        with self.lock:
            self.latest = None
            self.started = time.monotonic()
        self.thread = Thread(target=self.run, daemon=True, name="host-resources")
        self.thread.start()

    def run(self):
        collector = Collector()
        while not self.stop_event.is_set():
            started = time.monotonic()
            try:
                sample = collector.sample()
                if (any(value is not None for value in sample["cpu"].values())
                        or any(sample[key] is not None for key in ("ram", "swap", "disk", "uptime_seconds"))
                        or sample["interfaces"]):
                    with self.lock:
                        self.latest = (started, sample)
            except Exception:
                # Keep the last timestamp and let the cached response expire.
                # Re-prime all baselines after unexpected platform failures.
                logger.warning("Host sampling failed. Retrying after the sampling interval.")
                collector = Collector()
            self.stop_event.wait(INTERVAL)

    def snapshot(self):
        with self.lock:
            latest = self.latest
            started = self.started
        if latest is None:
            if started is not None and time.monotonic() - started > MAX_AGE:
                raise TimeoutError
            return None
        measured, sample = latest
        if time.monotonic() - measured > MAX_AGE:
            raise TimeoutError
        return deepcopy(sample)

    def stop(self):
        self.stop_event.set()
        if self.thread:
            self.thread.join()


resource_sampler = ResourceSampler()
