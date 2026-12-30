// Local-only source store. Neither the web demo nor the preview cache is an authority.
import { createHash, randomUUID } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
  renameSync,
  rmSync,
  lstatSync,
  linkSync,
  unlinkSync,
} from "node:fs";
import { join, dirname, resolve } from "node:path";
import { pin, recipe, tier, identifier } from "../dist/resident.js";
export const hash = (data) => createHash("sha256").update(data).digest("hex");
export function canonical(v) {
  if (Array.isArray(v)) return "[" + Array.from(v, canonical).join(",") + "]";
  if (v !== null && typeof v === "object") {
    if (Object.getPrototypeOf(v) !== Object.prototype)
      throw Error("non-JSON object");
    return (
      "{" +
      Object.keys(v)
        .sort()
        .map((k) => JSON.stringify(k) + ":" + canonical(v[k]))
        .join(",") +
      "}"
    );
  }
  if (
    (!["number", "string", "boolean"].includes(typeof v) && v !== null) ||
    (typeof v === "number" && !Number.isFinite(v))
  )
    throw Error("unsupported JSON value");
  return JSON.stringify(v);
}
const json = (v) => Buffer.from(canonical(v) + "\n");
const eq = (a, b) => canonical(a) === canonical(b);
const sourcePath = (p) => pin(p).id + "@" + p.version;
const previews = new WeakSet();
const zero = "0".repeat(64);
const dir = (p) => mkdirSync(p, { recursive: true });
function file(path) {
  if (!lstatSync(path).isFile()) throw Error("regular file required");
  return readFileSync(path);
}
function write(p, data) {
  dir(dirname(p));
  writeFileSync(p, data, { flag: "wx", mode: 0o444 });
}
function publish(p, data) {
  // The hard link is an atomic, exclusive publish of a complete immutable file.
  const tmp = p + "." + randomUUID();
  write(tmp, data);
  try {
    linkSync(tmp, p);
  } catch (e) {
    if (e.code !== "EEXIST" || !file(p).equals(data))
      throw Error("immutable revision already exists");
  } finally {
    unlinkSync(tmp);
  }
}
function meta(spec, bytes) {
  const {
    id,
    version,
    format,
    channel,
    bits,
    colorSpace,
    topology,
    size = 0,
    dependencies = [],
  } = spec;
  const digest = hash(bytes);
  pin({ id, version, sha256: digest, manifestHash: zero });
  if (
    ![channel, format, colorSpace, topology].every(identifier) ||
    !Number.isSafeInteger(bits) ||
    bits < 1 ||
    !Number.isSafeInteger(size) ||
    size < 0 ||
    bytes.length === 0
  )
    throw Error("invalid master metadata");
  if (
    format === "r16le" &&
    (bits !== 16 ||
      size < 1 ||
      !Number.isInteger(Math.log2(size)) ||
      bytes.length !== size * size * 2)
  )
    throw Error("invalid 16-bit sample grid");
  if (
    format === "f32le" &&
    (bits !== 32 ||
      bytes.length % 4 !== 0 ||
      size < 1 ||
      bytes.length !== size * size * 4)
  )
    throw Error("invalid float32 grid");
  return {
    schema: "eterna.master/1",
    id,
    version,
    sha256: digest,
    bytes: bytes.length,
    format,
    channel,
    bits,
    colorSpace,
    topology,
    size,
    dependencies: dependencies.map(pin),
  };
}
export function validateRecipe(r) {
  if (r?.schema !== "eterna.resident/1" || !eq(r, recipe(r, r.appearance)))
    throw Error("invalid recipe or explicit migration required");
  const graph = [
    r.geometry,
    ...r.layers.flatMap((m) => [m.source, m.mask]),
    ...r.overrides,
    ...r.baked,
  ];

  return graph;
}
function checked(data, manifest, p) {
  const label = sourcePath(p);
  if (manifest.id !== p.id || manifest.version !== p.version)
    throw Error(label + " version drift");
  if (!eq(manifest, meta(manifest, data)) || hash(data) !== p.sha256)
    throw Error(label + " source hash or data mismatch");
  if (hash(json(manifest)) !== p.manifestHash)
    throw Error(label + " manifest hash mismatch");
  return { data, manifest };
}
function walk(record, read) {
  const entries = new Map(),
    visiting = new Set(),
    errors = [];
  const visit = (p) => {
    const k = sourcePath(p);
    if (visiting.has(k)) {
      errors.push(k + " cyclic dependency");
      return;
    }
    if (entries.has(k)) {
      if (!eq(entries.get(k).pin, p)) errors.push(k + " conflicting pins");
      return;
    }
    try {
      const { data, manifest } = read(p);
      visiting.add(k);
      for (const d of manifest.dependencies) visit(d);
      visiting.delete(k);
      entries.set(k, { pin: p, data, manifest });
    } catch (e) {
      errors.push(
        k + " " + (e.code === "ENOENT" ? "missing master" : e.message),
      );
    }
  };
  validateRecipe(record).forEach(visit);
  const role = (p, channel) => {
    const key = sourcePath(p),
      m = entries.get(key)?.manifest;
    if (m && m.channel !== channel)
      errors.push(key + " expected " + channel + ", got " + m.channel);
  };
  role(record.geometry, "geometry");
  for (const layer of record.layers) {
    role(layer.mask, "mask");
    role(layer.source, layer.channel);
  }
  for (const baked of record.baked) {
    const key = sourcePath(baked),
      m = entries.get(key)?.manifest;
    if (m && (m.channel !== "bake" || !["r16le", "f32le"].includes(m.format)))
      errors.push(key + " expected raw lossless bake");
  }
  if (errors.length) throw Error([...new Set(errors)].join("; "));
  return entries;
}
export class Library {
  constructor(root) {
    this.root = resolve(root);
  }
  revision(p) {
    return join(this.root, "versions", sourcePath(p) + ".json");
  }
  blob(p) {
    return join(this.root, "sources", pin(p).sha256);
  }
  register(spec, raw) {
    // Only the ingest boundary accepts original bytes. Preview handles are not sources.
    if (!Buffer.isBuffer(raw) || previews.has(raw))
      throw Error("original bytes required");
    const manifest = meta(spec, raw),
      encoded = json(manifest);
    const p = pin({ ...manifest, manifestHash: hash(encoded) });
    const path = this.revision(p);
    if (existsSync(path) && !file(path).equals(encoded))
      throw Error(sourcePath(p) + " immutable; assign a new version");
    for (const dep of manifest.dependencies) this.read(dep);
    publish(this.blob(p), raw);
    publish(path, encoded);
    return p;
  }
  read(input) {
    const p = pin(input);
    const encoded = file(this.revision(p));
    const result = checked(file(this.blob(p)), JSON.parse(encoded), p);
    if (hash(encoded) !== p.manifestHash)
      throw Error(sourcePath(p) + " manifest byte mismatch");
    return result;
  }
  save(record) {
    walk(record, (p) => this.read(p));
    const data = json(record);
    const path = join(
      this.root,
      "recipes",
      record.residentId + "-" + record.revision + ".json",
    );
    publish(path, data);
    return { path, sha256: hash(data) };
  }
  reload({ path, sha256 }) {
    const data = file(path);
    if (hash(data) !== sha256) throw Error("recipe hash mismatch");
    const r = JSON.parse(data);
    walk(r, (p) => this.read(p));
    return r;
  }
  migrate(previous, next) {
    const old = this.reload(previous);
    if (next.residentId !== old.residentId || next.revision <= old.revision)
      throw Error("migration requires same resident and higher revision");
    return this.save(recipe(next, old.appearance));
  }
  clear() {
    const folder = join(this.root, "cache");
    if (!existsSync(folder)) return;
    if (!lstatSync(folder).isDirectory()) throw Error("invalid cache");
    for (const name of readdirSync(folder)) {
      if (/^[a-f0-9]{64}-box16-v1-[0-9]+$/.test(name))
        unlinkSync(join(folder, name));
    }
  }
  preview(p, options = {}) {
    p = pin(p);
    const encoded = file(this.revision(p));
    if (hash(encoded) !== p.manifestHash)
      throw Error(sourcePath(p) + " manifest hash mismatch");
    const m = JSON.parse(encoded);
    if (m.sha256 !== p.sha256 || m.id !== p.id || m.version !== p.version)
      throw Error(sourcePath(p) + " pin mismatch");
    const n = m.format === "r16le" ? tier(m.size, options) : m.size;
    if (n === m.size)
      return { size: n, bytes: this.read(p).data, source: p, kind: "native" };
    const path = join(this.root, "cache", p.manifestHash + "-box16-v1-" + n);
    let bytes;
    try {
      const cached = file(path);
      if (
        cached.length === 64 + 2 * n * n &&
        cached.toString("ascii", 0, 64) === hash(cached.subarray(64))
      )
        bytes = cached.subarray(64);
    } catch (e) {
      if (e.code !== "ENOENT") throw e;
    }
    if (!bytes) {
      // Every level integrates the full source footprint, never a smaller tile.
      const { data } = this.read(p);
      const stride = m.size / n,
        block = stride * stride;
      bytes = Buffer.alloc(2 * n * n);
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          let sum = 0;
          for (let j = 0; j < stride; j++) {
            let addr = ((y * stride + j) * m.size + x * stride) * 2;
            for (let i = 0; i < stride; i++, addr += 2)
              sum += data.readUInt16LE(addr);
          }
          bytes.writeUInt16LE(Math.round(sum / block), 2 * (y * n + x));
        }
      const tmp = path + "." + randomUUID();
      write(tmp, Buffer.concat([Buffer.from(hash(bytes)), bytes]));
      renameSync(tmp, path);
    }
    previews.add(bytes);
    return { size: n, bytes, kind: "preview", source: p };
  }
  export(record, destination, format = "originals") {
    const assets = walk(record, (p) => this.read(p));
    if (format !== "originals")
      throw Error(
        "Unsupported lossless target " +
          format +
          ". No verified mapping for topology, tangents, skin weights, corrective shapes, wrinkle layers and displacement. Use originals.",
      );
    const out = resolve(destination);
    if (
      existsSync(out) ||
      out === this.root ||
      out.startsWith(this.root + "/") ||
      out.startsWith(this.root + "\\")
    )
      throw Error("provide a new directory outside the library");
    const tmp = out + ".partial-" + randomUUID();
    const ordered = [...assets.values()].sort((a, b) =>
      sourcePath(a.pin) < sourcePath(b.pin) ? -1 : 1,
    );
    const index = {
      schema: "eterna.originals/1",
      recipeHash: hash(json(record)),
      assets: ordered.map((a) => ({ pin: a.pin, manifest: a.manifest })),
    };
    dir(dirname(out));
    mkdirSync(tmp);
    try {
      write(join(tmp, "recipe.json"), json(record));
      write(join(tmp, "manifest.json"), json(index));
      for (const [name, a] of assets) write(join(tmp, name + ".bin"), a.data);
      const proof = verify(tmp, hash(json(index)));
      renameSync(tmp, out);
      return proof;
    } catch (e) {
      rmSync(tmp, { recursive: true, force: true });
      throw e;
    }
  }
}
export function verify(out, trusted) {
  const index = file(join(out, "manifest.json")),
    manifestHash = hash(index);
  if (trusted !== manifestHash) throw Error("unrecognized package hash");
  const m = JSON.parse(index),
    b = file(join(out, "recipe.json"));
  if (m.schema !== "eterna.originals/1" || m.recipeHash !== hash(b))
    throw Error("invalid package or recipe hash");
  const assets = new Map(m.assets.map((a) => [sourcePath(a.pin), a]));
  const tree = walk(JSON.parse(b), (p) => {
    const key = sourcePath(p),
      a = assets.get(key);
    if (!a || !eq(a.pin, p)) throw Error("dependency version drift");
    return checked(file(join(out, key + ".bin")), a.manifest, p);
  });
  if (
    tree.size !== m.assets.length ||
    readdirSync(out).length !== tree.size + 2
  )
    throw Error("extra or duplicate dependency");
  return { manifestHash, recipeHash: m.recipeHash, files: tree.size };
}
