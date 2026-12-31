import { atelier } from "./atelier.js";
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
  if (M.workshop) return;
  M.view = { world: atelier(M) };
  M["app"] = (() => {
    const { world } = M["view"];
    const $ = (s) => document.querySelector(s),
      by = (id) => $("#" + id),
      canvas = $("canvas"),
      data = window.mira;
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
        window.regional[id].name + "　/　" + (body ? "Body" : "Face");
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
      by("info").textContent = s.model ? "P1　/　体态检查" : "造型预览";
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
              ? "颜色区分不同部件，不测量表面形变。"
              : "在同一套衣服下检查形体和姿势。肌肉控制局部外形。") +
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
          ["着装", "线框", "灰模", "分区"],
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
      const schema = "eterna.studio04/Mira",
        residentId = "mira";
      const record = () => {
        if (staged) throw Error("请先保留或放弃当前试调");
        return { schema, residentId, parameters: sanitize(s) };
      };
      function restore(data) {
        if (
          !data ||
          ![
            schema,
            "eterna.studio03/Mira",
            "eterna.studio02/Mira",
            "eterna.texture01/Mira",
          ].includes(data.schema) ||
          data.residentId !== residentId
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
        a.download = "Mira.json";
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
          '<p>导出当前外观参数，可交给兼容的 P1 本地构建工具。此文件不含网格、绑定或纹理。网页不会启动 Blender。</p><button class="primary" id="package04">保存 Mira.json</button>';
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
