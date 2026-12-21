# Phase 32 · Final integration decision

**CONDITIONALLY READY** for a local educational demonstration and reviewed source release. The complete isolated PC-40 exercise passed through investigation, response, recovery, resolution and export. Historical phase acceptance and Windows coverage remain conditional. This build is unsuitable for deployment as a public monitoring service.

* [Phase 01–32 matrix](FINAL_PROJECT_OVERVIEW.md) and [contributions](TEAM_CONTRIBUTIONS.md)
* [Architecture](SYSTEM_ARCHITECTURE.md), [SQLite](DATABASE_SCHEMA.md), [API inventory](API_DOCUMENTATION.md)
* [Measured results](FINAL_TEST_REPORT.md), [security](SECURITY_AND_PRIVACY.md), [prioritized findings](PROJECT_LIMITATIONS.md)
* [Operator manual](USER_MANUAL.md), [demonstration](FINAL_DEMONSTRATION_GUIDE.md), [setup](../SETUP_GUIDE.md)

## Changes

App.jsx and DashboardShell.jsx now load heavyweight pages on demand. ComputerLab.jsx links device details to the implemented overlay. The Phase 27 browser test now generates the PC event through the UI, checks Core reachability on both sides of recovery, resolves the case and verifies its exported CSV. The local monitor tests exercise every response verb against the real host. Setup, progress files, ignore rules and the final documentation were updated. No endpoint, database schema, dependency version or monitoring policy changed.

## Manual release review

Confirm the branch and file list first. Include documentation, test scripts, source, package lock, requirements and existing assets. Keep the local validation directory, credentials, databases, logs and generated builds out of the release. Run the following only as appropriate after reviewing the changes.

```powershell
git status --short --branch
git diff --check
git diff --stat
git ls-files --others --exclude-standard
git add -- .gitignore README.md SETUP_GUIDE.md KAVINDU_CSNE_PROGRESS.md PRAWEEN_CYBERSECURITY_PROGRESS.md backend/tests/test_local_monitor.py frontend/README.md frontend/src/App.jsx frontend/src/components/DashboardShell.jsx frontend/src/lab/ComputerLab.jsx documentation
git diff --cached --check
git diff --cached --stat
git diff --cached
```

After explicit team approval only, the proposed publication commands are:

```powershell
git commit -m "Validate NetGuard 3D integration and document Phase 32"
git push origin Praween
```

No branch change, merge, tag, commit or push was performed in Phase 32.
