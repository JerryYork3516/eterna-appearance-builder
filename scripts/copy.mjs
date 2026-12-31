import { createHash } from "node:crypto";
import {
  rm,
  copyFile,
  cp,
  readFile,
  readdir,
  writeFile,
} from "node:fs/promises";
import { portable } from "./portable.mjs";
// Stop rather than publish or delete any other resident's saved HTML.
const pages = new Set([
  "index.html",
  "portrait.html",
  "classic.html",
  "workshop.html",
  "gallery.html",
  "Mira.html",
]);
if (
  (await readdir("dist")).some(
    (name) => /\.html?$/i.test(name) && !pages.has(name),
  )
)
  throw Error(
    "Unexpected HTML in dist. Move it out or build from a clean checkout.",
  );
for (const d of ["actor", "maps"])
  await rm("dist/" + d, { recursive: true, force: true });
await cp("studio", "dist", { recursive: true });
for (const [from, to] of Object.entries({
  "studio/workshop.html": "index.html",
  "app/index.html": "portrait.html",
  "app/style.css": "style.css",
  "app/mark.svg": "mark.svg",
  "node_modules/three/build/three.module.min.js": "three.module.min.js",
  "node_modules/three/build/three.core.min.js": "three.core.min.js",
  "node_modules/fflate/esm/browser.js": "fflate.js",
  "node_modules/fflate/LICENSE": "fflate-license.txt",
  "node_modules/three/LICENSE": "three-license.txt",
}))
  await copyFile(from, "dist/" + to);

// Keep the web inventory separate from original source packages and save files.
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const files = [];
for (const dir of ["actor", "maps"]) {
  for (const name of (await readdir("studio/" + dir)).sort()) {
    const path = dir + "/" + name;
    const bytes = await readFile("dist/" + path);
    files.push({ path, bytes: bytes.length, sha256: hash(bytes) });
  }
}
const { version } = JSON.parse(await readFile("package.json", "utf8"));
await writeFile(
  "dist/preview-manifest.json",
  JSON.stringify(
    {
      schema: "eterna.web-preview/1",
      version,
      contentSha256: hash(JSON.stringify(files)),
      files,
    },
    null,
    2,
  ) + "\n",
);
await portable(files);
