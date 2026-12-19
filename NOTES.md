# Oozly research log

## References checked 19–20 December 2026

The supplied interaction screenshot informed the two-column layout, split controls, proximity effect and staged dock. The lab uses original paths and HTML controls. The following references were read in source or text form. No external screenshots or product artwork were reused.

- [Varun Vachhar, Metaballs](https://varun.ca/writing/metaballs/) explains Bézier handle placement for circular lobes. The circle example helped frame the tangent tests. Flat segments need additional handling.
- [Design.how engine](https://github.com/arla6ka/design.how/blob/main/vault/liquid-ui/skill/assets/template/engine.ts) and [field tracer](https://github.com/arla6ka/design.how/blob/main/vault/liquid-ui/skill/assets/template/marching-squares.ts) combine a sampled field into a contour. The code gives a contrasting way to support many objects. Oozly limits the analytical contour to a pair.
- [SVG 2 path commands](https://www.w3.org/TR/SVG2/paths.html) informed the circular arc flags and cubic output. [Curves and Surfaces](https://ciechanow.ski/curves-and-surfaces/) informed the decision to expose handles in Inspect. The handles explain construction, without establishing physical accuracy.
- [Teenage Engineering TX–6](https://teenage.engineering/products/tx-6) describes controls grouped by function. [Linear's redesign notes](https://linear.app/now/how-we-redesigned-the-linear-ui) discuss hierarchy and visual noise. We grouped tuning controls below one spacious stage and avoided copying hardware controls.
- [Disclosure pattern](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/) and [switch button example](https://www.w3.org/WAI/ARIA/apg/patterns/switch/examples/switch-button/) informed native buttons with expanded and checked states. The actions panel uses ordinary Tab order. [Sam Selikoff's dock tutorial](https://www.youtube.com/watch?v=JV5BlbRy_mg) describes distance-driven magnification in its chapter list. We chose tap-driven splitting to make the full interaction available on touch.
- [ResizeObserver](https://developer.mozilla.org/en-US/docs/Web/API/ResizeObserver) covers changes to box size. The adapter has explicit movement tracking because a translation can leave sizes unchanged.
- The lab bundles Geist and Geist Mono from Fontsource. The build copies the SIL Open Font License files from both packages alongside the fonts.

## Timing method

Playwright on Windows, headless desktop Chrome and WebKit, 1280 by 850 CSS pixels. The replay log measures callback intervals and time in the app's animation callback. It cannot isolate painting, battery use, touch latency, or physical display refresh. A paused scheduler means there are no further requested animation callbacks from that scheduler.

For one WebKit 27.2 background comparison, two plain 2.1-second samples had 1 and 8 frame gaps over 25 ms. The two dotted samples between them had 37 and 28. We kept the plain background. Rerun on the intended devices before setting a performance budget.

The optional benchmark runs two renderers sequentially with the same time-dependent circle positions. Each runs for three seconds and discards roughly 400 ms of warm-up. JS time includes path calculation or circle updates. A filter runs only inside the comparison. The methods paint different silhouettes and the blur version does less JS work. Neither the result nor the frame counter establishes a general speed advantage. For paint analysis use [browser performance recordings](https://developer.chrome.com/docs/devtools/performance/reference).

## Desktop benchmark, 20 December 2026

Two runs of `node tests/stress.mjs` on this computer. The second followed a change to treat each circle as one boundary during intersection tests and to emit fewer SVG commands. These are animation callback rates in headless Chrome 159 and WebKit 27.2. They include scheduler variability. They do not measure presented frames on a mobile display.

| 100 pairs | Oozly first run | Blur first run | Oozly second run | Blur second run |
| --- | ---: | ---: | ---: | ---: |
| Chrome | 60.0 | 50.4 | 60.0 | 55.1 |
| WebKit | 56.4 | 13.3 | 62.9 | 14.2 |

At ten pairs both ran near 60 callbacks per second. At 100 pairs, mean Oozly JavaScript and DOM update time went from 1.72 to 1.23 ms per callback in Chrome and 4.11 to 2.96 ms in WebKit. The corresponding second-run blur updates used 0.41 and 0.24 ms. The filter benchmark uses a separate filtered group per pair. A shared filter or a different filter area may change the comparison. The two methods draw different shapes. Confirm on real devices before making a public performance claim.

## Equal-circle optimization, 20 December 2026

The earlier Chrome screenshot supplied by the founder showed 4.31 ms of JavaScript and DOM updates per frame with 100 pairs at 59.9 callbacks per second. The second screenshot from the same phone and browser showed 1.17 ms per frame with grouping enabled, 59.9 callbacks per second and a 16.8 ms p95 interval, the same cadence and p95 as the original. The baseline before animation measured 59.8 callbacks per second. Blur measured 12.0 callbacks per second with a 108.5 ms p95 interval and 0.58 ms per frame of JavaScript. The two runs represent a 72.9% reduction in mean Oozly JS and DOM update time. Panel refresh mode and Battery Saver status were not verified. These are founder-reported results from one Camon 30 4G using Chrome.

The fast path uses the same four cubics and two circular arcs for a connected pair. It solves one quadrant and reflects the controls. Integer coordinates with a static inverse scale retain four decimal places. Grouping concatenates the same 100 independent silhouettes and writes one path attribute per frame. The benchmark still evaluates every trajectory on every frame. The blur comparison still has one filtered group per pair.

On desktop with the same viewport and 100 pairs, the previous build averaged 1.23 ms per frame in Chrome and 2.96 ms in WebKit. The symmetric renderer with independent paths measured 0.71 and 2.41 ms. With grouping enabled it measured 0.64 and 0.82 ms. These are individual runs. The new benchmark also counts browser callbacks for a second before starting the two timed runs.

Compared the previous and grouped output using 100 positions spanning overlap through separation at 900 by 600 pixels. Rasterization changed three pixels in Chrome and 3,509 in WebKit, of which two changed by at least ten grayscale levels in WebKit. The ungrouped fast path matched Chrome exactly and changed five pixels in WebKit. Geometric regression checks compare control points within 0.000101 SVG units across 4,509 samples.

The [Camon 30 specifications](https://www.tecno-mobile.com/iq-en/phones/tech-specs/techspecs/camon-30/) list a 120 Hz display. [Android refresh policy](https://source.android.com/docs/core/graphics/multiple-refresh-rate) describes the Battery Saver limit. [Animation callbacks](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame) depend on browser scheduling. The one-second browser baseline does not measure physical panel refresh. Checked 20 December 2026.
