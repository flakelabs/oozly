import {
  gap,
  recoilFrom,
  rounded,
  solve,
  type Box,
  type Curve,
  type Options,
} from "./engine/geometry.js";

type Tear = { a: Box; b: Box; age: number };
function resized(now: Box, then: Box) {
  return (
    now.width !== then.width ||
    now.height !== then.height ||
    now.radius !== then.radius
  );
}

// Keep one instance per pair. Time is in seconds. The gap controls the
// onset of instability, then the neck can thin even under a still pointer.
export function liquidPair() {
  let joined: boolean | undefined,
    wet = 1,
    tear: Tear | undefined;
  return (
    a: Box,
    b: Box,
    dt: number,
    {
      distance = 42,
      tension = 0.84,
      reducedMotion = false,
      adhesion = 0.75,
      rebound = 1,
    }: Options & {
      reducedMotion?: boolean;
      adhesion?: number;
      rebound?: number;
    } = {},
  ) => {
    if (
      !Number.isFinite(dt) ||
      dt < 0 ||
      !Number.isFinite(distance) ||
      distance <= 0 ||
      !Number.isFinite(tension)
    )
      throw RangeError(
        "Expected nonnegative elapsed time, positive distance and finite tension",
      );
    if (!(adhesion > 0 && adhesion <= 1 && rebound >= 0 && rebound <= 1))
      throw RangeError("Expected adhesion in (0, 1] and rebound in [0, 1]");
    const g = gap(a, b);
    const radius = Math.min(a.width, a.height, b.width, b.height) / 2;
    // Capillary time scales with R^(3/2). Clamp it for legible UI timing.
    const scale = Math.max(0.6, Math.min(1.6, (radius / 32) ** 1.5));
    const was = joined;
    if (!joined && g < distance * adhesion) {
      joined = true;
      wet = was === undefined ? 1 : 0.035;
      tear = undefined;
    }
    let afterBreak = 0;
    if (joined) {
      if (g >= distance) {
        // A quick flick must never leave a thread spanning the screen.
        afterBreak = Math.max(0, dt - wet * 0.075 * scale);
        wet = reducedMotion
          ? 0
          : Math.min(
              wet - dt / (0.075 * scale),
              1 - (g - distance) / (0.55 * distance),
            );
      } else {
        // Close any remaining neck as the surfaces come into contact.
        wet =
          reducedMotion || g <= 0
            ? 1
            : Math.max(
                1 - (g / (distance * 0.4)) ** 3,
                Math.min(1, wet + dt / (0.095 * scale)),
              );
      }
      if (wet > 1e-6) {
        // The contour's smoothstep closes quadratically. A cube root in
        // its input approximates the inertial 2/3 power near pinch-off.
        const stretch = 0.66 * Math.min(1, Math.max(0, g / distance));
        const t = 1 - (1 - stretch) * Math.cbrt(wet);
        const result = solve(a, b, {
          distance: g > 0 && t > 0 ? g / t : distance / 0.66,
          tension,
        });
        if (result.joined) {
          const pinching = g >= distance;
          return {
            ...result,
            snapped: false,
            active: pinching || wet < 1,
            phase: pinching ? "Pinching" : wet < 1 ? "Merging" : "Joined",
          };
        }
      }
    }
    joined = false;
    const snapped = !!was;
    if (snapped && g > 0 && !reducedMotion && rebound > 0)
      tear = { a: { ...a }, b: { ...b }, age: afterBreak };
    else if (tear) tear.age += dt;

    let path: string | undefined;
    if (tear) {
      const u = tear.age / (0.26 * scale);
      if (
        reducedMotion ||
        !rebound ||
        u >= 1 ||
        resized(a, tear.a) ||
        resized(b, tear.b)
      )
        tear = undefined;
      else {
        // Only the outward part of the damped response deforms the outline.
        const height =
          rebound *
          Math.min(10, radius * 0.32, distance * 0.27) *
          Math.exp(-2.1 * u) *
          (1 - u * u) *
          (0.5 + 0.5 * Math.cos(3.5 * Math.PI * u));
        if (height > 0.01)
          path = recoilFrom(a, b, Math.min(height, g * 0.44), tear.a, tear.b);
      }
    }
    return {
      path: path ?? rounded(a) + rounded(b),
      curves: [] as Curve[],
      gap: g,
      joined: false,
      snapped,
      active: !!tear,
      phase: tear ? "Recoiling" : "Separate",
    };
  };
}
