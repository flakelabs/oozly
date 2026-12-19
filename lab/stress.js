import {
  gridScene,
  mixerScene,
  lockMixer,
  clearSurface,
  modes,
  liquidMode,
  trackedMode,
  pause,
} from "./scenes.js";

const $ = (s) => document.querySelector(s),
  dialog = $("#benchmark"),
  picker = $("#preview-mode"),
  workloads = Array.from(document.querySelectorAll("#workloads button")),
  run = $("#run"),
  pairs = $("#pairs"),
  batch = $("#batch"),
  duel = $("#duel"),
  tracked = $("#tracked"),
  more = $("#more-filters"),
  inbox = $("#inbox"),
  results = $("#results"),
  status = $("#progress");
let frame,
  offset = 0,
  mixing = false,
  app = false,
  workspace;
let loading = false;
function loadLiquid() {
  if (loading || window.OozlyLiquidLab) return;
  loading = true;
  run.disabled = true;
  run.textContent = "Loading…";
  const script = document.createElement("script");
  script.src = "./liquid.js";
  function finish() {
    loading = false;
    run.disabled = false;
    if (!window.OozlyLiquidLab) {
      script.remove();
      run.textContent = "Retry";
      status.textContent =
        "Liquid Gooey failed to load. Check the connection and retry.";
    } else if (dialog.open) reset();
  }
  script.onload = script.onerror = finish;
  document.head.append(script);
}
const plainMode = trackedMode + 1;
const selected = () =>
  app
    ? [trackedMode, liquidMode, plainMode, ...(more.checked ? [1, 3] : [])]
    : duel.checked
      ? [tracked.checked && window.OozlyLiquidLab ? trackedMode : 0, liquidMode]
      : modes.map((_, i) => i);

function title(id) {
  if (id === trackedMode) return "Oozly DOM";
  if (id === plainMode) return "Plain";
  if (app && id === 3) return "Local blur";
  return modes[id];
}
function clear() {
  workspace?.destroy();
  workspace = undefined;
  clearSurface();
}
function makeRenderer(mode, n, grouped, timed = true) {
  if (app) {
    clear();
    if (!window.OozlyLiquidLab) return () => {};
    workspace = window.OozlyLiquidLab.mountApp(
      $("#workspace"),
      title(mode),
      timed,
    );
    return workspace.draw;
  }
  return mixing ? mixerScene(mode, timed) : gridScene(mode, n, grouped);
}
function preview(mode = +picker.value) {
  picker.value = mode;
  makeRenderer(mode, +pairs.value, batch.checked, false)(0);
  results
    .querySelectorAll("tbody button")
    .forEach((el) =>
      el.setAttribute("aria-pressed", String(Number(el.dataset.mode) === mode)),
    );
}
function reset() {
  const ids = selected();
  duel.parentElement.hidden = app;
  more.parentElement.hidden = !app;
  tracked.parentElement.hidden = app || !duel.checked;
  tracked.disabled = !window.OozlyLiquidLab;
  batch.parentElement.hidden = app || mixing || ids.includes(trackedMode);
  const previous = +picker.value;
  picker.replaceChildren(...ids.map((id) => new Option(title(id), id)));
  if (ids.includes(previous)) picker.value = previous;
  picker.querySelector('option[value="' + liquidMode + '"]').disabled =
    !window.OozlyLiquidLab;
  run.textContent = loading
    ? "Loading…"
    : !window.OozlyLiquidLab
      ? "Retry"
      : app
        ? "Run app"
        : duel.checked
          ? "Compare"
          : "Run all";
  results.replaceChildren();
  const seconds = 1 + ids.length * (app ? 9 : mixing ? 4 : 3);
  status.textContent = loading
    ? "Loading Liquid Gooey…"
    : !window.OozlyLiquidLab
      ? "Liquid Gooey failed to load. Retry to compare."
      : (app
          ? "Each run repeats the same inbox actions. "
          : mixing
            ? "Try the faders. "
            : "") +
        "Keep this tab visible for " +
        seconds +
        " seconds." +
        (!app && !mixing && +pairs.value > 225
          ? " Large grids can take extra time to load."
          : "");

  if (dialog.open) preview();
}
function choose(value) {
  pause();
  clear();
  mixing = value === 1;
  app = value === 2;
  loadLiquid();
  workloads.forEach((button, i) =>
    button.setAttribute("aria-pressed", String(i === value)),
  );
  $("#grid-scene").hidden = $("#load").hidden = value !== 0;
  $("#mixer").hidden = !mixing;
  inbox.hidden = !app;
  dialog.classList.toggle("app", app);
  $("#timing-help").hidden = app;
  $("#app-help").hidden = !app;
  reset();
}
function lock(value) {
  run.disabled = value || loading;
  tracked.disabled = value || !window.OozlyLiquidLab;
  for (const control of [pairs, batch, picker, duel]) control.disabled = value;
  workloads.forEach((b) => (b.disabled = value));
  more.disabled = value;
  $("#workspace").inert = value;
  $("#app-run").hidden = !(value && app);
  if (value && app) $("#app-run span").textContent = "Measuring baseline…";
  lockMixer(value);
}
function stop() {
  cancelAnimationFrame(frame);
  pause();
  lock(false);
  clear();
}
function openBenchmark() {
  if (
    !["#benchmark", "#mixer", "#liquid", "#tracked", "#app"].includes(
      location.hash,
    )
  )
    return;
  if (!dialog.open) dialog.showModal();
  stop();
  tracked.checked = location.hash === "#tracked";
  duel.checked = tracked.checked || location.hash === "#liquid";
  choose(
    location.hash === "#app"
      ? 2
      : ["#mixer", "#liquid"].includes(location.hash)
        ? 1
        : 0,
  );
}
$("#bench").onclick = () => {
  dialog.showModal();
  choose(0);
};
workloads.forEach((button, i) => (button.onclick = () => choose(i)));
window.addEventListener("hashchange", openBenchmark);
dialog.onclose = () => {
  stop();
  if (
    ["#benchmark", "#mixer", "#liquid", "#tracked", "#app"].includes(
      location.hash,
    )
  )
    history.replaceState(null, "", location.pathname + location.search);
};
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) return;
  pause();
  if (pairs.disabled) {
    stop();
    reset();
    status.textContent =
      "Run interrupted. Keep this tab visible and try again.";
  }
});
more.onchange =
  tracked.onchange =
  duel.onchange =
  pairs.onchange =
  batch.onchange =
    reset;
$("#cancel-app").onclick = () => {
  stop();
  reset();
  run.focus();
  status.textContent = "Run stopped. Start again for a full comparison.";
};
picker.onchange = () => preview();
openBenchmark();

// Keep the same yardstick if callback cadence changes after the baseline.
const slowGapMs = 25;
const avg = (values) => values.reduce((sum, x) => sum + x, 0) / values.length;
function measure(duration, warmup, setup, done, extra) {
  extra?.();
  let first, last, drawCost;
  const times = [],
    gaps = [];
  function tick(t) {
    first ??= t;
    const elapsed = t - first;
    // Measure one completed interval, including observer work between draws.
    const cost = extra?.() ?? 0;
    if (last !== undefined && elapsed > warmup) {
      times.push(drawCost + cost);
      gaps.push(t - last);
    }
    last = t;
    if (elapsed < duration) {
      frame = requestAnimationFrame(tick);
      const now = performance.now();
      draw(elapsed);
      drawCost = performance.now() - now;
      return;
    }

    gaps.sort((a, b) => a - b);
    done({
      gaps,
      fps: 1000 / avg(gaps),
      // With fewer than 20 samples, nearest-rank p95 is just the maximum.
      p95: gaps.length >= 20 ? gaps[Math.ceil(gaps.length * 0.95) - 1] : null,
      js: avg(times),
    });
  }
  // Schedule the driver before the library observer so it sees this frame’s targets.
  frame = requestAnimationFrame(tick);
  const draw = setup();
}
run.onclick = () => {
  if (!window.OozlyLiquidLab) {
    loadLiquid();
    return;
  }
  const ids = selected();
  const n = +pairs.value,
    grouped = batch.checked;
  clear();
  lock(true);
  if (app) inbox.scrollIntoView({ block: "start" });
  status.textContent = "Measuring browser timing…";
  results.innerHTML =
    "<table><thead><tr><th>Renderer</th><th>FPS</th><th>p95<small>ms</small></th><th>JS<small>ms</small></th><th>Slow<small>%</small></th></tr></thead><tbody>" +
    ids
      .map((id) => title(id))
      .map(
        (title) =>
          '<tr><th scope="row">' +
          title +
          "</th><td>–</td><td>–</td><td>–</td><td>–</td></tr>",
      )
      .join("") +
    "</tbody></table>";
  const rows = results.querySelectorAll("tbody tr");
  const order = ids.map((_, i) => ids[(offset + i) % ids.length]);

  measure(
    1000,
    0,
    () => () => {},
    ({ fps, gaps }) => {
      if (gaps.length < 5) {
        stop();
        reset();
        status.textContent =
          "Too few baseline samples. Close other tasks and try again.";
        return;
      }
      const warnings = [];
      const base = "Browser baseline " + fps.toFixed(1) + " fps";
      function next() {
        const mode = order.shift();
        const row = rows[ids.indexOf(mode)];
        if (mode === undefined) {
          stop();
          offset++;
          // Leave a still frame for inspection of output.

          rows.forEach((r, i) => {
            const button = document.createElement("button");
            const id = ids[i];
            button.dataset.mode = id;
            button.textContent = title(id);
            button.title =
              (app ? "Try the inbox with " : "Show the same frame with ") +
              title(id);
            button.onclick = () => preview(id);
            r.cells[0].replaceChildren(button);
          });
          preview(ids[0]);
          status.textContent =
            base +
            ". Slow gaps exceed " +
            slowGapMs +
            " ms. " +
            (warnings.length
              ? warnings.join(" ")
              : app
                ? "Select a renderer to try the app."
                : "Select a renderer to compare shapes.");

          run.textContent = "Run again";
          results.scrollIntoView({ block: "nearest" });
          return;
        }
        status.textContent = base + " · " + title(mode) + "…";
        row.classList.add("running");
        if (app)
          $("#app-run span").textContent =
            ids.length -
            order.length +
            " of " +
            ids.length +
            " · " +
            title(mode);
        picker.value = mode;
        measure(
          app ? 9000 : mixing ? 4000 : 3000,
          400,
          () => makeRenderer(mode, n, grouped),
          (stats) => {
            row.classList.remove("running");
            const count = stats.gaps.length;
            if (count < 20) {
              const reason =
                count < 5 ? "too few for results" : "too few for p95";
              warnings.push(
                title(mode) +
                  " recorded " +
                  count +
                  (count === 1 ? " gap, " : " gaps, ") +
                  reason +
                  ".",
              );
            }
            if (count >= 5) {
              const cells = row.cells;
              cells[1].textContent = stats.fps.toFixed(1);
              cells[2].textContent = stats.p95?.toFixed(1) ?? "–";
              cells[3].textContent = stats.js.toFixed(2);
              const slow = stats.gaps.filter((gap) => gap > slowGapMs).length;
              cells[4].textContent = ((100 * slow) / count).toFixed(1);
            }
            next();
          },
          mode === liquidMode || mode === trackedMode
            ? window.OozlyLiquidLab.takeTime
            : undefined,
        );
      }
      next();
    },
  );
};
