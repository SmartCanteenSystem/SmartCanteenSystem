import {visiblePoll} from "./visiblePoll.js";
import {estimate} from "./prep.js";
import React, { useState, useEffect, useRef } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  ScanLine,
  Camera,
  CheckCircle2,
  Handbag,
  RotateCw,
  Copy,
  ChevronRight,
} from "lucide-react";
import { request } from "./api";

const stageLabel = {
  PAID: "Payment received",
  ACCEPTED: "Order accepted",
  PREPARING: "Preparing your food",
  READY: "Ready for pickup",
  COLLECTED: "Collected",
};
const short = (id) => "#" + id.slice(0, 8);
const valid = /^[A-HJ-NP-Z2-9]{16}$/;
const format = (code) => code.match(/.{1,4}/g)?.join(" ");

export function Activity({ token, orders, logout }) {
  const [ticket, set] = useState(null);
  const [stale, warn] = useState(false);
  useEffect(() => {
    let active = true,
      loading = false;
    async function load() {
      if (loading || document.hidden || !navigator.onLine) return;
      loading = true;
      try {
        const rows = await request("orders?active=true", token);
        if (active) {
          warn(false);
          set(
            rows.find((t) => t.status === "READY") ||
              rows.find(
                (t) => stageLabel[t.status] && t.status !== "COLLECTED",
              ) ||
              null,
          );
        }
      } catch (e) {
        if (active) {
          warn(true);
          if (e.status === 401) logout(e.message);
        }
      } finally {
        loading = false;
      }
    }
    const stop = visiblePoll(load,12000);
    window.addEventListener("campus-refresh", load);
    return () => {
      window.removeEventListener("campus-refresh", load);
      active = false;
      stop();
    };
  }, [token]);
  if (!ticket) return null;
  return (
    <button
      className="activity"
      onClick={() => orders.current(false, ticket.id)}
    >
      <span className="live-orb">
        {ticket.status === "READY" ? (
          <ScanLine size={20} />
        ) : (
          <Handbag size={18} />
        )}
      </span>
      <span>
        <span aria-live="polite">{stale ? "Last update · " : ""}{stageLabel[ticket.status]}</span>
        <small>
          {short(ticket.id)} · {ticket.firstDish}
        </small>
      </span>
      <ChevronRight size={18} />
    </button>
  );
}

export function Tracker({ order, token, logout }) {
  const [pass, set] = useState(null),
    [time, tick] = useState(Date.now()),
    [busy, wait] = useState(false),
    [error, report] = useState(""),
    [copied, copy] = useState(false);
  const { id, status, paymentStatus } = order.summary;
  useEffect(() => {
    if (!pass || status !== "READY") return;
    const timer = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [pass, status]);
  if (status === "AWAITING_PAYMENT")
    return <section className="pickup-card"><PrepProgress order={order} /></section>;
  if (paymentStatus !== "VERIFIED" || !stageLabel[status]) return null;
  const remaining = pass
    ? Math.max(0, Math.ceil((Date.parse(pass.expiresAt) - time) / 1000))
    : 0;
  async function generate() {
    wait(true);
    report("");
    copy(false);
    set(null);
    try {
      const next = await request("orders/" + id + "/pickup", token, "POST");
      tick(Date.now());
      set(next);
    } catch (e) {
      if (e.status === 401) logout(e.message);
      else report("Pass unavailable. Check the latest order status.");
    } finally {
      wait(false);
    }
  }
  return (
    <section className="pickup-card">
      <div className="pass-label">
        <strong>{stageLabel[status]}</strong>
        <span>{short(id)}</span>
      </div>
      <PrepProgress order={order} />
      {status === "READY" && (
        <>
          {remaining > 0 ? (
            <div className="boarding">
              <div className="paper-qr">
                <QRCodeSVG
                  value={pass.code}
                  size={180}
                  marginSize={4}
                  level="M"
                  title="Pickup QR code"
                />
              </div>
              <button
                className="copy-code"
                aria-label="Copy pickup code"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(pass.code);
                    copy(true);
                  } catch {
                    report("Read the code to staff at the counter.");
                  }
                }}
              >
                <code>{format(pass.code)}</code>
                {copied ? <CheckCircle2 size={16} /> : <Copy size={16} />}
              </button>
              <p>
                Show only to counter staff · {Math.floor(remaining / 60)}:
                {String(remaining % 60).padStart(2, "0")}
              </p>
            </div>
          ) : (
            <p>
              {pass
                ? "Pass expired. Generate another at the counter."
                : "Generate at the counter. Valid for five minutes, one pickup only."}
            </p>
          )}
          <button
            className={remaining ? "link" : "primary"}
            disabled={busy}
            onClick={generate}
          >
            {remaining ? <RotateCw size={16} /> : <ScanLine size={18} />}
            {busy
              ? "Generating…"
              : pass
                ? "Replace pickup pass"
                : "Show pickup QR"}
          </button>
          {pass && <small>A new pass replaces the previous one.</small>}
          {error && <p role="alert">{error}</p>}
        </>
      )}
    </section>
  );
}

export function Scanner({ token, logout, load }) {
  const [code, write] = useState(""),
    [ticket, set] = useState(null),
    [busy, wait] = useState(false),
    [error, report] = useState(""),
    [done, finish] = useState(""),
    [camera, start] = useState(false);
  const video = useRef(null);
  async function submit(input, collect = false) {
    if (busy) return;
    const value = input.toUpperCase().replace(/[\s-]/g, "");
    finish("");
    report("");
    if (!valid.test(value)) {
      report("Enter the 16 characters shown below the QR code.");
      return;
    }
    wait(true);
    try {
      const result = await request(
        "kitchen/pickup/" + (collect ? "collect" : "check"),
        token,
        "POST",
        { code: value },
      );
      if (collect) {
        finish("Collected · " + short(result.id));
        set(null);
        write("");
        await load();
      } else {
        set(result);
        write(value);
      }
    } catch (e) {
      if (e.status === 401) logout(e.message);
      else
        report(
          {
            404: "Invalid or replaced pass.",
            410: "Pass expired. Ask the customer for a fresh QR.",
            409: "Already collected. Do not hand out another order.",
            422: "Order is no longer eligible.",
          }[e.status] ||
            "Could not verify pickup. Check the ticket before handing over food.",
        );
      set(null);
      write("");
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    if (!camera) return;
    let stop = false,
      stream,
      timer;
    const end = () => {
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
    async function scan() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (stop) {
          end();
          return;
        }
        const player = video.current;
        player.srcObject = stream;
        await player.play();
        const { default: decode } = await import("jsqr");
        if (stop) return;
        const canvas = document.createElement("canvas"),
          ctx = canvas.getContext("2d", { willReadFrequently: true });
        function frame() {
          if (stop) return;
          if (player.readyState >= 2 && player.videoWidth) {
            const n = Math.min(player.videoWidth, player.videoHeight),
              size = Math.min(n, 600);
            canvas.width = canvas.height = size;
            ctx.drawImage(
              player,
              (player.videoWidth - n) / 2,
              (player.videoHeight - n) / 2,
              n,
              n,
              0,
              0,
              size,
              size,
            );
            const qr = decode(
              ctx.getImageData(0, 0, size, size).data,
              size,
              size,
              { inversionAttempts: "dontInvert" },
            );
            if (qr && valid.test(qr.data)) {
              end();
              start(false);
              submit(qr.data);
              return;
            }
          }
          timer = setTimeout(frame, 180);
        }
        frame();
      } catch {
        end();
        if (!stop) {
          start(false);
          report("Camera unavailable. Enter the code below the customer’s QR.");
        }
      }
    }
    scan();
    function hide() {
      if (document.hidden) {
        end();
        start(false);
      }
    }
    document.addEventListener("visibilitychange", hide);
    return () => {
      stop = true;
      end();
      document.removeEventListener("visibilitychange", hide);
    };
  }, [camera]);
  return (
    <details
      className="counter scanner"
      onToggle={(e) => {
        if (!e.currentTarget.open) {
          start(false);
          set(null);
          write("");
          finish("");
          report("");
        }
      }}
    >
      <summary>
        <ScanLine size={20} />
        Scan pickup pass
      </summary>
      {done && <p role="status">{done}</p>}
      {error && <p role="alert">{error}</p>}
      {ticket ? (
        <div>
          <div className="ticket-owner">
            <h3>{short(ticket.id)} · Ready</h3>
            <bdi>{ticket.customerName?.trim() || "Customer"}</bdi>
          </div>
          <p>Match the order number and items before handing over the food.</p>
          {ticket.lines.map((row, i) => (
            <p key={i}>
              {row.quantity} × {row.name}
            </p>
          ))}
          <div className="tools">
            <button
              disabled={busy}
              onClick={() => {
                set(null);
                write("");
              }}
            >
              Back
            </button>
            <button
              className="primary"
              disabled={busy}
              onClick={() => submit(code, true)}
            >
              Confirm collection
            </button>
          </div>
        </div>
      ) : (
        <>
          {camera && <video ref={video} muted playsInline />}
          <button
            disabled={busy}
            onClick={() => {
              finish("");
              report("");
              start(!camera);
            }}
          >
            <Camera size={18} />
            {camera ? "Stop camera" : "Start camera"}
          </button>
          {!camera && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submit(code);
              }}
            >
              <label>
                Pickup code
                <input
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={24}
                  value={code}
                  onChange={(e) => write(e.target.value)}
                  placeholder="XXXX XXXX XXXX XXXX"
                />
              </label>
              <button className="primary" disabled={busy || !code}>
                Check pass
              </button>
            </form>
          )}
        </>
      )}
    </details>
  );
}

const clock = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit", hour12: true,
});

function PrepProgress({order}) {
  const [now, setNow] = useState(Date.now);
  const {status, createdAt} = order.summary;
  const pending = status === "AWAITING_PAYMENT";
  const {minutes, done, cooking, due, left, percent, ready} = estimate(order, now);
  useEffect(() => {
    if (done || pending) return;
    const update = () => setNow(Date.now());
    const timer = setInterval(update, 5000);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [done, pending]);
  const message = pending ? "Prep starts after payment verification"
    : done ? "Preparation complete"
    : left <= 0 ? "Taking a little longer · Waiting for kitchen confirmation"
    : cooking ? "About " + left + " min left"
    : order.queueEstimate ? "About " + left + " min until pickup · " + order.queueEstimate.ordersAhead + " ahead"
    : "Waiting for the kitchen to start";
  return <div className="prep-live">
    <div className="prep-clock">
      <div>Ordered<strong>{clock.format(Date.parse(createdAt))}</strong></div>
      <div>Est. prep<strong>{minutes} min</strong></div>
      {!pending && <div>{done ? "Ready at" : "Est. ready"}
        <strong>{done ? (ready ? clock.format(ready) : "Confirmed") : clock.format(due)}</strong>
      </div>}
    </div>
    {!pending && !done && order.queueEstimate && <small>Queue-based estimate · actual readiness confirmed by kitchen</small>}
    {!pending && <div className="prep-meter" role="progressbar" aria-label="Estimated preparation progress"
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.floor(percent)} aria-valuetext={message}>
      <i style={{width: percent+"%"}} />
    </div>}
    <div aria-live="polite">{message}</div>
  </div>;
}
