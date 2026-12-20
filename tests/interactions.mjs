import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch(
    engine === chromium ? { channel: "chrome" } : {},
  );
  try {
    const page = await browser.newPage({
      hasTouch: true,
      viewport: { width: 1280, height: 940 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.stack));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    page.setDefaultTimeout(3000);
    await page.goto(
      (process.argv[2] ??
        new URL("../public/index.html", import.meta.url).href) +
        "#interactions",
    );
    const $ = (s) => page.locator(s);
    const tap = (s) => $(s).tap();
    await page.waitForTimeout(300);
    await tap(".hub");
    await tap(".hub");
    await tap(".hub");
    await page.waitForTimeout(650);
    await page.screenshot({
      path: "coverage/" + engine.name() + "tests.png",
      fullPage: true,
    });
    await tap("#dock .rig button:last-child");
    assert.match(await $("#dock output").innerText(), /Share/);
    await page.keyboard.press("Escape");
    await tap("#action-list button:first-child");
    await tap(".action-toggle");
    await page.waitForTimeout(600);
    assert(!(await $("#action-list").isVisible()));
    await tap(".action-toggle");
    await tap("#action-list button:last-child");
    await tap(".period button:first-of-type");
    await tap(".period button:last-child");
    await $(".period button:last-child").press("ArrowLeft");
    assert.equal(
      await $(".period button:nth-of-type(3)").getAttribute("aria-pressed"),
      "true",
    );
    await tap(".settings button:last-child");
    assert.equal(
      await $(".settings button:last-child").getAttribute("aria-checked"),
      "true",
    );
    await $("#cursor .rig button:first-of-type").press("ArrowDown");
    await page.waitForTimeout(300);
    assert.match(await $("#cursor .rig>svg path").getAttribute("d"), /C/);
    await tap(".settings button:first-child");
    await page.waitForTimeout(150);
    assert.doesNotMatch(
      await $("#cursor .rig>svg path").getAttribute("d"),
      /C/,
    );
    for (const width of [820, 390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      await page.waitForTimeout(100);
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      if (width === 390)
        await page.screenshot({
          path: "coverage/" + engine.name() + "tests390.png",
          fullPage: true,
        });
    }
    await page.emulateMedia({ reducedMotion: "reduce" });
    await tap(".hub");
    await tap("#dock .rig button:nth-of-type(2)");
    assert.match(await $("#dock output").textContent(), /Pen/);
    await tap('footer a[href="#lab"]');
    await $(".chip").waitFor({ state: "visible" });
    await tap('a[href="#interactions"]');
    await tap(".action-toggle");
    assert.deepEqual(errors, []);
    console.log(engine.name(), "interaction grid OK");
  } finally {
    await browser.close();
  }
}
