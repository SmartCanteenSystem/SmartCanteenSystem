export function filterMenu(items, query, category, status) {
  const needle = query.trim().toLowerCase();
  return items.filter(
    (item) =>
      (!category || String(item.categoryId) === category) &&
      (!status || String(item.available) === status) &&
      (!needle || item.name.toLowerCase().includes(needle) ||
        (item.description ?? "").toLowerCase().includes(needle)),
  );
}

export function formatPrice(value) {
  return (
    "₹" +
    value.toLocaleString("en-IN", {
      minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
      maximumFractionDigits: 2,
    })
  );
}

export function dishId(hash) {
  return /^#\/items\/([1-9]\d{0,17})$/.exec(hash)?.[1] ?? null;
}
