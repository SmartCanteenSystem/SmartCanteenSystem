import test from "node:test";
import assert from "node:assert/strict";
import {readResume,rememberScreen} from "../src/resume.js";

test("only navigation and order UUIDs survive a reload",()=>{
  let value=null;
  Object.defineProperty(globalThis,"sessionStorage",{configurable:true,value:{
    getItem:()=>value,setItem:(_,next)=>value=next,removeItem:()=>value=null
  }});
  for(const marker of ["cart","orders","612cf2d5-4ffa-4651-89a8-64e7436eb7ef"]){
    rememberScreen(marker);
    assert.equal(readResume(),marker);
  }
  for(const invalid of [null,"123456","ABCDEFGH12345678","/api/orders","{payment:1}"]){
    value=invalid;
    assert.equal(readResume(),null);
    rememberScreen(invalid);
    assert.equal(value,null);
  }
});

test("blocked storage does not block checkout",()=>{
  Object.defineProperty(globalThis,"sessionStorage",{configurable:true,get(){throw Error("disabled")}});
  rememberScreen("cart");
  assert.equal(readResume(),null);
});
