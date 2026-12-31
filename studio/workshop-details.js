/* Eterna 03 r3. Classic script or CommonJS. Raw 82-value state stays untouched. */
(function (host) {
  "use strict";
  const table = {
    natural: {
      name: "自然",
      rough: 0,
      pore: 1,
      thread: 1.08,
      matte: 1,
      skinSpec: 0.43,
      clothSheen: 0.22,
      clothR: 0.69,
      hairOffset: -0.018,
      radial: 0.455,
      hairIOR: 1.44,
      random: 0.21,
      webGlint: 1.12,
      webWidth: 1.08,
    },
    mist: {
      name: "柔雾",
      rough: 33,
      pore: 0.89,
      thread: 0.96,
      matte: 1.1,
      skinSpec: 0.3,
      clothSheen: 0.105,
      clothR: 0.86,
      hairOffset: 0.093,
      radial: 0.605,
      hairIOR: 1.37,
      random: 0.24,
      webGlint: 0.52,
      webWidth: 0.62,
    },
    glow: {
      name: "微光",
      rough: -27,
      pore: 1,
      thread: 1.2,
      matte: 0.88,
      skinSpec: 0.56,
      clothSheen: 0.36,
      clothR: 0.48,
      hairOffset: -0.105,
      radial: 0.342,
      hairIOR: 1.5,
      random: 0.175,
      webGlint: 1.8,
      webWidth: 1.58,
    },
  };
  const tone = {
    neck: [0.95, 0.906, 0.94],
    forearm: [0.897, 0.9, 0.965],
    hand_back: [0.88, 0.9, 0.94],
    palm: [0.932, 0.94, 0.975],
  };
  const old = new WeakMap(),
    has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const options = Object.freeze(
    Object.entries(table).map(([id, c]) => Object.freeze({ id, name: c.name })),
  );
  function get(id) {
    if (id == null || id === "legacy") return null;
    if (!has(table, id)) throw new RangeError("finish");
    return table[id];
  }
  function derive(p, id) {
    const q = { ...p },
      c = get(id);
    if (!c) return q;
    const clamp = (x, l, h) => Math.max(l, Math.min(h, x));
    for (const [key, mult, offset, lo, hi] of [
      ["rough", 1, c.rough, 40, 160],
      ["pore", c.pore, 0, 0, 180],
      ["thread", c.thread, 0, 0, 200],
      ["matte", c.matte, 0, 50, 130],
    ])
      if (has(p, key)) q[key] = clamp(p[key] * mult + offset, lo, hi);
    return q;
  }
  function reset(mat) {
    const src = old.get(mat);
    if (!src) return false;
    Object.assign(mat, src);
    if (has(src, "fragmentShader") || has(src, "onBeforeCompile"))
      mat.needsUpdate = true;
    old.delete(mat);
    return true;
  }
  function patchSkin(shader, role) {
    const marker = "diffuseColor.rgb*=max(vec3(.001),rawCol);";
    if (
      !shader.fragmentShader.includes(marker) ||
      !shader.fragmentShader.includes("zoneA")
    )
      return false;
    const tint = (key, attr) =>
      " + " + attr + "*(vec3(" + tone[key].join(",") + ")-vec3(1.0))";
    const code =
      role === "face"
        ? tint("neck", "zoneB.y")
        : ["neck", "forearm", "hand_back", "palm"]
            .map((k, i) => tint(k, "zoneA." + "xyzw"[i]))
            .join("");
    shader.fragmentShader = shader.fragmentShader.replace(
      marker,
      "rawCol*=vec3(1.0)" + code + ";\n" + marker,
    );
    return true;
  }
  function decorate(mat, role, id) {
    const c = get(id);
    reset(mat);
    if (!c) return false;
    if (role === "face" || role === "body") {
      const hook = mat.onBeforeCompile,
        cache = mat.customProgramCacheKey;
      old.set(mat, {
        specularIntensity: mat.specularIntensity,
        onBeforeCompile: hook,
        customProgramCacheKey: cache,
      });
      const key = cache ? cache.call(mat) : "";
      mat.specularIntensity = c.skinSpec;
      mat.onBeforeCompile = function (shader, renderer) {
        if (hook) hook.call(this, shader, renderer);
        if (!patchSkin(shader, role))
          console.warn("03 r3: no zone shader for " + role + ", specular only");
      };
      mat.customProgramCacheKey = () => key + "|03-r3-" + role;
      mat.needsUpdate = true;
    } else if (["linen", "collar", "under", "placket"].includes(role)) {
      old.set(mat, { sheen: mat.sheen, sheenRoughness: mat.sheenRoughness });
      mat.sheen = c.clothSheen;
      mat.sheenRoughness = c.clothR;
    } else if (["hair", "root", "loose"].includes(role)) {
      const f = mat.fragmentShader;
      if (
        !f ||
        !f.includes("float spec=") ||
        !f.includes("spec*key*root") ||
        !f.includes("coverage=.235*")
      )
        return false;
      old.set(mat, { fragmentShader: f });
      const w = c.webWidth.toFixed(4),
        g = c.webGlint.toFixed(4);
      mat.fragmentShader = f
        .replace(/exp\(-((?:32|17|23)\.)\*/g, "exp(-$1*" + w + "*")
        .replace("spec*key*root", "spec*" + g + "*key*root")
        .replace(
          "coverage=.235*",
          "rgb+=(base*.072+vec3(.003))*spec*" +
            g +
            "*key*root;\ncoverage=.235*",
        );
      mat.needsUpdate = true;
    } else return false;
    return true;
  }
  const api = Object.freeze({ options, derive, decorate, reset });
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else host.EternaFinish = api;
})(globalThis);

// Studio04 / 01. Seconds from 05's preview clock. No scheduler or saved state.
(function (root) {
  "use strict";
  const clamp = (v, l = 0, h = 1) => Math.min(h, Math.max(l, v));
  const ease = (t) => ((t = clamp(t)), t * t * (3 - 2 * t));
  function noise(n, seed) {
    let x = Math.imul(n + 17, 0x9e3779b1) ^ seed;
    x = Math.imul(x ^ (x >>> 16), 0x21f0aaad);
    x = Math.imul(x ^ (x >>> 15), 0x735a2d97);
    return ((x ^ (x >>> 15)) >>> 0) / 4294967296;
  }
  // Five variable intervals plus occasional close doublet. No scan from time zero.
  function closure(t, seed) {
    const block = Math.floor(t / 24),
      u = t - block * 24;
    for (let j = 0; j < 5; j++) {
      const k = block * 128 + j * 8;
      const start = 2.1 + 4.8 * j + 2.54 * (noise(k, seed) - 0.5);
      let x = u - start;
      if (x < 0) return 0;
      if (x > 0.41 && noise(k + 4, seed) < 0.15)
        x -= 0.435 + 0.08 * noise(k + 5, seed);
      if (x < 0 || x > 0.4) continue;
      const down = 0.078 + 0.038 * noise(k + 1, seed),
        hold = 0.048 + 0.019 * noise(k + 2, seed);
      return (
        ease(x / down) *
        (1 - ease((x - down - hold) / (0.138 + 0.073 * noise(k + 3, seed))))
      );
    }
    return 0;
  }
  function drift(t, seed) {
    const i = Math.floor(t / 1.38),
      u = t - 1.38 * i;
    const n = (j) => noise(-51 - 4 * i + j, seed);
    const w = ease((u - 0.21 - 0.89 * n(2)) / (0.083 + 0.08 * n(3)));
    return [0, 1].map((j) => (n(j + 4) - 0.5) * (1 - w) + (n(j) - 0.5) * w);
  }
  function sample(seconds, raw = {}, opts = {}) {
    const t = Number(seconds),
      seed = (opts.seed ?? 43) | 0;
    const out = {
      blink: raw.blink ?? 0,
      gazeX: raw.gazeX ?? 0,
      gazeY: raw.gazeY ?? 0,
    };
    if (
      !Number.isFinite(t) ||
      t <= 0 ||
      opts.paused ||
      opts.editing ||
      opts.reset ||
      opts.enabled === false
    )
      return out;
    const gaze =
      opts.manualGaze ||
      out.gazeX !== 0 ||
      out.gazeY !== 0 ||
      ["gazeXL", "gazeXR", "gazeYL", "gazeYR"].some((k) => k in raw);
    const blink =
      opts.manualBlink || out.blink !== 0 || "blinkL" in raw || "blinkR" in raw;
    if (blink) return out;
    const b = closure(t, seed);
    out.blink = 100 * b;
    if (!gaze) {
      const [dx, dy] = drift(t, seed),
        ramp = ease(t / 0.42);
      out.gazeX = ramp * dx * 4.7;
      out.gazeY = ramp * (-30 + dy * 3.1);
    }
    return out;
  }
  const frame = (t, raw = {}, opts) => ({ ...raw, ...sample(t, raw, opts) });
  const active = new WeakMap();
  function decorate(mat) {
    if (!mat || !mat.isMeshPhysicalMaterial) return () => {};
    if (active.has(mat)) return active.get(mat);
    const prev = mat.onBeforeCompile,
      cache = mat.customProgramCacheKey,
      tag = cache.call(mat);
    const optical = {
      roughness: mat.roughness,
      clearcoatRoughness: mat.clearcoatRoughness,
      specularIntensity: mat.specularIntensity,
    };
    Object.assign(mat, {
      roughness: 0.192,
      clearcoatRoughness: 0.125,
      specularIntensity: 0.19,
    });
    mat.onBeforeCompile = function (shader, renderer) {
      prev.call(this, shader, renderer);
      // Keep the previous light/view reflection vector and the original iris texture.
      // Broaden the key, reduce the hard core and compress only this reflected lobe.
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "vec3(.71,.27,1.) + vec3(0.,0.,.48)",
          "vec3(.79,.71,1.) + vec3(0.,0.,.33)",
        )
        .replace("vec2(.096, .148)", "vec2(.128, .189)")
        .replace(
          "float wet = .31 * card + .82 * spot + .24 * skirt;",
          "float wet = .195 * card + .48 * spot + .175 * skirt;",
        )
        .replaceAll(
          "epResponse * epGrade.z",
          "epResponse * epGrade.z / (1. + .26 * max(epResponse.r,max(epResponse.g,epResponse.b)))",
        );
    };
    mat.customProgramCacheKey = () => tag + "|01-eye-r4b";
    mat.needsUpdate = true;
    const remove = () => {
      if (active.get(mat) !== remove) return;
      Object.assign(mat, optical, {
        onBeforeCompile: prev,
        customProgramCacheKey: cache,
        needsUpdate: true,
      });
      active.delete(mat);
    };
    active.set(mat, remove);
    return remove;
  }
  function motion(a, y, z, mid, width, depth, fade) {
    const h = clamp(y - mid, -width * 0.5, width * 0.5);
    const shear =
      clamp(z + 0.8 + 0.041 * (a - 33) ** 2, -3.4, 3.4) * ease(width / 5);
    return (
      (-width * 0.29 -
        h * 0.925 -
        (0.27 + 0.135 * ease((42 - a) / 10)) * shear) *
      depth *
      fade
    );
  }
  // P1 Web Neutral UV-expanded vertex indices. Restrict to this topology.
  function fold(face, guard) {
    if (
      face.v.length !== 24408 * 3 ||
      Math.abs(face.v[19061 * 3] + 27.44) > 0.2
    )
      return guard;
    const contacts = [
      [1039, 14185, 15451, 15449, 19801, 14983],
      [897, 14186, 13918, 826, 13827, 14984],
      [4081, 7855, 8126, 7771, 22569, 4010],
      [13828, 826, 19058, 14186, 19186, 13918],
      [8041, 22164, 8043, 4021, 7780, 22074],
      [22164, 8042, 4211, 22074, 7780, 7781],
      [8063, 4219, 8054, 22567, 7757, 8918],
      [4081, 8126, 7860, 22569, 8922, 4010],
      [8126, 4258, 22204, 22568, 8923, 4011],
      [7757, 4001, 8918, 22168, 8054, 8055],
    ];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    function normal(a, b) {
      const n = [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
      ];
      const l = Math.sqrt(dot(n, n));
      return l > 1e-10 ? n.map((v) => v / l) : null;
    }
    const edges = (a) => a.map((v, i) => sub(a[(i + 1) % 3], v));
    return (dst) => {
      guard(dst);
      const pt = (i) => dst.subarray(3 * i, 3 * i + 3);
      function push(i, n, d) {
        for (let j = 0; j < 3; j++) dst[i * 3 + j] += n[j] * d;
      }
      for (const tri of [
        [19151, 14103, 13840],
        [19151, 13840, 836],
      ]) {
        const [a, b, c] = tri.map(pt),
          n = normal(sub(b, a), sub(c, a));
        if (n) push(19061, n, -Math.max(0, dot(sub(pt(19061), a), n) + 0.005));
      }
      for (let k = 0; k < 16; k++) {
        let changed = false;
        next: for (const ids of contacts) {
          const p = ids.map(pt),
            A = edges(p.slice(0, 3)),
            B = edges(p.slice(3));
          const axes = [normal(A[0], A[1]), normal(B[0], B[1])];
          for (const a of A) for (const b of B) axes.push(normal(a, b));
          let best = -Infinity,
            mid,
            n;
          for (const u of axes) {
            if (!u) continue;
            const v = p.map((x) => dot(x, u)),
              a = v.slice(0, 3),
              b = v.slice(3);
            const lo = Math.min(...a),
              hi = Math.max(...a),
              l = Math.min(...b),
              h = Math.max(...b);
            const gap = Math.max(l - hi, lo - h);
            if (gap > 0.0012) continue next;
            if (gap > best) {
              best = gap;
              const dir = l - hi >= lo - h;
              n = dir ? u : u.map((x) => -x);
              mid = dir ? (hi + l) / 2 : -(h + lo) / 2;
            }
          }
          if (!n) continue;
          changed = true;
          ids.forEach((i, j) => {
            const d = mid - dot(pt(i), n);
            push(
              i,
              n,
              0.8 * (j < 3 ? Math.min(0, d - 0.0012) : Math.max(0, d + 0.0012)),
            );
          });
        }
        if (!changed) break;
      }
    };
  }
  root.EternaEyes = { sample, frame, decorate, motion, fold };
})(globalThis);
