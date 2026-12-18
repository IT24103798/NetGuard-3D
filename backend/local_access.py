"""Local dashboard policy shared by monitoring and virtual configuration writes."""

from fastapi import HTTPException, Request

DASHBOARD_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"]


def require_dashboard(request: Request):
    if (not request.client or request.client.host not in {"127.0.0.1", "::1"}
            or request.headers.get("origin") not in DASHBOARD_ORIGINS):
        raise HTTPException(403, "Use the local dashboard")
