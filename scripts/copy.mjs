import { copyFile, cp } from "node:fs/promises";
await cp("studio", "dist", { recursive: true });
for (const [from, to] of Object.entries({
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
