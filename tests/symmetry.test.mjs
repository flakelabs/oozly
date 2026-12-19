import { test } from "node:test";
import assert from "node:assert/strict";
import { circlePair, connect, solve } from "../dist/index.js";

const ball = (x, y, r) => ({
  x: x - r,
  y: y - r,
  width: 2 * r,
  height: 2 * r,
  radius: r,
});
function numbers(d, scale = 1) {
  let result = [];
  for (const [, command, tail] of d.matchAll(/([MACZ])([^MACZ]*)/g)) {
    result.push(command);
    if (!tail) continue;
    const args = tail.trim().split(/\s+/).map(Number);
    for (let j = 0; j < args.length; j++)
      result.push(args[j] / (command === "A" && j >= 2 && j <= 4 ? 1 : scale));
  }
  return result;
}
function same(actual, reference, scale = 1) {
  const a = numbers(actual, scale),
    b = numbers(reference);
  assert.equal(a.length, b.length);
  for (let j = 0; j < a.length; j++)
    if (a[j] !== b[j])
      assert(Math.abs(a[j] - b[j]) <= 0.000101, actual + " vs " + reference);
}
test("symmetric path matches the general solver through overlap, contact and snap", () => {
  for (const radius of [4, 10, 30.75])
    for (const tension of [0, 0.6, 1]) {
      const opts = { distance: 10, tension };
      const pair = circlePair(radius, opts);
      assert.equal(pair.transform, "scale(0.0001)");
      const a = ball(18, 20, radius);
      for (let i = 0; i <= 500; i++) {
        const d = ((radius * 2 + 12) * i) / 500;
        const angle = i % 3 === 0 ? 0 : i % 3 === 1 ? Math.PI : i;
        const x = 18 + d * Math.cos(angle),
          y = 20 + d * Math.sin(angle);
        const b = ball(x, y, radius),
          ref = solve(a, b, opts).path;
        same(connect(a, b, opts), ref);
        same(pair.path(18, 20, x, y), ref, 10000);
      }
    }
});
test("circle renderer rejects invalid parameters", () => {
  assert.throws(() => circlePair(0));
  assert.throws(() => circlePair(20, { distance: -1 }));
  assert.throws(() => circlePair(5).path(NaN, 0, 1, 2));
});
