# Phase 29 · Virtual security response and recovery

The local dashboard supports explicit operator decisions about simulation alerts linked to incidents. It never contacts a virtual address. No firewall, host, interface or physical device controls are used. There is no automatic response.

## Persistence and validation

The existing SQLite initializer verifies a backup before adding security_response_history and idx_response_target. Under BEGIN IMMEDIATE the service checks source, device eligibility, case membership, original alert, current version, action, reason and confirmation. One committed decision creates a response action, a matching audit entry and a history row. Validation failures roll back without action records. The actor label is Local operator. The dashboard does not authenticate individual analysts.

The existing action and audit foreign keys require the primary incident device. For multi-device incidents the action and audit parent rows therefore retain that anchor. Read security_response_history.target or the response API for the actual target. The latest sequence per target supplies the current state. Each version is the sequence of the last action, initially zero. Repeated stale requests return 409.

## Semantics

* Acknowledgement updates only the selected active synthetic alert. It remains outstanding for risk scoring.
* Isolation removes virtual links from the connectivity graph. Restriction leaves links visible but excludes the target from routing. Both suspend simulated traffic. Blocking a transit device can interrupt downstream connectivity.
* Recovery review records a reason and keeps the block. A separate confirmed restoration releases only this response control. Prior failures, configuration, risk, evidence, alerts and cases remain independent. Review and restoration remain available on the original linked alert after case closure or administrative disablement.
* The 40 individual Computing Lab IDs remain unchanged. The campus group derives reachability from individual computers. Resetting simulation controls cannot remove a persistent block.

## Synchronization and limitations

Virtual views fetch a batched state on entry, every 30 seconds and on focus. A same-origin BroadcastChannel announces changes. A failed state read suspends simulated traffic until retry. Other tabs or API clients can observe a delay until refresh. There is no server-side packet processing. A completed restore confirms removal of the response block only. The history endpoint paginates decisions. The current overview loads all eligible identities and selected-device choices, appropriate for the current campus size.

See the [operator guide](SECURITY_RESPONSE_USER_GUIDE.md) and [contract](SECURITY_API_CONTRACT.md). Phase 30 requires separate approval. Reports should separate simulated decisions from real observations, use actual targets and UTC timestamps, and distinguish actions from verified outcomes.
