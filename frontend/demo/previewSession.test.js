import test from "node:test";
import assert from "node:assert/strict";
import {demoCart} from "./demoCart.js";

function storage(){
 const data=new Map();
 return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k),values:()=>[...data.values()]};
}
test("reload keeps drafts, account identity and basket until logout or reset",async()=>{
 globalThis.sessionStorage=storage();
 globalThis.localStorage=storage();
 let n=0;
 const reload=()=>import("./previewSession.js?test="+n++);
 let app=await reload();
 const input={name:"Sample Student",email:"test@example.invalid",mobile:"9000000000",role:"STUDENT",password:"demo-only-123"};
 app.saveDraft({...input,page:"signup",face:2,code:"do-not-save"});
 app=await reload();
 assert.deepEqual(app.loadDraft(),{page:"signup",name:input.name,mobile:input.mobile,role:input.role,email:input.email,face:2});
 const code=await app.authenticate("register",input);
 app=await reload();
 const account=await app.authenticate("login",input);
 app.rememberSession(account);
 const menu=[{id:1,price:20,name:"Poha",available:true}];
 demoCart(menu,account.token,"cart","POST",{itemId:1});
 app=await reload();
 assert.deepEqual(app.restoreSession(),account);
 assert.deepEqual(app.loadDraft(),{});
 assert.equal(demoCart(menu,app.restoreSession().token,"cart","GET").lines[0].quantity,1);
 assert.ok(app.isStudent(account.token));
 assert.ok(!sessionStorage.values().join("").includes(input.password));
 assert.ok(!sessionStorage.values().join("").includes('"'+code+'"'));
 app.rememberSession(null);
 app=await reload();
 assert.equal(app.restoreSession(),null);
 const changed={...input,code,password:"second-demo-only"};
 await app.authenticate("recover",changed);
 app=await reload();
 await assert.rejects(app.authenticate("login",input));
 await assert.rejects(app.authenticate("recover",changed));
 assert.deepEqual(await app.authenticate("login",changed),account);
 app.rememberSession({token:"STAFF"});
 assert.equal((await reload()).restoreSession().user.role,"STAFF");
 app.resetPreview();
 app=await reload();
 assert.equal(app.restoreSession(),null);
 await assert.rejects(app.authenticate("login",changed));
});
