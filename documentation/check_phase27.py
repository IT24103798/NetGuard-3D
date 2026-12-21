"""Chrome + temporary SQLite. Only simulation fixtures in the isolated TestClient."""
import csv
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
    for device in ("dns-server",):
        result=client.post(base+"simulation/events",json=dict(device_id=device,scenario_id="malware",count=1,seed=2))
        assert result.status_code==201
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
        if r.method not in ("GET","OPTIONS","POST","PATCH") or url.netloc!="127.0.0.1:8000" or not url.path.startswith(base):
            errors.append(r.url)
            return route.abort()
        calls.append(url.path)
        headers={"Access-Control-Allow-Origin":origin,"Content-Type":"application/json"}
        if url.path==base+"summary" and calls.count(url.path)==1:
            return route.fulfill(status=503,headers=headers,body="{}")
        headers.update({"Access-Control-Allow-Methods":"GET, POST, PATCH","Access-Control-Allow-Headers":"content-type"})
        if r.method=="OPTIONS":
            return route.fulfill(status=204,headers=headers)
        if url.path==base+"responses" and "limit=10" in url.query and not getattr(local,"response_failed",False):
            local.response_failed=True
            return route.fulfill(status=503,headers=headers,body="{}")
        if url.path==base+"incidents" and r.method=="GET" and not getattr(local,"failed",False):
            local.failed=True
            return route.fulfill(status=503,headers=headers,body="{}")
        response=client.request(r.method,url.path+"?"+url.query,content=r.post_data,headers={"Content-Type":"application/json"})
        route.fulfill(status=response.status_code,headers=headers,body=response.content)

    page.route("**/*",local)
    page.add_init_script("""window.roomDraws=0;
      const gl=WebGL2RenderingContext.prototype,draw=gl.drawElementsInstanced;
      gl.drawElementsInstanced=function(...args){
        if(args[4]===41 && this.canvas.isConnected) window.roomDraws++;
        return draw.apply(this,args);
      };""")
    page.goto(origin+"/?mode=security&tab=simulation")
    page.get_by_role("combobox",name="Scenario").select_option("malware")
    page.get_by_role("combobox",name="Virtual device").select_option(pc)
    page.get_by_role("button",name="Generate synthetic event",exact=True).click()
    expect(page.locator(".sec-simulation")).to_contain_text("1 matched")
    assessment=client.get(base+"alerts",params={"device_id":pc}).json()["items"][0]
    assert assessment["risk_score"] is not None and assessment["source"]=="simulation"
    page.locator(".soc-nav").get_by_text("SOC Overview",exact=True).click()
    expect(page.locator(".soc-ring b")).to_have_text("2")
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
    page.set_viewport_size({"width":1440,"height":1000})
    page.locator(".soc-nav").get_by_text("Security Alerts",exact=True).click()
    expect(page.locator(".case-pick")).to_have_count(2)
    for box in page.locator(".case-pick input").all():
        box.check()
    page.get_by_label("Incident title").fill("Campus review")
    page.get_by_label("Incident description").fill("Compare both records")
    page.get_by_text("Create incident",exact=True).click()
    expect(page.locator(".case-finding")).to_have_count(2)
    page.locator(".case-finding summary").first.click()
    expect(page.locator(".case-finding pre")).to_be_visible()
    page.get_by_label("Case action").select_option("investigating")
    page.get_by_label("Decision note").fill("Review both findings")
    page.get_by_text("Update status",exact=True).click()
    expect(page.locator(".case-box ol")).to_contain_text("Review both findings")
    page.locator(".soc-nav").get_by_text("Incident Investigation",exact=True).click()
    page.get_by_text("Retry",exact=True).click()
    page.get_by_label("Incident status").select_option("closed")
    expect(page.locator(".soc-list")).to_contain_text("No incidents match")
    page.get_by_label("Incident status").select_option("investigating")
    page.get_by_text("Campus review",exact=True).click()
    page.set_viewport_size({"width":390,"height":844})
    expect(page.locator(".case-finding")).to_have_count(2)
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    page.locator(".case-box").get_by_text("View in 3D",exact=False).first.click()
    page.locator(".threat-details summary").first.click()
    page.locator(".threat-details a").filter(has_text="Open incident").click()
    expect(page.locator(".case-box ol")).to_contain_text("Review both findings")
    page.locator(".case-finding").filter(has_text=pc).locator("summary").first.click()
    page.locator(".case-finding").filter(has_text=pc).get_by_text("Manage virtual response").first.click()
    page.get_by_text("Retry",exact=True).click()
    page.get_by_label("Response reason").fill("Cancel check")
    page.get_by_role("button",name="Isolate virtual device",exact=True).click()
    page.get_by_role("button",name="Cancel",exact=True).click()
    assert client.get(base+"responses").json()["total"]==0
    def respond(action):
        page.get_by_label("Response reason").fill("Lab review")
        page.get_by_role("button",name=action,exact=True).click()
        page.get_by_role("button",name="Confirm response").click()
        expect(page.locator(".response-controls [role=status]")).to_contain_text(action)
    respond("Acknowledge alert")
    respond("Isolate virtual device")
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    page.locator(".response-controls a").filter(has_text="View in 3D").click()
    expect(page.locator(".threat-details")).to_contain_text("Virtual response: isolated")
    expect(page.locator("#pc-info")).to_contain_text("NOT REACHABLE")
    page.get_by_text("Response history",exact=True).click()
    respond("Record recovery review")
    respond("Restore virtual connectivity")
    page.locator(".response-controls a").filter(has_text="View in 3D").click()
    expect(page.locator(".threat-details")).to_contain_text("Virtual response: normal")
    expect(page.locator("#pc-info")).not_to_contain_text("NOT REACHABLE")
    expect(page.locator("#pc-info")).to_contain_text("REACHABLE")
    page.set_viewport_size({"width":1280,"height":800})
    page.get_by_role("link",name="Related case",exact=True).click()
    page.get_by_label("Case action").select_option("resolved")
    page.get_by_label("Decision note").fill("Reviewed evidence and verified virtual recovery")
    page.get_by_text("Update status",exact=True).click()
    expect(page.locator(".case-box ol")).to_contain_text("verified virtual recovery")
    case_id=client.get(base+"incidents").json()["items"][0]["id"]
    timeline=client.get(base+"incidents/"+case_id+"/timeline").json()["items"]
    assert timeline[-1]["status"]=="resolved" and all(x["audit_id"] for x in timeline)
    actions=client.get(base+"responses").json()["items"]
    assert [a["action"] for a in actions]==["restore","review","isolate","acknowledge"]
    assert all(a["audit_id"] and a["device_id"]==pc for a in actions)
    page.locator(".soc-nav").get_by_text("Security Analytics and Reports",exact=True).click()
    expect(page.locator(".report-center")).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
    with page.expect_download() as report:
        page.get_by_role("button",name="Download Incident investigation").click()
    with report.value.path().open(encoding="utf-8-sig",newline="") as stream:
        rows=list(csv.DictReader(stream))
        assert len(rows)==1 and rows[0]["id"]==case_id and rows[0]["status"]=="resolved"
        assert pc in rows[0]["devices"] and rows[0]["filter_source"]=="simulation"
    print("Phase 32 PC-40 generation through resolution, audit and CSV passed")
    assert not errors,errors
    print("SOC, response retry, cancel, acknowledgement, isolation, review, restoration, badges, filters, camera, evidence, PC draw, mobile and scene removal passed")
    browser.close()
    client.close()
