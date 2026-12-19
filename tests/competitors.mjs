import { chromium } from "playwright";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createRequire } from "node:module";
import { buildSync } from "esbuild";
// See NOTES.md for the optional gooey-react package setup. Only the static
// filter markup differs. All runs update SVG directly outside React.
const Goo = createRequire(import.meta.url)(
  "../coverage/goo/package/dist-cjs/index.js",
).default;
const root = React.createElement("svg", {
  width: 1600,
  height: 800,
  style: { display: "block" },
});
const markup = renderToStaticMarkup(
  React.createElement(Goo, { style: { width: 1600, height: 800 } }, root),
);
const b = await chromium.launch({ channel: "chrome" });
try {
  const page = await b.newPage({ viewport: { width: 1600, height: 800 } });
  await page.setContent(
    "<style>body{margin:0;overflow:hidden}svg{fill:#141414;display:block}</style><main></main>",
  );
  await page.addScriptTag({
    content: buildSync({
      entryPoints: ["src/index.ts"],
      bundle: true,
      write: false,
      globalName: "api",
      minify: true,
    }).outputFiles[0].text,
  });
  console.log(b.version());
  // Shared filter with the parameters from Lucas Bebber’s Creative Gooey Effects.
  // https://tympanus.net/codrops/2015/03/10/creative-gooey-effects/
  const results = {};
  const entries = [
    ["Oozly", renderToStaticMarkup(root)],
    ["gooey-react", markup],
    [
      "Codrops",
      '<svg style="position:absolute"><defs><filter id="effect"><feGaussianBlur stdDeviation="10" result="soft"/><feColorMatrix in="soft" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 19 -9" result="mask"/><feComposite in="SourceGraphic" in2="mask" operator="atop"/></filter></defs></svg><div style="filter:url(#effect)">' +
        renderToStaticMarkup(root) +
        "</div>",
    ],
  ];
  for (let j = 0; j < 3; j++) {
    for (const [name, html] of entries) {
      const data = await page.evaluate(
        async ({ name, html }) => {
          const main = document.querySelector("main");
          main.innerHTML = html;
          const svg = main.querySelector("svg[width]"),
            o = name === "Oozly";
          const pair = api.circlePair(24, { distance: 24 });
          const coords = Array.from({ length: 100 }, (_, i) => [
            40 + 160 * (i % 10),
            40 + 80 * Math.floor(i / 10),
          ]);
          svg.innerHTML = o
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
            for (let i = 0; i < 100; i++) {
              const [x, y] = coords[i],
                bx = x + 54 + 20 * Math.sin(i + t * 0.006);
              if (o) d += pair.path(x, y, bx, y);
              else paths[i].setAttribute("cx", bx);
            }
            if (o) paths[0].setAttribute("d", d);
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
            fps: 1000 / avg(dt),
            p95: dt.sort((a, b) => a - b)[Math.ceil(dt.length * 0.95) - 1],
            late: dt.filter((x) => x > 25).length,
            n: dt.length,
            js: avg(times),
          };
        },
        { name, html },
      );
      (results[name] ??= []).push(data);
      if (!j)
        await page.screenshot({
          path: "coverage/" + name + "space.png",
          clip: { x: 0, y: 0, width: 640, height: 240 },
        });
    }
    entries.push(entries.shift());
  }
  for (const [name, runs] of Object.entries(results)) {
    console.log(name, runs);
    const median = (key) =>
      runs.map((row) => row[key]).sort((a, b) => a - b)[1];
    console.log("Medians", median("fps"), median("p95"), median("js"));
  }
} finally {
  await b.close();
}
