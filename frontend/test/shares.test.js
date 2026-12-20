import test from "node:test";
import assert from "node:assert/strict";
import { dailyShares, shareLabel } from "../src/shares.js";
test("today starts at IST midnight and excludes unpaid and cancelled tickets", () => {
  const now = Date.parse("2026-12-20T00:02:00+05:30");
  const order = (
    createdAt,
    status = "PAID",
    paymentStatus = "VERIFIED",
    itemId = 2,
    quantity = 1,
  ) => ({
    summary: { createdAt, status, paymentStatus },
    lines: [{ itemId, quantity }],
  });
  const today = "2026-12-19T18:30:00Z";
  assert.deepEqual(
    dailyShares(
      [
        order(today),
        order(today, "READY", "VERIFIED", 3, 3),
        order("2026-12-19T18:29:59Z"),
        order(today, "CANCELLED"),
        order(today, "AWAITING_PAYMENT", "PENDING"),
      ],
      [],
      now,
    ),
    { 2: 25, 3: 75 },
  );
  assert.deepEqual(dailyShares([], [], now), {});
  assert.equal(shareLabel(0.2), "<1%");
  assert.equal(shareLabel(0), "0%");
});
