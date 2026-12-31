import { recipe } from "./resident.js";
import * as three from "./three.module.min.js";
import { unzlibSync, zlibSync } from "./fflate.js";
import { mount, regions } from "./studio.js";
import "./regions.js";
const status = document.querySelector("#status");
const workshop = document.documentElement.hasAttribute("data-workshop");
const fits = ["neutral", "relaxed", "seated", "elbow", "raise"];
const extra = workshop
  ? [
      "posture",
      "outfit",
      "lock-fit0",
      "lock-fit1",
      ...fits.map((key) => "outfit-" + key),
    ]
  : [];
const names = [
  "look",
  "form",
  "body",
  "cloth",
  "collar",
  "pose0",
  "pose1",
  "pose2",
  "curl0",
  "curl1",
  "curl2",
  "curl3",
];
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
      im.src = key;
      await im.decode();
      textures.set(key, im);
    } else {
      const response = await fetch("./actor/" + key + ".json");
      if (!response.ok) throw Error(key + " " + response.status);
      packets[[...names, ...extra].indexOf(key)] = await response.json();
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
      if (!failed)
        status.textContent = "Bethany Morgan　" + ++done + " / " + total;
    }
  }
  await Promise.all(Array.from({ length: 8 }, worker));
  return { packets, textures };
}
// Curves are interleaved across four packets. Restore the original order so
// per-strand variation, pick positions and deterministic grooming agree.
function groom(packets) {
  const unpack = (v) =>
    unzlibSync(
      Uint8Array.fromBase64
        ? Uint8Array.fromBase64(v)
        : Uint8Array.from(atob(v), (c) => c.charCodeAt(0)),
    );
  const pack = (a) => {
    const bytes = zlibSync(new Uint8Array(a.buffer), { level: 1 });
    if (bytes.toBase64) return bytes.toBase64();
    let s = "";
    for (let i = 0; i < bytes.length; i += 16384)
      s += String.fromCharCode(...bytes.subarray(i, i + 16384));
    return btoa(s);
  };
  const blocks = packets.map((q) => {
    const p = new Int16Array(unpack(q.p).buffer);
    for (let i = 3; i < p.length; i++) p[i] += p[i - 3];
    return { p, r: unpack(q.r), w: unpack(q.w), c: unpack(q.c), off: 0 };
  });
  const strands = blocks.reduce((n, q) => n + q.w.length, 0),
    n = blocks.reduce((n, q) => n + q.r.length, 0);
  const w = new Uint8Array(strands),
    c = w.slice(),
    p = new Int16Array(3 * n),
    r = new Uint8Array(n);
  for (let i = 0, t = 0; i < strands; i++) {
    const q = blocks[i % 4],
      idx = i >> 2,
      m = q.w[idx];
    w[i] = m;
    c[i] = q.c[idx];
    p.set(q.p.subarray(q.off * 3, (q.off + m) * 3), t * 3);
    r.set(q.r.subarray(q.off, q.off + m), t);
    t += m;
    q.off += m;
  }
  for (let j = p.length - 1; j >= 3; j--) p[j] -= p[j - 3];
  return { w: pack(w), r: pack(r), p: pack(p), c: pack(c) };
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
  const [look, Neutral, body, cloth, collar, p0, p1, p2, ...hair] = packets;
  const layers = [
    ["roots", 0.64, [0.42, 0.35, 0.31], 0.035],
    ["foundation", 0.52, [1.055, 1.06, 1.045], 0.068],
    ["concealer", 0.54, [1.4, 1.48, 1.355], 0.01],
    ["eyeshadow", 0.45, [0.7, 0.49, 0.45], 0.02],
    ["liner", 0.57, [0.3, 0.27, 0.265], 0.025],
    ["blush", 0.37, [1.12, 0.837, 0.82], -0.021],
    ["lip", 0.43, [1.105, 0.62, 0.739], -0.14],
  ];
  status.textContent = "Bethany Morgan　·　WebGL 2";
  window.bethany = {
    Preview: { ...look, ...cloth, ...collar, hair: groom(hair.slice(0, 4)) },
    Neutral,
    layers,
    maps,
  };
  window.eternaBody = { ...body, poses: [p0, p1, p2] };
  const M = {
    recipe,
    three,
    textures,
    fflate: { unzlibSync, zlibSync },
    workshop,
  };
  mount(M);
  if (workshop) {
    const [pose, fit, a, b, ...clothes] = packets.slice(names.length);
    window.eternaPose04 = pose;
    window.eternaFit02 = {
      ...fit,
      hair: { ...fit.hair, hair: [a.offsets, b.offsets] },
      poses: Object.fromEntries(fits.map((id, i) => [id, clothes[i]])),
    };
    const { openWorkshop } = await import("./workshop.js");
    await openWorkshop(M);
  }
} catch (e) {
  status.textContent = "Bethany · " + e.message;
  const fallback = document.createElement("a");
  fallback.href = "portrait.html";
  fallback.textContent = " 2D editor ↗";
  const retry = document.createElement("button");
  retry.textContent = "重试 / Retry";
  retry.onclick = () => location.reload();
  status.append(retry, fallback);
  console.error(e);
}
