import {chromium,firefox} from "playwright";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";

const host="http://127.0.0.1:8080";
const button=(p,name)=>p.getByRole("button",{name,exact:true});
async function activate(p,name) {
  const b=button(p,name);
  await b.waitFor();
  await b.press("Enter");
}
async function tabTo(page,control) {
  await control.waitFor();
  for(let i=0;i<36;i++){
    await page.keyboard.press("Tab");
    if(await control.evaluate(el=>document.activeElement===el)){
      assert.ok(await control.evaluate(el=>el.matches(":focus-visible") && getComputedStyle(el).outlineStyle!=="none"));
      return;
    }
  }
  throw Error("Control unreachable by Tab: "+control);
}
async function fit(locator) {
  await locator.waitFor();
  const dimensions=await locator.evaluate(el=>[el.scrollWidth,el.clientWidth]);
  assert.ok(dimensions[0]<=dimensions[1]+2,"Horizontal overflow: "+locator+" "+dimensions);
}
async function login(page,email,password,register=false) {
  if(register) await activate(page,"New here? Create account");
  if(register){
    await page.getByLabel("Full name").fill("Release Customer");
    await page.locator('input[name="mobile"]').fill("9000000000");
  }
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password",{exact:true}).fill(password);
  await page.getByLabel("Password",{exact:true}).press("Enter");
  if(register){
    await page.getByRole("heading",{name:"Account created"}).waitFor();
    await activate(page,"Back to sign in");
    await login(page,email,password);
  }
}
for(const engine of [chromium,firefox]){
  const browser=await engine.launch();
  try {
    console.log("Checking packaged JAR on "+engine.name()+" "+browser.version());
    const page=async()=>{
      const p=await browser.newPage({viewport:{width:360,height:740},reducedMotion:"reduce"});
      p.setDefaultTimeout(18000);
      await p.goto(host+"/");
      return p;
    };
    const p=await page(), email=randomUUID()+"@example.test", pass=randomUUID();
    const dish="Nashik Misal Pav";
    const item=p.locator("article").filter({hasText:dish});
    const panel=p.locator(".order-panel[open]");
    const cart=p.locator(".cart-panel[open]");
    const reload=async()=>{
      await p.reload();

      await item.waitFor();
    };
    await login(p,email,pass,true);
    await item.waitFor();
    const hash=await item.getByRole("link").getAttribute("href");
    await p.goto(host+"/"+hash);
    await reload();
    await p.locator(".dish-popup[open]").getByText(dish,{exact:true}).waitFor();
    await p.keyboard.press("Escape");
    await p.locator(".dish-popup[open]").waitFor({state:"hidden"});
    assert.ok(await p.locator(".brand img").evaluate(el=>el.naturalWidth>0));
    await activate(item,"Add to cart");
    await activate(p,"Cart (1)");
    const plus=button(cart,"Increase "+dish);
    await tabTo(p,plus);
    await p.keyboard.press("Enter");
    await cart.getByText("₹110",{exact:true}).first().waitFor();
    await activate(cart,"Decrease "+dish);
    await cart.getByText("₹55",{exact:true}).first().waitFor();
    await tabTo(p,button(cart,"Review order"));
    await p.keyboard.press("Enter");
    const place=button(panel,"Place order · ₹55");
    await place.waitFor();
    await reload();
    await activate(p,"Resume checkout");
    await activate(cart,"Review order");
    await tabTo(p,place);
    await p.keyboard.press("Enter");
    await panel.getByText("Awaiting payment",{exact:true}).waitFor();
    const id=await panel.locator(".break-all").innerText();
    await activate(panel,"Pay at counter");
    await panel.getByLabel("Counter code").waitFor();
    await reload();
    await activate(p,"Resume order");
    await panel.getByText(id,{exact:true}).waitFor();
    const input=panel.getByLabel("Counter code");
    await input.waitFor();
    await fit(panel);
    await input.fill("1");
    await input.press("Enter");
    assert.ok(await input.evaluate(el=>!el.validity.valid));
    const staff=await page();
    await login(staff,process.env.STAFF_EMAIL,process.env.STAFF_PASSWORD);
    await staff.locator(".counter summary").first().press("Enter");
    await activate(staff,"Refresh payments");
    const receipt=staff.getByLabel("I received the full cash amount.");
    await receipt.press("Space");
    await tabTo(staff,button(staff,"Issue cash code"));
    await staff.keyboard.press("Enter");
    const code=await staff.locator(".otp").innerText();
    await input.fill(code);
    await input.press("Enter");
    await panel.getByText("PAID",{exact:true}).first().waitFor();
    await activate(staff,"Refresh queue");
    const filter=staff.getByLabel("Find order");
    await filter.fill(id.slice(0,8));
    const ticket=staff.locator("article").filter({has:staff.getByRole("heading",{name:"#"+id.slice(0,8),exact:true})});
    for(const action of ["Accept order","Start preparing","Mark ready"]){
      await filter.focus();
      await tabTo(staff,button(ticket,action));
      await staff.keyboard.press("Enter");
    }
    await staff.getByText(/is ready for pickup/).waitFor();
    await reload();
    await activate(p,"Resume order");
    await activate(panel,"Show pickup QR");
    await panel.locator(".copy-code").waitFor();
    await reload();
    await activate(p,"Resume order");
    await button(panel,"Show pickup QR").waitFor();
    assert.equal(await panel.locator(".copy-code").count(),0);
    await activate(panel,"Show pickup QR");
    const pickup=await panel.locator(".copy-code code").innerText();
    await staff.locator(".scanner summary").press("Enter");
    await staff.getByLabel("Pickup code",{exact:true}).fill(pickup);
    await activate(staff,"Check pass");
    await activate(staff,"Confirm collection");
    await staff.locator(".scanner [role=status]").waitFor();
    await panel.getByText("COLLECTED",{exact:true}).first().waitFor();
    await activate(panel,"View receipt");
    await fit(p.locator(".bill-dialog[open]"));
    await fit(staff.locator("body"));
    const admin=await page();
    await login(admin,process.env.ADMIN_EMAIL,process.env.ADMIN_PASSWORD);
    const sales=admin.locator(".sales-panel").first();
    await button(sales,"Export CSV").waitFor();
    await fit(sales);
    await fit(sales.locator("form"));
    await fit(sales.locator(".sales-metrics"));
    await sales.locator(".sales-scroll").press("ArrowRight");
    await activate(sales,"Methods");
    await sales.getByText("CASH",{exact:true}).waitFor();
    await activate(sales,"Dishes");
    const [csv]=await Promise.all([admin.waitForEvent("download"),activate(sales,"Export CSV")]);
    assert.ok(csv.suggestedFilename().endsWith(".csv"));
    console.log(engine.name()+" passed: direct link, keyboard cart, cash, staff queue, pickup recovery, receipt and admin export");
  } finally {await browser.close()}
}
