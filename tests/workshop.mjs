import { presented } from "./present.mjs";
import assert from "node:assert/strict";
import { readFile, mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { serve } from "../scripts/serve.mjs";

const host = process.env.EAB_DEMO ? null : await serve();
const url = new URL(process.env.EAB_DEMO || host.url);
let browser;
try {
  await mkdir("artifacts", { recursive: true });
  browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader", "--disable-background-networking"],
  });
  const page = await browser.newPage({
    viewport: { width: 1250, height: 770 },
    locale: "zh-CN",
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 250));
  });
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  await page.route("**/*", (r) => {
    const target = new URL(r.request().url());
    if (!/^https?:/.test(target.protocol) || target.origin === url.origin)
      return r.continue();
    errors.push(target.origin);
    return r.abort();
  });
  await page.goto(url.href, { waitUntil: "domcontentloaded", timeout: 90000 });
  const ready = () =>
    page.waitForFunction(
      () =>
        window.eterna?.coverage ||
        document.querySelector("#status").innerText.startsWith("Mira · "),
      null,
      { timeout: 90000 },
    );
  await ready();
  assert.deepEqual(errors, []);
  const sample = () =>
    page.evaluate(() => ({
      record: window.eterna.record(),
      cam: window.eterna.inspect().cam,
      coverage: window.eterna.coverage(),
      idle: window.eterna.motion().frames,
    }));
  const before = await sample();
  await assert.rejects(
    page.evaluate(
      (d) => window.eterna.restore({ ...d, residentId: "unrelated" }),
      before.record,
    ),
    /档案与居民不匹配/,
  );
  assert.deepEqual((await sample()).record, before.record);
  function covered(coverage) {
    assert.equal(coverage.dressed, true);
    assert.deepEqual(coverage.idleUnsupported, []);
    assert.equal(coverage.profile, "mira");
    for (const id of [
      "neck",
      "torso",
      "upper_arm",
      "elbow_knee",
      "forearm",
      "palm",
      "hand_back",
      "thigh",
      "shin",
      "foot_top",
      "sole",
    ])
      assert.ok(coverage.parts[id] > 0, id);
  }
  covered(before.coverage);
  assert.equal(Object.keys(before.record.parameters).length, 82);
  assert.equal(before.record.extras.previewPose, "relaxed");
  await page.waitForFunction(
    (n) => window.eterna.motion().frames > n,
    before.idle,
  );
  await presented(page);
  await page.click("#play");
  await presented(page);
  assert.equal(
    await page.evaluate(() => window.eterna.motion().playing),
    false,
  );
  const snap = async (k) =>
    page.screenshot({ path: "artifacts/work-" + k + ".png" });
  await snap("portrait");
  await page.mouse.move(370, 330);
  await page.mouse.down();
  await page.mouse.move(476, 348, { steps: 4 });
  await page.mouse.up();
  const turned = await sample();
  assert.notEqual(turned.cam.ry, before.cam.ry);
  await page.mouse.wheel(0, -200);
  await page.waitForFunction(
    (span) => window.eterna.inspect().cam.span !== span,
    turned.cam.span,
  );
  assert.deepEqual((await sample()).record, before.record);
  await presented(page);
  await page.click("#all");
  const settle = async () => {
    await page.waitForFunction(() => window.eterna.inspect().tab === "姿势");
    await page.waitForTimeout(750);
    await presented(page);
  };
  await settle();
  await snap("standing");
  const poses = new Set();
  for (const [label, value] of [
    ["原站姿", 0],
    ["屈肘", 2],
    ["放松站立", "relaxed"],
    ["坐姿", "seated"],
  ]) {
    await page
      .locator("#panel .grid button")
      .filter({ hasText: label })
      .first()
      .click();
    await settle();
    poses.add(
      await page.evaluate(() => document.querySelector("#model").toDataURL()),
    );
    const curr = await sample();
    covered(curr.coverage);
    assert.equal(
      typeof value === "number"
        ? curr.record.parameters.pose
        : curr.record.extras.previewPose,
      value,
    );
    if (value === 0) await snap("original");
  }
  assert.equal(poses.size, 4);
  await snap("seated");
  const saved = (await sample()).record;
  await page.click("#mode");
  assert.deepEqual((await sample()).record, saved);
  const plain = await page.evaluate((d) => window.eterna.restore(d), {
    schema: saved.schema,
    residentId: "mira",
    parameters: saved.parameters,
  });
  assert.deepEqual(plain.parameters, saved.parameters);
  assert.deepEqual(
    await page.evaluate((d) => window.eterna.restore(d), saved),
    saved,
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(600);
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await snap("mobile");
  if (host) {
    // Exercise the double-clickable file with HTTP disabled. Use only the
    // public fixture maps, never a developer's skin set.
    await page.context().setOffline(true);
    const sent = [];
    page.on("request", (r) => {
      if (/^https?:/.test(r.url())) sent.push(r.url());
    });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(new URL("../dist/Mira.html", import.meta.url).href, {
      waitUntil: "domcontentloaded",
      timeout: 90000,
    });
    await ready();
    const standAlone = await sample();
    assert.deepEqual(standAlone.record, before.record);
    covered(standAlone.coverage);
    assert.deepEqual(
      await page.evaluate((d) => window.eterna.restore(d), saved),
      saved,
    );
    await page.click("#showLibrary");
    const maps = await Promise.all(
      [
        "FaceBareP1",
        "FaceBareRough",
        "FaceNormal",
        "BodyColorP1",
        "BodyRough",
        "BodyNormal",
      ].map(async (name, i) => ({
        name: name + ".webp",
        mimeType: "image/webp",
        buffer: await readFile("dist/maps/neck-" + (i % 3) + ".webp"),
      })),
    );
    await page.setInputFiles("#maps", maps.slice(1));
    await page.waitForFunction(() =>
      document.querySelector("#skinStatus").textContent.includes("六张"),
    );
    assert.ok(await page.isHidden("#localBadge"));
    await page.setInputFiles("#maps", maps);
    await page.waitForSelector("#localBadge");
    await presented(page);
    await page.click("#showLibrary");
    await page.click("#resetSkin");
    await page.waitForSelector("#localBadge", { state: "hidden" });
    await presented(page);
    assert.deepEqual((await sample()).record, saved);
    assert.deepEqual(sent, []);
  }
  assert.deepEqual(errors, []);
  console.log(
    "Workshop: WebGL, 11 body regions, idle, navigation, clothing, four poses and archive round trip OK",
  );
} finally {
  await browser?.close();
  host?.server.close();
}
