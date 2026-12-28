import {WriteReview} from "./Reviews";
import {createPortal} from "react-dom";
import {useOffline,ConnectionNotice} from "./Connection";
import {prepDuration} from "./prep.js";
import {visiblePoll} from "./visiblePoll.js";
import {rememberScreen} from "./resume";
import { Stars, Offer, changed } from "./Campus";
import { payable } from "./campus";
import { ChooseTime, PickupTime } from "./Planner";
import { Tracker } from "./Pickup";
import { Receipt } from "./Receipt";
import { History, Care } from "./OrderCare";
import { PaymentChoice } from "./Counter";
import { useGateway } from "./Gateway";
import { openCheckout } from "./checkout";
import { ReceiptText,X } from "lucide-react";
import React, { useRef, useState, useEffect } from "react";
import { formatPrice } from "./menu";
import { request } from "./api";

export function Orders({ state, review = false, closeCart, openCart }) {
  const { token, logout, refresh, cart } = state;
  const ref = useRef(null);
  const offline = useOffline();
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
      if (e.status === 422) {
        setScreen({ unavailable: true });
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
  async function recent(refunds = false, existing = []) {
    const next = await request(
      "orders?refunds=" +
        refunds +
        (existing.length ? "&before=" + existing.at(-1).id : ""),
      token,
    );
    const list = Array.from(
      new Map([...existing, ...next].map((row) => [row.id, row])).values(),
    );
    setScreen({ list, refunds, more: next.length === 10 });
  }
  React.useImperativeHandle(review ? null : state.orders, () => start);
  function start(refunds = false, id = null) {
    state.dismissResume?.();
    if (review) rememberScreen("cart");
    else if(id) rememberScreen(id);
    setScreen(null);
    ref.current.showModal();
    run(async () => {
      if (!review && id)
        return setScreen({ order: await request("orders/" + id, token) });
      if (!review) return recent(refunds);
      const [data, plan] = await Promise.all([
        request("orders/review", token),
        request("orders/service", token),
      ]);
      if (!data.cart.ready) {
        setScreen({ changed: true });
        await refresh();
        return;
      }
      setScreen({
        review: data.cart,
        penalty: data.penalty,
        wallet: data.wallet,
        plan,
        payload: { requestId: crypto.randomUUID(), reviewId: data.reviewId },
      });
    });
  }
  const gateway = useGateway(token, !!screen?.review);
  const canPayOnline = gateway === "test" || gateway === "live";
  const reviewedTotal=screen?.review ? payable(screen.review.subtotal,screen.payload.coupon)+(screen.penalty?.amount||0):0;
  const needsAcceptance=screen?.penalty && (screen.penalty.pendingOrder || screen.payload.acceptedPenalty!==screen.penalty.amount);
  const directCheckout = canPayOnline && screen?.review &&
    Math.round(reviewedTotal*100) >= 100;
  async function place(direct = false) {
    // A lost POST response may already have created the order.
    rememberScreen("orders");
    const order = await request("orders", token, "POST", screen.payload);
    rememberScreen(order.summary.id);
    setScreen({ order });
    await refresh();
    if (direct && directCheckout && order.summary.status === "AWAITING_PAYMENT" &&
        order.summary.paymentStatus === "PENDING" && !order.summary.method) {
      const reviewed = reviewedTotal;
      if (Math.round(reviewed * 100) !== Math.round(order.summary.total * 100)) {
        setError("Total changed. Review the order before paying.");
        return;
      }
      await pay(gateway, false, order);
    }
  }
  function close() {
    rememberScreen(null);
    ref.current.close();
    setScreen(null);
    if (screen?.order) closeCart?.();
  }
  const order = screen?.order;
  const trackingId = order?.summary.id;
  const stage = order?.summary.status;
  useEffect(()=>{
    if(trackingId) rememberScreen(trackingId);
  },[trackingId]);
  useEffect(() => {
    if (stage) changed();
    if (stage && stage!=="AWAITING_PAYMENT") setError("");
  }, [trackingId, stage, order?.summary.refundStatus]);
  const [trackingError, report] = useState(false);
  useEffect(() => {
    report(false);
    if (
      busy ||
      !trackingId ||
      stage === "COLLECTED" ||
      (stage === "CANCELLED" &&
        (!order.summary.refundStatus ||
          order.summary.refundStatus === "PROCESSED"))
    )
      return;
    let active = true,
      running = false;
    const stop = visiblePoll(async () => {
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
    }, 8000, false);
    return () => {
      active = false;
      stop();
    };
  }, [trackingId, stage, token, busy, order?.summary.refundStatus]);
  async function pay(mode, checkOnly=false, target=order) {
    const trackingId = target.summary.id;
    if (busy) return;
    if (mode==="live" && !checkOnly && !window.confirm(
      "Real payment of "+formatPrice(target.summary.total)+" via Razorpay. Continue only if you have not already paid.")) return;
    setBusy(true);
    setError("");
    try {
      let message="";
      if (checkOnly) {
        const {result}=await request("payments/"+trackingId+"/check",token,"POST");
        message=result==="WAIT"?"Wait 30 seconds before checking again.":
          result==="NOT_ELIGIBLE"?"Check again two minutes after starting payment.":
          "Payment is still pending. If debited, do not pay again.";
      } else {
        const outcome=await openCheckout(trackingId,token,()=>{
          ref.current.close();
          closeCart?.();
        },mode,Math.round(target.summary.total*100));
        if(outcome==="dismissed") message=mode==="test"
          ? "Test checkout closed. Resume this order to try again."
          : "Checkout closed. If debited, check payment status before retrying.";
        else message="Waiting for payment verification. Keep this order open for updates.";
      }
      const latest=await request("orders/"+trackingId,token);
      setScreen({order:latest});
      if(latest.summary.status==="AWAITING_PAYMENT") setError(message);
    } catch(e) {
      if(e.status===401) { logout(e.message); return; }
      try {
        const latest=await request("orders/"+trackingId,token);
        setScreen({order:latest});
        if(latest.summary.status!=="AWAITING_PAYMENT") return;
      } catch { /* The tracker retries when connectivity returns. */ }
      setError("Payment unconfirmed. If debited, do not pay again. Check My orders or contact the counter.");
    } finally {
      setBusy(false);
      if (ref.current?.isConnected && !ref.current.open) ref.current.showModal();
    }
  }
  // Recover a lost callback even if no webhook reached the server. One
  // lookup per pending order, never another checkout or capture request.
  const checked = useRef(null);
  const pendingGateway = stage === "AWAITING_PAYMENT" &&
    order?.summary.paymentStatus === "PENDING" && order.summary.method === "RAZORPAY";
  useEffect(() => {
    if (!pendingGateway || checked.current === trackingId) return;
    const timer = setTimeout(() => {
      if (document.hidden || !ref.current?.open) return;
      checked.current = trackingId;
      request("payments/"+trackingId+"/check",token,"POST")
        .catch(() => {}); // The order tracker still polls and manual lookup remains available.
    }, 125000);
    return () => clearTimeout(timer);
  }, [pendingGateway, trackingId, token]);
  const title = order
    ? "Order details"
    : screen?.changed
      ? "Review your cart"
      : review
        ? "Review order"
        : screen?.refunds
          ? "My refunds"
          : "My orders";
  return (
    <>
      <button
        hidden={review && !cart?.lines.length}
        className={review ? "primary mt-4 w-full" : "orders-trigger"}
        aria-label={review ? "Review order" : "My orders"}
        disabled={review && (offline || !cart?.ready || state.busy || !!state.error)}
        onClick={() => start(false)}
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
      {/* Checkout closes the cart. Keep the returning modal outside that hidden subtree. */}
      {createPortal(<dialog
        ref={ref}
        className="order-panel"
        aria-label={title}
        onCancel={(e) => {
          e.preventDefault();
          if (!busy) close();
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <h2>{title}</h2>
          <button aria-label="Close" className="close-x" disabled={busy} onClick={close}>
            <X size={20}/>
          </button>
        </div>
        <div className="sr-only" role="status" aria-atomic="true">
          {order && "Order "+trackingId.slice(0,8)+". "+stage.replaceAll("_"," ")+
            ". Payment "+order.summary.paymentStatus+
            (order.summary.refundStatus?". Refund "+order.summary.refundStatus:"")}
        </div>
        {(screen?.review || (order && stage!=="CANCELLED")) && <CheckoutSteps stage={stage}/>}
        <ConnectionNotice/>
        {busy && <p>Please wait…</p>}
        {error && <p role="alert">{error}</p>}
        {screen?.unavailable && (
          <p role="alert">
            Kitchen paused, slot full or pickup time expired. Your cart is saved. Close and
            review again.
          </p>
        )}
        {screen?.changed && (
          <p role="alert" className="my-4">
            Your cart, coupon or menu changed. Close this review to check prices
            and availability before trying again.
          </p>
        )}
        {screen?.review && (
          <>
            <section className="prep-summary">
              <strong>Estimated prep · {prepDuration(screen.review.lines)} min</strong>
              <div>Preparation starts after payment verification. Queue time may vary.</div>
              {screen.payload.pickupAt && Date.parse(screen.payload.pickupAt)-Date.now()<prepDuration(screen.review.lines)*60000 &&
                <b role="status">This slot is too soon for the full prep time. Choose a later break for on-time pickup.</b>}
            </section>
            <ChooseTime
              plan={screen.plan}
              value={screen.payload.pickupAt}
              disabled={busy || !!error}
              choose={(pickupAt) =>
                setScreen({
                  ...screen,
                  payload: { ...screen.payload, pickupAt },
                })
              }
            />
            {screen.plan.accepting && (
              <Offer
                wallet={screen.wallet}
                subtotal={screen.review.subtotal}
                selected={!!screen.payload.coupon}
                disabled={busy || !!error}
                choose={(coupon) =>
                  setScreen({
                    ...screen,
                    payload: { ...screen.payload, coupon, acceptedPenalty: undefined },
                  })
                }
              />
            )}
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
            {screen.penalty && <section className="fee-note">
              <strong>Review penalty · {formatPrice(screen.penalty.amount)}</strong>
              {screen.penalty.pendingOrder ? <>
                <p>This fee is already on an unpaid order. Pay or cancel it before placing another.</p>
                <button type="button" onClick={()=>{close();closeCart?.();state.orders.current(false,screen.penalty.pendingOrder)}}>Open unpaid order</button>
              </> : <>
                <p>An admin confirmed a review violation after 3 reports. Contact the counter to dispute it. If cancelled unpaid, this fee carries over.</p>
                <label><input type="checkbox" disabled={busy} checked={!needsAcceptance}
                  onChange={e=>setScreen({...screen,payload:{...screen.payload,acceptedPenalty:e.target.checked?screen.penalty.amount:undefined}})}/> I accept the total of {formatPrice(reviewedTotal)}</label>
              </>}
            </section>}
            {screen.payload.coupon && (
              <p className="discount-line">
                CAMPUS10 <b>−₹10</b>
              </p>
            )}
            {canPayOnline && !directCheckout && <p>Razorpay needs at least ₹1. Choose UPI or cash after placing this order.</p>}
            {directCheckout && !error && (
              <div className="mt-5">
                <button type="button" className="primary w-full"
                  disabled={offline || busy || !!needsAcceptance || (screen.plan.remaining===0 && !screen.payload.pickupAt) || !screen.plan.accepting}
                  onClick={() => run(() => place(true))}>
                  Place &amp; pay with Razorpay
                  {" · " + formatPrice(reviewedTotal)}
                </button>
                <p className="mt-2 text-sm">
                  {gateway === "test" ? "Test mode · No real charge." : "Real payment · Verified automatically."} No UTR required.
                </p>
                <p className="mt-3 text-sm">Prefer UPI or cash? Use the button below and choose how to pay.</p>
              </div>
            )}
            <button
              className={directCheckout && !error ? "w-full mt-2" : "primary w-full mt-5"}
              disabled={offline || busy || !!needsAcceptance || (screen.plan.remaining===0 && !screen.payload.pickupAt) || !screen.plan.accepting}
              onClick={() => run(place)}
            >
              {error
                ? "Retry same order"
                : "Place order · " +
                  formatPrice(
                    reviewedTotal,
                  )}
            </button>
          </>
        )}
        {screen?.list && (
          <History
            screen={screen}
            busy={busy}
            more={() => run(() => recent(screen.refunds, screen.list))}
            open={(id) =>
              run(async () =>
                setScreen({ order: await request("orders/" + id, token) }),
              )
            }
          />
        )}
        {order && (
          <section className="mt-5">
            <Tracker
              key={trackingId}
              order={order}
              token={token}
              logout={logout}
            />
            <Receipt order={order} token={token} logout={logout} />
            <small>Order reference · #{trackingId.slice(0,8)}</small>
            <PickupTime ticket={order.summary} />
            <p className="break-all mb-4 text-xs">{order.summary.id}</p>
            <div className="rounded-xl bg-amber-50 p-4 mb-4">
              <strong>
                {order.summary.status === "AWAITING_PAYMENT"
                  ? "Awaiting payment"
                  : order.summary.status.replaceAll("_", " ")}
              </strong>
              {stage === "AWAITING_PAYMENT" &&
                order.summary.paymentStatus === "PENDING" && (
                  <p>
                    Choose one payment method below. Your order goes to the kitchen after verification.
                  </p>
                )}
            </div>
            {!offline && stage === "AWAITING_PAYMENT" && (
              <PaymentChoice
                key={trackingId + ":" + order.summary.method}
                orderId={trackingId}
                token={token}
                logout={logout}
                busy={busy}
                update={async () =>
                  setScreen({
                    order: await request("orders/" + trackingId, token),
                  })
                }
                summary={order.summary}
                pay={pay}
              />
            )}
            {trackingError && (
              <p role="alert">Tracking is temporarily offline. Retrying…</p>
            )}
            <details className="order-log">
              <summary>Order timeline</summary>
              <ol className="mb-4" aria-label="Order timeline">
              {order.history?.map((event, i) => (
                <li
                  key={i}
                  className="flex justify-between gap-3 py-2 border-b border-stone-200"
                >
                  <span>{event.status.replaceAll("_", " ")}</span>
                  <time dateTime={event.at}>
                    {new Date(event.at).toLocaleTimeString("en-IN", {
                      timeZone: "Asia/Kolkata", hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </time>
                </li>
              ))}
              </ol>
            </details>
            {stage === "COLLECTED" && <h3>Rate your food</h3>}
            {order.lines.map((line, i) => (
              <div key={line.lineId ?? i}>
                <p className="py-2">
                  {line.quantity} × {line.name} · {formatPrice(line.unitPrice)}{" "}
                  each
                </p>
                {stage === "COLLECTED" && line.lineId != null && (
                  <><Stars
                    line={line}
                    token={token}
                    id={trackingId}
                    logout={logout}
                  />
                  {line.itemId!=null && <WriteReview key={trackingId+":"+line.lineId} line={line} token={token} id={trackingId}/>}</>
                )}
              </div>
            ))}
            {order.summary.reviewPenalty>0 && <p>Review penalty · {formatPrice(order.summary.reviewPenalty)}</p>}
            {order.summary.coupon && (
              <p className="discount-line">
                CAMPUS10 <b>−₹10</b>
              </p>
            )}
            <strong>Total {formatPrice(order.summary.total)}</strong>
            <Care
              key={trackingId}
              order={order}
              state={state}
              busy={busy}
              onUpdate={async () =>
                setScreen({
                  order: await request("orders/" + trackingId, token),
                })
              }
              onCart={() => {
                close();
                openCart();
              }}
            />
            {!review && (
              <button className="block mt-5" onClick={() => run(recent)}>
                All recent orders
              </button>
            )}
          </section>
        )}
      </dialog>, document.body)}
    </>
  );
}

function CheckoutSteps({stage}) {
  const step = !stage ? 0 : stage==="AWAITING_PAYMENT" ? 1 :
    ["READY","COLLECTED"].includes(stage) ? 3 : 2;
  const next = {
    PAID:"Payment verified. The kitchen will accept your order next.",
    ACCEPTED:"Order accepted. You can close this window and track it in My orders.",
    PREPARING:"Wait for Ready before going to the pickup counter.",
    READY:"At the counter, show your pickup QR to staff.",
    COLLECTED:"Picked up. Your receipt is available in My orders."
  };
  return <>
    <ol className="checkout-steps" aria-label="Checkout progress">
      {["Review","Pay","Kitchen","Pickup"].map((label,i)=>
        <li key={label} aria-current={i===step?"step":undefined} data-complete={i<step || stage==="COLLECTED"}>
          <span>{i<step || stage==="COLLECTED"?"✓":i+1}</span>{label}
        </li>)}
    </ol>
    {next[stage] && <p className="next-step">{next[stage]}</p>}
  </>;
}
