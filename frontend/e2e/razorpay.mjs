// Run against a local Vite dev server. All API and payment calls are fixtures.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { createServer } from "vite";
const server = await createServer({server:{host:"127.0.0.1",port:5188,strictPort:true}});
await server.listen();
const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH});
try {
  for (const scenario of ["success", "decline", "dismiss", "changed", "off", "wrongKey"]) {
    const page = await browser.newPage({viewport:{width:390,height:844}});
    page.setDefaultTimeout(6000);
    const errors = [], calls = [];
    page.on("pageerror", e=>errors.push(e.message));
    page.on("dialog", d=>scenario==="decline" ? d.dismiss() : d.accept());
    const cart = {ready:true,subtotal:55,lines:[{id:1,quantity:1,name:"Lunch",unitPrice:55,amount:55}]};
    const summary = {id:"ticket",createdAt:new Date().toISOString(),status:"AWAITING_PAYMENT",paymentStatus:"PENDING",
      total:scenario==="changed"?56:55};
    await page.route("**/*", async route=>{
      const url=new URL(route.request().url());
      if(url.hostname!=="127.0.0.1") return route.abort();
      if(url.pathname==="/fixture") return route.fulfill({contentType:"text/html",body:'<main></main>'});
      if(!url.pathname.startsWith("/api/")) return route.continue();
      const path=url.pathname.slice(5);
      calls.push(path);
      let json={};
      if(path==="gateway") json={mode:scenario==="off"?"off":"live"};
      if(path==="orders/review") json={cart,reviewId:"review"};
      if(path==="orders/service") json={accepting:true,slots:[]};
      if(path==="orders" || path==="orders/ticket") json={summary,history:[],lines:cart.lines};
      if(path.endsWith("/counter")) json=summary.method ? [{method:summary.method,status:"PENDING"}] : [];
      if(path.endsWith("/check")) {
        Object.assign(summary,{status:"PAID",paymentStatus:"VERIFIED"});
        json={result:"VERIFIED"};
      }
      if(path.endsWith("/checkout")){
        summary.method="RAZORPAY";
        json={amount:5500,currency:"INR",providerOrder:"order_fixture",
          key:scenario==="wrongKey"?"rzp_test_fixture":"rzp_live_fixture"};
      }
      if(path.endsWith("/verify")){
        assert.equal(route.request().postDataJSON().payment,"pay_fixture");
        Object.assign(summary,{status:"PAID",paymentStatus:"VERIFIED"});
        return route.fulfill({status:204});
      }
      return route.fulfill({json});
    });
    if(scenario==="dismiss") await page.clock.install();
    await page.goto("http://127.0.0.1:5188/fixture");
    await page.evaluate(async ({cart,scenario})=>{
      const {default:React}=await import("/node_modules/.vite/deps/react.js");
      const {createRoot}=(await import("/node_modules/.vite/deps/react-dom_client.js")).default;
      const {Orders}=await import("/src/Orders.jsx");
      window.Razorpay=class {
        constructor(options){this.options=options}
        open(){
          if(scenario==="dismiss") return this.options.modal.ondismiss();
          this.options.handler({razorpay_order_id:"order_fixture",razorpay_payment_id:"pay_fixture",
            razorpay_signature:"a".repeat(64)});
        }
      };
      createRoot(document.querySelector("main")).render(React.createElement(Orders,
        {review:true,state:{token:"fixture",cart,refresh:async()=>{}}}));
    },{cart,scenario});
    await page.getByRole("button",{name:"Review order"}).click();
    const direct=page.getByRole("button",{name:/Place & pay with Razorpay/});
    if(scenario==="off"){
      await page.getByText(/Place order ·/).click();
      await page.getByText(/Choose UPI or pay cash at the counter/).waitFor();
    } else {
      await direct.click();
      await page.getByText({success:/^PAID$/,decline:/Pay with Razorpay ·/,dismiss:/Checkout closed/,
        changed:/Total changed/,wrongKey:/Payment unconfirmed/}[scenario]).first().waitFor();
    }
    if(scenario==="dismiss"){
      await page.getByText(/Resume Razorpay/).waitFor();
      assert.equal(await page.getByText("Pay at counter").count(),0);
      // Finish the lookup before advancing to the next order poll.
      const lookup = page.waitForResponse("**/payments/ticket/check");
      await page.clock.fastForward(126000);
      await (await lookup).finished();
      for (let i=0; i<2; i++) {
        const refresh = page.waitForResponse("**/orders/ticket");
        await page.clock.fastForward(9000);
        await (await refresh).finished();
      }
      await page.getByText(/^PAID$/).first().waitFor();
      assert.equal(calls.filter(p=>p.endsWith("/check")).length,1);
    }
    assert.equal(calls.filter(p=>p==="orders").length,1);
    assert.equal(calls.filter(p=>p.endsWith("/checkout")).length,["success","dismiss","wrongKey"].includes(scenario)?1:0);
    assert.equal(calls.filter(p=>p.endsWith("/verify")).length,scenario==="success"?1:0);
    assert.deepEqual(errors,[]);
    console.log("Passed",scenario);
    await page.close();
  }
} finally {await browser.close();await server.close()}
