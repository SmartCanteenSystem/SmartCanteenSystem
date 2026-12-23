import {visiblePoll} from "./visiblePoll.js";
import React, { useEffect, useState, useRef } from "react";
import { Banknote, Smartphone, RefreshCw } from "lucide-react";
import { Gateway, usePaymentOptions } from "./Gateway";
import { Upi } from "./Upi";
import { request } from "./api";
import { formatPrice } from "./menu";

function useTickets(path, token, logout) {
  const [rows, show] = useState(null),
    [error, report] = useState(""),
    [busy, wait] = useState(false);
  const seq = useRef(0);
  function fail(e) {
    if (e.status === 401) return logout(e.message);
    report(
      {
        400: "Check the details and try again.",
        409: "This request changed or the reference was already used. Check its status before retrying.",
        429: "Wait one minute before issuing a new code.",
      }[e.status] || "Could not confirm the result. Refresh before retrying.",
    );
  }
  async function refresh() {
    const n = ++seq.current;
    try {
      const latest = await request(path, token);
      if (n === seq.current) show(old => JSON.stringify(old) === JSON.stringify(latest) ? old : latest);
    } catch (e) {
      if (n === seq.current) fail(e);
    }
  }
  useEffect(() => {
    const stop = visiblePoll(refresh, 6000);
    return () => {
      stop();
      seq.current++;
    };
  }, [path, token]);
  async function post(url, body, success) {
    if (busy) return;
    wait(true);
    report("");
    try {
      const data = await request(url, token, "POST", body);
      await success?.(data);
    } catch (e) {
      if (url.endsWith("confirm-cash") && e.status === 400)
        report("Incorrect, expired or locked code. Check with the counter.");
      else fail(e);
    } finally {
      await refresh();
      wait(false);
    }
  }
  return { rows, error, busy, refresh, post };
}

export function PaymentChoice({
  orderId,
  token,
  logout,
  update,
  summary,
  pay,
  busy: paying,
}) {
  const path = "payments/" + orderId + "/counter";
  const { rows, error, busy, post, refresh } = useTickets(path, token, logout);
  const options = usePaymentOptions(token);
  const [upi, setUpi] = useState(false),
    [ref, setRef] = useState(""),
    [code, setCode] = useState("");
  const payment = rows?.[0];
  const open = !payment || payment.status === "FAILED";
  const cash = payment?.method === "CASH";
  const expired =
    payment?.expiresAt && Date.parse(payment.expiresAt) <= Date.now();
  return (
    <fieldset disabled={busy || paying} className="payment-box">
      <legend>
        {import.meta.env.MODE === "demo"
          ? "Demo payments · No money charged"
          : "Payment"}
      </legend>
      {error && <p role="alert">{error}</p>}
      <span className="sr-only" role="status" aria-atomic="true">
        {payment && payment.status!=="VERIFIED" &&
          [payment.method,payment.status,payment.expiresAt && !expired?"Code issued":"",expired?"Code expired":""].filter(Boolean).join(" ")}
      </span>
      {!rows ? (
        error ? (
          <button onClick={refresh}>Refresh payment</button>
        ) : (
          <p>Loading payment options…</p>
        )
      ) : payment?.status === "VERIFIED" ? (
        <p>Verified. Updating order…</p>
      ) : (
        <>
          {payment?.status === "FAILED" && (
            <p role="alert">
              UPI rejected · {payment.reason}. Check with staff before paying
              again.
            </p>
          )}
          {(open || payment?.method === "RAZORPAY") && (
            <Gateway summary={summary} mode={options.mode} busy={paying || busy} pay={pay} />
          )}
          {open ? (
            <>
              <div className="methods">
                <button aria-expanded={upi} aria-pressed={upi} onClick={() => setUpi(!upi)}>
                  <Smartphone size={18} />
                  UPI
                </button>
                <button onClick={() => post(path, { method: "CASH" })}>
                  <Banknote size={18} />
                  Pay at counter
                </button>
              </div>
              {upi && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    post(path, { method: "UPI", reference: ref }, () => {
                      setRef("");
                      setUpi(false);
                    });
                  }}
                >
                  <Upi options={options} total={summary.total} orderId={orderId}
                    rejected={payment?.status === "FAILED"} />
                  <label>
                    12-digit UPI reference (UTR)
                    <input
                      inputMode="numeric"
                      required
                      pattern="[0-9]{12}"
                      maxLength={12}
                      value={ref}
                      onChange={(e) => setRef(e.target.value)}
                    />
                  </label>
                  <p>
                    Staff will verify the amount and UTR before preparation.
                  </p>
                  <button disabled={!/^[0-9]{12}$/.test(ref)} className="primary">Submit for review</button>
                </form>
              )}
            </>
          ) : cash ? (
            <>
              <strong>Cash at counter</strong>
              <p>
                Show your order number to staff. After handing over cash, enter
                the code they give you within 5 minutes. Only pay once.
              </p>
              {expired || payment.attempts >= 5 ? (
                <p role="alert">Ask staff for a replacement code.</p>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    post(
                      "payments/" + payment.id + "/confirm-cash",
                      { code },
                      update,
                    );
                    setCode("");
                  }}
                >
                  {payment.expiresAt && (
                    <small>
                      Valid until{" "}
                      {new Date(payment.expiresAt).toLocaleTimeString("en-IN")}{" "}
                      · {5 - payment.attempts} tries left
                    </small>
                  )}
                  <label>
                    Counter code
                    <input
                      required
                      autoComplete="one-time-code"
                      inputMode="numeric"
                      maxLength={6}
                      pattern="[0-9]{6}"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                    />
                  </label>
                  <button className="primary">Confirm cash payment</button>
                </form>
              )}
            </>
          ) : (
            payment.method === "UPI" && (
              <p>UPI · {payment.reference} · Awaiting staff review. Do not pay again.</p>
            )
          )}
        </>
      )}
    </fieldset>
  );
}

function Review({ row, post, busy }) {
  const [reason, setReason] = useState(""),
    [checked, check] = useState(false),
    [receipt, setReceipt] = useState(null);
  const path = "counter/" + row.id;
  const cash = row.method === "CASH";
  useEffect(() => {
    if (!receipt) return;
    const id = setTimeout(
      () => setReceipt(null),
      Math.max(0, Date.parse(receipt.expiresAt) - Date.now()),
    );
    return () => clearTimeout(id);
  }, [receipt]);
  return (
    <article className="counter-ticket">
      <small>
        {row.method} · #{row.orderId.slice(0, 8)}
      </small>
      <h3>{formatPrice(row.paise / 100)}</h3>
      {!cash && <strong>UTR · {row.reference}</strong>}
      <label className="receipt-check">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => check(e.target.checked)}
        />
        {cash
          ? "I received the full cash amount."
          : "I matched the UTR, exact amount and successful credit in the canteen account."}
      </label>
      {cash ? (
        <>
          <button
            className="primary"
            disabled={!checked || busy}
            onClick={() =>
              post(path + "/issue", { cashReceived: true }, (data) => {
                setReceipt(data);
                check(false);
              })
            }
          >
            {row.expiresAt ? "Replace code" : "Issue cash code"}
          </button>
          {receipt && (
            <div role="status">
              Tell this customer only{" "}
              <strong className="otp">{receipt.code}</strong>Valid for 5
              minutes. <button onClick={() => setReceipt(null)}>Hide</button>
            </div>
          )}
          {row.expiresAt && (
            <p>
              Cash already received. A replacement invalidates the previous
              code.
            </p>
          )}
        </>
      ) : (
        <>
          <button
            className="primary"
            disabled={!checked || busy}
            onClick={() =>
              post(path + "/review", { approved: true, creditMatched: true })
            }
          >
            Approve UPI
          </button>
          <label>
            Rejection reason
            <input
              maxLength={160}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
          <button
            disabled={!reason.trim() || busy}
            onClick={() => post(path + "/review", { approved: false, reason })}
          >
            Reject UPI
          </button>
        </>
      )}
    </article>
  );
}

export function Counter({ session, logout, load }) {
  const { rows, error, post, busy, refresh } = useTickets(
    "counter",
    session.token,
    logout,
  );
  const prev = useRef(0);
  useEffect(() => {
    if (rows && rows.length < prev.current) load();
    prev.current = rows?.length || 0;
  }, [rows]);
  return (
    <details className="counter">
      <summary>Counter payments ({rows?.length ?? "…"})</summary>
      <button onClick={refresh}>
        <RefreshCw size={16} /> Refresh payments
      </button>
      {error && <p role="alert">{error}</p>}
      {rows?.length === 0 && <p>No payments awaiting review.</p>}
      <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {rows?.map((row) => (
          <Review key={row.id} {...{ row, post, busy }} />
        ))}
      </section>
    </details>
  );
}
