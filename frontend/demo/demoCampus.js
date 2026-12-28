import { dailyShares } from "../src/shares.js";
import seed from "./seed.json" with { type: "json" };
const read = (token) =>
  JSON.parse(localStorage.getItem("demo-orders-" + token) || "[]");
const collected = (t) =>
  t.summary.status === "COLLECTED" && t.summary.paymentStatus === "VERIFIED";
const fail = (status) => {
  throw Object.assign(Error(), { status });
};
export function campus(token, student) {
  const rows = read(token);
  const past = rows.filter(collected);
  const used = rows.filter(
    (t) => t.summary.coupon && t.summary.status !== "CANCELLED",
  ).length;
  const wallet = {
    student,
    pickups: past.length,
    coupons: student ? Math.max(0, Math.floor(past.length / 3) - used) : 0,
  };
  const updates = rows
    .map((t) => ({
      id: t.summary.id,
      status: t.summary.status,
      refund: t.refund?.status,
      at: t.refund?.updatedAt || t.history.at(-1)?.at || t.summary.createdAt,
    }))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, 20);
  const rated = new Map();
  for (const t of past)
    for (const line of t.lines) {
      const id =
        line.itemId ?? seed.items.find((i) => i.name === line.name)?.id;
      if (!id) continue;
      const score = rated.get(id) || { sum: 0, count: 0, orders: 0 };
      if (line.stars) {
        score.sum += line.stars;
        score.count++;
      }
      score.orders++;
      rated.set(id, score);
    }
  const avg = (s) => (s.count ? s.sum / s.count : 0);
  const favourites = [...rated]
    .filter(([, s]) => !s.count || avg(s) >= 4)
    .sort(([, a], [, b]) => avg(b) - avg(a) || b.orders - a.orders)
    .map(([id]) => id)
    .slice(0, 20);
  const tickets = Object.keys(localStorage)
    .filter((key) => key.startsWith("demo-orders-"))
    .flatMap((key) => JSON.parse(localStorage.getItem(key) || "[]"));
  return {
    wallet,
    updates,
    favourites,
    today: dailyShares(tickets, seed.items),
  };
}
export function rate(path, token, body) {
  const [, id, , line] = path.split("/");
  const rows = read(token);
  const ticket = rows.find((t) => t.summary.id === id);
  if (!ticket || !collected(ticket) || !ticket.lines[Number(line) - 1])
    fail(404);
  if (!Number.isInteger(body.stars) || body.stars < 1 || body.stars > 5)
    fail(400);
  ticket.lines[Number(line) - 1].stars = body.stars;
  localStorage.setItem("demo-orders-" + token, JSON.stringify(rows));
}
export function sampleRewards(owner="STUDENT") {
  const rows = read(owner);
  if (rows.some((t) => t.rewardDemo)) return;
  const samples = seed.items
    .filter((i) => i.available)
    .slice(0, 3)
    .map((item, i) => {
      const at = new Date(Date.now() - (i + 1) * 86400000).toISOString();
      return {
        rewardDemo: true,
        summary: {
          id: crypto.randomUUID(),
          status: "COLLECTED",
          paymentStatus: "VERIFIED",
          method: "CASH",
          createdAt: at,
          total: item.price,
        },
        history: [
          "AWAITING_PAYMENT",
          "PAID",
          "ACCEPTED",
          "PREPARING",
          "READY",
          "COLLECTED",
        ].map((status) => ({ at, status })),
        lines: [
          {
            itemId: item.id,
            name: item.name,
            unitPrice: item.price,
            quantity: 1,
          },
        ],
      };
    });
  localStorage.setItem(
    "demo-orders-"+owner,
    JSON.stringify([...rows, ...samples]),
  );
}
