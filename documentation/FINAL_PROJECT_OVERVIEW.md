# NetGuard 3D · final project overview

NetGuard combines local computer monitoring with an educational campus simulator. The [architecture](SYSTEM_ARCHITECTURE.md) keeps these domains separate. An operator can inspect real resource counters, generate synthetic evidence for a virtual PC, investigate a case, suspend its simulated traffic and download a report.

## Phase acceptance matrix

Verified means that implementation and representative tests were found. It does not imply independent acceptance of every historical requirement. Git history starts the combined baseline at f875441. No individual 01–13 briefs or separate Phase 19 acceptance document were found.

| Phase | Evidence and status |
|---|---|
| 01 | Individual scope unverified. Covered only by the combined baseline checks below. |
| 02 | Individual scope unverified. Covered only by the combined baseline checks below. |
| 03 | Individual scope unverified. Covered only by the combined baseline checks below. |
| 04 | Individual scope unverified. Covered only by the combined baseline checks below. |
| 05 | Individual scope unverified. Covered only by the combined baseline checks below. |
| 06 | Individual scope unverified. Covered only by the combined baseline checks below. |
| 07 | Individual scope unverified. Covered only by the combined baseline checks below. |
| 08 | Individual scope unverified. Covered only by the combined baseline checks below. |
| 09 | Individual scope unverified. Covered only by the combined baseline checks below. |
| 10 | Individual scope unverified. Covered only by the combined baseline checks below. |
| 11 | Individual scope unverified. Covered only by the combined baseline checks below. |
| 12 | Individual scope unverified. Covered only by the combined baseline checks below. |
| 13 | Individual scope unverified. Covered only by the combined baseline checks below. |
| 14 | Verified combined dashboard, local interfaces, topology, 3D campus, room and camera controls |
| 15 | Verified playback, traffic, failure and recovery simulation |
| 16 | Verified configuration validation, persistence and device editing |
| 17 | Verified network metrics, zone comparisons and session analytics |
| 18 | Verified CPU, RAM, swap, storage and virtual workloads |
| 19 | Unverified handover. Campus inventory and management totals exist. Separate management requirements unavailable |
| 20 | Verified stable identities, source separation and telemetry |
| 21 | Repeated integration and regression checks. Historical scope gaps remain |
| 22 | Verified schema, backups, event validation and local API controls |
| 23 | Verified benign and matching synthetic event generation |
| 24 | Verified deterministic rule evaluation and explanations |
| 25 | Verified risk scoring, classification and missing evidence handling |
| 26 | Verified SOC statistics, filters, records and recovery |
| 27 | Verified 3D overlays and PC navigation |
| 28 | Verified case creation, investigation, resolution and reopening |
| 29 | Verified confirmed simulation-only isolation, review and restoration |
| 30 | Verified analytics, source-specific filters and CSV export |
| 31 | Partially verified on Windows. Permission-limited checks verified with mocks |
| 32 | Integration, restore, clean install, documentation and demonstration tested. Conditional release |

![Campus with isolated simulation examples](phase27-campus.png)

![Computing Lab with isolated simulation examples](phase27-lab.png)

These are existing Phase 27 examples from temporary synthetic records. They illustrate the scenes and do not represent current findings.
