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
  page.setDefaultTimeout(18000);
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
    "Shared blur",
    "Per-pair blur",
  ]);
  for (const value of await $("#results td").allTextContents())
    assert(Number.isFinite(Number(value)));
  assert(
    await $("#benchmark").evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  await page.screenshot({ path: "coverage/phone-result.png" });
  const names = $("#results tbody button");
  await names.nth(1).tap();
  assert.equal(await $("#stress [filter]").count(), 1);
  const positions = () =>
    $("#stress circle").evaluateAll((nodes) =>
      nodes.map((c) => c.getAttribute("cx")),
    );
  const first = await positions();
  await names.nth(2).tap();
  assert.equal(await $("#stress [filter]").count(), 100);
  assert.deepEqual(await positions(), first);
  await names.nth(0).tap();
  assert.equal(await $("#stress path").count(), 1);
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
  assert.deepEqual(errors, []);
  console.log(
    "Wi-Fi benchmark link, grouping, results and cancellation passed",
  );
} finally {
  await browser.close();
}
