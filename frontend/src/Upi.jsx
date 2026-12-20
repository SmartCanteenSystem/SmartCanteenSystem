import React, { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Copy } from "lucide-react";
import { formatPrice } from "./menu";
import { upiLink } from "./upiLink";

export function Upi({ options, total, orderId, rejected }) {
  const [copy, setCopy] = useState("Copy UPI ID");
  if (options.mode === "demo")
    return <p>Use a made-up 12-digit number. Do not send money.</p>;
  if (rejected) return <p>Check with staff before paying again. You can correct your UTR below.</p>;
  if (options.mode === "loading") return <p>Loading UPI details…</p>;
  const uri = upiLink(options, total, orderId);
  if (!uri) return <p>Pay {formatPrice(total)} using the canteen counter QR. Already paid? Enter your UTR below.</p>;
  return <div className="upi-panel">
    <strong>Pay {formatPrice(total)} via UPI</strong>
    <QRCodeSVG value={uri} size={192} marginSize={4} level="M"
      title={"Pay " + options.payee + " " + formatPrice(total)} />
    <strong>{options.payee}</strong>
    <span className="break-all">{options.upiId}</span>
    <button type="button" className="link" onClick={async () => {
      try {
        await navigator.clipboard.writeText(options.upiId);
        setCopy("Copied");
      } catch { setCopy("Select the ID above to copy"); }
    }}><Copy size={15}/><span aria-live="polite">{copy}</span></button>
    <p>Check the recipient and amount in your UPI app. Pay only once.</p>
    <a className="primary" href={uri}>Open UPI app</a>
  </div>;
}
