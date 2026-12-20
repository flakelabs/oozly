import { createElement as h } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";
import { bind, bindGroup } from "../src/dom.ts";
import { Liquid } from "liquid-gooey";
export { takeTime, takeCallbacks } from "./liquid-clock.js";

// The observer measures viewport rects. Mount in the actual preview box,
// outside the scaled SVG container, or the scale would be applied twice.
export function mount(host, count, cols, oozly, grouped = true) {
  const mixing = !cols;
  const translate = CSS.supports("translate", "1px");
  const group = oozly && !mixing && grouped;
  const width = mixing ? 352 : 80 * cols;
  const height = mixing ? 264 : 40 * cols;
  const diameter = mixing ? 48 : 20;
  const percent = (n, total) => (100 * n) / total + "%";
  const bindings = [];
  const options = { radii: [9999, 9999], distance: 1 };
  const children = [];
  const targets = [];
  const root = createRoot(host);
  function item(x, y) {
    const key = children.length;
    const style = {
      position: "absolute",
      left: percent(x, width),
      top: percent(y, height),
      width: percent(diameter, width),
      height: percent(diameter, height),
      borderRadius: 9999,
    };
    const target = h("div", {
      key,
      style,
      ref: (node) => {
        targets[key] = node;
      },
    });
    children.push(
      oozly
        ? target
        : h(Liquid.Item, { key, observe: true, radius: 9999 }, target),
    );
  }
  for (let i = 0; i < count; i++) {
    if (mixing) {
      item(5, i * 88 + 25);
      item(0, i * 88 + 25);
    } else {
      const x = (i % cols) * 80,
        y = Math.floor(i / cols) * 40 + 10;
      item(x + 8, y);
      item(x, y);
    }
  }
  // Keep the default 6px blur for a 48px circle, proportional at other sizes.
  let lastWidth = 0;
  function resize() {
    const w = host.clientWidth;
    if (!w || lastWidth === w) return;
    lastWidth = w;
    if (oozly) {
      options.distance = ((diameter / 2) * w) / width;
      if (!bindings.length) {
        flushSync(() =>
          root.render(
            h(
              "div",
              {
                style: { width: "100%", height: "100%", position: "relative" },
              },
              h(
                "svg",
                {
                  width: "100%",
                  height: "100%",
                  fill: "var(--ink)",
                  "data-oozly-svg": "",
                },
                group
                  ? null
                  : Array.from({ length: count }, (_, i) =>
                      h("path", { key: i }),
                    ),
              ),
              children,
            ),
          ),
        );
        if (group)
          bindings.push(bindGroup(host.querySelector("svg"), targets, options));
        else
          host
            .querySelectorAll("path")
            .forEach((path, i) =>
              bindings.push(
                bind(path, targets[i * 2], targets[i * 2 + 1], options),
              ),
            );
      }
      for (const binding of bindings) binding.refresh();
      return;
    }
    flushSync(() =>
      root.render(
        h(
          Liquid,
          {
            style: { width: "100%", height: "100%" },
            fill: "var(--ink)",
            blur: (6 * diameter * w) / (48 * width),
          },
          children,
        ),
      ),
    );
  }
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  let tracking = false;
  return {
    // During a timed replay the driver is queued ahead of the observer.
    // Stay subscribed so every input frame gets a matching geometry pass.
    track() {
      tracking = true;
      for (const binding of bindings) binding.track(true);
    },
    grid(i, cx) {
      const style = targets[2 * i + 1].style;
      const x = (cx - 10) * 5 + "%";
      if (translate) style.translate = x;
      else style.transform = "translateX(" + x + ")";
      if (!tracking && (!group || i === 0)) bindings[i]?.refresh();
    },
    mixer(i, w, x) {
      targets[2 * i].style.width = percent(w, width);
      targets[2 * i + 1].style.transform =
        "translateX(" + percent(x - 24, diameter) + ")";
      bindings[i]?.refresh();
    },
    destroy() {
      for (const binding of bindings) binding.destroy();
      observer.disconnect();
      root.unmount();
    },
  };
}

export { mountApp } from "./app.jsx";
