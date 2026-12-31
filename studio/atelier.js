// Original parametric studio doll. Eye midpoint is the origin, distances in mm.
// The demo uses no baked character, skeleton, morphs, fitted offsets or hair packets.
export function atelier({ three: T, profile, workshop, textures }) {
  return async (canvas, data) => {
    if (profile.id !== "mira" || profile.profile !== "atelier-1")
      throw Error("Unknown demo profile");
    const r = new T.WebGLRenderer({
      canvas,
      antialias: true,
      preserveDrawingBuffer: true,
      alpha: true,
    });
    const scene = new T.Scene(),
      cam = new T.PerspectiveCamera(27, 1, 1, 12000);
    const group = new T.Group(),
      face = new T.Group(),
      suit = new T.Group();
    scene.add(group);
    group.add(suit, face);
    const sun = new T.DirectionalLight(0xfff4eb, 2.05),
      rim = new T.DirectionalLight(0xe2ebff, 2.2),
      ambient = new T.HemisphereLight(0xfffaff, 0xf3cfc5, 1.45);
    rim.position.set(1, 1, -1.4);
    scene.add(sun, ambient, rim);
    const V = (...a) => new T.Vector3(...a),
      C = (c) => new T.Color(c),
      pi = Math.PI,
      tau = pi * 2;
    const tex = {};
    for (const [k, url] of Object.entries(data.maps)) {
      const t = (tex[k] = new T.Texture(textures.get(url)));
      if (["FaceBareP1", "BodyColorP1", "LinenColor"].includes(k))
        t.colorSpace = T.SRGBColorSpace;
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.needsUpdate = true;
    }
    const faceHandles = [],
      bodyHandles = [],
      focus = {},
      parts = {},
      eyes = [];
    let stock = true,
      previous,
      view,
      live;
    const handles = (list, id, label, point, key = id, side = 0) =>
      list.push({
        id: id + (side ? (side < 0 ? "L" : "R") : ""),
        label,
        point,
        x: key + "X",
        y: key + "Y",
        sign: side || 1,
      });
    const dispose = () => {
      const mats = new Set();
      group.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) mats.add(o.material);
      });
      for (const m of mats) {
        if (m.map?.isCanvasTexture) m.map.dispose();
        m.dispose();
      }
      face.clear();
      suit.clear();
      faceHandles.length = bodyHandles.length = eyes.length = 0;
      for (const k of Object.keys(parts)) delete parts[k];
    };
    const material = (color, opts = {}) =>
      new T.MeshStandardMaterial({
        color,
        side: T.DoubleSide,
        roughness: 0.64,
        ...opts,
      });
    let owner;
    function add(geometry, m, name = "") {
      if (geometry.attributes.position.array.some(Number.isNaN))
        throw Error("NaN: " + geometry.type + " " + name);
      const mesh = new T.Mesh(geometry, m);
      mesh.name = name;
      owner.add(mesh);
      return mesh;
    }
    function ball(m, x, y, z, a, b, c) {
      const o = add(new T.SphereGeometry(1, 24, 16), m);
      o.position.set(x, y, z);
      o.scale.set(a, b, c);
      return o;
    }
    function path(m, nodes, radius, steps = 24, radial = 8) {
      const curve = new T.CatmullRomCurve3(nodes.map((p) => V(...p)));
      return add(new T.TubeGeometry(curve, steps, radius, radial, false), m);
    }
    function surface(m, nu, nv, fn, loop = false) {
      const geo = new T.BufferGeometry(),
        positions = [],
        uv = [],
        index = [],
        colors = [];
      for (let j = 0; j <= nv; j++)
        for (let i = 0; i <= nu; i++) {
          const u = i / nu,
            v = j / nv,
            [x, y, z, tint] = fn(u, v);
          positions.push(x, y, z);
          uv.push(u, v);
          if (tint) colors.push(tint.r, tint.g, tint.b);
          if (i < nu && j < nv) {
            const k = j * (nu + 1) + i,
              l = k + nu + 1;
            index.push(k, k + 1, l, l, k + 1, l + 1);
          }
        }
      const attr = (key, a, n) =>
        geo.setAttribute(key, new T.Float32BufferAttribute(a, n));
      attr("position", positions, 3);
      attr("uv", uv, 2);
      if (colors.length) {
        m.vertexColors = true;
        attr("color", colors, 3);
      }
      geo.setIndex(index);
      geo.computeVertexNormals();
      if (loop) {
        const a = geo.attributes.normal;
        for (let j = 0; j <= nv; j++) {
          const i = j * (nu + 1);
          const n = V()
            .fromBufferAttribute(a, i)
            .add(V().fromBufferAttribute(a, i + nu))
            .normalize();
          a.setXYZ(i, n.x, n.y, n.z);
          a.setXYZ(i + nu, n.x, n.y, n.z);
        }
      }
      return add(geo, m);
    }
    function loft(m, rows, n = 48) {
      const curve = new T.CatmullRomCurve3(rows.map(([y, w, d]) => V(w, y, d)));
      return surface(
        m,
        n,
        rows.length * 4,
        (u, v) => {
          const p = curve.getPoint(v),
            a = tau * (u - 0.5);
          return [Math.sin(a) * p.x, p.y, Math.cos(a) * p.z - 63];
        },
        true,
      );
    }
    const g = (x) => Math.exp(-x * x);
    const seq = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
    function portrait(s, skin, hair, metal) {
      owner = face;
      const offset = (k, side) => s[k + (side < 0 ? "L" : "R")] ?? s[k] ?? 0;
      const cheek = (x, k) => offset(k, x < 0 ? -1 : 1);
      const ry = 113 + (s.chinY || 0) * -0.075,
        cy = 106 - ry;
      const width = (y, d) =>
        Math.sqrt(Math.max(0, 1 - ((y - cy) / ry) ** 2)) *
        (83 +
          cheek(d, "cheekX") * 0.1 * g((y + 27) / 33) +
          cheek(d, "jawX") * 0.11 * g((y + 74) / 23) -
          10 * g((y + 88) / 35));
      function depth(x, y) {
        const a = Math.abs(x),
          w = width(y, x);
        const raw =
          -63 +
          Math.sqrt(Math.max(0, 1 - (x / (w + 0.001)) ** 2)) *
            Math.sqrt(Math.max(0, 1 - ((y - cy) / ry) ** 2)) *
            86;
        const nose = x - (s.noseX || 0) * 0.09,
          ny = y + 36 - (s.noseY || 0) * 0.12;
        return (
          raw +
          g(nose / 10) * g((ny - 17) / 30) * 10 +
          (16 + s.noseZ * 0.09) * g(nose / 12) * g(ny / 10) +
          g((Math.abs(nose) - 11 - cheek(x, "wingX") * 0.045) / 6) *
            g((ny + 3 - cheek(x, "wingY") * 0.04) / 6) *
            5 -
          5 * g((a - 33) / 20) * g(y / 13) +
          4 * g((a - 41) / 21) * g((y + 26 - cheek(x, "cheekY") * 0.1) / 16) +
          12 * g(x / 42) * g((y + 71) / 36) +
          15 * g((x - (s.chinX || 0) * 0.1) / 28) * g((y + 98) / 20)
        );
      }
      const mask = material("#ffffff", {
        roughness: skin.roughness,
        normalMap: tex.FaceNormal,
        normalScale: skin.normalScale.clone(),
        map: stock ? null : tex.FaceBareP1,
        roughnessMap: stock ? null : tex.FaceBareRough,
      });
      surface(
        mask,
        152,
        114,
        (u, v) => {
          const a = tau * (u - 0.5),
            y = cy - ry * Math.cos(pi * v),
            x = width(y, a) * Math.sin(a);
          const z =
            Math.cos(a) > 0
              ? depth(x, y)
              : -63 + 88 * Math.cos(a) * Math.sin(pi * v);
          const t = C(skin.color),
            b = Math.abs(x);
          t.lerp(
            C(0xc54e48),
            (0.19 + s.blush * 0.003 + s.flush * 0.0007) *
              g((b - 42) / 22) *
              g((y + 25) / 18),
          ).lerp(
            C(0x943f46),
            (0.12 + s.shadow * 0.003) * g((b - 34) / 24) * g((y - 9) / 7),
          );
          t.lerp(C(0xcc6252), 0.18 * g(x / 15) * g((y + 38) / 12));
          t.multiplyScalar(
            1 -
              0.09 * g((b - 33) / 18) * g((y + 10) / 9) * (1 - s.cover * 0.01) +
              (0.015 * Math.sin(x * 0.28 + Math.cos(y * 0.32)) * s.pigment) /
                100,
          );
          return [x, y, z, t];
        },
        true,
      );
      const dark = material("#412631"),
        nostril = material("#84443c"),
        lip = material(C("#b65d59").lerp(C("#a11747"), s.lip * 0.01), {
          roughness: 0.45,
        });
      const on = (x, y, h = 1) => [x, y, depth(x, y) + h];
      const gold = metal;
      for (const side of [-1, 1]) {
        const x = side * 78;
        ball(skin, x, -16, -57, 13, 23, 10);
        ball(nostril, x + side * 5, -16, -49, 6, 13, 3);
        const hoop = add(new T.TorusGeometry(11, 1.6, 10, 44), gold);
        hoop.position.set(x + side * 4, -43, -51);
        hoop.rotation.y = side * 0.56;
        const val = (k) => offset(k, side);
        const X = (t) =>
          side *
          (16 +
            val("innerX") * 0.07 +
            (36 + val("outerX") * 0.08 - val("innerX") * 0.07) * t);
        const E = (t, top) => {
          let b = top ? "upper" : "lower",
            bend = Math.sin(pi * t) ** 0.79;
          const xx = X(t) + side * bend * val(b + "X") * 0.055,
            yy =
              -2 +
              4 * t +
              (val("innerY") * (1 - t) + val("outerY") * t) * 0.08 +
              bend * ((top ? 9 : -6) + val(b + "Y") * 0.059);
          return [xx, yy];
        };
        const grid = document.createElement("canvas");
        grid.width = 384;
        grid.height = 224;
        const ctx = grid.getContext("2d"),
          map = new T.CanvasTexture(grid);
        map.colorSpace = T.SRGBColorSpace;
        const white = material("#ffffff", { map, roughness: 0.28 });
        const eye = surface(white, 36, 12, (u, v) => {
          let a = E(u, false),
            b = E(u, true),
            x = a[0] * (1 - v) + b[0] * v,
            y = a[1] * (1 - v) + b[1] * v;
          return on(x, y, 1.3 + 4 * Math.sin(pi * v) * Math.sin(pi * u));
        });
        const uv = eye.geometry.attributes.uv,
          coord = eye.geometry.attributes.position;
        for (let k = 0; k < uv.count; k++)
          uv.setXY(
            k,
            0.5 + (coord.getX(k) - side * 34) / 48,
            0.5 + coord.getY(k) / 28,
          );
        const lash = path(
          dark,
          seq(24, (t) => on(...E(t, true), 1.75)),
          0.86 + s.line * 0.006,
        );
        const under = path(
          nostril,
          seq(24, (t) => on(...E(t, false), 1.52)),
          0.48,
        );
        const lid = path(
          nostril,
          seq(20, (t) => {
            const [a, b] = E(0.05 + t * 0.91, true);
            return on(a, b + 2.6 + 1.4 * Math.sin(t * pi), 0.45);
          }),
          0.42,
        );
        function pupil(gx, gy) {
          ctx.fillStyle = "#fcf3e8";
          ctx.fillRect(0, 0, 384, 224);
          const a = 192 + gx * 0.8,
            b = 103 - gy * 0.53;
          const disk = (x, y, r, c) => {
            ctx.beginPath();
            ctx.arc(x, y, r, 0, tau);
            ctx.fillStyle = c;
            ctx.fill();
          };
          const ir = ctx.createRadialGradient(a, b + 30, 9, a, b, 83);
          ir.addColorStop(0, "#c49b64");
          ir.addColorStop(0.63, s.irisColor || profile.iris);
          ir.addColorStop(0.94, "#19252c");
          disk(a, b, 82, ir);
          disk(a, b, 40, "#15131f");
          disk(a - 27, b - 25, 13, "#fff");
          disk(a + 25, b + 24, 5, "#d6f8ff");
          const grad = ctx.createLinearGradient(0, 0, 0, 195);
          grad.addColorStop(0, "#210f16bd");
          grad.addColorStop(0.64, "#22142800");
          grad.addColorStop(1, "#95433d32");
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, 384, 224);
          map.needsUpdate = true;
        }
        function glance(blink, gx, gy) {
          const openness = Math.max(0.008, 1 - blink * 0.01);
          for (let o of [lash, under, eye, lid]) o.scale.y = openness;
          eye.visible = under.visible = openness > 0.04;
          lid.visible = openness > 0.4;
          pupil(gx, gy);
        }
        eyes.push(glance);
        glance(s.blink, s.gazeX, s.gazeY);
        const brow = (t) => {
          const u =
            side *
            (16 +
              42 * t +
              (val("browInX") * (1 - t) +
                val("browEndX") * t +
                val("browX") * Math.sin(pi * t)) *
                0.08);
          return [
            u,
            21 +
              6 * Math.sin(t * pi) -
              1.8 * t +
              0.08 *
                (val("browInY") * (1 - t) +
                  val("browEndY") * t +
                  val("browY") * Math.sin(pi * t)),
          ];
        };
        surface(hair, 32, 3, (u, v) => {
          const [a, b] = brow(u);
          return on(
            a,
            b + (v - 0.5) * (4.2 + 1.5 * Math.sin(pi * u)) * (1 - u ** 4),
            1.3,
          );
        });
        const nx = (s.noseX || 0) * 0.09 + side * (9 + val("wingX") * 0.05),
          ny = -40 + (s.noseY || 0) * 0.12 + val("wingY") * 0.04;
        ball(nostril, ...on(nx, ny, 0.05), 2.7, 1.05, 1.2);
        for (const [key, label, a, b] of [
          ["inner", "内眼角", ...E(0, true)],
          ["outer", "眼尾", ...E(1, true)],
          ["upper", "上睑", ...E(0.5, true)],
          ["lower", "下睑", ...E(0.5, false)],
          ["browIn", "眉头", ...brow(0)],
          ["brow", "眉峰", ...brow(0.55)],
          ["browEnd", "眉尾", ...brow(1)],
          ["wing", "鼻翼", nx, ny],
          [
            "corner",
            "嘴角",
            side * (23 + val("cornerX") * 0.09),
            -64 + val("cornerY") * 0.09,
          ],
          ["cheek", "颧颊", side * 57, -29],
          ["jaw", "下颌", side * 54, -72],
        ])
          handles(faceHandles, key, label, on(a, b, 2), key, side);
      }
      const line = (t) => {
        let d = t * 2 - 1;
        return [
          d * (23 + cheek(d, "cornerX") * 0.09),
          -66 + d * d * (3 + cheek(d, "cornerY") * 0.09),
        ];
      };
      for (const side of [-1, 1]) {
        const name = side === 1 ? "topLip" : "bottomLip";
        surface(lip, 52, 8, (t, v) => {
          const [x, y] = line(t),
            b = Math.sin(pi * t) ** 0.74;
          return on(
            x + b * (s[name + "X"] || 0) * 0.046,
            y +
              v *
                b *
                (side * (side > 0 ? 6 - 2 * g(x / 3) : 7) +
                  (s[name + "Y"] || 0) * 0.036),
            0.75 + b * 1.5 * Math.sin(pi * v),
          );
        });
      }
      path(
        nostril,
        seq(32, (t) => on(...line(t), 1.05)),
        0.55,
      );
      for (const [n, l, x, y] of [
        ["nose", "鼻尖", (s.noseX || 0) * 0.09, -36 + (s.noseY || 0) * 0.12],
        ["topLip", "上唇", 0, -60],
        ["bottomLip", "下唇", 0, -73],
        ["chin", "下巴", 0, -97],
      ])
        handles(faceHandles, n, l, on(x, y));
      let seed = s.grainSeed + 367;
      const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const freckles = material("#995442", {
        transparent: true,
        opacity: Math.min(
          0.81,
          0.34 * s.detail * 0.01 * s.region * 0.01 * (1 - 0.009 * s.base),
        ),
      });
      for (let i = 0; i < 48; i++) {
        const x = (random() - 0.5) * 116,
          y = -20 + random() * 15 - 9 * g(x / 19),
          w = 0.25 + random() * 0.62;
        ball(freckles, ...on(x, y, 0.48), w, w, 0.42);
      }
    }
    function coiffure(s, hair) {
      const w = 1 + s.hairVolume * 0.0013,
        d = 1 + s.hairDensity * 0.0009,
        L = 1 + s.hairLength * 0.005;
      const root = material(
        hair.color.clone().multiplyScalar(1.24 - s.root * 0.009),
      );
      // Swept crown, back and individual tapered locks.
      surface(
        root,
        96,
        36,
        (u, v) => {
          const a = (u - 0.5) * tau,
            t =
              v *
              (1.04 +
                0.92 * (1 - Math.exp(-((a / 0.94) ** 4))) +
                0.075 * Math.sin(3 * a));
          return [
            w * 94 * Math.sin(a) * Math.sin(t),
            119 * Math.cos(t) - 1,
            -65 + 104 * Math.cos(a) * Math.sin(t),
          ];
        },
        true,
      );
      for (const side of [-1, 1])
        for (let i = 0; i < 17; i++) {
          const z = i / 16,
            a = 0.98 + 2.16 * z,
            k = i * 3.3,
            vol = (w - 0.9) * 52,
            top = i < 6;
          const cut =
            (119 + 25 * Math.sin(k) + s.hairLayers * 0.33 * Math.cos(k)) * L;
          const pigment = material(
            hair.color.clone().multiplyScalar(0.79 + 0.36 * Math.cos(i * 5)),
            { roughness: 0.39 },
          );
          const strand = (t, r) => {
            let wave = (6 + s.hairCurl * 0.05) * Math.sin(7 * t + k) * t;
            const angle =
              a + (side < 0 ? 1 : -1) * 0.04 * Math.sin(6 * t + k) + 0.08 * t;
            const y = 77 - t * (cut + 77);
            let radius =
              76 + 21 * Math.sin(Math.PI * Math.min(1, t * 1.2)) + vol + wave;
            if (top) radius -= s.templeFit * 0.047;
            const x = side * radius * Math.sin(angle),
              z1 =
                -59 + (radius + 9) * Math.cos(angle) + t * t * (top ? 37 : 0);
            return [x + r * Math.sin(angle), y, z1 + r * Math.cos(angle)];
          };
          const nodes = seq(12, (t) => strand(t, 0));
          const a0 = nodes[0];
          nodes.unshift(
            [side * 36, 108, a0[2] * 0.4 - 42],
            [side * 48, 100, a0[2] * 0.8 - 17],
          );
          if (i < 5) {
            nodes[0] = [-23 + i, 107, -22 - i * 6];
            nodes[1] = [side * 25 - 8, 100, 1 - i * 8];
            nodes[2] = [side * 62, 64, 6 - i * 8];
          }
          const curve = new T.CatmullRomCurve3(nodes.map((p) => V(...p)));
          const tube = new T.TubeGeometry(
            curve,
            40,
            (12.8 - s.curlSeparation * 0.024) * d,
            10,
            false,
          );
          const pos = tube.attributes.position;
          for (let l = 0; l <= 40; l++) {
            const t = l / 40,
              p = curve.getPointAt(t),
              f = Math.min(1, (1 - t) * 6 + 0.022);
            for (let q = 0; q <= 10; q++) {
              const j = 11 * l + q,
                v = V().fromBufferAttribute(pos, j).sub(p).multiplyScalar(f);
              v.z *= 0.88;
              v.add(p);
              pos.setXYZ(j, v.x, v.y, v.z);
            }
          }
          tube.computeVertexNormals();
          add(tube, pigment);
          if (i % 3 === 0)
            path(
              pigment,
              seq(14, (t) =>
                strand(t, 11 + 3 * Math.sin(t * 12 + k) + s.hairFrizz * 0.05),
              ),
              0.63,
            );
        }
    }
    const pose = (s) =>
      s.previewPose === "seated" ? 3 : s.previewPose === "relaxed" ? 4 : s.pose;
    function joints(s, d) {
      const seat = pose(s) === 3,
        elbow = pose(s) === 2 && d < 0,
        raise = pose(s) === 1 && d < 0;
      const width = 151 + s.bodyShoulder * 0.32 + s.bodyFat * 0.16;
      const shoulder = [d * width, -215, -63];
      const arm = [
        d *
          (width +
            (seat ? 62 : elbow || raise ? 84 : pose(s) === 0 ? 154 : 51)),
        raise ? -70 : -459,
        seat ? 5 : -44,
      ];
      const wrist = raise
        ? [-198, 139, -12]
        : elbow
          ? [-184, -291, 127]
          : seat
            ? [d * 145, -635, 252]
            : [d * (width + (pose(s) === 0 ? 245 : 65)), -686, 0];
      return { shoulder, arm, wrist, seat };
    }
    function body(s, skin, shirt, metal) {
      owner = suit;
      const pants = material("#303349"),
        shoe = material("#462f31"),
        seam = material(shirt.color.clone().multiplyScalar(0.68));
      const f = s.bodyFat * 0.38,
        h = s.bodyHip * 0.24,
        sw = s.bodyShoulder * 0.29 + f * 0.5;
      const thigh = 76 + f * 0.45 + s.muscleThigh * 0.15,
        calf = 50 + f * 0.21 + s.muscleCalf * 0.12,
        height = s.bodyHeight * 1.25;
      const cover = (name, obj) => {
        obj.name = name;
        parts[name] = (parts[name] || 0) + obj.geometry.index.count / 3;
        return obj;
      };
      const link = (m, a, b, w1, w2, tag) => {
        const v = V(...b).sub(V(...a)),
          p = v
            .clone()
            .multiplyScalar(0.5)
            .add(V(...a));
        const obj = add(new T.CylinderGeometry(w2, w1, v.length(), 24), m);
        obj.position.copy(p);
        obj.quaternion.setFromUnitVectors(V(0, 1, 0), v.normalize());
        if (tag) cover(tag, obj);
        return obj;
      };
      cover(
        "neck",
        loft(skin, [
          [-215, 67, 56],
          [-161, 46, 46],
          [-65, 43, 42],
        ]),
      );
      cover(
        "torso",
        loft(shirt, [
          [-631, 158 + h + f, 105 + f],
          [-470, 128 + f + s.muscleAbs * 0.12, 84 + f],
          [-325, 155 + f, 106 + f + s.muscleChest * 0.17 + s.muscleBack * 0.1],
          [-216, 181 + sw, 90 + f],
          [-182, 152 + sw, 74],
          [-149, 50, 49],
        ]),
      );
      path(
        seam,
        [
          [0, -167, 0],
          [0, -220, 29 + f],
          [0, -335, 45 + f],
          [0, -479, 24 + f],
          [0, -613, 42 + f],
        ],
        1.35,
      );
      for (let i = 0; i < 6; i++)
        ball(
          metal,
          1,
          -229 - i * 67,
          [36, 46, 45, 32, 26, 40][i] + f,
          4.8,
          4.8,
          3.6,
        );
      cover(
        "seat",
        loft(pants, [
          [-788, 26, 32],
          [-737, 148 + h + f, 96 + f + s.muscleGlute * 0.13],
          [-681, 169 + h + f, 112 + f],
          [-601, 158 + h + f, 104 + f],
        ]),
      );
      loft(shoe, [
        [-643, 167 + h + f, 114 + f],
        [-609, 162 + h + f, 110 + f],
      ]);
      ball(metal, 0, -625, 49 + f, 15, 10, 4);
      for (let d of [-1, 1]) {
        const { shoulder, arm, wrist, seat } = joints(s, d),
          e = s.collarEase * 0.09;
        const fold = material(shirt.color.clone().multiplyScalar(1.14));
        surface(fold, 16, 8, (u, v) => [
          d * (5 + u * (76 + e) + (1 - v) * 34),
          -156 - 36 * u - (1 - v) * (88 - 33 * u),
          6 + 18 * u + 30 * (1 - v) + f * 0.8,
        ]);
        const sleeve = 60 + f * 0.37 + s.muscleDeltoid * 0.12;
        ball(shirt, ...shoulder, sleeve, sleeve * 0.91, sleeve);
        cover(
          "upper_arm",
          link(
            shirt,
            shoulder,
            arm,
            sleeve,
            43 + f * 0.32 + s.muscleArm * 0.105,
          ),
        );
        const cuff = V(...arm)
          .lerp(V(...wrist), 0.32)
          .toArray();
        cover("elbow_knee", ball(shirt, ...arm, 47 + f * 0.34, 48, 47));
        link(shirt, arm, cuff, 47 + f * 0.34, 42 + f * 0.31);
        link(
          fold,
          V(...arm)
            .lerp(V(...wrist), 0.21)
            .toArray(),
          cuff,
          49 + f * 0.31,
          47 + f * 0.31,
        );
        cover(
          "forearm",
          link(skin, cuff, wrist, 34 + s.muscleForearm * 0.075 + f * 0.2, 22),
        );
        const hand = V(...wrist)
          .add(seat ? V(-d * 13, -17, 42) : V(0, -43, 4))
          .toArray();
        focus[d < 0 ? "palm" : "hand_back"] = hand;
        const handMesh = ball(
          skin,
          ...hand,
          28,
          seat ? 16 : 52,
          seat ? 48 : 17,
        );
        cover(d < 0 ? "palm" : "hand_back", handMesh);
        for (let k = -1.5; k < 2; k++) {
          let len = 40 - 6 * Math.abs(k);
          ball(
            skin,
            hand[0] + k * 13,
            hand[1] - (seat ? 1 : 53),
            hand[2] + (seat ? 50 : 3),
            6.8,
            seat ? 7 : len,
            seat ? len : 8,
          );
        }
        ball(
          skin,
          hand[0] - d * 24,
          hand[1] - (seat ? 0 : 16),
          hand[2] + (seat ? 17 : 6),
          11,
          seat ? 9 : 26,
          seat ? 28 : 12,
        );
        const hip = [d * (82 + h * 0.44), -702, -62],
          knee = [
            d * (95 + h * 0.23),
            seat ? -731 : -1083 - height * 0.48,
            seat ? 323 : -34,
          ],
          foot = [
            d * 112,
            seat ? -1130 - height * 0.5 : -1464 - height,
            seat ? 307 : -56,
          ];
        cover("thigh", link(pants, hip, knee, thigh + 7, calf + 12));
        ball(pants, ...knee, calf + 12, calf + 12, calf + 12);
        cover("shin", link(pants, knee, foot, calf + 12, calf - 4));
        cover(
          "foot_top",
          ball(shoe, foot[0], foot[1] - 28, foot[2] + 38, 52, 43, 111),
        );
        cover(
          "sole",
          ball(pants, foot[0], foot[1] - 51, foot[2] + 38, 54, 19, 113),
        );
      }
      for (const [id, label, x, y, z] of [
        ["bodyHeight", "身高", 0, 99, 0],
        ["bodyFat", "体脂", 123, -456, 0],
        ["bodyShoulder", "肩宽", 166, -213, 0],
        ["bodyHip", "髋宽", 174, -666, 0],
        ["muscleDeltoid", "三角肌", -157, -204, 0],
        ["muscleArm", "上臂", -194, -331, 0],
        ["muscleForearm", "前臂", -199, -533, 10],
        ["muscleChest", "胸肌", 58, -316, 51],
        ["muscleAbs", "腹肌", 0, -464, 27],
        ["muscleBack", "背肌", -77, -342, -164],
        ["muscleGlute", "臀肌", 72, -702, -154],
        ["muscleThigh", "大腿", 103, -852, 4],
        ["muscleCalf", "小腿", -100, -1264, -11],
      ])
        bodyHandles.push({ id, label, point: [x, y, z] });
    }
    function size() {
      cam.aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
      r.setPixelRatio(Math.min(2, window.devicePixelRatio));
      r.setSize(canvas.clientWidth, canvas.clientHeight, false);
    }
    function redraw(c = view) {
      view = c;
      const aim = V(...(c.anchor || [c.x || 0, c.y || 0, 0]));
      aim.x = c.x ?? aim.x;
      aim.y = c.y ?? aim.y;
      const dist =
        (c.span || 451) /
        (Math.min(1, cam.aspect * 1.25) * 2 * Math.tan((cam.fov * pi) / 360));
      const off = V(0, 0, dist).applyEuler(
        new T.Euler(-(c.rx || 0), c.ry || 0, 0, "YXZ"),
      );
      cam.position.copy(aim).add(off);
      cam.lookAt(aim);
      cam.updateProjectionMatrix();
      r.render(scene, cam);
    }
    function resetMotion(s) {
      face.position.y = 0;
      suit.scale.y = 1;
      face.rotation.z = 0;
      if (live && s) for (const e of eyes) e(s.blink, s.gazeX, s.gazeY);
      live = false;
    }
    function paint(s, c) {
      resetMotion(s);
      const signature = JSON.stringify(s);
      if (previous !== signature) {
        previous = signature;
        dispose();
        const warm = s.warm * 0.002,
          mode = s.finish || "legacy";
        const tint = C(profile.skin)
          .lerp(C("#f2c5a4"), s.base * 0.002)
          .multiply(C(0xffffff).setRGB(1 + warm, 1, 0.99 - warm));
        tint.multiplyScalar(1 + s.light / 153);
        const skin = material(stock ? tint : "#ffffff", {
          roughness: Math.min(
            0.97,
            s.rough *
              (mode === "glow" ? 0.003 : mode === "mist" ? 0.008 : 0.005),
          ),
          normalMap: tex.BodyNormal,
          normalScale: new T.Vector2(1, 1).multiplyScalar(
            0.00005 * s.pore * s.relief,
          ),
          map: stock ? null : tex.BodyColorP1,
          roughnessMap: stock ? null : tex.BodyRough,
        });
        const hair = material(C(s.hairColor).multiplyScalar(0.46), {
            roughness: 0.45,
          }),
          metal = material("#edb765", { metalness: 0.48, roughness: 0.3 });
        const shirt = material(s.dye, {
          map: tex.LinenColor,
          normalMap: tex.LinenNormal,
          normalScale: new T.Vector2(1, 1).multiplyScalar(s.thread * 0.009),
          roughness: s.matte * 0.007,
        });
        tex.LinenColor.repeat.setScalar(260 / s.size);
        tex.LinenNormal.repeat.copy(tex.LinenColor.repeat);
        sun.position.set(
          ...[
            [-3, 5, 6],
            [3, 3, 6],
            [6, 2, 1],
          ][s.lamp],
        );
        ambient.intensity = s.lamp === 2 ? 1.2 : 1.7;
        portrait(s, skin, hair, metal);
        coiffure(s, hair);
        body(s, skin, shirt, metal);
        if (s.inspect) {
          suit.traverse((o) => {
            if (!o.material) return;
            if (s.inspect === 1) o.material.wireframe = true;
            else if (s.inspect === 2) o.material.color.set("#b7ad9d");
            else o.material.color.set(o.name ? "#55bac2" : "#ef945f");
          });
        }
      }
      redraw(c);
    }
    function project(p) {
      const v = V(...p).project(cam);
      return [
        ((1 + v.x) * canvas.clientWidth) / 2,
        ((1 - v.y) * canvas.clientHeight) / 2,
      ];
    }
    function pick(x, y) {
      const ray = new T.Raycaster();
      ray.setFromCamera(
        {
          x: (2 * x) / canvas.clientWidth - 1,
          y: 1 - (2 * y) / canvas.clientHeight,
        },
        cam,
      );
      return (
        ray.intersectObjects(group.children, true)[0]?.point.toArray() || null
      );
    }
    const bodyRig = {
      handles: bodyHandles,
      update(s) {
        for (const d of [-1, 1]) {
          const j = joints(s, d);
          focus[d < 0 ? "palm" : "hand_back"] = V(...j.wrist)
            .add(j.seat ? V(-13 * d, -17, 42) : V(0, -43, 4))
            .toArray();
        }
      },
      anchors: () => ({ focus }),
    };
    function animate(s, time, strength) {
      const q = window.EternaEyes.sample(time, s),
        breath = Math.sin(time * 1.72) * strength;
      face.position.y = breath * 1.6;
      face.rotation.z = 0.006 * breath;
      suit.scale.y = 1 - 0.00085 * breath;
      for (const e of eyes) e(q.blink, q.gazeX, q.gazeY);
      live = true;
      redraw();
      return { ...q, breath };
    }
    size();
    return {
      paint,
      size,
      r,
      tex,
      redraw,
      cam,
      hit: pick,
      pick,
      project,
      bodyRig,
      sets: [face, suit],
      faces: [{ handles: faceHandles }, { handles: faceHandles }],
      kit: {
        report: () => ({ dressed: true, poses: true, profile: profile.id }),
      },
      animate,
      canAnimate: () => !!previous,
      resetMotion,
      useStockSkin(value) {
        stock = value;
        previous = null;
      },
      coverage() {
        return {
          dressed: suit.visible && suit.children.length > 0,
          idleUnsupported: [],
          profile: profile.id,
          parts: { ...parts },
        };
      },
    };
  };
}
