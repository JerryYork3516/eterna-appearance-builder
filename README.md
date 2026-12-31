# Eterna Appearance Builder

[Open the workshop](https://jerryyork3516.github.io/eterna-appearance-builder/) · [Classic editor](https://jerryyork3516.github.io/eterna-appearance-builder/classic.html?lang=en) · [Compare materials](https://jerryyork3516.github.io/eterna-appearance-builder/gallery.html?lang=en&compare=neck) · [简体中文](README.zh-CN.md) · [Contribute](CONTRIBUTING.md)

Mira is a stylized character built from curves and surfaces in your browser. The workshop uses WebGL 2 and needs no account, API key or remote renderer.

[![Mira in the workshop with the complexion controls open](docs/studio.png)](https://jerryyork3516.github.io/eterna-appearance-builder/)

## Try it

1. Drag to turn, Shift-drag to pan and scroll to zoom. Double-click to focus. Click 全身 for poses. Pause idle movement at the bottom left.
2. Change an expression or hairstyle. Hold 按住对比 to compare. Choose 保存档案 to save Mira.json, then 导入 to reopen it.
3. Choose ☰ → 下载离线工坊 to get Mira.html. Open it locally in Chrome. Download a fresh copy after updates. Links to other editors need a connection.

The workshop uses Simplified Chinese. For English controls open **Classic** and try **Face → Show points**. Drag a facial point, change lights and undo an edit. AI edits preview local JSON changes without sending requests to a model. The [illustrated editor](https://jerryyork3516.github.io/eterna-appearance-builder/portrait.html) has four vector presets and [12 draft languages](docs/quickstart.md).

## Limits and save files

The public sample has its own [profile](studio/actor/mira.json) and [geometry generator](studio/atelier.js). The preview approximates shape, hair, clothing and poses. Some controls only affect the saved recipe. Seated poses have no chair. Seams and intersections can occur. Color overlays label parts and do not measure deformation.

Reopen workshop saves in the workshop to keep extra pose, iris and finish settings. Classic reads the standard parameters. Files from other characters require their original editor. JSON contains no meshes or textures. Local map overrides are session-only. See [save formats](docs/format.md).

Run `npm run demo:archive` after installation for the separate [Pip archive example](docs/resident-archive.md). It compares exports from 1K and 4K previews. Mira has no film master.

## Run locally

To build from source, use Node.js 24 and npm. Serve the full site over HTTP or open the generated `dist/Mira.html` directly.

```sh
git clone https://github.com/JerryYork3516/eterna-appearance-builder.git
cd eterna-appearance-builder
npm ci --ignore-scripts
npm start
```

Open [localhost](http://127.0.0.1:4173/). For static hosting run `npm run build` and serve only `dist/`. Use stable Google Chrome for `npm run check`. This runs formatting, TypeScript checks for the illustrated editor, build, unit tests and browser checks for both editors. Editing is local. The host still handles normal web requests.

## Project

[Roadmap](ROADMAP.md) · [Issues](https://github.com/JerryYork3516/eterna-appearance-builder/issues) · [Discussions](https://github.com/JerryYork3516/eterna-appearance-builder/discussions) · [Governance](GOVERNANCE.md) · [Conduct](CODE_OF_CONDUCT.md) · [Security](SECURITY.md) · [Releases](CHANGELOG.md) · [Operations](docs/maintainers.md)

[MIT](LICENSE) covers the original editor code. See the sources for the demo materials and third-party notices. Read [ASSETS.md](ASSETS.md) before reusing assets.
