export function LoadState({error,retry}) {
  if (error) return <div className="soc-error" role="alert">Security data unavailable. Check the local API.
    <button onClick={retry}>Retry</button></div>;
  return <div role="status" className="soc-skeleton"><span>Loading security data…</span><i/><i/><i/></div>;
}

export function Source({value}) {
  return <span className="soc-source" data-source={value}>{value==="simulation"?"Simulation":"Real local"}</span>;
}

export function Pager({offset,total,setOffset}) {
  if (total<=10 && !offset) return null;
  return <footer className="soc-pages">
    <span>{offset<total ? (offset+1)+"–"+Math.min(offset+10,total) : 0} of {total}</span>
    <button disabled={!offset} onClick={()=>setOffset(offset-10)}>Previous</button>
    <button disabled={offset+10>=total} onClick={()=>setOffset(offset+10)}>Next</button>
  </footer>;
}
