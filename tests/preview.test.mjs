import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";

test("web build pins each preview exactly once and matches source bytes", async () => {
  const index = JSON.parse(
    await readFile("dist/preview-manifest.json", "utf8"),
  );
  const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
  assert.equal(index.schema, "eterna.web-preview/1");
  assert.equal(
    index.version,
    JSON.parse(await readFile("package.json", "utf8")).version,
  );
  assert.equal(index.contentSha256, hash(JSON.stringify(index.files)));
  const paths = index.files.map((f) => f.path);
  for (const dir of ["studio", "dist"]) {
    const disk = [];
    for (const section of ["actor", "maps"]) {
      for (const name of (await readdir(dir + "/" + section)).sort())
        disk.push(section + "/" + name);
    }
    assert.deepEqual(paths, disk);
    for (const { path, bytes, sha256 } of index.files) {
      assert.match(path, /^(actor\/[\w-]+\.json|maps\/[\w-]+\.webp)$/);
      const data = await readFile(dir + "/" + path);
      assert.equal(data.length, bytes, path);
      assert.equal(hash(data), sha256, path);
    }
  }
});
