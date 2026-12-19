import { frameStats } from "../lab/timing.js";
import { webkit, chromium } from "playwright";
const browser = await (process.argv.includes("--chrome")
  ? chromium.launch({ channel: "chrome" })
  : webkit.launch());
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 850 },
  });
  await page.goto(new URL("../public/index.html", import.meta.url).href);
  const grid =
    "#stage{background:radial-gradient(circle,var(--dot) .85px,transparent 1px) center/20px 20px,var(--panel)}";
  for (const css of ["", grid, grid, ""]) {
    const node = await page.addStyleTag({ content: css || "/* baseline */" });
    await page.click("#play");
    const a = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const data = [];
          function collect(t) {
            data.push(t);
            if (t - data[0] < 2100) requestAnimationFrame(collect);
            else resolve(data);
          }
          requestAnimationFrame(collect);
        }),
    );
    const gaps = a
      .slice(1)
      .map((v, i) => v - a[i])
      .sort((a, b) => a - b);
    console.log(
      css || "baseline",
      a.length,
      frameStats(gaps),
      gaps[Math.floor(gaps.length * 0.95)],
      gaps.filter((v) => v > 25).length,
    );
    await node.evaluate((n) => n.remove());
  }
} finally {
  await browser.close();
}
