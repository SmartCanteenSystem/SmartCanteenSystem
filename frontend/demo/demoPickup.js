const fail = (status) => {
  throw Object.assign(Error(), { status });
};
const digest = async (code) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code)),
    ),
  ).join(".");
export async function demoPickup(path, token, body) {
  const [route, id, action] = path.split("/");
  const staff = route === "kitchen";
  if (staff ? token !== "STAFF" : !token || token === "STAFF") fail(403);
  const key = "demo-orders-" + (staff ? "STUDENT" : token);
  const code = staff
    ? body.code
    : Array.from(
        crypto.getRandomValues(new Uint8Array(16)),
        (x) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[x & 31],
      ).join("");
  const hash = await digest(code);
  const rows = JSON.parse(localStorage.getItem(key) || "[]");
  const t = rows.find((t) =>
    staff ? t.pass?.hash === hash : t.summary.id === id,
  );
  if (!t) fail(404);
  const s = t.summary;
  if (action === "receipt") {
    if (!["VERIFIED", "REFUNDED"].includes(s.paymentStatus)) fail(422);
    const method =
      s.method ||
      t.refund?.method ||
      JSON.parse(localStorage.getItem("demo-counter") || "[]").find(
        (p) => p.orderId === id && p.status === "VERIFIED",
      )?.method ||
      (t.fixture ? "CASH" : "RAZORPAY");
    const refunded = s.paymentStatus === "REFUNDED" ? s.total : 0;
    return {
      summary: { ...s, method },
      lines: t.lines,
      paidAt: t.history.find((h) => h.status === "PAID")?.at || s.createdAt,
      paid: s.total,
      refunded,
      net: s.total - refunded,
    };
  }
  if (staff && t.pass.used) fail(409);
  if (staff && Date.parse(t.pass.expiresAt) <= Date.now()) fail(410);
  if (s.status !== "READY" || s.paymentStatus !== "VERIFIED") fail(422);
  if (!staff) {
    const expiresAt = new Date(Date.now() + 300000).toISOString();
    t.pass = { hash, expiresAt };
    localStorage.setItem(key, JSON.stringify(rows));
    return { code, expiresAt };
  }
  if (action === "collect") {
    s.status = "COLLECTED";
    t.pass.used = true;
    t.history.push({ status: s.status, at: new Date().toISOString() });
    localStorage.setItem(key, JSON.stringify(rows));
  }
  return { id: s.id, lines: t.lines };
}
