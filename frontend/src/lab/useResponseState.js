import {useEffect,useMemo,useState} from "react";
import {socRead} from "../services/securityApi";
import {useRead} from "../components/useSecurityRead";

const key=JSON.stringify({path:"responses",query:{overview:true,limit:1}});
const read=(active,signal)=>active?socRead(key,signal):Promise.resolve(null);

export function useResponseState(active,settings) {
  const [revision,bump]=useState(0);
  const {data,error}=useRead(read,active,revision);
  useEffect(()=>{
    if (!active) return;
    const refresh=()=>bump(n=>n+1);
    const timer=setInterval(refresh,30000);
    const channel=new BroadcastChannel("netguard-virtual-response");
    channel.onmessage=refresh;
    window.addEventListener("focus",refresh);
    return ()=>{
      clearInterval(timer);
      channel.close();
      window.removeEventListener("focus",refresh);
    };
  },[active]);
  const records=useMemo(()=>({...settings.records,responseStates:data?.states??null}),[settings.records,data]);
  return {...settings,records,responseError:error,responsePending:!data?.states,retryResponse:()=>bump(n=>n+1)};
}
