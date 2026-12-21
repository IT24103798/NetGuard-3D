import {sceneHref} from "../services/deviceSecurity";
import {useState} from "react";
import {scorePending} from "../services/securityApi";
import "./Risk.css";

const levels = ["critical","high","medium","low","unclassified"];
const labels = {indicator:"Indicator severity", evidence:"Evidence strength",
  device:"Device importance", frequency:"Related event frequency"};

export function RiskBadge({item}) {
  return <span className="risk-badge" data-level={item.severity}>
    {item.severity === "none" ? "No scored risk" : item.severity}
    {item.risk_score != null && " · " + item.risk_score + "/100"}
  </span>;
}

export function RiskOverview({summary,refresh,allTime}) {
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState(false);
  async function score() {
    setBusy(true);
    setError(false);
    try {
      await scorePending();
      refresh();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return <section className="sec-panel risk-panel">
    <header><h3>Active risk</h3><RiskBadge item={summary}/></header>
    <div className="risk-counts">{levels.map(level =>
      <span key={level} data-level={level}>{level} <b>{summary[level+"_alerts"]}</b></span>)}</div>
    <h3>Priority devices</h3>
    {summary.priority_devices.length === 0 ? <p>No devices with active alerts.</p> :
      <ol>{summary.priority_devices.map(item =>
        <li key={item.source+":"+item.device_id}>
          <strong>{item.device_id}</strong> {sceneHref(item) && <a href={sceneHref(item)}>View in 3D &rarr;</a>}<span>{item.active_alerts} active</span>
          <span>{item.source === "simulation" ? "Simulation" : "Real local"}</span>
          {item.unclassified_alerts > 0 && <span>{item.unclassified_alerts} unclassified</span>}
          <RiskBadge item={item}/>
        </li>)}</ol>}
    <small>Highest active score per device. Zero means no active scored risk. Security remains unverified.</small>
    {summary.pending_scores > 0 && !allTime && <p>Choose All time to score pending simulations across history.</p>}
    {summary.pending_scores > 0 && allTime && <div className="sim-action">
      <button onClick={score} disabled={busy}>{busy ? "Scoring…" : "Score pending simulations ("+Math.min(summary.pending_scores,25)+")"}</button>
      {error && <span role="alert">Unable to confirm scoring. Refresh to check the remaining count.</span>}
    </div>}
  </section>;
}

export function RiskDetails({item}) {
  return <section className="risk-detail">
    <header><strong>Risk breakdown</strong><RiskBadge item={item}/></header>
    {item.factors && <dl>{Object.entries(item.factors).map(([key,part]) =>
      <div key={key}><dt>{labels[key]}</dt><dd>{part.value} × {part.weight}% = {part.contribution.toFixed(2)} pts</dd></div>
    )}</dl>}
    <p>{item.risk_explanation}</p>
    {item.scored_at && <small>Model {item.model_version} · Evaluated {item.scored_at}</small>}
  </section>;
}
