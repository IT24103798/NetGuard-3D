
import sqlite3
from pathlib import Path
from contextlib import closing
from datetime import datetime, timezone, timedelta



# Database file location
DATA_DIR = Path(__file__).resolve().parent / "data"

DB_PATH = DATA_DIR / "netguard.db"


# Create database connection
def get_connection():

    DATA_DIR.mkdir(parents=True, exist_ok=True)

    connection = sqlite3.connect(
        DB_PATH,
        timeout=5
    )

    connection.row_factory = sqlite3.Row

    connection.execute("PRAGMA foreign_keys = ON")

    return connection


# Create database tables

# Create database tables and indexes
def init_db():

    with closing(get_connection()) as connection:

        with connection:

            connection.executescript("""
                CREATE TABLE IF NOT EXISTS monitoring_samples (
                    sample_id INTEGER PRIMARY KEY AUTOINCREMENT,
                    checked_at TEXT NOT NULL UNIQUE,
                    total_devices INTEGER NOT NULL,
                    online_devices INTEGER NOT NULL,
                    unreachable_devices INTEGER NOT NULL,
                    unknown_devices INTEGER NOT NULL,
                    average_latency_ms REAL
                );

                CREATE TABLE IF NOT EXISTS device_measurements (
                    measurement_id INTEGER PRIMARY KEY AUTOINCREMENT,
                    sample_id INTEGER NOT NULL,
                    device_id TEXT NOT NULL,
                    device_name TEXT NOT NULL,
                    ip_address TEXT NOT NULL,
                    status TEXT NOT NULL,
                    latency_ms REAL,
                    checked_at TEXT NOT NULL,
                    source TEXT NOT NULL,
                    reason TEXT,

                    FOREIGN KEY (sample_id)
                        REFERENCES monitoring_samples(sample_id),

                    UNIQUE(sample_id, device_id)
                );

                CREATE TABLE IF NOT EXISTS virtual_device_configs (
                    device_id TEXT PRIMARY KEY NOT NULL,
                    overrides_json TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE INDEX IF NOT EXISTS idx_samples_checked_at
                ON monitoring_samples(checked_at);

                CREATE INDEX IF NOT EXISTS idx_measurements_sample_id
                ON device_measurements(sample_id);
            """)



# Save one monitoring cycle
def save_measurements(results):

    if not results:
        return


    # Use the latest measurement timestamp
    checked_at = max(
        device["checked_at"]
        for device in results
    )


    total = len(results)

    online = sum(
        device["status"] == "online"
        for device in results
    )

    unreachable = sum(
        device["status"] == "unreachable"
        for device in results
    )

    unknown = sum(
        device["status"] == "unknown"
        for device in results
    )


    # Calculate average measured latency
    latencies = [
        device["latency_ms"]
        for device in results
        if device["status"] == "online"
        and device["latency_ms"] is not None
    ]

    average = (
        round(sum(latencies) / len(latencies), 2)
        if latencies else None
    )


    with closing(get_connection()) as connection:

        with connection:

            cursor = connection.execute("""
                INSERT OR IGNORE INTO monitoring_samples (
                    checked_at,
                    total_devices,
                    online_devices,
                    unreachable_devices,
                    unknown_devices,
                    average_latency_ms
                )
                VALUES (?, ?, ?, ?, ?, ?)
            """, (
                checked_at,
                total,
                online,
                unreachable,
                unknown,
                average
            ))


            # Prevent duplicate samples
            if cursor.rowcount == 0:
                return


            sample_id = cursor.lastrowid


            # Save individual device measurements
            for device in results:

                connection.execute("""
                    INSERT INTO device_measurements (
                        sample_id,
                        device_id,
                        device_name,
                        ip_address,
                        status,
                        latency_ms,
                        checked_at,
                        source,
                        reason
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, (
                    sample_id,
                    device["device_id"],
                    device["name"],
                    device["ip"],
                    device["status"],
                    device["latency_ms"],
                    device["checked_at"],
                    device["source"],
                    device["reason"]
                ))


# Retrieve recent monitoring history
def get_history(limit=30):

    limit = max(1, min(int(limit), 300))

    history = []


    with closing(get_connection()) as connection:

        samples = connection.execute("""
            SELECT *
            FROM monitoring_samples
            ORDER BY sample_id DESC
            LIMIT ?
        """, (limit,)).fetchall()


        # Return oldest sample first
        for sample in reversed(samples):

            point = {
                "timestamp": sample["checked_at"],
                "average": sample["average_latency_ms"],
                "online": sample["online_devices"],
                "unreachable": sample["unreachable_devices"],
                "unknown": sample["unknown_devices"]
            }


            measurements = connection.execute("""
                SELECT device_id, latency_ms, status
                FROM device_measurements
                WHERE sample_id = ?
            """, (
                sample["sample_id"],
            )).fetchall()


            for device in measurements:

                point[device["device_id"]] = (
                    device["latency_ms"]
                    if device["status"] == "online"
                    else None
                )


            history.append(point)


    return history

# Count expired monitoring samples
def count_expired_samples(retention_days=7):

    cutoff = (
        datetime.now(timezone.utc)
        - timedelta(days=retention_days)
    ).isoformat()

    with closing(get_connection()) as connection:

        result = connection.execute("""
            SELECT COUNT(*)
            FROM monitoring_samples
            WHERE checked_at < ?
        """, (cutoff,)).fetchone()

        return result[0]
    
# Delete monitoring records older than the retention period
def cleanup_expired_samples(retention_days=7):

    # Validate retention configuration
    if retention_days < 1:
        raise ValueError("Retention period must be positive")

    # Calculate expiration timestamp
    cutoff = (
        datetime.now(timezone.utc)
        - timedelta(days=retention_days)
    ).isoformat()

    with closing(get_connection()) as connection:

        with connection:

            # Delete related device measurements first
            connection.execute("""
                DELETE FROM device_measurements
                WHERE sample_id IN (
                    SELECT sample_id
                    FROM monitoring_samples
                    WHERE checked_at < ?
                )
            """, (cutoff,))

            # Delete expired monitoring samples
            cursor = connection.execute("""
                DELETE FROM monitoring_samples
                WHERE checked_at < ?
            """, (cutoff,))

            return cursor.rowcount
        
# Initialize database manually
if __name__ == "__main__":

    init_db()

    print("Database initialized successfully")
    print(DB_PATH)
