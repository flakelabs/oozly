import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1240, height: 900 } });
  p.on("pageerror", console.error);
  await p.goto(new URL("../public/index.html", import.meta.url).href);
  await p.locator("#interactions").scrollIntoViewIfNeeded();
  await p.locator("#slow").click();
  await p.evaluate(() => {
    for (const s of [
      ".hub",
      ".action-toggle",
      ".period button",
      ".settings button:last-child",
    ])
      document.querySelector(s).click();
  });
  for (const delay of [350, 225, 240]) {
    await p.waitForTimeout(delay);
    await p
      .locator(".tests")
      .screenshot({ path: "coverage/motion" + delay + ".png" });
  }
} finally {
  await browser.close();
}
