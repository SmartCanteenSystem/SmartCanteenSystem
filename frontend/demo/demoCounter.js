// Local rehearsal only. No transfer, banking connection or real receipt.
const key = "demo-counter";
function fail(status = 409) {
  throw Object.assign(new Error("Demo request failed"), { status });
}
async function digest(str) {
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str)),
    ),
  ).join("-");
}
export async function demoCounter(path, token, method, body) {
  const snapshot = localStorage.getItem(key);
  const rows = JSON.parse(snapshot || "[]");
  function checkFresh() {
    if (snapshot !== localStorage.getItem(key)) fail();
  }
  const save = () => localStorage.setItem(key, JSON.stringify(rows));
  const [prefix, id, op] = path.split("/");
  if (prefix === "counter" && token !== "STAFF") fail(403);
  if (["review", "issue"].includes(op) && prefix !== "counter") fail(403);
  const visible = ({ hash, owner, issued, ...row }) => row;
  if (path === "counter")
    return rows.filter((r) => r.status === "PENDING").map(visible);
  if (op === "counter") {
    const history = rows.filter((r) => r.orderId === id && r.owner === token);
    if (method === "GET") return history.slice(0, 1).map(visible);
    if (!["CASH", "UPI"].includes(body.method)) fail(400);
    if (body.method === "UPI" && !/^[0-9]{12}$/.test(body.reference ?? "")) fail(400);
    const order = JSON.parse(
      localStorage.getItem("demo-orders-" + token) || "[]",
    ).find((o) => o.summary.id === id);
    if (
      !order ||
      order.summary.status !== "AWAITING_PAYMENT" ||
      history[0]?.status === "PENDING"
    )
      fail();
    if (
      body.method === "UPI" &&
      rows.some((r) => r.reference === body.reference)
    )
      fail();
    rows.unshift({
      ...body,
      owner: token,
      orderId: id,
      id: crypto.randomUUID(),
      status: "PENDING",
      attempts: 0,
      paise: Math.round(order.summary.total * 100),
    });
    save();
    return;
  }
  const row = rows.find((r) => r.id === id && r.status === "PENDING");
  if (!row) fail();
  if (op === "issue" && row.method === "CASH" && body.cashReceived) {
    if (Date.now() - row.issued < 60000) fail(429);
    const code = String(
      100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000),
    );
    row.issued = Date.now();
    row.expiresAt = new Date(row.issued + 300000).toISOString();
    row.hash = await digest(id + code);
    checkFresh();
    row.attempts = 0;
    save();
    return { code, expiresAt: row.expiresAt };
  }
  if (op === "confirm-cash" && row.method === "CASH" && row.owner === token) {
    if (
      !row.hash ||
      row.attempts >= 5 ||
      Date.now() >= Date.parse(row.expiresAt)
    )
      fail(400);
    const hash = await digest(id + body.code);
    checkFresh();
    if (row.hash !== hash) {
      row.attempts++;
      save();
      fail(400);
    }
    delete row.hash;
  } else if (op === "review" && row.method === "UPI") {
    if (!body.approved) {
      row.status = "FAILED";
      row.reason = body.reason;
      save();
      return;
    }
    if (!body.creditMatched) fail(400);
  } else fail();
  const orderKey = "demo-orders-" + row.owner;
  const orders = JSON.parse(localStorage.getItem(orderKey) || "[]");
  const ticket = orders.find((o) => o.summary.id === row.orderId);
  if (!ticket || ticket.summary.status !== "AWAITING_PAYMENT") fail();
  row.status = "VERIFIED";
  ticket.summary.status = "PAID";
  ticket.summary.paymentStatus = "VERIFIED";
  ticket.simulation = true;
  ticket.history.push({ status: "PAID", at: new Date().toISOString() });
  localStorage.setItem(orderKey, JSON.stringify(orders));
  save();
}
