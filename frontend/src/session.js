import {request} from "./api.js";

const key="canteen-session-id", draft="canteen-signup";
export function rememberSession(next) {
  try {
    if(next?.sessionId) sessionStorage.setItem(key,next.sessionId);
    else sessionStorage.removeItem(key);
    sessionStorage.removeItem(draft);
  } catch { /* The current page still works with storage disabled. */ }
}
export async function restoreSession() {
  let sessionId;
  try { sessionId=sessionStorage.getItem(key); } catch { return null; }
  if(!sessionId) return null;
  try { return await request("session",null,"POST",{sessionId}); }
  catch(e) {
    if(e.status===401 || e.status===400) rememberSession(null);
    else throw e;
    return null;
  }
}
export function loadDraft(){
  try {
    const saved=JSON.parse(sessionStorage.getItem(draft));
    return saved?.page==="signup" ? saved : {};
  } catch { return {}; }
}
export function saveDraft({page,email,name,mobile,role,face}){
  try {
    if(page==="signup") sessionStorage.setItem(draft,JSON.stringify({page,email,name,mobile,role,face}));
    else sessionStorage.removeItem(draft);
  } catch { /* Saving drafts is optional. */ }
}
