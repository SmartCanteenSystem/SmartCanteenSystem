import React, { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { ReceiptText, Printer, Download, X } from "lucide-react";
import { formatPrice } from "./menu";
import { request } from "./api";
import { downloadReceipt, stamp, receiptLines, totals } from "./receipt";

function Paper({ bill }) {
  const s = bill.summary;
  return (
    <div className="bill-paper">
      <div className="bill-brand">
        <ReceiptText size={20} />
        Smart Canteen
      </div>
      <p>MET Nashik · {stamp(bill.paidAt)}</p>
      <p>{s.id}</p>
      <p>
        {s.method} · {s.paymentStatus} · {s.status}
      </p>
      <table>
        <thead>
          <tr>
            <th>Item</th>
            <th>Amount</th>
          </tr>
        </thead>
        <tbody>
          {receiptLines(bill).map((l, i) => (
            <tr key={i}>
              <td>
                {l.name}
                <span>
                  {l.quantity} × {formatPrice(l.unitPrice)}
                </span>
              </td>
              <td>{formatPrice(l.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="bill-total">
        {totals(bill).map(([label, value]) => (
          <div key={label}>
            <span>{label}</span>
            <b>{value < 0 ? "−" + formatPrice(-value) : formatPrice(value)}</b>
          </div>
        ))}
      </div>
      {s.refundStatus && <p>Refund status · {s.refundStatus}</p>}
    </div>
  );
}
export function Receipt({ order, token, logout }) {
  const dialog = useRef(null),
    sequence = useRef(0);
  const [bill, set] = useState(null),
    [busy, wait] = useState(false),
    [error, report] = useState("");
  const { id, paymentStatus, refundStatus, status } = order.summary;
  async function open() {
    const ticket = ++sequence.current;
    wait(true);
    report("");
    try {
      const b = await request("orders/" + id + "/receipt", token);
      if (ticket === sequence.current && dialog.current) {
        set(b);
        if (!dialog.current.open) dialog.current.showModal();
      }
    } catch (e) {
      if (ticket !== sequence.current) return;
      if (e.status === 401) logout(e.message);
      else report("Receipt unavailable. Reopen to try again.");
    } finally {
      if (ticket === sequence.current) wait(false);
    }
  }
  useEffect(() => {
    if (dialog.current?.open) {
      set(null);
      open();
    }
  }, [id, paymentStatus, refundStatus, status]);
  if (!["VERIFIED", "REFUNDED"].includes(paymentStatus)) return null;
  async function download() {
    wait(true);
    try {
      await downloadReceipt(bill);
    } catch {
      report("PDF export failed. Use Print to save a copy.");
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <button className="receipt-open" onClick={open} disabled={busy}>
        <ReceiptText size={17} /> View receipt
      </button>
      {error && !bill && <p role="alert">{error}</p>}
      <dialog
        className="bill-dialog"
        ref={dialog}
        aria-label="Digital receipt"
        onClose={() => {
          sequence.current++;
          wait(false);
          set(null);
          report("");
        }}
      >
        <div className="sheet-head">
          <h2>Receipt</h2>
          <button
            aria-label="Close receipt"
            onClick={() => dialog.current.close()}
          >
            <X size={18} />
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
        {bill && (
          <>
            <Paper bill={bill} />
            <div className="bill-actions">
              <button onClick={() => window.print()}>
                <Printer size={16} />
                Print
              </button>
              <button disabled={busy} className="primary" onClick={download}>
                <Download size={16} />
                Download PDF
              </button>
            </div>
            {createPortal(
              <div className="print-bill">
                <Paper bill={bill} />
              </div>,
              document.body,
            )}
          </>
        )}
      </dialog>
    </>
  );
}
