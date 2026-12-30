"use strict";
const $ = (id) => document.getElementById(id),
  areas = window.regional,
  ids = Object.keys(areas);
const kinds = ["BaseColor", "NormalGL", "Roughness"];
const groups = [
  ["头面", ["cheek", "forehead", "nose", "eye", "lips", "ear", "scalp"]],
  ["颈肩与躯干", ["neck", "torso"]],
  ["上肢与手", ["upper_arm", "forearm", "hand_back", "palm", "nail"]],
  ["关节与下肢", ["elbow_knee", "thigh", "shin", "foot_top", "sole"]],
];
const isLive = (k) =>
  [
    "cheek",
    "forehead",
    "nose",
    "eye",
    "lips",
    "ear",
    "scalp",
    "neck",
    "hand_back",
    "palm",
    "forearm",
  ].includes(k);
const remember = {},
  views = [],
  css = (n) => document.createElement(n);
let selected = ids.includes(location.hash.slice(1))
    ? location.hash.slice(1)
    : "cheek",
  second = "palm",
  compare = false,
  mode = 0,
  form = 0,
  width = 24,
  light = [-0.84, 0.37, 0.7],
  params = [1, 1, 1, 0];
function choose(id, index) {
  [...$(id).children].forEach((b, i) => {
    b.classList.toggle("on", index === i);
    b.setAttribute("aria-pressed", index === i);
  });
}
function buttons(id, f) {
  [...$(id).children].forEach(
    (b, i) =>
      (b.onclick = () => {
        choose(id, i);
        f(i);
        draw();
      }),
  );
  choose(id, 0);
}
function draw() {
  $("compareBar").lastElementChild.textContent =
    form === 2 ? "各看接缝，比例独立" : "同步光向与毫米比例";
  $("mm").textContent = form === 2 ? "跨缝" : width.toFixed(1) + " mm";
  for (let v of views) if (!v.c.parentNode.hidden) v.draw();
}
function zoom(f) {
  if (form === 2) {
    form = 0;
    choose("form", 0);
  }
  width = Math.max(3, Math.min(105, width * f));
  draw();
}
function setupPane(c) {
  const el = c.parentNode,
    gl = c.getContext("webgl2", { alpha: false, antialias: false });
  if (!gl) throw Error("此浏览器需要启用 WebGL 2。");
  const prog = gl.createProgram();
  function add(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(prog, sh);
  }
  add(
    gl.VERTEX_SHADER,
    `#version 300 es
 out vec2 uv;
 void main(){uv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.); gl_Position=vec4(2.*uv-1.,0.,1.);}`,
  );
  add(
    gl.FRAGMENT_SHADER,
    `#version 300 es
 precision highp float;in vec2 uv;out vec4 frag;
 uniform sampler2D colorTex,normalTex,roughTex;
 uniform vec4 strength;uniform vec3 light;uniform float form,mode,span,aspect;
 void main(){
 vec2 u=uv-.5;u.y/=aspect;
 float a=form==1.?u.x*1.9:0.;
 vec2 st=u*span+.5;
 if(form==2.)st=2.*u*max(1.,aspect);
 vec3 col=texture(colorTex,st).rgb,nr=texture(normalTex,st).rgb;
 float rr=texture(roughTex,st).r;
 if(mode>0.){frag=vec4(mode==1.?col:mode==2.?nr:vec3(rr),1.);return;}
 vec3 low=textureLod(colorTex,st,5.).rgb;
 vec3 tone=mix(low,col,strength.x);
 tone.r+=(strength.y-1.)*max(0.,tone.r-tone.g)*.45;
 tone.gb-=(strength.y-1.)*vec2(.045,.028);
 vec3 color=pow(max(tone,vec3(.001)),vec3(2.2));
 vec3 t=nr*2.-1.;t.xy*=strength.z;
 vec3 n=normalize(vec3(cos(a)*t.x+sin(a)*t.z,t.y,cos(a)*t.z-sin(a)*t.x));
 float r=clamp(rr+strength.w,.16,.98);
 vec3 v=vec3(0.,0.,1.),l=normalize(light),h=normalize(l+v);
 float nl=max(dot(n,l),.001),nv=max(0.,dot(n,v)),nh=max(0.,dot(n,h)),aa=pow(r,4.);
 float d=aa/(3.14159*pow(nh*nh*(aa-1.)+1.,2.));
 float k=(r+1.)*(r+1.)/8.;
 float f=.028+.972*pow(1.-max(0.,dot(l,h)),5.);
 float spec=d*f/(4.*mix(nv,1.,k)*mix(nl,1.,k));
 vec3 shaded=color*(.35+.98*nl)+min(.43,spec)*nl*2.15;
 frag=vec4(pow(shaded,vec3(1./2.2)),1.);}`,
  );
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  const loc = (k) => gl.getUniformLocation(prog, k);
  const ts = ["colorTex", "normalTex", "roughTex"].map((k, j) => {
    gl.uniform1i(loc(k), j);
    return gl.createTexture();
  });
  let stamp = 0,
    loaded = null;
  function paint() {
    if (!loaded || el.hidden) return;
    const d = Math.min(2, devicePixelRatio),
      w = Math.round(d * c.clientWidth),
      h = Math.round(d * c.clientHeight);
    if (!w || !h) return;
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    const ruler = el.querySelector(".bar"),
      span = form === 2 ? 2 * loaded.mm * Math.max(1, w / h) : width;
    const unit = span >= 56 ? 10 : span >= 14 ? 5 : span >= 6 ? 2 : 1;
    ruler.firstChild.nodeValue = unit + " mm";
    ruler.lastElementChild.style.width = (c.clientWidth * unit) / span + "px";
    gl.viewport(0, 0, w, h);
    gl.uniform3fv(loc("light"), light);
    gl.uniform1f(loc("aspect"), w / h);
    gl.uniform1f(loc("mode"), mode);
    gl.uniform1f(loc("form"), form);
    gl.uniform1f(loc("span"), width / loaded.mm);
    gl.uniform4fv(loc("strength"), params);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  async function display(id) {
    const ticket = ++stamp,
      area = areas[id],
      status = el.querySelector(".status");

    loaded = null;
    el.querySelector(".badge").textContent =
      area.name + "　" + area.mm + " mm / 块";
    status.textContent = "载入中";
    c.style.visibility = "hidden";
    async function read() {
      const imgs = await Promise.all(
        kinds.map(async (k, j) => {
          const im = new Image();
          im.src = area.maps[j];
          await im.decode();
          return im;
        }),
      );
      if (stamp !== ticket) return;
      imgs.forEach((im, j) => {
        gl.activeTexture(gl.TEXTURE0 + j);
        gl.bindTexture(gl.TEXTURE_2D, ts[j]);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
        gl.generateMipmap(gl.TEXTURE_2D);
      });
      loaded = area;
      c.style.visibility = "";
      status.textContent = imgs[0].naturalWidth + " px" + " · 程序纹理";
      paint();
    }
    try {
      await read();
    } catch (e) {
      if (ticket === stamp) status.textContent = "图块加载失败";
    }
  }
  c.onpointerdown = (e) => {
    c.setPointerCapture(e.pointerId);
    c.onpointermove(e);
  };
  c.onpointermove = (e) => {
    if (!e.buttons) return;
    light = [
      (e.offsetX / c.clientWidth - 0.5) * 3,
      (0.5 - e.offsetY / c.clientHeight) * 3,
      0.55,
    ];
    choose("setup", -1);
    if (mode) $("mode").firstElementChild.click();
    draw();
  };
  c.onwheel = (e) => {
    e.preventDefault();
    zoom(Math.exp(Math.max(-0.26, Math.min(0.26, e.deltaY * 0.0018))));
  };
  views.push({ draw: paint, display, c });
  new ResizeObserver(paint).observe(c);
}
function resetControls() {
  params = [1, 1, 1, 0];
  [...$("sliders").querySelectorAll("input")].forEach((r, i) => {
    r.value = params[i] * 100;
    r.oninput();
  });
}
function select(id) {
  const a = areas[id];
  selected = id;
  location.hash = id;
  for (let k in remember) {
    remember[k].classList.toggle("on", id === k);
    remember[k].setAttribute("aria-pressed", id === k);
  }
  $("title").textContent = a.name;
  $("group").textContent =
    "STUDIO 04　/　" +
    groups.find((x) => x[1].includes(id))[0] +
    "　/　" +
    String(groups.flatMap((g) => g[1]).indexOf(id) + 1).padStart(2, "0");
  $("note").textContent = a.note;
  $("notes").textContent = "纹理特征";
  $("source").textContent =
    "程序生成材质。用于比较纹理、反光与比例，不代表人体实测数据。";
  $("compareBar").lastElementChild.textContent =
    form === 2 ? "各看接缝，比例独立" : "同步光向与毫米比例";
  $("path").textContent = "Eterna / " + id;
  $("builder").textContent = isLive(id)
    ? "在 Bethany 上查看 ↗"
    : "打开外观构建器 ↗";
  $("builder").href =
    "index.html" +
    (new URLSearchParams(location.search).has("resume") ? "?resume=1" : "") +
    (isLive(id) ? "#" + id : "");
  $("download").textContent = "点击下载 512 × 512 WebP 通道。";
  $("channels").replaceChildren(
    ...kinds.map((k, i) => {
      let l = css("a");
      l.href = a.maps[i];
      l.download = id + "_" + k + "_512.webp";
      let im = css("img");
      im.src = a.maps[i];
      l.append(im, ["基础色", "法线 +Y", "粗糙度"][i] + " ↓");
      return l;
    }),
  );
  views[0].display(id);
  if (second === id) {
    second = id === "palm" ? "hand_back" : "palm";
    $("other").value = second;
    if (compare) views[1].display(second);
  }
}
function start() {
  setupPane($("left"));
  setupPane($("right"));
  for (const [title, g] of groups) {
    let h = css("h3");
    h.textContent = title;
    $("nav").append(h);
    for (let k of g) {
      const a = areas[k];
      if (!a) continue;
      let b = css("button"),
        im = css("img"),
        tag = css("small");
      im.src = a.maps[0];
      tag.textContent = a.mm + " mm";
      b.append(im, a.name, tag);
      $("nav").append(b);
      remember[k] = b;
      b.onclick = () => select(k);
      $("other").add(new Option(a.name, k));
    }
  }
  $("count").textContent = ids.length + " 区";
  $("other").value = second;
  $("other").onchange = (e) => views[1].display((second = e.target.value));
  $("compare").onclick = () => {
    compare = !compare;
    $("compare").classList.toggle("on", compare);
    $("compare").textContent = compare ? "单区查看" : "双区对比";
    $("compareBar").hidden = views[1].c.parentNode.hidden = !compare;
    if (compare) views[1].display(second);
    draw();
  };
  $("compare").disabled = false;
  buttons("mode", (i) => (mode = i));
  buttons("form", (i) => (form = i));
  buttons("setup", (i) => {
    light = [
      [-0.84, 0.37, 0.7],
      [1.2, 0.22, 0.5],
      [-1.4, 0.02, 0.16],
    ][i];
    if (mode) $("mode").firstElementChild.click();
  });
  $("plus").onclick = () => zoom(0.72);
  $("minus").onclick = () => zoom(1 / 0.72);
  ["色素起伏", "血色", "微纹凹凸", "粗糙度偏移"].forEach((txt, i) => {
    const l = css("label");
    l.innerHTML =
      '<div class="row">' +
      txt +
      '<output></output></div><input type="range" min="' +
      (i === 3 ? -35 : 0) +
      '" max="' +
      (i === 3 ? 35 : 200) +
      '">';
    $("sliders").append(l);
    const r = l.querySelector("input");
    r.oninput = () => {
      params[i] = Number(r.value) / 100;
      l.querySelector("output").value = r.value + "%";
      if (mode) $("mode").firstElementChild.click();
      draw();
    };
  });
  $("undo").onclick = resetControls;
  $("home").onclick = () => {
    width = 24;
    for (let id of ["mode", "setup", "form"]) $(id).firstElementChild.click();
    resetControls();
  };
  resetControls();
  select(selected);
  const paramsURL = new URLSearchParams(location.search);
  const right = paramsURL.get("compare");
  if (ids.includes(right) && right !== selected) {
    second = right;
    $("other").value = second;
    $("compare").click();
  }
  if (paramsURL.get("light") === "side") $("setup").children[1].click();
  if (paramsURL.get("light") === "rake") $("setup").children[2].click();
  if (innerWidth > 880) remember[selected].scrollIntoView({ block: "nearest" });
  window.addEventListener("hashchange", () => {
    let id = location.hash.slice(1);
    if (id !== selected && ids.includes(id)) select(id);
  });
}
try {
  start();
  document.querySelector("main").removeAttribute("inert");
  document.querySelector("main").setAttribute("aria-busy", "false");
  $("error").textContent = "";
} catch (e) {
  $("error").textContent = "预览未加载　" + e.message;
  console.error(e);
}
