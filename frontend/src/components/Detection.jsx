import {useState} from "react";
import {detectionView,evaluatePending,securityDevice} from "../services/securityApi";
import {Evidence} from "./SecuritySimulation";
import {useRead} from "./useSecurityRead";

const load = (key,signal) => detectionView(JSON.parse(key).filters,signal);

function Device({id}) {
  const {data,error} = useRead(securityDevice,id);
  if (error) return <p role="alert">Device status unavailable</p>;
  if (!data) return <p role="status">Loading device…</p>;
  return <p>Device {id} · Availability {data.availability} · {data.active_alerts} active alerts · Security {data.assessment}</p>;
}

function AlertRow({item}) {
  const [open,setOpen] = useState(false);
  return <details onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>
      <strong>{item.rule_id} · {item.category ?? "Uncategorized"}</strong>
      <span>{item.device_id}</span>
      <span className="sim-source">{item.source === "simulation" ? "Simulation" : "Real local"} · {item.status}</span>
      <time dateTime={item.timestamp}>{new Date(item.timestamp).toISOString().replace("T"," ").replace("Z"," UTC")}</time>
    </summary>
    {open && <>
      <p>{item.explanation ?? "No detection explanation recorded."}</p>
      <p>Rule version {item.rule_version ?? "unavailable"} · Risk {item.risk_status}</p>
      <small>Alert {item.id} · Event {item.event_id}</small>
      <Device id={item.device_id}/>
      {item.source === "simulation" && item.evidence_id && <Evidence id={item.event_id}/>}
    </>}
  </details>;
}

export default function Detection({refresh,onEvaluated}) {
  const [filters,setFilters] = useState({source:"simulation",category:"",offset:0});
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const {data,error} = useRead(load,JSON.stringify({refresh,filters}));
  const {stats,rules,alerts} = data ?? {};
  async function process() {
    setBusy(true);
    try {
      const rows = await evaluatePending();
      setMessage(rows.length + " processed · " + rows.filter(row => row.outcome === "matched").length + " matched");
      setFilters({source:"simulation",category:"",offset:0});
      onEvaluated();
    } catch {
      setMessage("Could not confirm evaluation. Refresh to check pending events.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="sec-panel sim-log sec-detection">
    <header><h3>Rule-based detection</h3><span className="ng-caption">SIMULATION ONLY</span></header>
    {error ? <p role="alert">{error} · Use Refresh to retry.</p> : !data ?
      <p role="status">Loading detection results…</p> : <>
      <div className="detection-stats">
        <span><b>{stats.processed}</b> processed events</span>
        <span><b>{stats.enabled_rules}</b> enabled rules</span>
        <span><b>{stats.generated_alerts}</b> generated alerts</span>
        <button disabled={!stats.pending || busy} onClick={process}>
          {busy ? "Evaluating…" : "Evaluate pending (" + Math.min(25,stats.pending) + ")"}
        </button>
      </div>
      {message && <p role="status">{message}</p>}
      <details className="detection-rules"><summary><strong>Detection rules</strong></summary>
        {rules.map(rule => <p key={rule.id}>
          <strong>{rule.id} · {rule.name} · v{rule.version ?? "—"} · {rule.status}</strong>
          <br/>{rule.description}
        </p>)}
      </details>
      <header><h3>Security alerts · {alerts.total}</h3>
        <select aria-label="Alert source" value={filters.source}
          onChange={e => setFilters({...filters,source:e.target.value,offset:0})}>
          <option value="">All sources</option><option value="simulation">Simulation</option>
          <option value="real_local">Real local</option>
        </select>
        <select aria-label="Alert category" value={filters.category}
          onChange={e => setFilters({...filters,category:e.target.value,offset:0})}>
          <option value="">All categories</option>
          {rules.filter(r => r.category).map(r => <option key={r.id}>{r.category}</option>)}
        </select>
      </header>
      {alerts.items.length ? alerts.items.map(item => <AlertRow key={item.id} item={item}/>) :
        <p>No alerts match these filters.</p>}
      {(filters.offset > 0 || alerts.total > 10) && <footer>
        <button disabled={!filters.offset} onClick={() => setFilters({...filters,offset:filters.offset-10})}>Previous alerts</button>
        <button disabled={filters.offset+10 >= alerts.total} onClick={() => setFilters({...filters,offset:filters.offset+10})}>Next alerts</button>
      </footer>}
    </>}
  </section>;
}
