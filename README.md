# Eterna Appearance Builder

[Open the full-body workshop](https://jerryyork3516.github.io/eterna-appearance-builder/workshop.html) · [Classic editor](https://jerryyork3516.github.io/eterna-appearance-builder/classic.html?lang=en) · [Compare materials](https://jerryyork3516.github.io/eterna-appearance-builder/gallery.html?lang=en&compare=neck) · [简体中文](README.zh-CN.md) · [Contribute](CONTRIBUTING.md)

**One workshop, online or offline.** The [homepage](https://jerryyork3516.github.io/eterna-appearance-builder/) opens the full-body editor. Choose **☰ → 下载离线工坊** and open `Bethany.html` in Chrome. The file includes the same model, textures, controls and wardrobe. Only the link to the classic editor needs a connection. Download a new copy after an update.

**Optional local skin.** In either workshop, choose **☰ → 选择贴图**. Select six matching square maps from your device. Use `FaceBareP1`, `FaceBareRough`, `FaceNormal`, `BodyColorP1`, `BodyRough` and `BodyNormal` with JPG, PNG or WebP extensions. Use matching UVs, sRGB base colors and linear roughness and OpenGL normals. Files stay in this browser session. To reproduce the same look, open the same JSON and select the same maps again. **恢复内置** restores the built-in skin.

The **workshop** preview uses a single dressed body throughout editing. Select 全身 for four poses, drag to turn, use Shift-drag to pan, scroll to zoom and double-click a point to focus. The lower-left button pauses idle motion. Reduced motion starts paused. The workshop UI is in Simplified Chinese. The classic editor is still available in English and Simplified Chinese.

Save your look before switching editors. The workshop reads classic Bethany JSON. Reopen workshop saves in the workshop to keep pose, iris and finish extras. The classic editor does not preserve those extras. The seated preview has no chair, and clothing may intersect at the collar, shoulders and elbows. No film-quality cloth or motion validation is implied.

The 3D editor opens on Bethany Morgan, a fictional 43-year-old resident. Drag her features on the model, change the curls, test an expression and inspect the result in three lighting setups. The editor runs in the browser with WebGL 2. No account, paid software, API key or remote renderer is required.

[![Bethany in the public WebGL editor, with the face controls open](docs/studio.png)](https://jerryyork3516.github.io/eterna-appearance-builder/classic.html?lang=en)

## Try the classic editor

1. Choose **Face → Show points**. Drag a brow, lip corner or cheek. Switch to **Side** to adjust nose depth. Drag empty space to orbit, scroll to zoom and hold the spacebar to compare.
2. Try **Skin**, **Makeup**, **Hair** and **Fabric**. Inspect the eyes or collar up close. Open **Materials** to compare any two of 19 procedural regions under the same light.
3. Open **Body** or **Muscle** to switch to a separate sportswear view. Test three poses and inspect the skeleton or surface stretch. Choose **Face** to return to the dressed portrait.
4. Under **AI edits**, paste `{"changes":{"hairCurl":25,"cornerY":8}}`. Preview it, then choose **Keep** or **Discard**. This is a local parameter editor. It does not call an AI service.
5. **Save** writes a local `Bethany.json`. Choose **Open** to restore it. Save before reloading or leaving the editor. The language switch keeps your edits. Returning through the Materials link can restore the current look in the same tab.

## Preserve source data

Run `npm run demo:archive` after dependency installation to compare exports from 1K and 4K previews of Pip, an original test resident. The [archive guide](docs/resident-archive.md) includes the recipe API, verification and optional Blender check. The web editor saves parameters. The source archive runs locally.

## What ships

The browser downloads the public display geometry, resampled hair, clothing and pose data. The public skin, eyes and regional textures are procedural and differ from the production look. The classic editor uses separate portrait and body previews. Muscle controls deform the surface. The shirt and curls do not run a physics simulation. **P1 JSON** exports parameters only. Production files, research scans, voices and private services stay outside the release.

Studio has Chinese and English controls. Some messages and local text commands remain Chinese. The [illustrated editor](https://jerryyork3516.github.io/eterna-appearance-builder/portrait.html) remains available with its four presets, Creator and Designer modes, [12 draft languages](docs/quickstart.md) and original save format. [Compare both save formats](docs/format.md).

## Run locally

To build from source, use Node.js 24 and npm. Serve the full site over HTTP or open the generated `dist/Bethany.html` directly.

```sh
git clone https://github.com/JerryYork3516/eterna-appearance-builder.git
cd eterna-appearance-builder
npm ci --ignore-scripts
npm start
```

Open [localhost](http://127.0.0.1:4173/). For static hosting run `npm run build` and serve only `dist/`. Use stable Google Chrome for `npm run check`. This runs formatting, TypeScript checks for the illustrated editor, build, unit tests and browser checks for both editors. Editing is local. The host still handles normal web requests.

## Project

[Roadmap](ROADMAP.md) · [Issues](https://github.com/JerryYork3516/eterna-appearance-builder/issues) · [Discussions](https://github.com/JerryYork3516/eterna-appearance-builder/discussions) · [Governance](GOVERNANCE.md) · [Conduct](CODE_OF_CONDUCT.md) · [Security](SECURITY.md) · [Releases](CHANGELOG.md) · [Operations](docs/maintainers.md)

[MIT](LICENSE) covers the original editor code. Bethany's character assets and third-party materials have separate terms. Read [ASSETS.md](ASSETS.md) before reusing assets.
