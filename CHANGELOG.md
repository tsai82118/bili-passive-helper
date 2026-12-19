# Changelog

## [1.3.0] - 2026-12-19
### Added
- **內嵌式 `⚙️` 面板設定抽屜（按鈕顯示／跨排位置自訂）**：於懸浮列標題列右側新增 `⚙️` 按鈕（並於 `GM_registerMenuCommand` 新增「面板設定」與「重置面板設定」防鎖死入口），支援針對全部 13 顆動作按鈕個別勾選顯示／隱藏、同排 `↑`／`↓` 排序及 `↓二排`／`↑一排` 跨排移動並即時預覽；建立 `BUTTON_DEFS` 註冊表與 `normalizeButtonLayout()` 可自癒儲存（`bili_btn_layout_v1`），並支援多分頁切回前景自動同步與「還原按鈕預設」／「還原全部預設」雙重置機制（100% Trusted Types 安全，零 `innerHTML`）。
- **純影片頁自動收合秒數持久化設定**：將原本常數改為預設 `DEFAULT_VIDEO_AUTO_COLLAPSE_MS`（`8000`）與上限 `MAX_VIDEO_AUTO_COLLAPSE_SEC`（`600` 秒），並透過 `GM_setValue`（`bili_video_auto_collapse_ms_v1`）持久化保存；設定抽屜內提供 `停用(0s)`、`3s`、`5s`、`8s(預設)`、`15s`、`30s` 快捷按鈕與 `0`～`600` 秒自訂輸入框（輸入框已阻斷 `keydown`/`keyup`/`keypress` 冒泡以免誤觸播放器快捷鍵），且開啟抽屜時自動暫停收合計時。

### Changed
- **兩層按鈕顯示控制與預設佈局延續**：維持 `v1.2.3` 新版第二排預設順序（`🖥️ 自動寬屏` 與 `🔓 右鍵解鎖` 位於媒體操作按鈕之後），解耦按鈕情境資格判定與使用者排數配置，當任一排無可見按鈕時自動隱藏該排與分隔線；同步更新 `README.md` 與 `README.en.md`。

## [1.2.3] - 2026-12-19
### Changed
- 調整懸浮列第二排（`mediaRow`）按鈕順序：將偏好開關按鈕 `🖥️ 自動寬屏:關`／`開` 與 `🔓 右鍵解鎖:開`／`🔒 關` 移至媒體操作按鈕（影片／番劇頁為 `💾 另存封面原圖`，圖文／動態頁為 `💾 另存全部照片`／`🎞️ 另存 Live`／`📦 全部另存`）之後，使高頻開圖／另存操作集中於左側、開關統一靠右排布，並讓鍵盤 Tab 焦點順序與視覺順序一致。
- 同步更新雙語 `README.md`／`README.en.md` 中的按鈕速查表順序與相對位置說明。

## [1.2.2] - 2026-12-19
### Fixed
- **動態流切換貼文後殘留上一篇 Live Photo 按鈕**：修復在動態首頁（`t.bilibili.com/`）與空間動態頁瀏覽含 Live Photo 貼文後，切換至其他無 Live 圖的動態或影片卡片時，因 DOM `<video>` 被動兜底快取退回 `location.pathname`（如 `"/"`）而殘留「🎞️ 另存 Live」／「📦 全部另存」按鈕的問題；改為嚴格綁定至貼文 ID（`post:<id>`）或圖片路徑鍵（`img:<pathKey>`），並於影片／番劇／專欄與動態流影片卡片跳過合併。

### Improved
- **DOM Live 兜底排除與記憶體控制**：DOM Live 兜底額外排除 `.bili-dyn-card-video` / `.bili-dyn-card-pgc` 並加入快取筆數上限（200 筆），兼顧轉發原博歸屬與長時間瀏覽記憶體控制。

## [1.2.1] - 2026-12-17
### Added
- **Bilibili 國際／多語系路徑前綴支援**：擴充 `@match` 規則並新增 `stripBiliLocalePrefix()` 與 `extractSpaceUidFromHref()`，完整支援 `www.bilibili.com/<locale>/...`（如 `/zh-Hant/video/...`、`/zh-Hans/`、`/en/`、`/ja/` 等 BCP-47 語系前綴）、`space.bilibili.com/<locale>/<uid>`、`t.bilibili.com/<locale>/...` 與 `m.bilibili.com/<locale>/...`，涵蓋頁面解析、純影片頁 8 秒自動收合、自動寬屏、同源背景檢視器與作者空間 UID 擷取，並於複製乾淨網址／作者空間網址時自動去除語系前綴輸出標準網址。

### Fixed
- **同影片語系重導／去追蹤參數 `replaceState` 保護**：將 SPA 切頁偵測改為比對標準化路由鍵 `getCanonicalRouteKey()`，避免由 `/zh-Hant/video/BV.../` 載入後被 B 站前端立即 `replaceState` 改寫回 `/video/BV.../` 時誤觸 `hasSpaNavigated` 而漏讀初始 `__playinfo__` 與 SSR 內嵌資料。

## [1.2.0] - 2026-12-15
### Added
- **動態瀑布流影片／番劇自動彈出**：在動態首頁（`t.bilibili.com`）與空間動態瀑布流瀏覽時，新增 `cache.videoKeyToPostId` 被動反查索引與 `detectActiveFeedMedia()` 分層偵測（全螢幕燈箱／行內看圖器優先，其次聚焦或滑鼠懸停的 `.bili-dyn-item` 影片卡片 `a.bili-dyn-card-video`、番劇卡片 `.bili-dyn-card-pgc`、行內 `/video/` 與 `/bangumi/play/` 連結及圖集預覽），自動彈出懸浮列以一鍵複製乾淨 BV／EP 與作者空間網址、另存無損封面及共用影片已下載標記，離開媒體卡片後自動收合並尊重手動收合狀態。

### Changed
- **純影片頁 8 秒靜默自動收合改為互動取消**：於 `https://www.bilibili.com/video/...` 播放頁面點擊下載助手面板上的任何按鈕（或 `✓ 已下載` 徽章）時，立即取消該支影片的 8 秒自動收合；若未點擊任何按鈕則維持累積播放滿 8 秒後靜默收合，SPA 切換新影片後重新計時。

## [1.1.1] - 2026-12-15
### Fixed
- 修復 CodeQL `js/double-escaping`（CWE-116）靜態分析警示：將 `normalizeUrl` 的多段串接 `.replace()` 重構為單次掃描回呼 `.replace(/\\u0026|\\u003d|\\\/|&amp;/gi, ...)`，消除如 `\u0026amp;` 經二次反跳脫的潛在風險。

## [1.1.0] - 2026-12-14
### Added
- 影片／番劇頁懸浮列新增 **`🖥️ 自動寬屏:關`／`開`** 快捷按鈕（位於 `🖼️ 背景開封面` 前），與腳本管理器選單雙向即時同步。
- 懸浮列新增 **`🔓 右鍵解鎖:開`／`🔒 關`** 快捷按鈕（位於自動寬屏右側），便於隨時恢復 B 站影片播放窗格原生右鍵選單，並於雙語 README 加入行為提醒區塊。
- 新增純影片頁（`https://www.bilibili.com/video/...`）背景靜默自動收合機制：實際播放累積滿 `8` 秒自動收合為 `Bili ⬇` 藥丸（前景不顯示倒數、暫停不計時、手動重新展開後同片不再自動收合），並於頂部提供 `VIDEO_AUTO_COLLAPSE_MS` 常數自訂逾時（設為 `0` 可停用）。
- 新增 `@homepageURL`、`@supportURL`、`@downloadURL`、`@updateURL` 與更新後三語 `@description` 發佈 Metadata，並完成完整雙語 README、授權邊界稽核、法律／安全政策與 GitHub 社群模板。

## [1.0.0] - 2026-12-14
### Added
- 初始版本（對齊姊妹專案 `tsai82118/wb-passive-helper` 之純被動架構與零外部依賴、100% Trusted Types 安全設計）。
- **純被動 SSR／API／SPA 攔截引擎**：旁聽 B 站頁面既有的 `fetch`／`XMLHttpRequest` 回應（明確排除留言區 `/x/v2/reply` 與縮圖列表 `opus/feed/space` 等上報請求），整合 `__INITIAL_STATE__`／`__playinfo__` 讀取、`history` SPA 切頁防舊資料比對、Firefox Xray Vision（`wrappedJSObject`）解包與開頁 0ms 即時重繪，並附帶 Opus／動態／專欄／影片／番劇 DOM 兜底擷取。
- **無損原圖與無損封面引擎**：完整剝除 `*.hdslb.com`／`*.biliimg.com` 的 `@...` 縮圖壓縮與轉檔後綴，過濾頭像、表情、裝扮與分割線等非正文圖片，支援跨 `i0/i1/i2.hdslb.com` 路徑去重與多節點備援、長圖／GIF 識別，以及影片／番劇頁無損封面另存。
- **Live Photo 實況短片擷取與格式驗證**：支援 `live_url` 及多欄位別名、相簿 DOM `<video>` 被動兜底（明確排除主播放器與 `live.bilibili.com` 直播間）、`isSignedMediaUrl` 簽名 CDN 免破快取保護，並依 `Content-Type` 與檔案魔術位元組辨識 `.mov`／`.mp4`／`.webm` 副檔名。
- **轉發原博、附帶影片與乾淨網址產生器**：支援轉發原博（`orig`）作者／日期／ID 歸屬與動態附帶投稿影片卡片提取；支援影片多 P `?p=`／`📑 全集網址` 切換、`👤 作者空間` 乾淨網址（`https://space.bilibili.com/<UID>`）複製，以及給 `yt-dlp` 使用的乾淨 BV/EP/Opus/動態網址。
- **同源背景檢視器與常駐下載狀態列**：實作 `#bili_media_viewer=` 同源背景原圖／Live 檢視分頁（僅允許 `https://` 網址、支援 1:1 縮放、`Ctrl+S` 原檔名另存、`H` 隱藏工具列與破快取重載）；整合常駐下載狀態列（進度條、自適應容量單位、滑動視窗速度推算、CDN 等待計時與完成總結），並於批次下載失敗時提供 **`🔄 僅重試失敗項目`** 與 **`🖼️ 僅在新背景頁面開啟失敗項目`** 雙恢復按鈕。
- **選配狀態感知自動寬屏模組（純原生從零實作）**：預設關閉；載入播放器後緩衝 450ms 等待 `bpx_player_profile` 套用完畢，先偵測是否已處於寬屏／網頁全屏／全屏避免重複切換縮回小窗，並支援背景分頁（`document.hidden`）延後及尊重使用者手動點擊切換。
- **手動單次 API 補查與保護機制**：`⚠️ 查API`／`⚠️ 查原博` 僅限手動觸發，內建單篇去重、5 秒冷卻間隔與風控自動熔斷（HTTP `401/403/412/429`、`passport.bilibili.com` 驗證重導向、`-352/-412/-401/-101` 與 `v_voucher`）。
- **懸浮介面與本機記憶**：B 站粉藍配色可拖放記憶位置懸浮列、動態大圖燈箱與行內看圖器（`.bili-album__watch`）自動彈出、右鍵／拖曳解鎖與本機已下載標記（上限 3000 筆與 JSON 匯出／合併匯入）。
