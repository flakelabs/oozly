import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MeltPath } from "@flakelabs/melt/react";
import { connect, recoil, rounded } from "@flakelabs/melt";
import test from "node:test";
import assert from "node:assert/strict";
const a = { x: 0, y: 0, width: 160, height: 50, radius: 25 };
test("React uses the same outline and preserves SVG properties", () => {
  const b = { ...a, x: 180 };
  const markup = renderToStaticMarkup(
    createElement(MeltPath, { first: a, second: b, stroke: "red" }),
  );
  assert(markup.includes(connect(a, b)));
  assert(markup.includes('stroke="red"'));
});
test("recoil leaves the opposite edge fixed and retracts to two outlines", () => {
  const b = { ...a, x: 210 };
  assert.equal(recoil(a, b, 0), rounded(a) + rounded(b));
  const path = recoil(a, b, 6);
  assert(path.includes(" 0 25"));
  assert(path.includes(" 370 25"));
  assert.equal(path.split("M").length, 3);
  assert(!/NaN|Infinity/.test(path));
});
