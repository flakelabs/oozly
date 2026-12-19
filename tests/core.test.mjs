import { test } from "node:test";
import assert from "node:assert/strict";
import { connect, solve, pair, step, scheduler, gap } from "../dist/index.js";
const ball = (x, y, r) => ({
  x: x - r,
  y: y - r,
  width: r * 2,
  height: r * 2,
  radius: r,
});
const bar = { x: 0, y: 0, width: 240, height: 80, radius: 40 };
test("pinch never crosses the center line", () => {
  for (const a of [3, 20, 65])
    for (const b of [4, 35, 80])
      for (let i = 0; i < 84; i++) {
        const d = a + b + i / 2,
          z = solve(ball(0, 0, a), ball(d, 0, b));
        assert.equal(z.curves.length, 4);
        for (let j = 0; j < 4; j += 2) {
          const pts = z.curves.slice(j, j + 2).flat();
          assert(pts.every((p) => p.y * pts[0].y > 0));
        }
      }
});
test("perimeter sweeps and tangent continuity", () => {
  for (const radius of [3, 22, 60])
    for (let i = 0; i < 3600; i++) {
      const theta = (i * Math.PI) / 1800,
        r = 40 + radius + 15;
      const x = (Math.cos(theta) > 0 ? 200 : 40) + r * Math.cos(theta),
        y = 40 + r * Math.sin(theta);
      const z = solve(bar, ball(x, y, radius));
      assert.equal(z.curves.length, 4);
      assert(Math.abs(z.gap - 15) < 1e-6);
      for (const [p, c] of z.curves) {
        if ("nx" in p)
          assert(Math.abs((c.x - p.x) * p.nx + (c.y - p.y) * p.ny) < 1e-6);
      }
    }
  for (let x = 0; x < 240; x += 0.25)
    assert.equal(solve(bar, ball(x, 105, 20)).curves.length, 4);
});
test("overlap, containment, crossing, long skinny bars and invalid sizes", () => {
  const a = ball(0, 0, 40);
  for (const b of [
    a,
    ball(0, 0, 2),
    ball(40, 0, 40),
    ball(80, 0, 40),
    { ...bar, width: 1500, height: 2 },
  ]) {
    const z = solve(a, b);
    assert.equal(z.path.split("M").length, 2);
    assert(!/NaN|Infinity/.test(z.path));
  }
  assert.equal(
    solve(
      { ...bar, radius: 12 },
      { x: 90, y: -70, width: 60, height: 220, radius: 12 },
    ).curves.length,
    8,
  );
  assert.throws(() => connect(a, { ...a, width: -2 }));
  assert.throws(() => gap(a, { ...a, y: NaN }));
});
test("hysteresis and snap", () => {
  const read = pair(),
    at = (x) => read(ball(0, 0, 10), ball(20 + x, 0, 10), { distance: 40 });
  assert(!at(32).joined);
  assert(at(29).joined);
  assert(at(39).joined);
  assert(at(40).snapped);
  assert(!at(40).snapped);
});
test("time integration is independent of refresh rate", () => {
  for (const damping of [10, 20, 30]) {
    const run = (hz) => {
      const s = { value: 0, velocity: 0 };
      for (let i = 0; i < hz / 4; i++)
        step(s, 80, 1 / hz, { stiffness: 100, mass: 1, damping });
      return s.value;
    };
    assert(Math.abs(run(60) - run(120)) < 1e-9);
  }
});
test("no further frames after settling and no duplicate requests", () => {
  let count = 0,
    cb;
  globalThis.requestAnimationFrame = (f) => {
    cb = f;
    return ++count;
  };
  const loop = scheduler(() => count < 3);
  loop.wake();
  loop.wake();
  cb(0);
  cb(16);
  cb(32);
  assert.equal(count, 3);
  assert(!loop.active);
  delete globalThis.requestAnimationFrame;
});
