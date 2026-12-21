export async function localControl(action,interval) {
  const response=await fetch(base+"/local/control",{method:"POST",signal:AbortSignal.timeout(12000),
    headers:{"Content-Type":"application/json"},body:JSON.stringify({action,interval})});
  const result=await response.json();
  if (!response.ok) throw Error(typeof result.detail==="string"?result.detail:"Check the collection interval.");
  return result;
}

export function reportQuery(filters) {
  return new URLSearchParams(Object.entries(filters).filter(([key,value])=>
    value!=null && value!=="" && (key!=="start" || filters.period==="custom")));
}

export async function downloadReport(id,filters) {
  const response=await fetch(base+"/reports/"+encodeURIComponent(id)+"/export?"+reportQuery(filters),
    {cache:"no-store",signal:AbortSignal.timeout(30000)});
  if (response.status===413) throw Error("More than 5,000 records. Narrow the filters.");
  if (!response.ok) throw Error("Export unavailable. Refresh and retry.");
  const url=URL.createObjectURL(await response.blob());
  const link=document.createElement("a");
  link.href=url;
  link.download="netguard-"+id+".csv";
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export async function confirmResponse(body) {
  const response=await fetch(base+"/responses",{method:"POST",signal:AbortSignal.timeout(12000),
    headers:{"Content-Type":"application/json"},body:JSON.stringify({...body,confirmed:true,source:"simulation"})});
  const data=await response.json();
  if (!response.ok) throw Error(typeof data.detail==="string"?data.detail:"Check the response inputs.");
  const channel=new BroadcastChannel("netguard-virtual-response");
  channel.postMessage("changed");
  channel.close();
  return data;
}

export async function writeIncident(id,action,body) {
  if (action && (!id || /^\.+$/.test(id))) throw Error("Enter an incident ID");
  const path=action?"/"+encodeURIComponent(id)+"/"+action:"";
  const response=await fetch(base+"/incidents"+path,{
    method:action==="status"?"PATCH":"POST",signal:AbortSignal.timeout(12000),
    headers:{"Content-Type":"application/json"},body:JSON.stringify(body)
  });
  const data=await response.json();
  if (!response.ok) throw Error(typeof data.detail==="string"?data.detail:"Check the required fields and refresh before retrying.");
  return data;
}

const base = (import.meta.env?.VITE_API_BASE_URL?.trim() || "http://127.0.0.1:8000")
  .replace(/\/+$/, "") + "/api/security";

async function read(path, signal, options = {}) {
  const response = await fetch(base + path, {signal, cache:"no-store", ...options});
  if (response.status === 422) throw new Error("Check the scenario, device and batch size. Refresh to reload available devices.");
  if (response.status === 404) throw new Error("Synthetic evidence is unavailable for this record.");
  if (!response.ok) throw new Error("Security service unavailable");
  return response.json();
}

export async function simulationOptions(signal) {
  const [scenarios,devices] = await Promise.all([
    read("/simulation/scenarios",signal), read("/simulation/devices",signal)
  ]);
  return {scenarios,devices};
}

export function generateEvents(scenario_id,device_id,count) {
  return read("/simulation/events",AbortSignal.timeout(15000),{
    method:"POST",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({scenario_id,device_id,count})
  });
}

export function eventHistory(filters,signal) {
  const params = new URLSearchParams({limit:"10"});
  for (const [key,value] of Object.entries(filters)) if (value) params.set(key,value);
  return read("/events?" + params,signal);
}

export function syntheticEvidence(id,signal) {
  return read("/simulation/events/" + encodeURIComponent(id) + "/evidence",signal);
}

export async function securityOverview(source, signal) {
  const health = await read("/health", signal);
  if (!["available","unavailable"].includes(health.database) ||
      !["available","unavailable"].includes(health.integration) ||
      !["validation_only","unavailable"].includes(health.event_service) ||
      typeof health.detection_enabled !== "boolean") throw new Error("Unexpected health response");
  if (health.database === "unavailable") return {health, summary:null};
  const summary = await read("/summary" + (source ? "?source=" + encodeURIComponent(source) : ""), signal);
  validateSummary(summary);
  return {health, summary};
}

function validateSummary(summary) {
  for (const field of ["events","active_alerts","open_incidents","critical_alerts","high_alerts",
    "medium_alerts","low_alerts","unclassified_alerts","pending_scores"]) {
    if (!Number.isSafeInteger(summary[field]) || summary[field] < 0) throw new Error("Invalid totals");
  }
  if (!Array.isArray(summary.priority_devices) || !validRisk(summary) ||
      !summary.priority_devices.every(validRisk)) throw new Error("Invalid risk summary");
}

function validRisk(item) {
  if (item?.severity === "unclassified") return item.risk_score === null;
  return ["none","low","medium","high","critical"].includes(item?.severity) &&
    Number.isInteger(item.risk_score) && item.risk_score >= 0 && item.risk_score <= 100;
}

export function scorePending() {
  return read("/risk/evaluate",AbortSignal.timeout(15000),{
    method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({limit:25})
  });
}

export async function detectionView(filters,signal) {
  const query = new URLSearchParams({limit:"10"});
  for (const [key,value] of Object.entries(filters)) if (value) query.set(key,value);
  const [stats,rules,alerts] = await Promise.all([
    read("/detection/health",signal),
    read("/rules?source=simulation&limit=100",signal),
    read("/alerts?" + query,signal)
  ]);
  if (!alerts.items.every(validRisk)) throw new Error("Invalid alert risk");
  return {stats,rules:rules.items,alerts};
}

export function evaluatePending() {
  return read("/detection/evaluate",AbortSignal.timeout(15000),{
    method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({limit:25})
  });
}

export function securityDevice(id,signal) {
  return read("/devices/" + encodeURIComponent(id) + "/status",signal);
}

export async function socRead(key,signal) {
  const {path,query} = JSON.parse(key);
  const params = new URLSearchParams();
  for (const [name,value] of Object.entries(query)) {
    if (value !== "" && value != null) params.set(name,value);
  }
  const result = await read("/" + path + "?" + params,signal);
  if (path==="overview") {
    validateSummary(result.summary);
    if (!result.health || !result.categories || !Array.isArray(result.activity) ||
        result.activity.length<2 || !Number.isFinite(Date.parse(result.as_of)) ||
        result.activity.some(row=>!Number.isFinite(Date.parse(row.start))) ||
        !Array.isArray(result.recent_events) || !Array.isArray(result.recent_alerts)) {
      throw new Error("Invalid overview");
    }
  } else if (path==="summary") validateSummary(result);
  else if (["alerts","events","rules"].includes(path)) {
    if (!Array.isArray(result.items) || !Number.isSafeInteger(result.total) ||
        result.items.some(item=>!Number.isFinite(Date.parse(item.timestamp))) ||
        (path==="alerts" && !result.items.every(validRisk))) throw new Error("Invalid record page");
  }
  return result;
}
