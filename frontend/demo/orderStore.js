// Each customer's orders live in a separate bucket. Staff can search them
// together, but only the bucket containing the changed ticket is written.
export function orderStore(token) {
  const prefix = "demo-orders-";
  const keys = token === "STAFF"
    ? Object.keys(localStorage).filter(key => key.startsWith(prefix))
    : [prefix + token];
  const buckets = new Map();
  const tickets = [];
  for (const key of keys) {
    const rows = JSON.parse(localStorage.getItem(key) || "[]");
    for (const ticket of rows) {
      buckets.set(ticket, {key, rows});
      tickets.push(ticket);
    }
  }
  return {
    tickets,
    owner: ticket => buckets.get(ticket).key.slice(prefix.length),
    save(ticket) {
      const {key, rows} = buckets.get(ticket);
      localStorage.setItem(key, JSON.stringify(rows));
    }
  };
}
