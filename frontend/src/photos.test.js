import {test} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {localCover,sheets} from "./photos.js";
test("every production starter and reserve dish has an assigned local photo",()=>{
  const sql=fs.readFileSync("../backend/src/main/resources/db/starter/V19__starter_menu.sql","utf8");
  const names=[...sql.matchAll(/\('[^']+', '([^']+)', \d+/g)].map(m=>m[1]);
  const known=JSON.parse(fs.readFileSync("./demo/seed.json")).items.slice(0,8).map(x=>x.name).concat(sheets.flat());
  assert.equal(names.length,116);
  for(const name of names){
    if(known.includes(name))continue;
    const cover=localCover(name);
    assert.ok(cover,name);
    assert.ok(fs.existsSync("public"+cover.src));
  }
});
