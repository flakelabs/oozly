import {
  connect,
  gap,
  rounded,
  scheduler,
  step,
  crisp,
  mercury,
} from "../src/index.ts";
const $ = (s) => document.querySelector(s),
  list = (s) => [...document.querySelectorAll(s)];
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const { min, max, abs } = Math;
const state = (value) => ({ value, velocity: 0 });
const rect = (x, y, width, height, radius = height / 2) => ({
  x: x - width / 2,
  y: y - height / 2,
  width,
  height,
  radius,
});
const circle = (x, y, r) => rect(x, y, r * 2, r * 2);
const limit = (v, a = 0, b = 1) => min(b, max(a, v));
function place(el, b) {
  Object.assign(el.style, {
    width: b.width + "px",
    height: b.height + "px",
    transform: "translate(" + b.x + "px," + b.y + "px)",
  });
}
function render(selector, path) {
  const el = $(selector + " path");
  if (el.getAttribute("d") !== path) el.setAttribute("d", path);
}
const on = (el, key, value) => el.setAttribute("aria-" + key, String(value));
let slow = false;
$("#slow").onclick = () => {
  slow = !slow;
  on($("#slow"), "pressed", slow);
};
const syrup = { stiffness: 152, damping: 19, mass: 1 };
const flow = { stiffness: 245, damping: 22, mass: 1 };
function advance(s, to, dt, model = crisp) {
  if (reduced.matches) {
    s.value = to;
    s.velocity = 0;
    return false;
  }
  return step(s, to, dt * (slow ? 0.32 : 1), model);
}
const flags = [true, false];
function liquid(a, b, reach) {
  return flags[0]
    ? connect(a, b, {
        distance: reach * (flags[1] ? 1.35 : 1),
        tension: flags[1] ? 0.86 : 0.48,
      })
    : rounded(a) + rounded(b);
}

// Disclosure. Keep hit regions in HTML and move only the backdrop while closing.
const toggle = $(".action-toggle"),
  panel = $("#action-list"),
  menuState = state(100);
let expanded = true,
  variant = 0;
function menu(open) {
  expanded = open;
  on(toggle, "expanded", open);
  panel.inert = !open;
  if (!open && panel.contains(document.activeElement)) toggle.focus();
  actions.wake();
}
toggle.onclick = () => menu(!expanded);
const actions = scheduler((dt) => {
  const active = advance(menuState, expanded ? 100 : 0, dt, {
    stiffness: 102,
    damping: 17,
    mass: 1,
  });
  const t = limit(menuState.value / 100),
    y = 136 - 110 * (1 - (1 - t) ** 2);
  // A small pendant first pulls free of the button, then unfurls into the panel.
  const grow = limit((t - 0.42) / 0.58),
    eased = grow * grow * (3 - 2 * grow);
  const head = rect(180, y, 144, 52);
  const width = 96 + 180 * eased,
    height = 42 + 148 * eased;
  const top =
    y +
    26 -
    49 * (1 - limit(t / 0.36)) ** 2 +
    14 * t +
    Math.sin(t * Math.PI) * 31;
  const body = rect(
    180,
    top + height / 2,
    width,
    height,
    min(
      width / 2 - 20,
      height / 2,
      21 + variant * 7 + 24 * Math.sin(t * Math.PI),
    ),
  );
  toggle.style.transform = "translateY(" + (y - 79) + "px)";
  panel.style.opacity = limit((t - 0.81) * 6);
  panel.style.visibility = t < 0.81 ? "hidden" : "visible";
  panel.style.transform =
    "translateY(" +
    (top - 66 + (height - 190) / 2) +
    "px) scale(" +
    width / 276 +
    ")";
  let d = rounded(head);
  if (top <= y + 26) d = connect(head, body, { distance: 48, tension: 0.84 });
  else {
    const extent = limit((0.95 - t) * 2);
    d += rounded(body);
    if (extent > 0) {
      // Clockwise throat. Both ends overlap the flat faces by one pixel.
      const topEdge = y + 26,
        h = top - topEdge,
        mid = topEdge + h * 0.48;
      const waist = (4 + 13 * (1 - t) ** 2) * extent;
      const shoulder = waist + min(24, h * 0.68) * extent;
      const foot = min(width / 2 - body.radius, waist + h * 0.58 * extent);
      const x = 180;
      d +=
        "M" +
        (x - shoulder) +
        " " +
        (topEdge - 1) +
        "H" +
        (x + shoulder) +
        "V" +
        topEdge +
        "C" +
        (x + waist) +
        " " +
        topEdge +
        " " +
        (x + waist) +
        " " +
        (mid - h * 0.21) +
        " " +
        (x + waist) +
        " " +
        mid +
        "S" +
        (x + waist) +
        " " +
        top +
        " " +
        (x + foot) +
        " " +
        top +
        "v1H" +
        (x - foot) +
        "v-1C" +
        (x - waist) +
        " " +
        top +
        " " +
        (x - waist) +
        " " +
        (mid + h * 0.21) +
        " " +
        (x - waist) +
        " " +
        mid +
        "S" +
        (x - waist) +
        " " +
        topEdge +
        " " +
        (x - shoulder) +
        " " +
        topEdge +
        "Z";
    }
  }
  render("#actions", d);
  return active;
});
function feedback(id, message) {
  $(id + " output").textContent = message;
}
async function copy(text, id = "#actions") {
  try {
    await navigator.clipboard.writeText(text);
    feedback(id, "Copied");
  } catch {
    $("#fallback h2").textContent = "Copy this text";
    $("#fallback textarea").value = text;
    $("#fallback").showModal();
    $("#fallback textarea").select();
  }
}
function command(i) {
  const path = $("#actions .rig>svg path").getAttribute("d");
  if (i === 0) {
    variant = (variant + 1) % 4;
    feedback("#actions", "Corner radius · " + (20 + 8 * variant) + " px");
    actions.wake();
  }
  if (i === 1)
    copy(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 272"><path d="' +
        path +
        '"/></svg>',
    );
  if (i === 2)
    copy(
      JSON.stringify(
        {
          spring: flags[1] ? mercury : crisp,
          autoMerge: flags[0],
          snapTension: flags[1],
        },
        null,
        2,
      ),
    );
  if (i === 3) {
    reset();
    feedback("#actions", "Controls reset");
  }
}
list("#action-list button").forEach((b, i) => (b.onclick = () => command(i)));
$("#actions").onkeydown = (e) => {
  if (e.key === "Escape") {
    menu(false);
    toggle.focus();
  }
  const k = ["n", "s", "c", "r"].indexOf(e.key.toLowerCase());
  if (k !== -1 && expanded && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    command(k);
  }
};

// Stretch the active interval between its current position and a trailing cap.
const trail = state(215),
  period = state(215),
  times = list(".period button"),
  switches = list(".settings button"),
  knobs = [state(53), state(19)];
let current = 2;
function select(i) {
  current = i;
  times.forEach((el, j) => on(el, "pressed", i === j));
  controls.wake();
}
times.forEach((el, i) => {
  el.onclick = () => select(i);
  el.onkeydown = (e) => {
    if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
      e.preventDefault();
      select((i + (e.key === "ArrowRight" ? 1 : 3)) % 4);
      times[current].focus();
    }
  };
});
switches.forEach(
  (el, i) =>
    (el.onclick = () => {
      flags[i] = !flags[i];
      on(el, "checked", flags[i]);
      controls.wake();
      cursor.wake();
      dock.wake();
    }),
);
const controls = scheduler((dt) => {
  let active = advance(period, current * 86 + 43, dt, flow);
  if (
    advance(trail, current * 86 + 43, dt, {
      stiffness: 92,
      damping: 18,
      mass: 1,
    })
  )
    active = true;
  const lead = limit(period.value, 39, 305),
    tail = limit(trail.value, 39, 305);
  const distance = abs(lead - tail);
  const shear = limit(distance / 52);
  const head = rect(lead, 26, 94 - 43 * shear, 56 - 5 * shear);
  const back = rect(tail, 26, 94 - 65 * shear, 56 - 27 * shear);
  render(".period", connect(head, back, { distance: 97, tension: 0.65 }));
  knobs.forEach((s, i) => {
    if (advance(s, flags[i] ? 53 : 19, dt, flags[1] ? syrup : flow))
      active = true;
    // Two stationary droplets exchange volume through a filament.
    const k = limit((s.value - 19) / 34);
    const wave = Math.sin(k * Math.PI);
    const left = circle(19 - 2 * wave, 19, 16.8 - 11.5 * k + wave * 0.7);
    const right = circle(53 + 2 * wave, 19, 5.3 + 11.5 * k + wave * 0.7);
    render(
      ".settings button:nth-child(" + (i + 1) + ")",
      connect(left, right, { distance: 24 + wave * 11, tension: 0.95 }),
    );
  });
  return active;
});
// Combine filled silhouettes when the droplet reaches two controls.
const pad = $("#cursor .rig"),
  targets = list("#cursor button");
const boxes = [
  circle(33, 136, 29),
  rect(180, 136, 190, 58),
  circle(327, 136, 29),
];
const px = state(180),
  py = state(86),
  size = state(0);
let aimX = 180,
  aimY = 86,
  show = false,
  held = null,
  bounds;
function point(x, y) {
  aimX = limit(x, 10, 350);
  aimY = limit(y, 28, 244);
  if (!show) {
    silkX.value = px.value = aimX;
    silkY.value = py.value = aimY;
  }
  show = true;
  cursor.wake();
}
function move(e) {
  if (!bounds) bounds = pad.getBoundingClientRect();
  point(
    ((e.clientX - bounds.left) * 360) / bounds.width,
    ((e.clientY - bounds.top) * 272) / bounds.height,
  );
}
function hide() {
  held = null;
  show = false;
  cursor.wake();
}
pad.onpointerenter = (e) => {
  bounds = pad.getBoundingClientRect();
  if (e.pointerType !== "touch") move(e);
};
pad.onpointerdown = (e) => {
  if (!e.isPrimary) return;
  held = e.pointerId;
  bounds = pad.getBoundingClientRect();
  if (e.pointerType !== "mouse") e.target.setPointerCapture(e.pointerId);
  move(e);
};
pad.onpointermove = (e) => {
  if (e.pointerType !== "touch" || e.pointerId === held) move(e);
};
pad.onpointerup = (e) => {
  held = null;
  if (e.pointerType !== "mouse" || !pad.matches(":hover")) hide();
};
pad.onpointercancel = hide;
pad.onpointerleave = () => {
  if (held === null) hide();
};
window.addEventListener("scroll", () => (bounds = null), true);
targets.forEach((el, i) => {
  place(el, boxes[i]);
  el.onclick = () => {
    const url = "https://github.com/flakelabs/oozly";
    if (i === 0)
      feedback("#cursor", "Press C here to copy the repository link.");
    if (i === 1) copy(url, "#cursor");
    if (i === 2) window.open(url, "_blank", "noopener,noreferrer");
  };
  el.onkeydown = (e) => {
    if (e.key.toLowerCase() === "c" && !e.ctrlKey && !e.metaKey && !e.altKey)
      targets[1].click();
    const d = {
      ArrowLeft: [-10, 0],
      ArrowRight: [10, 0],
      ArrowUp: [0, -10],
      ArrowDown: [0, 10],
    }[e.key];
    if (d) {
      e.preventDefault();
      point(aimX + d[0], aimY + d[1]);
    }
    if (e.key === "Escape") hide();
  };
  el.onblur = hide;
});
const follow = { stiffness: 740, damping: 39, mass: 1 };
const silkX = state(180),
  silkY = state(86);
const cursor = scheduler((dt) => {
  let active = advance(px, aimX, dt, follow);
  if (advance(py, aimY, dt, follow)) active = true;
  if (advance(size, show ? 16 : 0, dt)) active = true;
  const ball = circle(px.value, py.value, max(0.1, size.value));
  if (advance(silkX, aimX, dt, { stiffness: 185, damping: 23, mass: 1 }))
    active = true;
  if (advance(silkY, aimY, dt, { stiffness: 185, damping: 23, mass: 1 }))
    active = true;
  const trail = circle(silkX.value, silkY.value, max(0.1, size.value * 0.64));
  let used = false;
  let path = boxes
    .map((b) => {
      if (size.value > 0.25 && flags[0] && gap(b, ball) < 53) {
        used = true;
        return liquid(b, ball, min(38, size.value * 3));
      }
      return rounded(b);
    })
    .join("");
  if (!used && size.value > 0.25) path += rounded(ball);
  if (size.value > 0.25 && flags[0]) {
    path += liquid(ball, trail, 70);
    for (const b of boxes)
      if (gap(b, trail) < 28) path += liquid(b, trail, min(28, size.value * 2));
  }
  render("#cursor", path);
  return active;
});

// The inner pair leads. The outer pair peels away after the first split.
const tools = list("#dock button"),
  hub = tools.shift(),
  inner = state(0),
  outer = state(0);
let opened = false;
function expand(value) {
  opened = value;
  on(hub, "expanded", value);
  tools.forEach((el) => {
    el.inert = !value;
  });
  feedback("#dock", value ? "Choose a tool" : "Dock closed");
  dock.wake();
}
hub.onclick = () => expand(!opened);
$("#dock").onkeydown = (e) => {
  if (e.key === "Escape") {
    expand(false);
    hub.focus();
  }
};
tools.forEach(
  (el, i) =>
    (el.onclick = () => {
      tools.forEach((b, j) => on(b, "pressed", i === j));
      feedback("#dock", el.getAttribute("aria-label") + " selected");
    }),
);
const dock = scheduler((dt) => {
  const model = flags[1] ? { stiffness: 115, damping: 14, mass: 1 } : syrup;
  let active = advance(inner, opened ? 76 : 0, dt, model);
  const goal = opened ? min(146, max(0, (inner.value - 42) * 5.3)) : 0;
  if (advance(outer, goal, dt, model)) active = true;
  const a = limit(inner.value, 0, 81),
    b = max(a, limit(outer.value, 0, 151));
  const mid = circle(180, 136, 34);
  place(hub, mid);
  hub.querySelector("svg").style.rotate = (45 * a) / 76 + "deg";
  let path = rounded(mid);
  const nodes = [-b, -a, a, b].map((x, i) => {
    const isOuter = i === 0 || i === 3;
    const progress = limit(isOuter ? (b - a) / 70 : a / 76);
    const arc = Math.sin(progress * Math.PI);
    const emerging = limit((progress - 0.58) / 0.42);
    // Each bud takes the long way out, forming a visible thread before release.
    const radius = 14 + 14 * emerging ** 2;
    const node = circle(180 + x, 136 + (isOuter ? -24 : 21) * arc, radius);
    place(tools[i], node);
    tools[i].style.opacity = limit(
      ((i === 0 || i === 3 ? b - a : a) - 40) / 22,
    );
    tools[i].style.pointerEvents = opened && abs(x) > 45 ? "auto" : "none";
    return node;
  });
  if (a > 0.01) {
    for (const [i, j] of [
      [1, 0],
      [2, 3],
    ]) {
      path += liquid(mid, nodes[i], 23);
      if (b > a + 0.01) path += liquid(nodes[i], nodes[j], 24);
    }
  }
  render("#dock", path);
  return active;
});
function reset() {
  variant = 0;
  select(2);
  hide();
  expand(false);
  menu(true);
  flags[0] = true;
  flags[1] = false;
  switches.forEach((el, i) => on(el, "checked", flags[i]));
  tools.forEach((el) => on(el, "pressed", false));
  feedback("#cursor", "Drag inside this area or use the arrow keys.");
}
const resize = new ResizeObserver((entries) => {
  for (const entry of entries) {
    const w = entry.contentRect.width;
    if (w)
      entry.target.querySelector(".rig").style.transform =
        "scale(" + min(1, (w - 12) / 360) + ")";
  }
  bounds = null;
});
list(".tests article").forEach((el) => resize.observe(el));
select(current);
actions.wake();
cursor.wake();
dock.wake();
tools.forEach((el) => (el.inert = true));

export const replayExamples = {
  actions: () => menu(!expanded),
  switches: () => select((current + 1) % times.length),
  cursor: () => {
    point(172, 66);
    point(252, 98);
  },
  dock: () => expand(!opened),
};
