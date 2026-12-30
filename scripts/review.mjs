/** Inspect changed Git objects without following links or printing file contents. */
import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";
const base = process.argv[2];
if (!/^[0-9a-f]{40}$/.test(base)) throw Error("Expected a base commit SHA");
const git = (...args) =>
  execFileSync("git", args, { maxBuffer: 8 * 1024 * 1024 });
const diff = git(
  "diff",
  "--no-ext-diff",
  "--no-renames",
  "--raw",
  "--no-abbrev",
  "-z",
  base,
  "HEAD",
)
  .toString()
  .split("\0");
const attention = new Set(),
  blockers = new Set();
let count = 0;
for (let i = 0; i < diff.length - 1; i += 2) {
  const [, mode, , blob, status] = diff[i].split(" ");
  const file = diff[i + 1];
  count++;
  if (
    /^(\.github\/|scripts\/|package.*\.json$|tsconfig\.json|GOVERNANCE|SECURITY|LICENSE|ASSETS)/i.test(
      file,
    )
  )
    attention.add(
      "Check ownership, permissions, dependencies and release effects.",
    );
  if (/^(app\/model\.ts|docs\/format\.md)$/.test(file))
    attention.add("Review save compatibility and migration.");
  if (/^tests\//.test(file))
    attention.add(
      "Check that test coverage and reference expectations are preserved.",
    );
  if (status === "D") {
    attention.add("Verify removal and rollback.");
    continue;
  }
  if (mode !== "100644" && mode !== "100755") {
    blockers.add("Link, submodule or unexpected mode.");
    continue;
  }
  if (
    /(^|\/)(\.env[^/]*|\.npmrc|\.netrc|node_modules|dist|artifacts)(\/|$)|\.(pem|p12|key|blend\d*|fbx|glb|gltf|abc|exr|uasset|wav|mp[34]|mov|zip)$/i.test(
      file,
    )
  )
    blockers.add(
      "Private configuration, build outputs or unsupported source media.",
    );
  if (Number(git("cat-file", "-s", blob)) > 2 * 1024 * 1024) {
    blockers.add("File over 2 MiB.");
    continue;
  }
  const bytes = git("cat-file", "blob", blob);
  if (/\.(png|jpe?g|webp|svg)$/i.test(file)) {
    attention.add("Check artwork, provenance and metadata.");
    if (!/\.svg$/i.test(file)) continue;
  }
  if (bytes.includes(0)) blockers.add("Unexpected binary object.");
  const code = bytes.toString();
  if (
    /-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----|(?:\/Users\/|\/home\/|[A-Z]:[\\/]Users[\\/])[^/\\\s]+[\\/]/i.test(
      code,
    )
  )
    blockers.add("Possible private key or personal filesystem path.");
  if (
    /^app\//.test(file) &&
    /\b(fetch|WebSocket|XMLHttpRequest|sendBeacon|eval)\s*\(/.test(code)
  )
    attention.add(
      "Review browser network access or dynamic code before merging.",
    );
}
const lines = [
  "## Automated change review",
  count +
    " changed paths. " +
    blockers.size +
    " blocking categories. " +
    attention.size +
    " follow-up categories.",
  ...Array.from(blockers, (msg) => "- **Blocked** " + msg),
  ...Array.from(attention, (msg) => "- **Inspect** " + msg),
  "Automated checks do not certify rights, appearance or translation quality.",
];
console.log(lines.join("\n"));
if (process.env.GITHUB_STEP_SUMMARY)
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join("\n") + "\n");
if (blockers.size) process.exitCode = 1;
