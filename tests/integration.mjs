import { build } from "esbuild";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const url =
    process.argv[2] ?? new URL("../public/index.html", import.meta.url).href;
  await p.goto(url);
  const chip = p.locator(".chip");
  const r = await chip.boundingBox();
  const cdp = await p.context().newCDPSession(p);
  const touch = (type, dy) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints:
        type === "touchEnd"
          ? []
          : [{ x: r.x + r.width / 2, y: r.y + r.height / 2 + dy }],
    });
  await p.evaluate(() => document.fonts.ready);
  await touch("touchStart", 0);
  for (let y = 4; y < 120; y += 4) await touch("touchMove", y);
  await touch("touchEnd");
  await p.waitForTimeout(650);
  assert.equal(await p.locator("#measure").innerText(), "Separate");
  assert.equal(await p.evaluate(() => scrollY), 0);
  await chip.tap();
  await p.waitForTimeout(750);
  assert.equal(await p.locator("#measure").innerText(), "Joined");
  await p.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", { value: undefined }),
  );
  for (const i of [1, 2, 3]) {
    await p.locator("#modes button:nth-child(" + i + ")").tap();
    await p.locator("#copy").tap();
    const valid = await p.evaluate(async () => {
      const markup = document.querySelector("textarea").value;
      const image = new Image();
      image.src =
        "data:image/svg+xml;charset=utf-8," + encodeURIComponent(markup);
      await image.decode();
      return (
        !markup.includes("var(") &&
        !markup.includes("undefined") &&
        image.naturalWidth > 0
      );
    });
    assert(valid);
    await p.locator("#fallback button").tap();
  }
  await p.locator("nav button:last-of-type").tap();
  await p.locator("button.card").tap();
  await p.waitForTimeout(800);
  assert.equal(await p.locator("#measure").innerText(), "Separate");
  const bundle = await build({
    entryPoints: ["src/dom.ts"],
    bundle: true,
    write: false,
    globalName: "library",
  });
  await p.goto("about:blank");
  await p.setContent(
    '<svg style="position:absolute;inset:0;width:100%;height:100%"><path/></svg><button>One</button><button>Two</button>',
  );
  await p.addScriptTag({ content: bundle.outputFiles[0].text });
  const states = await p.evaluate(async () => {
    const path = document.querySelector("path"),
      [a, b] = document.querySelectorAll("button");
    const api = library.bind(path, a, b, { radii: [9, 9] });
    const read = async () => {
      await new Promise((r) =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => requestAnimationFrame(r)),
        ),
      );
      return path.getAttribute("d");
    };
    const initial = await read();
    a.style.width = "160px";
    const resized = await read();
    api.track(true);
    b.style.transform = "translateX(80px)";
    const moved = await read();
    api.track(false);
    api.destroy();
    a.style.width = "50px";
    api.refresh();
    return [initial, resized, moved, await read()];
  });
  assert(
    states[0] &&
      states[0] !== states[1] &&
      states[1] !== states[2] &&
      states[2] === states[3],
  );
  assert.deepEqual(errors, []);
  console.log(
    "Touch drag, reattachment, all SVG exports, cards and DOM binding passed",
  );
} finally {
  await browser.close();
}
