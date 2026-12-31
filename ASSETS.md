# Provenance / 资产来源

The MIT license in this repository covers original editor code, documentation and the original vector examples. It does not grant rights to the Eterna brand or a blanket license to the Bethany character.

| Item | Source | Scope |
| --- | --- | --- |
| `studio/actor/*.json` | Bethany Morgan, an Eterna fictional character. Display meshes, clothing, eye and hair geometry, joint positions and pose fields prepared for this web editor. Geometry is quantized and strands are resampled. | The project owner authorized publication for this interactive web example. Browser users receive the files. No independent MIT grant to the character, likeness, geometry, hair, clothing or pose assets. Use your own assets for a separate character product or obtain permission. |
| `studio/actor/outfit*.json`, `posture.json`, `lock-fit*.json` | New fitted preview blouse, trousers, two poses and hair offsets over the existing Bethany display assets. Positions use the web scale, with 31 samples per main guide and nine per fine guide. | Same interactive example scope as the other Bethany display files. |
| `studio/maps/card-*.webp` | Lossless copies of the default preset button canvases captured from this public WebGL workshop. Only used in the preset grid. | Same character scope as the other Bethany display files. |
| `studio/maps/palm-sole.webp` | Procedurally drawn 512 px pressure, crease and temperature mask, lossless WebP | Original demo material. No captured skin. |
| `docs/studio*.png` | Actual browser captures of the public editor and web character | Same character scope as above |
| `studio/maps/Linen*.webp` | [Poly Haven Rough Linen](https://polyhaven.com/a/rough_linen), converted to WebP | [CC0](https://polyhaven.com/license) |
| Other WebP maps | Synthetic pigmentation, relief, roughness, cosmetics, iris, root masks and 19 procedural tiles created for this editor | Project-generated demo materials. No research scans or photographs. Region sizes are illustrative. |
| Pip fixture and generated test data | Original synthetic clothed bust, rig and procedural scalar grids from `resident/fixture.mjs`. No scans or third-party character inputs. | MIT with the source code. |
| Studio code | Eterna web editor with third-party notices retained from the original implementation | Original code MIT. Retain the [Humanoit MIT notice](studio/humanoit-license.txt). |
| `three` and `fflate` | [Three.js](https://github.com/mrdoob/three.js) and [fflate](https://github.com/101arrowz/fflate) from locked npm packages | Both MIT. The build includes their licenses alongside the modules. |
| Illustrated editor, four SVG presets, mark, icons, `docs/editor.png` and `docs/mobile.png` | Original artwork and code created for JerryYork3516 with AI assistance | MIT for original artwork and code. No brand endorsement. |
| Translations, guides and system fonts | AI-assisted drafts and local browser fonts | Original text MIT. Fonts are not bundled. |

Development dependencies include [TypeScript](https://github.com/microsoft/TypeScript) and [Playwright](https://github.com/microsoft/playwright) under Apache-2.0 and [Prettier](https://github.com/prettier/prettier) under MIT. CI references GitHub actions by commit.

本仓库公开可交互的 Bethany 网页展示数据，浏览器可以保存这些文件。角色、模型和截图不随编辑器代码一并授予 MIT 许可。研究扫描、原始工程、录音、身份档案和私有服务均未包含。亚麻来自 Poly Haven，其他皮肤与眼部贴图为本示例程序生成。请保留第三方署名和许可。
