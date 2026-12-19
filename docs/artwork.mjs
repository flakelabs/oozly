import { writeFile, readFile } from "node:fs/promises";
import { pair, recoil } from "../dist/index.js";
import { marks } from "../lab/icons.js";

// Both treatments use the same sampled paths. The browser interpolates
// adjacent poses and switches contours where the surfaces separate.
const bar = { x: 60, y: 98, width: 250, height: 84, radius: 42 };
const join = pair();
const poses = [
  [0, 22],
  [12, 22],
  [16, 18],
  [20, 11],
  [24, 10],
  [29, 16],
  [33, 25],
  [36, 34],
  [38, 39],
  [39, 41.9],
  [39.1, 42, 7],
  [41, 48, 4],
  [44, 61, 1],
  [48, 72],
  [51, 74],
  [55, 72],
  [61, 72],
  [66, 68],
  [70, 58],
  [74, 44],
  [75, 40],
  [77, 35],
  [78, 31.5],
  [78.1, 31.4],
  [79, 29],
  [82, 17],
  [85, 10],
  [87, 10],
  [90, 16],
  [93, 22],
  [100, 22],
].map(([time, gap, bulge]) => {
  const button = { x: 310 + gap, y: 98, width: 84, height: 84, radius: 42 };
  const state = join(bar, button);
  const path = bulge ? recoil(bar, button, bulge) : state.path;
  return {
    time,
    gap,
    path: path.replace(/\d+\.\d+/g, (n) =>
      String(Math.round(Number(n) * 100) / 100),
    ),
  };
});
const shape = poses
  .map((p) => p.time + '%{d:path("' + p.path + '")}')
  .join("\n");
const button = poses
  .map((p) => p.time + "%{transform:translateX(" + (p.gap - 22) + "px)}")
  .join("\n");
const toolIcons = ["Select", "Shape", "Pen", "Text"]
  .map(
    (name, i) =>
      '<path transform="translate(' +
      (86 + 56 * i) +
      ' 125) scale(1.25)" d="' +
      marks[name] +
      '"/>',
  )
  .join("");
function panel(x, outline) {
  const ink = "#161616",
    paper = "#f6f6f3",
    text = outline ? ink : paper;
  return `<g transform="translate(${x} 0)">
 <path class="surface" d="${poses[0].path}" fill="${outline ? "none" : ink}" stroke="${ink}" stroke-width="1.7"/>
 <g stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke="${text}">${toolIcons}</g>
 <g class="chip"><circle cx="374" cy="140" r="32" fill="#ff5015"/><path d="M361 140h26m-13-13v26" stroke="#141414" stroke-width="2.8" stroke-linecap="round"/></g>
 <text text-anchor="middle" x="240" y="244" fill="#53534f" font-family="monospace" font-size="17" letter-spacing="1">${outline ? "HAIRLINE" : "SOLID"}</text>
 </g>`;
}
const art = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 288" width="1000" height="288" role="img" aria-labelledby="title">
<title id="title">One toolbar with an orange button pulling free and rejoining, shown as a solid fill and as an outline.</title>
<style>
@media (prefers-reduced-motion:no-preference){
 @supports (d:path("M0 0L1 1")){
  .surface{animation:join 4.6s linear}
  .chip{animation:pull 4.6s linear}
 }
}
@keyframes join{
${shape}
}
@keyframes pull{
${button}
}
</style>
<rect width="1000" height="288" fill="#f6f6f3" rx="18"/>
<path stroke="#d7d7d2" d="M500 38V250"/>
${panel(0, false)}
${panel(500, true)}
</svg>
`;
for (const [file, image] of [
  ["split.svg", art],
  ["still.svg", art.replace(/<style>[\s\S]*?<\/style>\n/, "")],
]) {
  const url = new URL(file, import.meta.url);
  if (process.argv.includes("--check")) {
    if ((await readFile(url, "utf8")) !== image)
      throw Error("Rebuild docs/" + file + " with npm run artwork");
  } else await writeFile(url, image);
}
