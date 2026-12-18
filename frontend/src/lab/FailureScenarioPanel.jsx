import { useState, useMemo } from "react";
import { scenarios, inventory, nodes, durations, targetsFor } from "./failureScenarios.mjs";
import { analyze, preview } from "./failureAnalysis.mjs";
import FailureImpact from "./FailureImpact";
import FailureEventHistory from "./FailureEventHistory";
import RecoveryStatistics from "./RecoveryStatistics";
import "./FailureScenarioPanel.css";

export default function FailureScenarioPanel({simulation:s,dispatch,select,selected,records}) {
  const [id,setId]=useState("normal");
  const [custom,setCustom]=useState([]);
  const [duration,setDuration]=useState(0);
  const [showPreview,setPreview]=useState(false);
  const preset=scenarios.find(p=>p.id===id);
  const targets=targetsFor(id,custom);
  const active=s.open.filter(i=>i.scenarioId===id);
  const impact=useMemo(()=>analyze(s.failedDevices,records),[s.failedDevices,records]);
  const projected=useMemo(()=>showPreview && preview(s.failedDevices,id,custom,records),[records,showPreview,s.failedDevices,id,custom]);
  const send=type=>dispatch({type,id,custom,duration});
  return <section className="fr" aria-label="Virtual failure and recovery">
    <header><b>Failure &amp; recovery</b> Virtual only &middot; {s.time.toFixed(1)} s &middot; {s.running?"Running":"Paused"}
      <span>{impact.failedNodes} failed / {impact.disconnectedNodes} disconnected / {s.open.filter(i=>i.due!=null).length} pending</span></header>
    <details><summary>Failure Scenarios</summary>
      <div className="fr-row">
        <label>Scenario <select value={id} onChange={e=>{setId(e.target.value);setPreview(false);}}>
          {scenarios.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label>Automatic recovery <select value={duration} onChange={e=>setDuration(Number(e.target.value))}>
          <option value={0}>Off</option>{durations.map(d=><option key={d} value={d}>{d} simulated seconds</option>)}</select></label>
      </div>
      <p><b>{preset.category}</b> &middot; {preset.description} {preset.lesson} {preset.impact}</p>
      {id==="custom" && <fieldset className="fr-grid"><legend>Logical devices</legend>
        {nodes.map(n=><label key={n.id}><input type="checkbox" checked={custom.includes(n.id)}
          onChange={e=>setCustom(e.target.checked?[...custom,n.id]:custom.filter(x=>x!==n.id))}/> {records[n.id]?.name ?? n.name}</label>)}</fieldset>}
      <p>Targets &middot; {targets?.map(t=>records[t]?.name ?? inventory.get(t).name).join(", ") || "None"}</p>
      <p role="status">{active.length ? "Active "+active.map(i=>records[i.id]?.name ?? inventory.get(i.id).name).join(", ") :
        targets?.length && targets.every(t=>s.failedDevices.includes(t)) ? "Already failed elsewhere" :
        id==="normal" ? (s.failedDevices.length?"Existing failures preserved":"Normal operation") : "No active failures from this scenario"}</p>
      <small>Apply adds new failures only. Clear resets the selection. Restore All Devices also clears manual failures.</small>
      <div className="fr-row">
        <button disabled={!targets || (!!targets.length && targets.every(t=>s.failedDevices.includes(t)))} onClick={()=>{send("apply");setPreview(false);}}>Apply Scenario</button>
        <button disabled={!targets} aria-pressed={showPreview} onClick={()=>setPreview(!showPreview)}>{showPreview?"Close Preview":"Preview Impact"}</button>
        <button disabled={!active.length} onClick={()=>send("restore-scenario")}>Restore Scenario Devices</button>
        <button disabled={!s.failedDevices.length} onClick={()=>send("restore-all")}>Restore All Devices</button>
        <button onClick={()=>{setId("normal");setCustom([]);setDuration(0);setPreview(false);}}>Clear Scenario</button>
      </div>
      {projected && <div className="fr-preview"><b>Preview only &middot; includes existing failures</b>
        <FailureImpact data={projected} select={select} selected={selected}/></div>}
    </details>
    <details><summary>Failure Impact Analysis &middot; {impact.reachableLinks}/{impact.totalLinks} Core-reachable Links</summary>
      <FailureImpact data={impact} select={select} selected={selected}/></details>
    <RecoveryStatistics records={records} simulation={s} dispatch={dispatch}/>
    <FailureEventHistory events={s.history} dispatch={dispatch}/>
  </section>;
}
