import test from "node:test";
import assert from "node:assert/strict";
import { receiptLines, totals, rupees } from "../src/receipt.js";

test("receipt quantities use the historical unit price in paise", () => {
  const bill = { lines: [{ name: "Chai", quantity: 3, unitPrice: 12.1 }] };
  assert.equal(receiptLines(bill)[0].total, 36.3);
  assert.equal(rupees(36.3), "INR 36.30");
});
test("refunded receipt retains gross and zero net", () => {
  assert.deepEqual(totals({ paid: 85, refunded: 85, net: 0 }), [
    ["Paid", 85],
    ["Refunded", 85],
    ["Net paid", 0],
  ]);
});
