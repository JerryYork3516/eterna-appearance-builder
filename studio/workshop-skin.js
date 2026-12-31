import { imageURL } from "./assets.js";
/* 03 r4 | full body rest-space detail. No changes to pose, garments, timing, camera or saved state. */
(function (host) {
  "use strict";
  const names = [
    "torso",
    "upper_arm",
    "elbow_knee",
    "thigh",
    "shin",
    "foot_top",
    "sole",
  ];
  const offsets = [0.013, 0.022, 0.061, 0.014, 0.032, 0.024, 0.067];
  const all = ["neck", "forearm", "hand_back", "palm", ...names];
  const memo = new WeakMap();
  function smooth(v) {
    const a = Math.max(0, Math.min(v, 1));
    return a * a * (3 - 2 * a);
  }
  function regions(p, primary, region) {
    const n = p.length / 3,
      a = new Float32Array(n * 4),
      b = new Float32Array(n * 4),
      q = new Float32Array(n * 2);
    if (primary.length !== 4 * n || region.length !== 4 * n)
      throw Error("03 incomplete skin channels");
    for (let i = 0; i < n; i++) {
      const x = p[i * 3],
        d = -p[i * 3 + 1],
        z = p[i * 3 + 2],
        t = Math.abs(x),
        j = i * 4;
      const torso = region[j],
        arm = region[j + 1],
        leg = region[j + 2],
        foot = region[j + 3];
      const elbow = smooth((86 - Math.abs(d - 437)) / 70);
      const knee = smooth((92 - Math.abs(d - 1078)) / 69);
      const calf = smooth((d - 1018) / 122);
      const sole = smooth((d - 1536) / 27);
      a[j] = torso;
      a[j + 1] = arm * (1 - elbow);
      a[j + 2] = arm * elbow + leg * knee;
      a[j + 3] = leg * (1 - knee) * (1 - calf);
      b[j] = leg * (1 - knee) * calf;
      b[j + 1] = foot * (1 - sole);
      b[j + 2] = foot * sole;
      // Continuous transition into the oblique arm and plantar charts, from fixed neutral mm.
      const k = smooth((t - 175) / 76) * (1 - smooth((d - 779) / 72)),
        h = smooth((d - 1430) / 82);
      const u = x + 0.22 * z,
        v = -d + 0.12 * z;
      q[2 * i] = u + k * (0.68 * z + 0.53 * x + 0.32 * d - u);
      q[2 * i + 1] =
        v + k * (-0.68 * d + 0.4 * x + 0.15 * z - v) + h * (0.76 * (z + 90));
    }
    return { a, b, q };
  }
  function audit(attributes, index) {
    const n = attributes.skinRest.count,
      rows = {},
      sum = new Float32Array(n),
      seen = new Set();
    const channels = [
      attributes.skinPart.array,
      attributes.e04MoreA.array,
      attributes.e04MoreB.array,
    ];
    let uncoveredVertices = 0,
      uncoveredFaces = 0,
      maxError = 0;
    for (let k = 0; k < all.length; k++) {
      const ar = channels[k >> 2],
        c = k % 4;
      let vertices = 0,
        faces = 0;
      for (let i = 0; i < n; i++) {
        const f = ar[4 * i + c];
        if (!Number.isFinite(f) || f < -0.00001)
          throw Error("03 invalid weights");
        sum[i] += f;
        if (f > 0.001) vertices++;
      }
      for (let i = 0; i < index.length; i += 3)
        if (
          ar[4 * index[i] + c] +
            ar[4 * index[i + 1] + c] +
            ar[4 * index[i + 2] + c] >
          0.003
        )
          faces++;
      rows[all[k]] = { vertices, faces };
    }
    for (let i = 0; i < n; i++) {
      maxError = Math.max(maxError, Math.abs(sum[i] - 1));
      if (sum[i] < 0.999) uncoveredVertices++;
      seen.add(attributes.skinId.array[i]);
    }
    for (let i = 0; i < index.length; i += 3)
      if (sum[index[i]] + sum[index[i + 1]] + sum[index[i + 2]] < 2.997)
        uncoveredFaces++;
    if (index.length !== 60816 * 3 || seen.size !== 30455 || maxError > 0.001)
      throw Error("03 P1 coverage / rest topology mismatch");
    return {
      faces: index.length / 3,
      split: n,
      welded: seen.size,
      uncoveredVertices,
      uncoveredFaces,
      maxError,
      rows,
    };
  }
  async function decode(zone) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const channels = [];
    for (const url of zone.maps) {
      const im = new Image();
      im.src = imageURL(url);
      await im.decode();
      if (im.naturalWidth !== 512 || im.naturalHeight !== 512)
        throw Error("03 expected native 512 preview " + zone.id);
      ctx.drawImage(im, 0, 0);
      channels.push(ctx.getImageData(0, 0, 512, 512).data);
    }
    return channels;
  }
  function pack(inputs) {
    const n = 512 * 512,
      C = new Uint8Array(names.length * n * 4),
      N = new Uint8Array(C.length),
      means = [];
    for (let j = 0; j < names.length; j++) {
      const [col, norm, rough] = inputs[j],
        total = [0, 0, 0, 0];
      N.set(norm, j * n * 4);
      for (let i = 0; i < 4 * n; i++)
        total[i % 4] += C[j * n * 4 + i] = i % 4 === 3 ? rough[i - 3] : col[i];
      means.push(total.map((t) => (t / (255 * n)).toFixed(8)));
    }
    return { C, N, means };
  }
  function augment(T, base, more) {
    const src = base.image;
    if (!src?.data || src.width !== 512 || src.height !== 512)
      throw Error("03: expected 512 regional texture array");
    const bytes = new Uint8Array(src.data.length + more.length);
    bytes.set(src.data);
    bytes.set(more, src.data.length);
    const tex = new T.DataArrayTexture(
      bytes,
      512,
      512,
      src.depth + names.length + 1,
    );
    tex.wrapS = base.wrapS;
    tex.wrapT = base.wrapT;
    tex.magFilter = base.magFilter;
    tex.minFilter = base.minFilter;
    tex.generateMipmaps = base.generateMipmaps;
    tex.colorSpace = base.colorSpace;
    tex.needsUpdate = true;
    return tex;
  }
  function inject(sh, depth, means, lib) {
    const header = "varying vec4 r4a,r4b;\n";
    const vs = "#include <begin_vertex>",
      fs = "vec3 chroma=regDiff.rgb-";
    if (!sh.vertexShader.includes(vs) || !sh.fragmentShader.includes(fs))
      throw Error("03: install after Studio04 anatomy.inject");
    sh.vertexShader =
      "attribute vec4 e04MoreA,e04MoreB;\n" +
      header +
      sh.vertexShader.replace(vs, vs + "\n r4a=e04MoreA;r4b=e04MoreB;\n");
    let calls = "";
    for (let k = 0; k < names.length; k++) {
      const w = (k < 4 ? "r4a" : "r4b") + "." + "xyzw"[k % 4];
      calls +=
        "sampleRegion(" +
        w +
        "," +
        (depth + k) +
        ".0," +
        Number(lib[names[k]].mm).toFixed(4) +
        ",vec4(" +
        means[k].join(",") +
        "),rx,ry,regDiff,regMicro,regTint);\n";
      calls +=
        "deltaR+=regionalGain.x*" + w + "*" + offsets[k].toFixed(4) + ";\n";
    }
    sh.fragmentShader = header + sh.fragmentShader.replace(fs, calls + fs);
  }
  function bind(T, g) {
    const att = g.attributes;
    if (
      !att.skinRest ||
      !att.skinPart ||
      !att.skinRegion ||
      !att.skinId ||
      !att.uv
    )
      throw Error("03: 04 full rest attributes unavailable");
    const { a, b, q } = regions(
      att.skinRest.array,
      att.skinPart.array,
      att.skinRegion.array,
    );
    for (const [k, x, d] of [
      ["e04MoreA", a, 4],
      ["e04MoreB", b, 4],
      ["regPt", q, 2],
    ])
      g.setAttribute(k, new T.BufferAttribute(x, d));
    return audit(g.attributes, g.index.array);
  }
  async function attach(T, ctx) {
    const rig = ctx.bodyRig,
      mesh = rig?.skin,
      mat = ctx.mats?.body || mesh?.material;
    if (!mesh || !mat?.map || !mat.roughnessMap || !mat.normalMap)
      throw Error("03: missing 04 mesh or resident maps");
    if (memo.has(mat)) return memo.get(mat);
    const lib = ctx.regional || host.regional;
    const coverage = bind(T, mesh.geometry);
    localBind(T, mesh.geometry);
    const zones = pack(await Promise.all(names.map((k) => decode(lib[k]))));
    await addLocal(zones);
    coverage.detail = "palmar-pedal-v2";
    const hook = mat.onBeforeCompile,
      key = mat.customProgramCacheKey?.call(mat) || "";
    let atlases = null;
    mat.onBeforeCompile = function (sh, r) {
      hook.call(this, sh, r);
      const c = sh.uniforms.regionalC?.value,
        n = sh.uniforms.regionalN?.value;
      if (!c || !n) throw Error("03: missing Studio04 regional samplers");
      if (!atlases) atlases = [augment(T, c, zones.C), augment(T, n, zones.N)];
      sh.uniforms.regionalC = { value: atlases[0] };
      sh.uniforms.regionalN = { value: atlases[1] };
      inject(sh, c.image.depth, zones.means, lib);
      localInject(sh, c.image.depth + names.length);
      coverage.compiledHook = true;
    };
    mat.customProgramCacheKey = () => key + "|E04-fullbody-r4-local2";
    mat.needsUpdate = true;
    rig.setSkinMaterial(mat);
    const result = {
      coverage,
      material: mat,
      update() {
        return coverage;
      },
    };
    memo.set(mat, result);
    return result;
  }
  // Additional packed local fields. R = pressure, G = crease depth, B = cooler bands.
  function localBind(T, g) {
    const p = g.attributes.skinRest.array,
      palm = g.attributes.skinPart.array,
      q = new Float32Array(p.length);
    for (let i = 0; i < p.length; i += 3) {
      const x = Math.abs(p[i]),
        d = -p[i + 1],
        z = p[i + 2],
        s = +(p[i] < 0),
        hand = d < 1030;
      const a = x - 446 - 5 * s,
        b = d - 649 + 4 * s,
        c = z - 92 - 3 * s;
      const u = hand ? 64 - 0.23 * a - 0.29 * b + 0.93 * c : 50 + x - 14 * s;
      const v = hand
        ? 81 + 0.47 * a + 0.8 * b + 0.37 * c
        : 100 - 0.91 * (z - s) + 0.6 * Math.max(1517 - d - 2 * s, 0);
      q[i] =
        (hand
          ? Math.max(1, Math.min(127, u))
          : Math.max(129, Math.min(255, u))) / 256;
      q[i + 1] = Math.max(1, Math.min(255, v)) / 256;
      q[i + 2] = hand
        ? palm[(i / 3) * 4 + 3]
        : smooth((d - 1415) / 70) *
          (1 - 0.78 * smooth((d + 2 * s - 1551) / 16));
    }
    g.setAttribute("e04Local", new T.BufferAttribute(q, 3));
  }
  function localInject(sh, k) {
    const v = "varying vec3 localSkin;\n",
      marker = "vec3 chroma=regDiff.rgb-",
      n =
        "normal=normalize(normal+regionalGain.x*regionalGain.w*scaleR*(ax*regMicro.x+ay*regMicro.y));";
    if (!sh.fragmentShader.includes(n))
      throw Error("03 missing normal injection point");
    sh.vertexShader =
      "attribute vec3 e04Local;\n" +
      v +
      sh.vertexShader.replace(
        "r4a=e04MoreA;",
        "localSkin=e04Local;r4a=e04MoreA;",
      );
    sh.fragmentShader =
      v +
      sh.fragmentShader
        .replace(
          "if(regionalGain.x>0.){",
          `
    vec2 ldx=dFdx(localSkin.xy),ldy=dFdy(localSkin.xy);
    vec3 lp=textureGrad(regionalC,vec3(localSkin.xy,${k}.0),ldx,ldy).rgb*localSkin.z;
    if(regionalGain.x>0.){`,
        )
        .replace(
          marker,
          `
    float blood=lp.r*regionalGain.z;
    rawCol*=max(vec3(.58),vec3(1.)+regionalGain.x*regionalGain.y*
      (blood*vec3(.075,-.102,-.088)+lp.b*vec3(-.092,-.006,.049)-lp.g*vec3(.188,.254,.238)));
    deltaR+=regionalGain.x*dot(lp,vec3(.028,.085,-.019));
    ` + marker,
        )
        .replace(
          n,
          n +
            `
    vec3 sx=normalize(ds+vec3(1.e-10)),sy=normalize(dt+vec3(1.e-10));
    vec2 dl=vec2(dFdx(lp.g),dFdy(lp.g))/max(vec2(.16),256.*vec2(length(ldx),length(ldy)));
    normal=normalize(normal+regionalGain.x*regionalGain.w*.125*(sx*dl.x+sy*dl.y));
    `,
        );
  }
  async function addLocal(zones) {
    const [rgba] = await decode({
      id: "crease-p1",
      maps: ["./maps/palm-sole.webp"],
    });
    for (const tag of ["C", "N"]) {
      const raw = zones[tag],
        dst = new Uint8Array(raw.length + rgba.length);
      dst.set(raw);
      if (tag === "C") dst.set(rgba, raw.length);
      else
        for (let i = raw.length; i < dst.length; i += 4) {
          dst[i] = 128;
          dst[i + 1] = 128;
          dst[i + 2] = 255;
          dst[i + 3] = 255;
        }
      zones[tag] = dst;
    }
  }

  host.EternaSkin04 = Object.freeze({
    localBind,
    localInject,
    attach,
    bind,
    regions,
    audit,
    pack,
    inject,
    names,
    all,
  });
})(globalThis);
