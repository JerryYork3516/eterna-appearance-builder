# Release and configuration checklist / 发布与配置

This is a target policy. Confirm actual settings in GitHub before each release.

- Use a single public repository. Keep `main` as the only long-lived branch. Enable Issues, Discussions, squash-only merge and deletion of merged branches. Confirm the owner has admin access and each CODEOWNERS entry has write access.
- Protect `main` after bootstrap. Require a PR, up-to-date `change-review` and `appearance-check`, and resolved conversations. Disallow force push and deletion. Enforce for administrators. Set zero required approvals while the project has one maintainer. Record any platform exceptions and emergency bypass in the release notes. An administrator with settings access can still alter policy. Revisit independent reviews per [governance](../GOVERNANCE.md).
- Use GitHub-hosted Linux runners. The check job has read-only access and no persistent credentials. Never run forks on personal machines. No secrets in PR checks. Allow deployments from trusted main only. Only the Pages deployment job receives Pages write access and OIDC. Use Pages with GitHub Actions as the source. If the owner or platform needs first-time contributor approval, inspect workflow changes before approving any run.
- Check all 12 locales, Arabic RTL, variable signatures, language persistence and mobile screenshots. Record translation review per [guide](translations.md).
- For intentional artwork updates, compare every preset before and after. Calculate SHA-256 of the UTF-8 SVG from `portrait(preset)` for each reviewed preset in `tests/portraits.json`. Attach screenshots and explain each change. Do not adjust expectations just to clear a failure.
- For a stable release, bump the SemVer version and lockfile, update the changelog, review assets and permissions, merge the PR, verify a fresh clone with Node 24, run checks and open the public demo. Create an annotated `vMAJOR.MINOR.PATCH` tag on that verified commit. Keep existing tags immutable.
- If a deployment fails, retain the last working site. Revert the faulty commit through a reviewed PR, let CI redeploy and check the demo and JSON round trip. For an urgent disclosure, stop publishing, rotate any exposed credential immediately and follow [security reporting](../SECURITY.md).

## 中文

这里记录目标配置，实际权限以 GitHub 回读为准。仅保留 main 长期主线，启用问题、讨论、压缩合并和合并后删除本仓短分支。首个提交后，要求 PR、最新 change-review 和 appearance-check，且讨论已解决，禁止强推与删除。管理员也受保护，单人阶段批准人数设为零，管理员仍有能力修改设置。平台限制、绕过操作和修复原因都要留档。

外部贡献只在 GitHub 托管环境进行只读检查，不提供密钥。Pages 只部署可信主线。检查 12 种语言、阿拉伯语方向和截图。美术基线变更需逐个预设对照并说明原因。新版本先同步版本号和更新记录，再从干净克隆检查构建、演示和存档。确认后创建带注释的语义版本标签。回退走撤销 PR，重新部署并复核，不移动历史标签。


## Automated review / 自动审阅

For each PR, inspect the Actions summary for the current revision. The two required checks use GitHub Actions. GitHub's default CodeQL analysis reports separately for JavaScript, TypeScript and Actions. Confirm the results for affected languages. Recheck when the head changes. Do not enable unattended merging.

- `change-review` compares the proposed merge against its base. It blocks unsupported media, private configuration, links, unexpected binaries, files over 2 MiB and selected key or local path patterns. Run locally on your own committed changes with `node scripts/review.mjs "$(git rev-parse origin/main)"`. Keep unrelated private files out of Git before pushing. A PR check cannot undo a disclosure.
- **Inspect** items are review prompts. Check altered automation against the base workflow, verify permissions and record a reason for accepting each category in the PR or squash message. Never treat PR-provided checks alone as trusted evidence. Keep decisions outside the existing authorization with the owner.
- `appearance-check` runs the editor, language, layout and save-file checks. The review does not certify an asset's provenance or replace native-language proofreading.

每次提交后重新核对差异、Actions 摘要和相应的 CodeQL 报告。change-review 拦截部分私有配置、原始媒体、异常文件和路径。标为 Inspect 的项目由维护者或授权助手结合主线复核，记录处理依据。appearance-check 验证编辑、语言、布局和存档。规则无法保证找出所有敏感信息，推送前仍须检查。禁止无人值守自动合并。

## 3D editor release checks / 三维版检查

- Check the proposed web packets and image metadata locally, then verify each asset against [the provenance list](../ASSETS.md). Keep private generators, raw sources, captured audio, unrelated files and private service addresses outside both Git and the hosted build.
- Run `npm run check` in a clean checkout with Node 24 and Chrome. Check Face, Body and Materials on the deployed version, including the same-tab return. Run `EAB_DEMO=https://jerryyork3516.github.io/eterna-appearance-builder/ npm run test:studio` for the online checks. The browser tests use a software GPU where necessary. They do not establish hardware performance or artistic quality.
- 先核对模型包、图片元数据与来源，再提交。网页检查需覆盖面部、全身和材质库往返，代码检查不能替代实机查看。回退时按已验证提交整体恢复页面与配套数据。

## Preview inventory

Continue on the same editor and entry URL. Use a short Git branch for each change and a SemVer tag for an approved release. Treat the application version, file schema and resident assets as separate versions. Open the saved v0.2 fixture in the current editor before release. Preserve the existing storage keys and the material viewer return path.

After `npm run build`, compare `dist/preview-manifest.json` across revisions. Its `contentSha256` covers the compact JSON array of ordered file paths, byte counts and SHA-256 values for the web model and texture files only. A branding change must preserve this digest. The inventory contains no original masters and cannot authorize film export. For rollback, redeploy a verified revision with its corresponding assets after review.

Run `npm run test:studio` on each revision. Keep the initial screenshot and frame digest from `artifacts/neutral.*` outside Git. Use a clean browser with the same viewport, lighting, camera and rendering backend. Inspect visual differences even when parameters agree. Different graphics drivers can change pixels.

同一入口持续迭代。发布号、存档格式、资产版本分别维护。核对旧档、同机位截图与网页资源摘要。构建清单只记录网页模型与贴图，不能替代影视母版。保留每轮对照到项目外的审查目录，回退时整套恢复已核验版本与配套资源。
