import { useEffect, useEffectEvent, useRef, useState } from "react";
import { api, changes } from "../services/configurationApi.mjs";
import "./DeviceEditor.css";

export function ConfigurationAction({device, settings}) {
  const fixed = ["internet-01", "com-lab-pcs"].includes(device.id);
  return <div className="cfg-action">
    {device.reachablePCs == null && <span>Administrative state · {device.enabled === false ? "Disabled" : "Enabled"}</span>}
    <strong role="status">{device.reason}</strong>
    {device.reachablePCs != null && <small>{device.reachablePCs}/{device.device_count} PCs reachable, {device.availablePCs} available</small>}
    {settings.error && <small role="status">{settings.error} Read-only · {settings.records[device.id] ? "cached data" : "topology defaults"}</small>}
    {settings.error ? <button disabled={settings.loading} onClick={settings.retry}>
      {settings.loading ? "Retrying…" : "Retry connection"}
    </button> : fixed ? <small>Read-only device</small> :
      <button disabled={settings.loading} onClick={() => settings.open(device)}>
        {settings.loading ? "Loading settings…" : "Configure Device"}
      </button>}
  </div>;
}

export function DeviceEditor({settings}) {
  const {device, accept, open} = settings;
  const dialog = useRef(null);
  const [detail, setDetail] = useState(null);
  const [draft, setDraft] = useState({});
  const [busy, setBusy] = useState("Loading");
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const id = device.id;

  function receive(result) {
    setDetail(result);
    accept(result);
    setBlocked(false);
  }

  async function load() {
    try { receive(await api.one(id)); }
    catch (e) { setError(e.message); setBlocked(true); }
    finally { setBusy(""); }
  }

  const onLoaded = useEffectEvent(receive);
  useEffect(() => {
    const modal = dialog.current;
    modal.showModal();
    const controller = new AbortController();
    api.one(id, controller.signal).then(result => {
      if (!controller.signal.aborted) onLoaded(result);
    }).catch(e => {
      if (!controller.signal.aborted) {
        setError(e.message);
        setBlocked(true);
      }
    }).finally(() => { if (!controller.signal.aborted) setBusy(""); });
    return () => { controller.abort(); modal.close(); };
  }, [id]);

  const saved = detail?.configuration ?? settings.records[id] ?? {
    name: device.name, ip_address: device.ip, subnet_mask: device.subnet_mask,
    vlan_id: device.vlan, enabled: device.enabled ?? true
  };
  const patch = detail ? changes(detail, draft) : {};
  const dirty = Object.keys(patch).length > 0;
  const locked = Boolean(busy || blocked || !detail?.editable_fields.length);
  const editable = key => !locked && detail.editable_fields.includes(key);
  const values = {...saved, ...draft};

  useEffect(() => {
    if (!dirty && !busy) return;
    const warn = event => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, busy]);

  function close() {
    if (!busy && (!dirty || window.confirm("Discard unsaved changes to " + id + "?"))) open(null);
  }

  function edit(key, value) {
    setDraft(previous => ({...previous, [key]: value}));
    setSuccess("");
    setError("");
  }

  async function submit(reset) {
    if (locked || (!reset && !dirty)) return;
    if (reset && !window.confirm("Restore defaults for " + id + " and discard any unsaved changes?")) return;
    setBusy(reset ? "Restoring" : "Saving");
    setSuccess("");
    setError("");
    try {
      receive(await (reset ? api.reset(id) : api.save(id, patch)));
      setDraft({});
      setSuccess(reset ? "Defaults restored." : "Configuration saved.");
    } catch (e) {
      setError(e.message);
      setBlocked(![409, 422].includes(e.status));
    } finally { setBusy(""); }
  }

  return <dialog ref={dialog} className="cfg-editor" aria-labelledby="cfg-title"
    onCancel={event => {event.preventDefault(); close();}}>
    <form onSubmit={event => {event.preventDefault(); submit(false);}}>
      <small>SIMULATION · VIRTUAL DEVICE</small>
      <h2 id="cfg-title">Configure Device</h2>
      <p>Device ID <code>{id}</code></p>
      <div className="cfg-fields">
        {[["name", "Device name"], ["ip_address", "Virtual IPv4 address"],
          ["subnet_mask", "Subnet mask"], ["vlan_id", "VLAN ID"]].map(([key, label]) =>
          <label key={key}>{label}
            <input name={key} value={values[key] ?? ""} disabled={!editable(key)}
              placeholder={key === "subnet_mask" ? "Not set" : "—"}
              {...(key === "vlan_id" ? {type:"number", min:1, max:4094, step:1} : {})}
              required={key !== "subnet_mask" || Boolean(device.group_id)}
              onChange={e => edit(key, e.target.value)} />
          </label>)}
        <label className="cfg-check">
          <input type="checkbox" checked={values.enabled} disabled={!editable("enabled")}
            onChange={e => edit("enabled", e.target.checked)} />
          Administrative state · {values.enabled ? "Enabled" : "Disabled"}
        </label>
      </div>
      <p>Disabling stops simulated traffic. Endpoints must match their original access VLAN and subnet. Switch management settings do not change forwarding.</p>
      {error && <div role="alert">{error} {blocked && "Read-only cached data. Retry to verify the saved state."}</div>}
      <div role="status">{busy ? busy + "…" : success}</div>
      <footer>
        <button type="submit" disabled={locked || !dirty}>Save Configuration</button>
        <button type="button" disabled={locked} onClick={() => submit(true)}>Restore Defaults</button>
        {blocked && <button type="button" disabled={!!busy} onClick={() => { setBusy("Loading"); setError(""); load(); }}>Retry</button>}
        <button type="button" disabled={!!busy} onClick={close}>{success ? "Close" : "Cancel"}</button>
      </footer>
    </form>
  </dialog>;
}
