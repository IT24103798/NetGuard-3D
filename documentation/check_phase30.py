"""Chrome against isolated simulation data. Only local static assets leave the interceptor."""
import csv
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit
from fastapi.testclient import TestClient
from playwright.sync_api import sync_playwright, expect

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"backend"))
import database
from main import app
from security import models

origin="http://localhost:5173"
with TemporaryDirectory() as folder, sync_playwright() as driver:
    database.DATA_DIR=Path(folder)
    database.DB_PATH=Path(folder)/"reports.db"
    database.init_db()
    models.initialize()
    client=TestClient(app,client=("127.0.0.1",5001),headers={"Origin":origin})
    for device in ("com-lab-pcs-40","dns-server"):
        assert client.post("/api/security/simulation/events",json=dict(device_id=device,scenario_id="malware",count=1,seed=2)).status_code==201
    browser=driver.chromium.launch(channel="chrome",headless=True)
    page=browser.new_page(viewport={"width":1440,"height":960},service_workers="block")
    page.set_default_timeout(10000)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))

    def local(route):
        url=urlsplit(route.request.url)
        if url.netloc=="localhost:5173":
            return route.continue_()
        if url.netloc!="127.0.0.1:8000" or not url.path.startswith("/api/security/") or route.request.method!="GET":
            errors.append(route.request.url)
            return route.abort()
        response=client.get(url.path+"?"+url.query)
        return route.fulfill(status=response.status_code,headers={"Access-Control-Allow-Origin":origin,
            "Content-Type":response.headers["content-type"]},body=response.content)

    page.route("**/*",local)
    page.goto(origin+"/?mode=security")
    page.get_by_role("link",name="Security Analytics and Reports").click()
    cards=page.locator(".security-analytics .sec-totals dd")
    expect(cards).to_have_text(["2","2","2","0"])
    expect(page.locator(".security-analytics .soc-plot svg").first).to_be_visible()
    expect(page.locator(".security-analytics progress").first).to_be_visible()
    page.get_by_label("Reporting period").select_option("90d")
    expect(page.locator(".soc-values div")).to_have_count(90)
    page.get_by_label("Faculty or zone").select_option("Computing")
    expect(cards).to_have_text(["1","1","1","0"])
    with page.expect_download() as download:
        page.get_by_role("button",name="Download Security alerts").click()
    with download.value.path().open(encoding="utf-8-sig",newline="") as stream:
        rows=list(csv.DictReader(stream))
        assert len(rows)==1 and rows[0]["device_id"]=="com-lab-pcs-40" and rows[0]["filter_period"]=="90d"
    page.set_viewport_size({"width":390,"height":844})
    page.get_by_label("Report source").select_option("real_local")
    expect(cards).to_have_text(["0"]*4)
    expect(page.locator(".report-center")).to_contain_text("No matching records")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    assert not errors,errors
    browser.close()
    client.close()
    print("Desktop and mobile analytics, 90 buckets, faculty and source filters, empty state and CSV download passed")
