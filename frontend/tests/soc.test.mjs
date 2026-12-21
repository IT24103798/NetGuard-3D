import test from "node:test";
import assert from "node:assert/strict";
import {pages,socHref,socRoute,utc} from "../src/components/socRoutes.js";
import {localControl,reportQuery,socRead,writeIncident} from "../src/services/securityApi.js";

test("local monitoring uses explicit controls without a target",async t=>{
  t.mock.method(globalThis,"fetch",async (url,options)=>{
    assert.ok(url.endsWith("/local/control"));
    assert.equal(options.method,"POST");
    assert.deepEqual(JSON.parse(options.body),{action:"refresh",interval:60});
    return Response.json({detail:"Wait"},{status:429});
  });
  await assert.rejects(localControl("refresh",60),/Wait/);
});

test("report links pin rolling windows and preserve custom boundaries",()=>{
  const scope={source:"simulation",period:"7d",start:"a",end:"b",category:"A & B",severity:null};
  assert.deepEqual(Object.fromEntries(reportQuery(scope)),{source:"simulation",period:"7d",end:"b",category:"A & B"});
  assert.equal(reportQuery({...scope,period:"custom"}).get("start"),"a");
});

test("incident links and explicit status changes",async t=>{
  const route=socRoute(new URL("http://localhost/?mode=security&tab=incidents&case=abc"));
  assert.equal(route.caseId,"abc");
  const decision={status:"resolved",note:"Investigation complete"};
  t.mock.method(globalThis,"fetch",async (url,options)=>{
    assert.ok(url.endsWith("/incidents/abc/status"));
    assert.equal(options.method,"PATCH");
    assert.deepEqual(JSON.parse(options.body),decision);
    return Response.json({detail:"Invalid transition"},{status:409});
  });
  await assert.rejects(writeIncident(route.caseId,"status",decision),/Invalid transition/);
});

test("SOC links round trip each tab and preserve scope",()=>{
  for (const page of Object.keys(pages)) {
    const scope={source:"real_local",period:"30d"};
    const url=new URL(socHref(page,scope),"http://localhost:5173");
    assert.equal(url.searchParams.get("mode"),"security");
    assert.deepEqual(socRoute(url),{page,...scope});
  }
  assert.deepEqual(socRoute(new URL("http://localhost/?tab=constructor&source=fake&period=week")),
    {page:"overview",source:"",period:"24h"});
  assert.equal(utc("2026-12-20T14:32:00+05:30"),"2026-12-20 09:02:00 UTC");
});

test("record queries preserve literal searches and zero offsets",async t=>{
  t.mock.method(globalThis,"fetch",async url=>{
    const params=new URL(url).searchParams;
    assert.equal(params.get("search"),"a&b %");
    assert.equal(params.get("offset"),"0");
    assert.equal(params.has("source"),false);
    return Response.json({items:[],total:0});
  });
  await socRead(JSON.stringify({path:"events",query:{search:"a&b %",offset:0,source:""}}));
});

test("incomplete measurements raise errors instead of returning zero",async t=>{
  t.mock.method(globalThis,"fetch",async ()=>Response.json({summary:{},items:null}));
  for (const path of ["overview","summary","events","alerts","rules"]) {
    await assert.rejects(socRead(JSON.stringify({path,query:{}})));
  }
});
