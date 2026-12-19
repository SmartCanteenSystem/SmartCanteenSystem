
export async function payInTestMode(id, token) {
  const key = "demo-orders-" + token;
  const orders = JSON.parse(localStorage.getItem(key) || "[]");
  const ticket = orders.find(o => o.summary.id === id);
  if (!ticket || ticket.summary.status !== "AWAITING_PAYMENT") return;
  ticket.summary.status = "PAID";
  ticket.summary.paymentStatus = "VERIFIED";
  ticket.simulation = true;
  ticket.history.push({status:"PAID", at: new Date().toISOString()});
  localStorage.setItem(key, JSON.stringify(orders));
}
