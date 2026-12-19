import { checkFps } from "./check-fps.mjs";
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch(
    engine === chromium ? { channel: "chrome" } : {},
  );
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(
      (process.argv[2] ||
        new URL("../public/index.html", import.meta.url).href) + "#mixer",
    );
    const $ = (q) => page.locator(q);
    await page.waitForSelector("#stress path[d]");
    const range = $(".channel input").first();
    const check = async () =>
      assert(
        await $("#benchmark").evaluate(
          (el) => el.scrollWidth <= el.clientWidth,
        ),
      );
    await check();
    await page.screenshot({ path: "coverage/" + engine.name() + "-mixer.png" });
    await $("#listen").tap();
    await page.waitForFunction(
      () => parseFloat(document.querySelector("#timecode").textContent) > 0.2,
    );
    await $("#listen").tap();
    const time = await $("#timecode").innerText();
    await page.waitForTimeout(150);
    assert.equal(await $("#timecode").innerText(), time);
    await range.press("Home");
    assert.equal(await range.inputValue(), "0");
    await range.press("End");
    assert.equal(await range.inputValue(), "100");
    await range.tap();
    assert(Math.abs(50 - Number(await range.inputValue())) <= 3);
    await $("#mixReset").tap();
    assert.equal(await range.inputValue(), "68");
    await $("#preview-mode").selectOption("1");
    assert.equal(await $("#gooey-react").count(), 1);
    assert.equal(await range.inputValue(), "68");
    await page.screenshot({ path: "coverage/" + engine.name() + "-goo.png" });
    await $("#preview-mode").selectOption("4");
    await page.waitForFunction(
      () =>
        document.querySelector("[data-gooey-svg] rect")?.width.baseVal.value >
        0,
    );
    assert.equal(await $("[data-gooey-svg] rect").count(), 6);
    await page.screenshot({
      path: "coverage/" + engine.name() + "-liquid.png",
    });
    await $("#preview-mode").selectOption("3");
    assert.equal(await $("[data-gooey-svg]").count(), 0);
    assert.equal(await $("#stress [filter]").count(), 3);
    await page.setViewportSize({ width: 320, height: 640 });
    await check();
    await page.setViewportSize({ width: 390, height: 844 });
    if (engine === chromium) {
      await $("#run").tap();
      assert(await $("#mixer").evaluate((el) => el.inert));
      await page.waitForFunction(
        () => !document.querySelector("#run").disabled,
      );
      assert.equal(await $("#results td").count(), 20);
      assert(!(await $("#mixer").evaluate((el) => el.inert)));
      await page.screenshot({
        path: "coverage/mix-results.png",
        fullPage: true,
      });
      await checkFps(page);
      console.log(await $("#readings").innerText());
    }
    await $("#workloads button").first().tap();
    assert.equal(await $("#mixer").isVisible(), false);
    await $("#benchmark form button").tap();
    await page.waitForFunction(() => !location.hash);
    assert.deepEqual(errors, []);
    console.log(engine.name(), "mixer passed");
  } finally {
    await browser.close();
  }
}
