import test from "node:test";
import assert from "node:assert/strict";
import {period,cell,csv,summarize,istDay} from "../src/sales.js";
import {demoReport} from "../demo/sales.js";
const first="2026-12-01", second="2026-12-02";
const ticket={
  summary:{id:"one",total:45,createdAt:"2026-11-30T18:30Z",status:"CANCELLED",paymentStatus:"REFUNDED"},
  lines:[{name:'Wrap, "hot"',unitPrice:27.5,quantity:2}],
  history:[{status:"PAID",at:"2026-12-01T18:29:59.999Z"}],
  refund:{method:"CASH",updatedAt:"2026-12-01T18:30Z",status:"PROCESSED",paise:4500}
};
function report(from,to,orders=[ticket],token="ADMIN") {
  const storage={"demo-orders-A":JSON.stringify(orders),getItem(k){return this[k]}};
  return summarize(demoReport(token,new URLSearchParams({from,to}),storage),{from,to});
}
test("admin only and bounded calendar dates",()=>{
  for(const role of ["STAFF","STUDENT","CUSTOMER","TEACHER"])
    assert.throws(()=>report(first,second,[],role),{status:403});
  for(const range of [[second,first],[first,"2027-01-01"],["2026-02-29",first],["",second]])
    assert.throws(()=>period(...range));
  assert.equal(period(first,"2026-12-31").from,first);
  assert.equal(istDay("2026-11-30T18:30Z"),first);
});
test("post-coupon sale and later refund reconcile in IST and CSV",()=>{
  const a=report(first,first), b=report(second,second), all=report(first,second);
  assert.equal(a.orders,1);
  assert.equal(a.total.net,4500);
  assert.equal(b.orders,0);
  assert.equal(b.total.net,-4500);
  assert.equal(all.total.net,0);
  assert.deepEqual(all.days.map(r=>r.net),[4500,-4500]);
  assert.equal(all.total.payments,1);
  assert.equal(all.total.refunds,1);
  assert.equal(all.dishes[0].value,5500);
  assert.equal(all.dishes[0].quantity,2);
  assert.ok(csv(b).includes('"0","45","-45"'));
  assert.ok(csv(all).includes('"Wrap, ""hot"""'));
});
test("unpaid orders and due refunds affect counts and queues only",()=>{
  const unpaid={summary:{...ticket.summary,paymentStatus:"PENDING"}};
  const due={...ticket,refund:{...ticket.refund,status:"DUE"}};
  const other={...ticket,summary:{...ticket.summary,id:"two",method:"UPI",paymentStatus:"VERIFIED",status:"READY"},refund:null};
  const r=report(first,second,[unpaid,due,other]);
  assert.equal(r.orders,3);
  assert.equal(r.total.gross,9000);
  assert.equal(r.total.returned,0);
  assert.equal(r.methods.length,2);
  assert.equal(r.methods.reduce((n,m)=>n+m.net,0),r.total.net);
  assert.deepEqual(r.queue.map(x=>x.kind),["Refund","Kitchen"]);
  assert.equal(report(first,second,[]).total.net,0);
});
test("CSV quotes delimiters and neutralizes spreadsheet formulas",()=>{
  assert.equal(cell('A,"B"\nC'),'"A,""B""\nC"');
  for(const value of ["=1+2","  @test","+1","-1","\t=1","\rX","\n2","＝1"])
    assert.equal(cell(value)[1],"'");
  assert.equal(cell(-20),'"-20"');
});
