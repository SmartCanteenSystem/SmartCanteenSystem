// A tab-local navigation hint only. Never persist credentials, money or a pass.
const key = "canteen-resume-1";
const valid = value => value==="cart" || value==="orders" ||
  /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value);

export function readResume() {
  try {
    const value=sessionStorage.getItem(key);
    return valid(value)?value:null;
  } catch { return null; }
}

export function rememberScreen(value) {
  try {
    if(valid(value)) sessionStorage.setItem(key,value);
    else sessionStorage.removeItem(key);
  } catch { /* Private browsing may disable tab storage. */ }
}
