# System architecture

```mermaid
flowchart TD
  Shell[React DashboardShell] --> Local[Local monitoring and resources]
  Shell --> Lab[Virtual campus and room]
  Shell --> SOC[Security Operations]
  Local --> API[FastAPI on loopback]
  SOC --> API
  Lab --> Graph[Browser graph and simulation clock]
  Lab --> API
  API --> Integration[Stable identity and telemetry]
  Integration --> Sampling[Local counters and approved interfaces]
  Integration --> Inventory[Virtual inventory]
  API --> Collector[Opt-in Windows collector]
  API --> Simulation[Synthetic evidence and detection]
  Simulation --> Scoring[Educational risk scoring]
  API --> Cases[Incidents and response decisions]
  Cases --> DB[(Local SQLite)]
  Collector --> DB
  Scoring --> DB
  Sampling --> DB
  API --> Reports[Filtered analytics and CSV]
  Reports --> DB
  Cases -. virtual state .-> Graph
```

The Vite build loads monitoring, charts, campus, lab, resources and cybersecurity views on demand. The shell owns URL history. Browser simulation sessions retain clock, workload, temporary failures and resource allocations during navigation. Three.js scenes use React Three Fiber, instanced meshes and shared camera controls. The campus summary represents 105 PCs. The Computing Lab group expands into 40 individually selectable PCs. Stable identities prevent adding those 40 a second time.

FastAPI starts the ordinary monitoring and resource workers and stops them during shutdown. Local security collection requires separate opt-in. SQLite holds samples, configuration overrides and investigation history. Virtual response state survives browser resets. Browser graphs refresh response state on entry, focus, same-origin notifications and a 30-second interval. SOC periodic reads are optional. The 3D overlay batches simulated risk rather than polling each endpoint.

See the [schema](DATABASE_SCHEMA.md), [API inventory](API_DOCUMENTATION.md), [privacy boundaries](SECURITY_AND_PRIVACY.md) and [limitations](PROJECT_LIMITATIONS.md).
