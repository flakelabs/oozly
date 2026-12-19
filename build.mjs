import { build } from "esbuild";
import { gzipSync } from "node:zlib";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import gooey from "./vendor/gooey-react/index.cjs";
import { copyFile, readFile } from "node:fs/promises";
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
  // The lab times the published SVG effect without shipping a React runtime.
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
