[繁體中文](https://github.com/tsai82118/bili-passive-helper/blob/main/README.md) | [English](https://github.com/tsai82118/bili-passive-helper/blob/main/README.en.md)

# Bilibili Passive Media Helper (`bili-passive-helper`)

一個**純本機、預設純被動讀取、零第三方伺服器外連**的 Bilibili（B 站）無損原圖／長圖／Live Photo／無損封面與乾淨網址輔助 UserScript。

架構承襲姊妹專案 [`wb-passive-helper`](https://github.com/tsai82118/wb-passive-helper)，設計初衷是避免過度主動爬蟲觸發風控，同時解決 B 站 `@...` 縮圖壓縮後綴、動態 Live Photo 提取、跨節點圖床容錯、影片追蹤參數清理與 Firefox 背景開圖防盜鏈限制等痛點——預設不發出額外 API 請求，僅在瀏覽器內被動旁聽頁面自身載入的 SSR 資料與 API 回應，並支援一鍵另存無損原圖、透過同源背景檢視分頁看圖、一鍵複製乾淨 BV/EP 與作者空間乾淨網址交給外部工具（如 `yt-dlp`），以及選配的狀態感知自動寬屏。

---

## 一鍵安裝

建議搭配開源腳本管理器 **[Tampermonkey](https://www.tampermonkey.net/)** 或 **[Violentmonkey（暴力猴）](https://github.com/violentmonkey/violentmonkey)** 使用（需支援 `GM_xmlhttpRequest`、`GM_download` 與 `GM_openInTab`）：

👉 **[點此一鍵安裝最新版本 (`bili-passive-helper.user.js`)](https://raw.githubusercontent.com/tsai82118/bili-passive-helper/main/bili-passive-helper.user.js)**

> 單一純文字 `.user.js` 檔案、無任何二進位執行檔或外部編譯依賴，安裝前可直接逐行檢視原始碼。

---

## 環境需求

- **瀏覽器**：Firefox / Chrome / Edge（已安裝 Tampermonkey 或 Violentmonkey）。
- **yt-dlp**（影片／番劇／動態附帶投稿影片可選搭配）：於**未登入狀態**或搭配使用者本機自備的 `yt-dlp` 設定，貼上 **`🔗 複製乾淨網址`**、**`📑 全集網址`** 或 **`🎬 複製附帶影片`** 產生的乾淨連結使用；本腳本**絕不匯出或外傳瀏覽器 Cookie**（一般公開影片可於未登入狀態解析，至於高畫質串流是否需要登入憑證則取決於 `yt-dlp` 與 B 站當時政策）。

---

## 支援頁面與核心功能

支援 B 站圖文／專欄／影片／番劇／動態流與空間頁（`www.bilibili.com/opus/*`、`/read/*`、`/video/*`、`/list/*`、`/bangumi/play/*`、`/festival/*`、`t.bilibili.com/*`、`space.bilibili.com/*`、`m.bilibili.com/*`）：

國際／多語系路徑亦完整支援：`www.bilibili.com/<locale>/...`（BCP-47 語系前綴，如 `/zh-Hant/video/...`、`/en/opus/...`）、`space.bilibili.com/<locale>/<uid>`、`t.bilibili.com/<locale>/...` 與 `m.bilibili.com/<locale>/...` 皆可正確偵測；**「複製乾淨網址」**與 **「作者空間」** 按鈕會自動去除語系前綴，輸出不含前綴的標準網址（供 `yt-dlp` 使用）。

- **預設零額外 API 請求（純被動 SSR／API／SPA 引擎）**：
  - 掃描內嵌 `<script>` SSR 資料（`__INITIAL_STATE__` 與 `__playinfo__`），並被動旁聽頁面既有的 `fetch`／`XMLHttpRequest` 回應（明確排除留言區 `/x/v2/reply`、縮圖列表 `opus/feed/space` 與統計上報介面）。
  - 整合 `history.pushState`／`replaceState`／`popstate` SPA 切頁比對防止舊資料殘留，並具備 Firefox Xray Vision（`wrappedJSObject`）解包、開頁 0ms 即時重繪，以及 Opus／動態／專欄／影片／番劇 DOM 兜底擷取。
- **無損原圖還原與無損封面另存**：
  - 完整剝除 `*.hdslb.com`／`*.biliimg.com` 網址的 `@...` 壓縮與轉檔後綴，還原無損原始檔案，並自動過濾頭像、表情、裝扮、活動裝飾與 `para_type === 3` 分割線等非正文圖片。
  - 跨 `i0/i1/i2.hdslb.com` 路徑去重並內建多節點自動備援；支援長圖與 GIF 識別，並可在影片／番劇頁另存無損封面（`_cover`）。
- **Live Photo 實況短片擷取與格式驗證**：
  - 支援 `live_url` 與多欄位別名提取，並提供相簿容器 DOM `<video>` 被動兜底（明確排除主播放器與 `live.bilibili.com` 直播間）。
  - 內建 `isSignedMediaUrl` 簽名 CDN 保護（重試不附 `download_timestamp` 以免破壞簽名），並依 `Content-Type` 與檔案魔術位元組自動辨識 `.mov`／`.mp4`／`.webm` 副檔名。
- **轉發原博、附帶影片與乾淨網址產生器**：
  - 轉發動態（`orig`）自動優先採用原博作者、原博發文日期與原博 ID 歸屬，並自動提取動態內文及卡片附帶的投稿影片。
  - 一鍵複製去除追蹤參數的乾淨 BV/EP 網址（支援影片多 P `?p=` 與 **`📑 全集網址`** 切換）以及 **`👤 作者空間`** 乾淨網址（`https://space.bilibili.com/<UID>`）；多語系路徑（`/zh-Hant/video/...`、`/zh-Hant/<uid>` 等）亦會自動去除語系前綴輸出標準網址。
- **同源背景原圖檢視器（`#bili_media_viewer=`）**：
  - **`🖼️ 背景開原圖`** 以目前頁面同源網址搭配 `#bili_media_viewer=` 開啟背景檢視分頁（取代傳遞 `blob:` 給 `GM_openInTab`，避開 Firefox 限制；僅允許 `https://` 網址）。
  - 檢視分頁於 `document-start` 立即停止原生 SPA 載入並附帶 `Referer`／`Origin` 驗證檔頭後渲染，支援 **視窗適應 / 1:1 原像素切換**、**`Ctrl+S` 原檔名另存**、**`H` 隱藏工具列**、**破快取重載**與同源 Referer 直開候補。
- **常駐下載狀態列與失敗項目選擇性補救**：
  - 下載過程與完成後維持常駐狀態列（可按 `✕` 關閉，或切換到其他貼文／影片時自動清除），即時顯示進度條、隨檔案大小自適應的容量單位（`B`／`KB`／`MB`／`GB`）、滑動視窗速度推算、CDN 慢速等待計時與完成後的總容量／耗時／均速摘要。
  - 批次下載部分失敗時精確列出失敗項目（如 `p1`、`p2 Live`），並提供 **`🔄 僅重試失敗項目`** 與 **`🖼️ 僅在新背景頁面開啟失敗項目`** 雙恢復按鈕。
- **選配狀態感知自動寬屏（預設關閉・純原生從零實作）**：
  - 預設關閉，可直接透過影片／番劇頁懸浮列上的 **`🖥️ 自動寬屏:關`／`開`** 按鈕（位於 **`💾 另存封面原圖`** 後）或腳本管理器選單一鍵切換；載入播放器並緩衝 `450ms` 讓原生 `bpx_player_profile` 套用完畢後，先偵測是否已處於寬屏／網頁全屏／全屏再決定是否點擊切換，避免盲目雙重切換縮回小窗，同時支援背景分頁（`document.hidden`）延後與尊重使用者手動點擊縮放。
- **燈箱自動彈出、純影片頁自動收合、面板設定抽屜、已下載標記與本機記憶**：
  - 於動態首頁（`t.bilibili.com`）／空間頁瀏覽瀑布流時，偵測到圖集預覽、全螢幕燈箱、行內看圖器（`.bili-album__watch`）或**影片／番劇卡片與影片連結**（捲動聚焦或滑鼠懸停）皆會自動彈出懸浮列，方便一鍵複製乾淨 BV／EP 與作者空間網址、另存無損封面或標記已下載，離開媒體卡片或關閉燈箱後自動收合。
  - 在純影片頁（`https://www.bilibili.com/video/...`）若使用者未點擊下載助手上的任何按鈕，於播放滿指定秒數（預設 **8 秒**）後於背景靜默自動收合為 `Bili ⬇` 藥丸（適合約 30–35 秒短片或長片沉浸觀看；前景不顯示倒數；暫停不計時，只要點擊過面板上任何按鈕、開啟設定抽屜或手動重新展開，該片的自動收合即取消不再收合）；現可直接點標題列右側 **`⚙️`** 面板設定抽屜調整 `0`～`600` 秒（`0`＝停用），設定會持久化保存，腳本更新亦不會覆蓋。
  - **內嵌式 `⚙️` 面板設定抽屜**：點擊標題列右側 **`⚙️`**（或腳本管理器選單指令）開啟設定抽屜，支援針對全部 **13 顆動作按鈕**個別勾選顯示／隱藏、同排 `↑`／`↓` 排序與 `↓二排`／`↑一排` 跨排自由移動並即時預覽；當任一排無可見按鈕時自動隱藏該排與分隔線，並支援多分頁切回前景自動同步配置與一鍵「還原按鈕預設」／「還原全部預設」。
  - 支援本機已下載標記（上限 `3000` 篇）與 JSON 匯出／合併匯入、右鍵／拖曳限制解鎖，以及 100% 透過 `document.createElement` + `textContent` 建構的 Trusted Types CSP 安全介面。
- **可選進階按鈕（`⚠️ 查API`／`⚠️ 查原博`）**：100% 需手動點擊觸發；內建單篇去重、5 秒冷卻保護，遇 HTTP `401/403/412/429`、`passport.bilibili.com`／驗證重導向或 `-352`／`-412`／`-401`／`-101`／`v_voucher` 風控訊號立即**自動熔斷停用**。

---

## 按鈕與選單速查表

> [!TIP]
> 以下為預設雙排順序；你隨時可點擊懸浮列標題列右側的 **`⚙️`**（或由腳本管理器選單開啟「面板設定」）勾選顯示／隱藏任意按鈕、調整同排順序或跨排移動。

| 按鈕 | 功能說明 |
| :--- | :--- |
| **`🔗 複製乾淨網址`** / **`(P2)`** | 複製去除追蹤參數的乾淨 BV／EP／Opus／動態／專欄網址（多 P 影片頁顯示當前分 P 編號）。 |
| **`📑 全集網址`** | 僅於影片分 P 頁（`p > 1`）顯示；複製不含 `?p=` 參數的完整投稿／合集網址。 |
| **`👤 作者空間`** | 複製當前作者的乾淨空間網址（`https://space.bilibili.com/<UID>`）。 |
| **`🎬 複製附帶影片`** | 僅於非影片頁且動態含有附帶／轉發投稿影片時顯示；複製乾淨 BV／EP 網址（多支時跳出編號選擇）。 |
| **`✓ 標記已下載`** / **`✓ 已標記`** | 手動將目前 BV／番劇／動態／專欄記錄為已下載（方便追蹤交給 `yt-dlp` 的項目）。 |
| **`📋 格式`** | 複製完整媒體偵測報告（含乾淨網址、影片畫質摘要、封面、所有無損原圖與 Live 清單）至剪貼簿。 |
| **`⚠️ 查API`** / **`⚠️ 查原博`** | *進階手動*：單次補查官方詳情 API（5 秒冷卻＋單篇去重＋風控自動熔斷；就緒後顯示 `✓ 已就緒`）。 |
| **`🖼️ 背景開原圖`** / **`開封面`** | 於含圖片貼文或影片頁顯示；於同源背景檢視分頁依序開啟無損原圖或影片封面（繞過防盜鏈）。 |
| **`💾 另存全部照片`** / **`封面原圖`** | 批次另存所有無損原圖（達 5 張以上亮綠燈變為 `⭐` 推薦）或影片無損封面。 |
| **`🎞️ 另存 Live`** | 僅於含 Live Photo 時顯示；批次另存所有動態短片（自動辨識 `.mov`／`.mp4`）。 |
| **`📦 全部另存`** | 同時含原圖與 Live 短片時顯示；依序下載全部媒體並追蹤失敗項目。 |
| **`🖥️ 自動寬屏:關`** / **`開`** | 僅於影片／番劇頁顯示（位於 `💾 另存封面原圖` 後）；一鍵切換狀態感知自動寬屏（預設關閉，同步腳本選單設定）。 |
| **`🔓 右鍵解鎖:開`** / **`🔒 關`** | 位於第二排最右側（影片／番劇頁位於自動寬屏右側，圖文／動態頁位於媒體操作按鈕右側）；一鍵切換解除圖片／影片右鍵限制（預設開啟；關閉可恢復 B 站播放器窗格原生右鍵選單）。 |

> [!NOTE]
> **影片頁功能行為提醒（以免找不到設定）：**
> 1. **自動寬屏（預設關閉）**：可在影片／番劇頁點擊懸浮列上的 **`🖥️ 自動寬屏:關`／`開`** 按鈕或於腳本管理器選單切換，會先檢查寬屏狀態，不重複切換縮回小窗。
> 2. **右鍵限制解除對 B 站播放窗格右鍵選單的影響（預設開啟）**：啟用時會在捕獲階段阻斷 `<video>` 事件傳播，使影片窗格右鍵顯示瀏覽器原生選單，進而**覆蓋 B 站播放器自身右鍵選單**（如複製空降連結、統計資訊、鏡像翻轉、循環播放等）；若需使用 B 站播放器自身右鍵選單，直接點懸浮列上的 **`🔓 右鍵解鎖:開`** 切換為 **`🔒 右鍵解鎖:關`**（或於腳本選單停用）即可立即恢復。
> 3. **純影片頁播放自動收合（預設 8 秒，背景靜默計時不顯示倒數）**：位於 `https://www.bilibili.com/video/...` 且使用者未點擊下載助手上任何按鈕（且設定抽屜未開啟）時，影片實際播放累積滿預設 `8` 秒後會自動收合為 `Bili ⬇` 藥丸（暫停不計時；只要點擊過面板上任何按鈕或手動重新展開，該片即取消自動收合）。可直接點標題列右側 **`⚙️`** 選擇 `停用(0s)`／`3s`／`5s`／`8s(預設)`／`15s`／`30s` 或輸入 `0`～`600` 自訂秒數（修改後即透過 `GM_setValue` 永久保存，不需再手動編輯程式碼）。

### 腳本管理器選單常用開關（`GM_registerMenuCommand`）

- **`⚙️ 面板設定（自訂按鈕顯示/位置・自動收合秒數）`**：展開面板並開啟內嵌設定抽屜（即使所有動作按鈕都已被隱藏，仍可由此隨時還原或調整）。
- **`↺ 重置面板設定（還原按鈕預設佈局＋自動收合 8 秒）`**：確認後一鍵還原按鈕預設順序／顯示狀態及 8 秒自動收合預設值。
- **`🖥️ 切換「影片頁自動寬屏模式」(預設關閉)`**：開啟或關閉選配的狀態感知自動寬屏功能。
- **`⚙️ 切換「複製影片網址時自動標記已下載」`**：決定複製影片乾淨網址時是否自動寫入已下載紀錄（預設關閉）。
- **`🔓 切換解除圖片／影片右鍵限制`**：啟用或恢復 B 站預設右鍵／拖曳選單行為（預設開啟）。
- **`📤 匯出` / `📥 匯入` / `🗂️ 檢視清空「已下載」紀錄`**：備份、合併或管理本機 3000 筆已下載紀錄。
- **`📐 重置懸浮列位置 (回右上角)`**：清除記憶座標並重置懸浮面板位置（亦可雙擊面板標題列）。

---

## 檔名規則與頂部設定

所有媒體統一採用含發文日期的歸檔檔名（轉發動態自動優先使用原博作者、原博發文日期與原博 ID）：

```text
單張／單圖  ：Bilibili_作者名稱_20261214_ID.jpg
多圖／圖集  ：Bilibili_作者名稱_20261214_ID_p1.jpg
Live 短片   ：Bilibili_作者名稱_20261214_ID_p1_live.mov / .mp4
影片無損封面：Bilibili_作者名稱_20261214_BVxxxxxxxxxx_cover.jpg
```

- 總檔名長度上限為 `160` 字元，過長時自動截短作者名稱並清理不合法字元。

純影片頁自動收合秒數與按鈕佈局現已改為於懸浮列標題列 **`⚙️`** 面板設定抽屜直接調整並永久保存；腳本頂部（`bili-passive-helper.user.js`）亦提供以下預設常數：

```javascript
const MEDIA_SAVE_AS_DIALOG = false;         // false = 直接存預設下載夾；true = 每個檔案彈出「另存新檔」對話框
const PHOTO_RECOMMEND_THRESHOLD = 5;        // 達 5 張以上亮綠燈推薦批次另存
const MAX_FILENAME_LEN = 160;               // 檔名安全上限
const MAX_DOWNLOADED_RECORDS = 3000;        // 已下載標記上限（自動淘汰最舊）
const DEFAULT_VIDEO_AUTO_COLLAPSE_MS = 8000; // 純影片頁預設播放幾毫秒後自動收合（8000 = 8 秒；可在 ⚙️ 設定）
const MAX_VIDEO_AUTO_COLLAPSE_SEC = 600;     // 自動收合自訂秒數上限（10 分鐘）
```

---

## 權限與隱私透明說明

本腳本**沒有任何開發者伺服器、遙測統計或雲端上傳行為**，所有偏好設定與本機紀錄皆僅儲存在你的腳本管理器空間：

- `GM_getValue` / `GM_setValue`：儲存本機已下載紀錄（`bili_downloaded_v1`）、懸浮列位置（`bili_panel_pos_v1`）、面板按鈕自訂佈局（`bili_btn_layout_v1`）、純影片頁自動收合秒數（`bili_video_auto_collapse_ms_v1`）、右鍵解鎖開關（`bili_unlock_rightclick_v1`）、複製影片網址自動標記開關（`bili_auto_mark_video_copy_v1`）與選配自動寬屏開關（`bili_auto_widescreen_v1`）。
- `GM_setClipboard`：複製乾淨網址、作者空間網址、格式報告與已下載紀錄 JSON 備份。
- `GM_registerMenuCommand`：註冊腳本管理器右鍵／下拉選單指令。
- `GM_openInTab`：以同源 `#bili_media_viewer=` 背景分頁開啟原圖／封面／失敗項目。
- `GM_download` / `GM_xmlhttpRequest`＋`@connect` 白名單（`bilibili.com`、`*.bilibili.com`、`hdslb.com`、`*.hdslb.com`、`biliimg.com`、`*.biliimg.com`、`bilivideo.com`、`*.bilivideo.com`、`bilivideo.cn`、`*.bilivideo.cn`、`akamaized.net`、`*.akamaized.net`）：僅用於向 B 站與官方媒體 CDN 讀取圖影或手動單次補查官方 API，絕不連線至任何第三方網域。
- `unsafeWindow`：純被動旁聽頁面自身的 `fetch`／`XMLHttpRequest` API 回應及讀取 `__INITIAL_STATE__`／`__playinfo__`（並於背景檢視分頁隔離 SPA 請求）。

---

## 風險提示與免責聲明

- 本專案為獨立第三方開源工具，與嗶哩嗶哩（Bilibili Inc.／上海寬娛數碼科技有限公司）無任何隸屬或授權關係；被動讀取架構亦不代表已取得平台授權或必然符合所有服務條款。
- 本腳本不會、亦不提供任何繞過充電專屬、大會員或付費內容存取控制之機制；所有下載與利用行為之著作權及適法性均由使用者自行確認與負責。
- 本專案不保證帳號免於風控、驗證或限制（特別是手動點擊 **`⚠️ 查API`** 會發出額外同網域請求）；分享 `📋 格式` 報告或匯出 JSON 前請務必移除任何個人敏感資訊。
- 完整法律聲明、使用責任與責任限制條款請詳閱 **[LEGAL_NOTICE.md](https://github.com/tsai82118/bili-passive-helper/blob/main/LEGAL_NOTICE.md)**。

---

## 🤝 貢獻與專案來源（Contributions & Credits）

詳細貢獻分工與授權邊界稽核請參閱 [CONTRIBUTORS.md](https://github.com/tsai82118/bili-passive-helper/blob/main/CONTRIBUTORS.md)：

### 專案作者與維護者

- **[@tsai82118](https://github.com/tsai82118)**
  - 專案發起、Passive-First 安全原則與各頁面（影片／番劇／Opus／動態／專欄／燈箱）互動規格制定
  - 原始姊妹架構設計（源自 [`wb-passive-helper`](https://github.com/tsai82118/wb-passive-helper)）
  - Firefox 實機驗證、`/opus/*` 頁面 DOM 選擇器與 F12 `__INITIAL_STATE__` 診斷回報、自動寬屏與作者空間快捷需求提出及最終驗收

### AI 協作開發貢獻

- **Google Gemini（AI 協作開發）**
  - **核心腳本實作**：對齊 `wb-passive-helper` 架構，以純原生 JavaScript、零外部依賴、100% Trusted Types 安全（全程零 `innerHTML`）從頭實作 `bili-passive-helper.user.js`
  - **被動攔截與 SSR／SPA 引擎**：旁聽頁面既有 `fetch`／`XHR`（排除留言區 `/x/v2/reply` 與縮圖列表 `opus/feed/space`），整合 `__INITIAL_STATE__`／`__playinfo__` 讀取、`history` SPA 切頁防舊資料比對，並補上 Firefox Xray Vision（`wrappedJSObject`）解包與開頁 0ms 即時重繪修復
  - **全類媒體提取與下載引擎**：
    - 無損原圖還原（完整剝除 `@...` 壓縮與轉檔後綴、過濾非正文裝飾／頭像／分割線、跨 `i0/i1/i2.hdslb.com` 去重與多節點備援、長圖與 GIF 偵測）
    - Live Photo 實況短片擷取（支援 `live_url` 與多欄位別名、排除直播間與主播放器、簽名 CDN 免破快取保護、依 `Content-Type` 與檔頭辨識 `.mov`/`.mp4`）
    - 轉發原博（`orig`）與動態附帶影片卡片提取、乾淨網址產生器（影片多 P `?p=` 與全集切換、作者空間乾淨網址 `https://space.bilibili.com/<UID>`）與無損封面另存
    - 內建 5 秒冷卻、單篇去重與風控碼（`-352`／`-412`／`-401`／`-101`／`v_voucher`）熔斷的手動單次 API 補查
  - **檢視器與懸浮列 UX**：同源背景檢視器（`#bili_media_viewer=`）、進度條／網速／完整性驗證與失敗項單獨重試引擎、B 站粉藍配色可拖放懸浮列、燈箱與動態行內看圖器自動彈出、右鍵解鎖、本機已下載紀錄（上限 3000 筆與 JSON 匯出／匯入）
  - **選配狀態感知自動寬屏（從零重寫）**：針對原生寬屏記憶衝突問題，獨立實作預設關閉、先偵測狀態不重複切換、支援背景分頁延後與尊重手動縮放的純 DOM 自動寬屏模組
  - **品質驗證**：撰寫語法檢查、Trusted Types 稽核與多情境 Node.js 模擬端對端測試（含實機 Opus SSR Live Photo、自動寬屏 6 種邊界條件與作者空間擷取測試）
- **本機編輯協作 Agent（Antigravity 等）**
  - 依精準補丁規格套用本機程式碼修改、執行驗證並協助整理 GitHub 發佈目錄與文件流程
- **OpenCode / Meta Muse Ember 1.1**
  - 負責依據 `AGENTS.md` 進行發佈前最終合規稽核、本機 Git 倉庫初始化、Commit／Push 推送與 GitHub Release 發佈作業

### 參考架構與生態系工具

- **[tsai82118/wb-passive-helper](https://github.com/tsai82118/wb-passive-helper)**（MIT License）
  - 本專案的姊妹專案與直接架構原型。
- **[yt-dlp/yt-dlp](https://github.com/yt-dlp/yt-dlp)**（外部配合工具，非程式碼引用）
  - 影片／番劇／動態附帶投稿影片乾淨網址功能的推薦外部下載工具。

> **授權純淨聲明**：本專案採標準 **MIT License**，不內含、亦未複製任何其他第三方開源專案之程式碼（包含 `Bilibili-Evolved` 等社群插件，僅作現象觀察與避坑分析，自動寬屏等所有功能皆以純原生 JS 從零獨立實作）。

---

## License

本專案採用 [MIT License](https://github.com/tsai82118/bili-passive-helper/blob/main/LICENSE) 授權。
