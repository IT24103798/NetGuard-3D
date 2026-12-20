# Synthetic security scenario catalog

The simulator creates educational database records on explicit request. Every metric below is a fictional integer, sampled uniformly within the inclusive range. These ranges are examples, not thresholds or live measurements. No packets, files, sign-ins, device changes or operating-system actions are involved.

| Scenario ID | Category | Evidence metric | Range |
|---|---|---|---|
| authentication | Authentication anomaly | rejected_sign_ins | 5–15 |
| malware | Malware indicator | flagged_items | 1–3 |
| network | Abnormal network activity | concurrent_connections | 150–300 |
| policy | Access policy violation | policy_denials | 1–5 |
| configuration | Unexpected configuration change | changed_fields | 1–4 |
| resource | Resource utilization anomaly | cpu_percent | 90–100 |
| outbound | Outbound traffic anomaly | outbound_mib | 200–500 |
| benign | Normal benign activity | routine_operations | 1–10 |

All scenarios use the same eligible inventory from GET /api/security/simulation/devices. The benign scenario provides a comparison case. No category indicates a verified incident. The resource scenario is independent of the 3D lab's RAM and CPU model.

A request creates one session with one scenario and device. Entries have a one-based sequence within that session. An optional API seed repeats the evidence values under the same runtime, scenario and count. IDs and times remain independent. See the [API contract](SECURITY_API_CONTRACT.md) for fields and constraints.
