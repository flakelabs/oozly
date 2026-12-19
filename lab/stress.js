import { circlePair } from "../src/index.ts";

const $ = (s) => document.querySelector(s),
  dialog = $("#benchmark"),
  svg = $("#stress"),
  run = $("#run"),
  pairs = $("#pairs"),
  batch = $("#batch"),
  results = $("#results"),
  status = $("#progress");
const modes = ["Oozly", "Shared blur", "Per-pair blur"];
let frame,
  offset = 0;
function openBenchmark() {
  if (location.hash === "#benchmark" && !dialog.open) {
    pairs.value = "100";
    reset();
    dialog.showModal();
  }
}
function reset() {
  svg.replaceChildren();
  run.textContent = "Run all";
  results.replaceChildren();
  status.textContent = "Keep the tab visible for ten seconds.";
}
function stop() {
  cancelAnimationFrame(frame);
  run.disabled = pairs.disabled = batch.disabled = false;
  svg.replaceChildren();
}
$("#bench").onclick = () => dialog.showModal();
window.addEventListener("hashchange", openBenchmark);
dialog.onclose = () => {
  stop();
  reset();
  if (location.hash === "#benchmark")
    history.replaceState(null, "", location.pathname + location.search);
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden && run.disabled) {
    stop();
    reset();
    status.textContent =
      "Run interrupted. Keep this tab visible and try again.";
  }
});
pairs.onchange = batch.onchange = reset;
openBenchmark();

// Both filter runs have identical transforms, circle nodes and coordinates.
// Only the placement and region of the filter change.
function makeRenderer(mode, n, grouped) {
  const oozly = mode === 0,
    shared = mode === 1;
  const circles = circlePair(10, { distance: 10 });
  const mark = oozly
    ? '<path transform="' + circles.transform + '"/>'
    : '<circle cx="18" cy="20" r="10"/><circle cy="20" r="10"/>';
  const width = shared ? 808 : 88,
    height = shared ? Math.ceil(n / 10) * 40 + 8 : 48;
  const filter =
    '<defs><filter id="blur" filterUnits="userSpaceOnUse" x="-5" y="-4" width="' +
    width +
    '" height="' +
    height +
    '"><feGaussianBlur stdDeviation="4"/><feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 20 -8"/></filter></defs>';
  const attr = ' filter="url(#blur)"';
  const positions = Array.from({ length: n }, (_, i) => ({
    x: (i % 10) * 80,
    y: Math.floor(i / 10) * 40,
  }));
  const combined = oozly && grouped;
  const grid = combined
    ? mark
    : positions
        .map(
          ({ x, y }) =>
            '<g transform="translate(' +
            x +
            " " +
            y +
            ')"' +
            (mode === 2 ? attr : "") +
            ">" +
            mark +
            "</g>",
        )
        .join("");
  svg.innerHTML = oozly
    ? grid
    : filter + (shared ? "<g" + attr + ">" + grid + "</g>" : grid);
  const nodes = Array.from(
    svg.querySelectorAll(oozly ? "path" : "circle:last-child"),
  );
  return (elapsed) => {
    let d = "";
    for (let i = 0; i < n; i++) {
      const cx = 41 + 10 * Math.sin(i + elapsed * 0.006);
      if (combined) {
        const { x, y } = positions[i];
        d += circles.path(x + 18, y + 20, x + cx, y + 20);
      } else if (oozly)
        nodes[i].setAttribute("d", circles.path(18, 20, cx, 20));
      else nodes[i].setAttribute("cx", cx);
    }
    if (combined) nodes[0].setAttribute("d", d);
  };
}

const avg = (values) => values.reduce((sum, x) => sum + x, 0) / values.length;
function measure(duration, warmup, draw, done) {
  let first, last;
  const times = [],
    gaps = [];
  function tick(t) {
    first ??= t;
    const elapsed = t - first,
      now = performance.now();
    draw(elapsed);
    if (last !== undefined && elapsed > warmup) {
      times.push(performance.now() - now);
      gaps.push(t - last);
    }
    last = t;
    if (elapsed < duration) {
      frame = requestAnimationFrame(tick);
      return;
    }
    if (gaps.length < 5) {
      stop();
      reset();
      status.textContent = "Too few frames. Close other tasks and try again.";
      return;
    }
    gaps.sort((a, b) => a - b);
    done({
      gaps,
      fps: 1000 / avg(gaps),
      p95: gaps[Math.ceil(gaps.length * 0.95) - 1],
      js: avg(times),
    });
  }
  frame = requestAnimationFrame(tick);
}
run.onclick = () => {
  const n = +pairs.value,
    grouped = batch.checked;
  svg.replaceChildren();
  run.disabled = pairs.disabled = batch.disabled = true;
  status.textContent = "Measuring browser timing…";
  results.innerHTML =
    "<table><thead><tr><th>Renderer</th><th>FPS</th><th>p95<small>ms</small></th><th>JS<small>ms</small></th><th>Late<small>%</small></th></tr></thead><tbody>" +
    modes
      .map(
        (title) =>
          '<tr><th scope="row">' +
          title +
          "</th><td>–</td><td>–</td><td>–</td><td>–</td></tr>",
      )
      .join("") +
    "</tbody></table>";
  const rows = results.querySelectorAll("tbody tr");
  const order = modes.map((_, i) => (offset + i) % 3);

  measure(
    1000,
    0,
    () => {},
    ({ fps, gaps }) => {
      const late = 1.5 * gaps[Math.floor(gaps.length / 2)];
      const base = "Browser baseline " + fps.toFixed(1) + " fps";
      function next() {
        const mode = order.shift();
        if (mode === undefined) {
          stop();
          offset = (offset + 1) % modes.length;
          // Leave a still frame for inspection of output.
          function show(mode) {
            makeRenderer(mode, n, grouped)(0);
            rows.forEach((r, i) =>
              r
                .querySelector("button")
                .setAttribute("aria-pressed", String(i === mode)),
            );
          }
          rows.forEach((r, i) => {
            const button = document.createElement("button");
            button.textContent = modes[i];
            button.title = "Show the same frame with " + modes[i];
            button.onclick = () => show(i);
            r.cells[0].replaceChildren(button);
          });
          show(0);
          status.textContent =
            base +
            ". Late gaps exceed " +
            late.toFixed(1) +
            " ms. Select a renderer to compare shapes.";

          run.textContent = "Run again";
          return;
        }
        status.textContent = base + " · " + modes[mode] + "…";
        rows[mode].classList.add("running");
        measure(3000, 400, makeRenderer(mode, n, grouped), (stats) => {
          rows[mode].classList.remove("running");
          const cells = rows[mode].cells;
          cells[1].textContent = stats.fps.toFixed(1);
          cells[2].textContent = stats.p95.toFixed(1);
          cells[3].textContent = stats.js.toFixed(2);
          const delays = stats.gaps.filter((gap) => gap > late).length;
          cells[4].textContent = ((100 * delays) / stats.gaps.length).toFixed(
            1,
          );
          next();
        });
      }
      next();
    },
  );
};
