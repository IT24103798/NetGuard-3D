# NetGuard 3D

NetGuard 3D is a local educational dashboard for computer monitoring, a simulated university network and security investigations. Explore the campus, follow a virtual alert into the Computing Lab, review evidence, restore virtual connectivity and export a case report.

**Phase 32 status: CONDITIONALLY READY** for a trusted local demonstration. See the [final decision](documentation/PHASE_32_FINAL_INTEGRATION_REPORT.md), [completion matrix](documentation/FINAL_PROJECT_OVERVIEW.md) and [test report](documentation/FINAL_TEST_REPORT.md).

## Start here

Follow the [Windows setup guide](SETUP_GUIDE.md) with Python 3.14, Node 24 and npm. Start the FastAPI service on 127.0.0.1 port 8000 and the production frontend on port 5173. Open [the dashboard](http://localhost:5173/). Chrome with WebGL is recommended.

| Task | Guide |
|---|---|
| Navigate the application | [Operator manual](documentation/USER_MANUAL.md) |
| Run an isolated demonstration | [Final demonstration](documentation/FINAL_DEMONSTRATION_GUIDE.md) |
| Review implementation | [Architecture](documentation/SYSTEM_ARCHITECTURE.md), [API](documentation/API_DOCUMENTATION.md), [SQLite](documentation/DATABASE_SCHEMA.md) |
| Prepare a release | [Privacy](documentation/SECURITY_AND_PRIVACY.md), [limitations](documentation/PROJECT_LIMITATIONS.md), [team evidence](documentation/TEAM_CONTRIBUTIONS.md) |

The backend samples approved local endpoints and host resources. Additional Windows security observations start disabled. The virtual campus, its traffic, synthetic events and connectivity controls remain within the educational model. Do not expose the local services publicly.

![Simulated campus and severity labels](documentation/phase27-campus.png)
