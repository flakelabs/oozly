import { circlePair } from "../src/index.ts";
const $ = (s) => document.querySelector(s),
  dialog = $("#benchmark"),
  svg = $("#stress"),
  run = $("#run"),
  pairs = $("#pairs"),
  results = $("#results");
let frame;
const batch = $("#batch");
function openBenchmark() {
  if (location.hash === "#benchmark") {
    pairs.value = "100";
    dialog.showModal();
  }
}
window.addEventListener("hashchange", openBenchmark);
openBenchmark();
$("#bench").onclick = () => dialog.showModal();
function stop() {
  cancelAnimationFrame(frame);
  run.disabled = pairs.disabled = batch.disabled = false;
  svg.replaceChildren();
}
dialog.onclose = () => {
  stop();
  if (location.hash === "#benchmark")
    history.replaceState(null, "", location.pathname + location.search);
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden && run.disabled) {
    stop();
    results.textContent =
      "Run interrupted. Keep this window visible and try again.";
  }
});
pairs.onchange = batch.onchange = () => {
  results.textContent = "Settings changed. Run both again to compare.";
};
run.onclick = () => {
  const n = +pairs.value,
    grouped = batch.checked;
  const circles = circlePair(10, { distance: 10 });
  results.replaceChildren();
  run.disabled = pairs.disabled = batch.disabled = true;
  // Request the same callbacks with no moving geometry before either run.
  const baseline = document.createElement("div");
  results.append(baseline);
  baseline.textContent = "Checking browser timing...";
  let begin,
    samples = 0;
  function sample(now) {
    begin ??= now;
    if (now - begin < 1000) {
      samples++;
      frame = requestAnimationFrame(sample);
      return;
    }
    baseline.textContent =
      "Browser baseline " +
      ((1000 * samples) / (now - begin)).toFixed(1) +
      " fps";
    start(true);
  }
  function start(analytical) {
    const title = analytical ? "Oozly" : "SVG blur";
    const row = document.createElement("div");
    row.textContent = title + "…";
    results.append(row);
    const data = [],
      times = [];
    const mark = analytical
      ? '<path transform="' + circles.transform + '"/>'
      : '<g filter="url(#blur)"><circle cx="18" cy="20" r="10"/><circle cy="20" r="10"/></g>';
    svg.innerHTML =
      analytical && grouped
        ? mark
        : '<defs><filter id="blur" filterUnits="userSpaceOnUse" x="-5" y="-4" width="88" height="48"><feGaussianBlur stdDeviation="4"/><feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 20 -8"/></filter></defs>' +
          Array.from(
            { length: n },
            (_, i) =>
              '<g transform="translate(' +
              (i % 10) * 80 +
              " " +
              Math.floor(i / 10) * 40 +
              ')">' +
              mark +
              "</g>",
          ).join("");
    const nodes = Array.from(
      svg.querySelectorAll(analytical ? "path" : "circle:last-child"),
    );
    let first, last;
    function tick(t) {
      first ??= t;
      const elapsed = t - first,
        now = performance.now();
      // Each pair moves independently. Only the DOM write is shared.
      if (analytical && grouped) {
        let d = "";
        for (let i = 0; i < n; i++) {
          const x = (i % 10) * 80,
            y = Math.floor(i / 10) * 40 + 20;
          d += circles.path(
            x + 18,
            y,
            x + 41 + 10 * Math.sin(i + elapsed * 0.006),
            y,
          );
        }
        nodes[0].setAttribute("d", d);
      } else
        for (let i = 0; i < n; i++) {
          const cx = 41 + 10 * Math.sin(i + elapsed * 0.006);
          if (analytical)
            nodes[i].setAttribute("d", circles.path(18, 20, cx, 20));
          else nodes[i].setAttribute("cx", cx);
        }
      if (elapsed > 400) {
        times.push(performance.now() - now);
        data.push(t - last);
      }
      last = t;
      if (elapsed < 3000) {
        frame = requestAnimationFrame(tick);
        return;
      }
      if (data.length < 5) {
        row.textContent = "Too few samples. Try again.";
        stop();
        return;
      }
      const avg = (values) => values.reduce((s, v) => s + v, 0) / values.length;
      const p95 = data.sort((a, b) => a - b)[Math.ceil(data.length * 0.95) - 1];
      row.textContent =
        title +
        " · " +
        (1000 / avg(data)).toFixed(1) +
        " fps · p95 " +
        p95.toFixed(1) +
        " ms · JS " +
        avg(times).toFixed(2) +
        " ms/frame";
      if (analytical) {
        const budget = document.createElement("div");
        budget.className = "budget";
        budget.textContent =
          "Oozly JS " +
          (avg(times) < 2 ? "under" : "at or above") +
          " 2 ms on average";
        results.append(budget);
        start(false);
      } else stop();
    }
    frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(sample);
};
