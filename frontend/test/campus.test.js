import test from "node:test";
import assert from "node:assert/strict";
import { recommendations, noticeKey, payable } from "../src/campus.js";
import { totals } from "../src/receipt.js";
test("personal picks remove duplicates, deleted and sold-out dishes", () => {
  const items = [
    { id: 1, available: true, categoryId: 9 },
    { id: 2, available: false, categoryId: 9 },
    { id: 3, available: true, categoryId: 9 },
    { id: 4, available: true, categoryId: 8 },
  ];
  assert.deepEqual(
    recommendations(items, [1, 99], [2, 1]).map((i) => i.id),
    [1, 3],
  );
  assert.deepEqual(recommendations(items, [], []), []);
});
test("a changed refund is unread even for a previously opened order", () => {
  const n = { id: "1", status: "CANCELLED", refund: "DUE", at: "t" };
  assert.notEqual(noticeKey(n), noticeKey({ ...n, refund: "PROCESSED" }));
});
test("checkout, receipt and refunded net retain the same discount", () => {
  const paid = payable(75.35, "CAMPUS10");
  assert.equal(paid, 65.35);
  assert.equal(payable(75.35, null), 75.35);
  assert.deepEqual(
    totals({ summary: { coupon: "CAMPUS10" }, paid, refunded: paid, net: 0 }),
    [
      ["CAMPUS10", -10],
      ["Paid", paid],
      ["Refunded", paid],
      ["Net paid", 0],
    ],
  );
});
