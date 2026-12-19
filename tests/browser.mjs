import { frameStats } from "../lab/timing.js";
import { chromium, webkit } from "playwright";
import { strict as assert } from "node:assert";
const url = new URL("../public/index.html", import.meta.url).href;
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch(
    engine === chromium ? { channel: "chrome" } : {},
  );
  try {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 850 },
    });
    const errors = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.addInitScript(() => {
      const raf = requestAnimationFrame.bind(window);
      window.framesLogged = [];
      window.requestAnimationFrame = (f) =>
        raf((t) => {
          const start = performance.now();
          f(t);
          framesLogged.push([t, performance.now() - start]);
        });
    });
    await page.goto(url);
    const $ = (q) => page.locator(q);
    const click = (q) => $(q).click({ timeout: 3000 });
    const snap = (name) =>
      $("#stage").screenshot({
        path: "coverage/" + engine.name() + name + ".png",
      });
    const label = () => $("#measure").textContent();
    const idle = async () => {
      await page.waitForTimeout(150);
      const count = await page.evaluate(() => framesLogged.length);
      await page.waitForTimeout(250);
      assert.equal(await page.evaluate(() => framesLogged.length), count);
    };
    await $(".chip").waitFor({ state: "visible", timeout: 3000 });
    await page
      .locator("#shape[d]")
      .waitFor({ state: "attached", timeout: 3000 });
    await idle();
    await click("#modes button:nth-child(2)");
    await click("#inspect");
    await snap("wire");
    await click("#inspect");
    const { x, y, width, height } = await $(".chip").boundingBox();
    await page.mouse.move(x + width / 2, y + height / 2);
    await page.mouse.down();
    await page.mouse.move(x + width / 2, y + height / 2 + 140, { steps: 20 });
    await page.mouse.up();
    await page.waitForTimeout(700);
    assert.equal(await label(), "Separate");
    await $(".chip").press("Home");
    await page.waitForTimeout(850);
    assert.equal(await label(), "Joined");
    await click("#modes button:first-child");
    await click("#play");
    await page.evaluate(() => (framesLogged = []));
    await page.waitForTimeout(3300);
    const timings = await page.evaluate(() => framesLogged);
    const intervals = timings
      .slice(1)
      .map(([t], i) => t - timings[i][0])
      .filter((n) => n > 0);
    const p95 = (xs) => xs.sort((a, b) => a - b)[Math.floor(xs.length * 0.95)];
    console.log(
      engine.name(),
      browser.version(),
      timings.length,
      "callbacks, p95 JS",
      p95(timings.map((a) => a[1])),
      "p95 interval",
      p95(intervals),
      frameStats(intervals),
      "over 25ms",
      intervals.filter((x) => x > 25).length,
    );
    await idle();
    await click("nav button:nth-child(2)");
    await click(".trigger");
    await page.waitForTimeout(700);
    await snap("menu");
    await $(".trigger").press("Tab");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Escape");
    assert.equal(await $(".trigger").getAttribute("aria-expanded"), "false");
    await click(".trigger");
    await click(".list button:last-child");
    assert.match(await $(".trigger").textContent(), /Date added/);
    await click("nav button:nth-child(3)");
    await click(".tab:last-child");
    await page.waitForTimeout(750);
    await snap("tabs");
    await click("#theme");
    await click("#modes button:last-child");
    await click("nav button:last-of-type");
    await snap("cards");
    await click("#theme");
    await click("nav button:first-child");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await click("#play");
    await page.waitForTimeout(150);
    assert.equal(await label(), "Separate");
    await click("#play");
    await click("#modes button:first-child");
    for (const width of [768, 390, 320]) {
      await page.setViewportSize({ width, height: 790 });
      await page.waitForTimeout(180);
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        "overflow at " + width,
      );
      await snap("mobile" + width);
    }
    if (engine === chromium) {
      await click("#bench");
      await click("#run");
      await page.waitForFunction(
        () => !document.querySelector("#run").disabled,
      );
      console.log(await $("#results").innerText());
      await page.keyboard.press("Escape");
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
