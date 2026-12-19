import assert from "node:assert/strict";

export async function checkFps(page) {
  const read = (selector) =>
    page
      .locator(selector + " tbody tr")
      .evaluateAll((rows) =>
        rows.map((row) => [...row.cells].map((c) => c.textContent)),
      );
  const primary = await read("#results");
  const ranges = await read("#stutters");
  assert(primary.length > 0);
  assert.equal(primary.length, ranges.length);
  for (const [i, [name, min, low, max, worst]] of ranges.entries()) {
    const [label, average] = primary[i];
    assert.equal(name, label);
    assert(
      +min > 0 &&
        +min <= +low &&
        +low <= +average &&
        +average <= +max &&
        +worst > 0,
    );
  }
  assert.match(await page.locator("#fps-note").textContent(), /slowest 1%/);
  assert(
    await page
      .locator("#benchmark")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
}
