# Contributing to `bili-passive-helper`

感謝你對本專案的興趣！在開立 Issue 或提交 Pull Request 前，請先閱讀本文件，確認問題與變更是否符合本專案的維護範圍、安全原則與純 MIT 授權邊界。

Thank you for your interest in this project! Before opening an issue or submitting a pull request, please read this document to make sure your contribution aligns with the project's scope, safety principles, and clean-room MIT licensing boundary.

## 1. 維護範圍 / Project Scope

本倉庫**僅維護單檔純文字瀏覽器 UserScript (`bili-passive-helper.user.js`) 與相關文件**，包含：

This repository maintains **the single-file plain-text UserScript (`bili-passive-helper.user.js`) and its documentation only**, including:

- 純被動讀取頁面內嵌 SSR JSON（`__INITIAL_STATE__`、`__playinfo__`）、B 站 Web API 回應（`fetch` / `XMLHttpRequest`）與 Opus／動態／專欄／影片／番劇 DOM 兜底解析。
  - Passive extraction of inline SSR JSON (`__INITIAL_STATE__`, `__playinfo__`), Bilibili Web API responses (`fetch` / `XMLHttpRequest`), and Opus/Dynamic/Read/Video/Bangumi DOM fallback metadata.
- 無損原圖還原（`@...` 後綴剝除與 `i0/i1/i2.hdslb.com` 多節點備援）、影片無損封面、Live Photo 擷取與簽名 CDN 保護、轉發原博（`orig`）與附帶影片歸屬，以及乾淨 BV/EP/作者空間網址產生器。
  - Lossless original photo restoration (`@`-suffix stripping and `i0/i1/i2.hdslb.com` fallback), lossless video covers, Live Photo extraction with signed-CDN protection, repost (`orig`) and embedded video attribution, and clean BV/EP/author-space URL helpers.
- 同源背景檢視分頁（`#bili_media_viewer=`）、常駐下載進度與速度狀態列、批次失敗逐項標註與選擇性重試／背景開啟、選配狀態感知自動寬屏（預設關閉）及本機已下載紀錄。
  - Same-origin background viewer tabs (`#bili_media_viewer=`), persistent download progress & speed status bar, per-item failure reporting with selective retry / selective background open, opt-in state-aware auto-widescreen (off by default), and local downloaded history.

### Upstream software issues / 上游軟體問題

本專案**不負責修復嗶哩嗶哩（Bilibili）平台端限制、瀏覽器、腳本管理器或 yt-dlp 本身的問題**。若問題源於上游工具，請向對應專案回報：

This project does **not** maintain or fix bugs in Bilibili's servers, web browsers, userscript managers, or yt-dlp itself. Please report upstream issues directly to the relevant project:

- Tampermonkey: https://github.com/Tampermonkey/tampermonkey/issues
- Violentmonkey: https://github.com/violentmonkey/violentmonkey/issues
- yt-dlp: https://github.com/yt-dlp/yt-dlp/issues

## 2. Pull Request 規範 / Pull Request Guidelines

提交 PR 前，請確認符合以下所有核心守則：

Before submitting a pull request, please ensure all core principles below are preserved:

1. **堅守預設純被動與帳號安全原則。**
   不得在頁面載入、捲動或 SPA 切換時新增任何自動主動呼叫 B 站 API 的行為；可選的 `⚠️ 查API`／`⚠️ 查原博` 必須維持 100% 手動觸發、單篇去重、5 秒冷卻間隔，以及 HTTP `401/403/412/429`、`passport.bilibili.com`／驗證重導向與 `-352/-412/-401/-101`/`v_voucher` 風控訊號自動熔斷保護。絕不得匯出或外傳使用者 Cookie，亦不得新增繞過充電專屬、大會員或付費存取限制之功能。

   **Preserve passive-first defaults and account safety.**
   Do not introduce automatic or background Bilibili API calls on page load, scrolling, or SPA navigation. The optional `⚠️ 查API` / `⚠️ 查原博` action must remain strictly manual, with per-post deduplication, 5-second cooldown pacing, and automatic circuit-breaker protection on HTTP `401/403/412/429`, `passport.bilibili.com`/challenge redirects, and `-352/-412/-401/-101`/`v_voucher` signals. Never export or transmit user cookies, and never add bypasses for charging-only, VIP, or paid access controls.

2. **維持零遙測與最小 `@connect` 權限。**
   本腳本不得引入任何開發者後端、分析統計或雲端上傳功能，亦不得宣告萬用字元 `@connect *`。`@connect` 必須嚴格限制於 B 站官方與媒體 CDN 網域（`bilibili.com`、`*.bilibili.com`、`hdslb.com`、`*.hdslb.com`、`biliimg.com`、`*.biliimg.com`、`bilivideo.com`、`*.bilivideo.com`、`bilivideo.cn`、`*.bilivideo.cn`、`akamaized.net`、`*.akamaized.net`）。

   **Maintain zero telemetry and minimal `@connect` permissions.**
   Do not add developer backends, analytics, cloud uploaders, or wildcard `@connect *`. Keep `@connect` strictly restricted to official Bilibili and media CDN domains listed in the script header.

3. **維持 Trusted Types CSP 相容性與安全 DOM 建構。**
   所有面板、狀態列與 `#bili_media_viewer=` 背景檢視分頁均須使用 `document.createElement`、`textContent`、`style` 與 `append` 建構，絕不得引入 `innerHTML`、`outerHTML`、`insertAdjacentHTML`、`document.write` 或 `DOMParser`。

   **Maintain Trusted Types CSP compatibility and safe DOM construction.**
   Build all panel UI, status bar elements, and `#bili_media_viewer=` background viewer DOM exclusively with `document.createElement`, `textContent`, `style`, and `append`. Never introduce `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, or `DOMParser`.

4. **確保檢視器隔離、簽名網址完整性、選配自動寬屏與隱私衛生。**
   `#bili_media_viewer=` 僅允許 `https://` 候選媒體連結；`isSignedMediaUrl` 保護的簽名 CDN 網址重試時絕不可附加 `download_timestamp`；選配自動寬屏須維持預設關閉、狀態感知不重複切換與純原生從零實作；檔名須安全清理並限制於 `160` 字元以內；提交前請確認未夾帶 `.html` 網頁抓檔、`SESSDATA`／`bili_jct`／`DedeUserID`、個人 UID／帳號名、Cookie、匯出 JSON 紀錄或硬編碼本機路徑（`C:\Users\...`）。

   **Ensure viewer isolation, signed-URL integrity, opt-in widescreen behavior, and privacy hygiene.**
   `#bili_media_viewer=` must only accept `https://` media URLs; retries on signed CDN URLs matched by `isSignedMediaUrl` must never append `download_timestamp`; opt-in auto-widescreen must remain off by default, state-aware, and written in pure vanilla JS; filenames must be sanitized and capped at `160` chars; never commit saved `.html` captures, `SESSDATA`/`bili_jct`/`DedeUserID`, personal UIDs/handles, cookies, exported JSONs, or hardcoded local user paths (`C:\Users\...`).

5. **維護純 MIT Clean-Room 授權邊界。**
   本專案採純標準 **MIT License**，禁止複製或混入任何授權不相容或具附加限制條款之第三方專案程式碼（例如修改版 MIT 套件 `Bilibili-Evolved` 等）。

   **Preserve the clean-room MIT licensing boundary.**
   This repository is licensed under the pure **MIT License**. Do not copy or vendor code from license-incompatible or modified-license third-party projects (including modified-MIT suites such as `Bilibili-Evolved`).

6. **通過基本語法與編碼檢查。**
   所有文字檔案須為 UTF-8（無 BOM）＋ LF 換行；提交前請執行：

   **Pass basic syntax and encoding checks.**
   All text files must use UTF-8 (without BOM) and LF line endings. Verify syntax before committing:

   ```powershell
   node --check .\bili-passive-helper.user.js
   ```

## 3. 授權與第三方參考 / Licensing and Third-Party References

本專案採用 MIT License。若 PR 提交新功能或相容性修復，請確保為原創實作或明確符合 MIT 授權相容性，並維持清晰的出處說明。

This project is licensed under the MIT License. Any submitted contributions must be original clean-room implementations or demonstrably MIT-compatible with proper attribution.

---

感謝所有協助改善本專案的貢獻者！

Thank you for helping improve this project!
