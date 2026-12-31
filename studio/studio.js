const faceKeys = [
  "cheek",
  "nose",
  "eye",
  "lips",
  "ear",
  "neck",
  "scalp",
  "forehead",
];
const bodyKeys = ["neck", "forearm", "hand_back", "palm"];
export const regions = [...new Set([...faceKeys, ...bodyKeys])];

export function mount(M) {
  if (M.three.REVISION !== "181") throw Error("Three r181 required");
  M["zones"] = (() => {
    // Bethany · Studio02 eye-centred millimetres. Sample the undeformed face once.
    // Extra objects (eyes, hair, oral meshes) should bypass the skin overlay entirely.
    // cheek, nose/T, periorbital skin, lip, ear, neck, scalp, exclude.
    function ramp(a, b, x) {
      const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
      return t * t * (3 - 2 * t);
    }
    const sq = (x) => x * x;
    function oval(x, y, w, h, core = 0.5) {
      return ramp(1, core * core, sq(x / w) + sq(y / h));
    }
    function faceZone(x, y, z, nx = 0, ny = 0, nz = 0) {
      if (!Number.isFinite(x + y + z + nx + ny + nz))
        return [0, 0, 0, 0, 0, 0, 0, 1];
      const a = Math.abs(x),
        m = Math.hypot(nx, ny, nz) || 1;
      ny /= m;
      nz /= m;
      const front = ramp(-45, -15, z);
      const peri = oval(a - 33, y + 1, 26, 22, 0.66) * front;
      // Upper/lower lid margins and medial punctum. The two poses have different brow heights.
      const rim = ramp(13, 16.5, a) * ramp(52.5, 49.4, a) * ramp(-17, -11.7, z);
      const arch = 2.25 + 3.6 * oval(a - 33, 0, 17, 1, 0.29);
      const wet =
        rim *
        ramp(arch + 2.3, arch + 0.2, y) *
        ramp(-arch - 6.3, -arch - 4.5, y);
      const globe = ramp(
        16.1,
        14.75,
        Math.hypot(a - 33.1, y - 0.7, z + 13.5) - 1.5 * ramp(-3, -12, z),
      );
      // The low neutral brow and higher portrait brow have distinct curved tails.
      const along = ramp(4, 9.9, a) * ramp(71, 67, a) * ramp(-49, -41, z);
      const high = 19.0 + 1.4 * ramp(33, 48, a) - 7.1 * ramp(54, 68, a);
      const low = 15.3 - 7.4 * ramp(46, 62, a);
      const brow =
        along *
        Math.max(
          ramp(9, 5.35, Math.hypot(y - high, Math.max(0, 14 - a) * 0.65)),
          ramp(8, 4.95, Math.hypot(y - low, Math.max(0, a - 61) * 1.75)),
        );
      // Recessed nostril surfaces face down or in. Avoid painting the external alar ridge.
      const naris =
        oval(a - 8.6, y + 41.1, 7, 7.8, 0.57) *
        ramp(7, 14, z) *
        ramp(32, 26, z);
      const cavity =
        naris * Math.max(ramp(0.58, 0.06, nz), ramp(-0.38, -0.83, ny));
      const mouth = oval(a, y + 70, 32, 19, 0.74);
      const inside =
        mouth *
        Math.max(
          ramp(10 - 0.029 * a * a, 4 - 0.029 * a * a, z),
          ramp(-0.06, -0.72, nz),
        );
      const exclude = Math.max(globe, wet, brow, cavity, inside);
      const ear = oval(z + 92, y + 17, 32, 47, 0.7) * ramp(56, 68, a);
      const neck = ramp(
        -108,
        -140,
        y - 50 * ramp(10, 85, -z) - 16 * ramp(38, 76, a),
      );
      const hairline = 67 - 23 * ramp(23, 66, a) - 52 * ramp(9, 90, -z);
      const scalp = Math.max(
        ramp(hairline - 10, hairline + 8, y),
        ramp(95, 136, -z) * ramp(-94, -45, y),
      );
      const bridge = oval(x, y + 13, 15, 47, 0.4);
      const nose =
        Math.max(
          bridge,
          oval(x, y + 38, 24, 17, 0.66),
          oval(x, y - 34, 45, 35, 0.36),
        ) * front;
      const centre =
        -69.7 - 0.8 * ramp(7, 24, a) + 0.9 * oval(a - 6, 0, 6, 1, 0.1);
      const lips =
        oval(x, y - centre, 26, y > centre ? 7.5 : 9.1, 0.57) * ramp(-5, 3, z);
      let rem = 1 - exclude;
      const e = ear * rem;
      rem -= e;
      const n = neck * rem;
      rem -= n;
      const s = scalp * rem;
      rem -= s;
      const l = lips * rem;
      rem -= l;
      const i = peri * rem;
      rem -= i;
      const t = nose * rem;
      return [rem - t, t, i, l, e, n, s, exclude];
    }

    return { faceZone };
  })();
  M["anatomy"] = (() => {
    const { faceZone } = M["zones"];
    // Object-space coordinates and weights are sampled once on the rest mesh.
    // Deformation changes positions, not the material address.
    const keys = regions;
    const clamp = (t) => Math.max(0, Math.min(1, t));
    async function layers(T, sets) {
      const lib = window.regional;
      const size = 512,
        pixels = size * size;
      const ca = new Uint8Array(keys.length * pixels * 4),
        na = ca.slice();
      const ctx = document
        .createElement("canvas")
        .getContext("2d", { willReadFrequently: true });
      ctx.canvas.width = ctx.canvas.height = size;
      const means = [];
      // Combine roughness with the albedo alpha, two samplers instead of 33.
      for (const [i, key] of keys.entries()) {
        const entry = lib[key];
        if (!entry) throw Error("缺少分区 " + key);
        const [c, n, r] = entry.maps.map((url) => {
          const im = M.textures.get(url);
          ctx.drawImage(im, 0, 0);
          return ctx.getImageData(0, 0, size, size).data;
        });
        const total = [0, 0, 0, 0];
        na.set(n, i * pixels * 4);
        for (let k = 0; k < pixels; k++) {
          const dest = (i * pixels + k) * 4,
            src = k * 4;
          for (let z = 0; z < 4; z++)
            total[z] += ca[dest + z] = z === 3 ? r[src] : c[src + z];
        }
        means.push(total.map((v) => v / (pixels * 255)));
      }
      window.regionMeans = Object.fromEntries(
        keys.map((k, i) => [k, { mm: lib[k].mm, mean: means[i] }]),
      );
      function texture(a) {
        const t = new T.DataArrayTexture(a, size, size, keys.length);
        t.wrapS = t.wrapT = T.RepeatWrapping;
        t.minFilter = T.LinearMipmapLinearFilter;
        t.magFilter = T.LinearFilter;
        t.generateMipmaps = true;
        t.needsUpdate = true;
        return t;
      }
      const intensity = new T.Vector4(),
        seed = new T.Vector2();
      const uni = {
        regionalC: { value: texture(ca) },
        regionalN: { value: texture(na) },
        regionalGain: { value: intensity },
        regionalSeed: { value: seed },
      };
      function bind(g, isFace) {
        let { position, normal, skinRest, skinPart } = g.attributes;
        const rest = skinRest || position,
          coord = new Float32Array(rest.count * 2),
          aa = new Float32Array(rest.count * 4),
          bb = aa.slice();
        for (let i = 0; i < rest.count; i++) {
          const x = rest.getX(i),
            y = rest.getY(i),
            z = rest.getZ(i);
          let u = x + 0.22 * z,
            v = y + 0.12 * z;
          if (isFace) {
            const [c, t, e, l, a, n, s] = faceZone(
                x,
                y,
                z,
                normal.getX(i),
                normal.getY(i),
                normal.getZ(i),
              ),
              f = clamp((y - 7) / 20);
            aa.set([c, t * (1 - f), e, l], i * 4);
            bb.set([a, n, s, t * f], i * 4);
            const edge = clamp((Math.abs(x) - 37) / 36) * clamp((y + 145) / 60);
            u -= Math.sign(x) * edge * (z + 20) * 0.6;
          } else if (skinPart) {
            aa.set(skinPart.array.subarray(4 * i, 4 * i + 4), 4 * i);
            if (Math.abs(x) > 175) {
              u = 0.68 * z + 0.53 * x - 0.32 * y;
              v = 0.68 * y + 0.4 * x + 0.15 * z;
            }
          } else aa[4 * i] = 1;
          coord.set([u, v], 2 * i);
        }
        for (let [attr, val, dim] of [
          ["regA", aa, 4],
          ["regB", bb, 4],
          ["regPt", coord, 2],
        ])
          g.setAttribute(attr, new T.BufferAttribute(val, dim));
      }
      for (let group of sets)
        group.traverse((o) => {
          if (
            o.isMesh &&
            ["face", "body", "04 | neck & hands"].includes(o.name)
          )
            bind(o.geometry, o.name === "face");
        });
      const vary = "varying vec4 zoneA,zoneB; varying vec2 restUV;\n";
      function inject(sh, isFace) {
        Object.assign(sh.uniforms, uni);
        sh.vertexShader =
          "attribute vec4 regA,regB;attribute vec2 regPt;" +
          vary +
          sh.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\n zoneA=regA;zoneB=regB;restUV=regPt;",
          );
        const call = (isFace ? faceKeys : bodyKeys)
          .map((key, index) => {
            const k = keys.indexOf(key),
              mean = means[k].map((x) => x.toFixed(6)).join(",");
            const w = (index < 4 ? "zoneA" : "zoneB") + "." + "xyzw"[index % 4];
            return (
              " sampleRegion(" +
              w +
              "," +
              k +
              ".0," +
              Number(lib[key].mm).toFixed(4) +
              ",vec4(" +
              mean +
              "),rx,ry,regDiff,regMicro,regTint);"
            );
          })
          .join("\n");
        sh.fragmentShader =
          vary +
          `
  uniform highp sampler2DArray regionalC,regionalN;
  uniform vec4 regionalGain;
  uniform vec2 regionalSeed;
  void sampleRegion(float w, float k, float period, vec4 mean,vec2 dx,vec2 dy,inout vec4 diff,inout vec2 micro,inout vec3 tint) {
    if(w<.0001)return;
    vec2 uv=restUV/period+vec2(.42,.53)+regionalSeed;
    uv.y=1.-uv.y;
    vec3 address=vec3(uv,k);
    vec4 tex=textureGrad(regionalC,address,dx/period,dy/period);
    vec3 n=textureGrad(regionalN,address,dx/period,dy/period).xyz*2.-1.;
    diff+=w*(tex-mean);
    micro+=w*n.xy/max(.45,n.z);
    tint+=w*(mean.rgb-vec3(.719,.543,.46));
  }
  ` +
          sh.fragmentShader
            .replace(
              "diffuseColor.rgb*=max(vec3(.001),rawCol);",
              `
    vec4 regDiff=vec4(0.);vec2 regMicro=vec2(0.);vec3 regTint=vec3(0.);
    vec2 rx=dFdx(restUV)*vec2(1.,-1.),ry=dFdy(restUV)*vec2(1.,-1.);
    if(regionalGain.x>0.){
    ` +
                call +
                `
    vec3 chroma=regDiff.rgb-vec3(dot(regDiff.rgb,vec3(.2126,.7152,.0722)));
    vec3 change=regDiff.rgb*1.48+regTint*.18+(regionalGain.z-1.)*chroma*1.6;
    rawCol*=clamp(1.+regionalGain.x*regionalGain.y*change*2.2,.6,1.52);
    deltaR+=regionalGain.x*(regDiff.w*.87+` +
                (isFace
                  ? "dot(zoneA,vec4(.008,-.056,-.018,-.079)) + dot(zoneB,vec4(-.003,.011,.002,-.027))"
                  : "dot(zoneA,vec4(.011,.024,.017,.05))") +
                `);
    }
    diffuseColor.rgb*=max(vec3(.001),rawCol);`,
            )
            .replace(
              "normal = normalize( tbn * mapN );",
              `
    normal = normalize( tbn * mapN );
    vec3 ds=-dFdx(vViewPosition),dt=-dFdy(vViewPosition);
    vec3 rs=cross(dt,normal),rt=cross(normal,ds);
    vec3 ax=rs*rx.x+rt*ry.x,ay=rs*(-rx.y)+rt*(-ry.y);
    float scaleR=inversesqrt(max(1e-12,max(dot(ax,ax),dot(ay,ay))));
    normal=normalize(normal+regionalGain.x*regionalGain.w*scaleR*(ax*regMicro.x+ay*regMicro.y));`,
            );
      }
      return {
        inject,
        update(s) {
          intensity.set(
            s.region / 100,
            s.pigment / 100,
            s.flush / 100,
            s.relief / 100,
          );
          seed.set(
            ((s.grainSeed * 37) % 101) / 101,
            ((s.grainSeed * 59) % 103) / 103,
          );
        },
      };
    }

    return { layers };
  })();
  M["body"] = (() => {
    // Eterna Studio03 / 04. Neutral preview and pose data must be ready.
    // Positions are millimetres about the neutral eye midpoint, Y up, +Z toward camera.
    const { unzlibSync } = M["fflate"];
    const read = (s, C = Uint8Array) =>
      new C(
        unzlibSync(
          Uint8Array.fromBase64
            ? Uint8Array.fromBase64(s)
            : Uint8Array.from(atob(s), (c) => c.charCodeAt(0)),
        ).buffer,
      );
    const u16 = (s) => read(s, Uint16Array),
      f32 = (s) => read(s, Float32Array);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, +v || 0));
    const amount = (s, k) => clamp(s[k], -100, 100) / 100;
    const attrib = (T, g, n, a, d = 3, norm = false) =>
      g.setAttribute(n, new T.BufferAttribute(a, d, norm));
    const chain = [
      "pelvis spine_01 spine_02 spine_03 spine_04 spine_05 neck_01 neck_02 head",
    ];
    for (const h of ["l", "r"]) {
      chain.push(
        "spine_05 " +
          ["clavicle", "upperarm", "lowerarm", "hand", "middle_03"]
            .map((k) => k + "_" + h)
            .join(" "),
      );
      chain.push(
        "pelvis " +
          ["thigh", "calf", "foot", "ball"].map((k) => k + "_" + h).join(" "),
      );
    }
    const bones = chain.flatMap((row) =>
      row.split(" ").flatMap((k, i, a) => (i ? [a[i - 1], k] : [])),
    );
    // Nearest real body vertex at rest, then track its index through every shape and pose.
    const controls = [
      ["Height", "身高", [105, -1520, -10], "bodyHeight"],
      ["Shoulder", "肩宽", [194, -242, -66], "bodyShoulder"],
      ["Hip", "髋宽", [161, -695, -34], "bodyHip"],
      ["Fat", "体脂", [-121, -516, -17], "bodyFat"],
      ["Deltoid", "三角肌", [-195, -257, -55]],
      ["Arm", "上臂", [244, -339, -65]],
      ["Forearm", "前臂", [366, -498, -20]],
      ["Chest", "胸肌", [69, -326, 21]],
      ["Abs", "腹肌", [25, -474, 20]],
      ["Back", "背肌", [-82, -325, -182]],
      ["Glute", "臀肌", [79, -702, -185]],
      ["Thigh", "大腿", [99, -820, 0]],
      ["Calf", "小腿", [-103, -1214, -148]],
    ];
    function area(a, i, j, k) {
      i *= 3;
      j *= 3;
      k *= 3;
      const x = a[j] - a[i],
        y = a[j + 1] - a[i + 1],
        z = a[j + 2] - a[i + 2],
        u = a[k] - a[i],
        v = a[k + 1] - a[i + 1],
        w = a[k + 2] - a[i + 2];
      return Math.hypot(y * w - z * v, z * u - x * w, x * v - y * u);
    }
    function installBody(T, group) {
      const D = window.eternaBody,
        old = group.getObjectByName("body");
      if (!D || !old) throw Error("Missing body poses or neutral geometry");
      if (group.userData.eternaRig04) return group.userData.eternaRig04;
      const root = new T.Group();
      root.name = "Studio04";
      const tri = u16(D.top),
        map = u16(D.map),
        index = u16(D.index),
        skin = read(D.skin),
        seam = u16(D.seam),
        uv = f32(D.uv);
      const rest = f32(D.poses[0].p),
        xyz = rest.slice(),
        p = new Float32Array(map.length * 3),
        n = p.slice();
      const src = old.geometry.attributes;
      // Match coordinates to the existing Neutral export, including float32 rounding and AO.
      const anchors = new Map();
      for (const i of seam) {
        let best = Infinity,
          q = -1;
        for (let j = 0; j < src.position.count; j++) {
          const d =
            (src.position.getX(j) - rest[3 * i]) ** 2 +
            (src.position.getY(j) - rest[3 * i + 1]) ** 2 +
            (src.position.getZ(j) - rest[3 * i + 2]) ** 2;
          if (d < best) {
            q = j;
            best = d;
          }
        }
        if (best < 0.0004) anchors.set(i, q);
      }
      const attr = (g, k, a, d, norm) => attrib(T, g, k, a, d, norm);
      const weld = new T.BufferGeometry();
      attr(weld, "position", xyz);
      weld.setIndex(new T.BufferAttribute(tri, 1));
      const clothGeo = new T.BufferGeometry(),
        skinGeo = new T.BufferGeometry();
      attr(clothGeo, "position", p);
      attr(clothGeo, "normal", n);
      attr(clothGeo, "uv", uv, 2);
      for (const k of ["position", "normal", "uv"])
        skinGeo.setAttribute(k, clothGeo.attributes[k]);
      const lists = [[], []];
      for (let i = 0; i < skin.length; i++)
        lists[skin[i]].push(index[3 * i], index[3 * i + 1], index[3 * i + 2]);
      clothGeo.setIndex(lists[0]);
      skinGeo.setIndex(lists[1]);
      // Immutable material coordinates, indexed by welded ID so chart copies agree.
      const skinRest = new Float32Array(p.length),
        skinPart = new Float32Array(map.length * 4);
      const zones = f32(D.skinPart); // neck, distal forearm, dorsum, palm
      const ao = new Uint8Array(p.length).fill(255),
        mix = new Uint8Array(map.length).fill(255),
        colors = read(D.color),
        clothColors = new Uint8Array(p.length);
      for (let i = 0; i < map.length; i++) {
        const v = map[i],
          j = anchors.get(v);
        if (j !== undefined) {
          mix[i] = 0;
          ao.fill(
            Math.round(255 * (src.color?.getX(j) ?? 1)),
            3 * i,
            3 * i + 3,
          );
        }
        for (let k = 0; k < 3; k++) {
          clothColors[3 * i + k] = colors[3 * v + k];
          skinRest[3 * i + k] = rest[3 * v + k];
        }
        for (let k = 0; k < 4; k++) skinPart[4 * i + k] = zones[4 * v + k];
      }
      attr(skinGeo, "skinRest", skinRest, 3);
      attr(skinGeo, "skinPart", skinPart, 4);
      attr(skinGeo, "seamWeight", mix, 1, true);
      attr(skinGeo, "color", ao, 3, true);
      attr(clothGeo, "color", clothColors, 3, true);
      const solid = (color, vertexColors = false) =>
        new T.MeshStandardMaterial({
          color,
          vertexColors,
          roughness: 0.79,
          side: T.DoubleSide,
          metalness: 0,
        });
      // Keep the collar, waist, cuffs and sock boundaries readable even in diagnostic views.
      const fabric = clothGeo.attributes.color,
        grayValues = new Uint8Array(p.length);
      for (let i = 0; i < p.length; i += 3) {
        const level = Math.min(
          181,
          32 +
            0.55 * clothColors[i] +
            1.55 * clothColors[i + 1] +
            0.48 * clothColors[i + 2],
        );
        grayValues.fill(level, i, i + 3);
      }
      const monochrome = new T.BufferAttribute(grayValues, 3, true);
      const kit = solid(0xffffff, true),
        graySkin = solid(0xbec0be),
        dark = solid(0x92a4b6, true);
      function mesh(name, g, mat) {
        const o = new T.Mesh(g, mat);
        o.name = name;
        o.castShadow = o.receiveShadow = true;
        root.add(o);
        return o;
      }
      const suit = mesh("04 | training set", clothGeo, kit),
        hands = mesh("04 | neck & hands", skinGeo, old.material);
      const lines = new T.BufferGeometry(),
        lineP = new Float32Array(3 * bones.length);
      attr(lines, "position", lineP);
      const skel = new T.LineSegments(
        lines,
        new T.LineBasicMaterial({
          color: 0x79fff1,
          depthTest: false,
          depthWrite: false,
          transparent: true,
        }),
      );
      const joints = new T.Points(
        lines,
        new T.PointsMaterial({
          color: 0xffdc91,
          size: 6,
          sizeAttenuation: false,
          depthTest: false,
          depthWrite: false,
          transparent: true,
        }),
      );
      skel.renderOrder = 20;
      joints.renderOrder = 21;
      root.add(skel, joints);
      const heatG = new T.BufferGeometry(),
        hp = new Float32Array(tri.length * 3),
        hc = new Uint8Array(hp.length);
      attr(heatG, "position", hp);
      attr(heatG, "color", hc, 3, true);
      const heat = mesh(
        "04 | triangle area / rest",
        heatG,
        new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
      );
      const ratio = new Float32Array(skin.length),
        ref = ratio.slice();
      for (let f = 0; f < ref.length; f++)
        ref[f] = area(rest, tri[f * 3], tri[f * 3 + 1], tri[f * 3 + 2]);
      heat.userData.areaRatio = ratio;
      function stress() {
        for (let f = 0; f < ref.length; f++) {
          const a = 3 * f,
            r = (ratio[f] =
              ref[f] > 1e-7
                ? area(xyz, tri[a], tri[a + 1], tri[a + 2]) / ref[f]
                : 1);
          const s = clamp(Math.log2(Math.max(0.001, r)) * 1.65, -1, 1);
          const R = 26 + 229 * Math.max(0, s),
            G = 147 - 118 * Math.abs(s),
            B = 107 + 143 * Math.max(0, -s) - 93 * Math.max(0, s);
          for (let v = a; v < a + 3; v++) {
            const i = 3 * v,
              j = 3 * tri[v];
            hp[i] = xyz[j];
            hp[i + 1] = xyz[j + 1];
            hp[i + 2] = xyz[j + 2];
            const ink = skin[f] ? 1 : Math.min(1, 0.74 + colors[j + 1] / 112);
            hc[i] = R * ink;
            hc[i + 1] = G * ink;
            hc[i + 2] = B * ink;
          }
        }
        heatG.attributes.position.needsUpdate =
          heatG.attributes.color.needsUpdate = true;
        heatG.computeBoundingSphere();
      }
      const ids = [],
        handles = controls.map(([id, label, v, key]) => {
          let min = Infinity,
            ix = 0;
          for (let i = 0; i < rest.length; i += 3) {
            const d =
              (rest[i] - v[0]) ** 2 +
              (rest[i + 1] - v[1]) ** 2 +
              (rest[i + 2] - v[2]) ** 2;
            if (d < min) {
              min = d;
              ix = i;
            }
          }
          ids.push(ix);
          const k = key || "muscle" + id;
          return {
            id: k,
            label,
            point: v.slice(),
            x: k,
            y: k,
            sign: id === "Height" ? -1 : Math.sign(v[0]),
          };
        });
      let last = "",
        mode = -1,
        active = -1,
        base,
        fields;
      function update(params = {}) {
        const pose = Math.round(clamp(params.pose, 0, 2)),
          inspect = Math.round(clamp(params.inspect, 0, 3));
        const values = D.keys.map((k) => amount(params, k)),
          height = amount(params, "bodyHeight") * 0.09;
        const stamp = [pose, height, ...values].join(",");
        if (stamp === last && mode === inspect) return;
        const shape = D.poses[pose];
        if (pose !== active) {
          base = pose ? f32(shape.p) : rest;
          fields = D.keys.map((k) => read(shape.fields[k], Int16Array));
          active = pose;
        }
        if (stamp !== last) {
          xyz.set(base);
          for (let j = 0; j < fields.length; j++)
            if (values[j]) {
              const field = fields[j],
                gain = values[j] / 64;
              for (let i = 0; i < xyz.length; i++) xyz[i] += field[i] * gain;
            }
          const scaleY = (y) => y + height * Math.min(0, y + 275);
          for (let i = 1; i < xyz.length; i += 3) xyz[i] = scaleY(xyz[i]);
          for (const [i, j] of anchors) {
            xyz[i * 3] = src.position.getX(j);
            xyz[i * 3 + 1] = src.position.getY(j);
            xyz[i * 3 + 2] = src.position.getZ(j);
          }
          weld.computeVertexNormals();
          const normals = weld.attributes.normal.array;
          for (let i = 0; i < map.length; i++) {
            const j = 3 * map[i],
              k = 3 * i;
            for (let l = 0; l < 3; l++) {
              p[k + l] = xyz[j + l];
              n[k + l] = normals[j + l];
            }
            const u = anchors.get(map[i]);
            if (u !== undefined && src.normal) {
              n[k] = src.normal.getX(u);
              n[k + 1] = src.normal.getY(u);
              n[k + 2] = src.normal.getZ(u);
            }
          }
          clothGeo.attributes.position.needsUpdate =
            clothGeo.attributes.normal.needsUpdate = true;
          for (const g of [skinGeo, clothGeo]) {
            g.computeBoundingSphere();
            g.computeBoundingBox();
          }
          handles.forEach((h, i) => {
            for (let j = 0; j < 3; j++) h.point[j] = xyz[ids[i] + j];
          });
          bones.forEach((k, i) => {
            const [x, y, z] = shape.j[k],
              arm = /upperarm|lowerarm|hand|middle/.test(k),
              leg = /thigh|calf|foot|ball/.test(k);
            const dx = arm
              ? 28 * amount(params, "bodyShoulder")
              : leg
                ? 12 *
                  amount(params, "bodyHip") *
                  Math.exp(-(((y + 695) / 232) ** 2))
                : 0;
            lineP.set([x + (k.endsWith("_l") ? dx : -dx), scaleY(y), z], 3 * i);
          });
          lines.attributes.position.needsUpdate = true;
          lines.computeBoundingSphere();
        }
        if (inspect === 3) stress();
        heat.visible = inspect === 3;
        suit.visible = hands.visible = !heat.visible;
        skel.visible = joints.visible = inspect === 2;
        clothGeo.setAttribute("color", inspect === 0 ? fabric : monochrome);
        suit.material = inspect === 2 ? dark : kit;
        hands.material = inspect === 1 ? graySkin : old.material;
        mode = inspect;
        last = stamp;
      }
      update();
      old.visible = false;
      group.add(root);
      root.userData.seamMatches = anchors.size;
      return (group.userData.eternaRig04 = { handles, update });
    }

    return { installBody };
  })();
  M["face"] = (() => {
    // Studio02 · Bethany, millimetres in the eye-centred space of the portrait.
    // name, label, centre xyz, falloff radii, X/Y fields, travel (mm), bilateral.
    const controls = [
      [
        "inner",
        "内眼角",
        20,
        -1,
        -5,
        12,
        10,
        12,
        "innerX",
        "innerY",
        2.2,
        2,
        1,
      ],
      [
        "outer",
        "外眼角",
        46,
        -1,
        -9,
        16,
        13,
        17,
        "outerX",
        "outerY",
        3.6,
        3.6,
        1,
      ],
      [
        "upper",
        "上眼睑",
        33,
        4.3,
        1,
        17,
        10,
        13,
        "upperX",
        "upperY",
        1.7,
        2.1,
        1,
      ],
      [
        "lower",
        "下眼睑",
        34,
        -5.8,
        -1.8,
        17,
        11,
        13,
        "lowerX",
        "lowerY",
        1.6,
        1.9,
        1,
      ],
      ["browIn", "眉头", 17, 19, 11, 20, 13, 17, "browInX", "browInY", 4, 4, 1],
      ["brow", "眉峰", 42, 20, 3, 25, 16, 20, "browX", "browY", 5, 6, 1],
      [
        "browEnd",
        "眉尾",
        58,
        19,
        -9,
        18,
        15,
        18,
        "browEndX",
        "browEndY",
        4,
        5,
        1,
      ],
      ["wing", "鼻翼", 16, -43, 15, 15, 14, 17, "wingX", "wingY", 3.4, 2.6, 1],
      ["nose", "鼻尖", 0, -36, 32, 22, 30, 26, "noseX", "noseY", 4, 5, 0],
      ["corner", "嘴角", 24, -70, 3, 19, 18, 20, "cornerX", "cornerY", 5, 5, 1],
      [
        "topLip",
        "上唇",
        0,
        -65,
        15,
        26,
        11,
        15,
        "topLipX",
        "topLipY",
        3,
        2.3,
        0,
      ],
      [
        "bottomLip",
        "下唇",
        0,
        -76,
        11,
        27,
        13,
        16,
        "bottomLipX",
        "bottomLipY",
        3,
        2.5,
        0,
      ],
      ["cheek", "颧颊", 55, -23, -6, 38, 35, 37, "cheekX", "cheekY", 6, 6, 1],
      ["jaw", "下颌", 51, -77, -23, 41, 42, 47, "jawX", "jawY", 7, 6, 1],
      ["chin", "下巴", 0, -109, 4, 48, 33, 36, "chinX", "chinY", 5, 7, 0],
    ];
    const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
    function smooth(t) {
      t = clamp(t);
      return t * t * (3 - 2 * t);
    }
    const value = (v) => clamp(Number(v) || 0, -100, 100) * 0.01;
    const sq = (x) => x * x;
    function records(group) {
      const mesh = {};
      for (const obj of group.children) {
        if (
          ![
            "face",
            "scleraL",
            "scleraR",
            "brow",
            "lash",
            "tear",
            "cartilage",
          ].includes(obj.name)
        )
          continue;
        const g = obj.geometry,
          p = g.attributes.position,
          n = g.attributes.normal;
        mesh[obj.name] = {
          g,
          p,
          n,
          v: p.array.slice(),
          norm: n?.array.slice(),
        };
      }
      return mesh;
    }
    // Preserve welded shading across UV splits. Add only the change in face normals to
    // the original artist normals, including the original soft neck transition.
    function normalUpdater({ g, p, n, v, norm }) {
      if (!n || !g.index) return () => {};
      const ix = g.index.array,
        keys = new Map(),
        ids = new Uint32Array(v.length / 3);
      for (let j = 0; j < v.length; j += 3) {
        const k = v[j] + "," + v[j + 1] + "," + v[j + 2];
        if (!keys.has(k)) keys.set(k, j);
        ids[j / 3] = keys.get(k);
      }
      const arr = new Float32Array(v.length),
        base = arr.slice(),
        scale = norm instanceof Int8Array ? 127 : 1;
      function accumulate(src, out) {
        out.fill(0);
        for (let t = 0; t < ix.length; t += 3) {
          let i = ix[t] * 3,
            j = ix[t + 1] * 3,
            k = ix[t + 2] * 3;
          const a = src[j] - src[i],
            b = src[j + 1] - src[i + 1],
            c = src[j + 2] - src[i + 2],
            d = src[k] - src[i],
            e = src[k + 1] - src[i + 1],
            f = src[k + 2] - src[i + 2];
          const x = b * f - c * e,
            y = c * d - a * f,
            z = a * e - b * d;
          for (let m = t; m < t + 3; m++) {
            let q = ids[ix[m]];
            out[q] += x;
            out[q + 1] += y;
            out[q + 2] += z;
          }
        }
      }
      accumulate(v, base);
      return (reset) => {
        if (reset) n.array.set(norm);
        else {
          accumulate(p.array, arr);
          for (let i = 0; i < v.length; i += 3) {
            const q = ids[i / 3],
              a = base[q],
              b = base[q + 1],
              c = base[q + 2],
              x = arr[q],
              y = arr[q + 1],
              z = arr[q + 2];
            if (a === x && b === y && c === z) {
              n.array[i] = norm[i];
              n.array[i + 1] = norm[i + 1];
              n.array[i + 2] = norm[i + 2];
              continue;
            }
            const s =
              a * norm[i] + b * norm[i + 1] + c * norm[i + 2] < 0 ? -1 : 1;
            const f = s / (Math.sqrt(a * a + b * b + c * c) || 1),
              h = s / (Math.sqrt(x * x + y * y + z * z) || 1);
            const A = norm[i] / scale + x * h - a * f,
              B = norm[i + 1] / scale + y * h - b * f,
              C = norm[i + 2] / scale + z * h - c * f;
            const l = scale / (Math.sqrt(A * A + B * B + C * C) || 1);
            n.array[i] = l * A;
            n.array[i + 1] = l * B;
            n.array[i + 2] = l * C;
          }
        }
        n.needsUpdate = true;
      };
    }
    // Project signed triangle area in the moving medial lid folds. Reference is
    // the undeformed surface, not the last animation frame. UV twins share a point.
    function canthusGuard({ g, v }) {
      const index = g.index.array,
        points = new Map(),
        twins = [],
        faces = [];
      const id = new Map();
      for (let i = 0; i < v.length; i += 3) {
        const a = Math.abs(v[i]);
        if (
          a < 14 ||
          a > 33 ||
          Math.abs(v[i + 1]) > 12 ||
          v[i + 2] < -17 ||
          v[i + 2] > 12
        )
          continue;
        const key = v[i] + "," + v[i + 1] + "," + v[i + 2];
        if (!points.has(key)) points.set(key, i);
        else twins.push([i, points.get(key)]);
        id.set(i / 3, points.get(key));
      }
      function crossNormal(p, a, b, c) {
        const x = p[b] - p[a],
          y = p[b + 1] - p[a + 1],
          z = p[b + 2] - p[a + 2];
        const u = p[c] - p[a],
          w = p[c + 1] - p[a + 1],
          h = p[c + 2] - p[a + 2];
        return [y * h - z * w, z * u - x * h, x * w - y * u];
      }
      for (let i = 0; i < index.length; i += 3) {
        const a = id.get(index[i]),
          b = id.get(index[i + 1]),
          c = id.get(index[i + 2]);
        if (a == null || b == null || c == null) continue;
        const [x, y, z] = crossNormal(v, a, b, c),
          mag = Math.sqrt(x * x + y * y + z * z);
        if (mag > 1e-7)
          faces.push({ a, b, c, nx: x / mag, ny: y / mag, nz: z / mag, mag });
      }
      return (p) => {
        for (let step = 0; step < 12; step++) {
          let changed = false;
          for (let i = 0; i < faces.length; i++) {
            const { a, b, c, nx, ny, nz, mag } = faces[i];
            const [x, y, z] = crossNormal(p, a, b, c),
              len = Math.sqrt(x * x + y * y + z * z);
            const deficit = 0.1 * mag + 0.16 * len - (nx * x + ny * y + nz * z);
            if (deficit < 1e-5 * mag) continue;
            const h = 0.16 / Math.max(1e-9, len),
              u = nx - h * x,
              w = ny - h * y,
              t = nz - h * z;
            const gradient = (j, k) => {
              const X = p[j] - p[k],
                Y = p[j + 1] - p[k + 1],
                Z = p[j + 2] - p[k + 2];
              return [Y * t - Z * w, Z * u - X * t, X * w - Y * u];
            };
            const da = gradient(b, c),
              db = gradient(c, a),
              dc = gradient(a, b);
            const norm = (q) => q[0] * q[0] + q[1] * q[1] + q[2] * q[2];
            const amount = deficit / (norm(da) + norm(db) + norm(dc) + 1e-12);
            for (let k = 0; k < 3; k++) {
              p[a + k] += amount * da[k];
              p[b + k] += amount * db[k];
              p[c + k] += amount * dc[k];
            }
            changed = true;
          }
          if (!changed) break;
        }
        for (const [i, j] of twins)
          for (let k = 0; k < 3; k++) p[i + k] = p[j + k];
      };
    }
    function installFace(T, group) {
      const mesh = records(group),
        face = mesh.face;
      if (!face) throw new Error("installFace requires the face surface");
      const handles = [],
        nodes = [],
        eyes = [];
      for (const e of [mesh.scleraL, mesh.scleraR]) {
        if (!e) continue;
        const lo = [Infinity, Infinity, Infinity],
          hi = lo.map((n) => -n);
        e.v.forEach((x, i) => {
          const k = i % 3;
          lo[k] = Math.min(x, lo[k]);
          hi[k] = Math.max(x, hi[k]);
        });
        const [x, y, z] = lo.map((a, i) => (a + hi[i]) / 2);
        const center = { x, y, z };
        eyes[+(center.x > 0)] = { ...e, center };
      }
      const v = face.v;
      for (const [
        id,
        label,
        x,
        y,
        z,
        rx,
        ry,
        rz,
        kx,
        ky,
        dx,
        dy,
        pair,
      ] of controls) {
        for (const sign of pair ? [-1, 1] : [1]) {
          const side = pair ? (sign < 0 ? "L" : "R") : "";
          let index = 0,
            best = Infinity;
          for (let i = 0; i < v.length; i += 3) {
            const dist =
              sq(v[i] - x * sign) + sq(v[i + 1] - y) + 0.32 * sq(v[i + 2] - z);
            if (dist < best) {
              index = i;
              best = dist;
            }
          }
          const point = Array.from(v.subarray(index, index + 3));
          handles.push({
            id: id + side,
            label: (side === "L" ? "左" : side ? "右" : "") + label,
            point,
            x: kx,
            y: ky,
            sign,
          });
          nodes.push({
            id,
            index,
            point,
            side,
            kx,
            ky,
            x: x * sign,
            y,
            z,
            rx,
            ry,
            rz,
            dx: dx * sign,
            dy,
          });
        }
      }
      // Shape weights are evaluated once at rest. Hair ribbons use a common root and
      // rotate about that root on closure, so their tips never sample the other lid.
      const gap = [
        0, 0.4, 2.2, 4.3, 6, 7.8, 9.2, 9.9, 9.9, 9.5, 9, 7.8, 6.65, 5.05, 2.9,
        0,
      ];
      // Neutral sits lower and has a larger fissure. Read the actual wet rim on each side.
      const lower = [-5.75, -5.75],
        rim = mesh.tear?.v;
      if (rim)
        for (let i = 0; i < rim.length; i += 3) {
          const side = +(rim[i] > 0);
          lower[side] = Math.min(lower[side], rim[i + 1]);
        }
      const limitFold = canthusGuard(face);
      const jobs = [];
      for (const [name, o] of Object.entries(mesh)) {
        if (name.startsWith("sclera")) continue;
        const { g, p, v } = o,
          opt = g.attributes.opt?.array,
          dir = g.attributes.fiber;
        const updateNormal = normalUpdater(o),
          points = [];
        for (let j = 0, end = 0; j < v.length; j = end) {
          end = j + 3;
          if (opt) {
            end = j + 6;
            while (end < v.length && opt[end + 2] > 0) end += 6;
          }
          const x = v[j],
            y = v[j + 1],
            z = v[j + 2],
            a = Math.abs(x),
            side = +(x > 0),
            links = [];
          if (y > 41 || y < -144 || z < -72) continue;
          for (const n of nodes) {
            if (n.side && n.side !== (side ? "R" : "L")) continue;
            let w =
              1 -
              sq((x - n.x) / n.rx) -
              sq((y - n.y) / n.ry) -
              sq((z - n.z) / n.rz);
            if (w > 0) {
              if (n.id === "upper") w *= smooth((y + 2) / 4);
              if (n.id === "lower") w *= smooth((1 - y) / 4);
              links.push([n, w * w]);
            }
          }
          // Projected lid separation at 2 mm intervals from the two canthi.
          // Displace a band of skin with each margin instead of collapsing it to a line.
          const u = clamp((a - 18) * 0.5, 0, 15),
            k = Math.min(14, Math.floor(u)),
            t = u - k;
          const sink = clamp(-lower[side] - 5.75, 0, 1.1);
          const mid =
            -1.37 -
            sink * 0.76 +
            0.98 * Math.sin(Math.PI * clamp((a - 19) / 24)) -
            0.55 * smooth((a - 37) / 9);
          const up = y > mid,
            depth = smooth((z + 12 + 4 * smooth((a - 38) / 7)) / 9),
            fade = smooth((15 - Math.abs(y + sink * 0.6)) / 9.5);
          const lid =
            depth * fade * smooth((a - 16) / 7) * smooth((51 - a) / 6);
          if (!links.length && !lid) continue;
          const width =
            (gap[k] * (1 - t) + gap[k + 1] * t) * (1 + sink * 0.073) +
            sink * 0.72 * Math.exp(-sq((a - 23) / 3));
          const half =
            1.5 +
            2.4 * smooth((-z - 3.6) / 6) -
            0.97 * smooth((a - 41) / 4) +
            2.7 * sink * smooth((28 - a) / 5) * smooth((-z - 2.1) / 2.6);
          const fold = smooth(0.5 + (0.5 * (y - mid)) / half);
          const move = width * (0.205 - fold) * depth * fade;
          points.push({ j, end, x, y, z, links, lid, up, side, move });
        }
        jobs.push((blink, reset) => {
          const dst = p.array;
          if (reset) dst.set(v);
          else
            for (const q of points) {
              const { j, end, x, y, z, links, lid, up, side, move } = q,
                a = Math.abs(x);
              let dx = 0,
                dy = 0,
                dz = 0;
              for (let k = 0; k < links.length; k++) {
                const [n, w] = links[k],
                  b =
                    n.id === "upper" || n.id === "lower" ? 1 - blink * lid : 1;
                dx += n.X * w * b;
                dy += n.Y * w * b;
                dz += n.Z * w;
              }
              if (lid) {
                // Roll over the front of the globe. Preserve the thickness of each layer.
                const cy = eyes[side]?.center.y ?? 2,
                  cx = eyes[side]?.center.x ?? (side ? 33 : -33);
                dy += move * blink;
                const r = 14.7,
                  base = sq(r) - sq(x - cx) - sq(y - cy),
                  now = sq(r) - sq(x + dx - cx) - sq(y + dy - cy);
                dz +=
                  clamp(
                    Math.sqrt(Math.max(15, now)) -
                      Math.sqrt(Math.max(15, base)),
                    -3,
                    4,
                  ) *
                    lid +
                  blink *
                    lid *
                    (0.44 +
                      0.75 * smooth((a - 38) / 6) +
                      0.35 * smooth((27 - a) / 5));
              }
              const turn = name === "lash" && up ? blink * lid * 1.12 : 0,
                cs = Math.cos(turn),
                sn = Math.sin(turn);
              for (let i = j; i < end; i += 3) {
                dst[i] = v[i] + dx;
                dst[i + 1] = y + dy + (v[i + 1] - y) * cs - (v[i + 2] - z) * sn;
                dst[i + 2] = z + dz + (v[i + 2] - z) * cs + (v[i + 1] - y) * sn;
              }
            }
          if (name === "face" && blink > 0) limitFold(dst);
          if (dir) {
            for (let i = 0; i < v.length; i += 6) {
              const lo = opt[i + 2] === 0 ? i : i - 6,
                hi = opt[i + 2] === 1 ? i : i + 6;
              for (let k = 0; k < 3; k++)
                dir.array[i + 3 + k] = dir.array[i + k] =
                  dst[hi + k] - dst[lo + k];
            }
            dir.needsUpdate = true;
          }
          p.needsUpdate = true;
          updateNormal(reset);
        });
      }
      let last = "",
        lastGaze = "0,0";
      function update(params = {}) {
        const blink = clamp(value(params.blink)),
          gx = value(params.gazeX),
          gy = value(params.gazeY);
        const gaze = gx + "," + gy;
        if (lastGaze !== gaze) {
          const sx = Math.sin(gx * 0.42),
            cx = Math.cos(gx * 0.42),
            sy = Math.sin(gy * 0.29),
            cy = Math.cos(gy * 0.29);
          function turn(src, dst, ox, oy, oz) {
            for (let i = 0; i < src.length; i += 3) {
              let x = src[i] - ox,
                y = src[i + 1] - oy,
                z = src[i + 2] - oz,
                b = z * cy - y * sy;
              dst[i] = ox + x * cx + b * sx;
              dst[i + 1] = oy + y * cy + z * sy;
              dst[i + 2] = oz + b * cx - x * sx;
            }
          }
          for (const e of eyes)
            if (e) {
              const { p, v, n, norm, center } = e;
              turn(v, p.array, center.x, center.y, center.z);
              if (n) {
                turn(norm, n.array, 0, 0, 0);
                n.needsUpdate = true;
              }
              p.needsUpdate = true;
            }
          lastGaze = gaze;
        }
        const state = [blink];
        for (const n of nodes) {
          const get = (k) => value(params[k + n.side] ?? params[k]);
          n.X = n.dx * get(n.kx);
          n.Y = n.dy * get(n.ky);
          n.Z =
            n.id === "nose"
              ? 6 * value(params.noseZ)
              : n.id === "cheek"
                ? n.X * (n.side === "L" ? -0.32 : 0.32)
                : 0;
          state.push(n.X, n.Y, n.Z);
        }
        const key = state.join(",");
        if (last === key) return;
        const reset = !state.some(Boolean);
        if (!reset || last) for (const job of jobs) job(blink, reset);
        last = key;
        for (const { index, point } of nodes)
          for (let i = 0; i < 3; i++) point[i] = face.p.array[index + i];
      }
      return { handles, update };
    }

    return { installFace };
  })();
  M["occlusion"] = (() => {
    // Eye-frame mm. Sample the resting cloud once; attach light to the strand so
    // neither camera motion nor dragging a slider can make the shadow field crawl.
    function ambient(g, T) {
      const p = g.attributes.position.array,
        opt = g.attributes.opt?.array;
      const w = 112,
        h = 128,
        d = 96,
        m = w * h,
        a = new Float32Array(m * d);
      const f = new Uint8Array(p.length / 3);
      // Trilinear splats, then the same reconstruction filter on the incident sky.
      // Skip outliers rather than wrapping neighbours into another row or slice.
      function voxel(i, write) {
        const x = 54 + p[i] * 0.25,
          y = 38 - p[i + 1] * 0.25,
          z = 70 + p[i + 2] * 0.25;
        const X = Math.floor(x),
          Y = Math.floor(y),
          Z = Math.floor(z),
          j = X + w * Y + m * Z;
        if (X < 1 || Y < 1 || Z < 1 || X > w - 3 || Y > h - 3 || Z > d - 3)
          return 0.76;
        const u = x - X,
          v = y - Y,
          t = z - Z;
        const size =
          opt && write ? Math.min(1.22, 0.33 + 8 * Math.abs(opt[i])) : 1;
        let value = 0;
        for (let k = 0; k < 4; k++) {
          const l = j + (k & 1) * w + (k >> 1) * m,
            weight = (k & 1 ? v : 1 - v) * (k > 1 ? t : 1 - t);
          if (write) {
            a[l] += weight * (1 - u) * size;
            a[l + 1] += weight * u * size;
          } else value += weight * (field[l] * (1 - u) + field[l + 1] * u);
        }
        return value;
      }
      const field = new Float32Array(a.length);
      for (let i = 0; i < p.length; i += 6) voxel(i, true);
      for (let z = 1; z < d - 1; z++)
        for (let y = 1; y < h - 1; y++)
          for (let x = 1; x < w - 1; x++) {
            const j = x + y * w + z * m;
            let mass = 0.36 * (a[j] + 0.5 * (a[j - 1] + a[j + 1]));
            for (let k = 1; k <= 7; k++) {
              const l = j + k * (m - w);
              if (k > x || x + k >= w || y < k || z + k >= d) break;
              mass += (a[l] + a[l - k] + a[l + k] + a[l + w * k]) / (1 + k);
            }
            field[j] = 1 / (1 + 0.0135 * mass);
          }
      for (let i = 0; i < p.length; i += 6)
        f[i / 3] = f[i / 3 + 1] = Math.round(255 * voxel(i, false));
      g.setAttribute("skyVisibility", new T.BufferAttribute(f, 1, true));
    }

    return { ambient };
  })();
  M["groom"] = (() => {
    const { ambient } = M["occlusion"];
    const T = M["three"];
    const { unzlibSync } = M["fflate"];
    const read = (k, F = Uint8Array) =>
      new F(
        unzlibSync(
          Uint8Array.fromBase64
            ? Uint8Array.fromBase64(k)
            : Uint8Array.from(atob(k), (c) => c.charCodeAt(0)),
        ).buffer,
      );
    // Preview coordinates are millimetres in the eye frame (+Y up, +Z toward camera).
    // Share the dye with the two fine hair passes, scoped to this renderer's sun.
    const dyes = new WeakMap();
    function dye(sun) {
      if (!dyes.has(sun)) dyes.set(sun, { value: new T.Color(0x50301e) });
      return dyes.get(sun);
    }
    // BEGIN common style_core.js (embedded for the Studio04 single-page assembler)
    const clamp = (x) => Math.min(1, Math.max(0, x));
    function ease(x) {
      x = clamp(x);
      return x * x * (3 - 2 * x);
    }
    const slider = (x) => Math.max(-1, Math.min(1, (Number(x) || 0) / 100));
    const shaft = (w, t) =>
      (0.023 + 0.112 * Math.min(1, w / 0.016)) *
      (1 - 0.9 * Math.pow(t, 3.5)) *
      (0.09 + 0.91 * ease(t / 0.115));
    // Common millimetre solver for the web ribbon and the offline centreline.
    function makeSetter(src, counts, p, d, r) {
      const n = src.length / 3;
      // All changes are relative to the packed resting guides. Each field lives on
      // the centreline, never on the screen-facing extruded ribbon.
      const widths = new Float32Array(n),
        groups = new Float32Array(counts.length * 3);
      const bend = new Float32Array(n * 3),
        fluff = new Float32Array(n * 3),
        lift = new Float32Array(n * 3);
      // Signed millimetres / 512. Separate smoothing from additional detail,
      // so a negative slider relaxes the underlying style instead of inverting a wave.
      const smoothCurl = new Int16Array(n * 3),
        smoothFrizz = new Int16Array(n * 3);
      let seed = 177;
      const rand = () =>
        (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
      for (let i = 0, start = 0; i < counts.length; start += counts[i++]) {
        const last = counts[i] - 1,
          tip = 3 * (start + last),
          mid = 3 * (start + (last >> 1));
        const ry = src[3 * start + 1] / 64,
          rz = src[3 * start + 2] / 64;
        const ey = src[tip + 1] / 64;
        const side = src[mid] < 0 ? -1 : 1,
          phase =
            (0.024 * src[mid]) / 64 + (0.018 * src[mid + 2]) / 64 + side * 1.9;
        const fly = rand(),
          f = rand() * 6.28,
          rate = 1.05 + rand() * 0.87;
        // Shorter face framing locks, longer underlayer. Random variation is per strand.
        groups[3 * i] = Math.max(
          -1,
          Math.min(
            1,
            (0.58 * (ry - 58)) / 58 +
              (0.54 * (rz + 90)) / 85 +
              0.48 * (rand() - 0.5),
          ),
        );
        groups[3 * i + 1] = rand();
        groups[3 * i + 2] = ease((-ey - 35) / 110);
        for (let k = 0; k <= last; k++) {
          const v = start + k,
            j = 3 * v,
            t = k / last,
            x = src[j] / 64,
            y = src[j + 1] / 64,
            z = src[j + 2] / 64;
          widths[v] = r[6 * v + 3];
          if (k < 2) continue;
          const pin = ease((t - 0.04) / 0.28),
            hang = ease((75 - y) / 125),
            loose = pin * (0.24 + 0.76 * hang);
          const crown = ease((y - 8) / 90),
            back = ease((-z - 83) / 82),
            rim = ease((Math.abs(x) - 35) / 62);
          lift[j] = pin * side * rim * (14 + 5 * hang);
          lift[j + 1] = pin * (crown * 15 + hang * 3);
          lift[j + 2] = pin * (6 * ease((z + 72) / 55) - 15 * back);
          // A broad guide average isolates the native curl. Nearby locks follow a
          // common helix below the temple, without a uniform wave across the head.
          const reach = 3 * Math.min(k, last - k, 4),
            a = j - reach,
            b = j + reach;
          const phi =
            phase -
            y * 0.082 +
            0.55 * Math.sin(y * 0.04 + phase) +
            0.48 * Math.sin(f);
          const curl = loose * (0.6 + 6.4 * hang);
          for (let axis = 0; axis < 3; axis++) {
            const delta =
              (2 * src[j + axis] - src[a + axis] - src[b + axis]) / 128;
            const arc = loose * Math.max(-14, Math.min(14, delta));
            smoothCurl[j + axis] = arc * 310;
            if (k < last) {
              const kink =
                (2 * src[j + axis] - src[j - 3 + axis] - src[j + 3 + axis]) /
                128;
              smoothFrizz[j + axis] =
                pin * Math.max(-9, Math.min(9, kink)) * (327 + fly * 94);
            }
            bend[j + axis] = arc * 0.39;
          }
          bend[j] += curl * Math.sin(phi);
          bend[j + 1] += curl * 0.34 * Math.cos(phi);
          bend[j + 2] += curl * 0.78 * Math.cos(phi);
          const u = rate * k + f,
            amp = pin * (0.4 + 0.6 * t) * (0.88 + fly * fly * 3.3);
          fluff[j] = amp * (Math.sin(u) + side * fly);
          fluff[j + 1] = amp * 0.55 * Math.sin(1.24 * u + f);
          fluff[j + 2] = amp * (Math.cos(0.91 * u) - back * 0.8);
        }
      }
      let prev = [];
      return function (params = {}) {
        const {
          hairLength,
          hairVolume,
          hairCurl,
          hairLayers,
          hairFrizz,
          hairDensity,
          templeFit,
          curlSeparation,
        } = params;
        const next = [
          hairLength,
          hairVolume,
          hairCurl,
          hairLayers,
          hairFrizz,
          hairDensity,
          templeFit,
          curlSeparation,
        ].map(slider);
        const [len, vol, wave, layers, fuzz, density, temple, separation] =
          next;
        const volume = vol < 0 ? vol * 0.56 : vol;
        const C = wave < 0 ? smoothCurl : bend,
          U = fuzz < 0 ? smoothFrizz : fluff;
        const curl = wave < 0 ? wave / 512 : wave,
          frizz = fuzz < 0 ? fuzz / 512 : 1.38 * fuzz;
        const reshape = next.some((x, k) => k !== 5 && x !== prev[k]),
          resize = density !== prev[5] || separation !== prev[7];
        if (!reshape && !resize) return;
        for (let i = 0, start = 0; i < counts.length; start += counts[i++]) {
          const last = counts[i] - 1,
            rank = groups[3 * i + 1],
            fall = groups[3 * i + 2];
          // Partition locks by mid-guide, then comb the sublocks in slightly different
          // directions. Preserve coherent neighbours, both fixed anchors and ear reveal.
          const mid = (start + (last >> 1)) * 3,
            side = Math.sign(src[mid]) || 1;
          const phase =
            src[mid] * 0.00119 +
            src[mid + 2] * 0.00139 +
            src[mid + 1] * 0.0008 +
            rank * 0.29;
          const part = 1 + 0.85 * separation;
          const variation = groups[3 * i] * layers;
          const trim =
            Math.max(-0.49, Math.min(0, len * 0.36 - variation * 0.2)) *
            (0.68 + 0.32 * fall);
          const add =
            Math.max(0, len * 74 - variation * 43) * (0.38 + 0.62 * fall);
          const mass =
            density < 0
              ? (1 + 0.29 * density) *
                (1 - 0.93 * ease((-density * 0.44 - rank) / 0.09))
              : 1 + density * (0.33 + 0.27 * rank);
          for (let k = 0; k <= last; k++) {
            const v = start + k,
              j = 6 * v;
            if (resize) {
              const width =
                widths[v] *
                (1 - part * (0.06 + 0.17 * rank) * ease((k - 1) / 6)) *
                (1 + (mass - 1) * (0.56 + 0.44 * ease(k / 6)));
              r[j] = -width;
              r[j + 3] = width;
            }
            if (!reshape || k < 2) continue;
            // Monotone sampling shortens the centreline without collapsing the tip.
            const u = (k - 1) / (last - 1),
              s = k + trim * (k - 1) * u * (2 - u);
            const lo = Math.floor(s),
              m = (start + lo) * 3,
              h = lo < last ? m + 3 : m,
              w = s - lo;
            const tail = add * u * u * u;
            for (let axis = 0; axis < 3; axis++) {
              const a = m + axis,
                b = h + axis;
              let q =
                src[a] / 64 + lift[a] * volume + C[a] * curl + U[a] * frizz;
              if (w)
                q +=
                  w *
                  ((src[b] - src[a]) / 64 +
                    (lift[b] - lift[a]) * volume +
                    (C[b] - C[a]) * curl +
                    (U[b] - U[a]) * frizz);
              if (axis === 1) q -= tail;
              if (axis === 2 && add > 0)
                q += tail * (0.3 * ease((q + 88) / 70) - 0.12);
              p[j + axis] = p[j + axis + 3] = q;
            }
            const x = p[j],
              y = p[j + 1],
              z = p[j + 2],
              ax = Math.abs(x);
            const pin = ease((k - 1) / 5),
              falloff = ease((64 - y) / 108) * ease((ax - 39) / 46);
            // Follow the native loops; open channels between neighbours rather
            // than scattering fine hairs around a much thicker parent guide.
            const curlPhase = phase + y * 0.047,
              fan = pin * falloff * part * (0.53 + rank * 0.82);
            const arc =
              1.75 * Math.sin(y * 0.058 + side * 0.87) +
              0.46 * Math.sin(y * 0.092 + phase);
            const groove =
              (ax + 0.18 * z) * 0.395 +
              arc +
              0.43 * Math.sin(z * 0.067 + y * 0.011);
            const group =
              pin * falloff * (0.84 + 0.16 * rank) * (1 + 0.29 * separation);
            const comb =
              group *
              (1.93 * Math.sin(groove) +
                0.56 * Math.sin(groove * 0.54 + phase));
            const behind =
              pin *
              ease((-y - 20) / 48) *
              ease((y + 178) / 64) *
              ease((-z - 35) / 28) *
              ease((z + 137) / 51) *
              ease((ax - 52) / 24) *
              (1 - ease((ax - 85) / 24));
            const sideburn =
              pin *
              ease((y + 64) / 51) *
              ease((78 - y) / 43) *
              ease((z + 105) / 54) *
              ease((ax - 67) / 19) *
              ease((120 - ax) / 35);
            const pull = sideburn * (5.2 + 3.4 * temple);
            p[j] = p[j + 3] =
              x -
              Math.sign(x) * (pull + 6.4 * behind) +
              side * (comb + fan * Math.sin(curlPhase)) * (1 - sideburn);
            p[j + 1] = p[j + 4] =
              y + fan * (0.5 * Math.cos(curlPhase) + (rank - 0.5) * 2.1);
            p[j + 2] = p[j + 5] =
              z +
              0.88 * fan * Math.cos(curlPhase) +
              0.22 * pull +
              0.9 * group * Math.sin(z * 0.29 + 0.35 * arc);
          }
          // Regenerate tangents for both sides. Smooth the final guide only
          // when relaxing frizz so mixed slider values cannot sharpen corners.
          if (reshape && fuzz < 0) {
            for (let h = 0; h < 3; h++) {
              let prevCoord = p[6 * (start + 1) + h];
              for (let k = 2; k < last; k++) {
                const j = 6 * (start + k) + h,
                  keep = p[j];
                p[j] = p[j + 3] =
                  keep - fuzz * 0.18 * (prevCoord + p[j + 6] - 2 * keep);
                prevCoord = keep;
              }
            }
          }
          if (reshape)
            for (let k = 0; k <= last; k++) {
              const j = 6 * (start + k),
                a = k ? j - 6 : j,
                b = k < last ? j + 6 : j;
              for (let h = 0; h < 3; h++)
                d[j + h] = d[j + 3 + h] = p[b + h] - p[a + h];
            }
        }
        prev = next;
        return { reshape, resize };
      };
    }
    // END common style_core.js
    function groom(mesh, src, counts) {
      const geo = mesh.geometry,
        { position, fiber, opt } = geo.attributes;
      for (const a of [position, fiber, opt]) a.setUsage(T.DynamicDrawUsage);
      const set = makeSetter(
        src,
        counts,
        position.array,
        fiber.array,
        opt.array,
      );
      mesh.userData.setHair = function (params = {}) {
        mesh.material.uniforms.base.value.set(
          /^#[0-9a-f]{6}$/i.test(params.hairColor)
            ? params.hairColor
            : "#50301e",
        );
        const delta = set(params);
        if (delta?.reshape) {
          position.needsUpdate = fiber.needsUpdate = true;
          geo.boundingBox = null;
          geo.boundingSphere = null;
        }
        if (delta?.resize) opt.needsUpdate = true;
      };
      mesh.userData.setHair({});
    }
    function fibre(d, key, sun) {
      const curve = read(d.p, Int16Array),
        count = read(d.w),
        wd = read(d.r),
        col = read(d.c),
        n = curve.length / 3;
      const p = new Float32Array(n * 6),
        dir = new Float32Array(n * 6),
        opt = new Float32Array(n * 6),
        ix = new Uint32Array((n - count.length) * 6);
      for (let i = 3; i < curve.length; i++) curve[i] += curve[i - 3];
      const main = key === "hair",
        brow = key === "brow",
        lash = key === "lash",
        root = key === "root" || key === "loose";
      let v = 0,
        it = 0,
        seed = 23;
      for (let i = 0; i < count.length; i++) {
        seed = (1664525 * seed + 1013904223) >>> 0;
        const tone = main ? col[i] / 255 : seed / 4294967296;
        for (let k = 0; k < count[i]; k++, v++) {
          let j = v * 3,
            a = k ? j - 3 : j,
            b = k < count[i] - 1 ? j + 3 : j;
          let t = k / (count[i] - 1),
            w = wd[v] / 4000;
          let rad = main
            ? shaft(w, t)
            : brow
              ? w * 2.9 + 0.005
              : lash
                ? w * 1.15 + 0.004
                : w * 1.92 + 0.0016;
          for (let side = 0; side < 2; side++) {
            let o = 6 * v + side * 3;
            for (let h = 0; h < 3; h++) {
              p[o + h] = curve[j + h] / 64;
              dir[o + h] = (curve[b + h] - curve[a + h]) / 64;
            }
            opt[o] = side ? rad : -rad;
            opt[o + 1] = tone;
            opt[o + 2] = t;
          }
          if (k) {
            let x = v * 2;
            ix[it++] = x - 2;
            ix[it++] = x - 1;
            ix[it++] = x;
            ix[it++] = x;
            ix[it++] = x - 1;
            ix[it++] = x + 1;
          }
        }
      }
      const geo = new T.BufferGeometry();
      for (const [k, v] of Object.entries({ position: p, fiber: dir, opt }))
        geo.setAttribute(k, new T.BufferAttribute(v, 3));
      geo.setIndex(new T.BufferAttribute(ix, 1));
      // Preserve signed physical radii, t, paired centreline vertices and original
      // topology for the portrait exporter and the editor's projected strand picker.
      // Only the display ribbon compensates for the 1-in-3 sampling of the full groom.

      const material = new T.ShaderMaterial({
        side: T.DoubleSide,
        alphaToCoverage: false,
        transparent: main || root,
        depthWrite: !root,
        forceSinglePass: true,
        defines: main ? { MAIN_HAIR: 1 } : root ? { FINE_HAIR: 1 } : {},
        uniforms: {
          sun,
          kind: { value: main ? 1 : root ? 0.72 : 0 },
          base:
            main || root
              ? dye(sun)
              : {
                  value: new T.Color(
                    brow ? 0x452c24 : lash ? 0x361f19 : 0x604130,
                  ),
                },
        },
        vertexShader: `
   attribute vec3 fiber,opt;
   varying vec3 fv,eye,radialV;
   varying vec4 attr;
   varying float weight;
   #ifdef MAIN_HAIR
    attribute float skyVisibility;
   #endif
   void main(){
    vec4 pt=modelViewMatrix*vec4(position,1.);
    vec3 tg=normalize(normalMatrix*fiber+vec3(.00001));
    vec3 edge=cross(tg,normalize(-pt.xyz));
    vec3 span=edge*inversesqrt(max(dot(edge,edge),1.e-7));
    radialV=normalMatrix*vec3(position.x,max(position.y-26.,-28.),position.z+92.);
    float radius=opt.x,sky=1.;
    weight=1.;
    #ifdef FINE_HAIR
     radius*=3.2;
    #endif
    #ifdef MAIN_HAIR
     sky=skyVisibility;
     float t=opt.z;
     float tail=smoothstep(.59,.91,t);
     // Keep a fine point. Never magnify culled strands to a fixed pixel size.
     radius*=mix(.84,1.98,tail)*mix(1.,.70,smoothstep(.965,1.,t));
     // Spread subpixel coverage over a narrow translucent footprint at the
     // hairline. The opaque mid-shaft keeps the original depth ordering.
     float temple=smoothstep(-71.,-31.,position.z)*(1.-smoothstep(73.,99.,position.y));
     float fringe=temple*(1.-smoothstep(.054,.155,t));
     float envelope=mix(.105,.15,fringe);
     float width=abs(radius);
     float broaden=fringe+.76*smoothstep(.865,.97,t);
     float display=width+broaden*min(8.*width,max(envelope-width,0.));
     weight=clamp(1.38*width/max(display,.0001),0.,1.);
     radius=sign(radius)*display;
    #endif
    pt.xyz+=span*radius;
    gl_Position=projectionMatrix*pt;
    fv=tg;eye=-pt.xyz;attr=vec4(opt.yz,sky,sign(radius));
   }`,
        fragmentShader: `
   uniform vec3 sun,base;
   varying vec3 fv,eye,radialV;
   varying vec4 attr;
   varying float weight;
   void main(){
    vec3 Tn=normalize(fv+vec3(1.e-7)),L=normalize(sun+vec3(1.e-7)),V=normalize(eye);
    vec3 H=normalize(L+V);
    float c=dot(Tn,H),t=attr.y;
    float coverage=1.;
    #if defined(MAIN_HAIR) || defined(FINE_HAIR)
     vec3 N=normalize(radialV);
     float key=clamp(.50+.50*dot(N,L),.08,1.);
     float q=dot(Tn,L);
     float shaft=sqrt(max(0.,1.-q*q));
     float root=smoothstep(.025,.23,t);
     float tone=smoothstep(.02,.98,attr.x);
     float spec=exp(-32.*(c-.09)*(c-.09))+.26*exp(-17.*(c+.18)*(c+.18));
     vec3 rgb;
     #ifdef MAIN_HAIR
      float sky=attr.z;
      float light=.147+1.27*sky*sky;
      vec3 melanin=mix(vec3(.53,.65,.76),vec3(1.34,1.72,2.01),tone);
      vec3 tip=mix(vec3(.84,.82,.79),vec3(1.07,1.09,1.13),smoothstep(.06,.89,t));
      rgb=base*melanin*tip*light*(.485+.515*root)*(.45+key*(.41+.51*shaft));
      rgb+=(base*.184+vec3(.010,.009,.008))*spec*key*root*(.25+.75*sky);
      coverage=clamp(weight,0.,1.);
     #else
      rgb=base*vec3(.85,1.,1.13)*(.67+.45*attr.x)*(.51+key*.50)*mix(.68,1.,root);
      coverage=.235*mix(1.,.46,smoothstep(.52,.98,t));
     #endif
    #else
     vec3 rgb=base*(.28+1.33*attr.x)+.012*vec3(exp(-35.*(c-.115)*(c-.115)));
    #endif
    gl_FragColor=vec4(rgb,coverage);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`,
      });
      const mesh = new T.Mesh(geo, material);
      // Draw the translucent baby hairs after the depth-writing core.
      if (root) mesh.renderOrder = 2;
      if (main) {
        groom(mesh, curve, count);
        ambient(geo, T);
      }
      return mesh;
    }

    return { read, fibre };
  })();
  M["studio"] = (() => {
    const T = M["three"];
    // Filter in r181's orthographic shadow space. A dense contact core and a
    // wider penumbra use each tap's depth, with no abrupt blocker-search cutoff.
    function softKey(T, head, footprint) {
      const chunk = T.ShaderChunk.shadowmap_pars_fragment;
      const a = chunk.indexOf(
          "vec2 texelSize",
          chunk.indexOf("float getShadow("),
        ),
        b = chunk.indexOf("#elif defined( SHADOWMAP_TYPE_PCF_SOFT )", a);
      if (a < 0 || b < a) return;
      const soft =
        chunk.slice(0, a) +
        `
   vec2 pixel=1./shadowMapSize, uv=shadowCoord.xy;
   float theta=6.2831853*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
   vec2 dir=vec2(cos(theta),sin(theta));
   mat2 turn=mat2(-.73737,.67549,-.67549,-.73737);
   // x = projected mm per texel, y = mm per depth unit. Zero restores Studio02.
   float shade=0.;
   for(int j=0;j<48;j++){
     float t=(float(j)+.5)/48.;
     float r=.35+32.*t*t;
     if(epFootprint.x>0.) r=.38+(8.6/epFootprint.x)*t*t;
     float dz=shadowCoord.z-unpackRGBAToDepth(texture2D(shadowMap,uv+pixel*dir*r));
     if(epFootprint.x==0.) shade+=smoothstep(.00015+.00057*r,.00093+.00180*r,dz);
     else {
       float mm=r*epFootprint.x;
       shade+=smoothstep(.085+1.20*mm,.53+4.15*mm,dz*epFootprint.y);
     }
     dir=turn*dir;
   }
   shadow=1.-shade/48.;
  ` +
        chunk.slice(b);
      const seen = new Set();
      head.traverse((o) => {
        const m = o.material;
        if (!o.isMesh || !m || m.transparent || m.alphaTest || seen.has(m))
          return;
        seen.add(m);
        if (!m.isMeshStandardMaterial) return;
        const prev = m.onBeforeCompile,
          tag = m.customProgramCacheKey();
        m.onBeforeCompile = function (shader, r) {
          prev.call(this, shader, r);
          shader.uniforms.epFootprint = footprint;
          shader.fragmentShader = shader.fragmentShader.replace(
            "#include <shadowmap_pars_fragment>",
            "uniform vec2 epFootprint;\n" + soft,
          );
        };
        m.customProgramCacheKey = () => tag + "-studio03-pcf";
        m.needsUpdate = true;
      });
    }
    function lights(r, scene, head) {
      r.shadowMap.enabled = true;
      r.shadowMap.type = T.PCFShadowMap;
      // A diffuse overhead wash, a side softbox, a bounce and a restrained hair light.
      // Angles informed by Nobody's studio, implemented here in Three WebGL.
      r.toneMapping = T.AgXToneMapping;
      r.toneMappingExposure = 1.02;
      const original = [
        [-428, 342, 456, 2.83, 0.57, 0.59, 1.33, 0.34, 0xffecde],
        [484, 243, 356, 3.1, 0.27, 0.54, 1.5, 0.32, 0xecf6ff],
        [-564, 187, 295, 3.45, 0.22, 0.36, 2.11, 0.23, 0xffd5b2],
      ];
      const lights = [
        original[0], // identical Studio02 soft key position, power, colour and ratios
        [387, 303, 565, 2.7, 0.57, 0.53, 1.02, 0.38, 0xffffff],
        [-690, 144, 165, 3.4, 0.32, 0.36, 1.24, 0.3, 0xfff9f2],
      ];
      const hem = new T.HemisphereLight(0xf5f8ff, 0xd7b6a4, lights[0][5]);
      scene.add(hem);
      function lamp(color, p, x, y, z) {
        const l = new T.DirectionalLight(color, p);
        l.position.set(x, y, z);
        scene.add(l);
        return l;
      }
      const [x, y, z, k, f] = lights[0];
      const key = lamp(lights[0][8], k, x, y, z),
        fill = lamp(0xcadfff, f, 430, 70, 255);
      const rim = lamp(0xffead4, lights[0][6], 360, 225, -412),
        wrap = lamp(0xfff6eb, lights[0][7], -85, 60, 490);
      key.castShadow = true;
      key.shadow.mapSize.set(1536, 1536);
      Object.assign(key.shadow.camera, {
        left: -214,
        right: 214,
        bottom: -275,
        top: 192,
        near: 315,
        far: 1110,
      });
      key.shadow.camera.updateProjectionMatrix();
      key.shadow.intensity = 0.69;
      key.shadow.normalBias = 0.34;
      key.shadow.bias = -0.000118;
      key.shadow.radius = 2.85;
      // Studio cards reflected by the physical materials. Prefilter once in this renderer.
      const studio = new T.Scene();
      studio.background = new T.Color(0.09, 0.092, 0.104);
      function card(x, y, z, w, h, color, power) {
        const m = new T.Mesh(
          new T.PlaneGeometry(w, h),
          new T.MeshBasicMaterial({
            color: new T.Color(color).multiplyScalar(power),
            toneMapped: false,
          }),
        );
        m.position.set(x, y, z);
        m.lookAt(0, 0, 0);
        studio.add(m);
      }
      card(-4, 3.3, 4.6, 4.2, 5.2, 0xfff1e4, 6);
      card(5, 0.3, 2, 2.4, 5, 0xcedfff, 1.85);
      card(2, 3, -4, 1.8, 4.4, 0xffeedc, 3.3);
      const gen = new T.PMREMGenerator(r);
      scene.environment = gen.fromScene(studio, 0.035, 0.1, 20, {
        size: 128,
      }).texture;
      scene.environmentIntensity = 0.33;
      gen.dispose();
      const footprint = { value: new T.Vector2(0, 795) };
      softKey(T, head, footprint);
      const target = key.target;
      scene.add(target);
      const sc = key.shadow.camera;
      const oldHem = hem.color.clone(),
        oldGround = hem.groundColor.clone();
      const oldFill = fill.color.clone(),
        oldRim = rim.color.clone(),
        oldWrap = wrap.color.clone();
      const direction = new T.Vector3();
      // Called from portrait after view.light(). A directional light is translated
      // with its target, so the lighting stays in world space when the coverage changes.
      function configure(s = {}, c = {}, cam, sun) {
        const baseline = s.portraitBaseline === true;
        const mode = Number(s.lamp) || 0;
        const [lx, ly, lz, kp, fp, hp, rp, wp, tint] =
          (baseline ? original : lights)[mode] || original[0];
        const neutral = !baseline && mode === 1;
        key.color.set(tint);
        key.intensity = kp;
        fill.intensity = fp;
        hem.intensity = hp;
        rim.intensity = rp;
        wrap.intensity = wp;
        fill.position.x = neutral ? -430 : 430;
        hem.color.copy(oldHem);
        hem.groundColor.copy(oldGround);
        fill.color.copy(oldFill);
        rim.color.copy(oldRim);
        wrap.color.copy(oldWrap);
        if (neutral) {
          for (const l of [hem, fill, rim, wrap]) l.color.setScalar(1);
          hem.groundColor.setScalar(0.84);
        }
        // Suppress coloured bounce from the original warm/cool PMREM in inspection mode.
        scene.environmentIntensity = neutral ? 0.16 : 0.33;
        direction.set(lx, ly, lz).normalize();
        sun?.value?.copy(direction);
        const full = !!s.model && !baseline;
        const wide = Math.max(1, cam?.aspect || 1);
        const span = Math.max(66, Number(c.span) || 2020);
        const whole = full && span * wide >= 1080;
        const extent = whole
          ? 1240
          : Math.min(1240, Math.max(285, span * wide * 0.72 + 125));
        if (full) {
          target.position.set(
            whole ? 0 : Number(c.x) || 0,
            whole ? -760 : Number(c.y) || 0,
            -80,
          );
          key.position.copy(target.position).addScaledVector(direction, 2450);
          Object.assign(sc, {
            left: -extent,
            right: extent,
            bottom: -extent,
            top: extent,
            near: 200,
            far: 4700,
          });
        } else {
          target.position.set(0, 0, 0);
          key.position.set(lx, ly, lz);
          Object.assign(sc, {
            left: -214,
            right: 214,
            bottom: -275,
            top: 192,
            near: 315,
            far: 1110,
          });
        }
        sc.updateProjectionMatrix();
        const mm = (sc.right - sc.left) / key.shadow.mapSize.x;
        footprint.value.set(baseline ? 0 : mm, sc.far - sc.near);
        key.shadow.intensity = baseline ? 0.69 : mode === 2 ? 0.84 : 0.79;
        key.shadow.normalBias = baseline ? 0.34 : Math.max(0.24, 0.59 * mm);
        key.shadow.bias = baseline
          ? -0.000118
          : -Math.max(0.065, 0.21 * mm) / (sc.far - sc.near);
      }
      return { key, fill, rim, wrap, hem, lights, configure };
    }

    return { lights };
  })();
  M["portrait"] = (() => {
    // Studio03 / 05. Set s.portraitBaseline=true to restore the Studio02 comparison.
    // Install after studio.lights and before the first frame.
    // All calculations are scene-linear. No new lights, textures or render passes.
    const installed = new WeakMap();

    // Per lamp: diffuse wrap, skin highlight compression, reflected key, sclera restraint.
    // These are absolute coefficients, never accumulated across redraws.
    const original = [
      [0.46, 0.3, 0.52, 0.14], // soft
      [0.4, 0.36, 0.46, 0.17], // cool
      [0.55, 0.31, 0.5, 0.13], // side
    ];

    const grades = [
      [0.245, 0.34, 0.87, 0.1], // unchanged soft light rig
      [0.17, 0.28, 0.8, 0.09], // neutral inspection
      [0.12, 0.21, 0.73, 0.1], // grazing inspection
    ];

    const skinLight = /* glsl */ `
vec3 epDiffuse(IncidentLight light, vec3 n) {
  float nl = dot(n, light.direction);
  // Broaden the red terminator more than green/blue. Keep the existing
  // diffuse response at normal incidence and the actual shadow attenuation.
  vec3 width = vec3(.255, .127, .083);
  vec3 wrapped = max(vec3(0.), (nl + width) / (1. + width));
  return light.color * RECIPROCAL_PI * (wrapped - max(0., nl));
}
`;
    const skinFinish = /* glsl */ `
  vec3 epAdd = epResponse * diffuseColor.rgb * epGrade.x;
  // Compress only the bright end of the specular lobe. Retain roughness
  // modulation, the albedo, fine normal detail and the inherited neck blend.
  float epPeak = max(max(totalSpecular.r, totalSpecular.g), totalSpecular.b);
  float epHot = max(epPeak - .055, 0.) * epGrade.y;
  if(epLegacy) {
    outgoingLight += epMix * (epAdd - totalSpecular * (epHot / (1. + epHot)));
  } else {
    // Use the packed geometry AO, including the existing distance-to-fibres
    // term, to attenuate stray bounce and reflections in contact areas.
    float epCavity = 0.;
    #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
      epCavity = 1. - smoothstep(.42, .985, vColor.r);
    #endif
    // Approximate the solid angle of the underside of the jaw in the
    // existing eye-centred millimetre frame. Fade away before the chest.
    float epJaw = 0.;
    #ifdef EP03_EYE_SPACE
      vec3 q = pointV;
      vec3 toJaw = vec3(clamp(q.x,-27.,27.), -95., -21.) - q;
      float neck = smoothstep(-221.,-153.,q.y) * (1.-smoothstep(-144.,-114.,q.y))
                 * smoothstep(-105.,-59.,q.z) * (1.-smoothstep(-50.,-16.,q.z));
      epJaw = neck * min(1.,2550./max(dot(toJaw,toJaw),1.));
    #endif
    float epRough = smoothstep(.22, .62, material.roughness);
    float epBroad = (.10 + .73 * epRough) * epGrade.y;
    float epSpec = (1. - epBroad) * (1. - .46 * epCavity) * (1. - .27 * epJaw) / (1. + .86 * epHot);
    // Keep the source pigment, normals, seam attenuation and deltaR.
    // Only subtract the excess broad specular and occluded indirect light.
    outgoingLight += epMix * (epAdd * (1. - .78 * epCavity)
      - totalSpecular * (1. - epSpec)
      - reflectedLight.indirectDiffuse * (.34 * epCavity + .33 * epJaw)
      - reflectedLight.directDiffuse * (.10 * epCavity + .19 * epJaw));
  }
`;

    const eyeLight = /* glsl */ `
vec3 epReflection(IncidentLight light, vec3 n, vec3 viewDir) {
  // The lower, camera-facing bounce card is visible under the upper lid even
  // when the centre of the high key is not. It follows the key, not iris UV.
  vec3 l = light.direction;
  if(!epLegacy) l = normalize(l * vec3(.71,.27,1.) + vec3(0.,0.,.48));
  vec3 right = normalize(cross(abs(l.y) < .98 ? vec3(0.,1.,0.) : vec3(1.,0.,0.), l));
  vec3 ray = reflect(-viewDir, n);
  vec2 xy = vec2(dot(ray, right), dot(ray, cross(l, right)));
  // A rounded studio card in reflection space. Independent of pupil UVs.
  vec2 p = abs(xy) / vec2(.096, .148);
  float d = length(max(p - .59, 0.)) - .37;
  float card = 1. - smoothstep(-.19, .18, d);
  float facing = max(0., dot(l, ray));
  float f = .66 + .34 * pow(1. - saturate(dot(n, viewDir)), 4.);
  if(!epLegacy) {
    // Continuous source reflection, with a soft skirt and a smaller bright core.
    float spot = exp(-2.55 * dot(p,p));
    float skirt = exp(-.59 * dot(p,p));
    float wet = .31 * card + .82 * spot + .24 * skirt;
    return light.color * f * wet * smoothstep(.78,.98,facing);
  }
  return light.color * f * smoothstep(.8, .98, facing)
       * (.87 * card + .13 * exp(-1.9 * dot(p,p)));
}
`;
    const eyeFinish = /* glsl */ `
  // Use brightness instead of an assumed iris centre to preserve the gaze.
  float epWhite = smoothstep(.18, .72, dot(diffuseColor.rgb, vec3(.213,.715,.072)));
  vec3 epBase = totalDiffuse * (1. - epGrade.w * epWhite * vec3(.87,1.,1.10));
  vec3 epGloss = max(outgoingLight - totalDiffuse - totalEmissiveRadiance, vec3(0.));
  float epMax = max(epGloss.r, max(epGloss.g, epGloss.b));
  if(epLegacy) {
    outgoingLight = epBase + totalEmissiveRadiance + epGloss * (.68 / (1. + 2.6 * epMax))
                  + epResponse * epGrade.z;
  } else {
    // Preserve the iris hook, eyelid occlusion and a restrained peripheral film.
    float epEdge = pow(1. - saturate(dot(geometryNormal,geometryViewDir)), 3.);
    float epRetain = (.59 + .23*epEdge) / (1. + 3.15*epMax);
    outgoingLight += epBase - totalDiffuse + epGloss * (epRetain - 1.)
                   + epResponse * epGrade.z;
  }
`;

    function patch(shader, T, grade, legacy, eye) {
      const begin = "#include <lights_fragment_begin>";
      const end = "#include <opaque_fragment>";
      const source = shader.fragmentShader;
      if (!source.includes(end) || !source.includes("void main() {")) return;
      // Chain the existing material hooks before expanding only this include.
      const expanded = source.includes(begin)
        ? source.replace(begin, T.ShaderChunk.lights_fragment_begin)
        : source;
      const local =
        !eye && /varying\s+vec3\s+pointV\b/.test(source)
          ? "#define EP03_EYE_SPACE\n"
          : "";
      const dir = expanded.indexOf(
        "getDirectionalLightInfo( directionalLight, directLight )",
      );
      const call = expanded.indexOf("RE_Direct( directLight,", dir);
      if (dir < 0 || call < dir || call > expanded.indexOf(end)) return;
      // r181 unrolls the directional loop. Scope all temporaries in functions.
      // The shadow-casting key sorts first. Do not paint four separate catchlights.
      const tap = eye
        ? `
    #if UNROLLED_LOOP_INDEX == 0
      epResponse += epReflection(directLight, geometryNormal, geometryViewDir);
    #endif
  `
        : `
    epResponse += epDiffuse(directLight, geometryNormal);
  `;
      const mix = !eye && shader.uniforms.uMix ? "uMix" : "1.0";
      shader.uniforms.epGrade = grade;
      shader.uniforms.epLegacy = legacy;
      shader.fragmentShader =
        local +
        (expanded.slice(0, call) + tap + expanded.slice(call))
          .replace(
            "void main() {",
            "uniform vec4 epGrade; uniform bool epLegacy;\n" +
              (eye ? eyeLight : skinLight) +
              "\nvoid main() {\n  vec3 epResponse = vec3(0.);\n",
          )
          .replace(
            end,
            (eye ? eyeFinish : "float epMix = " + mix + ";\n" + skinFinish) +
              "\n" +
              end,
          );
    }

    function installPortrait(T, ctx) {
      const { mats } = ctx;
      if (installed.has(mats)) return installed.get(mats);
      const grade = { value: new T.Vector4(...grades[0]) };
      const legacy = { value: false };
      const seen = new Set();
      function hook(mat, eye) {
        if (!mat || seen.has(mat) || !mat.isMeshPhysicalMaterial) return;
        seen.add(mat);
        const previous = mat.onBeforeCompile;
        const cache = mat.customProgramCacheKey;
        // Three's default cache key derives from onBeforeCompile.toString().
        const priorKey = cache.call(mat);
        mat.onBeforeCompile = function (shader, renderer) {
          previous.call(this, shader, renderer);
          patch(shader, T, grade, legacy, eye);
        };
        mat.customProgramCacheKey = function () {
          const key =
            cache === T.Material.prototype.customProgramCacheKey
              ? priorKey
              : cache.call(this);
          return key + (eye ? "|ep03-eye" : "|ep03-skin");
        };
        mat.needsUpdate = true;
      }
      hook(mats.face, false);
      hook(mats.body, false);
      hook(mats.scleraL, true);
      hook(mats.scleraR, true);
      function update(s, c) {
        legacy.value = s?.portraitBaseline === true;
        const table = legacy.value ? original : grades;
        grade.value.fromArray(table[s?.lamp] || table[0]);
        ctx.lamps?.configure?.(s, c, ctx.cam, ctx.sun);
      }
      installed.set(mats, update);
      return update;
    }

    return { installPortrait };
  })();
  M["transition"] = (() => {
    // Shading only. Fade the head atlas extension and project a high-pass sample from
    // the lower neck over the unpatterned shoulder. Shared millimetre coordinates.
    const blendNeck = `
 float band=1.-smoothstep(-245.,-196.,pointV.y);
 if(band>0.&&uMix>0.){
   float val=pointV.y+.16*pointV.x+.27*pointV.z;
   vec2 nuv=vec2(.51+.229*sin(.011*pointV.x+.0037*pointV.z),.135+.058*sin(.032*val+.84));
   vec3 c=texture2D(uNeck,nuv).rgb;
   vec3 hi=c-textureLod(uNeck,nuv,5.).rgb;
   vec3 neckLow=textureLod(map,vMapUv,4.8).rgb;
   rawCol=mix(rawCol,neckLow+.63*uAmt*hi,band);
   float rawR=texture2D(roughnessMap,vRoughnessMapUv).g;
   float lowR=textureLod(roughnessMap,vRoughnessMapUv,4.8).g;
   deltaR+=band*(lowR-rawR)*roughness;
 }
`;

    return { blendNeck };
  })();
  // Both editors share the same regional shader, hair solver and portrait lighting.
  // The dressed workshop installs a full-body rig and its own garment deformation.
  if (M.workshop) return;
  M["wardrobe"] = (() => {
    // Studio03 R25 Preview only. The neutral full-body rig has its own geometry.
    function ramp(a) {
      a = Math.max(0, Math.min(1, a));
      return a * a * (3 - 2 * a);
    }
    const control = (a) => Math.max(-1, Math.min(1, (Number(a) || 0) / 100));
    function installWardrobe(T, group) {
      const expected = {
        collar: 12789,
        linen: 62799,
        under: 2400,
        placket: 3032,
        buttons: 768,
        stitches: 5293,
        thread: 13802,
      };
      const fields = Object.entries(expected).map(([name, count]) => {
        const g = group.getObjectByName(name)?.geometry;
        if (g?.attributes.position.count !== count)
          throw Error("Missing preview mesh: " + name);
        const { position: p, normal: n } = g.attributes;
        return { name, g, p, n, xyz: p.array.slice(), norm: n.array.slice() };
      });
      let previous = null;
      function commit({ p, n, g }) {
        p.needsUpdate = n.needsUpdate = true;
        g.boundingBox = g.boundingSphere = null;
      }
      function reset() {
        for (const f of fields) {
          f.p.array.set(f.xyz);
          f.n.array.set(f.norm);
          commit(f);
        }
        previous = null;
      }
      function update(s = {}) {
        const shoulder = control(s.bodyShoulder),
          ease = control(s.collarEase);
        const sig = shoulder + "," + ease;
        if (sig === previous) return;
        for (const field of fields) {
          const { name, p, n, xyz, norm } = field,
            collar = name === "collar";
          const dest = p.array,
            nn = n.array,
            scale = nn instanceof Int8Array ? 127 : 1;
          for (let j = 0; j < xyz.length; j += 3) {
            const x = xyz[j],
              y = xyz[j + 1],
              z = xyz[j + 2],
              side = Math.sign(x);
            const m = (Math.abs(x) - 90) / 115,
              h = (-z - 77) / 47;
            const widen = shoulder * ramp(m),
              lift = collar ? ramp(h) : 0;
            // Raise and round the back stand. Feather to zero at the open placket.
            const sx = (4.3 + ease) / 70,
              sy = 10 + ease * 1.6,
              sz = 9 + ease;
            dest[j] = x * (1 + sx * lift) + side * widen * 12;
            dest[j + 1] = y + lift * sy + widen * 3;
            dest[j + 2] = z - lift * sz;
            // Inverse transpose of the local Jacobian retains normals across UV splits.
            const dm =
              m <= 0 || m >= 1 ? 0 : (shoulder * 6 * m * (1 - m)) / 115;
            const dz =
              !collar || h <= 0 || h >= 1 ? 0 : (-6 * h * (1 - h)) / 47;
            if (dz === 0 && dm === 0 && lift === 0) {
              nn[j] = norm[j];
              nn[j + 1] = norm[j + 1];
              nn[j + 2] = norm[j + 2];
              continue;
            }
            const ny = norm[j + 1],
              nx = (norm[j] - 3 * side * dm * ny) / (1 + sx * lift + 12 * dm);
            const nz =
              (norm[j + 2] - dz * (x * sx * nx + sy * ny)) / (1 - sz * dz);
            const factor =
              scale / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
            nn[j] = nx * factor;
            nn[j + 1] = ny * factor;
            nn[j + 2] = nz * factor;
          }
          commit(field);
        }
        previous = sig;
      }
      return { update, reset };
    }

    return { installWardrobe };
  })();
  M["view"] = (() => {
    const { installWardrobe } = M["wardrobe"];
    const { layers } = M["anatomy"];
    const { installFace } = M["face"];
    const { installBody } = M["body"];
    const { installPortrait } = M["portrait"];
    const { blendNeck } = M["transition"];
    const T = M["three"];
    const { lights } = M["studio"];
    const { read, fibre } = M["groom"];
    function surface(d, m, k) {
      const g = new T.BufferGeometry(),
        attr = (k, a, n, norm = false) =>
          g.setAttribute(k, new T.BufferAttribute(a, n, norm));
      attr("position", read(d.p, Float32Array), 3);
      attr("normal", read(d.n, Int8Array), 3, true);
      attr("uv", read(d.u, Float32Array), 2);
      const ao = read(d.a),
        color = new Uint8Array(3 * ao.length);
      for (let i = 0; i < ao.length; i++) color.fill(ao[i], 3 * i, 3 * i + 3);
      attr("color", color, 3, true);
      attr(
        "seamWeight",
        d.mix ? read(d.mix) : new Uint8Array(ao.length).fill(255),
        1,
        true,
      );
      g.setIndex(new T.BufferAttribute(read(d.i, Uint16Array), 1));
      const o = new T.Mesh(g, m);
      o.receiveShadow = true;
      o.castShadow = ![
        "scleraL",
        "scleraR",
        "tear",
        "cartilage",
        "thread",
        "stitches",
      ].includes(k);
      return o;
    }
    async function world(canvas, data) {
      const r = new T.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
        preserveDrawingBuffer: true,
      });
      const scene = new T.Scene(),
        cam = new T.PerspectiveCamera(23, 1, 10, 3500),
        head = new T.Group(),
        sets = [new T.Group(), new T.Group()];
      scene.add(head);
      head.add(...sets);
      const tex = {};
      for (const [k, url] of Object.entries(data.maps)) {
        const img = M.textures.get(url);
        let t = (tex[k] = new T.Texture(img));
        if (/Color|BareP1|Iris/.test(k)) t.colorSpace = T.SRGBColorSpace;
        if (k.startsWith("Linen")) t.wrapS = t.wrapT = T.RepeatWrapping;
        t.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy());
        t.needsUpdate = true;
      }
      const mk = (o) =>
        new T.MeshPhysicalMaterial({
          vertexColors: true,
          side: T.DoubleSide,
          ...o,
        });
      const skin = (map, normalMap, roughnessMap) =>
        mk({
          map,
          normalMap,
          roughnessMap,
          roughness: 1,
          specularIntensity: 0.39,
          ior: 1.42,
          side: T.FrontSide,
        });
      const face = skin(tex.FaceBareP1, tex.FaceNormal, tex.FaceBareRough),
        body = skin(tex.BodyColorP1, tex.BodyNormal, tex.BodyRough);
      const cloth = mk({
        map: tex.LinenColor,
        normalMap: tex.LinenNormal,
        roughnessMap: tex.LinenRough,
        sheen: 0.15,
        sheenColor: new T.Color("#f9f1e1"),
        sheenRoughness: 0.76,
      });
      const eye = mk({
        map: tex.Iris,
        roughness: 0.155,
        specularIntensity: 0.22,
        clearcoat: 0.91,
        clearcoatRoughness: 0.087,
        ior: 1.38,
      });
      eye.map.repeat.set(0.914, 0.914);
      eye.map.offset.set(0.043, 0.052);
      eye.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <map_fragment>",
          `#include <map_fragment>
  vec2 iris=(vMapUv-.5)*2.;
  float q=length(iris);
  float edge=1.-smoothstep(.325,.44,q);
  float cap=smoothstep(-.26,.25,iris.y);
  diffuseColor.rgb*=mix(vec3(1.),vec3(.84,.925,.98),edge)*mix(1.09,.61,cap);
  diffuseColor.rgb*=1.-.23*exp(-pow(abs(q-.34)*19.,2.));`,
        );
      };

      const thread = mk({ color: 0xc6bba9, roughness: 0.8 });
      const mats = {
        face,
        body,
        teeth: mk({ color: 0xdac3a8, roughness: 0.41 }),
        scleraL: eye,
        scleraR: eye,
        linen: cloth,
        collar: cloth,
        under: cloth,
        placket: cloth,
        thread,
        stitches: thread,
        buttons: mk({ color: 0xe8dfcf, roughness: 0.35 }),
        tear: mk({
          color: 0xb36a58,
          roughness: 0.24,
          transparent: true,
          opacity: 0.24,
          depthWrite: false,
        }),
        cartilage: mk({
          color: 0xad5846,
          roughness: 0.38,
          transparent: true,
          opacity: 0.52,
          depthWrite: false,
        }),
      };
      const sun = { value: new T.Vector3() },
        factors = { value: new Float32Array(7) },
        bare = { value: 1 },
        variation = { value: 1 },
        offset = { value: 0 };
      const uniforms = {
        uNeck: { value: tex.BodyColorP1 },
        uMix: bare,
        uValue: factors,
        uAmt: variation,
        uOffset: offset,
        uBase: { value: tex.FaceMakeup1 },
        uCos: { value: tex.FaceMakeup2 },
        uZone: { value: tex.FaceZone },
        uRoot: { value: tex["03_RootTint"] },
      };
      for (const [mat, name] of [
        [face, "face"],
        [body, "body"],
        [cloth, "cloth"],
      ]) {
        mat.customProgramCacheKey = () => name;
        mat.onBeforeCompile = (sh) => {
          Object.assign(sh.uniforms, uniforms);
          let isFace = mat === face,
            isLinen = mat === cloth;
          let cm =
            `vec3 rawCol=texture2D(map,vMapUv).rgb;
   vec3 flatCol=` +
            (isLinen ? "vec3(.721,.645,.527)" : "vec3(.406,.248,.185)") +
            `;
   rawCol=mix(flatCol,rawCol,uMix);
   float deltaR=0.;`;
          if (isFace) {
            cm += `
    vec3 baseA=texture2D(uBase,vMapUv).rgb,cosA=texture2D(uCos,vMapUv).rgb;
    float gate=texture2D(uZone,vMapUv).r;
    float rootA=texture2D(uRoot,vMapUv).r*(1.-gate);
    vec3 low=textureLod(map,vMapUv,5.).rgb;
    rawCol+=uMix*(uAmt-1.)*(rawCol-low)*gate;
    `;
            data.layers.forEach((x, i) => {
              let mask = [
                "rootA",
                "baseA.r",
                "baseA.g",
                "baseA.b",
                "cosA.r",
                "cosA.g",
                "cosA.b",
              ][i];
              cm +=
                "float w" +
                i +
                "=uMix*uValue[" +
                i +
                "]*" +
                mask +
                ";rawCol*=mix(vec3(1.),vec3(" +
                x[2].join(",") +
                "),w" +
                i +
                ");deltaR+=w" +
                i +
                "*(" +
                x[3] +
                ");\n";
            });
          }
          if (!isLinen) cm += blendNeck;
          cm += "diffuseColor.rgb*=max(vec3(.001),rawCol);";
          sh.vertexShader =
            "attribute float seamWeight; varying float seamV; varying vec3 pointV;\n" +
            sh.vertexShader.replace(
              "#include <begin_vertex>",
              "#include <begin_vertex>\n seamV=seamWeight;pointV=position;",
            );
          sh.fragmentShader = sh.fragmentShader.replace(
            "#include <normal_fragment_maps>",
            T.ShaderChunk.normal_fragment_maps.replace(
              "mapN.xy *= normalScale;",
              "mapN.xy *= normalScale * smoothstep(.0,.88,seamV);",
            ),
          );
          let decl =
            "varying float seamV;varying vec3 pointV;uniform sampler2D uNeck;uniform float uMix,uAmt,uOffset,uValue[7];uniform sampler2D uBase,uCos,uZone,uRoot;\n";
          sh.fragmentShader =
            decl +
            sh.fragmentShader
              .replace("#include <map_fragment>", cm)
              .replace(
                "#include <roughnessmap_fragment>",
                "float roughnessFactor=clamp(mix(" +
                  (isLinen ? ".718" : ".54") +
                  ",texture2D(roughnessMap,vRoughnessMapUv).g,uMix)*roughness+deltaR+" +
                  (isLinen ? "0." : "uOffset") +
                  ",.22,1.);",
              );
          if (!isLinen) anatomy.inject(sh, isFace);
        };
      }
      for (const [j, label] of ["Preview", "Neutral"].entries()) {
        for (const [k, d] of Object.entries(data[label])) {
          let o = d.w ? fibre(d, k, sun) : surface(d, mats[k], k);
          o.name = k;
          sets[j].add(o);
        }
      }
      const wardrobe = installWardrobe(T, sets[0]);
      const faces = sets.map((group) => installFace(T, group)),
        bodyRig = installBody(T, sets[1]);
      const anatomy = await layers(T, sets);
      M.textures.clear();
      const hair = sets[0].getObjectByName("hair");
      const lamps = lights(r, scene, head);
      const polish = installPortrait(T, {
        scene,
        r,
        cam,
        head,
        sets,
        mats,
        lamps,
        tex,
        sun,
      });
      function project(point) {
        let p = new T.Vector3(...point)
          .applyMatrix4(head.matrixWorld)
          .project(cam);
        return [
          ((p.x + 1) * canvas.clientWidth) / 2,
          ((1 - p.y) * canvas.clientHeight) / 2,
        ];
      }
      function hit(x, y) {
        // Ribbons only have width in the vertex shader. Pick the nearest projected
        // strand sample instead of triangle raycasting zero-width CPU geometry.
        const p = hair.geometry.attributes.position.array,
          opt = hair.geometry.attributes.opt.array;
        const w = canvas.clientWidth * 0.5,
          h = canvas.clientHeight * 0.5;
        const m = new T.Matrix4()
          .multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
          .multiply(hair.matrixWorld).elements;
        const count = hair.geometry.attributes.position.count * 3;
        let best = 64,
          result = null;
        for (let j = 0; j < count; j += 18) {
          if (Math.abs(opt[j]) < 0.005) continue;
          const a = p[j],
            b = p[j + 1],
            c = p[j + 2],
            z = m[3] * a + m[7] * b + m[11] * c + m[15];
          if (z <= 0) continue;
          const dx = w * (1 + (m[0] * a + m[4] * b + m[8] * c + m[12]) / z) - x;
          if (dx * dx > best) continue;
          const dy = h * (1 - (m[1] * a + m[5] * b + m[9] * c + m[13]) / z) - y;
          const d = dx * dx + dy * dy;
          if (d < best) {
            best = d;
            result = [a, b, c];
            if (d < 0.2) break;
          }
        }
        return result;
      }
      function light(index) {
        const [x, y, z, p, f, h, ri, wr, c] = lamps.lights[index];
        lamps.key.position.set(x, y, z);
        lamps.key.color.set(c);
        lamps.key.intensity = p;
        lamps.fill.intensity = f;
        lamps.rim.intensity = ri;
        lamps.hem.intensity = h;
        lamps.wrap.intensity = wr;
        sun.value.set(x, y, z).normalize();
      }
      const ratio = Math.min(2, Math.max(1.8, devicePixelRatio || 1));
      const size = () => {
        const w = canvas.clientWidth,
          h = canvas.clientHeight;
        cam.aspect = w / h;
        r.setPixelRatio(Math.min(ratio, 2304 / Math.max(w, h)));
        r.setSize(w, h, false);
      };
      size();
      function paint(s, c, hold) {
        anatomy.update(s);
        const amt = +!hold;
        faces[s.model].update(s);
        if (s.model) bodyRig.update(s);
        else {
          hair.userData.setHair(s);
          wardrobe.update(s);
        }
        sets[0].visible = !s.model;
        sets[1].visible = !!s.model;
        bare.value = amt;
        variation.value = s.detail / 100;
        offset.value = (s.rough - 100) / 420;
        factors.value.set(
          [
            s.model ? 0 : s.root,
            s.base,
            s.cover,
            s.shadow,
            s.line,
            s.blush,
            s.lip,
          ].map((x) => x / 100),
        );
        const tint = new T.Color(
          1 + s.warm * 0.0024,
          1 - s.warm * 0.0004,
          1 - s.warm * 0.0036,
        ).multiplyScalar(1 + s.light / 190);
        for (let m of [body, face]) {
          m.color.copy(tint);
          m.normalScale.setScalar((s.pore / 100) * amt);
        }
        cloth.color.set(s.dye);
        cloth.normalScale.setScalar((s.thread / 100) * amt);
        cloth.roughness = s.matte / 100;
        thread.color.set(0xc6bba9).multiply(cloth.color);
        for (const t of [tex.LinenColor, tex.LinenNormal, tex.LinenRough])
          t.repeat.set(
            10000 / (270.708139 * s.size),
            10000 / (271.299988 * s.size),
          );
        light(s.lamp);
        polish?.(s, c);
        let span = c.span / Math.min(1, cam.aspect * 1.25);
        cam.position.set(c.x, c.y, span / (2 * Math.tan((23 * Math.PI) / 360)));
        cam.near = Math.max(1, cam.position.z - (s.model ? 1100 : 465));
        cam.far = cam.position.z + 1850;
        cam.updateProjectionMatrix();
        head.rotation.set(c.rx, c.ry, 0, "YXZ");
        const center = c.anchor
          ? new T.Vector3(...c.anchor)
          : new T.Vector3(0, s.model ? c.y : 0, s.model ? -80 : -55);
        head.position
          .copy(center)
          .sub(center.clone().applyQuaternion(head.quaternion));
        r.render(scene, cam);
      }
      return {
        paint,
        size,
        tex,
        r,
        project,
        hit,
        faces,
        bodyRig,
        head,
        cam,
        sets,
      };
    }

    return { world };
  })();
  M["app"] = (() => {
    const { world } = M["view"];
    const $ = (s) => document.querySelector(s),
      by = (id) => $("#" + id),
      canvas = $("canvas"),
      data = window.bethany;
    const paths = [
      "M12 3A9 9 0 1 0 21 12 9 9 0 0 0 12 3M6 6l12 12M11 4l8 8M4 11l8 8",
      "M4 16l12-12q4-3 4 2l-11 13Q3 23 2 21Z M12 8l4 4 M5 15l4 4",
      "M2 7l10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5",
      "M12 2v20M9 5H3v14h6M15 5h6v14h-6",
      "M9 3H3v6M15 3h6v6M3 15v6h6M15 21h6v-6M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0",
      "M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
    ];
    function icon(i) {
      return (
        '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="' +
        paths[i] +
        '"/></svg>'
      );
    }
    for (let [id, i] of [
      ["hold", 3],
      ["center", 4],
      ["save", 5],
    ])
      by(id).insertAdjacentHTML("afterbegin", icon(i));
    const base = {
      region: 100,
      pigment: 100,
      flush: 100,
      relief: 100,
      grainSeed: 0,
      model: 0,
      lamp: 0,
      warm: 0,
      light: 0,
      rough: 100,
      pore: 95,
      detail: 110,
      root: 64,
      base: 0,
      cover: 0,
      shadow: 0,
      line: 0,
      blush: 0,
      lip: 0,
      thread: 100,
      matte: 100,
      size: 100,
      dye: "#ffffff",
    };
    const controls = {
      region: ["分区叠加强度", 0, 175],
      pigment: ["色素起伏", 0, 200],
      flush: ["局部血色", 0, 200],
      relief: ["微纹凹凸", 0, 200],
      grainSeed: ["纹理种子", 0, 999],
      light: ["肤色明度", -45, 45],
      warm: ["冷暖", -60, 60],
      detail: ["肤色起伏", 0, 200],
      pore: ["毛孔法线", 0, 180],
      rough: ["粗糙度", 40, 160],
      root: ["发根色深"],
      base: ["底妆"],
      cover: ["遮瑕"],
      shadow: ["眼影"],
      line: ["眼线"],
      blush: ["腮红"],
      lip: ["唇色"],
      thread: ["织纹凹凸", 0, 200],
      matte: ["面料粗糙度", 50, 130],
      size: ["织纹尺寸", 55, 235],
    };
    const dye = [
        "#ffffff",
        "#e8c6b1",
        "#c5a39a",
        "#95b0b3",
        "#829094",
        "#465058",
        "#363638",
      ],
      make = ["base", "cover", "shadow", "line", "blush", "lip"];
    const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
    function message(str) {
      by("msg").textContent = str;
      clearTimeout(timeout);
      timeout = setTimeout(() => (by("msg").textContent = ""), 1850);
    }
    function draw() {
      if (!api || pending) return;
      pending = true;
      requestAnimationFrame(() => {
        pending = false;
        api.paint(shown(), cam, false);
        markers();
        by("level").textContent = Math.round(45100 / cam.span) + "%";
      });
    }
    function choose(el, n) {
      [...el.children].forEach((b, i) => {
        b.classList.toggle("on", i === n);
        b.setAttribute("aria-pressed", i === n);
      });
    }
    function buttons(el, items, n, change) {
      el.innerHTML = "";
      items.forEach((t, i) => {
        let b = document.createElement("button");
        b.innerHTML = t;
        b.onclick = () => {
          choose(el, i);
          change(i);
          draw();
        };
        el.append(b);
      });
      choose(el, n);
    }
    function panel() {
      const node = by("panel");
      choose(by("tabs"), tab);
      let intro = (a, b) =>
        '<div class="line"><h2>' +
        a +
        '</h2><button id="restore" class="tiny">本页重置</button></div><p>' +
        b +
        "</p>";
      let slider = (k) => {
        let [txt, min = 0, max = 100] = controls[k];
        return (
          '<label for="' +
          k +
          '"><div class="line">' +
          txt +
          '<output></output></div><input type="range" id="' +
          k +
          '" min="' +
          min +
          '" max="' +
          max +
          '" value="' +
          s[k] +
          '"></label>'
        );
      };
      const slides = (keys) => keys.map(slider).join("");
      const thumbs = (names) =>
        '<div class="thumbs">' +
        names
          .map(
            (k, i) =>
              '<div><i data-map="' +
              k +
              '"></i>' +
              ["底色", "法线", "粗糙度"][i] +
              "</div>",
          )
          .join("") +
        "</div>";
      const modes = '<div class="modes" id="presets"></div>';
      let keys,
        presets = [],
        updates;
      if (tab >= 3 && tab !== 4) return extras(node, intro);
      if (tab === 4) {
        keys = hair;
        node.innerHTML =
          intro("卷发", "上下拖发梢改变长度，左右拖外层改变蓬松度。") +
          modes +
          "<hr><h3>发色</h3><div class=swatch></div>" +
          slides(hair.slice(0, 9));
        presets = ["舒展", "原卷", "蓬松"];
        updates = [
          { hairCurl: -65, hairVolume: -28, hairFrizz: -35 },
          { hairCurl: 0, hairVolume: 0, hairFrizz: 0 },
          { hairCurl: 51, hairVolume: 45, hairFrizz: 25 },
        ];
        const colors = [
          "#211b1a",
          "#38271c",
          "#50301e",
          "#784532",
          "#94613d",
          "#b28f63",
          "#8c8279",
        ];
        buttons(
          $(".swatch"),
          colors.map(() => ""),
          colors.indexOf(s.hairColor),
          (i) => (s.hairColor = colors[i]),
        );
        [...$(".swatch").children].forEach((b, i) => {
          b.style.setProperty("--c", colors[i]);
          b.title = colors[i];
          b.setAttribute("aria-label", colors[i]);
        });
      } else if (tab === 0) {
        keys = [
          "light",
          "warm",
          "detail",
          "pore",
          "rough",
          "region",
          "pigment",
          "flush",
          "relief",
          "grainSeed",
        ];
        if (!s.model) keys.push("root");
        node.innerHTML =
          intro("分区皮肤", "选择观察部位。下方滑杆同步调节全部分区。") +
          '<div id="focusParts" class="pointActions"></div><p class="note"><span id="scope">按住对比，单独关闭分区层。实时预览采用 512 贴图。</span></p>' +
          slides(keys.slice(5, 9)) +
          '<div class="line"><span id="seedNumber">纹理种子　' +
          s.grainSeed +
          '</span><button id="nextSeed" class="chip">换一组</button></div><hr><h3>基础肤色</h3>' +
          modes +
          slides(keys.slice(0, 5)) +
          (s.model ? "" : slides(["root"])) +
          '<a href="gallery.html">查看 19 区贴图 ↗</a>';
        const ids = [
          "cheek",
          "eye",
          "nose",
          "lips",
          "neck",
          "hand_back",
          "palm",
          "scalp",
          "forehead",
          "ear",
          "forearm",
        ];
        buttons(
          by("focusParts"),
          ids.map((k) => window.regional[k].name),
          -1,
          (i) => place(ids[i]),
        );
        for (const [i, b] of [...by("focusParts").children].entries()) {
          b.classList.add("chip");
          b.dataset.region = ids[i];
        }
        by("nextSeed").onclick = () => {
          s.grainSeed = (s.grainSeed + 1) % 1000;
          by("seedNumber").textContent = "纹理种子　" + s.grainSeed;
          commit();
          draw();
        };
        presets = ["偏冷", "原色", "偏暖"];
        updates = [{ warm: -36 }, { warm: 0 }, { warm: 36 }];
      } else if (tab === 1) {
        keys = make;
        node.innerHTML =
          intro("妆容", "独立调节六层妆容，保留原始底图。") +
          modes +
          "<hr>" +
          slides(make);
        presets = ["素颜", "淡妆", "定妆"];
        updates = [0, 0.52, 1].map((f) =>
          Object.fromEntries(
            keys.map((k, i) => [
              k,
              Math.round(data.layers[i + 1][1] * f * 100),
            ]),
          ),
        );
      } else {
        keys = ["thread", "matte", "size", "dye"];
        node.innerHTML =
          intro("粗纺亚麻", "本白亚麻 · 2K") +
          thumbs(["LinenColor", "LinenNormal", "LinenRough"]) +
          '<hr><h3>面料染色</h3><div class="swatch"></div><hr>' +
          slides(keys.slice(0, 3)) +
          '<p class="note">织纹按约 27 × 27 厘米的原布样映射。衣领和前襟使用近似比例。</p>';
        const sw = $(".swatch");
        buttons(
          sw,
          dye.map(() => ""),
          dye.indexOf(s.dye),
          (i) => {
            s.dye = dye[i];
          },
        );
        Array.from(sw.children).forEach((b, i) => {
          b.style.setProperty("--c", dye[i]);
          b.title = ["本白", "麦芽", "藕粉", "浅青", "灰蓝", "靛灰", "炭黑"][i];
          b.setAttribute("aria-label", b.title);
        });
      }
      const match = () =>
        updates.findIndex((row) =>
          Object.keys(row).every((k) => s[k] === row[k]),
        );
      if (updates)
        buttons(by("presets"), presets, match(), (i) => {
          Object.assign(s, updates[i]);
          panel();
        });
      by("restore").onclick = () => {
        for (const k of keys) s[k] = base[k];
        panel();
        draw();
      };
      node.querySelectorAll("[data-map]").forEach((el) => {
        el.style.backgroundImage = 'url("' + data.maps[el.dataset.map] + '")';
      });
      for (const e of node.querySelectorAll("input")) {
        let k = e.id;
        const fmt = () => {
          e.previousElementSibling.querySelector("output").value =
            (+e.min < 0 && s[k] > 0 ? "+" : "") +
            s[k] +
            (+e.min < 0 ? "" : "%");
          e.style.setProperty(
            "--v",
            (100 * (s[k] - e.min)) / (e.max - e.min) + "%",
          );
        };
        fmt();
        e.oninput = () => {
          s[k] = +e.value;
          fmt();
          if (updates) choose(by("presets"), match());
          draw();
        };
        e.ondblclick = () => {
          e.value = base[k];
          e.oninput();
          commit();
        };
      }
    }

    const hair = [
      "hairLength",
      "hairVolume",
      "hairDensity",
      "hairLayers",
      "hairCurl",
      "hairFrizz",
      "hairColor",
    ];
    hair.splice(6, 0, "collarEase", "templeFit", "curlSeparation");
    hair
      .slice(0, 9)
      .forEach(
        (k, i) =>
          (controls[k] = [
            [
              "长度",
              "蓬松",
              "厚度",
              "层次",
              "卷度",
              "碎发",
              "领口松量",
              "鬓角贴合",
              "分束",
            ][i],
            -100,
            100,
          ]),
      );
    const form = ["bodyHeight", "bodyShoulder", "bodyFat", "bodyHip"],
      muscle = "Deltoid Arm Forearm Chest Abs Back Glute Thigh Calf"
        .split(" ")
        .map((k) => "muscle" + k);
    const face = ["gazeX", "gazeY", "noseZ", "blink"];
    const colors = ["hairColor", "dye"],
      keysByTab = [[], make, [], face, hair, form, muscle, []];
    Object.assign(base, {
      pose: 0,
      inspect: 0,
      blink: 0,
      hairColor: "#50301e",
    });
    for (const k of [...face, ...hair.slice(0, 9), ...form, ...muscle])
      base[k] = 0;
    let s = { ...base },
      tab = 3,
      cam = {},
      view = 0,
      hold = false,
      api,
      pending = false,
      timeout,
      dots = false,
      mirror = true,
      selected = "",
      drag,
      staged,
      lastUrl;
    let history = [{ ...s }],
      cursor = 0;
    const shown = () =>
      hold
        ? tab === 0
          ? { ...s, region: 0 }
          : {
              ...base,
              region: 0,
              lamp: s.lamp,
              model: s.model,
              pose: s.pose,
              inspect: s.inspect,
            }
        : s;
    function commit() {
      if (staged || !api) return;
      if (JSON.stringify(history[cursor]) !== JSON.stringify(s)) {
        history.splice(cursor + 1);
        history.push({ ...s });
        if (history.length > 60) history.shift();
        cursor = history.length - 1;
      }
      by("undo").disabled = cursor === 0;
      by("redo").disabled = cursor === history.length - 1;
    }
    function undo(step) {
      cancel();
      const i = cursor + step;
      if (history[i]) {
        cursor = i;
        const same = tab === 0 && s.model === history[i].model;
        s = { ...history[i] };
        if (same) {
          panel();
          choose(by("lights"), s.lamp);
          draw();
          return;
        }
        go(s.model ? (tab === 6 ? 6 : 5) : [5, 6].includes(tab) ? 3 : tab);
        commit();
      }
    }
    function init() {
      paths.push(
        "M4 8q0-6 8-6t8 6v5q0 4-6 8h-4q-6-4-6-8ZM7 10h2m6 0h2m-7 6h4",
        "M3 19c5-3-2-16 9-16s3 14 9 16M8 21c4-5-2-10 5-15M15 9c-2 5 0 10 2 12",
        "M7 4L3 7v11l3-5 2 8h8l2-8 3 5V7l-4-3a5 5 0 0 1-10 0Z",
        "M3 18q2-8 6-14h5v4h-4l-1 6q10-7 12 2-7 9-18 2Z",
        "M10 3Q9 12 2 12q7 0 8 9 1-9 8-9-7 0-8-9ZM19 2v6m-3-3h6",
        "M4 10h10a6 6 0 1 1 0 12h-4M4 10l6-6M4 10l6 6",
      );
      by("undo").innerHTML = by("redo").innerHTML = icon(11);
      by("redo").style.transform = "scaleX(-1)";
      buttons(
        by("tabs"),
        ["皮肤", "妆容", "面料", "面部", "头发", "体型", "肌肉", "AI 调整"].map(
          (t, i) => icon([0, 1, 2, 6, 7, 8, 9, 10][i]) + t,
        ),
        3,
        go,
      );
      [...by("tabs").children].forEach(
        (e, i) => (e.style.order = [1, 2, 4, 0, 3, 5, 6, 7][i]),
      );
      buttons(by("variant"), ["正面", "斜侧", "侧面"], 0, (i) => {
        cam.ry = [0, 0.68, 1.43][i];
        cam.rx = 0;
      });
      buttons(by("lights"), ["柔光", "中性", "掠射光"], 0, (i) => (s.lamp = i));
      go(3);
    }
    function place(id) {
      const cue = by("scope");
      if (cue)
        cue.textContent =
          (id === "forearm"
            ? "长袖遮盖前臂，只能看袖口。"
            : id === "palm" || id === "hand_back"
              ? "手部为 P1 试贴，袖口边缘待修。"
              : "按住对比，只关闭分区层。") + "实时 512，材质库可分通道查看。";

      const hand = ["forearm", "hand_back", "palm"].includes(id),
        body = hand || ["scalp", "ear"].includes(id);
      s.model = +body;
      if (body) s.inspect = 0;
      by("shotNow").disabled = false;
      by("info").textContent =
        window.regional[id].name + "　/　" + (body ? "P1" : "R25");
      buttons(
        by("view"),
        body ? ["全身", "上身", "下身"] : ["定妆", "面部", "双眼", "衣领"],
        -1,
        (n) => focus(n),
      );
      if (hand) s.pose = 0;
      let [x, y, span, ry] = {
        cheek: [13, -20, 184, 0.09],
        nose: [0, -30, 88, 0.09],
        eye: [0, -3, 91, 0],
        lips: [0, -71, 87, 0],
        forehead: [0, 28, 133, 0],
        neck: [0, -139, 227, 0.23],
        scalp: [0, 44, 255, 0.4],
        ear: [-10, -16, 163, -1.22],
        forearm: [400, -539, 460, 0],
        hand_back: [474, -639, 360, 0],
        palm: [-466, -646, 480, 0],
      }[id] || [0, -24, 258, 0];
      cam = { x, y, span, ry, rx: 0 };
      view = 0;
      if (hand) {
        const palm = id === "palm",
          arm = id === "forearm";
        cam.ry = palm ? -1.39 : -0.55;
        cam.x = palm ? -470 : arm ? 421 : 478;
        cam.y = arm ? -584 : -675;
        cam.span = arm ? 332 : 287;
        cam.anchor = [cam.x, cam.y, arm ? 20 : 106];
      }
      if (id === "ear") {
        cam.x = 74;
        cam.anchor = [74, -19, -73];
      }
      const current = [...by("focusParts").children].findIndex(
        (b) => b.dataset.region === id,
      );
      choose(by("focusParts"), current);
      choose(by("variant"), -1);
      draw();
    }
    function focus(i, front = true) {
      const [x, y, span] = (
        s.model
          ? [
              [0, -752, 2020],
              [0, -320, 1110],
              [0, -980, 1500],
            ]
          : [
              [0, -61, 451],
              [0, -19, 260],
              [0, -1, 101],
              [8, -178, 166],
            ]
      )[i];
      view = i;
      cam = {
        x,
        y,
        span,
        rx: s.model ? 0 : 0.035,
        ry: front ? 0 : cam.ry || 0,
      };
      choose(by("view"), i);
      choose(by("variant"), front ? 0 : -1);
      hide();
      draw();
    }
    function go(i) {
      cancel();
      const prev = s.model;
      tab = i;
      selected = "";
      dots = false;
      if (tab !== 7) s.model = +(i === 5 || i === 6);
      by("shotNow").disabled = false;
      by("shotNow").title = "导出本地 P1 构建档案";
      buttons(
        by("view"),
        s.model ? ["全身", "上身", "下身"] : ["定妆", "面部", "双眼", "衣领"],
        0,
        (n) => focus(n),
      );
      choose(by("lights"), s.lamp);
      by("info").textContent = s.model ? "P1　/　体态检查" : "43 岁　/　R25";
      if (i === 7 || ((i === 5 || i === 6) && prev)) choose(by("view"), view);
      else focus(i === 2 ? 3 : i === 1 || i === 0 ? 1 : 0);
      panel();
      by("panel").scrollTop = 0;
      hide();
      draw();
    }
    function list() {
      if (!api) return [];
      if (tab === 3)
        return api.faces[0].handles.concat(
          [-1, 1].map((i) => ({
            id: "gaze" + i,
            label: "视线",
            point: [33 * i, -0.7, 2],
            x: "gazeX",
            y: "gazeY",
            sign: 1,
          })),
        );
      if (tab === 5 || tab === 6)
        return api.bodyRig.handles.filter((h) => keysByTab[tab].includes(h.id));
      return [];
    }
    function markers() {
      const el = by("marks");
      if (!dots || hold) {
        el.replaceChildren();
        return;
      }
      el.innerHTML = list()
        .map((h) => {
          const [x, y] = api.project(h.point);
          return (
            '<i data-key="' +
            h.id +
            '" style="left:' +
            x +
            "px;top:" +
            y +
            'px"></i>'
          );
        })
        .join("");
    }
    function hide() {
      by("mark").hidden = by("hover").hidden = true;
      canvas.style.cursor = "grab";
    }
    function tip(x, y, label) {
      for (let id of ["mark", "hover"]) {
        let el = by(id);
        el.hidden = false;
        el.style.left =
          (id === "mark" ? x : clamp(x + 26, 0, canvas.clientWidth - 162)) +
          "px";
        el.style.top = (id === "mark" ? y : y > 60 ? y - 42 : y + 26) + "px";
      }
      by("hover").textContent = label;
      canvas.style.cursor = "move";
    }
    function extras(node, intro) {
      if (tab === 7) return assist(node);
      node.innerHTML =
        intro(
          ["面部", "", "体型", "局部肌肉"][tab - 3],
          tab === 3
            ? "直接拖动眼周、眉毛、鼻翼、嘴唇和下颌。转到侧面可调鼻尖前后。"
            : "直接拖动模型上的部位，或点选下方区域后调整。",
        ) +
        '<div class="deck"><button id="points">显示调节点</button><button id="mirror">左右同步</button></div><div id="detail"></div>' +
        (tab === 3
          ? '<hr><h3>视线与眼睑</h3><div class="modes" id="gaze"></div><div class="deck"><button id="blink">闭眼检查</button><button id="flash">试眨眼</button></div><p class="hint">双击面部靠近，拖动瞳孔调整视线。按住 Shift 拖动可平移画面。</p>'
          : '<div class="pointActions" id="regions"></div><hr><h3>测试姿势</h3><div class="modes" id="pose"></div><h3>观察模式</h3><div class="modes two" id="inspect"></div><p class="hint">' +
            (s.inspect === 3
              ? "红色表示表面拉伸，蓝色表示压缩，绿色接近静止面积。"
              : "使用 P1 运动服检查体型，头发和上衣留在定妆视图。肌肉是局部外形控制。") +
            "</p>");
      by("restore").onclick = () => {
        for (const k of keysByTab[tab]) {
          if (k in base) s[k] = base[k];
          else delete s[k];
        }
        selected = "";
        panel();
        draw();
      };
      const points = by("points");
      points.classList.toggle("on", dots);
      points.textContent = dots ? "隐藏调节点" : "显示调节点";
      points.onclick = () => {
        dots = !dots;
        panel();
        draw();
      };
      if (tab === 3) {
        by("mirror").classList.toggle("on", mirror);
        by("mirror").onclick = () => {
          mirror = !mirror;
          panel();
        };
        buttons(
          by("gaze"),
          ["看向左", "居中", "看向右"],
          s.gazeX === 0 ? 1 : s.gazeX < 0 ? 0 : 2,
          (i) => {
            s.gazeX = (i - 1) * 55;
            s.gazeY = 0;
          },
        );
        by("blink").textContent = s.blink ? "睁眼" : "闭眼检查";
        by("blink").onclick = () => {
          s.blink = s.blink ? 0 : 100;
          panel();
          draw();
        };
        by("flash").onclick = () => {
          const start = performance.now(),
            v = s.blink;
          const tick = (t) => {
            if (t - start >= 370 || tab !== 3) {
              s.blink = v;
              draw();
              return;
            }
            s.blink = Math.round(
              100 * Math.sin(Math.PI * Math.min(1, (t - start) / 370)),
            );
            draw();
            requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        };
      } else {
        by("mirror").textContent = "转到背面";
        by("mirror").onclick = () => {
          cam.ry = cam.ry > 2 ? 0 : Math.PI;
          choose(by("variant"), cam.ry ? -1 : 0);
          draw();
        };
        const a = list();
        buttons(
          by("regions"),
          a.map((h) => h.label),
          a.findIndex((h) => h.id === selected),
          (i) => {
            selected = a[i].id;
            cam.ry = /Back|Glute/.test(selected) ? Math.PI : 0;
            choose(by("variant"), cam.ry ? -1 : 0);
            dots = true;
            panel();
          },
        );
        for (const b of by("regions").children) b.classList.add("chip");
        buttons(by("pose"), ["放松", "抬臂", "屈肘"], s.pose, (i) => {
          s.pose = i;
        });
        buttons(
          by("inspect"),
          ["运动服", "灰模", "骨骼", "拉伸"],
          s.inspect,
          (i) => {
            s.inspect = i;
            panel();
          },
        );
      }
      detail();
    }
    function detail() {
      const spot = by("detail");
      if (!spot) return;
      const h = list().find((x) => x.id === selected);
      if (!h) {
        spot.innerHTML =
          '<p id="selected">' +
          (tab === 3 ? "把指针移到脸上查看可调部位" : "选中部位可以分步微调") +
          "</p>";
        return;
      }
      const k = h.x;
      spot.innerHTML =
        '<div class="line" id="selected"><strong>' +
        h.label +
        '</strong><button id="local" class="tiny">还原部位</button></div>' +
        (tab === 3
          ? ""
          : '<div class="deck"><button id="dec">−</button><span>' +
            s[k] +
            '</span><button id="inc">＋</button></div>');
      if (tab !== 3)
        for (const id of ["dec", "inc"])
          by(id).onclick = () => {
            s[k] = clamp(s[k] + (id === "inc" ? 8 : -8), -100, 100);
            detail();
            draw();
          };
      by("local").onclick = () => {
        for (const key of [h.x, h.y, ...(h.id === "nose" ? ["noseZ"] : [])]) {
          if (!mirror && /([LR])$/.test(h.id)) s[key + h.id.slice(-1)] = 0;
          else {
            s[key] = 0;
            delete s[key + "L"];
            delete s[key + "R"];
          }
        }
        detail();
        draw();
      };
    }

    function cancel() {
      if (staged) {
        s = staged;
        staged = null;
        draw();
      }
    }
    function sanitize(obj) {
      if (!obj || typeof obj !== "object" || Array.isArray(obj))
        throw Error("需要参数对象");
      const v = {};
      for (const [k, x] of Object.entries(obj)) {
        if (!Object.hasOwn(base, k) && !face.includes(k))
          throw Error("无法识别 " + k);
        if (colors.includes(k)) {
          if (typeof x !== "string" || !/^#[0-9a-f]{6}$/i.test(x))
            throw Error(k);
          v[k] = x;
          continue;
        }
        let [, min = 0, max = 100] = controls[k] || [
          0,
          ...({
            pose: [0, 2],
            inspect: [0, 3],
            model: [0, 1],
            lamp: [0, 2],
            blink: [0, 100],
          }[k] || [-100, 100]),
        ];
        if (!Number.isInteger(x) || x < min || x > max)
          throw Error(k + " 允许 " + min + " 至 " + max);
        v[k] = x;
      }
      return v;
    }
    function parse(txt) {
      txt = txt.trim();
      if (txt[0] === "{") {
        const d = JSON.parse(txt);
        return sanitize(d.changes || d.parameters || d);
      }
      const ops = {
        分区: "region",
        色素: "pigment",
        微纹: "relief",
        血色: "flush",
        纹理种子: "grainSeed",
        蓬松: "hairVolume",
        发量: "hairDensity",
        厚度: "hairDensity",
        层次: "hairLayers",
        卷度: "hairCurl",
        长度: "hairLength",
        碎发: "hairFrizz",
        肩宽: "bodyShoulder",
        体脂: "bodyFat",
        眼尾: "outerY",
        嘴角: "cornerY",
        眉峰: "browY",
        视线: "gazeX",
        鼻翼: "wingX",
        下颌: "jawX",
        肤色: "warm",
        毛孔: "pore",
        明度: "light",
        腮红: "blush",
      };
      for (const h of api.bodyRig.handles) ops[h.label] = h.id;
      const out = {};
      for (const t of txt.split(/[,，、。\n]/).filter((x) => x.trim())) {
        const k = Object.keys(ops).find((x) => t.includes(x)),
          v = ops[k];
        if (!k) throw Error("请改写这项指令 " + t);
        let n = Number(t.match(/\d+/)?.[0] || 15);
        if (v === "grainSeed") {
          out[v] = n;
          continue;
        }
        if (/减|少|下移|低|降|左|冷|窄|短|收|薄|小|[-−]/.test(t)) n *= -1;
        out[v] = /重置|还原/.test(t) ? base[v] : s[v] + n;
      }
      if (!Object.keys(out).length) throw Error("请先填写调整内容");
      return sanitize(out);
    }
    function preview(changes) {
      cancel();
      const v = sanitize(changes?.changes ?? changes);
      if ("model" in v) throw Error("模型由视图切换");
      if (tab !== 7) go(7);
      const a = Object.keys(v);
      const before = { ...s };
      const cmd = by("cmd").value;
      if (
        a.some(
          (k) =>
            form.includes(k) ||
            muscle.includes(k) ||
            ["pose", "inspect"].includes(k),
        ) &&
        !s.model
      ) {
        go(5);
        go(7);
      } else if (
        s.model &&
        a.some((k) => hair.includes(k) || face.includes(k))
      ) {
        go(3);
        go(7);
      }
      by("cmd").value = cmd;
      staged = { ...before, model: s.model };
      for (const k of a) {
        delete s[k + "L"];
        delete s[k + "R"];
      }
      Object.assign(s, v);
      by("changes").textContent = a
        .map((k) => k + "   " + staged[k] + " → " + s[k])
        .join("\n");
      choose(by("lights"), s.lamp);
      draw();
    }
    function assist(el) {
      el.innerHTML =
        '<h2>AI 调整</h2><p>粘贴 AI 返回的参数，或用本地短指令试调。不会上传模型或调用云端。</p><textarea id="cmd" aria-label="调整指令" placeholder="卷度增加 25，发量减少 10，嘴角上移 8"></textarea><div class="pointActions" id="samples"></div><div class="deck"><button id="apply" class="on">试调</button><button id="copy">复制参数</button></div><div id="changes"></div><div class="deck"><button id="accept">保留</button><button id="cancel">放弃</button></div><p class="hint">试调后点保留。切换到其他部位会放弃未确认的调整。</p>';
      buttons(
        by("samples"),
        ["眉眼", "卷发", "体型"],
        -1,
        (i) =>
          (by("cmd").value =
            document.documentElement.lang === "en"
              ? JSON.stringify({
                  changes: [
                    { browY: -10, outerY: 12, cornerY: 8 },
                    { hairCurl: 25, hairVolume: 16, hairFrizz: -15 },
                    { bodyShoulder: 14, muscleDeltoid: 35, bodyFat: -12 },
                  ][i],
                })
              : [
                  "眉峰降低 10，眼尾上移 12，嘴角上移 8",
                  "卷度增加 25，蓬松增加 16，碎发减少 15",
                  "肩宽增加 14，三角肌增加 35，体脂减少 12",
                ][i]),
      );
      by("apply").onclick = () => {
        const cmd = by("cmd").value;
        cancel();
        try {
          preview(parse(cmd));
          by("cmd").value = cmd;
        } catch (e) {
          by("changes").textContent = e.message;
        }
      };
      by("accept").onclick = () => {
        if (staged) {
          staged = null;
          commit();
          by("changes").textContent = "已保留，可撤销";
        }
      };
      by("cancel").onclick = () => {
        cancel();
        choose(by("lights"), s.lamp);
        by("changes").textContent = "";
      };
      by("copy").onclick = async () => {
        const t =
          '请只返回 {"changes":{...}}，仅列出改动参数的绝对整数值。造型范围 -100 到 100，妆容与眨眼 0 到 100。不要更改 model。当前参数 ' +
          JSON.stringify({
            ...Object.fromEntries(face.map((k) => [k, 0])),
            ...s,
          });
        try {
          await navigator.clipboard.writeText(t);
          message("已复制参数");
        } catch {
          by("cmd").value = t;
          by("cmd").select();
        }
      };
    }
    function bind() {
      for (const h of api.faces[0].handles)
        for (const key of [h.x, h.y])
          if (!face.includes(key)) {
            face.push(key);
            base[key] = s[key] = 0;
            if (/[LR]$/.test(h.id)) face.push(key + "L", key + "R");
          }
      history = [{ ...s }];
      commit();
      window.eterna = { read: () => ({ ...s }), preview };
      by("undo").onclick = () => undo(-1);
      by("redo").onclick = () => undo(1);
      by("reset").onclick = () => {
        cancel();
        s = { ...base };
        go(3);
        message("已恢复初始外观");
      };
      document.addEventListener("click", () => queueMicrotask(commit));
      document.addEventListener("change", commit);
      by("center").onclick = by("lightReset").onclick = () => focus(view);
      function zoom(r) {
        cam.span = clamp(cam.span * r, 66, s.model ? 2560 : 795);
        draw();
      }
      by("out").onclick = () => zoom(1.18);
      by("in").onclick = () => zoom(0.85);
      const compare = (f) => {
        hold = f;
        by("hold").classList.toggle("on", f);
        draw();
      };
      by("hold").onpointerdown = (e) => {
        by("hold").setPointerCapture(e.pointerId);
        compare(true);
      };
      by("hold").onlostpointercapture = () => compare(false);
      window.onkeydown = (e) => {
        if (e.target.matches("input,textarea")) return;
        if (e.code === "Space" && !e.repeat) {
          e.preventDefault();
          compare(true);
        }
        if ((e.metaKey || e.ctrlKey) && e.code === "KeyZ") {
          e.preventDefault();
          undo(e.shiftKey ? 1 : -1);
        }
      };
      window.onkeyup = (e) => {
        if (e.code === "Space") compare(false);
      };
      window.onblur = () => compare(false);
      canvas.onwheel = (e) => {
        e.preventDefault();
        zoom(Math.exp(clamp(e.deltaY * 0.0018, -0.3, 0.3)));
      };
      const nearest = (x, y) => {
        let best = null,
          dmin =
            tab === 3
              ? clamp((10 * canvas.clientHeight) / cam.span, 12, 40)
              : 36;
        for (let h of list()) {
          const [a, b] = api.project(h.point),
            d = Math.hypot(a - x, b - y);
          if (d < dmin) {
            best = h;
            dmin = d;
          }
        }
        return best;
      };
      canvas.onpointerdown = (e) => {
        canvas.setPointerCapture(e.pointerId);
        const x = e.offsetX,
          y = e.offsetY;
        let h = e.shiftKey || e.altKey ? null : nearest(x, y);
        if (tab === 4 && !e.altKey && !e.shiftKey) {
          const q = api.hit(x, y);
          if (q)
            h = {
              label: "蓬松 / 长度",
              x: "hairVolume",
              y: "hairLength",
              sign: q[0] < 0 ? -1 : 1,
            };
        }
        if (h) {
          selected = h.id;
          detail();
        }
        drag = { x, y, h, pan: e.shiftKey, v: { ...s }, c: { ...cam } };
      };
      canvas.onpointermove = (e) => {
        if (!drag) {
          let h = nearest(e.offsetX, e.offsetY);
          if (h) tip(...api.project(h.point), h.label);
          else hide();
          return;
        }
        const { x, y, h, v, c, pan } = drag,
          dx = e.offsetX - x,
          dy = e.offsetY - y;
        if (!h) {
          if (pan) {
            cam.x = c.x - (dx * cam.span) / canvas.clientHeight;
            cam.y = c.y + (dy * cam.span) / canvas.clientHeight;
          } else {
            cam.ry = c.ry + dx * 0.005;
            cam.rx = clamp(c.rx + dy * 0.003, -0.48, 0.48);
            choose(by("variant"), -1);
          }
          hide();
          draw();
          return;
        }
        const set = (key, t) => {
          const side =
            !mirror && tab === 3 && /[LR]$/.test(h.id) ? h.id.slice(-1) : "";
          if (!side) {
            delete s[key + "L"];
            delete s[key + "R"];
          }
          s[key + side] = clamp(
            Math.round((v[key + side] ?? v[key] ?? 0) + t),
            -100,
            100,
          );
        };
        if (tab === 3) {
          if (h.id === "nose" && Math.abs(Math.sin(cam.ry)) > 0.5)
            set("noseZ", dx * Math.sign(Math.sin(cam.ry)) * 1.6);
          else set(h.x, dx * h.sign * 1.5);
          set(h.y, -dy * 1.5);
        } else if (tab === 4) {
          set(h.x, dx * h.sign);
          set(h.y, dy * 0.65);
        } else
          set(
            h.x,
            (h.x === "bodyHeight"
              ? dy
              : Math.abs(dx) > Math.abs(dy)
                ? h.sign * dx * Math.sign(Math.cos(cam.ry))
                : -dy) * 1.5,
          );
        tip(e.offsetX, e.offsetY, h.label);
        draw();
      };
      canvas.onlostpointercapture = () => {
        if (drag?.h) panel();
        drag = null;
        commit();
        hide();
      };
      canvas.onpointerleave = hide;
      canvas.ondblclick = () => focus(view === 0 ? 1 : 0);
      // Executed inside Studio03 bind(). One normalized state for files, UI and local agents.
      const schema = "eterna.studio04/Bethany",
        residentId = "bethany";
      const record = () => {
        if (staged) throw Error("请先保留或放弃当前试调");
        return { schema, residentId, parameters: sanitize(s) };
      };
      function restore(data) {
        if (
          !data ||
          ![
            schema,
            "eterna.studio03/Bethany",
            "eterna.studio02/Bethany",
            "eterna.texture01/Bethany",
          ].includes(data.schema) ||
          (data.schema === schema && data.residentId !== residentId)
        )
          throw Error("居民或档案版本不符");
        const next = sanitize(data.parameters);
        cancel();
        s = { ...base, ...next };
        go(s.model ? 5 : 3);
        commit();
        return record();
      }
      function accept() {
        if (staged) {
          staged = null;
          commit();
          draw();
          if (by("changes")) by("changes").textContent = "已保留，可撤销";
        }
        return record();
      }
      Object.assign(window.eterna, {
        createRecipe: (binding) => M.recipe(binding, record()),
        record,
        restore,
        accept,
        cancel,
        undo: () => undo(-1),
        redo: () => undo(1),
      });
      function download() {
        const payload = JSON.stringify(record(), null, 2);
        const a = document.createElement("a");
        a.href = URL.createObjectURL(
          new Blob([payload], { type: "application/json" }),
        );
        a.download = "Bethany.json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      }
      by("save").onclick = () => {
        try {
          download();
        } catch (e) {
          message(e.message);
        }
      };
      by("open").onclick = () => by("file").click();
      by("file").onchange = async (e) => {
        try {
          const f = e.target.files[0];
          if (!f || f.size > 64000) throw Error("档案大小不符");
          restore(JSON.parse(await f.text()));
          message("已载入，可撤销");
        } catch (error) {
          message("无法载入 · " + error.message);
        } finally {
          e.target.value = "";
        }
      };
      by("closeHD").onclick = () => by("renderBox").close();
      by("shotNow").onclick = () => {
        try {
          record();
        } catch (e) {
          message(e.message);
          return;
        }
        const box = by("renderBox"),
          status = by("hdStatus");

        status.innerHTML =
          '<p>导出当前外观参数，可交给兼容的 P1 本地构建工具。此文件不含网格、绑定或纹理。网页不会启动 Blender。</p><button class="primary" id="package04">保存 Bethany.json</button>';
        by("package04").onclick = download;
        box.showModal();
      };
    }
    // Keep an edited portrait in this tab while visiting the material viewer.
    // Nothing about the resident or the edit goes into links or requests.
    function connectGallery() {
      const key = "eterna.studio04.gallery";
      if (new URLSearchParams(location.search).has("resume")) {
        try {
          const draft = sessionStorage.getItem(key);
          if (draft) window.eterna.restore(JSON.parse(draft));
          sessionStorage.removeItem(key);
        } catch {
          message("请重新导入档案");
        }
      }
      document.addEventListener("click", (event) => {
        const a = event.target.closest('a[href="gallery.html"]');
        if (!a || event.ctrlKey || event.metaKey || event.shiftKey) return;
        try {
          const snapshot = window.eterna.record();
          sessionStorage.setItem(key, JSON.stringify(snapshot));
          event.preventDefault();
          location.assign("gallery.html?resume=1");
        } catch (error) {
          event.preventDefault();
          message(staged ? error.message : "请先保存档案，再单独打开材质库。");
        }
      });
    }
    async function start() {
      if (!data) throw Error("模型未载入。");
      init();
      api = await world(canvas, data);
      api.paint(s, cam, false);
      bind();
      connectGallery();
      panel();
      const area = location.hash.slice(1);
      if (Object.hasOwn(window.regional, area)) {
        go(0);
        place(area);
      }
      draw();
      by("status").hidden = true;
      new ResizeObserver(() => {
        api.size();
        draw();
      }).observe(canvas);
    }
    start().catch((e) => {
      by("status").textContent = "载入失败 · " + e.message;
      console.error(e.stack);
    });

    return {};
  })();
}
