import {leadTime} from "../src/prep.js";
import { orderStore } from "./orderStore.js";
// Browser-only fixtures. Nothing here changes real payments.
const key = "demo-orders-STUDENT";
function samples() {
  const saved = JSON.parse(localStorage.getItem(key) || "[]");
  if (saved.some((o) => o.fixture)) return saved;
  const mock = [
    [
      "a103",
      3,
      [
        ["Kanda Poha", 2, 25],
        ["Masala Chai", 2, 12],
      ],
    ],
    ["b204", 2, [["Nashik Misal Pav", 1, 55]]],
    [
      "c305",
      1,
      [
        ["Idli Sambar", 3, 35],
        ["Kokum Sharbat", 1, 25],
      ],
    ],
  ].map(([ref, minutes, dishes], i) => {
    const time = Date.now() - minutes * 60000;
    const lines = dishes.map(([name, quantity, unitPrice]) => ({
      name,
      quantity,
      unitPrice,
    }));
    const history = ["AWAITING_PAYMENT", "PAID", "ACCEPTED", "PREPARING"]
      .slice(0, i + 2)
      .map((status, j) => ({
        status,
        at: new Date(time + j * 10000).toISOString(),
      }));
    return {
      fixture: true,
      customerName: ["Aarav Patil","Neha Shah","Kabir Joshi"][i],
      summary: {
        id: ref + "0000-0000-4000-8000-000000000000",
        status: history.at(-1).status,
        paymentStatus: "VERIFIED",
        createdAt: history[0].at,
        total: lines.reduce((n, line) => n + line.quantity * line.unitPrice, 0),
      },
      lines,
      history,
    };
  });
  localStorage.setItem(key, JSON.stringify([...saved, ...mock]));
  return [...saved, ...mock];
}

export function kitchen(path, method, body) {
  samples();
  const store = orderStore("STAFF");
  const saved = store.tickets;
  const next = { PAID: "ACCEPTED", ACCEPTED: "PREPARING", PREPARING: "READY" };
  if (path === "kitchen/board" && method === "GET") {
    return {updatedAt:new Date().toISOString(),tokens:["READY","PREPARING","ACCEPTED","PAID"].flatMap(status=>
      saved.filter(o=>(o.fixture||o.simulation) && o.summary.paymentStatus==="VERIFIED" && o.summary.status===status)
        .sort((a,b)=>Date.parse(a.summary.createdAt)-Date.parse(b.summary.createdAt)).slice(0,30)
        .map(o=>({token:o.summary.id.slice(0,8),status})))};
  }
  const active = saved.filter(
    (o) =>
      (o.fixture || o.simulation) &&
      o.summary.paymentStatus === "VERIFIED" &&
      next[o.summary.status],
  );
  if (method === "GET")
    return active.sort((a,b) => Date.parse(a.summary.createdAt) - Date.parse(b.summary.createdAt)).map((o) => ({ ...o.summary, customerName:o.customerName, lines: o.lines, paidAt:o.history.find(h=>h.status==="PAID")?.at, startedAt:o.history.find(h=>h.status==="PREPARING")?.at }));
  const ticket = active.find((o) => o.summary.id === path.split("/")[1]);
  if (!ticket || ticket.summary.status !== body.expected)
    throw Object.assign(Error(), { status: 409 });
  if (
    body.expected !== "PAID" &&
    Date.parse(ticket.summary.pickupAt) > Date.now() + leadTime({...ticket.summary,lines:ticket.lines})
  )
    throw Object.assign(Error(), { status: 409 });
  ticket.summary.status = next[ticket.summary.status];
  ticket.history.push({
    status: ticket.summary.status,
    at: new Date().toISOString(),
  });
  store.save(ticket);
}
