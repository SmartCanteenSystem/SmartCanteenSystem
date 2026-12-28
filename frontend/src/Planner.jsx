import {leadTime} from "./prep.js";
import {visiblePoll} from "./visiblePoll.js";
import React, { useEffect, useState } from "react";
import { ChefHat, Clock3, CalendarClock, ChevronDown } from "lucide-react";
import { request } from "./api";
import "./planner.css";

const clock = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});
const date = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "numeric",
  month: "short",
});
const time = (value) => clock.format(new Date(value));
const label = (value) =>
  date.format(new Date(value)) + " · " + time(value) + " IST";
export const waiting = (t) =>
  Boolean(
    t.pickupAt &&
    ["ACCEPTED","PREPARING"].includes(t.status) &&
    Date.parse(t.pickupAt) > Date.now() + leadTime(t),
  );

export function PickupTime({ ticket }) {
  if (!ticket.pickupAt) return null;
  return (
    <div className="pickup-time">
      <CalendarClock size={16} />
      <span>
        Break pickup · {label(ticket.pickupAt)}
        {waiting(ticket) && (
          <small>
            {ticket.status==="PREPARING"?"Mark ready from":"Start at"} {time(Date.parse(ticket.pickupAt) - leadTime(ticket))} IST
          </small>
        )}
      </span>
    </div>
  );
}

export function ChooseTime({ plan, value, choose, disabled }) {
  if (!plan.accepting)
    return (
      <p role="alert">
        Kitchen paused. Your cart is saved. Reopen review when orders resume.
      </p>
    );
  return (
    <fieldset className="time-picker" disabled={disabled}>
      <legend>
        <Clock3 size={17} />
        Pickup time
      </legend>
      <select
        aria-label="Pickup time"
        value={value || ""}
        onChange={(e) => choose(e.target.value || null)}
      >
        <option value="">As soon as possible</option>
        {plan.slots.map((s) => (
          <option key={s} value={s}>
            {label(s)}
          </option>
        ))}
      </select>
      <small>
        {value
          ? "Target time only. Pay early to allow enough time for preparation."
          : "Choose a break time to order ahead."}
      </small>
    </fieldset>
  );
}

export function Service({ token, queue, children, staff = false }) {
  const [plan, set] = useState(null),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  const path = staff ? "kitchen/service" : "orders/service";
  useEffect(() => {
    let current = true;
    async function load() {
      if (document.hidden) return;
      try {
        const next = await request(path, token);
        if (current)
          set((old) => (old && old.revision > next.revision ? old : next));
      } catch {
        if (current) set(null);
      }
    }
    const stop = visiblePoll(load, 15000);
    return () => { current = false; stop(); };
  }, [path, token]);
  async function toggle() {
    wait(true);
    warn("");
    try {
      set(
        await request(path, token, "PUT", {
          accepting: !plan.accepting,
          revision: plan.revision,
        }),
      );
    } catch {
      warn(
        "Status may have changed. Check the latest service setting before retrying.",
      );
      set(null);
    } finally {
      wait(false);
    }
  }
  const items = new Map();
  let total = 0;
  for (const t of queue || []) {
    if (t.status !== "PREPARING" && t.pickupAt && Date.parse(t.pickupAt) > Date.now() + leadTime(t)) continue;
    for (const l of t.lines) {
      total += l.quantity;
      items.set(l.name, (items.get(l.name) || 0) + l.quantity);
    }
  }
  return (
    <section
      className={"service-strip" + (staff ? " staff-strip" : "")}
      aria-label="Kitchen availability"
    >
      <div className="service-row">
        <span className={"chef-icon" + (plan?.accepting ? " open" : "")}>
          <ChefHat size={19} />
        </span>
        <div>
          <b>
            {!plan
              ? "Checking kitchen…"
              : plan.accepting
                ? "Kitchen open"
                : "New orders paused"}
          </b>
          <small>
            {!plan
              ? "Refreshing availability"
              : !plan.accepting
                ? "Existing orders continue"
                : staff
                  ? "Accepting orders · Break pickup enabled"
                  : "Break pickup available"}
          </small>
        </div>
        {staff ? (
          <button disabled={!plan || busy} onClick={toggle}>
            {plan && !plan.accepting ? "Resume orders" : "Pause orders"}
          </button>
        ) : (
          plan?.accepting && (
            <span className="next-break">
              <Clock3 size={14} />
              {time(plan.slots[0])} IST
            </span>
          )
        )}
        {children}
      </div>
      {staff && queue && (
        <details className="prep-totals">
          <summary>
            {total} portions in progress or due to start{" "}
            <ChevronDown size={16} />
          </summary>
          {[...items]
            .sort((a, b) => b[1] - a[1])
            .map(([name, n]) => (
              <div key={name}>
                <span>{name}</span>
                <b>× {n}</b>
              </div>
            ))}
          {!total && <small>No portions due yet.</small>}
        </details>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
