export function workshopRig(M) {
  M["body"] = (() => {
    const { unzlibSync } = M.fflate;
    // Keep the skin mesh hidden until both garments have been attached.
    // Positions are millimetres about the neutral eye midpoint, Y up, +Z toward camera.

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
      if (!D || !old) throw Error("Missing body or neutral geometry");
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
      if (
        anchors.size !== 92 ||
        index.length !== 60816 * 3 ||
        map.length !== 32334
      )
        throw Error("04 P1 split topology mismatch");
      const fullIndex = new T.BufferAttribute(index, 1),
        diagnosticIndex = new T.BufferAttribute(new Uint16Array(lists[1]), 1);
      clothGeo.setIndex(lists[0]);
      skinGeo.setIndex(fullIndex);
      // Immutable material coordinates, indexed by welded ID so chart copies agree.
      const skinRest = new Float32Array(p.length),
        skinPart = new Float32Array(map.length * 4);
      const zones = f32(D.skinPart); // neck, distal forearm, dorsum, palm
      const region = new Float32Array(map.length * 4);
      function fade(t) {
        t = clamp(t, 0, 1);
        return t * t * (3 - 2 * t);
      }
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
        // Smooth residual weights in neutral eye space, identical on UV duplicates.
        const a = 4 * i,
          x = Math.abs(rest[3 * v]),
          down = -rest[3 * v + 1];
        // Rounded preview weights may sum to 129/128. Preserve ratios and
        // distribute the remaining coverage only after correcting overshoot.
        const total =
          skinPart[a] + skinPart[a + 1] + skinPart[a + 2] + skinPart[a + 3];
        if (total > 1 + 2 / 128) throw Error("Invalid regional skin weights");
        if (total > 1) for (let k = 0; k < 4; k++) skinPart[a + k] /= total;
        const residual = Math.max(
          0,
          1 - skinPart[a] - skinPart[a + 1] - skinPart[a + 2] - skinPart[a + 3],
        );
        const arm = fade((x - 143) / 72) * (1 - fade((down - 770) / 50));
        const leg = fade((down - 671) / 115),
          foot = fade((down - 1445) / 58);
        region[a] = residual * (1 - arm) * (1 - leg);
        region[a + 1] = residual * arm;
        region[a + 2] = residual * (1 - arm) * leg * (1 - foot);
        region[a + 3] = residual * (1 - arm) * leg * foot;
      }
      attr(skinGeo, "skinRest", skinRest, 3);
      attr(skinGeo, "skinPart", skinPart, 4);
      attr(skinGeo, "skinRegion", region, 4);
      attr(skinGeo, "skinId", Float32Array.from(map), 1);
      skinGeo.userData.regionOrder = ["torso", "upperArm", "leg", "foot"];
      skinGeo.userData.skinPartOrder = ["neck", "forearm", "handBack", "palm"];
      skinGeo.userData.tile = 1002;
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
      let dressed = false,
        skinMaterial = old.material;
      function setSkinMaterial(material) {
        if (!material?.isMaterial) throw Error("04 expected skin material");
        skinMaterial = material;
        if (mode === 0) hands.material = material;
      }
      function syncDisplay() {
        const diag = mode > 0;
        skinGeo.setIndex(diag ? diagnosticIndex : fullIndex);
        hands.visible = dressed && mode !== 3;
        suit.visible = dressed && diag && mode !== 3;
        heat.visible = dressed && mode === 3;
        skel.visible = joints.visible = dressed && mode === 2;
        hands.material = diag ? graySkin : skinMaterial;
        suit.material = mode === 2 ? dark : kit;
        clothGeo.setAttribute("color", mode === 2 ? fabric : monochrome);
      }
      function setDressed(ok) {
        const live = (name) => {
          let o = group.getObjectByName(name);
          if (!o?.isMesh || !o.geometry?.attributes.position?.count)
            return false;
          for (; o && o !== group; o = o.parent) if (!o.visible) return false;
          return o === group;
        };
        const ready = !!ok && live("02 | linen") && live("02 | pants");
        if (ready !== dressed) {
          dressed = ready;
          syncDisplay();
        }
        return dressed;
      }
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
        fields,
        hField,
        previewPose = "neutral",
        placement = null,
        previous = {};
      const ext = window.eternaPose04;
      const record = () => ({
        schema: "eterna.pose04/3",
        residentId: "bethany",
        previewPose,
      });
      function restore(data, params = previous) {
        if (data.residentId && data.residentId !== "bethany")
          throw Error("04 resident mismatch");
        update({ ...params, previewPose: data.previewPose || "neutral" });
        return record();
      }
      function update(params = {}) {
        const selected = params.previewPose ?? previewPose;
        if (!["neutral", "relaxed", "seated"].includes(selected))
          throw Error("04 unknown preview pose");
        if (selected !== "neutral" && !ext?.poses[selected])
          throw Error("Missing workshop postures");
        previous = { ...params };
        previewPose = selected;
        const extra = previewPose !== "neutral",
          pose = extra ? previewPose : Math.round(clamp(params.pose, 0, 2)),
          inspect = Math.round(clamp(params.inspect, 0, 3));
        const values = D.keys.map((k) => amount(params, k)),
          height = amount(params, "bodyHeight") * 0.09;
        const stamp = [pose, height, ...values].join(",");
        if (stamp === last && mode === inspect) return;
        const shape = extra ? ext.poses[pose] : D.poses[pose];
        if (pose !== active) {
          base = pose ? f32(shape.p) : rest;
          fields = D.keys.map((k) => read(shape.fields[k], Int16Array));
          active = pose;
          hField = extra ? read(shape.fields.bodyHeight, Int16Array) : null;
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
          if (extra) {
            if (height)
              for (let i = 0; i < xyz.length; i++)
                xyz[i] += (hField[i] * amount(params, "bodyHeight")) / 64;
          } else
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
          placement = ext
            ? JSON.parse(JSON.stringify(ext.anchors[previewPose]))
            : { joints: {}, matrices: {}, focus: {} };
          const point = (a, b, t) =>
            placement.joints[a].map(
              (v, i) => v * (1 - t) + t * placement.joints[b][i],
            );
          for (const k of new Set(bones)) {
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
            const m = placement.matrices[k],
              off = k.endsWith("_l") ? dx : -dx;
            const [sx, sy, sz] = extra
              ? [m[0] * off, m[4] * off, m[8] * off]
              : [off, 0, 0];
            placement.joints[k] = [x + sx, extra ? y + sy : scaleY(y), z + sz];
            if (m) {
              m[3] += sx;
              m[7] += sy;
              m[11] += sz;
            }
          }
          placement.focus = {
            hand_back: point("hand_l", "middle_03_l", 0.48),
            palm: point("hand_r", "middle_03_r", 0.48),
            forearm: point("lowerarm_l", "hand_l", 0.63),
          };
          bones.forEach((k, i) => lineP.set(placement.joints[k], 3 * i));
          lines.attributes.position.needsUpdate = true;
          lines.computeBoundingSphere();
        }
        if (inspect === 3) stress();
        mode = inspect;
        last = stamp;
        syncDisplay();
      }
      update();
      old.visible = false;
      group.add(root);
      root.userData.seamMatches = anchors.size;
      return (group.userData.eternaRig04 = {
        handles,
        update,
        anchors: () => placement,
        record,
        restore,
        skin: hands,
        setDressed,
        setSkinMaterial,
      });
    }

    return { installBody };
  })();
  M["face"] = (() => {
    // Studio02 · Bethany, millimetres in the eye-centred frame.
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
      const limitFold = EternaEyes.fold(face, canthusGuard(face));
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
          const move = EternaEyes.motion(a, y, z, mid, width, depth, fade);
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
  M["wardrobe"] = (() => {
    const { unzlibSync } = M.fflate;
    // Studio03 R25 Preview only. The neutral full-body rig has its own geometry.
    function ramp(a) {
      a = Math.max(0, Math.min(1, a));
      return a * a * (3 - 2 * a);
    }
    const control = (a) => Math.max(-1, Math.min(1, (Number(a) || 0) / 100));
    const { read } = M.groom;
    function offsets(source, geometry) {
      const dst = new Int16Array(geometry.attributes.position.array.length / 2);
      let cursor = 0;
      for (const bytes of Array.isArray(source) ? source : [source]) {
        const delta = read(bytes, Int16Array);
        dst.set(delta, cursor);
        cursor += delta.length;
      }
      if (cursor !== dst.length) throw Error("Hair offset length mismatch");
      return dst;
    }
    function portrait(T, group) {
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
          throw Error("Studio03 Preview required: " + name);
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
            const lapel =
              ramp((z + 110) / 53) *
              ramp((y + 243) / 65) *
              ramp((114 - Math.abs(x)) / 63);
            dest[j + 1] -= 8.8 * lapel;
            dest[j] += x * 0.047 * lapel;
            dest[j + 2] = z - lift * sz + lapel * 4.5;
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
    // Immutable R25 guides and materials stay on the portrait. The full-body
    // instances use the same colour uniforms, opt/radius data, UVs and fabric.
    function installWardrobe(T, group) {
      const view = portrait(T, group),
        source = (k) => group.getObjectByName(k);
      const hair = source("hair");
      let layer,
        skin,
        cloth = [],
        locks = [],
        active = "",
        lastHair = -1,
        bodyVer = -1,
        lastEase;
      function init(body, pack) {
        skin =
          body.getObjectByName("04 | training set")?.geometry.attributes
            .position;
        if (!read || skin?.count !== pack.bodyCount)
          throw Error("Fitted garment and body counts disagree");
        layer = new T.Group();
        layer.name = "02 | fitted wardrobe";
        body.add(layer);
        function add(k, g) {
          const lower = k === "pants",
            src = source(lower ? "linen" : k);
          const mat = lower
            ? new T.MeshStandardMaterial({
                name: "02 | warm greige",
                color: 0xb6b0a5,
                side: T.DoubleSide,
                roughness: 0.79,
                metalness: 0,
                normalMap: src.material.normalMap || null,
                normalScale: new T.Vector2(0.25, 0.25),
              })
            : src.material;
          const o = new T.Mesh(g, mat);
          o.name = "02 | " + k;
          o.castShadow = src.castShadow;
          o.receiveShadow = src.receiveShadow;
          o.renderOrder = src.renderOrder;
          layer.add(o);
          return o;
        }
        for (const [key, v] of Object.entries(pack.parts)) {
          const g = new T.BufferGeometry(),
            uv = read(v.uv, Float32Array),
            n = uv.length / 2;
          const p = new T.BufferAttribute(new Float32Array(3 * n), 3);
          g.setAttribute("position", p);
          g.setAttribute("uv", new T.BufferAttribute(uv, 2));
          g.setAttribute(
            "color",
            new T.BufferAttribute(new Uint8Array(n * 3).fill(255), 3, true),
          );
          g.setAttribute(
            "seamWeight",
            new T.BufferAttribute(new Uint8Array(n).fill(255), 1, true),
          );
          g.setIndex(new T.BufferAttribute(read(v.i, Uint16Array), 1));
          cloth.push({ key, g, p });
          add(key, g);
        }
        for (const key of ["hair", "root", "loose"]) {
          const g = new T.BufferGeometry(),
            src = source(key).geometry;
          for (const [k, a] of Object.entries(src.attributes))
            g.setAttribute(
              k,
              k === "position" || k === "fiber" ? a.clone() : a,
            );
          g.setIndex(src.index);
          locks.push({ g, key, src, delta: offsets(pack.hair[key], src) });
          const obj = add(key, g);
          if (key === "hair") obj.userData.setHair = hair.userData.setHair;
        }
      }
      function update(s = {}, body, anchors) {
        view.update(s);
        if (!body || !s.model) return;
        const pack = window.eternaFit02;
        if (pack?.schema !== "eterna.fit02/4")
          throw Error("Missing outfit geometry");
        if (!layer) init(body, pack);
        layer.visible = true;
        const selected = anchors?.previewPose || s.previewPose || "neutral";
        const mode =
          selected === "neutral"
            ? ["neutral", "raise", "elbow"][Math.round(Number(s.pose) || 0)] ||
              "neutral"
            : selected;
        const pose = pack.poses[mode] || pack.poses.neutral;
        const ease = control(s.collarEase);
        if (active !== mode || bodyVer !== skin.version || lastEase !== ease) {
          const changed = active !== mode;
          if (changed) layer.userData.reference = read(pose.ref, Int16Array);
          const ref = layer.userData.reference,
            z = skin.array;
          for (const part of cloth) {
            const { key, g, p } = part,
              v = pose.parts[key];
            if (changed) {
              if (v.index)
                g.setIndex(
                  new T.BufferAttribute(read(v.index, Uint16Array), 1),
                );
              part.base = read(v.p, Int16Array);
              part.bind = read(v.bind, Uint16Array);
            }
            const arr = p.array,
              a = part.base,
              b = part.bind;
            for (let j = 0; j < arr.length; j += 3) {
              const x = a[j] / 16,
                y = a[j + 1] / 16,
                f = a[j + 2] / 16;
              const move = ramp((-y - 123) / 93);
              const u = b[j] * 3,
                vv = b[j + 1] * 3,
                w = b[j + 2] * 3;
              for (let k = 0; k < 3; k++)
                arr[j + k] =
                  a[j + k] / 16 +
                  (move *
                    (z[u + k] +
                      z[vv + k] +
                      z[w + k] -
                      (ref[u + k] + ref[vv + k] + ref[w + k]) / 16)) /
                    3;
              if (ease && y > -234 && Math.abs(x) < 115) {
                const h =
                  ease * ramp((y + 234) / 70) * ramp((115 - Math.abs(x)) / 45);
                arr[j] += h * x * 0.034;
                arr[j + 1] += h;
                arr[j + 2] += h * (2 - 4 * ramp((-f - 66) / 60));
              }
            }
            p.needsUpdate = true;
            g.computeVertexNormals();
            if (key === "linen") joinNormals(arr, g.attributes.normal.array);
            g.boundingBox = g.boundingSphere = null;
          }
          bodyVer = skin.version;
          lastEase = ease;
          active = mode;
        }
        if (lastHair === hair.geometry.attributes.position.version) return;
        for (const { key, g, src, delta } of locks) {
          if (lastHair >= 0 && key !== "hair") continue;
          const { position: p, fiber: d } = g.attributes,
            srcP = src.attributes.position.array;
          for (let i = 0; i < srcP.length; i += 6) {
            for (let axis = 0; axis < 3; axis++) {
              const m = i / 2 + axis,
                q = srcP[i + axis] + delta[m] / 32;
              p.array[i + axis] = p.array[i + 3 + axis] = q;
            }
          }
          const count = key === "hair" ? 31 : 9;
          for (let i = 0; i < srcP.length; i += 6) {
            const k = (i / 6) % count,
              l = k ? i - 6 : i,
              r = k === count - 1 ? i : i + 6;
            for (let a = 0; a < 3; a++)
              d.array[i + a] = d.array[i + 3 + a] =
                p.array[r + a] - p.array[l + a];
          }
          p.needsUpdate = d.needsUpdate = true;
          g.boundingSphere = g.boundingBox = null;
        }
        lastHair = hair.geometry.attributes.position.version;
      }
      function reset() {
        view.reset();
        if (layer) layer.visible = false;
        active = "";
        lastHair = -1;
      }
      function dressed() {
        return !!(
          layer?.visible &&
          active &&
          ["linen", "pants"].every((k) => {
            const o = layer.getObjectByName("02 | " + k);
            return (
              o?.visible &&
              o.material.visible &&
              o.geometry.index?.count > 1000 &&
              o.geometry.attributes.position.version > 0
            );
          })
        );
      }
      return { update, reset, dressed };
    }
    // Blend directions only inside the panel overlap. Keep UVs and topology distinct
    // so a fabric edit cannot drag a button or wipe out a fitting change.
    function joinNormals(p, n) {
      const sx = 44,
        plane = 22 * sx,
        field = new Float32Array(plane * 24 * 3);
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < p.length; i += 3) {
          const x = p[i],
            y = p[i + 1],
            z = p[i + 2];
          if (y < -415 || y > -117 || Math.abs(x) > 370 || z < -287 || z > 103)
            continue;
          const u = x / 20 + 21,
            v = y / 20 + 22,
            t = z / 20 + 16,
            a = Math.floor(u),
            b = Math.floor(v),
            c = Math.floor(t);
          let A = 0,
            B = 0,
            C = 0;
          for (let j = 0; j < 8; j++) {
            const w =
              (j & 1 ? u - a : 1 - u + a) *
              (j & 2 ? v - b : 1 - v + b) *
              (j & 4 ? t - c : 1 - t + c);
            const k =
              3 *
              (a +
                (j & 1) +
                sx * (b + ((j & 2) >> 1)) +
                plane * (c + (j >> 2)));
            if (pass === 0) {
              field[k] += n[i] * w;
              field[k + 1] += n[i + 1] * w;
              field[k + 2] += n[i + 2] * w;
            } else {
              A += w * field[k];
              B += w * field[k + 1];
              C += w * field[k + 2];
            }
          }
          if (pass === 1) {
            const side = ramp((Math.abs(x) - 85) / 57);
            const amt =
              0.9 *
              ramp((-y - 197 + 44 * side) / 51) *
              ramp((y + 401) / 56) *
              (1 - 0.88 * ramp((53 - Math.abs(x)) / 33) * ramp((y + 301) / 55));
            const len = Math.hypot(A, B, C);
            if (len < 1e-5 || amt === 0) continue;
            const q =
              (A * n[i] + B * n[i + 1] + C * n[i + 2] < 0 ? -amt : amt) / len;
            A = q * A + (1 - amt) * n[i];
            B = q * B + (1 - amt) * n[i + 1];
            C = q * C + (1 - amt) * n[i + 2];
            const inv = 1 / Math.max(0.00001, Math.hypot(A, B, C));
            n[i] = A * inv;
            n[i + 1] = B * inv;
            n[i + 2] = C * inv;
          }
        }
      }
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
      await Promise.all(
        Object.entries(data.maps).map(async ([k, url]) => {
          const img = M.textures.get(url);
          let t = (tex[k] = new T.Texture(img));
          if (/Color|BareP1|Iris/.test(k)) t.colorSpace = T.SRGBColorSpace;
          if (k.startsWith("Linen")) t.wrapS = t.wrapT = T.RepeatWrapping;
          t.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy());
          t.needsUpdate = true;
        }),
      );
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
      const irisTint = { value: new T.Vector4(1, 1, 1, 0) };
      eye.onBeforeCompile = (shader) => {
        shader.uniforms.eTint = irisTint;
        shader.fragmentShader = "uniform vec4 eTint;\n" + shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <map_fragment>",
          `#include <map_fragment>
  vec2 iris=(vMapUv-.5)*2.;
  float q=length(iris);
  float edge=1.-smoothstep(.325,.44,q);
  float cap=smoothstep(-.26,.25,iris.y);
  float ring=smoothstep(.12,.21,q)*(1.-smoothstep(.32,.385,q));
  vec3 rgb=eTint.rgb;
  vec3 l=vec3(.2126,.7152,.0722);
  vec3 chroma=rgb/max(.038,dot(rgb,l));
  diffuseColor.rgb=mix(diffuseColor.rgb,chroma*dot(diffuseColor.rgb,l)*1.16,eTint.w*ring*.79);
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
        uStock: { value: 1 },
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
    // Balance the painted orbital tint before makeup. Project only the
    // cavity occlusion in model space, leaving the nose wings untouched.
    vec2 fxy=vec2(abs(pointV.x),pointV.y);
    float frontGrade=uStock*uMix*smoothstep(-39.,-15.,pointV.z);
    vec2 peri=(fxy-vec2(32.,0.))/vec2(21.,13.);
    float orbit=exp(-dot(peri,peri))*frontGrade;
    vec3 neutralSkin=dot(rawCol,vec3(.2126,.7152,.0722))*vec3(1.43,.904,.735);
    rawCol=mix(rawCol,neutralSkin,orbit*.80);
    vec2 air=(fxy-vec2(8.6,-41.1))/vec2(6.4,5.);
    float inlet=(1.-smoothstep(.16,1.,dot(air,air)))*smoothstep(7.,14.,pointV.z)
                *(1.-smoothstep(22.,28.,pointV.z));
    vec2 alar=(fxy-vec2(11.,-38.))/vec2(18.,13.);
    float noseSheen=exp(-dot(alar,alar));
    rawCol*=1.-.59*inlet*frontGrade;
    deltaR+=frontGrade*(.022-.102*noseSheen);
    rawCol+=frontGrade*.25*(rawCol-low)*gate;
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
            "varying float seamV;varying vec3 pointV;uniform sampler2D uNeck;uniform float uStock,uMix,uAmt,uOffset,uValue[7];uniform sampler2D uBase,uCos,uZone,uRoot;\n";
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
      const ratio = Math.min(2, Math.max(1.28, devicePixelRatio || 1));
      const size = () => {
        const w = canvas.clientWidth,
          h = canvas.clientHeight;
        cam.aspect = w / h;
        r.setPixelRatio(Math.min(ratio, 2304 / Math.max(w, h)));
        r.setSize(w, h, false);
      };
      size();
      // Injected into world(), following creation of the shared materials and rig.
      const skin04 = await window.EternaSkin04.attach(T, {
        sets,
        mats,
        bodyRig,
        tex,
      });
      EternaEyes.decorate(eye);
      let breathRig,
        depthInstalled = false,
        viewState;
      const activeGroup = sets[1];
      function dress(s) {
        if (!bodyRig.setDressed(wardrobe.dressed()))
          throw Error("衣物数据不完整，已停止显示");
        skin04.update(s);
        if (!depthInstalled) {
          activeGroup.traverse((o) => {
            if (o.isMesh && o.castShadow && !o.customDepthMaterial) {
              o.customDepthMaterial = new T.MeshDepthMaterial({
                depthPacking: T.RGBADepthPacking,
                side: o.material.side,
              });
            }
          });
          depthInstalled = true;
          breathRig = M.breathe.installIdle(T, activeGroup);
        }
        breathRig.refresh();
      }
      // Work submitted to WebGL can take much longer than the JS call.
      // Only background motion waits on this fence. Edits always have priority.
      const gl = r.getContext();
      let fence = null,
        submitted = 0,
        yieldUntil = 0;
      function canAnimate() {
        if (gl.isContextLost()) return false;
        if (fence) {
          const result = gl.clientWaitSync(fence, 0, 0);
          if (result === gl.TIMEOUT_EXPIRED) return false;
          gl.deleteSync(fence);
          fence = null;
          const now = performance.now();
          // Leave time for input and compositing on slow software renderers.
          const latency = now - submitted;
          if (latency > 120) yieldUntil = now + Math.min(1600, latency);
        }
        return performance.now() >= yieldUntil;
      }
      function safeRender() {
        if (!wardrobe.dressed() || sets[0].visible || !activeGroup.visible)
          throw Error("请检查上衣与长裤");
        if (fence) gl.deleteSync(fence);
        submitted = performance.now();
        r.render(scene, cam);
        fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      }
      function resetMotion(s) {
        breathRig?.reset();
        if (s) faces[1].update(s);
      }
      function animate(s, t, strength) {
        const q = EternaEyes.sample(t, s, { seed: 43 });
        if (strength < 1)
          for (const k of ["gazeX", "gazeY", "upperY", "lowerY"])
            if (k in q) q[k] = s[k] + strength * (q[k] - s[k]);
        faces[1].update({ ...s, ...q });
        const bodyState = breathRig.update(t, s.previewPose, strength);
        safeRender();
        return { ...bodyState, ...q };
      }
      function pick(x, y) {
        const ray = new T.Raycaster();
        ray.setFromCamera(
          new T.Vector2(
            (2 * x) / canvas.clientWidth - 1,
            1 - (2 * y) / canvas.clientHeight,
          ),
          cam,
        );
        const items = [];
        activeGroup.traverseVisible((o) => {
          if (
            o.isMesh &&
            o.geometry.index &&
            !o.geometry.attributes.fiber &&
            o.geometry.attributes.position.count < 135000
          )
            items.push(o);
        });
        const h = ray.intersectObjects(items, false)[0];
        return h ? head.worldToLocal(h.point.clone()).toArray() : null;
      }
      function coverage() {
        const meshes = {};
        activeGroup.traverseVisible((o) => {
          if (!o.isMesh) return;
          const g = o.geometry,
            m = o.material;
          meshes[o.name] = {
            tri: (g.index?.count || g.attributes.position.count) / 3,
            version: g.attributes.position.version,
            idle: !!m.customProgramCacheKey?.().includes("cz04_idle"),
            shader: m.type,
          };
        });
        const obj = bodyRig.skin,
          m = obj.material;
        return {
          dressed: wardrobe.dressed(),
          idleUnsupported: [...breathRig.unsupported],
          skin:
            typeof skin04.coverage === "function"
              ? skin04.coverage()
              : skin04.coverage,
          bodyMaterial: m === mats.body,
          bodyUV: obj.geometry.attributes.uv.count,
          sizes: ["map", "normalMap", "roughnessMap"].map((k) => [
            k,
            m[k]?.image?.width,
            m[k]?.image?.height,
          ]),
          head: [...head.position, ...head.quaternion],
          meshes,
        };
      }

      const kit = window.builderDress(T, {
        head,
        sets,
        mats,
        bodyRig,
        wardrobe,
        hair,
        sun,
        tex,
        r,
        scene,
        cam,
      });
      function paint(s, c, hold) {
        s = kit.before(s);
        const tintEye = new T.Color(s.irisColor || "#ffffff");
        irisTint.value.set(tintEye.r, tintEye.g, tintEye.b, +!!s.irisColor);
        anatomy.update(s);
        const amt = +!hold;
        faces[s.model].update(s);
        if (s.model) bodyRig.update(s);
        hair.userData.setHair(s);
        wardrobe.update(s, sets[1], bodyRig.anchors());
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
        kit.after(s);
        light(s.lamp);
        polish?.(s, c);
        dress(s);
        viewState = s;
        redraw(c);
      }
      function redraw(c) {
        const s = viewState;
        let span = c.span / Math.min(1, cam.aspect * 1.25);
        cam.position.set(
          c.x,
          c.y,
          (c.anchor?.[2] || 0) + span / (2 * Math.tan((23 * Math.PI) / 360)),
        );
        cam.near = Math.max(1, span * 0.21);
        cam.far = cam.position.z + 2800;
        cam.updateProjectionMatrix();
        head.rotation.set(c.rx, c.ry, 0, "YXZ");
        const center = c.anchor
          ? new T.Vector3(...c.anchor)
          : new T.Vector3(0, s.model ? c.y : 0, s.model ? -80 : -55);
        head.position
          .copy(center)
          .sub(center.clone().applyQuaternion(head.quaternion));
        safeRender();
      }
      return {
        paint,
        size,
        useStockSkin(active) {
          uniforms.uStock.value = Number(active);
        },
        tex,
        r,
        project,
        hit,
        faces,
        bodyRig,
        head,
        cam,
        sets,
        kit,
        redraw,
        animate,
        resetMotion,
        canAnimate,
        coverage,
        pick,
      };
    }

    return { world };
  })();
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
      if (!record?.parameters) throw new TypeError("Expected Bethany record");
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
  M.breathe = (() => {
    // Eterna 04 r4. No clock, state mutation, vertex uploads or rendering in sampleIdle.
    function zeroIdle() {
      return { breath: 0, shoulder: 0, sway: 0, nod: 0, seated: 0 };
    }
    function sampleIdle(seconds, previewPose = "relaxed", strength = 1) {
      const t = Number(seconds),
        a = Math.min(1, Math.max(0, Number(strength) || 0));
      if (!(t > 0) || !Number.isFinite(t) || !a) return zeroIdle();
      const sin = Math.sin,
        phi = 2 * Math.PI * t;
      const u = Math.min(1, t / 0.84),
        gain = a * u * u * (3 - 2 * u);
      const seat = previewPose === "seated" ? 1 : 0;
      // A shallow inhalation, a slightly longer exhalation and a delayed clavicle response.
      const phase =
        phi / 4.46 + 0.15 * sin(phi / 10.6) + 0.065 * sin(phi / 7.9);
      const breath = (x) =>
        (sin(x) + 0.11 * sin(2 * x)) * (0.82 + 0.12 * sin(phi / 14.3));
      return {
        breath: gain * breath(phase),
        shoulder: gain * breath(phase - 0.29),
        sway:
          gain *
          (seat ? 0.38 : 1) *
          (0.76 * sin(phi / 11.2) + 0.21 * sin(phi / 6.7)),
        nod: gain * (0.64 * sin(phase - 0.51) + 0.24 * sin(phi / 8.7)),
        seated: seat,
      };
    }
    // Eye-relative millimetres. Identical deformation in the CPU reference and vertex path.
    // Same field for upper and lower garments, skin, eye shells, head, teeth and hair.
    // Plant standing feet. Taper to zero before seated wrists, knees and seat support.
    function idlePoint(point, state) {
      const [x, y, z] = point,
        { breath: b, shoulder: h, sway: s, nod: n, seated: c } = state;
      const smooth = (a, b, v) => {
        const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
        return t * t * (3 - 2 * t);
      };
      const support = c ? smooth(-492, -300, y) : smooth(-1180, -485, y);
      const skull = smooth(-220, -110, y);
      const chest = smooth(-570, -360, y) * (1 - smooth(-315, -135, y));
      const front = smooth(-128, 18, z);
      const collar = smooth(-516, -240, y) * (1 - skull);
      const turn = 0.0022 * n * skull;
      return [
        x + support * (2.7 * s + 0.0048 * x * b * chest),
        y +
          support *
            (1.42 * h * collar +
              0.71 * h * skull +
              0.00145 * x * s * collar -
              turn * (z + 65)),
        z +
          support *
            (chest * b * (3.12 * front - 0.74) +
              0.68 * h * skull +
              turn * (y + 64) +
              0.54 * s),
      ];
    }
    const code04 = [
      "uniform vec4 czIdle04;",
      "uniform float czSeat04;",
      "vec3 czLiving04(vec3 p){",
      " float b=czIdle04.x,h=czIdle04.y,s=czIdle04.z,n=czIdle04.w;",
      " float support=czSeat04>0.5?smoothstep(-492.,-300.,p.y):smoothstep(-1180.,-485.,p.y);",
      " float skull=smoothstep(-220.,-110.,p.y);",
      " float chest=smoothstep(-570.,-360.,p.y)*(1.-smoothstep(-315.,-135.,p.y));",
      " float front=smoothstep(-128.,18.,p.z);",
      " float collar=smoothstep(-516.,-240.,p.y)*(1.-skull);",
      " float turn=.0022*n*skull;",
      " return p+support*vec3(2.7*s+.0048*p.x*b*chest,",
      " 1.42*h*collar+.71*h*skull+.00145*p.x*s*collar-turn*(p.z+65.),",
      " chest*b*(3.12*front-.74)+.68*h*skull+turn*(p.y+64.)+.54*s);",
      "}",
      "",
    ].join("\n");
    function installIdle(T, group) {
      if (!group?.traverse) throw Error("04 expects the body group");
      if (controllers04.has(group)) return controllers04.get(group);
      const amp = { value: new T.Vector4(0, 0, 0, 0) },
        seat = { value: 0 },
        patched = new Map(),
        unsupported = new Set();
      function attach(m) {
        if (!m || patched.has(m)) return;
        const prior = m.onBeforeCompile,
          priorKey = m.customProgramCacheKey,
          key = priorKey.call(m);
        const hook = function (shader, renderer) {
          prior.call(this, shader, renderer);
          const source = shader.vertexShader;
          let out = source;
          if (source.includes("#include <project_vertex>")) {
            out = source.replace(
              "#include <project_vertex>",
              "transformed=czLiving04(transformed);\n#include <project_vertex>",
            );
          } else {
            // r3 ribbon hair constructs the camera-facing span in view space.
            out = source.replace(
              /modelViewMatrix\s*\*\s*vec4\(\s*position\s*,\s*1(?:\.0*)?\s*\)/g,
              "modelViewMatrix*vec4(czLiving04(position),1.)",
            );
          }
          if (out === source) {
            unsupported.add(m.name || m.type);
            return;
          }
          shader.uniforms.czIdle04 = amp;
          shader.uniforms.czSeat04 = seat;
          shader.vertexShader = code04 + out;
        };
        const cacheKey = () => key + "|cz04_idle_v1";
        patched.set(m, { prior, priorKey, hook, cacheKey });
        m.onBeforeCompile = hook;
        m.customProgramCacheKey = cacheKey;
        m.needsUpdate = true;
      }
      function refresh() {
        group.traverse((o) => {
          if (!(o.isMesh || o.isLine || o.isPoints)) return;
          for (const m of Array.isArray(o.material) ? o.material : [o.material])
            attach(m);
          if (o.customDepthMaterial) attach(o.customDepthMaterial);
          if (o.customDistanceMaterial) attach(o.customDistanceMaterial);
        });
        return patched.size;
      }
      function apply(q) {
        amp.value.set(q.breath, q.shoulder, q.sway, q.nod);
        seat.value = q.seated;
        return q;
      }
      function update(seconds, pose = "relaxed", strength = 1) {
        return apply(sampleIdle(seconds, pose, strength));
      }
      function reset() {
        return apply(zeroIdle());
      }
      function dispose() {
        reset();
        for (const [m, p] of patched) {
          if (m.onBeforeCompile === p.hook) {
            m.onBeforeCompile = p.prior;
            m.needsUpdate = true;
          }
          if (m.customProgramCacheKey === p.cacheKey)
            m.customProgramCacheKey = p.priorKey;
        }
        patched.clear();
        controllers04.delete(group);
      }
      const instance = { refresh, apply, update, reset, dispose, unsupported };
      controllers04.set(group, instance);
      refresh();
      return instance;
    }
    const controllers04 = new WeakMap();

    return { installIdle, idlePoint };
  })();

  return M.view.world;
}
