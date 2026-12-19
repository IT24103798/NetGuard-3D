import AnalyticsDetails from "./AnalyticsDetails";
import AnalyticsCharts from "./AnalyticsCharts";
import "./Analytics.css";

const format = new Intl.NumberFormat("en-US", {maximumFractionDigits: 2});

export default function NetworkAnalytics({pc, snapshot, records, history, simulation, dispatch}) {
  const {endpoint: e, diagnostics: d, availability: {wiredPCs: pcs}} = snapshot;
  const {running, time, speed, workload} = simulation;
  const cards = [
    ["Offered endpoint demand", e.demandMbps, "Mbps", "#65bcff"],
    ["Modeled throughput", e.throughputMbps, "Mbps", "#53e5ce"],
    ["Bandwidth utilization", e.weightedUtilizationPercent, "%", "#bba2ff"],
    ["Simulated link latency", e.averageLatencyMs, "ms", "#ffc47a"],
    ["Simulated packet loss", e.averagePacketLossPercent, "%", "#ff94b0"],
    ["Congested links", d.congestedLinks, "/ " + d.totalLinks, d.congestedLinks ? "#ffc47a" : "#53e5ce"],
    ["Reachable wired PCs", pcs.reachable, "/ " + pcs.total, "#53e5ce"],
    ["Affected wired PCs", pcs.affected, "", pcs.affected ? "#ff94b0" : "#a6bdd8"]
  ];

  return <main className="analytics">
    <div className="an-heading">
      <h1>Network Analytics</h1><span className="ng-caption">SIMULATION DATA</span>
    </div>
    <p>Demand, throughput and link averages cover {e.totalLinks} modeled endpoint access links.
      {" "}Congestion covers all {d.totalLinks} campus links.</p>
    <section className="an-controls" aria-label="Shared simulation controls">
      <strong style={{color: running ? "#53e5ce" : "#ffc47a"}}>
        {running ? "Running" : "Paused"} · {time.toFixed(1)} s
      </strong>
      <button onClick={() => dispatch({type: running ? "pause" : time ? "resume" : "start"})}>
        {running ? "Pause" : time ? "Resume" : "Start"}
      </button>
      <button onClick={() => dispatch({type:"reset"})}>Reset</button>
      <label>Speed <select value={speed} onChange={event =>
        dispatch({type:"speed", value:Number(event.target.value)})}>
        {[0.5,1,2,3,5].map(n => <option key={n} value={n}>{n}×</option>)}
      </select></label>
      <label>Workload <select value={workload} onChange={event =>
        dispatch({type:"workload", value:event.target.value})}>
        <option value="normal">Normal</option><option value="high">High</option>
      </select></label>
    </section>
    <dl className="an-cards">
      {cards.map(([label,value,unit,color]) => <div key={label} style={{"--accent":color}}>
        <dt>{label}</dt>
        <dd>{Number.isFinite(value) ? <>{format.format(value)} <small>{unit}</small></> : "N/A"}</dd>
      </div>)}
    </dl>
    <AnalyticsCharts history={history}/>
    <AnalyticsDetails pc={pc} snapshot={snapshot} failures={simulation.failedDevices} records={records}/>
  </main>;
}
