// Package the same workshop modules and model for double-click use without
// a server. Only read the public build inventory and explicit runtime files.
import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const read = (path) => readFile("dist/" + path);
const asData = (mime, bytes) =>
  "data:" + mime + ";base64," + bytes.toString("base64");
const safe = (obj) => JSON.stringify(obj).replaceAll("<", "\\u003c");
export async function portable(files) {
  const entries = {};
  for (const { path, sha256 } of files) {
    const bytes = await read(path);
    if (createHash("sha256").update(bytes).digest("hex") !== sha256)
      throw Error("Preview bytes changed during build: " + path);
    entries["./" + path] = path.endsWith(".webp")
      ? asData("image/webp", bytes)
      : bytes.toString();
  }
  // data: modules lack a relative base. Resolve local imports with an
  // import map, including the shared core imported by Three.js.
  const imports = {};
  const queue = new Set(["start.js"]);
  for (const name of queue) {
    const code = (await read(name))
      .toString()
      .replace(/(["'])\.\/([\w.-]+\.js)\1/g, (_, quote, dependency) => {
        queue.add(dependency);
        return quote + "eab/" + dependency + quote;
      });
    imports["eab/" + name] = asData("text/javascript", Buffer.from(code));
  }
  const notices = {};
  for (const path of [
    "three-license.txt",
    "fflate-license.txt",
    "humanoit-license.txt",
  ])
    notices[path] = (await read(path)).toString();
  for (const path of ["LICENSE", "ASSETS.md"])
    notices[path] = await readFile(path, "utf8");
  const css = (await read("workshop.css")).toString();
  const html = (await read("index.html"))
    .toString()
    .replace(
      'href="classic.html"',
      'href="https://jerryyork3516.github.io/eterna-appearance-builder/classic.html"',
    )
    .replace('href="Bethany.html"', 'href=""')
    .replace(
      '<link rel="stylesheet" href="workshop.css" />',
      () => "<style>" + css + "</style>",
    )
    .replace(
      'href="mark.svg"',
      'href="' + asData("image/svg+xml", await read("mark.svg")) + '"',
    )
    .replace('<script type="module" src="start.js"></script>', () =>
      [
        '<script type="application/json" id="notices">' +
          safe(notices) +
          "</script>",
        '<script type="application/json" id="workshop-files">' +
          safe(entries) +
          "</script>",
        '<script type="importmap">' + safe({ imports }) + "</script>",
        '<script type="module">import "eab/start.js";</script>',
      ].join("\n"),
    );
  if (
    !html.includes('id="workshop-files"') ||
    !html.includes("<style>") ||
    html.includes('src="start.js"')
  )
    throw Error("Check the workshop shell before packaging it");
  await writeFile("dist/Bethany.html", html);
}
