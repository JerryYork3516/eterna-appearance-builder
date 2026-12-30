export const keys = ["width", "eyes", "mouth", "brow", "nose", "jaw"] as const;
export type Control = (typeof keys)[number];
export const palettes = {
  skin: ["#f8cfaa", "#ebad83", "#c78159", "#a45a3f", "#74432f", "#4b3028"],
  hair: ["#211921", "#4a2a21", "#963f23", "#d69a57", "#ad9ea5", "#233e52"],
  iris: ["#301c1a", "#774020", "#98651e", "#3b695c", "#386384", "#68658b"],
  shirt: ["#163f38", "#26304a", "#964531", "#f2eadc", "#b7abcb", "#553353"],
};
export type Swatch = keyof typeof palettes;
export type Look = { preset: string } & Record<Control | Swatch, number>;
export const presets: Look[] = [
  {
    preset: "Mira",
    skin: 2,
    hair: 0,
    iris: 1,
    shirt: 0,
    width: 0,
    eyes: 12,
    mouth: 14,
    brow: 12,
    nose: 5,
    jaw: 0,
  },
  {
    preset: "Noel",
    skin: 4,
    hair: 1,
    iris: 0,
    shirt: 3,
    width: 24,
    eyes: -12,
    mouth: 26,
    brow: -18,
    nose: 30,
    jaw: 31,
  },
  {
    preset: "Iris",
    skin: 0,
    hair: 2,
    iris: 3,
    shirt: 1,
    width: -16,
    eyes: 28,
    mouth: 8,
    brow: 18,
    nose: -20,
    jaw: -15,
  },
  {
    preset: "Rei",
    skin: 1,
    hair: 5,
    iris: 2,
    shirt: 2,
    width: 8,
    eyes: -22,
    mouth: 2,
    brow: 2,
    nose: -12,
    jaw: 18,
  },
];
export const fields = Object.keys(presets[0]) as (keyof Look)[];
export function validate(input: unknown): Look {
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw Error("Expected appearance");
  const v = input as Look;
  if (
    Object.keys(v).length !== fields.length ||
    !fields.every((k) => Object.hasOwn(v, k)) ||
    !presets.some((p) => p.preset === v.preset)
  )
    throw Error("Invalid fields");
  for (const k of keys)
    if (!Number.isInteger(v[k]) || v[k] < -50 || v[k] > 50) throw Error(k);
  for (const k of Object.keys(palettes) as Swatch[])
    if (!Number.isInteger(v[k]) || v[k] < 0 || v[k] >= palettes[k].length)
      throw Error(k);
  return { ...v };
}
export const schema = "eterna.appearance/1";
export const encode = (look: Look) =>
  JSON.stringify({ schema, appearance: validate(look) }, null, 2);
export function decode(data: string): Look {
  if (data.length > 16384) throw Error("File too large");
  const v = JSON.parse(data);
  if (v?.schema !== schema || Object.keys(v).length !== 2)
    throw Error("Unsupported version");
  return validate(v.appearance);
}
// A host keeps project identity, permissions and revision metadata outside this slice.
export function historyOf(first: Look) {
  let entries = [validate(first)],
    cursor = 0;
  return {
    get value() {
      return { ...entries[cursor] };
    },
    get canUndo() {
      return cursor > 0;
    },
    get canRedo() {
      return cursor < entries.length - 1;
    },
    push(next: Look) {
      const v = validate(next);
      if (fields.every((k) => v[k] === entries[cursor][k])) return;
      entries = entries.slice(0, cursor + 1);
      entries.push(v);
      if (entries.length > 80) entries.shift();
      cursor = entries.length - 1;
    },
    move(delta: 1 | -1) {
      cursor = Math.min(entries.length - 1, Math.max(0, cursor + delta));
      return this.value;
    },
  };
}
