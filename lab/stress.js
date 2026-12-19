import {
  gridScene,
  mixerScene,
  lockMixer,
  clearSurface,
  modes,
  pause,
} from "./scenes.js";

const $ = (s) => document.querySelector(s),
  dialog = $("#benchmark"),
  picker = $("#preview-mode"),
  workloads = Array.from(document.querySelectorAll("#workloads button")),
  run = $("#run"),
  pairs = $("#pairs"),
  batch = $("#batch"),
  results = $("#results"),
  status = $("#progress");
let frame,
  offset = 0,
  mixing = false;
picker.innerHTML = modes
  .map((m, i) => '<option value="' + i + '">' + m + "</option>")
  .join("");
function makeRenderer(mode, n, grouped, timed = true) {
  return mixing ? mixerScene(mode, timed) : gridScene(mode, n, grouped);
}
function preview(mode = +picker.value) {
  picker.value = mode;
  makeRenderer(mode, +pairs.value, batch.checked, false)(0);
  results
    .querySelectorAll("tbody button")
    .forEach((el, i) => el.setAttribute("aria-pressed", String(i === mode)));
}
function reset() {
  run.textContent = "Run all";
  results.replaceChildren();
  status.textContent = mixing
    ? "Try the faders or run all four effects for 17 seconds."
    : "Keep this tab visible for 13 seconds.";
  if (dialog.open) preview();
}
function choose(value) {
  pause();
  mixing = value;
  workloads.forEach((button, i) =>
    button.setAttribute("aria-pressed", String(Boolean(i) === value)),
  );
  $("#grid-scene").hidden = $("#load").hidden = $(".batch").hidden = value;
  $("#mixer").hidden = !value;
  reset();
}
function lock(value) {
  run.disabled = pairs.disabled = batch.disabled = picker.disabled = value;
  workloads.forEach((b) => (b.disabled = value));
  lockMixer(value);
}
function stop() {
  cancelAnimationFrame(frame);
  pause();
  lock(false);
  clearSurface();
}
function openBenchmark() {
  if (!["#benchmark", "#mixer"].includes(location.hash)) return;
  if (!dialog.open) dialog.showModal();
  stop();
  choose(location.hash === "#mixer");
}
$("#bench").onclick = () => {
  dialog.showModal();
  choose(false);
};
workloads.forEach((button, i) => (button.onclick = () => choose(Boolean(i))));
window.addEventListener("hashchange", openBenchmark);
dialog.onclose = () => {
  stop();
  if (["#benchmark", "#mixer"].includes(location.hash))
    history.replaceState(null, "", location.pathname + location.search);
};
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) return;
  pause();
  if (run.disabled) {
    stop();
    reset();
    status.textContent =
      "Run interrupted. Keep this tab visible and try again.";
  }
});
pairs.onchange = batch.onchange = reset;
picker.onchange = () => preview();
openBenchmark();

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
  clearSurface();
  lock(true);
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
  const order = modes.map((_, i) => (offset + i) % modes.length);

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

          rows.forEach((r, i) => {
            const button = document.createElement("button");
            button.textContent = modes[i];
            button.title = "Show the same frame with " + modes[i];
            button.onclick = () => preview(i);
            r.cells[0].replaceChildren(button);
          });
          preview(0);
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
        picker.value = mode;
        measure(
          mixing ? 4000 : 3000,
          400,
          makeRenderer(mode, n, grouped),
          (stats) => {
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
          },
        );
      }
      next();
    },
  );
};
