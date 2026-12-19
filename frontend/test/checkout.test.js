import { test } from "node:test";
import assert from "node:assert/strict";
import { payInTestMode } from "../src/checkout.js";

test("test checkout handles dismissal, callback and non-test keys", async (t) => {
  const opts = {
    key: "rzp_test_example",
    providerOrder: "order_sample",
    amount: 5500,
    currency: "INR",
  };
  const proof = {
    razorpay_order_id: opts.providerOrder,
    razorpay_payment_id: "pay_sample",
    razorpay_signature: "fixture",
  };
  let dismissed = true,
    hidden = false;
  const calls = [];
  t.mock.method(globalThis, "fetch", async (path, init) => {
    calls.push([path, init.body]);
    return path.endsWith("checkout")
      ? Response.json(opts)
      : new Response(null, { status: 204 });
  });
  globalThis.window = {
    Razorpay: class {
      constructor(config) {
        this.config = config;
      }
      open() {
        assert.equal(hidden, true);
        assert.equal(this.config.amount, 5500);
        assert.equal(this.config.order_id, opts.providerOrder);
        if (dismissed) this.config.modal.ondismiss();
        else this.config.handler(proof);
      }
    },
  };
  t.after(() => delete globalThis.window);
  const run = () =>
    payInTestMode("ticket", "test", () => {
      hidden = true;
    });
  await run();
  assert.equal(calls.length, 1);
  dismissed = false;
  hidden = false;
  await run();
  assert.equal(calls[2][0], "/api/payments/ticket/verify");
  assert.deepEqual(JSON.parse(calls[2][1]), {
    providerOrder: "order_sample",
    payment: "pay_sample",
    signature: "fixture",
  });
  opts.key = "invalid";
  hidden = false;
  await assert.rejects(run, /Invalid checkout/);
  assert.equal(hidden, false);
});
