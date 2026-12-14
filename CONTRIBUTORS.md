# Contributors / 貢獻者名單

## Project Maintainer / 專案作者與維護者

- **Peter Tsai ([`@tsai82118`](https://github.com/tsai82118))**
  - 專案發起、Passive-First 安全原則與各頁面（影片／番劇／Opus／動態／專欄／燈箱）互動規格制定；源自 [`wb-passive-helper`](https://github.com/tsai82118/wb-passive-helper) 之原始姊妹架構設計；Firefox 實機驗證、`/opus/*` 頁面 DOM 選擇器與 F12 `__INITIAL_STATE__` 診斷回報、選配自動寬屏與作者空間快捷需求提出及最終驗收。
  - Project originator and maintainer; defined the Passive-First safety principles and page interaction specs (Video / Bangumi / Opus / Dynamic / Read / Lightbox); designed the original sister architecture from [`wb-passive-helper`](https://github.com/tsai82118/wb-passive-helper); performed real-world Firefox testing, `/opus/*` DOM & `__INITIAL_STATE__` diagnostics, feature direction (auto-widescreen, author space URL copy), and final acceptance verification.

## AI Co-Authors & Engineering Assistants / AI 共同開發者

- **Google Gemini（AI 協作開發）**
  - 對齊 `wb-passive-helper` 架構，以純原生 JavaScript、零外部依賴、100% Trusted Types 安全（全程零 `innerHTML`）從頭實作 `bili-passive-helper.user.js`；實作被動 `fetch`/`XHR` 與 SSR／SPA 攔截引擎（含 Firefox Xray Vision `wrappedJSObject` 解包與開頁 0ms 即時重繪）、無損 `@...` 後綴剝除與 `i0/i1/i2.hdslb.com` 多節點備援、Live Photo 實況短片擷取（含簽名 CDN 保護與魔術位元組偵測）、轉發原博／附帶影片／乾淨 BV・EP・作者空間網址產生器、含 5 秒冷卻與風控熔斷的手動 API 補查、同源 `#bili_media_viewer=` 背景檢視器、進度條與失敗恢復引擎、純原生狀態感知自動寬屏模組，以及 Node.js 自動化驗證測試。
  - Implemented `bili-passive-helper.user.js` from scratch aligned with `wb-passive-helper` (pure vanilla JS, zero external dependencies, 100% Trusted Types safe without `innerHTML`): passive `fetch`/`XHR` & SSR/SPA ingestion (with Firefox Xray `wrappedJSObject` unwrapping and 0ms SSR refresh), lossless `@`-suffix stripping & `i0/i1/i2.hdslb.com` multi-node fallback, Live Photo extraction with signed-URL protection & magic-byte extension detection, repost (`orig`) / embedded video / clean BV・EP・`space.bilibili.com/<UID>` URL helpers, rate-limited manual API lookup with anti-risk circuit breaker, same-origin `#bili_media_viewer=` background viewer, resumable batch download status bar, clean-room opt-in state-aware auto-widescreen module, and Node.js automated verification tests.

- **Antigravity (Google DeepMind)**
  - 依補丁規格套用本機程式碼修改、Alignment 更新 Userscript 發佈 Metadata（`@homepageURL`、`@supportURL`、`@downloadURL`、`@updateURL` 與三語 `@description`）、執行語法／Trusted Types／UTF-8 無 BOM + LF／隱私稽核，並整理雙語說明與 GitHub 倉庫治理文件。
  - Applied verified local patches, aligned Userscript release metadata (`@homepageURL`, `@supportURL`, `@downloadURL`, `@updateURL`, and trilingual `@description` fields), ran syntax/Trusted Types/UTF-8 no-BOM + LF/privacy audits, and prepared bilingual documentation and GitHub repository governance files.

- **OpenCode / Meta Muse Ember 1.1**
  - 負責依據 `AGENTS.md` 進行發佈前最終檢核、Git 倉庫初始化、Commit／Push 推送與 GitHub Release 發佈作業。
  - Handles final pre-publish verification against `AGENTS.md`, local Git repository initialization, commit/push workflows, and GitHub release publishing.

> **Attribution Note:** AI-assisted commits in this repository may include the following trailers for transparent attribution and GitHub UI recognition (use only trailers matching the tools that actually contributed to a given commit):
> - `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`
> - `Co-authored-by: gemini-cli[bot] <218312386+gemini-cli[bot]@users.noreply.github.com>`
> - `Co-authored-by: Antigravity (Google DeepMind) <noreply@google.com>`
> - `Co-authored-by: opencode-agent[bot] <219766164+opencode-agent[bot]@users.noreply.github.com>`
> - `Co-authored-by: Meta Muse Ember 1.1 <noreply@meta.ai>`

## Architectural Lineage, Ecosystem & License Boundary Audit / 專案關聯與授權邊界稽核

| 專案 / 工具 (Project / Tool) | 關聯性質 (Relationship) | 是否含其程式碼 (Vendored Code) | 授權影響 (License Impact) |
| :--- | :--- | :--- | :--- |
| **[tsai82118/wb-passive-helper](https://github.com/tsai82118/wb-passive-helper)** | 架構原型與姊妹專案（沿用 Passive-First、下載與失敗恢復引擎、同源背景檢視器、懸浮列 UX） | 同作者架構延伸 | 同為純 **MIT License** |
| **[yt-dlp/yt-dlp](https://github.com/yt-dlp/yt-dlp)** | 下游配合工具（影片／番劇／動態附帶影片乾淨網址的工作流搭配） | ❌ 無（No code vendored） | 無影響（No license impact） |
| **[the1812/Bilibili-Evolved](https://github.com/the1812/Bilibili-Evolved)** | 僅作問題分析參考（觀察 `default-mode` 雙重切換縮回小窗原因，以及評估後決定不採納 `image-resolution`） | ❌ 零程式碼引用（自動寬屏為純原生從零重寫） | 不受其修改版 MIT 限制，本專案維持純 **MIT License** |

- **授權純淨聲明 / Clean-Room License Statement**:
  - 本專案以純 **MIT License** 發佈，未引用或複製任何第三方開源專案程式碼（包含 `Bilibili-Evolved` 等社群套件）；所有模組（含選配狀態感知自動寬屏）皆以純原生 JavaScript 從零獨立實作。
  - This project is released under pure **MIT License** with zero third-party code copied or vendored (including from modified-MIT suites such as `Bilibili-Evolved`); all modules, including opt-in state-aware auto-widescreen, are implemented clean-room from scratch in vanilla JavaScript.
