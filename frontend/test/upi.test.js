import test from "node:test";
import assert from "node:assert/strict";
import { upiLink } from "../src/upiLink.js";
const config = {upiId:"test@bank",payee:"Test & Co"};
const id = "fe649028-2f10-4cc1-9331-4b65f52d3010";
test("UPI intent includes the exact price, escaped payee and order reference", () => {
  const link = upiLink(config, 55.5, id);
  assert.match(link, /^upi:\/\/pay\?pa=test%40bank&pn=Test%20%26%20Co/);
  const params = new URL(link).searchParams;
  assert.equal(params.get("am"),"55.50");
  assert.equal(params.get("cu"),"INR");
  assert.equal(params.get("tr"),id.replaceAll("-",""));
});
test("missing or malformed details never produce a payment link", () => {
  for (const data of [{}, {...config,upiId:"a@pay&am=1"}, {...config,payee:" "}])
    assert.equal(upiLink(data,10,id),null);
  for (const price of [0,-1,NaN,Infinity]) assert.equal(upiLink(config,price,id),null);
});
