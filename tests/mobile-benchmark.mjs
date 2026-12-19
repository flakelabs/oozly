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
  assert.match(await $("#progress").innerText(), /Late gaps exceed [0-9.]+ ms/);
  for (const value of await $("#results td").allTextContents())
    assert(Number.isFinite(Number(value)));
  assert(
    await $("#benchmark").evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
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
  for (const count of [1, 100]) {
    await page.waitForFunction(
      (n) => document.querySelectorAll("#stress [filter]").length === n,
      count,
    );
    assert.equal(await $("#stress circle").count(), 200);
  }
  await page.waitForFunction(
    () => document.querySelectorAll("#stress path").length === 100,
  );
  await $("#benchmark form button").tap();
  await page.waitForFunction(() => !document.querySelector("#run").disabled);
  assert.equal(await $("#stress path").count(), 0);
  // Feed the meter known callback gaps. The next completed run starts
  // with gooey-react. Exactly 1.5 times the baseline should not count as late.
  const percentages = await page.evaluate(() => {
    const original = window.requestAnimationFrame;
    let queue = [];
    window.requestAnimationFrame = (fn) => {
      queue.push(fn);
      return 1;
    };
    try {
      document.querySelector("#bench").click();
      document.querySelector("#run").click();
      let t = 0;
      for (let i = 0; queue.length && i < 1000; i++) {
        const current = queue;
        queue = [];
        const mode = document.querySelector("tr.running th")?.textContent;
        t += mode === "Shared blur" ? 24 : mode === "Per-pair blur" ? 32 : 16;
        for (const callback of current) callback(t);
      }
      return Array.from(
        document.querySelectorAll("#results tr td:last-child"),
        (td) => td.textContent,
      );
    } finally {
      window.requestAnimationFrame = original;
    }
  });
  assert.deepEqual(percentages, ["0.0", "0.0", "0.0", "100.0", "0.0"]);
  assert.deepEqual(errors, []);
  console.log(
    "Wi-Fi benchmark link, grouping, results and cancellation passed",
  );
} finally {
  await browser.close();
}
