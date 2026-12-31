import { atelier } from "./atelier.js";
export function workshopRig(M) {
  window.FaceUI = (() => {
    // Independent companion to installFace(). Call points() after each update.
    // No host state, UI, three.js dependency, or changes to the original archive.
    const presets = [
      {
        id: "original",
        label: "原有眉眼",
        group: "shape",
        changes: {
          upperY: 0,
          lowerY: 0,
          outerY: 0,
          browInY: 0,
          browY: 0,
          browEndY: 0,
        },
      },
      {
        id: "listen",
        label: "安静倾听",
        group: "shape",
        changes: {
          upperY: -15,
          lowerY: 8,
          outerY: -6,
          browInY: 8,
          browY: 4,
          browEndY: -8,
        },
      },
      {
        id: "rested",
        label: "自然舒展",
        group: "shape",
        changes: {
          upperY: 9,
          lowerY: 5,
          outerY: 3,
          browInY: 2,
          browY: 7,
          browEndY: 3,
        },
      },
      {
        id: "soft",
        label: "眉眼放松",
        group: "shape",
        changes: {
          upperY: -8,
          lowerY: 3,
          outerY: 0,
          browInY: 3,
          browY: -4,
          browEndY: -8,
        },
      },
      {
        id: "front",
        label: "平视",
        group: "gaze",
        changes: { gazeX: 0, gazeY: 0 },
      },
      {
        id: "focus",
        label: "看向镜头",
        group: "gaze",
        changes: { gazeX: 0, gazeY: -10 },
      },
      {
        id: "left",
        label: "看向画左",
        group: "gaze",
        changes: { gazeX: -33, gazeY: -7 },
      },
      {
        id: "right",
        label: "看向画右",
        group: "gaze",
        changes: { gazeX: 33, gazeY: -7 },
      },
      {
        id: "own",
        label: "原有瞳色",
        group: "iris",
        changes: { irisColor: "" },
      },
      {
        id: "olive",
        label: "灰橄榄",
        group: "iris",
        changes: { irisColor: "#686345" },
      },
      {
        id: "brown",
        label: "浅榛棕",
        group: "iris",
        changes: { irisColor: "#825d42" },
      },
      {
        id: "slate",
        label: "蓝灰",
        group: "iris",
        changes: { irisColor: "#506677" },
      },
      {
        id: "base",
        label: "原有气色",
        group: "skin",
        changes: { warm: 0, light: 0, flush: 100, pigment: 100, detail: 110 },
      },
      {
        id: "linen",
        label: "自然暖调",
        group: "skin",
        changes: { warm: 16, light: -8, flush: 103, pigment: 94, detail: 104 },
      },
      {
        id: "rose",
        label: "微微红润",
        group: "skin",
        changes: { warm: 7, light: -3, flush: 128, pigment: 94, detail: 107 },
      },
      {
        id: "quiet",
        label: "柔和淡调",
        group: "skin",
        changes: { warm: -5, light: 3, flush: 85, pigment: 91, detail: 101 },
      },
    ];
    const pair =
      /^(inner|outer|upper|lower|browIn|brow|browEnd|wing|corner|cheek|jaw)[XY]$/;
    const basic = /^(upper|brow|wing|corner|cheek|jaw)[LR]$|^(nose|chin)$/;
    const clamp = (v) => Math.min(100, Math.max(-100, Number(v) || 0));
    function points(handles, mode = "basic", intent = "shape", params = {}) {
      if (intent === "iris" || intent === "skin") return [];
      if (intent === "gaze")
        return [-1, 1].map((side) => {
          const x = clamp(params.gazeX) * 0.0042,
            y = clamp(params.gazeY) * 0.0029;
          return {
            id: side < 0 ? "gazeL" : "gazeR",
            label: "共同视线",
            sign: 1,
            x: "gazeX",
            y: "gazeY",
            point: [
              side * 34.2 + 13.6 * Math.sin(x) * Math.cos(y),
              13.6 * Math.sin(y),
              13.6 * (Math.cos(x) * Math.cos(y) - 1),
            ],
          };
        });
      return handles
        .filter((h) => mode === "fine" || basic.test(h.id))
        .map((h) => ({ ...h, point: [...h.point] }));
    }
    function choose(params, id) {
      const item = presets.find((p) => p.id === id);
      if (!item) throw new Error("Unknown face choice " + id);
      const out = { ...params, ...item.changes };
      for (const [k, v] of Object.entries(item.changes))
        if (pair.test(k)) {
          for (const s of ["L", "R"]) if (k + s in params) out[k + s] = v;
        }
      if (item.group === "iris" && !out.irisColor) delete out.irisColor;
      return out;
    }
    function drag(params, handle, dx, dy, symmetric = true) {
      const result = { ...params };
      for (const [k, d] of [
        [handle.x, dx * handle.sign],
        [handle.y, dy],
      ]) {
        if (!Number.isFinite(d) || !d || !k) continue;
        const side = handle.id.slice(-1);
        if (!pair.test(k)) result[k] = clamp(clamp(params[k]) + d);
        else if (!symmetric)
          result[k + side] = clamp(clamp(params[k + side] ?? params[k]) + d);
        else {
          result[k] = clamp(clamp(params[k]) + d);
          for (const s of ["L", "R"])
            if (k + s in params)
              result[k + s] = clamp(clamp(params[k + s]) + d);
        }
      }
      return result;
    }
    function edit(record, action) {
      if (!record?.parameters) throw new TypeError("Expected Mira record");
      const params = action.id
        ? choose(record.parameters, action.id)
        : drag(
            record.parameters,
            action.handle,
            action.dx,
            action.dy,
            action.symmetric,
          );
      return { record: { ...record, parameters: params }, previous: record };
    }

    return { points, choose, presets, drag };
  })();
  return atelier(M);
}
