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

test("default workshop and portable file share one preview set and shell", async () => {
  const [html, alias, page, manifest] = await Promise.all(
    ["index.html", "workshop.html", "Mira.html", "preview-manifest.json"].map(
      (name) => readFile("dist/" + name, "utf8"),
    ),
  );
  assert.equal(html, alias);
  assert.ok(html.includes("data-workshop"));
  assert.ok(page.includes("data-workshop"));
  const start = '<script type="application/json" id="workshop-files">';
  const i = page.indexOf(start);
  assert.ok(i >= 0);
  const data = JSON.parse(
    page.slice(i + start.length, page.indexOf("</script>", i)),
  );
  const { files } = JSON.parse(manifest);
  assert.equal(Object.keys(data).length, files.length);
  for (const { path, sha256 } of files) {
    const value = data["./" + path];
    const bytes = path.startsWith("actor/")
      ? Buffer.from(value)
      : Buffer.from(value.split(",")[1], "base64");
    assert.equal(
      createHash("sha256").update(bytes).digest("hex"),
      sha256,
      path,
    );
  }
  assert.ok(page.includes('<script type="importmap">'));
  assert.ok(!page.includes('<script type="module" src='));
});

test("only the procedural public profile ships, without portrait cards or other portable archives", async () => {
  const allowed = [
    "Mira.html",
    "classic.html",
    "gallery.html",
    "index.html",
    "portrait.html",
    "workshop.html",
  ];
  assert.deepEqual(
    (await readdir("dist")).filter((x) => x.endsWith(".html")).sort(),
    allowed,
  );
  for (const dir of ["studio", "dist"]) {
    assert.deepEqual(await readdir(dir + "/actor"), ["mira.json"]);
    const actor = JSON.parse(await readFile(dir + "/actor/mira.json", "utf8"));
    assert.equal(actor.id, "mira");
    assert.equal(actor.profile, "atelier-1");
    assert.deepEqual(Object.keys(actor).sort(), [
      "hair",
      "id",
      "iris",
      "profile",
      "shirt",
      "skin",
    ]);
    assert.ok(
      (await readdir(dir + "/maps")).every((name) => !name.startsWith("card-")),
    );
  }
});
