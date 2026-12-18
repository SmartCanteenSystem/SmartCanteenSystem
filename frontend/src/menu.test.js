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
