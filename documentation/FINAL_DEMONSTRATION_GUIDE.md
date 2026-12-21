# Final demonstration

For a repeatable demonstration without records in the running security database, start the built site and API as documented in [setup](../SETUP_GUIDE.md). From the root run:

```powershell
.\.venv-local\Scripts\python.exe documentation/check_phase27.py
```

This headless Chrome regression uses temporary SQLite and routes security calls into a local FastAPI TestClient. It reads existing virtual configurations from the running API. It checks the following sequence. For a visible manual walkthrough, use a separate clean installation because manual dashboard actions persist.

1. Select PC-40 (com-lab-pcs-40) in Security Simulation. Generate one synthetic malware indicator. The script also prepares a DNS server example.
2. Verify stored evidence, rule match, risk score and two outstanding alerts. Open the campus, inspect Computing and Server Room totals and filter to the PC's severity. Expand the PC alert and follow its SOC link.
3. Select both simulated alerts. Create Campus review, expand evidence, enter Under investigation and record the review rationale.
4. Choose PC-40 in the incident. Cancel the first confirmation and verify no action. Acknowledge, then explicitly isolate with a reason. Inspect the PC's isolated state and unavailable Core reachability.
5. Record recovery findings, confirm restoration and verify Core reachability returns. Return to the case, resolve it with a written explanation and inspect the audit entries. Outstanding alerts remain independent.
6. Export Incident investigation from Security Analytics and Reports. Verify the case ID, simulated source, PC ID and resolved status in the CSV.

Run check_phase23.py for benign activity and rejected requests, check_phase31.py for mocked local permission states, and the backend suite for invalid references and real-device rejection. Never present synthetic indicators as evidence about an actual computer.
