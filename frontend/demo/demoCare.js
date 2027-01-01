import { orderStore } from "./orderStore.js";
import { demoCart } from "./demoCart.js";
const fail = (status = 409) => {
  throw Object.assign(Error(), { status });
};
export function care(path, token, method, body, menu) {
  const staff = token === "STAFF";
  const store = orderStore(token);
  const data = store.tickets;
  const [route, id, action] = path.split("/");
  if (route === "kitchen" && !staff) fail(403);
  const payments = JSON.parse(localStorage.getItem("demo-counter") || "[]");
  if (path.startsWith("orders?")) {
    const q = new URLSearchParams(path.split("?")[1]);
    const rows = data
      .filter((t) => q.get("refunds") !== "true" || t.refund)
      .filter(
        (t) =>
          q.get("active") !== "true" ||
          (t.summary.paymentStatus === "VERIFIED" &&
            ["PAID", "ACCEPTED", "PREPARING", "READY"].includes(
              t.summary.status,
            )),
      );
    if (q.get("active") === "true")
      rows.sort(
        (a, b) =>
          Number(b.summary.status === "READY") -
          Number(a.summary.status === "READY"),
      );
    const skip = q.has("before")
      ? rows.findIndex((t) => t.summary.id === q.get("before")) + 1
      : 0;
    return rows.slice(skip, skip + 10).map((t) => ({
      ...t.summary,
      firstDish: t.lines[0]?.name,
      quantity: t.lines.reduce((s, x) => s + x.quantity, 0),
      refundStatus: t.refund?.status,
    }));
  }
  if (route === "kitchen" && id === "refunds") {
    if (!staff) fail(403);
    if (!action)
      return data
        .map((t) => t.refund)
        .filter((r) => r && r.status !== "PROCESSED")
        .sort((a,b) => (Date.parse(a.requestedAt)||Infinity) - (Date.parse(b.requestedAt)||Infinity)
          || Date.parse(a.createdAt)-Date.parse(b.createdAt));
    const ticket = data.find((t) => t.refund?.id === action);
    if (!ticket) fail(404);
    const r = ticket.refund;
    if (r.status === "PROCESSED") return;
    const evidence =
      r.method === "RAZORPAY"
        ? "demo-" + action.slice(0, 8)
        : body.reference?.trim();
    if (
      !evidence ||
      (r.method !== "RAZORPAY" && !body.returned) ||
      data.some((t) => t.refund?.evidence === evidence) ||
      payments.some((p) => p.reference === evidence)
    )
      fail();
    Object.assign(r, {
      status: "PROCESSED",
      evidence,
      updatedAt: new Date().toISOString(),
    });
    ticket.summary.paymentStatus = "REFUNDED";
    store.save(ticket);
    return;
  }
  const ticket = data.find((t) => t.summary.id === id);
  if (!ticket) fail(404);
  const s = ticket.summary;
  const attempt = payments.find(
    (p) => p.orderId === id && p.owner === store.owner(ticket) && p.status !== "FAILED",
  );
  const allowed = s.status === "AWAITING_PAYMENT" && !attempt;
  const paid = ["PAID", "ACCEPTED"].includes(s.status);
  if (action === "care")
    return {
      allowed,
      refund: ticket.refund,
      reason: allowed
        ? "Cancel before choosing payment. No charge."
        : paid
          ? "Only staff can cancel paid orders before preparation starts."
          : s.status === "CANCELLED"
            ? "Order cancelled."
            : s.status === "AWAITING_PAYMENT"
              ? "Payment started. Check with staff."
              : "The cancellation window has closed.",
    };
  if (action === "refund") {
    if (staff || method !== "POST" || s.status !== "CANCELLED" || !ticket.refund) fail();
    if (ticket.refund.status !== "PROCESSED" && !ticket.refund.requestedAt) {
      ticket.refund.requestedAt = new Date().toISOString();
      store.save(ticket);
    }
    return;
  }
  if (action === "cancel") {
    if (s.status === "CANCELLED") return;
    if (staff ? !paid : !allowed) fail();
    const at = new Date().toISOString();
    if (staff)
      ticket.refund = {
        id: crypto.randomUUID(),
        method:
          attempt?.method || s.method || (ticket.fixture ? "CASH" : "RAZORPAY"),
        orderId: id,
        paise: Math.round(s.total * 100),
        status: "DUE",
        createdAt: at,
        updatedAt: at,
      };
    s.status = "CANCELLED";
    ticket.history.push({ status: s.status, at });
    store.save(ticket);
    return;
  }
  if (action === "reorder") {
    const cart = demoCart(menu, token, "cart", "GET");
    if (cart.version !== body.cartVersion) fail(412);
    const targets = ticket.lines.map((line) => {
      const current = menu.find((x) =>
        line.itemId ? line.itemId === x.id : line.name === x.name,
      );
      if (
        !current?.available ||
        line.quantity +
          (cart.lines.find((x) => x.itemId === current.id)?.quantity || 0) >
          20
      )
        fail();
      return [current.id, line.quantity];
    });
    for (const [itemId, n] of targets)
      for (let i = 0; i < n; i++)
        demoCart(menu, token, "cart/items", "POST", { itemId });
  }
}
