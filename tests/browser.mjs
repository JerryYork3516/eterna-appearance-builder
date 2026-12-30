import { capture } from "./capture.mjs";
import { chromium } from "playwright";
import { strict as assert } from "node:assert";
import { readFile, mkdir } from "node:fs/promises";
import { messages } from "../dist/locales.js";
import { decode } from "../dist/model.js";
import { serve } from "../scripts/serve.mjs";
const live = process.env.EAB_DEMO;
const service = live ? null : await serve();
const url = new URL("portrait.html", live || service.url).href;
let browser;
try {
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const page = await browser.newPage({
    locale: "en-US",
    viewport: { width: 1360, height: 840 },
  });
  page.setDefaultTimeout(7000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push([r.url(), r.status()]);
  });
  await page.goto(url);
  await page.waitForSelector("#art svg");
  await mkdir("artifacts", { recursive: true });
  const shot = async (file) =>
    page.screenshot({ path: "artifacts/" + file + ".png", fullPage: true });
  // Rasterize the actual mounted SVG at native resolution. This avoids including
  // transient overlays and viewport-dependent clipping in the pixel comparison.
  const art = async () =>
    Buffer.from(
      await page.locator("#art svg").evaluate(async (svg) => {
        const image = new Image(560, 620);
        const blob = new Blob([new XMLSerializer().serializeToString(svg)], {
          type: "image/svg+xml",
        });
        const uri = URL.createObjectURL(blob);
        try {
          image.src = uri;
          await image.decode();
          const canvas = document.createElement("canvas");
          canvas.width = 560;
          canvas.height = 620;
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          ctx.drawImage(image, 0, 0, 560, 620);
          const pixels = ctx.getImageData(0, 0, 560, 620).data;
          if (pixels[4 * (280 + 560 * 250) + 3] === 0)
            throw Error("Empty portrait");
          return Array.from(
            new Uint8Array(await crypto.subtle.digest("SHA-256", pixels)),
          );
        } finally {
          URL.revokeObjectURL(uri);
        }
      }),
    );
  await shot("desktop");
  const first = await art();
  const box = await page.locator("#art").boundingBox();
  const x = box.x + box.width * 0.68,
    y = box.y + box.height * 0.49;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 20, y);
  await page.mouse.up();
  assert.notEqual(await page.inputValue("#width"), "0");
  assert.ok(!first.equals(await art()));
  await page.click("#undo");
  assert.ok(first.equals(await art()));
  await page.click("#redo");
  await page.click("#compare");
  assert.ok(first.equals(await art()));
  await page.click("#compare");
  for (let i = 2; i <= 4; i++) {
    await page.click("#presets button:nth-child(" + i + ")");
    await shot("preset" + i);
  }
  await page.click("#skin button:nth-child(4)");
  await page.click("#designer");
  await page.focus("#jaw");
  await page.keyboard.press("ArrowRight");
  await page.click("#creator");
  await page.click("#designer");
  assert.equal(await page.inputValue("#jaw"), "19");
  const save = async () => {
    const event = page.waitForEvent("download");
    await page.click("#save");
    return await readFile(await (await event).path());
  };
  const file = await save();
  const before = decode(file.toString());
  assert.equal(before.preset, "Rei");
  assert.equal(before.skin, 3);
  assert.equal(before.jaw, 19);
  const expected = await art();
  const upload = (buffer) =>
    page.setInputFiles("#file", {
      name: "look.json",
      mimeType: "application/json",
      buffer,
    });
  await upload(Buffer.from("{}"));
  await page.getByText(messages.en.invalid).waitFor();
  assert.ok(expected.equals(await art()));
  assert.deepEqual(
    await save(),
    file,
    "rejected file must preserve every setting",
  );
  await page.click("#reset");
  assert.ok(
    !expected.equals(await art()),
    "the reset must change the portrait",
  );
  await upload(file);
  await page.waitForFunction(
    () => document.querySelector("#jaw").value === "19",
  );
  assert.ok(expected.equals(await art()));
  assert.deepEqual(
    await save(),
    file,
    "restored JSON must match the original file",
  );
  await page.click("#creator");
  const stored = await capture(page, "illustration");
  assert.deepEqual(stored.appearance, JSON.parse(file.toString()));
  for (const [width, height] of [
    [1360, 840],
    [390, 844],
    [320, 690],
  ]) {
    await page.setViewportSize({ width, height });
    for (const locale of Object.keys(messages)) {
      await page.selectOption("#locale", locale);
      await page.click("#designer");
      assert.deepEqual(await capture(page, "illustration"), stored);
      assert.equal(
        await page.getAttribute("html", "dir"),
        locale === "ar" ? "rtl" : "ltr",
      );
      const problems = await page.evaluate(() => {
        const problems = [];
        if (document.documentElement.scrollWidth > innerWidth)
          problems.push("overflow");
        for (const el of document.querySelectorAll(
          "button:not(#presets button),.row, .swatches, header, #modes, #hint, .palette",
        )) {
          if (el.clientWidth && el.scrollWidth > el.clientWidth + 2)
            problems.push(el.id || el.className);
        }
        const a = document.querySelector("#stamp").getBoundingClientRect(),
          b = document.querySelector("#tools").getBoundingClientRect();
        if (a.right > b.left && b.right > a.left) problems.push("collision");
        return problems;
      });
      assert.deepEqual(
        problems,
        [],
        locale + " " + width + " " + problems.join(","),
      );
      await page.click("#creator");
      if (width === 390 && ["ar", "zh-CN", "en"].includes(locale)) {
        await page.evaluate(() => scrollTo(0, 0));
        await shot("phone-" + locale);
      }
    }
  }
  assert.ok(file.equals(await save()));
  await page.reload();
  await page.waitForSelector("#art svg");
  assert.equal(await page.inputValue("#locale"), "ar");
  assert.deepEqual(errors, []);
  console.log(
    "OK · 12 locales × 3 widths, edit, compare, undo, JSON, pixel restoration, RTL",
  );
} finally {
  await browser?.close();
  service?.server.close();
}
