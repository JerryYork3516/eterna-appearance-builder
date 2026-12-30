# Appearance component / 外观组件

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
