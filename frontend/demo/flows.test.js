import {test,beforeEach} from "node:test";
import assert from "node:assert/strict";
import {request as call} from "./api.js";
import {openCheckout} from "./checkout.js";
beforeEach(()=>{
  globalThis.localStorage = Object.create({
    getItem(k){return this[k]??null},
    setItem(k,v){this[k]=String(v)},
    removeItem(k){delete this[k]}
  });
});
const post=(p,t,b)=>call(p,t,"POST",b);
const add=t=>post("cart/items",t,{itemId:1});
async function order(t){
  await add(t);
  const {reviewId}=await call("orders/review",t);
  const body={reviewId,requestId:crypto.randomUUID()};
  const ticket=await post("orders",t,body);
  assert.equal((await post("orders",t,body)).summary.id,ticket.summary.id);
  assert.equal((await call("cart",t)).count,0);
  return ticket.summary.id;
}
test("registered customer → cash confirmation → kitchen → single pickup → receipt",async()=>{
  const t=crypto.randomUUID(),id=await order(t),path="orders/"+id;
  await assert.rejects(call(path,"STUDENT"),{status:404});
  await post("payments/"+id+"/counter",t,{method:"CASH"});
  await assert.rejects(openCheckout(id,t),{status:409});
  const [payment]=await call("counter","STAFF");
  const {code}=await post("counter/"+payment.id+"/issue","STAFF",{cashReceived:true});
  const confirm="payments/"+payment.id+"/confirm-cash";
  await assert.rejects(post(confirm,t,{code:"bad"}),{status:400});
  await post(confirm,t,{code});
  await assert.rejects(post(confirm,t,{code}),{status:409});
  const queue=await call("kitchen","STAFF");
  assert.ok(queue.some(x=>x.id===id));
  await assert.rejects(call("kitchen/board",t),{status:403});
  let board=await call("kitchen/board","STAFF");
  assert.deepEqual(board.tokens.find(x=>x.token===id.slice(0,8)),{token:id.slice(0,8),status:"PAID"});
  for(const expected of ["PAID","ACCEPTED","PREPARING"])
    await post("kitchen/"+id+"/advance","STAFF",{expected});
  board=await call("kitchen/board","STAFF");
  assert.deepEqual(board.tokens.find(x=>x.token===id.slice(0,8)),{token:id.slice(0,8),status:"READY"});
  const pass=await post(path+"/pickup",t);
  assert.equal((await post("kitchen/pickup/check","STAFF",pass)).id,id);
  await post("kitchen/pickup/collect","STAFF",pass);
  await assert.rejects(post("kitchen/pickup/collect","STAFF",pass),{status:409});
  assert.equal((await call(path,t)).summary.status,"COLLECTED");
  assert.ok(!(await call("kitchen/board","STAFF")).tokens.some(x=>x.token===id.slice(0,8)));
  assert.equal((await call(path+"/receipt",t)).summary.method,"CASH");
});
test("UPI approval, staff cancellation, refund proof and account isolation",async()=>{
  const t=crypto.randomUUID(),id=await order(t),other=await order("STUDENT");
  await post("payments/"+id+"/counter",t,{method:"UPI",reference:"123456789012"});
  const [p]=await call("counter","STAFF");
  const review="counter/"+p.id+"/review";
  await assert.rejects(post(review,"STAFF",{approved:true}),{status:400});
  await post(review,"STAFF",{approved:true,creditMatched:true});
  await assert.rejects(post("orders/"+id+"/cancel",t),{status:409});
  await assert.rejects(post("orders/"+id+"/refund",t),{status:409});
  await post("kitchen/"+id+"/cancel","STAFF");
  await assert.rejects(post("orders/"+id+"/refund","STUDENT"),{status:404});
  await post("orders/"+id+"/refund",t);
  const stamp=(await call("orders/"+id+"/care",t)).refund.requestedAt;
  assert.ok(stamp);
  await post("orders/"+id+"/refund",t);
  assert.equal((await call("orders/"+id+"/care",t)).refund.requestedAt,stamp);
  assert.equal((await call("orders/"+id,t)).summary.paymentStatus,"VERIFIED");
  const [refund]=await call("kitchen/refunds","STAFF");
  assert.equal(refund.method,"UPI");
  const path="kitchen/refunds/"+refund.id;
  await assert.rejects(post(path,"STAFF",{returned:true,reference:"123456789012"}),{status:409});
  await post(path,"STAFF",{returned:true,reference:"123456789013"});
  assert.equal((await call("orders/"+id,t)).summary.paymentStatus,"REFUNDED");
  assert.equal((await call("orders/"+other,"STUDENT")).summary.status,"AWAITING_PAYMENT");
});
test("admin price updates invalidate stale checkout and cart changes",async()=>{
  const t="STUDENT",cart=await add(t),item=await call("items/1","ADMIN");
  const {reviewId}=await call("orders/review",t);
  const update={name:item.name,categoryId:item.categoryId,price:item.price+1};
  await call("admin/items/1","ADMIN","PUT",update,item.version);
  await assert.rejects(call("admin/items/1","ADMIN","PUT",update,item.version),{status:412});
  await assert.rejects(post("orders",t,{reviewId,requestId:crypto.randomUUID()}),{status:412});
  const adjust=body=>call("cart/items/1",t,"PUT",body,cart.version);
  await assert.rejects(adjust({quantity:1,acceptedPrice:item.price}),{status:412});
  for(const quantity of [0,-1,21,1.5]) await assert.rejects(adjust({quantity}),{status:409});
  assert.equal((await adjust({quantity:2,acceptedPrice:update.price})).ready,true);
});
test("pause blocks checkout without clearing cart",async()=>{
  await add("STUDENT");
  const {reviewId}=await call("orders/review","STUDENT");
  await call("kitchen/service","STAFF","PUT",{revision:0,accepting:false});
  await assert.rejects(post("orders","STUDENT",{reviewId,requestId:crypto.randomUUID()}),{status:422});
  assert.equal((await call("cart","STUDENT")).count,1);
});
test("expired pickup pass cannot collect a ready order",async t=>{
 const token=crypto.randomUUID(), id=await order(token);
 await openCheckout(id,token);
 for(const expected of ["PAID","ACCEPTED","PREPARING"])
   await post("kitchen/"+id+"/advance","STAFF",{expected});
 const pass=await post("orders/"+id+"/pickup",token);
 t.mock.method(Date,"now",()=>Date.parse(pass.expiresAt));
 await assert.rejects(post("kitchen/pickup/collect","STAFF",pass),{status:410});
 assert.equal((await call("orders/"+id,token)).summary.status,"READY");
});
test("registration cannot create staff or admin roles",async()=>{
  for (const role of ["STAFF","ADMIN"])
    await assert.rejects(post("register",null,{email:"demo@example.invalid",role,password:"test-only-sample"}),/customer account type/);
});
test("invalid UPI reference and duplicate payment do not enter the queue",async()=>{
  const token=crypto.randomUUID(), id=await order(token);
  const path="payments/"+id+"/counter";
  await assert.rejects(post(path,token,{method:"UPI",reference:"123"}),{status:400});
  await post(path,token,{method:"CASH"});
  await assert.rejects(post(path,token,{method:"CASH"}),{status:409});
  assert.equal((await call("kitchen","STAFF")).some(t=>t.id===id),false);
});
test("feedback is private, editable and visible to the admin",async()=>{
  const path="orders/feedback";
  await assert.rejects(call(path,"STUDENT","PUT",{message:" "}));
  await call(path,"STUDENT","PUT",{message:"Great tea"});
  assert.deepEqual(await call(path,"other"),[]);
  await call(path,"STUDENT","PUT",{message:"More chai please"});
  assert.equal((await call(path,"STUDENT"))[0].message,"More chai please");
  await assert.rejects(call("admin/feedback","STUDENT"));
  const inbox=await call("admin/feedback","ADMIN");
  assert.equal(inbox.length,1);assert.equal(inbox[0].message,"More chai please");
});
test("only admin can replace or remove the cover and edits preserve it",async()=>{
 const [dish]=await call("items","ADMIN");
 const path="admin/items/"+dish.id;
 const photo="data:image/jpeg;base64,fixture";
 await assert.rejects(call(path,"STUDENT","PUT",{...dish,photo},0));
 await call(path,"ADMIN","PUT",{...dish,photo},0);
 assert.equal((await call("items/"+dish.id,"STUDENT")).photo,photo);
 await call(path,"ADMIN","PUT",{...dish,photo:""},1);
 assert.equal((await call("items/"+dish.id,"STUDENT")).photo,"");
});

import {estimate} from "../src/prep.js";
test("admin prep edits apply to new orders only", async () => {
  const t = crypto.randomUUID();
  const edit = async prepMinutes => {
    const dish = await call("items/1","ADMIN");
    await call("admin/items/1","ADMIN","PUT",{...dish,prepMinutes},dish.version);
  };
  await edit(17);
  const id = await order(t);
  await edit(9);
  assert.equal((await call("orders/"+id,t)).lines[0].prepMinutes,17);
  assert.equal((await call("orders/"+await order(t),t)).lines[0].prepMinutes,9);
});
test("prep follows kitchen timestamps, scheduled pickup and manual readiness", () => {
  const start = Date.parse("2026-12-28T08:00:00Z");
  const time = n => new Date(start + n*60000).toISOString();
  const ticket = {summary:{status:"PAID",createdAt:time(-5)},lines:[{prepMinutes:4},{prepMinutes:10}],
    history:[{status:"PAID",at:time(0)}]};
  assert.equal(estimate(ticket,start).due,Date.parse(time(10)));
  ticket.summary.status="PREPARING";
  ticket.history.push({status:"PREPARING",at:time(3)});
  assert.equal(estimate(ticket,Date.parse(time(8))).percent,50);
  assert.equal(estimate(ticket,Date.parse(time(15))).percent,99);
  ticket.summary.pickupAt=time(30);
  assert.equal(estimate(ticket,start).left,30);
  ticket.summary.status="READY";
  assert.equal(estimate(ticket,Date.parse(time(9))).percent,100);
});
test("verified dish reviews, independent reports, moderation and one-time penalty",async()=>{
  const t=crypto.randomUUID(),id=await order(t),path="orders/"+id,write=path+"/reviews/1";
  const comment={message:"Can be fresher"};
  await assert.rejects(post(write,t,comment));
  await openCheckout(id,t);
  for(const expected of ["PAID","ACCEPTED","PREPARING"])await post("kitchen/"+id+"/advance","STAFF",{expected});
  await post("kitchen/pickup/collect","STAFF",await post(path+"/pickup",t));
  for(const message of ["   ","x".repeat(401)])await assert.rejects(post(write,t,{message}),{status:400});
  await post(write,t,comment);
  await assert.rejects(post(write,t,comment));
  const list="orders/dishes/1/reviews", [r]=await call(list,"A");
  assert.equal(r.message,comment.message);
  const report="orders/reviews/"+r.id+"/report", reason={reason:"SPAM"};
  await assert.rejects(post(report,t,reason));
  await post(report,"A",reason);
  await assert.rejects(post(report,"A",reason));
  await post(report,"B",reason);
  assert.equal((await call(list,t)).length,1);
  await post(report,"C",reason);
  assert.equal((await call(list,t)).length,0);
  assert.equal((await call("admin/reviews","ADMIN"))[0].spam,3);
  const decide="admin/reviews/"+r.id;
  for(const amount of [0,-1,501,2.5])await assert.rejects(post(decide,"ADMIN",{remove:true,amount}),{status:400});
  await post(decide,"ADMIN",{remove:true,amount:13});
  await add(t);
  const review=await call("orders/review",t),body={requestId:crypto.randomUUID(),reviewId:review.reviewId};
  await assert.rejects(post("orders",t,body));
  const next=await post("orders",t,{...body,acceptedPenalty:13});
  assert.equal(next.summary.total,review.cart.subtotal+13);
  assert.equal((await call("orders/review",t)).penalty.pendingOrder,next.summary.id);
  await openCheckout(next.summary.id,t);
  assert.equal((await call("orders/review",t)).penalty,null);
});
test("rush capacity blocks immediate orders but preserves later slots and carts",async()=>{
  for(const capacity of [0,501,2.3])await assert.rejects(call("kitchen/service","STAFF","PUT",{revision:0,accepting:true,capacity}));
  await call("kitchen/service","STAFF","PUT",{revision:0,accepting:true,capacity:1});
  await order("A");
  await add("B");
  const {reviewId}=await call("orders/review","B");
  const body={reviewId,requestId:crypto.randomUUID()};
  await assert.rejects(post("orders","B",body),{status:422});
  const slot=(await call("orders/service","B")).slots[0];
  await post("orders","B",{...body,pickupAt:slot});
  assert.ok(!(await call("orders/service","B")).slots.includes(slot));
});
