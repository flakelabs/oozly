import { build } from "esbuild";
import { gzipSync } from "node:zlib";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import gooey from "./vendor/gooey-react/index.cjs";
import { copyFile, readFile, writeFile } from "node:fs/promises";
const base = { bundle: true, minify: true, format: "esm", target: "es2022" };
const result = await build({
  ...base,
  entryPoints: ["src/index.ts"],
  write: false,
});
console.log(
  "Core including motion, minified and gzipped:",
  gzipSync(result.outputFiles[0].contents).length,
  "bytes",
);
await build({
  ...base,
  entryPoints: ["lab/main.js"],
  outfile: "public/main.js",
  // gooey-react only needs static markup.
  define: {
    GOOEY_WRAPPER: JSON.stringify(
      renderToStaticMarkup(createElement(gooey.default)),
    ),
  },
  banner: {
    js:
      "/*! gooey-react 1.1.0\n" +
      (await readFile("vendor/gooey-react/LICENSE", "utf8")) +
      "*/",
  },
});
await Promise.all(
  ["index.html", "style.css"].map((file) =>
    copyFile("lab/" + file, "public/" + file),
  ),
);
for (const [pkg, file, name] of [
  ["@fontsource-variable/geist", "geist-latin-wght-normal", "geist"],
  ["@fontsource/geist-mono", "geist-mono-latin-400-normal", "mono"],
]) {
  await copyFile(
    "node_modules/" + pkg + "/files/" + file + ".woff2",
    "public/" + name + ".woff2",
  );
  await copyFile(
    "node_modules/" + pkg + "/LICENSE",
    "public/" + name + "-LICENSE.txt",
  );
}

const licenses = await Promise.all(
  ["liquid-gooey", "react", "react-dom", "scheduler"].map(
    async (pkg) =>
      pkg + "\n" + (await readFile("node_modules/" + pkg + "/LICENSE", "utf8")),
  ),
);
await build({
  ...base,
  entryPoints: ["lab/liquid.js"],
  inject: ["lab/liquid-clock.js"],
  format: "iife",
  globalName: "OozlyLiquidLab",
  define: { "process.env.NODE_ENV": '"production"' },
  outfile: "public/liquid.js",
  banner: {
    js:
      "/*!\n" +
      licenses.join("\n") +
      "\ngooey-react 1.1.0\n" +
      (await readFile("vendor/gooey-react/LICENSE", "utf8")) +
      "*/",
  },
});

/* Fetch the standalone examples only when someone asks for their HTML. */
const examples = await build({
  stdin: {
    contents:
      'import "./lab/interactions.js";import {mountIcons} from "./lab/icons.js";mountIcons();',
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
  format: "iife",
  target: "es2022",
});
const page = await readFile("lab/index.html", "utf8");
const gallery = page.match(/<section id="interactions"[\s\S]*?<\/section>/)[0];
const fallback = page.match(/<dialog id="fallback"[\s\S]*?<\/dialog>/)[0];
const style = (await readFile("lab/style.css", "utf8")).replace(
  /@font-face\s*\{[^}]*\}/g,
  "",
);
const standalone = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Oozly example</title>
<!-- Oozly by Flake Labs · https://github.com/flakelabs/oozly -->
<style>${style}
body{font-family:Arial,sans-serif}.subhead,.tests article:not(#__example__){display:none!important}
#interactions{border:none;padding:0;max-width:620px;margin:24px auto}.tests{display:block}
</style><body>${gallery}${fallback}<script>${examples.outputFiles[0].text}</script></body></html>`;
await writeFile(
  "public/examples.js",
  "window.oozlyExample=" + JSON.stringify(standalone) + ";",
);
