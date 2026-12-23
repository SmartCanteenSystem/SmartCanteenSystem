// Pause network work in hidden tabs and refresh immediately on return.
export function visiblePoll(refresh, delay) {
  let timer, running = false;
  async function tick() {
    if (running || document.hidden) return;
    running = true;
    try { await refresh(); }
    finally { running = false; }
  }
  function sync() {
    clearInterval(timer);
    if (!document.hidden) {
      tick();
      timer = setInterval(tick, delay);
    }
  }
  document.addEventListener("visibilitychange", sync);
  sync();
  return () => {
    document.removeEventListener("visibilitychange", sync);
    clearInterval(timer);
  };
}
