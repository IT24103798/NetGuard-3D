"""Current dashboard smoke check, allowing only the local UI and API."""
from urllib.parse import urlsplit
from time import perf_counter
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as driver:
    browser = driver.chromium.launch(channel="chrome", headless=True,
                                    args=["--enable-unsafe-swiftshader"])
    page = browser.new_page()
    page.set_default_timeout(20000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.on("response", lambda r: errors.append((r.status, r.url)) if r.status >= 400 else None)
    page.on("requestfailed", lambda r: errors.append((r.failure, r.url))
            if r.failure != "net::ERR_ABORTED" else None)

    def local(route):
        url = urlsplit(route.request.url)
        if url.netloc in {"localhost:5173", "127.0.0.1:8000"} and route.request.method in {"GET", "OPTIONS"}:
            route.continue_()
        else:
            errors.append(url.netloc)
            route.abort()

    page.route("**/*", local)

    def visit(label, selector):
        menu = page.get_by_role("button", name="Menu", exact=True)
        if menu.is_visible():
            menu.click()
        page.locator("#ng-nav").get_by_role("link", name=label, exact=True).click()
        page.locator(selector).first.wait_for()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), label

    for width in (1440, 390):
        page.set_viewport_size({"width": width, "height": 900})
        start = perf_counter()
        page.goto("http://localhost:5173/")
        page.locator(".ng-hero").wait_for()
        print(width, "dashboard ms", round(1000 * (perf_counter() - start)))
        visit("Real Network Monitoring", ".network-3d canvas")
        start = perf_counter()
        visit("Virtual University", ".virtual-lab canvas")
        page.locator(".twin-building").first.wait_for()
        print(width, "campus ms", round(1000 * (perf_counter() - start)))
        for zone, count in (("Computing", 9), ("Engineering", 9), ("Server Room", 6)):
            page.locator(".lab-zone-select").select_option(zone)
            expect(page.locator(".lab-device")).to_have_count(count)
        toggle = page.locator('[aria-controls="campus-details"]')
        toggle.click()
        expect(page.locator("#campus-details")).to_be_visible()
        controls = page.locator("#campus-details")
        controls.get_by_role("button", name="Pause", exact=True).click()
        controls.locator("#simulation-speed").select_option("3")
        controls.locator("#simulation-workload").select_option("high")
        controls.get_by_role("button", name="Start / Resume").click()
        expect(controls.get_by_role("button", name="Pause", exact=True)).to_be_visible()
        controls.get_by_role("button", name="Reset", exact=True).click()
        expect(controls.locator("#simulation-speed")).to_have_value("1")
        expect(controls.locator("#simulation-workload")).to_have_value("normal")
        toggle.click()
        start = perf_counter()
        page.locator(".open-lab").click()
        page.locator(".computer-lab canvas").wait_for()
        expect(page.locator(".computer-device")).to_have_count(41)
        print(width, "room ms", round(1000 * (perf_counter() - start)))
        page.locator(".computer-search").fill("PC-40")
        page.locator(".computer-device").click()
        expect(page.locator("#pc-info")).to_contain_text("com-lab-pcs-40")
        visit("Network Analytics", ".analytics")
        visit("Resource Monitor", ".resources")
        page.locator(".rs-ready").wait_for()
        page.locator(".rs-tabs").get_by_text("Virtual Computing Lab").click()
        page.get_by_label("Resource workload").select_option("high")
        page.get_by_label("Search virtual PCs").fill("com-lab-pcs-40")
        page.locator(".vr-scroll summary").click()
        page.locator('select:has(option[value="com-lab-pcs-40"])').select_option("com-lab-pcs-40")
        page.locator("input[name=demand]").fill("14")
        session = page.context.new_cdp_session(page)
        before = session.send("Runtime.getHeapUsage")["usedSize"]
        page.get_by_role("button", name="Apply", exact=True).click()
        expect(page.locator(".vr-scroll tbody")).to_contain_text("Unallocated 2.00 GiB")
        after = session.send("Runtime.getHeapUsage")["usedSize"]
        print(width, "JS heap MiB", round(before / 2**20, 2), round(after / 2**20, 2))
        session.detach()
        page.get_by_role("button", name="Clear override").click()
        visit("Cybersecurity Center", ".security-slot")
        security = page.locator(".security-slot")
        expect(security).to_contain_text("Detection enabled")
        expect(security).to_contain_text("Database available")
        for source in ("real_local", "simulation", ""):
            with page.expect_response(lambda r: "/api/security/overview" in r.url) as response:
                page.get_by_label("Security data source").select_option(source)
            payload = response.value.json()
            stats = payload["summary"]
            values = [stats["events"], stats["active_alerts"], payload["identities"], stats["open_incidents"]]
            expect(security.locator(".sec-totals dd")).to_have_text([str(n) for n in values])
            if not stats["events"]:
                expect(security).to_contain_text("No events in this range.")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
        visit("Overview", ".ng-hero")
        assert not errors, errors[:3]
        print(width, "navigation and 3D smoke passed", flush=True)
    browser.close()
