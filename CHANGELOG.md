# Changelog / 更新记录

## Unreleased / 待发布

- New procedural Mira sample for the web and portable workshop. Use the matching editor for each resident’s saves. 公开示例切换到独立的 Mira，存档按角色隔离。

## 0.3.0-rc.1 · Candidate / 候选版

- Use Eterna Appearance Builder across the editors. Keep the 3D save schema and material viewer handoff intact. 统一名称，保留三维存档和材质库往返。
- Generate a [preview inventory](docs/maintainers.md#preview-inventory) from the published web assets at build time. 每次构建核对已有网页资源，无需另存一份模型。

## 0.2.0

- [Local source archive](docs/resident-archive.md) with pinned recipes, tiered texture previews and optional Pip reconstruction in Blender. 新增本地母版、分级预览、版本化配方和原创测试居民的还原检查。
- Studio 04 is the default. Edit the WebGL portrait, curls, clothes and full-body forms. 首页默认打开三维编辑器。
- 19 procedural material regions, three poses and four inspection modes. 19 个程序纹理分区、三种测试姿势、四种观察模式。
- Local parameter preview and JSON round trip. No production project is required. 提供本地试调、存档与恢复。
- The illustrated editor and its original saves remain at `portrait.html`. 二维版和旧存档入口保留。

## 0.1.0

- Four illustrated presets with editable facial proportions, four palettes and undo/redo. 四个原创预设、五官调整、四组颜色和撤销重做。
- Shared Creator and Designer state and versioned local saves. 简易和专业模式共享同一份可导入导出的外观。
- Twelve draft locales, including Arabic RTL, and browser regression tests. 12 种语言初稿、阿拉伯语从右到左布局和浏览器回归测试。
