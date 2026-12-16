import { useState } from "react";
import { getInterfaces, saveInterfaces } from "../services/api";

export default function Interfaces() {
  const [available, setAvailable] = useState({});
  const [selected, setSelected] = useState(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function update(save) {
    setBusy(true);
    try {
      const config = await (save ? saveInterfaces(selected) : getInterfaces());
      setAvailable(config.available);
      setSelected(config.selected);
      setMessage(save ? "Saved. Measurements refresh on the next cycle." : "");
    } catch (error) {
      setMessage(save ? error.message : "Unable to load adapters. Try Refresh.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="interfaces" onToggle={e => e.currentTarget.open && update(false)}>
      <summary>Configure monitored endpoints</summary>
      <p>This PC is always monitored. Choose local adapters by name so their addresses can change.
        Campus subnets are excluded.</p>
      <fieldset disabled={busy}>
        <legend>Local IPv4 adapters</legend>
        <label><input type="checkbox" checked={selected === null}
          onChange={e => setSelected(e.target.checked ? null : [])} /> Automatically follow Wi-Fi</label>
        {Object.keys(available).length === 0 && <p>No eligible adapters listed.</p>}
        {[...new Set([...Object.keys(available), ...(selected ?? [])])].map(name => (
          <label key={name}>
            <input type="checkbox" disabled={selected === null}
              checked={selected?.includes(name) ?? false}
              onChange={e => setSelected(e.target.checked
                ? [...selected, name] : selected.filter(n => n !== name))} />
            {name} · {available[name] ?? "Disconnected"}
          </label>
        ))}
        <button onClick={() => update(true)}>Save settings</button>
        <button onClick={() => update(false)}>Refresh</button>
      </fieldset>
      <p role="status">{message}</p>
    </details>
  );
}
