import { frameStats } from "./timing.js";

export function schedule(ids, rounds, random = Math.random) {
  const first = [...ids];
  for (let i = first.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [first[i], first[j]] = [first[j], first[i]];
  }
  // Rotate a shuffled order so each renderer starts equally often in a full cycle.
  return Array.from({ length: rounds }, (_, i) =>
    first.map((_, j) => first[(j + i) % first.length]),
  ).flat();
}

export function aggregate(runs) {
  const gaps = runs.flatMap((r) => r.gaps);
  const count = gaps.length;
  const total = runs.reduce((sum, r) => sum + r.js * r.count, 0);
  return {
    ...frameStats(gaps),
    gaps,
    count,
    js: count ? total / count : null,
    slow: runs.reduce((sum, r) => sum + r.slow, 0),
    callbacks: runs.reduce((sum, r) => sum + r.callbacks, 0),
  };
}

export function showReport(data, results) {
  const traces = document.querySelector("#traces");
  const download = document.querySelector("#export");
  const max = Math.max(32, ...results.map((r) => r.worstMs || 0));
  const info = document.createElement("p");
  info.textContent =
    "Frame gaps in order · " +
    Math.ceil(max) +
    " ms scale. The dashed line marks 25 ms." +
    (data.rounds > 1 ? " Each row combines all runs." : "");
  traces.replaceChildren(info);
  for (const r of results) {
    if (!r.count) continue;
    const figure = document.createElement("figure"),
      caption = document.createElement("figcaption");
    caption.textContent = r.name;
    const value = document.createElement("span");
    value.textContent =
      data.test === "idle"
        ? r.callbacks + " effect callbacks"
        : r.slow + " slow / " + r.count;
    caption.append(value);
    const height = Math.ceil(max),
      step = Math.ceil(r.count / 400);
    let d = "";
    for (let i = 0; i < r.count; i += step) {
      const peak = Math.max(...r.gaps.slice(i, i + step));
      d +=
        (i ? "L" : "M") +
        ((400 * i) / r.count).toFixed(2) +
        " " +
        (height - peak).toFixed(2);
    }
    figure.innerHTML =
      '<svg viewBox="0 0 400 ' +
      height +
      '" preserveAspectRatio="none" aria-hidden="true"><path stroke="var(--signal)" stroke-dasharray="4 3" vector-effect="non-scaling-stroke" d="M0 ' +
      (height - 25) +
      'h400"/><path d="' +
      d +
      '" stroke="currentColor" fill="none" vector-effect="non-scaling-stroke"/></svg>';
    figure.prepend(caption);
    traces.append(figure);
  }
  download.hidden = false;
  download.onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    );
    a.download = "oozly-" + data.test + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
}
