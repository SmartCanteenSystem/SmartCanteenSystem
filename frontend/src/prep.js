const minutes=[5,5,12,9,7,4,4,2,12,10,7,6,15,8,5,9,10,5,12,15,5,5,7,10,15,12,15,12,12,10,10,5,5,3,4,3,3,5,6,4];
export function prep(dish){return dish.prepMinutes ?? minutes[dish.id-1] ?? 10}

// Dishes can cook in parallel. Only a kitchen event confirms completion.
export function estimate({summary, lines, history = []}, now) {
  const at = status => Date.parse(history.find(event => event.status === status)?.at);
  const minutes = lines.length ? Math.max(...lines.map(line => prep({ ...line, id: line.itemId }))) : 10;
  const done = ["READY", "COLLECTED"].includes(summary.status);
  const cooking = summary.status === "PREPARING";
  const start = (cooking && at("PREPARING")) || at("PAID") || Date.parse(summary.createdAt);
  const due = Math.max(start + minutes * 60000, Date.parse(summary.pickupAt) || 0);
  const left = Math.ceil((due - now) / 60000);
  const percent = done ? 100 : cooking
    ? Math.min(99, Math.max(0, (now - start) * 100 / (due - start))) : 0;
  return {minutes, done, cooking, due, left, percent, ready: at("READY")};
}
