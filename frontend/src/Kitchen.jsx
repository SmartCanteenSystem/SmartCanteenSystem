import {visiblePoll} from "./visiblePoll.js";
import {TrendSettings} from "./Trends";
import { Service, PickupTime, waiting } from "./Planner";
import { Scanner } from "./Pickup";
import { Refunds } from "./OrderCare";
import { Counter } from "./Counter";
import React, { useEffect, useState, useRef } from "react";
import { request } from "./api";

const stages = {
  PAID: ["New", "Accept order"],
  ACCEPTED: ["Accepted", "Start preparing"],
  PREPARING: ["Preparing", "Mark ready"],
};

export default function Kitchen({ session, logout }) {
  const [queue, setQueue] = useState(null),
    [filter, setFilter] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState("");
  const [revision, bump] = useState(0);
  async function cancel(ticket) {
    if (
      !window.confirm(
        "Cancel paid order #" +
          ticket.id.slice(0, 8) +
          "? This removes the ticket and creates a full refund due. Money is returned separately.",
      )
    )
      return;
    setBusy(true);
    try {
      await request("kitchen/" + ticket.id + "/cancel", session.token, "POST");
      bump((v) => v + 1);
      setNotice("Order cancelled. Open Refunds to complete the return.");
    } catch (e) {
      if (e.status === 401) logout(e.message);
      else
        setNotice(
          "Cancellation could not be confirmed. Check the kitchen and refund queues.",
        );
    } finally {
      await load();
      setBusy(false);
    }
  }
  const seq = useRef(0);
  async function load() {
    const id = ++seq.current;
    try {
      const entries = await request("kitchen", session.token);
      if (id !== seq.current) return;
      setQueue(old => JSON.stringify(old) === JSON.stringify(entries) ? old : entries);
      setError("");
    } catch (e) {
      if (id !== seq.current) return;
      if (e.status === 401) logout(e.message);
      else setError("Kitchen refresh failed. Refresh before changing orders.");
    }
  }
  useEffect(() => {
    const stop = visiblePoll(load, 8000);
    return () => {
      stop();
      seq.current++;
    };
  }, []);
  async function advance(ticket) {
    setBusy(true);
    setNotice("");
    try {
      await request(
        "kitchen/" + ticket.id + "/advance",
        session.token,
        "POST",
        { expected: ticket.status },
      );
      setNotice(
        "Order #" +
          ticket.id.slice(0, 8) +
          (ticket.status === "PREPARING"
            ? " is ready for pickup."
            : " updated."),
      );
    } catch (e) {
      if (e.status === 401) {
        logout(e.message);
        return;
      }
      setNotice(
        e.status === 409
          ? "Another staff member updated the order or it is no longer eligible."
          : "Could not confirm the change. Check the queue.",
      );
    } finally {
      await load();
      setBusy(false);
    }
  }
  const [query,search]=useState("");
  const term=query.trim().replace(/^#/,"").toLowerCase();
  const visible=queue?.filter(t=>(!filter||t.status===filter)&&t.id.toLowerCase().startsWith(term));
  return (
    <main>
      <small>Staff · Verified payments only</small>
      <div className="flex justify-between items-center gap-4 flex-wrap">
        <h1>
          Kitchen queue<span>.</span>
        </h1>
        <button onClick={load}>Refresh queue</button>
      </div>
      <TrendSettings token={session.token}/>
      <Service staff queue={queue} token={session.token} />
      <Counter {...{ session, logout, load }} />
      <Scanner token={session.token} logout={logout} load={load} />
      <Refunds token={session.token} logout={logout} revision={revision} />
      <label className="queue-find">Find order
        <input type="search" maxLength={37} value={query} placeholder="Order ID or first few characters"
          onChange={e=>search(e.target.value)}/>
      </label>
      <div className="tools mb-6">
        {["", ...Object.keys(stages)].map((stage) => (
          <button
            key={stage}
            aria-pressed={stage === filter}
            className={stage === filter ? "primary" : ""}
            onClick={() => setFilter(stage)}
          >
            {stage ? stages[stage][0] : "All"} (
            {queue?.filter((x) => !stage || stage === x.status).length ?? 0})
          </button>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      <p role="status" aria-atomic="true" className="mb-4">
        {notice}
        <span className="sr-only">{visible && " "+visible.length+" matching orders"}</span>
      </p>
      {!visible ? (
        !error && <p>Loading orders…</p>
      ) : !visible.length ? (
        <p>No orders in this queue.</p>
      ) : (
        <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {visible.map((ticket) => (
            <article key={ticket.id} className="flex flex-col">
              <div className="flex justify-between items-center gap-2">
                <small>{stages[ticket.status][0]}</small>
                <span>
                  {Math.max(
                    0,
                    Math.floor(
                      (Date.now() - Date.parse(ticket.createdAt)) / 60000,
                    ),
                  )}{" "}
                  min ago
                </span>
              </div>
              <h3 id={"order-"+ticket.id}>#{ticket.id.slice(0, 8)}</h3>
              <PickupTime ticket={ticket} />
              <ul className="mb-6 mt-3 grow">
                {ticket.lines.map((line, index) => (
                  <li
                    className="border-t border-stone-200 py-3 flex gap-3"
                    key={index}
                  >
                    <strong className="shrink-0">{line.quantity} ×</strong>
                    <span className="text-lg">{line.name}</span>
                  </li>
                ))}
              </ul>
              <button
                className="primary w-full"
                disabled={busy || !!error || waiting(ticket)}
                aria-describedby={"order-"+ticket.id}
                onClick={() => advance(ticket)}
              >
                {stages[ticket.status][1]}
              </button>
              {ticket.status !== "PREPARING" && (
                <button
                  className="danger mt-2"
                  disabled={busy || !!error}
                  aria-describedby={"order-"+ticket.id}
                  onClick={() => cancel(ticket)}
                >
                  Cancel &amp; refund
                </button>
              )}
            </article>
          ))}
        </section>
      )}
    </main>
  );
}
