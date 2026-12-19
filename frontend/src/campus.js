export function recommendations(items, history, saved) {
  const byId = new Map(items.map((i) => [i.id, i]));
  const ids = new Set([...history, ...saved]);
  const liked = [...ids].map((id) => byId.get(id)).filter(Boolean);
  const categories = new Set(liked.map((i) => i.categoryId));
  const similar = items.filter(
    (i) => i.available && !ids.has(i.id) && categories.has(i.categoryId),
  );
  return [...liked.filter((i) => i.available), ...similar].slice(0, 6);
}
export const noticeKey = (n) => [n.id, n.status, n.refund, n.at].join("/");
export const payable = (amount, coupon) =>
  (Math.round(amount * 100) - (coupon === "CAMPUS10" ? 1000 : 0)) / 100;
