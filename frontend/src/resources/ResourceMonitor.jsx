import LocalSystem from "./LocalSystem";
import "./Resources.css";

export default function ResourceMonitor() {
  return <main className="resources">
    <div className="rs-heading">
      <h1>Resource Monitor</h1>
      <span className="ng-caption">REAL LOCAL DATA</span>
    </div>
    <p>Measurements from the computer running the FastAPI backend.</p>
    <div className="rs-tabs">
      <strong>Local System</strong>
      <button disabled>Virtual Computing Lab · Planned for Phase 18.3</button>
    </div>
    <LocalSystem/>
  </main>;
}
