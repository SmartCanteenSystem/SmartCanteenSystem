// Run after npm run build:demo. Uses isolated browser contexts and simulated payments.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { preview } from "vite";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
});
let server;
try {
  server = await preview({
    mode: "demo",
    preview: { host: "127.0.0.1", port: 4333, strictPort: true },
  });
  await Promise.all(
    [375, 1440].map(async (width) => {
      const p = await browser.newPage({
        viewport: { width, height: 850 },
        colorScheme: width === 375 ? "light" : "dark",
      });
      p.setDefaultTimeout(12000);
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      const btn = (name) =>
          p.getByRole("button", { name, exact: typeof name === "string" }),
        click = async (name) => btn(name).first().click();
      await p.goto("http://127.0.0.1:4333");
      await click("Guide");
      await click("Close");
      await click("Customer");
      await p.getByLabel("Dish card size").waitFor();
      await p.locator("article").first().waitFor();

      assert.equal(await p.getByLabel("Dish card size").inputValue(), "4");
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await click("Add to cart");
      await click(width === 375 ? "Open cart" : "Cart (1)");
      await click("Review order");
      await p.locator(".order-panel[open] .prep-summary").waitFor();
      await p.context().setOffline(true);
      await p.locator(".order-panel[open] .offline-note").first().waitFor();
      assert.ok(await btn(/Place order ·/).isDisabled());
      await p.context().setOffline(false);
      await click(/Place order ·/);
      await click(/Simulate Razorpay/);
      await p.getByRole("progressbar").waitFor();
      const ref = (await p.locator(".pass-label span").innerText()).slice(1);
      await click("Close");
      await click("Kitchen");
      await p.getByLabel("Find order").fill("no matching customer");
      await p.getByText(/No match. Try/).waitFor();
      await p.getByLabel("Find order").fill("neHA");
      await p.getByText("Neha Shah",{exact:true}).waitFor();
      await p.getByLabel("Find order").fill(ref);
      await click("Accept order");
      await click("Start preparing");
      await btn("Mark ready").waitFor();
      await click("Mark ready");
      await click("Customer");
      await click(/Ready for pickup/);
      await p.getByRole("progressbar").waitFor();
      assert.equal(
        await p.getByRole("progressbar").getAttribute("aria-valuenow"),
        "100",
      );
      await click("Show pickup QR");
      await p.locator(".paper-qr svg").waitFor();
      const code = await p.locator(".copy-code code").innerText();
      await click("Close");
      await click("Kitchen");
      await p.getByText("Scan pickup pass", { exact: true }).click();
      await p.getByLabel("Pickup code", { exact: true }).fill(code);
      await click("Check pass");
      await click("Confirm collection");
      await p.getByText("Collected · #" + ref, { exact: true }).waitFor();
      await click("Customer");
      await click("My orders");
      await p.getByText("#"+ref,{exact:true}).first().click();
      await p.getByText("Write a public review").first().click();
      await p.getByLabel("Dish review",{exact:true}).first().fill("Fresh and crisp");
      await click("Publish review");
      await p.getByText("Review submitted").first().waitFor();
      await click("Close");
      await p.getByRole("link",{name:/^Dish details for /}).first().click();
      await p.getByText("Customer reviews",{exact:true}).click();
      await p.getByText("Fresh and crisp",{exact:true}).waitFor();
      await click("Close dish details");
      await click("Feedback");
      await p.getByLabel("Your feedback").fill("Sample review " + ref);
      await click("Send feedback");
      await p.getByText(/Feedback saved/).waitFor();
      await click("Close feedback");
      await click("Admin");
      await click("Customer feedback");
      await p.getByText("Sample review " + ref).waitFor();
      await click("Close feedback");
      await p.getByText("Manage menu", { exact: false }).first().waitFor();
      await click("Guide");
      await click("Load reported review");
      await p.getByText("Reported dish reviews",{exact:true}).click();
      await p.getByPlaceholder("Whole rupees").fill("501");
      assert.ok(await btn("Remove & apply penalty").isDisabled());
      await p.getByPlaceholder("Whole rupees").fill("17");
      p.once("dialog",d=>d.accept());
      await click("Remove & apply penalty");
      await p.getByText(/Review removed/).waitFor();
      await click("Customer");
      await click("Add to cart");
      await click(width===375?"Open cart":"Cart (1)");
      await click("Review order");
      await p.getByText(/Review penalty · ₹17/).waitFor();
      assert.ok(await btn(/Place order ·/).isDisabled());
      await p.getByLabel(/I accept the total/).check();
      assert.ok(await btn(/Place order ·/).isEnabled());
      assert.deepEqual(errors, []);
      console.log(width, "passed", ref);
    }),
  );
} finally {
  await browser.close();
  await server?.close();
}
