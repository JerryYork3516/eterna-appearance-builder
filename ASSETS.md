# Provenance / 资产来源

The [MIT license](LICENSE) covers original editor code, the new procedural example and documentation. Brand rights and third-party terms are separate.

| Item | Source | Scope |
| --- | --- | --- |
| `studio/actor/mira.json` and `studio/atelier.js` | Original stylized character profile and geometry constructed in JavaScript. Preset cards render locally from that character. | MIT with the editor. |
| `docs/studio*.png` | Browser screenshots of the procedural example. | Original editor imagery. No brand endorsement. |
| `studio/maps/palm-sole.webp` | Procedurally drawn 512 px pressure, crease and temperature mask, lossless WebP | Original demo material. No captured skin. |
| `studio/maps/Linen*.webp` | [Poly Haven Rough Linen](https://polyhaven.com/a/rough_linen), converted to WebP | [CC0](https://polyhaven.com/license) |
| Other WebP maps | Synthetic pigmentation, relief, roughness, cosmetics, iris, root masks and 19 procedural tiles created for this editor | Project-generated demo materials. No research scans or photographs. Region sizes are illustrative. |
| Pip fixture and generated test data | Original synthetic clothed bust, rig and procedural scalar grids from `resident/fixture.mjs`. No scans or third-party character inputs. | MIT with the source code. |
| Studio code | Eterna web editor with third-party notices retained from the original implementation | Original code MIT. Retain the [Humanoit MIT notice](studio/humanoit-license.txt). |
| `three` and `fflate` | [Three.js](https://github.com/mrdoob/three.js) and [fflate](https://github.com/101arrowz/fflate) from locked npm packages | Both MIT. The build includes their licenses alongside the modules. |
| Illustrated editor, four SVG presets, mark, icons, `docs/editor.png` and `docs/mobile.png` | Original artwork and code created for JerryYork3516 with AI assistance | MIT for original artwork and code. No brand endorsement. |
| Translations, guides and system fonts | AI-assisted drafts and local browser fonts | Original text MIT. Fonts are not bundled. |

Development dependencies include [TypeScript](https://github.com/microsoft/TypeScript) and [Playwright](https://github.com/microsoft/playwright) under Apache-2.0 and [Prettier](https://github.com/prettier/prettier) under MIT. CI references GitHub actions by commit.

公开示例使用独立的 Mira 配置与程序化几何，随原创代码以 MIT 授权。第三方布料材质和运行库按各自条款使用。请保留原始授权说明。
