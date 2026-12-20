import { test } from "node:test";
import assert from "node:assert/strict";
import { schedule, aggregate } from "../lab/report.js";
import { pair } from "../dist/index.js";
import { liquidPair } from "../dist/liquid.js";

test("renderer order changes without dropping any member of a round", () => {
  const ids = [1, 2, 5];
  const order = schedule(ids, 3, () => 0.25);
  assert.equal(order.length, 9);
  for (let i = 0; i < 3; i++) {
    assert.deepEqual(order.slice(3 * i, 3 * i + 3).sort(), ids);
    assert.deepEqual([order[i], order[3 + i], order[6 + i]].sort(), ids);
  }
});
test("multiple runs pool intervals and weight JS by sample count", () => {
  const result = aggregate([
    { gaps: [10, 10], count: 2, slow: 0, js: 1, callbacks: 2 },
    { gaps: [40], count: 1, slow: 1, js: 4, callbacks: 1 },
  ]);
  assert.equal(result.fps, 50);
  assert.equal(result.js, 2);
  assert.equal(result.callbacks, 3);
  assert.equal(result.worstMs, 40);
  assert.equal(result.lowFps, 25);
});
test("adhesion and rebound tuning preserve each model's break behavior", () => {
  const a = { x: 0, y: 0, width: 64, height: 64, radius: 32 };
  const chip = (g) => ({ ...a, x: 64 + g });
  for (const bad of [0, NaN, -1, 1.1]) {
    assert.throws(() => pair(bad), RangeError);
    assert.throws(
      () => liquidPair()(a, chip(10), 0, { adhesion: bad }),
      RangeError,
    );
  }
  const crisp = pair(0.5);
  assert(!crisp(a, chip(22)).joined);
  assert(crisp(a, chip(20)).joined);
  assert(crisp(a, chip(42)).snapped);
  const metal = liquidPair(),
    opts = { rebound: 0, adhesion: 0.5 };
  assert(!metal(a, chip(22), 0, opts).joined);
  assert(metal(a, chip(20), 0, opts).joined);
  assert(metal(a, chip(42), 0, opts).active);
  assert(!metal(a, chip(42), 0.2, opts).active);
});
