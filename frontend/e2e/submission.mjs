import { chromium } from "playwright";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
const url = "http://127.0.0.1:5173";
const email = randomUUID() + "@example.test";
const password = randomUUID();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
const errors = [];
const click = (page, name) =>
  page.getByRole("button", { name, exact: true }).click();
const card = (page, name) => page.locator("article").filter({ hasText: name });
async function page(mobile = false) {
  const p = await browser.newPage({
    viewport: mobile
      ? { width: 375, height: 800 }
      : { width: 1280, height: 900 },
  });
  p.setDefaultTimeout(10000);
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(url);
  return p;
}
async function signIn(p, user, secret, action = "Sign in") {
  await p.getByLabel("Email").fill(user);
  await p.getByLabel("Password",{exact:true}).fill(secret);
  await click(p, action);
  await card(p, "Nashik Misal Pav").waitFor();
}
const modal = (p) => p.getByRole("dialog");
const confirmDelete = async (p) => {
  p.once("dialog", (dialog) => dialog.accept());
  await click(modal(p), "Delete");
  await modal(p).waitFor({ state: "hidden" });
};
try {
  const student = await page(true);
  await student.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await click(student, "Use dark mode");
  await student.reload();
  await click(student, "Use light mode");
  await click(student, "New here? Create account");
  await student.getByLabel("Full name").fill("Test Customer");
  await student.locator('input[name="mobile"]').fill("9000000000");
  await click(student,"Momo");
  await student.reload();
  assert.equal(await student.getByLabel("Full name").inputValue(),"Test Customer");
  await student.getByLabel("Email").fill(email);
  await student.getByLabel("Password",{exact:true}).fill(password);
  await click(student,"Show password");
  await click(student,"Hide password");
  await click(student,"Create account");
  await student.locator("output").waitFor();
  await click(student,"Back to sign in");
  await signIn(student,email,password);
  assert.equal(await student.locator("article").count(), 40);
  await click(student, "How to use Smart Canteen");
  await student.getByRole("dialog", { name: "Customer guide" }).waitFor();
  await click(student, "Close guide");
  assert.equal(await student.locator(".sales-panel").count(), 0);
  const slider = student.getByLabel("Dish card size");
  assert.equal(await slider.inputValue(), "4");
  await click(student, "Smaller dishes");
  assert.equal(await slider.inputValue(), "3");
  await click(student, "Larger dishes");
  assert.equal(await slider.inputValue(), "4");
  await click(student, "Open cart");
  await click(modal(student), "Close cart");
  await student.keyboard.press("Control+k");
  await student.getByLabel("Search dishes and shortcuts").fill("Misal");
  await student.getByRole("dialog").getByText("Nashik Misal Pav").waitFor();
  await student.keyboard.press("Escape");
  await click(student, "List view");
  assert.equal(
    await student.getByLabel("List view").getAttribute("aria-pressed"),
    "true",
  );
  await click(student, "Grid view");
  await click(student, "Veg only");
  assert.equal(await student.locator("article").count(), 39);
  await student.getByLabel("Budget").selectOption("30");
  assert.ok((await student.locator("article").count()) > 0);
  await student.getByLabel("Sort menu").selectOption("asc");
  const prices = await student.locator(".dish-bottom strong").allInnerTexts();
  const numbers = prices.map((v) => Number(v.slice(1)));
  assert.ok(numbers.every((v) => v <= 30));
  assert.deepEqual(
    numbers,
    [...numbers].sort((a, b) => a - b),
  );
  await click(student, "Clear filters");
  await click(student, "Profile");
  await click(student, "Edit display name");
  await student.getByLabel("Display name on this device").fill("Student demo");
  await click(student, "Save name");
  await student.getByText("Student demo", { exact: true }).waitFor();
  await click(student, "Close account");
  await click(student, "Desserts");
  await card(student, "Brownie Sundae").waitFor();
  assert.equal(await student.locator("article").count(), 4);
  await click(student, "All");
  const misal = card(student, "Nashik Misal Pav");
  assert.equal(await misal.locator("strong").innerText(), "₹55");
  assert.equal(
    await card(student, "Vada Pav").locator("b").innerText(),
    "Sold out",
  );
  assert.equal(
    await student.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    true,
  );
  await click(student, "Next pick");
  await student
    .getByRole("heading", { level: 1, name: "Maharashtrian Thali" })
    .waitFor();
  await click(misal, "Favourite Nashik Misal Pav");
  await click(student, "Favourites");
  assert.equal(await student.locator("article").count(), 1);
  await click(misal, "Favourite Nashik Misal Pav");
  await student.getByText("No favourites yet").waitFor();
  await click(student, "Show all dishes");
  const search = student.getByLabel("Search menu");
  await search.fill("MiSaL");
  await click(student, "Snacks");
  await student
    .getByLabel("Availability", { exact: true })
    .selectOption("true");
  assert.equal(await student.locator("article").count(), 1);
  await misal.getByRole("link").click();
  await modal(student).getByText("Nashik Misal Pav").waitFor();
  await student.goBack();
  await modal(student).waitFor({ state: "hidden" });
  assert.equal(await search.inputValue(), "MiSaL");
  assert.equal(
    await student.getByLabel("Availability", { exact: true }).inputValue(),
    "true",
  );
  await student.getByLabel("Availability", { exact: true }).selectOption("");
  console.log("Customer signup, menu display, filters and navigation passed");
  await click(misal, "Add to cart");
  await click(misal, "Add one Nashik Misal Pav");
  await student.getByRole("button", { name: "Cart (2)" }).waitFor();
  await click(misal, "Remove one Nashik Misal Pav");
  await click(student, "Cart (1)");
  await click(modal(student), "Increase Nashik Misal Pav");
  await modal(student).getByText("₹110", { exact: true }).first().waitFor();
  await click(modal(student), "Close cart");
  const admin = await page();
  await signIn(admin, process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);
  const entry = card(admin, "Nashik Misal Pav");
  await click(entry, "Mark sold out");
  await entry.getByText("Sold out", { exact: true }).waitFor();
  await click(student, "↻ Refresh");
  await misal.getByText("Sold out", { exact: true }).waitFor();
  await click(student, "Cart (2)");
  await modal(student).getByText("Unavailable", { exact: true }).waitFor();
  await click(modal(student), "Close cart");
  await click(entry, "Make available");
  await entry.getByText("Available", { exact: true }).waitFor();
  await click(admin, "+ Add category");
  const name = modal(admin).getByLabel("Name", { exact: true });
  await name.fill("Snacks");
  await click(admin, "Save");
  await modal(admin).getByRole("alert").waitFor();
  assert.equal(await name.inputValue(), "Snacks");
  const category = "Specials " + randomUUID().slice(0, 6);
  await name.fill(category);
  await click(admin, "Save");
  await modal(admin).waitFor({ state: "hidden" });
  await click(admin, "+ Add item");
  await name.fill("Test lime soda");
  await modal(admin).getByLabel("Category").selectOption({ label: category });
  await modal(admin).getByLabel("Price in rupees").fill("23.50");
  await click(admin, "Save");
  await modal(admin).waitFor({ state: "hidden" });
  const soda = card(admin, "Test lime soda");
  await click(soda, "Edit");
  await modal(admin).getByLabel("Price in rupees").fill("24.50");
  await click(admin, "Save");
  await soda.getByText("₹24.50").waitFor();
  await click(student, "All");
  await search.fill("lime soda");
  await click(student, "↻ Refresh");
  const link = card(student, "Test lime soda").getByRole("link");
  await link.waitFor();
  const oldLink = await link.getAttribute("href");
  await click(soda, "Edit");
  await confirmDelete(admin);
  await click(admin, "Edit " + category);
  await confirmDelete(admin);
  await student.goto(url + "/" + oldLink);
  await modal(student)
    .getByText("This dish is no longer on the menu")
    .waitFor();
  await click(student, "Back to menu");
  await modal(student).waitFor({ state: "hidden" });
  assert.equal(await search.inputValue(), "lime soda");
  console.log(
    "Admin validation, writes, customer refresh and removed item recovery passed",
  );
  await student.route(
    "**/api/items",
    (route) => route.fulfill({ status: 401 }),
    { times: 1 },
  );
  await click(student, "↻ Refresh");
  await student.getByText("Session expired. Sign in again.").waitFor();
  assert.equal(await student.locator("article").count(), 0);
  await signIn(student, email, password);
  assert.equal(await student.getByText("+ Add item").count(), 0);
  await click(student, "Cart (2)");
  await click(modal(student), "Decrease Nashik Misal Pav");
  await modal(student).getByText("₹55", { exact: true }).first().waitFor();
  await click(modal(student), "Remove");
  await modal(student).getByText("Your cart is empty.").waitFor();
  await click(modal(student), "Close cart");
  console.log("Cart persistence, availability, subtotal and removal passed");
  await click(misal, "Add to cart");
  await click(student, "Cart (1)");
  await click(student, "Review order");
  await student
    .getByLabel("Pickup time", { exact: true })
    .selectOption({ index: 4 });
  await click(student, "Place order · ₹55");
  await student.getByText(/Break pickup ·/).waitFor();
  await student.getByText("Awaiting payment", { exact: true }).waitFor();
  assert.equal(await student.getByRole("button",{name:/Pay with Razorpay/}).count(),0);
  await student.getByText("Choose UPI or pay cash at the counter.",{exact:true}).waitFor();
  assert.equal(await student.getByRole("button",{name:/Razorpay/}).count(),0);
  await click(student, "UPI");
  await student.getByText(/Pay ₹55 using the canteen counter QR/).waitFor();
  const utr = student.getByLabel("12-digit UPI reference (UTR)");
  await utr.fill("123");
  const submit = student.getByRole("button",{name:"Submit for review"});
  assert.ok(await submit.isDisabled());
  await utr.fill("012345678901");
  assert.ok(await submit.isEnabled());
  await click(student, "UPI");
  assert.equal(await student.locator('script[src*="razorpay"]').count(), 0);
  const reference = await student
    .locator("dialog[open] .break-all")
    .innerText();
  assert.match(reference, /^[0-9a-f-]{36}$/);
  await student.reload();
  await card(student, "Nashik Misal Pav").waitFor();
  // Only this browser sees the stand-in SDK. The real server still requires proof.
  const sdk="https://checkout.razorpay.com/v1/checkout.js";
  const start="**/api/payments/"+reference+"/checkout";
  await student.route("**/api/gateway",r=>r.fulfill({json:{mode:"test"}}));
  await student.route(start,r=>r.fulfill({json:{
    key:"rzp_test_fixture",providerOrder:"order_fixture",amount:5500,currency:"INR"
  }}));
  await student.route(sdk,r=>r.fulfill({contentType:"application/javascript",body:
    "window.Razorpay=class {constructor(o){this.o=o} open(){this.o.modal.ondismiss()}}" }));
  await click(student, "Notifications");
  await student
    .locator(".notice")
    .filter({ hasText: reference.slice(0, 8) })
    .click();
  await student.getByText(reference, { exact: true }).waitFor();
  await student.getByText("Total ₹55", { exact: true }).waitFor();
  await click(student,"Pay with Razorpay · Test mode · ₹55");
  await student.getByText(/Test checkout closed/).waitFor();
  await student.getByText("Awaiting payment",{exact:true}).waitFor();
  await student.unroute(sdk);
  await student.unroute(start);
  await student.unroute("**/api/gateway");
  console.log("Simulated Razorpay dismissal preserved pending order");
  await click(modal(student), "Close");
  await click(student, "Cart (0)");
  await modal(student).getByText("Your cart is empty.").waitFor();
  await click(modal(student), "Close cart");
  console.log("Order reference, pending payment and reload passed");
  await click(student, "Profile");
  await click(student, "Sign out");
  await student.getByRole("button", { name: "Sign in", exact: true }).waitFor();
  const staff = await page(true);
  await staff.getByLabel("Email").fill(process.env.STAFF_EMAIL);
  await staff.getByLabel("Password",{exact:true}).fill(process.env.STAFF_PASSWORD);
  await click(staff, "Sign in");
  await click(staff, "Pause orders");
  await staff.getByText("New orders paused").waitFor();
  await click(staff, "Resume orders");
  await staff.getByText("Kitchen open").waitFor();
  await staff.getByText("No orders in this queue.").waitFor();
  assert.equal(await staff.getByText("#" + reference.slice(0, 8)).count(), 0);
  assert.equal(
    await staff.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    true,
  );
  console.log("Private staff login and pending order exclusion passed");
  await signIn(student, email, password);
  await click(student, "My orders");
  await student.getByText("#" + reference.slice(0, 8), { exact: true }).click();
  await click(student, "Pay at counter");
  await student.getByLabel("Counter code").waitFor();
  await staff.locator(".counter summary").first().click();
  await click(staff, "Refresh payments");
  await staff.getByLabel("I received the full cash amount.").check();
  await click(staff, "Issue cash code");
  const code = await staff.locator(".otp").innerText();
  await student.getByLabel("Counter code").fill(code);
  await click(student, "Confirm cash payment");
  await student.getByText("PAID", { exact: true }).first().waitFor();
  await click(staff, "Refresh queue");
  await staff
    .getByRole("heading", { name: "#" + reference.slice(0, 8), exact: true })
    .waitFor();
  console.log("Staff receipt and customer OTP admission passed");
  staff.once("dialog", (dialog) => dialog.accept());
  await click(staff, "Cancel & refund");
  await staff.getByRole("status").filter({ hasText: /Order cancelled\. Refund due — complete the return in Refunds below\./ }).waitFor();
  await staff.locator("summary").filter({ hasText: "Refunds" }).click();
  const refundForm=staff.getByLabel("Cash receipt number").locator("xpath=ancestor::form[1]");
  await refundForm.waitFor();
  assert.ok(await refundForm.evaluate(el=>el.scrollWidth<=el.clientWidth+2),"Refund form overflow");
  await staff.getByLabel("Cash receipt number").fill("RCPT-001");
  await staff.getByLabel("I already returned the full amount.").check();
  await click(staff, "Record refund");
  await staff.getByText("No outstanding refunds.").waitFor();
  const audit = await page(true);
  await signIn(audit, process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);
  assert.equal(await student.locator(".audit-view").count(),0);
  assert.equal(await staff.locator(".audit-view").count(),0);
  const trail=audit.locator(".audit-view");
  await trail.locator("summary").click();
  await trail.getByLabel("Target ID").fill(reference);
  await click(trail,"Search history");
  await trail.locator("li").filter({hasText:"REFUND"}).filter({hasText:"PROCESSED"}).waitFor();
  await trail.locator("li").filter({hasText:"PAYMENT_CASH"}).filter({hasText:"VERIFIED"}).waitFor();
  assert.ok(!(await trail.innerText()).includes("RCPT-001"));
  await trail.locator("summary").click();
  const panel = audit.locator(".sales-panel");
  await panel.getByText(/1 payments · 1 completed refunds/).waitFor();
  assert.deepEqual(await panel.locator(".sales-metrics strong").allTextContents(), ["₹0","₹55","₹55","1"]);
  await click(panel,"Methods");
  await panel.getByText("CASH",{exact:true}).waitFor();
  await click(panel,"Dishes");
  await panel.getByText("Nashik Misal Pav",{exact:true}).waitFor();
  const [csv] = await Promise.all([audit.waitForEvent("download"),click(panel,"Export CSV")]);
  assert.match(csv.suggestedFilename(),/^canteen-sales-\d{4}-\d{2}-\d{2}-to-\d{4}-\d{2}-\d{2}\.csv$/);
  const reportText = await (await import("node:fs/promises")).readFile(await csv.path(),"utf8");
  assert.ok(reportText.includes('"Period","Total","1","1","1","55","55","0"'));
  assert.ok(reportText.includes('"Dish","Nashik Misal Pav"'));
  console.log("Administrator dashboard and exported cash refund totals reconcile");
  await click(modal(student), "Close");
  await click(student, "Profile");
  await click(student, "My refunds");
  await student.getByText("#" + reference.slice(0, 8), { exact: true }).click();
  await student.getByText("Refunded · ₹55").waitFor();
  await click(student, "View receipt");
  const receipt = student.getByRole("dialog", { name: "Digital receipt" });
  await receipt
    .getByText("Net paid")
    .locator("..")
    .getByText("₹0", { exact: true })
    .waitFor();
  const [pdf] = await Promise.all([
    student.waitForEvent("download"),
    click(student, "Download PDF"),
  ]);
  assert.ok(pdf.suggestedFilename().endsWith(".pdf"));
  await click(student, "Close receipt");
  await click(student, "Reorder at current prices");
  await student.getByText("Subtotal", { exact: true }).waitFor();
  await click(student, "Review order");
  await click(student, "Place order · ₹55");
  await click(student, "Cancel order");
  await click(student, "Keep order");
  await click(student, "Cancel order");
  await click(student, "Confirm cancellation");
  await student.getByText("CANCELLED", { exact: true }).first().waitFor();
  console.log(
    "Paid staff cancellation, manual refund, profile history, reorder and unpaid cancellation passed",
  );
  assert.deepEqual(errors, []);
  console.log("Simulated expiry, sign-in recovery and sign-out passed");
} finally {
  await browser.close();
}
