import {istDay,period} from "../src/sales.js";

export function demoReport(token,params,storage=localStorage) {
  if(token!=="ADMIN") throw Object.assign(Error("Access denied."),{status:403});
  const {from,to}=period(params.get("from"),params.get("to"));
  const read=k=>JSON.parse(storage.getItem(k)||"[]");
  const counters=read("demo-counter"),events=[],items=new Map(),queue=[];
  const inRange=day=>day>=from && day<=to;
  let orders=0;
  for(const p of counters) if(p.status==="PENDING")
    queue.push({kind:"Verification",id:p.orderId,status:p.method});
  for(const key of Object.keys(storage).filter(k=>k.startsWith("demo-orders-"))) {
    for(const {summary:s,refund,history,lines,fixture} of read(key)) {
      if(inRange(istDay(s.createdAt))) orders++;
      const method=counters.find(p=>p.orderId===s.id&&p.status==="VERIFIED")?.method
        ||refund?.method||s.method||(fixture?"CASH":"RAZORPAY");
      const paid=history?.find(h=>h.status==="PAID");
      if(paid && ["VERIFIED","REFUNDED"].includes(s.paymentStatus) && inRange(istDay(paid.at))) {
        events.push({day:istDay(paid.at),method,payments:1,refunds:0,gross:Math.round(s.total*100),returned:0});
        for(const {name,quantity,unitPrice} of lines) {
          const row=items.get(name)||{name,quantity:0,value:0};
          row.quantity+=quantity;
          row.value+=quantity*Math.round(unitPrice*100);
          items.set(name,row);
        }
      }
      if(refund?.status==="PROCESSED") {
        const day=istDay(refund.updatedAt);
        if(inRange(day)) events.push({day,method,payments:0,refunds:1,gross:0,returned:refund.paise});
      } else if(refund) queue.push({kind:"Refund",id:s.id,status:refund.status});
      if(s.paymentStatus==="VERIFIED" && ["PAID","ACCEPTED","PREPARING","READY"].includes(s.status))
        queue.push({kind:"Kitchen",id:s.id,status:s.status});
    }
  }
  if(items.size>1000) throw Error("Over 1,000 dishes. Shorten the period.");
  return {orders,events,dishes:[...items.values()].sort((a,b)=>b.quantity-a.quantity),queue};
}
