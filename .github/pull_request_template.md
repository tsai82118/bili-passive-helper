# Pull Request

## 1. 變更摘要 / Summary

<!-- 請簡述此 PR 解決的解析、下載狀態列、背景檢視器、自動寬屏、安全或文件問題，以及主要變更內容。 -->

<!-- Briefly describe the extraction, status bar, background viewer, auto-widescreen, security, or documentation issue addressed by this PR and summarize the main changes. -->

## 2. 變更類型 / Type of Change

- [ ] 媒體解析與乾淨網址產生器（Opus／動態／專欄／影片／番劇／無損原圖／Live Photo／轉發原博／作者空間網址）
  - Media parsing & clean URL helpers (Opus / Dynamic / Read / Video / Bangumi / lossless photos / Live Photo / repost attribution / author space URL)
- [ ] 同源背景原圖檢視器（`#bili_media_viewer=`）、常駐下載狀態列或失敗選擇性補救
  - Same-origin background viewer (`#bili_media_viewer=`), persistent download status bar, or selective failure recovery
- [ ] 懸浮介面、燈箱／行內看圖器自動彈出、選配狀態感知自動寬屏、已下載標記或右鍵解鎖
  - Floating UI, lightbox / inline gallery auto-popup, opt-in state-aware auto-widescreen, downloaded markers, or right-click unlock
- [ ] 檔名清理、簽名 CDN 保護或安全性加固
  - Filename sanitization, signed-CDN URL protection, or security hardening
- [ ] 文件、治理規範或其他維護工作
  - Documentation, repository governance, or other maintenance work

## 3. 提交前檢查 / Pre-submission Checklist

- [ ] 確認**預設模式仍為 100% 純被動**：未在載入／捲動／SPA 切換時新增自動 API 請求，未繞過充電專屬或付費限制，且未破壞 `⚠️ 查API`／`⚠️ 查原博` 的手動觸發、冷卻與熔斷保護（`401/403/412/429`、`-352/-412/-401/-101`、`v_voucher`）。
  - Verified that **default mode remains 100% passive**: no automatic API calls added on load/scroll/SPA navigation, no charging-only/paywall bypasses, and manual-only trigger, cooldown, and circuit-breaker guardrails on `⚠️ 查API` / `⚠️ 查原博` remain intact.

- [ ] 確認**零遙測與最小權限**：未引入第三方伺服器外連，且 `@connect` 僅限官方允許之 B 站與媒體 CDN 網域（`bilibili.com`、`hdslb.com`、`biliimg.com`、`bilivideo.com/.cn`、`akamaized.net`）。
  - Verified **zero telemetry and minimal permissions**: no third-party servers added and `@connect` remains strictly restricted to official Bilibili and media CDN domains.

- [ ] 確認相容 **Trusted Types CSP**：未引入 `DOMParser`、`innerHTML`、`outerHTML`、`insertAdjacentHTML` 或 `document.write`。
  - Verified **Trusted Types CSP compatibility**: no `DOMParser`, `innerHTML`, `outerHTML`, `insertAdjacentHTML`, or `document.write` introduced.

- [ ] 確認維持純 **MIT Clean-Room 授權邊界**（未複製 `Bilibili-Evolved` 等第三方程式碼）、`isSignedMediaUrl` 簽名網址未遭附加 `download_timestamp`、選配自動寬屏維持預設關閉與狀態感知，且已通過語法檢查（`node --check .\bili-passive-helper.user.js`）。
  - Verified pure **MIT clean-room boundary** (no third-party code copied such as `Bilibili-Evolved`), `isSignedMediaUrl` protection preserved, opt-in auto-widescreen remains off by default and state-aware, and syntax check passed (`node --check .\bili-passive-helper.user.js`).

- [ ] 確認檔案編碼為 **UTF-8（無 BOM）+ LF**，且未夾帶 `.html` 網頁檔、`SESSDATA`／`bili_jct`／`DedeUserID`、個人 UID／帳號名、Cookie、匯出紀錄 JSON 或硬編碼本機路徑（`C:\Users\...`）。
  - Verified all files use **UTF-8 (without BOM) + LF**, and no `.html` captures, `SESSDATA` / `bili_jct` / `DedeUserID`, personal UIDs/handles, cookies, exported JSON backups, or hardcoded local paths (`C:\Users\...`) are included.

- [ ] 若變更涉及公開文案，已維持全案統一使用「未登入」（非「免登入」），並視需要同步更新 `README.md`、`README.en.md` 與 `CHANGELOG.md`。
  - Verified terminology consistency (`未登入`) and updated `README.md`, `README.en.md`, and `CHANGELOG.md` as needed.

## 4. 其他說明 / Additional Notes

<!-- 如有測試環境（瀏覽器、腳本管理器版本）、已知限制或補充說明，請填寫於此。 -->

<!-- Include test environment details (browser, userscript manager version), known limitations, or additional notes here. -->
