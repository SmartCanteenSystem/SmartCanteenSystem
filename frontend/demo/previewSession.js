// Browser-local demo data only. Production authentication stays on the server.
const prefix = "canteen-review-v2:";
function read(key) {
  try { return JSON.parse(localStorage.getItem(prefix + key)); }
  catch { return null; }
}
function write(key, value) {
  try {
    if (value == null) localStorage.removeItem(prefix + key);
    else localStorage.setItem(prefix + key, JSON.stringify(value));
    return true;
  } catch { return false; }
}
const accounts = new Map(read("accounts") || []);
const roles = ["STUDENT","STAFF","ADMIN"];
function session({id,email,name,mobile,role}) {
  return {token:id,user:{email,name,mobile,role}};
}
export function customerSession(){
  const id=read("signedInCustomer");
  const account=[...accounts.values()].find(a=>a.id===id);
  return account ? session(account) : {token:"STUDENT",user:{role:"STUDENT"}};
}
export function restoreSession() {
  const token = read("active");
  if(token==="STUDENT")return customerSession();
  if (roles.includes(token)) return {token,user:{role:token}};
  const account = [...accounts.values()].find(a=>a.id===token);
  return account ? session(account) : null;
}
export function rememberSession(next) {
  if(!next)write("signedInCustomer",null);
  else if(!roles.includes(next.token))write("signedInCustomer",next.token);
  write("active",next?.token);
  write("draft",null);
}
export function resetPreview() {
  rememberSession(null);
  accounts.clear();
  write("accounts",null);
}
export function loadDraft() { return read("draft") || {}; }
export function saveDraft({page,email,name,mobile,role,face}) {
  write("draft",{page,email,name,mobile,role,face});
}
export function isStudent(token) {
  return token==="STUDENT" || [...accounts.values()].some(a=>a.id===token && a.role==="STUDENT");
}
async function verifier(value,salt) {
  const encoder=new TextEncoder();
  const key=await crypto.subtle.importKey("raw",encoder.encode(value),"PBKDF2",false,["deriveBits"]);
  const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt:encoder.encode(salt),iterations:600000,hash:"SHA-256"},key,256);
  return btoa(String.fromCharCode(...new Uint8Array(bits)));
}
export async function authenticate(path,body) {
  const email=body.email.trim().toLowerCase();
  const account=accounts.get(email);
  if(path==="login"){
    if(!account || await verifier(body.password,account.salt)!==account.passwordHash)
      throw Error("Check your email and password, or create a demo account in this tab.");
    return session(account);
  }
  if(path==="register" && !["STUDENT","TEACHER","CUSTOMER"].includes(body.role))
    throw Error("Choose a customer account type.");
  if(path==="register" && account) throw Error("Already registered in this preview.");
  if(path==="recover" && (!account || await verifier(body.code.trim().toLowerCase(),"reset-"+account.salt)!==account.codeHash))
    throw Error("Check your email and recovery code. Use the same demo browser.");
  if(body.password.length<10) throw Error("Use at least 10 characters.");
  const salt=crypto.randomUUID(),code=crypto.randomUUID().slice(0,8);
  const [passwordHash,codeHash]=await Promise.all([verifier(body.password,salt),verifier(code,"reset-"+salt)]);
  const {name,mobile,role}=body;
  if(accounts.get(email)!==account) throw Error("Account changed. Please try again.");
  const next={...(account || {id:crypto.randomUUID(),name,mobile,role,email}),salt,passwordHash,codeHash};
  if(!write("accounts",[...new Map(accounts).set(email,next)]))
    throw Error("Allow browser storage to create or update your demo account.");
  accounts.set(email,next);
  return code;
}
