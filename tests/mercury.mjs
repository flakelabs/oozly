import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
const url =
  process.argv[2] ?? new URL("../public/index.html", import.meta.url).href;
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch(
    engine === chromium ? { channel: "chrome" } : {},
  );
  try {
    const p = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(url + "#mercury");
    await p.waitForSelector(".chip");
    await p.evaluate(() => document.fonts.ready);
    assert.equal(
      await p
        .locator("#physics button:last-child")
        .getAttribute("aria-pressed"),
      "true",
    );
    // Step the real scene in fixed increments so short transitions cannot be
    // missed by Playwright polling, even on a loaded machine.
    for (const cards of [false, true]) {
      if (cards) {
        await p.locator("nav button:last-of-type").tap();
        await p.locator("#modes button:nth-child(2)").tap();
      }
      await p.waitForTimeout(180);
      const data = await p.evaluate(() => {
        const request = window.requestAnimationFrame;
        const frames = [];
        window.requestAnimationFrame = (fn) => frames.push(fn);
        const phases = new Set();

        try {
          document.querySelector("#play").click();
          for (let i = 0; i < 600 && frames.length; i++) {
            for (const f of frames.splice(0)) f((i * 1000) / 120);
            const phase = document.querySelector("#measure").textContent;
            phases.add(phase);
            const d = document.querySelector("#shape").getAttribute("d");
            if (!d || /NaN|Infinity/.test(d)) throw Error("Invalid path");
          }
          return { phases: [...phases], pending: frames.length };
        } finally {
          window.requestAnimationFrame = request;
        }
      });
      console.log(engine.name(), cards ? "Cards" : "Split bar", data.phases);
      assert.equal(data.pending, 0);
      for (const phase of [
        "Pinching",
        "Recoiling",
        "Separate",
        "Merging",
        "Joined",
      ])
        assert(data.phases.includes(phase), phase);
      assert.equal(await p.locator("#status span").innerText(), "Resting");
      assert.equal(await p.locator("#measure").innerText(), "Joined");
    }
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.locator("nav button:first-child").tap();
    await p.locator(".chip").tap();
    await p.waitForTimeout(100);
    assert.equal(await p.locator("#measure").innerText(), "Separate");
    await p.locator(".chip").press("Home");
    await p.waitForTimeout(100);
    assert.equal(await p.locator("#measure").innerText(), "Joined");
    assert.equal(await p.locator("#status span").innerText(), "Resting");
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
