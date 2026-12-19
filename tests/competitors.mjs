import { frameStats } from "../lab/timing.js";
import { chromium } from "playwright";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { buildSync } from "esbuild";
import gooey from "../vendor/gooey-react/index.cjs";
const Goo = gooey.default;
const side = Number(process.argv[2] ?? 10);
const density = Number(process.argv[3] ?? 1);
const rounds = Number(process.argv[4] ?? 3);
if (
  !Number.isInteger(side) ||
  side < 1 ||
  side > 40 ||
  !Number.isFinite(density) ||
  density < 1 ||
  density > 4 ||
  side * density > 40 ||
  ![1, 3, 4, 5].includes(rounds)
)
  throw Error(
    "Use a grid side, device scale and 1, 3, 4 or 5 rounds. Keep side times scale at most 40.",
  );
const width = 160 * side,
  height = 80 * side;
const root = React.createElement("svg", {
  width,
  height,
  style: { display: "block" },
});
const markup = renderToStaticMarkup(
  React.createElement(Goo, { style: { width, height } }, root),
);
const b = await chromium.launch({ channel: "chrome" });
try {
  const page = await b.newPage({
    deviceScaleFactor: density,
    viewport: { width, height },
  });
  await page.setContent(
    "<style>body{margin:0;overflow:hidden}svg{fill:#141414;display:block}</style><main></main>",
  );
  await page.addScriptTag({
    content: buildSync({
      stdin: {
        contents:
          'export * from "./src/index.ts";export * from "./src/tiles.ts"',
        resolveDir: process.cwd(),
      },
      bundle: true,
      write: false,
      globalName: "api",
      minify: true,
    }).outputFiles[0].text,
  });
  console.log(b.version(), side * side, "pairs, scale", density);
  // Shared filter with the parameters from Lucas Bebber’s Creative Gooey Effects.
  // https://tympanus.net/codrops/2015/03/10/creative-gooey-effects/
  const results = {};
  const entries = [
    ["Oozly", renderToStaticMarkup(root)],
    ["Single path", renderToStaticMarkup(root)],
    ["gooey-react", markup],
    [
      "Codrops",
      '<svg style="position:absolute"><defs><filter id="effect"><feGaussianBlur stdDeviation="10" result="soft"/><feColorMatrix in="soft" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 19 -9" result="mask"/><feComposite in="SourceGraphic" in2="mask" operator="atop"/></filter></defs></svg><div style="filter:url(#effect)">' +
        renderToStaticMarkup(root) +
        "</div>",
    ],
  ];
  for (let j = 0; j < rounds; j++) {
    for (const [name, html] of entries) {
      const data = await page.evaluate(
        async ({ name, html, side }) => {
          const main = document.querySelector("main");
          main.innerHTML = html;
          const svg = main.querySelector("svg[width]"),
            o = name === "Single path";
          const layer =
            name === "Oozly"
              ? api.circleLayer(svg, 24, { distance: 24 })
              : null;
          const pair = api.circlePair(24, { distance: 24 });
          const coords = Array.from({ length: side * side }, (_, i) => [
            40 + 160 * (i % side),
            40 + 80 * Math.floor(i / side),
          ]);
          svg.innerHTML = layer
            ? ""
            : o
              ? '<path transform="' + pair.transform + '"/>'
              : coords
                  .map(
                    ([x, y]) =>
                      '<circle cx="' +
                      x +
                      '" cy="' +
                      y +
                      '" r="24"/><circle class="moving" cy="' +
                      y +
                      '" r="24"/>',
                  )
                  .join("");
          const paths = Array.from(
            svg.querySelectorAll(o ? "path" : ".moving"),
          );
          const draw = (t) => {
            let d = "";
            for (let i = 0; i < coords.length; i++) {
              const [x, y] = coords[i],
                bx = x + 54 + 20 * Math.sin(i + t * 0.006);
              if (layer) layer.add(x, y, bx, y);
              else if (o) d += pair.path(x, y, bx, y);
              else paths[i].setAttribute("cx", bx);
            }
            if (layer) layer.flush();
            else if (o) paths[0].setAttribute("d", d);
          };
          let start,
            last,
            dt = [],
            times = [];
          await new Promise((resolve) => {
            function tick(t) {
              start ??= t;
              const elapsed = t - start,
                now = performance.now();
              draw(elapsed);
              if (elapsed > 400) {
                times.push(performance.now() - now);
                dt.push(t - last);
              }
              last = t;
              if (elapsed < 3000) requestAnimationFrame(tick);
              else resolve();
            }
            requestAnimationFrame(tick);
          });
          draw(0);
          const avg = (xs) => xs.reduce((a, b) => a + b) / xs.length;
          return {
            dt,
            late: dt.filter((x) => x > 25).length,
            n: dt.length,
            js: avg(times),
          };
        },
        { name, html, side },
      );
      const { dt, ...metrics } = data;
      (results[name] ??= []).push({ ...metrics, ...frameStats(dt) });
      if (!j && rounds > 1)
        await page.screenshot({
          path: "coverage/" + name + "space.png",
          clip: { x: 0, y: 0, width: 640, height: 240 },
        });
    }
    entries.push(entries.shift());
  }
  console.log(
    "Avg FPS, min FPS, 1% low FPS, max FPS, worst ms, p95 ms, JS ms, slow count, intervals",
  );
  for (const [name, runs] of Object.entries(results)) {
    console.log(
      name,
      runs.map((x) =>
        [
          x.fps,
          x.minFps,
          x.lowFps,
          x.maxFps,
          x.worstMs,
          x.p95,
          x.js,
          x.late,
          x.n,
        ].map((v) => (v == null ? null : +v.toFixed(3))),
      ),
    );
    const median = (key) =>
      runs
        .map((row) => row[key])
        .sort((a, b) => a - b)
        .slice(Math.floor((rounds - 1) / 2), Math.floor(rounds / 2) + 1)
        .reduce((a, b) => a + b) / (rounds % 2 ? 1 : 2);
    console.log(
      "Medians",
      Object.fromEntries(
        ["fps", "minFps", "lowFps", "maxFps", "worstMs", "p95", "js"].map(
          (key) => [
            key,
            runs.some((row) => row[key] == null) ? null : median(key),
          ],
        ),
      ),
    );
  }
} finally {
  await b.close();
}
