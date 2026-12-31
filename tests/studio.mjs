import { presented } from "./present.mjs";
import { capture } from "./capture.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { serve } from "../scripts/serve.mjs";

const host = process.env.EAB_DEMO ? null : await serve();
const url = new URL(process.env.EAB_DEMO || host.url);
let browser;
try {
  browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--enable-unsafe-swiftshader", "--disable-background-networking"],
  });
  const page = await browser.newPage({
    viewport: { width: 1096, height: 720 },
    locale: "zh-CN",
  });
  page.setDefaultTimeout(25000);
  const errors = [];
  const assets = [];
  page.on("request", (r) => {
    const path = new URL(r.url()).pathname;
    if (path.includes("/actor/") || path.includes("/maps/")) assets.push(path);
  });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push([r.status(), r.url()]);
  });
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 180));
  });
  // Routing disables the browser cache. Keep it in CI to deny external
  // requests. For hosted smoke checks observe the same origin constraint
  // while allowing a normal back-and-forth visit to reuse model packets.
  if (host)
    await page.route("**/*", (route) => {
      const u = route.request().url();
      if (!/^https?:/.test(u) || u.startsWith(url.href))
        return route.continue();
      errors.push("Off-site " + u);
      return route.abort();
    });
  else
    page.on("request", (req) => {
      if (/^https?:/.test(req.url()) && !req.url().startsWith(url.href))
        errors.push("Off-site " + req.url());
    });
  await mkdir("artifacts", { recursive: true });
  const choose = async (id, i) => {
    await page
      .locator("#" + id + " button")
      .nth(i)
      .click();
    await presented(page);
  };
  const read = () => page.evaluate(() => window.eterna.record());
  const param = async (k) => (await read()).parameters[k];
  // Sample the actual WebGL drawing buffer, not labels or a reference screenshot.
  const frame = () =>
    page
      .locator("canvas")
      .first()
      .evaluate(async (el) => {
        await new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(r)),
        );
        const gl = el.getContext("webgl2"),
          w = gl.drawingBufferWidth,
          h = gl.drawingBufferHeight;
        const a = new Uint8Array(w * h * 4);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a);
        if (gl.getError() || !a.some((v) => v > 0)) throw Error("No frame");
        return Array.from(
          new Uint8Array(await crypto.subtle.digest("SHA-256", a)),
        ).join(".");
      });
  await page.goto(new URL("classic.html", url).href, {
    timeout: 90000,
    waitUntil: "domcontentloaded",
  });
  await page.waitForFunction(() => !!window.eterna?.record, undefined, {
    timeout: 90000,
  });
  assert.equal(assets.filter((x) => x.includes("/actor/")).length, 12);
  assert.equal(assets.filter((x) => x.includes("/maps/")).length, 44);
  assert.equal(
    new Set(assets).size,
    assets.length,
    "No duplicate first-load requests",
  );
  const initial = await read();
  assert.equal(initial.schema, "eterna.studio04/Bethany");
  assert.equal(initial.residentId, "bethany");
  assert.equal(Object.keys(initial.parameters).length, 82);
  assert.equal(await page.locator("#tabs button").count(), 8);
  const brand = "Eterna Appearance Builder";
  assert.equal(await page.title(), brand + " · Bethany Morgan");
  assert.equal(
    await page.locator("header .caption").innerText(),
    "Appearance Builder",
  );
  const straight = await frame();
  await page.screenshot({ path: "artifacts/neutral.png" });
  await writeFile(
    "artifacts/neutral.json",
    JSON.stringify({ initial, straight }, null, 2),
  );
  const legacy = JSON.parse(
    await readFile(new URL("./bethany-v0.2.json", import.meta.url), "utf8"),
  );
  assert.deepEqual(initial, legacy);
  await choose("variant", 1);
  assert.notEqual(await frame(), straight);
  await choose("variant", 0);
  await page.click("#points");
  await presented(page);
  const anchor = page.locator("#marks [data-key=nose]");
  const { x, y, width, height } = await anchor.boundingBox();
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(x + width / 2 + 6, y + height / 2 + 8, { steps: 2 });
  await page.mouse.up();
  const changed = await read();
  assert.notDeepEqual(changed, initial);
  assert.notEqual(await frame(), straight);
  await page.click("#undo");
  await presented(page);
  assert.deepEqual(await read(), initial);
  await page.click("#redo");
  await presented(page);
  assert.deepEqual(await read(), changed);
  await page.click("#blink");
  await presented(page);
  assert.equal(await param("blink"), 100);
  await page.click("#blink");
  await presented(page);
  await choose("gaze", 0);
  assert.equal(await param("gazeX"), -55);
  await choose("tabs", 0);
  assert.equal(await page.locator("#focusParts button").count(), 11);
  await page.click("#nextSeed");
  await presented(page);
  await choose("tabs", 1);
  await choose("presets", 2);
  assert.ok((await param("blush")) > 0);
  await choose("tabs", 4);
  await choose("presets", 2);
  assert.equal(await param("hairCurl"), 51);
  await choose("tabs", 2);
  await page.locator(".swatch button").last().click();
  await presented(page);
  assert.notEqual(await param("dye"), initial.parameters.dye);
  await choose("tabs", 5);
  assert.equal(await param("model"), 1);
  const poses = new Set([await frame()]);
  for (const i of [1, 2]) {
    await choose("pose", i);
    poses.add(await frame());
  }
  assert.equal(poses.size, 3);
  for (const i of [1, 2, 3, 0]) {
    await choose("inspect", i);
    assert.equal(await param("inspect"), i);
  }
  await choose("tabs", 6);
  assert.ok((await page.locator("#regions button").count()) >= 9);
  await choose("tabs", 7);
  await page.fill("#cmd", '{"changes":{"muscleArm":23,"bodyFat":-4}}');
  await page.click("#apply");
  await presented(page);
  assert.equal(
    await page.evaluate(() => {
      try {
        window.eterna.record();
        return false;
      } catch {
        return true;
      }
    }),
    true,
  );
  await page.click("#cancel");
  await presented(page);
  assert.equal(await param("muscleArm"), 0);
  await page.click("#apply");
  await presented(page);
  await page.click("#accept");
  assert.equal(await param("muscleArm"), 23);
  await choose("tabs", 3);
  const final = await read();
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.click("#save"),
  ]);
  const saved = await file.path();
  await page.click("#reset");
  await presented(page);
  assert.deepEqual(await read(), initial);
  assert.deepEqual(
    await page.evaluate((v) => window.eterna.restore(v), legacy),
    legacy,
  );
  await page.locator("#file").setInputFiles(saved);
  await page.waitForFunction(() => window.eterna.read().muscleArm === 23);
  assert.deepEqual(await read(), final);
  for (const invalid of [
    { residentId: "other" },
    { parameters: { blink: 101 } },
    { parameters: { bodyFat: 1.1 } },
    { parameters: { dye: ["#abcdef"] } },
    { parameters: { badKey: 3 } },
  ]) {
    assert.equal(
      await page.evaluate(
        (obj) => {
          try {
            window.eterna.restore(obj);
            return false;
          } catch {
            return true;
          }
        },
        { ...final, ...invalid },
      ),
      true,
    );
    assert.deepEqual(await read(), final);
  }
  const stored = await capture(page, "bethany");
  assert.deepEqual(stored.appearance, final);
  await page.click("#language");
  assert.equal(await page.locator("#points").innerText(), "Show points");
  assert.deepEqual(await read(), final);
  await page.click("#language");
  assert.equal(await page.locator("#points").innerText(), "显示调节点");
  assert.deepEqual(await read(), final);
  assert.deepEqual(await capture(page, "bethany"), stored);
  await page.click("#shotNow");
  await page.waitForSelector("dialog[open] #package04");
  await page.click("#closeHD");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(
    () => document.querySelector("canvas").clientWidth === 390,
  );
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.screenshot({ path: "artifacts/studio-mobile.png" });
  await page.setViewportSize({ width: 1176, height: 770 });
  await page.click('header a[href="gallery.html"]');
  await page.waitForSelector('main[aria-busy="false"] #nav button');
  assert.ok((await page.title()).startsWith(brand));
  assert.doesNotMatch(await page.locator("#group").innerText(), /studio\s*04/i);
  assert.equal(await page.locator("#compare").isEnabled(), true);
  await page.click("#compare");
  assert.equal(await page.locator("#nav button").count(), 19);
  await page.waitForFunction(() =>
    [...document.querySelectorAll(".status")].every((e) =>
      e.textContent.includes("512"),
    ),
  );
  for (let i = 0; i < 19; i++) {
    await choose("nav", i);
    await page.waitForFunction(() =>
      document.querySelector(".status").textContent.includes("512"),
    );
    assert.equal(await page.locator("#channels a[download]").count(), 3);
  }
  await choose("mode", 2);
  await choose("setup", 1);
  await page.click("#home");
  assert.equal(await page.locator("#error").textContent(), "");
  await choose("nav", 0);
  await page.click("#builder");
  await page.waitForFunction(() => !!window.eterna?.record, undefined, {
    timeout: 90000,
  });
  assert.deepEqual(await read(), final);
  assert.deepEqual(errors, []);
  console.log(
    "Eterna Appearance Builder · 8 panels, WebGL, face drag, undo/redo, gaze, blink, 3 poses, 4 inspection modes, save/reload, validation and 19 regions passed.",
  );
} finally {
  await browser?.close();
  host?.server.close();
}
