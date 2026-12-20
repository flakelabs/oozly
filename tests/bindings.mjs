import { frameStats } from "../lab/timing.js";
import { chromium, webkit } from "playwright";
import { build } from "esbuild";
import { execFileSync } from "node:child_process";
import { dirname, relative } from "node:path";
import assert from "node:assert/strict";

// Run with a git revision to replay the same DOM workload against an earlier adapter.
const before = process.argv[2];
const scripts = new Map();
for (const revision of before ? [before, "working"] : ["working"]) {
  // Include the solver from that revision as well as its DOM adapter.
  const bundle = await build({
    entryPoints: ["src/dom.ts"],
    plugins:
      revision === "working"
        ? []
        : [
            {
              name: "revision",
              setup(build) {
                build.onLoad({ filter: /\.ts$/ }, ({ path }) => ({
                  contents: execFileSync(
                    "git",
                    [
                      "show",
                      revision +
                        ":" +
                        relative(process.cwd(), path).replaceAll("\\", "/"),
                    ],
                    { encoding: "utf8" },
                  ),
                  loader: "ts",
                  resolveDir: dirname(path),
                }));
              },
            },
          ],
    bundle: true,
    minify: true,
    write: false,
    globalName: "oozly",
  });
  scripts.set(revision, bundle.outputFiles[0].text);
}

for (const engine of [chromium, webkit]) {
  const browser = await engine.launch(
    engine === chromium ? { channel: "chrome" } : {},
  );
  try {
    let expected;
    for (const rev of before
      ? [before, "working", "working", before]
      : ["working"]) {
      const page = await browser.newPage({
        viewport: { width: 1024, height: 640 },
      });
      await page.setContent(
        '<style>*{margin:0}svg,button{position:absolute;left:0;top:0}button{border:none;background:none;box-sizing:border-box;height:28px;width:52px}button+button{width:28px}</style><svg width="1024" height="640"></svg>',
      );
      await page.addScriptTag({ content: scripts.get(rev) });
      const result = await page.evaluate(async (profile) => {
        const svg = document.querySelector("svg");
        const raf = requestAnimationFrame.bind(window);
        const next = () => new Promise(raf);
        let callbacks = 0,
          reads = 0,
          writes = 0,
          interleaved = 0,
          cost = 0;
        const rect = Element.prototype.getBoundingClientRect,
          attr = Element.prototype.setAttribute;
        Element.prototype.getBoundingClientRect = function () {
          if (writes) interleaved++;
          reads++;
          return rect.call(this);
        };
        Element.prototype.setAttribute = function (name, value) {
          if (name === "d") writes++;
          attr.call(this, name, value);
        };
        window.requestAnimationFrame = (fn) =>
          raf((t) => {
            const start = performance.now();
            callbacks++;
            fn(t);
            cost += performance.now() - start;
          });
        const count = profile ? 80 : 8;
        const controls = Array.from({ length: count }, (_, i) => {
          const a = document.createElement("button"),
            b = document.createElement("button"),
            path = document.createElementNS(svg.namespaceURI, "path");
          const x = (i % 8) * 128 + 6,
            y = Math.floor(i / 8) * 60 + 12;
          a.style.transform = "translate(" + x + "px," + y + "px)";
          a.style.width = "52px";
          document.body.append(a, b);
          svg.append(path);
          const options = { radii: [14, 14], distance: 25 };
          return {
            api: oozly.bind(path, a, b, options),
            path,
            options,
            move(offset) {
              b.style.transform =
                "translate(" + (x + 66 + offset) + "px," + y + "px)";
            },
          };
        });
        for (const c of controls) {
          c.move(0);
          c.api.track(true);
        }
        await next();
        await next();
        await next();
        const initial = controls.map((c) => c.path.getAttribute("d"));
        const dt = [],
          js = [];
        let prev;
        for (let frame = 0; frame < (profile ? 105 : 3); frame++) {
          callbacks = reads = writes = cost = interleaved = 0;
          controls.forEach((c, i) =>
            c.move(9 * Math.sin(i + 0.15 * frame + 0.5)),
          );
          const t = await next();
          if (frame > 14) {
            dt.push(t - prev);
            js.push(cost);
          }
          prev = t;
        }
        const metrics = { callbacks, reads, writes, interleaved };
        const final = controls.map((c) => c.path.getAttribute("d"));
        for (const c of controls) c.api.track(false);
        await next();
        writes = callbacks = 0;
        controls.forEach((c) => c.api.refresh());
        await next();
        const unchangedWrites = writes;
        controls[0].options.distance = 2;
        controls[0].api.refresh();
        controls[1].api.refresh();
        controls[1].api.destroy();
        await next();
        const changed = controls[0].path.getAttribute("d") !== final[0];
        for (const c of controls) c.api.destroy();
        callbacks = 0;
        await next();
        await next();
        const p95 = (list) =>
          list.sort((a, b) => a - b)[Math.ceil(0.95 * list.length) - 1];
        return {
          ...metrics,
          unchangedWrites,
          changed,
          afterDestroy: callbacks,
          moved: final.every((d, i) => d && d !== initial[i]),
          final,
          ...(profile
            ? {
                meanMs: js.reduce((a, b) => a + b) / js.length,
                p95Ms: p95(js),
                dt,
                over25: dt.filter((x) => x > 25).length,
              }
            : {}),
        };
      }, Boolean(before));
      const { final, dt, ...stats } = result;
      if (dt) Object.assign(stats, frameStats(dt));
      console.log(engine.name(), rev, stats);
      if (rev === "working") {
        assert.equal(stats.callbacks, 1);
        assert.equal(stats.interleaved, 0);
        assert.equal(stats.writes, final.length);
        assert.equal(stats.reads, 2 * final.length + 1);
        assert.equal(stats.unchangedWrites, 0);
        assert.equal(stats.afterDestroy, 0);
        assert(stats.moved && stats.changed);
      }
      if (rev === "working" && !before) {
        const scroll = await page.evaluate(async () => {
          document.body.innerHTML =
            '<svg><path/></svg><div id="panel" style="height:80px;overflow:auto"><button style="position:relative"></button><div style="height:200px"></div></div><button></button><div id="sibling"></div>';
          const [a, b] = document.querySelectorAll("button");
          const panel = document.querySelector("#panel");
          const path = document.querySelector("path");
          const tick = () => new Promise(requestAnimationFrame);
          const settle = async () => {
            await tick();
            await tick();
            await tick();
          };
          const handle = oozly.bind(path, a, b, { radii: [14, 14] });
          await settle();
          const start = path.getAttribute("d");
          let reads = 0;
          const rect = a.getBoundingClientRect.bind(a);
          a.getBoundingClientRect = () => {
            reads++;
            return rect();
          };
          document.querySelector("#sibling").dispatchEvent(new Event("scroll"));
          await settle();
          const unrelated = reads;
          panel.scrollTop = 18;
          await settle();
          const moved = path.getAttribute("d") !== start;
          reads = 0;
          document.dispatchEvent(new Event("scroll"));
          await settle();
          const pageReads = reads;
          handle.destroy();
          reads = 0;
          panel.scrollTop = 0;
          await settle();
          return { unrelated, moved, pageReads, afterDestroy: reads };
        });
        assert.deepEqual(scroll, {
          unrelated: 0,
          moved: true,
          pageReads: 1,
          afterDestroy: 0,
        });
      }
      if (before) {
        expected ??= final;
        assert(final.every((d, i) => d === expected[i]));
      }
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
