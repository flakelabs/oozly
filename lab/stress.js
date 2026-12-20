import { schedule, aggregate, showReport } from "./report.js";
import { frameStats } from "./timing.js";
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
  groupTest = $("#group-test"),
  duel = $("#duel"),
  tracked = $("#tracked"),
  more = $("#more-filters"),
  inbox = $("#inbox"),
  results = $("#results"),
  stutters = $("#stutters"),
  fpsNote = $("#fps-note"),
  status = $("#progress");
let frame,
  scene = 0,
  mixing = false,
  app = false,
  workspace;
const routes = ["benchmark", "mixer", "app", "rapid", "idle", "sustained"];
const rounds = $("#rounds"),
  halt = $("#stop-all");
const duration = () => [3000, 4000, 9000, 6000, 5000, 30000][scene];
const descriptions = [
  "Move the same circles with each renderer. Choose how many pairs to animate at once.",
  "Legacy mixer test. Drag a fader to try it.",
  "Work through 800 project issues. Only the active view and the bulk toolbar use liquid motion.",
  "Switch project views 30 times, 160 ms apart. This measures scripted updates, excluding touch latency.",
  "Hold the project tracker still for five seconds. Count callbacks from the two instrumented effect libraries after warm-up. This does not measure power use.",
  "Animate the same grid for 30 seconds per renderer. Look for longer frame gaps over time.",
];
function clearReport() {
  $("#traces").replaceChildren();
  $("#export").hidden = true;
  $("#export").onclick = null;
}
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
      $("#record").textContent = "Offline";
      status.textContent =
        "Liquid Gooey failed to load. Check the connection and retry.";
    } else if (dialog.open) reset();
  }
  script.onload = script.onerror = finish;
  document.head.append(script);
}
const plainMode = trackedMode + 1;
const individualMode = plainMode + 1;
const comparingPaths = () => !app && !mixing && groupTest.checked;
const selected = () =>
  comparingPaths()
    ? [trackedMode, individualMode]
    : app
      ? [
          trackedMode,
          liquidMode,
          plainMode,
          ...(more.checked && scene !== 4 ? [1, 3] : []),
        ]
      : duel.checked
        ? [
            tracked.checked && window.OozlyLiquidLab ? trackedMode : 0,
            liquidMode,
          ]
        : modes.map((_, i) => i);

function title(id) {
  if (id === individualMode) return "Individual";
  if (id === trackedMode) return comparingPaths() ? "Grouped" : "Oozly DOM";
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
      routes[scene],
    );
    return scene === 4 ? () => {} : workspace.draw;
  }
  if (comparingPaths())
    return gridScene(trackedMode, n, mode === trackedMode, timed);
  return mixing ? mixerScene(mode, timed) : gridScene(mode, n, grouped, timed);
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
  groupTest.parentElement.hidden = app || mixing;
  $("#scenario").textContent = comparingPaths()
    ? "Both runs measure every HTML pair on each frame. Grouped writes a shared outline. Individual writes one path per pair. Each run lasts " +
      duration() / 1000 +
      " seconds."
    : descriptions[scene];
  $("#timing-help").hidden = app || comparingPaths();
  duel.parentElement.hidden = app || comparingPaths();
  more.parentElement.hidden = !app || scene === 4;
  tracked.parentElement.hidden = app || !duel.checked || comparingPaths();
  tracked.disabled = !window.OozlyLiquidLab;
  batch.parentElement.hidden = app || mixing || comparingPaths();
  const previous = +picker.value;
  picker.replaceChildren(...ids.map((id) => new Option(title(id), id)));
  if (ids.includes(previous)) picker.value = previous;
  if (!window.OozlyLiquidLab)
    for (const option of picker.options)
      if (+option.value === liquidMode || comparingPaths())
        option.disabled = true;
  run.textContent = loading
    ? "Loading…"
    : !window.OozlyLiquidLab
      ? "Retry"
      : app
        ? scene === 2
          ? "Run app"
          : "Run test"
        : duel.checked || comparingPaths()
          ? "Compare"
          : "Run all";
  clearReport();
  tablesFor(ids);
  $("#record").textContent = "Ready";
  fpsNote.replaceChildren();
  const seconds = 1 + (ids.length * +rounds.value * duration()) / 1000;
  status.textContent = loading
    ? "Loading Liquid Gooey…"
    : !window.OozlyLiquidLab
      ? "Liquid Gooey failed to load. Retry to compare."
      : (app
          ? "Each renderer starts with the same issues. "
          : mixing
            ? "Try the faders. "
            : "") +
        "Keep this tab visible for " +
        seconds +
        " seconds." +
        (!app && !mixing && +pairs.value > 225
          ? " Large grids can take extra time to load."
          : "");

  if (dialog.open && (!comparingPaths() || window.OozlyLiquidLab)) preview();
}
function choose(value) {
  pause();
  clear();
  scene = value;
  $("#scenario").textContent = descriptions[value];
  dialog.scrollTop = 0;
  mixing = value === 1;
  app = value >= 2 && value <= 4;
  loadLiquid();
  workloads.forEach((button, i) =>
    button.setAttribute("aria-pressed", String(i === value)),
  );
  $("#grid-scene").hidden = $("#load").hidden = app || mixing;
  $("#mixer").hidden = !mixing;
  inbox.hidden = !app;
  dialog.classList.toggle("app", app);
  $("#timing-help").hidden = app;
  $("#app-help").hidden = !app;
  reset();
}
function lock(value) {
  run.disabled = value || loading;
  rounds.disabled = value;
  halt.hidden = !value || app;
  tracked.disabled = value || !window.OozlyLiquidLab;
  for (const control of [pairs, batch, picker, duel, groupTest])
    control.disabled = value;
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
  const route = location.hash.slice(1);
  const i =
    route === "900"
      ? 5
      : route === "tracked"
        ? 0
        : route === "liquid"
          ? 1
          : routes.indexOf(route);
  if (i < 0) {
    if (dialog.open) dialog.close();
    return;
  }
  if (!dialog.open) dialog.showModal();
  stop();
  groupTest.checked = route === "900";
  if (groupTest.checked) {
    pairs.value = "900";
    batch.checked = true;
  }
  tracked.checked = route === "tracked" || groupTest.checked;
  duel.checked = tracked.checked || route === "liquid";
  workloads[1].hidden = i !== 1;
  choose(i);
}
function navigate(i) {
  if (!dialog.open) history.pushState(null, "", "#" + routes[i]);
  else history.replaceState(null, "", "#" + routes[i]);
  openBenchmark();
}
$("#bench").onclick = () => navigate(0);
workloads.forEach((button, i) => (button.onclick = () => navigate(i)));
window.addEventListener("hashchange", openBenchmark);
dialog.onclose = () => {
  stop();
  if ([...routes, "liquid", "tracked", "900"].includes(location.hash.slice(1)))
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
groupTest.onchange =
  rounds.onchange =
  more.onchange =
  tracked.onchange =
  duel.onchange =
  pairs.onchange =
  batch.onchange =
    reset;
halt.onclick = $("#cancel-app").onclick = () => {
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
  let first,
    last,
    drawCost,
    callbacks = 0;
  window.OozlyLiquidLab.takeCallbacks();
  const times = [],
    gaps = [];
  function tick(t) {
    first ??= t;
    const elapsed = t - first;
    // Measure one completed interval, including observer work between draws.
    const cost = extra?.() ?? 0;
    const work = window.OozlyLiquidLab.takeCallbacks();
    if (last !== undefined && t > last && elapsed > warmup) {
      callbacks += work;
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

    done({
      ...frameStats(gaps),
      gaps,
      callbacks,
      count: gaps.length,
      slow: gaps.filter((gap) => gap > slowGapMs).length,
      js: times.length ? avg(times) : null,
    });
  }
  // Schedule the driver before the library observer so it sees this frame’s targets.
  frame = requestAnimationFrame(tick);
  const draw = setup();
}
function makeTable(container, ids, label, headings) {
  container.innerHTML =
    '<table aria-label="' +
    label +
    '"><thead><tr>' +
    headings.map((h) => '<th scope="col">' + h + "</th>").join("") +
    "</tr></thead><tbody>" +
    ids
      .map(
        (id) =>
          '<tr><th scope="row">' +
          title(id) +
          "</th>" +
          "<td>–</td>".repeat(headings.length - 1) +
          "</tr>",
      )
      .join("") +
    "</tbody></table>";
  return container.querySelectorAll("tbody tr");
}
function tablesFor(ids) {
  const rows = makeTable(results, ids, "Average callback rate and timing", [
    "Renderer",
    "Avg<small>FPS</small>",
    "p95<small>ms</small>",
    "JS<small>ms</small>",
    "Slow<small>%</small>",
  ]);
  const ranges = makeTable(stutters, ids, "Callback FPS and longest gap", [
    "FPS",
    "Min",
    "1% low",
    "Max",
    "Worst<small>ms</small>",
  ]);
  return { rows, ranges };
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
  clearReport();
  lock(true);
  $("#record").textContent = "Running";
  if (app && innerWidth <= 960) inbox.scrollIntoView({ block: "start" });
  status.textContent = "Measuring browser timing…";
  const { rows, ranges } = tablesFor(ids);
  const samples = [];
  fpsNote.replaceChildren();
  const order = schedule(ids, +rounds.value);
  const total = order.length;
  const data = {
    test: routes[scene],
    rounds: +rounds.value,
    durationMs: duration(),
    warmupMs: 400,
    slowAboveMs: slowGapMs,
    viewport: [innerWidth, innerHeight],
    pairs: app || mixing ? undefined : n,
    grouped: batch.parentElement.hidden ? undefined : grouped,
    compareDomPaths: comparingPaths(),
    runs: [],
  };
  const pooled = (id) =>
    aggregate(data.runs.filter((r) => r.name === title(id)));

  measure(
    1000,
    0,
    () => () => {},
    ({ fps, count }) => {
      if (count < 5) {
        stop();
        reset();
        status.textContent =
          "Too few baseline samples. Close other tasks and try again.";
        return;
      }
      data.baselineFps = fps;
      const warnings = [];
      const base = "Browser baseline " + fps.toFixed(1) + " fps";
      function next() {
        const mode = order.shift();
        const index = ids.indexOf(mode);
        const row = rows[index];
        const range = ranges[index];
        if (mode === undefined) {
          stop();
          if (data.runs.some((r) => r.count >= 20 && r.fps > fps * 1.2))
            warnings.push(
              "A run exceeded the starting baseline by over 20%. Repeat the test before comparing results.",
            );
          data.warnings = warnings;
          $("#record").textContent = warnings.length
            ? "Check results"
            : "Complete";
          showReport(
            data,
            ids.map((id) => ({ ...pooled(id), name: title(id) })),
          );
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
            (fps < 40
              ? "The baseline itself averaged over 25 ms per frame. "
              : "") +
            (warnings.length
              ? warnings.join(" ")
              : app
                ? "Select a renderer to try the app."
                : "Select a renderer to compare shapes.");

          run.textContent = "Run again";
          if (samples.length) {
            const lo = Math.min(...samples),
              hi = Math.max(...samples);
            const n = lo === hi ? String(lo) : lo + "–" + hi;
            fpsNote.textContent =
              "1% low uses the slowest 1% of intervals (" +
              n +
              (hi === 1 ? " gap" : " gaps") +
              " per renderer). " +
              (lo === 1 ? "With one gap it equals Min. " : "") +
              "Worst is the longest gap between callbacks.";
          }
          if (innerWidth <= 960)
            $(".report").scrollIntoView({ block: "start" });
          return;
        }
        status.textContent =
          base +
          " · " +
          (total - order.length) +
          "/" +
          total +
          " · " +
          title(mode) +
          "…";
        row.classList.add("running");
        range.classList.add("running");
        if (app)
          $("#app-run span").textContent =
            total - order.length + " of " + total + " · " + title(mode);
        picker.value = mode;
        measure(
          duration(),
          400,
          () => makeRenderer(mode, n, grouped),
          (runStats) => {
            data.runs.push({ ...runStats, name: title(mode) });
            const stats = pooled(mode);
            row.classList.remove("running");
            range.classList.remove("running");
            if (order.includes(mode)) {
              next();
              return;
            }
            const count = stats.count;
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
              cells[4].textContent = ((100 * stats.slow) / count).toFixed(1);
              range.cells[1].textContent = stats.minFps.toFixed(1);
              range.cells[2].textContent = stats.lowFps.toFixed(1);
              range.cells[3].textContent = stats.maxFps.toFixed(1);
              range.cells[4].textContent = stats.worstMs.toFixed(1);
              samples.push(stats.lowCount);
            }
            next();
          },
          mode === liquidMode || mode === trackedMode || mode === individualMode
            ? window.OozlyLiquidLab.takeTime
            : undefined,
        );
      }
      next();
    },
  );
};
