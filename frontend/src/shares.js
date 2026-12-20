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

// Count a dish once per verified order, even when it has several portions.
export function orderPercentages(orders, items, now = Date.now()) {
  const date = day.format(now);
  const counts = {};
  let total = 0;
  for (const {summary:s,lines} of orders) {
    const time = Date.parse(s.createdAt);
    if (s.paymentStatus !== "VERIFIED" || s.status === "CANCELLED" ||
        !Number.isFinite(time) || time > now || day.format(time) !== date) continue;
    total++;
    const ids = new Set(lines.map(line=>line.itemId ?? items.find(i=>i.name===line.name)?.id));
    for (const id of ids) if (id != null) counts[id]=(counts[id]||0)+1;
  }
  return Object.fromEntries(Object.entries(counts).map(([id,count])=>[id,100*count/total]));
}

export function badgeFor(rule={}, percent=0) {
  if(rule.mode==="hide") return "";
  if(rule.mode==="feature") return "Kitchen pick";
  return percent >= (rule.minimum ?? 10) ? "Trending" : "";
}
