# Phase 30 · Security analytics and reports

The Security Analytics and Reports page runs inside DashboardShell. It uses the existing security client, cancellable reads, Recharts, severity badges and UTC formatting. The dashboard and export routes share one analytics calculation. Security records remain read-only. No migration, new dependency or background collector was added.

## Data flow

The local-only security router serves a combined analytics snapshot, a report catalog and CSV downloads. Each snapshot reads a single source in a SQLite transaction. Indexed source and timestamp ranges identify candidate records before exact UTC checks. Inventory supplies current zone membership. Alert links, stored assessments, investigation history and actual response targets supply the other dimensions. No live probes or network requests to virtual devices are involved.

The report center pins the selected window end when downloading a rolling report. Each download reads current records in a new transaction. A status change, late record or reassessment between display and download can change the result. Refresh before comparing. CSV rows carry the generation time and applied filter columns. All cells use CSV quoting. Potential spreadsheet expressions receive a leading apostrophe. Exports omit evidence bodies, credentials, analyst notes, titles, event descriptions, response reasons and device addresses.

## Verification and limits

Run backend pytest, Node frontend tests, frontend lint and production build. With the production build served on localhost port 5173 run documentation/check_phase30.py. It uses intercepted requests and a temporary SQLite database. The other browser checks cover navigation, monitoring, simulation, detection, risk, incident management, response and 3D behavior.

Export files are limited to 5,000 rows. The calculation holds the filtered cohort in memory and reads case and transition history for the selected source. Very large deployments need profiling and potentially incremental aggregation. The UI lists up to 250 category choices and ten ranked devices and recent responses. CSV downloads use the full matching report up to the limit.

Phase 31 requires a separately approved specification. Preserve source separation, UTC boundaries, evidence privacy and unavailable values in any future integration. See [metrics](SECURITY_METRIC_DEFINITIONS.md) and [reporting guide](SECURITY_REPORTING_USER_GUIDE.md).
