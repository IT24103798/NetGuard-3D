const base = (import.meta.env?.VITE_API_BASE_URL?.trim() || "http://127.0.0.1:8000").replace(/\/+$/, "");

export const percent = n => Number.isFinite(n) ? n.toFixed(1) + "%" : "N/A";
export const gib = n => Number.isFinite(n) ? (n / 2 ** 30).toFixed(2) + " GiB" : "N/A";
export const mbps = n => Number.isFinite(n) ? (n * 8 / 1e6).toFixed(3) + " Mbps" : "N/A";
export function uptime(n) {
  if (!Number.isFinite(n)) return "N/A";
  return Math.floor(n/86400) + "d " + Math.floor(n/3600)%24 + "h " +
    Math.floor(n/60)%60 + "m " + n%60 + "s";
}

export function warnings(data) {
  return [
    data?.cpu?.percent >= 90 && "High CPU usage",
    data?.ram?.percent >= 85 && "High RAM usage",
    data?.swap?.used_bytes > 0 && "Swap in use",
    data?.disk?.percent >= 90 && "High disk usage"
  ];
}

// Schedule the next request only after the last one has settled.
export function pollResources(publish, request = fetch, clock = globalThis) {
  let stopped = false;
  let pending = false;
  let controller, next, expiry, timeout;
  let delay = 3000;
  let state = {status:"Loading", data:null, stale:false};
  function update(patch) {
    state = {...state, ...patch};
    if (!stopped) publish(state);
  }

  async function poll() {
    if (stopped || pending) return;
    pending = true;
    controller = new AbortController();
    timeout = clock.setTimeout(() => controller.abort(), 5000);
    let wait = 3000;
    try {
      const response = await request(base + "/api/resources/local", {
        signal:controller.signal, cache:"no-store"
      });
      if (stopped) return;
      if (response.status === 403) {
        clock.clearTimeout(expiry);
        update({status:"Access denied. Use the local dashboard on port 5173.", data:null, stale:false});
        return;
      }
      if (response.status === 202) {
        update({status:"Connected · Awaiting sample"});
      } else {
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (stopped) return;
        const stamp = Date.parse(data?.measured_at_utc);
        if (data?.source !== "local" || !Number.isFinite(stamp)) throw new Error();
        const remaining = stamp + 10000 - Date.now();
        clock.clearTimeout(expiry);
        update({status:"Connected", data, stale:remaining <= 0});
        if (remaining > 0) expiry = clock.setTimeout(() => update({stale:true}), remaining);
      }
      delay = 3000;
    } catch {
      if (stopped) return;
      wait = delay;
      delay = Math.min(30000, delay * 2);
      update({status:"Backend unavailable · Retrying in " + wait/1000 + " s"});
    } finally {
      pending = false;
      clock.clearTimeout(timeout);
    }
    if (!stopped) next = clock.setTimeout(poll, wait);
  }

  poll();
  function stop() {
    stopped = true;
    controller.abort();
    for (const id of [next, expiry, timeout]) clock.clearTimeout(id);
  }
  function retry() {
    if (stopped || pending) return;
    clock.clearTimeout(next);
    delay = 3000;
    return poll();
  }
  return {stop, retry};
}
