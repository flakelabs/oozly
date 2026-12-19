import { test } from "node:test";
import assert from "node:assert/strict";
import { circleLayer } from "../dist/dom.js";
import { circlePair, connect, solve } from "../dist/index.js";

test("tile boundaries preserve whole pairs and release empty paths", () => {
  const children = new Set();
  let writes = 0;
  const root = {
    ownerDocument: {
      createElementNS() {
        return {
          setAttribute(k, v) {
            this[k] = v;
            writes++;
          },
          remove() {
            children.delete(this);
          },
        };
      },
    },
    append(el) {
      children.add(el);
    },
  };
  const pair = circlePair(10);
  const layer = circleLayer(root, 10);
  assert.throws(() => circleLayer(root, 10, { tileWidth: 0 }));
  const pairs = [
    [-1, 20, 30, 20],
    [0, 20, 27, 20],
    [799, 310, 822, 319],
    [800, 310, 865, 326],
  ];
  const draw = (points) => {
    for (const p of points) layer.add(...p);
    layer.flush();
  };
  draw(pairs);
  assert.equal(children.size, 3);
  assert.equal(
    [...children].map((el) => el.d).join(""),
    pairs.map((p) => pair.path(...p)).join(""),
  );
  const initial = writes;
  draw(pairs);
  assert.equal(writes, initial);
  draw([pairs[2]]);
  assert.equal(children.size, 1);
  assert.equal([...children][0].d, pair.path(...pairs[2]));
  draw([]);
  assert.equal(children.size, 0);
  draw(pairs);
  layer.destroy();
  assert.equal(children.size, 0);
  assert.throws(() => layer.add(...pairs[0]));
});

test("aligned pill joins preserve the four cubics of the general solver", () => {
  function curves(path) {
    return Array.from(path.matchAll(/C([^A-Z]+)/g), (m) =>
      m[1].split(" ").map(Number),
    ).sort((a, b) => a[5] - b[5] || a[4] - b[4]);
  }
  for (const width of [48, 130, 202.5])
    for (const w of [48, 96.25])
      for (let i = -23; i <= 25; i += 0.25) {
        const a = { x: 5, y: 25, width, height: 48, radius: 24 };
        const b = { ...a, x: 5 + width + i, width: w };
        const opt = { distance: 24 };
        const d = connect(a, b, opt),
          ref = solve(a, b, opt);
        assert.equal(d.split("M").length, ref.joined ? 2 : 3);
        if (!ref.joined) continue;
        const expected = curves(ref.path);
        const got = curves(d);
        assert.equal(got.length, 4);
        // Compare each cubic independent of the start of the perimeter.
        for (const curve of got) {
          assert(
            expected.some((other) =>
              curve.every((n, i) => Math.abs(n - other[i]) < 0.00011),
            ),
            d + " vs " + ref.path,
          );
        }
        if (width !== 48 || w !== 48) assert.equal(connect(b, a, opt), d);
      }
});
