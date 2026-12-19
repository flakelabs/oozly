import { chromium, webkit } from "playwright";
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch(
    engine === chromium ? { channel: "chrome" } : {},
  );
  try {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 850 },
    });
    await page.goto(new URL("../public/index.html", import.meta.url).href);
    await page.click("#bench");
    const result = page.locator("#readings");
    for (const pairs of ["10", "100"]) {
      await page.selectOption("#pairs", pairs);
      await page.click("#run");
      await page.waitForFunction(
        () => !document.querySelector("#run").disabled,
      );
      console.log(
        engine.name(),
        browser.version(),
        pairs,
        await page.locator("#progress").innerText(),
        await result.innerText(),
      );
    }
  } finally {
    await browser.close();
  }
}
