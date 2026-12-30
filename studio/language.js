// Localize rendered labels only. Save keys, field values, commands and IDs stay intact.
(() => {
  const root = document.documentElement;
  const picker = document.getElementById("language");
  let choice = new URLSearchParams(location.search).get("lang");
  try {
    choice ||= localStorage.getItem("eterna.studio.language");
  } catch {}
  const labels = {
    居民构建器: "Resident Studio",
    正在载入: "Loading ",
    三维模型: "3D model",
    人体材质: "Materials",
    撤销: "Undo",
    重做: "Redo",
    重置: "Reset",
    导入: "Open",
    "导出 P1": "P1 JSON",
    保存档案: "Save",
    造型部位: "Tools",
    岁: "years",
    体态检查: "Body check",
    材质预览: "Materials",
    面部: "Face",
    皮肤: "Skin",
    妆容: "Makeup",
    头发: "Hair",
    面料: "Fabric",
    体型: "Body",
    肌肉: "Muscle",
    "AI 调整": "AI edits",
    正面: "Front",
    斜侧: "¾",
    侧面: "Side",
    柔光: "Soft",
    中性: "Neutral",
    掠射光: "Raking",
    预览光线: "Lighting",
    复位视角: "Reset view",
    回到正面: "Front view",
    双眼: "Eyes",
    定妆: "Portrait",
    衣领: "Collar",
    全身: "Full",
    上身: "Upper",
    下身: "Lower",
    缩小: "Zoom out",
    放大: "Zoom in",
    按住对比: "Compare",
    按住查看初始状态: "Hold for original",
    "空白处旋转 · 滚轮缩放 · 空格对比":
      "Drag to orbit · Scroll to zoom · Hold space to compare",
    "直接拖动 Bethany 的五官、发梢或肌肉":
      "Drag a feature, curl or muscle on Bethany",
    "直接拖动眼周、眉毛、鼻翼、嘴唇和下颌。转到侧面可调鼻尖前后。":
      "Drag the eyes, brows, nose, lips or jaw. In side view, drag the tip of the nose to change its depth.",
    "直接拖动模型上的部位，或点选下方区域后调整。":
      "Drag the model or select a region below.",
    本页重置: "Reset panel",
    显示调节点: "Show points",
    隐藏调节点: "Hide points",
    左右同步: "Mirror",
    把指针移到脸上查看可调部位: "Hover over the face to find a feature",
    选中部位可以分步微调: "Select a region for fine adjustments",
    还原部位: "Reset feature",
    视线与眼睑: "Gaze and lids",
    视线: "Gaze",
    看向左: "Left",
    看向右: "Right",
    居中: "Center",
    闭眼检查: "Close eyes",
    试眨眼: "Blink",
    睁眼: "Open eyes",
    "双击面部靠近，拖动瞳孔调整视线。按住 Shift 拖动可平移画面。":
      "Double-click to zoom in. Drag a pupil to shift the gaze. Shift-drag to pan.",
    内眼角: "Inner corner",
    外眼角: "Outer corner",
    上眼睑: "Upper lid",
    下眼睑: "Lower lid",
    眉头: "Brow start",
    眉峰: "Brow arch",
    眉尾: "Brow tail",
    鼻翼: "Nostril",
    鼻尖: "Nose tip",
    嘴角: "Lip corner",
    上唇: "Upper lip",
    下唇: "Lower lip",
    颧颊: "Cheekbone",
    下颌: "Jaw",
    下巴: "Chin",
    头面: "Head",
    颈肩与躯干: "Neck and torso",
    上肢与手: "Arms and hands",
    关节与下肢: "Joints and legs",
    面颊: "Cheek",
    鼻部: "Nose",
    唇部: "Lips",
    眼周: "Eyes",
    耳廓: "Ear",
    头皮: "Scalp",
    额头: "Forehead",
    颈肩: "Neck",
    手背: "Hand",
    手掌: "Palm",
    前臂: "Forearm",
    躯干: "Torso",
    指甲: "Nail",
    肘膝: "Joints",
    足背: "Foot",
    足底: "Sole",
    分区皮肤: "Skin regions",
    "选择观察部位。下方滑杆同步调节全部分区。":
      "Choose a region to inspect. Sliders affect every region.",
    "按住对比，单独关闭分区层。实时预览采用 512 贴图。":
      "Hold Compare to hide regional detail. Preview tiles are 512 px.",
    "长袖遮盖前臂，只能看袖口。": "The sleeve covers the forearm. ",
    "手部为 P1 试贴，袖口边缘待修。":
      "The hand preview has an unfinished cuff edge. ",
    "按住对比，只关闭分区层。": "Hold Compare to hide regional detail. ",
    "实时 512，材质库可分通道查看。": "View individual channels in Materials.",
    分区叠加强度: "Region blend",
    色素起伏: "Pigment variation",
    局部血色: "Flush",
    血色: "Flush",
    请重新导入档案: "Please reload your save",
    "请先保存档案，再单独打开材质库。":
      "Save your work before opening Materials separately.",
    微纹凹凸: "Micro relief",
    纹理种子: "Seed",
    换一组: "Next seed",
    基础肤色: "Base tone",
    偏冷: "Cool",
    原色: "Original",
    偏暖: "Warm",
    肤色明度: "Lightness",
    冷暖: "Warmth",
    肤色起伏: "Tone variation",
    毛孔法线: "Pore normal",
    粗糙度: "Roughness",
    发根色深: "Root tint",
    "查看 19 区贴图": "Browse all 19 regions",
    "独立调节六层妆容，保留原始底图。":
      "Adjust six layers without changing the base texture.",
    底妆: "Foundation",
    遮瑕: "Concealer",
    眼影: "Eyeshadow",
    眼线: "Eyeliner",
    腮红: "Blush",
    唇色: "Lip tint",
    素颜: "Bare",
    淡妆: "Light",
    卷发: "Curls",
    "上下拖发梢改变长度，左右拖外层改变蓬松度。":
      "Drag the tips vertically for length, or the sides horizontally for volume.",
    舒展: "Loose",
    原卷: "Original",
    蓬松: "Volume",
    发色: "Hair color",
    长度: "Length",
    厚度: "Density",
    层次: "Layers",
    卷度: "Curl",
    碎发: "Flyaways",
    领口松量: "Collar ease",
    鬓角贴合: "Temple fit",
    分束: "Separation",
    粗纺亚麻: "Rough linen",
    本白亚麻: "Undyed linen",
    底色: "Color",
    法线: "Normal",
    面料染色: "Fabric dye",
    织纹凹凸: "Weave relief",
    面料粗糙度: "Roughness",
    织纹尺寸: "Weave scale",
    "织纹按约 27 × 27 厘米的原布样映射。衣领和前襟使用近似比例。":
      "The weave spans about 27 × 27 cm. Collar and placket scale is approximate.",
    本白: "Ecru",
    麦芽: "Malt",
    藕粉: "Rose",
    浅青: "Aqua",
    灰蓝: "Slate",
    靛灰: "Indigo",
    炭黑: "Charcoal",
    局部肌肉: "Muscles",
    身高: "Height",
    肩宽: "Shoulder",
    髋宽: "Hip",
    体脂: "Body fat",
    三角肌: "Deltoid",
    上臂: "Arm",
    胸肌: "Pecs",
    腹肌: "Abs",
    背肌: "Back",
    臀肌: "Glutes",
    大腿: "Thigh",
    小腿: "Calf",
    转到背面: "Turn around",
    测试姿势: "Poses",
    观察模式: "Inspection",
    放松: "Relaxed",
    抬臂: "Raised",
    屈肘: "Bent",
    运动服: "Sportswear",
    灰模: "Clay",
    骨骼: "Skeleton",
    拉伸: "Stretch",
    "红色表示表面拉伸，蓝色表示压缩，绿色接近静止面积。":
      "Red shows stretch, blue compression, green the rest area.",
    "使用 P1 运动服检查体型，头发和上衣留在定妆视图。肌肉是局部外形控制。":
      "The body view uses sportswear. Return to Face for the hair and shirt. Muscle controls adjust shape.",
    "粘贴 AI 返回的参数，或用本地短指令试调。不会上传模型或调用云端。":
      "Paste a JSON edit or try a local sample. No model upload or cloud calls.",
    "卷度增加 25，发量减少 10，嘴角上移 8": '{"changes":{"hairCurl":25}}',
    眉眼: "Brows",
    调整指令: "Edit instructions",
    试调: "Preview",
    复制参数: "Copy values",
    保留: "Keep",
    放弃: "Discard",
    "试调后点保留。切换到其他部位会放弃未确认的调整。":
      "Keep a preview before leaving this panel. Otherwise it will be discarded.",
    "已保留，可撤销": "Kept. Undo is available.",
    已复制参数: "Copied",
    请先填写调整内容: "Add an edit first",
    已恢复初始外观: "Reset to original",
    "已载入，可撤销": "Loaded. Undo is available.",
    无法载入: "Load failed",
    档案大小不符: "Invalid file size",
    居民或档案版本不符: "Wrong resident or version",
    请先保留或放弃当前试调: "Keep or discard this preview first",
    关闭: "Close",
    "P1 外观参数": "P1 appearance",
    保存: "Save",
    导出本地: "Export local ",
    构建档案: " file",
    "导出当前外观参数，可交给兼容的 P1 本地构建工具。此文件不含网格、绑定或纹理。网页不会启动 Blender。":
      "Save parameters for a compatible local P1 tool. This file contains no meshes, rig or textures. Blender stays offline.",
    人体材质库: "Material library",
    "在 Bethany 上查看": "View on Bethany",
    打开外观构建器: "Open studio",
    部位: "Region",
    双区对比: "Compare",
    单区查看: "Single",
    复位: "Reset",
    光照合成: "Shaded",
    基础色: "Color",
    平面: "Flat",
    弧面: "Curved",
    拼缝: "Seams",
    跨缝: "Seams",
    右侧对照: "Right ",
    同步光向与毫米比例: "Shared light and scale",
    各看接缝: "Compare seams",
    比例独立: "independent scales",
    侧光: "Side",
    表面层: "Surface",
    恢复: "Reset",
    "拖动画面改变光向，滚轮缩放。切换部位时保持同一观察尺度。":
      "Drag to relight. Scroll to zoom. Scale is shared across regions.",
    "只影响合成预览，原始通道保持不变。":
      "Changes affect the shaded preview only.",
    原始通道: "Channels",
    贴图来源: "Source",
    粗糙度偏移: "Roughness offset",
    纹理特征: "Texture",
    单块边长: "tile size",
    程序纹理: "procedural",
    载入中: "Loading",
    块: "tile",
    区: "regions",
    "程序生成材质。用于比较纹理、反光与比例，不代表人体实测数据。":
      "Procedural examples for comparing detail, gloss and scale. Values are illustrative.",
    "点击下载 512 × 512 WebP 通道。": "Download 512 × 512 WebP maps.",
  };
  const regex = new RegExp(
    Object.keys(labels)
      .sort((a, b) => b.length - a.length)
      .join("|"),
    "gu",
  );
  const original = new WeakMap();
  const attrs = ["title", "aria-label", "placeholder"];
  function update(node) {
    if (
      node.nodeType === Node.TEXT_NODE ||
      node.nodeType === Node.ATTRIBUTE_NODE
    ) {
      const text = node.nodeValue;
      const prev = original.get(node);
      if (!prev && !/\p{Script=Han}/u.test(text)) return;
      const source = prev?.shown === text ? prev.source : text;
      const shown =
        root.lang === "en"
          ? source.replace(regex, (key) => labels[key])
          : source;
      original.set(node, { source, shown });
      if (shown !== text) node.nodeValue = shown;
      return;
    }
    if (
      node.nodeType !== 1 ||
      node.matches("style,script,svg,#language,#marks,#changes")
    )
      return;
    for (const attr of attrs)
      if (node.hasAttribute(attr)) update(node.getAttributeNode(attr));
    if (node.matches("textarea,input")) return;
    node.childNodes.forEach(update);
  }
  function apply(lang) {
    root.lang = lang;
    picker.textContent = lang === "en" ? "中文" : "EN";
    update(root);
  }
  apply(/^zh/i.test(choice || navigator.language) ? "zh-CN" : "en");
  picker.onclick = () => {
    apply(root.lang === "en" ? "zh-CN" : "en");
    try {
      localStorage.setItem("eterna.studio.language", root.lang);
    } catch {}
  };
  new MutationObserver((list) => {
    for (const r of list) {
      if (r.type === "attributes")
        update(r.target.getAttributeNode(r.attributeName) || r.target);
      else r.addedNodes.forEach(update);
    }
  }).observe(document.body, {
    childList: true,
    subtree: true,
    attributeFilter: attrs,
  });
})();
