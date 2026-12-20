import { checkFps } from "./check-fps.mjs";
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { seed } from "../lab/catalog.js";
assert.equal(new Set(seed().map((row) => row.code)).size, 800);
const url =
  (process.argv.slice(2).find((arg) => !arg.startsWith("--")) ||
    new URL("../public/index.html", import.meta.url).href) + "#app";
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch(
    engine === chromium ? { channel: "chrome" } : {},
  );
  try {
    const page = await browser.newPage({
      viewport: { width: 360, height: 780 },
      hasTouch: true,
      isMobile: true,
    });
    const errors = [];
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    const $ = (s) => page.locator(s);
    const button = (name) => page.getByRole("button", { name, exact: true });
    page.setDefaultTimeout(8000);
    await page.goto(url);
    await page.waitForSelector("#workspace .iq-pair path[d]");
    assert.equal(await $(".iq-ticket").count(), 64);
    await page.evaluate(() => document.fonts.ready);
    for (const [width, height] of [
      [320, 640],
      [760, 900],
      [1250, 870],
      [360, 780],
    ]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(
        (dark) => document.documentElement.classList.toggle("dark", dark),
        width === 320 || width === 360,
      );
      // Wait for the resize observer to commit the new dock geometry.
      await page.waitForFunction(() => {
        const workspace = document.querySelector("#workspace");
        return (
          workspace.querySelector(".iq-dock")?.offsetWidth ===
          Math.min(workspace.clientWidth - 24, 330)
        );
      });
      assert(
        await $("#benchmark").evaluate(
          (el) => el.scrollWidth <= el.clientWidth,
        ),
      );
      assert(
        await $("#workspace").evaluate(
          (el) => el.scrollWidth <= el.clientWidth,
        ),
      );
      await page.screenshot({
        path: "coverage/" + engine.name() + "-app-" + width + ".png",
      });
    }
    await button("New issue").tap();
    await page.getByLabel("Title", { exact: true }).fill("Check offline sync");
    await button("Create issue").tap();
    assert.equal(
      await $(".iq-content strong").first().innerText(),
      "Check offline sync",
    );
    await $("#preview-mode").selectOption({ label: "Plain" });
    await $("#preview-mode").selectOption({ label: "Oozly DOM" });
    // Keep the rendered page intact across full filter changes, while
    // the content and click targets follow the newly selected issues.
    const firstSlot = await $(".iq-slot").first().elementHandle();
    await button("Mine").tap();
    assert(
      await firstSlot.evaluate(
        (el) =>
          el === document.querySelector(".iq-slot") && el.dataset.id === "1",
      ),
    );
    const targets = () =>
      $(".iq-dock button").evaluateAll((buttons) =>
        buttons.map((b) => [
          b.offsetLeft,
          b.offsetTop,
          b.offsetWidth,
          b.offsetHeight,
        ]),
      );
    const resting = await targets();
    await button("Select PAY-952").tap();
    assert.deepEqual(await targets(), resting);
    assert.equal(
      await $('[data-ticket="1"]').getAttribute("data-selected"),
      "true",
    );
    await button("Open").tap();
    assert.equal(await $('[data-selected="true"]').count(), 0);
    await button("Search inbox").tap();
    const input = page.getByRole("searchbox");
    await input.fill("zzyyqx");
    assert.equal(await $(".iq-ticket").count(), 0);
    await input.fill("IOS-953");
    assert.equal(await $(".iq-ticket").count(), 1);
    await $(".iq-content").first().tap();
    await button("Assign me").tap();
    await page.getByLabel("Write a reply").fill("Checked on mobile.");
    await page.keyboard.press("Enter");
    assert.equal(
      await $(".iq-post p").last().innerText(),
      "Checked on mobile.",
    );
    await button("Back to inbox").tap();
    await button("Close search").tap();
    await button("Mine").tap();
    assert.equal(await $('[data-ticket="0"]').count(), 1);
    await button("Open").tap();
    await button("Select IOS-953").tap();
    await button("Select PAY-952").tap();
    assert.equal(await $(".iq-shape").count(), 4);
    await button("Done (2)").tap();
    assert.equal(await $('[data-ticket="0"]').count(), 0);
    await button("Undo").tap();
    const r = await $(".iq-content").first().boundingBox();
    await page.mouse.move(r.x + 165, r.y + 28);
    await page.mouse.down();
    await page.mouse.move(r.x + 58, r.y + 28, { steps: 8 });
    await page.mouse.up();
    assert.equal(await $('[data-ticket="0"]').count(), 0);
    await button("Done").tap();
    assert.equal(await $('[data-ticket="0"]').count(), 1);
    await $(".iq-content").first().tap();
    await button("Reopen").tap();
    await button("Open").tap();
    await button("Sort by priority").tap();
    await button("Show more").tap();
    assert.equal(await $(".iq-ticket").count(), 128);
    await $("#more-filters").check();
    const names = [
      "Oozly DOM",
      "Liquid Gooey",
      "Plain",
      "gooey-react",
      "Local blur",
    ];
    assert.deepEqual(await $("#preview-mode option").allTextContents(), names);
    for (const [i, name] of names.entries()) {
      await $("#preview-mode").selectOption({ label: name });
      await page.waitForTimeout(180);
      assert.equal(await $(".iq-shape").count(), 2);
      assert.equal(await $("#workspace filter").count(), [0, 1, 0, 1, 1][i]);
      assert(
        await $(".iq-avatar img")
          .first()
          .evaluate((el) => el.complete && el.naturalWidth > 0),
      );
    }
    const snapshots = await page.evaluate((names) => {
      return names.map((name) => {
        const host = document.createElement("div");
        host.style.cssText = "position:relative;width:320px;height:440px";
        document.body.append(host);
        const app = window.OozlyLiquidLab.mountApp(host, name, true);
        const frames = [0, 1430, 1760, 2700, 4200, 5920, 6240, 7480, 8860].map(
          (t) => {
            app.draw(t);
            return [
              host.querySelector(".iq-list").scrollTop,
              host.querySelector("input[type=search]")?.value,
              host.querySelector(".iq-post:last-child p")?.textContent,
              host.querySelector(".iq-content strong").textContent,
              host.querySelector(".iq-brand span")?.textContent,
              host.querySelectorAll("[data-selected=true]").length,
              [...host.querySelectorAll(".iq-shape")].map(
                (el) => el.style.transform,
              ),
            ];
          },
        );
        app.destroy();
        host.remove();
        return frames;
      });
    }, names);
    for (const series of snapshots) assert.deepEqual(series, snapshots[0]);
    assert(snapshots[0][1][0] > 200);
    assert.equal(snapshots[0][3][1], "search");
    assert.equal(snapshots[0][4][2], "I can reproduce this.");
    assert.equal(snapshots[0][7][5], 3);
    assert.equal(+snapshots[0][8][4], +snapshots[0][0][4] - 3);
    const full = process.argv.includes("--full");
    if (!full) await $("#more-filters").uncheck();
    await $("#run").tap();
    await $("#cancel-app").tap();
    assert.equal(await $("#run").isDisabled(), false);
    assert.equal(await $("#app-run").isVisible(), false);
    assert.equal(await $(".iq-ticket").count(), 64);
    await $("#run").tap();
    if (engine === chromium) {
      await page.waitForFunction(
        () => !document.querySelector("#run").disabled,
        null,
        { timeout: 65000 },
      );
      assert.deepEqual(
        await $("#results tbody th").allTextContents(),
        full ? names : names.slice(0, 3),
      );
      assert(
        (await $("#results td").allTextContents()).every((n) =>
          Number.isFinite(Number(n)),
        ),
      );
      await checkFps(page);
      console.log(await $("#readings").innerText());
      await page.screenshot({ path: "coverage/app-results.png" });
      await $("#results button").nth(2).tap();
      assert.equal(await $("#workspace filter").count(), 0);
    } else {
      await page.waitForSelector("#workspace .iq-board");
    }
    await $("#benchmark form button").tap();
    await page.waitForFunction(() => !location.hash);
    assert.equal(await $("#workspace *").count(), 0);
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      "app interaction, replay parity and cleanup passed",
    );
  } finally {
    await browser.close();
  }
}
