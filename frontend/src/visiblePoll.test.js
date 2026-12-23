import test from "node:test";
import assert from "node:assert/strict";
import {visiblePoll} from "./visiblePoll.js";
import {filterMenu} from "./menu.js";

test("hidden tabs pause refresh, resume once, and never overlap or leak timers",async t=>{
  const page=new EventTarget();
  globalThis.document=page;
  const timers=new Set();
  t.mock.method(globalThis,"setInterval",fn=>{timers.add(fn);return fn});
  t.mock.method(globalThis,"clearInterval",fn=>timers.delete(fn));
  let requests=0;
  function hide(value){page.hidden=value;page.dispatchEvent(new Event("visibilitychange"))}
  const stop=visiblePoll(()=>{requests++},1000);
  assert.equal(requests,1);
  const [tick]=timers;
  tick();
  assert.equal(requests,1);
  await Promise.resolve();
  hide(true);
  assert.equal(timers.size,0);
  tick();
  assert.equal(requests,1);
  hide(false);
  assert.equal(requests,2);
  stop();
  hide(false);
  assert.equal(timers.size,0);
  delete globalThis.document;
});
test("search tolerates a missing dish description",()=>{
  assert.equal(filterMenu([{name:"Poha",description:null}],"chai").length,0);
});
