// Callback rates, not display refresh rates. Do all sorting after the run.
export function frameStats(intervals) {
  const gaps = intervals
    .filter((ms) => Number.isFinite(ms) && ms > 0)
    .sort((a, b) => a - b);
  const count = gaps.length;
  if (!count) return null;
  const lowCount = Math.ceil(count / 100);
  const rate = (sample) =>
    (1000 * sample.length) / sample.reduce((sum, ms) => sum + ms, 0);
  return {
    count,
    fps: rate(gaps),
    minFps: 1000 / gaps[count - 1],
    maxFps: 1000 / gaps[0],
    lowFps: rate(gaps.slice(-lowCount)),
    lowCount,
    worstMs: gaps[count - 1],
    // Below 20 intervals, nearest-rank p95 is just the maximum.
    p95: count >= 20 ? gaps[Math.ceil(count * 0.95) - 1] : null,
  };
}
