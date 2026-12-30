import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { deepStrictEqual, strictEqual } from "node:assert";
import { Library, hash, verify } from "./archive.mjs";
import { fixture } from "./fixture.mjs";
if (process.argv[2] === "verify") {
  console.log(verify(process.argv[3], process.argv[4]));
} else {
  mkdirSync("artifacts", { recursive: true });
  const run = mkdtempSync("artifacts/pip-");
  const lib = new Library(run + "/library"),
    r = fixture(lib);
  const take = (level, options) => {
    const tile = lib.preview(r.layers[0].source, options);
    const saved = lib.save(r);
    const restored = lib.reload(saved);
    deepStrictEqual(restored, r);
    const proof = lib.export(restored, run + "/" + level);
    strictEqual(proof.recipeHash, saved.sha256);
    return { preview: { size: tile.size, hash: hash(tile.bytes) }, proof };
  };
  const low = take("low", { device: "mobile" });
  lib.clear();
  const high = take("high", { quality: "4K" });
  deepStrictEqual(high.proof, low.proof);
  const evidence = { low, high };
  writeFileSync(run + "/evidence.json", JSON.stringify(evidence, null, 2));
  console.log(run, evidence);
}
