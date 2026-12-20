# Oozly

Oozly is an experiment in smooth liquid UI on mobile. It calculates the join between two moving shapes and updates a single SVG path. The animation loop stops when the shapes settle. Your controls stay in HTML.

**Performance so far** — Shared blur matched Oozly in a [100-pair phone test](#one-phone-test-with-100-moving-pairs) and had fewer late callbacks in the [mixer](NOTES.md#phone-mixer). We haven’t demonstrated a general smoothness advantage.

<picture>
  <source media="(prefers-reduced-motion: no-preference)" srcset="docs/split.svg">
  <img src="docs/still.svg" alt="The same toolbar and orange button joined in solid and outline styles. The thin border follows the whole shape with no line across the join.">
</picture>

Watch the outline where the button pulls away. Both versions use the same path at every step. The [preview generator](docs/artwork.mjs) samples Oozly’s geometry and recoil, then interpolates between poses.

The TypeScript core has no runtime dependencies. A minified build including springs and scheduling measures **4.88 kB gzipped**. Bundling all core exports and the optional Mercury module together measures **5.51 kB gzipped**. React is optional. Oozly is experimental and has no npm release yet.

## Performance

### One phone test with 100 moving pairs

Chrome on a Camon 30 4G (Helio G99), 20 December 2026. The browser baseline was 59.5 animation callbacks per second. All three runs used the same circle motion.

| Renderer | Callbacks/s | 95th percentile interval | Mean JS + SVG updates |
| --- | ---: | ---: | ---: |
| Oozly, one path | 59.9 | 16.8 ms | 1.19 ms |
| One blur across the grid | 59.9 | 16.8 ms | 0.77 ms |
| One blur per pair | 13.9 | 100.3 ms | 0.47 ms |

Oozly and shared blur kept pace with the browser. Shared blur used less JavaScript. The per-pair filters had the shortest JS time and the longest gaps between callbacks. The JS timer excludes painting and GPU work.

These numbers describe one run of the optimized equal-circle renderer. Rounded rectangles use a different solver. See [how the benchmark works](NOTES.md#timing-method) for test conditions and limits.

### Published effects on desktop

With 100 pairs of 48 px circles in desktop Chrome, Oozly, gooey-react and the Codrops filter recipe all reached a median of 60.0 callbacks per second with a 17.0 ms p95 interval. Both filters used less JavaScript. [Reproduce the comparison](NOTES.md#published-filter-comparison).

## Shapes and filters

Oozly supports rounded rectangles, pills and circles. Set the distance where the shapes separate and use a smaller gap to bring them back together. The resulting SVG path can carry a continuous border or clip content.

A shared SVG blur and color matrix can blend many shapes together. The filter produces a rendered effect without giving you the perimeter coordinates. Either approach can keep text sharp by leaving it outside the effect.

## Run the lab

Use Node 26 and npm.

```sh
git clone https://github.com/flakelabs/oozly.git
cd oozly
npm ci
npm run build
npm run preview
```

In the [playground](http://127.0.0.1:5174/), choose **Hairline** and drag the orange button around a corner. **Inspect** shows the control handles and the span between the two curve midpoints. The narrowest part of the join can be elsewhere.

Try the menu, switches and dock in [Examples](http://127.0.0.1:5174/#interactions). Slow motion affects this grid only. Copy HTML gives you a standalone page with the selected example and shared interaction code. Open [Frame timing](http://127.0.0.1:5174/#benchmark) to compare Oozly, Liquid Gooey, gooey-react, a shared blur and one blur per pair. Select a renderer after the run to compare the same frame.

### Benchmark scenes

- [Project tracker](http://127.0.0.1:5174/#app) starts with 800 simulated issues. Create an issue, search, reply or swipe left to close one. Tap avatars to select several. Only the view indicator and bulk toolbar use liquid effects. **Run app** replays the same nine seconds with Oozly DOM, Liquid Gooey and Plain. Plain includes the rest of the app. You can also include gooey-react and local SVG blur. [Workload and limits](NOTES.md#project-inbox-benchmark).
- [Rapid](http://127.0.0.1:5174/#rapid) switches project views 30 times during a six-second replay.
- [Scale](http://127.0.0.1:5174/#benchmark) animates 10 to 900 pairs for three seconds per renderer. [Sustained](http://127.0.0.1:5174/#sustained) extends each run to 30 seconds.
- [Idle](http://127.0.0.1:5174/#idle) holds the tracker still and counts instrumented effect callbacks after warm-up. It cannot measure power use.

Select one, three or five runs per renderer. The first order is shuffled and each subsequent round rotates it. Download the JSON to inspect the individual runs and frame intervals. Results stay on your device.

For stutters, read **1% low** and **Worst** together. The first summarizes the slowest 1% of callback gaps in FPS. The second shows the longest pause in milliseconds. **Min** and **Max** are single-interval rates. [How the benchmark calculates FPS](NOTES.md#timing-method).

The [legacy mixer](http://127.0.0.1:5174/#mixer) remains available for reproducing earlier tests.

### Self-hosting

Run `npm start` after `npm ci` to build and serve locally. For a static deployment, run `npm ci && npm run build` and publish the contents of `public/` together. Keep the trailing slash when serving under a subdirectory. The app uses relative asset URLs and hash navigation. It needs no server-side routing or external font service. Rebuild after edits.

For a trusted local network, pass this computer's LAN IPv4 address to `node serve.mjs`. The server listens on loopback and that interface, limits requests to the local subnet and serves only the built assets. Anyone on that subnet can see the demo. Stop it with Ctrl+C when running in a terminal.

### Compare with Liquid Gooey

Open the [two-renderer mixer](http://127.0.0.1:5174/#liquid) and press **Compare**. Then try the [100-pair grid with HTML tracking](http://127.0.0.1:5174/#tracked). Keep the tab visible. Choose three runs to alternate the starting renderer.

- With **Track HTML for both** on, Oozly DOM and Liquid Gooey each measure the same moving HTML boxes.
- With it off, Oozly gets the positions directly and can combine nearby pairs. Liquid Gooey still measures the elements. Use this comparison if your app already knows where everything is.

With HTML tracking enabled for both libraries, Oozly DOM sustained a higher callback rate in [two grid runs on one Android phone](NOTES.md#both-libraries-tracking-html). Both reached 59.9 callbacks per second in the three-fader mixer. [Read the method and limitations](NOTES.md#liquid-gooey).

## Use a path

After building, import the local module in your app. Give both shapes the same coordinate space. Each box starts at its upper left.

```html
<svg viewBox="-2 -2 326 68" aria-hidden="true">
  <path id="join" fill="none" stroke="currentColor" />
</svg>
```

```js
import { connect } from './dist/index.js'

const path = document.querySelector("#join")
const bar = { x: 0, y: 0, width: 240, height: 64, radius: 32 }
const button = { x: 258, y: 0, width: 64, height: 64, radius: 32 }
path.setAttribute('d', connect(bar, button, { distance: 42, tension: 0.6 }))
```

- Use `solve` to inspect the path, signed gap estimate, connection state and control points. A positive gap measures separation. Negative values indicate overlap and do not measure penetration depth. Radii clamp to half the shorter dimension.
- Use `pair()` once per animated pair. Call the returned function with the same arguments as `solve`. By default it joins below 75% of the break distance and returns a one-frame `snapped` flag when it separates. Pass a fraction in (0, 1] to pair to adjust the rejoin threshold. Higher tension broadens the join.
- For movement, `step(state, target, seconds, spring)` updates a mutable object with `value` and `velocity`. It returns whether the spring is moving. A `scheduler(draw)` starts with `wake()` and keeps requesting frames while draw returns true. Call `stop()` on teardown.
- In React, import `OozlyPath` from `./dist/react/index.js` and place it inside an SVG. Supply `first`, `second`, optional `options` and ordinary SVG path props.
- With existing HTML, import `bind` from `./dist/dom.js` and call `bind(path, firstElement, secondElement, { radii: [32, 32] })`. Use a borderless, unscaled SVG without a viewBox or intermediate transforms. It observes resize, page scroll and scrolls inside containers that hold the targets or the SVG. For motion driven by a separate scrolling panel, call `refresh()` when that panel scrolls. Active bindings share one animation callback and read all positions before writing any paths. When everything scrolls together, the adapter reuses the previous geometry. Call `refresh()` after a position change or bracket a CSS animation with `track(true)` and `track(false)`. Call `destroy()` when removing the elements.

## Mercury motion

Try [Mercury in the lab](http://127.0.0.1:5174/#mercury). On Split bar or Cards, pull slowly until the neck starts to thin. Hold still to let it break, or reverse the pull to let it recover. The two edges recoil where the bridge broke. Crisp remains the default.

For this behavior, create one `liquidPair()` per pair from `./dist/liquid.js`. Call it with `(a, b, elapsedSeconds, options)` on each movement. Start with zero elapsed time. Keep requesting frames while the result's `active` flag is true, even if the pointer stops. Use `path` for the outline and `snapped` for a one-frame break signal.

Here `distance` sets where thinning starts. A fast pull breaks the bridge by 1.55 times that distance. It can rejoin below 75%. Set `adhesion` in (0, 1] for the rejoin threshold and `rebound` from 0 to 1 for the recoil strength. Pass `reducedMotion: true` for immediate transitions. The timings are tuned for controls and the [physics notes](NOTES.md#mercury-motion) explain their limits. The lab benchmarks still measure their original renderers.

## Grouped HTML tracking

Try the [900-pair comparison](http://127.0.0.1:5174/#900) on the device you care about. Both modes move the same 900 elements and measure all 1,800 HTML boxes each frame for 30 seconds per renderer. **Individual** uses one binding and path per pair. **Grouped** shares a measurement pass and writes at most two paths. Turn off the comparison checkbox to compare against Liquid Gooey instead.

Use this API for a shared fill behind separate, fully rounded buttons or pills. Supply the elements in pair order. Keep the SVG unscaled, without a viewBox, in the same coordinate system as the controls.

```js
import { bindGroup } from './dist/dom.js'

const layer = bindGroup(svg, [a, b, c, d], { distance: 24 })
layer.track(true)  // while controls are moving
layer.track(false) // take a final measurement and sleep
layer.destroy()    // on teardown
```

Call `refresh()` for a one-off move. Equal circles use the symmetric solver. Unequal circles and pills use the general solver. Each pair has its own merge and break state. Use individual bindings for independent styles or overlapping outlines. This API assumes the maximum corner radius on every element.

## Repeated circles

For many moving pairs of equal-radius circles, create one renderer and pass it center coordinates each frame. The renderer writes integer SVG coordinates in units of 0.0001 px. Apply its transform once. Use an outer group for page placement and `vector-effect="non-scaling-stroke"` for a fixed-width hairline.

```js
import { circlePair } from './dist/index.js'

const circles = circlePair(10, { distance: 10 })
path.setAttribute('transform', circles.transform)
path.setAttribute('d', circles.path(18, 20, 41, 20))
```

If pairs share a fill and stay separate, concatenate their path strings before writing the attribute. Keep individual paths for different styles, independent targeting or overlapping outlines. The [100-pair benchmark](http://127.0.0.1:5174/#benchmark) supports either choice. For a large surface, group nearby pairs. A single path across the entire surface can be costly to repaint.

```js
import { circleLayer } from './dist/dom.js'

const layer = circleLayer(document.querySelector('svg'), 24, { distance: 24 })

function drawFrame(pairs) {
  for (const { x, y, bx, by } of pairs) layer.add(x, y, bx, by)
  layer.flush()
}
```

Submit every pair on each frame. The first center chooses a tile. Each tile uses one SVG path, and a pair can cross tile boundaries. The default tile is 800 × 400 SVG units. Adjust `tileWidth` and `tileHeight` for your layout. Call `layer.destroy()` on teardown. [See test conditions](NOTES.md#large-grids).

## Limits

The engine supports two axis-aligned boxes with one circular corner radius each. It preserves lines and circular corners, then uses two cubic segments per side of the join. Handle lengths and the pinch are art directed. Extreme size differences, coincident edges and subpixel geometry remain research cases. The solver can fall back to independent outlines on ambiguous intersections.

The cursor and dock combine overlapping filled pairs. The Actions panel has its own narrow connector between the two flat edges. Their outlines would show internal seams. Multi-object perimeter tracing remains future work. Cutout clips generated line artwork. Copy SVG exports the surface alone. The dock simulates tool selection. The share controls copy or open the public repository link.

## Checks

- `npm test` runs TypeScript, the production build and regression tests. It also checks the generated previews. Run `npm run artwork` to refresh them.
- `npm run check` checks source formatting. There is no separate lint configuration.
- `npm run browser` requires installed Chrome and Playwright WebKit. Install the latter with `npx playwright install webkit`. Tests cover input, idle scheduling, responsive sizes, reduced motion, copy fallback, SVG decoding and DOM cleanup.
- `node tests/bindings.mjs 1ec7b30` compares the [batched DOM adapter](NOTES.md#dom-binding-replay) with the previous implementation.
- `node tests/stress.mjs` runs the optional 10 and 100 pair benchmarks sequentially in Chrome and WebKit.
- `npm run profile` compares the plain stage with a dotted background on the same WebKit replay. Use `node tests/profile.mjs --chrome` for Chrome.

See [research and measurement notes](NOTES.md).

## License

[MIT](LICENSE). The optional benchmark bundle includes [Liquid Gooey 0.2.2](https://www.npmjs.com/package/liquid-gooey/v/0.2.2), React, React DOM and Scheduler under the MIT license. Scale and the legacy mixer use the default filter from [gooey-react 1.1.0](vendor/gooey-react/LICENSE) rendered at build time. App uses its React component with the weak preset. The lab uses Geist and Geist Mono under the SIL Open Font License. The build includes their license files alongside the fonts.
