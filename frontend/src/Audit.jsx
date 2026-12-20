import React,{useState,useEffect} from "react";
import {History} from "lucide-react";
import {request} from "./api";

const when = new Intl.DateTimeFormat("en-IN",{
  timeZone:"Asia/Kolkata",dateStyle:"medium",timeStyle:"medium"
});

export default function Audit({token}) {
  const [query,setQuery]=useState(null);
  const [page,setPage]=useState({rows:[]});
  const [cursors,setCursors]=useState([]);
  useEffect(()=>{
    if(!query) return;
    let current=true;
    const params=new URLSearchParams(query);
    if(cursors.length) params.set("before",cursors.at(-1));
    params.set("limit","26");
    request("admin/audit?"+params,token).then(rows=>{
      if(current)setPage({rows});
    }).catch(e=>{
      if(current)setPage({error:e.status===400?"Check the ID and action filters.":e.message,rows:[]});
    });
    return ()=>{current=false};
  },[query,cursors,token]);
  function search(e) {
    e.preventDefault();
    const filters={};
    for(const [k,v] of new FormData(e.currentTarget)) {
      const value=v.trim();
      if(value)filters[k]=k==="action"?value.toUpperCase():value;
    }
    setPage({rows:[],loading:true});
    setCursors([]);
    setQuery(filters);
  }
  function move(next) {
    setPage({rows:[],loading:true});
    setCursors(next?[...cursors,page.rows[24].id]:cursors.slice(0,-1));
  }
  return <details className="sales-panel audit-view">
    <summary><History size={20}/>Audit history</summary>
    {import.meta.env.MODE==="demo" ? <p>Audit history is available on the server. This local demo does not record verified events.</p> : <>
      <p>Search by order UUID or numeric target ID. Leave filters blank for recent events.</p>
      <form onSubmit={search}>
        <label style={{flexBasis:"100%"}}>Target ID
          <input name="target" maxLength={36} autoComplete="off" placeholder="Order, account, item or category ID"/>
        </label>
        <label>Actor ID<input name="actor" inputMode="numeric" pattern="[1-9][0-9]*" maxLength={19}/></label>
        <label>Action<input name="action" placeholder="REFUND" pattern="[A-Za-z_]+" maxLength={48}/></label>
        <button disabled={page.loading}>Search history</button>
      </form>
      {page.error?<p role="alert">{page.error}</p>:query&&<p role="status">{page.loading?"Loading…":page.rows.length?"Newest first · IST":"No matching events."}</p>}
      <ol>{page.rows.slice(0,25).map(r=><li key={r.id} style={{borderTop:"1px solid var(--line)",paddingBlock:10,overflowWrap:"anywhere"}}>
        <div className="sales-line"><strong>{r.action}</strong><b>{r.result}</b></div>
        <div>{r.kind} <code>{r.target}</code></div>
        <small>{r.actor?"Actor #"+r.actor:"System"} · {when.format(new Date(r.at))} IST</small>
      </li>)}</ol>
      <div className="sales-line">
        {!!cursors.length&&<button disabled={page.loading} onClick={()=>move(false)}>Newer</button>}
        {page.rows.length>25&&<button onClick={()=>move(true)}>Older</button>}
      </div>
    </>}
  </details>;
}
