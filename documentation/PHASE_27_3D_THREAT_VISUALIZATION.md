# Phase 27 · Interactive 3D threat visualization

The SOC links into the existing VirtualLab and ComputerLab routes with security=1. DashboardShell keeps the SOC menu available. The existing campus, logical topology and room canvases own camera movement, picking, traffic and cleanup. No schema or topology change was required.

## Mapping and aggregation

deviceSecurity.js indexes campus.json by stable ID. The 28 campus entries and 40 individual PCs use separate identities. The Computing Lab switch keeps its existing ID across views. Only simulation records can open scene links. A single all-time summary supplies outstanding counts, maximum scores and unclassified counts. Missing, duplicate or incomplete batches fail closed. A complete summary permits green for supported devices without an outstanding row. The cloud and unsupported inventory groups remain grey.

The Computing Lab group aggregates com-lab-pcs-01 through com-lab-pcs-40. Zone totals use individual entries once and exclude the lab summary. The highest active score determines the displayed severity. Unclassified findings remain visible alongside affected device counts. Computing, Engineering and Server Room use building labels. Core devices appear in logical topology. Availability, traffic and risk remain independent.

## Rendering and checks

useOverlay.js controls filtering, refresh and cancellation. One instanced mesh draws the room outlines. Only affected or selected computers need floating security labels. Existing labels carry campus and logical indicators. The overlay adds no continuous render loop. The current 100-row batch covers the catalog. Larger inventories will need pagination. Dense labels can overlap at distant camera angles. Use inventory filters or focus a device.

Run documentation/check_phase27.py with the built site on port 5173 and local API on 8000. The script intercepts security reads with a temporary SQLite TestClient, injects a service failure, checks a 41-instance draw and verifies canvas removal when leaving the scene. The optional --screenshots flag captures the [campus](phase27-campus.png) and [lab](phase27-lab.png) with isolated synthetic records. These checks do not measure GPU memory reclamation or guarantee a frame rate.

Phase 28 can reuse linked alert IDs and device evidence after approval. Incident management remains unavailable.
