import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage();
  p.on("pageerror", (e) => console.error(e));
  p.on("console", (msg) => console.log(msg.text()));
  await p.goto(new URL("../public/index.html", import.meta.url).href);
  for (const [width, height] of [
    [1280, 900],
    [390, 844],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(400);
    await p.screenshot({ path: "coverage/" + width + ".png", fullPage: true });
  }
} finally {
  await browser.close();
}
