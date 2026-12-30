// Optional offline smoke check. Only run on the fixture you just generated.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import { verify } from "./archive.mjs";

const [folder, digest] = process.argv.slice(2);
if (!folder || !digest)
  throw Error("Expected fresh Pip run folder and trusted manifest SHA-256");
function restore(level) {
  const src = join(folder, level),
    out = join(folder, "build-" + level);
  const proof = verify(src, digest);
  const run = spawnSync(
    process.env.BLENDER || "blender",
    [
      "--background",
      "--factory-startup",
      "--disable-autoexec",
      "-t",
      "4",
      "--python-exit-code",
      "1",
      "--python",
      "resident/blender.py",
      "--",
      src,
      digest,
      out,
    ],
    { stdio: "inherit" },
  );
  if (run.error) throw run.error;
  if (run.status !== 0)
    throw Error("Blender reconstruction failed for " + level);
  const { pixels, ...reconstruction } = JSON.parse(
    readFileSync(join(out, "data.json")),
  );
  assert.equal(reconstruction.manifestHash, digest);
  assert.equal(new Set(Object.values(pixels)).size, 3);
  return { proof, reconstruction, pixels };
}
const a = restore("low"),
  b = restore("high");
assert.deepEqual(a.proof, b.proof, "Package mismatch");
console.log("1. Same manifest, recipe and source bytes");
assert.deepEqual(a.reconstruction, b.reconstruction, "Reconstruction mismatch");
console.log("2. Same decoded Blender data and deformed vertices");
assert.deepEqual(
  a.pixels,
  b.pixels,
  "Rendered pixel difference. Inspect the frames separately.",
);
console.log("3. Same decoded pixels for the three poses in this Blender run");
