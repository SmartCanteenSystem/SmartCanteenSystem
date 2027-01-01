const minutes=[5,5,12,9,7,4,4,2,12,10,7,6,15,8,5,9,10,5,12,15,5,5,7,10,15,12,15,12,12,10,10,5,5,3,4,3,3,5,6,4];
export function prep(dish){return dish.prepMinutes ?? minutes[dish.id-1] ?? 10}

// Dishes can cook in parallel. Only a kitchen event confirms completion.
export function estimate({summary, lines, history = [], queueEstimate}, now) {
  const at = status => Date.parse(history.find(event => event.status === status)?.at);
  const minutes = prepDuration(lines);
  const done = ["READY", "COLLECTED"].includes(summary.status);
  const cooking = summary.status === "PREPARING";
  const start = (cooking && at("PREPARING")) || at("PAID") || Date.parse(summary.createdAt);
  const forecast = queueEstimate;
  const queuedDue = Date.parse(forecast?.estimatedReadyAt);
  const due = !done && Number.isFinite(queuedDue) ? Math.max(start + minutes * 60000, queuedDue) :
    Math.max(start + minutes * 60000, Date.parse(summary.pickupAt) || 0);
  const left = Math.ceil((due - now) / 60000);
  const percent = done ? 100 : cooking
    ? Math.min(99, Math.max(0, (now - start) * 100 / (due - start))) : 0;
  return {minutes, done, cooking, due, left, percent, ready: at("READY")};
}

export function prepDuration(lines) {
  if (!lines.length) return 10;
  return lines.reduce((max,line)=>Math.max(max,line.prepMinutes ?? prep({id:line.itemId})),1);
}

// Keep the 15-minute handoff window even when cooking needs to start earlier.
export function leadTime(ticket) {
  return (ticket.status === "PREPARING" ? 15 : Math.max(15, prepDuration(ticket.lines || []))) * 60000;
}

export function kitchenTime(ticket, now) {
  const start = Date.parse(ticket.startedAt) || Date.parse(ticket.paidAt) || Date.parse(ticket.createdAt);
  const minutes = prepDuration(ticket.lines);
  const target = Date.parse(ticket.pickupAt) || 0;
  const due = Math.max(start + minutes * 60000, target);
  const left = Math.ceil((due-now)/60000);
  return {minutes, left, due, waiting: target-now > leadTime(ticket)};
}

// Browser-only demo counterpart of the server queue forecast. No personal
// details are returned, and production always uses the server calculation.
export function demoQueueForecast(tickets,now) {
  const active=tickets.filter(t=>t.summary.paymentStatus==="VERIFIED" &&
    ["PAID","ACCEPTED","PREPARING"].includes(t.summary.status));
  const duration=t=>Math.max(1,prepDuration(t.lines))*60000;
  const release=t=>Date.parse(t.summary.pickupAt)-Math.max(15*60000,duration(t));
  active.sort((a,b)=>(release(a)||Date.parse(a.summary.createdAt))-
    (release(b)||Date.parse(b.summary.createdAt)) || a.summary.id.localeCompare(b.summary.id));
  const result=new Map();
  let cursor=now,ahead=0;
  const set=(t,ready,ordersAhead)=>result.set(t.summary.id,{
    estimatedReadyAt:new Date(Math.max(ready,Date.parse(t.summary.pickupAt)||0)).toISOString(),
    ordersAhead,calculatedAt:new Date(now).toISOString()});
  for(const t of active.filter(t=>t.summary.status==="PREPARING")){
    const started=Math.min(Date.parse(t.history.find(h=>h.status==="PREPARING")?.at)||now,now);
    const cooked=started+duration(t);
    set(t,cooked,0);cursor=Math.max(cursor,cooked,now+60000);ahead++;
  }
  for(const t of active.filter(t=>t.summary.status!=="PREPARING")){
    const cooked=Math.max(cursor,release(t)||now)+duration(t);
    set(t,cooked,ahead++);cursor=cooked;
  }
  return result;
}
