"""Chrome + temporary SQLite. Only simulation fixtures in the isolated TestClient."""
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit
from fastapi.testclient import TestClient
from playwright.sync_api import sync_playwright, expect

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"backend"))
import database
from main import app
from security import models

origin="http://localhost:5173"
base="/api/security/"
pc="com-lab-pcs-40"
with TemporaryDirectory() as folder, sync_playwright() as driver:
    database.DATA_DIR=Path(folder)
    database.DB_PATH=Path(folder)/"overlay.db"
    database.init_db()
    models.initialize()
    client=TestClient(app,client=("127.0.0.1",5001),headers={"Origin":origin})
    for device in (pc,"dns-server"):
        result=client.post(base+"simulation/events",json=dict(device_id=device,scenario_id="malware",count=1,seed=2))
        assert result.status_code==201
    assessment=client.get(base+"alerts",params={"device_id":pc}).json()["items"][0]
    browser=driver.chromium.launch(channel="chrome",headless=True,args=["--enable-unsafe-swiftshader"])
    page=browser.new_page(viewport={"width":1440,"height":1050},service_workers="block")
    page.set_default_timeout(10000)
    errors=[]
    calls=[]
    page.on("pageerror",lambda err:errors.append(err.stack))
    page.on("console",lambda msg:errors.append(msg.text) if msg.type=="error" and "503" not in msg.text else None)

    def local(route):
        r=route.request
        url=urlsplit(r.url)
        if r.method=="GET" and (url.netloc=="localhost:5173" or
            (url.netloc=="127.0.0.1:8000" and url.path=="/api/virtual/configurations")):
            return route.continue_()
        if r.method!="GET" or url.netloc!="127.0.0.1:8000" or not url.path.startswith(base):
            errors.append(r.url)
            return route.abort()
        calls.append(url.path)
        headers={"Access-Control-Allow-Origin":origin,"Content-Type":"application/json"}
        if url.path==base+"summary" and calls.count(url.path)==1:
            return route.fulfill(status=503,headers=headers,body="{}")
        response=client.get(url.path+"?"+url.query)
        route.fulfill(status=response.status_code,headers=headers,body=response.content)

    page.route("**/*",local)
    page.add_init_script("""window.roomDraws=0;
      const gl=WebGL2RenderingContext.prototype,draw=gl.drawElementsInstanced;
      gl.drawElementsInstanced=function(...args){
        if(args[4]===41 && this.canvas.isConnected) window.roomDraws++;
        return draw.apply(this,args);
      };""")
    page.goto(origin+"/?mode=security")
    page.get_by_role("link",name="3D Threat Visualization").click()
    expect(page.locator(".twin-building")).to_have_count(3)
    expect(page.locator(".threat-status")).to_contain_text("unavailable")
    page.get_by_text("Retry security",exact=True).click()
    expect(page.locator(".twin-building").filter(has_text="Computing")).to_contain_text("1 affected")
    expect(page.locator(".twin-building").filter(has_text="Server Room")).to_contain_text("1 affected")
    assert calls.count(base+"summary")==2
    assert not any("/devices/" in path for path in calls)
    page.wait_for_timeout(550)
    if "--screenshots" in sys.argv:
        page.screenshot(path="documentation/phase27-campus.png")
    page.get_by_text("Security overlay · On",exact=True).click()
    expect(page.locator(".twin-building .threat-badge")).to_have_count(0)
    page.get_by_text("Security overlay · Off",exact=True).click()
    page.get_by_label("Find virtual device").fill("dns-server")
    page.locator(".threat-find a").click()
    expect(page.locator(".lab-node-label .threat-badge")).to_have_count(28)
    expect(page.locator(".threat-details")).to_contain_text("dns-server")
    page.get_by_text("Focus selected",exact=True).click()
    page.get_by_text("Reset camera",exact=True).click()
    page.get_by_label("Find virtual device").fill(pc)
    page.locator(".threat-find a").click()
    expect(page.locator(".computer-device .threat-badge")).to_have_count(41)
    page.wait_for_function("window.roomDraws>0")
    page.get_by_label("Security severity").select_option(assessment["severity"])
    expect(page.locator(".computer-device")).to_have_count(1)
    expect(page.locator(".threat-details")).to_contain_text(str(assessment["risk_score"])+"/100")
    page.locator(".threat-details summary").first.click()
    expect(page.locator(".threat-details pre")).to_contain_text("flagged_items")
    page.locator(".threat-details a").first.click()
    expect(page.locator(".soc-record[open]")).to_contain_text(assessment["id"])
    page.get_by_role("link",name="View device in 3D").click()
    expect(page.locator(".threat-details")).to_contain_text(pc)
    page.get_by_text("Focus selected",exact=True).click()
    page.wait_for_timeout(650)
    if "--screenshots" in sys.argv:
        page.screenshot(path="documentation/phase27-lab.png")
    page.set_viewport_size({"width":390,"height":844})
    page.locator(".computer-device").filter(has_text="PC-01").click()
    expect(page.locator(".threat-details")).to_contain_text("com-lab-pcs-01")
    expect(page.locator(".threat-details .threat-badge")).to_contain_text("No active alerts")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    page.locator(".twin-crumbs button").first.click()
    expect(page.locator(".twin-building")).to_have_count(3)
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    expect(page.locator("canvas")).to_have_count(1)
    page.locator(".threat-tools a").last.click()
    expect(page.locator("canvas")).to_have_count(0)
    page.locator(".soc-entry").filter(has_text=pc).get_by_role("link",name="View in 3D").click()
    expect(page.locator(".threat-details")).to_contain_text(pc)
    assert not errors,errors
    print("SOC, recovery, badges, filters, camera, evidence, PC draw, mobile and scene removal passed")
    browser.close()
    client.close()
