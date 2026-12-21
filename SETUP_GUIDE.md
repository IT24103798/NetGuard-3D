# NetGuard 3D | Windows setup and validation

Clone the repository or extract the full archive. Open PowerShell in the project root containing backend, frontend and documentation. Start each terminal in this folder.

## Install once

Use 64-bit Python 3.14 with the Windows Python launcher and Node.js 24 with npm. The first installation needs internet access. Calling the virtual environment's Python directly avoids PowerShell activation issues.

```powershell
py -3.14 --version
node --version
npm.cmd --version
py -3.14 -m venv .venv-local
.\.venv-local\Scripts\python.exe -m pip install -r .\backend\requirements.txt
Copy-Item .\frontend\.env.example .\frontend\.env
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run build
```

Copy the example only on first setup. The frontend defaults to http://127.0.0.1:8000. VITE_ variables are public browser settings. Keep passwords and private tokens out of them. Rebuild after changing settings or source files.

## Start the dashboard

In terminal one, start FastAPI.

```powershell
.\.venv-local\Scripts\python.exe -m uvicorn main:app --app-dir backend --host 127.0.0.1 --port 8000
```

The backend creates backend/data/netguard.db and its tables automatically. This copy starts with fresh monitoring history. No database restore is needed. The monitor runs independently and uses approved local interfaces. If Wi-Fi is absent, use Configure monitored endpoints in Real Network Monitoring.

In terminal two, serve the built frontend.

```powershell
.\.venv-local\Scripts\python.exe -m http.server 5173 --bind 127.0.0.1 --directory frontend/dist
```

Open [NetGuard 3D](http://localhost:5173/). Keep both terminals running. Press Ctrl+C in each when finished. For frontend development, replace the static server command with `npm.cmd --prefix frontend run dev -- --host 127.0.0.1 --port 5173 --strictPort`. Only run one frontend server at a time. Keep port 5173 for the backend's allowed browser origins.

## Check the installation

- Open Real Network Monitoring and wait for the first sample. Check [API health](http://127.0.0.1:8000/api/health) if the dashboard says offline.
- Open Virtual University, select Computing Faculty and choose Enter lab. The campus contains 28 nodes, 27 links and 105 represented PCs, including the 40 Computing Lab PCs. Geometry can load offline. Simulated traffic pauses when the backend response state is unavailable. Use a WebGL-capable browser.
- If port 5173 or 8000 is occupied, check for a server already running before starting another.

## Configure virtual devices

With the backend running, open Virtual University and select a device in the campus inventory or enter the Computing Lab and select an individual PC. Choose **Configure Device** in Device details. Edit the permitted fields and select **Save Configuration**. **Restore Defaults** requires confirmation. The Internet cloud and Computing Lab summary are read-only.

Use localhost or 127.0.0.1 on dashboard port 5173 for writes. If the backend is unavailable, the inventory remains visible with cached or default values. Select **Retry connection** after reconnecting. Saved administrative disablement stops simulated traffic and survives reset and recovery. Endpoints use their original VLAN and subnet (default /24 when the mask is unset). Switch management settings do not change forwarding. The Computing Lab group shows how many of its 40 PCs can reach the Core. Affected PC totals include both configuration problems and temporary outages.

See [Phase 16 virtual device management](documentation/PHASE_16_VIRTUAL_DEVICE_MANAGEMENT.md) for field permissions, the configuration API, simulation assumptions and verified results.

For a read-only check, select PC-01 and inspect its ID, administrative state and Core reachability. With defaults and no incidents, expect 40 reachable lab PCs and 105 reachable wired PCs on campus. Existing saved changes can alter those counts. Simulation Reset does not remove overrides. Restore Defaults replaces the selected device's saved edits, so use a separate test database for mutation checks.

To verify the scene controls, zoom, select Reset camera, then use Fullscreen and Exit fullscreen. When the browser denies native fullscreen the scene expands inside the page. In an interactive browser, check document.fullscreenElement while expanded to distinguish native mode.

## Optional tests

Run in a third terminal. Browser checks require Google Chrome, Playwright and both servers above.

```powershell
Push-Location backend
..\.venv-local\Scripts\python.exe -m pytest -q
Pop-Location
node --test frontend/tests/*.test.mjs
npm.cmd --prefix frontend run lint
.\.venv-local\Scripts\python.exe -m pip install playwright==1.66.1
.\.venv-local\Scripts\python.exe documentation/check_navigation.py
.\.venv-local\Scripts\python.exe documentation/check_phase14.py
```

See [Phase 14](documentation/phase-14.md) and [hybrid setup](documentation/hybrid.md) for the data model and campus snapshot workflow.


### Network Analytics

Choose **Network Analytics** in the sidebar or open `?mode=analytics`. The simulation shares time, speed, workload and failures with Virtual University and Computing Lab. Start or resume to collect up to 300 samples at two simulated seconds per interval. Pause holds history. Reset clears the simulation and its charts. Refresh starts a new session. Saved device settings are preserved. If the backend is unavailable, the banner identifies cached settings or topology defaults. N/A indicates an unavailable measurement.

### Resource Monitor — Local System

Use the existing startup commands and open [Resource Monitor](http://127.0.0.1:5173/?mode=resources). Keep FastAPI on loopback and the frontend on port 5173 using localhost or 127.0.0.1. The API requires the approved browser Origin. Opening the API directly in the address bar may return 403.

REAL LOCAL DATA describes the FastAPI computer. Allow two samples for CPU and network rates. Capacity uses GiB and transfer rates use Mbps. Interfaces follow the existing monitored endpoint selection. N/A means unavailable. An outage keeps the last reading visible and marks it stale after ten seconds. Reconnection is automatic, or choose Retry now. Resource notices are informational.

### Resource Monitor — Virtual Computing Lab

Choose Resource Monitor → [Virtual Computing Lab](http://127.0.0.1:5173/?mode=resources&tab=lab) (SIMULATION DATA). Select Normal or High independently of network workload. Select a virtual PC and apply 0–16 GiB in half-GiB steps. Clear override restores automatic demand for that PC. Try 14 GiB to see 8 GiB RAM, 4 GiB swap and 2 GiB unallocated. Search the inventory by name, ID or virtual IP and expand a name for details.

Start the simulation to collect up to 300 observations at two-second simulated intervals. Pause freezes sampling while allowing manual edits. Reset clears temporary failures, resource history and overrides and returns to Normal. Refresh starts a fresh session. Saved device settings survive both. Disconnected PCs can compute. Suspended PCs keep their storage and overrides but release modeled RAM and swap.

## Final integration checks

Use Chrome installed locally. The optional Python Playwright dependency is pinned in the test instructions above. With both loopback servers running and the frontend rebuilt, run the complete browser set from the repository root.

```powershell
Get-ChildItem documentation/check_*.py | ForEach-Object {
    .\.venv-local\Scripts\python.exe $_.FullName
    if ($LASTEXITCODE -ne 0) { throw "Browser regression failed" }
}
```

Use the default campus for the timing and marker checks. The Phase 27 script now covers the complete Phase 32 synthetic case through CSV export. TestClient fixtures are isolated. The app itself continues recording ordinary local measurements. Never copy a private database into a release package.

## Cybersecurity

Open Cybersecurity Center. [The user manual](documentation/USER_MANUAL.md) links to simulation, investigations, virtual recovery, local monitoring and reporting. Local security observation is off after startup. Use one backend worker, without administrator privileges. For an existing installation, stop the app and keep a verified SQLite backup before upgrades. Security schema initialization performs its own verified pre-migration backup.
