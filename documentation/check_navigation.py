"""Smoke test the unified production frontend with Chrome and Playwright."""
from playwright.sync_api import sync_playwright

BASE = "http://localhost:5173/"
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel="chrome", headless=True,
                                         args=["--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width": 1440, "height": 950})
    page.set_default_timeout(25000)
    errors = []
    page.on("pageerror", lambda error: errors.append(error.stack))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)

    def visit(label, selector):
        if page.get_by_role("button", name="Menu").is_visible():
            page.get_by_role("button", name="Menu").click()
        page.locator("#ng-nav").get_by_role("link", name=label, exact=True).click()
        page.locator(selector).first.wait_for()
        page.wait_for_timeout(350)
        width = page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
        print(label, "overflow", width, flush=True)
        assert width <= 1, label
        current = "SOC Overview" if label == "Cybersecurity Center" else label
        assert current in page.locator("#ng-nav [aria-current]").text_content()

    page.goto(BASE)
    page.locator(".ng-card").first.wait_for()
    assert page.locator(".ng-card").count() == 2
    assert page.locator('a[href*="mode=computers"]').count() == 0
    visit("Real Network Monitoring", ".network-3d canvas")
    page.get_by_text("SYSTEM ONLINE", exact=False).first.wait_for()
    page.locator("summary").click()
    page.get_by_text("Automatically follow Wi-Fi").wait_for()
    requests = []
    allowed = {BASE, *("http://127.0.0.1:8000/api/" + path for path in
                       ("devices", "network/stats", "network/topology", "network/history",
                        "virtual/configurations", "security/responses?overview=true&limit=1", "interfaces"))}
    page.route("**/*", lambda route: route.continue_() if (
               route.request.url.startswith(BASE) or
               (route.request.method == "GET" and route.request.url in allowed))
               else (requests.append(route.request.url), route.abort()))
    visit("Virtual University", ".virtual-lab canvas")
    assert page.locator(".lab-device").count() == 28
    for faculty in ("Computing", "Engineering"):
        page.locator(".lab-zone-select").select_option(faculty)
        assert 0 < page.locator(".lab-device").count() < 28
    page.locator(".open-lab").click()
    page.locator(".computer-lab canvas").wait_for()
    page.get_by_text("PC-40", exact=False).first.wait_for(state="attached")
    page.locator(".computer-back-button").click()
    page.locator(".virtual-lab canvas").wait_for()
    page.locator(".open-lab").click()
    page.locator(".computer-lab canvas").wait_for()
    assert page.locator("#ng-nav [aria-current]").text_content() == "Virtual University"
    assert page.locator(".computer-device").count() == 41
    assert not requests, requests
    page.unroute("**/*")
    visit("Cybersecurity Center", ".security-slot")
    visit("Overview", ".ng-hero")
    page.set_viewport_size({"width": 390, "height": 844})
    for label, selector in [
        ("Real Network Monitoring", ".network-3d canvas"),
        ("Virtual University", ".virtual-lab canvas"),
        ("Overview", ".ng-hero"),
    ]:
        visit(label, selector)
        if label == "Virtual University":
            page.locator(".open-lab").click()
            page.locator(".computer-lab canvas").wait_for()
            assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
    assert not errors, errors[:2]
    print("Unified desktop and mobile navigation passed")
    browser.close()
