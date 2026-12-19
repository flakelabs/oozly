import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";

const readme = await readFile(new URL("../README.md", import.meta.url), "utf8");
const [picture] = readme.match(/<picture>[\s\S]*?<\/picture>/);
const url = new URL("../coverage/documentation.html", import.meta.url);
await mkdir(new URL(".", url), { recursive: true });
await writeFile(
  url,
  '<!doctype html><base href="../"><style>body{margin:0}img{display:block;width:100%}</style>' +
    picture,
);
for (const engine of [chromium, webkit]) {
  const b = await engine.launch(
    engine === chromium ? { channel: "chrome" } : {},
  );
  try {
    const p = await b.newPage({
      viewport: { width: 1000, height: 288 },
      reducedMotion: "no-preference",
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    async function show(expected) {
      await p.goto(url.href);
      await p.evaluate(() => document.images[0].decode());
      const src = await p.locator("img").evaluate((img) => img.currentSrc);
      assert(src.endsWith("/docs/" + expected + ".svg"));
    }
    const capture = (label) =>
      p.screenshot({
        path: "coverage/" + engine.name() + "-" + label + ".png",
      });
    await p.emulateMedia({ reducedMotion: "reduce" });
    await show("still");
    const ready = await capture("start");
    await p.emulateMedia({ reducedMotion: "no-preference" });
    await show("split");
    await p.waitForTimeout(2200);
    const pulled = await capture("split");
    await p.waitForTimeout(3700);
    const final = await capture("end");
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      "animation visible",
      !pulled.equals(ready),
      "returns to rest",
      final.equals(ready),
    );
    if (engine === chromium) assert(!pulled.equals(ready));
    assert(final.equals(ready));
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.setViewportSize({ width: 360, height: 200 });
    await show("still");
    const still = await capture("still");
    await p.waitForTimeout(2100);
    assert(still.equals(await capture("reduced")));
  } finally {
    await b.close();
  }
}
