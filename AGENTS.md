# Project Agent Guidelines

## Mandatory Pre-Commit Audit (Anti-Drift Gate)
Before reporting a task as complete or creating a commit, you MUST perform all checks below:
1. Re-read every numbered requirement in the user's prompt one by one.
2. Run `git diff` (and `git status`) and map each requirement to the exact file and line range changed. If any requirement was skipped or only partially edited, fix it before proceeding.
3. Never weaken or bypass the core security & safety guardrails listed below.
4. Run syntax, encoding, and privacy checks before committing (`node --check .\bili-passive-helper.user.js`, UTF-8 without BOM + LF verification, and sensitive-string scan) and report exact pass/fail output.

## Repository-Specific Guardrails
- **Encoding & Line Endings:**
  - All text files (`.user.js`, `.md`, `.yml`, `.gitignore`, `LICENSE`): **UTF-8 without BOM + LF**.
- **Passive-First & Account Safety:**
  - NEVER add automatic or background Bilibili API requests on page load, scroll, or SPA navigation.
  - NEVER export or transmit user cookies (`SESSDATA`, `bili_jct`, `DedeUserID`, `buvid*`).
  - NEVER bypass charging-only, VIP, or paid content access controls.
  - Keep `⚠️ 查API` / `⚠️ 查原博` strictly manual-only with per-post deduplication, 5s cooldown, and circuit-breaker protection on HTTP `401`/`403`/`412`/`429`, `passport.bilibili.com`/login/captcha/geetest redirects, and JSON risk signals (`-352`, `-412`, `-401`, `-101`, `v_voucher`).
- **Zero Telemetry & Minimal `@connect`:**
  - NEVER add developer backends, analytics, or wildcard `@connect *`. Keep `@connect` strictly limited to the 12 official Bilibili/CDN domains in `bili-passive-helper.user.js` (`bilibili.com`, `*.bilibili.com`, `hdslb.com`, `*.hdslb.com`, `biliimg.com`, `*.biliimg.com`, `bilivideo.com`, `*.bilivideo.com`, `bilivideo.cn`, `*.bilivideo.cn`, `akamaized.net`, `*.akamaized.net`).
- **Trusted Types CSP Compliance & Viewer Security:**
  - NEVER introduce `DOMParser`, `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval`, or `new Function` in `bili-passive-helper.user.js`.
  - Keep `#bili_media_viewer=` restricted strictly to `https://` URLs and clear any `createDownloadStatusReporter` heartbeat intervals in `finally`.
- **Media Integrity, Auto-Widescreen & Privacy Hygiene:**
  - Preserve `isSignedMediaUrl` protection: NEVER append `download_timestamp` to signed video CDN URLs (`bilivideo.com`, `bilivideo.cn`, `akamaized.net`, or signed query parameters).
  - Keep opt-in auto-widescreen default OFF, state-aware (check existing wide/web/full mode before clicking), deferred when `document.hidden`, and written clean-room in pure vanilla JS.
  - Maintain pure MIT clean-room license boundary: NEVER copy or vendor code from `Bilibili-Evolved` or other modified-license projects.
  - Keep filenames sanitized and capped at `MAX_FILENAME_LEN` (160 chars).
  - Keep Traditional Chinese wording consistent (`未登入`, not `免登入`).
  - NEVER commit local `.html` / SingleFile captures, `SESSDATA` / `bili_jct` / `DedeUserID`, personal UIDs/handles, exported record JSONs, cookies, or hardcoded local paths (`C:\Users\...`).

## Git Commit & Attribution Rules
- NEVER modify `git config user.name` or `git config user.email`.
- NEVER invent unverified `@users.noreply.github.com` addresses.
- Append ONLY the git trailer(s) matching the tool/harness actually contributing to that commit (separated by a blank line at the end of the commit message).
- NEVER copy unrelated tools' trailers from the reference table into a commit unless they actually contributed or the user explicitly specifies them.

### Approved Trailer Reference (Use ONLY Applicable Identities)
- **Gemini Code Assist / Web Architecture & Code Collaboration**:
  Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>
- **Gemini CLI**:
  Co-authored-by: gemini-cli[bot] <218312386+gemini-cli[bot]@users.noreply.github.com>
- **Antigravity (Google DeepMind)**:
  Co-authored-by: Antigravity (Google DeepMind) <noreply@google.com>
- **OpenCode (Meta Muse Ember 1.1)**:
  Co-authored-by: opencode-agent[bot] <219766164+opencode-agent[bot]@users.noreply.github.com>
  Co-authored-by: Meta Muse Ember 1.1 <noreply@meta.ai>
- **OpenAI Codex (Local CLI / Connector)**:
  Co-authored-by: chatgpt-codex-connector[bot] <199175422+chatgpt-codex-connector[bot]@users.noreply.github.com>
