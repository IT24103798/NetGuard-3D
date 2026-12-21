# 3D security overlay

Open [3D Threat Visualization](http://localhost:5173/?mode=lab&security=1) from Security Operations or turn on Security overlay in Virtual University. Existing direct links default to the ordinary scene.

1. Select a building to explore its inventory. Switch to Logical topology for servers and network equipment. Open Computing Lab to inspect individual PCs.
2. Search by name, ID or virtual IP. Select a result or model. Focus selected centers the camera and opens logical topology for campus devices. Reset camera restores the current view. View room clears the PC focus.
3. Use the severity selector to filter indicators and inventory. Total counts retain their all-time simulation scope. Traffic markers represent illustrative network activity. They provide no evidence of an attack path.
4. Expand a recent alert to see its explanation and available synthetic evidence. Open SOC alert shows the corresponding record. View in 3D returns from supported SOC records and priority devices.
5. Refresh security reads the latest summary. Auto refresh runs every 60 seconds while visible when enabled. Retry security after an API failure. The timestamp shows the last successful client refresh in UTC.

| Color | Meaning |
|---|---|
| Green | No active or acknowledged alerts recorded |
| Blue | Low |
| Yellow | Medium |
| Orange | High |
| Red | Critical |
| Grey | Unknown, unavailable, unsupported or unclassified, including active records without a positive severity |

Green does not verify security. A device can be offline and still have an active finding. Recent history includes resolved alerts. Building counts show affected devices and unclassified findings separately.
