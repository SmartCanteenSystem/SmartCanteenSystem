import React, {useEffect, useState} from "react";
import {request} from "./api";
import {formatPrice} from "./menu";

export function usePaymentOptions(token, enabled=true) {
  const demo=import.meta.env.MODE==="demo";
  const [options,setOptions]=useState({mode:"loading"});
  useEffect(()=>{
    if (demo || !enabled) return;
    let active=true;
    setOptions({mode:"loading"});
    request("gateway",token).then(data=>{
      if(active) setOptions(["live","test","off"].includes(data?.mode)?data:{mode:"unknown"});
    }).catch(()=>{ if(active) setOptions({mode:"unknown"}); });
    return ()=>{active=false};
  },[token,enabled,demo]);
  return demo?{mode:"demo"}:options;
}

export function useGateway(token,enabled=true) {
  return usePaymentOptions(token,enabled).mode;
}

export function Gateway({summary,mode,busy,pay}) {
  const pending=summary.method==="RAZORPAY";
  if(mode==="loading") return <p role="status">Checking online payment options…</p>;
  if(mode==="off" && !pending) return (
    <p className="mb-3">Choose UPI or pay cash at the counter.</p>
  );
  if(mode==="off" || mode==="unknown") return <p role="status" className="mb-3">
    {pending?"Online payment unavailable. If debited, contact the counter before retrying.":
      "Online payment unavailable. Choose UPI or cash below."}
  </p>;
  if (!pending && Math.round(summary.total*100)<100)
    return <p className="mb-3">Razorpay needs at least ₹1. Choose UPI or cash below.</p>;
  const amount=formatPrice(summary.total);
  return <>
    {pending && mode!=="demo" && <div className="mb-3">
      <p>If debited, do not pay again. Check the payment after two minutes.</p>
      <button type="button" className="link" disabled={busy} onClick={()=>pay(mode,true)}>Check payment status</button>
    </div>}
    <button type="button" disabled={busy} className="primary mb-4 w-full" onClick={()=>pay(mode)}>
      {import.meta.env.MODE==="demo" && mode==="demo" ? "Simulate Razorpay · No charge" :
       mode==="test" ? (pending?"Resume Razorpay":"Pay with Razorpay")+" · Test mode · "+amount :
       (pending?"Resume Razorpay · ":"Pay with Razorpay · ")+amount}
    </button>
  </>;
}
