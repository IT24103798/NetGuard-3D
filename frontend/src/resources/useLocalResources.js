import { useEffect, useRef, useState } from "react";
import { pollResources } from "./localResources.mjs";

export function useLocalResources() {
  const [state, setState] = useState({status:"Loading", data:null, stale:false});
  const monitor = useRef(null);
  useEffect(() => {
    monitor.current = pollResources(setState);
    return monitor.current.stop;
  }, []);
  return {...state, retry:() => monitor.current?.retry()};
}
