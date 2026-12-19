import {useState} from "react";
import {validDemand} from "./resourceModel.mjs";
import {gib} from "./localResources.mjs";

function DemandForm({pc, dispatch}) {
  const [error,setError] = useState(false);
  function apply(event) {
    event.preventDefault();
    const value = event.currentTarget.elements.demand.valueAsNumber;
    setError(!validDemand(value));
    if (validDemand(value)) dispatch({type:"setMemory", id:pc.id, value});
  }
  return <form className="vr-controls" onSubmit={apply} noValidate>
    <label>Demand (GiB) <input name="demand" type="number" min="0" max="16" step="0.5"
      defaultValue={pc.manualGiB ?? ""} placeholder="0–16" aria-invalid={error}
      onChange={()=>setError(false)}/></label>
    <button>Apply</button>
    <button type="button" disabled={pc.manualGiB === null}
      onClick={()=>dispatch({type:"clearMemory",id:pc.id})}>Clear override</button>
    {error && <small role="alert">Enter 0 to 16 GiB in steps of 0.5.</small>}
  </form>;
}

function Usage({name, used, total, active}) {
  return <div>
    <b>{name}</b> · {gib(used)} used / {gib(total)} installed
    <progress aria-label={name + " usage"} max={total} value={used}/>
    {gib(active ? total-used : 0)} available
  </div>;
}

export default function MemoryPanel({lab, dispatch, epoch}) {
  const [selected,setSelected] = useState(lab.devices[0].id);
  const pc = lab.devices.find(device=>device.id === selected);
  const status = !pc.active ? "Suspended" : pc.unallocatedBytes ? "Partially allocated" :
    pc.swapUsedBytes ? "Allocated with swap" : pc.requestedBytes ? "Allocated in RAM" : "No demand";
  return <section className="rs-interfaces vr-memory">
    <h2>Memory allocation</h2>
    <div className="vr-controls">
      <label>Virtual PC <select value={selected} onChange={event=>setSelected(event.target.value)}>
        {lab.devices.map(d=><option key={d.id} value={d.id}>{d.id} · {d.name}</option>)}
      </select></label>
      <strong>{pc.manualGiB === null ? "Automatic" : "Manual · " + pc.manualGiB + " GiB"}</strong>
    </div>
    <div className="vr-columns">
      <div><b>{status}</b><br/>Requested {gib(pc.requestedBytes)}<br/>Unallocated {gib(pc.unallocatedBytes)}</div>
      <Usage name="RAM" used={pc.ramUsedBytes} total={pc.ramBytes} active={pc.active}/>
      <Usage name="Swap" used={pc.swapUsedBytes} total={pc.swapBytes} active={pc.active}/>
    </div>
    <DemandForm key={[epoch,pc.id,pc.manualGiB].join("/")} pc={pc} dispatch={dispatch}/>
    {!!pc.warnings.length && <p className="vr-warning">{pc.warnings.join(" · ")}</p>}
    <p>Use 0–16 GiB in 0.5 GiB steps. Clear the override to follow the workload.
      Suspended PCs retain overrides until recovery. This model fills RAM before swap and does
      not simulate operating-system paging.</p>
  </section>;
}
