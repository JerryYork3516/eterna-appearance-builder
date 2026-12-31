import { recipe, type Binding } from "./resident.js";
import {
  presets,
  historyOf,
  encode,
  decode,
  keys,
  palettes,
  type Look,
  type Swatch,
  type Control,
} from "./model.js";
import {
  messages,
  localeFor,
  translate,
  type Locale,
  type Key,
} from "./locales.js";
import { portrait } from "./portrait.js";
const get = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const button = (id: string) => get<HTMLButtonElement>(id);
const locale = get<HTMLSelectElement>("locale"),
  art = get("art"),
  history = historyOf(presets[0]);
Object.assign(window, {
  eterna: {
    createRecipe: (binding: Binding) =>
      recipe(binding, JSON.parse(encode(history.value))),
  },
});
let lang: Locale = "en",
  saved = "",
  designer = false,
  compared = false;
try {
  saved = localStorage.getItem("eterna.locale") ?? "";
} catch {}
const query = new URLSearchParams(location.search);
lang = localeFor([query.get("lang") || "", saved, ...navigator.languages]);
const label = (key: Key, values: Record<string, string | number> = {}) =>
  translate(lang, key, values);
const digit = (x: number) => new Intl.NumberFormat(lang).format(x);
const icons = {
  undo: "M9 4 3 10l6 6 M4 10h11a6 6 0 0 1 0 12h-3",
  redo: "m15 4 6 6-6 6 M20 10H9a6 6 0 0 0 0 12h3",
  reset: "M4 11a8 8 0 1 1 2 7 M4 4v7h7",
  globe:
    "M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0 M3 12h18 M12 3q-8 9 0 18 8-9 0-18",
  open: "M3 17V5h7l2 3h8v3 M3 20l2-9h17l-3 9Z",
  save: "M12 2v13m-5-5 5 5 5-5M4 16v5h16v-5",
  original: "M12 2v20 M9 5H4v14h5 M15 5h5v14h-5",
  zoom: "M3 10a7 7 0 1 0 14 0 7 7 0 1 0-14 0M15 15l6 6 M7 10h6 M10 7v6",
};
const icon = (k: keyof typeof icons) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[k]}"/></svg>`;
function pressed(el: Element, on: boolean) {
  el.setAttribute("aria-pressed", String(on));
}
function name(el: HTMLElement, value: string) {
  el.setAttribute("aria-label", value);
  el.title = value;
}
let timer = 0;
function notify(text: string) {
  clearTimeout(timer);
  get("note").textContent = text;
  timer = window.setTimeout(() => (get("note").textContent = ""), 2600);
}
function draw(p = history.value) {
  const index = presets.findIndex((x) => x.preset === p.preset);
  const source = presets[index];
  art.innerHTML = portrait(compared ? source : p);
  name(art, label("edit", { name: p.preset }));
  document.querySelector("h1")!.textContent = p.preset;
  get("num").textContent =
    label(compared ? "source" : "portrait") +
    " " +
    digit(index + 1) +
    " / " +
    digit(presets.length);
  get("hint").hidden = compared;
  button("undo").disabled = !history.canUndo;
  button("redo").disabled = !history.canRedo;
  pressed(button("compare"), compared);
  [...get("presets").children].forEach((el, i) => pressed(el, index === i));
  for (const k of Object.keys(palettes) as Swatch[])
    [...get(k).children].forEach((el, i) => pressed(el, p[k] === i));
  for (const k of keys) {
    get<HTMLInputElement>(k).value = String(p[k]);
    get(k + "-value").textContent = digit(p[k]);
  }
  const n = Object.keys(source).filter(
    (k) => p[k as keyof Look] !== source[k as keyof Look],
  ).length;
  get("edits").textContent = label("changes", { n });
  button("reset").disabled = n === 0;
}
function commit(p: Look) {
  compared = false;
  history.push(p);
  draw();
}
function mode(on: boolean) {
  designer = on;
  document.body.classList.toggle("expert", on);
  pressed(button("creator"), !on);
  pressed(button("designer"), on);
}
const adjust = (k: Control, n: number) => ({
  ...history.value,
  [k]: Math.round(Math.max(-50, Math.min(n, 50))),
});
function panel() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
  document.title = "Eterna Appearance Builder · " + label("builder");
  get("title").textContent = label("builder");
  get("hint").textContent = label("hint");
  get("language").querySelector("span")!.innerHTML = icon("globe");
  name(locale, label("language"));
  locale.value = lang;
  get("language").querySelector("span")!.dataset.code =
    lang === "zh-CN"
      ? "简中"
      : lang === "zh-TW"
        ? "繁中"
        : lang.split("-")[0].toUpperCase();
  for (const k of [
    "undo",
    "redo",
    "save",
    "open",
    "reset",
    "original",
    "zoom",
  ] as const) {
    const btn = button(k === "original" ? "compare" : k);
    const text = label(k);
    name(btn, text);
    btn.innerHTML =
      icon(k) +
      (["undo", "redo", "zoom"].includes(k) ? "" : `<span>${text}</span>`);
  }
  for (const k of ["creator", "designer"] as const)
    button(k).textContent = label(k);
  get("presets-title").textContent = label("presets");
  get("presets").replaceChildren(
    ...presets.map((p) => {
      const btn = document.createElement("button");
      name(btn, p.preset);
      btn.innerHTML = portrait(p, p.preset);
      btn.onclick = () => commit(p);
      return btn;
    }),
  );
  get("colors").replaceChildren(
    ...(Object.keys(palettes) as Swatch[]).map((k) => {
      const row = document.createElement("div");
      row.className = "swatches";
      const title = document.createElement("span");
      title.textContent = label(k);
      const band = document.createElement("div");
      band.id = k;
      band.className = "palette";
      palettes[k].forEach((c, i) => {
        const btn = document.createElement("button");
        btn.className = "color";
        btn.style.setProperty("--sample", c);
        name(btn, label(k) + " · " + label("shade", { n: i + 1 }) + " " + c);
        btn.onclick = () => commit({ ...history.value, [k]: i });
        band.append(btn);
      });
      row.append(title, band);
      return row;
    }),
  );
  get("sliders").replaceChildren(
    ...keys.map((k) => {
      const row = document.createElement("label");
      row.className = "control";
      row.htmlFor = k;
      row.innerHTML = `<span class="row">${label(k)}<output id="${k}-value"></output></span><input id="${k}" type="range" min="-50" max="50">`;
      const input = row.querySelector("input")!;
      input.oninput = () => {
        compared = false;
        draw(adjust(k, input.valueAsNumber));
      };
      input.onchange = () => commit(adjust(k, input.valueAsNumber));
      return row;
    }),
  );
  mode(designer);
  draw();
}
for (const [k, v] of Object.entries(messages))
  locale.add(new Option(v.name, k));
locale.onchange = () => {
  lang = localeFor([locale.value]);
  try {
    localStorage.setItem("eterna.locale", lang);
  } catch {}
  if (query.has("lang")) {
    const u = new URL(location.href);
    u.searchParams.delete("lang");
    window.history.replaceState(null, "", u);
  }
  notify("");
  panel();
};
button("creator").onclick = () => mode(false);
button("designer").onclick = () => mode(true);
button("undo").onclick = () => {
  compared = false;
  draw(history.move(-1));
};
button("redo").onclick = () => {
  compared = false;
  draw(history.move(1));
};
button("reset").onclick = () =>
  commit(presets.find((p) => p.preset === history.value.preset)!);
button("compare").onclick = () => {
  compared = !compared;
  draw();
};
button("zoom").onclick = () =>
  pressed(button("zoom"), get("stage").classList.toggle("close"));
button("save").onclick = () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob([encode(history.value)], { type: "application/json" }),
  );
  link.download = "Eterna-" + history.value.preset + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 3000);
  notify(label("saved"));
};
const file = get<HTMLInputElement>("file");
button("open").onclick = () => file.click();
file.onchange = async () => {
  const f = file.files?.[0];
  if (!f) return;
  try {
    if (f.size > 16384) throw Error();
    const next = decode(await f.text());
    commit(next);
    notify(label("loaded", { name: next.preset }));
  } catch {
    notify(label("invalid"));
  } finally {
    file.value = "";
  }
};
let drag:
  | { id: number; k: Control; x: number; y: number; s: number; v: number }
  | undefined;
art.onpointerdown = (ev) => {
  if (compared || ev.button !== 0 || drag) return;
  const rect = art.getBoundingClientRect(),
    s = 560 / rect.width;
  const x = (ev.clientX - rect.left) * s - 280,
    y = (ev.clientY - rect.top) * s;
  if (y < 157 || y > 425 || Math.abs(x) > 145) return;
  const k: Control =
    y < 226
      ? "brow"
      : y < 275
        ? "eyes"
        : Math.abs(x) > 60
          ? "width"
          : y < 332
            ? "nose"
            : y < 389
              ? "mouth"
              : "jaw";
  drag = {
    id: ev.pointerId,
    k,
    x: ev.clientX,
    y: ev.clientY,
    s: s * (x < 0 ? -1 : 1),
    v: history.value[k],
  };
  art.setPointerCapture(ev.pointerId);
};
function preview(ev: PointerEvent) {
  if (!drag || drag.id !== ev.pointerId) return;
  const { x, y, s, k, v } = drag;
  const delta = ["width", "nose", "jaw"].includes(k)
    ? (ev.clientX - x) * s
    : (y - ev.clientY) * Math.abs(s);
  return adjust(k, v + delta * 1.3);
}
art.onpointermove = (ev) => {
  const next = preview(ev);
  if (next) draw(next);
};
art.onpointerup = (ev) => {
  const next = preview(ev);
  if (next) {
    drag = undefined;
    commit(next);
  }
};
art.onlostpointercapture = () => {
  if (drag) {
    drag = undefined;
    draw();
  }
};
panel();
