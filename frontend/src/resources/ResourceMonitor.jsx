import LocalSystem from "./LocalSystem";
import VirtualResources from "./VirtualResources";
import "./Resources.css";

export default function ResourceMonitor({pc, onSelectPC, lab, resources, simulation, dispatch, records}) {
  return <main className="resources">
    <div className="rs-heading">
      <h1>Resource Monitor</h1>
      <span className="ng-caption">{lab ? "SIMULATION DATA" : "REAL LOCAL DATA"}</span>
    </div>
    <p>{lab ? "Modeled hardware and usage for the university’s Computing Lab." :
      "Measurements from the computer running the FastAPI backend."}</p>
    <nav className="rs-tabs" aria-label="Resource views">
      <a href="?mode=resources" aria-current={!lab ? "page" : undefined}>Local System</a>
      <a href="?mode=resources&tab=lab" aria-current={lab ? "page" : undefined}>Virtual Computing Lab</a>
    </nav>
    {lab ? <VirtualResources pc={pc} onSelectPC={onSelectPC} resources={resources} simulation={simulation} dispatch={dispatch} records={records}/> : <LocalSystem/>}
  </main>;
}
