const key = "demo-service";
function fail(status) {
  throw Object.assign(Error(), { status });
}
export function service(token, method, body) {
  const state = JSON.parse(
    localStorage.getItem(key) || '{"accepting":true,"revision":0}',
  );
  if (method === "PUT") {
    if (token !== "STAFF") fail(403);
    if (body.revision !== state.revision) fail(409);
    state.accepting = body.accepting;
    state.revision++;
    localStorage.setItem(key, JSON.stringify(state));
  }
  const first = Math.floor((Date.now() + 600000) / 900000) + 1;
  return {
    ...state,
    slots: state.accepting
      ? Array.from({ length: 8 }, (_, i) =>
          new Date((first + i) * 900000).toISOString(),
        )
      : [],
  };
}
export function validate(body) {
  const plan = service();
  if (!plan.accepting || (body.pickupAt && !plan.slots.includes(body.pickupAt)))
    fail(422);
}
