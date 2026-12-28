import {DeviceAlerts} from "./Alerts";
import {visiblePoll} from "./visiblePoll.js";
import React, { useState, useRef, useEffect } from "react";
import {
  Bell,
  Gift,
  Star,
  Check,
  ChevronRight,
  X,
  TicketPercent,
} from "lucide-react";
import { request } from "./api";
import { noticeKey } from "./campus";
import { stamp } from "./receipt";
import "./campus.css";

export function useCampus(token, enabled) {
  const [data, set] = useState(null);
  useEffect(() => {
    if (!enabled) return;
    let active = true,
      seq = 0;
    async function load() {
      if (document.hidden || !navigator.onLine) return;
      const id = ++seq;
      try {
        const result = await request("orders/campus", token);
        if (active && id === seq) set(result);
      } catch {
        if (active && id === seq) set({ failed: true });
      }
    }
    const stop = visiblePoll(load,20000);
    window.addEventListener("campus-refresh", load);
    return () => {
      active = false;
      stop();
      window.removeEventListener("campus-refresh", load);
    };
  }, [token, enabled]);
  return data;
}
export function changed() {
  window.dispatchEvent(new Event("campus-refresh"));
}

const alerts = {
  AWAITING_PAYMENT: "Payment needed",
  PAID: "Payment received",
  ACCEPTED: "Kitchen accepted",
  PREPARING: "Being prepared",
  READY: "Ready for pickup",
  COLLECTED: "Collected · Rate your food",
  CANCELLED: "Order cancelled",
  DUE: "Refund due",
  PENDING: "Refund in progress",
  SUBMITTED: "Refund submitted",
  PROCESSED: "Refunded",
  FAILED: "Refund needs review",
};
export function CampusHub({ token, data, owner, orders }) {
  const modal = useRef(null);
  const storage = "canteen-read-" + owner;
  const [seen, mark] = useState(() => {
    try {
      const a = JSON.parse(localStorage.getItem(storage));
      return Array.isArray(a) ? a : [];
    } catch {
      return [];
    }
  });
  const wallet = data?.wallet,
    rows = data?.updates || [];
  const unread = rows.filter((n) => !seen.includes(noticeKey(n))).length;
  function read(next) {
    mark(next);
    try {
      localStorage.setItem(storage, JSON.stringify(next));
    } catch {}
  }
  const progress = (wallet?.pickups || 0) % 3;
  const available = wallet?.coupons || 0;
  function open() {
    changed();
    modal.current.showModal();
  }
  return (
    <div className="campus-hub">
      {wallet?.student && (
        <button
          className="reward-chip"
          aria-label="Student rewards"
          onClick={open}
        >
          <Gift size={17} />
          {available ? available + " × ₹10" : progress + "/3"}
        </button>
      )}
      <button className="bell" aria-label="Notifications" onClick={open}>
        <Bell size={19} />
        {unread > 0 && <i>{unread}</i>}
      </button>
      <dialog className="campus-panel" ref={modal} aria-label="Campus updates">
        <div className="hub-head">
          <h2>Campus updates</h2>
          <button
            aria-label="Close updates"
            onClick={() => modal.current.close()}
          >
            <X size={19} />
          </button>
        </div>
        {wallet?.student && (
          <div className="stamp-card">
            <div>
              <Gift size={19} /> Student rewards
            </div>
            <h3>
              {available
                ? available + " × ₹10 available"
                : 3 -
                  progress +
                  " more " +
                  (progress === 2 ? "pickup" : "pickups") +
                  " for ₹10 off"}
            </h3>
            <div className="stamps">
              {[0, 1, 2].map((i) => (
                <span key={i} className={progress > i ? "earned" : ""}>
                  {progress > i ? <Check size={20} /> : i + 1}
                </span>
              ))}
              <TicketPercent size={26} />
            </div>
            <p>
              Every 3 collected orders unlock CAMPUS10. Apply one coupon at
              checkout on ₹50 or more.
            </p>
          </div>
        )}
        <DeviceAlerts token={token} orders={orders}/>
        <div className="hub-head">

          <h3>Notifications</h3>
          {unread > 0 && (
            <button onClick={() => read(rows.map(noticeKey))}>
              Mark all read
            </button>
          )}
        </div>
        {!data ? (
          <p>Loading updates…</p>
        ) : data.failed ? (
          <button onClick={changed}>Couldn’t refresh. Try again</button>
        ) : !rows.length ? (
          <p>Your order and refund updates will appear here.</p>
        ) : (
          rows.map((n) => (
            <button
              key={n.id}
              className="notice"
              onClick={() => {
                read([noticeKey(n), ...seen].slice(0, 40));
                modal.current.close();
                orders.current(false, n.id);
              }}
            >
              <i className={seen.includes(noticeKey(n)) ? "" : "unread"} />
              <span>
                <b>{alerts[n.refund || n.status] || n.status}</b>
                <small>
                  #{n.id.slice(0, 8)} · {stamp(n.at)}
                </small>
              </span>
              <ChevronRight size={17} />
            </button>
          ))
        )}
      </dialog>
    </div>
  );
}

export function Stars({ line, token, id, logout }) {
  const [stars, set] = useState(line.stars || 0),
    [busy, wait] = useState(false),
    [message, report] = useState("");
  async function rate(value) {
    wait(true);
    try {
      await request("orders/" + id + "/ratings/" + line.lineId, token, "PUT", {
        stars: value,
      });
      set(value);
      report("Saved");
      changed();
    } catch (e) {
      if (e.status === 401) logout(e.message);
      else report("Couldn’t save. Retry.");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="dish-rating" role="group" aria-label={"Rate " + line.name}>
      {[1, 2, 3, 4, 5].map((v) => (
        <button
          key={v}
          aria-pressed={v === stars}
          disabled={busy}
          aria-label={v + " out of 5"}
          onClick={() => rate(v)}
        >
          <Star size={22} fill={v <= stars ? "currentColor" : "none"} />
        </button>
      ))}
      <span role="status">{message}</span>
    </div>
  );
}
export function Offer({ wallet, subtotal, selected, choose, disabled }) {
  if (!wallet?.student || !wallet.coupons) return null;
  return (
    <button
      className="coupon"
      disabled={disabled || subtotal < 50}
      aria-pressed={selected}
      onClick={() => choose(selected ? null : "CAMPUS10")}
    >
      <TicketPercent size={20} />
      <span>
        CAMPUS10 · ₹10 off
        <small>
          {subtotal < 50 ? "Minimum order ₹50" : "One student reward"}
        </small>
      </span>
      <b>{selected ? "Remove" : "Apply"}</b>
    </button>
  );
}
