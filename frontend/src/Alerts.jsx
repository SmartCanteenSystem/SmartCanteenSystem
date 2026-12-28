import React,{useState,useEffect} from "react";
import {request} from "./api";

export function DeviceAlerts({token,orders}){
  const [on,set]=useState(false),[busy,wait]=useState(false),[note,say]=useState("");
  const capable=import.meta.env.MODE!=="demo" && "Notification" in window && "serviceWorker" in navigator && "PushManager" in window;
  useEffect(()=>{
    if(!capable)return;
    let live=true;
    const open=()=>orders.current?.(false);
    function click(e){if(e.data==="canteen-alert")open()}
    navigator.serviceWorker.addEventListener("message",click);
    if(new URLSearchParams(location.search).has("alerts")){
      history.replaceState(null,"",location.pathname+location.hash);
      open();
    }
    if(Notification.permission==="granted")Promise.all([
      request("orders/alerts",token),navigator.serviceWorker.getRegistration().then(r=>r?.pushManager.getSubscription())
    ]).then(([settings,device])=>{if(live)set(!!device&&settings.enabled)}).catch(()=>{});
    return ()=>{live=false;navigator.serviceWorker.removeEventListener("message",click)};
  },[token,capable,orders]);
  async function toggle(){
    wait(true);say("");
    try{
      if(on){
        await request("orders/alerts",token,"DELETE");
        set(false);
        const reg=await navigator.serviceWorker.getRegistration();
        const sub=await reg?.pushManager.getSubscription();
        await sub?.unsubscribe();
        say("Alerts disabled on this device.");
      }else{
        if(await Notification.requestPermission()!=="granted"){
          say("Allow notifications in your browser settings to receive alerts.");return;
        }
        const {applicationKey}=await request("orders/alerts",token);
        await navigator.serviceWorker.register("/alerts.js");
        const reg=await navigator.serviceWorker.ready;
        const sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:applicationKey});
        const {endpoint,keys}=sub.toJSON();
        await request("orders/alerts",token,"PUT",{endpoint,dh:keys.p256dh,auth:keys.auth});
        set(true);say("Order ready and refund alerts enabled.");
      }
    }catch{say("Could not update device alerts. Check your connection and browser permissions.")}
    finally{wait(false)}
  }
  return <section className="device-alerts">
    <b>Order ready &amp; refund alerts</b>
    {capable?<button type="button" disabled={busy} onClick={toggle}>{busy?"Please wait…":on?"Disable push alerts":"Enable push alerts"}</button>
      :<small>{import.meta.env.MODE==="demo"?"Device alerts are available on the live site.":"Push requires a supported browser. On iPhone, open this site from your Home Screen."}</small>}
    <small role="status">{note}</small>
  </section>
}
