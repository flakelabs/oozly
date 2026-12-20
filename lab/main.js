import { liquidPair } from "../src/liquid.ts";
import {
  recoil,
  pair,
  scheduler,
  crisp,
  mercury,
  step,
  rounded,
} from "../src/index.ts";
import { icon, mountIcons } from "./icons.js";
import "./stress.js";
import "./gallery.js";

mountIcons();
const $ = (q) => document.querySelector(q),
  all = (q) => [...document.querySelectorAll(q)];
const stage = $("#stage"),
  demo = $("#demo"),
  shape = $("#shape"),
  guide = $("#guide"),
  reach = $("#reach");
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const min = Math.min,
  max = Math.max,
  clamp = (v, a, b) => min(b, max(a, v));
const box = (x, y, width, height, radius = height / 2) => ({
  x: x - width / 2,
  y: y - height / 2,
  width,
  height,
  radius,
});
const center = (b) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 });
const state = (value) => ({ value, velocity: 0 });
const loop = scheduler(draw);
const adhesion = $("#adhesion"),
  rebound = $("#rebound"),
  damping = $("#damping"),
  half = $("#half");
let w,
  h,
  cx,
  cy,
  index = 0,
  mode = 0,
  physics = crisp,
  inspect = false,
  link,
  metal,
  drag,
  elapsed,
  animating,
  open,
  tab,
  anchor,
  mobile,
  goal,
  x,
  y,
  progress,
  kick,
  previous,
  scene,
  selected = 0;
function choose(list, i) {
  list.forEach((b, j) => b.setAttribute("aria-pressed", i === j));
}
function group(q, fn) {
  const list = all(q + " button");
  list.forEach(
    (b, i) =>
      (b.onclick = () => {
        choose(list, i);
        fn(i);
      }),
  );
}
function paintMode() {
  stage.classList.toggle("line", mode === 1);
  stage.classList.toggle("cut", mode === 2);
  const d = $("#art");
  d.innerHTML =
    mode === 2
      ? Array.from({ length: Math.ceil(w / 5) + 60 }, (_, i) => {
          const x = i * 5 - 140;
          return (
            '<path stroke="var(--paper)" stroke-width="1.1" opacity=".32" fill="none" d="M' +
            x +
            " 0q180 " +
            h * 0.33 +
            " 0 " +
            h * 0.58 +
            "T" +
            x +
            " " +
            h +
            '"/>'
          );
        }).join("")
      : "";
  loop.wake();
}
group("nav", (i) => {
  index = i;
  mount();
});
group("#modes", (i) => {
  mode = i;
  paintMode();
});
function resetMotion() {
  link = pair(adhesion.value / 100);
  metal = liquidPair();
  kick = state(0);
}
group("#physics", (i) => {
  physics = i ? mercury : crisp;
  resetMotion();
  if (!reduce.matches && stage.isConnected && scene) $("#play").click();
  loop.wake();
});
if (location.hash === "#mercury") $("#physics button:last-child").click();
$("#inspect").onclick = (e) => {
  inspect = !inspect;
  e.currentTarget.setAttribute("aria-pressed", inspect);
  stage.classList.toggle("inspect", inspect);
  loop.wake();
};
function syncTheme() {
  const dark = document.documentElement.classList.contains("dark");
  $("#theme").setAttribute("aria-pressed", dark);
  $("#theme").innerHTML = icon(dark ? "sun" : "moon");
}
syncTheme();
$("#theme").onclick = () => {
  const dark = document.documentElement.classList.toggle("dark");
  syncTheme();
  try {
    localStorage.setItem("oozly-theme", dark ? "dark" : "light");
  } catch {}
};
for (const field of [adhesion, rebound, damping]) {
  const label = document.createElement("output");
  label.htmlFor.add(field.id);
  field.after(label);
  label.value = field.value + "%";
}
$("#defaults").onclick = () => {
  for (const field of [adhesion, rebound, damping, reach])
    field.value = field.defaultValue;
  half.checked = false;
  reach.oninput();
};
adhesion.oninput =
  rebound.oninput =
  damping.oninput =
  half.onchange =
  reach.oninput =
    () => {
      $("#reach").closest(".range").querySelector("output").value =
        reach.value + " px";
      for (const field of [adhesion, rebound, damping])
        field.nextElementSibling.value = field.value + "%";
      resetMotion();
      loop.wake();
    };
$("#reset").onclick = () => {
  mount();
};
function position(el, b) {
  el.style.transform = "translate(" + b.x + "px," + b.y + "px)";
  const size = b.width + " " + b.height;
  if (el.dataset.size !== size) {
    el.style.width = b.width + "px";
    el.style.height = b.height + "px";
    el.dataset.size = size;
  }
}
function aim(p, direct = false) {
  const rx = mobile.width / 2 + 5,
    ry = mobile.height / 2 + 6;
  goal = { x: clamp(p.x, rx, w - rx), y: clamp(p.y, ry, h - ry) };
  if (direct || reduce.matches) {
    x = state(goal.x);
    y = state(goal.y);
  }
  loop.wake();
}
function handle(el) {
  el.onpointerdown = (e) => {
    if (e.button || drag) return;
    el.setPointerCapture(e.pointerId);
    guide.setAttribute("hidden", "");
    animating = false;
    drag = {
      id: e.pointerId,
      x: x.value - e.clientX,
      y: y.value - e.clientY,
      ox: e.clientX,
      oy: e.clientY,
    };
  };
  el.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return;
    aim({ x: e.clientX + drag.x, y: e.clientY + drag.y }, true);
  };
  el.onpointerup = (e) => {
    if (drag?.id !== e.pointerId) return;
    const click = Math.hypot(e.clientX - drag.ox, e.clientY - drag.oy) < 4;
    drag = null;
    loop.wake();
    if (click) toggleDock();
  };
  el.onlostpointercapture = el.onpointercancel = () => {
    drag = null;
    loop.wake();
  };
  el.onclick = (e) => {
    if (!e.detail) toggleDock();
  };
  el.onkeydown = (e) => {
    if (
      ![
        "ArrowUp",
        "ArrowDown",
        "ArrowLeft",
        "ArrowRight",
        "Home",
        "Escape",
      ].includes(e.key)
    )
      return;
    e.preventDefault();
    guide.setAttribute("hidden", "");
    animating = false;
    const d = e.shiftKey ? 1 : 12;
    aim(
      ["Home", "Escape"].includes(e.key)
        ? center(mobile)
        : {
            x:
              goal.x + d * ((e.key === "ArrowRight") - (e.key === "ArrowLeft")),
            y: goal.y + d * ((e.key === "ArrowDown") - (e.key === "ArrowUp")),
          },
    );
  };
}
function toggleDock() {
  animating = false;
  guide.setAttribute("hidden", "");
  const initial = center(mobile);
  aim(
    Math.hypot(goal.x - initial.x, goal.y - initial.y) > 40
      ? initial
      : {
          x: index === 3 ? initial.x : cx,
          y: cy + min(h / 2 - 8 - mobile.height / 2, 158),
        },
  );
}
function menu(value) {
  open = value;
  $(".trigger").setAttribute("aria-expanded", open);
  $(".list").inert = !open;
  loop.wake();
}
function select(i) {
  tab = i;
  choose(all(".tab"), i);
  loop.wake();
}
function mount() {
  loop.stop();
  drag = null;
  animating = false;
  open = false;
  resetMotion();
  progress = state(0);
  previous = "";
  tab = 0;
  guide.setAttribute("hidden", "");
  for (const field of [adhesion, rebound])
    field.disabled = index === 1 || index === 2;
  $("#name").textContent = all("nav button")[index].textContent;
  $("#number").textContent = "0" + (index + 1);
  $("#instruction").textContent = [
    "Tap + to split or join. You can also drag it or use the arrow keys.",
    "Open the menu and choose a sort order.",
    "Change the view to stretch the indicator.",
    "Drag the distance card or move it with the arrow keys.",
  ][index];
  const scale = min(1, (w - 24) / 446);
  if (index === 0) {
    const size = 84 * scale,
      len = 314 * scale,
      space = 24 * scale;
    anchor = box(cx - (size + space) / 2, cy, len, size);
    mobile = box(cx + (len + space) / 2, cy, size, size);
    demo.innerHTML =
      '<div class="tools" role="group" aria-label="Drawing tool">' +
      ["Select", "Frame", "Shape", "Pen", "Text"]
        .map(
          (key) =>
            '<button aria-label="' +
            key +
            '" title="' +
            key +
            '">' +
            icon(key) +
            "</button>",
        )
        .join("") +
      '</div><button class="chip" aria-label="Detach or return the plus button" aria-describedby="instruction"><span>' +
      icon("plus") +
      "</span></button>";
    const tools = all(".tools button");
    choose(tools, 0);
    tools.forEach((b, i) => (b.onclick = () => choose(tools, i)));
    scene = $(".chip");
    position($(".tools"), anchor);
    handle(scene);
    guide.removeAttribute("hidden");
    guide.style.left = center(mobile).x + "px";
    guide.style.top = cy - size / 2 - 64 + "px";
    guide.style.transformOrigin = "2px center";
    guide.style.transform = w < 720 ? "scaleX(-1)" : "";
    guide
      .querySelector("text")
      .setAttribute("transform", w < 720 ? "translate(198 0) scale(-1 1)" : "");
  } else if (index === 1) {
    anchor = box(cx, cy - 85, 174, 54);
    mobile = box(cx, cy + 34, 226, 150, 23);
    const keys = ["Order", "Name", "Date"];
    demo.innerHTML =
      '<button class="trigger" aria-expanded="false" aria-controls="options"></button><div class="list" id="options" inert>' +
      keys
        .map(
          (k, i) =>
            "<button>" +
            icon(k) +
            ["Manual", "Name", "Date added"][i] +
            "</button>",
        )
        .join("") +
      "</div>";
    const trigger = $(".trigger");
    function label() {
      trigger.innerHTML =
        ["Manual", "Name", "Date added"][selected] + icon("down");
      all(".list button").forEach((b, i) => {
        b.classList.toggle("chosen", i === selected);
        b.setAttribute("aria-pressed", selected === i);
      });
    }
    label();
    position(trigger, anchor);
    trigger.onclick = () => {
      animating = false;
      menu(!open);
    };
    all(".list button").forEach(
      (b, i) =>
        (b.onclick = () => {
          animating = false;
          selected = i;
          label();
          trigger.focus();
          menu(false);
        }),
    );
    scene = $(".list");
  } else if (index === 2) {
    const width = min(132, (w - 20) / 3);
    anchor = box(cx - width, cy, width, 54);
    mobile = { ...anchor };
    demo.innerHTML = ["Day", "Week", "Month"]
      .map((k) => '<button class="tab">' + k + "</button>")
      .join("");
    all(".tab").forEach((b, i) => {
      position(b, { ...anchor, x: anchor.x + i * width });
      b.onclick = () => {
        animating = false;
        select(i);
      };
    });
    select(0);
  } else {
    const width = min(194, (w - 40) / 2),
      height = min(142, h * 0.28),
      rise = min(34, h * 0.09);
    anchor = box(cx - width / 2 - 9, cy - rise, width, height, 26);
    mobile = box(cx + width / 2 + 9, cy + rise, width, height, 26);
    demo.innerHTML =
      '<div class="card"><small>Altitude</small><strong>841 m</strong></div><button class="card" aria-describedby="instruction"><small>Distance</small><strong>4.2 km</strong></button>';
    position($(".card"), anchor);
    scene = $("button.card");
    handle(scene);
  }
  if (index === 0 || index === 3) position(scene, mobile);
  aim(center(mobile), true);
  if (index === 2) progress = state(anchor.x);
  loop.wake();
}
document.addEventListener("keydown", (e) => {
  if (index === 1 && e.key === "Escape" && open) {
    animating = false;
    menu(false);
    $(".trigger").focus();
  }
});
demo.onclick = (e) => {
  if (index === 1 && e.target === demo) {
    animating = false;
    menu(false);
  }
};
$("#play").onclick = () => {
  guide.setAttribute("hidden", "");
  if (reduce.matches) {
    if (index === 1) menu(!open);
    else if (index === 2) select((tab + 1) % 3);
    else toggleDock();
    return;
  }
  elapsed = 0;
  animating = true;
  loop.wake();
};
function replay(dt) {
  elapsed += dt;
  const t = min(1, elapsed / 2.2),
    p = Math.sin(t * Math.PI) ** 2;
  if (index === 1) {
    if (open !== t < 0.7) menu(t < 0.7);
  } else if (index === 2) {
    const i = t < 0.25 ? 1 : t < 0.53 ? 2 : 0;
    if (i !== tab) select(i);
  } else {
    const initial = center(mobile);
    if (index === 3)
      aim({
        x: initial.x,
        y: initial.y + (h - 8 - mobile.height / 2 - initial.y) * p,
      });
    else
      aim({
        x: initial.x - (initial.x - cx) * p * 1.45,
        y: initial.y - min(145, h / 2 - 15 - mobile.height / 2) * p,
      });
  }
  if (t === 1) animating = false;
}
function update(s, to, dt) {
  if (reduce.matches) {
    s.value = to;
    s.velocity = 0;
    return false;
  }
  return step(s, to, dt, {
    ...physics,
    damping: (physics.damping * damping.value) / 100,
  });
}
function draw(dt) {
  if (!anchor || $("#workbench").hidden) return false;
  if (half.checked) dt *= 0.5;
  if (animating) replay(dt);
  let active = animating,
    a = anchor,
    b = mobile;
  if (index === 1) {
    if (update(progress, open ? 1 : 0, dt)) active = true;
    const t = clamp(progress.value, 0, 1);
    b = box(cx, center(a).y + 119 * t, 140 + 86 * t, 40 + 110 * t, 20 + 3 * t);
    scene.hidden = !t;
    position(scene, mobile);
    scene.style.opacity = clamp((t - 0.77) * 5, 0, 1);
    scene.style.visibility = t < 0.77 ? "hidden" : "visible";
  } else if (index === 2) {
    if (update(progress, anchor.x + tab * anchor.width, dt)) active = true;
    const offset = clamp(
      progress.velocity * 0.04,
      -anchor.width * 0.7,
      anchor.width * 0.7,
    );
    a = { ...anchor, x: progress.value };
    b = { ...anchor, x: a.x - offset };
  } else {
    if (update(x, goal.x, dt)) active = true;
    if (update(y, goal.y, dt)) active = true;
    b = box(x.value, y.value, mobile.width, mobile.height, mobile.radius);
    position(scene, b);
    if (index === 3) {
      const overlap = Math.min(
        a.width - Math.abs(center(a).x - x.value),
        a.height - Math.abs(center(a).y - y.value),
      );
      demo.firstElementChild.style.opacity = clamp(1 - overlap / 18, 0, 1);
    }
  }
  const options = {
    distance: +reach.value,
    tension: physics === crisp ? 0.57 : 0.84,
  };
  const liquid = physics === mercury && (index === 0 || index === 3);
  let z = liquid
    ? metal(a, b, dt, {
        ...options,
        reducedMotion: reduce.matches,
        adhesion: adhesion.value / 100,
        rebound: rebound.value / 100,
      })
    : link(a, b, options);
  if ((index === 1 && !open && !active) || (index === 2 && !active))
    z = { ...z, path: rounded(a), curves: [] };
  if (liquid) {
    active ||= z.active;
  } else {
    if (z.snapped && !reduce.matches && (index === 0 || index === 3)) {
      kick = state((rebound.value / 100) * min(9, options.distance * 0.24));
      kick.velocity = -35;
    }
    if (z.joined) kick = state(0);
    if (kick.value > 0 && update(kick, 0, dt)) {
      active = true;
      if (!z.joined) {
        z.path = recoil(a, b, kick.value);
      }
    }
  }
  if (previous !== z.path) {
    shape.setAttribute("d", z.path);
    previous = z.path;
  }
  if (inspect) {
    let wire = "",
      dots = "";
    const pt = (p) => p.x + " " + p.y;
    for (const [start, u, v, end] of z.curves) {
      wire += "M" + pt(start) + "L" + pt(u) + "M" + pt(end) + "L" + pt(v);
      for (const p of [start, u, v, end])
        dots += "M" + pt(p) + "m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0";
    }
    if (z.curves.length === 4)
      wire += "M" + pt(z.curves[0][3]) + "L" + pt(z.curves[2][3]);
    $("#wire").setAttribute("d", wire);
    $("#dots").setAttribute("d", dots);
  }
  const m = $("#measure");
  let text =
    index === 1 && !open && !active
      ? "Closed"
      : index === 2 && !active
        ? "Selected"
        : (z.phase ?? (z.joined ? "Joined" : "Separate"));
  if (inspect) {
    const [c, , d] = z.curves;
    text =
      max(0, z.gap).toFixed(1) +
      " px gap" +
      (z.curves.length === 4
        ? " · " +
          Math.hypot(c[3].x - d[3].x, c[3].y - d[3].y).toFixed(1) +
          " px span"
        : "");
  }
  if (m.textContent !== text) m.textContent = text;
  const live = active;
  const label = $("#status span"),
    value = live ? "Moving" : "Resting";
  if (label.textContent !== value) {
    label.textContent = value;
    $("#status").classList.toggle("live", live);
  }
  return active;
}
let timer;
$("#copy").onclick = async () => {
  const svg = $("#surface").cloneNode(true);
  svg.querySelectorAll("#wire,#dots").forEach((p) => p.remove());
  const ink = getComputedStyle(stage).color;
  svg.setAttribute("viewBox", "0 0 " + w + " " + h);
  svg.removeAttribute("aria-hidden");
  svg.querySelector("#shape").setAttribute("fill", mode === 1 ? "none" : ink);
  if (mode === 1) svg.querySelector("#shape").setAttribute("stroke", ink);
  if (mode === 2)
    svg
      .querySelectorAll("#art path")
      .forEach((p) =>
        p.setAttribute(
          "stroke",
          getComputedStyle(document.body).backgroundColor,
        ),
      );
  else svg.querySelector("#art").remove();
  const markup = svg.outerHTML;
  try {
    await navigator.clipboard.writeText(markup);
    const b = $("#copy");
    b.dataset.copied = "";
    b.textContent = "Copied";
    clearTimeout(timer);
    timer = setTimeout(() => {
      delete b.dataset.copied;
      b.innerHTML = icon("copy") + "Copy SVG";
    }, 1300);
  } catch {
    $("#fallback h2").textContent = "Copy this SVG";
    $("#fallback textarea").value = markup;
    $("#fallback").showModal();
    $("#fallback textarea").select();
  }
};
new ResizeObserver(([entry]) => {
  const r = entry.contentRect;
  if (!r.width) {
    animating = false;
    loop.stop();
    return;
  }
  if (r.width === w && r.height === h) {
    loop.wake();
    return;
  }
  w = r.width;
  h = r.height;
  cx = w / 2;
  cy = h / 2;
  mount();
  paintMode();
}).observe(stage);
reduce.onchange = () => {
  animating = false;
  loop.wake();
};
