import {useEffect,useMemo,useState} from "react";
import {useRead} from "../components/useSecurityRead";
import {fetchSecurity,mapSecurity,levels} from "../services/deviceSecurity";

const unavailable=mapSecurity(null);
function load(enabled,signal) {
  return enabled ? fetchSecurity(enabled,signal) : Promise.resolve(null);
}

export function useOverlay(params,navigate) {
  const enabled=params.get("security")==="1";
  const [revision,bump]=useState(0);
  const [focus,refocus]=useState(0);
  const [auto,setAuto]=useState(false);
  const {data,error}=useRead(load,enabled,revision);
  const filter=Object.hasOwn(levels,params.get("level")) ? params.get("level") : "";
  useEffect(()=>{
    if (!enabled || !auto) return;
    const timer=setInterval(()=>{
      if (document.visibilityState==="visible") bump(n=>n+1);
    },60000);
    return ()=>clearInterval(timer);
  },[enabled,auto]);
  const state=data??unavailable;
  const markers=useMemo(()=>{
    if (!enabled) return null;
    if (!filter) return state;
    const matching=map=>new Map([...map].filter(([,r])=>r.level===filter));
    return {devices:matching(state.devices),zones:matching(state.zones)};
  },[enabled,filter,state]);
  function update(key,value) {
    const next=new URLSearchParams(params);
    if (value) next.set(key,value);
    else next.delete(key);
    navigate("?"+next,true);
  }
  return {enabled,markers,state,error,filter,auto,setAuto,revision,focus,
    toggle:()=>update("security",enabled?"":"1"),select:value=>update("level",value),
    refresh:()=>bump(n=>n+1),refocus:()=>refocus(n=>n+1),
    suffix:enabled?"&security=1"+(filter?"&level="+filter:""):""};
}
