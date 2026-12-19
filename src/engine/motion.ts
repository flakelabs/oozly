import { rounded, solve, type Box, type Options } from "./geometry.js";

// Keep adhesion state local to a pair. The additional travel on release
// prevents rapid toggling when the pointer rests at the merge threshold.
export function pair() {
  let joined = false;
  return (a: Box, b: Box, options: Options = {}) => {
    const distance = options.distance ?? 42,
      was = joined;
    const result = solve(a, b, options);
    if (!was && result.joined && result.gap >= distance * 0.75)
      return {
        ...result,
        path: rounded(a) + rounded(b),
        joined: false,
        curves: [],
        snapped: false,
      };
    joined = result.joined;
    return { ...result, snapped: was && !joined };
  };
}

export type State = { value: number; velocity: number };
export type Spring = { stiffness: number; damping: number; mass: number };
export const crisp = { stiffness: 560, damping: 39, mass: 1 };
export const mercury = { stiffness: 285, damping: 22, mass: 1 };
// Closed form solution of a damped oscillator. dt in seconds.
export function step(
  s: State,
  target: number,
  dt: number,
  { stiffness: k, damping: c, mass: m }: Spring = crisp,
) {
  if (
    ![s.value, s.velocity, target, dt, k, c, m].every(Number.isFinite) ||
    dt < 0 ||
    k <= 0 ||
    c <= 0 ||
    m <= 0
  )
    throw RangeError("Invalid spring input");
  const alpha = c / (2 * m),
    disc = k / m - alpha * alpha,
    w = Math.sqrt(Math.abs(disc)),
    e = Math.exp(-alpha * dt);
  let C, S;
  if (w < 1e-6) {
    C = e;
    S = e * dt;
  } else if (disc > 0) {
    C = e * Math.cos(w * dt);
    S = (e * Math.sin(w * dt)) / w;
  } else {
    const a = Math.exp((-alpha + w) * dt),
      b = Math.exp((-alpha - w) * dt);
    C = (a + b) / 2;
    S = (a - b) / (2 * w);
  }
  const x = s.value - target,
    v = s.velocity;
  const delta = x * C + (v + alpha * x) * S,
    velocity = v * C - (alpha * v + (k / m) * x) * S;
  const active = Math.abs(delta) > 0.015 || Math.abs(velocity) > 0.12;
  s.value = active ? target + delta : target;
  s.velocity = active ? velocity : 0;
  return active;
}

export function scheduler(render: (seconds: number) => boolean) {
  let id: number | undefined, last: number | undefined;
  function wake() {
    if (id === undefined) id = requestAnimationFrame(frame);
  }
  function frame(now: number) {
    id = undefined;
    const dt = last === undefined ? 0 : Math.max(0, (now - last) / 1000);
    last = now;
    if (render(dt)) wake();
    else if (id === undefined) last = undefined;
  }
  function stop() {
    if (id !== undefined) cancelAnimationFrame(id);
    last = id = undefined;
  }
  return {
    wake,
    stop,
    get active() {
      return id !== undefined;
    },
  };
}
