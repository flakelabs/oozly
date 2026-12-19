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
  page.setDefaultTimeout(12000);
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
    await $("#results").innerText(),
    /Browser baseline.*fps[\s\S]*Oozly.*JS [\d.]+ ms[\s\S]*SVG blur/,
  );
  await page.screenshot({ path: "coverage/phone-result.png" });
  await $("#batch").uncheck();
  await $("#run").tap();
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
