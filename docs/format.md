# Appearance component / 外观组件

## 3D editor · 三维编辑器

The web character has a separate JSON format. Use the returned record as the saved file. Open the [studio](https://jerryyork3516.github.io/eterna-appearance-builder/classic.html) and wait for the preview to load before using this local console example.

```js
const before = window.eterna.record()
window.eterna.preview({changes: {hairCurl: 25, cornerY: 8}})
const edited = window.eterna.accept()
window.eterna.restore(before)
```

A record has `schema` equal to `eterna.studio04/Mira`, `residentId` equal to `mira`, and a `parameters` object. The default has 82 parameters. Individual left and right edits can add fields. Values are integers in the range for that control, except for six-digit hex color strings. A preview must be accepted or cancelled before saving. Use `cancel()`, `undo()` and `redo()` on the same API. Camera, undo history, images and geometry are outside the record.

The browser accepts files up to 64,000 bytes. Use the original editor to reopen other characters. Workshop-specific extras require the workshop. A partial record uses default values for missing controls. A preview only touches listed controls. The two formats on this page are separate.

三维存档由格式名、居民 ID 和外观参数组成，左右分开修改时可以增加单侧参数。保存前先保留或放弃试调。导入旧档时缺失字段取默认值。三维档案不携带网格、镜头或撤销历史，不能作为二维档案打开。

## Illustrated editor · 2D

The versioned JSON envelope contains exactly `schema` and `appearance`. A host stores this slice inside one project revision. Keep identity, policies, permissions, language, camera and undo history out of the file. Validate edits against the host's allowed controls before persisting. The public demo is a standalone client. No private project integration is claimed.

同一项目的两个模式只操作一份外观状态。接入方负责权限和版本，导入时先验证完整内容，再一次性应用。示例只演示外观分量，不包含完整的居民工程。

```json
{
  "schema": "eterna.appearance/1",
  "appearance": {
    "preset": "Mira",
    "skin": 2, "hair": 0, "iris": 1, "shirt": 0,
    "width": 0, "eyes": 12, "mouth": 14, "brow": 12, "nose": 5, "jaw": 0
  }
}
```

Use `validate`, `encode`, `decode` and `historyOf` from [model.ts](../app/model.ts). Give [portrait.ts](../app/portrait.ts) a unique alphabetic SVG namespace per portrait. Preset IDs are Mira, Noel, Iris and Rei. Swatches use integer indices 0–5. Six shape controls use integers from −50 to 50. Unknown fields, extra keys, invalid types, unsupported versions and files over 16 KiB are rejected. A failed import keeps prior edits. The editor accepts no URLs, markup or executable content in a look.

预设名和字段名不翻译。颜色编号 0–5，六项形状参数为 −50 到 50 的整数。版本不匹配、缺少字段、多余字段或超出范围时保持原状。改变预设含义、调色板顺序或范围之前需新建格式版本，保留旧文件的迁移测试。
