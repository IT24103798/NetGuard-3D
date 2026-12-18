const base = (import.meta.env?.VITE_API_BASE_URL?.trim() || "http://127.0.0.1:8000")
  .replace(/\/+$/, "") + "/api/virtual/configurations";

const errors = {
  403: "Use the approved local dashboard on port 5173 to edit devices.",
  404: "This device is unavailable in the backend inventory.",
  409: "That IP address is already in use.",
  422: "Check the configuration values.",
  500: "Configuration storage is unavailable. Check the backend."
};

export function configurationApi(send = fetch, timeout = 5000) {
  async function request(id, method = "GET", patch, signal) {
    const path = id ? "/" + encodeURIComponent(id) : "";
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await send(base + path + (method === "POST" ? "/reset" : ""), {
        method, cache: "no-store", signal: signal ? AbortSignal.any([signal, controller.signal]) : controller.signal,
        ...(patch && {body: JSON.stringify(patch), headers: {"Content-Type": "application/json"}})
      });
      const data = await response.json().catch(() => null);
      if (controller.signal.aborted) throw new Error();
      if (!response.ok) {
        const status = response.status;
        let message = errors[status] || "Configuration request failed.";
        if (status === 409 || status === 422) {
          const detail = data?.detail;
          if (Array.isArray(detail)) message = detail.map(d => d.msg).join(" ");
          else if (typeof detail === "string") message = detail;
        }
        throw Object.assign(new Error(message), {status});
      }
      if (data?.source !== "simulation" || (id
        ? data.configuration?.device_id !== id || !Array.isArray(data.editable_fields)
        : !data.configurations || typeof data.configurations !== "object")) {
        throw Object.assign(new Error("Invalid configuration response."), {status: 502});
      }
      return data;
    } catch (error) {
      if (error.status) throw error;
      throw new Error(controller.signal.aborted
        ? "Configuration request timed out." : "Cannot reach the configuration backend.");
    } finally {
      clearTimeout(timer);
    }
  }

  const pending = new Set();
  async function write(id, method, patch) {
    if (pending.has(id)) throw new Error("A change is already pending.");
    pending.add(id);
    try { return await request(id, method, patch); }
    finally { pending.delete(id); }
  }

  return {
    all: async () => (await request()).configurations,
    one: (id, signal) => request(id, "GET", undefined, signal),
    save: (id, patch) => write(id, "PATCH", patch),
    reset: id => write(id, "POST")
  };
}

export const api = configurationApi();

export function changes(detail, draft) {
  const patch = {};
  for (const key of ["name", "ip_address", "subnet_mask", "vlan_id", "enabled"]) {
    if (!detail.editable_fields.includes(key) || !Object.hasOwn(draft, key)) continue;
    let value = draft[key];
    if (typeof value === "string") value = value.trim();
    if (key !== "name" && value === "") value = null;
    if (key === "vlan_id" && value !== null) value = Number(value);
    if (value !== detail.configuration[key]) patch[key] = value;
  }
  return patch;
}

export function displayDevices(nodes, records) {
  return nodes.map(node => {
    const c = records[node.id];
    return c ? {...node, name: c.name, ip: c.ip_address, subnet_mask: c.subnet_mask,
      vlan: c.vlan_id, enabled: c.enabled} : node;
  });
}
