import test from "node:test";
import assert from "node:assert/strict";
import { orderPercentages, badgeFor } from "./shares.js";
const now=Date.parse("2026-12-20T00:00:00Z");
function ticket(lines, changes={}) {
  return {summary:{createdAt:new Date(now).toISOString(),paymentStatus:"VERIFIED",status:"PAID",...changes},lines};
}
test("IST day, distinct orders, exclusions and legacy names",()=>{
  const a=[{itemId:1,quantity:8},{itemId:1},{name:"Tea"}];
  assert.deepEqual(orderPercentages([ticket(a),ticket([{itemId:2}],{createdAt:"2026-12-19T18:30:00Z"}),
    ticket(a,{createdAt:"2026-12-19T18:29:59Z"}),ticket(a,{status:"CANCELLED"}),
    ticket(a,{paymentStatus:"PENDING"}),ticket(a,{createdAt:"2026-12-21T00:00:00Z"})],
    [{id:2,name:"Tea"}],now),{1:50,2:100});
  assert.deepEqual(orderPercentages([],[],now),{});
});
test("manual picks never imply order volume",()=>{
  assert.equal(badgeFor({minimum:30},29),"");
  assert.equal(badgeFor({minimum:30},30),"Trending");
  assert.equal(badgeFor({mode:"feature"},0),"Kitchen pick");
  assert.equal(badgeFor({mode:"hide"},90),"");
});
