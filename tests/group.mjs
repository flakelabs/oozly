import assert from "node:assert/strict";
import { build } from "esbuild";
import { chromium, webkit } from "playwright";
const source = await build({
  stdin: {
    contents:
      'export {bindGroup} from "./src/dom.ts";export {pair} from "./src/index.ts"',
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  globalName: "engine",
});
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch(
    engine === chromium ? { channel: "chrome" } : {},
  );
  try {
    const page = await browser.newPage({
      viewport: { width: 360, height: 800 },
      deviceScaleFactor: 2,
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.setContent(
      "<style>body{margin:0}svg{position:absolute;width:336px;height:168px}div{width:2.796875px;height:2.796875px;position:absolute;border-radius:100%}</style><svg></svg>",
    );
    await page.addScriptTag({ content: source.outputFiles[0].text });
    const result = await page.evaluate(async () => {
      const svg = document.querySelector("svg"),
        opts = { distance: 1.4 };
      const nodes = Array.from({ length: 1800 }, (_, i) => {
        const el = document.createElement("div"),
          k = i >> 1;
        el.style.left = (k % 30) * 11.2 + 1 + "px";
        el.style.top = Math.floor(k / 30) * 5.6 + 1 + "px";
        document.body.append(el);
        return el;
      });
      const links = nodes.filter((_, i) => !(i % 2)).map(() => engine.pair());
      const tick = () => new Promise(requestAnimationFrame);
      const read = (el) => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return { x, y, width, height, radius: 9999 };
      };
      const group = engine.bindGroup(svg, nodes, opts);
      const [disks, other] = svg.querySelectorAll("path");
      const tokens = (d, scale) => {
        const out = [];
        for (const [, op, tail] of d.matchAll(/([MACZ])([^MACZ]*)/g)) {
          out.push(op);
          if (tail)
            tail
              .trim()
              .split(/\s+/)
              .forEach((v, i) =>
                out.push(
                  Number(v) / (op === "A" && i >= 2 && i <= 4 ? 1 : scale),
                ),
              );
        }
        return out;
      };
      let worst = 0,
        compared = 0;
      for (let frame = 0; frame < 10; frame++) {
        if (frame === 6) nodes[0].before(nodes[11]); // Pair identities survive DOM reordering
        for (let i = 0; i < 900; i++) {
          nodes[2 * i + 1].style.transform =
            "translate(" +
            (3.22 + 1.4 * Math.sin(i + 0.82 * frame)) +
            "px," +
            (frame % 3 ? 0 : 0.25) +
            "px)";
        }
        group.refresh();
        await tick();
        let expected = "",
          fallback = "";
        for (let i = 0; i < 900; i++) {
          const a = read(nodes[2 * i]),
            b = read(nodes[2 * i + 1]);
          const ref = links[i](a, b, opts);
          if (
            a.width === a.height &&
            a.width === b.width &&
            a.width === b.height
          )
            expected += ref.path;
          else fallback += ref.path;
          compared++;
        }
        if (fallback !== (other.getAttribute("d") || ""))
          throw Error("fallback mismatch");
        const a = tokens(expected, 1),
          b = tokens(disks.getAttribute("d") || "", 10000);
        if (!a.length || a.length !== b.length)
          throw Error("topology " + frame + " " + a.length + " " + b.length);
        for (let i = 0; i < a.length; i++) {
          if (a[i] === b[i]) continue;
          const diff = Math.abs(a[i] - b[i]);
          if (!(diff <= 0.000101))
            throw Error(
              "geometry " + frame + " " + i + " " + a[i] + " " + b[i],
            );
          worst = Math.max(worst, diff);
        }
      }
      nodes[1].style.width = "4px";
      opts.distance = 3;
      group.refresh();
      await tick();
      const firstPath = links[0](read(nodes[0]), read(nodes[1]), opts).path;
      const resized = (other.getAttribute("d") || "").startsWith(firstPath);
      nodes[1].style.display = "none";
      group.refresh();
      await tick();
      const hidden = !(other.getAttribute("d") || "").includes(firstPath);
      group.track(true);
      await tick();
      group.track(false);
      await tick();
      group.destroy();
      group.refresh();
      await tick();
      return {
        compared,
        worst,
        resized,
        hidden,
        remaining: svg.childElementCount,
      };
    });
    console.log(engine.name(), result);
    assert.equal(result.compared, 9000);
    assert(result.resized && result.hidden);
    assert.equal(result.remaining, 0);
    await page.goto(new URL("../public/index.html#900", import.meta.url).href);
    await page.waitForSelector("[data-oozly-svg] path[d]", { timeout: 6000 });
    assert.equal(await page.locator("#pairs").inputValue(), "900");
    assert.equal(
      await page.locator(".liquid-mount div[style*='absolute']").count(),
      1800,
    );
    assert.deepEqual(
      await page.locator("#preview-mode option").allTextContents(),
      ["Grouped", "Individual"],
    );
    await page.locator("#preview-mode").selectOption({ label: "Individual" });
    await page.waitForFunction(
      () =>
        document.querySelectorAll("[data-oozly-svg] path[d]").length === 900,
      null,
      { timeout: 7000 },
    );
    await page.locator("#group-test").uncheck();
    await page.waitForSelector("[data-oozly-svg] path[d]");
    assert.equal(await page.locator("#tracked").isChecked(), true);
    assert.equal(await page.locator("#batch").isChecked(), true);
    // The driver schedules its next tick before the observer paints. Check
    // that waking an already queued binding never drops alternating frames.
    await page.locator("#pairs").selectOption("10");
    await page.locator("#group-test").check();
    await page.locator("#run").click();
    await page.waitForSelector("#results tr.running");
    const counts = await page.evaluate(async () => {
      const el = document.querySelector(".liquid-mount div[style*='absolute']");
      let reads = 0;
      const rect = el.getBoundingClientRect.bind(el);
      el.getBoundingClientRect = () => {
        reads++;
        return rect();
      };
      const samples = [];
      for (let i = 0; i < 9; i++) {
        await new Promise(requestAnimationFrame);
        samples.push(reads);
        reads = 0;
      }
      return samples.slice(1);
    });
    assert(
      counts.every((n) => n === 1),
      counts.join(","),
    );
    await page.locator("#stop-all").click();
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
