import {prepDuration} from "./prep.js";
import {ConnectionNotice} from "./Connection";
import {visiblePoll} from "./visiblePoll.js";
import { ShoppingBag,X } from "lucide-react";
import React, { useEffect, useState, useRef } from "react";
import { Orders } from "./Orders";
import { request } from "./api";
import { formatPrice } from "./menu";

export function useCart(session, logout) {
  const enabled = ["STUDENT", "CUSTOMER", "TEACHER"].includes(
    session.user.role,
  );
  const [cart, setCart] = useState(null),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState("");
  const lock = useRef(false),
    sequence = useRef(0);
  async function refresh() {
    if (!enabled || lock.current) return;
    const id = ++sequence.current;
    try {
      const value = await request("cart", session.token);
      if (id === sequence.current) {
        setCart(old=>JSON.stringify(old)===JSON.stringify(value)?old:value);
        setError("");
      }
    } catch (e) {
      if (id !== sequence.current) return;
      if (e.status === 401) logout(e.message);
      else setError("Could not load the cart. Refresh to try again.");
    }
  }
  useEffect(() => {
    if (!enabled) return;
    const stop = visiblePoll(refresh, 15000);
    return () => {
      stop();
      sequence.current++;
    };
  }, [session.token]);
  async function change(method, line, data, notice) {
    if (lock.current) return;
    lock.current = true;
    sequence.current++;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const next = await request(
        "cart/items" + (line ? "/" + line.id : ""),
        session.token,
        method,
        data,
        line ? cart.version : null,
      );
      setCart(next);
      setMessage(notice);
    } catch (e) {
      if (e.status === 401) {
        logout(e.message);
        return;
      }
      lock.current = false;
      await refresh();
      setError(
        {
          409: "This dish is unavailable or the limit of 20 was reached.",
          412: "The cart or price changed. Review the latest values.",
          404: "This entry was removed.",
        }[e.status] || "Check your cart before trying again.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function add(row) {
    return change(
      "POST",
      null,
      { itemId: row.id, quantity: 1 },
      row.name + " added to cart.",
    );
  }
  const cartDialog = useRef(null);
  return {
    cartDialog,
    openCart: () => {
      refresh();
      cartDialog.current?.showModal();
    },
    token: session.token,
    logout,
    enabled,
    cart,
    busy,
    message,
    error,
    refresh,
    add,
    change,
  };
}

export function CartButton({ state }) {
  const { cart, busy, refresh, message, error, change } = state;
  const ref = state.cartDialog;
  function adjust(line, count, accept = false) {
    change(
      "PUT",
      line,
      { quantity: count, ...(accept ? { acceptedPrice: line.price } : {}) },
      accept ? "Price confirmed." : "Quantity updated.",
    );
  }
  return (
    <>
      <Orders openCart={() => ref.current.showModal()} state={state} />
      <button
        className="primary cart-trigger"
        aria-label={"Cart (" + (cart?.count ?? 0) + ")"}
        onClick={state.openCart}
      >
        <ShoppingBag size={19} />
        <span>Cart</span>
        {!!cart?.count && <b>{cart.count}</b>}
      </button>
      <dialog ref={ref} aria-labelledby="cart-heading" className="cart-panel">
        <div className="flex items-center justify-between gap-2">
          <h2 id="cart-heading">Your cart</h2>
          <button aria-label="Close cart" className="close-x" onClick={() => ref.current.close()}><X size={20}/></button>
        </div>
        <p className="mt-2" aria-live="polite">
          {message}
        </p>
        {error && (
          <p role="alert">
            {error} <button onClick={refresh}>Refresh cart</button>
          </p>
        )}
        {!cart ? (
          !error && <p>Loading cart…</p>
        ) : !cart.lines.length ? (
          <div className="py-6">
            <p>Your cart is empty.</p>
            <button
              className="primary mt-4"
              onClick={() => ref.current.close()}
            >
              Browse menu
            </button>
          </div>
        ) : (
          <>
            {cart.lines.map((line) => (
              <section key={line.id} className="border-t border-stone-200 py-4">
                <div className="flex justify-between gap-3">
                  <strong>{line.name}</strong>
                  <strong>
                    {line.available ? formatPrice(line.amount) : "Unavailable"}
                  </strong>
                </div>
                <p>{formatPrice(line.price)} each</p>
                {!line.available ? (
                  <p className="danger">
                    Remove this dish to continue. It is excluded from the
                    subtotal.
                  </p>
                ) : (
                  <>
                    {line.priceChanged && (
                      <div className="rounded-xl bg-amber-50 p-3 my-2">
                        Price changed from {formatPrice(line.savedPrice)} to{" "}
                        {formatPrice(line.price)}.
                        <button
                          disabled={busy}
                          onClick={() => adjust(line, line.quantity, true)}
                        >
                          Accept new price
                        </button>
                      </div>
                    )}
                    <div className="flex items-center gap-3 mt-3">
                      <button
                        aria-label={"Decrease " + line.name}
                        disabled={busy || line.quantity === 1}
                        onClick={() => adjust(line, line.quantity - 1)}
                      >
                        −
                      </button>
                      <span>{line.quantity}</span>
                      <button
                        aria-label={"Increase " + line.name}
                        disabled={busy || line.quantity >= 20}
                        onClick={() => adjust(line, line.quantity + 1)}
                      >
                        +
                      </button>
                    </div>
                  </>
                )}
                <button
                  className="danger mt-2"
                  disabled={busy}
                  onClick={() =>
                    change("DELETE", line, undefined, line.name + " removed.")
                  }
                >
                  Remove
                </button>
              </section>
            ))}
            <div className="border-t border-stone-200 flex justify-between pt-4">
              <strong>Subtotal</strong>
              <strong>{formatPrice(cart.subtotal)}</strong>
            </div>
            <ConnectionNotice/>
            {cart.ready && <div className="prep-summary">Estimated prep · <b>{prepDuration(cart.lines)} min</b></div>}
            <p className="mt-3">
              {cart.ready
                ? import.meta.env.MODE === "demo"
                  ? "Saved in this demo browser."
                  : "Saved to your account."
                : "Review the highlighted items to continue."}
            </p>
          </>
        )}
        <Orders
          openCart={() => ref.current.showModal()}
          state={state}
          review
          closeCart={() => ref.current.close()}
        />
      </dialog>
    </>
  );
}
