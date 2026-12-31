# Translation guide / 翻译指南

The 3D editor has draft Simplified Chinese and English controls in [language.js](../studio/language.js). Test both on a changed look. Keep parameter keys and JSON untouched. Some diagnostics and local text commands are in Chinese. The 12-locale table below covers the separate illustrated editor.

三维版有简中和英文界面初稿，尚未完成母语校对。以下 12 种语言覆盖二维编辑器。

## Portrait editor

[Open the language links](quickstart.md). English is the source and final fallback. The editor tries the URL preference, saved choice and browser languages in that order. Regional variants fall back to their family. Chinese uses script or region and Portuguese defaults to pt-BR. Arabic uses RTL. Manual selection persists locally when browser storage is available.

| Locale | UI | Quick start | Independent language review |
| --- | --- | --- | --- |
| en · English | Draft | Draft | Pending |
| zh-CN · 简体中文 | Draft | Draft | Pending |
| zh-TW · 繁體中文 | Draft | Draft | Pending |
| ja · 日本語 | Draft | Draft | Pending |
| ko · 한국어 | Draft | Draft | Pending |
| fr · Français | Draft | Draft | Pending |
| de · Deutsch | Draft | Draft | Pending |
| es · Español | Draft | Draft | Pending |
| pt-BR · Português (Brasil) | Draft | Draft | Pending |
| it · Italiano | Draft | Draft | Pending |
| ru · Русский | Draft | Draft | Pending |
| ar · العربية | Draft | Draft | Pending |

1. Report the locale, stable key, context and proposed text. Edit [locales.ts](../app/locales.ts) and [quickstart.md](quickstart.md) together. Keep `{n}` and `{name}`, JSON keys, asset IDs, paths and code unchanged.
2. Use concise verbs and locale-native punctuation. Test 0, 1, 2, 3, 12 and 21 via Intl. Include applicable plural forms. The RTL layout mirrors controls, preserving the portrait's physical sides.
3. Run `npm run check` and inspect a narrow screenshot and a desktop screenshot. Update review status only with consent, locale, reviewer and a link to the reviewed commit.

| Key | Meaning | 简中 |
| --- | --- | --- |
| creator | Everyday controls | 简易 |
| designer | Additional shape controls | 专业 |
| original | Unedited selected preset | 原版 |
| jaw | Jaw shape | 下颌形状 |
| iris | Iris color | 瞳色 |

12 种界面和快速开始均为待校对初稿。提交语言、键名、出现位置、建议措辞及手机截图即可。不要翻译路径、预设标识、存档字段或代码。检查地区回退、复数、数字、变量和从右向左布局。人工校对另记版本和授权署名。
