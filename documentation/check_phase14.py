"""Phase 14 browser checks. Run against the built site with Playwright and Chrome."""
from playwright.sync_api import sync_playwright

URL = "http://localhost:5173/"
with sync_playwright() as driver:
    browser = driver.chromium.launch(channel="chrome", headless=True,
                                      args=["--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width": 1440, "height": 1000})
    page.set_default_timeout(12000)
    errors, outside = [], []
    page.on("pageerror", lambda err: errors.append(err.stack))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.route("**/*", lambda route: route.continue_() if (route.request.url.startswith(URL)
               or (route.request.method == "GET" and
                   route.request.url in {"http://127.0.0.1:8000/api/virtual/configurations",
                   "http://127.0.0.1:8000/api/security/responses?overview=true&limit=1"}))
               else (outside.append(route.request.url), route.abort()))
    # Count actual instanced marker draws rather than browser animation callbacks.
    page.add_init_script("""window.samples = [];
      const gl = WebGL2RenderingContext.prototype;
      const draw = gl.drawElementsInstanced;
      gl.drawElementsInstanced = function(...args) {
        // Normal workload draws two markers per active PC.
        if (args[4] === 80 && this.canvas.isConnected) window.samples.push(performance.now());
        return draw.apply(this, args);
      };""")
    page.goto(URL + "?mode=lab")
    page.evaluate("window.originalPage = true")

    def click(name):
        page.get_by_role("button", name=name, exact=True).first.click()

    def hit(x, y):
        canvas = page.locator(".twin-frame canvas")
        rect = canvas.bounding_box()
        canvas.click(position={"x": rect["width"]*x, "y": rect["height"]*y})

    page.locator(".twin-building").first.wait_for()
    page.wait_for_timeout(1200)
    assert page.locator(".twin-building").count() == 3
    assert page.locator(".lab-device").count() == 28
    hit(.28, .53)
    page.wait_for_url("**zone=Computing")
    assert page.locator(".lab-device").count() == 9
    click("Back to campus")
    for name, count in [("Engineering Faculty", 9), ("University Server Room", 6)]:
        page.locator(".twin-building").get_by_text(name, exact=True).click()
        assert page.locator(".lab-device").count() == count
        click("Back to campus")
    click("Logical topology")
    page.locator(".lab-node-label").first.wait_for()
    assert page.locator(".lab-node-label").count() == 28
    page.locator(".lab-device").filter(has_text="DNS Server").click()
    assert "dns-server" in page.locator(".lab-details").inner_text()
    click("Campus 3D")
    page.locator(".twin-zone").filter(has_text="Clear selection").click()
    page.locator(".twin-zone").filter(has_text="Computing Faculty").click()
    page.locator(".lab-device").filter(has_text="Computing Lab PCs").click()
    page.locator(".lab-open-computer-button").click()
    page.locator(".computer-lab canvas").wait_for()
    assert page.locator(".computer-device").count() == 41
    print("Campus mesh, zone inventories, logical topology and lab entry passed", flush=True)
    page.wait_for_timeout(1400)
    page.evaluate("window.samples = []")
    page.wait_for_timeout(3000)
    samples = page.evaluate("window.samples")
    assert len(samples) > 2
    print("Animated room, marker frames per second", round(1000*(len(samples)-1)/(samples[-1]-samples[0]),1),
          "canvas pixels", page.locator("canvas").evaluate("c=>[c.width,c.height]"), flush=True)
    click("Pause markers")
    page.wait_for_timeout(400)
    frames = page.evaluate("window.samples.length")
    page.wait_for_timeout(500)
    assert page.evaluate("window.samples.length") == frames
    hit(.46,.52)
    page.locator(".twin-info").wait_for()
    assert "com-lab-pcs-" in page.locator("#pc-info").inner_text()
    click("Device details")
    assert not page.locator("#pc-info").is_visible()
    page.locator(".computer-search").fill("PC-40")
    page.locator(".computer-device").click()
    info = page.locator("#pc-info").inner_text()
    assert "com-lab-pcs-40" in info and "192.168.31.49" in info
    assert "192.168.31.0" in info and "255.255.255.0" in info
    assert info.count("Not Available") == 5
    click("Fullscreen")
    page.locator(".twin-floating summary").click()
    assert "PC-40" in page.locator(".twin-floating").inner_text()
    click("Exit fullscreen")
    click("View room")
    page.locator(".computer-search").fill("Switch")
    page.locator(".computer-device").click()
    assert "com-lab-switch" in page.locator("#pc-info").inner_text()
    click("Reset camera")
    click("Computing Faculty")
    page.locator(".twin-building").first.wait_for()
    page.go_back()
    page.locator(".computer-lab canvas").wait_for()
    assert "com-lab-switch" in page.locator("#pc-info").inner_text()
    page.locator(".computer-back-button").click()
    page.locator(".twin-building").first.wait_for()
    assert page.evaluate("window.originalPage === true")
    assert not outside, outside
    assert not errors, errors[:2]
    print("PC mesh, details, switch, markers, fullscreen, history and local navigation passed")
    browser.close()
