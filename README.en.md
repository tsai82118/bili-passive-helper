[繁體中文](https://github.com/tsai82118/bili-passive-helper/blob/main/README.md) | [English](https://github.com/tsai82118/bili-passive-helper/blob/main/README.en.md)

# Bilibili Passive Media Helper (`bili-passive-helper`)

A **100% local, passive-by-default, zero-telemetry** Bilibili lossless photo, long image, Live Photo, lossless cover, and clean URL helper UserScript.

Built on the sister architecture of [`wb-passive-helper`](https://github.com/tsai82118/wb-passive-helper), it minimizes automated API risk while solving `@`-suffix image compression, Live Photo extraction, multi-CDN fallback, tracking-parameter cleanup, and Firefox anti-hotlink background viewing. By default it makes **zero extra API requests**—passively inspecting SSR payloads and browser-initiated responses—and provides one-click lossless photo/cover saving, a same-origin background viewer, clean BV/EP/author-space URL copying for external tools (`yt-dlp`), and an opt-in state-aware auto-widescreen mode.

---

## One-Click Install

Recommended with **[Tampermonkey](https://www.tampermonkey.net/)** or the open-source MIT userscript manager **[Violentmonkey](https://github.com/violentmonkey/violentmonkey)** (with `GM_xmlhttpRequest`, `GM_download`, and `GM_openInTab` enabled):

👉 **[Install Latest (`bili-passive-helper.user.js`)](https://raw.githubusercontent.com/tsai82118/bili-passive-helper/main/bili-passive-helper.user.js)**

> Single plain-text `.user.js` file with zero compiled binaries or external build dependencies—easy to audit line by line before installing.

---

## Requirements

- **Browser**: Firefox / Chrome / Edge with Tampermonkey or Violentmonkey installed.
- **yt-dlp** (optional, for videos, bangumi, and post-embedded videos): use alongside **`🔗 複製乾淨網址`**, **`📑 全集網址`**, or **`🎬 複製附帶影片`**. This script **never exports or transmits browser cookies**; standard public videos work unauthenticated, while higher Bilibili streams (`1080P+` / `4K` / `HDR`) depend on your own local `yt-dlp` setup and Bilibili's requirements.

---

## Supported Pages & Features

Supports Bilibili Opus, Dynamic, Read, Video, List, Bangumi, Festival, and Space pages (`www.bilibili.com/opus/*`, `/read/*`, `/video/*`, `/list/*`, `/bangumi/play/*`, `/festival/*`, `t.bilibili.com/*`, `space.bilibili.com/*`, `m.bilibili.com/*`):

International / localized paths are also fully supported: `www.bilibili.com/<locale>/...` (BCP-47 locale prefixes such as `/zh-Hant/video/...` and `/en/opus/...`), `space.bilibili.com/<locale>/<uid>`, `t.bilibili.com/<locale>/...`, and `m.bilibili.com/<locale>/...` are all detected correctly; the **Clean URL** and **Author Space** buttons automatically strip the locale prefix and output the standard prefix-free URLs (ready for `yt-dlp`).

- **Zero Extra API Requests by Default (Passive SSR / API / SPA Engine)**:
  - Scans inline `<script>` SSR payloads (`__INITIAL_STATE__` and `__playinfo__`) and passively listens to Bilibili's own `fetch` / `XMLHttpRequest` responses (explicitly excluding comment `/x/v2/reply`, thumbnail feed `opus/feed/space`, and telemetry endpoints).
  - Handles `history.pushState` / `replaceState` / `popstate` SPA route transitions to prevent stale SSR bleed, includes Firefox Xray Vision (`wrappedJSObject`) unwrapping and 0ms SSR UI refresh, plus DOM fallback extraction across Opus, Dynamic, Read, Video, and Bangumi views.
- **Lossless Original Photo Restoration & Cover Saving**:
  - Strips `@...` resize/transcode suffixes on `*.hdslb.com` / `*.biliimg.com` URLs to restore lossless originals while filtering avatars, emotes, decorations, and decorative dividers (`para_type === 3`).
  - Deduplicates across `i0/i1/i2.hdslb.com` with multi-node fallback, detects long photos and GIFs, and saves lossless covers (`_cover`) on video/bangumi pages.
- **Live Photo Extraction & Format Verification**:
  - Extracts `live_url` and alias fields plus passive album DOM `<video>` fallbacks (explicitly excluding main players and `live.bilibili.com` streams).
  - Protects signed CDN URLs (`isSignedMediaUrl`) from cache-busting parameters on retry and detects `.mov` / `.mp4` / `.webm` extensions from `Content-Type` and file magic bytes.
- **Repost Attribution, Embedded Videos & Clean URL Helpers**:
  - Attributes reposted media (`orig`) to the original author, post date, and post ID, and extracts embedded video cards (`MAJOR_TYPE_ARCHIVE`, `UGC`, `PGC`, `LINK_CARD_TYPE_UGC`, rich text nodes).
  - Copies tracking-free BV/EP URLs (with `?p=` and **`📑 全集網址`** full-series toggling) and clean **`👤 作者空間`** URLs (`https://space.bilibili.com/<UID>`); localized-path links (e.g. `/zh-Hant/video/...`, `/zh-Hant/<uid>`) are automatically de-prefixed to the standard URLs.
- **Same-Origin Background Image Viewer (`#bili_media_viewer=`)**:
  - **`🖼️ 背景開原圖`** opens same-origin `#bili_media_viewer=` bridge tabs instead of passing `blob:` URLs to `GM_openInTab` (avoiding Firefox rejections; strictly restricted to `https://` URLs).
  - Halts Bilibili's SPA at `document-start`, fetches original media with `Referer` / `Origin` headers, validates magic bytes, and supports **fit ↔ 1:1 zoom toggle**, **`Ctrl+S` filename-preserved saving**, **`H` toolbar hide/restore**, **cache-busted reload**, and same-origin `Referer` fallback links.
- **Persistent Download Status Bar & Selective Failure Recovery**:
  - Remains visible during and after downloads (dismissible via `✕` or cleared upon switching posts/videos), displaying a progress bar, adaptive byte units (`B`/`KB`/`MB`/`GB`), sliding-window transfer speed, CDN wait timer, and final summary (total bytes, elapsed time, average speed).
  - Reports exact failed item labels (e.g., `p1`, `p2 Live`) with **`🔄 僅重試失敗項目`** and **`🖼️ 僅在新背景頁面開啟失敗項目`** recovery buttons.
- **Opt-In State-Aware Auto-Widescreen (Off by Default; Clean-Room Vanilla JS)**:
  - Disabled by default and toggled directly via the **`🖥️ 自動寬屏:關` / `開`** button on video/bangumi pages (placed after **`💾 另存封面原圖`**) or from the userscript manager menu; waits `450ms` after player controls mount so native `bpx_player_profile` settles, checks whether the player is already in widescreen / web-fullscreen / fullscreen before clicking to prevent double-toggle shrinkage, defers when `document.hidden`, and respects manual user clicks.
- **Lightbox Auto-Popup, Pure Video Auto-Collapse, Panel Settings Drawer, Downloaded Badges & Local Memory**:
  - On dynamic waterfall feeds (`t.bilibili.com` / `space.bilibili.com`), automatically pops up when encountering album previews, fullscreen lightboxes, inline image viewers (`.bili-album__watch`), or **video/bangumi cards and video links** (focused in viewport or hovered), enabling one-click clean BV/EP & author space URL copying, lossless cover saving, and downloaded markers, then auto-collapsing when leaving media cards.
  - On pure video pages (`https://www.bilibili.com/video/...`), if no button on the helper panel has been clicked, silently auto-collapses into the `Bili ⬇` pill after the configured playback duration (default **8 seconds**; tuned for short ~30–35s clips as well as longer videos; no foreground countdown shown; pauses timing when paused, and clicking any button, opening the settings drawer, or manually re-expanding cancels auto-collapse for that video). Adjust directly from the **`⚙️`** settings drawer (`0`–`600` seconds, or `0` to disable); your preference is persisted via `GM_setValue` across script updates.
  - **Embedded `⚙️` Panel Settings Drawer**: Click **`⚙️`** on the panel title bar (or use the manager menu command) to customize all **13 action buttons**—show/hide checkboxes, within-row reordering (`↑`/`↓`), and cross-row moves (`↓二排`/`↑一排`) with live preview. Empty rows and the row divider hide automatically, cross-tab layout changes sync on focus, and dedicated **"Reset Buttons Only"** / **"Reset All Defaults"** safeguards prevent lockouts.
  - Tracks downloaded items locally (up to `3000` records) with JSON export/merge import, optional right-click/drag unlock, and a 100% `document.createElement` + `textContent` Trusted Types-safe draggable UI.
- **Optional Manual API Lookup (`⚠️ 查API` / `⚠️ 查原博`)**: Strictly manual; protected by per-item deduplication, a 5-second cooldown, and an automatic circuit breaker on HTTP `401/403/412/429`, `passport.bilibili.com` / challenge redirects, or `-352` / `-412` / `-401` / `-101` / `v_voucher` risk signals.

---

## Button & Menu Reference

> [!TIP]
> The table below shows the default two-row order. Click **`⚙️`** on the right side of the panel title bar (or open **Panel Settings** from the userscript manager menu) anytime to toggle visibility, reorder within a row, or move any of the 13 action buttons across rows.

| Button | Description |
| :--- | :--- |
| **`🔗 複製乾淨網址`** / **`(P2)`** | Copies a tracking-free BV / EP / Opus / Dynamic / Read URL (shows current part on multi-P videos). |
| **`📑 全集網址`** | Shown on multi-P video pages (`p > 1`); copies the base BV/av URL without `?p=`. |
| **`👤 作者空間`** | Copies the creator's clean space URL (`https://space.bilibili.com/<UID>`). |
| **`🎬 複製附帶影片`** | Shown on non-video posts with attached/reposted videos; copies clean BV/EP links (prompts if multiple). |
| **`✓ 標記已下載`** / **`✓ 已標記`** | Manually records the current BV / Bangumi / Dynamic / Read item in local downloaded history. |
| **`📋 格式`** | Copies a diagnostic report of clean URLs, video summary, cover, lossless photos, and Live clips to clipboard. |
| **`⚠️ 查API`** / **`⚠️ 查原博`** | *Advanced / Manual*: Single official detail API lookup (5s cooldown + dedupe + circuit breaker; shows `✓ 已就緒` once loaded). |
| **`🖼️ 背景開原圖`** / **`開封面`** | Opens lossless photos or the video cover in same-origin `#bili_media_viewer=` background tabs. |
| **`💾 另存全部照片`** / **`封面原圖`** | Batch-saves all lossless original photos (highlighted `⭐` at 5+ photos) or saves the lossless video cover. |
| **`🎞️ 另存 Live`** | Shown when Live Photos exist; batch-saves all Live short clips (auto-detecting `.mov` / `.mp4`). |
| **`📦 全部另存`** | Shown when both photos and Live clips exist; sequentially downloads all items with per-item failure recovery. |
| **`🖥️ 自動寬屏:關`** / **`開`** | Shown only on video/bangumi pages (placed after `💾 另存封面原圖`); toggles state-aware auto-widescreen in sync with the manager menu (off by default). |
| **`🔓 右鍵解鎖:開`** / **`🔒 關`** | Placed at the trailing right end of the second row (right of auto-widescreen on video/bangumi pages, or right of media action buttons on photo/dynamic pages); toggles image/video right-click unlock (on by default; turn off to restore Bilibili's player pane context menu). |

> [!NOTE]
> **Video Page Behavior Notes:**
> 1. **Auto-Widescreen (Off by Default)**: Toggle via **`🖥️ 自動寬屏:關` / `開`** on video/bangumi pages or the userscript manager menu; checks player mode first to prevent double-toggle shrinkage.
> 2. **Right-Click Unlock vs. Bilibili Player Context Menu (On by Default)**: When enabled, capture-phase propagation on `<video>` elements is stopped so the browser's native context menu appears instead of **Bilibili's built-in video player context menu** (copy timestamp URL, playback stats, mirror, loop, etc.). Click **`🔓 右鍵解鎖:開`** to switch it to **`🔒 右鍵解鎖:關`** (or disable it in the manager menu) anytime to restore Bilibili's player right-click menu.
> 3. **Pure Video Auto-Collapse (Default 8s, Silent Background Timer)**: On `https://www.bilibili.com/video/...`, if no button on the helper panel has been clicked and the settings drawer is closed, the panel silently collapses to `Bili ⬇` after the configured playback duration (`8` seconds by default; paused time is excluded, and clicking any panel button or manually re-expanding cancels auto-collapse for that video). Click **`⚙️`** in the panel title bar to pick `停用(0s)` / `3s` / `5s` / `8s(預設)` / `15s` / `30s` or enter any custom timeout from `0` to `600` seconds—saved persistently via `GM_setValue` without editing code.

### Userscript Manager Menu Commands (`GM_registerMenuCommand`)

- **`⚙️ 面板設定（自訂按鈕顯示/位置・自動收合秒數）`**: Expands the panel and opens the embedded settings drawer (fail-safe recovery even if all action buttons are hidden).
- **`↺ 重置面板設定（還原按鈕預設佈局＋自動收合 8 秒）`**: Confirms and resets both custom button layout and the 8-second auto-collapse default.
- **`🖥️ 切換「影片頁自動寬屏模式」(預設關閉)`**: Toggles the opt-in state-aware auto-widescreen feature.
- **`⚙️ 切換「複製影片網址時自動標記已下載」`**: Toggles auto-marking video items as downloaded upon copying their clean URL (off by default).
- **`🔓 切換解除圖片／影片右鍵限制`**: Enables or disables right-click/drag restriction bypass on media (on by default).
- **`📤 匯出` / `📥 匯入` / `🗂️ 檢視清空「已下載」紀錄`**: Export, merge-import, inspect, or clear the 3,000-entry local downloaded history.
- **`📐 重置懸浮列位置 (回右上角)`**: Resets the floating bar coordinates to top-right (also triggered by double-clicking the panel header).

---

## Filename Convention & Configuration

All downloaded media follow a unified date-stamped filename pattern (reposted media prioritize the original post's author, date, and ID):

```text
Single photo : Bilibili_author_20261214_ID.jpg
Multi-photo  : Bilibili_author_20261214_ID_p1.jpg
Live Photo   : Bilibili_author_20261214_ID_p1_live.mov / .mp4
Video cover  : Bilibili_author_20261214_BVxxxxxxxxxx_cover.jpg
```

- Filenames are sanitized and capped at `160` characters (`MAX_FILENAME_LEN`).

Pure-video auto-collapse timing and custom button layouts are now configured and saved persistently via the **`⚙️`** panel settings drawer; default constants at the top of `bili-passive-helper.user.js` include:

```javascript
const MEDIA_SAVE_AS_DIALOG = false;          // false = save directly to Downloads; true = prompt per file
const PHOTO_RECOMMEND_THRESHOLD = 5;         // Photo count threshold to highlight batch save
const MAX_FILENAME_LEN = 160;                // Max filename length
const MAX_DOWNLOADED_RECORDS = 3000;         // Max local downloaded-post markers (oldest evicted)
const DEFAULT_VIDEO_AUTO_COLLAPSE_MS = 8000; // Default pure-video (/video/...) auto-collapse timeout in ms (configurable in ⚙️)
const MAX_VIDEO_AUTO_COLLAPSE_SEC = 600;     // Max custom auto-collapse duration in seconds (10 minutes)
```

---

## Permissions & Privacy Transparency

This script has **no developer backend, no analytics, and no telemetry**. All saved history, toggles, and panel coordinates remain strictly inside your local userscript manager storage:

- `GM_getValue` / `GM_setValue`: Stores local downloaded records (`bili_downloaded_v1`), floating panel position (`bili_panel_pos_v1`), custom button layout (`bili_btn_layout_v1`), pure-video auto-collapse timeout (`bili_video_auto_collapse_ms_v1`), right-click unlock preference (`bili_unlock_rightclick_v1`), auto-mark video copy toggle (`bili_auto_mark_video_copy_v1`), and opt-in auto-widescreen toggle (`bili_auto_widescreen_v1`).
- `GM_setClipboard`: Copies clean URLs, author space links, diagnostic reports, and JSON backups.
- `GM_registerMenuCommand`: Registers quick toggles and backup actions in the userscript manager menu.
- `GM_openInTab`: Opens same-origin `#bili_media_viewer=` background viewer tabs for original photos, covers, and failed items.
- `GM_download` / `GM_xmlhttpRequest` + `@connect` whitelist (`bilibili.com`, `*.bilibili.com`, `hdslb.com`, `*.hdslb.com`, `biliimg.com`, `*.biliimg.com`, `bilivideo.com`, `*.bilivideo.com`, `bilivideo.cn`, `*.bilivideo.cn`, `akamaized.net`, `*.akamaized.net`): Strictly limited to official Bilibili and media CDN domains—never contacts third-party domains.
- `unsafeWindow`: Passively observes Bilibili's own `fetch` / `XMLHttpRequest` responses and reads `__INITIAL_STATE__` / `__playinfo__` (while isolating background viewer tabs from SPA requests).

---

## Risk Notice & Disclaimer

- This is an independent third-party open-source project unaffiliated with Bilibili Inc. (Shanghai Kuanyu Digital Technology Co., Ltd.); passive extraction does not constitute platform authorization or guarantee compliance with all platform terms.
- This script does not—and does not attempt to—bypass charging-only, VIP, or paid content access controls. Users are solely responsible for verifying copyright and lawful usage of any downloaded media.
- No guarantee is made against account risk checks, challenges, or restrictions—especially when manually clicking **`⚠️ 查API`**, which issues an additional same-origin request. Redact any personal or sensitive details before sharing `📋 格式` reports or exported JSON files.
- Read the complete terms and liability notice in **[LEGAL_NOTICE.md](https://github.com/tsai82118/bili-passive-helper/blob/main/LEGAL_NOTICE.md)**.

---

## 🤝 Contributions & Credits

See [CONTRIBUTORS.md](https://github.com/tsai82118/bili-passive-helper/blob/main/CONTRIBUTORS.md) for detailed roles and the license boundary audit:

### Author & Maintainer

- **[@tsai82118](https://github.com/tsai82118)** — Project owner, Passive-First specification, original sister architecture from [`wb-passive-helper`](https://github.com/tsai82118/wb-passive-helper), real-world Firefox testing, `/opus/*` DOM & `__INITIAL_STATE__` diagnostics, feature direction (auto-widescreen, author space URL copy), and acceptance verification.

### AI Co-Development

- **Google Gemini (AI Coding Assistant)** — Implemented `bili-passive-helper.user.js` from scratch aligned with `wb-passive-helper` (pure vanilla JS, zero dependencies, 100% Trusted Types safe without `innerHTML`): passive `fetch`/`XHR` & SSR/SPA ingestion with Firefox Xray (`wrappedJSObject`) support and 0ms SSR UI refresh fix; lossless `@`-suffix stripping & multi-node `hdslb.com` fallback; Live Photo extraction with signed-URL protection & magic-byte extension detection; repost (`orig`), embedded video, clean BV/EP & clean `space.bilibili.com/<UID>` author URL helpers; rate-limited manual API lookup with anti-risk circuit breaker; same-origin background viewer, resumable batch download engine & Bilibili-themed draggable UI; clean-room opt-in state-aware auto-widescreen module; and Node.js automated verification tests.
- **Local Coding Agent (Antigravity)** — Applied verified local patches, ran syntax/safety checks, and prepared repository packaging & GitHub release workflow.
- **OpenCode / Meta Muse Ember 1.1** — Handles final pre-publish audit against `AGENTS.md`, local Git repository initialization, commit/push workflows, and GitHub release publishing.

### Architectural Lineage & Ecosystem

- **[tsai82118/wb-passive-helper](https://github.com/tsai82118/wb-passive-helper)** (MIT) — Sister project and direct architectural foundation.
- **[yt-dlp/yt-dlp](https://github.com/yt-dlp/yt-dlp)** *(Companion CLI tool; no code vendored)* — Recommended external downloader for clean BV/EP video URLs.

> **Clean-Room License Note:** Released under pure **MIT License** with zero third-party code vendored or copied (including from modified-MIT community suites such as `Bilibili-Evolved`; all features including opt-in auto-widescreen are independently written in vanilla JS).

---

## License

Licensed under the [MIT License](https://github.com/tsai82118/bili-passive-helper/blob/main/LICENSE).
