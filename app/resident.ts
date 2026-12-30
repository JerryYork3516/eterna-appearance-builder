// A recipe identifies source revisions. No preview, path, UI mode or device belongs here.
export type Pin = {
  id: string;
  version: string;
  sha256: string;
  manifestHash: string;
};
export type Settings = {
  device?: "mobile" | "desktop";
  distance?: "near" | "far";
  part?: "eyes" | "skin" | "body";
  quality?: "auto" | "1K" | "2K" | "4K" | "8K" | "16K" | "original";
};
export function tier(
  size: number,
  {
    device = "desktop",
    distance = "near",
    part = "skin",
    quality = "auto",
  }: Settings = {},
) {
  if (!Number.isSafeInteger(size) || size <= 0)
    throw Error("invalid native resolution");
  const auto =
    distance === "far"
      ? 1024
      : device === "mobile"
        ? part === "eyes"
          ? 2048
          : 1024
        : part === "eyes"
          ? 4096
          : 2048;
  const cap =
    quality === "original"
      ? size
      : quality === "auto"
        ? auto
        : { "1K": 1024, "2K": 2048, "4K": 4096, "8K": 8192, "16K": 16384 }[
            quality
          ];
  if (!Number.isSafeInteger(cap) || !cap)
    throw Error("invalid preview quality");
  let n = size;
  while (n > cap) n = Math.floor(n / 2);
  return n;
}
export const identifier = (id: unknown): id is string =>
  typeof id === "string" &&
  /^[a-z0-9][a-z0-9_-]{0,62}$/.test(id) &&
  ![
    "constructor",
    "prototype",
    "con",
    "prn",
    "aux",
    "nul",
    "com1",
    "lpt1",
  ].includes(id);
export function pin(input: Pin) {
  if (
    !input ||
    !identifier(input.id) ||
    typeof input.version !== "string" ||
    !/^\d{1,8}\.\d{1,8}\.\d{1,8}$/.test(input.version) ||
    ![input.sha256, input.manifestHash].every(
      (v) => typeof v === "string" && /^[0-9a-f]{64}$/.test(v),
    )
  )
    throw Error("invalid asset pin");
  return {
    id: input.id,
    version: input.version,
    sha256: input.sha256,
    manifestHash: input.manifestHash,
  };
}
type Layer = { channel: string; source: Pin; mask: Pin; opacity: number };
export type Binding = {
  residentId: string;
  revision: number;
  geometry: Pin;
  layers: Layer[];
  overrides: Pin[];
  corrections: Record<string, number>;
  seed: number;
  generator: {
    id: string;
    version: string;
    deterministic: boolean;
    irreversible?: boolean;
  };
  baked: Pin[];
};
export function recipe(source: Binding, snapshot: unknown) {
  const {
    residentId,
    revision,
    seed,
    generator,
    geometry,
    layers,
    corrections,
    overrides,
    baked,
  } = source;
  if (
    !identifier(residentId) ||
    !Number.isSafeInteger(revision) ||
    revision < 1 ||
    !Number.isInteger(seed) ||
    seed < 0 ||
    seed > 4294967295
  )
    throw Error("invalid identity, revision or seed");
  if (
    !identifier(generator.id) ||
    typeof generator.version !== "string" ||
    !/^\d+\.\d+\.\d+$/.test(generator.version) ||
    typeof generator.deterministic !== "boolean" ||
    (generator.irreversible !== undefined &&
      typeof generator.irreversible !== "boolean")
  )
    throw Error("invalid generator");
  if (
    !Array.isArray(baked) ||
    ((!generator.deterministic || generator.irreversible) && !baked.length)
  )
    throw Error("lossless bake required");
  if (
    !layers.length ||
    !corrections ||
    Array.isArray(corrections) ||
    typeof corrections !== "object" ||
    Object.entries(corrections).some(
      ([id, n]) => !identifier(id) || !Number.isFinite(n),
    )
  )
    throw Error("invalid layers or corrections");
  if (
    !snapshot ||
    typeof snapshot !== "object" ||
    Array.isArray(snapshot) ||
    !("schema" in snapshot) ||
    typeof snapshot.schema !== "string"
  )
    throw Error("expected a versioned appearance");
  if ("residentId" in snapshot && snapshot.residentId !== residentId)
    throw Error("resident identity mismatch");
  const records = layers.map(({ channel, source, mask, opacity }) => {
    if (
      !identifier(channel) ||
      !Number.isFinite(opacity) ||
      opacity < 0 ||
      opacity > 1
    )
      throw Error("invalid channel or opacity");
    return { channel, source: pin(source), mask: pin(mask), opacity };
  });
  // Copy only selected fields. External references cannot alter an earlier edit.
  return structuredClone({
    schema: "eterna.resident/1",
    residentId,
    revision,
    geometry: pin(geometry),
    layers: records,
    overrides: overrides.map(pin),
    corrections,
    seed,
    generator: {
      id: generator.id,
      version: generator.version,
      deterministic: generator.deterministic,
      irreversible: generator.irreversible ?? false,
    },
    baked: baked.map(pin),
    appearance: snapshot,
  });
}
