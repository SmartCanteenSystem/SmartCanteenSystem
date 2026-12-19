import { PaymentChoice } from "./Counter";
import { payInTestMode } from "./checkout";
import { ReceiptText } from "lucide-react";
import React, { useRef, useState, useEffect } from "react";
import { formatPrice } from "./menu";
import { request } from "./api";

export function Orders({ state, review = false, closeCart }) {
  const { token, logout, refresh, cart } = state;
  const ref = useRef(null);
  const [screen, setScreen] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function run(action) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      if (e.status === 401) {
        logout(e.message);
        return;
      }
      if ([409, 412].includes(e.status)) {
        setScreen({ changed: true });
        await refresh();
      } else
        setError(
          "Could not confirm the result. Retry or check My orders before starting again.",
        );
    } finally {
      setBusy(false);
    }
  }
  async function recent() {
    setScreen({ list: await request("orders", token) });
  }
  function start() {
    setScreen(null);
    ref.current.showModal();
    run(async () => {
      if (!review) return recent();
      const data = await request("orders/review", token);
      if (!data.cart.ready) {
        setScreen({ changed: true });
        await refresh();
        return;
      }
      setScreen({
        review: data.cart,
        payload: { requestId: crypto.randomUUID(), reviewId: data.reviewId },
      });
    });
  }
  async function place() {
    const order = await request("orders", token, "POST", screen.payload);
    setScreen({ order });
    await refresh();
  }
  function close() {
    ref.current.close();
    setScreen(null);
    if (screen?.order) closeCart?.();
  }
  const order = screen?.order;
  const trackingId = order?.summary.id;
  const stage = order?.summary.status;
  const [trackingError, report] = useState(false);
  useEffect(() => {
    report(false);
    if (busy || !trackingId || ["CANCELLED", "COLLECTED"].includes(stage))
      return;
    let active = true,
      running = false;
    const timer = setInterval(async () => {
      if (running) return;
      running = true;
      try {
        const updated = await request("orders/" + trackingId, token);
        if (active) {
          setScreen({ order: updated });
          report(false);
        }
      } catch (e) {
        if (active && e.status === 401) logout(e.message);
        else if (active) report(true);
      } finally {
        running = false;
      }
    }, 8000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [trackingId, stage, token, busy]);
  async function pay() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await payInTestMode(trackingId, token, () => {
        ref.current.close();
        closeCart?.();
      });
      const latest = await request("orders/" + trackingId, token);
      setScreen({ order: latest });
    } catch (e) {
      if (e.status === 401) {
        logout(e.message);
        return;
      }
      setError(
        e.status === 503
          ? "Test payments are disabled on this server."
          : "Payment could not be confirmed. Check My orders before retrying.",
      );
    } finally {
      if (ref.current && !ref.current.open) ref.current.showModal();
      setBusy(false);
    }
  }
  const title = order
    ? "Order details"
    : screen?.changed
      ? "Review your cart"
      : review
        ? "Review order"
        : "My orders";
  return (
    <>
      <button
        hidden={review && !cart?.lines.length}
        className={review ? "primary mt-4 w-full" : "orders-trigger"}
        aria-label={review ? "Review order" : "My orders"}
        disabled={review && (!cart?.ready || state.busy || !!state.error)}
        onClick={start}
      >
        {review ? (
          "Review order"
        ) : (
          <>
            <ReceiptText size={19} />
            <span>My orders</span>
          </>
        )}
      </button>
      <dialog
        ref={ref}
        aria-label={title}
        onCancel={(e) => {
          e.preventDefault();
          if (!busy) close();
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <h2>{title}</h2>
          <button disabled={busy} onClick={close}>
            Close
          </button>
        </div>
        {busy && <p role="status">Please wait…</p>}
        {error && <p role="alert">{error}</p>}
        {screen?.changed && (
          <p className="my-4">
            Your cart or menu changed. Close this review to check prices and
            availability before trying again.
          </p>
        )}
        {screen?.review && (
          <>
            <p className="my-4">
              Payment is separate. Preparation starts only after payment is
              verified.
            </p>
            {screen.review.lines.map((line) => (
              <div
                key={line.id}
                className="flex justify-between gap-3 py-3 border-t border-stone-200"
              >
                <span>
                  {line.quantity} × {line.name}
                </span>
                <strong>{formatPrice(line.amount)}</strong>
              </div>
            ))}
            <button
              className="primary w-full mt-5"
              disabled={busy}
              onClick={() => run(place)}
            >
              {error
                ? "Retry same order"
                : "Place order · " + formatPrice(screen.review.subtotal)}
            </button>
          </>
        )}
        {screen?.list && (
          <>
            <p className="mt-3">
              {screen.list.length ? "Latest 10 orders" : "No orders yet."}
            </p>
            {screen.list.map((item) => (
              <button
                className="w-full mt-3 text-left"
                key={item.id}
                disabled={busy}
                onClick={() =>
                  run(async () =>
                    setScreen({
                      order: await request("orders/" + item.id, token),
                    }),
                  )
                }
              >
                <div className="flex justify-between">
                  <span>#{item.id.slice(0, 8)}</span>
                  <strong>{formatPrice(item.total)}</strong>
                </div>
                {item.status.replaceAll("_", " ")} ·{" "}
                {new Date(item.createdAt).toLocaleString("en-IN")}
              </button>
            ))}
          </>
        )}
        {order && (
          <section className="mt-5">
            <small>Order reference</small>
            <p className="break-all mb-4">{order.summary.id}</p>
            <div aria-live="polite" className="rounded-xl bg-amber-50 p-4 mb-4">
              <strong>
                {order.summary.status === "AWAITING_PAYMENT"
                  ? "Awaiting payment"
                  : order.summary.status.replaceAll("_", " ")}
              </strong>
              {order.summary.paymentStatus === "PENDING" && (
                <p>
                  Waiting for verification before sending this order to the
                  kitchen.
                </p>
              )}
            </div>
            {stage === "AWAITING_PAYMENT" && (
              <PaymentChoice
                key={trackingId}
                orderId={trackingId}
                token={token}
                logout={logout}
                busy={busy}
                update={async () =>
                  setScreen({
                    order: await request("orders/" + trackingId, token),
                  })
                }
              >
                <button
                  disabled={busy}
                  className="primary mb-4 w-full"
                  onClick={pay}
                >
                  Pay with Razorpay · Test mode
                </button>
              </PaymentChoice>
            )}
            {trackingError && (
              <p role="alert">Tracking is temporarily offline. Retrying…</p>
            )}
            <ol className="mb-4" aria-label="Order timeline">
              {order.history?.map((event, i) => (
                <li
                  key={i}
                  className="flex justify-between gap-3 py-2 border-b border-stone-200"
                >
                  <span>{event.status.replaceAll("_", " ")}</span>
                  <time dateTime={event.at}>
                    {new Date(event.at).toLocaleTimeString("en-IN", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </time>
                </li>
              ))}
            </ol>
            {order.lines.map((line, i) => (
              <p className="py-2" key={i}>
                {line.quantity} × {line.name} · {formatPrice(line.unitPrice)}{" "}
                each
              </p>
            ))}
            <strong>Total {formatPrice(order.summary.total)}</strong>
            {!review && (
              <button className="block mt-5" onClick={() => run(recent)}>
                All recent orders
              </button>
            )}
          </section>
        )}
      </dialog>
    </>
  );
}
