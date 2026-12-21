import {useEffect, useState} from 'react';

export function useRead(load, key, revision=0) {
  const [state,setState] = useState({});
  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal,AbortSignal.timeout(12000)]);
    load(key,signal).then(data => {
      if (!controller.signal.aborted) setState({key,data});
    }).catch(error => {
      if (!controller.signal.aborted) setState({key,error:error.message});
    });
    return () => controller.abort();
  },[load,key,revision]);
  return state.key === key ? state : {};
}
