# Eterna 外观构建器

[打开全身工坊](https://jerryyork3516.github.io/eterna-appearance-builder/workshop.html) · [经典编辑器](https://jerryyork3516.github.io/eterna-appearance-builder/classic.html?lang=zh-CN) · [对比人体材质](https://jerryyork3516.github.io/eterna-appearance-builder/gallery.html?lang=zh-CN&compare=neck) · [English](README.md) · [参与贡献](CONTRIBUTING.md)

**[首页](https://jerryyork3516.github.io/eterna-appearance-builder/)和离线工坊使用同一套模型、纹理、衣装和控件。** 点左上角「☰ → 下载离线工坊」，用 Chrome 双击打开 `Bethany.html`。离线使用时只有跳转到经典编辑器需要联网。发布更新后重新下载即可。

**选用本机皮肤**。两端都可点「☰ → 选择贴图」，一次选中 `FaceBareP1`、`FaceBareRough`、`FaceNormal`、`BodyColorP1`、`BodyRough`、`BodyNormal` 六张正方形贴图。支持 JPG、PNG、WebP，需匹配模型 UV。颜色使用 sRGB，粗糙度和 OpenGL 法线使用线性数据。图片只在当前页面使用，重新打开时需载入同一档案并再次选择同一组贴图。点「恢复内置」可还原。

**全身工坊**在调整五官时也保留衣装和姿势。点「全身」切换四种姿势。拖动旋转，按住 Shift 拖动平移，滚轮缩放，双击部位聚焦。左下角可暂停待机，系统启用减少动态时默认暂停。工坊目前为简体中文，经典编辑器可切换简中和英文。

切换前请保存档案。工坊可读取旧版 Bethany JSON。工坊新档请在工坊重开，经典版不会保留新增的姿势、虹膜色和质感选项。坐姿预览未放椅子，领口、肩肘仍可能穿插。影视布料和连续表演尚未验收。

三维编辑器默认打开 43 岁的虚构角色 Bethany Morgan。在模型上直接拖动五官、改变卷发和体型，再换光线检查效果。浏览器需支持 WebGL 2，无需注册、付费软件或 API 密钥。

[![公开版实机画面，Bethany 与面部调节工具](docs/studio-zh.png)](https://jerryyork3516.github.io/eterna-appearance-builder/classic.html?lang=zh-CN)

## 在经典编辑器里调整

1. 在「面部」点「显示调节点」，拖动眉峰、嘴角或脸颊。切到侧面可以调鼻尖前后。拖空白处旋转，滚轮缩放，按住空格对比。
2. 在皮肤、妆容、头发、面料四页分别调整外观。点「双眼」或「衣领」看近景。「人体材质」提供 19 个分区，能把两块材质放在相同光线下比较。
3. 切到「体型」或「肌肉」，查看运动服全身模型。选择放松、抬臂或屈肘，也可以查看骨骼和表面拉伸。点「面部」返回穿衬衫的定妆视图。
4. 在「AI 调整」输入「卷度增加 25，嘴角上移 8」或粘贴 `{"changes":{"hairCurl":25,"cornerY":8}}`，试调后保留或放弃。网页在本地解析指令，不调用云端模型。
5. 点「保存档案」下载 `Bethany.json`，用「导入」还原。中途切换语言不丢参数。同一标签页进入材质库后，可通过返回链接恢复外观。刷新或离开前请先保存。

## 本地母版与配方

安装依赖后，运行 `npm run demo:archive`，用原创测试居民 Pip 比较 1K 和 4K 预览下的两份源资产包。[架构及验证说明](docs/resident-archive.md)包含配方接口、哈希校验和可选的 Blender 还原测试。网页版继续保存外观参数，母版只在本地处理。

## 公开内容与差异

浏览器会下载经过处理的 Bethany 展示模型、重采样发丝、服装与姿势数据。公开版使用程序生成的皮肤、眼睛与分区纹理，肤质和制作版有差异。经典版将定妆与全身分开预览，肌肉是局部外形控制，衬衫和卷发没有实时物理模拟。「导出 P1」只导出参数。制作工程、研究限定扫描、声音和私有服务均未公开。

三维界面支持简中和英文，部分提示和本地短指令仍为中文。[二维肖像编辑器](https://jerryyork3516.github.io/eterna-appearance-builder/portrait.html?lang=zh-CN)保留四个预设、简易与专业模式、[12 种语言初稿](docs/quickstart.md)和原有存档。两种编辑器的[存档格式](docs/format.md)不同。

## 本机运行

从源码构建需要 Node.js 24 和 npm。可通过本地 HTTP 服务运行整站，也可以直接打开构建得到的 `dist/Bethany.html`。

```sh
git clone https://github.com/JerryYork3516/eterna-appearance-builder.git
cd eterna-appearance-builder
npm ci --ignore-scripts
npm start
```

打开[本机编辑器](http://127.0.0.1:4173/)。静态部署执行 `npm run build`，只发布 `dist/` 的内容。安装稳定版 Google Chrome 后执行 `npm run check`，检查格式、二维版类型、构建、单元测试及两套编辑器的浏览器交互。托管方仍会处理正常的页面请求。

[路线图](ROADMAP.md) · [新手任务](https://github.com/JerryYork3516/eterna-appearance-builder/issues) · [讨论区](https://github.com/JerryYork3516/eterna-appearance-builder/discussions) · [翻译](docs/translations.md) · [治理](GOVERNANCE.md) · [行为规范](CODE_OF_CONDUCT.md) · [安全](SECURITY.md) · [维护配置](docs/maintainers.md) · [更新记录](CHANGELOG.md)

原创编辑器代码采用 [MIT 许可](LICENSE)。Bethany 角色数据与第三方材质单独说明，复用前请查看[资产来源](ASSETS.md)。
