import test from "node:test";
import assert from "node:assert/strict";
import { frameStats } from "../lab/timing.js";

test("a steady callback rate has the same average, low and extremes", () => {
  const gaps = Array(180).fill(1000 / 60);
  const stats = frameStats(gaps);
  for (const rate of [stats.fps, stats.minFps, stats.maxFps, stats.lowFps])
    assert(Math.abs(rate - 60) < 1e-8);
  assert.equal(stats.lowCount, 2);
});
test("1% low inverts the mean duration of the slowest intervals", () => {
  const gaps = [80, 8, ...Array(197).fill(16), 40];
  const stats = frameStats(gaps);
  assert.equal(stats.lowFps, 1000 / 60);
  assert.equal(stats.lowCount, 2);
  assert.equal(stats.maxFps, 125);
  assert.equal(stats.minFps, 12.5);
  assert.equal(stats.worstMs, 80);
  assert.equal(stats.p95, 16);
  assert.equal(stats.fps, 200000 / (80 + 8 + 197 * 16 + 40));
  assert.equal(gaps[0], 80);
});
test("fractional tail rounds up and invalid intervals never produce infinite FPS", () => {
  assert.equal(frameStats([0, -1, NaN, Infinity]), null);
  const short = frameStats([0, 50, NaN, ...Array(9).fill(20)]);
  assert.equal(short.count, 10);
  assert.equal(short.p95, null);
  assert.equal(short.lowFps, short.minFps);
  assert.equal(short.maxFps, 50);
  assert.equal(frameStats(Array(100).fill(10)).lowCount, 1);
  assert.equal(frameStats(Array(101).fill(10)).lowCount, 2);
});
