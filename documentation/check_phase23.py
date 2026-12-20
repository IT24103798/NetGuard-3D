"""Exercise the production UI against a temporary local FastAPI database."""
from pathlib import Path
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

    page.route("**/*", local)
    page.goto(ORIGIN + "/?mode=security")
    totals = page.locator(".sec-totals dd")
    expect(totals).to_have_text(["0"]*4)
    expect(page.locator(".sec-simulation .sim-log")).to_contain_text("No events match")
    page.get_by_role("combobox",name="Scenario").select_option("benign")
    page.get_by_role("combobox",name="Virtual device").select_option("com-lab-pcs-40")
    page.get_by_role("spinbutton").fill("2")
    button = page.get_by_role("button",name="Generate synthetic events")
    button.click()
    expect(page.get_by_role("alert")).to_contain_text("Check the log")
    assert not repository.summary().events
    button.click()
    expect(totals).to_have_text(["2","0","0","0"])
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
    expect(totals).to_have_text(["3","1","0","0"])
    expect(page.locator(".sec-simulation")).to_contain_text("1 matched")
    panel = page.locator(".sec-detection")
    expect(panel).to_contain_text("3 processed events")
    panel.locator(".detection-rules summary").click()
    expect(panel.locator(".detection-rules p")).to_have_count(7)
    panel.locator("summary").filter(has_text="NG-002").click()
    expect(panel.locator("pre")).to_contain_text("flagged_items")
    expect(panel).to_contain_text("Security unassessed")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
    page.get_by_label("Alert source").select_option("real_local")
    expect(panel).to_contain_text("No alerts match")
    page.get_by_label("Alert source").select_option("simulation")
    page.get_by_label("Alert category").select_option("Malware indicator")
    expect(panel).to_contain_text("NG-002")
    assert len(posts) == 3 and not errors, errors
    browser.close()
    client.close()
    print("Isolated failure, retry, batch, totals, evidence, filters and mobile persistence passed")
