import test from "node:test";
import assert from "node:assert/strict";
import { messages, localeFor, translate } from "../dist/locales.js";
import { presets, historyOf, encode, decode, validate } from "../dist/model.js";
import { portrait } from "../dist/portrait.js";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
const baseline = JSON.parse(readFileSync("tests/portraits.json"));
test("12 locales share all keys, variables and quick starts", () => {
  assert.equal(Object.keys(messages).length, 12);
  const guide = readFileSync("docs/quickstart.md", "utf8");
  const marks = (t) => (t.match(/\{\w+\}/g) || []).sort();
  for (const [lang, set] of Object.entries(messages)) {
    assert.deepEqual(Object.keys(set).sort(), Object.keys(messages.en).sort());
    assert.ok(guide.includes("?lang=" + lang + ")"));
    for (const [k, v] of Object.entries(set)) {
      assert.ok(v.trim().length > 0);
      assert.deepEqual(marks(v), marks(messages.en[k]));
    }
    for (const n of [0, 1, 2, 3, 12, 21, 104]) {
      const s = translate(lang, "changes", { n });
      assert.ok(s.includes(new Intl.NumberFormat(lang).format(n)));
      assert.ok(!s.includes("{"));
    }
  }
  assert.equal(localeFor(["zh-Hant-HK"]), "zh-TW");
  assert.equal(localeFor(["pt-PT"]), "pt-BR");
  assert.equal(localeFor(["it-CH"]), "it");
  assert.equal(localeFor(["xx", "ru-RU"]), "ru");
  assert.equal(localeFor(["not-valid"]), "en");
  assert.equal(translate("ru", "changes", { n: 23 }), "23 изменения");
});
test("version, shape, palette and limits reject malformed saves", () => {
  for (const p of presets) assert.deepEqual(decode(encode(p)), p);
  for (const patch of [
    { preset: "<svg>" },
    { hair: 6 },
    { shirt: -1 },
    { brow: 51 },
    { hair: 1.1 },
    { eyes: "0" },
    { extra: true },
  ])
    assert.throws(() => validate({ ...presets[0], ...patch }));
  for (const data of [
    "{}",
    "bad",
    encode(presets[0]).replace("/1", "/2"),
    " ".repeat(17000) + encode(presets[0]),
  ])
    assert.throws(() => decode(data));
});
test("editor history is isolated, bounded and discards redo on branch", () => {
  const h = historyOf(presets[0]);
  h.push(presets[1]);
  h.move(-1);
  assert.ok(h.canRedo);
  h.push(presets[2]);
  assert.ok(!h.canRedo);
  const v = h.value;
  v.mouth = 41;
  assert.notEqual(h.value.mouth, 41);
  for (let i = 0; i < 120; i++) h.push(presets[i % 4]);
  let count = 0;
  while (h.canUndo) {
    h.move(-1);
    count++;
  }
  assert.equal(count, 79);
});
test("vector geometry regression for each reference illustration", () => {
  for (const p of presets)
    assert.equal(
      createHash("sha256").update(portrait(p)).digest("hex"),
      baseline[p.preset],
      p.preset,
    );
});
