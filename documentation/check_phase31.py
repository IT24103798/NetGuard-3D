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
    from security import local_monitor as lm
    lm.collect=lambda:lm.Snapshot(system="Windows test",cpu=92,ram=63,sent=44,received=12,
        antivirus="restricted",firewall=dict(Domain=False,Private=False,Public=False))
    browser=driver.chromium.launch(channel="chrome",headless=True)
    page=browser.new_page(viewport={"width":1440,"height":960},service_workers="block")
    page.set_default_timeout(10000)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))

    def local(route):
        url=urlsplit(route.request.url)
        if url.netloc=="localhost:5173":
            return route.continue_()
        if url.netloc!="127.0.0.1:8000" or not url.path.startswith("/api/security/"):
            errors.append(route.request.url)
            return route.abort()
        headers={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"GET,POST",
                 "Access-Control-Allow-Headers":"content-type","Content-Type":"application/json"}
        if route.request.method=="OPTIONS":
            return route.fulfill(status=204,headers=headers)
        response=client.request(route.request.method,url.path+"?"+url.query,
                                content=route.request.post_data,headers={"Content-Type":"application/json"})
        return route.fulfill(status=response.status_code,headers=headers,body=response.content)

    page.route("**/*",local)
    page.goto(origin+"/?mode=security")
    page.get_by_role("link",name="Real Local Security Monitoring").click()
    page.get_by_role("button",name="Enable monitoring").click()
    expect(page.locator(".local-panel")).to_contain_text("Permission restricted",timeout=12000)
    expect(page.locator(".local-panel")).to_contain_text("Resource warning")
    expect(page.locator(".soc-entry")).to_contain_text("Windows Firewall profile review")
    page.set_viewport_size({"width":390,"height":844})
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    page.get_by_role("button",name="Disable monitoring").click()
    expect(page.locator(".local-panel")).to_contain_text("Disabled")
    page.locator(".soc-entry a").first.click()
    expect(page.locator(".soc-record .local-grid")).to_contain_text("Windows test")
    expect(page.locator(".soc-record a")).to_have_count(0)
    assert not errors, errors
    browser.close()
    client.close()
    print("Isolated local monitoring controls, warning, permissions, mobile and alert evidence passed")
