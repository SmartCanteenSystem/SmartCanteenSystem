import test from "node:test";
import assert from "node:assert/strict";
import {openCheckout} from "../src/checkout.js";

const order={key:"rzp_test_fixture",providerOrder:"order_123",amount:5500,currency:"INR"};
const response={razorpay_order_id:"order_123",razorpay_payment_id:"pay_123",razorpay_signature:"a".repeat(64)};

function setup(t, details=order, result=response) {
  const calls=[];
  const original=globalThis.fetch;
  const originalWindow=globalThis.window;
  t.after(()=>{globalThis.fetch=original;globalThis.window=originalWindow});
  globalThis.fetch=async(path,options)=>{
    calls.push({path,options});
    if(path.endsWith("/checkout")) return Response.json(details);
    return new Response(null,{status:204});
  };
  globalThis.window={Razorpay:class {
    constructor(options){this.options=options}
    open(){
      calls.push(this.options);
      if(result) this.options.handler(result);
      this.options.modal.ondismiss();
    }
  }};
  return calls;
}

for(const mode of ["test","live"]) {
  test(mode+" checkout passes the stored order to the SDK and submits proof once",async t=>{
    const calls=setup(t,{...order,key:"rzp_"+mode+"_fixture"});
    assert.equal(await openCheckout("ticket","fixture",()=>calls.push("hide"),mode,5500),"submitted");
    assert.equal(calls[0].path,"/api/payments/ticket/checkout");
    assert.equal(calls[0].options.body,undefined);
    assert.equal(calls[1],"hide");
    assert.equal(calls[2].order_id,order.providerOrder);
    assert.equal(calls[2].amount,5500);
    assert.equal(calls[3].path,"/api/payments/ticket/verify");
    assert.deepEqual(JSON.parse(calls[3].options.body),{
      providerOrder:order.providerOrder,payment:"pay_123",signature:response.razorpay_signature
    });
    assert.equal(calls.length,4);
  });
}
test("dismissal does not imply payment",async t=>{
  const calls=setup(t,order,null);
  assert.equal(await openCheckout("ticket","fixture",()=>{},"test",5500),"dismissed");
  assert.equal(calls.length,2);
});
test("reject mismatched order in the callback",async t=>{
  const calls=setup(t,order,{...response,razorpay_order_id:"order_other"});
  await assert.rejects(openCheckout("ticket","fixture",()=>{},"test",5500));
  assert.equal(calls.length,2);
});
for(const [field,value] of Object.entries({amount:5501,key:"rzp_live_fixture",currency:"USD",providerOrder:""})){
  test("reject unexpected "+field+" before opening checkout",async t=>{
    const calls=setup(t,{...order,[field]:value});
    await assert.rejects(openCheckout("ticket","fixture",()=>{},"test",5500));
    assert.equal(calls.length,1);
  });
}
