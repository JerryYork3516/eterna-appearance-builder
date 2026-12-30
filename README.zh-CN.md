# Eterna 外观构建器

[打开在线编辑器](https://jerryyork3516.github.io/eterna-appearance-builder/?lang=zh-CN) · [English](README.md) · [12 种语言快速开始](docs/quickstart.md) · [参与贡献](CONTRIBUTING.md)

在浏览器里直接拖动五官，切换简易和专业模式，保存一份能重新编辑的肖像。

![简体中文手机版编辑器](docs/mobile.png)

## 从第一张肖像开始

1. 选择 Mira、Noel、Iris 或 Rei。横向拖动脸颊，纵向拖动眼睛、眉毛和嘴唇。
2. 调整肤色、发色、瞳色和衣服颜色。专业模式还提供眉高、鼻宽和下颌滑杆。
3. 点击原版查看对比，再点一次返回。选择其他预设会替换当前外观，可以撤销。当前标签页最多保留 80 个历史状态。
4. 保存 JSON，之后用“打开”恢复。关闭或刷新之前请先保存。

首版采用原创二维矢量肖像。无需注册、付费软件或密钥。文件由浏览器在本地处理，语言偏好保存在本机，网页托管方仍会处理正常的页面请求。尚未提供三维身体、扫描皮肤、毛发与布料模拟、声音、Blender 导出和粒子预览。

## 在自己的电脑运行

准备 Node.js 24 和 npm。

```sh
git clone https://github.com/JerryYork3516/eterna-appearance-builder.git
cd eterna-appearance-builder
npm ci --ignore-scripts
npm start
```

访问[本机编辑器](http://127.0.0.1:4173/)。静态部署执行 `npm run build`，只发布 `dist/` 的内容。完整检查需本机装有稳定版 Google Chrome，运行 `npm run check` 即可。

[外观格式](docs/format.md) · [路线图](ROADMAP.md) · [新手任务](https://github.com/JerryYork3516/eterna-appearance-builder/issues) · [讨论区](https://github.com/JerryYork3516/eterna-appearance-builder/discussions) · [翻译](docs/translations.md) · [治理](GOVERNANCE.md) · [行为规范](CODE_OF_CONDUCT.md) · [安全](SECURITY.md) · [维护配置](docs/maintainers.md) · [更新记录](CHANGELOG.md)

原创代码和示例绘图采用 [MIT 许可](LICENSE)。详见[资产来源](ASSETS.md)。
