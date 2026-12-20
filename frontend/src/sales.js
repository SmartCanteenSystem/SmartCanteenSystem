const dayMs = 86400000;
export const istDay = (time = Date.now()) =>
  new Date(new Date(time).getTime() + 19800000).toISOString().slice(0, 10);
export const shift = (day, n) => new Date(Date.parse(day) + n * dayMs).toISOString().slice(0, 10);
export function period(from, to) {
  const valid = d => /^\d{4}-\d\d-\d\d$/.test(d) && Number.isFinite(Date.parse(d)) && shift(d,0) === d;
  if (!valid(from) || !valid(to) || from < "2000-01-01" || to > "2100-12-31" || from > to || to > shift(from,30))
    throw Error("Choose 1–31 consecutive days between 2000 and 2100.");
  return {from,to};
}
const blank = label => ({label, payments:0, refunds:0, gross:0, returned:0, net:0});
export function summarize({orders,events,dishes,queue}, {from,to}) {
  period(from,to);
  const days = new Map(), methods = new Map(), total = blank("Total");
  for(let date=from;date<=to;date=shift(date,1)) days.set(date,blank(date));
  for(const e of events) {
    if(!methods.has(e.method)) methods.set(e.method,blank(e.method));
    for(const row of [days.get(e.day),methods.get(e.method),total]) {
      for(const key of ["payments","refunds","gross","returned"]) row[key]+=e[key];
      row.net=row.gross-row.returned;
    }
  }
  return {from,to,orders,total,days:[...days.values()],methods:[...methods.values()],dishes,queue};
}
export function cell(value) {
  let text=String(value);
  if(typeof value==="string" && /^(?:[\t\r\n]|[\s\u0000-\u001f]*[=+@\-＝＋＠－])/.test(text)) text="'"+text;
  return '"'+text.replaceAll('"','""')+'"';
}
export function csv(report) {
  const {from,to,total,days,methods,dishes,orders}=report;
  const rows=[["From IST","To IST","Group","Label","Orders placed","Payments","Refunds","Gross INR","Returned INR","Net INR","Units","Line INR"]];
  function add(kind,r,count="") {
    rows.push([from,to,kind,r.label,count,r.payments,r.refunds,r.gross/100,r.returned/100,r.net/100,"",""]);
  }
  add("Period",total,orders);
  days.forEach(r=>add("Day",r));
  methods.forEach(r=>add("Method",r));
  dishes.forEach(r=>rows.push([from,to,"Dish",r.name,"","","","","","",r.quantity,r.value/100]));
  return rows.map(row=>row.map(cell).join(",")).join("\r\n")+"\r\n";
}
