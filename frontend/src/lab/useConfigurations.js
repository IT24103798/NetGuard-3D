import { useEffect, useState } from "react";
import { api } from "../services/configurationApi.mjs";

export function useConfigurations(active) {
  const [records, setRecords] = useState({});
  const [device, setDevice] = useState(null);
  const [error, setError] = useState("");
  const [attempt, retry] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!active || device) return;
    let current = true;
    api.all().then(data => {
      if (current) {
        setRecords(data);
        setError("");
      }
    }).catch(e => { if (current) setError(e.message); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [active, device, attempt]);

  function accept(detail) {
    const c = detail.configuration;
    setRecords(previous => ({...previous, [c.device_id]: c}));
  }

  return {records, device, open: setDevice, accept, error, loading,
    retry: () => { setLoading(true); retry(n => n + 1); }};
}
