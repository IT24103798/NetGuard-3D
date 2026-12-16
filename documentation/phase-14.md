# Kavindu · Phase 14 · University digital twin

Open [NetGuard 3D](http://localhost:5173/) and choose **Virtual University**. The buildings are illustrative low-poly environments. Their positions and appearance are independent of the logical link model.

- Select Computing, Engineering or the University Server Room. The inventory filters to that zone. Server Room has six nodes and each faculty has nine. Four core nodes are available through the logical view.
- Toggle **Logical topology** to inspect all 28 nodes and 27 links. Use the existing groups for the 105 represented wired PCs. No separate department records exist in this snapshot.
- From Computing, choose **Enter lab**, select the Computing Lab PCs group, or use **Open Computing Lab** on the Virtual University page. The 40 individual PCs are part of the 105. Staff and Engineering computers remain grouped.
- Drag to orbit, scroll or pinch to zoom, and use **Reset camera** to restore the current framing. The current tab remembers camera poses by scene and selection while the app stays mounted. Resizing to a substantially different aspect ratio reframes the scene.
- Select a desk or access switch, or use the inventory. Use **View room** to leave the close-up. Fullscreen has a collapsible details panel and falls back to an expanded page view when native fullscreen is unavailable.
- The moving markers are illustrations along the existing logical links. They never contact virtual addresses. The panel reports link counts. Traffic measurements and resource usage have no simulation source and remain unavailable. Cybersecurity is a placeholder.

## Verification

Run the following from the project root with both local servers available, using the Python environment described in [hybrid.md](hybrid.md).

```powershell
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run build -- --emptyOutDir=false
.venv-local/Scripts/python.exe documentation/check_navigation.py
.venv-local/Scripts/python.exe documentation/check_phase14.py
Push-Location backend
../.venv-local/Scripts/python.exe -m pytest -q
Pop-Location
```

The Phase 14 check runs Chrome at a fixed viewport with external requests blocked. It counts WebGL marker draws over three seconds. This measures render submissions for the room on the test machine, not display refresh or GPU performance on other hardware.
