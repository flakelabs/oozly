import { pair } from "./engine/motion.js";
import { scheduler } from "./engine/motion.js";
import type { Box, Options } from "./engine/geometry.js";

export type BindingOptions = Options & { radii: [number, number] };
// Use an unscaled SVG without a viewBox in the same coordinate system
// as the elements. Measure all three rectangles before changing the path.
export function bind(
  path: SVGPathElement,
  first: HTMLElement,
  second: HTMLElement,
  options: BindingOptions,
) {
  const svg = path.ownerSVGElement;
  if (!svg) throw Error("Mount the path inside an SVG first");
  const read = pair();
  let tracking = false,
    disposed = false;
  function draw() {
    if (disposed) return false;
    const origin = svg!.getBoundingClientRect(),
      a = first.getBoundingClientRect(),
      b = second.getBoundingClientRect();
    function box(r: DOMRect, radius: number): Box {
      return {
        x: r.left - origin.left,
        y: r.top - origin.top,
        width: r.width,
        height: r.height,
        radius,
      };
    }
    const d =
      a.width && a.height && b.width && b.height
        ? read(box(a, options.radii[0]), box(b, options.radii[1]), options).path
        : "";
    if (path.getAttribute("d") !== d) path.setAttribute("d", d);
    return tracking;
  }
  const loop = scheduler(draw);
  const refresh = () => {
    if (!disposed) loop.wake();
  };
  const observer = new ResizeObserver(refresh);
  for (const node of [svg, first, second])
    observer.observe(node, { box: "border-box" });
  window.addEventListener("resize", refresh);
  window.addEventListener("scroll", refresh, true);
  refresh();
  return {
    refresh,
    track(moving: boolean) {
      tracking = moving;
      refresh();
    },
    destroy() {
      disposed = true;
      loop.stop();
      observer.disconnect();
      window.removeEventListener("resize", refresh);
      window.removeEventListener("scroll", refresh, true);
    },
  };
}
