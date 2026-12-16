# NetGuard 3D

## Run on this PC

From the project root, run each command in its own PowerShell terminal when the servers are stopped.

```powershell
.venv-local\Scripts\python.exe -m uvicorn main:app --app-dir backend --host 127.0.0.1 --port 8000
.venv-local\Scripts\python.exe -m http.server 5173 --bind 127.0.0.1 --directory frontend/dist
```

Open [Real Network Monitoring](http://127.0.0.1:5173/?mode=real) or [Virtual University Simulation](http://127.0.0.1:5173/?mode=lab). Only the second command is needed for a simulation-only demonstration. When running, the API continues its independent monitoring and existing seven-day retention schedule across page changes.

## Select endpoints

Open **Configure monitored endpoints**. Automatic mode follows the first available adapter named Wi-Fi, WiFi or WLAN, including names with numeric suffixes. For other adapter names, turn off automatic selection, check the adapters to monitor and save. An empty selection monitors loopback alone. Use Refresh to reload the saved selection and available adapters.

The API stores names in `backend/data/interfaces.json`. It resolves the first eligible IPv4 address per adapter each cycle and checks local ownership again before ICMP. Disconnected manual selections appear as unknown. The campus /24 subnets are excluded even if a real adapter overlaps them. Remote routers, servers and other computers remain outside the original local-only approval scope.

## Campus and integration

The campus and Computing Lab read a bundled snapshot. After editing the Python campus model, regenerate the snapshot and rebuild from the root.

```powershell
.venv-local\Scripts\python.exe backend/export_campus.py
npm.cmd --prefix frontend run build
```

The existing lab API remains available. The simulation page uses no monitoring API calls. The 40 individual PCs expand an existing campus group and are included in the 105 represented PCs.

Praween can supply a React component via the optional `module` prop of `frontend/src/components/Cybersecurity.jsx`. It receives `mode` and `inventory`. Treat the inventory as read-only. Real devices use `device_id` and simulation nodes use `id`. Keep future synthetic events in the simulation context and separate from measurement storage. Never pass virtual addresses to a network client. No detector or alert generation is active.

## Checks

Run the browser check with both servers running and Chrome and Python Playwright installed.

```powershell
Push-Location backend
..\.venv-local\Scripts\python.exe -m pytest -q
Pop-Location
npm.cmd --prefix frontend run lint
.venv-local\Scripts\python.exe documentation/check_navigation.py
```
