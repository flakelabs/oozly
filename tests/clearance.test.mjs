import assert from "node:assert/strict";
import { test } from "node:test";
import { solve } from "../dist/index.js";

// Evaluate the emitted cubics independently from the intersection code.
function depth(box, x, y) {
  const { width: w, height: h, radius: r } = box;
  const dx = Math.abs(x - box.x - w / 2) - w / 2 + r;
  const dy = Math.abs(y - box.y - h / 2) - h / 2 + r;
  return (
    r -
    Math.hypot(Math.max(0, dx), Math.max(0, dy)) -
    Math.min(0, Math.max(dx, dy))
  );
}
function check(a, b) {
  const result = solve(a, b);
  assert(result.joined);
  assert.equal(result.curves.length, 4);
  for (const [p, u, v, q] of result.curves) {
    for (let k = 0; k <= 40; k++) {
      const t = k / 40,
        s = 1 - t;
      const at = (key) =>
        s ** 3 * p[key] +
        3 * s * s * t * u[key] +
        3 * s * t * t * v[key] +
        t ** 3 * q[key];
      const x = at("x"),
        y = at("y");
      const intrusion = Math.max(depth(a, x, y), depth(b, x, y));
      assert(
        intrusion <= 0.01,
        "Overlap of " + intrusion + " at " + JSON.stringify({ a, b, x, y }),
      );
    }
  }
}
const transpose = (b) => ({
  x: b.y,
  y: b.x,
  width: b.height,
  height: b.width,
  radius: b.radius,
});
test("the liquid neck clears both surfaces on long flat sides and offset corners", () => {
  for (const [width, height, radius, offset, w, h, r] of [
    [400, 120, 50, 37, 400, 120, 50],
    [120, 120, 0, 48, 50, 150, 0],
    [368, 155, 8, 233, 332, 154, 59],
    [525, 163, 0, 418, 114, 135, 0],
  ]) {
    const a = { x: 0, y: 0, width, height, radius };
    for (let j = 1; j < 168; j++) {
      const b = {
        x: offset,
        y: height + j / 4,
        width: w,
        height: h,
        radius: r,
      };
      check(a, b);
      check(transpose(b), transpose(a));
    }
  }
});
