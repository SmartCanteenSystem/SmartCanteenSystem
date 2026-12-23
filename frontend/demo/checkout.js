
export async function openCheckout(id, token) {
  const key = "demo-orders-" + token;
  const orders = JSON.parse(localStorage.getItem(key) || "[]");
  const ticket = orders.find(o => o.summary.id === id);
  if (!ticket || ticket.summary.status !== "AWAITING_PAYMENT") return;
  const pending = JSON.parse(localStorage.getItem("demo-counter") || "[]")
    .some(row => row.orderId === id && row.status === "PENDING");
  if (pending) throw Object.assign(Error("Counter payment pending"), {status:409});
  ticket.summary.status = "PAID";
  ticket.summary.paymentStatus = "VERIFIED";
  ticket.simulation = true;
  ticket.history.push({status:"PAID", at: new Date().toISOString()});
  localStorage.setItem(key, JSON.stringify(orders));
}
