// Refresh reads on return. Never replay a mutation in response to reconnect.
export function visiblePoll(refresh, delay, immediate = true) {
  let timer, running = false, stopped = false, pending = false;
  const available = () => !stopped && !document.hidden && globalThis.navigator?.onLine !== false;
  async function tick() {
    if (running || !available()) return;
    running = true;
    try { await refresh(); }
    finally {
      running = false;
      if (pending) { pending = false; tick(); }
    }
  }
  function sync() {
    clearInterval(timer);
    pending = false;
    if (!available()) return;
    if (running) pending = true;
    else tick();
    timer = setInterval(tick, delay);
  }
  document.addEventListener("visibilitychange", sync);
  globalThis.window?.addEventListener("online", sync);
  globalThis.window?.addEventListener("offline", sync);
  if (immediate) sync();
  else if (available()) timer = setInterval(tick, delay);
  return () => {
    stopped = true;
    document.removeEventListener("visibilitychange", sync);
    globalThis.window?.removeEventListener("online", sync);
    globalThis.window?.removeEventListener("offline", sync);
    clearInterval(timer);
  };
}
