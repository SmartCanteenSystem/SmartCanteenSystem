export function filterMenu(items, query, category, status) {
  const needle = query.trim().toLowerCase();
  return items.filter(
    (item) =>
      (!category || String(item.categoryId) === category) &&
      (!status || String(item.available) === status) &&
      [item.name, item.description].some((value) =>
        value.toLowerCase().includes(needle),
      ),
  );
}
