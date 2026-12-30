// Original, non-human-scale rig sample. Geometry and maps have no external inputs.
import { recipe } from "../dist/resident.js";
import { canonical } from "./archive.mjs";
const version = "1.0.0",
  topology = "pip-v1";
function model() {
  const vertices = [],
    faces = [],
    materials = [];
  function oval(part, material, c, r, tilt = 0) {
    const start = vertices.length,
      rows = 16,
      cols = 24;
    for (let y = 0; y <= rows; y++)
      for (let x = 0; x <= cols; x++) {
        const u = x / cols,
          v = y / rows,
          lat = (v - 0.5) * Math.PI,
          lon = (u - 0.5) * Math.PI * 2;
        const q = [
          Math.cos(lat) * Math.sin(lon),
          -Math.cos(lat) * Math.cos(lon),
          Math.sin(lat),
        ];
        const pos = q.map((s, i) => s * r[i] + c[i]);
        pos[2] += tilt * (pos[0] - c[0]);
        const normal = q.map((s, i) => s / r[i]);
        normal[0] -= tilt * normal[2];
        const tangent = [Math.cos(lon), Math.sin(lon), tilt * Math.cos(lon)];
        const unit = (a) => a.map((s) => s / Math.hypot(...a));
        const eye = part === "eyes",
          lid = part === "edge",
          mouth = part === "mouth",
          lip = part === "lip";
        const jaw =
          mouth || lip
            ? 0.5
            : part === "head"
              ? Math.max(0, -pos[2] - 0.24) * 0.65
              : 0;
        const weights =
          part === "shirt"
            ? [1, 0, 0]
            : part === "neck"
              ? [0.75, 0.25, 0]
              : [0, 1 - jaw, jaw];
        vertices.push({
          pos,
          uv: [u, v],
          normal: unit(normal),
          tangent: unit(tangent),
          weights,
          blink: eye
            ? [0, 0.22, -(pos[2] - 0.32) * 0.95]
            : lid
              ? [0, -0.014, -0.13]
              : [0, 0, 0],
          lid: lid ? [0, 0, 0.03 * ((pos[0] - c[0]) / r[0]) ** 2] : [0, 0, 0],
          speech: [
            0,
            0,
            mouth
              ? (pos[2] + 0.33) * 3 - 0.07
              : lip
                ? c[2] < -0.33
                  ? -0.17
                  : 0.03
                : -jaw * 0.12,
          ],
        });
        if (y && x) {
          const k = start + y * (cols + 1) + x;
          faces.push([k - cols - 2, k - cols - 1, k, k - 1]);
          materials.push(material);
        }
      }
  }
  oval("shirt", "cloth", [0, 0, -1.76], [1.46, 0.66, 0.72]);
  oval("neck", "warm", [0, 0.02, -0.85], [0.39, 0.36, 0.62]);
  oval("head", "skin", [0, 0, 0.16], [0.9, 0.74, 1.09]);
  oval("hair", "hair", [0, 0.17, 0.69], [0.99, 0.81, 0.84]);
  oval("bun", "hair", [0.51, 0.23, 1.32], [0.39, 0.39, 0.38]);
  for (const d of [-1, 1]) {
    oval("ear", "warm", [d * 0.87, 0, 0.08], [0.19, 0.12, 0.26]);
    oval("eyes", "white", [d * 0.35, -0.672, 0.32], [0.211, 0.098, 0.131]);
    oval("eyes", "iris", [d * 0.35, -0.759, 0.32], [0.093, 0.037, 0.101]);
    oval("eyes", "hair", [d * 0.35, -0.787, 0.32], [0.047, 0.019, 0.06]);
    oval(
      "eyes",
      "white",
      [d * 0.35 - 0.026, -0.805, 0.35],
      [0.019, 0.01, 0.019],
    );
    oval("edge", "hair", [d * 0.35, -0.754, 0.45], [0.191, 0.026, 0.015]);
    oval(
      "brow",
      "hair",
      [d * 0.36, -0.641, 0.586],
      [0.193, 0.068, 0.039],
      -0.13 * d,
    );
  }
  oval("nose", "warm", [0, -0.726, 0.006], [0.118, 0.113, 0.131]);
  oval("mouth", "shadow", [0, -0.68, -0.33], [0.195, 0.03, 0.035]);
  for (const d of [-1, 1])
    oval("lip", "rose", [0, -0.688, -0.33 + 0.032 * d], [0.204, 0.026, 0.026]);
  return { topology, vertices, faces, materials };
}
function grid(n, f) {
  const bytes = Buffer.alloc(n * n * 2);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++)
      bytes.writeUInt16LE(Math.round(65535 * f(x, y)), 2 * (y * n + x));
  return bytes;
}
export function fixture(lib, n = 4096) {
  const add = (id, format, channel, bits, bytes, size = 0, dependencies = []) =>
    lib.register(
      {
        id,
        version,
        format,
        channel,
        bits,
        colorSpace: "linear",
        topology,
        size,
        dependencies,
      },
      bytes,
    );
  const rig = add(
    "rig",
    "rigjson",
    "skeleton",
    64,
    Buffer.from(
      canonical({
        bones: [
          ["neck", null, -1.85, -0.7],
          ["head", "neck", -0.7, 0.94],
          ["jaw", "head", -0.6, -0.16],
        ],
      }),
    ),
  );
  const geometry = add(
    "face",
    "meshjson",
    "geometry",
    64,
    Buffer.from(canonical(model())),
    0,
    [rig],
  );
  const displacement = add(
    "height",
    "r16le",
    "displacement",
    16,
    grid(
      n,
      (x, y) =>
        0.5 +
        ((Math.imul(x + 1, 198491317) ^ Math.imul(y + 7, 6542989)) & 65535) /
          131072 -
        0.25,
    ),
    n,
  );
  const mask = add(
    "zone",
    "r16le",
    "mask",
    16,
    grid(256, (x, y) =>
      Math.exp(-(((x - 128) / 45) ** 2 + ((y - 144) / 66) ** 2)),
    ),
    256,
  );
  const wrinkles = add(
    "crease",
    "r16le",
    "wrinkles",
    16,
    grid(
      256,
      (x, y) =>
        0.5 +
        0.36 *
          Math.sin(y * 1.27) *
          Math.exp(
            -(((Math.abs(x - 128) - 25) / 12) ** 2 + ((y - 136) / 9) ** 2),
          ),
    ),
    256,
  );
  const tint = add(
    "pip-tint",
    "r16le",
    "tint",
    16,
    grid(256, (x, y) => ((x + y) % 256) / 255),
    256,
  );
  return recipe(
    {
      residentId: "pip",
      revision: 1,
      seed: 47,
      generator: { id: "pip", version, deterministic: true },
      geometry,
      layers: [
        { channel: "displacement", source: displacement, mask, opacity: 0.35 },
        { channel: "wrinkles", source: wrinkles, mask, opacity: 0.8 },
      ],
      overrides: [tint],
      corrections: { lid: 0.8 },
      baked: [],
    },
    {
      schema: "pip-look/1",
      parameters: { skin: [0.56, 0.23, 0.127], cloth: [0.024, 0.235, 0.248] },
    },
  );
}
