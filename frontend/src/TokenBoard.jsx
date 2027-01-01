import React, { useEffect, useRef, useState } from "react";
import { request } from "./api";
import { visiblePoll } from "./visiblePoll.js";
import { useOffline } from "./Connection";
import "./tokenBoard.css";

const columns = [
  ["Waiting", ["PAID","ACCEPTED"]],
  ["Preparing", ["PREPARING"]],
  ["Ready for pickup", ["READY"]],
];

export function TokenBoard({token,logout}) {
  const [open,setOpen]=useState(false), [board,setBoard]=useState(null), [stale,setStale]=useState(false);
  const dialog=useRef(null);
  const offline=useOffline();
  useEffect(()=>{
    if(!open) return;
    let active=true;
    const stop=visiblePoll(async()=>{
      try {
        const data=await request("kitchen/board",token);
        if(active){setBoard(data);setStale(false);}
      } catch(e) {
        if(active){setStale(true);if(e.status===401)logout(e.message);}
      }
    },5000);
    return()=>{active=false;stop()};
  },[open,token]);
  function show(){
    setBoard(null);
    setStale(false);
    setOpen(true);
    dialog.current.showModal();
  }
  return <>
    <button onClick={show}>Open live token display</button>
    <dialog ref={dialog} className="token-board" aria-label="Live order tokens" onClose={()=>setOpen(false)}>
      <header>
        <div><h2>Smart Canteen · Order tokens</h2>
          <p>Show your pickup pass at the counter when your token is ready.</p>
        </div>
        <button onClick={()=>dialog.current.close()}>Close display</button>
      </header>
      <p role="status">{stale||offline?"Connection lost · Last known status. Check at the counter.":board?
        "Updated "+new Date(board.updatedAt).toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit",second:"2-digit",timeZone:"Asia/Kolkata"}):"Loading order tokens…"}</p>
      <div className="token-grid">
        {columns.map(([label,statuses])=>{
          const rows=board?.tokens.filter(t=>statuses.includes(t.status))||[];
          return <section key={label} data-ready={label==="Ready for pickup"}>
            <h3>{label}</h3>
            {board && !rows.length && <p>No tokens</p>}
            <ul>{rows.map((row,i)=><li key={row.token+":"+i}>#{row.token.toUpperCase()}</li>)}</ul>
          </section>;
        })}
      </div>
      <p>Live refresh every 5 seconds · Up to 30 tokens per order stage</p>
    </dialog>
  </>;
}
