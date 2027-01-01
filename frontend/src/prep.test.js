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

test("server queue forecast delays the estimate and does not confirm readiness", () => {
  const now=Date.parse("2026-12-31T06:00:00Z");
  const order={summary:{status:"PAID",createdAt:new Date(now).toISOString()},
    lines:[{prepMinutes:5}], queueEstimate:{estimatedReadyAt:new Date(now+13*60000).toISOString(),ordersAhead:2}};
  assert.equal(estimate(order,now).left,13);
  assert.equal(estimate(order,now+14*60000).done,false);
});

test("demo queue estimate includes active preparation, waiting tickets and pickup slot",async()=>{
  const {demoQueueForecast}=await import("./prep.js");
  const now=Date.parse("2026-12-31T06:00:00Z");
  const make=(id,status,minutes,started,pickup)=>({
    summary:{id,status,paymentStatus:"VERIFIED",createdAt:new Date(now-120000).toISOString(),
      pickupAt:pickup&&new Date(pickup).toISOString()},
    history:started?[{status:"PREPARING",at:new Date(started).toISOString()}]:[],
    lines:[{prepMinutes:minutes}]});
  const a=make("a","PREPARING",5,now-120000);
  const b=make("b","ACCEPTED",4);
  const c=make("c","PAID",7);
  const d=make("d","PAID",5,undefined,now+1800000);
  const forecast=demoQueueForecast([a,b,c,d],now);
  assert.equal(forecast.get("c").ordersAhead,2);
  assert.equal(Date.parse(forecast.get("c").estimatedReadyAt),now+14*60000);
  assert.equal(Date.parse(forecast.get("d").estimatedReadyAt),now+30*60000);
});

test("overdue cooking remains overdue instead of moving estimate forward on refresh",async()=>{
  const {demoQueueForecast}=await import("./prep.js");
  const now=Date.parse("2026-12-31T06:00:00Z");
  const ticket={summary:{id:"a",status:"PREPARING",paymentStatus:"VERIFIED",createdAt:new Date(now-600000).toISOString()},
    lines:[{prepMinutes:3}],history:[{status:"PREPARING",at:new Date(now-600000).toISOString()}]};
  const first=demoQueueForecast([ticket],now).get("a");
  const second=demoQueueForecast([ticket],now+5000).get("a");
  assert.equal(first.estimatedReadyAt,second.estimatedReadyAt);
  assert.ok(estimate({...ticket,queueEstimate:second},now).left<0);
});
