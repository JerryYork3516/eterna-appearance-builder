import { bindSkinFiles } from "./skin-files.js";
import { imageURL } from "./assets.js";
import "./workshop-details.js";
import "./workshop-skin.js";
import { workshopRig } from "./workshop-rig.js";
export async function openWorkshop(M) {
  const EternaWorld = workshopRig(M);
  window.dressed = true;
  window.sourceArchive = {
    schema: "eterna.studio04/Bethany",
    residentId: "bethany",
    parameters: {
      region: 100,
      pigment: 100,
      flush: 100,
      relief: 100,
      grainSeed: 21,
      model: 0,
      lamp: 0,
      warm: 0,
      light: 0,
      rough: 107,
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
      pose: 0,
      inspect: 0,
      blink: 0,
      hairColor: "#50301e",
      gazeX: 0,
      gazeY: 0,
      noseZ: 17,
      hairLength: 0,
      hairVolume: 7,
      hairDensity: 0,
      hairLayers: 0,
      hairCurl: 0,
      hairFrizz: 0,
      collarEase: 4,
      templeFit: 5,
      curlSeparation: 8,
      bodyHeight: 0,
      bodyShoulder: 12,
      bodyFat: 0,
      bodyHip: 0,
      muscleDeltoid: 0,
      muscleArm: 0,
      muscleForearm: 0,
      muscleChest: 0,
      muscleAbs: 0,
      muscleBack: 0,
      muscleGlute: 0,
      muscleThigh: 0,
      muscleCalf: 0,
      innerX: 0,
      innerY: 0,
      outerX: 0,
      outerY: 0,
      upperX: 0,
      upperY: 0,
      lowerX: 0,
      lowerY: 0,
      browInX: 0,
      browInY: 0,
      browX: 0,
      browY: 0,
      browEndX: 0,
      browEndY: 0,
      wingX: 0,
      wingY: 0,
      noseX: 0,
      noseY: 0,
      cornerX: 0,
      cornerY: 0,
      topLipX: 0,
      topLipY: 0,
      bottomLipX: 0,
      bottomLipY: 0,
      cheekX: 8,
      cheekY: 0,
      jawX: 0,
      jawY: 0,
      chinX: 0,
      chinY: 0,
    },
  };
  ("use strict");
  // All time, hover, comparison and camera state stays outside the resident record.
  let live,
    flight = null,
    lastMove = -1e6,
    hot = "",
    hoverTimer;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  function stopCamera() {
    flight = null;
  }
  function frustum(c) {
    return c.span / Math.min(1, api.cam.aspect * 1.25);
  }
  function bound(c) {
    const [x, y] = c.anchor,
      h = frustum(c),
      w = h * api.cam.aspect;
    c.x = clamp(c.x, x - 0.445 * w, x + 0.445 * w);
    c.y = clamp(c.y, y - 0.445 * h, y + 0.445 * h);
    return c;
  }
  function fly(next, duration = 210) {
    hideHover();
    if (!cam.anchor || reduced.matches) {
      cam = next;
      flight = null;
      draw();
      return;
    }
    flight = {
      from: structuredClone(cam),
      to: next,
      start: performance.now(),
      duration,
    };
  }
  function travel(now) {
    if (!flight) return;
    const { from: a, to: b, start, duration } = flight;
    const t = clamp((now - start) / duration, 0, 1),
      k = t * t * (3 - 2 * t);
    const mix = (x, y) => x + (y - x) * k;
    if (t === 1) {
      cam = b;
      flight = null;
    } else
      cam = {
        x: mix(a.x, b.x),
        y: mix(a.y, b.y),
        span: mix(a.span, b.span),
        anchor: a.anchor.map((x, i) => mix(x, b.anchor[i])),
        rx: mix(a.rx, b.rx),
        ry: mix(a.ry, b.ry),
      };
    api.redraw(cam);
    marks();
  }
  function zoomAt(e) {
    e.preventDefault();
    if (drag || stage || compare || !e.deltaY) return;
    const c = structuredClone(flight?.wheel ? flight.to : cam);
    const delta = clamp(
      e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 480 : 1),
      -240,
      240,
    );
    const span = clamp(
      c.span * Math.exp(delta * (e.ctrlKey ? 0.006 : 0.0017)),
      64,
      2600,
    );
    const k = ((1 - span / c.span) * frustum(c)) / canvas.clientHeight;
    c.x += (e.offsetX - canvas.clientWidth / 2) * k;
    c.y -= (e.offsetY - canvas.clientHeight / 2) * k;
    c.span = span;
    fly(bound(c), 110);
    if (flight) flight.wheel = true;
  }
  function focusAt(e) {
    if (
      e.button ||
      drag ||
      stage ||
      compare ||
      performance.now() - lastMove < 240 ||
      closest(e.offsetX, e.offsetY)
    )
      return;
    const point = api.pick(e.offsetX, e.offsetY);
    if (!point) return fly(target(area));
    const [x, y, z] = point;
    fly({
      x,
      y,
      anchor: point,
      span: clamp(cam.span * 0.43, 100, y > -140 ? 228 : 520),
      ry: cam.ry,
      rx: cam.rx,
    });
  }
  function hideHover() {
    clearTimeout(hoverTimer);
    if (hot) {
      $("hover").classList.remove("live");
      document.querySelector("#marks .hot")?.classList.remove("hot");
      hot = "";
    }
    canvas.style.cursor = "grab";
  }
  function hoverAt(e) {
    if (drag || compare || stage || flight || e.pointerType === "touch") return;
    const x = e.offsetX,
      y = e.offsetY;
    const h = closest(x, y);
    const candidates =
      tab === "脸" && cam.span < 680
        ? api.faces[1].handles
        : tab === "身体"
          ? api.bodyRig.handles
          : [];
    const near =
      h ||
      candidates.find((v) => {
        const [u, w] = api.project(v.point);
        return Math.hypot(u - x, w - y) < 15;
      });
    if (!near) return hideHover();
    if (hot === near.id) return;
    hideHover();
    hot = near.id;
    const label = $("hover");
    label.textContent =
      (near.label || "局部") +
      " · " +
      (h ? (h.id === active ? "左拖调整" : "单击激活") : "双击聚焦");
    label.style.left = clamp(x + 15, 8, canvas.clientWidth - 156) + "px";
    label.style.top = Math.max(5, y - 38) + "px";
    label.classList.add("live");
    if (h) {
      document.querySelector('[data-key="' + h.id + '"]')?.classList.add("hot");
      canvas.style.cursor = active === h.id ? "move" : "pointer";
    }
  }
  function studioClock() {
    let playing = !reduced.matches,
      quiet = reduced.matches,
      edit = false,
      seconds = 0,
      last = 0,
      base = null,
      overlay = null,
      frames = 0,
      full = 0;
    const played = [],
      sample = [],
      block = () =>
        !playing
          ? "paused"
          : document.hidden
            ? "hidden"
            : !document.hasFocus()
              ? "blur"
              : drag || edit || fine || check
                ? "editing"
                : compare
                  ? "compare"
                  : stage || $("edit").open
                    ? "trial"
                    : flight
                      ? "camera"
                      : "";
    function rest() {
      if (overlay) {
        api.resetMotion(base);
        overlay = null;
      }
      last = 0;
    }
    function paint(q, c) {
      rest();
      base = q;
      api.paint(q, c, false);
      full++;
    }
    function renderIdle(now) {
      if (!last) {
        last = now;
        return;
      }
      const dt = now - last;
      if (dt < 1000 / 45 || !api.canAnimate()) return;
      last = now;
      seconds += Math.min(dt, 90) * 0.001;
      const t0 = performance.now();
      overlay = api.animate(base, seconds, quiet ? 0.35 : 1);
      frames++;
      played.push(dt);
      if (played.length > 240) played.shift();
      sample.push([
        +seconds.toFixed(4),
        +dt.toFixed(2),
        +(performance.now() - t0).toFixed(2),
        overlay.blink,
        overlay.gazeX,
        overlay.gazeY,
        overlay.breath,
      ]);
      if (sample.length > 400) sample.shift();
    }
    function sync() {
      $("play").textContent = playing ? "Ⅱ　自然待机" : "▷　继续待机";
      $("play").setAttribute("aria-label", playing ? "暂停待机" : "继续待机");
      $("quiet").setAttribute("aria-pressed", quiet);
      if (base && !playing) {
        rest();
        api.redraw(cam);
      }
    }
    function tick(now) {
      const reason = block();
      if (reason && overlay) {
        rest();
        api.redraw(cam);
      }
      if (flight) travel(now);
      else if (reason || pending || !base) last = 0;
      else renderIdle(now);
      requestAnimationFrame(tick);
    }
    const suspend = () => {
      edit = false;
      if (overlay) {
        rest();
        api.redraw(cam);
      }
    };
    document.addEventListener("visibilitychange", suspend);
    window.addEventListener("blur", suspend);
    document.addEventListener(
      "pointerdown",
      (e) => {
        if (e.target.matches("input")) edit = true;
      },
      true,
    );
    for (const ev of ["pointerup", "pointercancel"])
      document.addEventListener(ev, () => (edit = false), true);
    $("play").onclick = () => {
      playing = !playing;
      sync();
    };
    $("quiet").onclick = () => {
      quiet = !quiet;
      sync();
    };
    reduced.addEventListener("change", () => {
      if (reduced.matches) {
        playing = false;
        quiet = true;
        sync();
      }
    });
    sync();
    requestAnimationFrame(tick);
    return {
      paint,
      rest,
      report: () => ({
        playing,
        quiet,
        reason: block(),
        seconds,
        frames,
        full,
        overlay,
        fps: played.length
          ? (1000 * played.length) / played.reduce((a, b) => a + b)
          : 0,
        columns: [
          "seconds",
          "intervalMs",
          "cpuSubmitMs",
          "blink",
          "gazeX",
          "gazeY",
          "breath",
        ],
        sample: sample.slice(),
      }),
    };
  }

  // Choose from unobstructed views of the current hand. Pose is read only.
  // Project the posed hand, body, shirt and trousers to a small depth buffer.
  function handLens(back, point) {
    const skin = api.bodyRig.skin;
    const parts = [
      skin,
      ...["linen", "pants"].map((k) =>
        api.sets[1].getObjectByName("02 | " + k),
      ),
    ];
    const [ax, ay, az] = point;
    const side = back ? 2 : 3;
    const meshes = parts.map((obj) => {
      const a = obj.geometry.attributes;
      return {
        p: a.position.array,
        n: a.normal.array,
        region: a.skinPart?.array,
      };
    });
    const candidates = [];
    const g = meshes[0];
    let nx = 0,
      ny = 0,
      nz = 0;
    for (let i = 0; i < g.p.length; i += 3) {
      const x = g.p[i] - ax,
        y = g.p[i + 1] - ay,
        z = g.p[i + 2] - az;
      const k =
        Math.max(0, 1 - (x * x + y * y + z * z) / 4900) *
        g.region[(4 * i) / 3 + side];
      nx += g.n[i] * k;
      ny += g.n[i + 1] * k;
      nz += g.n[i + 2] * k;
    }
    const a = Math.atan2(nx, nz),
      b = Math.atan2(ny, Math.hypot(nx, nz));
    const add = (yaw, pitch) =>
      candidates.push([
        Math.sin(yaw) * Math.cos(pitch),
        Math.sin(pitch),
        Math.cos(yaw) * Math.cos(pitch),
      ]);
    add(a, b);
    for (const y of [-0.95, -0.48, 0, 0.48, 0.95])
      for (const x of [-0.6, 0, 0.6]) add(a + y, b + x);
    add(0, 0);
    add(-0.8, -0.25);
    add(0.8, -0.25);
    let best = -Infinity,
      out;
    const d = new Float32Array(36 * 36),
      quality = new Float32Array(d.length);
    for (const [X, Y, Z] of candidates) {
      let ry = -Math.asin(clamp(X, -1, 1)),
        rx = Math.atan2(Y, Z);
      if (Math.abs(rx) > Math.PI / 2) {
        rx += rx > 0 ? -Math.PI : Math.PI;
        ry = (ry < 0 ? -Math.PI : Math.PI) - ry;
      }
      const sx = Math.sin(rx),
        cx = Math.cos(rx),
        cy = Math.cos(ry),
        sy = Math.sin(ry);
      quality.fill(0);
      d.fill(-1e4);
      for (const { p, n, region } of meshes) {
        for (let i = 0; i < p.length; i += 3) {
          const x = p[i] - ax,
            y = p[i + 1] - ay,
            z = p[i + 2] - az,
            depth = X * x + Y * y + Z * z;
          if (depth < -116 || depth > 582) continue;
          const scale = 0.18 / (1 - depth / 663);
          const u = Math.floor(18 + scale * (cy * x + sy * (sx * y + cx * z)));
          if (u < 0 || u >= 36) continue;
          const v = Math.floor(18 + scale * (cx * y - sx * z));
          if (v < 0 || v >= 36) continue;
          const j = u + 36 * v;
          if (d[j] >= depth) continue;
          d[j] = depth;
          quality[j] =
            !region || x * x + y * y + z * z > 15376
              ? 0
              : region[(i / 3) * 4 + side] *
                Math.max(0, n[i] * X + n[i + 1] * Y + n[i + 2] * Z);
        }
      }
      let sum = 0;
      for (const q of quality) sum += q;
      const score = sum * (0.95 + 0.05 * Z);
      if (score > best) {
        best = score;
        out = { rx, ry, score: Math.round(sum) };
      }
    }
    return out;
  }

  ("use strict");
  window.builderDress = (T, { sets, mats, bodyRig, hair }) => {
    const slots = new Map();
    for (const k of ["face", "body", "linen", "hair", "root", "loose"]) {
      const m = mats[k] || sets[0].getObjectByName(k)?.material;
      if (m) slots.set(m, k);
    }
    let finish,
      changed,
      decorated = [];
    return {
      before(s) {
        changed = s.finish !== finish;
        if (changed) for (const m of slots.keys()) EternaFinish.reset(m);
        finish = s.finish;
        return EternaFinish.derive(s, finish);
      },
      after(s) {
        if (changed) {
          decorated = [];
          for (const [m, k] of slots)
            if (EternaFinish.decorate(m, k, finish)) decorated.push(k);
        }
      },
      report: () => ({
        finish,
        decorated,
        dressed: !!window.dressed,
        poses: !!bodyRig.anchors,
      }),
    };
  };
  const $ = (id) => document.getElementById(id),
    canvas = $("model"),
    clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const source = window.sourceArchive,
    base = source.parameters,
    ext = ["irisColor", "finish", "previewPose"];
  const limits = {
    region: [0, 175],
    pigment: [0, 200],
    flush: [0, 200],
    relief: [0, 200],
    grainSeed: [0, 999],
    lamp: [0, 2],
    pose: [0, 2],
    inspect: [0, 3],
    model: [0, 1],
    light: [-45, 45],
    warm: [-60, 60],
    rough: [40, 160],
    pore: [0, 180],
    detail: [0, 200],
    thread: [0, 200],
    matte: [50, 130],
    size: [55, 235],
  };
  for (const k of "root base cover shadow line blush lip blink".split(" "))
    limits[k] = [0, 100];
  const colors = ["dye", "hairColor", "irisColor"];
  const groups = {
    脸: ["气色", "眼形", "眼睛颜色", "看向哪里", "五官", "妆容"],
    头发: ["卷发", "发色"],
    穿搭: ["衬衫", "面料", "衣领"],
    身体: ["身形", "手背", "手心"],
    姿势: ["站姿与坐姿", "手背", "手心"],
  };
  const regions = {
    气色: [0, -51, 412],
    眼形: [0, -8, 137],
    眼睛颜色: [0, -2, 98],
    看向哪里: [0, -17, 221],
    五官: [0, -21, 274],
    妆容: [0, -24, 276],
    卷发: [0, -67, 456],
    发色: [0, -67, 456],
    衬衫: [0, -241, 796],
    面料: [0, -245, 390],
    衣领: [0, -162, 235],
    身形: [0, -753, 1990],
    站姿与坐姿: [0, -753, 1990],
  };
  const names = {
    warm: "冷暖",
    light: "明暗",
    flush: "血色",
    pigment: "色素起伏",
    relief: "细纹",
    detail: "肤色起伏",
    grainSeed: "纹理种子",
    region: "分区强度",
    pore: "毛孔法线",
    rough: "粗糙度",
    root: "发根色深",
    thread: "织纹凹凸",
    matte: "面料粗糙度",
    size: "织纹尺寸",
    cover: "遮瑕",
    base: "底妆",
    lip: "唇色",
    blush: "腮红",
    shadow: "眼影",
    line: "眼线",
    noseZ: "鼻尖前后",
    blink: "闭眼",
    gazeX: "视线左右",
    gazeY: "视线上下",
    bodyHeight: "身高",
    bodyHip: "髋宽",
    bodyFat: "体脂",
    bodyShoulder: "肩宽",
    hairLength: "长度",
    hairCurl: "卷度",
    hairVolume: "蓬松",
    hairLayers: "层次",
    hairDensity: "厚度",
    hairFrizz: "碎发",
    templeFit: "鬓角贴合",
    curlSeparation: "分束",
    collarEase: "领口松量",
  };
  let api,
    s = { ...base, previewPose: "relaxed" },
    stack = [s],
    at = 0,
    stage = null,
    tab = "脸",
    area = "气色",
    pro = false,
    check = null,
    cam = {},
    drag = null,
    active = "",
    fine = false,
    mirror = true,
    compare = false,
    pending = false,
    timer,
    thumbTimer;
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const show = (txt) => {
    clearTimeout(timer);
    $("status").hidden = false;
    $("status").textContent = txt;
    timer = setTimeout(() => ($("status").hidden = true), 2600);
  };
  function valid(delta) {
    if (!delta || Array.isArray(delta) || typeof delta !== "object")
      throw Error("需要参数对象");
    for (const [k, v] of Object.entries(delta)) {
      if (!Object.hasOwn(base, k) && !ext.includes(k) && !paired.has(k))
        throw Error("未知参数 " + k);
      if (colors.includes(k)) {
        if (
          typeof v !== "string" ||
          !(/^#[0-9a-f]{6}$/i.test(v) || (k === "irisColor" && v === ""))
        )
          throw Error(k);
      } else if (k === "finish") {
        if (!["legacy", "natural", "mist", "glow"].includes(v)) throw Error(k);
      } else if (k === "previewPose") {
        if (!["neutral", "relaxed", "seated", ""].includes(v)) throw Error(k);
      } else {
        let [lo, hi] = limits[k] || [-100, 100];
        if (!Number.isInteger(v) || v < lo || v > hi)
          throw Error(k + " 超出范围");
      }
    }
    return delta;
  }
  const paired = new Set();
  function merge(p, delta) {
    const q = { ...p, ...valid(delta) };
    for (const k of Object.keys(delta)) {
      if (paired.has(k + "L"))
        for (const suffix of ["L", "R"])
          if (!(k + suffix in delta)) delete q[k + suffix];
      if (ext.includes(k) && delta[k] === "") delete q[k];
    }
    if ("pose" in delta && !("previewPose" in delta)) delete q.previewPose;
    return q;
  }
  function record() {
    if (stage) throw Error("请先保留或取消试调");
    const parameters = {},
      extras = {};
    for (const [k, v] of Object.entries(s))
      (ext.includes(k) ? extras : parameters)[k] = v;
    return {
      schema: source.schema,
      residentId: "bethany",
      parameters,
      ...(Object.keys(extras).length ? { extras } : {}),
    };
  }
  function restore(d) {
    if (
      ![
        source.schema,
        "eterna.studio03/Bethany",
        "eterna.studio02/Bethany",
        "eterna.texture01/Bethany",
      ].includes(d?.schema) ||
      (d.schema === source.schema && d.residentId !== "bethany")
    )
      throw Error("档案与居民不匹配");
    if (d.extras && Object.keys(d.extras).some((k) => !ext.includes(k)))
      throw Error("扩展不匹配");
    const q = merge(base, { ...valid(d.parameters), ...d.extras });
    stage = null;
    check = null;
    set(q);
    return record();
  }
  function stateButtons() {
    $("undo").disabled = at === 0;
    $("redo").disabled = at >= stack.length - 1;
    $("hold").setAttribute("aria-pressed", compare);
  }
  function set(q, refresh = true) {
    if (stage || compare || drag) return;
    s = valid(q);
    if (!same(s, stack[at])) {
      stack.splice(at + 1);
      stack.push(s);
      if (stack.length > 64) stack.shift();
      at = stack.length - 1;
    }
    stateButtons();
    if (refresh) panel();
    draw();
  }
  function cancel() {
    if (stage) {
      s = stage;
      stage = null;
      draw();
    }
    $("edit").close();
  }
  function undo(n) {
    cancel();
    if (!stack[at + n] || drag || compare) return;
    at += n;
    s = stack[at];
    stateButtons();
    panel();
    draw();
  }
  function preview(delta) {
    const d = delta?.changes ?? delta;
    if ("model" in d || "inspect" in d || !Object.keys(d).length)
      throw Error("请使用外观或姿势参数");
    const q = merge(stage || s, d);
    stage = stage || s;
    s = q;
    $("changes").textContent = Object.keys(d)
      .map(
        (k) =>
          (names[k] || k) +
          "  " +
          (stage[k] ?? "原有") +
          " → " +
          (s[k] ?? "原有"),
      )
      .join("\n");
    draw();
  }
  function accept() {
    if (stage) {
      stage = null;
      set(s);
    }
    $("edit").close();
    return record();
  }
  function parse(str) {
    if (str.trim().startsWith("{")) {
      const o = JSON.parse(str);
      return o.changes || o.parameters || o;
    }
    const alias = {
      眼尾: "outerY",
      眉峰: "browY",
      嘴角: "cornerY",
      鼻翼: "wingX",
      肤色: "warm",
      下颌: "jawX",
      视线: "gazeX",
      ...Object.fromEntries(Object.entries(names).map(([k, v]) => [v, k])),
    };
    const d = {};
    for (const part of str.split(/[,，、。\n]/).filter((t) => t.trim())) {
      let name = Object.keys(alias)
        .sort((a, b) => b.length - a.length)
        .find((n) => part.includes(n));
      if (!name) throw Error("未识别指令 " + part);
      let k = alias[name],
        val = Number(part.match(/\d+/)?.[0] || 12);
      d[k] = /重置|还原/.test(part)
        ? base[k]
        : k === "grainSeed"
          ? val
          : (stage || s)[k] +
            (/减|少|下移|低|降|左|冷|窄|短|收|薄|小|[-−]/.test(part) ? -1 : 1) *
              val;
    }
    return d;
  }
  function visible(q) {
    const body =
      !!window.dressed ||
      !!check ||
      ["身体", "姿势"].includes(tab) ||
      ["手背", "手心"].includes(area);
    return {
      ...q,
      previewPose: q.previewPose ?? "neutral",
      model: 1,
      inspect: 0,
      checking: !!check,
    };
  }
  function target(a) {
    let [x, y, span] = regions[a] || [0, -60, 430],
      z = 0,
      ry = 0;
    if (a === "手背" || a === "手心") {
      api.bodyRig.update(visible(s));
      const back = a === "手背",
        key = back ? "hand_back" : "palm";
      const pos =
        api.bodyRig.anchors?.().focus?.[key] ||
        window.eternaBody.poses[s.pose].j[back ? "hand_l" : "hand_r"];
      [x, y, z] = pos;
      const view = handLens(back, pos);
      if (!back && (s.previewPose === "seated" || view.score < 62))
        show("掌侧可能被腿或衣袖遮挡，保持原姿势");
      return { x, y, span: 270, anchor: [x, y, z], ...view };
    }
    return { x, y, span, rx: 0, ry, anchor: [x, y, z] };
  }
  function go(t, a = groups[t][0]) {
    if (drag || stage) return;
    if (check) {
      cam = check.cam;
      check = null;
    }
    const keep = t === tab && ["穿搭", "头发"].includes(t);
    tab = t;
    area = a;
    active = "";
    fine = false;
    if (!keep) fly(target(a));
    $("bodyPanel").scrollTop = 0;
    panel();
    draw();
  }
  function draw() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      paint();
    });
  }
  function paint() {
    const q = compare
      ? { ...base, lamp: s.lamp, pose: s.pose, previewPose: s.previewPose }
      : s;
    live.paint(visible(q), cam);
    marks();
  }
  const intent = () =>
    ({ 眼睛颜色: "iris", 看向哪里: "gaze", 气色: "skin" })[area] || "shape";
  function handles() {
    if (!fine || compare || stage) return [];
    if (tab === "身体") return api.bodyRig.handles;
    if (tab !== "脸") return [];
    return FaceUI.points(
      api.faces[visible(s).model].handles,
      pro ? "fine" : "basic",
      intent(),
      s,
    );
  }
  function marks() {
    const el = $("marks");
    el.replaceChildren();
    for (const h of handles()) {
      const [x, y] = api.project(h.point),
        m = document.createElement("i");
      Object.assign(m.style, { left: x + "px", top: y + "px" });
      m.dataset.key = h.id;
      m.className = h.id === active ? "active" : "";
      el.append(m);
    }
  }
  function closest(x, y) {
    return handles()
      .map((h) => {
        let [u, v] = api.project(h.point);
        return [Math.hypot(x - u, y - v), h];
      })
      .sort((a, b) => a[0] - b[0])
      .find(([d]) => d < 12)?.[1];
  }
  function select(h) {
    active = h.id;
    const [x, y, z] = h.point;
    fly({
      x,
      y,
      span: tab === "身体" ? 648 : 127,
      anchor: [x, y, z],
      ry: cam.ry,
      rx: cam.rx,
    });
    panel();
    draw();
  }
  function inputs() {
    canvas.oncontextmenu = (e) => e.preventDefault();
    canvas.onwheel = zoomAt;
    canvas.onpointerleave = hideHover;
    canvas.ondblclick = focusAt;
    canvas.onpointerdown = (e) => {
      if (drag || compare || stage || ![0, 1, 2].includes(e.button)) return;
      e.preventDefault();
      stopCamera();
      hideHover();
      const h =
        e.button === 0 && !e.shiftKey ? closest(e.offsetX, e.offsetY) : null;
      const op =
        e.shiftKey || e.button === 1
          ? "pan"
          : e.button === 2
            ? "orbit"
            : h?.id === active
              ? "shape"
              : h
                ? "focus"
                : "orbit";
      drag = {
        op,
        h,
        x: e.clientX,
        y: e.clientY,
        c: { ...cam },
        s,
        id: e.pointerId,
        button: e.button,
      };
      canvas.setPointerCapture(e.pointerId);
    };
    canvas.onpointermove = (e) => {
      const d = drag;
      if (!d) return hoverAt(e);
      if (d.id !== e.pointerId) return;
      const dx = e.clientX - d.x,
        dy = e.clientY - d.y;
      if (!d.moved && Math.hypot(dx, dy) < 4) return;
      d.moved = true;
      if (d.op === "pan") {
        const scale = frustum(d.c) / canvas.clientHeight;
        cam.x = d.c.x - dx * scale;
        cam.y = d.c.y + dy * scale;
        bound(cam);
      }
      if (d.op === "orbit") {
        cam.ry = d.c.ry + dx * 0.009;
        cam.rx = clamp(d.c.rx + dy * 0.008, -1.35, 1.35);
      }
      if (d.op === "shape" && e.buttons === 1 && e.button !== 2) {
        const h = d.h;
        if (tab === "身体")
          s = merge(d.s, {
            [h.id]: clamp(d.s[h.id] + Math.round(dx - dy), -100, 100),
          });
        else if (h.id === "nose" && Math.abs(Math.sin(cam.ry)) > 0.6)
          s = merge(d.s, {
            noseZ: clamp(
              d.s.noseZ + Math.round(dx * Math.sign(Math.sin(cam.ry))),
              -100,
              100,
            ),
          });
        else s = FaceUI.drag(d.s, h, Math.round(dx), Math.round(-dy), mirror);
      }
      draw();
    };
    canvas.onpointerup = (e) => {
      const d = drag;
      if (!d || d.id !== e.pointerId) return;
      drag = null;
      if (d.moved) lastMove = performance.now();
      if (d.op === "shape" && d.moved) set(s);
      if (d.op === "focus" && !d.moved) select(d.h);
    };
    canvas.onlostpointercapture = canvas.onpointercancel = () => {
      if (drag) {
        s = drag.s;
        drag = null;
        draw();
      }
    };
  }
  function el(tag, parent, text, cls) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    parent.append(node);
    return node;
  }
  function button(parent, label, fn, on) {
    const b = el("button", parent, label);
    b.onclick = fn;
    if (on != null) b.setAttribute("aria-pressed", on);
    return b;
  }
  function slider(p, k, label) {
    const l = el("label", p),
      a = el("div", l, label || names[k] || k, "row"),
      o = el("output", a),
      i = el("input", l);
    i.type = "range";
    i.id = k;
    [i.min, i.max] = limits[k] || [-100, 100];
    i.value = s[k];
    o.value = i.value;
    i.oninput = () => {
      if (stage || compare || drag) return;
      s = merge(s, { [k]: +i.value });
      o.value = i.value;
      draw();
    };
    i.onchange = () => {
      set(s, false);
      thumbs();
    };
  }
  function palette(p, k, values) {
    const row = el("div", p, null, "palette");
    for (const [v, label] of values) {
      const b = button(row, "", () => set(merge(s, { [k]: v })), s[k] === v);
      b.style.background = v;
      b.title = label;
      b.setAttribute("aria-label", label);
    }
    const c = el("input", row);
    c.type = "color";
    c.value = s[k] || "#7d6751";
    c.setAttribute("aria-label", "自选颜色");
    c.onchange = () => set(merge(s, { [k]: c.value }));
  }
  function choices() {
    const group = {
      眼形: "shape",
      眼睛颜色: "iris",
      看向哪里: "gaze",
      气色: "skin",
    }[area];
    if (group)
      return FaceUI.presets
        .filter((p) => p.group === group)
        .map((p) => [p.label, (q) => FaceUI.choose(q, p.id)]);
    const hair = [
      ["原有卷发", { hairVolume: 7, hairCurl: 0, hairLayers: 0 }],
      ["柔松", { hairVolume: 40, hairCurl: -27, hairLayers: 15 }],
      ["紧卷", { hairVolume: 14, hairCurl: 60, hairLayers: 20 }],
      ["层叠", { hairVolume: 25, hairCurl: 12, hairLayers: 78 }],
    ];
    const poses = [
      ["原站姿", { pose: 0 }],
      ["屈肘", { pose: 2 }],
      ...(api.bodyRig.anchors
        ? [
            ["放松站立", { previewPose: "relaxed" }],
            ["坐姿", { previewPose: "seated" }],
          ]
        : [["抬臂", { pose: 1 }]]),
    ];
    const a =
      {
        卷发: hair,
        发色: [
          ["栗棕", { hairColor: "#50301e" }],
          ["深褐", { hairColor: "#2b211f" }],
          ["胡桃", { hairColor: "#755239" }],
          ["灰棕", { hairColor: "#64554b" }],
        ],
        衬衫: [
          ["原麻", { dye: "#ffffff" }],
          ["雾蓝", { dye: "#a4bdcb" }],
          ["烟绿", { dye: "#839990" }],
          ["陶粉", { dye: "#daaa9d" }],
        ],
        面料: [
          ["素麻", { size: 100, thread: 100, matte: 100 }],
          ["细密", { size: 62, thread: 68, matte: 83 }],
          ["粗织", { size: 172, thread: 143, matte: 120 }],
        ],
        衣领: [
          ["合身", { collarEase: 4 }],
          ["宽松", { collarEase: 65 }],
        ],
        妆容: [
          ["素颜", { lip: 0, blush: 0, shadow: 0 }],
          ["淡妆", { lip: 28, blush: 22, shadow: 12 }],
          ["暖唇", { lip: 57, blush: 14, shadow: 7 }],
        ],
        身形: [
          ["原有身形", { bodyShoulder: 12, bodyHip: 0, bodyFat: 0 }],
          ["舒展", { bodyShoulder: 42, bodyHip: 12, bodyFat: 0 }],
          ["丰润", { bodyShoulder: 12, bodyHip: 20, bodyFat: 44 }],
        ],
        站姿与坐姿: poses,
      }[area] || [];
    return a.map(([name, d]) => [name, (q) => merge(q, d)]);
  }
  let tiles = [];
  // The unedited resident has eight fixed cards captured from this same
  // editor. They are confined to the small preset buttons. A custom look
  // (including a different light or seed) always uses the live renderer.
  let customSkin = false;
  const cardImages = new Map();
  const cardCache = new Map();
  function presetsForBase() {
    const kind =
      area === "气色" ? "look" : area === "站姿与坐姿" ? "pose" : null;
    if (customSkin || !kind || check || tiles.length !== 4) return null;
    const input = { ...s };
    if (kind === "pose" || input.previewPose === "relaxed")
      delete input.previewPose;
    if (kind === "pose") input.pose = base.pose;
    if (!same(input, base)) return null;
    return kind;
  }
  async function baseCards(kind, views) {
    const images = await Promise.all(
      views.map(async (_, i) => {
        const file = "./maps/card-" + kind + i + ".webp";
        if (!cardImages.has(file)) {
          const image = new Image();
          image.src = imageURL(file);
          cardImages.set(file, image);
        }
        const image = cardImages.get(file);
        await image.decode();
        return image;
      }),
    );
    if (views !== tiles || kind !== presetsForBase()) return;
    views.forEach(([pic], i) => {
      const ctx = pic.getContext("2d");
      ctx.clearRect(0, 0, pic.width, pic.height);
      ctx.drawImage(images[i], 0, 0);
    });
  }
  function thumbs(useBase = true) {
    clearTimeout(thumbTimer);
    if (!tiles.length) return;
    const kind = useBase && presetsForBase();
    if (kind) {
      const view = tiles;
      baseCards(kind, view).catch(() => {
        if (view === tiles) thumbs(false);
      });
      return;
    }
    thumbTimer = setTimeout(() => {
      if (drag || stage || compare) {
        thumbTimer = setTimeout(thumbs, 250);
        return;
      }
      const missing = [];
      for (const [pic, fn] of tiles) {
        const state = visible(fn(s));
        const key = JSON.stringify([area, state]);
        const stored = cardCache.get(key);
        if (stored) {
          const ctx = pic.getContext("2d");
          ctx.clearRect(0, 0, pic.width, pic.height);
          ctx.drawImage(stored, 0, 0);
        } else missing.push([pic, state, key]);
      }
      if (!missing.length) return;
      const { r } = api;
      try {
        live.rest();
        r.setPixelRatio(1);
        r.setSize(216, 160, false);
        api.cam.aspect = 216 / 160;
        for (const [pic, state, key] of missing) {
          const t = target(area);
          if (area === "眼睛颜色") Object.assign(t, { x: 33, span: 55 });
          if (area === "面料")
            Object.assign(t, {
              x: 65,
              y: -390,
              anchor: [65, -390, 48],
              span: 76,
            });
          api.paint(state, t, false);
          const ctx = pic.getContext("2d");
          ctx.clearRect(0, 0, pic.width, pic.height);
          ctx.drawImage(canvas, 0, 0, pic.width, pic.height);
          const copy = pic.cloneNode(false);
          copy.getContext("2d").drawImage(pic, 0, 0);
          if (cardCache.size >= 24)
            cardCache.delete(cardCache.keys().next().value);
          cardCache.set(key, copy);
        }
      } finally {
        api.size();
        paint();
      }
    }, 120);
  }
  function panel() {
    const p = $("panel"),
      y = $("bodyPanel").scrollTop,
      opened = $("more")?.open && $("more").dataset.area === area;
    for (const id of ["tabs", "panel", "groups", "lights"])
      $(id).replaceChildren();
    for (const t of Object.keys(groups))
      button($("tabs"), t, () => go(t), tab === t);
    for (const a of groups[tab])
      button($("groups"), a, () => go(tab, a), area === a);
    ["柔光", "中性", "侧光"].forEach((n, i) =>
      button($("lights"), n, () => set({ ...s, lamp: i }), s.lamp === i),
    );
    $("mode").textContent = pro ? "返回创作" : "专业模式";
    $("stateLabel").textContent = check
      ? "体态检查 · 仅预览"
      : visible(s).model && !window.dressed
        ? "P1 · 发衣尚未接入"
        : "43 岁　/　定妆";
    el("h2", p, area);
    tiles = [];
    if (choices().length) {
      const row = el("div", p, null, "grid");
      for (const [name, fn] of choices()) {
        const b = button(row, name, () => set(fn(s)), same(s, fn(s)));
        const pic = document.createElement("canvas");
        pic.width = 216;
        pic.height = 160;
        b.prepend(pic);
        tiles.push([pic, fn]);
      }
    }
    if (area === "气色" || area === "面料") {
      el("h3", p, "整体质感");
      const row = el("div", p, null, "mini");
      for (const { id, name } of [
        { id: "legacy", name: "原有" },
        ...EternaFinish.options,
      ])
        button(
          row,
          name,
          () => set(merge(s, { finish: id })),
          (s.finish || "legacy") === id,
        );
    }
    if (tab === "头发" || tab === "穿搭" || area === "眼睛颜色") {
      el(
        "h3",
        p,
        tab === "头发" ? "发色" : tab === "穿搭" ? "衣色" : "虹膜换色",
      );
      if (tab === "头发")
        palette(p, "hairColor", [
          ["#50301e", "栗棕"],
          ["#231818", "深棕"],
          ["#795138", "胡桃"],
          ["#73402d", "红棕"],
          ["#826d54", "蜜茶"],
        ]);
      else if (tab === "穿搭")
        palette(p, "dye", [
          ["#ffffff", "原麻"],
          ["#a4bdcb", "雾蓝"],
          ["#839990", "烟绿"],
          ["#daaa9d", "陶粉"],
          ["#4d545a", "炭灰"],
        ]);
      else
        palette(p, "irisColor", [
          ["#706955", "茶灰"],
          ["#8b9265", "浅绿"],
          ["#526675", "蓝灰"],
          ["#72472d", "棕色"],
        ]);
    }
    if (area === "手背" || area === "手心")
      el("p", p, "跟随当前手位取景，姿势保持不变。");
    if (area === "站姿与坐姿") el("p", p, "仅预览姿势，表演轨单独保留。");
    if (["五官", "眼形", "看向哪里", "身形"].includes(area)) {
      const row = el("div", p, null, "mini");
      row.style.marginTop = "14px";
      button(
        row,
        fine ? "结束微调" : "局部微调",
        () => {
          fine = !fine;
          active = "";
          if (!fine) cam = target(area);
          panel();
          draw();
        },
        fine,
      );
      if (fine) {
        el("p", p, "先点一个白点聚焦，再左拖高亮点。右键只转视角。");
        if (pro && tab === "脸")
          button(
            row,
            "左右同步",
            () => {
              mirror = !mirror;
              panel();
            },
            mirror,
          );
        const h = handles().find((h) => h.id === active);
        if (h) {
          el("h3", p, h.label);
          if (h.x) {
            slider(p, h.x, "左右");
            slider(p, h.y, "上下");
            if (h.id === "nose") slider(p, "noseZ");
          } else slider(p, h.id, h.label);
        }
      }
    }
    const sets = {
      气色: "warm light flush",
      眼形: "upperY lowerY outerY",
      看向哪里: "gazeX gazeY blink",
      五官: "noseZ cheekX jawX chinY cornerY",
      妆容: "base cover shadow line blush lip",
      卷发: "hairLength hairVolume hairCurl hairLayers hairFrizz hairDensity templeFit curlSeparation",
      发色: "root",
      衬衫: "collarEase",
      衣领: "collarEase",
      身形: "bodyHeight bodyShoulder bodyFat bodyHip",
    };
    let keys = (sets[area] || "").split(" ").filter(Boolean);
    if (pro) {
      if (tab === "脸")
        keys.push(
          "pore",
          "rough",
          "relief",
          "detail",
          "pigment",
          "region",
          "grainSeed",
        );
      if (tab === "穿搭") keys.push("thread", "size", "matte");
      if (tab === "身体")
        keys.push(...Object.keys(s).filter((n) => n.startsWith("muscle")));
    }
    if (keys.length) {
      const d = el("details", p);
      d.id = "more";
      d.dataset.area = area;
      d.open = opened || area === "五官" || pro;
      el("summary", d, pro ? "专业参数" : "精调");
      for (const k of new Set(keys))
        if (!p.querySelector("#" + k)) slider(d, k);
    }
    if (pro) {
      const r = el("div", p, null, "mini");
      button(r, check ? "退出检查" : "体态检查", () => {
        if (check) {
          fly(check.cam);
          check = null;
        } else {
          check = { cam: structuredClone(cam) };
          fly(target("身形"));
        }
        panel();
        draw();
      });
      button(r, "还原原档", () => restore(source));
    }
    $("bodyPanel").scrollTop = y;
    thumbs();
  }
  function bind() {
    inputs();
    $("undo").onclick = () => undo(-1);
    $("redo").onclick = () => undo(1);
    $("mode").onclick = () => {
      pro = !pro;
      if (check) {
        cam = check.cam;
        check = null;
      }
      fine = false;
      active = "";
      panel();
      draw();
    };
    $("center").onclick = () => fly(target(area));
    $("side").onclick = () => fly({ ...cam, ry: 1.32 });
    $("all").onclick = () => go("姿势");
    const hold = (flag) => {
      if (!drag && !stage) {
        compare = flag;
        stateButtons();
        draw();
        if (!flag) thumbs();
      }
    };
    $("hold").onpointerdown = (e) => {
      $("hold").setPointerCapture(e.pointerId);
      hold(true);
    };
    $("hold").onlostpointercapture = () => hold(false);
    window.onblur = () => {
      if (compare) hold(false);
    };
    document.onkeydown = (e) => {
      if (
        e.target.matches("input,textarea") ||
        $("edit").open ||
        $("library").open
      )
        return;
      if (e.code === "Space") {
        e.preventDefault();
        hold(true);
      }
      if ((e.ctrlKey || e.metaKey) && ["KeyY", "KeyZ"].includes(e.code)) {
        e.preventDefault();
        undo(e.shiftKey || e.code === "KeyY" ? 1 : -1);
      }
    };
    document.onkeyup = (e) => {
      if (e.code === "Space" && compare) hold(false);
    };
    $("ai").onclick = () => {
      $("changes").textContent = "";
      $("edit").showModal();
    };
    $("dismiss").onclick = cancel;
    $("edit").oncancel = cancel;
    $("preview").onclick = () => {
      try {
        preview(parse($("cmd").value));
      } catch (e) {
        cancel();
        show(e.message);
      }
    };
    $("accept").onclick = accept;
    $("open").onclick = () => $("file").click();
    $("file").onchange = async (e) => {
      try {
        const f = e.target.files[0];
        if (f.size > 64000) throw Error("档案太大");
        restore(JSON.parse(await f.text()));
        show("档案已载入");
      } catch (err) {
        show(err.message);
      } finally {
        e.target.value = "";
      }
    };
    $("save").onclick = () => {
      try {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(
          new Blob([JSON.stringify(record(), null, 2)], {
            type: "application/json",
          }),
        );
        a.download = "Bethany.json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      } catch (err) {
        show(err.message);
      }
    };
  }
  async function start() {
    api = await EternaWorld(canvas, window.bethany);
    for (const h of api.faces[0].handles) {
      if (/[LR]$/.test(h.id))
        for (const k of [h.x, h.y])
          for (const side of ["L", "R"]) paired.add(k + side);
      names[h.x] = h.label + "左右";
      names[h.y] = h.label + "上下";
    }
    for (const h of api.bodyRig.handles) names[h.id] = h.label;
    bindSkinFiles(api, (custom) => {
      customSkin = custom;
      cardCache.clear();
      draw();
      thumbs();
    });
    live = studioClock();
    bind();
    stateButtons();
    go("脸");
    // go() already schedules a draw. Wait for that frame before reporting ready.
    await new Promise((resolve) => requestAnimationFrame(resolve));
    let width = canvas.clientWidth,
      height = canvas.clientHeight;
    new ResizeObserver(() => {
      if (canvas.clientWidth === width && canvas.clientHeight === height)
        return;
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      api.size();
      draw();
    }).observe(canvas);
    window.eterna = {
      record,
      restore,
      accept,
      cancel,
      preview,
      read: () => ({ ...s }),
      undo: () => undo(-1),
      redo: () => undo(1),
      motion: live.report,
      coverage: api.coverage,
      plan: ({ tier = 512, motion = "performance" } = {}) => {
        if (
          ![512, 2048].includes(tier) ||
          !["performance", "p1"].includes(motion)
        )
          throw Error("构建选项无效");
        const appearance = { ...record().parameters },
          preview = {};
        for (const k of [
          "lamp",
          "model",
          "pose",
          "inspect",
          "blink",
          "gazeX",
          "gazeY",
        ]) {
          preview[k] = appearance[k];
          delete appearance[k];
        }
        return { appearance, preview, tier, motion, extras: record().extras };
      },
      inspect: () => ({
        cam,
        tab,
        area,
        pro,
        active,
        compare,
        history: at,
        kit: api.kit.report(),
        pose: api.bodyRig.anchors?.().focus,
        meshes: api.sets.map((group) =>
          group.children.filter((o) => o.visible).map((o) => o.name),
        ),
      }),
    };
    $("status").hidden = true;
  }

  await start();
}
