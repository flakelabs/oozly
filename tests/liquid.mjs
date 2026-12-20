import { checkFps } from "./check-fps.mjs";
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
const url =
  process.argv[2] || new URL("../public/index.html", import.meta.url).href;
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch(
    engine === chromium ? { channel: "chrome" } : {},
  );
  try {
    const page = await browser.newPage({
      viewport: { width: 360, height: 780 },
      isMobile: true,
      hasTouch: true,
    });
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.setDefaultTimeout(16000);
    const $ = (q) => page.locator(q);
    const requests = [];
    page.on("request", (r) => {
      if (r.url().endsWith("/liquid.js")) requests.push(r.url());
    });
    await page.goto(url);
    assert.equal(requests.length, 0);
    await page.goto(url + "#tracked");
    await page.waitForSelector("[data-oozly-svg] path[d]");
    assert.equal(requests.length, 1);
    assert(await $("#tracked").isChecked());
    assert(await $("#batch").isChecked());
    await $("#batch").uncheck();
    await page.waitForFunction(
      () =>
        document.querySelectorAll("[data-oozly-svg] path[d]").length === 100,
    );
    await $("#batch").check();
    const inputs = () =>
      $('.liquid-mount div[style*="absolute"]').evaluateAll((nodes) =>
        nodes.map((el) => {
          const { x, y, width, height } = el.getBoundingClientRect();
          return [x, y, width, height];
        }),
      );
    for (const [scene, n] of [
      ["grid", 100],
      ["mixer", 3],
    ]) {
      if (scene === "mixer") {
        await page.goto(url + "#liquid");
        await $("#tracked").check();
      }
      await $("#preview-mode").selectOption({ label: "Oozly DOM" });
      await page.waitForSelector("[data-oozly-svg] path[d]");
      if (scene === "grid") {
        const d = await $("[data-oozly-svg] path[d]").first().getAttribute("d");
        assert(d.split("M").length > n);
      } else assert.equal(await $("[data-oozly-svg] path[d]").count(), n);
      await page.waitForTimeout(200);
      const first = await inputs();
      assert.equal(first.length, 2 * n);
      await $("#preview-mode").selectOption({ label: "Liquid Gooey" });
      await page.waitForFunction(
        () =>
          document.querySelector("[data-gooey-svg] rect")?.width.baseVal.value >
          0,
      );
      assert.equal(await $("[data-gooey-svg] rect").count(), 2 * n);
      assert.equal(await $("[data-gooey-svg] feColorMatrix").count(), 1);
      await page.waitForTimeout(180);
      const second = await inputs();
      for (let i = 0; i < first.length; i++)
        for (let j = 0; j < 4; j++)
          assert(Math.abs(first[i][j] - second[i][j]) < 0.1);
      if (engine === chromium) {
        await $("#run").tap();
        await page.waitForFunction(
          () => !document.querySelector("#run").disabled,
        );
        await checkFps(page);
        const values = await $("#results tbody td").allTextContents();
        assert.equal(values.length, 8);
        assert(+values[2] > 0 && +values[6] > 0);
        assert.deepEqual(await $("#results tbody th").allTextContents(), [
          "Oozly DOM",
          "Liquid Gooey",
        ]);
        console.log(engine.name(), scene, values);
        await page.screenshot({ path: "coverage/track-" + scene + ".png" });
      }
    }
    await $("#tracked").uncheck();
    await $("#preview-mode").selectOption({ label: "Liquid Gooey" });
    await $("#listen").tap();
    await page.waitForFunction(
      () => parseFloat(document.querySelector("#timecode").textContent) > 0.3,
    );
    await $("#benchmark form button").tap();
    await page.waitForFunction(() => !location.hash);
    assert.equal(await $(".liquid-mount").count(), 0);
    await page.goto(url + "#liquid");
    assert(!(await $("#tracked").isChecked()));
    assert.equal(await $("#preview-mode option").count(), 2);
    if (engine === chromium && !process.argv[2]) {
      // A missing optional bundle must have a recovery path.
      await page.goto("about:blank");
      await page.route("**/liquid.js", (route) => route.abort(), { times: 1 });
      await page.goto(url + "#liquid");
      await page.waitForFunction(
        () => document.querySelector("#run").textContent === "Retry",
      );
      await $("#run").tap();
      await page.waitForFunction(
        () => document.querySelector("#run").textContent === "Compare",
      );
      await $("#preview-mode").selectOption({ label: "Liquid Gooey" });
      await page.waitForSelector("[data-gooey-svg] rect");
    }
    assert.deepEqual(errors, []);
    console.log(engine.name(), "HTML parity, comparison and cleanup passed");
  } finally {
    await browser.close();
  }
}
