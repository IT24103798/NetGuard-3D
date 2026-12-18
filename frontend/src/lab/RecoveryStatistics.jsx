import { useState } from "react";
import { recoveryStats } from "./failureHistory.mjs";
import { inventory,durations } from "./failureScenarios.mjs";

const seconds=value=>value==null?"N/A":value.toFixed(2)+" s";

function RecoveryRow({item,time,dispatch,running,records}) {
  const [duration,setDuration]=useState(10);
  const send=type=>dispatch({type,deviceId:item.id,duration});
  const name=records[item.id]?.name ?? inventory.get(item.id).name;
  return <div className="fr-row">
    <b>{name}</b>
    {item.due==null ? <>
      <label>Duration <select value={duration} onChange={e=>setDuration(Number(e.target.value))}>
        {durations.map(d=><option key={d} value={d}>{d} s</option>)}</select></label>
      <button onClick={()=>send("schedule")}>Schedule Recovery</button>
    </> : <>
      <span>{running?"Scheduled":"Paused"} &middot; {seconds(item.due-time)} left of {item.duration} s</span>
      <progress aria-label={name+" recovery"} max={item.duration} value={Math.max(0,item.duration-item.due+time)}/>
      <button onClick={()=>send("cancel")}>Cancel Recovery</button>
    </>}
    <button onClick={()=>send("restore-device")}>Recover Now</button>
  </div>;
}

export default function RecoveryStatistics({simulation:s,dispatch,records}) {
  const r=recoveryStats(s);
  const metrics=[
    ["Failure events",r.events],["Currently failed",r.failed],["Distinct devices recovered",r.recovered],
    ["Completed incidents",r.done],["Pending",r.pending],["Completion",r.percent.toFixed(1)+"%"],
    ["Manual",r.manual],["Automatic",r.automatic],["Schedules cancelled",r.cancelled],
    ["Average",seconds(r.average)],["Minimum",seconds(r.min)],["Maximum",seconds(r.max)],["Latest",seconds(r.recent)]
  ];
  return <>
    <details><summary>Recovery Management &middot; {r.pending} pending</summary>
      {!s.open.length && <p>No devices awaiting recovery.</p>}
      {s.open.map(i=><RecoveryRow records={records} key={i.id} item={i} time={s.time} running={s.running} dispatch={dispatch}/>)}
    </details>
    <details><summary>Recovery Statistics &middot; Simulated Recovery Time</summary>
      <p>Since reset, measured from device failure to restoration. Cancelling a schedule leaves the incident open.</p>
      <div className="fr-grid">{metrics.map(([key,value])=><div key={key}>{key}<strong>{value}</strong></div>)}</div>
    </details>
  </>;
}
