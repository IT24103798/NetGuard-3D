import {useRead} from './useSecurityRead';
import {useState} from "react";
import {eventHistory, generateEvents, simulationOptions, syntheticEvidence} from "../services/securityApi";

const options = (_,signal) => simulationOptions(signal);
const history = (key,signal) => eventHistory(JSON.parse(key).filters,signal);

export function Evidence({id}) {
  const {data,error} = useRead(syntheticEvidence,id);
  if (error) return <p role="alert">{error}</p>;
  if (!data) return <p role="status">Loading synthetic evidence…</p>;
  return <pre>{JSON.stringify(data,null,2)}</pre>;
}

function EventRow({event}) {
  const [open,setOpen] = useState(false);
  const synthetic = event.source === "simulation";
  return <details onToggle={e => setOpen(e.currentTarget.open)}>
    <summary>
      <strong>{event.category}</strong>
      <span>{event.device_id}</span>
      <span className="sim-source">{synthetic ? "Simulation" : "Real local"}</span>
      <time dateTime={event.timestamp}>{new Date(event.timestamp).toISOString().replace("T"," ").replace("Z"," UTC")}</time>
    </summary>
    <p>{event.description}</p>
    <small>Event ID · {event.id}</small>
    {open && synthetic && <Evidence id={event.id}/>}
  </details>;
}

const defaults = {source:"simulation",category:"",device_id:"",offset:0};

function History({devices,scenarios,refresh}) {
  const [filters,setFilters] = useState(defaults);
  const [retry,setRetry] = useState(0);
  const {data,error} = useRead(history,JSON.stringify({filters,refresh,retry}));
  const change = (field,value) => setFilters({...filters,[field]:value,offset:0});
  return <section className="sec-panel sim-log">
    <header><h3>Recent security events {data && <span>· {data.total}</span>}</h3>
      <button onClick={() => setRetry(n => n+1)}>Refresh log</button></header>
    <div className="sim-filters">
      <select aria-label="Log source" value={filters.source} onChange={e => change("source",e.target.value)}>
        <option value="">All sources</option><option value="simulation">Simulation</option>
        <option value="real_local">Real local</option>
      </select>
      <input aria-label="Filter by device ID" placeholder="All devices · exact ID" list="sim-devices"
        value={filters.device_id} onChange={e => change("device_id",e.target.value)}/>
      <datalist id="sim-devices">{devices.map(d => <option key={d.device_id} value={d.device_id}/>)}</datalist>
      <select aria-label="Log category" value={filters.category} onChange={e => change("category",e.target.value)}>
        <option value="">All categories</option>
        {scenarios.map(s => <option key={s.id}>{s.category}</option>)}
      </select>
    </div>
    {error ? <p role="alert">{error}</p> : !data ? <p role="status">Loading events…</p> :
      !data.items.length ? <p>No events match these filters.</p> :
      data.items.map(event => <EventRow key={event.id + ":" + retry} event={event}/>)}
    {(filters.offset > 0 || data?.total > 10) && <footer>
      <button disabled={!filters.offset} onClick={() => setFilters({...filters,offset:filters.offset-10})}>Previous</button>
      <button disabled={!data || filters.offset+10 >= data.total}
        onClick={() => setFilters({...filters,offset:filters.offset+10})}>Next</button>
    </footer>}
  </section>;
}

export default function SecuritySimulation({refresh,onGenerated}) {
  const [retry,setRetry] = useState(0);
  const {data,error} = useRead(options,refresh + ":" + retry);
  const [scenario,setScenario] = useState("benign");
  const [device,setDevice] = useState("");
  const [count,setCount] = useState("1");
  const [pending,setPending] = useState(false);
  const [batch,setBatch] = useState(null);
  const [failure,setFailure] = useState("");
  const {devices=[],scenarios=[]} = data ?? {};
  const selected = scenarios.find(s => s.id === scenario);
  const valid = devices.some(d => d.device_id === device);

  async function submit(e) {
    e.preventDefault();
    if (pending || !selected || !valid) return;
    setPending(true);
    setFailure("");
    try {
      const result = await generateEvents(scenario,device,Number(count));
      setBatch(result);
      onGenerated();
    } catch (err) {
      setFailure(err.message + " Check the log before submitting again.");
    } finally {
      setPending(false);
    }
  }

  return <div className="sec-simulation">
    <section className="sec-panel">
      <header><h3>Security simulation</h3><span className="ng-caption">SYNTHETIC ONLY</span></header>
      <p>Save educational records for a virtual device. No traffic is sent and no device settings change.</p>
      {error ? <p role="alert">{error} <button onClick={() => setRetry(n => n+1)}>Reload options</button></p>
        : !data ? <p role="status">Loading scenarios…</p> :
        !devices.length ? <p>No eligible virtual devices are available.</p> :
        <form onSubmit={submit}>
          <fieldset disabled={pending}>
            <label>Scenario<select value={scenario} onChange={e => setScenario(e.target.value)}>
              {scenarios.map(s => <option key={s.id} value={s.id}>{s.category}</option>)}
            </select></label>
            <label>Virtual device<select required value={valid ? device : ""} onChange={e => setDevice(e.target.value)}>
              <option value="">Choose a virtual device</option>
              {devices.map(d => <option key={d.device_id} value={d.device_id}>{d.device_name} · {d.device_id}</option>)}
            </select></label>
            <label>Events (1–10)<input required type="number" min="1" max="10" step="1"
              value={count} onChange={e => setCount(e.target.value)}/></label>
          </fieldset>
          <div className="sim-action"><span>{selected?.description}</span>
            <button disabled={!valid || !selected || pending}>{pending ? "Saving…" : "Generate synthetic event" + (Number(count)>1 ? "s" : "")}</button>
          </div>
        </form>}
      {failure && <p role="alert">{failure}</p>}
      {batch && <p role="status">Last batch · {batch.count} generated · {batch.matched} matched · Session {batch.session_id}</p>}
      {batch && <details><summary>Event results</summary>
        {batch.event_ids.map(id => <p key={id}>{id} · {batch.outcomes[id]}</p>)}
      </details>}
    </section>
    <History key={batch?.session_id ?? "initial"} devices={devices} scenarios={scenarios} refresh={refresh}/>
  </div>;
}
