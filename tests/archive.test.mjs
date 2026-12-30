import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  rmSync,
  readFileSync,
  writeFileSync,
  readdirSync,
  renameSync,
  unlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fixture } from "../resident/fixture.mjs";
import { Library, verify, hash, canonical } from "../resident/archive.mjs";
import { tier, recipe, pin } from "../dist/resident.js";

function setup(t, n = 16) {
  const root = mkdtempSync(join(tmpdir(), "pip-"));
  t.after(() => rmSync(root, { force: true, recursive: true }));
  const lib = new Library(join(root, "store"));
  const r = fixture(lib, n);
  return { root, lib, r, p: r.layers[0].source };
}
const replace = (name, bytes) => {
  unlinkSync(name);
  writeFileSync(name, bytes);
};
test("device, distance, region and explicit caps never upscale", () => {
  assert.equal(tier(8192, { device: "mobile" }), 1024);
  assert.equal(tier(8192, { device: "mobile", part: "eyes" }), 2048);
  assert.equal(tier(8192, { part: "eyes" }), 4096);
  assert.equal(tier(8192, { distance: "far", part: "eyes" }), 1024);
  assert.equal(tier(4096, { quality: "16K" }), 4096);
  assert.equal(tier(8192, { quality: "original", device: "mobile" }), 8192);
  assert.throws(() => tier(16, { quality: "5K" }));
  assert.throws(() => tier(0));
});
test("1K and 4K sessions produce identical recipes, exact bytes and decoded data after eviction", (t) => {
  const { root, lib, r, p } = setup(t, 4096);
  const original = lib.read(p);
  const low = lib.preview(p, { device: "mobile" });
  assert.equal(low.size, 1024);
  assert.equal(low.bytes.length, 1024 * 1024 * 2);
  assert.throws(
    () => lib.register(original.manifest, low.bytes),
    /original bytes/,
  );
  const folder = join(lib.root, "cache");
  const cache = join(folder, readdirSync(folder)[0]);
  // A warm preview can still display offline. No export can.
  renameSync(lib.blob(p), root + "/held");
  assert.deepEqual(lib.preview(p, { quality: "1K" }), low);
  assert.throws(() => lib.export(r, root + "/missing"), /missing master/);
  renameSync(root + "/held", lib.blob(p));
  replace(cache, Buffer.from("truncated"));
  assert.deepEqual(lib.preview(p, { quality: "1K" }), low);
  const mid = lib.preview(p, { quality: "2K" });
  assert.equal(mid.size, 2048);
  const raw = original.data;
  for (const [x, y] of [
    [0, 0],
    [444, 215],
    [2047, 2047],
  ]) {
    const a = (2 * y * 4096 + 2 * x) * 2;
    assert.equal(
      mid.bytes.readUInt16LE((y * 2048 + x) * 2),
      Math.round(
        [0, 2, 8192, 8194].reduce((s, k) => s + raw.readUInt16LE(a + k), 0) / 4,
      ),
    );
  }
  const bundle = (name) => {
    const saved = lib.save(r),
      restored = lib.reload(saved);
    assert.deepEqual(restored, r);
    const proof = lib.export(restored, root + "/" + name);
    assert.equal(proof.files, 6);
    assert.deepEqual(verify(root + "/" + name, proof.manifestHash), proof);
    return proof;
  };
  const a = bundle("mobile");
  lib.clear();
  const high = lib.preview(p, { quality: "4K" });
  assert.equal(high.size, 4096);
  assert.equal(hash(high.bytes), p.sha256);
  assert.deepEqual(a, bundle("desktop"));
  for (const name of readdirSync(root + "/desktop")) {
    const bytes = readFileSync(join(root, "desktop", name));
    assert.ok(bytes.equals(readFileSync(join(root, "mobile", name))));
    if (name.startsWith("face@"))
      assert.deepEqual(
        JSON.parse(bytes),
        JSON.parse(lib.read(r.geometry).data),
      );
  }
  assert.equal(hash(lib.preview(p, { quality: "1K" }).bytes), hash(low.bytes));
  const bad = root + "/mobile/height@1.0.0.bin";
  replace(bad, Buffer.alloc(raw.length));
  assert.throws(() => verify(root + "/mobile", a.manifestHash), /hash/);
  assert.throws(
    () => verify(root + "/desktop", "0".repeat(64)),
    /package hash/,
  );
});
test("immutable versions, explicit migration, rollback and generator requirements", (t) => {
  const { lib, r, p } = setup(t);
  const saved = lib.save(r);
  const { manifest, data } = lib.read(p);
  const bytes = Buffer.from(data);
  bytes[2] ^= 1;
  assert.throws(() => lib.register(manifest, bytes), /immutable/);
  const next = lib.register({ ...manifest, version: "1.1.0" }, bytes);
  assert.notEqual(next.sha256, p.sha256);
  assert.deepEqual(lib.reload(saved), r);
  const upgrade = structuredClone(r);
  upgrade.layers[0].source = next;
  assert.throws(() => lib.save(upgrade), /immutable/);
  assert.throws(() => lib.migrate(saved, upgrade), /higher revision/);
  upgrade.revision++;
  const saved2 = lib.migrate(saved, upgrade);
  assert.deepEqual(lib.reload(saved2), upgrade);
  assert.deepEqual(lib.reload(saved), r);
  assert.throws(
    () => lib.reload({ ...saved, sha256: saved2.sha256 }),
    /recipe hash/,
  );
  for (const change of [{ deterministic: false }, { irreversible: true }]) {
    const request = { ...r, generator: { ...r.generator, ...change } };
    assert.throws(() => recipe(request, r.appearance), /bake required/);
    assert.throws(
      () => lib.save({ ...request, baked: [{ ...p, version: "2.0.0" }] }),
      /missing master/,
    );
  }
  assert.throws(
    () => recipe(r, { ...r.appearance, residentId: "elsewhere" }),
    /identity/,
  );
  assert.throws(
    () => lib.save({ ...r, schema: "eterna.resident/2" }),
    /migration/,
  );
  assert.throws(() => pin({ ...p, id: "../escape" }));
  assert.throws(() => canonical({ n: Infinity }));
});
test("no partial package, substitution, version drift or silent format fallback", (t) => {
  const { root, lib, r, p } = setup(t);
  for (const ext of ["glb", "fbx", "blend", "preview"])
    assert.throws(
      () => lib.export(r, root + "/out", ext),
      /Unsupported lossless target/,
    );
  assert.throws(() => lib.export(r, lib.root + "/cache/out"), /outside/);
  const cloned = structuredClone(r);
  cloned.layers[0].source.manifestHash = "0".repeat(64);
  assert.throws(() => lib.export(cloned, root + "/out"), /manifest hash/);
  const metadata = lib.revision(p);
  replace(
    metadata,
    JSON.stringify({ ...JSON.parse(readFileSync(metadata)), version: "1.0.1" }),
  );
  assert.throws(() => lib.export(r, root + "/out"), /version drift/);
  const rig = lib.read(r.geometry).manifest.dependencies[0];
  unlinkSync(lib.blob(rig));
  unlinkSync(lib.blob(r.overrides[0]));
  assert.throws(
    () => lib.export(r, root + "/out"),
    /rig@.*missing master.*pip-tint@.*missing master/,
  );
  assert.deepEqual(readdirSync(root), ["store"]);
});

test("require a real lossless bake, track it and reject a substituted channel", (t) => {
  const { root, lib, r, p } = setup(t);
  const gen = { ...r.generator, deterministic: false };
  assert.throws(
    () => lib.save({ ...r, generator: gen, baked: [p] }),
    /raw lossless bake/,
  );
  const meta = lib.read(p).manifest;
  const result = lib.register(
    { ...meta, id: "outcome", format: "f32le", channel: "bake", bits: 32 },
    Buffer.alloc(meta.size * meta.size * 4),
  );
  const fixed = { ...r, generator: gen, baked: [result] };
  assert.equal(
    lib.export(lib.reload(lib.save(fixed)), root + "/full").files,
    7,
  );
  const mixed = structuredClone(fixed);
  mixed.layers[0].mask = p;
  assert.throws(() => lib.save(mixed), /expected mask/);
  writeFileSync(root + "/full/untracked", "untracked");
  const proof = hash(readFileSync(root + "/full/manifest.json"));
  assert.throws(() => verify(root + "/full", proof), /extra/);
});
