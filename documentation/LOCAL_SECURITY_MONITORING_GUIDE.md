# Local security monitoring guide

1. Open [Real Local Security Monitoring](http://localhost:5173/?mode=security&tab=local). The target is the computer running the backend. The browser never supplies a target address.
2. Read the privacy notice. Choose an interval from 60 to 3,600 seconds. The default is 300. Choose Enable monitoring to schedule the first collection. Monitoring continues after leaving the page.
3. Refresh reads the latest stored state. Collect now requests a new local sample. Wait at least 30 seconds between starts. Apply interval changes the delay after collection. A Windows check can take up to 18 seconds.
4. Compare last attempt with last success. Partial indicates missing fields. If collection fails the prior sample may remain visible. Unsupported or restricted fields are unknown. Avoid changing permissions to obtain a reading.
5. Expand saved observations for historical evidence. Follow Real events or Real alerts for detailed review. Select Real local in risk assessment, incidents or analytics. Resource warnings, logon counts and update availability never trigger automatic security action.
6. Disable monitoring stops new collections. It retains stored events and the last successful session sample. Restarting the backend clears in-memory state and resets the collector to disabled. Existing resource and network monitors remain independent.

Review [privacy and limitations](SECURITY_PRIVACY_AND_LIMITATIONS.md) before enabling.
