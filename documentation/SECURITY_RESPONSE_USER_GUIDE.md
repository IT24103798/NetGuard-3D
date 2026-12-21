# Virtual response guide

1. Open [Incident Investigation](http://localhost:5173/?mode=security&tab=incidents&source=simulation). Expand an alert in an open or investigating simulation case and choose Manage virtual response. Alternatively open [Response Management](http://localhost:5173/?mode=security&tab=responses), select a virtual device and choose its linked alert.
2. Review the device, case and alert. Enter a reason and choose Acknowledge alert, Isolate virtual device or Restrict virtual access. Review the dialog and explicitly confirm or cancel. Real devices cannot be selected.
3. Use View in 3D to inspect the virtual state. Isolation disconnects links. Restricted links remain visible with traffic suspended. Purple lab screens indicate blocked virtual traffic. Severity badges and availability remain independent. Network simulation resets preserve response controls.
4. Select a blocked device under Active virtual controls. Review its evidence and record recovery findings. Confirm Record recovery review. The device remains blocked.
5. Enter the restoration rationale and confirm Restore virtual connectivity. Check the history and 3D view. Normal means the response block has been released. Existing failures or configuration can still prevent connectivity.
6. Expand a history entry for the UTC timestamp, reason, state change, actor, outcome, audit reference and related incident. Continue investigation separately. Restoration leaves alerts, risk scores and case status intact.

If a request fails, refresh and inspect history before repeating it. Stale decisions require a fresh review. When response state cannot be loaded, virtual traffic pauses until a successful retry.
