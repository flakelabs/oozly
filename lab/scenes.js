import { circlePair, connect, step, scheduler } from "../src/index.ts";
import { circleLayer } from "../src/tiles.ts";
import { icon } from "./icons.js";

export const modes = [
  "Oozly",
  "gooey-react",
  "Shared blur",
  "Per-pair blur",
  "Liquid Gooey",
];
export const trackedMode = modes.length;
export const liquidMode = modes.indexOf("Liquid Gooey");
const $ = (s) => document.querySelector(s);
const grid = $("#grid-scene"),
  channels = $("#channels"),
  play = $("#listen");
const ink = document.createElement("div");
ink.className = "bench-ink";
ink.setAttribute("aria-hidden", "true");
let host, liquid;
function measuredSurface(mode, target, count, cols, grouped) {
  clearSurface();
  const mount = document.createElement("div");
  mount.className = "liquid-mount";
  mount.setAttribute("aria-hidden", "true");
  target.append(mount);
  const layer = window.OozlyLiquidLab.mount(
    mount,
    count,
    cols,
    mode === trackedMode,
    grouped,
  );
  liquid = () => {
    layer.destroy();
    mount.remove();
  };
  return layer;
}
function size() {
  if (!host) return;
  ink.style.transform =
    "scale(" +
    host.clientWidth / ink.offsetWidth +
    "," +
    host.clientHeight / ink.offsetHeight +
    ")";
}
const resize = new ResizeObserver(size);
export function clearSurface() {
  liquid?.();
  liquid = undefined;
  resize.disconnect();
  host = null;
  ink.replaceChildren();
  ink.remove();
}

// Size the scene before scaling the preview. The default gooey-react filter
// has a 12px blur, so tiny screen-space dots would disappear in its wrapper.
function surface(target, mode, w, h, scale = 1) {
  clearSurface();
  host = target;
  target.append(ink);
  ink.style.width = w * scale + "px";
  ink.style.height = h * scale + "px";
  if (mode === 1) ink.innerHTML = GOOEY_WRAPPER;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.id = "stress";
  svg.setAttribute("viewBox", "0 0 " + w + " " + h);
  (ink.querySelector("div") || ink).append(svg);
  size();
  resize.observe(target);
  return svg;
}

function filters(svg, mode, n, mark, w, h, cols, blur) {
  const shared = mode === 2;
  const attr = ' filter="url(#blur)"';
  const defs =
    '<defs><filter id="blur" filterUnits="userSpaceOnUse" x="0" y="0" width="' +
    (shared ? w * cols : w) +
    '" height="' +
    (shared ? h * Math.ceil(n / cols) : h) +
    '"><feGaussianBlur stdDeviation="' +
    blur +
    '"/><feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 20 -8"/></filter></defs>';
  const items = Array.from(
    { length: n },
    (_, i) =>
      '<g transform="translate(' +
      (i % cols) * w +
      " " +
      Math.floor(i / cols) * h +
      ')"' +
      (mode === 3 ? attr : "") +
      ">" +
      mark +
      "</g>",
  ).join("");
  svg.innerHTML =
    (mode === 1 ? "" : defs) +
    (shared ? "<g" + attr + ">" + items + "</g>" : items);
}

export function gridScene(mode, n, grouped, timed = false) {
  const cols = Math.max(10, Math.sqrt(n));
  const motion = (i, elapsed) => 41 + 10 * Math.sin(i + elapsed * 0.006);
  if (mode === liquidMode || mode === trackedMode) {
    const layer = measuredSurface(mode, grid, n, cols, grouped);
    if (timed) layer.track();
    return (elapsed) => {
      for (let i = 0; i < n; i++) layer.grid(i, motion(i, elapsed));
    };
  }
  const svg = surface(grid, mode, 80 * cols, 40 * cols, 2.4);
  const pair = circlePair(10, { distance: 10 });
  const oozly = mode === 0;
  const layer =
    oozly && grouped ? circleLayer(svg, 10, { distance: 10 }) : null;
  if (oozly && !layer)
    svg.innerHTML = ('<path transform="' + pair.transform + '"/>').repeat(n);
  if (!oozly)
    filters(
      svg,
      mode,
      n,
      '<circle cx="18" cy="20" r="10"/><circle cy="20" r="10"/>',
      80,
      40,
      cols,
      4,
    );
  const nodes = Array.from(
    svg.querySelectorAll(oozly ? "path" : "circle:last-child"),
  );
  const positions = Array.from({ length: n }, (_, i) => ({
    x: (i % cols) * 80,
    y: Math.floor(i / cols) * 40 + 20,
  }));
  return (elapsed) => {
    for (let i = 0; i < n; i++) {
      const cx = motion(i, elapsed);
      const { x, y } = positions[i];
      if (layer) layer.add(x + 18, y, x + cx, y);
      else if (oozly)
        nodes[i].setAttribute("d", pair.path(x + 18, y, x + cx, y));
      else nodes[i].setAttribute("cx", cx);
    }
    layer?.flush();
  };
}

const waveform = $(".track svg");
const wave = Array.from({ length: 85 }, (_, i) => {
  const size = 2 + Math.abs(Math.sin(i * 0.223) * Math.cos(i * 1.73)) * 14;
  return "M" + (i * 3 + 2) + " " + (18 - size) + "v" + size * 2;
}).join("");
waveform.innerHTML =
  '<defs><clipPath id="played"><rect width="0" height="36"/></clipPath></defs><g stroke-width="2" stroke-linecap="round" fill="none"><path stroke="var(--dot)" d="' +
  wave +
  '"/><path clip-path="url(#played)" stroke="var(--orange)" d="' +
  wave +
  '"/></g>';
const played = waveform.querySelector("rect"),
  timer = $("#timecode");
const names = ["Drums", "Bass", "Keys"];
channels.innerHTML = names
  .map(
    (name) =>
      '<label class="channel"><span>' +
      name +
      '</span><input type="range" min="0" max="100" aria-label="' +
      name +
      ' level"><i></i><output></output></label>',
  )
  .join("");
const labels = Array.from(channels.querySelectorAll("label"), (label) => ({
  range: label.querySelector("input"),
  knob: label.querySelector("i"),
  value: label.querySelector("output"),
}));
const duration = 4000;
let drawMix,
  manualFrame,
  started,
  elapsed = 0,
  manual = false;
const levels = [68, 38, 80];
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
function render(time, automated) {
  const t = time / duration;
  played.setAttribute("width", String(t * 256));
  timer.textContent = (time / 1000).toFixed(2) + " s";
  for (let i = 0; i < 3; i++) {
    const { range, value, knob } = labels[i];
    const phase = t * Math.PI * 2 + i * 2;
    const level = automated
      ? 50 + 36 * Math.sin(phase) + 10 * Math.sin(phase * 3 + t * 2 * Math.PI)
      : levels[i];
    const gap = automated
      ? 10 + 18 * Math.sin(phase * 2 + i + 0.5)
      : stretch[i].value;
    const x = 29 + level * 2.94;
    const width = Math.max(48, x - 24 - gap - 5);
    drawMix(i, width, x);
    const v = Math.round(level);
    if (+range.value !== v) range.value = v;
    if (automated) levels[i] = v;
    const text = v + "%";
    if (value.textContent !== text) value.textContent = text;
    knob.style.left = (x / 352) * 100 + "%";
  }
}
const stretch = names.map(() => ({ value: 8, velocity: 0 }));
const settle = scheduler((dt) => {
  let moving = false;
  for (const state of stretch) if (step(state, 8, dt)) moving = true;
  render(elapsed, false);
  return moving;
});
export function pause() {
  settle.stop();
  cancelAnimationFrame(manualFrame);
  manualFrame = undefined;
  play.setAttribute("aria-pressed", "false");
  play.setAttribute("aria-label", "Play simulation");
  play.innerHTML = icon("play");
}
function animate(now) {
  started ??= now - elapsed;
  elapsed = (now - started) % duration;
  render(elapsed, true);
  manualFrame = requestAnimationFrame(animate);
}
play.onclick = () => {
  if (manualFrame !== undefined) {
    pause();
    return;
  }
  settle.stop();
  manual = false;
  started = undefined;
  play.setAttribute("aria-pressed", "true");
  play.setAttribute("aria-label", "Pause simulation");
  play.innerHTML =
    '<svg class="icon" viewBox="0 0 24 24"><path d="M8 5v14M16 5v14" stroke-width="4"/></svg>';
  manualFrame = requestAnimationFrame(animate);
};
for (const [i, { range }] of labels.entries())
  range.oninput = () => {
    pause();
    const state = stretch[i];
    state.value = reduced.matches
      ? 8
      : Math.max(
          -6,
          Math.min(30, state.value + (+range.value - levels[i]) * 2.94),
        );
    state.velocity = 0;
    levels[i] = +range.value;
    manual = true;
    render(elapsed, false);
    if (!reduced.matches) settle.wake();
  };
$("#mixReset").onclick = () => {
  pause();
  elapsed = 0;
  manual = true;
  stretch.forEach((s) => {
    s.value = 8;
    s.velocity = 0;
  });
  levels.splice(0, 3, 68, 38, 80);
  render(0, false);
};
function mixerShapes(mode) {
  if (mode === liquidMode || mode === trackedMode)
    return measuredSurface(mode, channels, 3).mixer;
  const svg = surface(channels, mode, 352, 264);
  if (mode === 0) svg.innerHTML = "<path/>".repeat(3);
  else
    filters(
      svg,
      mode,
      3,
      '<rect x="5" y="25" rx="24" height="48"/><circle r="24" cy="49"/>',
      352,
      88,
      1,
      9.6,
    );
  const paths = svg.querySelectorAll("path"),
    bars = svg.querySelectorAll("rect"),
    dots = svg.querySelectorAll("circle");
  return (i, width, x) => {
    if (mode === 0) {
      const y = i * 88 + 25;
      paths[i].setAttribute(
        "d",
        connect(
          { x: 5, y, width, height: 48, radius: 24 },
          { x: x - 24, y, width: 48, height: 48, radius: 24 },
          { distance: 24 },
        ),
      );
    } else {
      bars[i].setAttribute("width", width);
      dots[i].setAttribute("cx", x);
    }
  };
}
export function mixerScene(mode, timed) {
  pause();
  drawMix = mixerShapes(mode);
  if (timed) {
    manual = false;
    elapsed = 0;
    stretch.forEach((s) => {
      s.value = 8;
      s.velocity = 0;
    });
  }
  return (ms) => render(timed ? ms : elapsed, timed || !manual);
}
export function lockMixer(locked) {
  $("#mixer").inert = locked;
  if (locked) pause();
}
reduced.addEventListener("change", () => {
  if (reduced.matches) pause();
});
pause();
