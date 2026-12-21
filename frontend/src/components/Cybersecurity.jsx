import {useEffect,useState} from "react";
import {pages,periods,socHref} from "./socRoutes";
import {Incidents} from "./Incidents";
import LocalMonitoring from "./LocalMonitoring";
import SecurityAnalytics from "./SecurityAnalytics";
import Responses from "./Responses";
import SecuritySimulation from "./SecuritySimulation";
import SocOverview from "./SocOverview";
import {Pending,Records,Rules,RiskPage} from "./Detection";
import "./Cybersecurity.css";
import "./Soc.css";

export default function Cybersecurity({route,navigate}) {
  const {page,source,period} = route;
  const [revision,refresh] = useState(0);
  const [auto,setAuto] = useState(false);
  const simulation = page === "simulation";
  const reload = () => refresh(n => n+1);
  useEffect(() => {
    if (!auto || simulation) return;
    const id = setInterval(() => {
      if (document.visibilityState === "visible") refresh(n => n+1);
    },60000);
    return () => clearInterval(id);
  },[auto,simulation,page]);
  const change = update => navigate(socHref(page,{...route,...update}),true);
  const props = {source,period,revision,reload};
  return <main className="ng-overview security-slot soc">
    <header className="soc-head">
      <div><span className="ng-caption">Security operations</span><h1>{pages[page]}</h1></div>
      <div className="soc-tools">
        {!simulation && <>
          {page!=="local" && page!=="analytics" && page!=="rules" && page!=="responses" && !route.caseId && <select aria-label="Security data source" value={source} onChange={e=>change({source:e.target.value})}>
            <option value="">All sources</option><option value="simulation">Simulation</option>
            <option value="real_local">Real local</option>
          </select>}
          {page!=="local" && page!=="analytics" && page!=="rules" && page!=="responses" && !route.caseId && <select aria-label="Time range" value={period} onChange={e=>change({period:e.target.value})}>
            {Object.entries(periods).map(([key,label])=><option key={key} value={key}>{label}</option>)}
          </select>}
          <button aria-pressed={auto} onClick={()=>setAuto(!auto)}>{auto ? "Auto · 60s" : "Auto · Off"}</button>
        </>}
        <button className="soc-refresh" onClick={reload}><span aria-hidden="true">↻</span> Refresh</button>
      </div>
    </header>
    {page==="overview" && <SocOverview {...props}/>}
    {(page==="alerts" || page==="events") && <Records key={page+period+source+(route.alert??"")} alertId={route.alert} page={page} {...props}/>}
    {simulation && <SecuritySimulation refresh={revision} onGenerated={reload}/>}
    {simulation && <Pending {...props}/>}
    {page==="rules" && <Rules revision={revision} reload={reload}/>}
    {page==="local" && <LocalMonitoring revision={revision} reload={reload}/>}
    {page==="analytics" && <SecurityAnalytics {...props}/>}
    {page==="responses" && <Responses key={route.device+":"+route.alert} alertId={route.alert} initial={route.device} {...props}/>}
    {page==="incidents" && <Incidents key={route.caseId??source+period} caseId={route.caseId} {...props}/>}
    {page==="risk" && <RiskPage key={source+period} {...props}/>}
  </main>;
}
