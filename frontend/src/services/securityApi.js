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
  for (const field of ["events","active_alerts","open_incidents","critical_alerts"]) {
    if (!Number.isSafeInteger(summary[field]) || summary[field] < 0) throw new Error("Invalid totals");
  }
  return {health, summary};
}

export async function detectionView(filters,signal) {
  const query = new URLSearchParams({limit:"10"});
  for (const [key,value] of Object.entries(filters)) if (value) query.set(key,value);
  const [stats,rules,alerts] = await Promise.all([
    read("/detection/health",signal),
    read("/rules?source=simulation&limit=100",signal),
    read("/alerts?" + query,signal)
  ]);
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
