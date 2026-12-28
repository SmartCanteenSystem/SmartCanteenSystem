import test from "node:test";
import assert from "node:assert/strict";
import {greeting} from "./greeting.js";
test("campus greeting uses the registered first name and IST",()=>{
  assert.equal(greeting(" Prathamesh Jadhav ",new Date("2026-12-24T04:00Z")),"Good Morning, Prathamesh Ji!");
  assert.equal(greeting("Sara",new Date("2026-12-24T06:30Z")),"Good Afternoon, Sara Ji!");
  assert.equal(greeting(null,new Date("2026-12-24T11:30Z")),"Good Evening!");
});
