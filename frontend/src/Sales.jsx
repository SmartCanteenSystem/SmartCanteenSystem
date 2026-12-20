import React,{useState,useEffect} from "react";
import {Download,ChevronDown,ChartNoAxesCombined,RefreshCw} from "lucide-react";
import {request} from "./api";
import {csv,summarize,period,istDay,shift} from "./sales.js";
import "./sales.css";

const currency = new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",minimumFractionDigits:0,maximumFractionDigits:2});
const money = p => currency.format(p/100);
const lastWeek = () => {
  const to=istDay();
  return {from:shift(to,-6),to};
};
function download(r) {
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob(["\uFEFF",csv(r)],{type:"text/csv;charset=utf-8"}));
  a.download="canteen-sales-"+r.from+"-to-"+r.to+".csv";
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
function Breakdown({title,rows}) {
  const max=Math.max(1,...rows.map(r=>r.gross));
  return <div className="sales-scroll" tabIndex={0} role="region" aria-label={title}>
    <table><caption>{title}</caption>
      <thead><tr>{["Period / method","Gross","Returned","Net","Payments","Refunds"].map(h=><th key={h}>{h}</th>)}</tr></thead>
      <tbody>{rows.map(r=><tr key={r.label}>
        <th scope="row">{r.label}</th>
        <td>{money(r.gross)}<i style={{width:(100*r.gross/max)+"%"}}/></td>
        <td>{money(r.returned)}</td><td><b>{money(r.net)}</b></td><td>{r.payments}</td><td>{r.refunds}</td>
      </tr>)}</tbody>
    </table>
  </div>;
}
function Results({report:r}) {
  const [tab,select]=useState("Daily");
  const {total:t}=r;
  return <>
    <div className="sales-line">
      <strong>{r.from} – {r.to} · IST</strong>
      <button onClick={()=>download(r)}><Download size={16}/>Export CSV</button>
    </div>
    <div className="sales-metrics">
      {[["Net sales",money(t.net)],["Gross collected",money(t.gross)],["Returned",money(t.returned)],["Orders placed",r.orders]].map(([label,value])=>
        <div key={label}>{label}<strong>{value}</strong></div>)}
    </div>
    <p>{t.payments} payments · {t.refunds} completed refunds · Gross includes discounts. Refunds count on completion.</p>
    <div className="sales-tabs">{["Daily","Methods","Dishes"].map(name=>
      <button key={name} aria-pressed={tab===name} onClick={()=>select(name)}>{name}</button>)}</div>
    {tab==="Daily" && <Breakdown title="Daily sales" rows={r.days}/>}
    {tab==="Methods" && (r.methods.length?<Breakdown title="Payment methods" rows={r.methods}/>:<p>No transactions in this period.</p>)}
    {tab==="Dishes" && (r.dishes.length?<div className="sales-scroll" tabIndex={0} role="region" aria-label="Dish sales">
      <table><caption>Sold items before discounts and refunds</caption>
        <thead><tr><th>Dish</th><th>Units</th><th>Value</th></tr></thead>
        <tbody>{r.dishes.map(d=><tr key={d.name}><th scope="row">{d.name}</th><td>{d.quantity}</td><td>{money(d.value)}</td></tr>)}</tbody>
      </table></div>:<p>No dishes sold in this period.</p>)}
    <h3>Current queues</h3>
    <p>All dates at last refresh · View up to 25 orders per queue. Staff handle actions in Kitchen.</p>
    {["Verification","Refund","Kitchen"].map(kind=>{
      const list=r.queue.filter(q=>q.kind===kind);
      return <details key={kind}><summary>{kind} · {list[0]?.total??list.length}</summary>
        {!list.length?<p>Nothing pending.</p>:list.slice(0,25).map((row,i)=>
          <div className="sales-line" key={row.id+i}><code>{row.id}</code><b>{row.status}</b></div>)}
      </details>;
    })}
  </>;
}
export default function Sales({token}) {
  const [range,setRange]=useState(lastWeek);
  const [query,apply]=useState(lastWeek);
  const [result,set]=useState({});
  useEffect(()=>{
    let active=true;
    set({});
    request("admin/sales?"+new URLSearchParams(query),token)
      .then(data=>{if(active)set({report:summarize(data,query)})})
      .catch(e=>{if(active)set({error:e.status===400?"Shorten the date range to stay within 1,000 dish names.":e.message})});
    return ()=>{active=false};
  },[query,token]);
  let error;
  try {period(range.from,range.to)} catch(e){error=e.message}
  const changed=range.from!==query.from||range.to!==query.to;
  return <details open className="sales-panel">
    <summary><ChartNoAxesCombined size={21}/> Sales overview <ChevronDown size={18}/></summary>
    <form onSubmit={e=>{e.preventDefault();if(!error)apply({...range})}}>
      {["from","to"].map(k=><label key={k}>{k==="from"?"From":"To"}
        <input type="date" required min="2000-01-01" max="2100-12-31" value={range[k]}
          onChange={e=>setRange({...range,[k]:e.target.value})}/></label>)}
      <button disabled={!!error}><RefreshCw size={15}/>{changed?"Apply dates":"Refresh"}</button>
    </form>
    {error?<p role="alert">{error}</p>:changed?<p>Apply dates to update the report and CSV.</p>:
      result.error?<p role="alert">{result.error}</p>:result.report?<Results report={result.report}/>:<p role="status">Loading sales…</p>}
  </details>;
}
