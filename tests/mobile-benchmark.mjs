import { checkFps } from "./check-fps.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 360, height: 780 },
    hasTouch: true,
    isMobile: true,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(
    (process.argv[2] || new URL("../public/index.html", import.meta.url).href) +
      "#benchmark",
  );
  const $ = (s) => page.locator(s);
  page.setDefaultTimeout(28000);
  assert(await $("#benchmark").isVisible());
  assert.equal(await $("#pairs").inputValue(), "100");
  await $("#run").tap();
  await page.waitForFunction(() =>
    document.querySelector("#stress path")?.getAttribute("d"),
  );
  const d = await $("#stress path").getAttribute("d");
  assert.equal(await $("#stress path").count(), 1);
  assert(d.split("M").length > 100);
  await page.waitForFunction(() => !document.querySelector("#run").disabled);
  assert.match(
    await $("#progress").innerText(),
    /Browser baseline [0-9.]+ fps/,
  );
  assert.deepEqual(await $("#results tbody th").allTextContents(), [
    "Oozly",
    "gooey-react",
    "Shared blur",
    "Per-pair blur",
    "Liquid Gooey",
  ]);
  assert.equal(await $("#results td").count(), 20);
  assert.match(await $("#progress").innerText(), /Slow gaps exceed 25 ms/);
  for (const value of await $("#results td").allTextContents())
    assert(Number.isFinite(Number(value)));
  assert(
    await $("#benchmark").evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  await checkFps(page);
  await page.screenshot({ path: "coverage/phone-result.png" });
  await page.setViewportSize({ width: 320, height: 640 });
  assert(
    await $("#benchmark").evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  await page.setViewportSize({ width: 360, height: 780 });
  const names = $("#results tbody button");
  await names.nth(1).tap();
  assert.equal(
    await $("#gooey-react feGaussianBlur").getAttribute("stdDeviation"),
    "12",
  );
  assert.equal(await $("#stress circle").count(), 200);
  await names.nth(2).tap();
  assert.equal(await $("#stress [filter]").count(), 1);
  const positions = () =>
    $("#stress circle").evaluateAll((nodes) =>
      nodes.map((c) => c.getAttribute("cx")),
    );
  const first = await positions();
  await names.nth(3).tap();
  assert.equal(await $("#stress [filter]").count(), 100);
  assert.deepEqual(await positions(), first);
  await names.nth(4).tap();
  await page.waitForFunction(
    () =>
      document.querySelector("[data-gooey-svg] rect")?.width.baseVal.value > 0,
  );
  assert.equal(await $("[data-gooey-svg] rect").count(), 200);
  await names.nth(0).tap();
  assert.equal(await $("#stress path").count(), 1);
  await $("#pairs").selectOption("900");
  assert.equal(await $("#stress path").count(), 9);
  await $("#pairs").selectOption("100");
  await $("#batch").uncheck();
  await $("#run").tap();
  // Runs are shuffled. Observe each surface without assuming its position.
  await page.waitForFunction(() => {
    const seen = (window.seen ??= new Set());
    const filters = document.querySelectorAll("#stress [filter]").length;
    if (
      document.querySelectorAll("#stress circle").length === 200 &&
      [1, 100].includes(filters)
    )
      seen.add(filters);
    if (document.querySelectorAll("#stress path").length === 100)
      seen.add("paths");
    return seen.size === 3;
  });
  await $("#benchmark form button").tap();
  await page.waitForFunction(() => !document.querySelector("#run").disabled);
  assert.equal(await $("#stress path").count(), 0);
  // A 90 Hz baseline followed by 60 Hz callbacks must not label smooth
  // intervals slow. Probe the exact 25 ms boundary and sparse runs too.
  const { percentages, sparse, warning, range, sparseRange } =
    await page.evaluate(() => {
      const original = window.requestAnimationFrame;
      let queue = [];
      window.requestAnimationFrame = (fn) => {
        queue.push(fn);
        return 1;
      };
      try {
        document.querySelector("#bench").click();
        function replay(durations) {
          document.querySelector("#run").click();
          let t = 0;
          for (let i = 0; queue.length && i < 1500; i++) {
            const current = queue;
            queue = [];
            const mode = document.querySelector("tr.running th")?.textContent;
            // Integer baseline approximates 90 Hz. Use integral timestamps at
            // the exact boundary to avoid floating point rounding artifacts.
            t += mode ? (durations[mode] ?? 17) : 11;
            for (const callback of current) callback(t);
          }
          return Array.from(
            document.querySelectorAll("#results tbody tr"),
            (row) =>
              Array.from(row.querySelectorAll("td"), (td) => td.textContent),
          );
        }
        const percentages = replay({
          "Shared blur": 25,
          "Per-pair blur": 26,
        }).map((row) => row[3]);
        const readRange = () =>
          Array.from(document.querySelectorAll("#stutters tbody tr"), (row) =>
            Array.from(row.querySelectorAll("td"), (td) => td.textContent),
          );
        const range = readRange();
        const sparse = replay({ "Shared blur": 500, "Per-pair blur": 1000 });
        return {
          percentages,
          range,
          sparseRange: readRange(),
          sparse,
          warning: document.querySelector("#progress").textContent,
        };
      } finally {
        window.requestAnimationFrame = original;
      }
    });
  assert.deepEqual(range[2], ["40.0", "40.0", "40.0", "25.0"]);
  assert.deepEqual(sparseRange[2], ["2.0", "2.0", "2.0", "500.0"]);
  assert.deepEqual(sparseRange[3], ["–", "–", "–", "–"]);
  assert.deepEqual(percentages, ["0.0", "0.0", "0.0", "100.0", "0.0"]);
  assert.equal(sparse[0][1], "17.0");
  assert.equal(sparse[2][0], "2.0");
  assert.equal(sparse[2][1], "–");
  assert.equal(sparse[2][3], "100.0");
  assert.deepEqual(sparse[3], ["–", "–", "–", "–"]);
  assert.match(warning, /6 gaps, too few for p95/);
  assert.match(warning, /3 gaps, too few for results/);
  assert.deepEqual(errors, []);
  console.log(
    "Wi-Fi benchmark link, grouping, results and cancellation passed",
  );
} finally {
  await browser.close();
}
