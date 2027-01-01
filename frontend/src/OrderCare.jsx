import React, { useState, useEffect, useRef } from "react";
import { visiblePoll } from "./visiblePoll.js";
import { useOffline } from "./Connection";
import {useGateway} from "./Gateway";
import { request } from "./api";
import { formatPrice } from "./menu";
import { RotateCcw, ChevronRight, Undo2 } from "lucide-react";
import { Photo } from "./Storefront";

const money = (paise) => formatPrice(paise / 100);
const date = (value) =>
  new Date(value).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
const statuses = {
  DUE: "Refund due",
  SUBMITTED: "Checking refund",
  PENDING: "Refund pending",
  FAILED: "Refund needs review",
  PROCESSED: "Refunded",
};
export function History({ screen, open, busy, more }) {
  return (
    <div className="history">
      {!screen.list.length && (
        <p>{screen.refunds ? "No refunds yet." : "No orders yet."}</p>
      )}
      {screen.list.map((item) => (
        <button key={item.id} disabled={busy} onClick={() => open(item.id)}>
          <div className="thumb">
            <Photo name={item.firstDish} />
          </div>
          <div>
            <span className="badge">
              {statuses[item.refundStatus] ||
                item.status.replaceAll("_", " ").toLowerCase()}
            </span>
            <h3>{item.firstDish || "Canteen order"}</h3>
            <span>#{item.id.slice(0, 8)}</span> · {item.quantity}{" "}
            {item.quantity === 1 ? "item" : "items"} · {formatPrice(item.total)}
            <p>{date(item.createdAt)}</p>
          </div>
          <ChevronRight size={18} />
        </button>
      ))}
      {screen.more && (
        <button disabled={busy} onClick={more}>
          View more orders
        </button>
      )}
    </div>
  );
}

export function Care({ order, state, onUpdate, onCart, busy }) {
  const { token, logout, refresh } = state;
  const [data, set] = useState(null),
    [confirm, ask] = useState(false),
    [working, wait] = useState(false),
    [message, notify] = useState("");
  const { id, status } = order.summary;
  const path = "orders/" + id;
  const sequence=useRef(0);
  const pending=useRef(false);
  const offline=useOffline();
  useEffect(() => {
    let active = true;
    async function load() {
      if(pending.current)return;
      const generation=++sequence.current;
      try {
        const detail = await request(path + "/care", token);
        if (active && generation===sequence.current) set(detail);
      } catch (e) {
        if (active && generation===sequence.current && e.status === 401) logout(e.message);
        else if (active && generation===sequence.current) notify("Order options temporarily unavailable.");
      }
    }
    // The parent tracker already supplies status/refund changes. Only outstanding
    // refunds need independent detail polling (request timestamp and reference).
    const outstanding=status==="CANCELLED" && order.summary.refundStatus &&
      order.summary.refundStatus!=="PROCESSED";
    const stop=outstanding?visiblePoll(load,8000):null;
    if(!outstanding && !offline)load();
    return () => {active=false;stop?.()};
  }, [id, token, status, order.summary.method,order.summary.refundStatus,offline]);
  async function perform(action) {
    if (pending.current || offline) return;
    pending.current=true;
    sequence.current++;
    wait(true);
    notify("");
    try {
      if (action === "cancel") {
        await request(path + "/cancel", token, "POST");
        ask(false);
        set(await request(path + "/care", token));
        await onUpdate();
      } else if (action === "refund") {
        await request(path + "/refund", token, "POST");
        const detail = await request(path + "/care", token);
        set(detail);
        await onUpdate();
        notify(detail.refund?.status === "PROCESSED" ? "Refund already completed." :
          "Refund request sent to the counter. Track progress here.");
      } else {
        await request(path + "/reorder", token, "POST", {
          cartVersion: state.cart.version,
        });
        await refresh();
        onCart();
      }
    } catch (e) {
      if (e.status === 401) return logout(e.message);
      notify(
        action === "cancel"
          ? "Check the latest status before cancelling again."
          : action === "refund"
            ? "Could not confirm the refund request. Refresh and retry safely."
          : e.status === 412
            ? "Your cart changed. Review it before reordering."
            : e.status === 409
              ? "A dish is unavailable or the cart limit would be exceeded. No items added."
              : "Check your cart before retrying.",
      );
      await refresh();
    } finally {
      pending.current=false;
      wait(false);
    }
  }
  const refund = data?.refund;
  return (
    <fieldset className="care" disabled={busy || working || offline}>
      {message && <p role="alert">{message}</p>}
      {refund && (
        <section>
          <strong>
            {statuses[refund.status]} · {money(refund.paise)}
          </strong>
          <p>
            {refund.method} · Requested {date(refund.createdAt)}
          </p>
          <p>Updated {date(refund.updatedAt)}</p>
          <p>
            Remaining refund ·{" "}
            {money(refund.status === "PROCESSED" ? 0 : refund.paise)}
          </p>
          {refund.evidence && <p>Reference · {refund.evidence}</p>}
          {refund.status !== "PROCESSED" && <>
            {refund.requestedAt ? <p role="status">Refund requested · {date(refund.requestedAt)}</p> :
              <button type="button" className="primary" onClick={() => perform("refund")}>Request refund</button>}
            <p>{refund.method === "RAZORPAY" ?
              "The counter will submit or check the original payment refund. Provider processing time varies." :
              "The counter must return cash or UPI funds before recording the refund. This request does not transfer money."}</p>
          </>}
        </section>
      )}
      {data && <p>{data.reason}</p>}
      {data?.allowed &&
        status === "AWAITING_PAYMENT" &&
        !order.summary.method &&
        (confirm ? (
          <div>
            <strong>Cancel unpaid order #{id.slice(0, 8)}?</strong>
            <p>This cannot be undone. You can reorder at current prices.</p>
            <div className="tools">
              <button onClick={() => ask(false)}>Keep order</button>
              <button className="danger" onClick={() => perform("cancel")}>
                Confirm cancellation
              </button>
            </div>
          </div>
        ) : (
          <button className="danger" onClick={() => ask(true)}>
            Cancel order
          </button>
        ))}
      <button
        className="reorder"
        disabled={!state.cart || state.busy}
        onClick={() => perform("reorder")}
      >
        <RotateCcw size={16} /> Reorder at current prices
      </button>
    </fieldset>
  );
}

function RefundCard({ row, token, load, logout }) {
  const [ref, write] = useState(""),
    [returned, check] = useState(false),
    [busy, wait] = useState(false),
    [error, report] = useState("");
  const gateway = row.method === "RAZORPAY",
    lookup = row.status === "SUBMITTED";
  const mode=useGateway(token,gateway);
  const unavailable=gateway && !["demo","test","live"].includes(mode);
  async function submit(e) {
    e.preventDefault();
    if (busy || unavailable) return;
    if (gateway && mode==="live" && row.status==="DUE" &&
        !window.confirm("Return "+money(row.paise)+" through Razorpay? This sends a real refund.")) return;
    wait(true);
    report("");
    try {
      await request(
        "kitchen/refunds/" + row.id + (gateway ? "/gateway" : "/record"),
        token,
        "POST",
        gateway
          ? lookup
            ? { reference: ref }
            : {}
          : { returned, reference: ref },
      );
    } catch (e) {
      if (e.status === 401) logout(e.message);
      else
        report(
          e.status === 503
            ? "Online refunds unavailable."
            : "Check the reference and current status. Do not return money twice.",
        );
    } finally {
      await load();
      wait(false);
    }
  }
  return (
    <article>
      <small>
        #{row.orderId.slice(0, 8)} · {row.method}
      </small>
      <h3>
        {money(row.paise)} · {statuses[row.status]}
      </h3>
      <p>{date(row.createdAt)}</p>
      {row.requestedAt && <p role="status"><strong>Customer requested refund</strong> · {date(row.requestedAt)}</p>}
      {row.evidence && <p>{row.evidence}</p>}
      <form onSubmit={submit}>
        {(!gateway || lookup) && (
          <label>
            {gateway
              ? "Razorpay refund ID"
              : row.method === "UPI"
                ? "UPI refund UTR"
                : "Cash receipt number"}
            <input
              required
              maxLength={gateway ? 64 : 40}
              pattern={
                gateway
                  ? "rfnd_[a-zA-Z0-9]+"
                  : row.method === "UPI"
                    ? "[0-9]{12}"
                    : undefined
              }
              value={ref}
              onChange={(e) => write(e.target.value)}
            />
          </label>
        )}
        {!gateway && (
          <label className="receipt-check">
            <input
              type="checkbox"
              checked={returned}
              required
              onChange={(e) => check(e.target.checked)}
            />
            I already returned the full amount.
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        <button disabled={busy || unavailable} className="primary">
          {unavailable ? (mode==="loading"?"Checking gateway…":"Gateway unavailable") : gateway
            ? row.status === "DUE"
              ? (mode==="live"?"Refund "+money(row.paise)+" via Razorpay":"Submit test refund")
              : "Check provider status"
            : "Record refund"}
        </button>
      </form>
    </article>
  );
}
export function Refunds({ token, logout, revision }) {
  const [rows, set] = useState([]),
    [error, report] = useState(false);
  const sequence=useRef(0);
  async function load() {
    const generation=++sequence.current;
    try {
      const next=await request("kitchen/refunds", token);
      if(generation!==sequence.current)return;
      set(next);
      report(false);
    } catch (e) {
      if(generation!==sequence.current)return;
      if (e.status === 401) logout(e.message);
      else report(true);
    }
  }
  useEffect(() => {
    const stop=visiblePoll(load,10000);
    return ()=>{stop();sequence.current++};
  }, [revision, token]);
  return (
    <details className="counter" open={rows.some(row=>!!row.requestedAt)}>
      <summary>Refunds ({rows.length})</summary>
      <span className="sr-only" role="status">{rows.length} outstanding refunds</span>
      <button onClick={load}>
        <Undo2 size={15} />
        Refresh refunds
      </button>
      {error ? (
        <p role="alert">Could not refresh refunds.</p>
      ) : (
        !rows.length && <p>No outstanding refunds.</p>
      )}
      <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {rows.map((row) => (
          <RefundCard key={row.id} {...{ row, load, token, logout }} />
        ))}
      </section>
    </details>
  );
}
