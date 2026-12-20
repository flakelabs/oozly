export type Box = {
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
};
export type Point = { x: number; y: number };
type Edge = Point & { nx: number; ny: number; s: number };
export type Curve = [Point, Point, Point, Point];
export type Options = { distance?: number; tension?: number };
const { min, max, abs, sqrt, hypot, atan2, PI, round } = Math;
const Q = PI / 2,
  EPS = 1e-8;
const clamp = (x: number, a: number, b: number) => max(a, min(b, x));
const fmt = (p: Point) =>
  round(p.x * 10000) / 10000 + " " + round(p.y * 10000) / 10000;
const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y;
const sub = (a: Point, b: Point) => ({ x: a.x - b.x, y: a.y - b.y });
const move = (a: Point, b: Point, d: number) => ({
  x: a.x + b.x * d,
  y: a.y + b.y * d,
});
const mix = (a: Point, b: Point, t: number) => move(a, sub(b, a), t);
const normal = (p: Edge) => ({ x: p.nx, y: p.ny });
const tangent = (p: Edge) => ({ x: -p.ny, y: p.nx });
const axes = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
];

function mixWeight(width: number, scale: number, t: number) {
  return 1 - (1 - t * t) * clamp(width / scale - 1, 0, 1) * 0.88;
}
function shape({ x, y, width: w, height: h, radius }: Box) {
  if (
    ![x, y, w, h, radius].every(Number.isFinite) ||
    w <= 0 ||
    h <= 0 ||
    radius < 0
  )
    throw RangeError(
      "Expected finite coordinates, positive dimensions and a nonnegative radius",
    );
  const r = min(w / 2, h / 2, radius),
    l = x + r,
    t = y + r,
    b = y + (h - r),
    u = x + (w - r);
  return {
    r,
    l,
    t,
    b,
    u,
    w,
    h,
    x,
    y,
    disk: w === 2 * r && h === 2 * r,
    corners: [
      { x: l, y: t },
      { x: u, y: t },
      { x: u, y: b },
      { x: l, y: b },
    ],
  };
}
type Shape = ReturnType<typeof shape>;
// Distance between the inner (possibly degenerate) boxes, minus both disks.
function separation(a: Shape, b: Shape) {
  const dx = max(0, b.l - a.u, a.l - b.u),
    dy = max(0, b.t - a.b, a.t - b.b);
  return hypot(dx, dy) - a.r - b.r;
}
export function gap(a: Box, b: Box) {
  return separation(shape(a), shape(b));
}
function contains(a: Shape, b: Shape) {
  if (a.r < b.r)
    return (
      b.x >= a.x &&
      b.y >= a.y &&
      b.x + b.w <= a.x + a.w &&
      b.y + b.h <= a.y + a.h
    );
  const radius = a.r - b.r;
  return b.corners.every(
    (p) =>
      hypot(max(0, p.x - a.u, a.l - p.x), max(0, p.y - a.b, a.t - p.y)) <=
      radius,
  );
}
function outline(a: Shape, start?: Edge, end?: Edge) {
  if (a.disk) {
    const arc = "A" + a.r + " " + a.r + " 0 ";
    if (start && end) {
      const large = start.nx * end.ny - start.ny * end.nx < 0;
      return arc + (large ? "1" : "0") + " 1 " + fmt(end);
    }
    return (
      arc +
      "0 1 " +
      fmt({ x: a.l, y: a.y + a.h }) +
      arc +
      "0 1 " +
      fmt({ x: a.l, y: a.y })
    );
  }
  const from = start?.s ?? 0,
    to = end ? end.s + (end.s <= from ? 8 : 0) : 8;
  let d = "";
  for (let k = Math.floor(from); k < to; k++) {
    const i = k % 8,
      n = axes[((i + 1) >> 1) % 4],
      p =
        end && k + 1 >= to ? end : move(a.corners[(1 + (i >> 1)) % 4], n, a.r);
    if (i % 2 && !a.r) continue;
    d += (i % 2 ? "A" + a.r + " " + a.r + " 0 0 1 " : "L") + fmt(p);
  }
  return d;
}
function single(a: Shape) {
  return "M" + fmt({ x: a.l, y: a.y }) + outline(a) + "Z";
}
export function rounded(box: Box) {
  return single(shape(box));
}

// Intersect the two expanded perimeters. Each hit is the center of a
// rolling circle touching both original boundaries. s orders lines and arcs.
type Hit = { a: Edge; b: Edge; center: Point; fromA: boolean };
function intersections(a: Shape, b: Shape, r: number) {
  const hits: Hit[] = [];
  const ra = a.r + r,
    rb = b.r + r + (a.disk && b.disk ? 0 : 1e-7); // tie break only for coincident sides
  function add(c: Point, ea: Edge, eb: Edge, swap = false) {
    const cross = ea.nx * eb.ny - ea.ny * eb.nx;
    if (
      abs(cross) < EPS ||
      hits.some(
        (h) => abs(h.center.x - c.x) < EPS && abs(h.center.y - c.y) < EPS,
      )
    )
      return;
    hits.push({
      a: swap ? eb : ea,
      b: swap ? ea : eb,
      center: c,
      fromA: swap ? cross > 0 : cross < 0,
    });
  }
  function arc(o: Shape, i: number, c: Point, R: number): Edge | null {
    const p = o.corners[i],
      nx = (c.x - p.x) / R,
      ny = (c.y - p.y) / R,
      n = axes[i],
      v = axes[(i + 3) % 4];
    // A disk has one center. Its entire boundary belongs to one arc.
    if (o.disk)
      return { x: p.x + nx * o.r, y: p.y + ny * o.r, nx, ny, s: atan2(ny, nx) };
    const u = nx * n.x + ny * n.y,
      w = nx * v.x + ny * v.y;
    if (u < -EPS || w < -EPS) return null;
    return {
      x: p.x + nx * o.r,
      y: p.y + ny * o.r,
      nx,
      ny,
      s: (i * 2 + 7 + atan2(max(0, u), max(0, w)) / Q) % 8,
    };
  }
  function lines(o: Shape, f: Shape, R: number, S: number, swap: boolean) {
    for (let i = 0; i < 4; i++) {
      const n = axes[i],
        t = { x: -n.y, y: n.x },
        p = move(o.corners[i], n, R);
      const len = i % 2 ? o.b - o.t : o.u - o.l;
      if (len <= EPS) continue;
      const edge = (z: number) => ({
        ...move(move(o.corners[i], n, o.r), t, z),
        nx: n.x,
        ny: n.y,
        s: i * 2 + clamp(z / len, 0, 1),
      });
      for (let j = 0; j < (f.disk ? 1 : 4); j++) {
        const q = f.corners[j],
          delta = sub(q, p),
          h = dot(delta, n),
          along = dot(delta, t);
        if (!swap && (i + j) % 2) {
          const m = axes[j],
            v = { x: -m.y, y: m.x },
            base = move(q, m, S);
          const z = dot(sub(base, p), t),
            k = dot(sub(p, base), v),
            size = j % 2 ? f.b - f.t : f.u - f.l;
          if (size > EPS && z >= 0 && z <= len && k >= 0 && k <= size) {
            const c = move(p, t, z);
            add(c, edge(z), {
              ...move(c, m, -(S - f.r)),
              nx: m.x,
              ny: m.y,
              s: j * 2 + k / size,
            });
          }
        }
        if (abs(h) >= S) continue;
        const span = sqrt(S * S - h * h);
        for (const z of [along - span, along + span]) {
          if (z < -EPS || z > len + EPS) continue;
          const c = move(p, t, z),
            e = arc(f, j, c, S);
          if (e) add(c, edge(z), e, swap);
        }
      }
    }
  }
  // Aligned capsules of equal height only intersect on their facing caps
  // when the chord lies strictly between the two inner segments.
  const span = max(b.l - a.u, a.l - b.u);
  if (!(
    a.t === a.b &&
    b.t === b.b &&
    a.t === b.t &&
    a.r === b.r &&
    span > 0 &&
    span * span > rb * rb - ra * ra + EPS
  )) {
    if (!a.disk) lines(a, b, ra, rb, false);
    if (!b.disk) lines(b, a, rb, ra, true);
  }
  for (let i = 0; i < (a.disk ? 1 : 4); i++)
    for (let j = 0; j < (b.disk ? 1 : 4); j++) {
      const p = a.corners[i],
        q = b.corners[j],
        dx = q.x - p.x,
        dy = q.y - p.y,
        d2 = dx * dx + dy * dy;
      if (d2 >= (ra + rb) ** 2 || d2 <= (ra - rb) ** 2) continue;
      const k = (ra * ra - rb * rb + d2) / (2 * d2),
        h = sqrt(max(0, (ra * ra) / d2 - k * k));
      for (const v of [h, -h]) {
        const c = { x: p.x + dx * k - dy * v, y: p.y + dy * k + dx * v },
          ea = arc(a, i, c, ra),
          eb = arc(b, j, c, rb);
        if (ea && eb) add(c, ea, eb);
      }
    }
  return hits;
}

export function solve(a: Box, b: Box, options?: Options) {
  return trace(a, b, options, false);
}

// Reject approaching pairs before constructing a bridge they cannot yet use.
export function trace(
  first: Box,
  second: Box,
  { distance = 42, tension = 0.6 }: Options = {},
  approaching: boolean,
) {
  if (!Number.isFinite(distance) || distance <= 0 || !Number.isFinite(tension))
    throw RangeError("Expected positive distance and finite tension");
  const a = shape(first),
    b = shape(second),
    g = separation(a, b),
    curves: Curve[] = [];
  const separate = () => ({
    path: single(a) + single(b),
    gap: g,
    curves: [] as Curve[],
    joined: false,
  });
  if (g >= (approaching ? distance * 0.75 : distance)) return separate();
  if (g <= 0) {
    if (contains(a, b))
      return { path: single(a), gap: g, curves, joined: true };
    if (contains(b, a))
      return { path: single(b), gap: g, curves, joined: true };
  }
  const t = max(0, g / distance),
    scale = min(a.w, a.h, b.w, b.h, distance * 2) / 2;
  const r =
    max(0, g) / 2 +
    scale * (0.12 + 0.85 * clamp(tension, 0, 1)) * (1 - 0.8 * t * t);
  // A separating line through the closest pair bounds both halves of the neck.
  const dx = max(0, b.l - a.u) - max(0, a.l - b.u),
    dy = max(0, b.t - a.b) - max(0, a.t - b.b);
  const lengthAB = hypot(dx, dy) || 1,
    axis = { x: dx / lengthAB, y: dy / lengthAB };
  const center = move(
    {
      x: dx > 0 ? a.u : dx < 0 ? a.l : (max(a.l, b.l) + min(a.u, b.u)) / 2,
      y: dy > 0 ? a.b : dy < 0 ? a.t : (max(a.t, b.t) + min(a.b, b.b)) / 2,
    },
    axis,
    a.r + g / 2,
  );
  const hits = intersections(a, b, r);
  if (!hits.length) {
    if (g > 0) return separate();
    return {
      path: single(a.w * a.h >= b.w * b.h ? a : b),
      gap: g,
      curves,
      joined: true,
    };
  }
  if (hits.length % 2) return separate();
  // Trace clockwise, switching shapes at each entry. Inward offsets
  // recover the original straight segments and quarter-circle corners.
  let h = hits[0],
    path = "M" + fmt(h.fromA ? h.a : h.b);
  function cubic(p: Point, c: Point, d: Point, q: Point) {
    curves.push([p, c, d, q]);
    path += "C" + fmt(c) + " " + fmt(d) + " " + fmt(q);
  }
  for (let i = 0; i < hits.length; i++) {
    const k = h.fromA ? "b" : "a",
      p = h.fromA ? h.a : h.b,
      q = h[k];
    let start: Point = p,
      end: Point = q;
    const n = normal(p),
      m = normal(q),
      sum = { x: n.x + m.x, y: n.y + m.y };
    const length = hypot(sum.x, sum.y);
    if (length < EPS) return separate();
    const bisector = { x: sum.x / length, y: sum.y / length };
    let mid = move(h.center, bisector, -r),
      dir = { x: -bisector.y, y: bisector.x };
    const handle = ((4 * r) / 3) * Math.tan(Math.acos(min(1, length / 2)) / 4);
    let u = move(p, tangent(p), handle),
      v = move(q, tangent(q), -handle),
      slope = { x: dir.x * handle, y: dir.y * handle };
    if (g > 0) {
      // Blend toward a shared pinch point. Keep each half's controls on
      // its own side of the contact axis even for very unequal radii.
      const travel = h.fromA ? axis : { x: -axis.x, y: -axis.y };
      const out = { x: travel.y, y: -travel.x };
      const side = (x: Point) => dot(sub(x, center), out);
      const width = min(side(p), side(q));
      // A broad, nearly flat contact needs less inward pull early in
      // the stretch than a narrow pair of caps.
      const pinch = t * t * (3 - 2 * t) * mixWeight(width, scale, t);
      const safe = move(center, out, width * 0.65 * (1 - pinch));
      const blend = max(
        pinch,
        clamp(1 - side(mid) / max(0.001, width * 0.4), 0, 1),
      );
      mid = mix(mid, safe, blend);
      slope = mix(
        slope,
        { x: travel.x * g * 0.22, y: travel.y * g * 0.22 },
        blend,
      );
      const along = dot(slope, out);
      if (abs(along) > side(mid) * 0.8) slope = move(slope, out, -along);
      // For a side-facing contact, keep the bend in the open gap
      // once the neck crosses the support line of that side.
      for (const sign of [1, -1]) {
        const point = sign === 1 ? p : q;
        if (dot(normal(point), travel) !== 0) continue;
        const offset = dot(sub(point, mid), normal(point));
        const pressure = clamp(1 + offset / max(0.01, handle), 0, 1);
        const pos = sign * dot(sub(mid, center), travel);
        const delta = max(0, -g * 0.25 - pos) * pressure;
        mid = move(mid, travel, sign * delta);
        const excess = max(0, dot(slope, travel) - g * 0.25);
        slope = move(slope, travel, -excess * pressure);
      }
      const pull = (point: Edge, sign: number, radius: number) => {
        const len = abs(dot(sub(point, mid), travel));
        const amount = min(
          handle * (1 - blend) + blend * min(side(point) * 0.8, len * 0.9),
          max(0, side(point) * 0.92),
          max(handle * (1 - blend), len * 0.95),
        );
        // At a rounded join, cap the inward curvature of the cubic at
        // 1/radius. The second control's normal offset and the first
        // handle's squared length determine the endpoint curvature.
        const inward = dot(sub(point, move(mid, slope, -sign)), normal(point));
        const required = sqrt(max(0, (2 / 3) * radius * inward));
        if (dot(normal(point), travel) === 0) {
          // A straight side cannot bend inward at all. Follow it to the
          // corner and turn in the gap, outside the rectangle.
          const pressure = clamp(1 + inward / max(0.01, handle), 0, 1);
          const extent =
            (-sign * dot(sub(point, center), travel) - g / 2 - radius) *
            pressure;
          if (extent > EPS) {
            const corner = move(point, travel, sign * extent);
            if (sign > 0) start = corner;
            else end = corner;
            return move(
              corner,
              travel,
              sign *
                max(required, amount - min(max(0, amount - g / 4), extent)),
            );
          }
        }
        return move(
          point,
          tangent(point),
          sign * max(amount, min(required, side(point) * 0.92)),
        );
      };
      u = pull(p, 1, h.fromA ? a.r : b.r);
      v = pull(q, -1, h.fromA ? b.r : a.r);
    }
    if (start !== p) path += "L" + fmt(start);
    cubic(start, u, move(mid, slope, -1), mid);
    cubic(mid, move(mid, slope, 1), v, end);
    if (end !== q) path += "L" + fmt(q);
    let next: Hit | undefined,
      best = Infinity;
    for (const candidate of hits) {
      if (candidate.fromA === h.fromA) continue;
      const delta = (candidate[k].s - q.s + 8) % 8;
      if (delta < best) {
        best = delta;
        next = candidate;
      }
    }
    if (!next) return separate();
    path += outline(h.fromA ? b : a, q, next[k]);
    h = next;
  }
  return { path: path + "Z", gap: g, curves, joined: true };
}
// After separation, let a small disk recede into each original surface.
// Only the detachment sites deform. Both HTML hit targets stay still.
export function recoil(first: Box, second: Box, amount: number) {
  if (!Number.isFinite(amount)) throw RangeError("Expected finite recoil");
  return recoilFrom(first, second, amount, first, second);
}
// Keep the tear sites in local coordinates as the two controls move apart.
export function recoilFrom(
  first: Box,
  second: Box,
  amount: number,
  startA: Box,
  startB: Box,
) {
  const a = shape(startA),
    b = shape(startB);
  const dx = max(0, b.l - a.u) - max(0, a.l - b.u),
    dy = max(0, b.t - a.b) - max(0, a.t - b.b),
    len = hypot(dx, dy);
  if (len <= a.r + b.r || amount <= 0) return single(a) + single(b);
  const axis = { x: dx / len, y: dy / len };
  const origin = {
    x: dx > 0 ? a.u : dx < 0 ? a.l : (max(a.l, b.l) + min(a.u, b.u)) / 2,
    y: dy > 0 ? a.b : dy < 0 ? a.t : (max(a.t, b.t) + min(a.b, b.b)) / 2,
  };
  function deform(box: Box, s: Shape, sign: number) {
    const radius = min(s.r * 0.7, 16);
    if (radius < 0.01) return rounded(box);
    const h = min(amount, radius * 0.65, (len - a.r - b.r) * 0.45);
    const p = move(
      origin,
      axis,
      (sign < 0 ? len : 0) + sign * (s.r - radius + h),
    );
    return connect(
      box,
      {
        x: p.x - radius + (box.x - s.x),
        y: p.y - radius + (box.y - s.y),
        width: 2 * radius,
        height: 2 * radius,
        radius,
      },
      { tension: 0.9 },
    );
  }
  return deform(first, a, 1) + deform(second, b, -1);
}
// Equal circles share two axes of symmetry. Work in a basis aligned
// with their centers, solve one quarter of the bridge and reflect it.
// The inspector keeps using solve() to return its full construction data.
function twins(
  x: number,
  y: number,
  bx: number,
  by: number,
  r: number,
  distance: number,
  tension: number,
  units: number,
  left = 0,
  right = 0,
) {
  const dx = bx - x,
    dy = by - y;
  const d = dy === 0 ? abs(dx) : hypot(dx, dy),
    g = d - 2 * r;
  const scaled = r * units,
    divisor = 10000 / units;
  const num = (v: number) => round(v * 10000) / divisor;
  const arc = "A" + scaled + " " + scaled + " 0 ";
  if (g >= distance || d === 0) {
    const commands = arc + "0 1 ";
    const disk = (cx: number, cy: number) => {
      const col = num(cx) + " ",
        top = col + num(cy - r);
      return "M" + top + commands + col + num(cy + r) + commands + top + "Z";
    };
    return disk(x, y) + (d === 0 ? "" : disk(bx, by));
  }
  const t = max(0, g / distance),
    scale = min(r, distance);
  const fillet =
    max(0, g) / 2 +
    scale * (0.12 + 0.85 * clamp(tension, 0, 1)) * (1 - 0.8 * t * t);
  const half = d / 2,
    c = half / (r + fillet),
    s = sqrt(max(0, 1 - c * c));
  const edge = half - r * c,
    width = r * s;
  let waist = width + fillet * (s - 1);
  // tan(angle / 4) from the half-angle identity, without inverse trig.
  let handle = (((4 * fillet) / 3) * c) / (1 + s + sqrt(2 + 2 * s)),
    slope = handle;
  if (g > 0) {
    const pinch = t * t * (3 - 2 * t) * mixWeight(width, scale, t);
    const blend = max(pinch, clamp(1 - waist / max(0.001, width * 0.4), 0, 1));
    waist += (width * 0.65 * (1 - pinch) - waist) * blend;
    slope += (g * 0.22 - slope) * blend;
    handle = min(
      handle * (1 - blend) + blend * min(width * 0.8, edge * 0.9),
      width * 0.92,
      edge * 0.95,
    );
  }
  const ctrl = edge - s * handle,
    h = width - c * handle,
    mx = x + dx / 2,
    my = y + dy / 2;
  const ux = dx / d,
    uy = dy / d;
  const outside = arc + "1 1 ";
  if (dy === 0) {
    const X = num(mx),
      xl = num(mx - ux * edge),
      xr = num(mx + ux * edge),
      al = num(mx - ux * ctrl),
      ar = num(mx + ux * ctrl),
      sl = num(mx - ux * slope),
      sr = num(mx + ux * slope);
    // Two aligned pills meet on circular caps. Keep the four join cubics
    // and extend only the far perimeter with straight sides and an end cap.
    function cap(cx: number, length: number, side: number) {
      if (!length) return outside;
      const curve = arc + "0 1 ",
        near = num(cx) + " ",
        far = num(cx + side * length);
      const a = num(y - side * r),
        b = num(y + side * r);
      return (
        curve +
        near +
        a +
        "H" +
        far +
        curve +
        far +
        " " +
        b +
        "H" +
        num(cx) +
        curve
      );
    }
    const lo = " " + num(my + ux * width),
      hi = " " + num(my - ux * width),
      hc = " " + num(my + ux * h) + " ",
      hc2 = " " + num(my - ux * h) + " ",
      wc = " " + num(my + ux * waist),
      wc2 = " " + num(my - ux * waist);
    return (
      "M" +
      xr +
      lo +
      "C" +
      ar +
      hc +
      sr +
      wc +
      " " +
      X +
      wc +
      "C" +
      sl +
      wc +
      " " +
      al +
      hc +
      xl +
      lo +
      cap(x, left, -1) +
      xl +
      hi +
      "C" +
      al +
      hc2 +
      sl +
      wc2 +
      " " +
      X +
      wc2 +
      "C" +
      sr +
      wc2 +
      " " +
      ar +
      hc2 +
      xr +
      hi +
      cap(bx, right, 1) +
      xr +
      lo +
      "Z"
    );
  }
  const point = (u: number, v: number) =>
    num(mx + ux * u - uy * v) + " " + num(my + uy * u + ux * v);
  const first = point(edge, width);
  function side(k: number) {
    const mid = point(0, k * waist);
    return (
      "C" +
      point(k * ctrl, k * h) +
      " " +
      point(k * slope, k * waist) +
      " " +
      mid +
      "C" +
      point(-k * slope, k * waist) +
      " " +
      point(-k * ctrl, k * h) +
      " " +
      point(-k * edge, k * width)
    );
  }
  return (
    "M" +
    first +
    side(1) +
    outside +
    point(-edge, -width) +
    side(-1) +
    outside +
    first +
    "Z"
  );
}

// Compile fixed parameters once. Integer SVG coordinates preserve the same
// four decimals as connect() when the inverse scale is applied to the path.
export function circlePair(
  radius: number,
  { distance = 42, tension = 0.6 }: Options = {},
) {
  if (
    ![radius, distance, tension].every(Number.isFinite) ||
    distance <= 0 ||
    radius <= 0
  )
    throw RangeError(
      "Expected positive radius and distance, and finite tension",
    );
  return {
    transform: "scale(0.0001)",
    path(x: number, y: number, bx: number, by: number) {
      if (
        !Number.isFinite(x) ||
        !Number.isFinite(y) ||
        !Number.isFinite(bx) ||
        !Number.isFinite(by)
      )
        throw RangeError("Expected finite center coordinates");
      return twins(x, y, bx, by, radius, distance, tension, 10000);
    },
  };
}
export function connect(a: Box, b: Box, options?: Options) {
  const r = a.height / 2,
    distance = options?.distance ?? 42,
    tension = options?.tension ?? 0.6;
  if (
    a.height === b.height &&
    a.width >= a.height &&
    b.width >= b.height &&
    Number.isFinite(a.width) &&
    Number.isFinite(b.width) &&
    a.radius >= r &&
    b.radius >= r &&
    r > 0 &&
    distance > 0 &&
    Number.isFinite(a.x) &&
    Number.isFinite(a.y) &&
    Number.isFinite(b.x) &&
    Number.isFinite(b.y) &&
    Number.isFinite(a.radius) &&
    Number.isFinite(b.radius) &&
    Number.isFinite(tension) &&
    Number.isFinite(distance)
  ) {
    if (a.width === a.height && b.width === b.height)
      return twins(a.x + r, a.y + r, b.x + r, b.y + r, r, distance, tension, 1);
    if (a.y === b.y) {
      const [l, h] = a.x < b.x ? [a, b] : [b, a];
      const gap = h.x - l.x - l.width;
      if (gap >= distance) return rounded(a) + rounded(b);
      if (gap > -r)
        return twins(
          l.x + l.width - r,
          l.y + r,
          h.x + r,
          h.y + r,
          r,
          distance,
          tension,
          1,
          l.width - l.height,
          h.width - h.height,
        );
    }
  }
  return solve(a, b, options).path;
}
