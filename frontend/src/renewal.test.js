import {test} from "node:test";
import assert from "node:assert/strict";
import {request} from "./api.js";
test("parallel expired requests share one renewal without replaying the write",async t=>{
 const original=global.fetch;t.after(()=>global.fetch=original);
 const token=exp=>"header."+Buffer.from(JSON.stringify({jti:"device",exp})).toString("base64url")+".fixture";
 const fresh=token(4102444800),old=token(1);
 let renewals=0,writes=0;
 global.fetch=async(path,opts)=>{
  if(path==="/api/session"){
   renewals++;assert.equal(JSON.parse(opts.body).sessionId,"device");
   return Response.json({sessionId:"device",token:fresh});
  }
  assert.equal(opts.headers.Authorization,"Bearer "+fresh);
  if(opts.method==="PUT")writes++;
  return Response.json({});
 };
 await Promise.all([request("items",old),request("orders/feedback",old,"PUT",{message:"Tea"})]);
 assert.equal(renewals,1);assert.equal(writes,1);
});
