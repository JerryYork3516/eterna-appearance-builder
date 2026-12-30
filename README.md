# Eterna Appearance Builder

[Open the editor](https://jerryyork3516.github.io/eterna-appearance-builder/) · [简体中文](README.zh-CN.md) · [12-language quick start](docs/quickstart.md) · [Contribute](CONTRIBUTING.md)

Shape an illustrated portrait by dragging its features. Switch between Creator and Designer without losing your changes, then take your look with you as a small JSON file.

![Mira in the browser with four portraits, color swatches and face controls](docs/editor.png)

## Try a portrait

1. Choose Mira, Noel, Iris or Rei. Drag a cheek sideways, or drag an eye vertically.
2. Pick skin, hair, eye and clothing colors. Designer adds controls for brow height, nose width and jaw shape.
3. Toggle Original to compare. Undo and redo keep up to 80 states in this tab.
4. Save a JSON file. Open it again to restore the same look. A new preset replaces the current look, and Undo brings it back.

This release draws original 2D SVG portraits. It has no account, cloud rendering, paid API, tracking script or runtime dependency. Your browser keeps the language preference. Save a file before closing or reloading the tab. The app reads files locally. The hosting provider still handles normal web requests.

## Run locally

Use Node.js 24 and npm. No browser extension or paid software is needed.

```sh
git clone https://github.com/JerryYork3516/eterna-appearance-builder.git
cd eterna-appearance-builder
npm ci --ignore-scripts
npm start
```

Open [localhost](http://127.0.0.1:4173/). For static hosting, run `npm run build` and serve only `dist/`. Development checks use a local stable Google Chrome installation. Run `npm run check` for formatting, TypeScript, build, locale coverage, unit tests and browser comparisons.

## Build on the editor

The [versioned appearance component](docs/format.md) keeps project identity separate from visual choices. The editor does not include a 3D body, scanned skin, strand hair, cloth simulation, voice, a Blender exporter or a particle runtime. See the [roadmap](ROADMAP.md).

[Contributing](CONTRIBUTING.md) · [Issues](https://github.com/JerryYork3516/eterna-appearance-builder/issues) · [Discussions](https://github.com/JerryYork3516/eterna-appearance-builder/discussions) · [Governance](GOVERNANCE.md) · [Conduct](CODE_OF_CONDUCT.md) · [Security](SECURITY.md) · [Releases](CHANGELOG.md) · [Operations](docs/maintainers.md)

MIT for the original code and example artwork. See [LICENSE](LICENSE) and [asset and dependency notes](ASSETS.md).
