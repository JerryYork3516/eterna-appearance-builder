# Eterna 外观构建器

[打开全身工坊](https://jerryyork3516.github.io/eterna-appearance-builder/) · [经典编辑器](https://jerryyork3516.github.io/eterna-appearance-builder/classic.html?lang=zh-CN) · [查看材质](https://jerryyork3516.github.io/eterna-appearance-builder/gallery.html?compare=neck) · [English](README.md)

Mira 是公开示例角色。浏览器用曲线和曲面实时生成她的外观。需要 WebGL 2，免注册，无需 API 密钥或远程渲染。

[![Mira 经典编辑器中的面部调整界面](docs/studio-zh.png)](https://jerryyork3516.github.io/eterna-appearance-builder/classic.html?lang=zh-CN)

## 上手试试

1. 拖动旋转，按住 Shift 拖动平移，滚轮缩放，双击聚焦。点「全身」查看姿势。左下角可暂停待机动作。
2. 调整气色、头发或穿搭，按住对比。点「保存档案」下载 Mira.json，再用「导入」恢复。
3. 在菜单中选择「下载离线工坊」，用 Chrome 打开 Mira.html。新版发布后需要重新下载。跳转其他编辑器需要联网。

全身工坊使用简体中文。经典编辑器有中英文界面，在「面部」打开「显示调节点」即可拖动五官。「AI 调整」在本地预览参数，不调用云端模型。[插画版](https://jerryyork3516.github.io/eterna-appearance-builder/portrait.html)提供四套预设和 [12 种语言草稿](docs/quickstart.md)。

## 能力与存档

Mira 使用独立的[角色配置](studio/actor/mira.json)和[几何生成器](studio/atelier.js)。三维预览采用风格化造型，部分参数仅保存在配方中。坐姿不含椅子，发衣交界处可能穿插。分区颜色只用于辨认部件。

工坊档案请用工坊重开，以保留姿势、虹膜和质感等扩展参数。经典版只读取基础参数。其他角色请在原有编辑器中打开。JSON 不含模型或纹理，本机替换的贴图只在当次会话有效。详见[格式说明](docs/format.md)。

安装依赖后可运行 `npm run demo:archive`，用独立的 [Pip 样例](docs/resident-archive.md)比较两种预览精度下的源资产包。Mira 不含影视母版。

## 本机运行

从源码构建需要 Node.js 24 和 npm。可通过本地 HTTP 服务运行整站，也可以直接打开构建得到的 `dist/Mira.html`。

```sh
git clone https://github.com/JerryYork3516/eterna-appearance-builder.git
cd eterna-appearance-builder
npm ci --ignore-scripts
npm start
```

打开[本机编辑器](http://127.0.0.1:4173/)。静态部署执行 `npm run build`，只发布 `dist/` 的内容。安装稳定版 Google Chrome 后执行 `npm run check`，检查格式、二维版类型、构建、单元测试及两套编辑器的浏览器交互。托管方仍会处理正常的页面请求。

[路线图](ROADMAP.md) · [新手任务](https://github.com/JerryYork3516/eterna-appearance-builder/issues) · [讨论区](https://github.com/JerryYork3516/eterna-appearance-builder/discussions) · [翻译](docs/translations.md) · [治理](GOVERNANCE.md) · [行为规范](CODE_OF_CONDUCT.md) · [安全](SECURITY.md) · [维护配置](docs/maintainers.md) · [更新记录](CHANGELOG.md)

原创编辑器代码采用 [MIT 许可](LICENSE)。复用前请查看[资产来源](ASSETS.md)。
