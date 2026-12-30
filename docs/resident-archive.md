# Resident source archive · 居民母版与配方

The archive is a local Node module. The two browser editors can capture the current controls with explicit source references. The hosted demo has no access to a production library. Its Save buttons still write the [existing formats](format.md).

## Reproduce the check

Use Node 22.14+ and the locked dependencies. Run from the repository root. Allow about 150 MB of temporary disk space for each run.

```sh
npm ci --ignore-scripts
npm run demo:archive
```

The command prints a new `artifacts/pip-…` folder and two proofs. Use that run folder and the **producer's** 64-character manifest hash in the commands below. Save the hash independently of the package. Hash consistency alone cannot establish who created a package.

```sh
node resident/demo.mjs verify <run>/low <manifestHash>
node resident/demo.mjs verify <run>/high <manifestHash>
node resident/roundtrip.mjs <run> <manifestHash>
```

Only the last command requires Blender. Set `BLENDER` to the executable if it is outside PATH. Use fresh output directories. The command invokes Blender twice in background factory mode, with auto-execution disabled. It compares separate `build-low/data.json` and `build-high/data.json` files and leaves the six PNGs for inspection. Use only a trusted run that you generated yourself. The sample adapter accepts Pip v1 only.

## One resident, three different records

| Record | Authority | Lifetime |
| --- | --- | --- |
| `eterna.master/1` | [Local archive](../resident/archive.mjs) with one ID, exact version, SHA-256 of source bytes, format, byte count, bits per value, native grid edge, color space, channel semantics, topology ID and dependency pins | Append a new version on change. Retain the previous bytes and manifest. |
| `eterna.resident/1` | [Typed binding](../app/resident.ts) plus a snapshot of the existing appearance record | Save an immutable resident revision. Each pin includes both source and metadata hashes. Layers are ordered and carry opacity and mask pins. Overrides, local corrections, seed, generator ID/version and baked assets are explicit. |
| Preview | `Library.preview(pin, settings)` | Disposable. Settings, camera, language, UI mode and derived bytes are outside the recipe. |

A trusted host supplies the source binding. In either editor, `window.eterna.createRecipe(binding)` copies the accepted controls without changing the old save schema. Studio requires its resident ID to match. Unsaved trial edits must be accepted or cancelled first. The browser neither verifies the library nor invents an association between display data and masters. An external host must validate control permissions and save the returned record locally. No automatic upload is implemented.

```js
// Node, after npm run build. Supply your own private locations outside the website.
import { Library } from "./resident/archive.mjs"
import { fixture } from "./resident/fixture.mjs"

const library = new Library(directory)
const look = fixture(library)
const tile = library.preview(look.layers[0].source, { device: "mobile", part: "skin" })
const saved = library.save(look)
library.clear()
const restored = library.reload(saved)
const proof = library.export(restored, newOutputDirectory)
```

## Storage and delivery

- Ingest original bytes only through a trusted producer. Register writes content-addressed files and version records with exclusive publication and read-only file modes on supporting filesystems. It rejects an issued preview buffer. A copied buffer or inaccurate metadata requires an ingest audit. The store cannot infer provenance or effective detail from a file name. Use a dedicated, trusted local folder with hard links and one writer. Keep backups. There is no retention service, network API or protection against a privileged local user.
- The resolver picks 1K at distance. Near view chooses 1K on mobile or 2K on desktop, with one extra level for eyes. Explicit 1K to 16K requests cap the result at the source. Original bypasses resizing. Square single-channel linear R16LE grids are filtered once per level directly from the full grid. Other input types return original bytes. A warm tile can be served without opening the source blob. Cache damage triggers rebuilding on a miss. The dispatch occurs locally. The hosted web model still uses its published WebGL assets. Mesh LOD, KTX2, streaming, GPU compression and native 8K/16K load tests are future work.
- `save` checks all dependencies. Reusing a revision with different content fails. `migrate(saved, nextBinding)` requires the same resident and a higher revision, preserving the prior appearance. For schema changes write an explicit converter and save the new revision separately. To roll back, reopen the original save handle and its pinned library. There is no floating “latest” resolution or automatic garbage collection. Nondeterministic or irreversible output requires pinned raw bake data. Only single-channel R16LE and F32LE bakes are accepted here. The producer must supply every dependency and retain the exact generator implementation.
- Export re-reads the pinned closure from the source store and checks identity, file and manifest hashes, channels and versions. It writes a fresh folder containing `manifest.json`, `recipe.json` and byte-for-byte `id@version.bin` files, verifies it and renames it into place. Missing or altered inputs fail the operation. Only `originals` is supported. Requests for GLB, FBX or a converted Blender file fail with a diagnostic. The source package preserves whatever is present in the supplied bytes. It cannot restore missing rig data or infer the meaning of opaque files. A target adapter must validate its own mapping before reconstruction.

## Evidence and limits

1. **Bytes.** [Automated tests](../tests/archive.test.mjs) compare 1K and 4K sessions with cache eviction in between. They compare the recipe, manifest and all six source files, exercise 2K filtering, migration and rollback, and reject missing, conflicting, corrupt or unsupported inputs. Browser tests use dummy pins to check mode and language changes. The browser never receives the sample masters.
2. **Reconstruction.** [Pip](../resident/fixture.mjs) is a synthetic clothed bust. The [Blender adapter](../resident/blender.py) builds the mesh, UVs, custom normals, stored tangent attribute, three bones, weights, blink and mouth shapes, lid correction and layered shader. A 16-bit height map drives bump shading. This checks repeatability in Blender's working precision. It does not prove preservation of arbitrary floating-point precision after conversion, evaluated subdivision, tangent-space parity or physical displacement.
3. **Pixels.** Compare decoded pixels on one machine under one camera, light setup, seed and renderer version. PNG containers may differ in metadata. A match demonstrates repeatability for these static poses only. It says nothing about a live actor, continuous dialogue, a production rig or parity across engines. Blender and human visual review run separately from CI.

## 中文操作说明

先执行上面的 `npm run demo:archive`。用刚才打印的目录和清单哈希替换命令中的两个占位符。两次导出分别以 1K 和 4K 预览开始，中间清空派生缓存。运行 `roundtrip.mjs` 可在本地 Blender 中还原中性、闭眼和张嘴三种状态。查看两份数据记录与六张图。不要把本地母版目录发布到 Pages。

浏览器通过 `window.eterna.createRecipe(binding)` 接收宿主明确指定的素材版本及哈希，另存配方。旧版二维、三维存档继续可用。公开 Bethany 网页版没有影视母版。源资产包只保全已登记的字节与依赖，缺件、错版或不支持的目标格式会中止导出。恢复旧版时需保留原配方、校验值、对应母版和生成器版本。

本例在 Blender 5.3.1 中使用同一机位、灯光和渲染种子复核。Pip 为程序生成的测试半身像。眼睑、张嘴和局部褶皱用来检查重建路径。真实演员绑定、连续表演、跨引擎画面一致性和影视级交付仍待单独验证。
