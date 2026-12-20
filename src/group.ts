import { circlePair, trace, type Options } from "./engine/geometry.js";
import { scheduler } from "./engine/motion.js";

// Adjacent elements form a pair. One shared fill, independent adhesion.
// Targets can resize into pills or separate into unequal circles at any time.
export function bindGroup(
  svg: SVGSVGElement,
  elements: readonly HTMLElement[],
  options: Options = {},
) {
  if (!elements.length || elements.length % 2)
    throw RangeError("Expected complete pairs");
  function validate(reach: number, pull: number) {
    if (!(reach > 0 && Number.isFinite(reach) && Number.isFinite(pull)))
      throw RangeError("Invalid distance or tension");
  }
  validate(options.distance ?? 42, options.tension ?? 0.6);
  const nodes = elements.slice();

  const joined = new Uint8Array(nodes.length / 2);
  const create = () =>
    svg.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "path");
  const disks = create(),
    other = create();
  disks.setAttribute("transform", "scale(0.0001)");
  let disposed = false,
    tracking = false;
  let radius = 0,
    distance = 0,
    tension = 0;
  let circles: ReturnType<typeof circlePair>,
    apart: ReturnType<typeof circlePair>;
  let last = "",
    fallback = "";
  const box = (rect: DOMRect, origin: DOMRect) => ({
    x: rect.left - origin.left,
    y: rect.top - origin.top,
    width: rect.width,
    height: rect.height,
    radius: Math.min(rect.width, rect.height) / 2,
  });
  svg.append(disks, other);

  const loop = scheduler(() => {
    const reach = options.distance ?? 42,
      pull = options.tension ?? 0.6;
    validate(reach, pull);
    const origin = svg.getBoundingClientRect();

    let d = "",
      extra = "";
    for (let i = 0; i < nodes.length; i += 2) {
      const a = nodes[i].getBoundingClientRect(),
        b = nodes[i + 1].getBoundingClientRect(),
        j = i >> 1;
      const w = a.width;
      if (!w || !a.height || !b.width || !b.height) {
        joined[j] = 0;
        continue;
      }
      if (w !== a.height || w !== b.width || w !== b.height) {
        const result = trace(
          box(a, origin),
          box(b, origin),
          options,
          joined[j] ? 1 : 0.75,
        );
        joined[j] = +result.joined;
        extra += result.path;
        continue;
      }
      const r = w * 0.5;
      if (r !== radius || distance !== reach || tension !== pull) {
        circles = circlePair(r, { distance: reach, tension: pull });
        apart = circlePair(r, { distance: reach * 0.75, tension: pull });
        radius = r;
        distance = reach;
        tension = pull;
      }
      const x = a.left - origin.left + r,
        y = a.top - origin.top + r,
        bx = b.left - origin.left + r,
        by = b.top - origin.top + r;
      const g = (y === by ? Math.abs(x - bx) : Math.hypot(x - bx, y - by)) - w;
      joined[j] = +(g < (joined[j] ? reach : reach * 0.75));
      d += (joined[j] ? circles : apart).path(x, y, bx, by);
    }
    if (d !== last) {
      disks.setAttribute("d", d);
      last = d;
    }
    if (extra !== fallback) {
      other.setAttribute("d", extra);
      fallback = extra;
    }
    return tracking;
  });
  const refresh = () => {
    if (!disposed) loop.wake();
  };
  const observer = new ResizeObserver(refresh);
  for (const el of nodes) observer.observe(el, { box: "border-box" });
  observer.observe(svg);
  window.addEventListener("scroll", refresh, true);
  window.addEventListener("resize", refresh);
  refresh();
  return {
    refresh,
    track(value: boolean) {
      tracking = value;
      refresh();
    },
    destroy() {
      disposed = true;
      loop.stop();
      observer.disconnect();
      window.removeEventListener("scroll", refresh, true);
      window.removeEventListener("resize", refresh);
      disks.remove();
      other.remove();
    },
  };
}
