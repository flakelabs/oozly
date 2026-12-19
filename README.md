# Oozly · Flake Labs

Oozly connects two rounded rectangles with an SVG outline. Try the split bar in Hairline mode and drag the orange button around a corner. Inspect shows the control handles and the distance between the midpoints of the two bridges. That span is a visual guide. It can differ from the narrowest part of the neck.

Oozly is an experimental library. There is no npm release yet. Build from source to try it.

## Run the lab

Use Node 26 and npm.

```sh
git clone https://github.com/flakelabs/oozly.git
cd oozly
npm ci
npm run build
npm run preview
```

Open the [playground](http://127.0.0.1:5174/) and scroll to [Interactions](http://127.0.0.1:5174/#interactions) for the second set of tests. Slow motion affects this grid only. The build writes a standalone site to `public/`. Rebuild after edits. You can also open its index file directly.

For a trusted local network, pass this computer's LAN IPv4 address to `node serve.mjs`. The server listens on loopback and that interface, limits requests to the local subnet and serves only the built assets. Anyone on that subnet can see the demo. Stop it with Ctrl+C when running in a terminal.

## Use a path

After a build, import the local files from `dist/`. Each box starts at its upper left. Give both shapes the same coordinate space.

```js
import { connect } from './dist/index.js'

const bar = { x: 0, y: 0, width: 240, height: 64, radius: 32 }
const button = { x: 258, y: 0, width: 64, height: 64, radius: 32 }
path.setAttribute('d', connect(bar, button, { distance: 42, tension: 0.6 }))
```

- Use `solve` to inspect the path, signed gap estimate, connection state and control points. A positive gap measures separation. Negative values indicate overlap and do not measure penetration depth. Radii clamp to half the shorter dimension.
- Use `pair()` once per animated pair. Call the returned function with the same arguments as `solve`. It joins below 75% of the break distance and returns a one-frame `snapped` flag when it separates. The defaults are design choices. Higher tension broadens the join.
- For movement, `step(state, target, seconds, spring)` updates a mutable object with `value` and `velocity`. It returns whether the spring is moving. A `scheduler(draw)` starts with `wake()` and keeps requesting frames while draw returns true. Call `stop()` on teardown.
- In React, import `OozlyPath` from `./dist/react/index.js` and place it inside an SVG. Supply `first`, `second`, optional `options` and ordinary SVG path props.
- With existing HTML, import `bind` from `./dist/dom.js` and call `bind(path, firstElement, secondElement, { radii: [32, 32] })`. Use a borderless, unscaled SVG without a viewBox or intermediate transforms. It observes resize and scroll. Call `refresh()` after a position change or bracket a CSS animation with `track(true)` and `track(false)`. Call `destroy()` when removing the elements.

## Repeated circles

For many moving pairs of equal-radius circles, create one renderer and pass it center coordinates each frame. The renderer writes integer SVG coordinates in units of 0.0001 px. Apply its transform once. Use an outer group for page placement and `vector-effect="non-scaling-stroke"` for a fixed-width hairline.

```js
import { circlePair } from './dist/index.js'

const circles = circlePair(10, { distance: 10 })
path.setAttribute('transform', circles.transform)
path.setAttribute('d', circles.path(18, 20, 41, 20))
```

If pairs share a fill and stay separate, concatenate their path strings before writing the attribute. Keep individual paths for different styles, independent targeting or overlapping outlines. The [100-pair benchmark](http://127.0.0.1:5174/#benchmark) supports either choice. Its browser baseline counts callbacks during a one-second warm-up without moving the circles. A browser can change cadence during the test.

## Limits

The engine supports two axis-aligned boxes with one circular corner radius each. It preserves lines and circular corners, then uses two tangent cubic segments per join. Handle lengths and the pinch are art directed. Extreme size differences, coincident edges and subpixel geometry remain research cases. The solver can fall back to independent outlines on ambiguous intersections.

The cursor and dock combine overlapping filled pairs. The Actions panel has its own narrow connector between the two flat edges. Their outlines would show internal seams. Multi-object perimeter tracing remains future work. Cutout clips generated line artwork. Copy SVG exports the surface alone. The action controls in the grid simulate releases and tool choices locally. No data leaves the page.

## Checks

- `npm test` runs TypeScript, the production build and regression tests.
- `npm run check` checks source formatting. There is no separate lint configuration.
- `npm run browser` requires installed Chrome and Playwright WebKit. Install the latter with `npx playwright install webkit`. Tests cover input, idle scheduling, responsive sizes, reduced motion, copy fallback, SVG decoding and DOM cleanup.
- `node tests/stress.mjs` runs the optional 10 and 100 pair benchmarks sequentially in Chrome and WebKit.
- `npm run profile` compares the plain stage with a dotted background on the same WebKit replay. Use `node tests/profile.mjs --chrome` for Chrome.

See [research and measurement notes](NOTES.md).

## License

[MIT](LICENSE). The lab uses Geist and Geist Mono under the SIL Open Font License. The build includes their license files alongside the fonts.
