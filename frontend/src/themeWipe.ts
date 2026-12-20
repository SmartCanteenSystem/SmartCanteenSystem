// Each face must clear the farthest corner, including on a tall phone.
export function decagon(x: number, y: number, w: number, h: number) {
  const radius =
    (Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) + 2) /
    Math.cos(Math.PI / 10);
  const polygon = (r: number) =>
    "polygon(" +
    Array.from({ length: 10 }, (_, i) => {
      const angle = (i * Math.PI) / 5;
      return (
        (x + r * Math.cos(angle)).toFixed(2) +
        "px " +
        (y + r * Math.sin(angle)).toFixed(2) +
        "px"
      );
    }).join(", ") +
    ")";
  return { start: polygon(0), end: polygon(radius) };
}

// A closed wave and detached drops share winding and command order across
// keyframes. The browser interpolates them without per-frame JS or a canvas.
export function waterPath(
  x: number,
  y: number,
  w: number,
  h: number,
  t: number,
) {
  const far = Math.hypot(Math.max(x, w - x), Math.max(y, h - y));
  const q = (a: number, b: number) => a.toFixed(1) + " " + b.toFixed(1);
  const burst = 1 - Math.pow(1 - t, 9);
  const fill = t * t * (3 - 2 * t);
  const r = far * (0.056 * burst + 1.04 * fill);
  const amp = (1 - t) * Math.min(r * 0.22, far * 0.085);
  const point = (i: number) => {
    const a = (i * Math.PI) / 24;
    const radius =
      r +
      amp *
        (0.6 * Math.sin(7 * a - 10 * t) +
          0.32 * Math.sin(11 * a + 8 * t) +
          0.37 * Math.sin(4 * a + 4 * t));
    return [
      x + radius * Math.cos(a),
      y + radius * Math.sin(a) + 0.046 * h * Math.sin(Math.PI * t),
    ];
  };
  const pts = Array.from({ length: 48 }, (_, i) => point(i));
  const mid = (i: number) =>
    q(
      (pts[i][0] + pts[(i + 1) % 48][0]) / 2,
      (pts[i][1] + pts[(i + 1) % 48][1]) / 2,
    );
  let path =
    "M" +
    mid(47) +
    pts.map(([a, b], i) => "Q" + q(a, b) + " " + mid(i)).join("") +
    "Z";
  for (let i = 0; i < 22; i++) {
    const a = 0.58 + i * 0.12 + Math.sin(i * 13) * 0.08;
    const u = Math.max(0, t - 0.018 * (i % 5));
    const v = far * (0.22 + ((i * 17) % 13) * 0.042) * (1 - Math.exp(-5 * u));
    const px = x + v * Math.cos(a),
      py = y + v * Math.sin(a) + h * (1.32 * u * u - 0.36 * u);
    const rx =
      (4 + ((i * 7) % 12)) *
      Math.min(1, w / 650 + 0.24) *
      Math.min(1, u * 14) *
      (1 - t * t);
    const ry = rx * (0.98 + u * 0.86);
    path +=
      "M" +
      q(px, py - ry) +
      "C" +
      q(px + rx * 1.32, py - ry * 0.65) +
      " " +
      q(px + rx * 1.36, py + ry) +
      " " +
      q(px, py + ry) +
      "C" +
      q(px - rx * 1.36, py + ry) +
      " " +
      q(px - rx * 1.32, py - ry * 0.65) +
      " " +
      q(px, py - ry) +
      "Z";
  }
  return 'path("' + path + '")';
}
// Keep the two toggle origins warm, bounded across orientation changes.
const waves = new Map<string, string>();
let sheet: HTMLStyleElement | undefined;
function prepareWater(x: number, y: number, w: number, h: number) {
  if (
    typeof CSS === "undefined" ||
    !CSS.supports("clip-path", 'path("M0 0L1 0L1 1Z")')
  )
    return;
  const key = [x,y,w,h].join(",");
  let frames = waves.get(key);
  if(!frames){
    frames = Array.from(
    { length: 21 },
    (_, i) => i * 5 + "%{clip-path:" + waterPath(x, y, w, h, i / 20) + "}",
  ).join("");
    if (waves.size >= 2) waves.delete(waves.keys().next().value!);
    waves.set(key,frames);
  }
  sheet = document.createElement("style");
  sheet.textContent =
    "@keyframes waterBurst{" +
    frames +
    "}:root[data-theme-wipe]::view-transition-new(root){animation:waterBurst 2050ms linear both}";
  document.head.append(sheet);
}

let active: ViewTransition | undefined;
function cleanup() {
  sheet?.remove();
  sheet = undefined;
  const root = document.documentElement;
  root.removeAttribute("data-theme-wipe");
  root.style.removeProperty("--wipe-start");
  root.style.removeProperty("--wipe-end");
}
export function cancelTheme() {
  if (!active) return;
  const previous = active;
  active = undefined;
  previous.skipTransition();
  cleanup();
}
export function revealTheme(change: () => void, slot: number) {
  const root = document.documentElement;
  if (active) {
    cancelTheme();
    change();
    return;
  }
  if (
    !document.startViewTransition ||
    document.hidden ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    change();
    return;
  }
  const button = document
    .querySelector(".themeButton button:nth-child(" + (slot + 1) + ")")
    ?.getBoundingClientRect();
  const w = innerWidth,
    h = innerHeight;
  const x = button?.width ? button.left + button.width / 2 : w / 2;
  const y = button?.height ? button.top + button.height / 2 : h / 2;
  const shape = decagon(x, y, w, h);
  root.style.setProperty("--wipe-start", shape.start);
  root.style.setProperty("--wipe-end", shape.end);
  root.setAttribute("data-theme-wipe", "");
  try {
    prepareWater(x, y, w, h);
    const transition = document.startViewTransition(() => {
      if (active === transition) change();
    });
    active = transition;
    const finish = () => {
      if (active === transition) {
        active = undefined;
        cleanup();
      }
    };
    transition.ready.catch(() => {});
    transition.finished.then(finish, finish);
  } catch {
    cleanup();
    change();
  }
}
