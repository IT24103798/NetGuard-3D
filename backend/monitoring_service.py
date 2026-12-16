
import logging

from copy import deepcopy
from threading import Thread, Event, Lock

from network.monitor import collect_measurements
from database import (
    save_measurements,
    cleanup_expired_samples
)

from time import monotonic


# Logger for monitoring service
logger = logging.getLogger("uvicorn.error")


class MonitoringService:

    def __init__(
    self,
    interval=5,
    collector=collect_measurements,
    saver=save_measurements,
    retention_days=7,
    cleanup_interval=3600,
    cleaner=None
   ):

        # Monitoring configuration
        self.interval = interval

        self.collector = collector
        self.saver = saver
        self.retention_days = retention_days
        self.cleanup_interval = cleanup_interval
        self.cleaner = cleaner
        self.last_cleanup = None

        # Latest monitoring results
        self.latest_results = []

        # Store monitoring errors
        self.last_error = None

        # Thread synchronization
        self.lock = Lock()
        self.stop_event = Event()

        self.thread = None


    # Collect and save one measurement cycle
    def collect_once(self):

        try:

            # Existing registered local endpoints only
            results = self.collector()

            if not results:
                raise RuntimeError(
                    "No monitoring results available"
                )

            # Save actual measurements
            self.saver(results)

            # Update latest results safely
            with self.lock:

                self.latest_results = deepcopy(results)
                self.last_error = None

            logger.info(
                "Monitoring cycle completed: %s endpoints",
                len(results)
            )

        except Exception:

            # Preserve previous measurements
            with self.lock:

                self.last_error = (
                    "Monitoring cycle failed"
                )

            logger.exception(
                "Monitoring service error"
            )

        # Run scheduled database cleanup
    def run_cleanup(self):

        # Cleanup disabled for isolated tests
        if self.cleaner is None:
            return

        current_time = monotonic()

        # Check whether cleanup is required
        if (
            self.last_cleanup is not None
            and current_time - self.last_cleanup
                < self.cleanup_interval
        ):
            return

        try:

            # Remove expired measurements
            deleted = self.cleaner(
                self.retention_days
            )

            logger.info(
                "Database cleanup completed: "
                "%s expired samples removed",
                deleted
            )

        except Exception:

            logger.exception(
                "Database retention cleanup failed"
            )

        finally:

            # Avoid repeated cleanup attempts
            self.last_cleanup = monotonic()


    
        # Run independent monitoring and cleanup
    def run(self):

        while not self.stop_event.is_set():

            # Collect actual measurements
            self.collect_once()

            # Perform scheduled database cleanup
            self.run_cleanup()

            # Wait before the next monitoring cycle
            self.stop_event.wait(self.interval)


    # Start the monitoring thread
    def start(self):

        # Prevent duplicate monitoring threads
        if self.thread and self.thread.is_alive():

            return

        self.stop_event.clear()

        self.thread = Thread(
            target=self.run,
            name="NetGuardMonitoring",
            daemon=True
        )

        self.thread.start()

        logger.info(
            "Background monitoring service started"
        )


    # Stop monitoring safely
    def stop(self):

        self.stop_event.set()

        if self.thread:

            self.thread.join()

        logger.info(
            "Background monitoring service stopped"
        )


    # Return current monitoring results
    def get_results(self):

        with self.lock:

            if self.last_error:

                raise RuntimeError(self.last_error)

            if not self.latest_results:

                raise RuntimeError(
                    "Monitoring results not ready"
                )

            return deepcopy(self.latest_results)


# Production monitoring service
monitoring_service = MonitoringService(
    interval=5,
    retention_days=7,
    cleanup_interval=3600,
    cleaner=cleanup_expired_samples
)
