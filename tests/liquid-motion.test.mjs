import { test } from "node:test";
import assert from "node:assert/strict";
import { liquidPair } from "../dist/liquid.js";
import { rounded } from "../dist/index.js";

const bar = { x: 0, y: 0, width: 192, height: 64, radius: 32 };
const chip = (gap, size = 64) => ({
  x: bar.width + gap,
  y: 32 - size / 2,
  width: size,
  height: size,
  radius: size / 2,
});
function span({ curves }) {
  assert.equal(curves.length, 4);
  const a = curves[0][3],
    b = curves[2][3];
  return Math.hypot(a.x - b.x, a.y - b.y);
}
test("a stationary stretched bridge keeps narrowing, breaks once and sleeps", () => {
  const read = liquidPair(),
    b = chip(42);
  assert.equal(read(bar, chip(20), 0).active, false);
  let width = Infinity;
  for (let i = 0; i < 8; i++) {
    const z = read(bar, b, i ? 0.01 : 0);
    assert.equal(z.phase, "Pinching");
    assert(z.active && z.joined && !z.snapped);
    const w = span(z);
    assert(w > 0 && w < width);
    width = w;
  }
  const snap = read(bar, b, 0.005);
  assert(snap.snapped && snap.active && !snap.joined);
  assert.equal(snap.phase, "Recoiling");
  assert.notEqual(snap.path, rounded(bar) + rounded(b));
  assert(!read(bar, b, 0.1).snapped);
  const still = read(bar, b, 0.2);
  assert(!still.active && !still.snapped);
  assert.equal(still.path, rounded(bar) + rounded(b));
});
test("reversal heals a thinning neck and a fast flick breaks it immediately", () => {
  const read = liquidPair();
  read(bar, chip(24), 0);
  const thin = read(bar, chip(42), 0.06);
  const healed = read(bar, chip(41), 0.1);
  assert(span(healed) > span(thin) && !healed.active);
  assert(read(bar, chip(90), 0).snapped);
  assert(!read(bar, chip(31.5), 0.01).joined);
  const first = read(bar, chip(30), 0);
  assert.equal(first.phase, "Merging");
  assert(span(first) < span(read(bar, chip(30), 0.04)));
  assert.equal(read(bar, chip(0), 0).phase, "Joined");
});
test("the tear stays fixed on the original edge and cancels on resize", () => {
  const read = liquidPair(),
    b = chip(75);
  read(bar, chip(1), 0);
  const z = read(bar, b, 0);
  const moved = { ...b, y: 140 };
  const after = read(bar, moved, 0);
  assert.equal(z.path.split("M")[1], after.path.split("M")[1]);
  assert.notEqual(z.path, after.path);
  assert(!read(bar, { ...moved, height: 60 }, 0.01).active);
});
test("elapsed time, not frame count, controls a held pinch and rebound", () => {
  function run(hz) {
    const read = liquidPair(),
      paths = [];
    read(bar, chip(5), 0);
    for (let i = 1; i <= hz / 2; i++) {
      const z = read(bar, chip(42), 1 / hz);
      if (i % (hz / 60) === 0) paths.push(z.path);
    }
    return paths;
  }
  assert.deepEqual(run(60), run(120));
  const read = liquidPair();
  read(bar, chip(20), 0);
  assert(!read(bar, chip(42), 2).active);
  for (const size of [32, 64]) {
    const p = liquidPair();
    p(bar, chip(20, size), 0);
    assert.equal(p(bar, chip(42, size), 0.06).joined, size === 64);
  }
});
test("reduced motion settles immediately, invalid inputs leave state intact", () => {
  const read = liquidPair(),
    b = chip(45),
    opts = { reducedMotion: true };
  read(bar, chip(20), 0);
  for (const bad of [-1, NaN, Infinity]) {
    assert.throws(() => read(bar, b, bad), RangeError);
    assert.throws(() => read(bar, b, 0, { distance: bad }), RangeError);
  }
  assert.throws(() => read(bar, b, 0, { tension: NaN }), RangeError);
  const split = read(bar, b, 0, opts);
  assert(split.snapped && !split.active);
  assert.equal(split.path, rounded(bar) + rounded(b));
  assert(!read(bar, chip(24), 0, opts).active);
});
