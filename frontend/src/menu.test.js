import test from "node:test";
import assert from "node:assert/strict";
import { filterMenu } from "./menu.js";
const data = [
  {
    name: "Masala Chai",
    description: "Ginger",
    categoryId: 1,
    available: true,
  },
  { name: "Chai", description: "Plain", categoryId: 2, available: false },
];
test("blank input preserves full menu", () =>
  assert.deepEqual(filterMenu(data, "  "), data));
test("search and both filters intersect", () => {
  assert.deepEqual(filterMenu(data, " CHAI ", "1", "true"), [data[0]]);
  assert.deepEqual(filterMenu(data, "chai", "2", "false"), [data[1]]);
  assert.deepEqual(filterMenu(data, "ginger", "2", "false"), []);
  assert.deepEqual(filterMenu(data, "coffee"), []);
});

import { formatPrice, dishId } from "./menu.js";
test("prices preserve paise and Indian grouping", () => {
  assert.equal(formatPrice(35), "₹35");
  assert.equal(formatPrice(123456.5), "₹1,23,456.50");
});
test("only positive dish IDs become detail requests", () => {
  assert.equal(dishId("#/items/23"), "23");
  for (const hash of [
    "",
    "#/items/0",
    "#/items/../admin",
    "#/items/-1",
    "#/items/1?x",
  ])
    assert.equal(dishId(hash), null);
});
