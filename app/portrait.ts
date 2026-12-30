import { palettes, validate, type Look } from "./model.js";
// The local origin is on the portrait's centreline. All control offsets use viewBox units.
export function portrait(input: Look, id = "main") {
  const p = validate(input);
  if (!/^[a-z]+$/i.test(id)) throw Error("Invalid SVG namespace");
  const { skin, hair, iris, shirt } = Object.fromEntries(
    Object.entries(palettes).map(([k, v]) => [
      k,
      v[p[k as keyof typeof palettes]],
    ]),
  );
  const w = 126 + p.width * 0.38,
    j = 101 + p.jaw * 0.43 + p.width * 0.25,
    e = 1 + p.eyes / 245,
    n = 18 + p.nose * 0.17,
    b = 211 - p.brow * 0.4,
    m = 358 - p.mouth * 0.32;
  const path = (d: string, c: string, attr = "") =>
    `<path d="${d}" fill="${c}" ${attr}/>`;
  const line = (d: string, c: string, size = 2, alpha = 1) =>
    path(
      d,
      "none",
      `stroke="${c}" stroke-width="${size}" opacity="${alpha}" stroke-linecap="round"`,
    );
  const oval = (
    x: number,
    y: number,
    rx: number,
    ry: number,
    c: string,
    alpha = 1,
  ) =>
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" opacity="${alpha}"/>`;
  const repeat = (count: number, fn: (i: number) => string) =>
    Array.from({ length: count }, (_, i) => fn(i)).join("");
  const sides = (fn: (s: number) => string) =>
    [-1, 1].map((s) => `<g transform="scale(${s} 1)">${fn(s)}</g>`).join("");
  const ref = (key: string) => `url(#${id}-${key})`;
  const shade = (name: string, colors: string[], radial = false) => {
    const type = radial ? "radialGradient" : "linearGradient";
    return `<${type} id="${id}-${name}" ${radial ? "" : 'x2="0.85" y2="1"'}>${colors.map((c, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${c}"/>`).join("")}</${type}>`;
  };
  const face = `M0 103 C${w} 97 ${w + 11} 172 ${w} 264 C${w - 8} 323 ${j + 8} 362 ${j - 19} 383 Q39 426 0 425 Q-39 426 -${j - 19} 383 C-${j + 8} 362 -${w - 8} 323 -${w} 264 C-${w + 11} 172 -${w} 97 0 103Z`;
  const defs = `<defs>
 ${shade("skin", [skin, skin, "#71342a"], true)}
 ${shade("light", ["#fff1c6", "#fff1c600"], true)}
 ${shade("blush", ["#b13d32", "#c5422a00"], true)}
 ${shade("shadow", ["#401a23", "#39192500"], true)}
 ${shade("hair", [hair, hair, "#140f18"])}
 ${shade("shine", ["#fff2bd66", "#eee2d300", "#100a2155"])}
 ${shade("silk", [shirt, shirt, "#171521"])}
 ${shade("gold", ["#a35d23", "#ffe2a2", "#cc8c3f", "#fff7ce"])}
 ${shade("lip", ["#b35b50", "#903839", "#65252b"])}
 ${shade("eye", ["#100e16", iris, iris, "#21131a"], true)}
 <clipPath id="${id}-face">${path(face, "white")}</clipPath>
 <clipPath id="${id}-eye">${path("M-29 3 Q-6 -20 30 -7 Q8 16 -29 3", "white")}</clipPath>
 </defs>`;
  const eye = (s: number) => `<g transform="translate(55 246) scale(${e} ${e})">
 ${oval(1, -8, 58, 26, ref("shadow"), 0.36)}
 ${path("M-29 3 Q-6 -20 30 -7 Q8 16 -29 3", "#f6e5d7")}
 <g clip-path="${ref("eye")}">
 ${oval(-1, -1, 12, 12, ref("eye"))}
 ${oval(-1, -2, 6, 7, "#1d1518")}
 ${oval(-1 - s * 4, -5, 3, 2.7, "white", 0.93)}
 ${oval(-1 + s * 4, 2, 1.1, 1.1, "white", 0.72)}
 ${line("M-25 0 Q-4 -18 29 -7", "#38212b", 5, 0.23)}
 </g>
 ${path("M-30 4 Q-6 -23 28 -10 Q35 -9 38 -14 Q36 -6 25 -5 Q-4 -16 -30 4", "#29161d")}
 ${line("M-22 -7 Q-1 -24 27 -15", "#532424", 1.8, 0.53)}
 ${line("M-12 10 Q6 15 20 5", "#703634", 1.4, 0.52)}
 ${line("M-18 7 L-13 9", "#ffe3be", 2, 0.7)}
 </g>${path(`M21 ${b + 6} Q36 ${b - 3} 69 ${b - 5} Q82 ${b - 5} 98 ${b + 8} Q80 ${b + 3} 70 ${b + 3} Q52 ${b + 7} 29 ${b + 12} Q23 ${b + 12} 21 ${b + 6}`, hair, 'opacity=".86"')}`;
  const shadows = sides(
    (
      s,
    ) => `${oval(79, 295, 69, 45, ref("blush"), 0.49)}${oval(33, 267, 44, 22, ref("light"), 0.15)}
 ${oval(26, 250, 17, 62, ref("shadow"), 0.13)}${eye(s)}
 ${repeat(24, (i) => oval(56 + Math.sin(i * 73 + s * 1.46) * 39, 289 + Math.sin(i * 31.03 + s * 55) * 12 + 5 * Math.cos(i * 81), 0.72 + (i % 3) * 0.34, 0.7 + (i % 4) * 0.21, "#723421", 0.18 + (i % 5) * 0.038))}`,
  );
  const features = `${oval(-5, 278, 12, 51, ref("light"), 0.38)}
 ${oval(0, 313, n + 19, 13, ref("shadow"), 0.32)}
 ${path(`M0 246 Q4 291 ${n} 309 L2 317 L-8 313 Q5 298 0 246`, "#80392d", 'opacity=".2"')}
 ${sides(() => line(`M${n} 311 q-5 -3 -10 1`, "#693126", 3, 0.83))}
 ${oval(-3, 301, 9, 5, ref("light"), 0.65)}
 ${oval(0, 380, 50, 13, ref("shadow"), 0.29)}
 ${path(`M-43 ${m} Q-16 344 -7 349 Q0 352 7 349 Q16 344 43 ${m} Q0 390 -43 ${m}`, "#bd655b")}
 ${path(`M-43 ${m} Q-16 343 -7 349 Q0 352 7 349 Q16 343 43 ${m} Q14 362 0 360 Q-14 362 -43 ${m}`, ref("lip"))}
 ${line(`M-43 ${m} Q-14 362 0 360 Q14 362 43 ${m}`, "#66252b", 2)}
 ${line("M-11 367 Q-5 369 5 368", "#ffd8bf", 2, 0.55)}${oval(-12, 395, 37, 20, ref("light"), 0.23)}`;
  const cap = ref("hair"),
    wave = p.preset === "Iris",
    crop = p.preset === "Noel",
    bob = p.preset === "Rei";
  const back = wave
    ? repeat(34, (i) =>
        oval(
          155 * Math.sin(i * 1.91),
          263 - 143 * Math.cos(i * 1.91) + i * 1.3,
          55 + (i % 3) * 5,
          88,
          cap,
        ),
      )
    : crop
      ? repeat(23, (i) =>
          oval(
            131 * Math.sin(i * 1.86),
            181 - 81 * Math.cos(i * 1.86),
            26 + (i % 4) * 4,
            50,
            cap,
          ),
        )
      : bob
        ? path(
            "M-197 419 Q-172 350 -165 211 C-157 6 134 5 158 200 L195 418 Q0 504 -197 419",
            cap,
          )
        : oval(30, 101, 102, 86, cap) +
          oval(34, 82, 99, 60, ref("shine"), 0.55) +
          repeat(14, (i) =>
            line(
              `M-58 ${88 + i * 3} Q${-30 + i * 3} -12 109 ${51 + i * 6}`,
              "#eac19f",
              1.2,
              0.14,
            ),
          );
  const fringe = bob
    ? path(
        "M-148 182 Q-81 42 76 96 Q133 124 145 190 L42 182 L32 141 L29 187 L-85 191 L-89 163 L-94 189Z",
        cap,
      )
    : crop
      ? repeat(14, (i) =>
          oval(
            -122 + i * 18,
            137 + 10 * Math.cos(i * 0.7),
            26,
            26 + (i % 6),
            hair,
          ),
        )
      : path(
          `M-142 244 C-212 89 22 4 68 96 Q181 89 141 247 C106 203 101 141 60 132 C23 179 -113 122 -142 244`,
          cap,
        ) +
        repeat(16, (i) =>
          line(
            `M${-145 + i * 1.5} ${228 - i * 7} C-106 ${132 - i * 3} ${19 - i * 2} ${176 - i * 5} 61 ${123 - i * 1.7}`,
            "#e9be90",
            i % 4 ? 1 : 3,
            0.085,
          ),
        ) +
        path("M60 127 Q16 186 -53 158 Q7 172 60 117", hair);
  const ears = sides(
    () =>
      `${oval(w, 276, 22, 40, skin)}${oval(w + 5, 273, 12, 25, ref("shadow"), 0.64)}${line(`M${w - 3} 289 q16 -21 12 -26`, "#642729", 2, 0.35)}`,
  );
  const earrings = sides(
    () => `${oval(w + 2, 309, 5, 5, ref("gold"))}
 ${crop ? "" : line(`M${w} 309 C${w + 30} 314 ${w + 31} 360 ${w + 8} 360 Q${w - 7} 359 ${w - 2} 319`, ref("gold"), 4.5)}`,
  );
  const neck = `${path("M-66 343 L66 343 Q49 464 113 483 L80 580 H-80 L-113 483 Q-50 461 -66 343", skin)}
 ${path("M-64 369 L62 374 L62 427 Q-4 466 -66 438", "#51232a", 'opacity=".4"')}
 ${oval(-36, 463, 26, 77, ref("light"), 0.26)}`;
  const jacket = `${path("M-346 650 Q-309 535 -236 518 L-80 462 Q0 520 80 462 L236 518 Q309 535 346 650Z", ref("silk"))}
 ${path("M-310 650 Q-288 529 -237 524 L-91 473 L-4 650Z", ref("shine"), 'opacity=".65"')}
 ${path("M-90 451 Q0 492 90 451 L100 490 Q0 553 -100 490Z", shirt)}
 ${line("M-86 465 Q0 507 86 465", "#080b1b", 2, 0.23)}
 ${line("M-105 472 Q-50 559 0 575 Q50 559 105 472", ref("gold"), 2.5)}
 ${oval(0, 579, 8, 11, ref("gold"))}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 560 620" aria-hidden="true">${defs}<g transform="translate(280 0)">${back}${oval(0, 217, 153, 151, cap)}${neck}${ears}
 ${path(face, skin)}<g clip-path="${ref("face")}">${oval(67, 243, 258, 270, ref("skin"), 0.47)}${oval(-51, 203, 184, 223, ref("light"), 0.5)}${shadows}${features}</g>
 ${fringe}${sides(() => line(`M${w + 6} 187 q${wave ? 33 : 7} 40 -4 79`, hair, 3, 0.87))}
 ${earrings}${jacket}</g></svg>`.replace(/\d+\.\d{5,}/g, (v) =>
    Number(v).toFixed(4),
  );
}
