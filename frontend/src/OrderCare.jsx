import React, { useState, useEffect } from "react";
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
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const detail = await request(path + "/care", token);
        if (active) set(detail);
      } catch (e) {
        if (active && e.status === 401) logout(e.message);
        else if (active) notify("Order options temporarily unavailable.");
      }
    }
    load();
    const timer =
      status === "COLLECTED" ||
      (status === "CANCELLED" && !order.summary.refundStatus)
        ? null
        : setInterval(load, 8000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [id, token, status, order.summary.method]);
  async function perform(action) {
    if (working) return;
    wait(true);
    notify("");
    try {
      if (action === "cancel") {
        await request(path + "/cancel", token, "POST");
        ask(false);
        await onUpdate();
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
          : e.status === 412
            ? "Your cart changed. Review it before reordering."
            : e.status === 409
              ? "A dish is unavailable or the cart limit would be exceeded. No items added."
              : "Check your cart before retrying.",
      );
      await refresh();
    } finally {
      wait(false);
    }
  }
  const refund = data?.refund;
  return (
    <fieldset className="care" disabled={busy || working}>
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
  async function load() {
    try {
      set(await request("kitchen/refunds", token));
      report(false);
    } catch (e) {
      if (e.status === 401) logout(e.message);
      else report(true);
    }
  }
  useEffect(() => {
    load();
    const id = setInterval(load, 10000);
    return () => clearInterval(id);
  }, [revision, token]);
  return (
    <details className="counter">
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
