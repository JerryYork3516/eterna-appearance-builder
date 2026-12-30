# Contributing / 参与贡献

Start with [help wanted](https://github.com/JerryYork3516/eterna-appearance-builder/issues?q=is%3Aopen+label%3A%22help+wanted%22). Leave a comment describing the small change you plan. For a new file format, runtime dependency or public API, first follow [governance](GOVERNANCE.md).

1. Fork, branch from current `main` as `feat/topic`, `fix/topic`, `docs/topic` or `i18n/locale-topic`. Keep one change per pull request.
2. Use Node 24, npm and stable Google Chrome. Run `npm ci --ignore-scripts`, then `npm start` for a loopback preview.
3. Edit the source in `app/`. Format touched files with the installed Prettier. Run `npm run check`. Never commit build output or the browser profile.
4. Include before and after examples on desktop and mobile. Test language switching, an old save and undo. Visual changes require review before updating vector expectations in `tests/portraits.json`. Explain any change in generated SVG. See [maintenance](docs/maintainers.md).
5. Open a PR with the result, limitations and rollback. Check the automated review summary and resolve findings before squash merge. Delete the short branch after merge.

Artists can send original color studies, small synthetic JSON recipes or screenshots in [Discussions](https://github.com/JerryYork3516/eterna-appearance-builder/discussions). Include provenance and intended terms. Translators can submit a [translation issue](https://github.com/JerryYork3516/eterna-appearance-builder/issues/new/choose) without touching code. A maintainer can turn these into a patch and credit your chosen public handle with your permission. Submit only work you are entitled to contribute under the repository terms. Separate third-party material requires review and a register entry before merging.

## 中文

从 [新手任务](https://github.com/JerryYork3516/eterna-appearance-builder/issues?q=is%3Aopen+label%3A%22good+first+issue%22) 选一项，留言认领。从最新主线 Fork 后建立短分支，使用上面的功能、修复、文档或翻译前缀。运行本地检查并附可复现步骤、前后对照、未测事项与回退方法。不要提交构建目录或真实身份资料。改动存档、公共接口或引入运行依赖前先讨论。查看自动审阅摘要，解决问题后压缩合并并清理本仓短分支。

美术可以在讨论区分享原创配色、示例参数和效果图，注明来源和授权范围。翻译可直接提问题并附建议措辞。获得本人同意后，维护者可在合并说明中署名。提交内容须有权按项目条款贡献。
