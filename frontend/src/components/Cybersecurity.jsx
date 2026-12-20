import { useEffect, useState } from "react";
import { securityOverview } from "../services/securityApi";
import "./Cybersecurity.css";
import SecuritySimulation from "./SecuritySimulation";
import Detection from "./Detection";

const metrics = [
  ["events", "Security events", "M3 6h18M3 12h18M3 18h12"],
  ["active_alerts", "Active alerts", "M4 17h16l-2-4V9a6 6 0 0 0-12 0v4zM10 20h4"],
  ["open_incidents", "Open incidents", "M3 5h7l2 3h9v11H3z"],
  ["critical_alerts", "Critical alerts", "M12 3 2 21h20zM12 10v4m0 3v.2"]
];

function Totals({summary}) {
  return <dl className="sec-totals">{metrics.map(([key,label,path]) =>
    <div key={key}><dt><svg aria-hidden="true" viewBox="0 0 24 24"><path d={path}/></svg>{label}</dt>
      <dd>{summary[key].toLocaleString()}</dd></div>)}</dl>;
}

function ServiceStatus({health}) {
  const labels = {available:"Available", unavailable:"Unavailable", validation_only:"Validation only"};
  return <section className="sec-panel"><h3>Service status</h3>
    <dl>{[["database","Security database"],["integration","Integration API"],["event_service","Event service"]]
      .map(([key,label]) => <div key={key}><dt>{label}</dt>
        <dd data-state={health[key]}>{labels[health[key]]}</dd></div>)}</dl>
  </section>;
}

export default function Cybersecurity() {
  const [source,setSource] = useState("");
  const [refresh,setRefresh] = useState(0);
  const [result,setResult] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort("timeout"), 10000);
    let active = true;
    securityOverview(source,controller.signal)
      .then(data => { if (active) setResult(data); })
      .catch(() => { if (active) setResult({error:true}); })
      .finally(() => clearTimeout(timeout));
    return () => { active = false; clearTimeout(timeout); controller.abort(); };
  }, [source,refresh]);

  function reload() {
    setResult(null);
    setRefresh(value => value + 1);
  }

  const {summary,health,error} = result ?? {};
  return <section className="security-slot" aria-labelledby="sec-title">
    <header>
      <h2 id="sec-title">Security overview</h2>
      <select aria-label="Security data source" value={source} onChange={event => {
        setResult(null);
        setSource(event.target.value);
      }}>
        <option value="">All sources</option>
        <option value="real_local">Real local</option>
        <option value="simulation">Simulation</option>
      </select>
      <button onClick={reload} disabled={!result}>{error || health?.database === "unavailable" ? "Retry" : "Refresh"}</button>
    </header>
    <div className="sec-note">
      <strong>{!result ? "Checking detection engine…" : health?.detection_enabled ?
        "Detection enabled · Synthetic events only" : "Detection disabled or unavailable"}</strong>
      <p>Rule matches flag simulated observations for review. Real telemetry is excluded. Device security remains unassessed.</p>
    </div>
    {!result && <p role="status">Loading security records…</p>}
    {error && <p role="alert">Could not load security data. Check the local API and retry.</p>}
    {health && <>
      {summary ? <Totals summary={summary}/> : <p role="alert">Security database unavailable. Counts cannot be displayed.</p>}
    </>}
    <Detection refresh={refresh} onEvaluated={reload}/>
    <SecuritySimulation refresh={refresh} onGenerated={() => {
      if (source === "real_local") setSource("simulation");
      reload();
    }}/>
    {health && <div className="sec-columns">
        <section className="sec-panel"><h3>Recorded activity</h3>
          {summary && <><p>{summary.events ? "Event records are available." : "No security events recorded."}</p>
            <p>{summary.active_alerts ? "Unresolved alerts are on file." : "No active alerts recorded."}</p>
            <p>{summary.open_incidents ? "Incidents are open." : "No open incidents recorded."}</p></>}
          {!summary && <p>Activity unavailable.</p>}
        </section>
        <ServiceStatus health={health}/>
      </div>}
  </section>;
}
