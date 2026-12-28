const key = "demo-service";
function fail(status) {
  throw Object.assign(Error(), { status });
}
export function service(token, method, body) {
  const state = JSON.parse(
    localStorage.getItem(key) || '{"accepting":true,"revision":0}',
  );
  state.capacity??=20;
  if (method === "PUT") {
    if (token !== "STAFF") fail(403);
    if (body.revision !== state.revision) fail(409);
    if(body.capacity!==undefined){
      if(!Number.isInteger(body.capacity)||body.capacity<1||body.capacity>500)fail(400);
      state.capacity=body.capacity;
    }
    state.accepting = body.accepting;
    state.revision++;
    localStorage.setItem(key, JSON.stringify(state));
  }
  const first = Math.floor((Date.now() + 600000) / 900000) + 1;
  const counts=new Map();
  for(const key of Object.keys(localStorage).filter(k=>k.startsWith("demo-orders-"))){
    for(const {summary:s} of JSON.parse(localStorage.getItem(key)||"[]")){
      if(s.status==="CANCELLED")continue;
      const bucket=Math.floor(Date.parse(s.pickupAt||s.createdAt)/900000);
      counts.set(bucket,(counts.get(bucket)||0)+1);
    }
  }
  return {
    ...state,
    remaining:Math.max(0,state.capacity-(counts.get(Math.floor(Date.now()/900000))||0)),
    slots: state.accepting
      ? Array.from({ length: 8 }, (_, i) =>
          new Date((first + i) * 900000).toISOString(),
        ).filter(time=>(counts.get(Date.parse(time)/900000)||0)<state.capacity)
      : [],
  };
}
export function validate(body) {
  const plan = service();
  if (!plan.accepting || (!body.pickupAt&&!plan.remaining) || (body.pickupAt && !plan.slots.includes(body.pickupAt)))
    fail(422);
}
