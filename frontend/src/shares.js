const day = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata" });
export function dailyShares(orders, items, now = Date.now()) {
  const date = day.format(now),
    counts = {};
  let total = 0;
  for (const { summary: s, lines } of orders) {
    const when = Date.parse(s.createdAt);
    if (
      s.paymentStatus !== "VERIFIED" ||
      s.status === "CANCELLED" ||
      !Number.isFinite(when) ||
      when > now ||
      day.format(when) !== date
    )
      continue;
    for (const line of lines) {
      const id = line.itemId ?? items.find((i) => i.name === line.name)?.id;
      if (id == null) continue;
      counts[id] = (counts[id] || 0) + line.quantity;
      total += line.quantity;
    }
  }
  return Object.fromEntries(
    Object.entries(counts).map(([id, n]) => [id, (100 * n) / total]),
  );
}
export const shareLabel = (value) =>
  value > 0 && value < 1 ? "<1%" : Math.round(value || 0) + "%";
