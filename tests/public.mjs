import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const url =
  process.argv[2] ?? new URL("../public/index.html", import.meta.url).href;
for (const engine of [chromium, webkit]) {
  const b = await engine.launch(
    engine === chromium ? { channel: "chrome" } : {},
  );
  try {
    const p = await b.newPage({
      viewport: { width: 360, height: 780 },
      hasTouch: true,
      isMobile: true,
    });
    p.setDefaultTimeout(6000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(url);
    await p.evaluate(async () => {
      await document.fonts.ready;
      Object.defineProperty(navigator, "clipboard", { value: undefined });
    });
    const loc = (s) => p.locator(s);
    await loc("#theme").tap();
    await p.reload();
    assert.equal(await loc("#theme").getAttribute("aria-pressed"), "true");
    await loc("#theme").tap();
    await p.evaluate(() =>
      Object.defineProperty(navigator, "clipboard", { value: undefined }),
    );
    await loc("#tuning summary").tap();
    await loc("#adhesion").press("ArrowRight");
    assert.equal(await loc("#adhesion + output").innerText(), "76%");
    await loc("#defaults").tap();
    assert.equal(await loc("#adhesion").inputValue(), "75");
    await loc("#tuning summary").tap();
    const bounds = () =>
      p.evaluate(() =>
        [
          "#stage",
          "#tips",
          "#workbench .panel",
          "#interactions",
          "#actions",
          "#switches",
          "#cursor",
          "#dock",
          "#performance",
        ].map((selector) => {
          const r = document.querySelector(selector).getBoundingClientRect();
          return [r.x, Math.round(r.y + scrollY), r.width, r.height];
        }),
      );
    for (const width of [320, 390, 768, 1024, 1440]) {
      await p.setViewportSize({ width, height: 850 });
      await p.waitForTimeout(170);
      const start = await bounds();
      for (const selector of [
        "nav button:nth-child(2)",
        ".trigger",
        "nav button:nth-child(3)",
        ".tab:last-child",
        "nav button:last-child",
        "nav button:first-child",
        "#play",
        ".hub",
        ".action-toggle",
        ".period button:first-of-type",
      ]) {
        await loc(selector).tap();
        assert.deepEqual(await bounds(), start, width + " " + selector);
      }
      await p.waitForTimeout(450);
      assert.deepEqual(await bounds(), start);
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
    await p.setViewportSize({ width: 390, height: 844 });
    for (const id of ["actions", "switches", "cursor", "dock"]) {
      await loc("#" + id + " .example-actions button:nth-child(2)").tap();
      await loc("#fallback[open]").waitFor();
      const markup = await loc("#fallback textarea").inputValue();
      await loc("#fallback button").tap();
      const standalone = await b.newPage();
      standalone.on("pageerror", (e) => errors.push(e.message));
      await standalone.setContent(markup);
      assert.equal(
        await standalone.locator(".tests article:visible").count(),
        1,
      );
      await standalone.waitForSelector("#" + id + " .rig svg path[d]", {
        state: "attached",
      });
      await standalone.close();
    }
    await loc("#bench").tap();
    for (const route of ["Rapid", "Idle", "Sustained"]) {
      await p.getByRole("button", { name: route, exact: true }).tap();
      await loc("#run").tap();
      await p.waitForSelector("#benchmark tr.running");
      await loc(route === "Sustained" ? "#stop-all" : "#cancel-app").tap({
        timeout: 15000,
      });
      assert.equal(await loc("#run").isDisabled(), false);
      assert.equal(await loc("#export").isVisible(), false);
    }
    if (engine === chromium) {
      await p.getByRole("button", { name: "Idle", exact: true }).tap();
      await loc("#run").tap();
      await loc("#export").waitFor({ timeout: 32000 });
      const event = p.waitForEvent("download");
      await loc("#export").tap();
      const data = JSON.parse(
        await readFile(await (await event).path(), "utf8"),
      );
      assert.equal(data.test, "idle");
      assert.equal(data.runs.length, 3);
      for (const run of data.runs) {
        assert(run.gaps.length > 5);
        assert.equal(run.count, run.gaps.length);
      }
      assert.equal(data.runs.find((r) => r.name === "Oozly DOM").callbacks, 0);
      assert.equal(await loc("#traces figure").count(), 3);
    }
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      "surrounding layout, standalone examples and workload controls passed",
    );
  } finally {
    await b.close();
  }
}
