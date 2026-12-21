"""Exercise the production UI against a temporary local FastAPI database."""
from pathlib import Path
from contextlib import closing
from tempfile import TemporaryDirectory
import sys
from urllib.parse import urlsplit

from fastapi.testclient import TestClient
from playwright.sync_api import sync_playwright, expect

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
import database
from main import app
from security import models, repository

ORIGIN = "http://localhost:5173"
with TemporaryDirectory() as folder, sync_playwright() as driver:
    database.DATA_DIR = Path(folder)
    database.DB_PATH = database.DATA_DIR / "simulation.db"
    database.init_db()
    models.initialize()
    # No lifespan or collectors. Intercept every API request before it leaves Chrome.
    client = TestClient(app, client=("127.0.0.1", 5001), headers={"Origin":ORIGIN})
    browser = driver.chromium.launch(channel="chrome", headless=True)
    page = browser.new_page(service_workers="block")
    page.set_default_timeout(8000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    posts = []

    def local(route):
        request = route.request
        url = urlsplit(request.url)
        if url.netloc == "localhost:5173" and request.method == "GET":
            return route.continue_()
        if url.netloc != "127.0.0.1:8000" or not url.path.startswith("/api/security/"):
            errors.append(url.path)
            return route.abort()
        headers = {"Access-Control-Allow-Origin":ORIGIN,"Access-Control-Allow-Methods":"GET,POST",
                   "Access-Control-Allow-Headers":"content-type","Content-Type":"application/json"}
        if request.method == "OPTIONS":
            return route.fulfill(status=204,headers=headers)
        if request.method == "POST":
            posts.append(request.post_data_json)
            if len(posts) == 1:
                return route.fulfill(status=503,headers=headers,body="{}")
        response = client.request(request.method, url.path+"?"+url.query,
                                  content=request.post_data,headers={"Content-Type":"application/json"})
        route.fulfill(status=response.status_code, headers=headers,body=response.content)

    def visit(name):
        menu = page.get_by_role("button",name="Menu",exact=True)
        if menu.is_visible():
            menu.click()
        page.locator(".soc-nav").get_by_role("link",name=name,exact=True).click()
        expect(page.locator(".soc h1")).to_have_text(name)

    page.route("**/*", local)
    held = []
    page.route("**/api/security/overview?*", lambda route: held.append(route), times=1)
    page.goto(ORIGIN + "/?mode=security")
    totals = page.locator(".sec-totals dd")
    expect(page.locator(".soc-skeleton")).to_be_visible()
    page.wait_for_timeout(300)
    held[0].fulfill(status=503,headers={"Access-Control-Allow-Origin":ORIGIN},body="{}")
    page.get_by_role("button",name="Retry").click()
    inventory = client.get("/api/security/overview").json()["identities"]
    expect(totals).to_have_text(["0","0",str(inventory),"0"])
    visit("Security Simulation")
    expect(page.locator(".sec-simulation .sim-log")).to_contain_text("No events match")
    page.get_by_role("combobox",name="Scenario").select_option("benign")
    page.get_by_role("combobox",name="Virtual device").select_option("com-lab-pcs-40")
    page.get_by_role("spinbutton").fill("2")
    button = page.get_by_role("button",name="Generate synthetic events")
    button.click()
    expect(page.get_by_role("alert")).to_contain_text("Check the log")
    assert not repository.summary().events
    button.click()
    expect(page.locator(".sec-simulation")).to_contain_text("2 generated")
    expect(page.locator(".sec-simulation .sim-log details")).to_have_count(2)
    page.locator(".sec-simulation .sim-log summary").first.click()
    expect(page.locator(".sec-simulation .sim-log pre")).to_contain_text('"scenario_id": "benign"')
    page.get_by_label("Log category").select_option("Malware indicator")
    expect(page.locator(".sec-simulation .sim-log")).to_contain_text("No events match")
    page.get_by_label("Log category").select_option("")
    page.get_by_label("Filter by device ID").fill("com-lab-pcs-40")
    expect(page.locator(".sec-simulation .sim-log details")).to_have_count(2)
    page.get_by_label("Log source").select_option("real_local")
    expect(page.locator(".sec-simulation .sim-log")).to_contain_text("No events match")
    page.set_viewport_size({"width":390,"height":844})
    page.reload()
    expect(page.locator(".sec-simulation .sim-log details")).to_have_count(2)
    page.locator(".sec-simulation .sim-log summary").first.click()
    expect(page.locator(".sec-simulation .sim-log pre")).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
    page.get_by_role("combobox",name="Scenario").select_option("malware")
    page.get_by_role("combobox",name="Virtual device").select_option("com-lab-pcs-40")
    page.get_by_role("button",name="Generate synthetic event",exact=True).click()
    expect(page.locator(".sec-simulation")).to_contain_text("1 matched")
    panel = page.locator(".sec-detection")
    expect(panel).to_contain_text("3 processed events")
    visit("SOC Overview")
    expect(totals).to_have_text(["3","1",str(inventory),"0"])
    expect(page.locator(".soc-ring b")).to_have_text("1")
    expect(page.locator(".soc-category b")).to_have_text("1")
    expect(page.locator(".soc-plot svg").first).to_be_visible()
    page.get_by_label("Time range").select_option("7d")
    expect(page.locator(".soc-values div")).to_have_count(7)
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
    visit("Detection Rules")
    expect(page.locator(".soc-rules article")).to_have_count(7)
    visit("Security Events")
    page.get_by_label("Event category").select_option("Malware indicator")
    expect(page.locator(".soc-record")).to_have_count(1)
    page.locator(".soc-record summary").click()
    expect(page.locator(".soc-record pre")).to_contain_text("flagged_items")
    expect(page.locator(".soc-record")).to_contain_text("matched")
    visit("Security Alerts")
    panel = page.locator(".soc-list")
    panel.locator("summary").filter(has_text="NG-002").click()
    expect(panel.locator("pre")).to_contain_text("flagged_items")
    expect(panel).to_contain_text("Security unassessed")
    assessment = client.get("/api/security/alerts").json()["items"][0]
    expect(panel.locator(".risk-detail")).to_contain_text(assessment["risk_explanation"])
    expect(panel.locator(".risk-detail dt")).to_have_count(4)
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
    page.get_by_label("Alert severity").select_option("unclassified")
    expect(panel).to_contain_text("No alerts match")
    page.get_by_label("Alert severity").select_option(assessment["severity"])
    expect(panel.locator("summary").filter(has_text="NG-002")).to_be_visible()
    page.get_by_label("Alert order").select_option("risk_asc")
    page.get_by_label("Security data source").select_option("real_local")
    expect(panel).to_contain_text("No alerts match")
    page.get_by_label("Security data source").select_option("simulation")
    page.get_by_label("Alert category").select_option("Malware indicator")
    expect(panel).to_contain_text("NG-002")
    page.get_by_label("Alert device").select_option("com-lab-pcs-40")
    page.get_by_label("Alert status").select_option("active")
    page.get_by_label("Search alerts").fill("NG-002")
    page.get_by_role("button",name="Search",exact=True).click()
    expect(panel.locator("summary")).to_have_count(1)
    visit("Risk Assessment")
    expect(page.locator(".risk-panel li")).to_contain_text("com-lab-pcs-40")
    page.set_viewport_size({"width":1440,"height":950})
    expect(page.locator(".risk-panel li")).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
    # Reproduce a Phase 24 alert with no assessment in this temporary DB only.
    page.get_by_label("Time range").select_option("all")
    expect(page.locator(".risk-panel li")).to_be_visible()
    assert database.DB_PATH.parent == Path(folder)
    with closing(database.get_connection()) as db, db:
        db.execute("DELETE FROM security_risk_scores WHERE alert_id=?", (assessment["id"],))
    page.reload()
    expect(page.locator(".risk-panel li .risk-badge")).to_have_text("unclassified",ignore_case=True)
    page.get_by_role("button",name="Score pending simulations (1)").click()
    expect(page.locator(".risk-panel li")).to_contain_text(str(assessment["risk_score"])+"/100")
    expect(page.get_by_role("button",name="Score pending simulations (1)")).to_have_count(0)
    assert len(posts) == 4 and not errors, errors
    for _ in range(5):
        assert client.post("/api/security/simulation/events",json=posts[1]).status_code == 201
    visit("Security Events")
    expect(page.locator(".soc-record")).to_have_count(10)
    page.get_by_role("button",name="Next").click()
    expect(page.locator(".soc-record")).to_have_count(3)
    page.get_by_role("button",name="Previous").click()
    expect(page.locator(".soc-record")).to_have_count(10)
    assert not errors, errors
    browser.close()
    client.close()
    print("Isolated failure, retry, batch, totals, evidence, filters and mobile persistence passed")
