import {LocalEvidence} from "./LocalMonitoring";
import {CaseSelection} from "./Incidents";
import {sceneHref} from "../services/deviceSecurity";
import {useState} from "react";
import {socRead,evaluatePending,securityDevice} from "../services/securityApi";
import {Evidence} from "./SecuritySimulation";
import {useRead} from "./useSecurityRead";
import {RiskBadge,RiskDetails,RiskOverview} from "./Risk";
import {LoadState,Pager,Source} from "./SocShared";
import {utc} from "./socRoutes";

function usePage(path,query,revision) {
  return useRead(socRead,JSON.stringify({path,query}),revision);
}

function Device({id}) {
  const {data,error} = useRead(securityDevice,id);
  if (error) return <p role="alert">Device status unavailable</p>;
  return data && <p>Current availability {data.availability} · Security {data.assessment}</p>;
}

function Record({item,alert,expanded}) {
  const [open,setOpen] = useState(expanded);
  return <details open={open} className="soc-record" onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary>
      <div><strong>{item.category ?? "Uncategorized"}</strong><small>{item.device_id}</small></div>
      <div><Source value={item.source}/><small>{item.rule_id ?? "No linked rule"}</small></div>
      <div>{alert ? <RiskBadge item={item}/> : item.outcome ?? "Not evaluated"}
        <small>{alert && item.status}</small></div>
      <time dateTime={item.timestamp}>{utc(item.timestamp)}</time>
    </summary>
    {open && <article>
      <small>{alert?"Alert":"Event"} {item.id}</small>
      {alert ? <>
        <h3>{item.rule_id} · {item.rule_name ?? "Rule unavailable"} · Version {item.rule_version ?? "unknown"}</h3>
        {item.rule_description}
        <p>{item.explanation ?? "Detection explanation unavailable"}</p>
        <RiskDetails item={item}/>
        <small>Event {item.event_id ?? "unavailable"} · Assessment {item.risk_status}</small>
      </> : <>
        <p>{item.description}</p>
        <p>{item.detection_explanation ?? "Detection outcome unavailable"}</p>
        {item.alert_id && <small>Alert {item.alert_id}</small>}
      </>}
      {sceneHref(item) && <a href={sceneHref(item)}>View device in 3D &rarr;</a>}
      <Device id={item.device_id}/>
      <strong>Supporting evidence</strong>
      {item.source==="simulation" && (!alert || item.evidence_id) ?
        <Evidence id={alert?item.event_id:item.id}/> : item.source==="real_local" && item.category==="Local security snapshot"?<LocalEvidence id={alert?item.event_id:item.id}/>:<p>Evidence unavailable</p>}
    </article>}
  </details>;
}

export function Records({page,period,source,revision,reload,alertId,outstanding=false}) {
  const alert = page==="alerts";
  const [picked,setPicked]=useState([]);
  const [filters,setFilters]=useState({offset:0,search:alertId??"",...(outstanding?{status:"outstanding",sort:"risk_desc"}:{})});
  const {data,error}=usePage(page,{source,period,limit:10,options:true,...filters},revision);
  const change = update => setFilters({...filters,offset:0,...update});
  function select(field,label,options,empty) {
    return <select aria-label={label} value={filters[field]??""} onChange={e=>change({[field]:e.target.value})}>
      {empty && <option value="">{empty}</option>}
      {options.map(option=>Array.isArray(option) ? <option key={option[0]} value={option[0]}>{option[1]}</option> :
        <option key={option} value={option}>{option}</option>)}
    </select>;
  }
  const prefix=alert?"Alert ":"Event ";
  return <section className="sec-panel soc-list">
    <header><h2>{outstanding?"Active alert assessments":"Stored "+page}</h2>
      {data && <small>{data.total} results</small>}</header>
    <form className="soc-tools" onSubmit={e=>{
      e.preventDefault();
      change({search:e.currentTarget.elements.searchText.value.trim()});
    }}>
      <input defaultValue={alertId} name="searchText" aria-label={"Search "+page} type="search" placeholder="Search records…" maxLength={128}/>
      <button>Search</button>
      {alert && select("severity","Alert severity",["critical","high","medium","low","unclassified",["none","No scored risk"]],"All severities")}
      {alert && !outstanding && select("status","Alert status",["active","acknowledged","resolved",["outstanding","Active + acknowledged"]],"All statuses")}
      {select("device_id",prefix+"device",data?.devices??[],"All devices")}
      {select("category",prefix+"category",data?.categories??[],"All categories")}
      {alert && select("sort","Alert order",[["newest","Newest first"],["risk_desc","Highest risk first"],["risk_asc","Lowest risk first"]])}
    </form>
    {alert && <CaseSelection picked={picked} setPicked={setPicked}/>}
    {!data ? <LoadState error={error} retry={reload}/> : <>
      {!data.items.length && <p>No {page} match these filters.</p>}
      {data.items.map(item=><div key={item.id}>
        {alert && (item.incident_id ? <a href={"?mode=security&tab=incidents&case="+encodeURIComponent(item.incident_id)}>Open incident</a> :
          <label className="case-pick"><input type="checkbox" checked={picked.some(a=>a.id===item.id)}
            disabled={picked.length>0 && picked[0].source!==item.source}
            onChange={e=>setPicked(e.target.checked?[...picked,item]:picked.filter(a=>a.id!==item.id))}/>
            Select for incident</label>)}
        <Record expanded={item.id===alertId} item={item} alert={alert}/>
      </div>)}
      <Pager {...data} setOffset={offset=>change({offset})}/>
    </>}
  </section>;
}

export function RiskPage(props) {
  const [offset,setOffset]=useState(0);
  const {data,error}=usePage("summary",{source:props.source,period:props.period,priority_limit:10,priority_offset:offset},props.revision);
  if (!data) return <LoadState error={error} retry={props.reload}/>;
  return <>
    <RiskOverview summary={data} refresh={props.reload} allTime={props.period==="all"}/>
    <Pager offset={offset} total={data.priority_total} setOffset={setOffset}/>
    <Records {...props} outstanding page="alerts"/>
  </>;
}

export function Rules({revision,reload}) {
  const [offset,setOffset]=useState(0);
  const {data,error}=usePage("rules",{limit:10,offset},revision);
  if (!data) return <LoadState error={error} retry={reload}/>;
  return <section className="sec-panel soc-rules">
    <header><h2>Configured rules</h2><small>{data.total} rules · Read only</small></header>
    {!data.total && <p>No rules configured.</p>}
    {data.items.map(rule=><article key={rule.id}>
      <header><strong>{rule.id} · {rule.name}</strong><Source value={rule.source}/><b>{rule.status}</b></header>
      <small>{rule.category ?? "Uncategorized"} · Version {rule.version ?? "unavailable"}</small>
      {rule.description ?? "Description unavailable"}
    </article>)}
    <Pager {...data} setOffset={setOffset}/>
  </section>;
}

export function Pending({revision,reload}) {
  const {data,error}=usePage("detection/health",{},revision);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  async function process() {
    setBusy(true);
    try {
      const rows=await evaluatePending();
      setMessage(rows.length+" processed · "+rows.filter(r=>r.outcome==="matched").length+" matched");
      reload();
    } catch {
      setMessage("Unable to confirm evaluation. Refresh to check pending events.");
    } finally {
      setBusy(false);
    }
  }
  if (!data) return <LoadState error={error} retry={reload}/>;
  return <section className="sec-panel sec-detection">
    <h3>Simulation detection · All time</h3>
    <div className="detection-stats">{data.processed} processed events · {data.enabled_rules} enabled rules · {data.generated_alerts} generated alerts
      <button disabled={busy || !data.pending} onClick={process}>Evaluate pending ({Math.min(data.pending,25)})</button>
    </div>
    {message && <p role="status">{message}</p>}
  </section>;
}
