import {useOffline} from "./Connection";
import {kitchenTime} from "./prep.js";
import {visiblePoll} from "./visiblePoll.js";
import {TrendSettings} from "./Trends";
import { Service, PickupTime, waiting } from "./Planner";
import { Scanner } from "./Pickup";
import { Refunds } from "./OrderCare";
import { TokenBoard } from "./TokenBoard";
import { useGateway } from "./Gateway";
import { formatPrice } from "./menu";
import { Counter } from "./Counter";
import React, { useEffect, useState, useRef } from "react";
import { request } from "./api";

const stages = {
  PAID: ["New", "Accept order"],
  ACCEPTED: ["Accepted", "Start preparing"],
  PREPARING: ["Preparing", "Mark ready"],
};

export default function Kitchen({ session, logout }) {
  const offline = useOffline();
  const gatewayMode = useGateway(session.token);
  const [queue, setQueue] = useState(null),
    [filter, setFilter] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState("");
  const [now,tick] = useState(Date.now);
  const [lateOnly, showLate] = useState(false);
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
      setNotice("Order cancelled. Refund due — complete the return in Refunds below.");
      // A staff-confirmed gateway return can be submitted immediately instead of
      // navigating away. Never re-submit after ambiguous outcomes.
      try {
        const due=(await request("kitchen/refunds",session.token)).find(r=>r.orderId===ticket.id);
        if(due?.method==="RAZORPAY" && due.status==="DUE" && ["test","demo","live"].includes(gatewayMode)
          && window.confirm("Submit "+formatPrice(due.paise/100)+" "+(gatewayMode==="live"?"real":"test")+" Razorpay refund now?")) {
          await request("kitchen/refunds/"+due.id+"/gateway",session.token,"POST",{});
          const latest=(await request("kitchen/refunds",session.token)).find(r=>r.id===due.id);
          setNotice(latest?"Refund submitted. Check the provider status in Refunds.":"Refund no longer outstanding. Verify the customer receipt.");
        }
      } catch(e) {
        if(e.status===401)logout(e.message);
        else setNotice("Order cancelled. Refund outcome unconfirmed; check Refunds before attempting any further action.");
      }
      bump(v=>v+1);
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
      tick(Date.now());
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
  const timings = new Map(queue?.map(t=>[t.id,kitchenTime(t,now)]));
  const late = queue?.filter(t=>timings.get(t.id).left<=0).length || 0;
  const visible=queue?.filter(t=>(!filter||t.status===filter)
    && (!lateOnly || timings.get(t.id).left<=0)
    && (t.id.toLowerCase().startsWith(term)||t.customerName?.toLowerCase().includes(term)||t.lines.some(l=>l.name.toLowerCase().includes(term))));
  return (
    <main>
      <small>Staff · Verified payments only</small>
      <div className="flex justify-between items-center gap-4 flex-wrap">
        <h1>
          Kitchen queue<span>.</span>
        </h1>
        <button onClick={load}>Refresh queue</button>
      </div>
      <TokenBoard token={session.token} logout={logout}/>
      <TrendSettings token={session.token}/>
      <Service staff queue={queue} token={session.token} />
      <Counter {...{ session, logout, load }} />
      <Scanner token={session.token} logout={logout} load={load} />
      <Refunds token={session.token} logout={logout} revision={revision} />
      <label className="queue-find">Find order
        <input type="search" maxLength={60} value={query} placeholder="Order ID, customer or dish"
          onChange={e=>search(e.target.value)}/>
      </label>
      <div className="tools mb-6">
        {["", ...Object.keys(stages)].map((stage) => (
          <button
            key={stage}
            aria-pressed={!lateOnly && stage === filter}
            className={!lateOnly && stage === filter ? "primary" : ""}
            onClick={() => {setFilter(stage);showLate(false)}}
          >
            {stage ? stages[stage][0] : "All"} (
            {queue?.filter((x) => !stage || stage === x.status).length ?? 0})
          </button>
        ))}
        <button aria-pressed={lateOnly} className={lateOnly?"primary":""}
          onClick={()=>{setFilter("");showLate(!lateOnly)}}>Due now ({late})</button>
      </div>
      {error && <p role="alert">{error}</p>}
      <p role="status" aria-atomic="true" className="mb-4">
        {notice}
        <span className="sr-only">{visible && " "+visible.length+" matching orders"}</span>
      </p>
      {!visible ? (
        !error && <p>Loading orders…</p>
      ) : !visible.length ? (
        <p>{term ? "No match. Try the order number, customer name or dish." : "No orders in this queue."}
          {(term || filter || lateOnly) && <button onClick={()=>{search("");setFilter("");showLate(false)}}>Show all orders</button>}</p>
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
                      (now - Date.parse(ticket.createdAt)) / 60000,
                    ),
                  )}{" "}
                  min ago
                </span>
              </div>
              <div className="ticket-owner">
                <h3 id={"order-"+ticket.id}>#{ticket.id.slice(0, 8)}</h3>
                <bdi>{ticket.customerName?.trim() || "Customer"}</bdi>
              </div>
              <KitchenEstimate timing={timings.get(ticket.id)} />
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
                disabled={offline || busy || !!error || waiting(ticket)}
                aria-describedby={"order-"+ticket.id}
                onClick={() => advance(ticket)}
              >
                {stages[ticket.status][1]}
              </button>
              {ticket.status !== "PREPARING" && (
                <button
                  className="danger mt-2"
                  disabled={offline || busy || !!error}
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

function KitchenEstimate({timing:{left,minutes,due}}) {
  return <div className="ticket-eta" data-late={left<=0}>
    <b>{left<0 ? Math.abs(left)+" min overdue" : left===0 ? "Due now" : "Target "+new Date(due).toLocaleTimeString("en-IN",{timeZone:"Asia/Kolkata",hour:"numeric",minute:"2-digit"})}</b>
    <span>{minutes} min prep</span>
  </div>;
}
