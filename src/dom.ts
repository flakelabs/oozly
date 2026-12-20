import { pair, scheduler } from "./engine/motion.js";
import type { Box, Options } from "./engine/geometry.js";

export type BindingOptions = Options & { radii: [number, number] };
// A write to an SVG path can invalidate layout for subsequent DOM reads.
// Measure the entire frame first, including shared roots just once.
type Job = { measure(): void; paint(): void };
const pending = new Set<Job>();
const bounds = new Map<Element, DOMRect>();
function rect(node: Element) {
  let value = bounds.get(node);
  if (!value) {
    value = node.getBoundingClientRect();
    bounds.set(node, value);
  }
  return value;
}
const loop = scheduler(() => {
  const jobs = Array.from(pending);
  pending.clear();
  for (const [i, job] of jobs.entries()) {
    try {
      job.measure();
    } catch (error) {
      // A bad option on one binding must not stop the other animations.
      delete jobs[i];
      queueMicrotask(() => {
        throw error;
      });
    }
  }
  bounds.clear();
  jobs.forEach((job) => job.paint());
  return pending.size > 0;
});

function same(a: Box | undefined, b: Box) {
  return (
    a &&
    a.x === b.x &&
    a.y === b.y &&
    a.width === b.width &&
    a.height === b.height &&
    a.radius === b.radius
  );
}

// Use an unscaled SVG without a viewBox in the same coordinate system.
export function bind(
  path: SVGPathElement,
  first: HTMLElement,
  second: HTMLElement,
  options: BindingOptions,
) {
  const svg = path.ownerSVGElement;
  if (!svg) throw Error("Mount the path inside an SVG first");
  const solve = pair();
  let tracking = false,
    disposed = false,
    previousA: Box | undefined,
    previousB: Box | undefined,
    distance: number | undefined,
    tension: number | undefined,
    d = "";
  const job: Job = {
    measure() {
      const origin = rect(svg!);
      function box(r: DOMRect, radius: number): Box {
        return {
          x: r.left - origin.left,
          y: r.top - origin.top,
          width: r.width,
          height: r.height,
          radius,
        };
      }
      const a = box(rect(first), options.radii[0]),
        b = box(rect(second), options.radii[1]);
      // A page scroll can move the SVG and both controls by the same amount.
      if (
        same(previousA, a) &&
        same(previousB, b) &&
        distance === options.distance &&
        tension === options.tension
      )
        return;
      d =
        a.width && a.height && b.width && b.height
          ? solve(a, b, options).path
          : "";
      previousA = a;
      previousB = b;
      distance = options.distance;
      tension = options.tension;
    },
    paint() {
      if (disposed) return;
      if (path.getAttribute("d") !== d) path.setAttribute("d", d);
      if (tracking) pending.add(job);
    },
  };
  const refresh = () => {
    if (disposed) return;
    pending.add(job);
    loop.wake();
  };

  // A list scrolling next to a control cannot change its geometry.
  // Keep document scrolls and shadow trees conservative: DOM containment
  // alone does not describe the composed tree across a shadow boundary.
  const onScroll = (event: Event) => {
    const scroller = event.target;
    if (
      scroller instanceof Element &&
      !scroller.contains(first) &&
      !scroller.contains(second) &&
      !scroller.contains(svg) &&
      first.getRootNode() === document &&
      second.getRootNode() === document &&
      svg.getRootNode() === document
    )
      return;
    refresh();
  };

  const observer = new ResizeObserver(refresh);
  for (const node of [svg, first, second])
    observer.observe(node, { box: "border-box" });
  window.addEventListener("resize", refresh);
  window.addEventListener("scroll", onScroll, true);
  refresh();
  return {
    refresh,
    track(moving: boolean) {
      tracking = moving;
      refresh();
    },
    destroy() {
      disposed = true;
      pending.delete(job);
      if (!pending.size) loop.stop();
      observer.disconnect();
      window.removeEventListener("resize", refresh);
      window.removeEventListener("scroll", onScroll, true);
    },
  };
}

export { circleLayer } from "./tiles.js";

export { bindGroup } from "./group.js";
