import { test } from "node:test";
import assert from "node:assert/strict";
import { leadTime, kitchenTime, estimate } from "./prep.js";

test("long dishes can start earlier, pickup confirmation still has a 15 minute window", () => {
  const now = Date.parse("2026-12-28T08:00:00Z");
  const ticket = {
    lines: [{ prepMinutes: 30 }, { prepMinutes: 7 }],
    status: "ACCEPTED",
    paidAt: new Date(now).toISOString(),
    pickupAt: new Date(now + 28 * 60000).toISOString(),
  };
  assert.equal(leadTime(ticket), 30 * 60000);
  assert.equal(kitchenTime(ticket, now).waiting, false);
  ticket.status = "PREPARING";
  ticket.startedAt = new Date(now + 60000).toISOString();
  assert.equal(kitchenTime(ticket, now).waiting, true);
  const order = {
    summary: ticket,
    lines: ticket.lines,
    history: [{ status: "PREPARING", at: ticket.startedAt }],
  };
  assert.equal(kitchenTime(ticket, now).due, estimate(order, now).due);
  assert.equal(kitchenTime(ticket, now + 32 * 60000).left, -1);
});
