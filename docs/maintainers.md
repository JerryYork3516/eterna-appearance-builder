# Release and configuration checklist / 发布与配置

This is a target policy. Confirm actual settings in GitHub before each release.

- Use a single public repository. Keep `main` as the only long-lived branch. Enable Issues, Discussions, squash-only merge and deletion of merged branches. Confirm the owner has admin access and each CODEOWNERS entry has write access.
- Protect `main` after bootstrap. Require a PR, up-to-date `appearance-check`, and resolved conversations. Disallow force push and deletion. Enforce for administrators. Set zero required approvals while the project has one maintainer. Record any platform exceptions and emergency bypass in the release notes. An administrator with settings access can still alter policy. Revisit independent reviews per [governance](../GOVERNANCE.md).
- Use GitHub-hosted Linux runners. The check job has read-only access and no persistent credentials. Never run forks on personal machines. No secrets in PR checks. Allow deployments from trusted main only. Only the Pages deployment job receives Pages write access and OIDC. Use Pages with GitHub Actions as the source. If the owner or platform needs first-time contributor approval, inspect workflow changes before approving any run.
- Check all 12 locales, Arabic RTL, variable signatures, language persistence and mobile screenshots. Record translation review per [guide](translations.md).
- For intentional artwork updates, compare every preset before and after. Calculate SHA-256 of the UTF-8 SVG from `portrait(preset)` for each reviewed preset in `tests/portraits.json`. Attach screenshots and explain each change. Do not adjust expectations just to clear a failure.
- For a stable release, bump the SemVer version and lockfile, update the changelog, review assets and permissions, merge the PR, verify a fresh clone with Node 24, run checks and open the public demo. Create an annotated `vMAJOR.MINOR.PATCH` tag on that verified commit. Keep existing tags immutable.
- If a deployment fails, retain the last working site. Revert the faulty commit through a reviewed PR, let CI redeploy and check the demo and JSON round trip. For an urgent disclosure, stop publishing, rotate any exposed credential immediately and follow [security reporting](../SECURITY.md).

## 中文

这里记录目标配置，实际权限以 GitHub 回读为准。仅保留 main 长期主线，启用问题、讨论、压缩合并和合并后删除本仓短分支。首个提交后，要求 PR、最新 appearance-check 和解决讨论，禁止强推与删除。管理员也受保护，单人阶段批准人数设为零，管理员仍有能力修改设置。平台限制、绕过操作和修复原因都要留档。

外部贡献只在 GitHub 托管环境进行只读检查，不提供密钥。Pages 只部署可信主线。检查 12 种语言、阿拉伯语方向和截图。美术基线变更需逐个预设对照并说明原因。新版本先同步版本号和更新记录，再从干净克隆检查构建、演示和存档。确认后创建带注释的语义版本标签。回退走撤销 PR，重新部署并复核，不移动历史标签。
