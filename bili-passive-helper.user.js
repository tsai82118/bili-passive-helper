// ==UserScript==
// @name               Bilibili 最高畫質下載列（原圖・長圖・Live圖・乾淨BV網址・已下載記憶）
// @name:zh-CN         Bilibili 最高画质下载栏（原图・长图・Live图・干净BV网址・已下载记忆）
// @name:en            Bilibili Passive Media Helper (Lossless Photos, LivePhoto, Clean BV URL & Local Memory)
// @namespace          local.bilibili.media
// @version            1.3.0
// @author             tsai82118
// @license            MIT
// @homepageURL        https://github.com/tsai82118/bili-passive-helper
// @supportURL         https://github.com/tsai82118/bili-passive-helper/issues
// @downloadURL        https://raw.githubusercontent.com/tsai82118/bili-passive-helper/main/bili-passive-helper.user.js
// @updateURL          https://raw.githubusercontent.com/tsai82118/bili-passive-helper/main/bili-passive-helper.user.js
// @description        純被動偵測 B 站動態／專欄無損原圖（自動剝除 @ 壓縮後綴與多節點備援）、長圖、GIF、Live Photo 實況短片、轉發原博與燈箱自動彈出；影片／番劇頁一鍵複製乾淨 BV/EP 與作者空間乾淨網址、另存無損封面並支援選配狀態感知自動寬屏；檔名含發文日期、已下載標記、拖放記憶位置、面板設定抽屜與右鍵解鎖
// @description:zh-CN  纯被动检测 B 站动态／专栏无损原图（自动剥除 @ 压缩后缀与多节点备援）、长图、GIF、Live Photo 实况短片、转发原博与灯箱自动弹出；视频／番剧页一键复制干净 BV/EP 与作者空间干净网址、另存无损封面并支持选配状态感知自动宽屏；文件名含发文日期、已下载标记、拖放记忆位置、面板设置抽屉与右键解锁
// @description:en     Passive-first Bilibili helper for lossless original/long photos, Live Photos, lightbox auto-popup, reposts, clean BV/EP & author space URLs for yt-dlp, lossless video covers & opt-in state-aware auto-widescreen — date-stamped filenames, downloaded badges, draggable UI, settings drawer customization, and right-click unlock.
// @match              https://www.bilibili.com/opus/*
// @match              https://www.bilibili.com/read/*
// @match              https://www.bilibili.com/video/*
// @match              https://www.bilibili.com/list/*
// @match              https://www.bilibili.com/bangumi/play/*
// @match              https://www.bilibili.com/festival/*
// @match              https://www.bilibili.com/*/opus/*
// @match              https://www.bilibili.com/*/read/*
// @match              https://www.bilibili.com/*/video/*
// @match              https://www.bilibili.com/*/list/*
// @match              https://www.bilibili.com/*/bangumi/play/*
// @match              https://www.bilibili.com/*/festival/*
// @match              https://t.bilibili.com/*
// @match              https://space.bilibili.com/*
// @match              https://m.bilibili.com/*
// @compatible         firefox
// @compatible         chrome
// @compatible         edge
// @grant              GM_registerMenuCommand
// @grant              GM_setClipboard
// @grant              GM_getValue
// @grant              GM_setValue
// @grant              GM_openInTab
// @grant              GM_download
// @grant              GM_xmlhttpRequest
// @grant              unsafeWindow
// @connect            bilibili.com
// @connect            *.bilibili.com
// @connect            hdslb.com
// @connect            *.hdslb.com
// @connect            biliimg.com
// @connect            *.biliimg.com
// @connect            bilivideo.com
// @connect            *.bilivideo.com
// @connect            bilivideo.cn
// @connect            *.bilivideo.cn
// @connect            akamaized.net
// @connect            *.akamaized.net
// @noframes
// @run-at             document-start
// ==/UserScript==

(() => {
  'use strict';

  if (window.top !== window.self) return;

  const VIEWER_HASH_PREFIX = '#bili_media_viewer=';
  const IS_BG_VIEWER_TAB =
    typeof location !== 'undefined' &&
    typeof location.hash === 'string' &&
    location.hash.startsWith(VIEWER_HASH_PREFIX);

  if (IS_BG_VIEWER_TAB) {
    try { window.stop(); } catch {}
  }

  // ====== 基本設定 ======
  // false = 直接由瀏覽器存進預設下載資料夾（批次多圖推薦）；true = 每個檔案彈出「另存新檔」對話框
  const MEDIA_SAVE_AS_DIALOG = false;
  const PHOTO_RECOMMEND_THRESHOLD = 5; // 達 5 張以上亮綠燈推薦批次另存
  const MAX_FILENAME_LEN = 160;        // 檔名安全上限
  const MAX_DOWNLOADED_RECORDS = 3000; // 已下載標記上限（自動淘汰最舊）
  const DEFAULT_VIDEO_AUTO_COLLAPSE_MS = 8000; // 純影片頁 (/video/...) 預設播放滿幾毫秒後自動收合（8000 = 8 秒；設為 0 停用，可在 ⚙️ 面板設定自訂）
  const MAX_VIDEO_AUTO_COLLAPSE_SEC = 600;     // 自動收合自訂秒數上限（10 分鐘）

  const DOWNLOADED_STORE_KEY = 'bili_downloaded_v1';
  const POS_STORE_KEY = 'bili_panel_pos_v1';
  const UNLOCK_RC_KEY = 'bili_unlock_rightclick_v1';
  const AUTO_MARK_VIDEO_KEY = 'bili_auto_mark_video_copy_v1';
  const AUTO_WIDESCREEN_KEY = 'bili_auto_widescreen_v1';
  const BTN_LAYOUT_STORE_KEY = 'bili_btn_layout_v1';
  const VIDEO_AUTO_COLLAPSE_KEY = 'bili_video_auto_collapse_ms_v1';
  const PANEL_ROOT_ID = 'bili-passive-helper-root';

  const BILI_MEDIA_HEADERS = {
    Referer: 'https://www.bilibili.com/',
    Origin: 'https://www.bilibili.com',
  };

  const BILI_QN_LABELS = {
    127: '8K超高清',
    126: '杜比視界',
    125: 'HDR真彩',
    120: '4K超清',
    116: '1080P60',
    112: '1080P+',
    80: '1080P',
    74: '720P60',
    64: '720P',
    32: '480P',
    16: '360P',
  };

  const pageWin =
    typeof unsafeWindow !== 'undefined' && unsafeWindow
      ? unsafeWindow.self || unsafeWindow
      : window;

  if (IS_BG_VIEWER_TAB) {
    try { pageWin.fetch = () => new Promise(() => {}); } catch {}
    try {
      if (pageWin.XMLHttpRequest?.prototype) {
        pageWin.XMLHttpRequest.prototype.send = function () {};
      }
    } catch {}
    try {
      if (pageWin.history) {
        pageWin.history.replaceState = () => {};
        pageWin.history.pushState = () => {};
      }
    } catch {}
  }

  const rawFetch =
    pageWin !== window && typeof window.fetch === 'function'
      ? window.fetch.bind(window)
      : typeof pageWin.fetch === 'function'
      ? pageWin.fetch.bind(pageWin)
      : null;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const pad2 = (n) => String(n).padStart(2, '0');

  const fmtTime = (ts) => {
    if (!ts) return '-';
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return '-';
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  };

  // 解析 B 站各式發文時間（Unix 秒/毫秒、ISO、中文日期如 2026年12月14日 22:05、编辑于...、相對時間）-> 毫秒時間戳
  const parseBiliDate = (raw) => {
    if (!raw && raw !== 0) return 0;
    if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
      return raw < 1e12 ? raw * 1000 : raw;
    }
    if (raw instanceof Date) return Number.isNaN(raw.getTime()) ? 0 : raw.getTime();
    let s = String(raw).trim();
    if (!s) return 0;
    if (/^\d{9,13}$/.test(s)) {
      const n = Number(s);
      return n < 1e12 ? n * 1000 : n;
    }
    s = s.replace(/^(?:发布于|發布於|编辑于|編輯於|更新于|更新於)\s*/i, '').replace(/\s*·.*$/, '').trim();

    // 2026年12月14日 22:05(:30) 或 12月14日 22:05
    let m = s.match(/(\d{4})年(\d{1,2})月(\d{1,2})日(?:\s*(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (m) {
      return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)).getTime();
    }
    const now = new Date();
    m = s.match(/^(\d{1,2})月(\d{1,2})日(?:\s*(\d{1,2}):(\d{2}))?/);
    if (m) {
      let d = new Date(now.getFullYear(), +m[1] - 1, +m[2], +(m[3] || 0), +(m[4] || 0));
      if (d.getTime() > now.getTime() + 86400000) d = new Date(now.getFullYear() - 1, +m[1] - 1, +m[2], +(m[3] || 0), +(m[4] || 0));
      return d.getTime();
    }
    // 2026-12-14 22:05:00 或 2026/12/14
    m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (m) {
      return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)).getTime();
    }
    m = s.match(/^(\d{1,2})-(\d{1,2})(?:\s+(\d{1,2}):(\d{2}))?$/);
    if (m) {
      let d = new Date(now.getFullYear(), +m[1] - 1, +m[2], +(m[3] || 0), +(m[4] || 0));
      if (d.getTime() > now.getTime() + 86400000) d = new Date(now.getFullYear() - 1, +m[1] - 1, +m[2], +(m[3] || 0), +(m[4] || 0));
      return d.getTime();
    }
    if (/^刚刚|^剛剛/.test(s)) return Date.now();
    m = s.match(/^(\d+)\s*(?:秒前|秒鐘前|秒钟前)/);
    if (m) return Date.now() - +m[1] * 1000;
    m = s.match(/^(\d+)\s*(?:分钟前|分鐘前)/);
    if (m) return Date.now() - +m[1] * 60000;
    m = s.match(/^(\d+)\s*(?:小时前|小時前)/);
    if (m) return Date.now() - +m[1] * 3600000;
    m = s.match(/^昨天(?:\s*(\d{1,2}):(\d{2}))?/);
    if (m) {
      const d = new Date(now);
      d.setDate(d.getDate() - 1);
      d.setHours(+(m[1] || 0), +(m[2] || 0), 0, 0);
      return d.getTime();
    }
    m = s.match(/^前天(?:\s*(\d{1,2}):(\d{2}))?/);
    if (m) {
      const d = new Date(now);
      d.setDate(d.getDate() - 2);
      d.setHours(+(m[1] || 0), +(m[2] || 0), 0, 0);
      return d.getTime();
    }
    const parsed = Date.parse(s);
    return Number.isNaN(parsed) ? 0 : parsed;
  };

  const fmtDateCompact = (raw) => {
    const ts = parseBiliDate(raw);
    if (!ts) return '';
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return '';
    return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}`;
  };

  const copyText = (text) => {
    try {
      GM_setClipboard(text);
      return true;
    } catch {
      try {
        navigator.clipboard?.writeText(text);
        return true;
      } catch {
        return false;
      }
    }
  };

  // ====== 偏好設定 ======
  const getUnlockRightClick = () => {
    try { return Boolean(GM_getValue(UNLOCK_RC_KEY, true)); } catch { return true; }
  };
  const setUnlockRightClick = (enabled) => {
    try { GM_setValue(UNLOCK_RC_KEY, Boolean(enabled)); } catch {}
  };

  const getAutoMarkVideoCopy = () => {
    try { return Boolean(GM_getValue(AUTO_MARK_VIDEO_KEY, false)); } catch { return false; }
  };
  const setAutoMarkVideoCopy = (enabled) => {
    try { GM_setValue(AUTO_MARK_VIDEO_KEY, Boolean(enabled)); } catch {}
  };

  /**
   * 正規化純影片頁自動收合毫秒數（未設定／非法值回預設 8000ms，<=0 回 0 停用，>0 夾限 1–600s）。
   */
  const sanitizeVideoAutoCollapseMs = (raw) => {
    if (raw === null || raw === undefined || typeof raw === 'boolean') return DEFAULT_VIDEO_AUTO_COLLAPSE_MS;
    if (typeof raw === 'string' && !raw.trim()) return DEFAULT_VIDEO_AUTO_COLLAPSE_MS;
    const n = Number(raw);
    if (!Number.isFinite(n)) return DEFAULT_VIDEO_AUTO_COLLAPSE_MS;
    if (n <= 0) return 0;
    const sec = Math.max(1, Math.min(MAX_VIDEO_AUTO_COLLAPSE_SEC, Math.round(n / 1000)));
    return sec * 1000;
  };
  const getVideoAutoCollapseMs = () => {
    try { return sanitizeVideoAutoCollapseMs(GM_getValue(VIDEO_AUTO_COLLAPSE_KEY, DEFAULT_VIDEO_AUTO_COLLAPSE_MS)); }
    catch { return DEFAULT_VIDEO_AUTO_COLLAPSE_MS; }
  };
  const setVideoAutoCollapseMs = (ms) => {
    const cleanMs = sanitizeVideoAutoCollapseMs(ms);
    try { GM_setValue(VIDEO_AUTO_COLLAPSE_KEY, cleanMs); } catch {}
    return cleanMs;
  };

  // ====== 右鍵與拖曳保護解鎖 ======
  const installRightClickUnlock = () => {
    const onUnlock = (e) => {
      if (!getUnlockRightClick()) return;
      const t = e.target;
      if (!t || !(t instanceof Element)) return;
      if (
        t.tagName === 'IMG' ||
        t.tagName === 'VIDEO' ||
        t.closest('.b-img, .opus-module-top__album, .opus-module-content, .bili-album, .bili-dyn-gallery, .article-holder, #read-article-holder')
      ) {
        e.stopPropagation();
      }
    };
    document.addEventListener('contextmenu', onUnlock, true);
    document.addEventListener('dragstart', onUnlock, true);
  };
  if (!IS_BG_VIEWER_TAB) installRightClickUnlock();

  // ====== 統一檔名產生器：Bilibili_作者[_YYYYMMDD]_ID[_p頁碼][_live].ext ======
  const sanitizeFilenamePart = (s, trimEdges = true) => {
    let out = String(s || '')
      .replace(/[\u0000-\u001f\u007f<>:"/\\|?*\u200b-\u200d\ufeff]/g, '')
      .replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, '')
      .replace(/\s+/g, '_');
    if (trimEdges) out = out.replace(/^[.\s]+|[.\s]+$/g, '');
    return out;
  };

  const buildMediaFilename = (authorName, idStr, suffix = '', ext = 'jpg', createdAt = '') => {
    const cleanId = sanitizeFilenamePart(idStr, true) || 'media';
    const cleanSuffix = sanitizeFilenamePart(suffix, false);
    const cleanExt = String(ext || 'jpg').replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'jpg';
    const datePart = fmtDateCompact(createdAt);
    const dateSeg = datePart ? `_${datePart}` : '';
    const tail = `${dateSeg}_${cleanId}${cleanSuffix}.${cleanExt}`;
    const prefix = 'Bilibili_';
    let cleanAuthor = sanitizeFilenamePart(authorName);
    if (!cleanAuthor) return `Bilibili${tail}`;

    const maxAuthorLen = Math.max(16, MAX_FILENAME_LEN - prefix.length - tail.length);
    if (cleanAuthor.length > maxAuthorLen) {
      cleanAuthor = cleanAuthor.slice(0, maxAuthorLen).replace(/[+._-]+$/, '');
    }
    return `${prefix}${cleanAuthor}${tail}`;
  };

  // ====== 本機儲存工具：已下載標記（3000 上限）+ 懸浮列位置 ======
  const parseStoreObj = (key) => {
    try {
      const raw = GM_getValue(key, '');
      if (!raw) return null;
      const obj = typeof raw === 'string' ? JSON.parse(raw) : raw;
      return obj && typeof obj === 'object' ? obj : null;
    } catch {
      return null;
    }
  };

  const loadDownloadedMap = () => parseStoreObj(DOWNLOADED_STORE_KEY) || {};
  const saveDownloadedMap = (map) => {
    try {
      const entries = Object.entries(map);
      if (entries.length > MAX_DOWNLOADED_RECORDS) {
        entries.sort((a, b) => (b[1]?.at || 0) - (a[1]?.at || 0));
        map = Object.fromEntries(entries.slice(0, MAX_DOWNLOADED_RECORDS));
      }
      GM_setValue(DOWNLOADED_STORE_KEY, JSON.stringify(map));
    } catch {}
  };

  const getBundleDownloadKeys = (bundle) => {
    if (!bundle) return [];
    const keys = [];
    const push = (k) => { if (k && !keys.includes(k)) keys.push(k); };
    const { pageId, post, video, photos, isLightbox } = bundle;

    if (video) {
      if (video.bvid) push(`bvid:${video.bvid}`);
      if (video.epId) push(`ep:${video.epId}`);
      if (video.ssId && !video.epId) push(`ss:${video.ssId}`);
      if (video.aid) push(`aid:${video.aid}`);
    }
    if (isLightbox && !post) {
      if (bundle.lightbox?.postId) push(`opus:${bundle.lightbox.postId}`);
      if (photos?.[0]?.pathKey) push(`img:${photos[0].pathKey}`);
      return keys;
    }
    if (post?.mediaOriginId) push(`opus:${post.mediaOriginId}`);
    if (post?.id) push(post.kind === 'read' ? `cv:${String(post.id).replace(/^cv/i, '')}` : `opus:${post.id}`);
    if (pageId?.bvid) push(`bvid:${pageId.bvid}`);
    if (pageId?.epId) push(`ep:${pageId.epId}`);
    if (pageId?.ssId && !pageId.epId) push(`ss:${pageId.ssId}`);
    if (pageId?.aid) push(`aid:${pageId.aid}`);
    if (pageId?.cvId) push(`cv:${pageId.cvId}`);
    if (pageId?.id) push(`opus:${pageId.id}`);
    return keys;
  };

  const getDownloadedRecord = (bundle) => {
    const keys = getBundleDownloadKeys(bundle);
    if (!keys.length) return null;
    const map = loadDownloadedMap();
    for (const k of keys) {
      if (map[k]) return { key: k, ...map[k] };
    }
    return null;
  };

  const markBundleDownloaded = (bundle, kind, count = 1) => {
    const keys = getBundleDownloadKeys(bundle);
    if (!keys.length) return null;
    const map = loadDownloadedMap();
    const entry = {
      at: Date.now(),
      kind: String(kind || 'media'),
      count: Number(count) || 1,
      id: bundle.idLabel || '',
      author: bundle.author || '',
    };
    map[keys[0]] = entry;
    if (bundle.post?.isRepost && bundle.post?.id) {
      const rtKey = `opus:${bundle.post.id}`;
      if (rtKey !== keys[0]) map[rtKey] = entry;
    }
    saveDownloadedMap(map);
    return { key: keys[0], ...entry };
  };

  const clearBundleDownloaded = (bundle) => {
    const keys = getBundleDownloadKeys(bundle);
    if (!keys.length) return 0;
    const map = loadDownloadedMap();
    let removed = 0;
    for (const k of keys) {
      if (map[k]) { delete map[k]; removed++; }
    }
    if (removed) saveDownloadedMap(map);
    return removed;
  };

  const loadSavedPos = () => {
    const obj = parseStoreObj(POS_STORE_KEY);
    if (obj && typeof obj.left === 'number' && typeof obj.top === 'number') {
      return { left: obj.left, top: obj.top };
    }
    return null;
  };
  const savePos = (left, top) => {
    try { GM_setValue(POS_STORE_KEY, JSON.stringify({ left: Math.round(left), top: Math.round(top) })); } catch {}
  };
  const clearSavedPos = () => {
    try { GM_setValue(POS_STORE_KEY, ''); } catch {}
  };

  // ====== 動作按鈕註冊表與可自癒跨排佈局儲存 ======
  const BUTTON_DEFS = [
    { id: 'url',        defaultRow: 0, label: '🔗 複製乾淨網址 / 網址',  contextTag: '全頁面',         uiKey: 'urlBtn' },
    { id: 'fullSeries', defaultRow: 0, label: '📑 全集網址',             contextTag: '僅多P影片',      uiKey: 'fullSeriesBtn' },
    { id: 'authorUrl',  defaultRow: 0, label: '👤 作者空間',             contextTag: '全頁面',         uiKey: 'authorUrlBtn' },
    { id: 'linkedVid',  defaultRow: 0, label: '🎬 複製附帶影片',         contextTag: '僅動態附片',     uiKey: 'linkedVidBtn' },
    { id: 'markDl',     defaultRow: 0, label: '✓ 標記已下載',           contextTag: '全頁面',         uiKey: 'markDlBtn' },
    { id: 'dump',       defaultRow: 0, label: '📋 格式',                 contextTag: '全頁面',         uiKey: 'dumpBtn' },
    { id: 'api',        defaultRow: 0, label: '⚠️ 查API / 已就緒',       contextTag: '全頁面',         uiKey: 'apiBtn' },
    { id: 'openPhotos', defaultRow: 1, label: '🖼️ 背景開原圖 / 封面',   contextTag: '僅圖文／封面',   uiKey: 'openPhotosBtn' },
    { id: 'savePhotos', defaultRow: 1, label: '💾 另存照片 / 封面原圖',  contextTag: '僅圖文／封面',   uiKey: 'savePhotosBtn' },
    { id: 'saveLive',   defaultRow: 1, label: '🎞️ 另存 Live',            contextTag: '僅含Live圖',     uiKey: 'saveLiveBtn' },
    { id: 'saveAll',    defaultRow: 1, label: '📦 全部另存',             contextTag: '僅圖+Live',      uiKey: 'saveAllBtn' },
    { id: 'wide',       defaultRow: 1, label: '🖥️ 自動寬屏',             contextTag: '僅影片／番劇頁', uiKey: 'wideBtn' },
    { id: 'rc',         defaultRow: 1, label: '🔓 右鍵解鎖',             contextTag: '媒體／影片頁',   uiKey: 'rcBtn' },
  ];
  const BUTTON_DEF_MAP = new Map(BUTTON_DEFS.map((d) => [d.id, d]));

  const getDefaultButtonLayout = () => ({
    v: 1,
    rows: [
      BUTTON_DEFS.filter((d) => d.defaultRow === 0).map((d) => d.id),
      BUTTON_DEFS.filter((d) => d.defaultRow === 1).map((d) => d.id),
    ],
    hidden: [],
  });

  /**
   * 驗證並自癒按鈕跨排佈局：移除無效 ID、消除跨排重複、補回遺失按鈕至預設排，並保留合法空白排。
   */
  const normalizeButtonLayout = (raw) => {
    let obj = raw;
    if (typeof raw === 'string') {
      try { obj = raw ? JSON.parse(raw) : null; } catch { obj = null; }
    }
    if (!obj || typeof obj !== 'object' || !Array.isArray(obj.rows)) {
      return getDefaultButtonLayout();
    }
    const rawRows = [
      Array.isArray(obj.rows[0]) ? obj.rows[0] : [],
      Array.isArray(obj.rows[1]) ? obj.rows[1] : [],
    ];
    const seen = new Set();
    const rows = [[], []];
    for (let r = 0; r < 2; r++) {
      for (const id of rawRows[r]) {
        if (typeof id === 'string' && BUTTON_DEF_MAP.has(id) && !seen.has(id)) {
          seen.add(id);
          rows[r].push(id);
        }
      }
    }
    for (const def of BUTTON_DEFS) {
      if (!seen.has(def.id)) {
        seen.add(def.id);
        rows[def.defaultRow].push(def.id);
      }
    }
    const hidden = [];
    const hiddenSeen = new Set();
    if (Array.isArray(obj.hidden)) {
      for (const id of obj.hidden) {
        if (typeof id === 'string' && BUTTON_DEF_MAP.has(id) && !hiddenSeen.has(id)) {
          hiddenSeen.add(id);
          hidden.push(id);
        }
      }
    }
    return { v: 1, rows, hidden };
  };

  let currentButtonLayout = null;
  const loadButtonLayout = () => {
    try { return normalizeButtonLayout(GM_getValue(BTN_LAYOUT_STORE_KEY, '')); }
    catch { return getDefaultButtonLayout(); }
  };
  const getActiveButtonLayout = () => {
    if (!currentButtonLayout) currentButtonLayout = loadButtonLayout();
    return currentButtonLayout;
  };
  const reloadButtonLayoutFromStore = () => {
    currentButtonLayout = loadButtonLayout();
    return currentButtonLayout;
  };
  const saveButtonLayout = (layout) => {
    const normalized = normalizeButtonLayout(layout);
    currentButtonLayout = normalized;
    try { GM_setValue(BTN_LAYOUT_STORE_KEY, JSON.stringify(normalized)); } catch {}
    return normalized;
  };
  const resetButtonLayout = () => saveButtonLayout(getDefaultButtonLayout());

  let downloadBusy = false;
  let lastCopiedVideoKey = '';

  // ====== URL、原圖還原與簽名保護工具 ======
  const normalizeUrl = (raw) => {
    if (typeof raw !== 'string') return '';
    let u = raw
      .trim()
      .replace(/\\u0026|\\u003d|\\\/|&amp;/gi, (m) => {
        const k = m.toLowerCase();
        if (k === '\\u0026' || k === '&amp;') return '&';
        if (k === '\\u003d') return '=';
        if (k === '\\/') return '/';
        return m;
      });
    if (!u || /^(?:blob|data|javascript):/i.test(u)) return '';
    if (u.startsWith('//')) u = 'https:' + u;
    else if (u.startsWith('http://')) u = 'https://' + u.slice(7);
    return /^https:\/\//i.test(u) ? u : '';
  };

  // 判斷是否為帶簽名參數的影音 CDN 網址（重試時不可附 download_timestamp 以免破壞簽名）
  const isSignedMediaUrl = (raw) => {
    const u = String(raw || '');
    if (!u) return false;
    try {
      const parsed = new URL(u);
      if (/(?:^|\.)(?:bilivideo\.com|bilivideo\.cn|akamaized\.net)$/i.test(parsed.hostname)) return true;
      const keys = ['e', 'upsig', 'auth_key', 'deadline', 'sign', 'os', 'trid', 'uipk', 'nbs', 'mid', 'oid', 'gen'];
      for (const k of keys) {
        if (parsed.searchParams.has(k)) return true;
      }
      return /[?&](?:e|upsig|auth_key|deadline|sign)=/i.test(parsed.search);
    } catch {
      return /(?:bilivideo\.com|bilivideo\.cn|[?&](?:e|upsig|auth_key|deadline)=)/i.test(u);
    }
  };

  let bustSeq = 0;
  const appendCacheBuster = (url) => {
    if (!url || isSignedMediaUrl(url)) return url;
    const clean = String(url).replace(/([?&])download_timestamp=\d+&?/g, '$1').replace(/[?&]$/, '');
    const now = Date.now();
    bustSeq = now > bustSeq ? now : bustSeq + 1;
    return `${clean}${clean.includes('?') ? '&' : '?'}download_timestamp=${bustSeq}`;
  };

  const isBiliImageHost = (hostname) => /(?:^|\.)(?:hdslb\.com|biliimg\.com)$/i.test(String(hostname || ''));

  // 過濾頭像、表情、裝扮、大會員角標、活動裝飾、靜態資源等非正文圖片
  const isNonContentBiliImage = (url) => {
    const u = normalizeUrl(url);
    if (!u) return true;
    try {
      const parsed = new URL(u);
      const host = parsed.hostname.toLowerCase();
      const path = parsed.pathname.toLowerCase();
      if (/^(?:s\d+|static|activity|boss|passport)\.hdslb\.com$/i.test(host)) return true;
      if (
        /\/bfs\/(?:face|emote|garb|vip|sycp|activity-plat|seed\/jinkela|static|baselabs|vc\/|planet\/|mall\/|archive\/.*_avatar)/i.test(path) ||
        /\/bfs\/(?:new_dyn|album|opus|article)\/.*(?:icon|badge|logo)_/i.test(path) ||
        /noface\.jpg|default_avatar/i.test(path)
      ) {
        return true;
      }
      return false;
    } catch {
      return true;
    }
  };

  // 將 *.hdslb.com / *.biliimg.com 的 @... 縮圖壓縮後綴完整剝除，還原原始無損檔
  const stripBiliImageSuffix = (raw) => {
    const u = normalizeUrl(raw);
    if (!u) return '';
    try {
      const parsed = new URL(u);
      if (isBiliImageHost(parsed.hostname)) {
        const atIdx = parsed.pathname.indexOf('@');
        if (atIdx > 0) parsed.pathname = parsed.pathname.slice(0, atIdx);
        parsed.search = '';
        parsed.hash = '';
        return parsed.href;
      }
      return parsed.href;
    } catch {
      return u.replace(/@[^/?#]*$/, '');
    }
  };

  // 跨 i0/i1/i2.hdslb.com 正規化 pathname 作為去重鍵與燈箱反查鍵
  const normalizedImagePathKey = (raw) => {
    const stripped = stripBiliImageSuffix(raw);
    if (!stripped) return '';
    try {
      const parsed = new URL(stripped);
      return isBiliImageHost(parsed.hostname) ? parsed.pathname.toLowerCase() : `${parsed.hostname.toLowerCase()}${parsed.pathname.toLowerCase()}`;
    } catch {
      return stripped.toLowerCase();
    }
  };

  // 自動產生 i0 / i1 / i2.hdslb.com 備援節點清單
  const buildHdslbFallbackUrls = (origUrl) => {
    const clean = stripBiliImageSuffix(origUrl);
    if (!clean) return [];
    const out = [clean];
    try {
      const parsed = new URL(clean);
      if (/^i[012]\.hdslb\.com$/i.test(parsed.hostname)) {
        for (const host of ['i0.hdslb.com', 'i1.hdslb.com', 'i2.hdslb.com']) {
          if (parsed.hostname.toLowerCase() !== host) {
            const alt = new URL(clean);
            alt.hostname = host;
            out.push(alt.href);
          }
        }
      }
    } catch {}
    return [...new Set(out)];
  };

  const guessImageExt = (url) => {
    const clean = stripBiliImageSuffix(url);
    try {
      const m = new URL(clean).pathname.match(/\.(jpe?g|png|gif|webp|heic|avif|bmp)$/i);
      if (m) return m[1].toLowerCase() === 'jpeg' ? 'jpg' : m[1].toLowerCase();
    } catch {}
    return 'jpg';
  };

  const guessVideoExt = (url, defaultExt = 'mp4') => {
    if (!url) return defaultExt;
    try {
      const m = new URL(url).pathname.match(/\.(mp4|mov|m4v|mkv|webm|flv)$/i);
      if (m) return m[1].toLowerCase();
    } catch {}
    return defaultExt;
  };

  // 多語系路徑前綴（如 /zh-Hant/video/...、/en/opus/...）單一剝除來源：
  // 僅當開頭單一 BCP-47 語系段（主語言 2 字母 ISO 639-1，可帶子標籤，並排除保留縮寫）
  // 後接合法功能段時才剝除，一般功能路徑（/video/...、/v/...）原樣保留。
  const stripBiliLocalePrefix = (pathname, allowNumericTarget = false) => {
    const path = String(pathname || '');
    if (!path.startsWith('/')) return path;
    const parts = path.split('/');
    const first = parts[1] || '';
    const second = (parts[2] || '').toLowerCase();
    const reservedSegments = ['av', 'cv', 'ep', 'ss', 'h5', 'pc', 'tv', 'js'];
    if (reservedSegments.includes(first.toLowerCase())) return path;
    if (!/^[a-z]{2}(?:-(?:[a-z]{2,4}|\d{3})){0,2}$/i.test(first)) return path;
    const allowedTargets = ['video', 'opus', 'read', 'list', 'bangumi', 'festival', 'dynamic', 'space', 'h5'];
    const isAllowedTarget = allowedTargets.includes(second) || (allowNumericTarget && /^\d+$/.test(parts[2] || ''));
    if (!isAllowedTarget) return path;
    return '/' + parts.slice(2).join('/');
  };

  // 從作者空間連結抽出純數字 UID（支援協議相對／完整網址與有無語系前綴）
  const extractSpaceUidFromHref = (rawHref) => {
    const href = String(rawHref || '').trim();
    if (!href) return '';
    try {
      let parsed;
      if (/^https?:\/\//i.test(href)) parsed = new URL(href);
      else if (href.startsWith('//')) parsed = new URL(href, location.origin);
      else if (href.startsWith('/')) parsed = new URL(href, location.origin);
      else parsed = new URL(`https://${href}`);
      if (!/^space\.bilibili\.com$/i.test(parsed.hostname)) return '';
      const m = stripBiliLocalePrefix(parsed.pathname, true).match(/^\/(\d+)(?:\/|$)/);
      return m ? m[1] : '';
    } catch {
      return '';
    }
  };

  const isValidBiliLiveUrl = (raw) => {
    const u = normalizeUrl(raw);
    if (!u) return false;
    try {
      const parsed = new URL(u);
      const host = parsed.hostname.toLowerCase();
      // 明確排除 B 站直播間網址，避免誤判為 Live Photo
      if (/(?:^|\.)live\.bilibili\.com$/i.test(host)) return false;
      if (/(?:^|\.)(?:bilibili\.com)$/i.test(host) && /^\/(?:video|opus|read|bangumi|space|h5)/i.test(stripBiliLocalePrefix(parsed.pathname))) {
        return false;
      }
      if (/\.(?:jpe?g|png|gif|webp|avif|bmp|svg|html?|json)$/i.test(parsed.pathname)) return false;
      if (/\/(?:null|undefined)(?:\.[a-z0-9]+)?$/i.test(parsed.pathname)) return false;
      return true;
    } catch {
      return false;
    }
  };

  const normalizeBvid = (raw) => {
    const m = String(raw || '').match(/\b(BV[0-9A-Za-z]{10})\b/i);
    return m ? 'BV' + m[1].slice(2) : '';
  };

  const parseBiliVideoRef = (rawUrlOrId) => {
    const s = String(rawUrlOrId || '').trim();
    if (!s) return null;
    const bv = normalizeBvid(s);
    if (bv) return { kind: 'video', bvid: bv, aid: '', epId: '', ssId: '', cleanUrl: `https://www.bilibili.com/video/${bv}/` };
    let m = s.match(/(?:\/video\/|\b)av(\d{4,})\b/i);
    if (m) return { kind: 'video', bvid: '', aid: m[1], epId: '', ssId: '', cleanUrl: `https://www.bilibili.com/video/av${m[1]}/` };
    m = s.match(/\/bangumi\/play\/ep(\d+)/i);
    if (m) return { kind: 'bangumi', bvid: '', aid: '', epId: m[1], ssId: '', cleanUrl: `https://www.bilibili.com/bangumi/play/ep${m[1]}` };
    m = s.match(/\/bangumi\/play\/ss(\d+)/i);
    if (m) return { kind: 'bangumi', bvid: '', aid: '', epId: '', ssId: m[1], cleanUrl: `https://www.bilibili.com/bangumi/play/ss${m[1]}` };
    return null;
  };

  // ====== 全域被動快取 & 手動 API 保護狀態 ======
  const cache = {
    postsById: new Map(),       // opusId / dynamicId / "cv12345" -> PostRecord
    videosByKey: new Map(),     // "BV..." / "av..." / "ep..." / "ss..." -> VideoRecord
    imgPathToPostId: new Map(), // normalizedImagePathKey -> postId（供動態流燈箱反查原博）
    videoKeyToPostId: new Map(), // "BV..." / "av..." / "ep..." / "ss..." -> postId（供動態流影片卡片反查完整快取）
    passiveLiveByPage: new Map(), // post:<id> | img:<pathKey> -> [LiveItem]（相簿 DOM <video> 被動兜底）
  };

  const apiState = {
    blocked: false,
    blockReason: '',
    busy: false,
    lastAt: 0,
    cooldownMs: 5000,
    queriedIds: new Set(),
  };

  // 標準化路由鍵：小寫 host + 去語系前綴並去除尾斜線的路徑 + 有效內容參數（固定順序），
  // 供 SPA 切頁偵測比對；同影片由 /<locale>/video/... 被 replaceState 改寫回 /video/... 時鍵值不變。
  const getCanonicalRouteKey = () => {
    const host = String(location.hostname || '').toLowerCase();
    const allowNumericTarget = /^(?:t|space)\.bilibili\.com$/i.test(host);
    let path = stripBiliLocalePrefix(location.pathname, allowNumericTarget);
    path = path.replace(/\/+$/, '') || '/';
    const sp = new URLSearchParams(location.search || '');
    const params = [];
    for (const key of ['bvid', 'aid', 'oid', 'p']) {
      const value = sp.get(key);
      if (value !== null && value !== '') params.push(`${key}=${value}`);
    }
    return `${host}${path}${params.length ? `?${params.join('&')}` : ''}`;
  };

  const initialRouteKey = getCanonicalRouteKey();
  let hasSpaNavigated = false;

  let uiUpdateTimer = null;
  const scheduleUiUpdate = (delay = 180) => {
    if (uiUpdateTimer) return;
    uiUpdateTimer = setTimeout(() => {
      uiUpdateTimer = null;
      updateUi();
    }, delay);
  };

  const getOrCreatePost = (rawId, kind = 'opus') => {
    const id = String(rawId || '').trim();
    if (!id) return null;
    if (!cache.postsById.has(id)) {
      if (cache.postsById.size > 250) {
        const cur = getPageIdentity();
        for (const [k] of cache.postsById) {
          if (k !== cur.id && k !== (cur.cvId ? `cv${cur.cvId}` : '')) {
            cache.postsById.delete(k);
            break;
          }
        }
      }
      cache.postsById.set(id, {
        id,
        kind,
        uid: '',
        author: '',
        title: '',
        createdAt: '',
        isRepost: false,
        mediaOwnerUid: '',
        mediaOwnerName: '',
        mediaOriginId: '',
        mediaOriginCreatedAt: '',
        visibility: { type: 'unknown', label: '' },
        isChargingOnly: false,
        detailRank: 0, // 0=dom, 1=feed, 2=full detail
        photos: [],
        liveVideos: [],
        linkedVideos: [],
        updatedAt: Date.now(),
      });
    }
    const post = cache.postsById.get(id);
    if (kind === 'read' && post.kind !== 'read') post.kind = 'read';
    post.updatedAt = Date.now();
    return post;
  };

  const getOrCreateVideo = (ref) => {
    if (!ref) return null;
    const bvid = normalizeBvid(ref.bvid);
    const aid = ref.aid && /^\d+$/.test(String(ref.aid)) ? String(ref.aid) : '';
    const epId = ref.epId && /^\d+$/.test(String(ref.epId)) ? String(ref.epId) : '';
    const ssId = ref.ssId && /^\d+$/.test(String(ref.ssId)) ? String(ref.ssId) : '';
    const keys = [];
    if (bvid) keys.push(bvid);
    if (aid) keys.push(`av${aid}`);
    if (epId) keys.push(`ep${epId}`);
    if (ssId && !epId) keys.push(`ss${ssId}`);
    if (!keys.length) return null;

    let rec = null;
    for (const k of keys) {
      if (cache.videosByKey.has(k)) {
        rec = cache.videosByKey.get(k);
        break;
      }
    }
    if (!rec) {
      if (cache.videosByKey.size > 160) {
        const firstKey = cache.videosByKey.keys().next().value;
        if (firstKey) cache.videosByKey.delete(firstKey);
      }
      rec = {
        key: keys[0],
        kind: epId || ssId ? 'bangumi' : 'video',
        bvid,
        aid,
        epId,
        ssId,
        cid: '',
        title: '',
        author: '',
        uid: '',
        createdAt: '',
        coverUrl: '',
        coverFallbackUrls: [],
        pages: [],
        isChargingOnly: false,
        playSummary: null,
        updatedAt: Date.now(),
      };
    }
    if (bvid && !rec.bvid) rec.bvid = bvid;
    if (aid && !rec.aid) rec.aid = aid;
    if (epId && !rec.epId) rec.epId = epId;
    if (ssId && !rec.ssId) rec.ssId = ssId;
    for (const k of keys) cache.videosByKey.set(k, rec);
    rec.updatedAt = Date.now();
    return rec;
  };

  const addPhotoToPost = (post, photo, mapToPostId = true) => {
    if (!post || !photo?.url) return;
    if (isNonContentBiliImage(photo.url)) return;
    const origUrl = stripBiliImageSuffix(photo.url);
    const pathKey = normalizedImagePathKey(origUrl);
    if (!origUrl || !pathKey) return;

    if (mapToPostId && post.id) {
      if (cache.imgPathToPostId.size > 2000) {
        const firstKey = cache.imgPathToPostId.keys().next().value;
        if (firstKey) cache.imgPathToPostId.delete(firstKey);
      }
      cache.imgPathToPostId.set(pathKey, post.id);
    }

    const existing = post.photos.find((x) => x.pathKey === pathKey);
    if (existing) {
      if ((photo.width || 0) * (photo.height || 0) > (existing.width || 0) * (existing.height || 0)) {
        existing.width = photo.width || existing.width;
        existing.height = photo.height || existing.height;
        const ratio = existing.width > 0 && existing.height > 0 ? existing.height / existing.width : 0;
        existing.aspectRatio = ratio ? Number(ratio.toFixed(2)) : existing.aspectRatio;
        existing.isLong = ratio >= 2.2 || (existing.width > 0 && existing.height > 0 && existing.width / existing.height >= 2.8);
      }
      if (photo.isLive) existing.isLive = true;
      if (photo.isGif) existing.isGif = true;
      if (!existing.slideIndex && photo.slideIndex) existing.slideIndex = photo.slideIndex;
      return;
    }

    const w = Number(photo.width) || 0;
    const h = Number(photo.height) || 0;
    const ratio = w > 0 && h > 0 ? h / w : 0;
    const ext = guessImageExt(origUrl);
    const isGif = Boolean(photo.isGif || ext === 'gif');
    const isLong = ratio >= 2.2 || (w > 0 && h > 0 && w / h >= 2.8);

    post.photos.push({
      url: origUrl,
      fallbackUrls: buildHdslbFallbackUrls(origUrl),
      pathKey,
      width: w,
      height: h,
      ext,
      isGif,
      isLive: Boolean(photo.isLive),
      isLong,
      aspectRatio: ratio ? Number(ratio.toFixed(2)) : 0,
      slideIndex: photo.slideIndex || post.photos.length + 1,
    });
  };

  const addLiveVideoToPost = (post, lv) => {
    if (!post || !lv || !isValidBiliLiveUrl(lv.url)) return;
    const url = normalizeUrl(lv.url);
    const pathKey = (() => {
      try { return new URL(url).pathname.toLowerCase(); } catch { return url; }
    })();
    const existing = post.liveVideos.find(
      (x) =>
        x.url === url ||
        (x.linkedPathKey && lv.linkedPathKey && x.linkedPathKey === lv.linkedPathKey) ||
        (x.pathKey && x.pathKey === pathKey)
    );
    if (existing) {
      if (lv.slideIndex && !existing.slideIndex) existing.slideIndex = lv.slideIndex;
      if (lv.linkedPathKey && !existing.linkedPathKey) existing.linkedPathKey = lv.linkedPathKey;
      return;
    }
    post.liveVideos.push({
      url,
      fallbackUrls: buildHdslbFallbackUrls(url).filter((u) => u !== url && isValidBiliLiveUrl(u)),
      pathKey,
      linkedPathKey: lv.linkedPathKey || '',
      slideIndex: lv.slideIndex || 0,
      ext: guessVideoExt(url, 'mp4'),
      source: lv.source || 'BiliJSON',
    });
    post.liveVideos.sort((a, b) => (a.slideIndex || 999) - (b.slideIndex || 999));
  };

  const addLinkedVideoToPost = (post, lv) => {
    if (!post || !lv) return;
    const parsed = parseBiliVideoRef(lv.bvid || lv.cleanUrl || lv.jumpUrl || (lv.aid ? `av${lv.aid}` : '') || (lv.epId ? `/bangumi/play/ep${lv.epId}` : '') || (lv.ssId ? `/bangumi/play/ss${lv.ssId}` : ''));
    if (!parsed) return;
    const cleanUrl = parsed.cleanUrl;
    if (post.linkedVideos.some((x) => x.cleanUrl === cleanUrl)) return;
    const coverUrl = lv.cover && !isNonContentBiliImage(lv.cover) ? stripBiliImageSuffix(lv.cover) : '';
    post.linkedVideos.push({
      kind: parsed.kind,
      bvid: parsed.bvid || normalizeBvid(lv.bvid),
      aid: parsed.aid || (lv.aid ? String(lv.aid) : ''),
      epId: parsed.epId || (lv.epId ? String(lv.epId) : ''),
      ssId: parsed.ssId || (lv.ssId ? String(lv.ssId) : ''),
      title: String(lv.title || '').trim(),
      coverUrl,
      cleanUrl,
      source: lv.source || '',
    });
    if (post.id) {
      const vKeys = [];
      if (parsed.bvid) vKeys.push(parsed.bvid);
      if (parsed.aid) vKeys.push(`av${parsed.aid}`);
      if (parsed.epId) vKeys.push(`ep${parsed.epId}`);
      if (parsed.ssId && !parsed.epId) vKeys.push(`ss${parsed.ssId}`);
      for (const vk of vKeys) {
        if (cache.videoKeyToPostId.size > 2000) {
          const firstKey = cache.videoKeyToPostId.keys().next().value;
          if (firstKey) cache.videoKeyToPostId.delete(firstKey);
        }
        cache.videoKeyToPostId.set(vk, post.id);
      }
    }
  };

  // ====== 圖片 / Live Photo / 附帶影片 JSON 提取 ======
  const extractLiveUrlFromPicObj = (picObj) => {
    if (!picObj || typeof picObj !== 'object') return '';
    const candidates = [
      picObj.live_url,
      picObj.live_photo,
      picObj.live_video,
      picObj.live_photo_url,
      picObj.video_url,
      picObj.live?.url,
      picObj.live?.video_url,
      picObj.live?.live_url,
    ];
    for (const c of candidates) {
      const s = typeof c === 'string' ? c : c?.url || '';
      const norm = normalizeUrl(s);
      if (isValidBiliLiveUrl(norm)) return norm;
    }
    return '';
  };

  const ingestPicArrayIntoPost = (pics, post, source) => {
    if (!Array.isArray(pics) || !post) return false;
    let found = false;
    for (const pic of pics) {
      if (!pic || typeof pic !== 'object') continue;
      const rawUrl = pic.url || pic.src || pic.img_src || '';
      const origUrl = stripBiliImageSuffix(rawUrl);
      if (!origUrl || isNonContentBiliImage(origUrl)) continue;
      const liveUrl = extractLiveUrlFromPicObj(pic);
      const nextIdx = post.photos.length + 1;
      const pathKey = normalizedImagePathKey(origUrl);
      addPhotoToPost(post, {
        url: origUrl,
        width: Number(pic.width || pic.img_width) || 0,
        height: Number(pic.height || pic.img_height) || 0,
        isLive: Boolean(liveUrl),
        slideIndex: nextIdx,
      });
      found = true;
      if (liveUrl) {
        const matchedPhoto = post.photos.find((p) => p.pathKey === pathKey);
        addLiveVideoToPost(post, {
          url: liveUrl,
          linkedPathKey: pathKey,
          slideIndex: matchedPhoto?.slideIndex || nextIdx,
          source: `${source}/live`,
        });
      }
    }
    return found;
  };

  const ingestRichNodesForVideos = (nodes, post, source) => {
    if (!Array.isArray(nodes) || !post) return false;
    let found = false;
    for (const n of nodes) {
      if (!n || typeof n !== 'object') continue;
      const rich = n.rich || n;
      const rType = String(rich.type || '');
      if (
        rType === 'RICH_TEXT_NODE_TYPE_BV' ||
        rType === 'RICH_TEXT_NODE_TYPE_AV' ||
        rType === 'RICH_TEXT_NODE_TYPE_OGV_EP' ||
        rType === 'RICH_TEXT_NODE_TYPE_OGV_SEASON'
      ) {
        const ref = parseBiliVideoRef(rich.rid || rich.jump_url || rich.orig_text || rich.text || '');
        if (ref) {
          addLinkedVideoToPost(post, { ...ref, title: rich.text || rich.orig_text || '', source });
          found = true;
        }
      }
    }
    return found;
  };

  const ingestOpusDetailItem = (item, source, detailRank = 2) => {
    if (!item || typeof item !== 'object') return null;
    const id = String(item.id_str || item.opus_id || '').trim();
    if (!id) return null;
    const post = getOrCreatePost(id, 'opus');
    if (!post) return null;

    if (detailRank >= post.detailRank) post.detailRank = detailRank;
    if (item.basic?.is_only_fans) {
      post.isChargingOnly = true;
      post.visibility = { type: 'charging', label: '充電專屬' };
    }

    const modules = Array.isArray(item.modules) ? item.modules : [];
    for (const mod of modules) {
      if (!mod || typeof mod !== 'object') continue;
      const mType = String(mod.module_type || '');

      if (mType === 'MODULE_TYPE_AUTHOR' || mod.module_author) {
        const ma = mod.module_author || {};
        if (ma.mid) post.uid = String(ma.mid);
        if (ma.name) post.author = String(ma.name);
        if (ma.pub_ts) post.createdAt = ma.pub_ts;
        else if (ma.pub_time && !post.createdAt) post.createdAt = String(ma.pub_time);
        if (ma.only_fans || /充电|充電/.test(String(ma.icon_badge?.text || ''))) {
          post.isChargingOnly = true;
          post.visibility = { type: 'charging', label: '充電專屬' };
        }
      }

      if (mType === 'MODULE_TYPE_TITLE' || mod.module_title) {
        const mt = mod.module_title || {};
        if (mt.text) post.title = String(mt.text);
      }

      if (mType === 'MODULE_TYPE_TOP' || mod.module_top) {
        const top = mod.module_top?.display || {};
        if (Array.isArray(top.album?.pics)) ingestPicArrayIntoPost(top.album.pics, post, `${source}/top_album`);
        if (top.pic && typeof top.pic === 'object') ingestPicArrayIntoPost([top.pic], post, `${source}/top_pic`);
      }

      if (mType === 'MODULE_TYPE_CONTENT' || mod.module_content) {
        const paras = Array.isArray(mod.module_content?.paragraphs) ? mod.module_content.paragraphs : [];
        for (const p of paras) {
          if (!p || typeof p !== 'object') continue;
          // para_type === 3 為裝飾分割線，跳過避免誤抓裝飾圖
          if (p.para_type === 3) continue;
          if (Array.isArray(p.pic?.pics)) ingestPicArrayIntoPost(p.pic.pics, post, `${source}/content_pic`);
          else if (p.pic?.url) ingestPicArrayIntoPost([p.pic], post, `${source}/content_pic`);

          if (Array.isArray(p.text?.nodes)) ingestRichNodesForVideos(p.text.nodes, post, `${source}/rich_text`);

          const card = p.link_card?.card;
          if (card && typeof card === 'object') {
            if (card.type === 'LINK_CARD_TYPE_UGC' && card.ugc) {
              addLinkedVideoToPost(post, {
                bvid: card.ugc.id_str || card.ugc.bvid || '',
                jumpUrl: card.ugc.jump_url || '',
                title: card.ugc.title || '',
                cover: card.ugc.cover || '',
                source: `${source}/link_card_ugc`,
              });
            }
          }
        }
      }

      if (mType === 'MODULE_TYPE_BLOCKED' || mod.module_blocked) {
        const mb = mod.module_blocked || {};
        const hintStr = `${mb.title || ''} ${mb.hint_message || ''}`;
        if (/充电|充電|大航海|付费|付費|专属|專屬/.test(hintStr)) {
          post.isChargingOnly = true;
          post.visibility = { type: 'charging', label: '充電專屬' };
        } else {
          post.visibility = { type: 'blocked', label: '受限內容' };
        }
      }
    }

    if (post.visibility.type === 'unknown') {
      post.visibility = { type: 'public', label: '公開' };
    }
    return post;
  };

  const ingestDynamicItem = (item, source, detailRank = 1) => {
    if (!item || typeof item !== 'object') return null;
    if (Array.isArray(item.modules)) return ingestOpusDetailItem(item, source, detailRank);
    const id = String(item.id_str || '').trim();
    if (!id) return null;
    const post = getOrCreatePost(id, 'dynamic');
    if (!post) return null;

    if (detailRank >= post.detailRank) post.detailRank = detailRank;

    const mods = item.modules || {};
    const ma = mods.module_author || {};
    if (ma.mid) post.uid = String(ma.mid);
    if (ma.name) post.author = String(ma.name);
    if (ma.pub_ts) post.createdAt = ma.pub_ts;
    else if (ma.pub_time && !post.createdAt) post.createdAt = String(ma.pub_time);

    const md = mods.module_dynamic || {};
    let ownFound = false;

    if (Array.isArray(md.desc?.rich_text_nodes)) {
      if (ingestRichNodesForVideos(md.desc.rich_text_nodes, post, `${source}/desc_rich`)) ownFound = true;
    }

    const major = md.major || {};
    const mType = String(major.type || '');

    if (mType === 'MAJOR_TYPE_OPUS' && major.opus) {
      if (major.opus.title && !post.title) post.title = String(major.opus.title);
      if (Array.isArray(major.opus.pics)) {
        if (ingestPicArrayIntoPost(major.opus.pics, post, `${source}/major_opus`)) ownFound = true;
      }
      if (Array.isArray(major.opus.summary?.rich_text_nodes)) {
        if (ingestRichNodesForVideos(major.opus.summary.rich_text_nodes, post, `${source}/opus_summary`)) ownFound = true;
      }
    } else if (mType === 'MAJOR_TYPE_DRAW' && major.draw) {
      if (Array.isArray(major.draw.items)) {
        if (ingestPicArrayIntoPost(major.draw.items, post, `${source}/major_draw`)) ownFound = true;
      }
    } else if (mType === 'MAJOR_TYPE_ARCHIVE' && major.archive) {
      const a = major.archive;
      if (/充电|充電/.test(String(a.badge?.text || ''))) {
        post.isChargingOnly = true;
        post.visibility = { type: 'charging', label: '充電專屬' };
      }
      addLinkedVideoToPost(post, {
        bvid: a.bvid, aid: a.aid, jumpUrl: a.jump_url, title: a.title, cover: a.cover,
        source: `${source}/major_archive`,
      });
      ownFound = true;
    } else if (mType === 'MAJOR_TYPE_UGC_SEASON' && major.ugc_season) {
      const s = major.ugc_season;
      addLinkedVideoToPost(post, {
        bvid: s.bvid, aid: s.aid, jumpUrl: s.jump_url, title: s.title, cover: s.cover,
        source: `${source}/major_ugc_season`,
      });
      ownFound = true;
    } else if (mType === 'MAJOR_TYPE_PGC' && major.pgc) {
      const p = major.pgc;
      addLinkedVideoToPost(post, {
        epId: p.epid, ssId: p.season_id, jumpUrl: p.jump_url, title: p.title, cover: p.cover,
        source: `${source}/major_pgc`,
      });
      ownFound = true;
    } else if (mType === 'MAJOR_TYPE_BLOCKED' && major.blocked) {
      const b = major.blocked;
      const hintStr = `${b.title || ''} ${b.hint_message || ''}`;
      post.isChargingOnly = /充电|充電|大航海|专属|專屬/.test(hintStr);
      post.visibility = post.isChargingOnly
        ? { type: 'charging', label: '充電專屬' }
        : { type: 'blocked', label: '受限內容' };
    }

    if (md.additional?.ugc) {
      const ugc = md.additional.ugc;
      addLinkedVideoToPost(post, {
        bvid: ugc.id_str || ugc.bvid || '', jumpUrl: ugc.jump_url, title: ugc.title, cover: ugc.cover,
        source: `${source}/additional_ugc`,
      });
      ownFound = true;
    }

    if (item.basic?.is_only_fans) {
      post.isChargingOnly = true;
      post.visibility = { type: 'charging', label: '充電專屬' };
    }
    if (post.visibility.type === 'unknown') {
      post.visibility = { type: 'public', label: '公開' };
    }

    // 支援轉發原博（orig）：外層無媒體時自動提取 orig 的圖片／Live／附帶影片
    if (item.orig && typeof item.orig === 'object') {
      const origPost = ingestDynamicItem(item.orig, `${source}/orig`, detailRank);
      if (origPost && !ownFound && !post.photos.length && !post.liveVideos.length && !post.linkedVideos.length) {
        const hasOrigMedia = origPost.photos.length || origPost.liveVideos.length || origPost.linkedVideos.length;
        if (hasOrigMedia) {
          post.isRepost = true;
          post.mediaOwnerUid = origPost.uid || '';
          post.mediaOwnerName = origPost.author || '';
          post.mediaOriginId = origPost.id || '';
          post.mediaOriginCreatedAt = origPost.createdAt || '';
          if (origPost.isChargingOnly) {
            post.isChargingOnly = true;
            post.visibility = origPost.visibility;
          }
          origPost.photos.forEach((ph) => addPhotoToPost(post, { ...ph }, false));
          origPost.liveVideos.forEach((lv) => addLiveVideoToPost(post, { ...lv }));
          origPost.linkedVideos.forEach((v) => addLinkedVideoToPost(post, { ...v }));
        }
      }
    }

    return post;
  };

  const ingestReadArticle = (info, cvIdHint = '', source = 'Read') => {
    if (!info || typeof info !== 'object') return null;
    const numId = String(info.id || cvIdHint || '').replace(/^cv/i, '').trim();
    if (!/^\d+$/.test(numId)) return null;
    const post = getOrCreatePost(`cv${numId}`, 'read');
    if (!post) return null;
    post.detailRank = Math.max(post.detailRank, 2);
    if (info.title) post.title = String(info.title);
    if (info.author?.mid || info.mid) post.uid = String(info.author?.mid || info.mid);
    if (info.author?.name || info.author_name) post.author = String(info.author?.name || info.author_name);
    if (info.publish_time || info.ctime) post.createdAt = info.publish_time || info.ctime;
    post.visibility = { type: 'public', label: '公開' };

    const urls = [];
    if (info.banner_url) urls.push(info.banner_url);
    if (Array.isArray(info.origin_image_urls)) urls.push(...info.origin_image_urls);
    if (Array.isArray(info.image_urls)) urls.push(...info.image_urls);
    if (typeof info.content === 'string') {
      const imgRe = /(?:data-src|src)=["']((?:https?:)?\/\/[^"']+(?:hdslb\.com|biliimg\.com)[^"']+)["']/gi;
      let m;
      while ((m = imgRe.exec(info.content)) !== null) urls.push(m[1]);
    }
    for (const raw of urls) {
      const orig = stripBiliImageSuffix(raw);
      if (!orig || isNonContentBiliImage(orig)) continue;
      addPhotoToPost(post, { url: orig, slideIndex: post.photos.length + 1 });
    }
    return post;
  };

  const ingestVideoData = (vd, source = 'Video') => {
    if (!vd || typeof vd !== 'object') return null;
    const bvid = normalizeBvid(vd.bvid);
    const aid = vd.aid ? String(vd.aid) : '';
    if (!bvid && !aid) return null;
    const rec = getOrCreateVideo({ bvid, aid });
    if (!rec) return null;
    if (vd.cid) rec.cid = String(vd.cid);
    if (vd.title) rec.title = String(vd.title);
    if (vd.owner?.name) rec.author = String(vd.owner.name);
    if (vd.owner?.mid) rec.uid = String(vd.owner.mid);
    if (vd.pubdate || vd.ctime) rec.createdAt = vd.pubdate || vd.ctime;
    if (vd.pic) {
      const cover = stripBiliImageSuffix(vd.pic);
      if (cover && !isNonContentBiliImage(cover)) {
        rec.coverUrl = cover;
        rec.coverFallbackUrls = buildHdslbFallbackUrls(cover);
      }
    }
    if (Array.isArray(vd.pages) && vd.pages.length) {
      rec.pages = vd.pages.map((p, idx) => ({
        page: Number(p.page) || idx + 1,
        cid: String(p.cid || ''),
        part: String(p.part || ''),
        duration: Number(p.duration) || 0,
      }));
    }
    if (vd.is_upower_exclusive || vd.is_upower_preview) {
      rec.isChargingOnly = true;
    }
    return rec;
  };

  const ingestBangumiSeason = (season, epInfoHint = null) => {
    if (!season || typeof season !== 'object') return;
    const ssId = String(season.season_id || '');
    const seasonTitle = String(season.title || season.season_title || '');
    const author = String(season.up_info?.uname || '');
    const uid = String(season.up_info?.mid || '');
    const seasonCover = season.cover ? stripBiliImageSuffix(season.cover) : '';

    if (ssId) {
      const sRec = getOrCreateVideo({ ssId });
      if (sRec) {
        if (seasonTitle) sRec.title = seasonTitle;
        if (author) sRec.author = author;
        if (uid) sRec.uid = uid;
        if (seasonCover) {
          sRec.coverUrl = seasonCover;
          sRec.coverFallbackUrls = buildHdslbFallbackUrls(seasonCover);
        }
      }
    }

    const eps = [];
    if (epInfoHint && typeof epInfoHint === 'object') eps.push(epInfoHint);
    if (Array.isArray(season.episodes)) eps.push(...season.episodes);
    if (Array.isArray(season.section)) {
      for (const sec of season.section) {
        if (Array.isArray(sec?.episodes)) eps.push(...sec.episodes);
      }
    }

    for (const ep of eps) {
      const epId = String(ep?.id || ep?.ep_id || '');
      if (!/^\d+$/.test(epId)) continue;
      const rec = getOrCreateVideo({ epId, ssId, bvid: ep.bvid, aid: ep.aid });
      if (!rec) continue;
      rec.kind = 'bangumi';
      if (ep.cid) rec.cid = String(ep.cid);
      const epTitle = [seasonTitle, ep.show_title || ep.title, ep.long_title].filter(Boolean).join(' - ');
      if (epTitle) rec.title = epTitle;
      if (author && !rec.author) rec.author = author;
      if (uid && !rec.uid) rec.uid = uid;
      if (ep.pub_time) rec.createdAt = ep.pub_time;
      const epCover = ep.cover ? stripBiliImageSuffix(ep.cover) : seasonCover;
      if (epCover) {
        rec.coverUrl = epCover;
        rec.coverFallbackUrls = buildHdslbFallbackUrls(epCover);
      }
    }
  };

  const buildPlaySummary = (data) => {
    if (!data || typeof data !== 'object') return null;
    const qn = Number(data.quality) || 0;
    const fmts = Array.isArray(data.support_formats) ? data.support_formats : [];
    const acceptQns = Array.isArray(data.accept_quality) ? data.accept_quality.map(Number).filter(Boolean) : [];
    const acceptDescs = Array.isArray(data.accept_description) ? data.accept_description.map(String) : [];
    const curFmt = fmts.find((f) => Number(f.quality) === qn);
    const currentDesc = curFmt?.new_description || curFmt?.display_desc || BILI_QN_LABELS[qn] || (qn ? `qn${qn}` : '');
    const maxQn = Math.max(qn, ...acceptQns, ...fmts.map((f) => Number(f.quality) || 0));
    const maxFmt = fmts.find((f) => Number(f.quality) === maxQn);
    const maxDesc = maxFmt?.new_description || maxFmt?.display_desc || BILI_QN_LABELS[maxQn] || '';
    const isDash = Boolean(data.dash && (Array.isArray(data.dash.video) || Array.isArray(data.dash.audio)));
    const hasHdrOrDolby = fmts.some((f) => Number(f.quality) >= 125) || Boolean(data.dash?.dolby?.audio?.length);
    if (!qn && !isDash && !acceptQns.length) return null;
    return {
      currentQuality: qn,
      currentDesc,
      maxQuality: maxQn,
      maxDesc,
      acceptDescriptions: acceptDescs,
      isDash,
      hasHdrOrDolby,
    };
  };

  const ingestPlayInfo = (piObj, targetRef) => {
    if (!piObj || typeof piObj !== 'object' || !targetRef) return;
    const data = piObj.data || piObj.result?.video_info || piObj.result || piObj;
    const summary = buildPlaySummary(data);
    if (!summary) return;
    const rec = getOrCreateVideo(targetRef);
    if (rec) rec.playSummary = summary;
  };
    // ====== 被動旁聽 B 站 API 回應 ======
  const isBiliApi = (u) => {
    const s = String(u || '');
    if (!s) return false;
    // 排除留言區與僅含縮圖的 opus/feed/space，以及無關上報介面
    if (/\/x\/v2\/reply|\/x\/polymer\/web-dynamic\/v1\/opus\/feed\/space|\/x\/click-interface|\/x\/report|\/x\/web-interface\/archive\/related/i.test(s)) {
      return false;
    }
    return (
      /\/x\/polymer\/web-dynamic\/v1\/opus\/detail/i.test(s) ||
      /\/x\/polymer\/web-dynamic\/(?:desktop\/)?v1\/detail/i.test(s) ||
      /\/x\/polymer\/web-dynamic\/(?:desktop\/)?v1\/feed\/(?:all|space|topic)/i.test(s) ||
      /\/x\/web-interface\/(?:wbi\/)?view(?:\/detail)?(?:\?|$)/i.test(s) ||
      /\/x\/player\/(?:wbi\/)?playurl/i.test(s) ||
      /\/pgc\/player\/web\/(?:v2\/)?playurl/i.test(s) ||
      /\/pgc\/view\/web\/season/i.test(s) ||
      /\/x\/article\/viewinfo/i.test(s)
    );
  };

  const ingestApiObject = (obj, reqUrl = '', source = 'API') => {
    if (!obj || typeof obj !== 'object') return;
    if (typeof obj.code === 'number' && obj.code !== 0) return;

    const u = String(reqUrl || '');
    const data = obj.data || obj.result || obj;

    if (/\/opus\/detail/i.test(u)) {
      if (data?.item) ingestOpusDetailItem(data.item, source, 2);
    } else if (/\/web-dynamic\/(?:desktop\/)?v1\/detail/i.test(u)) {
      if (data?.item) ingestDynamicItem(data.item, source, 2);
    } else if (/\/web-dynamic\/(?:desktop\/)?v1\/feed\/(?:all|space|topic)/i.test(u)) {
      if (Array.isArray(data?.items)) {
        for (const it of data.items) ingestDynamicItem(it, source, 1);
      }
    } else if (/\/x\/web-interface\/(?:wbi\/)?view/i.test(u)) {
      const vd = data?.View || data;
      if (vd && (vd.bvid || vd.aid)) ingestVideoData(vd, source);
    } else if (/\/playurl/i.test(u)) {
      try {
        const parsed = new URL(u, location.origin);
        const ref = {
          bvid: parsed.searchParams.get('bvid') || '',
          aid: parsed.searchParams.get('avid') || parsed.searchParams.get('aid') || '',
          epId: parsed.searchParams.get('ep_id') || '',
        };
        if (!ref.bvid && !ref.aid && !ref.epId) {
          const cur = getPageIdentity();
          if (cur.kind === 'video' || cur.kind === 'bangumi') {
            ref.bvid = cur.bvid; ref.aid = cur.aid; ref.epId = cur.epId; ref.ssId = cur.ssId;
          }
        }
        ingestPlayInfo(obj, ref);
      } catch {}
    } else if (/\/pgc\/view\/web\/season/i.test(u)) {
      if (obj.result) ingestBangumiSeason(obj.result);
    } else if (/\/x\/article\/viewinfo/i.test(u)) {
      let cvHint = '';
      try { cvHint = new URL(u, location.origin).searchParams.get('id') || ''; } catch {}
      ingestReadArticle(data, cvHint, source);
    }
    scheduleUiUpdate();
  };

  const ingestApiText = (txt, reqUrl, source) => {
    if (!txt || txt.length < 10) return;
    try { ingestApiObject(JSON.parse(txt), reqUrl, source); } catch {}
  };

  const onSpaRouteChange = () => {
    if (getCanonicalRouteKey() !== initialRouteKey) hasSpaNavigated = true;
    try { if (typeof syncVideoAutoCollapseRoute === 'function') syncVideoAutoCollapseRoute(); } catch {}
    scheduleUiUpdate(120);
    if (typeof scheduleAutoWidescreen === 'function') scheduleAutoWidescreen();
  };

  const hookNetworkAndHistoryPassive = () => {
    const origFetch = pageWin.fetch;
    if (typeof origFetch === 'function') {
      pageWin.fetch = function (...args) {
        const p = origFetch.apply(this, args);
        try {
          const req = args[0];
          const url = typeof req === 'string' ? req : req?.url || '';
          if (isBiliApi(url)) {
            p.then((res) => {
              if (!res || !res.ok) return;
              res.clone().text().then((txt) => ingestApiText(txt, url, 'Fetch')).catch(() => {});
            }).catch(() => {});
          }
        } catch {}
        return p;
      };
    }

    const XHR = pageWin.XMLHttpRequest;
    if (XHR?.prototype) {
      const origOpen = XHR.prototype.open;
      const origSend = XHR.prototype.send;
      XHR.prototype.open = function (method, url, ...rest) {
        this.__biliTrackUrl = typeof url === 'string' ? url : String(url || '');
        return origOpen.call(this, method, url, ...rest);
      };
      XHR.prototype.send = function (...args) {
        const trackUrl = this.__biliTrackUrl;
        if (isBiliApi(trackUrl)) {
          this.addEventListener('load', () => {
            try {
              if (this.status < 200 || this.status >= 300) return;
              if (this.responseType === 'json') ingestApiObject(this.response, trackUrl, 'XHR');
              else if (!this.responseType || this.responseType === 'text') ingestApiText(this.responseText, trackUrl, 'XHR');
            } catch {}
          });
        }
        return origSend.apply(this, args);
      };
    }

    // SPA 路由變更攔截（防止 __INITIAL_STATE__ 殘留舊資料）
    try {
      const hist = pageWin.history;
      if (hist) {
        const origPush = hist.pushState;
        const origReplace = hist.replaceState;
        if (typeof origPush === 'function') {
          hist.pushState = function (...args) {
            const ret = origPush.apply(this, args);
            onSpaRouteChange();
            return ret;
          };
        }
        if (typeof origReplace === 'function') {
          hist.replaceState = function (...args) {
            const ret = origReplace.apply(this, args);
            onSpaRouteChange();
            return ret;
          };
        }
      }
      window.addEventListener('popstate', onSpaRouteChange);
    } catch {}
  };
  if (!IS_BG_VIEWER_TAB) hookNetworkAndHistoryPassive();

  // ====== SSR __INITIAL_STATE__ / __playinfo__ 讀取（防 SPA 舊資料比對）======
  const unwrapXray = (obj) => {
    try { return (obj && obj.wrappedJSObject) || obj; } catch { return obj; }
  };

  const ingestInitialStateSnapshot = (rawState, rawPlayinfo, allowInitialPlayinfo = false) => {
    const state = unwrapXray(rawState);
    const playinfo = unwrapXray(rawPlayinfo);
    let ingested = false;

    if (state && typeof state === 'object') {
      const cur = getPageIdentity();

      // Opus 詳情頁：比對 id_str（存入對應 id 鍵不會污染其他頁）
      if (state.detail && typeof state.detail === 'object' && state.detail.id_str) {
        if (!hasSpaNavigated || String(state.detail.id_str) === cur.id) {
          if (ingestOpusDetailItem(state.detail, 'SSR_State', 2)) ingested = true;
        }
      }

      // 影片頁 / 播放清單頁
      if (state.videoData && typeof state.videoData === 'object' && (state.videoData.bvid || state.videoData.aid)) {
        const vdBvid = normalizeBvid(state.videoData.bvid);
        const matchesCurrent =
          !hasSpaNavigated ||
          (cur.bvid && vdBvid === cur.bvid) ||
          (cur.aid && String(state.videoData.aid) === cur.aid);
        if (matchesCurrent && ingestVideoData(state.videoData, 'SSR_State')) {
          ingested = true;
        }
      }

      // 稍後再看 / 合集 list 頁資源清單
      if (Array.isArray(state.resourceList) && cur.bvid) {
        const matched = state.resourceList.find((x) => normalizeBvid(x?.bv_id || x?.bvid) === cur.bvid);
        if (matched) {
          ingestVideoData({
            bvid: matched.bv_id || matched.bvid,
            aid: matched.id || matched.aid,
            title: matched.title,
            pic: matched.cover,
            pubdate: matched.pubtime,
            owner: matched.upper,
            pages: matched.pages,
          }, 'SSR_List');
          ingested = true;
        }
      }

      // 番劇頁
      if (state.mediaInfo && typeof state.mediaInfo === 'object') {
        const epMatches = !hasSpaNavigated || (cur.epId && String(state.epInfo?.id || '') === cur.epId);
        if (epMatches) {
          ingestBangumiSeason(
            { ...state.mediaInfo, episodes: state.epList || state.mediaInfo.episodes || [] },
            state.epInfo
          );
          ingested = true;
        }
      }

      // 舊版專欄 /read/cv...
      if (state.readInfo && typeof state.readInfo === 'object') {
        const rid = String(state.readInfo.id || cur.cvId || '');
        if (!hasSpaNavigated || rid === cur.cvId) {
          if (ingestReadArticle(state.readInfo, cur.cvId, 'SSR_Read')) ingested = true;
        }
      }
    }

    // 僅在尚未 SPA 切頁時綁定初始 __playinfo__，避免把上一部影片的畫質套到下一部
    if (allowInitialPlayinfo && !hasSpaNavigated && playinfo && typeof playinfo === 'object') {
      const cur = getPageIdentity();
      if (cur.kind === 'video' || cur.kind === 'bangumi') {
        const ref = { bvid: cur.bvid, aid: cur.aid, epId: cur.epId, ssId: cur.ssId };
        if (state?.videoData?.bvid) ref.bvid = normalizeBvid(state.videoData.bvid);
        if (state?.epInfo?.id) ref.epId = String(state.epInfo.id);
        ingestPlayInfo(playinfo, ref);
        ingested = true;
      }
    }

    if (ingested) scheduleUiUpdate(0);
    return ingested;
  };

  let inlineScriptsScanned = false;
  const scanSsrAndInlineOnce = () => {
    let found = false;
    try {
      found = ingestInitialStateSnapshot(pageWin.__INITIAL_STATE__, pageWin.__playinfo__, true);
    } catch {}
    if (inlineScriptsScanned || hasSpaNavigated) return found;
    let inlineFound = false;
    try {
      const extractAssignedJson = (text, marker) => {
        const idx = text.indexOf(marker);
        if (idx < 0) return null;
        const start = text.indexOf('{', idx + marker.length);
        if (start < 0) return null;
        let end = text.indexOf(';(function()', start);
        if (end < 0) end = text.lastIndexOf('}');
        else end = text.lastIndexOf('}', end);
        if (end <= start) return null;
        try { return JSON.parse(text.slice(start, end + 1)); } catch { return null; }
      };
      for (const s of document.scripts) {
        const txt = s.textContent || '';
        if (txt.length < 40 || txt.length > 5000000) continue;
        if (txt.includes('__INITIAL_STATE__')) {
          const obj = extractAssignedJson(txt, '__INITIAL_STATE__=');
          if (obj && ingestInitialStateSnapshot(obj, null, false)) inlineFound = true;
        }
        if (txt.includes('__playinfo__')) {
          const pi = extractAssignedJson(txt, '__playinfo__=');
          if (pi && ingestInitialStateSnapshot(pageWin.__INITIAL_STATE__, pi, true)) inlineFound = true;
        }
      }
    } catch {}
    if (found || inlineFound || document.readyState === 'complete') inlineScriptsScanned = true;
    return found || inlineFound;
  };

  const extractImagePathKeyFromEl = (img) => {
    if (!img) return '';
    const raw = img.currentSrc || img.src || img.getAttribute('data-src') || '';
    if (!raw || isNonContentBiliImage(raw)) return '';
    return normalizedImagePathKey(raw);
  };

  // 被動兜底：監聽 opus／動態相簿容器內 Live Photo <video> 載入（明確排除主播放器與影片卡片）
  const recordPassiveLiveFromElement = (videoEl) => {
    if (!videoEl || videoEl.tagName !== 'VIDEO') return;
    if (
      videoEl.closest(
        '#bilibili-player, .bpx-player-video-wrap, .bpx-player-container, .bilibili-player-video, [class*="bpx-player"], .bili-dyn-card-video, .bili-dyn-card-pgc'
      )
    ) {
      return;
    }
    const inAlbum = Boolean(
      videoEl.closest('.opus-module-top__album, .horizontal-scroll-album, .bili-album, .opus-module-content, .bili-dyn-gallery, .bili-album__watch, [class*="live-photo"], [class*="livephoto"]')
    );
    const pageId = getPageIdentity();
    if (!inAlbum && pageId.kind !== 'opus' && pageId.kind !== 'dynamic') return;

    const raw = videoEl.currentSrc || videoEl.src || videoEl.querySelector('source[src]')?.src || '';
    const url = normalizeUrl(raw);
    if (!isValidBiliLiveUrl(url)) return;

    // 精準歸屬到貼文 ID 或圖片路徑鍵，禁止在動態流／空間頁退回 location.pathname（例如 "/"）造成跨篇污染
    let ownerKey = '';
    let linkedPathKey = '';

    const posterRaw = videoEl.getAttribute('poster') || videoEl.poster || '';
    if (posterRaw && !isNonContentBiliImage(posterRaw)) {
      linkedPathKey = normalizedImagePathKey(posterRaw);
    }

    if ((pageId.kind === 'opus' || pageId.kind === 'dynamic') && pageId.id) {
      ownerKey = `post:${pageId.id}`;
    } else {
      const card = videoEl.closest('.bili-dyn-item, .bili-dyn-list__item, [data-did]');
      const inRepost = Boolean(videoEl.closest('.bili-dyn-content__orig.reference'));
      let resolvedPostId = linkedPathKey ? cache.imgPathToPostId.get(linkedPathKey) || '' : '';

      // 先從同張 Live 預覽／看圖器容器抓對應圖片，再退回同卡片正文圖反查 postId
      const slideBox = videoEl.closest(
        '.bili-album__watch__content, .bili-album__watch, .bili-dyn-gallery__watch, .bili-album__preview__picture, [class*="live-photo"], [class*="livephoto"], [role="dialog"], .bili-modal'
      );
      if (!linkedPathKey && slideBox) {
        for (const img of slideBox.querySelectorAll('img')) {
          if (img.closest('.bili-dyn-item__avatar, .dyn-orig-author__face, .bili-rich-text-emoji, .bili-dyn-item__ornament')) continue;
          const pk = extractImagePathKeyFromEl(img);
          if (pk) {
            linkedPathKey = pk;
            if (!resolvedPostId) resolvedPostId = cache.imgPathToPostId.get(pk) || '';
            break;
          }
        }
      }

      if (!resolvedPostId && card) {
        const searchRoot = inRepost
          ? card.querySelector('.bili-dyn-content__orig.reference') || card
          : card;
        for (const img of searchRoot.querySelectorAll('.bili-album img, .bili-dyn-pic img, .bili-dyn-gallery__image img')) {
          if (!inRepost && img.closest('.bili-dyn-content__orig.reference')) continue;
          const pk = extractImagePathKeyFromEl(img);
          if (!pk) continue;
          const pid = cache.imgPathToPostId.get(pk);
          if (pid) {
            resolvedPostId = pid;
            break;
          }
        }
        if (!resolvedPostId) {
          resolvedPostId = extractFeedCardMeta(card, inRepost).postId || '';
        }
      }

      if (resolvedPostId) ownerKey = `post:${resolvedPostId}`;
      else if (linkedPathKey) ownerKey = `img:${linkedPathKey}`;
    }

    if (!ownerKey) return;

    if (!cache.passiveLiveByPage.has(ownerKey) && cache.passiveLiveByPage.size > 200) {
      const firstKey = cache.passiveLiveByPage.keys().next().value;
      if (firstKey) cache.passiveLiveByPage.delete(firstKey);
    }
    const arr = cache.passiveLiveByPage.get(ownerKey) || [];
    if (!arr.some((x) => x.url === url)) {
      arr.push({
        url,
        fallbackUrls: [],
        pathKey: (() => { try { return new URL(url).pathname.toLowerCase(); } catch { return url; } })(),
        linkedPathKey,
        slideIndex: arr.length + 1,
        ext: guessVideoExt(url, 'mp4'),
        source: 'DOM/LiveVideo',
      });
      cache.passiveLiveByPage.set(ownerKey, arr);
      scheduleUiUpdate();
    }
  };

  // ====== 目前頁面解析、DOM 兜底與動態燈箱偵測 ======
  const getPageIdentity = () => {
    const host = location.hostname.toLowerCase();
    const path = stripBiliLocalePrefix(location.pathname, host === 't.bilibili.com');
    const sp = new URLSearchParams(location.search);
    const pNum = Math.max(1, parseInt(sp.get('p') || '1', 10) || 1);

    // 1. /opus/<id> (Desktop & Mobile)
    let m = path.match(/^\/opus\/(\d{6,})(?:\/|$)/i);
    if (m) return { kind: 'opus', id: m[1], cvId: '', bvid: '', aid: '', epId: '', ssId: '', p: 1 };

    // 2. t.bilibili.com/<id> 或 m.bilibili.com/dynamic/<id>
    if (host === 't.bilibili.com') {
      m = path.match(/^\/(\d{6,})(?:\/|$)/);
      if (m) return { kind: 'dynamic', id: m[1], cvId: '', bvid: '', aid: '', epId: '', ssId: '', p: 1 };
    }
    if (host === 'm.bilibili.com') {
      m = path.match(/^\/dynamic\/(\d{6,})(?:\/|$)/i);
      if (m) return { kind: 'dynamic', id: m[1], cvId: '', bvid: '', aid: '', epId: '', ssId: '', p: 1 };
    }

    // 3. /read/cv<id>
    m = path.match(/^\/read\/(?:mobile\/)?cv(\d+)(?:\/|$)/i);
    if (m) return { kind: 'read', id: `cv${m[1]}`, cvId: m[1], bvid: '', aid: '', epId: '', ssId: '', p: 1 };

    // 4. /video/BV... 或 /video/av...
    m = path.match(/^\/video\/(BV[0-9A-Za-z]{10})(?:\/|$)/i);
    if (m) return { kind: 'video', id: '', cvId: '', bvid: normalizeBvid(m[1]), aid: '', epId: '', ssId: '', p: pNum };
    m = path.match(/^\/video\/av(\d+)(?:\/|$)/i);
    if (m) return { kind: 'video', id: '', cvId: '', bvid: '', aid: m[1], epId: '', ssId: '', p: pNum };

    // 5. /list/...?bvid=... 或 /festival/...?bvid=...
    if (/^\/(?:list|festival)\//i.test(path)) {
      const bv = normalizeBvid(sp.get('bvid') || '');
      const aid = /^\d+$/.test(sp.get('oid') || sp.get('aid') || '') ? (sp.get('oid') || sp.get('aid')) : '';
      if (bv || aid) {
        return { kind: 'video', id: '', cvId: '', bvid: bv, aid, epId: '', ssId: '', p: pNum };
      }
    }

    // 6. /bangumi/play/ep... 或 ss...
    m = path.match(/^\/bangumi\/play\/ep(\d+)(?:\/|$)/i);
    if (m) return { kind: 'bangumi', id: '', cvId: '', bvid: '', aid: '', epId: m[1], ssId: '', p: 1 };
    m = path.match(/^\/bangumi\/play\/ss(\d+)(?:\/|$)/i);
    if (m) return { kind: 'bangumi', id: '', cvId: '', bvid: '', aid: '', epId: '', ssId: m[1], p: 1 };

    return { kind: 'other', id: '', cvId: '', bvid: '', aid: '', epId: '', ssId: '', p: 1 };
  };

  // 從已驗證的實際 DOM 結構提取兜底資訊（僅在快取缺資料或圖片不完整時使用）
  const scrapeOpusOrReadDomFallback = (pageId) => {
    const out = { author: '', uid: '', createdAt: '', title: '', photos: [], isChargingOnly: false };
    if (pageId.kind !== 'opus' && pageId.kind !== 'dynamic' && pageId.kind !== 'read') return out;

    try {
      // 檢查是否為 opus 頁面並驗證 data-did 與當前 ID 相符（避免 SPA 殘留）
      const opusRoot =
        document.querySelector(`.opus-detail .bili-opus-view[data-did="${pageId.id}"]`) ||
        document.querySelector(`.bili-opus-view[data-did="${pageId.id}"]`) ||
        document.querySelector('.opus-detail') ||
        document.querySelector('.bili-dyn-item');

      if (opusRoot && pageId.kind !== 'read') {
        const nameEl = opusRoot.querySelector('.opus-module-author__name, .bili-dyn-title__text');
        if (nameEl) out.author = (nameEl.textContent || '').trim();
        const uidLink = opusRoot.querySelector('.opus-module-author__avatar a[href*="space.bilibili.com/"], .opus-module-author a[href*="space.bilibili.com/"], a[href*="space.bilibili.com/"]');
        const uidFromHref = extractSpaceUidFromHref(uidLink?.getAttribute('href') || '');
        if (uidFromHref) out.uid = uidFromHref;

        const pubEl = opusRoot.querySelector('.opus-module-author__pub__text, .bili-dyn-time');
        if (pubEl) out.createdAt = (pubEl.textContent || '').trim();

        const titleEl = opusRoot.querySelector('.opus-module-title__text, .opus-module-title');
        if (titleEl) out.title = (titleEl.textContent || '').trim();

        if (opusRoot.querySelector('.opus-module-blocked, .bili-dyn-card-blocked')) {
          out.isChargingOnly = true;
        }

        const seenPaths = new Set();
        const pushImg = (img) => {
          if (!img) return;
          if (img.closest('.opus-module-author, .bili-comment-container, bili-comments, #comment, .comment-container, .reply-list, .side-toolbar, #' + PANEL_ROOT_ID)) {
            return;
          }
          const raw = img.getAttribute('data-src') || img.currentSrc || img.src || '';
          const orig = stripBiliImageSuffix(raw);
          if (!orig || isNonContentBiliImage(orig)) return;
          const pk = normalizedImagePathKey(orig);
          if (!pk || seenPaths.has(pk)) return;
          seenPaths.add(pk);
          const w = Number(img.naturalWidth) || 0;
          const h = Number(img.naturalHeight) || 0;
          const ratio = w > 0 && h > 0 ? h / w : 0;
          const ext = guessImageExt(orig);
          out.photos.push({
            url: orig,
            fallbackUrls: buildHdslbFallbackUrls(orig),
            pathKey: pk,
            width: w,
            height: h,
            ext,
            isGif: ext === 'gif',
            isLive: false,
            isLong: ratio >= 2.2 || (w > 0 && h > 0 && w / h >= 2.8),
            aspectRatio: ratio ? Number(ratio.toFixed(2)) : 0,
            slideIndex: out.photos.length + 1,
          });
        };

        // 1) 頂部相簿圖片
        opusRoot.querySelectorAll('.opus-module-top__album__cover .b-img img, .horizontal-scroll-album__pic__img img, .opus-module-top img').forEach(pushImg);
        // 2) 正文內嵌圖片
        opusRoot.querySelectorAll('.opus-module-content img, .bili-dyn-content .bili-album img').forEach(pushImg);
      }

      if (pageId.kind === 'read') {
        const holder = document.querySelector('#read-article-holder, .article-holder, .opus-module-content');
        const authorEl = document.querySelector('.up-name, .opus-module-author__name');
        if (authorEl) out.author = (authorEl.textContent || '').trim();
        const timeEl = document.querySelector('.publish-text, .opus-module-author__pub__text');
        if (timeEl) out.createdAt = (timeEl.textContent || '').trim();
        const titleEl = document.querySelector('h1.title, .opus-module-title__text');
        if (titleEl) out.title = (titleEl.textContent || '').trim();
        if (holder) {
          const seenPaths = new Set();
          holder.querySelectorAll('img').forEach((img) => {
            const raw = img.getAttribute('data-src') || img.currentSrc || img.src || '';
            const orig = stripBiliImageSuffix(raw);
            if (!orig || isNonContentBiliImage(orig)) return;
            const pk = normalizedImagePathKey(orig);
            if (!pk || seenPaths.has(pk)) return;
            seenPaths.add(pk);
            const w = Number(img.naturalWidth) || 0;
            const h = Number(img.naturalHeight) || 0;
            const ratio = w > 0 && h > 0 ? h / w : 0;
            const ext = guessImageExt(orig);
            out.photos.push({
              url: orig,
              fallbackUrls: buildHdslbFallbackUrls(orig),
              pathKey: pk,
              width: w,
              height: h,
              ext,
              isGif: ext === 'gif',
              isLive: false,
              isLong: ratio >= 2.2 || (w > 0 && h > 0 && w / h >= 2.8),
              aspectRatio: ratio ? Number(ratio.toFixed(2)) : 0,
              slideIndex: out.photos.length + 1,
            });
          });
        }
      }
    } catch {}
    return out;
  };

  const scrapeVideoDomFallback = (pageId) => {
    const out = { title: '', author: '', uid: '', createdAt: '', coverUrl: '' };
    if (pageId.kind !== 'video' && pageId.kind !== 'bangumi') return out;
    try {
      const titleEl = document.querySelector('h1.video-title, .video-title, [class*="mediainfo_mediaTitle"]');
      out.title = (titleEl?.textContent || document.querySelector('meta[property="og:title"]')?.getAttribute('content') || '').trim();
      const upEl = document.querySelector('.up-name, .staff-name, .up-info--right a[href*="space.bilibili.com/"]');
      if (upEl) {
        out.author = (upEl.textContent || '').trim();
        const uidFromHref = extractSpaceUidFromHref(upEl.getAttribute('href') || '');
        if (uidFromHref) out.uid = uidFromHref;
      }
      const pubEl = document.querySelector('.pubdate-ip-text, .pubdate-text');
      out.createdAt = (pubEl?.textContent || document.querySelector('meta[itemprop="uploadDate"]')?.getAttribute('content') || '').trim();
      const ogImg =
        document.querySelector('meta[property="og:image"]')?.getAttribute('content') ||
        document.querySelector('meta[itemprop="image"]')?.getAttribute('content') || '';
      if (ogImg && !isNonContentBiliImage(ogImg)) out.coverUrl = stripBiliImageSuffix(ogImg);
    } catch {}
    return out;
  };

  // 動態首頁／空間頁：偵測固定全螢幕燈箱、行內展開看圖器，以及動態流瀑布卡片中的圖片與影片連結
  let hoveredFeedItem = null;

  const isElementVisibleInViewport = (el, vw, vh, minW = 1, minH = 1) => {
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width < minW || rect.height < minH) return null;
    if (rect.bottom <= 0 || rect.top >= vh || rect.right <= 0 || rect.left >= vw) return null;
    const st = getComputedStyle(el);
    if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0) return null;
    return rect;
  };

  const extractFeedCardMeta = (card, inRepost = false) => {
    let postId = '';
    let author = '';
    let uid = '';
    let createdAt = '';
    if (!card) return { postId, author, uid, createdAt };

    const did = card.getAttribute?.('data-did');
    if (did && /^\d{6,}$/.test(did)) postId = did;

    if (!postId) {
      for (const el of card.querySelectorAll('[data-url]')) {
        const du = el.getAttribute('data-url') || '';
        const om = du.match(/\/opus\/(\d{6,})|t\.bilibili\.com\/(\d{6,})/);
        if (om) { postId = om[1] || om[2]; break; }
      }
    }

    if (inRepost) {
      const origNameEl = card.querySelector('.bili-dyn-content__orig.reference .dyn-orig-author__name');
      if (origNameEl) author = (origNameEl.textContent || '').trim();
    }
    if (!author) {
      const nameEl = card.querySelector('.bili-dyn-title__text, .opus-module-author__name');
      if (nameEl) author = (nameEl.textContent || '').trim();
    }
    const timeEl = card.querySelector('.bili-dyn-time, .opus-module-author__pub__text');
    if (timeEl) createdAt = (timeEl.textContent || '').trim();

    // 僅從作者區連結抓取 UID，避免誤抓內文 @mention 對象的 space.bilibili.com 連結
    const authorScope = inRepost
      ? card.querySelector('.bili-dyn-content__orig.reference .dyn-orig-author') || card
      : card;
    const uidSelectors = [
      '.bili-dyn-item__header a[href*="space.bilibili.com/"]',
      '.bili-dyn-item__avatar a[href*="space.bilibili.com/"]',
      '.dyn-orig-author a[href*="space.bilibili.com/"]',
      '.opus-module-author a[href*="space.bilibili.com/"]',
      '.bili-dyn-item__header [data-user-profile-id]',
      '.bili-dyn-title__text[data-user-profile-id]',
    ];
    for (const sel of uidSelectors) {
      const el = authorScope.querySelector(sel) || card.querySelector(sel);
      if (!el) continue;
      const href = el.getAttribute('href') || '';
      const uidFromHref = extractSpaceUidFromHref(href);
      if (uidFromHref) { uid = uidFromHref; break; }
      const pid = (el.getAttribute('data-user-profile-id') || '').trim();
      if (/^\d+$/.test(pid)) { uid = pid; break; }
    }

    if (!postId) {
      for (const a of card.querySelectorAll('a[href]')) {
        const href = a.href || a.getAttribute('href') || '';
        const om = href.match(/\/opus\/(\d{6,})|t\.bilibili\.com\/(\d{6,})/);
        if (om) { postId = om[1] || om[2]; break; }
      }
    }

    return { postId, author, uid, createdAt };
  };

  const extractFeedVideoFromCard = (card, vw, vh) => {
    if (!card) return null;
    const scope = card.querySelector('.bili-dyn-item__body') || card;
    const candidates = [
      ...scope.querySelectorAll('a.bili-dyn-card-video[href], .bili-dyn-card-pgc a[href]'),
      ...scope.querySelectorAll('a[href*="/video/"], a[href*="/bangumi/play/"], [data-url*="/video/"], [data-url*="/bangumi/play/"]'),
    ];
    const seenEls = new Set();
    for (const el of candidates) {
      if (!el || seenEls.has(el)) continue;
      seenEls.add(el);
      if (el.closest(`.bili-dyn-ads, .bili-comment-container, bili-comments, #comment, .comment-container, .reply-list, #${PANEL_ROOT_ID}`)) {
        continue;
      }
      const rawUrl = el.href || el.getAttribute?.('href') || el.getAttribute?.('data-url') || '';
      const ref = parseBiliVideoRef(rawUrl);
      if (!ref) continue;
      const rect = isElementVisibleInViewport(el, vw, vh, 40, 14);
      if (!rect) continue;

      const videoKey = ref.bvid || (ref.aid ? `av${ref.aid}` : '') || (ref.epId ? `ep${ref.epId}` : '') || (ref.ssId ? `ss${ref.ssId}` : '');
      const titleEl = el.querySelector('.bili-dyn-card-video__title') || (el.classList?.contains('bili-dyn-card-video') ? null : el);
      const title = (titleEl?.textContent || el.getAttribute?.('title') || '').trim();
      const coverImg = el.querySelector('.bili-dyn-card-video__cover img');
      const rawCover = coverImg ? (coverImg.getAttribute('data-src') || coverImg.currentSrc || coverImg.src || '') : '';
      const coverUrl = rawCover && !isNonContentBiliImage(rawCover) ? stripBiliImageSuffix(rawCover) : '';
      const inRepost = Boolean(el.closest('.bili-dyn-content__orig.reference'));
      const meta = extractFeedCardMeta(card, inRepost);
      const postId = (videoKey && cache.videoKeyToPostId.get(videoKey)) || meta.postId;

      return {
        ...ref,
        videoKey,
        title,
        coverUrl,
        postId,
        author: meta.author,
        uid: meta.uid,
        createdAt: meta.createdAt,
        isRepost: inRepost,
        rect,
      };
    }
    return null;
  };

  const buildLightboxFromImage = (img, container, cardOverride = null) => {
    const origUrl = stripBiliImageSuffix(img.currentSrc || img.src || img.getAttribute('data-src') || '');
    const pathKey = normalizedImagePathKey(origUrl);
    const card = cardOverride || img.closest('.bili-dyn-item, .bili-dyn-list__item, [data-did]') || container;
    const inRepost = Boolean(img.closest('.bili-dyn-content__orig.reference'));
    const meta = extractFeedCardMeta(card, inRepost);
    const postId = (pathKey && cache.imgPathToPostId.get(pathKey)) || meta.postId;
    return {
      origUrl,
      pathKey,
      postId,
      author: meta.author,
      uid: meta.uid,
      createdAt: meta.createdAt,
      width: Number(img.naturalWidth) || 0,
      height: Number(img.naturalHeight) || 0,
    };
  };

  const detectActiveFeedMedia = () => {
    try {
      const vw = window.innerWidth || 1280;
      const vh = window.innerHeight || 720;
      const imgs = document.querySelectorAll('img[src*="hdslb.com"], img[src*="biliimg.com"]');

      // 優先級 1：真實大圖燈箱 / 展開中的行內看圖器 (.bili-album__watch)
      let bestModal = null;
      let bestModalArea = 0;
      for (const img of imgs) {
        if (!img.src || isNonContentBiliImage(img.src)) continue;
        if (img.closest(`#${PANEL_ROOT_ID}`)) continue;
        const rect = isElementVisibleInViewport(img, vw, vh, 180, 150);
        if (!rect) continue;

        let container = img.closest('.bili-album__watch__content, .bili-album__watch, .bili-dyn-gallery__watch');
        if (!container) {
          container = img.closest('.pswp, [role="dialog"], .bili-modal, [class*="lightbox"], [class*="Lightbox"], [class*="viewer"], [class*="Viewer"]');
        }
        if (!container) {
          let p = img.parentElement;
          for (let depth = 0; p && depth < 8; depth++, p = p.parentElement) {
            const st = getComputedStyle(p);
            if (st.position === 'fixed' && st.display !== 'none' && st.visibility !== 'hidden') {
              const pr = p.getBoundingClientRect();
              if (pr.width >= vw * 0.4 && pr.height >= vh * 0.4) {
                container = p;
                break;
              }
            }
          }
        }
        if (!container) continue;
        const cst = getComputedStyle(container);
        if (cst.display === 'none' || cst.visibility === 'hidden' || Number(cst.opacity) === 0) continue;

        const area = rect.width * rect.height;
        if (area > bestModalArea) {
          bestModalArea = area;
          bestModal = { img, container };
        }
      }
      if (bestModal) {
        return { kind: 'lightbox', isModal: true, lightbox: buildLightboxFromImage(bestModal.img, bestModal.container) };
      }

      // 優先級 2：動態瀑布流中的可視卡片 (.bili-dyn-item)，依懸停卡片優先、否則取視野焦點卡片
      const dynItems = document.querySelectorAll('.bili-dyn-item');
      if (dynItems.length) {
        const focusY = vh * 0.38;
        const candidates = [];
        for (const card of dynItems) {
          if (card.closest(`.bili-dyn-ads, #${PANEL_ROOT_ID}`)) continue;
          const cardRect = isElementVisibleInViewport(card, vw, vh, 120, 40);
          if (!cardRect || cardRect.bottom <= 40 || cardRect.top >= vh - 40) continue;

          // 檢查該卡片是否含正文預覽圖片（排除頭像、表情與裝飾）
          let cardAlbImg = null;
          let cardAlbRect = null;
          const cardImgs = card.querySelectorAll('.bili-album__preview img, .bili-dyn-pic img, .bili-dyn-gallery__image img');
          for (const img of cardImgs) {
            const rawSrc = img.currentSrc || img.src || img.getAttribute('data-src') || '';
            if (!rawSrc || isNonContentBiliImage(rawSrc)) continue;
            if (img.closest('.bili-dyn-item__avatar, .dyn-orig-author__face, .bili-rich-text-emoji, .bili-dyn-item__ornament, .dyn-blocked-mask')) continue;
            const ir = isElementVisibleInViewport(img, vw, vh, 80, 80);
            if (ir) { cardAlbImg = img; cardAlbRect = ir; break; }
          }

          const hasExplicitVideoCard = Boolean(card.querySelector('a.bili-dyn-card-video[href], .bili-dyn-card-pgc a[href]'));
          const feedVideo = (!cardAlbImg || hasExplicitVideoCard) ? extractFeedVideoFromCard(card, vw, vh) : null;

          if (feedVideo) {
            candidates.push({ card, rect: feedVideo.rect, kind: 'feed_video', feedVideo });
          } else if (cardAlbImg) {
            candidates.push({
              card,
              rect: cardAlbRect,
              kind: 'lightbox',
              lightbox: buildLightboxFromImage(cardAlbImg, cardAlbImg.closest('.bili-album') || card, card),
            });
          }
        }

        if (candidates.length) {
          const hoveredMatch = hoveredFeedItem
            ? candidates.find((c) => c.card === hoveredFeedItem)
            : null;
          let chosen = hoveredMatch;
          if (!chosen) {
            let bestDist = Infinity;
            for (const c of candidates) {
              const midY = (c.rect.top + c.rect.bottom) / 2;
              const dist = Math.abs(midY - focusY);
              if (dist < bestDist) {
                bestDist = dist;
                chosen = c;
              }
            }
          }
          if (chosen?.kind === 'feed_video') {
            return { kind: 'feed_video', isModal: false, feedVideo: chosen.feedVideo };
          }
          if (chosen?.kind === 'lightbox') {
            return { kind: 'lightbox', isModal: false, lightbox: chosen.lightbox };
          }
        }
      }

      // 優先級 3：非動態卡片頁面的通用 preview 容器兜底
      let bestFb = null;
      let bestFbArea = 0;
      for (const img of imgs) {
        if (!img.src || isNonContentBiliImage(img.src)) continue;
        if (img.closest(`#${PANEL_ROOT_ID}`)) continue;
        const rect = isElementVisibleInViewport(img, vw, vh, 180, 150);
        if (!rect) continue;
        const container = img.closest('[class*="preview"], [class*="Preview"]');
        if (!container) continue;
        const cst = getComputedStyle(container);
        if (cst.display === 'none' || cst.visibility === 'hidden' || Number(cst.opacity) === 0) continue;
        const area = rect.width * rect.height;
        if (area > bestFbArea) {
          bestFbArea = area;
          bestFb = { img, container };
        }
      }
      if (bestFb) {
        return { kind: 'lightbox', isModal: true, lightbox: buildLightboxFromImage(bestFb.img, bestFb.container) };
      }

      return null;
    } catch {
      return null;
    }
  };

  // ====== 乾淨網址產生器 ======
  const getCleanUrlsForBundle = (bundle) => {
    const { pageId, post, video, lightbox } = bundle;

    if (pageId.kind === 'video' || (video && video.kind === 'video')) {
      const bvid = video?.bvid || pageId.bvid;
      const aid = video?.aid || pageId.aid;
      const base = bvid
        ? `https://www.bilibili.com/video/${bvid}/`
        : aid
        ? `https://www.bilibili.com/video/av${aid}/`
        : `${location.origin}${stripBiliLocalePrefix(location.pathname)}`;
      const p = pageId.p || 1;
      const current = p > 1 ? `${base}?p=${p}` : base;
      const hasMultiP = (video?.pages?.length || 0) > 1 || p > 1;
      return { current, fullSeries: base, isMultiP: hasMultiP, p };
    }

    if (pageId.kind === 'bangumi' || video?.kind === 'bangumi') {
      const epId = video?.epId || pageId.epId;
      const ssId = video?.ssId || pageId.ssId;
      const url = epId
        ? `https://www.bilibili.com/bangumi/play/ep${epId}`
        : ssId
        ? `https://www.bilibili.com/bangumi/play/ss${ssId}`
        : `${location.origin}${stripBiliLocalePrefix(location.pathname)}`;
      return { current: url, fullSeries: url, isMultiP: false, p: 1 };
    }

    if (pageId.kind === 'read' || post?.kind === 'read') {
      const cv = pageId.cvId || String(post?.id || '').replace(/^cv/i, '');
      const url = cv ? `https://www.bilibili.com/read/cv${cv}` : `${location.origin}${stripBiliLocalePrefix(location.pathname)}`;
      return { current: url, fullSeries: url, isMultiP: false, p: 1 };
    }

    const postId = post?.id || lightbox?.postId || pageId.id;
    if (postId) {
      const url = pageId.kind === 'dynamic' && !post?.title
        ? `https://t.bilibili.com/${postId}`
        : `https://www.bilibili.com/opus/${postId}`;
      return { current: url, fullSeries: url, isMultiP: false, p: 1 };
    }

    const fallback = `${location.origin}${stripBiliLocalePrefix(location.pathname, /^(?:t|space)\.bilibili\.com$/i.test(location.hostname))}`;
    return { current: fallback, fullSeries: fallback, isMultiP: false, p: 1 };
  };

  // ====== 組裝目前頁面完整媒體資料包 (Bundle) ======
  const getCurrentMediaBundle = () => {
    const pageId = getPageIdentity();
    let post = null;
    let video = null;
    let lightbox = null;
    let isLightbox = false;
    let isModalLightbox = false;
    let feedVideo = null;
    let isFeedVideo = false;

    if (pageId.kind === 'opus' || pageId.kind === 'dynamic') {
      post = cache.postsById.get(pageId.id) || null;
    } else if (pageId.kind === 'read') {
      post = cache.postsById.get(`cv${pageId.cvId}`) || cache.postsById.get(pageId.id) || null;
    } else if (pageId.kind === 'video') {
      video =
        (pageId.bvid && cache.videosByKey.get(pageId.bvid)) ||
        (pageId.aid && cache.videosByKey.get(`av${pageId.aid}`)) ||
        null;
    } else if (pageId.kind === 'bangumi') {
      video =
        (pageId.epId && cache.videosByKey.get(`ep${pageId.epId}`)) ||
        (pageId.ssId && cache.videosByKey.get(`ss${pageId.ssId}`)) ||
        null;
    } else {
      const active = detectActiveFeedMedia();
      if (active?.kind === 'lightbox') {
        lightbox = active.lightbox;
        isLightbox = true;
        isModalLightbox = Boolean(active.isModal);
        if (lightbox.postId && cache.postsById.has(lightbox.postId)) {
          post = cache.postsById.get(lightbox.postId);
        }
      } else if (active?.kind === 'feed_video') {
        feedVideo = active.feedVideo;
        isFeedVideo = true;
        if (feedVideo.postId && cache.postsById.has(feedVideo.postId)) {
          post = cache.postsById.get(feedVideo.postId);
        }
        const cachedVid =
          (feedVideo.bvid && cache.videosByKey.get(feedVideo.bvid)) ||
          (feedVideo.aid && cache.videosByKey.get(`av${feedVideo.aid}`)) ||
          (feedVideo.epId && cache.videosByKey.get(`ep${feedVideo.epId}`)) ||
          (feedVideo.ssId && cache.videosByKey.get(`ss${feedVideo.ssId}`)) ||
          null;
        const matchedLinked =
          post?.linkedVideos?.find(
            (lv) =>
              (feedVideo.bvid && lv.bvid === feedVideo.bvid) ||
              (feedVideo.epId && lv.epId === feedVideo.epId) ||
              lv.cleanUrl === feedVideo.cleanUrl
          ) || null;
        const mergedCover = cachedVid?.coverUrl || matchedLinked?.coverUrl || feedVideo.coverUrl || '';
        video = {
          kind: feedVideo.kind || cachedVid?.kind || matchedLinked?.kind || 'video',
          bvid: feedVideo.bvid || cachedVid?.bvid || matchedLinked?.bvid || '',
          aid: feedVideo.aid || cachedVid?.aid || matchedLinked?.aid || '',
          epId: feedVideo.epId || cachedVid?.epId || matchedLinked?.epId || '',
          ssId: feedVideo.ssId || cachedVid?.ssId || matchedLinked?.ssId || '',
          title: feedVideo.title || matchedLinked?.title || cachedVid?.title || '',
          author: post?.mediaOwnerName || post?.author || feedVideo.author || cachedVid?.author || '',
          uid: post?.mediaOwnerUid || post?.uid || feedVideo.uid || cachedVid?.uid || '',
          createdAt: post?.mediaOriginCreatedAt || post?.createdAt || feedVideo.createdAt || cachedVid?.createdAt || '',
          coverUrl: mergedCover,
          coverFallbackUrls: cachedVid?.coverFallbackUrls?.length
            ? cachedVid.coverFallbackUrls
            : mergedCover
            ? buildHdslbFallbackUrls(mergedCover)
            : [],
          pages: cachedVid?.pages || [],
          isChargingOnly: Boolean(post?.isChargingOnly || cachedVid?.isChargingOnly),
          playSummary: cachedVid?.playSummary || null,
        };
      }
    }

    const domPostFb = (pageId.kind === 'opus' || pageId.kind === 'dynamic' || pageId.kind === 'read')
      ? scrapeOpusOrReadDomFallback(pageId)
      : null;
    const domVidFb = (pageId.kind === 'video' || pageId.kind === 'bangumi')
      ? scrapeVideoDomFallback(pageId)
      : null;

    // 圖片清單：優先用完整快取；若為 feed 簡版或快取缺圖，合併 DOM 兜底原圖
    let photos = post?.photos ? [...post.photos] : [];
    if (domPostFb?.photos?.length && (!post || post.detailRank < 2 || !photos.length)) {
      const seen = new Set(photos.map((p) => p.pathKey));
      for (const dp of domPostFb.photos) {
        if (!seen.has(dp.pathKey)) {
          seen.add(dp.pathKey);
          photos.push({ ...dp, slideIndex: photos.length + 1 });
        }
      }
    }

    // 若處於動態／空間頁燈箱且尚未命中完整貼文快取，以燈箱無損原圖建立單圖項目
    if (isLightbox && !photos.length && lightbox?.origUrl) {
      const ext = guessImageExt(lightbox.origUrl);
      const ratio = lightbox.width > 0 && lightbox.height > 0 ? lightbox.height / lightbox.width : 0;
      photos = [{
        url: lightbox.origUrl,
        fallbackUrls: buildHdslbFallbackUrls(lightbox.origUrl),
        pathKey: lightbox.pathKey,
        width: lightbox.width,
        height: lightbox.height,
        ext,
        isGif: ext === 'gif',
        isLive: false,
        isLong: ratio >= 2.2 || (lightbox.width > 0 && lightbox.height > 0 && lightbox.width / lightbox.height >= 2.8),
        aspectRatio: ratio ? Number(ratio.toFixed(2)) : 0,
        slideIndex: 1,
      }];
    }

    // Live Photo 短片（合併 API 與 DOM <video> 被動兜底，僅依貼文 ID 或圖片路徑鍵比對）
    const liveVideos = post?.liveVideos ? [...post.liveVideos] : [];
    const shouldMergeDomLives =
      !isFeedVideo &&
      pageId.kind !== 'video' &&
      pageId.kind !== 'bangumi' &&
      pageId.kind !== 'read';
    if (shouldMergeDomLives) {
      const liveLookupKeys = [];
      const pushLiveKey = (k) => { if (k && !liveLookupKeys.includes(k)) liveLookupKeys.push(k); };
      if (post?.id) pushLiveKey(`post:${post.id}`);
      if (post?.mediaOriginId) pushLiveKey(`post:${post.mediaOriginId}`);
      if (lightbox?.postId) pushLiveKey(`post:${lightbox.postId}`);
      if (pageId.id && (pageId.kind === 'opus' || pageId.kind === 'dynamic')) pushLiveKey(`post:${pageId.id}`);
      if (lightbox?.pathKey) pushLiveKey(`img:${lightbox.pathKey}`);
      for (const ph of photos) {
        if (ph?.pathKey) pushLiveKey(`img:${ph.pathKey}`);
      }
      for (const lk of liveLookupKeys) {
        const domLives = cache.passiveLiveByPage.get(lk) || [];
        for (const dlv of domLives) {
          if (!liveVideos.some((x) => x.url === dlv.url || (x.pathKey && x.pathKey === dlv.pathKey))) {
            liveVideos.push(dlv);
          }
        }
      }
    }

    const linkedVideos = post?.linkedVideos ? [...post.linkedVideos] : [];

    // 影片封面（供影片／番劇頁另存無損封面）
    const videoCoverUrl = video?.coverUrl || domVidFb?.coverUrl || '';
    const videoCoverPhoto = videoCoverUrl
      ? {
          url: videoCoverUrl,
          fallbackUrls: video?.coverFallbackUrls?.length ? video.coverFallbackUrls : buildHdslbFallbackUrls(videoCoverUrl),
          pathKey: normalizedImagePathKey(videoCoverUrl),
          width: 0,
          height: 0,
          ext: guessImageExt(videoCoverUrl),
          isGif: false,
          isLive: false,
          isLong: false,
          aspectRatio: 0,
          slideIndex: 1,
          isCover: true,
        }
      : null;

    const author =
      post?.mediaOwnerName ||
      post?.author ||
      video?.author ||
      domPostFb?.author ||
      domVidFb?.author ||
      lightbox?.author ||
      feedVideo?.author ||
      '';
    const uid =
      post?.mediaOwnerUid ||
      post?.uid ||
      video?.uid ||
      domPostFb?.uid ||
      domVidFb?.uid ||
      lightbox?.uid ||
      feedVideo?.uid ||
      '';
    const title = post?.title || video?.title || domPostFb?.title || domVidFb?.title || feedVideo?.title || '';
    const createdAt =
      post?.mediaOriginCreatedAt ||
      post?.createdAt ||
      video?.createdAt ||
      domPostFb?.createdAt ||
      domVidFb?.createdAt ||
      lightbox?.createdAt ||
      feedVideo?.createdAt ||
      '';
    const idLabel =
      video?.bvid ||
      (video?.epId ? `ep${video.epId}` : video?.ssId ? `ss${video.ssId}` : '') ||
      (video?.aid ? `av${video.aid}` : '') ||
      pageId.bvid ||
      (pageId.epId ? `ep${pageId.epId}` : pageId.ssId ? `ss${pageId.ssId}` : '') ||
      (pageId.aid ? `av${pageId.aid}` : '') ||
      post?.mediaOriginId ||
      post?.id ||
      (pageId.cvId ? `cv${pageId.cvId}` : '') ||
      pageId.id ||
      lightbox?.postId ||
      feedVideo?.postId ||
      (lightbox?.pathKey ? lightbox.pathKey.split('/').pop().replace(/\.[^.]+$/, '').slice(0, 14) : '');

    const isChargingOnly = Boolean(post?.isChargingOnly || video?.isChargingOnly || domPostFb?.isChargingOnly);
    const visibility = isChargingOnly
      ? { type: 'charging', label: '充電專屬' }
      : post?.visibility && post.visibility.type !== 'unknown'
      ? post.visibility
      : pageId.kind === 'video' || pageId.kind === 'bangumi' || (isFeedVideo && video)
      ? { type: 'public', label: '公開' }
      : { type: 'unknown', label: '' };

    const bundle = {
      pageId,
      post,
      video,
      lightbox,
      isLightbox,
      isModalLightbox,
      feedVideo,
      isFeedVideo,
      author,
      uid,
      title,
      createdAt,
      idLabel,
      isChargingOnly,
      visibility,
      photos,
      liveVideos,
      linkedVideos,
      videoCoverPhoto,
      totalCached: cache.postsById.size + new Set(cache.videosByKey.values()).size,
    };
    bundle.cleanUrls = getCleanUrlsForBundle(bundle);
    return bundle;
  };

  // ====== 手動單次 API 查詢（5 秒冷卻 + 單篇去重 + 嚴格熔斷保護）======
  const isRestrictedRedirect = (url) => {
    try {
      const u = new URL(url, location.origin);
      return (
        /passport\.bilibili\.com/i.test(u.hostname) ||
        /^\/(?:login|security|captcha|geetest)/i.test(u.pathname)
      );
    } catch {
      return false;
    }
  };

  const hasBiliRiskSignal = (obj) => {
    if (!obj || typeof obj !== 'object') return '';
    if ([-352, -412, -401, -101].includes(obj.code)) return `風控／登入碼 ${obj.code}`;
    if (obj.data?.v_voucher) return '回傳 v_voucher 驗證憑證';
    const msg = `${obj.message || ''} ${obj.msg || ''}`.toLowerCase();
    if (/v_voucher|风控|風控|验证|驗證|频繁|頻繁|请先登录|請先登入|未登录|未登入|geetest/.test(msg)) {
      return `回應含風控訊息 (${obj.code ?? '?'})`;
    }
    return '';
  };

  const tripApiBreaker = (reason) => {
    apiState.blocked = true;
    apiState.blockReason = reason;
    updateUi();
    showToast(`⛔ 熔斷保護觸發（${reason}）：本次已停用手動查 API，請先確認 B 站帳號狀態且勿重試`, true, 9000);
  };

  const gmFetchApiJson = (url) =>
    new Promise((resolve, reject) => {
      if (typeof GM_xmlhttpRequest !== 'function') {
        reject(new Error('不支援 GM_xmlhttpRequest'));
        return;
      }
      GM_xmlhttpRequest({
        method: 'GET',
        url,
        headers: { ...BILI_MEDIA_HEADERS, Accept: 'application/json' },
        withCredentials: true,
        timeout: 15000,
        onload: (res) => resolve({ status: res.status, url: res.finalUrl || url, text: res.responseText || '' }),
        onerror: () => reject(new Error('網路錯誤')),
        ontimeout: () => reject(new Error('連線逾時')),
      });
    });

  // 優先 rawFetch(..., { credentials: 'include' })，失敗再降級 GM_xmlhttpRequest
  const safeBiliApiGet = async (url) => {
    if (rawFetch) {
      try {
        const res = await rawFetch(url, {
          method: 'GET',
          credentials: 'include',
          headers: { Accept: 'application/json' },
        });
        return { status: res.status, url: res.url || url, text: await res.text() };
      } catch {
        // 降級至 GM_xmlhttpRequest
      }
    }
    return gmFetchApiJson(url);
  };

  const getManualApiTarget = (bundle) => {
    const { pageId, lightbox, isFeedVideo, video } = bundle;
    if (pageId.kind === 'opus' && pageId.id) {
      return {
        key: `opus:${pageId.id}`,
        url: `https://api.bilibili.com/x/polymer/web-dynamic/v1/opus/detail?id=${encodeURIComponent(pageId.id)}&features=itemOpusStyle,opusBigCover,onlyfansVote,onlyfansAssetsV2,decorationCard,htmlNewStyle,ugcDelete,editable,opusPrivateVisible,avatarAutoTheme`,
      };
    }
    if (pageId.kind === 'dynamic' && pageId.id) {
      return {
        key: `dyn:${pageId.id}`,
        url: `https://api.bilibili.com/x/polymer/web-dynamic/v1/detail?id=${encodeURIComponent(pageId.id)}&features=itemOpusStyle,opusBigCover,onlyfansVote,onlyfansAssetsV2,decorationCard,htmlNewStyle`,
      };
    }
    if (pageId.kind === 'read' && pageId.cvId) {
      return {
        key: `cv:${pageId.cvId}`,
        url: `https://api.bilibili.com/x/article/viewinfo?id=${encodeURIComponent(pageId.cvId)}`,
      };
    }
    if (pageId.kind === 'video') {
      if (pageId.bvid) {
        return { key: `bv:${pageId.bvid}`, url: `https://api.bilibili.com/x/web-interface/view?bvid=${encodeURIComponent(pageId.bvid)}` };
      }
      if (pageId.aid) {
        return { key: `av:${pageId.aid}`, url: `https://api.bilibili.com/x/web-interface/view?aid=${encodeURIComponent(pageId.aid)}` };
      }
    }
    if (pageId.kind === 'bangumi') {
      if (pageId.epId) {
        return { key: `ep:${pageId.epId}`, url: `https://api.bilibili.com/pgc/view/web/season?ep_id=${encodeURIComponent(pageId.epId)}` };
      }
      if (pageId.ssId) {
        return { key: `ss:${pageId.ssId}`, url: `https://api.bilibili.com/pgc/view/web/season?season_id=${encodeURIComponent(pageId.ssId)}` };
      }
    }
    if (isFeedVideo && video) {
      if (video.bvid) {
        return { key: `bv:${video.bvid}`, url: `https://api.bilibili.com/x/web-interface/view?bvid=${encodeURIComponent(video.bvid)}` };
      }
      if (video.aid) {
        return { key: `av:${video.aid}`, url: `https://api.bilibili.com/x/web-interface/view?aid=${encodeURIComponent(video.aid)}` };
      }
      if (video.epId) {
        return { key: `ep:${video.epId}`, url: `https://api.bilibili.com/pgc/view/web/season?ep_id=${encodeURIComponent(video.epId)}` };
      }
      if (video.ssId) {
        return { key: `ss:${video.ssId}`, url: `https://api.bilibili.com/pgc/view/web/season?season_id=${encodeURIComponent(video.ssId)}` };
      }
    }
    if (lightbox?.postId) {
      return {
        key: `dyn:${lightbox.postId}`,
        url: `https://api.bilibili.com/x/polymer/web-dynamic/v1/detail?id=${encodeURIComponent(lightbox.postId)}&features=itemOpusStyle,opusBigCover,onlyfansVote,onlyfansAssetsV2,decorationCard,htmlNewStyle`,
      };
    }
    return null;
  };

  const handleManualApiLookup = async () => {
    if (apiState.blocked) {
      showToast(`⛔ API 查詢已熔斷（${apiState.blockReason}），請確認帳號正常後再重新整理頁面`, true, 7000);
      return;
    }
    if (apiState.busy) return;

    const bundle = getCurrentMediaBundle();
    const target = getManualApiTarget(bundle);
    if (!target) {
      showToast('請先點進單篇動態／專欄／影片頁，或開啟帶動態 ID 的燈箱大圖再點「⚠️ 查API」', true);
      return;
    }
    if (apiState.queriedIds.has(target.key)) {
      showToast(`本篇 [${target.key}] 已查過 API，直接點下方按鈕操作即可`);
      return;
    }

    const elapsed = Date.now() - apiState.lastAt;
    if (elapsed < apiState.cooldownMs) {
      const waitSec = Math.ceil((apiState.cooldownMs - elapsed) / 1000);
      showToast(`冷卻保護中：請等 ${waitSec} 秒再查詢（避免觸發 B 站風控）`, true);
      return;
    }

    apiState.busy = true;
    apiState.lastAt = Date.now();
    updateUi();

    try {
      const res = await safeBiliApiGet(target.url);
      if ([401, 403, 412, 429].includes(res.status)) {
        tripApiBreaker(`HTTP ${res.status}`);
        return;
      }
      if (res.url && isRestrictedRedirect(res.url)) {
        tripApiBreaker('被導向登入或驗證頁');
        return;
      }

      let obj;
      try {
        obj = JSON.parse(res.text);
      } catch {
        if (/passport\.bilibili\.com|v_voucher|geetest|风控|風控/i.test(res.text.slice(0, 1500))) {
          tripApiBreaker('回傳非 JSON 驗證頁');
        } else {
          showToast(`API 回傳非預期格式（HTTP ${res.status}），未重試`, true);
        }
        return;
      }

      const riskReason = hasBiliRiskSignal(obj);
      if (riskReason) {
        tripApiBreaker(riskReason);
        return;
      }

      apiState.queriedIds.add(target.key);
      if (typeof obj.code === 'number' && obj.code !== 0) {
        showToast(`API 回應異常 (code=${obj.code})：${obj.message || '無權查看或內容不存在'}`, true, 6000);
        return;
      }

      ingestApiObject(obj, target.url, 'ManualAPI');
      updateUi();
      const updated = getCurrentMediaBundle();
      if (updated.photos.length || updated.liveVideos.length || updated.linkedVideos.length || updated.video) {
        showToast(`✓ 單次 API 補查完成！${getCompositionInfo(updated).text || updated.idLabel}`, false, 5000);
      } else {
        showToast('✓ API 已回應，本篇無額外可下載媒體', true, 4500);
      }
    } catch (err) {
      showToast(`API 查詢失敗：${err?.message || err}`, true, 5500);
    } finally {
      apiState.busy = false;
      updateUi();
    }
  };

  // ====== 組成描述與下載建議 ======
  const getCompositionInfo = ({ photos, liveVideos, linkedVideos, video, videoCoverPhoto }) => {
    const pCount = photos.length;
    const lCount = liveVideos.length;
    const lvCount = linkedVideos.length;
    const longCount = photos.filter((p) => p.isLong).length;
    const gifCount = photos.filter((p) => p.isGif).length;

    const textParts = [];
    const shortParts = [];
    if (video) {
      const pTag = video.pages?.length > 1 ? `(${video.pages.length}P)` : '';
      textParts.push(`${video.kind === 'bangumi' ? '番劇' : '影片'}${pTag}${videoCoverPhoto ? ' + 無損封面' : ''}`);
      shortParts.push(video.kind === 'bangumi' ? '📺番劇' : `🎬影片${pTag}`);
    }
    if (pCount > 0) {
      const extras = [];
      if (lCount > 0) extras.push(`含${lCount}Live`);
      if (longCount > 0) extras.push(`${longCount}長圖`);
      if (gifCount > 0) extras.push(`${gifCount}GIF`);
      textParts.push(`${pCount} 張無損原圖${extras.length ? `（${extras.join('·')}）` : ''}`);
      shortParts.push(`🖼️${pCount}圖${lCount ? `+${lCount}Live` : ''}`);
    } else if (lCount > 0) {
      textParts.push(`${lCount} 部 Live 短片`);
      shortParts.push(`🎞️${lCount}Live`);
    }
    if (lvCount > 0) {
      textParts.push(`${lvCount} 支附帶影片`);
      shortParts.push(`🎬${lvCount}片`);
    }
    return { pCount, lCount, lvCount, longCount, gifCount, text: textParts.join(' + '), short: shortParts.join('+') };
  };

  const getRecommendation = (bundle) => {
    const { pageId, post, video, photos, liveVideos, linkedVideos, isLightbox, isFeedVideo, isChargingOnly } = bundle;
    const comp = getCompositionInfo(bundle);

    if (pageId.kind === 'video' || pageId.kind === 'bangumi') {
      const ps = video?.playSummary;
      const qualNote = ps
        ? `網頁目前 ${ps.currentDesc || '標準'}${ps.isDash ? ' (DASH分軌)' : ''}${ps.maxDesc && ps.maxDesc !== ps.currentDesc ? `｜最高 ${ps.maxDesc}` : ''}`
        : 'B 站網頁常限流／DASH 音影分軌';
      return {
        mode: 'video',
        reason: `${qualNote} → 建議一鍵複製乾淨網址交給帶 Cookie 的 yt-dlp（亦可直接另存無損封面）`,
        comp,
      };
    }

    if (isFeedVideo && video) {
      return {
        mode: 'video',
        reason: '已偵測動態流影片卡片 → 一鍵複製乾淨網址交給 yt-dlp（亦可另存無損封面或標記已下載）',
        comp,
      };
    }

    if (isLightbox && !post) {
      return {
        mode: 'direct',
        reason: bundle.lightbox?.postId
          ? '已偵測動態大圖預覽 → 可直接另存此張無損原圖，或點「⚠️ 查原博」展開整篇全部圖片／Live'
          : '已偵測大圖預覽 → 直接點下方「💾 另存此原圖」即可儲存無損原圖',
        comp,
      };
    }

    if (isChargingOnly && !photos.length && !liveVideos.length) {
      return {
        mode: 'charging',
        reason: '此為充電專屬受限內容（未解鎖無法讀取原圖）',
        comp,
      };
    }

    if (photos.length >= PHOTO_RECOMMEND_THRESHOLD) {
      return {
        mode: 'photo_batch',
        reason: `共 ${photos.length} 張無損原圖（達 ${PHOTO_RECOMMEND_THRESHOLD}+ 張）→ 推薦點下方「⭐ 另存全部照片」`,
        comp,
      };
    }

    if (linkedVideos.length && !photos.length && !liveVideos.length) {
      return {
        mode: 'video',
        reason: `偵測到 ${linkedVideos.length} 支附帶投稿影片 → 點「🎬 複製附帶影片」取得乾淨 BV 網址交給 yt-dlp`,
        comp,
      };
    }

    return {
      mode: 'direct',
      reason: liveVideos.length
        ? `含 ${photos.length} 張原圖與 ${liveVideos.length} 部 Live 短片 → 可分別或一鍵全部另存`
        : `共 ${photos.length} 張無損原圖（已自動剝除 @ 壓縮後綴）→ 可背景開原圖或直接批次另存`,
      comp,
    };
  };
    // ====== 瀏覽器直接另存引擎（進度條 + 完整性驗證 + 多節點備援 + Live 副檔名偵測 + 簽名保護）======
  const fmtBytes = (bytes) => {
    const n = Number(bytes) || 0;
    if (n <= 0) return '';
    if (n < 1024) return `${Math.round(n)} B`;
    if (n < 100 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    if (n < 1048576) return `${Math.round(n / 1024)} KB`;
    if (n < 10 * 1048576) return `${(n / 1048576).toFixed(2)} MB`;
    if (n < 100 * 1048576) return `${(n / 1048576).toFixed(1)} MB`;
    if (n < 1073741824) return `${Math.round(n / 1048576)} MB`;
    return `${(n / 1073741824).toFixed(2)} GB`;
  };

  const fmtByteProgress = (loaded, total) => {
    const l = Math.max(0, Number(loaded) || 0);
    const t = Math.max(0, Number(total) || 0);
    if (t > 0) {
      if (t >= 1073741824) return `${(l / 1073741824).toFixed(2)}/${(t / 1073741824).toFixed(2)} GB`;
      if (t >= 100 * 1048576) return `${Math.round(l / 1048576)}/${Math.round(t / 1048576)} MB`;
      if (t >= 1048576) return `${(l / 1048576).toFixed(1)}/${(t / 1048576).toFixed(1)} MB`;
      if (t >= 100 * 1024) return `${Math.round(l / 1024)}/${Math.round(t / 1024)} KB`;
      if (t >= 1024) return `${(l / 1024).toFixed(1)}/${(t / 1024).toFixed(1)} KB`;
      return `${Math.round(l)}/${Math.round(t)} B`;
    }
    return l > 0 ? `已接收 ${fmtBytes(l)}` : '連線中...';
  };

  const fmtSpeed = (bytesPerSec) => {
    const bps = Number(bytesPerSec) || 0;
    if (!Number.isFinite(bps) || bps <= 0) return '';
    if (bps < 1024) return `${Math.round(bps)} B/s`;
    if (bps < 100 * 1024) return `${(bps / 1024).toFixed(1)} KB/s`;
    if (bps < 1048576) return `${Math.round(bps / 1024)} KB/s`;
    if (bps < 10 * 1048576) return `${(bps / 1048576).toFixed(2)} MB/s`;
    return `${(bps / 1048576).toFixed(1)} MB/s`;
  };

  const fmtElapsed = (ms) => {
    const sec = Math.max(0, Number(ms) || 0) / 1000;
    if (sec < 10) return `${sec.toFixed(1)}s`;
    if (sec < 60) return `${Math.round(sec)}s`;
    const m = Math.floor(sec / 60);
    const s = Math.round(sec % 60);
    return s > 0 ? `${m}m${s}s` : `${m}m`;
  };

  const createSpeedEstimator = (windowMs = 1500) => {
    let startedAt = Date.now();
    let lastLoaded = 0;
    let samples = [{ t: startedAt, bytes: 0 }];
    const reset = (now = Date.now()) => {
      startedAt = now; lastLoaded = 0; samples = [{ t: now, bytes: 0 }];
    };
    const update = (loaded, total = 0, now = Date.now()) => {
      const l = Math.max(0, Number(loaded) || 0);
      const t = Math.max(0, Number(total) || 0);
      if (l < lastLoaded) reset(now);
      lastLoaded = l;
      samples.push({ t: now, bytes: l });
      while (samples.length > 2 && now - samples[1].t > windowMs) samples.shift();
      const anchor = samples[0];
      const dtMs = now - anchor.t;
      const dBytes = l - anchor.bytes;
      let speedBps = 0;
      if (dtMs >= 120 && dBytes > 0) speedBps = (dBytes * 1000) / dtMs;
      else if (t > 0 && l >= t && l > 0) speedBps = (l * 1000) / Math.max(now - startedAt, 100);
      const pct = t > 0 ? Math.min(100, Math.round((l / t) * 100)) : null;
      return { pct, sizeText: fmtByteProgress(l, t), speedBps, speedText: fmtSpeed(speedBps), elapsedMs: Math.max(0, now - startedAt) };
    };
    return { reset, update };
  };

  const isImageBlobValid = async (blob) => {
    if (!blob || blob.size < 256) return false;
    const type = String(blob.type || '').toLowerCase();
    if (type.includes('text/html') || type.includes('application/json') || type.includes('text/plain')) return false;
    try {
      const buf = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
      if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true; // JPEG
      if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true; // PNG
      if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) return true; // GIF
      if (buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46) return true; // WEBP/RIFF
      if (buf[0] === 0x42 && buf[1] === 0x4d) return true; // BMP
      if (buf[4] === 0x66 && buf[5] === 0x74 && buf[6] === 0x79 && buf[7] === 0x70) return true; // HEIC/AVIF
      const head = String.fromCharCode(...buf.slice(0, 6)).trim().toLowerCase();
      if (head.startsWith('<') || head.startsWith('{')) return false;
      return type.startsWith('image/');
    } catch {
      return type.startsWith('image/');
    }
  };

  const detectVideoExtFromResponse = async (blob, contentType = '', url = '') => {
    const ct = String(contentType || blob?.type || '').toLowerCase();
    if (ct.includes('video/quicktime')) return 'mov';
    if (ct.includes('video/mp4')) return 'mp4';
    if (ct.includes('video/webm')) return 'webm';
    try {
      const buf = new Uint8Array(await blob.slice(0, 16).arrayBuffer());
      if (buf[4] === 0x66 && buf[5] === 0x74 && buf[6] === 0x79 && buf[7] === 0x70) {
        const brand = String.fromCharCode(buf[8], buf[9], buf[10], buf[11]).toLowerCase();
        if (brand.startsWith('qt')) return 'mov';
        return 'mp4';
      }
      if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return 'webm';
    } catch {}
    return guessVideoExt(url, 'mp4');
  };

  const replaceFilenameExt = (filename, newExt) => {
    const cleanExt = String(newExt || '').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    if (!cleanExt) return filename;
    return /\.[a-z0-9]+$/i.test(filename) ? filename.replace(/\.[a-z0-9]+$/i, `.${cleanExt}`) : `${filename}.${cleanExt}`;
  };

  const fetchBlobOnce = (url, timeoutMs = 45000, onProgress = null) =>
    new Promise((resolve, reject) => {
      if (typeof GM_xmlhttpRequest !== 'function') {
        reject(new Error('腳本管理器未啟用 GM_xmlhttpRequest'));
        return;
      }
      let settled = false;
      let req = null;
      const done = (fn, arg) => {
        if (settled) return;
        settled = true;
        clearTimeout(hardTimer);
        fn(arg);
      };
      const hardTimer = setTimeout(() => {
        try { req?.abort?.(); } catch {}
        done(reject, Object.assign(new Error('連線逾時 (hard)'), { retryable: true }));
      }, timeoutMs + 5000);

      try {
        req = GM_xmlhttpRequest({
          method: 'GET',
          url,
          responseType: 'blob',
          headers: BILI_MEDIA_HEADERS,
          timeout: timeoutMs,
          onprogress: (e) => {
            if (onProgress && e && typeof e.loaded === 'number') onProgress(e.loaded, e.total || 0);
          },
          onload: (res) => {
            if (res.status < 200 || res.status >= 300 || !res.response) {
              const retryable = res.status >= 500 || res.status === 0 || res.status === 408 || res.status === 429;
              done(reject, Object.assign(new Error(`HTTP ${res.status}`), { status: res.status, retryable }));
              return;
            }
            const blob = res.response;
            if (!blob || blob.size === 0) {
              done(reject, Object.assign(new Error('CDN 回傳空檔 (0B)'), { retryable: true }));
              return;
            }
            const rawHeaders = String(res.responseHeaders || '');
            const mLen = rawHeaders.match(/^content-length:\s*(\d+)/im);
            const want = mLen ? Number(mLen[1]) : 0;
            if (want > 0 && blob.size > 0 && blob.size < want) {
              done(reject, Object.assign(new Error(`下載不完整 (${blob.size}/${want})`), { retryable: true }));
              return;
            }
            const mCt = rawHeaders.match(/^content-type:\s*([^\r\n;]+)/im);
            const contentType = mCt ? mCt[1].trim().toLowerCase() : String(blob.type || '').toLowerCase();
            if (onProgress && blob.size > 0) {
              try { onProgress(blob.size, want || blob.size); } catch {}
            }
            done(resolve, { blob, contentType, finalUrl: res.finalUrl || url, status: res.status });
          },
          onerror: () => done(reject, Object.assign(new Error('網路錯誤'), { retryable: true })),
          ontimeout: () => done(reject, Object.assign(new Error('連線逾時'), { retryable: true })),
        });
      } catch (e) {
        done(reject, e);
      }
    });

  // 帶 Referer 取得 Blob；遇重試時僅對無簽名靜態圖床附破快取參數，絕不破壞帶簽名影片 CDN
  const fetchBlobWithReferer = async (url, timeoutMs = 45000, onProgress = null, maxAttempts = 3, forceBustFirst = false) => {
    let lastErr = new Error('下載失敗');
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const needBust = attempt > 1 || forceBustFirst;
      const targetUrl = needBust ? appendCacheBuster(url) : url;
      try {
        return await fetchBlobOnce(targetUrl, timeoutMs, onProgress);
      } catch (e) {
        lastErr = e;
        if (!e?.retryable || attempt >= maxAttempts) break;
        await sleep(500);
      }
    }
    throw lastErr;
  };

  const saveBlobViaAnchor = (blob, filename) => {
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objUrl;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { if (a.parentNode) a.parentNode.removeChild(a); }, 2000);
    const revokeMs = blob && blob.size >= 5 * 1024 * 1024 ? 300000 : 120000;
    setTimeout(() => { try { URL.revokeObjectURL(objUrl); } catch {} }, revokeMs);
  };

  const saveBlobSmart = (blob, filename) =>
    new Promise((resolve) => {
      if (MEDIA_SAVE_AS_DIALOG && typeof GM_download === 'function' && blob.size < 8 * 1024 * 1024) {
        const objUrl = URL.createObjectURL(blob);
        let settled = false;
        const done = (ok) => {
          if (settled) return;
          settled = true;
          setTimeout(() => { try { URL.revokeObjectURL(objUrl); } catch {} }, 30000);
          if (!ok) saveBlobViaAnchor(blob, filename);
          resolve();
        };
        try {
          const ret = GM_download({
            url: objUrl,
            name: filename,
            saveAs: true,
            onload: () => done(true),
            onerror: () => done(false),
            ontimeout: () => done(false),
          });
          if (ret === false) done(false);
        } catch {
          done(false);
        }
        return;
      }
      saveBlobViaAnchor(blob, filename);
      resolve();
    });

  const downloadUrlViaGM = (url, filename, timeoutMs = 120000, onProgress = null) =>
    new Promise((resolve, reject) => {
      if (typeof GM_download !== 'function') {
        reject(new Error('未啟用 GM_download'));
        return;
      }
      let settled = false;
      let lastLoaded = 0;
      let lastTotal = 0;
      const done = (fn, arg) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        fn(arg);
      };
      const timer = setTimeout(() => done(reject, new Error('GM_download 逾時')), timeoutMs);
      try {
        const ret = GM_download({
          url,
          name: filename,
          saveAs: MEDIA_SAVE_AS_DIALOG,
          conflictAction: 'uniquify',
          headers: BILI_MEDIA_HEADERS,
          onprogress: (e) => {
            if (e && typeof e.loaded === 'number') {
              lastLoaded = e.loaded;
              lastTotal = e.total || 0;
              if (onProgress) onProgress(lastLoaded, lastTotal);
            }
          },
          onload: () => {
            if (lastTotal > 0 && lastLoaded > 0 && lastLoaded < lastTotal) {
              done(reject, new Error(`位元組不完整 (${lastLoaded}/${lastTotal})`));
              return;
            }
            done(resolve, { size: lastLoaded || lastTotal || 0 });
          },
          onerror: (err) => done(reject, new Error(err?.error || err?.details || 'GM_download 失敗')),
          ontimeout: () => done(reject, new Error('GM_download 逾時')),
        });
        if (ret === false) done(reject, new Error('GM_download rejected'));
      } catch (e) {
        done(reject, e);
      }
    });

  const getPhotoCandidateUrls = (ph) => {
    const list = [ph.url, ...(Array.isArray(ph.fallbackUrls) ? ph.fallbackUrls : [])];
    return [...new Set(list.filter(Boolean))];
  };

  const fetchVerifiedPhotoBlobFromUrls = async (
    urls,
    { timeoutMs = 25000, onProgress = null, forceBustFirst = false } = {}
  ) => {
    const cleanUrls = [...new Set((urls || []).filter(Boolean))];
    let lastErr = new Error('無可用圖片網址');
    for (const u of cleanUrls) {
      try {
        const { blob } = await fetchBlobWithReferer(u, timeoutMs, onProgress, 3, forceBustFirst);
        if (await isImageBlobValid(blob)) return { blob, usedUrl: u };
        lastErr = new Error('回傳非圖片格式（已自動切換備援節點重試）');
      } catch (e) {
        lastErr = e;
      }
    }
    throw lastErr;
  };

  const downloadOnePhoto = async (ph, filename, opts = {}) => {
    const urls = getPhotoCandidateUrls(ph);
    if (typeof GM_xmlhttpRequest === 'function') {
      const { blob } = await fetchVerifiedPhotoBlobFromUrls(urls, opts);
      await saveBlobSmart(blob, filename);
      return { size: blob?.size || 0, finalName: filename };
    }
    const targetUrl = opts?.forceBustFirst ? appendCacheBuster(ph.url) : ph.url;
    const res = await downloadUrlViaGM(targetUrl, filename, 30000, opts?.onProgress || null);
    return { ...res, finalName: filename };
  };

  // Live Photo 優先使用 GM_xmlhttpRequest Blob 下載（繞過 GM_download .mov 白名單限制並保留 Referer）
  const downloadOneLiveVideo = async (lv, filename, { onProgress = null, forceBustFirst = false } = {}) => {
    const candidates = [...new Set([lv.url, ...(Array.isArray(lv.fallbackUrls) ? lv.fallbackUrls : [])].filter(Boolean))];
    let lastErr = new Error('Live 短片下載失敗');
    for (const url of candidates) {
      if (typeof GM_xmlhttpRequest === 'function') {
        try {
          const { blob, contentType, finalUrl } = await fetchBlobWithReferer(url, 120000, onProgress, 3, forceBustFirst);
          if (blob.size < 1024 || contentType.includes('text/html') || contentType.includes('application/json')) {
            throw new Error('回傳非有效影片檔');
          }
          const realExt = await detectVideoExtFromResponse(blob, contentType, finalUrl || url);
          const finalName = replaceFilenameExt(filename, realExt);
          saveBlobViaAnchor(blob, finalName);
          return { size: blob.size, finalName };
        } catch (e) {
          lastErr = e;
          if (e?.status === 404) continue;
        }
      }
      try {
        const gmUrl = forceBustFirst ? appendCacheBuster(url) : url;
        const res = await downloadUrlViaGM(gmUrl, filename, 120000, onProgress);
        return { ...res, finalName: filename };
      } catch (e) {
        lastErr = e;
      }
    }
    throw lastErr;
  };

  // ====== 同源背景原圖／Live 檢視器 (#bili_media_viewer=...) ======
  const buildViewerBridgeBaseUrl = () => `${location.origin}${location.pathname || '/'}`;

  const encodeViewerPayload = (task) => {
    const urls = [...new Set((task?.urls || []).filter((u) => typeof u === 'string' && /^https:\/\//i.test(u)))];
    const payload = {
      v: 1,
      k: task?.kind || 'photo',
      l: task?.label || '',
      f: task?.filename || 'bilibili_media',
      u: urls,
      w: Number(task?.width) || 0,
      h: Number(task?.height) || 0,
      c: Boolean(task?.isCover),
    };
    return `${buildViewerBridgeBaseUrl()}${VIEWER_HASH_PREFIX}${encodeURIComponent(JSON.stringify(payload))}`;
  };

  const decodeViewerPayload = (hashStr) => {
    try {
      const rawHash = String(hashStr || '');
      if (!rawHash.startsWith(VIEWER_HASH_PREFIX)) return null;
      const parsed = JSON.parse(decodeURIComponent(rawHash.slice(VIEWER_HASH_PREFIX.length)));
      if (!parsed || typeof parsed !== 'object') return null;
      const urls = Array.isArray(parsed.u) ? parsed.u.filter((u) => typeof u === 'string' && /^https:\/\//i.test(u)) : [];
      if (!urls.length) return null;
      return {
        v: Number(parsed.v) || 1,
        k: String(parsed.k || 'photo'),
        l: String(parsed.l || ''),
        f: String(parsed.f || 'bilibili_media'),
        u: [...new Set(urls)],
        w: Number(parsed.w) || 0,
        h: Number(parsed.h) || 0,
        c: Boolean(parsed.c),
      };
    } catch {
      return null;
    }
  };

  const runBackgroundMediaViewer = () => {
    const init = () => {
      const root = document.documentElement;
      if (!root) return false;
      try { window.stop(); } catch {}

      while (root.firstChild) root.removeChild(root.firstChild);

      const viewerHead = document.createElement('head');
      viewerHead.setAttribute('data-bili-viewer', '1');
      const metaCharset = document.createElement('meta');
      metaCharset.setAttribute('charset', 'utf-8');
      const viewerTitle = document.createElement('title');
      viewerHead.append(metaCharset, viewerTitle);

      const viewerBody = makeEl('body', {
        margin: '0', padding: '0', minHeight: '100vh', width: '100%',
        background: '#0f1014', color: '#f4f4f6',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'auto',
      });
      viewerBody.setAttribute('data-bili-viewer', '1');
      root.append(viewerHead, viewerBody);

      let currentTitleText = 'Bilibili 原圖檢視器';
      const setViewerTitle = (t) => {
        currentTitleText = String(t || 'Bilibili 原圖檢視器');
        viewerTitle.textContent = currentTitleText;
        try { document.title = currentTitleText; } catch {}
      };
      setViewerTitle(currentTitleText);

      const cleanupStrayNodes = () => {
        try {
          for (const child of Array.from(root.childNodes)) {
            if (child !== viewerHead && child !== viewerBody && child.getAttribute?.('data-bili-viewer') !== '1') {
              root.removeChild(child);
            }
          }
          if (document.title !== currentTitleText) document.title = currentTitleText;
        } catch {}
      };

      try {
        const obs = new MutationObserver(() => cleanupStrayNodes());
        obs.observe(root, { childList: true });
        setTimeout(() => { try { obs.disconnect(); } catch {} }, 10000);
        document.addEventListener('DOMContentLoaded', cleanupStrayNodes, { once: true });
      } catch {}

      const stage = makeEl('div', {
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        minHeight: '100vh', width: '100%', boxSizing: 'border-box',
      });
      viewerBody.appendChild(stage);

      const payload = decodeViewerPayload(location.hash);
      if (!payload) {
        const errBox = makeEl('div', {
          maxWidth: '520px', padding: '20px 24px', borderRadius: '12px',
          background: 'rgba(24, 24, 30, 0.95)', border: '1px solid rgba(255,255,255,0.16)',
          display: 'flex', flexDirection: 'column', gap: '10px', textAlign: 'center',
        });
        errBox.append(
          makeEl('div', { fontSize: '15px', fontWeight: '700', color: '#ffd166' }, '⚠️ 檢視連結解析失敗'),
          makeEl('div', { fontSize: '12px', color: '#c9c9d1' }, '網址 hash 缺少有效的媒體資訊，請回到原 B 站頁面重新點選開啟。')
        );
        stage.appendChild(errBox);
        setViewerTitle('⚠️ 檢視連結無效');
        return true;
      }

      let currentBlobUrl = '';
      let loadedBlob = null;
      let activeFilename = payload.f;
      let activeUsedUrl = payload.u[0] || '';
      let activeImgEl = null;
      let isZoomOriginal = false;
      let toolbarHidden = false;
      let loadSeq = 0;

      const revokeCurrentBlob = () => {
        if (currentBlobUrl) {
          try { URL.revokeObjectURL(currentBlobUrl); } catch {}
          currentBlobUrl = '';
        }
        loadedBlob = null;
      };
      window.addEventListener('pagehide', revokeCurrentBlob);
      window.addEventListener('beforeunload', revokeCurrentBlob);

      const toolbar = makeEl('div', {
        position: 'fixed', top: '12px', right: '12px', zIndex: '2147483647',
        display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap',
        padding: '6px 10px', borderRadius: '10px',
        background: 'rgba(20, 20, 26, 0.88)', backdropFilter: 'blur(8px)',
        border: '1px solid rgba(251, 114, 153, 0.35)', boxShadow: '0 4px 16px rgba(0,0,0,0.45)',
        fontSize: '12px', opacity: '0.38', transition: 'opacity 0.16s ease',
      });
      toolbar.addEventListener('mouseenter', () => { toolbar.style.opacity = '1'; });
      toolbar.addEventListener('mouseleave', () => { toolbar.style.opacity = '0.38'; });

      const statusSpan = makeEl('span', { color: '#d4d4dc', fontSize: '11px', marginRight: '2px' }, payload.l || '準備中');
      const saveBtn = makeBtn(payload.k === 'photo' ? '💾 另存原圖' : '💾 另存Live', '#2b593f', () => {
        if (loadedBlob) saveBlobSmart(loadedBlob, activeFilename);
      });
      saveBtn.style.display = 'none';
      saveBtn.title = `存為 ${activeFilename} (快捷鍵 Ctrl+S)`;

      const zoomBtn = makeBtn('🔍 1:1', '#3a3a46', () => applyZoom(!isZoomOriginal));
      zoomBtn.style.display = 'none';
      zoomBtn.title = '切換視窗適應 / 1:1 原始像素（亦可直接點擊圖片）';

      const copyUrlBtn = makeBtn('🔗 複製連結', '#3a3a46', () => {
        copyText(activeUsedUrl || payload.u[0] || '');
        const prev = copyUrlBtn.textContent;
        copyUrlBtn.textContent = '✓ 已複製';
        setTimeout(() => { copyUrlBtn.textContent = prev; }, 1400);
      });

      const reloadBtn = makeBtn('🔄 重載', '#8a4b08', () => loadMedia(true));
      reloadBtn.title = '重新向 B 站圖床／CDN 請求原檔';

      const restorePill = makeBtn('🛠️', 'rgba(20, 20, 26, 0.72)', () => {
        toolbarHidden = false;
        toolbar.style.display = 'flex';
        restorePill.style.display = 'none';
      });
      Object.assign(restorePill.style, {
        position: 'fixed', top: '12px', right: '12px', zIndex: '2147483647',
        display: 'none', padding: '4px 7px', opacity: '0.45',
      });
      restorePill.title = '顯示工具列 (快捷鍵 H)';

      const hideBtn = makeBtn('✕', 'transparent', () => {
        toolbarHidden = true;
        toolbar.style.display = 'none';
        restorePill.style.display = 'inline-block';
      });
      Object.assign(hideBtn.style, { padding: '2px 6px', border: 'none', color: '#aaa' });
      hideBtn.title = '隱藏工具列 (快捷鍵 H)';

      toolbar.append(statusSpan, saveBtn, zoomBtn, copyUrlBtn, reloadBtn, hideBtn);
      viewerBody.append(toolbar, restorePill);

      const applyZoom = (originalMode) => {
        isZoomOriginal = Boolean(originalMode);
        if (!activeImgEl) return;
        if (isZoomOriginal) {
          activeImgEl.style.maxWidth = 'none';
          activeImgEl.style.maxHeight = 'none';
          activeImgEl.style.margin = 'auto';
          activeImgEl.style.cursor = 'zoom-out';
          zoomBtn.textContent = '📐 適應';
        } else {
          activeImgEl.style.maxWidth = '100vw';
          activeImgEl.style.maxHeight = '100vh';
          activeImgEl.style.margin = 'auto';
          activeImgEl.style.cursor = 'zoom-in';
          zoomBtn.textContent = '🔍 1:1';
        }
      };

      document.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's' && loadedBlob) {
          e.preventDefault();
          saveBlobSmart(loadedBlob, activeFilename);
        } else if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'h') {
          toolbarHidden = !toolbarHidden;
          toolbar.style.display = toolbarHidden ? 'none' : 'flex';
          restorePill.style.display = toolbarHidden ? 'inline-block' : 'none';
        }
      });

      const openDirectWithSameOriginReferer = (url) => {
        const a = document.createElement('a');
        a.href = url;
        a.referrerPolicy = 'origin';
        a.style.display = 'none';
        viewerBody.appendChild(a);
        a.click();
        setTimeout(() => { if (a.parentNode) a.parentNode.removeChild(a); }, 1000);
      };

      const renderLoading = (kindLabel) => {
        while (stage.firstChild) stage.removeChild(stage.firstChild);
        const card = makeEl('div', {
          maxWidth: '520px', padding: '18px 22px', borderRadius: '12px',
          background: 'rgba(24, 24, 30, 0.92)', border: '1px solid rgba(255,255,255,0.14)',
          display: 'flex', flexDirection: 'column', gap: '8px', textAlign: 'center',
        });
        const heading = makeEl('div', { fontSize: '14px', fontWeight: '700', color: '#7dd3fc' },
          `⏳ 正在載入${kindLabel}${payload.l ? ` (${payload.l})` : ''}...`);
        const fileEl = makeEl('div', { fontSize: '12px', color: '#c9c9d1', wordBreak: 'break-all' }, activeFilename);
        const progEl = makeEl('div', { fontSize: '11px', color: '#8a8a98' }, '已附帶 B 站 Referer 繞過防盜鏈');
        card.append(heading, fileEl, progEl);
        stage.appendChild(card);
        return progEl;
      };

      const renderError = (kindLabel, errMsg) => {
        while (stage.firstChild) stage.removeChild(stage.firstChild);
        const card = makeEl('div', {
          maxWidth: '560px', margin: '16px', padding: '18px 22px', borderRadius: '12px',
          background: 'rgba(28, 22, 24, 0.96)', border: '1px solid rgba(235, 87, 87, 0.45)',
          display: 'flex', flexDirection: 'column', gap: '10px',
        });
        const titleEl = makeEl('div', { fontSize: '14px', fontWeight: '700', color: '#ffd166' },
          `⚠️ 無法在背景載入${kindLabel}${payload.l ? ` (${payload.l})` : ''}`);
        const fileEl = makeEl('div', { fontSize: '12px', color: '#d4d4dc', wordBreak: 'break-all' }, activeFilename);
        const errEl = makeEl('div', { fontSize: '12px', color: '#ff9c9c', wordBreak: 'break-word' }, `錯誤原因：${errMsg || '未知錯誤'}`);

        const btnBar = makeEl('div', { display: 'flex', gap: '6px', flexWrap: 'wrap', paddingTop: '2px' });
        const retryBtn = makeBtn('🔄 重試載入', '#b45309', () => loadMedia(true));
        const directBtn = makeBtn('🌐 嘗試同源 Referer 直開', '#0077b6', () => openDirectWithSameOriginReferer(payload.u[0]));
        const copyBtn = makeBtn('🔗 複製原圖連結', '#3a3a46', () => {
          copyText(payload.u[0]);
          copyBtn.textContent = '✓ 已複製';
          setTimeout(() => { copyBtn.textContent = '🔗 複製原圖連結'; }, 1400);
        });
        btnBar.append(retryBtn, directBtn, copyBtn);

        const linkList = makeEl('div', {
          display: 'flex', flexDirection: 'column', gap: '4px', paddingTop: '6px',
          borderTop: '1px solid rgba(255,255,255,0.1)', fontSize: '11px',
        });
        linkList.appendChild(makeEl('div', { color: '#9ca3af' }, '候選直連網址（點擊以同源 Referer 導向）：'));
        for (const u of payload.u) {
          const a = makeEl('a', { color: '#7dd3fc', wordBreak: 'break-all', textDecoration: 'underline' }, u);
          a.href = u;
          a.referrerPolicy = 'origin';
          linkList.appendChild(a);
        }

        card.append(titleEl, fileEl, errEl, btnBar, linkList);
        stage.appendChild(card);
        statusSpan.textContent = `${payload.l ? payload.l + ' · ' : ''}載入失敗`;
        setViewerTitle(`⚠️ 載入失敗 - ${activeFilename}`);
      };

      const loadMedia = async (forceBustFirst = false) => {
        const seq = ++loadSeq;
        revokeCurrentBlob();
        activeImgEl = null;
        isZoomOriginal = false;
        saveBtn.style.display = 'none';
        zoomBtn.style.display = 'none';

        const kindLabel = payload.k === 'photo' ? (payload.c ? '無損封面' : '無損原圖') : 'Live 短片';
        setViewerTitle(`⏳ ${activeFilename}`);
        statusSpan.textContent = `${payload.l ? payload.l + ' · ' : ''}載入中...`;
        const progEl = renderLoading(kindLabel);
        const speedEst = createSpeedEstimator(1500);
        const onProgress = (loaded, total) => {
          if (seq !== loadSeq) return;
          const st = speedEst.update(loaded, total);
          const pctPrefix = st.pct !== null ? `${st.pct}% · ` : '';
          const speedSuffix = st.speedText ? ` · ${st.speedText}` : '';
          progEl.textContent = `載入中 ${pctPrefix}${st.sizeText}${speedSuffix}`;
        };

        try {
          if (payload.k === 'photo') {
            const { blob, usedUrl } = await fetchVerifiedPhotoBlobFromUrls(payload.u, {
              timeoutMs: 30000,
              onProgress,
              forceBustFirst,
            });
            if (seq !== loadSeq) return;
            loadedBlob = blob;
            activeUsedUrl = usedUrl;
            currentBlobUrl = URL.createObjectURL(blob);

            const img = document.createElement('img');
            img.alt = activeFilename;
            img.src = currentBlobUrl;
            Object.assign(img.style, {
              display: 'block', margin: 'auto', objectFit: 'contain',
              maxWidth: '100vw', maxHeight: '100vh', cursor: 'zoom-in',
            });
            img.addEventListener('click', () => applyZoom(!isZoomOriginal));
            activeImgEl = img;

            const sizeText = fmtBytes(blob.size);
            const tag = payload.c ? '影片封面' : '無損原圖';
            const refreshMeta = (w, h) => {
              const dimText = w && h ? `${w}×${h}` : '';
              statusSpan.textContent = [payload.l, dimText, sizeText, tag].filter(Boolean).join(' · ');
              setViewerTitle(dimText ? `${activeFilename} (${dimText})` : activeFilename);
            };
            refreshMeta(payload.w, payload.h);
            img.addEventListener('load', () => refreshMeta(img.naturalWidth || payload.w, img.naturalHeight || payload.h));

            while (stage.firstChild) stage.removeChild(stage.firstChild);
            stage.appendChild(img);
            saveBtn.style.display = 'inline-block';
            zoomBtn.style.display = 'inline-block';
          } else {
            let fetched = null;
            let lastErr = new Error('Live 短片載入失敗');
            for (const u of payload.u) {
              try {
                const res = await fetchBlobWithReferer(u, 120000, onProgress, 3, forceBustFirst);
                if (!res?.blob || res.blob.size < 1024 || res.contentType.includes('text/html')) {
                  throw new Error('回傳非有效影片檔');
                }
                fetched = { ...res, usedUrl: u };
                break;
              } catch (e) {
                lastErr = e;
              }
            }
            if (!fetched) throw lastErr;
            if (seq !== loadSeq) return;

            const realExt = await detectVideoExtFromResponse(fetched.blob, fetched.contentType, fetched.finalUrl || fetched.usedUrl);
            activeFilename = replaceFilenameExt(payload.f, realExt);
            saveBtn.title = `存為 ${activeFilename} (快捷鍵 Ctrl+S)`;
            loadedBlob = fetched.blob;
            activeUsedUrl = fetched.usedUrl;
            currentBlobUrl = URL.createObjectURL(fetched.blob);

            const video = document.createElement('video');
            video.controls = true;
            video.autoplay = true;
            video.muted = true;
            video.loop = true;
            video.playsInline = true;
            video.src = currentBlobUrl;
            Object.assign(video.style, {
              display: 'block', margin: 'auto', maxWidth: '100vw', maxHeight: '100vh', outline: 'none',
            });

            const sizeText = fmtBytes(fetched.blob.size);
            const refreshMeta = (w, h) => {
              const dimText = w && h ? `${w}×${h}` : '';
              statusSpan.textContent = [payload.l, dimText, sizeText, 'Live短片'].filter(Boolean).join(' · ');
              setViewerTitle(dimText ? `${activeFilename} (${dimText})` : activeFilename);
            };
            refreshMeta(payload.w, payload.h);
            video.addEventListener('loadedmetadata', () => refreshMeta(video.videoWidth || payload.w, video.videoHeight || payload.h));

            while (stage.firstChild) stage.removeChild(stage.firstChild);
            stage.appendChild(video);
            saveBtn.style.display = 'inline-block';
          }
        } catch (err) {
          if (seq !== loadSeq) return;
          renderError(kindLabel, err?.message || String(err));
        }
      };

      loadMedia(false);
      return true;
    };

    if (!init()) {
      const obs = new MutationObserver(() => {
        if (init()) {
          try { obs.disconnect(); } catch {}
        }
      });
      obs.observe(document, { childList: true });
    }
  };

  // ====== 任務建立、批次下載與失敗恢復流程 ======
  const buildPhotoTasks = (bundle, fallbackId = 'photo') => {
    const { photos, author, idLabel, createdAt } = bundle;
    return photos.map((ph, i) => {
      const slideNo = ph.slideIndex || i + 1;
      const suffix = photos.length > 1 || slideNo > 1 ? `_p${slideNo}` : '';
      return {
        kind: 'photo',
        label: `p${slideNo}`,
        filename: buildMediaFilename(author, idLabel || fallbackId, suffix, ph.ext || 'jpg', createdAt),
        photo: ph,
        urls: getPhotoCandidateUrls(ph),
        width: ph.width || 0,
        height: ph.height || 0,
        isCover: false,
      };
    });
  };

  const buildCoverTask = (bundle) => {
    const ph = bundle.videoCoverPhoto;
    if (!ph) return null;
    return {
      kind: 'photo',
      label: '封面',
      filename: buildMediaFilename(bundle.author, bundle.idLabel || 'video', '_cover', ph.ext || 'jpg', bundle.createdAt),
      photo: ph,
      urls: getPhotoCandidateUrls(ph),
      width: ph.width || 0,
      height: ph.height || 0,
      isCover: true,
    };
  };

  const buildLiveTasks = (bundle, fallbackId = 'live') => {
    const { liveVideos, author, idLabel, createdAt } = bundle;
    return liveVideos.map((lv, i) => {
      const slideNo = lv.slideIndex || i + 1;
      const idxTag = lv.slideIndex ? `_p${lv.slideIndex}` : liveVideos.length > 1 ? `_p${i + 1}` : '';
      return {
        kind: 'live',
        label: `p${slideNo} Live`,
        filename: buildMediaFilename(author, idLabel || fallbackId, `${idxTag}_live`, lv.ext || 'mp4', createdAt),
        live: lv,
        urls: [...new Set([lv.url, ...(lv.fallbackUrls || [])].filter(Boolean))],
      };
    });
  };

  const formatFailedItemsSummary = (failedTasks) => {
    const labels = failedTasks.map((t) => t.label);
    const detailTitle = failedTasks.map((t) => `${t.label}：${t.error || '失敗'}`).join('\n');
    const summaryText =
      failedTasks.length === 1 && failedTasks[0].error
        ? `${failedTasks[0].label}｜${failedTasks[0].error}`
        : labels.join('、');
    return { labelsText: labels.join('、'), summaryText, detailTitle };
  };

  const createDownloadStatusReporter = ({ ownerKey = '', titleText = '', initialMeta = '連線中...', barColor = '#00aeec' } = {}) => {
    const startedAt = Date.now();
    let lastProgressAt = startedAt;
    let lastRenderAt = 0;
    let lastLoaded = 0;
    let lastTotal = 0;
    let stopped = false;
    const estimator = createSpeedEstimator(1500);

    showToast(titleText, false, 0, {
      sticky: true,
      allowClose: false,
      ownerKey,
      meta: initialMeta,
      metaColor: '#9dd9ff',
      progressPct: 0,
      barColor,
    });

    const timer = setInterval(() => {
      if (stopped) return;
      const now = Date.now();
      const idleMs = now - lastProgressAt;
      if (idleMs < 1500) return;
      if (lastLoaded === 0) {
        updateToastProgress({ meta: `等待 CDN 回應 (${Math.round((now - startedAt) / 1000)}s)...`, metaColor: '#fde68a' });
      } else {
        const pct = lastTotal > 0 ? Math.min(100, Math.round((lastLoaded / lastTotal) * 100)) : null;
        const pctPrefix = pct !== null ? `${pct}% · ` : '';
        updateToastProgress({
          meta: `${pctPrefix}${fmtByteProgress(lastLoaded, lastTotal)} · 0 KB/s (等待 CDN ${Math.round(idleMs / 1000)}s)`,
          metaColor: '#fde68a',
        });
      }
    }, 500);

    const onProgress = (loaded, total = 0) => {
      if (stopped) return;
      const now = Date.now();
      const hadBytes = lastLoaded > 0;
      lastProgressAt = now;
      lastLoaded = Math.max(0, Number(loaded) || 0);
      lastTotal = Math.max(0, Number(total) || 0);
      const st = estimator.update(lastLoaded, lastTotal, now);
      const isComplete = lastTotal > 0 && lastLoaded >= lastTotal;
      if (hadBytes && !isComplete && now - lastRenderAt < 120) return;
      lastRenderAt = now;
      const pctPrefix = st.pct !== null ? `${st.pct}% · ` : '';
      const speedSuffix = st.speedText ? ` · ${st.speedText}` : '';
      updateToastProgress({
        meta: `${pctPrefix}${st.sizeText}${speedSuffix}`,
        metaColor: '#9dd9ff',
        progressPct: st.pct !== null ? st.pct : lastLoaded > 0 ? 50 : 0,
        barColor,
      });
    };

    const stop = () => {
      if (stopped) return;
      stopped = true;
      clearInterval(timer);
    };
    return { onProgress, stop };
  };

  const showBatchFailureToast = ({
    bundle, batchTitle, unitLabel, downloadedKind, okCount, failedTasks, isRetry = false, summaryMeta = '',
  }) => {
    const ownerKey = getPostOwnerKey(bundle);
    const { labelsText, summaryText, detailTitle } = formatFailedItemsSummary(failedTasks);
    const prefix = isRetry
      ? okCount > 0
        ? `⚠️ 重試失敗項目：成功 ${okCount} ${unitLabel}、仍失敗 ${failedTasks.length} ${unitLabel}`
        : `⚠️ 重試失敗項目：仍失敗 ${failedTasks.length} ${unitLabel}`
      : okCount > 0
      ? `⚠️ ${batchTitle}另存完成：成功 ${okCount} ${unitLabel}、失敗 ${failedTasks.length} ${unitLabel}`
      : `⚠️ ${batchTitle}另存失敗：失敗 ${failedTasks.length} ${unitLabel}`;
    const msg = `${prefix}（失敗項目：${summaryText}）`;

    const buildActions = () => [
      {
        label: `🔄 僅重試失敗項目 (${failedTasks.length})`,
        bg: '#b45309',
        title: `僅重試失敗項目：${labelsText}`,
        onClick: () => runBatchDownloadTasks({ bundle, tasks: failedTasks, batchTitle, unitLabel, downloadedKind, isRetry: true }),
      },
      {
        label: `🖼️ 僅在新背景頁面開啟失敗項目 (${failedTasks.length})`,
        bg: '#0077b6',
        title: `僅在新背景頁面開啟失敗項目：${labelsText}`,
        onClick: async () => {
          const res = await openMediaItemsInBackgroundTabs(failedTasks, { sourceLabel: '失敗項目' });
          if (res?.skipped) return;
          const afterMsg =
            res.failedOpenTasks.length === 0
              ? `✓ 已於新背景分頁開啟 ${res.opened} 個失敗項目（${labelsText}）`
              : `⚠️ 已於背景開啟 ${res.opened} 個、遭阻擋 ${res.failedOpenTasks.length} 個（失敗項目：${labelsText}）`;
          showToast(afterMsg, res.failedOpenTasks.length > 0, 0, {
            sticky: true,
            allowClose: true,
            ownerKey,
            title: detailTitle,
            meta: summaryMeta,
            metaColor: res.failedOpenTasks.length > 0 ? '#fde68a' : '#86efac',
            actions: buildActions(),
          });
        },
      },
    ];

    showToast(msg, true, 0, {
      sticky: true,
      allowClose: true,
      ownerKey,
      title: detailTitle,
      meta: summaryMeta,
      metaColor: '#fde68a',
      progressPct: 100,
      barColor: '#f59e0b',
      actions: buildActions(),
    });
  };

  const executeOneBatchTask = async (task, { forceBustFirst = false, onProgress = null } = {}) => {
    if (task.kind === 'photo') return downloadOnePhoto(task.photo, task.filename, { forceBustFirst, onProgress });
    if (task.kind === 'live') return downloadOneLiveVideo(task.live, task.filename, { forceBustFirst, onProgress });
    throw new Error('不支援的下載項目');
  };

  const runBatchDownloadTasks = async ({
    bundle, tasks, batchTitle, unitLabel, downloadedKind, isRetry = false, markDownloaded = true,
  }) => {
    if (downloadBusy) {
      showToast('批次下載進行中，請稍候...', true);
      return;
    }
    if (!tasks || !tasks.length) return;

    const ownerKey = getPostOwnerKey(bundle);
    const batchStartAt = Date.now();
    downloadBusy = true;
    updateUi();
    const okTasks = [];
    const failedTasks = [];
    let lastSavedName = '';
    let totalBytesSaved = 0;

    try {
      for (let i = 0; i < tasks.length; i++) {
        const task = tasks[i];
        const progressPrefix = isRetry ? '重試失敗項目' : `正在另存${batchTitle}`;
        const reporter = createDownloadStatusReporter({
          ownerKey,
          titleText: `⏳ ${progressPrefix} (${i + 1}/${tasks.length}) [${task.label}]：${task.filename}`,
          initialMeta: '連線中...',
        });
        try {
          const res = await executeOneBatchTask(task, { forceBustFirst: isRetry, onProgress: reporter.onProgress });
          totalBytesSaved += Number(res?.size) || 0;
          okTasks.push(task);
          lastSavedName = res?.finalName || task.filename;
        } catch (err) {
          failedTasks.push({ ...task, error: err?.message || String(err || '下載失敗') });
        } finally {
          reporter.stop();
        }
        if (i < tasks.length - 1) await sleep(task.kind === 'photo' ? 220 : 260);
      }

      if (okTasks.length > 0 && markDownloaded) markBundleDownloaded(bundle, downloadedKind, okTasks.length);
      const elapsedMs = Math.max(1, Date.now() - batchStartAt);
      const summaryMeta = [
        totalBytesSaved > 0 ? `共 ${fmtBytes(totalBytesSaved)}` : '',
        `耗時 ${fmtElapsed(elapsedMs)}`,
        totalBytesSaved > 0 ? `均速 ${fmtSpeed(totalBytesSaved / (elapsedMs / 1000))}` : '',
      ].filter(Boolean).join(' · ');

      if (failedTasks.length === 0) {
        const successMsg = isRetry
          ? `✓ 已完成重試並另存全部 ${okTasks.length} ${unitLabel}失敗項目！（末檔：${lastSavedName}）`
          : `✓ 已完成另存全部 ${okTasks.length} ${unitLabel}${batchTitle}！（末檔：${lastSavedName}）`;
        showToast(successMsg, false, 0, {
          sticky: true,
          allowClose: true,
          ownerKey,
          meta: summaryMeta,
          metaColor: '#86efac',
          progressPct: 100,
          barColor: '#22c55e',
        });
      } else {
        showBatchFailureToast({
          bundle, batchTitle, unitLabel, downloadedKind, okCount: okTasks.length, failedTasks, isRetry, summaryMeta,
        });
      }
    } finally {
      downloadBusy = false;
      updateUi();
    }
  };

  let openTabBusy = false;
  const openMediaItemsInBackgroundTabs = async (tasks, { sourceLabel = '原圖' } = {}) => {
    if (!tasks || !tasks.length) return { opened: 0, failedOpenTasks: [] };
    if (openTabBusy) {
      showToast('正在開啟背景分頁，請稍候...', true);
      return { opened: 0, failedOpenTasks: [], skipped: true };
    }
    openTabBusy = true;
    const hasGmTab = typeof GM_openInTab === 'function';
    let opened = 0;
    const failedOpenTasks = [];
    try {
      showToast(`🖼️ 正在於背景依序開啟 ${tasks.length} 個${sourceLabel}分頁...`, false, 15000);
      for (let i = tasks.length - 1; i >= 0; i--) {
        const task = tasks[i];
        const viewerUrl = encodeViewerPayload(task);
        let ok = false;
        if (hasGmTab) {
          try {
            GM_openInTab(viewerUrl, { active: false, insert: true, setParent: true });
            ok = true;
          } catch {}
        }
        if (!ok) {
          try {
            const win = window.open(viewerUrl, '_blank');
            if (win) ok = true;
          } catch {}
        }
        if (ok) opened++;
        else failedOpenTasks.push(task);
        if (i > 0) await sleep(140);
      }
      failedOpenTasks.reverse();
      return { opened, failedOpenTasks };
    } finally {
      openTabBusy = false;
    }
  };
    // ====== 使用者互動指令處理 ======
  const handleCopyCleanUrl = (fullSeries = false) => {
    const bundle = getCurrentMediaBundle();
    const url = fullSeries ? bundle.cleanUrls.fullSeries : bundle.cleanUrls.current;
    copyText(url);

    const isVid = bundle.pageId.kind === 'video' || bundle.pageId.kind === 'bangumi' || Boolean(bundle.isFeedVideo && bundle.video);
    if (isVid) {
      lastCopiedVideoKey = getPostOwnerKey(bundle);
      const vidKind = bundle.video?.kind === 'bangumi' || bundle.pageId.kind === 'bangumi' ? '番劇(yt-dlp)' : '影片(yt-dlp)';
      if (getAutoMarkVideoCopy()) {
        markBundleDownloaded(bundle, vidKind, 1);
        updateUi();
        showToast(`✓ 已複製乾淨網址並自動標記已下載：${url}`);
        return;
      }
      updateUi();
      showToast(`✓ 已複製乾淨網址（給 yt-dlp）：${url}｜可點「✓ 標記已下載」記錄`);
    } else {
      showToast(`✓ 已複製乾淨網址：${url}`);
    }
  };

  const getAuthorSpaceInfo = (bundle) => {
    let uid = String(bundle?.uid || '').trim();
    const author = String(bundle?.author || '').trim();
    if (!/^\d+$/.test(uid)) uid = '';

    // 若目前頁面本身就在 space.bilibili.com/<uid>（排除動態流卡片已明確聚焦其他作者的情況）
    if (!uid && !bundle?.isFeedVideo && !bundle?.isLightbox && /^space\.bilibili\.com$/i.test(location.hostname)) {
      const sm = stripBiliLocalePrefix(location.pathname, true).match(/^\/(\d+)(?:\/|$)/);
      if (sm) uid = sm[1];
    }

    // DOM 兜底：優先抓作者名稱／頭像的空間連結或 data-user-profile-id（動態流卡片模式下不跨卡亂抓）
    if (!uid && !bundle?.isFeedVideo && !bundle?.isLightbox) {
      const selectors = [
        '.up-name[href*="space.bilibili.com/"]',
        '.staff-name[href*="space.bilibili.com/"]',
        '.up-info--right a[href*="space.bilibili.com/"]',
        '.up-detail-top a[href*="space.bilibili.com/"]',
        '.opus-module-author__name[href*="space.bilibili.com/"]',
        '.opus-module-author a[href*="space.bilibili.com/"]',
        '.article-up-info a[href*="space.bilibili.com/"]',
        '.bili-dyn-item__author a[href*="space.bilibili.com/"]',
        '.opus-module-author__name[data-user-profile-id]',
        '.opus-module-author [data-user-profile-id]',
        '.bili-dyn-title__text[data-user-profile-id]',
      ];
      for (const sel of selectors) {
        const el = document.querySelector(sel);
        if (!el || el.closest('.bili-comment-container, bili-comments, #comment, .comment-container, .reply-list, #biliMainHeader, #' + PANEL_ROOT_ID)) {
          continue;
        }
        const href = el.getAttribute('href') || '';
        const uidFromHref = extractSpaceUidFromHref(href);
        if (uidFromHref) { uid = uidFromHref; break; }
        const pid = (el.getAttribute('data-user-profile-id') || '').trim();
        if (/^\d+$/.test(pid)) { uid = pid; break; }
      }
    }

    return {
      uid,
      author,
      url: uid ? `https://space.bilibili.com/${uid}` : '',
    };
  };

  const handleCopyAuthorSpaceUrl = () => {
    const bundle = getCurrentMediaBundle();
    const { author, url } = getAuthorSpaceInfo(bundle);
    if (!url) {
      showToast('本頁尚未偵測到作者空間 UID（可按 F5 重整或點「⚠️ 查API」）', true);
      return;
    }
    copyText(url);
    showToast(`✓ 已複製作者空間乾淨網址${author ? ` (@${author})` : ''}：${url}`);
  };

  const handleCopyLinkedVideoUrl = () => {
    const bundle = getCurrentMediaBundle();
    const vids = bundle.linkedVideos;
    if (!vids.length) {
      showToast('本篇動態未偵測到附帶投稿影片', true);
      return;
    }
    let chosen = vids[0];
    if (vids.length > 1) {
      const list = vids.map((v, i) => `${i + 1}. ${v.bvid || (v.epId ? `ep${v.epId}` : v.cleanUrl)} ${v.title || ''}`).join('\n');
      const ans = prompt(`偵測到 ${vids.length} 支附帶影片，請輸入編號（1-${vids.length}）：\n\n${list}`, '1');
      if (ans === null) return;
      const idx = Math.max(0, Math.min(vids.length - 1, (parseInt(ans, 10) || 1) - 1));
      chosen = vids[idx];
    }
    copyText(chosen.cleanUrl);
    lastCopiedVideoKey = getPostOwnerKey(bundle);
    updateUi();
    showToast(`✓ 已複製附帶影片乾淨網址（給 yt-dlp）：${chosen.cleanUrl}`);
  };

  const handleOpenPhotosOrCover = async () => {
    const bundle = getCurrentMediaBundle();
    const isCoverMode = !bundle.photos.length && Boolean(bundle.videoCoverPhoto);
    const tasks = isCoverMode ? [buildCoverTask(bundle)] : buildPhotoTasks(bundle);
    if (!tasks.length || !tasks[0]) {
      showToast('本頁未偵測到圖片原圖或封面（可按 F5 重整或點「⚠️ 查API」）', true);
      return;
    }
    const res = await openMediaItemsInBackgroundTabs(tasks, { sourceLabel: isCoverMode ? '封面原圖' : '原圖' });
    if (res?.skipped) return;
    if (res.failedOpenTasks.length === 0) {
      showToast(`✓ 已於背景開啟 ${res.opened} 張${isCoverMode ? '無損封面' : '無損原圖'}檢視分頁（自動附帶 B 站 Referer）`, false, 5000);
    } else {
      const blockedLabels = res.failedOpenTasks.map((t) => t.label).join('、');
      showToast(`⚠️ 已開啟 ${res.opened} 張、遭阻擋 ${res.failedOpenTasks.length} 張（${blockedLabels}）`, true, 7000);
    }
  };

  const handleDownloadPhotosOrCover = async () => {
    if (downloadBusy) { showToast('批次下載進行中，請稍候...', true); return; }
    const bundle = getCurrentMediaBundle();
    const isCoverMode = !bundle.photos.length && Boolean(bundle.videoCoverPhoto);
    const tasks = isCoverMode ? [buildCoverTask(bundle)] : buildPhotoTasks(bundle);
    if (!tasks.length || !tasks[0]) {
      showToast('本頁未偵測到照片原圖或封面', true);
      return;
    }
    await runBatchDownloadTasks({
      bundle,
      tasks,
      batchTitle: isCoverMode ? '無損封面' : '照片',
      unitLabel: '張',
      downloadedKind: isCoverMode ? '影片封面' : '照片',
      isRetry: false,
      markDownloaded: !isCoverMode, // 下載封面不覆蓋整個影片的「已下載」語意（影片另用手動/自動標記）
    });
  };

  const handleDownloadAllLiveVideos = async () => {
    if (downloadBusy) { showToast('批次下載進行中，請稍候...', true); return; }
    const bundle = getCurrentMediaBundle();
    if (!bundle.liveVideos.length) {
      showToast('本頁未偵測到 Live Photo 實況短片', true);
      return;
    }
    await runBatchDownloadTasks({
      bundle,
      tasks: buildLiveTasks(bundle),
      batchTitle: 'Live 短片',
      unitLabel: '部',
      downloadedKind: 'Live短片',
      isRetry: false,
    });
  };

  const handleDownloadEverything = async () => {
    if (downloadBusy) { showToast('批次下載進行中，請稍候...', true); return; }
    const bundle = getCurrentMediaBundle();
    const tasks = [...buildPhotoTasks(bundle, 'media'), ...buildLiveTasks(bundle, 'media')];
    if (!tasks.length) {
      showToast('本頁尚未偵測到可下載圖片或 Live 短片', true);
      return;
    }
    await runBatchDownloadTasks({
      bundle,
      tasks,
      batchTitle: '全部媒體',
      unitLabel: '個',
      downloadedKind: '全部媒體',
      isRetry: false,
    });
  };

  const handleMarkCurrentDownloaded = () => {
    const bundle = getCurrentMediaBundle();
    const keys = getBundleDownloadKeys(bundle);
    if (!keys.length) {
      showToast('本頁無可辨識的 BV / 動態 / 專欄 ID，無法標記', true);
      return;
    }
    const kind =
      bundle.pageId.kind === 'video'
        ? '影片(yt-dlp)'
        : bundle.pageId.kind === 'bangumi'
        ? '番劇(yt-dlp)'
        : bundle.isFeedVideo && bundle.video
        ? bundle.video.kind === 'bangumi'
          ? '番劇(yt-dlp)'
          : '影片(yt-dlp)'
        : bundle.photos.length
        ? '照片'
        : '動態';
    const rec = markBundleDownloaded(bundle, kind, Math.max(1, bundle.photos.length || 1));
    lastCopiedVideoKey = '';
    updateUi();
    showToast(`✓ 已標記 [${bundle.idLabel || keys[0]}] 為已下載（${fmtTime(rec?.at)}）`);
  };

  const handleClearCurrentDownloaded = () => {
    const bundle = getCurrentMediaBundle();
    const removed = clearBundleDownloaded(bundle);
    updateUi();
    showToast(removed ? '✓ 已清除本篇的「已下載」標記' : '本篇目前沒有已下載標記');
  };

  const handleManageDownloadedRecords = () => {
    const map = loadDownloadedMap();
    const entries = Object.entries(map);
    if (!entries.length) {
      showToast('目前沒有任何本機「已下載」紀錄');
      return;
    }
    const preview = entries
      .sort((a, b) => (b[1].at || 0) - (a[1].at || 0))
      .slice(0, 25)
      .map(([k, r], i) => `${i + 1}. ${r.author ? `@${r.author} ` : ''}[${r.id || k}] ${r.kind}×${r.count} (${fmtTime(r.at)})`)
      .join('\n');
    const tail = entries.length > 25 ? `\n...（另有 ${entries.length - 25} 筆較舊紀錄）` : '';
    if (confirm(`本機 Bilibili「已下載」紀錄（共 ${entries.length} 筆，顯示最近 25 筆）：\n\n${preview}${tail}\n\n按「確定」清空全部已下載紀錄，按「取消」保留。`)) {
      saveDownloadedMap({});
      updateUi();
      showToast('✓ 已清空所有本機「已下載」紀錄');
    }
  };

  const handleExportDownloaded = () => {
    const map = loadDownloadedMap();
    const count = Object.keys(map).length;
    if (!count) {
      showToast('目前沒有任何已下載紀錄可匯出', true);
      return;
    }
    const payload = {
      schema: 'bili-passive-helper-downloaded-v1',
      exportedAt: new Date().toISOString(),
      downloaded: map,
    };
    copyText(JSON.stringify(payload, null, 2));
    showToast(`✓ 已將 ${count} 筆 B 站已下載紀錄 JSON 複製到剪貼簿`);
  };

  const handleImportDownloaded = () => {
    const raw = prompt('請貼上先前匯出的已下載紀錄 JSON（會依較新時間戳自動合併）：');
    if (!raw || !raw.trim()) return;
    try {
      const parsed = JSON.parse(raw);
      const incoming = parsed?.downloaded && typeof parsed.downloaded === 'object' ? parsed.downloaded : parsed;
      if (!incoming || typeof incoming !== 'object') throw new Error('格式錯誤');
      const current = loadDownloadedMap();
      let merged = 0;
      for (const [k, rec] of Object.entries(incoming)) {
        if (!k || !rec || typeof rec !== 'object') continue;
        const inAt = Number(rec.at) || 0;
        const prevAt = Number(current[k]?.at) || 0;
        if (!current[k] || inAt >= prevAt) {
          current[k] = {
            at: inAt || Date.now(),
            kind: String(rec.kind || 'media'),
            count: Number(rec.count) || 1,
            id: String(rec.id || ''),
            author: String(rec.author || ''),
          };
          merged++;
        }
      }
      saveDownloadedMap(current);
      updateUi();
      showToast(`✓ 已成功匯入／合併 ${merged} 筆已下載紀錄`);
    } catch (e) {
      showToast(`匯入失敗：JSON 格式不正確（${e?.message || e}）`, true);
    }
  };

  const handleToggleAutoMarkVideo = () => {
    const next = !getAutoMarkVideoCopy();
    setAutoMarkVideoCopy(next);
    showToast(next ? '✓ 已開啟：複製影片網址時自動標記「已下載」' : '✓ 已關閉：複製影片網址時不自動標記（改由手動點按鈕）');
  };

  const handleToggleRightClick = () => {
    const next = !getUnlockRightClick();
    setUnlockRightClick(next);
    updateUi();
    showToast(
      next
        ? '🔓 已啟用解除圖片／影片右鍵限制（若需使用 B 站播放器自身右鍵選單，可點按鈕關閉）'
        : '🔒 已停用右鍵解鎖（已恢復 B 站播放器與頁面原生右鍵選單）'
    );
  };

  const handleDumpToClipboard = () => {
    const bundle = getCurrentMediaBundle();
    const { post, video, author, uid, title, idLabel, createdAt, cleanUrls, photos, liveVideos, linkedVideos, videoCoverPhoto, totalCached } = bundle;
    const dlRec = getDownloadedRecord(bundle);
    const comp = getCompositionInfo(bundle);

    const lines = [];
    lines.push('=== Bilibili 媒體偵測報告 ===');
    lines.push(`頁面網址: ${location.href}`);
    lines.push(`乾淨網址: ${cleanUrls.current}`);
    if (cleanUrls.isMultiP && cleanUrls.fullSeries !== cleanUrls.current) {
      lines.push(`全集網址: ${cleanUrls.fullSeries}`);
    }
    lines.push(`識別代碼: ${idLabel || '-'}`);
    if (title) lines.push(`標題內容: ${title}`);
    lines.push(`發布日期: ${createdAt ? `${fmtDateCompact(createdAt)} (${typeof createdAt === 'number' ? fmtTime(parseBiliDate(createdAt)) : createdAt})` : '(未知)'}`);
    lines.push(`作者帳號: ${author ? '@' + author : '(未知)'}${uid ? ` (UID: ${uid})` : ''}${post?.isRepost ? ` [轉發原博：@${post.mediaOwnerName}]` : ''}`);
    lines.push(`內容狀態: ${bundle.visibility.label || '未知'}`);
    lines.push(`已下載過: ${dlRec ? `是 (${dlRec.kind}×${dlRec.count} @ ${fmtTime(dlRec.at)})` : '否'}`);
    lines.push(`偵測組成: ${comp.text || '無'}`);
    lines.push(`快取總數: ${totalCached} 筆`);
    lines.push('');

    if (video) {
      lines.push('[影片／番劇資訊]');
      if (video.bvid) lines.push(`  BVID: ${video.bvid}${video.aid ? ` (av${video.aid})` : ''}`);
      if (video.epId || video.ssId) lines.push(`  番劇: ${video.epId ? `ep${video.epId}` : ''} ${video.ssId ? `ss${video.ssId}` : ''}`.trim());
      if (video.pages?.length) lines.push(`  分P數: 共 ${video.pages.length} P（目前第 ${bundle.pageId.p} P）`);
      if (video.playSummary) {
        const ps = video.playSummary;
        lines.push(`  網頁畫質: ${ps.currentDesc || '-'} / 最高 ${ps.maxDesc || '-'}${ps.isDash ? ' [DASH音影分軌]' : ''}`);
      }
      if (videoCoverPhoto) lines.push(`  無損封面: ${videoCoverPhoto.url}`);
      lines.push('');
    }

    if (linkedVideos.length) {
      lines.push(`[動態附帶／轉發影片 (${linkedVideos.length} 支)]`);
      linkedVideos.forEach((v, i) => {
        lines.push(`  V${i + 1}. ${v.title || v.bvid || v.cleanUrl}`);
        lines.push(`      乾淨網址: ${v.cleanUrl}`);
        if (v.coverUrl) lines.push(`      封面原圖: ${v.coverUrl}`);
      });
      lines.push('');
    }

    if (photos.length) {
      lines.push(`[無損原圖 (${photos.length} 張)]`);
      photos.forEach((ph, i) => {
        const tags = [];
        if (ph.isLive) tags.push('Live圖');
        if (ph.isLong) tags.push(`長圖 1:${ph.aspectRatio}`);
        if (ph.isGif) tags.push('GIF');
        const suffix = photos.length > 1 || (ph.slideIndex || 0) > 1 ? `_p${ph.slideIndex || i + 1}` : '';
        const fname = buildMediaFilename(author, idLabel || 'photo', suffix, ph.ext || 'jpg', createdAt);
        lines.push(`  I${i + 1}. [第${ph.slideIndex || i + 1}張] ${ph.width || '?'}x${ph.height || '?'}${tags.length ? ` (${tags.join('·')})` : ''} → ${fname}`);
        lines.push(`      無損原圖: ${ph.url}`);
      });
      lines.push('');
    }

    if (liveVideos.length) {
      lines.push(`[Live Photo 實況短片 (${liveVideos.length} 部)]`);
      liveVideos.forEach((lv, i) => {
        const idxTag = lv.slideIndex ? `_p${lv.slideIndex}` : liveVideos.length > 1 ? `_p${i + 1}` : '';
        const fname = buildMediaFilename(author, idLabel || 'live', `${idxTag}_live`, lv.ext || 'mp4', createdAt);
        lines.push(`  L${i + 1}. [第${lv.slideIndex || i + 1}張Live] (${lv.source}) → ${fname}`);
        lines.push(`      ${lv.url}`);
      });
      lines.push('');
    }

    copyText(lines.join('\n'));
    showToast(`✓ 已複製 B 站媒體格式報告（${photos.length} 張原圖 + ${liveVideos.length} 部 Live + ${linkedVideos.length + (video ? 1 : 0)} 支影片）`);
  };

  // ====== 頁面懸浮控制列（B 站粉 #fb7299 / 藍 #00aeec・可拖放記憶・100% Trusted Types 安全）======
  const ui = {
    root: null, panel: null, miniBtn: null, settingsBtn: null,
    privBadge: null, dlBadge: null, badge: null,
    info: null, hint: null, hintText: null,
    btnRow: null, urlBtn: null, fullSeriesBtn: null, authorUrlBtn: null, linkedVidBtn: null, markDlBtn: null, dumpBtn: null, apiBtn: null,
    mediaRow: null, openPhotosBtn: null, savePhotosBtn: null, saveLiveBtn: null, saveAllBtn: null, wideBtn: null, rcBtn: null,
    settingsDrawer: null, settingsOpen: false, layoutSig: '',
    toast: null, toastMsg: null, toastMeta: null, toastBarWrap: null, toastBarFill: null,
    toastActions: null, toastTimer: null, stickyToastOwnerKey: '',
    userCollapsed: false, miniWasDragged: false,
  };

  const makeEl = (tag, styles = {}, text = '') => {
    const el = document.createElement(tag);
    Object.assign(el.style, styles);
    if (text) el.textContent = text;
    return el;
  };

  const makeBtn = (label, bg, onClick) => {
    const btn = makeEl('button', {
      background: bg, color: '#fff', border: '1px solid rgba(255,255,255,0.18)',
      borderRadius: '6px', padding: '5px 8px', fontSize: '12px', fontWeight: '600',
      cursor: 'pointer', lineHeight: '1.2', whiteSpace: 'nowrap',
    }, label);
    btn.type = 'button';
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!IS_BG_VIEWER_TAB && ui.panel?.contains(btn)) cancelVideoAutoCollapseForCurrentVideo();
      onClick();
    });
    return btn;
  };

  const clampAndApplyPos = (left, top) => {
    if (!ui.root) return;
    const rect = ui.root.getBoundingClientRect();
    const w = rect.width || 310;
    const h = rect.height || 100;
    const clampedL = Math.min(Math.max(8, left), Math.max(8, window.innerWidth - w - 8));
    const clampedT = Math.min(Math.max(8, top), Math.max(8, window.innerHeight - h - 8));
    ui.root.style.left = `${Math.round(clampedL)}px`;
    ui.root.style.top = `${Math.round(clampedT)}px`;
    ui.root.style.right = 'auto';
    return { left: clampedL, top: clampedT };
  };

  const applySavedPos = () => {
    if (!ui.root) return;
    const saved = loadSavedPos();
    if (saved) clampAndApplyPos(saved.left, saved.top);
    else {
      ui.root.style.left = 'auto';
      ui.root.style.right = '16px';
      ui.root.style.top = '72px'; // 避開 B 站 64px 頂欄
    }
  };

  const resetPanelPos = () => {
    clearSavedPos();
    applySavedPos();
    showToast('✓ 已重置懸浮列位置至右上角');
  };

  const attachDrag = (handleEl, { isMini = false } = {}) => {
    handleEl.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      if (!isMini && e.target.closest('button')) return;
      const rect = ui.root.getBoundingClientRect();
      const startX = e.clientX;
      const startY = e.clientY;
      const origLeft = rect.left;
      const origTop = rect.top;
      let dragged = false;
      if (!isMini) handleEl.style.cursor = 'grabbing';
      const onMove = (ev) => {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        if (!dragged && Math.hypot(dx, dy) < 5) return;
        dragged = true;
        clampAndApplyPos(origLeft + dx, origTop + dy);
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        if (!isMini) handleEl.style.cursor = 'grab';
        if (dragged) {
          const finalRect = ui.root.getBoundingClientRect();
          savePos(finalRect.left, finalRect.top);
          if (isMini) {
            ui.miniWasDragged = true;
            setTimeout(() => { ui.miniWasDragged = false; }, 100);
          }
        }
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    });
  };

  const getPostOwnerKey = (bundle) => {
    if (!bundle) return location.pathname;
    return (
      bundle.video?.bvid ||
      (bundle.video?.epId ? `ep${bundle.video.epId}` : '') ||
      bundle.pageId?.bvid ||
      (bundle.pageId?.epId ? `ep${bundle.pageId.epId}` : '') ||
      bundle.post?.id ||
      bundle.pageId?.id ||
      bundle.lightbox?.postId ||
      bundle.lightbox?.pathKey ||
      bundle.feedVideo?.videoKey ||
      location.pathname
    );
  };

  const hideToast = () => {
    clearTimeout(ui.toastTimer);
    ui.toastTimer = null;
    ui.stickyToastOwnerKey = '';
    if (ui.toast) ui.toast.style.display = 'none';
    if (ui.toastMsg) { ui.toastMsg.textContent = ''; ui.toastMsg.removeAttribute('title'); }
    if (ui.toastMeta) { ui.toastMeta.textContent = ''; ui.toastMeta.style.display = 'none'; }
    if (ui.toastBarWrap) ui.toastBarWrap.style.display = 'none';
    if (ui.toastBarFill) ui.toastBarFill.style.width = '0%';
    if (ui.toastActions) {
      while (ui.toastActions.firstChild) ui.toastActions.removeChild(ui.toastActions.firstChild);
      ui.toastActions.style.display = 'none';
    }
  };

  const updateToastProgress = ({ meta = '', metaColor = '', progressPct = null, barColor = '' } = {}) => {
    if (ui.toastMeta) {
      if (meta) {
        ui.toastMeta.textContent = meta;
        ui.toastMeta.style.display = 'block';
        if (metaColor) ui.toastMeta.style.color = metaColor;
      } else {
        ui.toastMeta.textContent = '';
        ui.toastMeta.style.display = 'none';
      }
    }
    if (ui.toastBarWrap && ui.toastBarFill && typeof progressPct === 'number' && Number.isFinite(progressPct)) {
      const pct = Math.min(100, Math.max(0, Math.round(progressPct)));
      ui.toastBarWrap.style.display = 'block';
      ui.toastBarFill.style.width = `${pct}%`;
      if (barColor) ui.toastBarFill.style.background = barColor;
    }
  };

  const showToast = (msg, isWarn = false, duration = 4500, options = null) => {
    if (!ui.toast || !ui.toastMsg || !ui.toastActions) { console.log('[Bili Helper]', msg); return; }
    if (ui.panel && ui.panel.style.display === 'none') {
      ui.panel.style.display = 'flex';
      ui.miniBtn.style.display = 'none';
      applySavedPos();
    }
    clearTimeout(ui.toastTimer);
    ui.toastTimer = null;

    ui.toastMsg.textContent = msg;
    ui.toastMsg.style.color = isWarn ? '#ffd166' : '#7ef29d';
    if (options?.title) ui.toastMsg.title = String(options.title);
    else ui.toastMsg.removeAttribute('title');

    if (ui.toastMeta) {
      const metaText = typeof options?.meta === 'string' ? options.meta : '';
      ui.toastMeta.textContent = metaText;
      ui.toastMeta.style.display = metaText ? 'block' : 'none';
      ui.toastMeta.style.color = options?.metaColor || (isWarn ? '#fde68a' : '#9dd9ff');
    }

    if (ui.toastBarWrap && ui.toastBarFill) {
      if (typeof options?.progressPct === 'number' && Number.isFinite(options.progressPct)) {
        const pct = Math.min(100, Math.max(0, Math.round(options.progressPct)));
        ui.toastBarWrap.style.display = 'block';
        ui.toastBarFill.style.width = `${pct}%`;
        ui.toastBarFill.style.background = options?.barColor || (isWarn ? '#f59e0b' : '#00aeec');
      } else {
        ui.toastBarWrap.style.display = 'none';
        ui.toastBarFill.style.width = '0%';
      }
    }

    while (ui.toastActions.firstChild) ui.toastActions.removeChild(ui.toastActions.firstChild);
    const actions = Array.isArray(options?.actions) ? options.actions : [];
    const sticky = Boolean(options?.sticky || duration === 0);
    const allowClose = options?.allowClose !== false;

    if (actions.length || (sticky && allowClose)) {
      for (const act of actions) {
        if (!act || !act.label || typeof act.onClick !== 'function') continue;
        const btn = makeBtn(act.label, act.bg || '#3a3a46', () => act.onClick());
        Object.assign(btn.style, { padding: '3px 7px', fontSize: '11px' });
        if (act.title) btn.title = act.title;
        ui.toastActions.appendChild(btn);
      }
      if (allowClose) {
        const closeBtn = makeBtn('✕', 'rgba(255,255,255,0.12)', () => hideToast());
        Object.assign(closeBtn.style, { padding: '3px 6px', fontSize: '11px', color: '#ccc', marginLeft: 'auto' });
        closeBtn.title = '關閉此提示';
        ui.toastActions.appendChild(closeBtn);
      }
      ui.toastActions.style.display = 'flex';
    } else {
      ui.toastActions.style.display = 'none';
    }

    ui.toast.style.display = 'flex';
    if (sticky) {
      ui.stickyToastOwnerKey = String(options?.ownerKey || '');
    } else {
      ui.stickyToastOwnerKey = '';
      ui.toastTimer = setTimeout(() => { hideToast(); }, duration);
    }

    const savedPos = loadSavedPos();
    if (savedPos) clampAndApplyPos(savedPos.left, savedPos.top);
  };

  const syncSettingsBtnStyle = () => {
    if (!ui.settingsBtn) return;
    const open = Boolean(ui.settingsOpen);
    ui.settingsBtn.style.background = open ? 'rgba(251, 114, 153, 0.24)' : 'transparent';
    ui.settingsBtn.style.color = open ? '#ffb3c9' : '#ccc';
    ui.settingsBtn.style.border = open ? '1px solid rgba(251, 114, 153, 0.55)' : '1px solid transparent';
  };

  const setCollapsed = (collapsed, manual = false) => {
    if (manual) {
      ui.userCollapsed = collapsed;
      if (!collapsed) cancelVideoAutoCollapseForCurrentVideo();
    }
    if (collapsed && ui.settingsOpen) {
      ui.settingsOpen = false;
      if (ui.settingsDrawer) ui.settingsDrawer.style.display = 'none';
      syncSettingsBtnStyle();
    }
    if (!ui.panel || !ui.miniBtn) return;
    ui.panel.style.display = collapsed ? 'none' : 'flex';
    ui.miniBtn.style.display = collapsed ? 'inline-flex' : 'none';
    const p = loadSavedPos();
    if (p) clampAndApplyPos(p.left, p.top);
  };

  const mountUi = () => {
    if (!document.body || (ui.root && document.body.contains(ui.root))) return;

    const root = makeEl('div', {
      position: 'fixed', top: '72px', right: '16px', zIndex: '2147483647',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif', userSelect: 'none',
    });
    root.id = PANEL_ROOT_ID;
    root.addEventListener('click', (e) => e.stopPropagation());
    root.addEventListener('mousedown', (e) => e.stopPropagation());

    const miniBtn = makeBtn('Bili ⬇', 'rgba(24, 24, 30, 0.94)', () => {
      if (ui.miniWasDragged) return;
      setCollapsed(false, true);
    });
    Object.assign(miniBtn.style, {
      display: 'none',
      border: '1.5px solid #fb7299',
      color: '#ff9eb9',
      boxShadow: '0 4px 14px rgba(251, 114, 153, 0.34)',
    });
    miniBtn.title = '點擊展開 B 站下載列，按住可拖動位置';

    const panel = makeEl('div', {
      display: 'flex', flexDirection: 'column', gap: '6px',
      minWidth: '310px', maxWidth: '470px', padding: '8px 10px',
      background: 'rgba(20, 20, 26, 0.93)', backdropFilter: 'blur(8px)', color: '#f4f4f6',
      border: '1px solid rgba(251, 114, 153, 0.28)', borderRadius: '10px',
      boxShadow: '0 6px 20px rgba(0,0,0,0.45)', fontSize: '12px',
    });
    panel.addEventListener('click', (e) => {
      const t = e.target;
      if (t && t instanceof Element && (t.closest('button') || t === dlBadge)) {
        cancelVideoAutoCollapseForCurrentVideo();
      }
    }, true);

    const header = makeEl('div', {
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      gap: '6px', cursor: 'grab', paddingBottom: '2px',
    });
    header.title = '按住此標題列可拖動位置；雙擊重置回右上角';
    header.addEventListener('dblclick', (e) => {
      if (e.target.closest('button')) return;
      e.stopPropagation();
      resetPanelPos();
    });

    const titleWrap = makeEl('div', { display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' });
    const dragGrip = makeEl('span', { color: '#777', fontSize: '12px', letterSpacing: '-1px' }, '⋮⋮');
    const title = makeEl('span', { fontWeight: '700', letterSpacing: '0.2px', color: '#fb7299' }, 'B站下載');
    const privBadge = makeEl('span', {
      padding: '2px 5px', borderRadius: '4px', fontSize: '11px', fontWeight: '700',
      background: 'rgba(255,255,255,0.1)', color: '#bbb',
    }, '...');
    const dlBadge = makeEl('span', {
      display: 'none', padding: '2px 6px', borderRadius: '4px', fontSize: '11px', fontWeight: '700',
      background: 'rgba(34, 197, 94, 0.25)', color: '#86efac', border: '1px solid rgba(134, 239, 172, 0.45)',
      cursor: 'pointer',
    }, '✓ 已下載');
    dlBadge.addEventListener('click', (e) => {
      e.stopPropagation();
      cancelVideoAutoCollapseForCurrentVideo();
      if (confirm('要清除本篇的「✓ 已下載」標記嗎？')) handleClearCurrentDownloaded();
    });
    const badge = makeEl('span', {
      padding: '2px 6px', borderRadius: '4px', fontSize: '11px', fontWeight: '700',
      background: 'rgba(255,255,255,0.12)', color: '#ccc',
    }, '掃描中');
    titleWrap.append(dragGrip, title, privBadge, dlBadge, badge);

    const headerActions = makeEl('div', { display: 'flex', alignItems: 'center', gap: '2px', flexShrink: '0' });
    const settingsBtn = makeBtn('⚙️', 'transparent', () => toggleSettingsDrawer());
    Object.assign(settingsBtn.style, {
      padding: '1px 5px', border: '1px solid transparent', borderRadius: '5px', color: '#ccc',
    });
    settingsBtn.title = '面板設定（自訂按鈕顯示／位置・純影片頁自動收合秒數）';
    const hideBtn = makeBtn('—', 'transparent', () => setCollapsed(true, true));
    Object.assign(hideBtn.style, { padding: '1px 6px', border: 'none', color: '#aaa' });
    headerActions.append(settingsBtn, hideBtn);
    header.append(titleWrap, headerActions);

    const info = makeEl('div', {
      fontSize: '11px', color: '#c9c9d1', lineHeight: '1.35', wordBreak: 'break-all',
    }, '等待被動偵測 B 站媒體...');

    const hint = makeEl('div', {
      display: 'none', alignItems: 'center', gap: '6px',
      fontSize: '11px', lineHeight: '1.35', padding: '4px 6px', borderRadius: '5px',
      background: 'rgba(255,255,255,0.06)',
    });
    const hintText = makeEl('span', { flex: '1', wordBreak: 'break-word' });
    hint.appendChild(hintText);

    const btnRow = makeEl('div', { display: 'flex', gap: '5px', flexWrap: 'wrap' });
    const urlBtn = makeBtn('🔗 複製乾淨網址', '#00aeec', () => handleCopyCleanUrl(false));
    urlBtn.title = '移除所有追蹤參數，複製乾淨網址（影片頁適合直接貼給帶 Cookie 的 yt-dlp）';
    const fullSeriesBtn = makeBtn('📑 全集網址', '#0077b6', () => handleCopyCleanUrl(true));
    fullSeriesBtn.style.display = 'none';
    fullSeriesBtn.title = '複製不含 ?p= 參數的完整合集／全集 BV 網址';
    const authorUrlBtn = makeBtn('👤 作者空間', '#3a3a46', handleCopyAuthorSpaceUrl);
    authorUrlBtn.title = '複製作者空間乾淨網址（https://space.bilibili.com/...）';
    const linkedVidBtn = makeBtn('🎬 複製附帶影片', '#0095d9', handleCopyLinkedVideoUrl);
    linkedVidBtn.style.display = 'none';
    linkedVidBtn.title = '複製動態內嵌或轉發的投稿影片乾淨 BV/EP 網址';
    const markDlBtn = makeBtn('✓ 標記已下載', '#264032', handleMarkCurrentDownloaded);
    markDlBtn.title = '手動將此 BV / 番劇 / 動態記錄為「已下載」（方便追蹤已丟給 yt-dlp 的項目）';
    const dumpBtn = makeBtn('📋 格式', '#3a3a46', handleDumpToClipboard);
    dumpBtn.title = '複製本頁完整媒體與格式報告（含乾淨網址、封面、所有無損原圖與 Live 清單）';
    const apiBtn = makeBtn('⚠️ 查API', '#8a4b08', handleManualApiLookup);
    apiBtn.title = '手動單次補查 B 站官方 API（內建 5 秒冷卻、單篇去重與風控自動熔斷）';
    btnRow.append(urlBtn, fullSeriesBtn, authorUrlBtn, linkedVidBtn, markDlBtn, dumpBtn, apiBtn);

    const mediaRow = makeEl('div', {
      display: 'none', gap: '5px', flexWrap: 'wrap',
      paddingTop: '4px', borderTop: '1px solid rgba(255,255,255,0.1)',
    });
    const openPhotosBtn = makeBtn('🖼️ 背景開原圖', '#0077b6', handleOpenPhotosOrCover);
    openPhotosBtn.title = '於同源背景分頁開啟無損原圖（自動附帶 Referer 繞防盜鏈，支援 1:1 縮放與 Ctrl+S）';
    const savePhotosBtn = makeBtn('💾 另存全部照片', '#2b593f', handleDownloadPhotosOrCover);
    savePhotosBtn.title = '直接批次另存無損原圖（已自動剝除 @ 壓縮後綴、多節點備援、檔名含發文日期）';
    const saveLiveBtn = makeBtn('🎞️ 另存 Live', '#6d28d9', handleDownloadAllLiveVideos);
    saveLiveBtn.title = '批次另存所有 Live Photo 實況短片（保留簽名與 Referer、自動偵測 .mov/.mp4）';
    const saveAllBtn = makeBtn('📦 全部另存', '#0e7490', handleDownloadEverything);
    saveAllBtn.title = '一次依序另存本篇所有無損原圖與 Live 實況短片';
    const wideBtn = makeBtn('🖥️ 自動寬屏:關', '#3a3a46', () => handleToggleAutoWidescreen());
    wideBtn.style.display = 'none';
    wideBtn.title = '目前關閉｜點擊開啟影片／番劇頁狀態感知自動寬屏（會先偵測寬屏狀態，避免重複切換縮回小窗）';
    const rcBtn = makeBtn('🔓 右鍵解鎖:開', '#1f6f4a', () => handleToggleRightClick());
    rcBtn.style.display = 'none';
    rcBtn.title = '目前開啟｜解除圖片／影片右鍵限制（注意：會覆蓋 B 站播放器窗格自身右鍵選單；點此可關閉恢復原生右鍵）';
    mediaRow.append(openPhotosBtn, savePhotosBtn, saveLiveBtn, saveAllBtn, wideBtn, rcBtn);

    const settingsDrawer = makeEl('div', {
      display: 'none', flexDirection: 'column', gap: '8px',
      maxHeight: '280px', overflowY: 'auto',
      padding: '8px', borderRadius: '8px',
      background: 'rgba(12, 12, 18, 0.92)',
      border: '1px solid rgba(251, 114, 153, 0.3)',
      fontSize: '11px',
    });

    const toast = makeEl('div', {
      display: 'none', flexDirection: 'column', gap: '5px',
      fontSize: '11px', lineHeight: '1.35',
      paddingTop: '5px', borderTop: '1px solid rgba(255,255,255,0.12)',
    });
    const toastMsg = makeEl('div', { wordBreak: 'break-word' });
    const toastMeta = makeEl('div', {
      display: 'none', fontSize: '10.5px', color: '#9dd9ff',
      fontVariantNumeric: 'tabular-nums', wordBreak: 'break-word',
    });
    const toastBarWrap = makeEl('div', {
      display: 'none', width: '100%', height: '3px', borderRadius: '2px',
      background: 'rgba(255,255,255,0.12)', overflow: 'hidden',
    });
    const toastBarFill = makeEl('div', {
      height: '100%', width: '0%', background: '#00aeec', transition: 'width 0.12s linear',
    });
    toastBarWrap.appendChild(toastBarFill);
    const toastActions = makeEl('div', { display: 'none', gap: '5px', flexWrap: 'wrap', alignItems: 'center' });
    toast.append(toastMsg, toastMeta, toastBarWrap, toastActions);

    panel.append(header, info, hint, btnRow, mediaRow, settingsDrawer, toast);
    root.append(miniBtn, panel);
    document.body.appendChild(root);

    Object.assign(ui, {
      root, panel, miniBtn, settingsBtn, privBadge, dlBadge, badge, info, hint, hintText,
      btnRow, urlBtn, fullSeriesBtn, authorUrlBtn, linkedVidBtn, markDlBtn, dumpBtn, apiBtn,
      mediaRow, openPhotosBtn, savePhotosBtn, saveLiveBtn, saveAllBtn, wideBtn, rcBtn,
      settingsDrawer, toast, toastMsg, toastMeta, toastBarWrap, toastBarFill, toastActions,
    });
    ui.settingsOpen = false;
    ui.layoutSig = '';
    reloadButtonLayoutFromStore();
    syncSettingsBtnStyle();

    attachDrag(header, { isMini: false });
    attachDrag(miniBtn, { isMini: true });
    applySavedPos();
    updateUi();
  };

  /**
   * 依使用者儲存的跨排順序與隱藏設定，重新掛載與控制 13 顆動作按鈕及兩排容器顯示與分隔線。
   */
  const applyButtonLayoutAndVisibility = (eligible) => {
    if (!ui.btnRow || !ui.mediaRow) return;
    const layout = getActiveButtonLayout();
    const hiddenSet = new Set(layout.hidden || []);
    const sig = `${layout.rows[0].join(',')}|${layout.rows[1].join(',')}`;

    if (ui.layoutSig !== sig) {
      const rowEls = [ui.btnRow, ui.mediaRow];
      layout.rows.forEach((rowIds, rowIdx) => {
        const container = rowEls[rowIdx];
        for (const id of rowIds) {
          const def = BUTTON_DEF_MAP.get(id);
          const btnEl = def ? ui[def.uiKey] : null;
          if (btnEl) container.appendChild(btnEl);
        }
      });
      ui.layoutSig = sig;
    }

    let row0Visible = 0;
    let row1Visible = 0;
    layout.rows.forEach((rowIds, rowIdx) => {
      for (const id of rowIds) {
        const def = BUTTON_DEF_MAP.get(id);
        const btnEl = def ? ui[def.uiKey] : null;
        if (!btnEl) continue;
        const show = Boolean(eligible[id]) && !hiddenSet.has(id);
        btnEl.style.display = show ? 'inline-block' : 'none';
        if (show) {
          if (rowIdx === 0) row0Visible++;
          else row1Visible++;
        }
      }
    });

    ui.btnRow.style.display = row0Visible > 0 ? 'flex' : 'none';
    ui.mediaRow.style.display = row1Visible > 0 ? 'flex' : 'none';
    const showDivider = row0Visible > 0 && row1Visible > 0;
    ui.mediaRow.style.borderTop = showDivider ? '1px solid rgba(255,255,255,0.1)' : 'none';
    ui.mediaRow.style.paddingTop = showDivider ? '4px' : '0px';
  };

  const applyVideoAutoCollapseSetting = (rawMs) => {
    const nextMs = setVideoAutoCollapseMs(rawMs);
    if (nextMs === 0) {
      videoAutoCollapseState.key = '';
      videoAutoCollapseState.playedMs = 0;
      videoAutoCollapseState.collapsedKey = '';
      videoAutoCollapseState.cancelledKey = '';
      stopVideoAutoCollapseTimer();
      showToast('✓ 已停用純影片頁自動收合');
    } else {
      cancelVideoAutoCollapseForCurrentVideo();
      showToast(`✓ 已設定純影片頁播放 ${nextMs / 1000} 秒後自動收合（下支影片或重整生效）`);
    }
    if (ui.settingsOpen) renderSettingsDrawer();
  };

  const moveLayoutButton = (id, fromRow, delta) => {
    const cur = getActiveButtonLayout();
    const rows = [cur.rows[0].slice(), cur.rows[1].slice()];
    const idx = rows[fromRow].indexOf(id);
    if (idx < 0) return;
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= rows[fromRow].length) return;
    const [item] = rows[fromRow].splice(idx, 1);
    rows[fromRow].splice(targetIdx, 0, item);
    saveButtonLayout({ v: 1, rows, hidden: cur.hidden.slice() });
    updateUi();
    if (ui.settingsOpen) renderSettingsDrawer();
  };

  const moveLayoutButtonAcrossRows = (id, fromRow) => {
    const cur = getActiveButtonLayout();
    const rows = [cur.rows[0].slice(), cur.rows[1].slice()];
    const idx = rows[fromRow].indexOf(id);
    if (idx < 0) return;
    const [item] = rows[fromRow].splice(idx, 1);
    rows[1 - fromRow].push(item);
    saveButtonLayout({ v: 1, rows, hidden: cur.hidden.slice() });
    updateUi();
    if (ui.settingsOpen) renderSettingsDrawer();
  };

  const toggleLayoutButtonVisible = (id, show) => {
    const cur = getActiveButtonLayout();
    const hiddenSet = new Set(cur.hidden);
    if (show) hiddenSet.delete(id);
    else hiddenSet.add(id);
    saveButtonLayout({ v: 1, rows: [cur.rows[0].slice(), cur.rows[1].slice()], hidden: [...hiddenSet] });
    updateUi();
    if (ui.settingsOpen) renderSettingsDrawer();
  };

  const handleResetButtonLayoutOnly = () => {
    resetButtonLayout();
    updateUi();
    if (ui.settingsOpen) renderSettingsDrawer();
    showToast('✓ 已還原按鈕預設顯示與位置（自動收合秒數維持不變）');
  };

  const resetAllPanelSettings = () => {
    resetButtonLayout();
    setVideoAutoCollapseMs(DEFAULT_VIDEO_AUTO_COLLAPSE_MS);
    videoAutoCollapseState.playedMs = 0;
    videoAutoCollapseState.collapsedKey = '';
    cancelVideoAutoCollapseForCurrentVideo();
    updateUi();
    if (ui.settingsOpen) renderSettingsDrawer();
    showToast('✓ 已還原全部面板設定（預設按鈕配置＋自動收合 8 秒）');
  };

  const setSettingsOpen = (open) => {
    ui.settingsOpen = Boolean(open);
    if (!ui.settingsDrawer) return;
    if (ui.settingsOpen) {
      cancelVideoAutoCollapseForCurrentVideo();
      renderSettingsDrawer();
      ui.settingsDrawer.style.display = 'flex';
    } else {
      ui.settingsDrawer.style.display = 'none';
    }
    syncSettingsBtnStyle();
    const savedPos = loadSavedPos();
    if (savedPos) clampAndApplyPos(savedPos.left, savedPos.top);
  };

  const toggleSettingsDrawer = () => {
    setSettingsOpen(!ui.settingsOpen);
  };

  const handleOpenPanelSettings = () => {
    if (!ui.root || !document.body?.contains(ui.root)) mountUi();
    if (ui.userCollapsed || ui.panel?.style.display === 'none') setCollapsed(false, true);
    setSettingsOpen(true);
  };

  const handleResetAllPanelSettingsWithConfirm = () => {
    if (!confirm('確定要還原全部面板設定（按鈕顯示／跨排位置＋純影片頁自動收合 8 秒）嗎？')) return;
    resetAllPanelSettings();
  };

  const renderAutoCollapseSettingsSection = (curMs) => {
    const sec = makeEl('div', { display: 'flex', flexDirection: 'column', gap: '5px' });
    sec.appendChild(makeEl('div', { fontWeight: '700', color: '#9dd9ff' }, '⏱️ 純影片頁自動收合（/video/... 播放時）'));

    const presetRow = makeEl('div', { display: 'flex', gap: '4px', flexWrap: 'wrap' });
    const presets = [
      { label: '停用(0s)', ms: 0 },
      { label: '3s', ms: 3000 },
      { label: '5s', ms: 5000 },
      { label: '8s(預設)', ms: 8000 },
      { label: '15s', ms: 15000 },
      { label: '30s', ms: 30000 },
    ];
    for (const p of presets) {
      const active = curMs === p.ms;
      const chip = makeBtn(p.label, active ? '#0e7490' : '#2a2a35', () => applyVideoAutoCollapseSetting(p.ms));
      Object.assign(chip.style, {
        padding: '3px 6px',
        fontSize: '11px',
        border: active ? '1px solid #7dd3fc' : '1px solid rgba(255,255,255,0.16)',
      });
      presetRow.appendChild(chip);
    }
    sec.appendChild(presetRow);

    const customRow = makeEl('div', { display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' });
    customRow.appendChild(makeEl('span', { color: '#ccc' }, '自訂：'));
    const numInput = document.createElement('input');
    numInput.type = 'number';
    numInput.min = '0';
    numInput.max = String(MAX_VIDEO_AUTO_COLLAPSE_SEC);
    numInput.step = '1';
    numInput.value = String(Math.round(curMs / 1000));
    Object.assign(numInput.style, {
      width: '62px', padding: '2px 5px', borderRadius: '5px',
      border: '1px solid rgba(255,255,255,0.22)', background: 'rgba(255,255,255,0.08)',
      color: '#fff', fontSize: '11px', userSelect: 'text',
    });
    const submitCustomSec = () => {
      const rawText = String(numInput.value ?? '').trim();
      if (!rawText) {
        showToast(`請輸入 0～${MAX_VIDEO_AUTO_COLLAPSE_SEC} 的有效秒數（0 = 停用）`, true);
        return;
      }
      const secNum = Number(rawText);
      if (!Number.isFinite(secNum)) {
        showToast(`請輸入 0～${MAX_VIDEO_AUTO_COLLAPSE_SEC} 的有效秒數（0 = 停用）`, true);
        return;
      }
      applyVideoAutoCollapseSetting(secNum <= 0 ? 0 : secNum * 1000);
    };
    for (const evtName of ['keydown', 'keyup', 'keypress']) {
      numInput.addEventListener(evtName, (e) => {
        e.stopPropagation();
        if (evtName === 'keydown' && e.key === 'Enter') {
          e.preventDefault();
          submitCustomSec();
        }
      });
    }
    numInput.addEventListener('click', (e) => e.stopPropagation());
    numInput.addEventListener('mousedown', (e) => e.stopPropagation());
    const applyBtn = makeBtn('套用', '#0077b6', submitCustomSec);
    Object.assign(applyBtn.style, { padding: '2px 8px', fontSize: '11px' });
    customRow.append(numInput, makeEl('span', { color: '#ccc' }, '秒'), applyBtn);
    sec.appendChild(customRow);
    return sec;
  };

  const renderLayoutSettingsSection = () => {
    const layout = getActiveButtonLayout();
    const hiddenSet = new Set(layout.hidden || []);
    const sec = makeEl('div', {
      display: 'flex', flexDirection: 'column', gap: '6px',
      paddingTop: '6px', borderTop: '1px solid rgba(255,255,255,0.12)',
    });

    const head = makeEl('div', { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' });
    head.appendChild(makeEl('div', { fontWeight: '700', color: '#ffb3c9' }, '🎛️ 按鈕顯示與位置（可跨排）'));
    const resetBtn = makeBtn('↺ 還原按鈕預設', '#3a3a46', handleResetButtonLayoutOnly);
    Object.assign(resetBtn.style, { padding: '2px 6px', fontSize: '10.5px' });
    resetBtn.title = '僅還原按鈕預設順序與顯示狀態，不動自動收合秒數';
    head.appendChild(resetBtn);
    sec.appendChild(head);

    const rowTitles = ['第一排', '第二排'];
    const moveActionStyle = { padding: '1px 5px', fontSize: '10.5px', lineHeight: '1.2' };

    layout.rows.forEach((ids, rowIdx) => {
      const group = makeEl('div', { display: 'flex', flexDirection: 'column', gap: '3px' });
      group.appendChild(makeEl('div', { color: '#9ca3af', fontWeight: '600', fontSize: '10.5px' }, rowTitles[rowIdx]));
      if (!ids.length) {
        group.appendChild(makeEl('div', { color: '#6b7280', fontStyle: 'italic', paddingLeft: '4px' }, '(本排目前無按鈕)'));
      } else {
        ids.forEach((id, idx) => {
          const def = BUTTON_DEF_MAP.get(id);
          if (!def) return;
          const hidden = hiddenSet.has(id);
          const item = makeEl('div', {
            display: 'flex', alignItems: 'center', gap: '4px',
            padding: '2px 4px', borderRadius: '4px',
            background: 'rgba(255,255,255,0.04)',
          });

          const cb = document.createElement('input');
          cb.type = 'checkbox';
          cb.checked = !hidden;
          cb.style.cursor = 'pointer';
          cb.addEventListener('click', (e) => e.stopPropagation());
          cb.addEventListener('change', () => toggleLayoutButtonVisible(id, Boolean(cb.checked)));

          const labelEl = makeEl('span', {
            flex: '1', minWidth: '0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            color: hidden ? '#777' : '#f4f4f6', opacity: hidden ? '0.6' : '1',
          }, def.label);
          const tagEl = makeEl('span', {
            padding: '1px 4px', borderRadius: '3px', fontSize: '10px',
            background: 'rgba(255,255,255,0.08)', color: '#9ca3af', whiteSpace: 'nowrap',
          }, def.contextTag);

          const upBtn = makeBtn('↑', '#2f2f3b', () => moveLayoutButton(id, rowIdx, -1));
          Object.assign(upBtn.style, moveActionStyle);
          upBtn.disabled = idx === 0;
          if (upBtn.disabled) upBtn.style.opacity = '0.35';

          const downBtn = makeBtn('↓', '#2f2f3b', () => moveLayoutButton(id, rowIdx, 1));
          Object.assign(downBtn.style, moveActionStyle);
          downBtn.disabled = idx === ids.length - 1;
          if (downBtn.disabled) downBtn.style.opacity = '0.35';

          const crossBtn = makeBtn(rowIdx === 0 ? '↓二排' : '↑一排', '#3a3a46', () => moveLayoutButtonAcrossRows(id, rowIdx));
          Object.assign(crossBtn.style, moveActionStyle);

          item.append(cb, labelEl, tagEl, upBtn, downBtn, crossBtn);
          group.appendChild(item);
        });
      }
      sec.appendChild(group);
    });
    return sec;
  };

  const renderSettingsDrawer = () => {
    const drawer = ui.settingsDrawer;
    if (!drawer) return;
    const prevScroll = drawer.scrollTop || 0;
    while (drawer.firstChild) drawer.removeChild(drawer.firstChild);

    drawer.appendChild(renderAutoCollapseSettingsSection(getVideoAutoCollapseMs()));
    drawer.appendChild(renderLayoutSettingsSection());

    const footer = makeEl('div', {
      display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px',
      paddingTop: '6px', borderTop: '1px solid rgba(255,255,255,0.12)',
    });
    const resetAllBtn = makeBtn('↺ 還原全部預設', '#5a2431', () => {
      resetAllPanelSettings();
    });
    Object.assign(resetAllBtn.style, { padding: '3px 8px', fontSize: '11px' });
    const doneBtn = makeBtn('✓ 完成', '#1f6f4a', () => setSettingsOpen(false));
    Object.assign(doneBtn.style, { padding: '3px 10px', fontSize: '11px' });
    footer.append(resetAllBtn, doneBtn);
    drawer.appendChild(footer);
    drawer.scrollTop = prevScroll;
  };

  const updateMediaRow = (bundle) => {
    const { pageId, photos, liveVideos, videoCoverPhoto, isLightbox, post } = bundle;
    const isVideoPage = pageId?.kind === 'video' || pageId?.kind === 'bangumi';
    const pCount = photos.length;
    const lCount = liveVideos.length;
    const hasCoverOnly = !pCount && !lCount && Boolean(videoCoverPhoto);
    const hasMediaContext = pCount > 0 || lCount > 0 || hasCoverOnly || isVideoPage;

    const eligible = {
      wide: Boolean(isVideoPage),
      rc: Boolean(hasMediaContext),
      openPhotos: Boolean(hasCoverOnly || pCount > 0),
      savePhotos: Boolean(hasCoverOnly || pCount > 0),
      saveLive: Boolean(!hasCoverOnly && lCount > 0),
      saveAll: Boolean(!hasCoverOnly && pCount > 0 && lCount > 0),
    };

    if (eligible.wide && ui.wideBtn) {
      const autoWideOn = getAutoWidescreen();
      ui.wideBtn.textContent = autoWideOn ? '🖥️ 自動寬屏:開' : '🖥️ 自動寬屏:關';
      ui.wideBtn.style.background = autoWideOn ? '#1f6f4a' : '#3a3a46';
      ui.wideBtn.style.border = autoWideOn ? '1px solid #86efac' : '1px solid rgba(255,255,255,0.18)';
      ui.wideBtn.style.boxShadow = autoWideOn ? '0 0 8px rgba(34, 197, 94, 0.35)' : 'none';
      ui.wideBtn.title = autoWideOn
        ? '目前開啟｜點擊關閉影片／番劇頁自動寬屏模式'
        : '目前關閉｜點擊開啟影片／番劇頁狀態感知自動寬屏（會先偵測寬屏狀態，避免重複切換縮回小窗）';
    }

    if (eligible.rc && ui.rcBtn) {
      const rcOn = getUnlockRightClick();
      ui.rcBtn.textContent = rcOn ? '🔓 右鍵解鎖:開' : '🔒 右鍵解鎖:關';
      ui.rcBtn.style.background = rcOn ? '#1f6f4a' : '#3a3a46';
      ui.rcBtn.style.border = rcOn ? '1px solid #86efac' : '1px solid rgba(255,255,255,0.18)';
      ui.rcBtn.style.boxShadow = rcOn ? '0 0 8px rgba(34, 197, 94, 0.35)' : 'none';
      ui.rcBtn.title = rcOn
        ? '目前開啟｜解除圖片／影片右鍵限制（注意：會覆蓋 B 站播放器窗格自身右鍵選單；點此可關閉恢復原生右鍵）'
        : '目前關閉（已恢復 B 站播放器與頁面原生右鍵選單）｜點擊啟用解除圖片／影片右鍵限制';
    }

    if (!hasMediaContext) return eligible;

    if (hasCoverOnly) {
      ui.openPhotosBtn.textContent = '🖼️ 背景開封面';
      ui.openPhotosBtn.style.background = '#0077b6';
      ui.savePhotosBtn.disabled = downloadBusy;
      ui.savePhotosBtn.style.opacity = downloadBusy ? '0.7' : '1';
      ui.savePhotosBtn.style.cursor = downloadBusy ? 'wait' : 'pointer';
      ui.savePhotosBtn.textContent = downloadBusy ? '⏳ 另存中...' : '💾 另存封面原圖';
      ui.savePhotosBtn.style.background = '#2b593f';
      ui.savePhotosBtn.style.border = '1px solid rgba(255,255,255,0.18)';
      ui.savePhotosBtn.style.boxShadow = 'none';
      return eligible;
    }

    const recommendBatchSave = pCount >= PHOTO_RECOMMEND_THRESHOLD;
    const singleLightboxLabel = isLightbox && !post && pCount === 1;

    if (pCount > 0) {
      ui.openPhotosBtn.textContent = singleLightboxLabel ? '🖼️ 背景開此原圖' : `🖼️ 背景開原圖 (${pCount}張)`;
      ui.openPhotosBtn.style.background = recommendBatchSave ? '#3a3a46' : '#0077b6';

      if (downloadBusy) {
        ui.savePhotosBtn.textContent = '⏳ 另存中...';
        ui.savePhotosBtn.disabled = true;
        ui.savePhotosBtn.style.opacity = '0.7';
        ui.savePhotosBtn.style.cursor = 'wait';
      } else {
        ui.savePhotosBtn.disabled = false;
        ui.savePhotosBtn.style.opacity = '1';
        ui.savePhotosBtn.style.cursor = 'pointer';
        if (recommendBatchSave) {
          ui.savePhotosBtn.textContent = `⭐ 另存全部照片 (${pCount}張)`;
          ui.savePhotosBtn.style.background = '#16a34a';
          ui.savePhotosBtn.style.border = '1px solid #86efac';
          ui.savePhotosBtn.style.boxShadow = '0 0 8px rgba(22, 163, 74, 0.55)';
        } else {
          ui.savePhotosBtn.textContent = singleLightboxLabel ? '💾 另存此原圖' : `💾 另存全部照片 (${pCount}張)`;
          ui.savePhotosBtn.style.background = '#2b593f';
          ui.savePhotosBtn.style.border = '1px solid rgba(255,255,255,0.18)';
          ui.savePhotosBtn.style.boxShadow = 'none';
        }
      }
    }

    if (lCount > 0) {
      ui.saveLiveBtn.textContent = downloadBusy ? '⏳ 下載中...' : `🎞️ 另存 Live (${lCount}部)`;
      ui.saveLiveBtn.disabled = downloadBusy;
      ui.saveLiveBtn.style.opacity = downloadBusy ? '0.7' : '1';
    }

    if (pCount > 0 && lCount > 0) {
      ui.saveAllBtn.textContent = downloadBusy ? '⏳ 處理中...' : `📦 全部另存 (${pCount + lCount})`;
      ui.saveAllBtn.disabled = downloadBusy;
      ui.saveAllBtn.style.opacity = downloadBusy ? '0.7' : '1';
    }

    return eligible;
  };

  let lastFeedActive = false;
  let lastFeedSig = '';

  const updateUi = () => {
    if (!ui.root || !document.body?.contains(ui.root)) {
      mountUi();
      if (!ui.root) return;
    }

    const bundle = getCurrentMediaBundle();
    const ownerKey = getPostOwnerKey(bundle);
    if (ui.stickyToastOwnerKey && ownerKey !== ui.stickyToastOwnerKey) hideToast();

    const { pageId, post, video, lightbox, isLightbox, isModalLightbox, feedVideo, isFeedVideo, author, uid, title, idLabel, createdAt, cleanUrls, photos, liveVideos, linkedVideos, videoCoverPhoto, isChargingOnly, visibility } = bundle;
    const isDetailPage = pageId.kind !== 'other';
    const isVideoPage = pageId.kind === 'video' || pageId.kind === 'bangumi';
    const isFeedActive = Boolean(isLightbox || isFeedVideo);
    const hasVideoTarget = isVideoPage || Boolean(isFeedVideo && video);

    // 燈箱／動態流影音卡片自動彈出前景，離開媒體卡片後自動收合回 Bili ⬇ 藥丸
    const curPureVidKey = getPureVideoAutoCollapseKey();
    const isAutoCollapsed = Boolean(curPureVidKey && videoAutoCollapseState.collapsedKey === curPureVidKey);
    if (isModalLightbox && !lastFeedActive) {
      ui.userCollapsed = false;
      setCollapsed(false, false);
    } else if (isFeedActive && !lastFeedActive && !ui.userCollapsed) {
      setCollapsed(false, false);
    } else if (!isFeedActive && lastFeedActive && !isDetailPage && !ui.userCollapsed) {
      setCollapsed(true, false);
    } else if (!ui.userCollapsed && !isAutoCollapsed) {
      setCollapsed(!(isDetailPage || isFeedActive), false);
    }
    lastFeedActive = isFeedActive;
    lastFeedSig = isLightbox
      ? `lb:${lightbox?.origUrl || ''}`
      : isFeedVideo
      ? `fv:${feedVideo?.videoKey || ''}:${feedVideo?.postId || ''}`
      : '';

    // 已下載徽章
    const dlRec = getDownloadedRecord(bundle);
    if (dlRec) {
      ui.dlBadge.style.display = 'inline-block';
      ui.dlBadge.textContent = '✓ 已下載';
      ui.dlBadge.title = `已於 ${fmtTime(dlRec.at)} 記錄（${dlRec.kind} ×${dlRec.count}）｜點擊可清除本篇已下載標記`;
    } else {
      ui.dlBadge.style.display = 'none';
    }

    // 手動查 API 按鈕狀態
    const apiTarget = getManualApiTarget(bundle);
    const alreadyQueried = Boolean(apiTarget && apiState.queriedIds.has(apiTarget.key));
    const hasFullData = Boolean((post && post.detailRank >= 2) || (video && video.title && video.coverUrl));
    if (apiState.blocked) {
      ui.apiBtn.textContent = '⛔ 已熔斷';
      ui.apiBtn.disabled = true;
      ui.apiBtn.style.background = '#5a1e1e';
      ui.apiBtn.style.opacity = '0.6';
      ui.apiBtn.style.cursor = 'not-allowed';
    } else if (apiState.busy) {
      ui.apiBtn.textContent = '⏳ 查詢中';
      ui.apiBtn.disabled = true;
      ui.apiBtn.style.background = '#8a4b08';
      ui.apiBtn.style.opacity = '0.8';
      ui.apiBtn.style.cursor = 'wait';
    } else if (alreadyQueried || hasFullData) {
      ui.apiBtn.textContent = '✓ 已就緒';
      ui.apiBtn.disabled = false;
      ui.apiBtn.style.background = '#2b593f';
      ui.apiBtn.style.opacity = '0.85';
      ui.apiBtn.style.cursor = 'pointer';
    } else {
      ui.apiBtn.textContent = isLightbox && apiTarget ? '⚠️ 查原博' : '⚠️ 查API';
      ui.apiBtn.disabled = false;
      ui.apiBtn.style.background = '#8a4b08';
      ui.apiBtn.style.opacity = apiTarget ? '1' : '0.45';
      ui.apiBtn.style.cursor = 'pointer';
    }

    // 帳號與類型標籤
    const shortAuthor = author ? ` @${author.length > 14 ? author.slice(0, 14) + '…' : author}` : '';
    ui.privBadge.title = `${author ? 'UP主：@' + author : ''}${uid ? ` (UID:${uid})` : ''}${post?.isRepost ? `｜轉發自 @${post.mediaOwnerName}` : ''}`;

    if (isChargingOnly) {
      ui.privBadge.textContent = `⚡ 充電專屬${shortAuthor}`;
      ui.privBadge.style.background = 'rgba(251, 114, 153, 0.28)';
      ui.privBadge.style.color = '#ffb3c9';
    } else if (visibility.type === 'blocked') {
      ui.privBadge.textContent = `🔒 受限${shortAuthor}`;
      ui.privBadge.style.background = 'rgba(235, 87, 87, 0.22)';
      ui.privBadge.style.color = '#ff9c9c';
    } else if (hasVideoTarget) {
      ui.privBadge.textContent = isFeedVideo
        ? `${video?.kind === 'bangumi' ? '📺 動態番劇' : '🎬 動態影片'}${shortAuthor}`
        : `${pageId.kind === 'bangumi' ? '📺 番劇' : '🎬 影片'}${shortAuthor}`;
      ui.privBadge.style.background = 'rgba(0, 174, 236, 0.22)';
      ui.privBadge.style.color = '#7dd3fc';
    } else if (isLightbox && !post) {
      ui.privBadge.textContent = `🖼️ 燈箱${shortAuthor}`;
      ui.privBadge.style.background = 'rgba(56, 189, 248, 0.22)';
      ui.privBadge.style.color = '#7dd3fc';
    } else if (visibility.type === 'public') {
      ui.privBadge.textContent = `🌐 公開${shortAuthor}`;
      ui.privBadge.style.background = 'rgba(46, 204, 113, 0.2)';
      ui.privBadge.style.color = '#7ef29d';
    } else {
      ui.privBadge.textContent = `—${shortAuthor}`;
      ui.privBadge.style.background = 'rgba(255,255,255,0.1)';
      ui.privBadge.style.color = '#aaa';
    }

    // 乾淨網址與多P按鈕
    const row0Eligible = {
      url: true,
      fullSeries: Boolean(hasVideoTarget && isVideoPage && cleanUrls.p > 1),
      authorUrl: true,
      linkedVid: Boolean(!hasVideoTarget && linkedVideos.length > 0),
      markDl: true,
      dump: true,
      api: true,
    };

    if (hasVideoTarget) {
      ui.urlBtn.textContent = isVideoPage && cleanUrls.p > 1 ? `🔗 複製網址 (P${cleanUrls.p})` : '🔗 複製乾淨網址';
      ui.urlBtn.style.background = '#00aeec';
    } else {
      ui.urlBtn.textContent = '🔗 複製網址';
      ui.urlBtn.style.background = '#3a3a46';
    }

    // 作者空間乾淨網址按鈕
    const authorSpace = getAuthorSpaceInfo(bundle);
    ui.authorUrlBtn.style.opacity = authorSpace.url ? '1' : '0.45';
    ui.authorUrlBtn.title = authorSpace.url
      ? `複製作者空間乾淨網址${authorSpace.author ? ` (@${authorSpace.author})` : ''}：${authorSpace.url}`
      : '本頁尚未偵測到作者空間 UID';

    // 動態附帶影片按鈕
    if (row0Eligible.linkedVid) {
      ui.linkedVidBtn.textContent = linkedVideos.length > 1 ? `🎬 複製附帶影片 (${linkedVideos.length})` : '🎬 複製附帶影片';
    }

    // 標記已下載按鈕（複製影片網址後高亮提示）
    const justCopied = Boolean(lastCopiedVideoKey && lastCopiedVideoKey === ownerKey && !dlRec);
    ui.markDlBtn.textContent = dlRec ? '✓ 已標記' : '✓ 標記已下載';
    ui.markDlBtn.style.opacity = getBundleDownloadKeys(bundle).length ? '1' : '0.4';
    ui.markDlBtn.style.background = justCopied ? '#16a34a' : dlRec ? '#1f4d35' : '#264032';
    ui.markDlBtn.style.border = justCopied ? '1px solid #86efac' : '1px solid rgba(255,255,255,0.18)';
    ui.markDlBtn.style.boxShadow = justCopied ? '0 0 8px rgba(22, 163, 74, 0.55)' : 'none';

    const row1Eligible = updateMediaRow(bundle);
    applyButtonLayoutAndVisibility({ ...row0Eligible, ...row1Eligible });

    const hasAnything = hasVideoTarget || photos.length > 0 || liveVideos.length > 0 || linkedVideos.length > 0;
    const dateBadge = fmtDateCompact(createdAt);
    const dateSuffix = dateBadge ? ` · ${dateBadge}` : '';

    if (!hasAnything) {
      ui.badge.textContent = post ? '純文字' : '待偵測';
      ui.badge.style.background = 'rgba(255,255,255,0.12)';
      ui.badge.style.color = '#aaa';
      ui.info.textContent = isDetailPage
        ? post
          ? `[${idLabel}] 此篇動態未包含圖片、Live 或附帶影片`
          : `[${idLabel}] 尚未攔截到 API（可按 F5 重整或點「⚠️ 查API」補查）`
        : '請點進動態／專欄／影片頁，或瀏覽含圖片／影片卡片的動態';
      ui.hint.style.display = 'none';
      return;
    }

    const rec = getRecommendation(bundle);
    const comp = rec.comp;

    if (hasVideoTarget) {
      const pInfo = isVideoPage && video?.pages?.length > 1 ? `P${pageId.p}/${video.pages.length}` : isVideoPage && pageId.p > 1 ? `P${pageId.p}` : '';
      const qTag = isVideoPage ? (video?.playSummary?.currentDesc || '') : '';
      ui.badge.textContent = [idLabel || '影片', pInfo, qTag].filter(Boolean).join(' · ');
      ui.badge.style.background = 'rgba(0, 174, 236, 0.24)';
      ui.badge.style.color = '#7dd3fc';

      const shortTitle = title ? (title.length > 34 ? title.slice(0, 34) + '…' : title) : cleanUrls.current;
      ui.info.textContent = `[${idLabel}${dateSuffix}] ${shortTitle}${videoCoverPhoto ? '｜可另存無損封面' : ''}`;
    } else if (photos.length || liveVideos.length) {
      const firstPh = photos[0];
      const badgeExtra = [
        comp.lCount ? `${comp.lCount}Live` : '',
        comp.longCount ? `${comp.longCount}長圖` : '',
        comp.gifCount ? `${comp.gifCount}GIF` : '',
        comp.lvCount ? `+🎬${comp.lvCount}` : '',
      ].filter(Boolean).join('·');
      ui.badge.textContent = comp.pCount
        ? `🖼️ ${comp.pCount}圖${badgeExtra ? ` (${badgeExtra})` : ''}`
        : `🎞️ ${comp.lCount}Live`;
      ui.badge.style.background = 'rgba(251, 114, 153, 0.24)';
      ui.badge.style.color = '#ffb3c9';

      const repostTag = post?.isRepost ? ' [轉發原博]' : isLightbox && !post ? ' [燈箱原圖]' : '';
      const dimNote = firstPh && firstPh.width && firstPh.height ? `（首張 ${firstPh.width}x${firstPh.height}）` : '';
      ui.info.textContent = `[${idLabel || 'opus'}${dateSuffix}${repostTag}] ${comp.text}${dimNote}`;
    } else {
      ui.badge.textContent = `🎬 附帶${linkedVideos.length}片`;
      ui.badge.style.background = 'rgba(0, 174, 236, 0.24)';
      ui.badge.style.color = '#7dd3fc';
      const firstV = linkedVideos[0];
      const repostTag = post?.isRepost ? ' [轉發原博]' : '';
      ui.info.textContent = `[${idLabel}${dateSuffix}${repostTag}] ${firstV.bvid || firstV.cleanUrl} ${firstV.title ? `· ${firstV.title.slice(0, 28)}` : ''}`;
    }

    ui.hint.style.display = 'flex';
    if (rec.mode === 'photo_batch') {
      ui.hintText.textContent = `💡 ${rec.reason}`;
      ui.hintText.style.color = '#86efac';
      ui.hintText.style.background = 'rgba(22, 163, 74, 0.18)';
    } else if (rec.mode === 'charging') {
      ui.hintText.textContent = `⚡ ${rec.reason}`;
      ui.hintText.style.color = '#ffb3c9';
      ui.hintText.style.background = 'rgba(251, 114, 153, 0.16)';
    } else {
      ui.hintText.textContent = `💡 ${rec.reason}`;
      ui.hintText.style.color = '#8cd0ff';
      ui.hintText.style.background = 'rgba(0, 174, 236, 0.14)';
    }
  };

  // ====== 選配功能：影片頁狀態感知自動寬屏（預設關閉・零額外 API 請求）======
  const getAutoWidescreen = () => {
    try { return Boolean(GM_getValue(AUTO_WIDESCREEN_KEY, false)); } catch { return false; }
  };
  const setAutoWidescreen = (enabled) => {
    try { GM_setValue(AUTO_WIDESCREEN_KEY, Boolean(enabled)); } catch {}
  };

  const WIDESCREEN_BTN_SELECTOR = '.bpx-player-ctrl-wide, .squirtle-video-widescreen';
  const autoWidescreenState = {
    appliedKey: '',
    userOverriddenKey: '',
    timer: null,
  };

  const getVideoWidescreenKey = (pageId) => {
    if (!pageId) return '';
    if (pageId.kind === 'video') return pageId.bvid || (pageId.aid ? `av${pageId.aid}` : '');
    if (pageId.kind === 'bangumi') return pageId.ssId ? `ss${pageId.ssId}` : pageId.epId ? `ep${pageId.epId}` : '';
    return '';
  };

  // 先偵測目前播放器是否已處於寬屏／網頁全屏／全屏，避免盲按切換鈕反而縮回小窗
  const isPlayerAlreadyWideOrLarger = () => {
    if (document.fullscreenElement || document.webkitFullscreenElement) return true;
    const container = document.querySelector('.bpx-player-container[data-screen]');
    const screenMode = (container?.getAttribute('data-screen') || '').toLowerCase();
    if (screenMode === 'wide' || screenMode === 'web' || screenMode === 'full') return true;
    if (
      document.querySelector(
        '.bpx-player-ctrl-wide.bpx-state-entered, .bpx-player-ctrl-web.bpx-state-entered, .bpx-player-ctrl-full.bpx-state-entered, .squirtle-video-widescreen.active, .squirtle-video-pagefullscreen.active, .squirtle-video-fullscreen.active, #bilibili-player.mode-widescreen, #bilibili-player.mode-webscreen, body.player-mode-widescreen, body.player-mode-webfullscreen'
      )
    ) {
      return true;
    }
    return false;
  };

  const stopAutoWidescreenTimer = () => {
    if (autoWidescreenState.timer) {
      clearTimeout(autoWidescreenState.timer);
      autoWidescreenState.timer = null;
    }
  };

  const scheduleAutoWidescreen = (attempt = 0) => {
    stopAutoWidescreenTimer();
    if (!getAutoWidescreen() || document.hidden) return;

    const pageId = getPageIdentity();
    const videoKey = getVideoWidescreenKey(pageId);
    if (!videoKey) return;
    if (autoWidescreenState.appliedKey === videoKey || autoWidescreenState.userOverriddenKey === videoKey) return;

    // 確認播放器與寬屏按鈕已掛載完成，避免過早點擊與 B 站原生記憶競爭
    const btn = document.querySelector(WIDESCREEN_BTN_SELECTOR);
    const hasPlayerReady = Boolean(
      document.querySelector('.bpx-player-container[data-screen], .squirtle-video-wrap, #bilibili-player video')
    );

    if (!btn || !hasPlayerReady) {
      if (attempt < 20) {
        autoWidescreenState.timer = setTimeout(() => scheduleAutoWidescreen(attempt + 1), 400);
      }
      return;
    }

    // 首次偵測到按鈕就緒後先緩衝 450ms，等待 B 站原生 bpx_player_profile 套用完畢再檢查狀態
    if (attempt === 0) {
      autoWidescreenState.timer = setTimeout(() => scheduleAutoWidescreen(1), 450);
      return;
    }

    if (isPlayerAlreadyWideOrLarger()) {
      autoWidescreenState.appliedKey = videoKey;
      return;
    }

    const prevX = window.scrollX;
    const prevY = window.scrollY;
    autoWidescreenState.appliedKey = videoKey;
    try { btn.click(); } catch {}
    setTimeout(() => {
      if (Math.abs(window.scrollY - prevY) > 10) {
        try { window.scrollTo(prevX, prevY); } catch {}
      }
    }, 60);
  };

  const installAutoWidescreenListener = () => {
    document.addEventListener('click', (e) => {
      if (!e.isTrusted) return;
      const t = e.target;
      if (!t || !(t instanceof Element)) return;
      if (t.closest(WIDESCREEN_BTN_SELECTOR)) {
        const videoKey = getVideoWidescreenKey(getPageIdentity());
        if (videoKey) {
          autoWidescreenState.userOverriddenKey = videoKey;
          stopAutoWidescreenTimer();
        }
      }
    }, true);
  };

  const handleToggleAutoWidescreen = () => {
    const next = !getAutoWidescreen();
    setAutoWidescreen(next);
    if (next) {
      autoWidescreenState.appliedKey = '';
      autoWidescreenState.userOverriddenKey = '';
      scheduleAutoWidescreen();
      updateUi();
      showToast('🖥️ 已開啟：影片頁自動寬屏模式（會先偵測狀態，不重複切換縮回小窗）');
    } else {
      stopAutoWidescreenTimer();
      updateUi();
      showToast('🖥️ 已關閉：影片頁自動寬屏模式');
    }
  };

  // ====== 純影片頁 (/video/...) 播放滿指定時間後靜默自動收合（背景計時不顯示於前景）======
  const isPureVideoPage = () =>
    /^www\.bilibili\.com$/i.test(location.hostname) &&
    /^\/video\/(?:BV[0-9A-Za-z]{10}|av\d+)(?:\/|$)/i.test(stripBiliLocalePrefix(location.pathname));

  const getPureVideoAutoCollapseKey = () => {
    if (!isPureVideoPage()) return '';
    const pageId = getPageIdentity();
    return pageId.bvid || (pageId.aid ? `av${pageId.aid}` : location.pathname);
  };

  const videoAutoCollapseState = {
    key: '',
    playedMs: 0,
    lastTickAt: 0,
    collapsedKey: '',
    cancelledKey: '',
    timer: null,
  };

  const stopVideoAutoCollapseTimer = () => {
    if (videoAutoCollapseState.timer) {
      clearInterval(videoAutoCollapseState.timer);
      videoAutoCollapseState.timer = null;
    }
    videoAutoCollapseState.lastTickAt = 0;
  };

  const cancelVideoAutoCollapseForCurrentVideo = () => {
    const curVidKey = getPureVideoAutoCollapseKey();
    if (!curVidKey) return;
    videoAutoCollapseState.key = curVidKey;
    videoAutoCollapseState.cancelledKey = curVidKey;
    if (videoAutoCollapseState.collapsedKey === curVidKey) {
      videoAutoCollapseState.collapsedKey = '';
    }
    stopVideoAutoCollapseTimer();
  };

  const isMainVideoPlaying = () => {
    try {
      const mediaEl = document.querySelector(
        '#bilibili-player video, .bpx-player-video-wrap video, .bpx-player-video-wrap bwp-video, .bilibili-player-video video'
      );
      if (!mediaEl) return false;
      if (typeof mediaEl.paused === 'boolean') {
        return !mediaEl.paused && !mediaEl.ended && (typeof mediaEl.readyState !== 'number' || mediaEl.readyState >= 2);
      }
      const container = mediaEl.closest('.bpx-player-container') || document.querySelector('.bpx-player-container');
      return Boolean(container && !container.classList.contains('bpx-state-paused'));
    } catch {
      return false;
    }
  };

  const tickVideoAutoCollapse = () => {
    const autoCollapseMs = getVideoAutoCollapseMs();
    if (!(autoCollapseMs > 0) || !isPureVideoPage()) {
      stopVideoAutoCollapseTimer();
      return;
    }
    const key = getPureVideoAutoCollapseKey();
    if (!key) {
      stopVideoAutoCollapseTimer();
      return;
    }
    if (videoAutoCollapseState.key !== key) {
      videoAutoCollapseState.key = key;
      videoAutoCollapseState.playedMs = 0;
      videoAutoCollapseState.lastTickAt = 0;
      videoAutoCollapseState.collapsedKey = '';
      videoAutoCollapseState.cancelledKey = '';
    }
    if (videoAutoCollapseState.collapsedKey === key || videoAutoCollapseState.cancelledKey === key) {
      stopVideoAutoCollapseTimer();
      return;
    }
    if (ui.settingsOpen) {
      videoAutoCollapseState.lastTickAt = 0;
      return;
    }
    if (ui.userCollapsed || ui.panel?.style.display === 'none') {
      videoAutoCollapseState.lastTickAt = 0;
      return;
    }
    if (!isMainVideoPlaying()) {
      videoAutoCollapseState.lastTickAt = 0;
      return;
    }
    const now = Date.now();
    if (videoAutoCollapseState.lastTickAt > 0) {
      videoAutoCollapseState.playedMs += Math.max(0, Math.min(now - videoAutoCollapseState.lastTickAt, 2000));
    }
    videoAutoCollapseState.lastTickAt = now;

    if (videoAutoCollapseState.playedMs >= autoCollapseMs) {
      if (downloadBusy) return;
      videoAutoCollapseState.collapsedKey = key;
      stopVideoAutoCollapseTimer();
      setCollapsed(true, false);
    }
  };

  const syncVideoAutoCollapseRoute = () => {
    const key = getPureVideoAutoCollapseKey();
    const autoCollapseMs = getVideoAutoCollapseMs();
    if (!(autoCollapseMs > 0) || !key) {
      videoAutoCollapseState.key = '';
      videoAutoCollapseState.playedMs = 0;
      videoAutoCollapseState.collapsedKey = '';
      videoAutoCollapseState.cancelledKey = '';
      stopVideoAutoCollapseTimer();
      return;
    }
    if (videoAutoCollapseState.key !== key) {
      videoAutoCollapseState.key = key;
      videoAutoCollapseState.playedMs = 0;
      videoAutoCollapseState.lastTickAt = 0;
      videoAutoCollapseState.collapsedKey = '';
      videoAutoCollapseState.cancelledKey = '';
    }
    if (
      videoAutoCollapseState.collapsedKey !== key &&
      videoAutoCollapseState.cancelledKey !== key &&
      !videoAutoCollapseState.timer
    ) {
      videoAutoCollapseState.timer = setInterval(tickVideoAutoCollapse, 500);
    }
  };

  // ====== 啟動、互動監聽與 SPA 路由監視 ======
  let lastHref = location.href;
  const startWatch = () => {
    scanSsrAndInlineOnce();
    mountUi();
    syncVideoAutoCollapseRoute();
    setTimeout(() => { scanSsrAndInlineOnce(); updateUi(); }, 600);
    window.addEventListener('load', () => { scanSsrAndInlineOnce(); updateUi(); }, { once: true });
    installAutoWidescreenListener();
    scheduleAutoWidescreen();

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        reloadButtonLayoutFromStore();
        updateUi();
        if (ui.settingsOpen) renderSettingsDrawer();
        scheduleAutoWidescreen();
      }
    });
    window.addEventListener('resize', () => {
      const saved = loadSavedPos();
      if (saved) clampAndApplyPos(saved.left, saved.top);
    });
    window.addEventListener('scroll', () => {
      if (getPageIdentity().kind === 'other') scheduleUiUpdate(150);
    }, { passive: true });
    document.addEventListener('mouseover', (e) => {
      if (getPageIdentity().kind !== 'other') return;
      const t = e.target;
      if (!t || !(t instanceof Element)) return;
      if (t.closest(`#${PANEL_ROOT_ID}`)) return;
      const card = t.closest('.bili-dyn-item');
      if (card && card !== hoveredFeedItem) {
        hoveredFeedItem = card;
        scheduleUiUpdate(80);
      }
    }, true);
    document.addEventListener('click', () => {
      scheduleUiUpdate(150);
      setTimeout(updateUi, 480);
    }, true);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') scheduleUiUpdate(120);
    }, true);

    // 相簿 Live Photo <video> 被動兜底（已排除主播放器）＋ 純影片頁自動收合播放計時追蹤
    document.addEventListener('play', (e) => {
      recordPassiveLiveFromElement(e.target);
      syncVideoAutoCollapseRoute();
      tickVideoAutoCollapse();
    }, true);
    document.addEventListener('playing', () => {
      syncVideoAutoCollapseRoute();
      tickVideoAutoCollapse();
    }, true);
    document.addEventListener('pause', () => tickVideoAutoCollapse(), true);
    document.addEventListener('ended', () => tickVideoAutoCollapse(), true);
    document.addEventListener('loadedmetadata', (e) => recordPassiveLiveFromElement(e.target), true);

    setInterval(() => {
      if (!ui.root || !document.body?.contains(ui.root)) mountUi();
      if (location.href !== lastHref) {
        lastHref = location.href;
        onSpaRouteChange();
        updateUi();
      } else if (getPageIdentity().kind === 'other') {
        const nowActive = detectActiveFeedMedia();
        const nowSig = nowActive?.kind === 'lightbox'
          ? `lb:${nowActive.lightbox?.origUrl || ''}`
          : nowActive?.kind === 'feed_video'
          ? `fv:${nowActive.feedVideo?.videoKey || ''}:${nowActive.feedVideo?.postId || ''}`
          : '';
        if (Boolean(nowActive) !== lastFeedActive || nowSig !== lastFeedSig) updateUi();
      }
    }, 800);
  };

  if (IS_BG_VIEWER_TAB) {
    runBackgroundMediaViewer();
    return;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startWatch, { once: true });
  } else {
    startWatch();
  }

  GM_registerMenuCommand('🔗 複製乾淨網址（影片 BV/EP 或動態/專欄）', () => handleCopyCleanUrl(false));
  GM_registerMenuCommand('📑 複製影片全集網址（不含 ?p= 參數）', () => handleCopyCleanUrl(true));
  GM_registerMenuCommand('👤 複製作者空間乾淨網址 (space.bilibili.com)', handleCopyAuthorSpaceUrl);
  GM_registerMenuCommand('🎬 複製動態附帶影片乾淨網址', handleCopyLinkedVideoUrl);
  GM_registerMenuCommand('💾 瀏覽器批次另存全部照片原圖 / 影片封面', handleDownloadPhotosOrCover);
  GM_registerMenuCommand('🖼️ 背景分頁開啟全部原圖 / 封面（繞防盜鏈）', handleOpenPhotosOrCover);
  GM_registerMenuCommand('🎞️ 批次另存全部 Live Photo 實況短片', handleDownloadAllLiveVideos);
  GM_registerMenuCommand('📦 一鍵另存本篇全部媒體（原圖＋Live）', handleDownloadEverything);
  GM_registerMenuCommand('✅ 手動標記本頁為「已下載」', handleMarkCurrentDownloaded);
  GM_registerMenuCommand('↩️ 清除本篇「已下載」標記', handleClearCurrentDownloaded);
  GM_registerMenuCommand('📋 複製本頁媒體與格式報告', handleDumpToClipboard);
  GM_registerMenuCommand('⚠️ 手動單次補查 API（含冷卻與熔斷保護）', handleManualApiLookup);
  GM_registerMenuCommand('⚙️ 面板設定（自訂按鈕顯示/位置・自動收合秒數）', handleOpenPanelSettings);
  GM_registerMenuCommand('↺ 重置面板設定（還原按鈕預設佈局＋自動收合 8 秒）', handleResetAllPanelSettingsWithConfirm);
  GM_registerMenuCommand('⚙️ 切換「複製影片網址時自動標記已下載」', handleToggleAutoMarkVideo);
  GM_registerMenuCommand('🖥️ 切換「影片頁自動寬屏模式」(預設關閉)', handleToggleAutoWidescreen);
  GM_registerMenuCommand('🔓 切換解除圖片／影片右鍵限制', handleToggleRightClick);
  GM_registerMenuCommand('📤 匯出「已下載」紀錄 JSON (備份/分享)', handleExportDownloaded);
  GM_registerMenuCommand('📥 匯入並合併「已下載」紀錄 JSON', handleImportDownloaded);
  GM_registerMenuCommand('🗂️ 檢視/清空本機「已下載」紀錄名單', handleManageDownloadedRecords);
  GM_registerMenuCommand('📐 重置懸浮列位置 (回右上角)', resetPanelPos);
})();
