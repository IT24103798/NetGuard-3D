
from contextlib import asynccontextmanager
import asyncio

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from network.devices import get_devices, get_links, settings, configure
from pydantic import BaseModel
from fastapi import Request
from database import init_db, get_history

from monitoring_service import monitoring_service

from lab.routes import router as lab_router


# ==========================================
# Backend application lifecycle
# ==========================================

@asynccontextmanager
async def lifespan(app: FastAPI):

    # Initialize the existing database
    await asyncio.to_thread(init_db)

    # Start independent monitoring
    monitoring_service.start()

    try:

        yield

    finally:

        # Stop monitoring when backend shuts down
        await asyncio.to_thread(
            monitoring_service.stop
        )


# ==========================================
# Create FastAPI application
# ==========================================

app = FastAPI(

    title="NetGuard 3D API",

    description=(
        "Continuous Network Monitoring Backend"
    ),

    version="1.0.0",

    lifespan=lifespan

)

# Register virtual lab API routes
app.include_router(lab_router)


# ==========================================
# CORS configuration
# ==========================================

app.add_middleware(

    CORSMiddleware,

    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],

    allow_credentials=False,

    allow_methods=["GET", "PUT"],

    allow_headers=["*"]

)


# ==========================================
# Retrieve latest monitoring results
# ==========================================

def get_monitoring_results():

    try:

        return monitoring_service.get_results()

    except RuntimeError:

        raise HTTPException(
            status_code=503,
            detail="Monitoring data unavailable"
        )


# ==========================================
# Root endpoint
# ==========================================

@app.get("/")
def root():

    return {
        "message": "NetGuard 3D Backend is running"
    }


# ==========================================
# Backend health endpoint
# ==========================================

@app.get("/api/health")
def health():

    return {

        "status": "running",

        "service": "NetGuard 3D",

        "version": "1.0.0"

    }


# ==========================================
# Device monitoring endpoint
# ==========================================

@app.get("/api/devices")
def devices():

    return get_monitoring_results()


# ==========================================
# Network topology endpoint
# ==========================================

@app.get("/api/network/topology")
def topology():

    current = get_devices()

    nodes = [

        {

            "id": device["device_id"],

            "name": device["name"],

            "type": device["type"],

            "position": device["position"]

        }

        for device in current

    ]


    return {

        "nodes": nodes,

        "links": get_links(current)

    }


# ==========================================
# Network statistics endpoint
# ==========================================

@app.get("/api/network/stats")
def stats():

    results = get_monitoring_results()


    # Total endpoints
    total = len(results)


    # Online endpoints
    online = sum(

        1 for device in results

        if device["status"] == "online"

    )


    # Unreachable endpoints
    unreachable = sum(

        1 for device in results

        if device["status"] == "unreachable"

    )


    # Unknown endpoints
    unknown = sum(

        1 for device in results

        if device["status"] == "unknown"

    )


    # Collect valid latency values
    latencies = [

        device["latency_ms"]

        for device in results

        if device["status"] == "online"

        and device["latency_ms"] is not None

    ]


    # Calculate average latency
    average_latency = (

        round(
            sum(latencies) / len(latencies),
            2
        )

        if latencies else None

    )


    return {

        "total_devices": total,

        "online_devices": online,

        "unreachable_devices": unreachable,

        "unknown_devices": unknown,

        "average_latency_ms": average_latency,

        "source": "real"

    }


# ==========================================
# Persistent monitoring history endpoint
# ==========================================

@app.get("/api/network/history")
def history():

    return get_history(30)

class InterfaceSelection(BaseModel):
    selected: list[str] | None


@app.get("/api/interfaces")
def interface_settings():
    return settings()


@app.put("/api/interfaces")
def update_interfaces(selection: InterfaceSelection, request: Request):
    if request.client.host not in {"127.0.0.1", "::1"} or request.headers.get("origin") not in {
        "http://127.0.0.1:5173", "http://localhost:5173"
    }:
        raise HTTPException(403, "Use the local dashboard")
    try:
        return configure(selection.selected)
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from exc
