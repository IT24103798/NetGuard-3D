import { inventory, durations, targetsFor, scenarios } from "./failureScenarios.mjs";
import { analyze } from "./failureAnalysis.mjs";

export function initialRecords() {
  return {time:0, history:[], sequence:0, open:[], completed:[], cancellations:0, failureEvents:0};
}

function record(s,type,ids,action,scenarioId=null,before=s.failedDevices) {
  const names=ids.map(id=>action.records?.[id]?.name ?? inventory.get(id)?.name ?? id);
  const label=scenarios.find(p=>p.id===scenarioId)?.name;
  const event={
    id:s.sequence+1, timestamp:action.timestamp ?? null, time:s.time, type, scenarioId,
    deviceIds:ids,deviceNames:names,source:"simulation",
    before:analyze(before,action.records).reachableNodes,after:analyze(s.failedDevices,action.records).reachableNodes,
    description:[type,label,...names].filter(Boolean).join(" - ")
  };
  return {...s,sequence:event.id,history:[...s.history.slice(-99),event]};
}

function schedule(s,ids,action,scenarioId) {
  if (!durations.includes(action.duration)) return s;
  const eligible=s.open.filter(i=>ids.includes(i.id) && i.due==null);
  if (!eligible.length) return s;
  const open=s.open.map(i=>eligible.includes(i) ?
    {...i,due:s.time+action.duration,duration:action.duration}:i);
  return record({...s,open},"Automatic recovery scheduled",eligible.map(i=>i.id),action,scenarioId);
}

function cancel(s,ids,action) {
  const pending=s.open.filter(i=>ids.includes(i.id) && i.due!=null);
  if (!pending.length) return s;
  const open=s.open.map(i=>pending.includes(i)?{...i,due:null,duration:null}:i);
  return record({...s,open,cancellations:s.cancellations+pending.length},
    "Automatic recovery cancelled",pending.map(i=>i.id),action,pending.length===1?pending[0].scenarioId:null);
}

function restore(s,ids,action,type,scenarioId,automatic=false) {
  const restored=s.failedDevices.filter(id=>ids.includes(id));
  if (!restored.length) return s;
  const current=automatic?s:cancel(s,restored,action);
  const finished=current.open.filter(i=>restored.includes(i.id)).map(i=>({
    ...i,method:automatic?"automatic":"manual",elapsed:current.time-i.started
  }));
  return record({...current,
    failedDevices:s.failedDevices.filter(id=>!restored.includes(id)),
    open:current.open.filter(i=>!restored.includes(i.id)),
    completed:[...current.completed,...finished]
  },type,restored,action,scenarioId,s.failedDevices);
}

export function failureAction(s,a) {
  const incident=s.open.find(i=>i.id===a.deviceId);
  switch(a.type) {
    case "fail-device":
    case "apply": {
      const manual=a.type==="fail-device";
      const scenarioId=manual?null:a.id;
      const targets=manual?(inventory.has(a.deviceId)?[a.deviceId]:null):targetsFor(a.id,a.custom);
      if (!targets) return s;
      const added=targets.filter(id=>!s.failedDevices.includes(id));
      if (!added.length && targets.length) return s;
      const next=record({...s,failedDevices:[...s.failedDevices,...added],
        failureEvents:s.failureEvents+Number(added.length>0),
        open:[...s.open,...added.map(id=>({id,scenarioId,started:s.time,due:null}))]
      },manual?"Manual device failure":"Scenario applied",added,a,scenarioId,s.failedDevices);
      const logged=added.length>1?record(next,"Multiple device failures",added,a,scenarioId,s.failedDevices):next;
      return schedule(logged,added,a,scenarioId);
    }
    case "schedule": return schedule(s,[a.deviceId],a,incident?.scenarioId);
    case "cancel": return cancel(s,[a.deviceId],a);
    case "restore-device": return restore(s,[a.deviceId],a,"Device restored",incident?.scenarioId);
    case "restore-scenario": return a.id && targetsFor(a.id,a.custom) || a.id==="custom" ?
      restore(s,s.open.filter(i=>i.scenarioId===a.id).map(i=>i.id),a,"Scenario devices restored",a.id):s;
    case "restore-all": return restore(s,s.failedDevices,a,"All devices restored",null);
    case "clear-history": return {...s,history:[]};
    case "tick": {
      if (!s.running || !Number.isFinite(a.delta) || a.delta<=0) return s;
      const time=s.time+a.delta*s.speed;
      let next=s;
      // Process crossed deadlines in order, even on a long frame.
      for (const job of s.open.filter(i=>i.due!=null && i.due<=time).sort((x,y)=>x.due-y.due)) {
        next=restore({...next,time:job.due},[job.id],a,"Automatic recovery completed",job.scenarioId,true);
      }
      return {...next,time};
    }
    default:return s;
  }
}

export function resetRecords(s,a,defaults) {
  const cleared=cancel(s,s.failedDevices,a);
  return record({...defaults,history:cleared.history,sequence:cleared.sequence,
    running:false,epoch:s.epoch+1},"Simulation reset",s.failedDevices,a,null,s.failedDevices);
}

export function recoveryStats(s) {
  const values=s.completed.map(i=>i.elapsed);
  const done=values.length;
  const automatic=s.completed.filter(i=>i.method==="automatic").length;
  return {
    events:s.failureEvents,failed:s.failedDevices.length,done,automatic,manual:done-automatic,
    recovered:new Set(s.completed.map(i=>i.id)).size,cancelled:s.cancellations,
    pending:s.open.filter(i=>i.due!=null).length,
    average:done?values.reduce((a,b)=>a+b,0)/done:null,
    min:done?values.reduce((a,b)=>Math.min(a,b)):null,
    max:done?values.reduce((a,b)=>Math.max(a,b)):null,
    recent:values.at(-1)??null,percent:done?100*done/(done+s.open.length):0
  };
}
