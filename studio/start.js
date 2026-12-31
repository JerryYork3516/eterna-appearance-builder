import { imageURL, packet } from "./assets.js";
import { recipe } from "./resident.js";
import * as three from "./three.module.min.js";
import { unzlibSync, zlibSync } from "./fflate.js";
import { mount, regions } from "./studio.js";
import "./regions.js";
const status = document.querySelector("#status");
const workshop = document.documentElement.hasAttribute("data-workshop");
const names = ["mira"],
  extra = [];
// Texture tiles do not depend on geometry. Stream both together with a
// bounded queue, sharing the neck maps between the head and body.
async function load(maps) {
  const urls = new Set([
    ...Object.values(maps),
    ...regions.flatMap((id) => window.regional[id].maps),
  ]);
  const textures = new Map(),
    packets = [];
  const jobs = [...names, ...extra, ...urls];
  const total = jobs.length;
  let done = 0,
    failed = false;
  async function request(key) {
    if (urls.has(key)) {
      const im = new Image();
      im.src = imageURL(key);
      await im.decode();
      textures.set(key, im);
    } else {
      packets[[...names, ...extra].indexOf(key)] = await packet(key);
    }
  }
  async function worker() {
    while (!failed && jobs.length) {
      const key = jobs.shift();
      try {
        await request(key);
      } catch {
        if (failed) return;
        await new Promise((r) => setTimeout(r, 700));
        try {
          await request(key);
        } catch (e) {
          failed = true;
          throw Error(key + " · " + e.message);
        }
      }
      if (!failed) status.textContent = "Mira　" + ++done + " / " + total;
    }
  }
  await Promise.all(Array.from({ length: 8 }, worker));
  return { packets, textures };
}
try {
  if (
    !window.WebGL2RenderingContext ||
    !document.querySelector("canvas").getContext("webgl2", {
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
      preserveDrawingBuffer: true,
    })
  ) {
    throw Error(
      "需要 WebGL 2，请启用浏览器硬件加速。Enable WebGL 2 to view the studio.",
    );
  }
  const mapNames = {
    FaceBareP1: "pigment",
    FaceNormal: "relief",
    FaceBareRough: "oil",
    BodyColorP1: "neck-0",
    BodyNormal: "neck-1",
    BodyRough: "neck-2",
    FaceMakeup1: "base",
    FaceMakeup2: "tint",
    FaceZone: "zone",
    "03_RootTint": "root",
    Iris: "iris",
    LinenColor: "LinenColor",
    LinenRough: "LinenRough",
    LinenNormal: "LinenNormal",
  };
  const maps = Object.fromEntries(
    Object.entries(mapNames).map(([k, x]) => [k, "./maps/" + x + ".webp"]),
  );
  const { packets, textures } = await load(maps);
  const layers = [
    ["roots", 0.64, [0.42, 0.35, 0.31], 0.035],
    ["foundation", 0.52, [1.055, 1.06, 1.045], 0.068],
    ["concealer", 0.54, [1.4, 1.48, 1.355], 0.01],
    ["eyeshadow", 0.45, [0.7, 0.49, 0.45], 0.02],
    ["liner", 0.57, [0.3, 0.27, 0.265], 0.025],
    ["blush", 0.37, [1.12, 0.837, 0.82], -0.021],
    ["lip", 0.43, [1.105, 0.62, 0.739], -0.14],
  ];
  status.textContent = "Mira　·　WebGL 2";
  window.mira = { layers, maps };
  const M = {
    recipe,
    three,
    textures,
    fflate: { unzlibSync, zlibSync },
    workshop,
    profile: packets[0],
  };
  mount(M);
  if (workshop) {
    const { openWorkshop } = await import("./workshop.js");
    await openWorkshop(M);
  }
} catch (e) {
  status.textContent = "Mira · " + e.message;
  const fallback = document.createElement("a");
  fallback.href = "portrait.html";
  fallback.textContent = " 2D editor ↗";
  const retry = document.createElement("button");
  retry.textContent = "重试 / Retry";
  retry.onclick = () => location.reload();
  status.append(retry);
  if (location.protocol !== "file:") status.append(fallback);
  console.error(e);
}
