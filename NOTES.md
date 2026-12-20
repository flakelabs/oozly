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

- [Creative Gooey Effects](https://tympanus.net/codrops/2015/03/10/creative-gooey-effects/) and [CSS Blob Recipes](https://o-rex.com/css-blob-recipes/) describe grouping shapes for a single blur and contrast operation. We included that approach because a separate filter per pair proved expensive on one phone. The examples don’t predict timing on other devices. See MDN on [Gaussian blur](https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Element/feGaussianBlur) and [color matrices](https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Element/feColorMatrix) for the two filter stages.
- The [react-spring](https://github.com/pmndrs/react-spring) and [gooey-react](https://github.com/luukdv/gooey-react) READMEs link to examples. We chose a small inline comparison so the outline is visible before setup. It samples the solver at selected positions and shows a static version with [reduced motion](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion). It illustrates geometry only.

## Public lab design

Checked 20 December 2026 from first-party page text. [Motion examples](https://motion.dev/examples) puts individual interactions near their code. Four examples fit here without a filter system. [Speedometer](https://www.browserbench.org/Speedometer3.1/about.html) describes replaying user actions in web applications. We use a fixed project workflow to keep work comparable. Oozly times callback intervals, so its scores cannot be compared with Speedometer. The [TX–6 control description](https://teenage.engineering/products/tx-6) informed the compact tuning panel. [Linear’s redesign notes](https://linear.app/now/how-we-redesigned-the-linear-ui) informed the quieter project toolbar. The tracker is a simulated local dataset with original controls. No product graphics were reused.

## Mercury motion

Sources checked 20 December 2026. These are motion cues for a two-dimensional outline. The effect does not conserve volume or predict a particular fluid.

- [A stretching liquid bridge with a receding contact line](https://www.cambridge.org/core/journals/journal-of-fluid-mechanics/article/abs/motion-stability-and-breakup-of-a-stretching-liquid-bridge-with-a-receding-contact-line/F3BEA41659C5243A7D4C9EE633FC946A), abstract. The authors describe an initial gradual stretch followed by rapid pinch-off as the bridge loses stability. In the lab, crossing Reach starts a timer. Letting that timer continue under a still pointer and allowing a reversal to interrupt it are interaction choices.
- [Plethora of transitions during breakup of liquid filaments](https://www.damtp.cam.ac.uk/user/hinch/publications/PNAS-2015.pdf), equation 1 and discussion of transitions. In the inertial regime, minimum neck radius scales with the remaining time to the power of two-thirds. Other regimes follow different laws. We feed a cube root into a curve that closes quadratically. The result only approximates the trend because the attachment points also move.
- [Droplet oscillation dynamics](https://link.springer.com/article/10.1007/s00348-024-03926-6), free-drop oscillation frequency. At fixed density and surface tension, the characteristic time scales with radius to the power of 1.5. We use half the smaller control's short side as a proxy for radius. At 32 CSS pixels the pinch takes 75 ms and the recoil ends after 260 ms. We limit the time multiplier to 0.6–1.6 so small controls stay legible and large cards settle promptly.
- [Mercury drop experiment](https://sovietrxiv.org/items/ru-197001.06320), figure 1 and accompanying observations. A flattened mercury drop in hydrochloric acid oscillated as it rounded out during brief weightlessness. We borrowed the fading oscillation and confined it to the edges that tore. The experiment supplies no UI timing values.

## Timing method

The lab samples browser callbacks for one second. Each renderer then runs for three seconds in Scale, four in the legacy mixer, five in Idle, six in Rapid, nine in App or 30 in Sustained. The measurements exclude the first 400 ms of each run. The first order is shuffled. Further rounds within a comparison rotate it by one place. All renderers use the same time-dependent targets. Slower renderers sample fewer positions.

The tables pool all recorded intervals for each renderer. JS time is weighted by interval count. The graph shows peak gaps in successive groups of intervals, with the same vertical scale across renderers. The horizontal axis follows sample order, so rows can represent different interval counts. The JSON export retains each run and all its measured gaps. If a run with at least 20 intervals averages over 120% of the initial baseline, the lab suggests repeating the test. This is a diagnostic heuristic. It cannot identify what changed. The fixed 25 ms threshold can flag even a steady browser cadence below 40 callbacks per second.

Rapid issues 30 view switches 160 ms apart, including interruptions to the previous transition. Idle keeps the app still and counts calls to instrumented requestAnimationFrame callbacks from the comparison bundle. This excludes the driver's own animation loop and cannot detect timer polling, painting or device power use.

The grid uses radius-10 circles and a break distance of 10 SVG units. The original 100-pair grid used a single path. The current grid can group nearby pairs in 800 × 400 tiles. Direct Oozly, gooey-react and the two custom blur renderers use a 2.4× logical grid scaled to the preview so the 12 px gooey-react filter has enough coverage. Earlier measurements predate this change. Both custom blur runs use standard deviation 4, an alpha multiplier of 20 and offset −8. The mixer switches to 48 px rounded controls with standard deviation 9.6 for those two runs. The gooey-react wrapper uses its own defaults in both scenes. The exact silhouettes and separation points differ.

The [FPS calculation](lab/timing.js) uses positive, finite gaps between consecutive animation callbacks. All FPS columns use the same sample after warmup. **Avg** divides 1,000 by the mean gap in milliseconds. **Min** and **Max** divide 1,000 by the single longest and shortest gaps respectively. **Worst** gives the duration of that longest gap in milliseconds. A brief spike in Max can reflect callback timing without the screen ever sustaining that rate.

**1% low** divides 1,000 by the mean duration of the slowest 1% of gaps, rounding the number of samples up. With 200 gaps and two long pauses of 40 and 80 ms, the low is 16.7 FPS and Min is 12.5 FPS. With at most 100 gaps the low uses one gap, so it equals Min. The results show the number of gaps used, or a range if it differs across renderers. Repeat short runs before drawing conclusions from one pause.

The p95 value is the interval that 95% of measured callbacks met or beat. The lab hides p95 below 20 gaps, where it would equal the maximum. It withholds all numbers for a renderer below five gaps. **Slow** counts the percentage of gaps over 25 ms for every renderer. This fixed threshold highlights long gaps but can miss smaller delays on faster displays. Earlier runs labeled **Late** used 1.5 times the middle baseline interval (the upper middle for even counts). Neither measure counts physical frames dropped by a display. JS measures mean time spent updating the scene, including SVG attribute writes and the animation callbacks for [HTML tracking](#liquid-gooey). It excludes subsequent painting and GPU work. Use a [browser performance recording](https://developer.chrome.com/docs/devtools/performance/reference) to investigate rendering costs.

### Three renderers, 20 December 2026

The [phone results](README.md#one-phone-test-with-100-moving-pairs) come from a screenshot supplied by the founder. Chrome on a Camon 30 4G with grouping enabled reported a baseline of 59.5 callbacks per second. Oozly and shared blur both reached 59.9, while separate filters reached 13.9. This single run doesn’t measure actual display refresh, battery use or touch latency. We haven’t verified the result on mobile Safari.

### Earlier desktop setup

Playwright on Windows, headless desktop Chrome and WebKit, 1280 by 850 CSS pixels. The replay log measures callback intervals and time in the app's animation callback. It cannot isolate painting, battery use, touch latency, or physical display refresh. A paused scheduler means there are no further requested animation callbacks from that scheduler.

For one WebKit 27.2 background comparison, two plain 2.1-second samples had 1 and 8 frame gaps over 25 ms. The two dotted samples between them had 37 and 28. We kept the plain background. Rerun on the intended devices before setting a performance budget.

The older two-renderer tests below used one filter per pair.

## Desktop benchmark, 20 December 2026

Two runs of `node tests/stress.mjs` on this computer. The second followed a change to treat each circle as one boundary during intersection tests and to emit fewer SVG commands. These are animation callback rates in headless Chrome 159 and WebKit 27.2. They include scheduler variability. They do not measure presented frames on a mobile display.

| 100 pairs | Oozly first run | Blur first run | Oozly second run | Blur second run |
| --- | ---: | ---: | ---: | ---: |
| Chrome | 60.0 | 50.4 | 60.0 | 55.1 |
| WebKit | 56.4 | 13.3 | 62.9 | 14.2 |

At ten pairs both ran near 60 callbacks per second. At 100 pairs, mean Oozly JavaScript and DOM update time went from 1.72 to 1.23 ms per callback in Chrome and 4.11 to 2.96 ms in WebKit. The corresponding second-run blur updates used 0.41 and 0.24 ms. The filter benchmark uses a separate filtered group per pair. A shared filter or a different filter area may change the comparison. The two methods draw different shapes. Confirm on real devices before making a public performance claim.

## Equal-circle optimization, 20 December 2026

The earlier Chrome screenshot supplied by the founder showed 4.31 ms of JavaScript and DOM updates per frame with 100 pairs at 59.9 callbacks per second. The second screenshot from the same phone and browser showed 1.17 ms per frame with grouping enabled, 59.9 callbacks per second and a 16.8 ms p95 interval, the same cadence and p95 as the original. The baseline before animation measured 59.8 callbacks per second. Blur measured 12.0 callbacks per second with a 108.5 ms p95 interval and 0.58 ms per frame of JavaScript. The two runs represent a 72.9% reduction in mean Oozly JS and DOM update time. Panel refresh mode and Battery Saver status were not verified. These are founder-reported results from one Camon 30 4G using Chrome.

The fast path uses the same four cubics and two circular arcs for a connected pair. It solves one quadrant and reflects the controls. Integer coordinates with a static inverse scale retain four decimal places. Grouping concatenates the same 100 independent silhouettes and writes one path attribute per frame. The benchmark still evaluates every trajectory on every frame. That blur comparison had one filtered group per pair.

On desktop with the same viewport and 100 pairs, the previous build averaged 1.23 ms per frame in Chrome and 2.96 ms in WebKit. The symmetric renderer with independent paths measured 0.71 and 2.41 ms. With grouping enabled it measured 0.64 and 0.82 ms. These are individual runs. That version also counted browser callbacks for a second before starting the two timed runs.

Compared the previous and grouped output using 100 positions spanning overlap through separation at 900 by 600 pixels. Rasterization changed three pixels in Chrome and 3,509 in WebKit, of which two changed by at least ten grayscale levels in WebKit. The ungrouped fast path matched Chrome exactly and changed five pixels in WebKit. Geometric regression checks compare control points within 0.000101 SVG units across 4,509 samples.

The [Camon 30 specifications](https://www.tecno-mobile.com/iq-en/phones/tech-specs/techspecs/camon-30/) list a 120 Hz display. [Android refresh policy](https://source.android.com/docs/core/graphics/multiple-refresh-rate) describes the Battery Saver limit. [Animation callbacks](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame) depend on browser scheduling. The one-second browser baseline does not measure physical panel refresh. Checked 20 December 2026.

## Grouped HTML measurements

The [900-pair comparison](http://127.0.0.1:5174/#900) uses the same motion, timing and DOM reads on both sides. Each pair contributes two HTML boxes. The grouped renderer retains separate adhesion state and combines equal-circle contours into one SVG path, with a second path for other sizes. No position comes from the motion formula in either solver. The grid driver writes CSS translations, then each observer reads the actual layout.

Earlier tracked grid runs could wake the observer only every other callback because the next animation tick was queued before the current observer fired. The timed grid now keeps the observer subscribed continuously. Historical callback rates do not establish how often the contours updated. The [group test](tests/group.mjs) checks per-frame measurements and compares geometry with individual solvers.

A headless desktop Chrome run on 20 December 2026 used a 360 × 800 mobile viewport at device scale 2. The baseline was 60.0 callbacks per second. Individual ran first at 29.3 FPS with 22.37 ms of JS, then Grouped at 41.2 FPS with 15.92 ms. The 1% lows were 13.5 and 20.0 FPS respectively. Each run recorded one observer callback per measured interval. This is a single local run with a mobile viewport. Physical phone performance remains unverified for this change.

## DOM binding replay

On 20 December 2026, `node tests/bindings.mjs 1ec7b30` replayed 80 pairs of absolutely positioned buttons sharing one SVG in a 1024 × 640 desktop viewport. Each pair had a 52 × 28 pill and a 28 × 28 button. One moved horizontally each frame. That run used the same geometry code with both adapters to isolate the DOM adapter change. The current replay script loads each revision’s geometry as well as its adapter. It differs from the lab’s equal-circle test and does not compare filters.

Each browser ran the older, batched, batched and older adapters in that order. Each run counted 90 intervals after 15 warm-up frames. The script times Oozly’s callbacks including DOM measurements, path writes and any synchronous layout. Instrumentation adds overhead. It checks that the final paths match.

| Headless browser on Windows | Mean ms per frame, older | Mean ms per frame, batched | p95 interval ms, older | p95 interval ms, batched |
| --- | ---: | ---: | ---: | ---: |
| Chrome 159 | 6.37, 6.47 | 3.03, 3.25 | 17.1, 17.0 | 17.1, 16.8 |
| WebKit 27.2 | 36.23, 35.99 | 11.80, 5.56 | 75, 70 | 195, 65 |

The adapter went from 80 callbacks and 240 rectangle reads per frame to one callback and 161 reads. Both versions still wrote all 80 moving paths. Chrome showed lower update cost at similar frame timing. WebKit showed fewer gaps over 25 ms but a worse p95 in one run. These results do not establish a consistent improvement in frame pacing.

## Published filter comparison

Checked 20 December 2026. The [comparison script](tests/competitors.mjs) renders the default wrapper from [gooey-react 1.1.0](https://www.npmjs.com/package/gooey-react/v/1.1.0) once with React server rendering. It also recreates the filter in [Creative Gooey Effects](https://tympanus.net/codrops/2015/03/10/creative-gooey-effects/) by Lucas Bebber, including the final composite. Each filter covers the whole grid. Oozly uses one grouped path. All three update SVG attributes directly, with no React work in the timed loop. The timings apply only to this scene.

The lab and desktop script use the distributed CommonJS file from [gooey-react 1.1.0](vendor/gooey-react/index.cjs) with its [MIT license](vendor/gooey-react/LICENSE). The lab builds the default wrapper once using React server rendering. To repeat the original three-renderer test use revision d999dd5 with its setup instructions. The current script also runs the tiled renderer.\n
The scene uses 100 moving pairs of 48 px circles in a 1600 × 800 viewport. In a denser trial, some filtered shapes joined neighboring pairs. We increased the spacing for all three methods and checked the rendered shapes. The contours and break distances still differ. Each renderer runs for three seconds with the first 400 ms excluded. The starting renderer rotates each round. The script logs intervals over 25 ms as a diagnostic for this roughly 60 Hz run.

Headless desktop Chrome 159.0.8154.59 on Windows. The table gives the median of three runs per method. The last column counts all measured intervals across the three runs.

| Method | Callbacks/s | p95 interval | Mean JS + SVG updates | Gaps over 25 ms |
| --- | ---: | ---: | ---: | ---: |
| Oozly | 60.0 | 17.0 ms | 0.71 ms | 0 of 470 |
| gooey-react | 60.0 | 17.0 ms | 0.47 ms | 1 of 469 |
| Codrops recipe | 60.0 | 17.0 ms | 0.50 ms | 0 of 471 |

These results show a tie in typical callback timing. One isolated late gap is too little evidence to rank smoothness. Both filters used less JS time. The timer excludes later painting and GPU work. The phone test used different filters and smaller shapes.

## Phone mixer

On 20 December 2026 the founder tested three faders and a simulated waveform on the same Android phone. One Chrome screenshot showed a 59.8 baseline and a late threshold of 25.1 ms. All four p95 intervals were 16.8 ms. Oozly recorded 2.3% late intervals, gooey-react 1.4% and both custom blur configurations 0%. Oozly took 0.61 ms per update and gooey-react 0.35 ms. This single run gives no evidence of a smoothness advantage for Oozly. The exact build on the phone was not recorded.

The mixer uses native ranges. Playback and the benchmark replay four seconds of level automation. There is no audio processing. The [TX–6 channel descriptions](https://teenage.engineering/products/tx-6) and [Logic Pro for iPad mixing view description](https://www.apple.com/logic-pro-for-ipad/) informed the repeated channel controls and shared transport. The [Linear redesign notes](https://linear.app/now/how-we-redesigned-the-linear-ui) informed the separation of controls and measurements. These were text references checked on 20 December 2026. The waveform and interaction are original simulations.

## Large grids

Run `node tests/competitors.mjs 30 1 4` for a 30 × 30 grid at device scale 1 over four rounds. The script increases viewport area with the count to keep each circle 48 px across. The on-page grid instead fits every count in the same preview. The results answer different questions.

On 20 December 2026 headless Windows Chrome 159 rendered 900 pairs at 4800 × 2400. Median callbacks per second across four rotated runs were 59.8 for Oozly grouped in 36 tiles, 51.0 for one Oozly path, 59.6 for gooey-react and 42.6 for the Codrops filter. The tiled version used more JS than one path (6.17 vs 4.82 ms). Its first run fell to 39.5 callbacks per second with 54 intervals over 25 ms. The following three runs had one such interval in total. gooey-react had five across all four runs. At 400 pairs the medians were all close to 60.

These measurements support offering tiles for large surfaces. They do not show a reliable advantage over gooey-react or predict how a small interface will perform on a phone.

## Project inbox benchmark

Open [App](http://127.0.0.1:5174/#app). Tap an issue to open the discussion. Swipe left to complete it or tap avatars to select issues and use the floating toolbar. **Run app** resets the inbox and repeats a nine-second sequence with each renderer. The default comparison takes about 28 seconds including the initial browser sample. The two optional filters bring that to 46 seconds. Stop cancels the replay. Changing the renderer or starting a run resets manual changes.

### What the app does

The [inbox](lab/app.jsx) uses production React. The [fixture](lab/catalog.js) builds 800 synthetic issues from repeated topics across five projects, with comments and illustrated avatars. The first page renders up to 64 rows. Searching, priority sorting and bulk updates run on the underlying collection. Opening an issue keeps the list mounted behind the thread. All replies and assignments stay in memory.

The driver switches to Mine, sorts by priority, scrolls, searches for “search”, opens a matching issue, changes its assignment and posts a local reply. It returns to the list, swipes an issue to Done, undoes the change and completes three selected issues together. The replay uses the same state changes as the live controls. It schedules actions by elapsed time, so slower browsers may combine updates in one frame. The baseline load comes from processing the data, React updates, DOM layout, scrolling and rendering.

### What to compare

**Plain** keeps the React updates, shapes, conversations and list. It paints two ordinary rounded HTML elements in each control. Compare it with the other rows to see how much of the frame budget the app already uses. Each group has its own pair of shapes behind the labels and hit targets. Only the active view indicator and the toolbar for selected issues use the effect. The other controls are ordinary HTML. Earlier inbox measurements used more animated controls and are not directly comparable.

- **Oozly DOM** binds one SVG path to each pair. **Liquid Gooey** observes the same targets in a local group, with blur set to one sixth of the control height.
- The optional **gooey-react** run uses its [weak preset](vendor/gooey-react/index.cjs) with an 8 px blur to retain smaller controls. **Local blur** applies a custom SVG filter per control with the same blur radius as Liquid Gooey and an alpha multiplier of 20 with offset −8. The shapes and separation points can differ.
- The [browser test](tests/app.mjs) checks scroll position, query, replies, issue titles and counts, selection and shape transforms at nine checkpoints for all five renderers. Run `node tests/app.mjs http://127.0.0.1:5174/ --full` to time all five in Chrome.

Read the [timing method](#timing-method) before comparing devices. The reported JavaScript time includes the synchronous React render and measured library callbacks. It does not capture every asynchronous task, GPU work or final display timing. This local test excludes network responses and physical input latency. Select multiple rounds to rotate order and check variation before attributing a difference to the effect.

### Inbox replay check, 20 December 2026

The first profile showed long gaps during view switches and search, including updates with no geometry reads. The inbox now reuses the current page’s row elements across filters and lets the browser defer rendering offscreen rows. These changes apply to **every renderer**. The list still has 64 rows on a full page. Completing or restoring an issue keeps the unaffected issues in their existing elements. The DOM adapter also ignores a scroll inside an unrelated panel when the bound elements live in the document.

I compared the previous build (`b27edc3`) with the update using the nine-second Oozly DOM replay in headless desktop Chrome 159 on Windows, with a 360 × 780 mobile viewport and 2× CPU throttling. For this diagnostic, a local driver mounted the timed inbox directly, recorded each draw’s elapsed time and counted bounding rectangle reads. It excluded draws starting before 400 ms. The driver counted callback gaps including the interval after each draw. Runs used the same production build settings, dataset and actions.

| Run order | Build | Avg FPS | 1% low FPS | Worst gap | Rectangle reads |
| --- | --- | ---: | ---: | ---: | ---: |
| 1 | Previous | 47.2 | 5.5 | 200.1 ms | 1,341 |
| 2 | Updated | 55.8 | 13.0 | 99.9 ms | 879 |
| 3 | Updated | 56.2 | 12.5 | 100.0 ms | 903 |
| 4 | Previous | 52.2 | 7.1 | 150.0 ms | 1,449 |

Each 1% low used five gaps. The updated runs still had noticeable pauses. These four runs compare the combined changes to one scene. They cannot isolate the engine’s contribution, predict a phone’s results or establish a lead over another renderer.

### References checked 20 December 2026

[Linear’s Inbox documentation](https://linear.app/docs/inbox) describes switching views, searching updates and acting on an issue inside the inbox. That text reference informed the choice to preserve list context while reviewing a thread. The interface, artwork and sample data were created for this lab. The [Speedometer 3 methodology](https://browserbench.org/Speedometer3.1/about.html) informed the choice to replay app interactions and document the limits of synthetic input. This lab has its own timing method and produces no Speedometer score.

## Liquid Gooey

On 20 December 2026 the founder shared two Chrome runs from a Tecno Camon 30 4G (Helio G99). The 100-pair grid kept up with the browser in Oozly and slowed down in Liquid Gooey. Both kept up with the mixer. These runs used direct Oozly positions and Liquid Gooey’s observed HTML elements. The exact build was not recorded.

| Scene | Renderer | Callbacks/s | p95 gap | Mean JS | Late gaps |
| --- | --- | ---: | ---: | ---: | ---: |
| Grid, 100 pairs | Oozly, grouped | 59.9 | 16.8 ms | 1.22 ms | 0% |
| Grid, 100 pairs | Liquid Gooey | 27.7 | 50.1 ms | 6.79 ms | 89% |
| Mixer, 3 faders | Oozly | 60.1 | 16.8 ms | 0.60 ms | 0% |
| Mixer, 3 faders | Liquid Gooey | 59.9 | 16.8 ms | 0.75 ms | 0% |

The grid baseline was 59.8 callbacks/s and the late threshold was 25.0 ms. For the mixer they were 59.3 callbacks/s and 25.1 ms. The small difference around 60 in the mixer gives no evidence of a smoothness advantage. The grid measures the whole update strategy. These figures cannot isolate the cost of blur or predict performance for other devices or other Liquid Gooey modes.

### Both libraries tracking HTML

In three follow-up Chrome screenshots from the same phone on 20 December 2026, the grid shows **Track HTML for both** enabled. The mixer row is labeled **Oozly DOM**. Both libraries followed HTML targets in each scene. These were single runs. The phone build and order were not recorded.

| Scene | Browser baseline | Oozly DOM callbacks/s | Liquid Gooey callbacks/s | Oozly DOM mean JS | Liquid Gooey mean JS |
| --- | ---: | ---: | ---: | ---: | ---: |
| Grid, 225 pairs | 59.8 | 87.6 | 10.4 | 4.16 ms | 19.30 ms |
| Grid, 900 pairs | 59.4 | 35.2 | 1.9 | 15.98 ms | 69.57 ms |
| Mixer, 3 faders | 79.3 | 59.9 | 59.9 | 2.02 ms | 1.77 ms |

Oozly DOM maintained a higher callback rate on both grids. At 225 pairs its p95 gap was 11.2 ms, consistent with callbacks arriving faster than during the baseline. The baseline is a short sample, not a cap. At 900 pairs Oozly DOM’s p95 reached 41.9 ms and neither renderer held 60 callbacks/s. Liquid Gooey recorded too few intervals at 1.9 callbacks/s for a useful p95 estimate.

Both mixer p95 gaps were 16.8 ms. The old 16.7 ms cutoff flagged 88.5% and 86.6% of gaps as late, even though that cutoff was about one normal 60 Hz interval. The screenshots cannot tell us why the callback rate changed or how many frames the screen presented. Recomputing the percentage over 25 ms would require the individual timings.

### Repeat the comparison

- [Direct mixer](http://127.0.0.1:5174/#liquid) starts with Oozly receiving the positions from the animation. For the original grid comparison, switch to Grid, choose 100 pairs and enable grouping.
- [Matched grid](http://127.0.0.1:5174/#tracked) starts with **Track HTML for both** enabled. Oozly DOM binds one path per pair and calls `refresh()` after moving the targets. Liquid Gooey uses one group. Both read the same moving boxes. The different grouping and drawing strategies still matter. The phone results above predate this option.
- Repeat each run to reverse the order. Use the renderer buttons to inspect a common frame. The [browser test](tests/liquid.mjs) compares the position and size of every target at that frame within 0.1 CSS px in Chrome and WebKit.

### What runs

Checked 20 December 2026 against the [playground](https://libraries.dev/gooey), the [package documentation](https://github.com/Jakubantalik/Libraries.dev/tree/main/packages/liquid-gooey) and the source in `dist/index.js.map` from the [0.2.2 npm archive](https://registry.npmjs.org/liquid-gooey/-/liquid-gooey-0.2.2.tgz). The lab loads the released React package in a separate production bundle when the benchmark opens.

- In `LiquidItem.tsx` and `GooeyItem.tsx`, the observed mode follows externally animated HTML. The lab uses this mode because the same driver moves every renderer. The separate mirrored mode can animate both an HTML wrapper and its SVG counterpart from supplied positions. This test does not cover that mode, optional motion effects or shadows.
- In `Gooey.tsx` and `filter.tsx`, one SVG group draws a rectangle for each item behind the HTML. A Gaussian blur, alpha matrix (multiplier 18, offset −7) and composite create the shared silhouette. The [adapter](lab/liquid.js) scales the blur from 6 px at a 48 px diameter so small circles remain visible. Contrast stays at its default. Both HTML modes operate at the actual preview size because their measurements are in screen coordinates.
- In `observer.ts`, one loop measures all targets before applying updates. It detects changes of at least 0.05 px in position or size. After 31 unchanged callbacks it pauses the loop and checks every 300 ms. When registering an item it measures all items registered so far. That repeated work happens during setup.

In a desktop Chrome check at a 360 × 780 viewport, counting calls to `getBoundingClientRect()` on the 200 targets gave 20,100 synchronous reads during Liquid Gooey registration (1 + 2 + … + 200). Oozly DOM deferred its first reads to an animation frame. After waiting 1.5 seconds on a still preview, the next 1.05 seconds saw 600 target reads in Liquid Gooey and zero in Oozly DOM. These counts describe startup and idle behavior only. Neither period was part of the phone timing sample.

The [driver](lab/stress.js) schedules its callback before the library observer. A [timer](lab/liquid-clock.js) injected only into the comparison bundle adds the library’s animation callback time to the preceding draw for each completed interval. Mounting, unrelated asynchronous work, later painting and GPU execution are outside the JS figure. A browser trace is needed to investigate where a slow interval went.
