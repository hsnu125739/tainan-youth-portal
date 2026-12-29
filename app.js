/**
 * 臺南市召會青少年服事入口網站 — 核心 SPA 路由與 GAS API 客戶端
 */
(function (root) {
  'use strict';

  const STORAGE_KEYS = {
    TOKEN: 'portal_token',
    FAVORITES: 'portal_favorites_v2',
    COLOR_SCHEME: 'color-scheme',
    SIDEBAR_COLLAPSED: 'portal_sidebar_collapsed',
    CACHE_BOOTSTRAP: 'portal_cache_bootstrap_v1',
    CACHE_DASH_PREFIX: 'portal_cache_dash_v1_'
  };

  const TYPE_META = {
    folder: { label: '資料夾', group: 'folder' },
    spreadsheet: { label: '試算表', group: 'spreadsheet' },
    form: { label: '表單', group: 'form' },
    document: { label: '文件', group: 'doc' },
    pdf: { label: 'PDF', group: 'doc' },
    presentation: { label: '簡報', group: 'presentation' },
    image: { label: '圖片', group: 'other' },
    video: { label: '影片', group: 'other' },
    other: { label: '連結', group: 'other' }
  };

  // 與 Google Drive 一致的官方配色與造型向量圖示（免外部圖檔請求、離線與深淺色皆清晰）
  const DRIVE_ICON_BODY = {
    folder: '<path fill="var(--drive-folder-color, #5F6368)" d="M10 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-8l-2-2z"/>',
    spreadsheet: '<rect x="3" y="3" width="18" height="18" rx="2.5" fill="#0F9D58"/><path fill="#fff" d="M6.5 7.5h11v9h-11v-9zm1.5 1.5v2h3V9H8zm4.5 0v2h3.5V9h-3.5zM8 12.5V15h3v-2.5H8zm4.5 0V15h3.5v-2.5h-3.5z"/>',
    document: '<rect x="3" y="3" width="18" height="18" rx="2.5" fill="#4285F4"/><path fill="#fff" d="M7 8h10v1.7H7V8zm0 3.2h10v1.7H7v-1.7zm0 3.2h6.8v1.7H7v-1.7z"/>',
    presentation: '<rect x="3" y="3" width="18" height="18" rx="2.5" fill="#F4B400"/><path fill="#fff" d="M6.5 7.5h11v9h-11v-9zm1.6 1.6v5.8h7.8V9.1H8.1z"/>',
    form: '<rect x="3" y="3" width="18" height="18" rx="2.5" fill="#7248B9"/><path fill="#fff" d="M7.8 8.7a1 1 0 1 1 0-2 1 1 0 0 1 0 2zm2.2-1.6h7v1.5h-7V7.1zm-2.2 5.9a1 1 0 1 1 0-2 1 1 0 0 1 0 2zm2.2-1.6h7v1.5h-7v-1.5zm-2.2 5.9a1 1 0 1 1 0-2 1 1 0 0 1 0 2zm2.2-1.6h7v1.5h-7v-1.5z"/>',
    pdf: '<rect x="3" y="3" width="18" height="18" rx="2.5" fill="#EA4335"/><text x="12" y="14.9" text-anchor="middle" fill="#fff" font-family="system-ui,Arial,sans-serif" font-size="7.4" font-weight="800" letter-spacing="-0.2">PDF</text>',
    image: '<rect x="3" y="3" width="18" height="18" rx="2.5" fill="#EA4335"/><circle cx="9.2" cy="9.2" r="1.5" fill="#fff"/><path fill="#fff" d="M6.2 17l3.6-4.4 2.5 3 2.1-2.5 3.4 3.9H6.2z"/>',
    video: '<rect x="3" y="3" width="18" height="18" rx="2.5" fill="#EA4335"/><path fill="#fff" d="M9.8 8.2l6.4 3.8-6.4 3.8V8.2z"/>',
    other: '<path fill="#5F6368" d="M6 2h8l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zm7 1.5V8h4.5L13 3.5z"/>'
  };
  const DRIVE_SHORTCUT_BADGE = '<circle cx="6.2" cy="17.8" r="4.6" fill="#fff" stroke="#CBD5E1" stroke-width="0.9"/><path fill="#3C4043" d="M4.2 19.6c.4-1.7 1.6-2.7 3.3-2.9v1.3l2.2-2.1-2.2-2.1v1.3c-2.3.3-3.5 1.8-3.3 4.5z"/>';

  const FILTER_LABELS = [
    { key: 'all', label: '全部類型' },
    { key: 'folder', label: '資料夾' },
    { key: 'spreadsheet', label: '試算表' },
    { key: 'form', label: '表單' },
    { key: 'doc', label: '文件與 PDF' },
    { key: 'presentation', label: '簡報' },
    { key: 'other', label: '其他' }
  ];

  const ALBUM_FOLDER_NAME = '相簿';
  const LAZY_PAGE_SIZE = 20;

  function getTypeIcon(type, isShortcut) {
    const body = DRIVE_ICON_BODY[type] || DRIVE_ICON_BODY.other;
    return `<svg class="drive-icon" viewBox="0 0 24 24" aria-hidden="true">${body}${isShortcut ? DRIVE_SHORTCUT_BADGE : ''}</svg>`;
  }

  function getFilterGroup(type) {
    return (TYPE_META[type] || TYPE_META.other).group;
  }

  function leadingNumber(name) {
    const m = String(name || '').trim().match(/^(\d+)/);
    return m ? Number(m[1]) : null;
  }

  function compareNodeNames(a, b) {
    const aName = String((a && a.name) || '').trim();
    const bName = String((b && b.name) || '').trim();
    const na = leadingNumber(aName);
    const nb = leadingNumber(bName);
    const aIsYear = na !== null && na >= 2000 && na <= 2099;
    const bIsYear = nb !== null && nb >= 2000 && nb <= 2099;
    if (aIsYear && bIsYear && na !== nb) return nb - na;
    if (na !== null && nb !== null && na !== nb) return na - nb;
    if (na !== null && nb === null) return -1;
    if (na === null && nb !== null) return 1;
    return aName.localeCompare(bName, 'zh-Hant', { numeric: true });
  }

  function parseRouteFromHash(rawHashInput) {
    let rawHash = '#';
    try {
      rawHash = decodeURIComponent(rawHashInput || '#');
    } catch (e) {
      rawHash = '#';
    }
    if (rawHash === '#favorites') {
      return { type: 'favorites', folderId: '', tab: 'files' };
    }
    if (rawHash.startsWith('#drive/')) {
      const parts = rawHash.slice('#drive/'.length).split('/').filter(Boolean);
      const folderId = parts[0] || '';
      const tab = parts[1] === 'dashboard' ? 'dashboard' : 'files';
      return folderId
        ? { type: 'folder', folderId, tab }
        : { type: 'home', folderId: '', tab: 'files' };
    }
    return { type: 'home', folderId: '', tab: 'files' };
  }

  function sanitizeUrl(raw) {
    if (!raw || typeof raw !== 'string') return '#';
    try {
      const parsed = new URL(raw);
      return (parsed.protocol === 'https:' || parsed.protocol === 'http:') ? parsed.href : '#';
    } catch (e) {
      return '#';
    }
  }

  function createBrowserStorageAdapter() {
    return {
      getItem: (key) => { try { return localStorage.getItem(key); } catch (e) { return null; } },
      setItem: (key, val) => { try { localStorage.setItem(key, val); } catch (e) { /* ignore */ } },
      removeItem: (key) => { try { localStorage.removeItem(key); } catch (e) { /* ignore */ } },
      keys: () => {
        try {
          const out = [];
          for (let i = 0; i < localStorage.length; i += 1) {
            const k = localStorage.key(i);
            if (k) out.push(k);
          }
          return out;
        } catch (e) {
          return [];
        }
      }
    };
  }

  /**
   * 深層前端客戶端與目錄查詢模組（透過 fetchImpl / storage 窄接縫隔離瀏覽器環境，便於測試）。
   */
  function createPortalClient(opts) {
    const cfg = opts || {};
    const apiUrl = String(cfg.apiUrl || '').trim();
    const isOffline = apiUrl === '';
    const storage = cfg.storage || createBrowserStorageAdapter();
    const fetchImpl = cfg.fetchImpl || ((url, init) => fetch(url, init));
    const onUnauthorized = typeof cfg.onUnauthorized === 'function' ? cfg.onUnauthorized : () => {};

    function readJson(key, fallback) {
      const raw = storage.getItem(key);
      if (!raw) return fallback;
      try { return JSON.parse(raw); } catch (e) { return fallback; }
    }
    function writeJson(key, val) {
      try { storage.setItem(key, JSON.stringify(val)); } catch (e) { /* ignore */ }
    }

    let token = storage.getItem(STORAGE_KEYS.TOKEN) || '';
    let bootstrap = null;
    const nodeIndex = new Map();
    const nodesById = new Map();
    const hotScoreById = new Map();
    let allItems = [];
    const favorites = Array.isArray(readJson(STORAGE_KEYS.FAVORITES, []))
      ? readJson(STORAGE_KEYS.FAVORITES, [])
      : [];
    let activeDashReqId = 0;
    const loadingLazyIds = new Set();
    const failedLazyIds = new Set();

    function trackNodeById(node) {
      if (!node || !node.id) return;
      let list = nodesById.get(node.id);
      if (!list) {
        list = [];
        nodesById.set(node.id, list);
      }
      if (!list.includes(node)) list.push(node);
    }

    function upsertNodeEntry(entry, dedupeByParent) {
      const node = entry.node;
      trackNodeById(node);
      // 若同一目標資料夾有多個捷徑，優先保留較淺層（例如根目錄捷徑）作為主索引，避免側邊欄展開錯位
      const prev = nodeIndex.get(node.id);
      if (!prev || entry.ancestors.length < prev.ancestors.length) {
        nodeIndex.set(node.id, entry);
      }
      if (!dedupeByParent || !allItems.some(e => e.node.id === node.id && e.parentId === entry.parentId)) {
        allItems.push(entry);
      }
    }

    function rebuildNodeIndex() {
      nodeIndex.clear();
      nodesById.clear();
      hotScoreById.clear();
      allItems = [];
      (bootstrap?.hotItems || []).forEach(item => {
        if (item && item.id) hotScoreById.set(item.id, Number(item.score) || 0);
      });

      const rootFiles = bootstrap?.rootFiles || [];
      rootFiles.forEach(file => {
        upsertNodeEntry({
          node: { ...file, isArchive: false },
          parentId: null,
          ancestors: [],
          isAlbumChild: false,
          inArchive: false
        }, false);
      });

      const walk = (nodes, parentId, ancestors, parentIsAlbum, parentInArchive) => {
        (nodes || []).forEach(node => {
          const inArchive = Boolean(parentInArchive || node.isArchive);
          upsertNodeEntry({
            node,
            parentId,
            ancestors,
            isAlbumChild: parentIsAlbum,
            inArchive
          }, false);

          if (node.type === 'folder' && Array.isArray(node.children) && node.children.length > 0) {
            const isAlbumRoot = node.name === ALBUM_FOLDER_NAME;
            walk(node.children, node.id, [...ancestors, node], isAlbumRoot, inArchive);
          }
        });
      };

      walk(bootstrap?.tree || [], null, [], false, false);
    }

    function applyBootstrap(data, options) {
      if (!data) return;
      bootstrap = data;
      failedLazyIds.clear();
      if (!options || options.persist !== false) {
        writeJson(STORAGE_KEYS.CACHE_BOOTSTRAP, data);
      }
      rebuildNodeIndex();
    }

    function clearDashboardCaches() {
      storage.keys()
        .filter(k => k.startsWith(STORAGE_KEYS.CACHE_DASH_PREFIX))
        .forEach(k => storage.removeItem(k));
    }

    function clearAllCaches() {
      storage.removeItem(STORAGE_KEYS.CACHE_BOOTSTRAP);
      clearDashboardCaches();
    }

    function handleAuthExpired() {
      storage.removeItem(STORAGE_KEYS.TOKEN);
      storage.removeItem(STORAGE_KEYS.CACHE_BOOTSTRAP);
      token = '';
      onUnauthorized();
    }

    // 單一 HTTP 請求管道：整合 URL 組裝、逾時控制、狀態碼檢查與 UNAUTHORIZED 處理
    async function request(method, action, reqOpts) {
      const o = reqOpts || {};
      const reqToken = o.tokenOverride !== undefined ? o.tokenOverride : token;
      const url = new URL(apiUrl);
      url.searchParams.set('action', action);

      const fetchOpts = { method };
      if (method === 'GET') {
        url.searchParams.set('token', reqToken);
        if (o.params) {
          Object.entries(o.params).forEach(([k, v]) => {
            if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
          });
        }
      } else {
        fetchOpts.headers = { 'Content-Type': 'text/plain;charset=utf-8' };
        fetchOpts.body = JSON.stringify({ token: reqToken, ...(o.body || {}) });
        if (o.keepalive) fetchOpts.keepalive = true;
      }

      const timeoutMs = o.timeoutMs || 30000;
      if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
        fetchOpts.signal = AbortSignal.timeout(timeoutMs);
      }

      let res;
      try {
        res = await fetchImpl(url.toString(), fetchOpts);
      } catch (err) {
        if (err && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
          throw new Error('連線逾時，請確認網路狀態後重試');
        }
        throw err;
      }

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (!json.ok) {
        if (json.error === 'UNAUTHORIZED' && o.handleAuth !== false) {
          handleAuthExpired();
        }
        const err = new Error(json.message || json.error || 'API 錯誤');
        err.code = json.error;
        throw err;
      }
      return json;
    }

    async function fetchBootstrap(options) {
      const data = await request('GET', 'bootstrap', { timeoutMs: options && options.timeoutMs });
      applyBootstrap(data, { persist: true });
      return data;
    }

    async function login(passcode) {
      const data = await request('GET', 'bootstrap', {
        tokenOverride: passcode,
        handleAuth: false
      });
      token = passcode;
      storage.setItem(STORAGE_KEYS.TOKEN, passcode);
      applyBootstrap(data, { persist: true });
      return data;
    }

    function logout() {
      storage.removeItem(STORAGE_KEYS.TOKEN);
      clearAllCaches();
      token = '';
    }

    function trackFileAccess(item) {
      if (!item || !item.id || isOffline || !token) return;
      request('POST', 'track', {
        body: {
          fileId: item.id,
          fileName: item.name || '',
          path: item.path || ''
        },
        keepalive: true
      }).catch(() => {
        // 非同步追蹤失敗不影響使用者開啟檔案
      });
    }

    async function sync(onProgress) {
      const report = typeof onProgress === 'function' ? onProgress : () => {};
      report('同步目錄中 (1/2)…');
      const treeResult = await request('POST', 'sync', {
        body: { scope: 'tree' },
        timeoutMs: 180000
      });

      let dashError = null;
      // 若後端為新版拆分 GAS，接續執行第 2 階段更新儀表板快取；舊版 GAS 已於單次請求完成全部同步
      if (treeResult.scope === 'tree') {
        report('更新報表中 (2/2)…');
        try {
          await request('POST', 'sync', {
            body: { scope: 'dashboards' },
            timeoutMs: 180000
          });
        } catch (err) {
          if (err.code === 'UNAUTHORIZED') throw err;
          dashError = err;
        }
      }

      report('載入最新資料…');
      clearDashboardCaches();
      await fetchBootstrap({ timeoutMs: 60000 });
      return {
        folderCount: treeResult.folderCount,
        fileCount: treeResult.fileCount,
        dashError
      };
    }

    async function loadDashboard(moduleId, hooks) {
      const reqId = ++activeDashReqId;
      const onCached = hooks && typeof hooks.onCached === 'function' ? hooks.onCached : null;

      if (isOffline) {
        const offlineRes = cfg.offlineDashboards && cfg.offlineDashboards[moduleId];
        return offlineRes
          ? { status: 'ok', data: offlineRes }
          : { status: 'offline-missing', data: null };
      }

      const cacheKey = STORAGE_KEYS.CACHE_DASH_PREFIX + moduleId;
      const cached = readJson(cacheKey, null);
      if (cached && cached.ok) {
        if (onCached) onCached(cached);
      } else if (hooks && typeof hooks.onLoading === 'function') {
        hooks.onLoading();
      }

      try {
        const res = await request('GET', 'dashboard', { params: { module: moduleId } });
        writeJson(cacheKey, res);
        if (reqId !== activeDashReqId) return { status: 'stale', data: null };
        return { status: 'ok', data: res };
      } catch (err) {
        if (reqId !== activeDashReqId) return { status: 'stale', data: null };
        if (err.code === 'UNAUTHORIZED') return { status: 'unauthorized', data: null, error: err };
        if (cached && cached.ok) return { status: 'cached-fallback', data: cached, error: err };
        throw err;
      }
    }

    function registerLazyChildren(parentEntry, newItems) {
      if (!Array.isArray(parentEntry.node.children)) parentEntry.node.children = [];
      const existingIds = new Set(parentEntry.node.children.map(c => c.id));
      const ancestors = [...parentEntry.ancestors, parentEntry.node];
      const siblings = (nodesById.get(parentEntry.node.id) || []).filter(n => n !== parentEntry.node);
      let added = 0;
      (newItems || []).forEach(item => {
        if (!item || !item.id || existingIds.has(item.id)) return;
        existingIds.add(item.id);
        parentEntry.node.children.push(item);
        siblings.forEach(sib => {
          if (!Array.isArray(sib.children)) sib.children = [];
          if (!sib.children.some(c => c.id === item.id)) sib.children.push(item);
        });
        added += 1;
        upsertNodeEntry({
          node: item,
          parentId: parentEntry.node.id,
          ancestors,
          isAlbumChild: parentEntry.node.name === ALBUM_FOLDER_NAME,
          inArchive: Boolean(parentEntry.inArchive || item.isArchive)
        }, true);
      });
      siblings.forEach(sib => {
        sib.lazyLoaded = parentEntry.node.lazyLoaded;
        sib.hasMore = parentEntry.node.hasMore;
        sib.nextPageToken = parentEntry.node.nextPageToken;
      });
      return added;
    }

    async function loadLazyFolder(folderId, loadOpts) {
      const o = loadOpts || {};
      const append = Boolean(o.append);
      if (isOffline) return { status: 'offline', added: 0, hasMore: false };
      if (!folderId || loadingLazyIds.has(folderId)) return { status: 'busy', added: 0, hasMore: false };

      let entry = nodeIndex.get(folderId) || null;
      if (append && (!entry || !entry.node.hasMore)) {
        return { status: 'done', added: 0, hasMore: false };
      }

      const pageToken = append && entry ? (entry.node.nextPageToken || '') : '';
      const offset = append && entry ? (entry.node.children || []).length : 0;
      const reqPath = entry ? (entry.node.path || entry.node.name || '') : '';

      loadingLazyIds.add(folderId);
      try {
        const res = await request('GET', 'folder', {
          params: {
            id: folderId,
            path: reqPath,
            pageSize: o.pageSize || LAZY_PAGE_SIZE,
            pageToken,
            offset: offset > 0 ? offset : ''
          }
        });
        failedLazyIds.delete(folderId);
        if (!entry) {
          const synthNode = {
            id: folderId,
            name: res.folderName || '雲端資料夾',
            type: 'folder',
            mimeType: 'application/vnd.google-apps.folder',
            url: `https://drive.google.com/drive/folders/${folderId}`,
            modifiedTime: '',
            path: res.folderName || '',
            isArchive: false,
            isShortcut: true,
            shortcutId: null,
            lazy: true,
            lazyLoaded: true,
            hasMore: Boolean(res.hasMore),
            nextPageToken: res.nextPageToken || '',
            children: []
          };
          entry = {
            node: synthNode,
            parentId: null,
            ancestors: [],
            isAlbumChild: false,
            inArchive: false
          };
          upsertNodeEntry(entry, true);
        } else {
          entry.node.lazyLoaded = true;
          entry.node.hasMore = Boolean(res.hasMore);
          entry.node.nextPageToken = res.nextPageToken || '';
        }
        const added = registerLazyChildren(entry, res.items || []);
        return { status: 'ok', added, hasMore: Boolean(res.hasMore) };
      } catch (err) {
        if (!entry) failedLazyIds.add(folderId);
        throw err;
      } finally {
        loadingLazyIds.delete(folderId);
      }
    }

    function findFileById(id) {
      const entry = nodeIndex.get(id);
      if (entry && entry.node.type !== 'folder') return entry.node;
      return (bootstrap?.pinned || []).find(p => p.id === id)
        || (bootstrap?.hotItems || []).find(h => h.id === id)
        || (bootstrap?.recentFiles || []).find(r => r.id === id)
        || null;
    }

    function getFavoriteItems() {
      const out = [];
      const seen = new Set();
      favorites.forEach(id => {
        if (seen.has(id)) return;
        const item = findFileById(id);
        if (item) {
          seen.add(id);
          out.push(item);
        }
      });
      return out;
    }

    function toggleFavorite(fileId) {
      const idx = favorites.indexOf(fileId);
      let added;
      if (idx === -1) {
        favorites.push(fileId);
        added = true;
      } else {
        favorites.splice(idx, 1);
        added = false;
      }
      writeJson(STORAGE_KEYS.FAVORITES, favorites);
      return added;
    }

    function getSidebarGroups() {
      const topFolders = bootstrap?.tree || [];
      return {
        numbered: topFolders.filter(f => /^\d/.test(f.name)).sort(compareNodeNames),
        others: topFolders.filter(f => !/^\d/.test(f.name))
      };
    }

    function getFolderItems(folderId, viewOpts) {
      const entry = nodeIndex.get(folderId);
      if (!entry || entry.node.type !== 'folder') return null;
      const o = viewOpts || {};
      const rawChildren = entry.node.children || [];
      const archiveFolderCount = rawChildren.filter(c => c.type === 'folder' && c.isArchive).length;

      const visible = rawChildren.filter(c => {
        if (c.type === 'folder' && c.isArchive && !o.showArchive && !entry.inArchive) return false;
        if (!o.filterType || o.filterType === 'all') return true;
        return getFilterGroup(c.type) === o.filterType;
      });

      const comparator = o.sortBy === 'modified'
        ? (a, b) => new Date(b.modifiedTime || 0) - new Date(a.modifiedTime || 0)
        : compareNodeNames;

      return {
        entry,
        archiveFolderCount,
        folders: visible.filter(c => c.type === 'folder').sort(comparator),
        files: visible.filter(c => c.type !== 'folder').sort(comparator)
      };
    }

    function getRecentFiles() {
      const seen = new Set();
      const files = [];
      const add = (node) => {
        if (!node || node.type === 'folder' || !node.id || seen.has(node.id)) return;
        seen.add(node.id);
        files.push(node);
      };
      allItems.forEach(entry => add(entry.node));
      (bootstrap?.recentFiles || []).forEach(add);
      return files.sort((a, b) => String(b.modifiedTime || '').localeCompare(String(a.modifiedTime || '')));
    }

    function search(query, filterType) {
      const q = String(query || '').trim().toLowerCase();
      const type = filterType || 'all';
      const matches = allItems.filter(entry => {
        const node = entry.node;
        if (type !== 'all' && getFilterGroup(node.type) !== type) return false;
        if (!q) return true;
        return (
          (node.name || '').toLowerCase().includes(q) ||
          (node.path || '').toLowerCase().includes(q)
        );
      });
      matches.sort((a, b) => {
        const scoreDiff = (hotScoreById.get(b.node.id) || 0) - (hotScoreById.get(a.node.id) || 0);
        if (scoreDiff !== 0) return scoreDiff;
        const modDiff = String(b.node.modifiedTime || '').localeCompare(String(a.node.modifiedTime || ''));
        if (modDiff !== 0) return modDiff;
        return compareNodeNames(a.node, b.node);
      });
      return q ? matches.slice(0, 60) : matches.filter(e => e.node.type !== 'folder').slice(0, 12);
    }

    function getSidebarProjection(activeFolderId, showArchive) {
      const expandedIds = new Set();
      const activeEntry = activeFolderId ? nodeIndex.get(activeFolderId) : null;
      if (activeEntry) {
        activeEntry.ancestors.forEach(a => expandedIds.add(a.id));
        expandedIds.add(activeEntry.node.id);
      }
      const { numbered, others } = getSidebarGroups();

      function describeNode(node, depth) {
        const isExpanded = expandedIds.has(node.id);
        const isAlbumRoot = node.name === ALBUM_FOLDER_NAME;
        const isLoadingLazy = Boolean(node.lazy && loadingLazyIds.has(node.id));
        const showLazyMore = Boolean(isExpanded && node.lazy && node.hasMore && !isLoadingLazy);
        const childFolders = (node.children || []).filter(c => {
          if (c.type !== 'folder') return false;
          if (c.isArchive && !showArchive && !expandedIds.has(c.id)) return false;
          return true;
        }).sort(compareNodeNames);
        const showChildren = isExpanded && !isAlbumRoot && depth < 12 && (childFolders.length > 0 || isLoadingLazy || showLazyMore);
        return {
          node,
          isActive: activeFolderId === node.id,
          isAlbumRoot,
          isLoadingLazy,
          showLazyMore,
          showChildren,
          children: showChildren ? childFolders.map(c => describeNode(c, depth + 1)) : []
        };
      }

      return {
        favoriteCount: favorites.length,
        numbered: numbered.map(f => describeNode(f, 0)),
        others: others.map(f => describeNode(f, 0))
      };
    }

    function getFolderViewState(folderId, viewOpts) {
      const data = getFolderItems(folderId, viewOpts);
      if (!data) {
        const canDeepLink = !isOffline && Boolean(token) && !failedLazyIds.has(folderId) && /^[A-Za-z0-9_-]{10,}$/.test(folderId);
        return { status: canDeepLink ? 'deep-link-load' : 'not-found' };
      }
      const folder = data.entry.node;
      const rawCount = (folder.children || []).length;
      const needsLoad = Boolean(folder.lazy && !folder.lazyLoaded);
      return {
        status: needsLoad ? 'needs-load' : 'ready',
        ...data,
        isAlbumRoot: folder.name === ALBUM_FOLDER_NAME,
        rawCount,
        hasMoreLazy: Boolean(folder.lazy && folder.hasMore),
        allLazyLoaded: Boolean(folder.lazy && folder.lazyLoaded && !folder.hasMore && rawCount > 0)
      };
    }

    return {
      isOffline,
      getToken: () => token,
      getBootstrap: () => bootstrap,
      getCachedBootstrap: () => readJson(STORAGE_KEYS.CACHE_BOOTSTRAP, null),
      getNodeEntry: (id) => nodeIndex.get(id) || null,
      getFavorites: () => favorites,
      isFavorite: (id) => favorites.includes(id),
      applyBootstrap,
      fetchBootstrap,
      login,
      logout,
      clearDashboardCaches,
      clearAllCaches,
      sync,
      loadDashboard,
      loadLazyFolder,
      isLazyLoading: (id) => loadingLazyIds.has(id),
      trackFileAccess,
      findFileById,
      getFavoriteItems,
      toggleFavorite,
      getSidebarGroups,
      getSidebarProjection,
      getFolderItems,
      getFolderViewState,
      getRecentFiles,
      search
    };
  }

  // Node 測試環境匯出核心模組（瀏覽器不執行 DOM 綁定外之匯出）
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      STORAGE_KEYS,
      createPortalClient,
      parseRouteFromHash,
      compareNodeNames,
      sanitizeUrl
    };
  }

  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  const config = window.PORTAL_CONFIG || { apiUrl: '', siteTitle: '臺南市召會青少年服事入口網站' };
  const browserStorage = createBrowserStorageAdapter();
  const client = createPortalClient({
    apiUrl: config.apiUrl,
    storage: browserStorage,
    offlineBootstrap: config.offlineBootstrap,
    offlineDashboards: config.offlineDashboards,
    onUnauthorized: () => openPasscodeDialog('通行碼已變更或失效，請重新輸入。')
  });
  const isOffline = client.isOffline;

  const state = {
    route: { type: 'home', folderId: '', tab: 'files' },
    folderView: { filterType: 'all', sortBy: 'name', showArchive: false },
    homeHotExpanded: false,
    searchState: { query: '', type: 'all', results: [], selectedIdx: 0 },
    mediaQueryDark: window.matchMedia('(prefers-color-scheme: dark)'),
    resizeTimer: null,
    lazyObserver: null
  };

  function disconnectLazyObserver() {
    if (state.lazyObserver) {
      state.lazyObserver.disconnect();
      state.lazyObserver = null;
    }
  }

  document.addEventListener('DOMContentLoaded', init);

  /* ========================================================================
     1. 初始化與啟動流程
     ======================================================================== */

  function init() {
    if (config.siteTitle) document.title = config.siteTitle;

    initThemeSystem();
    initDialogs();
    bindStaticEvents();
    restoreSidebarCollapse();

    window.addEventListener('hashchange', handleRoute);
    state.route = parseRouteFromHash(window.location.hash);

    if (isOffline) {
      updateOfflineIndicators(true);
      applyBootstrap(config.offlineBootstrap, { persist: false });
      return;
    }

    updateOfflineIndicators(false);

    if (!client.getToken()) {
      openPasscodeDialog();
      return;
    }

    // stale-while-revalidate：先渲染本機快取，再背景同步
    const cached = client.getCachedBootstrap();
    if (cached && cached.ok) {
      applyBootstrap(cached, { persist: false });
    } else {
      renderBootstrapSkeleton();
    }
    fetchBootstrap({ silent: Boolean(cached && cached.ok) });
  }

  function renderAppShell() {
    renderSidebar();
    renderSidebarFooter();
    renderBreadcrumbs();
    renderCurrentView();
    updateMobileNavState();
  }

  function applyBootstrap(data, options) {
    if (!data) return;
    client.applyBootstrap(data, options);
    renderAppShell();
  }

  async function fetchBootstrap(options) {
    try {
      await client.fetchBootstrap({ timeoutMs: options && options.timeoutMs });
      renderAppShell();
      if (options && options.notify) {
        showToast('已更新至最新雲端資料');
      }
    } catch (err) {
      if (err.code === 'UNAUTHORIZED') return;
      if (!client.getBootstrap()) {
        renderFatalError('無法載入雲端資料', err.message, () => fetchBootstrap({ notify: true }));
      } else if (!options || !options.silent) {
        showToast(`背景同步失敗：${err.message}`);
      }
    }
  }

  async function verifyAndLogin(passcode) {
    const submitBtn = document.getElementById('passcode-submit-btn');
    const errEl = document.getElementById('passcode-error');
    const input = document.getElementById('passcode-input');

    errEl.hidden = true;
    submitBtn.disabled = true;
    submitBtn.textContent = '驗證中…';

    try {
      await client.login(passcode);
      document.getElementById('passcode-dialog').close();
      input.value = '';
      renderAppShell();
      showToast('驗證成功，歡迎使用青少年服事入口網站');
    } catch (err) {
      errEl.textContent = err.code === 'UNAUTHORIZED'
        ? '通行碼錯誤，請重新輸入。'
        : `連線失敗：${err.message}`;
      errEl.hidden = false;
      if (err.code === 'UNAUTHORIZED') input.select();
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = '驗證並進入入口網站';
    }
  }

  async function manualSync() {
    if (isOffline) {
      showToast('目前為離線預覽模式，無須同步雲端');
      return;
    }
    const syncBtn = document.getElementById('settings-sync-btn');
    if (syncBtn) syncBtn.disabled = true;
    try {
      const result = await client.sync(label => {
        if (syncBtn) syncBtn.textContent = label;
      });
      renderAppShell();
      renderSettingsStatus();
      if (result.dashError) {
        showToast(`目錄已更新（${result.folderCount} 資料夾／${result.fileCount} 檔案），但報表更新失敗：${result.dashError.message}`);
      } else {
        showToast(`同步完成：${result.folderCount} 個資料夾、${result.fileCount} 個檔案`);
      }
    } catch (err) {
      if (err.code !== 'UNAUTHORIZED') {
        showToast(`同步失敗：${err.message}`);
      }
    } finally {
      if (syncBtn) {
        syncBtn.disabled = false;
        syncBtn.textContent = '立即同步';
      }
    }
  }

  /* ========================================================================
     3. 路由解析與導航
     ======================================================================== */

  function handleRoute() {
    const prevFolderId = state.route.folderId;
    state.route = parseRouteFromHash(window.location.hash);
    if (prevFolderId !== state.route.folderId) {
      state.folderView.filterType = 'all';
    }
    closeMobileSidebar();
    disconnectLazyObserver();
    destroyChartsSafe();
    renderSidebar();
    renderBreadcrumbs();
    renderCurrentView();
    updateMobileNavState();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function navigateTo(hash) {
    if (window.location.hash === hash || (hash === '#' && (!window.location.hash || window.location.hash === '#'))) {
      handleRoute();
      return;
    }
    window.location.hash = hash;
  }

  /* ========================================================================
     4. 側邊欄與麵包屑
     ======================================================================== */

  function renderSidebar() {
    const container = document.getElementById('sidebar-tree');
    if (!container) return;

    const { type, folderId } = state.route;
    const proj = client.getSidebarProjection(folderId, state.folderView.showArchive);

    let html = `
      <button type="button" class="tree-item ${type === 'home' ? 'active' : ''}" data-nav="#">
        <span class="tree-item-label">
          <span class="tree-item-icon" aria-hidden="true">🏠</span>
          <span class="tree-item-text">首頁總覽</span>
        </span>
      </button>
      <button type="button" class="tree-item ${type === 'favorites' ? 'active' : ''}" data-nav="#favorites">
        <span class="tree-item-label">
          <span class="tree-item-icon" aria-hidden="true">⭐</span>
          <span class="tree-item-text">常用收藏</span>
        </span>
        <span class="tree-meta"><span class="tree-badge">${proj.favoriteCount}</span></span>
      </button>
    `;

    if (proj.numbered.length > 0) {
      html += `<div class="nav-section-title">服事分類</div>`;
      html += proj.numbered.map(vm => renderSidebarNode(vm, 0)).join('');
    }
    if (proj.others.length > 0) {
      html += `<div class="nav-section-title">其他資源庫</div>`;
      html += proj.others.map(vm => renderSidebarNode(vm, 0)).join('');
    }

    container.innerHTML = html;
    container.querySelector('.tree-item.active')?.scrollIntoView({ block: 'nearest' });
  }

  function renderSidebarNode(vm, depth) {
    const { node, isActive, isAlbumRoot, isLoadingLazy, showLazyMore, showChildren, children } = vm;
    const dashMod = getDashboardModule(node);
    const numMatch = depth === 0 ? /^(\d+)\s*(.+)$/.exec(node.name) : null;
    const icon = numMatch
      ? `<span class="tree-num-badge" aria-hidden="true">${escapeHtml(numMatch[1])}</span>`
      : getTypeIcon(isAlbumRoot ? 'image' : 'folder', node.isShortcut);
    const displayName = numMatch ? numMatch[2] : node.name;
    const hash = `#drive/${encodeURIComponent(node.id)}`;

    let html = `
      <button type="button" class="tree-item ${isActive ? 'active' : ''} ${node.isArchive ? 'is-archive' : ''}" data-nav="${escapeAttr(hash)}" title="${escapeAttr(node.name)}">
        <span class="tree-item-label">
          <span class="tree-item-icon" aria-hidden="true">${icon}</span>
          <span class="tree-item-text">${escapeHtml(displayName)}</span>
        </span>
        <span class="tree-meta">
          ${dashMod ? `<span class="tree-dot-dash" title="含數據儀表板" aria-label="含數據儀表板">📊</span>` : ''}
        </span>
      </button>
    `;

    if (showChildren) {
      html += `<div class="tree-subitems">`;
      html += children.map(c => renderSidebarNode(c, depth + 1)).join('');
      if (isLoadingLazy) {
        html += `<div class="tree-lazy-status">載入子資料夾中…</div>`;
      } else if (showLazyMore) {
        html += `<button type="button" class="tree-lazy-more" data-lazy-more="${escapeAttr(node.id)}">載入更多項目…</button>`;
      }
      html += `</div>`;
    }
    return html;
  }

  function renderSidebarFooter() {
    const el = document.getElementById('sidebar-sync-info');
    if (!el) return;
    if (isOffline) {
      el.textContent = '離線預覽模式（去識別化範例）';
      return;
    }
    const ts = client.getBootstrap()?.lastSyncedAt;
    el.textContent = ts ? `上次同步：${formatRelativeTime(ts)}` : '尚未同步';
  }

  function renderBreadcrumbs() {
    const container = document.getElementById('breadcrumbs-container');
    if (!container) return;

    const { type, folderId, tab } = state.route;
    const parts = [
      `<button type="button" class="breadcrumb-item ${type === 'home' ? 'current' : ''}" data-nav="#">🏠 首頁</button>`
    ];

    if (type === 'favorites') {
      parts.push(`<span class="breadcrumb-separator" aria-hidden="true">/</span>`);
      parts.push(`<span class="breadcrumb-item current" aria-current="page">⭐ 我的常用收藏</span>`);
    } else if (type === 'folder') {
      const entry = client.getNodeEntry(folderId);
      if (entry) {
        entry.ancestors.forEach(anc => {
          parts.push(`<span class="breadcrumb-separator" aria-hidden="true">/</span>`);
          parts.push(`<button type="button" class="breadcrumb-item" data-nav="#drive/${escapeAttr(encodeURIComponent(anc.id))}">${escapeHtml(anc.name)}</button>`);
        });
        parts.push(`<span class="breadcrumb-separator" aria-hidden="true">/</span>`);
        if (tab === 'dashboard') {
          parts.push(`<button type="button" class="breadcrumb-item" data-nav="#drive/${escapeAttr(encodeURIComponent(entry.node.id))}">${escapeHtml(entry.node.name)}</button>`);
          parts.push(`<span class="breadcrumb-separator" aria-hidden="true">/</span>`);
          parts.push(`<span class="breadcrumb-item current" aria-current="page">📊 數據儀表板</span>`);
        } else {
          parts.push(`<span class="breadcrumb-item current" aria-current="page">${escapeHtml(entry.node.name)}</span>`);
        }
      }
    }

    container.innerHTML = parts.join('');
  }

  /* ========================================================================
     5. 視圖分發與首頁 7 區塊渲染
     ======================================================================== */

  function renderCurrentView() {
    const main = document.getElementById('view-content');
    if (!main || !client.getBootstrap()) return;

    const { type, folderId, tab } = state.route;
    if (type === 'home') {
      renderHomeView(main);
    } else if (type === 'favorites') {
      renderFavoritesView(main);
    } else if (type === 'folder') {
      renderFolderView(main, folderId, tab);
    }
  }

  function renderBootstrapSkeleton() {
    const main = document.getElementById('view-content');
    if (!main) return;
    main.innerHTML = `
      <div class="dash-skeleton" aria-label="載入中">
        <div class="dash-skeleton-kpi" style="height: 92px;"></div>
        <div class="dash-grid dash-grid--2">
          <div class="dash-skeleton-chart" style="height: 180px;"></div>
          <div class="dash-skeleton-chart" style="height: 180px;"></div>
        </div>
        <div class="dash-skeleton-chart" style="height: 220px;"></div>
      </div>
    `;
  }

  function renderFatalError(title, message, onRetry) {
    const main = document.getElementById('view-content');
    if (!main) return;
    main.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon" aria-hidden="true">⚠️</div>
        <h2 class="empty-state-title">${escapeHtml(title)}</h2>
        <p class="empty-state-desc">${escapeHtml(message)}</p>
        <button type="button" class="btn-primary" id="fatal-retry-btn">重新嘗試</button>
      </div>
    `;
    document.getElementById('fatal-retry-btn')?.addEventListener('click', onRetry);
  }

  function renderHomeView(container) {
    const bs = client.getBootstrap();
    const favItems = client.getFavoriteItems();
    const hotItems = bs.hotItems || [];
    const pinnedItems = [...(bs.pinned || [])].sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
    const allRecentFiles = client.getRecentFiles();
    const RECENT_BATCH_SIZE = 5;
    const initialRecentFiles = allRecentFiles.slice(0, RECENT_BATCH_SIZE);
    const rootFiles = bs.rootFiles || [];
    const syncLabel = isOffline
      ? '離線預覽（去識別化範例資料）'
      : (bs.lastSyncedAt ? `雲端更新於 ${formatDateTime(bs.lastSyncedAt)}` : '');

    let html = `
      <!-- ① 精簡工作台標頭 + 寬版快速搜尋列 -->
      <section class="home-workbench" aria-label="網站標題與快速搜尋">
        <div class="home-workbench-top">
          <h1 class="hero-title">${escapeHtml(config.siteTitle || '臺南市召會青少年服事入口網站')}</h1>
          ${syncLabel ? `<span class="hero-sync-meta">${escapeHtml(syncLabel)}</span>` : ''}
        </div>
        <div class="home-search-row">
          <button type="button" class="home-search-bar" id="home-search-trigger" aria-label="搜尋檔案與資料夾">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <span class="home-search-bar-text">搜尋報表、表單、PDF 或資料夾…</span>
            <kbd class="home-search-kbd">Ctrl K</kbd>
          </button>
          <div class="home-quick-types" role="group" aria-label="依格式快速搜尋">
            <button type="button" class="quick-type-chip" data-quick-search-type="spreadsheet">${getTypeIcon('spreadsheet')}試算表</button>
            <button type="button" class="quick-type-chip" data-quick-search-type="form">${getTypeIcon('form')}表單</button>
            <button type="button" class="quick-type-chip" data-quick-search-type="doc">${getTypeIcon('pdf')}文件與 PDF</button>
            <button type="button" class="quick-type-chip" data-quick-search-type="presentation">${getTypeIcon('presentation')}簡報</button>
          </div>
        </div>
      </section>
    `;

    if (bs.announcement && bs.announcement.trim()) {
      html += `
        <div class="notion-callout" role="note">
          <span class="callout-icon" aria-hidden="true">📢</span>
          <div class="callout-text">${escapeHtml(bs.announcement)}</div>
        </div>
      `;
    }

    // ② 我的常用捷徑（手機強制雙欄 50% + 長標題智慧跑馬燈；無收藏時隱藏）
    if (favItems.length > 0) {
      html += `
        <section aria-labelledby="sec-fav-title">
          <div class="section-header">
            <h2 class="section-title" id="sec-fav-title">⭐ 我的常用捷徑</h2>
            <button type="button" class="section-action-link" data-nav="#favorites">管理收藏 →</button>
          </div>
          <div class="favorites-strip">
            ${favItems.map(item => `
              <a class="favorite-chip" href="${escapeAttr(sanitizeUrl(item.url))}" target="_blank" rel="noopener noreferrer" data-track-id="${escapeAttr(item.id)}" title="${escapeAttr(item.name)}">
                <span class="fav-icon" aria-hidden="true">${getTypeIcon(item.type, item.isShortcut)}</span>
                <span class="fav-text-wrap"><span class="fav-text-marquee">${escapeHtml(item.name)}</span></span>
                <span class="fav-arrow" aria-hidden="true">↗</span>
              </a>
            `).join('')}
          </div>
        </section>
      `;
    }

    // ③ 🔥 大家最近常用（預設顯示兩行 Top 1~8，可一鍵展開至 12）
    if (hotItems.length > 0) {
      const cappedHot = hotItems.slice(0, 12);
      const visibleHot = state.homeHotExpanded ? cappedHot : cappedHot.slice(0, 8);
      html += `
        <section class="home-band home-band--hot" aria-labelledby="sec-hot-title">
          <div class="section-header">
            <h2 class="section-title" id="sec-hot-title">🔥 大家最近常用</h2>
            <div class="section-header-actions">
              <span class="section-subtitle">近 30 天點擊與更新熱度 Top ${visibleHot.length}</span>
              ${cappedHot.length > 8 ? `
                <button type="button" class="section-action-link" id="toggle-hot-expand-btn" aria-expanded="${state.homeHotExpanded}">
                  ${state.homeHotExpanded ? '收合至前 8 筆' : `顯示全部 ${cappedHot.length} 筆`}
                </button>
              ` : ''}
            </div>
          </div>
          <div class="hot-grid">
            ${visibleHot.map((item, idx) => `
              <a class="hot-card" href="${escapeAttr(sanitizeUrl(item.url))}" target="_blank" rel="noopener noreferrer" data-track-id="${escapeAttr(item.id)}" title="${escapeAttr(item.name)}">
                <span class="hot-rank ${idx < 3 ? 'is-top' : ''}">${idx + 1}</span>
                <div class="hot-body">
                  <div class="hot-title">${getTypeIcon(item.type, item.isShortcut)}<span class="hot-title-text">${escapeHtml(item.name)}</span></div>
                  <div class="hot-meta">
                    <span class="hot-path">${escapeHtml(item.path || '根目錄')}</span>
                  </div>
                </div>
                <span class="hot-score" title="近 30 天熱度（點擊 ${item.clicks || 0} 次・更新 ${item.edits || 0} 次）">${Number(item.score || 0).toFixed(1)}</span>
              </a>
            `).join('')}
          </div>
        </section>
      `;
    }

    // ④ 📌 管理者置頂焦點（無置頂時完全隱藏不留白）
    if (pinnedItems.length > 0) {
      html += `
        <section class="home-band home-band--pinned" aria-labelledby="sec-pinned-title">
          <div class="section-header">
            <h2 class="section-title" id="sec-pinned-title">📌 管理者置頂焦點</h2>
            <div class="carousel-nav-controls">
              <button type="button" class="carousel-nav-btn" id="pinned-prev-btn" aria-label="上一頁" disabled>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>
              </button>
              <button type="button" class="carousel-nav-btn" id="pinned-next-btn" aria-label="下一頁">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
              </button>
            </div>
          </div>
          <div class="card-carousel-row no-scrollbar" id="pinned-carousel" tabindex="0" role="region" aria-roledescription="carousel" aria-label="管理者置頂焦點">
            ${pinnedItems.map(item => renderResourceCardHtml(item, { isPinned: true })).join('')}
          </div>
        </section>
      `;
    }

    // ⑤ 📄 總覽核心檔案（根資料夾最外層檔案，允許多行排列）
    if (rootFiles.length > 0) {
      html += `
        <section aria-labelledby="sec-root-title">
          <div class="section-header">
            <h2 class="section-title" id="sec-root-title">📄 總覽核心檔案</h2>
            <span class="section-subtitle">雲端最外層共 ${rootFiles.length} 份核心文件</span>
          </div>
          <div class="resource-grid">
            ${rootFiles.map(item => renderResourceCardHtml(item, { showPath: false })).join('')}
          </div>
        </section>
      `;
    }

    // ⑥ 🆕 雲端最近更新（強制單行卡片，往右滑動自動載入更多）
    if (initialRecentFiles.length > 0) {
      html += `
        <section aria-labelledby="sec-recent-title">
          <div class="section-header">
            <h2 class="section-title" id="sec-recent-title">🆕 雲端最近更新</h2>
            <div class="section-header-actions">
              <span class="section-subtitle" id="recent-count-label">已顯示 ${initialRecentFiles.length} / ${allRecentFiles.length} 筆</span>
              <div class="carousel-nav-controls">
                <button type="button" class="carousel-nav-btn" id="recent-prev-btn" aria-label="向左捲動最近更新" disabled>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>
                </button>
                <button type="button" class="carousel-nav-btn" id="recent-next-btn" aria-label="向右捲動並載入更多最近更新">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
                </button>
              </div>
            </div>
          </div>
          <div class="card-carousel-row no-scrollbar" id="recent-carousel" tabindex="0" role="region" aria-roledescription="carousel" aria-label="雲端最近更新">
            ${initialRecentFiles.map(item => renderResourceCardHtml(item, { showPath: true })).join('')}
          </div>
        </section>
      `;
    }

    // ⑦ 📅 近期行事曆與每週固定服事
    html += `
      <section aria-labelledby="sec-cal-title">
        <div class="section-header section-header--compact">
          <h2 class="section-title" id="sec-cal-title">📅 青少年行事曆</h2>
          <span class="section-subtitle">每週固定服事與學期七日行事曆</span>
        </div>
        <div id="home-calendar-mount"></div>
      </section>
    `;

    container.innerHTML = html;

    // 渲染首頁行事曆模組（契約：bootstrap.calendarSummary = { updatedAt, sourceUrl, data }）
    const calMount = document.getElementById('home-calendar-mount');
    if (calMount && window.PortalDashboard && typeof window.PortalDashboard.renderHomeCalendar === 'function') {
      if (bs.calendarSummary) {
        window.PortalDashboard.renderHomeCalendar(calMount, bs.calendarSummary);
      } else {
        calMount.innerHTML = `<div class="dash-empty">目前尚未取得行事曆資料。</div>`;
      }
    }

    initFavoritesMarquee();
    document.getElementById('toggle-hot-expand-btn')?.addEventListener('click', () => {
      state.homeHotExpanded = !state.homeHotExpanded;
      renderCurrentView();
    });
    initHorizontalCarousel(
      document.getElementById('pinned-carousel'),
      document.getElementById('pinned-prev-btn'),
      document.getElementById('pinned-next-btn')
    );
    initRecentCarousel(allRecentFiles, initialRecentFiles.length, RECENT_BATCH_SIZE);
  }

  /* ========================================================================
     6. 任意層級資料夾頁與內嵌子儀表板雙頁籤
     ======================================================================== */

  function renderFolderView(container, folderId, tab) {
    disconnectLazyObserver();
    const view = client.getFolderViewState(folderId, state.folderView);
    if (view.status === 'deep-link-load') {
      container.innerHTML = `
        <div class="dash-skeleton" aria-label="載入資料夾中">
          <div class="dash-skeleton-kpi" style="height: 72px;"></div>
          <div class="dash-skeleton-chart" style="height: 220px;"></div>
        </div>
      `;
      triggerLazyFolderLoad(folderId, false);
      return;
    }
    if (view.status === 'not-found') {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon" aria-hidden="true">📂</div>
          <h2 class="empty-state-title">找不到此資料夾</h2>
          <p class="empty-state-desc">資料夾可能已移動、重新命名，或尚未同步。</p>
          <button type="button" class="btn-primary" data-nav="#">返回首頁</button>
        </div>
      `;
      return;
    }

    const { entry, archiveFolderCount, folders: sortedFolders, files: sortedFiles, isAlbumRoot, rawCount, hasMoreLazy, allLazyLoaded } = view;
    const folder = entry.node;
    const dashMod = getDashboardModule(folder);
    const activeTab = dashMod && tab === 'dashboard' ? 'dashboard' : 'files';
    const driveUrl = sanitizeUrl(folder.url);

    let html = `
      <div class="page-header">
        <div class="page-title-row">
          <span class="page-icon-large" aria-hidden="true">${getTypeIcon(isAlbumRoot ? 'image' : 'folder', folder.isShortcut)}</span>
          <h1 class="page-title">${escapeHtml(folder.name)}</h1>
          ${entry.inArchive ? `<span class="archive-pill">歷史封存</span>` : ''}
          ${folder.isShortcut ? `<span class="archive-pill">雲端捷徑</span>` : ''}
          ${folder.lazy ? `<span class="archive-pill">按需載入</span>` : ''}
          ${folder.lazy && driveUrl !== '#' ? `<a class="btn-secondary page-drive-link" href="${escapeAttr(driveUrl)}" target="_blank" rel="noopener noreferrer">在 Google Drive 開啟 ↗</a>` : ''}
        </div>
        <p class="page-subtitle">${escapeHtml(folder.path || folder.name)}</p>
      </div>
    `;

    // 尚未展開的懶載入子資料夾：點入才即時載入前 N 筆
    if (view.status === 'needs-load' && activeTab === 'files') {
      html += `
        <div id="folder-tabpanel">
          <div class="dash-skeleton" aria-label="按需載入資料夾中">
            <div class="dash-skeleton-chart" style="height: 180px;"></div>
          </div>
          <p class="lazy-load-meta" style="text-align:center; margin-top: 8px;">正在載入前 ${LAZY_PAGE_SIZE} 筆項目…</p>
        </div>
      `;
      container.innerHTML = html;
      triggerLazyFolderLoad(folder.id, false);
      return;
    }

    // 綁定儀表板的分類於頁首提供乾淨雙頁籤
    if (dashMod) {
      const baseHash = `#drive/${encodeURIComponent(folder.id)}`;
      html += `
        <div class="view-tabs" role="tablist" aria-label="分類檢視模式">
          <button type="button" role="tab" id="tab-files" aria-controls="folder-tabpanel" aria-selected="${activeTab === 'files'}" tabindex="${activeTab === 'files' ? 0 : -1}" class="view-tab-btn ${activeTab === 'files' ? 'is-active' : ''}" data-nav="${escapeAttr(baseHash)}">
            <span aria-hidden="true">📁</span> 資料夾與檔案
          </button>
          <button type="button" role="tab" id="tab-dashboard" aria-controls="folder-tabpanel" aria-selected="${activeTab === 'dashboard'}" tabindex="${activeTab === 'dashboard' ? 0 : -1}" class="view-tab-btn ${activeTab === 'dashboard' ? 'is-active' : ''}" data-nav="${escapeAttr(baseHash + '/dashboard')}">
            <span aria-hidden="true">📊</span> 本組數據儀表板
          </button>
        </div>
      `;
    }

    if (activeTab === 'dashboard' && dashMod) {
      html += `<div id="folder-tabpanel" role="tabpanel" aria-labelledby="tab-dashboard"><div id="sub-dashboard-mount"></div></div>`;
      container.innerHTML = html;
      bindViewTabsKeyboard(container);
      loadAndRenderSubDashboard(dashMod.id);
      return;
    }

    html += `<div id="folder-tabpanel" ${dashMod ? 'role="tabpanel" aria-labelledby="tab-files"' : ''}>`;

    // 工具列（非相簿精簡瀏覽或含篩選/封存時顯示）
    html += `
      <div class="folder-toolbar">
        <div class="toolbar-group" role="group" aria-label="類型篩選">
          ${FILTER_LABELS.map(f => `
            <button type="button" class="filter-chip ${state.folderView.filterType === f.key ? 'is-active' : ''}" data-folder-filter="${f.key}">${f.label}</button>
          `).join('')}
        </div>
        <div class="toolbar-group">
          ${archiveFolderCount > 0 ? `
            <button type="button" class="archive-toggle-btn ${state.folderView.showArchive ? 'is-active' : ''}" id="toggle-archive-btn" aria-pressed="${state.folderView.showArchive}">
              <span aria-hidden="true">🗄️</span>
              <span>${state.folderView.showArchive ? '隱藏歷史封存' : `顯示歷史封存 (${archiveFolderCount})`}</span>
            </button>
          ` : ''}
          <select class="toolbar-select" id="folder-sort-select" aria-label="排序方式">
            <option value="name" ${state.folderView.sortBy === 'name' ? 'selected' : ''}>依名稱排序</option>
            <option value="modified" ${state.folderView.sortBy === 'modified' ? 'selected' : ''}>依最近更新</option>
          </select>
        </div>
      </div>
    `;

    if (archiveFolderCount > 0 && !state.folderView.showArchive && !entry.inArchive) {
      html += `
        <div class="archive-notice">
          <span>已預設折疊 ${archiveFolderCount} 個歷史封存資料夾（早期資料 / 2016–2023）。</span>
          <button type="button" class="card-action-btn" id="inline-show-archive-btn">立即展開</button>
        </div>
      `;
    }

    if (sortedFolders.length > 0) {
      html += `
        <div class="section-header section-header--compact">
          <h2 class="section-title">${isAlbumRoot ? '🖼️ 活動相簿' : '📂 子資料夾'}</h2>
          <span class="section-subtitle">${sortedFolders.length} 個</span>
        </div>
        <div class="folder-grid">
          ${sortedFolders.map(sub => renderFolderCardHtml(sub, isAlbumRoot)).join('')}
        </div>
      `;
    }

    if (sortedFiles.length > 0) {
      html += `
        <div class="section-header section-header--compact">
          <h2 class="section-title">📄 檔案與表單</h2>
          <span class="section-subtitle">${sortedFiles.length} 份</span>
        </div>
        <div class="resource-grid">
          ${sortedFiles.map(file => renderResourceCardHtml(file, { showPath: false })).join('')}
        </div>
      `;
    }

    if (sortedFolders.length === 0 && sortedFiles.length === 0) {
      html += `
        <div class="empty-state">
          <div class="empty-state-icon" aria-hidden="true">📭</div>
          <h3 class="empty-state-title">${state.folderView.filterType === 'all' ? '此資料夾目前沒有顯示項目' : '沒有符合篩選條件的項目'}</h3>
          <p class="empty-state-desc">${archiveFolderCount > 0 && !state.folderView.showArchive ? '部分早期資料夾已折疊，可開啟「顯示歷史封存」檢視。' : '嘗試調整篩選條件或返回上一層資料夾。'}</p>
          ${state.folderView.filterType !== 'all' ? `<button type="button" class="btn-secondary" id="reset-folder-filter-btn">重設篩選</button>` : ''}
        </div>
      `;
    }

    if (hasMoreLazy) {
      html += `
        <div id="lazy-load-sentinel" class="lazy-load-bar">
          <button type="button" class="btn-secondary" id="lazy-load-more-btn">載入更多項目（每次 ${LAZY_PAGE_SIZE} 筆）</button>
          <span class="lazy-load-meta">已載入 ${rawCount} 項・瀏覽到底自動載入</span>
        </div>
      `;
    } else if (allLazyLoaded) {
      html += `<div class="lazy-load-end">已顯示此資料夾全部 ${rawCount} 個項目</div>`;
    }

    html += `</div>`;
    container.innerHTML = html;
    if (dashMod) bindViewTabsKeyboard(container);

    document.getElementById('toggle-archive-btn')?.addEventListener('click', toggleArchiveVisibility);
    document.getElementById('inline-show-archive-btn')?.addEventListener('click', toggleArchiveVisibility);
    document.getElementById('reset-folder-filter-btn')?.addEventListener('click', () => {
      state.folderView.filterType = 'all';
      renderCurrentView();
    });
    document.getElementById('folder-sort-select')?.addEventListener('change', e => {
      state.folderView.sortBy = e.target.value;
      renderCurrentView();
    });

    if (hasMoreLazy) {
      attachLazyScrollObserver(folder.id);
    }
  }

  function attachLazyScrollObserver(folderId) {
    const sentinel = document.getElementById('lazy-load-sentinel');
    const moreBtn = document.getElementById('lazy-load-more-btn');
    moreBtn?.addEventListener('click', () => triggerLazyFolderLoad(folderId, true));
    if (!sentinel || typeof IntersectionObserver === 'undefined') return;

    state.lazyObserver = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) {
        triggerLazyFolderLoad(folderId, true);
      }
    }, { rootMargin: '240px 0px' });
    state.lazyObserver.observe(sentinel);
  }

  async function triggerLazyFolderLoad(folderId, append) {
    if (client.isLazyLoading(folderId)) return;
    const moreBtn = document.getElementById('lazy-load-more-btn');
    if (moreBtn) {
      moreBtn.disabled = true;
      moreBtn.textContent = '載入中…';
    }
    const prevScrollY = append ? window.scrollY : 0;
    const loadPromise = client.loadLazyFolder(folderId, { append });
    renderSidebar();
    try {
      const res = await loadPromise;
      if (res.status === 'ok') {
        renderSidebar();
        if (state.route.type === 'folder' && state.route.folderId === folderId) {
          renderBreadcrumbs();
          renderCurrentView();
          if (append) {
            requestAnimationFrame(() => window.scrollTo({ top: prevScrollY, behavior: 'auto' }));
          }
        }
      }
    } catch (err) {
      renderSidebar();
      if (err.code === 'UNAUTHORIZED') return;
      if (append) {
        showToast(`載入更多項目失敗：${err.message}`);
        if (moreBtn) {
          moreBtn.disabled = false;
          moreBtn.textContent = '重試載入更多項目';
        }
      } else if (state.route.type === 'folder' && state.route.folderId === folderId) {
        if (!client.getNodeEntry(folderId)) {
          renderCurrentView();
        } else {
          const panel = document.getElementById('folder-tabpanel');
          if (panel) {
            panel.innerHTML = `
              <div class="empty-state">
                <div class="empty-state-icon" aria-hidden="true">⚠️</div>
                <h3 class="empty-state-title">無法載入資料夾內容</h3>
                <p class="empty-state-desc">${escapeHtml(err.message)}</p>
                <button type="button" class="btn-secondary" id="lazy-retry-btn">重新載入</button>
              </div>
            `;
            document.getElementById('lazy-retry-btn')?.addEventListener('click', () => triggerLazyFolderLoad(folderId, false));
          }
        }
      }
    }
  }

  function renderFolderCardHtml(folder, isAlbumChild) {
    const childCount = (folder.children || []).length;
    const targetUrl = sanitizeUrl(folder.url);

    // 相簿內的子資料夾直接外開 Drive 相簿（AC-3.5）
    if (isAlbumChild) {
      return `
        <a class="folder-card" href="${escapeAttr(targetUrl)}" target="_blank" rel="noopener noreferrer" data-track-id="${escapeAttr(folder.id)}">
          <span class="folder-icon-wrap" aria-hidden="true">${getTypeIcon('image')}</span>
          <div class="folder-card-body">
            <div class="folder-name">${escapeHtml(folder.name)}</div>
            <div class="folder-meta-line"><span>開啟雲端相簿 ↗</span></div>
          </div>
        </a>
      `;
    }

    const countLabel = folder.lazy && !folder.lazyLoaded
      ? '點擊展開'
      : (folder.lazy && folder.hasMore ? `${childCount}+ 個項目` : `${childCount} 個項目`);

    return `
      <button type="button" class="folder-card ${folder.isArchive ? 'is-archive' : ''}" data-nav="#drive/${escapeAttr(encodeURIComponent(folder.id))}">
        <span class="folder-icon-wrap" aria-hidden="true">${getTypeIcon('folder', folder.isShortcut)}</span>
        <div class="folder-card-body">
          <div class="folder-name">${escapeHtml(folder.name)}</div>
          <div class="folder-meta-line">
            <span>${countLabel}</span>
            ${folder.isArchive ? `<span class="archive-pill">封存</span>` : ''}
            ${folder.isShortcut ? `<span class="archive-pill">捷徑</span>` : ''}
          </div>
        </div>
      </button>
    `;
  }

  async function loadAndRenderSubDashboard(moduleId) {
    const mount = document.getElementById('sub-dashboard-mount');
    if (!mount || !window.PortalDashboard) return;

    const retry = () => loadAndRenderSubDashboard(moduleId);

    try {
      const outcome = await client.loadDashboard(moduleId, {
        onCached: (cached) => {
          window.PortalDashboard.renderSubDashboard(mount, moduleId, cached, { onRetry: retry });
        },
        onLoading: () => {
          window.PortalDashboard.renderLoading(mount, moduleId);
        }
      });
      if (outcome.status === 'stale' || outcome.status === 'unauthorized') return;
      const liveMount = document.getElementById('sub-dashboard-mount');
      if (!liveMount) return;
      if (outcome.status === 'offline-missing') {
        window.PortalDashboard.renderError(liveMount, '離線預覽快照不包含此儀表板資料。', retry);
      } else if (outcome.status === 'cached-fallback') {
        showToast(`更新儀表板失敗，顯示快取資料：${outcome.error.message}`);
      } else {
        window.PortalDashboard.renderSubDashboard(liveMount, moduleId, outcome.data, { onRetry: retry });
      }
    } catch (err) {
      const liveMount = document.getElementById('sub-dashboard-mount');
      if (liveMount) {
        window.PortalDashboard.renderError(liveMount, `無法讀取儀表板資料：${err.message}`, retry);
      }
    }
  }

  function toggleArchiveVisibility() {
    state.folderView.showArchive = !state.folderView.showArchive;
    renderSidebar();
    renderCurrentView();
  }

  /* ========================================================================
     7. 我的常用收藏頁與資源卡片
     ======================================================================== */

  function renderFavoritesView(container) {
    const favItems = client.getFavoriteItems();
    let html = `
      <div class="page-header">
        <div class="page-title-row">
          <span class="page-icon-large" aria-hidden="true">⭐</span>
          <h1 class="page-title">我的常用收藏</h1>
        </div>
        <p class="page-subtitle">收藏紀錄保存在此裝置瀏覽器中，點擊首頁捷徑可快速開啟。</p>
      </div>
    `;

    if (favItems.length === 0) {
      html += `
        <div class="empty-state">
          <div class="empty-state-icon" aria-hidden="true">⭐</div>
          <h2 class="empty-state-title">尚未收藏任何常用檔案</h2>
          <p class="empty-state-desc">瀏覽任何分類或首頁檔案時，點擊卡片上的「☆ 收藏」即可釘選至這裡與首頁捷徑列。</p>
          <button type="button" class="btn-primary" data-nav="#">返回首頁</button>
        </div>
      `;
    } else {
      html += `<div class="resource-grid">${favItems.map(item => renderResourceCardHtml(item, { showPath: true })).join('')}</div>`;
    }

    container.innerHTML = html;
  }

  function renderResourceCardHtml(item, opts) {
    const isFav = client.isFavorite(item.id);
    const showPath = opts && opts.showPath !== false && item.path;
    const isPinned = Boolean(opts && opts.isPinned);
    const safeUrl = sanitizeUrl(item.url);
    const typeKey = TYPE_META[item.type] ? item.type : 'other';
    const meta = TYPE_META[typeKey];
    const relTime = item.modifiedTime ? formatRelativeTime(item.modifiedTime) : '';
    const isFresh = relTime === '剛剛' || relTime === '今天' || relTime.endsWith('分鐘前');

    return `
      <article class="resource-card resource-card--${typeKey}">
        <a class="resource-card-link" href="${escapeAttr(safeUrl)}" target="_blank" rel="noopener noreferrer" data-track-id="${escapeAttr(item.id)}" title="${escapeAttr(item.name)}">
          <div class="resource-main">
            <div class="resource-badge-row">
              <span class="type-pill type-pill--${typeKey}">
                ${getTypeIcon(item.type, item.isShortcut)}
                <span>${escapeHtml(meta.label)}</span>
                ${item.isShortcut ? '<span>· 捷徑</span>' : ''}
              </span>
              ${isPinned ? `<span class="pinned-star">📌 置頂</span>` : ''}
            </div>
            <h3 class="resource-title">${escapeHtml(item.name)}</h3>
            ${showPath ? `<div class="resource-path" title="${escapeAttr(item.path)}">${escapeHtml(item.path)}</div>` : ''}
          </div>
          <div class="resource-meta-footer">
            ${relTime ? `<span class="resource-time${isFresh ? ' is-fresh' : ''}">更新：${escapeHtml(relTime)}</span>` : '<span></span>'}
            <span class="resource-open-hint" aria-hidden="true">↗</span>
          </div>
        </a>
        <div class="resource-quick-actions">
          <button type="button" class="card-icon-btn ${isFav ? 'is-fav' : ''}" data-fav-id="${escapeAttr(item.id)}" aria-pressed="${isFav}" aria-label="${isFav ? '取消收藏' : '加入收藏'}" title="${isFav ? '取消收藏' : '加入收藏'}">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="${isFav ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
            </svg>
          </button>
          <button type="button" class="card-icon-btn" data-copy-url="${escapeAttr(safeUrl)}" aria-label="複製連結" title="複製連結">
            <svg width="13.5" height="13.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
            </svg>
          </button>
        </div>
      </article>
    `;
  }

  function toggleFavorite(fileId) {
    const added = client.toggleFavorite(fileId);
    showToast(added ? '已加入我的常用收藏' : '已從常用收藏移除');
    renderSidebar();
    renderCurrentView();
  }

  /* ========================================================================
     8. 原生 <dialog>：通行碼鎖、全域搜尋、設定
     ======================================================================== */

  function initDialogs() {
    const passcodeDialog = document.getElementById('passcode-dialog');
    const searchDialog = document.getElementById('search-dialog');
    const settingsDialog = document.getElementById('settings-dialog');

    // 通行碼鎖嚴禁 Esc 繞過
    passcodeDialog?.addEventListener('cancel', e => {
      if (!client.getToken() || !client.getBootstrap()) e.preventDefault();
    });

    // Safari closedby light-dismiss fallback
    attachLightDismissFallback(searchDialog);
    attachLightDismissFallback(settingsDialog);

    document.getElementById('passcode-form')?.addEventListener('submit', e => {
      e.preventDefault();
      const val = document.getElementById('passcode-input').value.trim();
      if (val) verifyAndLogin(val);
    });

    document.getElementById('search-close-btn')?.addEventListener('click', () => searchDialog?.close());
    document.getElementById('settings-close-btn')?.addEventListener('click', () => settingsDialog?.close());

    const searchInput = document.getElementById('search-input');
    searchInput?.addEventListener('input', e => {
      state.searchState.query = e.target.value;
      state.searchState.selectedIdx = 0;
      renderSearchResults();
    });
    searchInput?.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        moveSearchSelection(1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        moveSearchSelection(-1);
      } else if (e.key === 'Enter' && state.searchState.results.length > 0) {
        e.preventDefault();
        activateSearchResult(state.searchState.selectedIdx);
      }
    });

    document.getElementById('search-filter-bar')?.addEventListener('click', e => {
      const btn = e.target.closest('[data-search-type]');
      if (!btn) return;
      state.searchState.type = btn.dataset.searchType;
      state.searchState.selectedIdx = 0;
      document.querySelectorAll('#search-filter-bar [data-search-type]').forEach(el => {
        el.classList.toggle('is-active', el === btn);
      });
      renderSearchResults();
    });

    document.getElementById('settings-sync-btn')?.addEventListener('click', manualSync);
    document.getElementById('settings-clear-cache-btn')?.addEventListener('click', () => {
      client.clearAllCaches();
      showToast('已清除本機快取');
      if (!isOffline && client.getToken()) fetchBootstrap({ notify: true });
    });
    document.getElementById('settings-logout-btn')?.addEventListener('click', () => {
      settingsDialog?.close();
      client.logout();
      if (isOffline) {
        showToast('離線預覽模式無需登出');
        return;
      }
      openPasscodeDialog();
    });

    document.querySelectorAll('[data-theme-choice]').forEach(btn => {
      btn.addEventListener('click', () => setColorSchemePreference(btn.dataset.themeChoice));
    });
  }

  function attachLightDismissFallback(dialog) {
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) dialog.close();
    });
  }

  function openPasscodeDialog(errorMsg) {
    const dialog = document.getElementById('passcode-dialog');
    const errEl = document.getElementById('passcode-error');
    const input = document.getElementById('passcode-input');
    if (!dialog) return;
    if (errorMsg) {
      errEl.textContent = errorMsg;
      errEl.hidden = false;
    } else {
      errEl.hidden = true;
    }
    if (!dialog.open) dialog.showModal();
    input?.focus();
  }

  function openSearchDialog(initialType) {
    const dialog = document.getElementById('search-dialog');
    const input = document.getElementById('search-input');
    if (!dialog || !client.getBootstrap()) return;
    state.searchState.query = '';
    state.searchState.selectedIdx = 0;
    const nextType = typeof initialType === 'string' && initialType ? initialType : 'all';
    state.searchState.type = nextType;
    document.querySelectorAll('#search-filter-bar [data-search-type]').forEach(el => {
      el.classList.toggle('is-active', el.dataset.searchType === nextType);
    });
    if (input) input.value = '';
    if (!dialog.open) dialog.showModal();
    renderSearchResults();
    input?.focus();
  }

  function openSettingsDialog() {
    const dialog = document.getElementById('settings-dialog');
    if (!dialog) return;
    renderSettingsStatus();
    syncThemeButtonsUI();
    if (!dialog.open) dialog.showModal();
  }

  function renderSettingsStatus() {
    const statusEl = document.getElementById('settings-connection-status');
    const pillEl = document.getElementById('settings-connection-pill');
    const syncEl = document.getElementById('settings-last-synced');
    const syncBtn = document.getElementById('settings-sync-btn');

    if (isOffline) {
      if (statusEl) statusEl.textContent = '未設定 GAS API，使用去識別化範例快照';
      if (pillEl) {
        pillEl.textContent = '離線預覽';
        pillEl.className = 'status-pill is-offline';
      }
      if (syncEl) syncEl.textContent = '離線快照';
      if (syncBtn) syncBtn.disabled = true;
    } else {
      if (statusEl) statusEl.textContent = '已連線至 GAS Web App（唯讀掃描）';
      if (pillEl) {
        pillEl.textContent = '雲端連線';
        pillEl.className = 'status-pill is-online';
      }
      if (syncEl) {
        const lastTs = client.getBootstrap()?.lastSyncedAt;
        syncEl.textContent = lastTs
          ? formatDateTime(lastTs)
          : '尚未同步';
      }
      if (syncBtn) syncBtn.disabled = false;
    }
  }

  function renderSearchResults() {
    const list = document.getElementById('search-results-list');
    if (!list) return;

    const limited = client.search(state.searchState.query, state.searchState.type);
    state.searchState.results = limited;
    if (state.searchState.selectedIdx >= limited.length) {
      state.searchState.selectedIdx = Math.max(0, limited.length - 1);
    }

    if (limited.length === 0) {
      list.innerHTML = `<div class="dash-empty">找不到符合「${escapeHtml(state.searchState.query)}」的項目。</div>`;
      document.getElementById('search-input')?.removeAttribute('aria-activedescendant');
      return;
    }

    list.innerHTML = limited.map((entry, idx) => {
      const n = entry.node;
      const isSelected = idx === state.searchState.selectedIdx;
      const actionLabel = n.type === 'folder' && !entry.isAlbumChild ? '瀏覽資料夾 →' : '開啟 ↗';
      return `
        <button type="button" id="search-opt-${idx}" role="option" aria-selected="${isSelected}" class="search-result-item ${isSelected ? 'is-selected' : ''}" data-search-idx="${idx}">
          <span class="search-item-icon" aria-hidden="true">${getTypeIcon(n.type, n.isShortcut)}</span>
          <span class="search-item-body">
            <span class="search-item-path">${escapeHtml(n.path || '根目錄')}</span>
            <span class="search-item-title">
              <span class="search-item-title-text">${escapeHtml(n.name)}</span>
              ${entry.inArchive ? `<span class="archive-pill">封存</span>` : ''}
            </span>
          </span>
          <span class="search-item-action">${actionLabel}</span>
        </button>
      `;
    }).join('');
    document.getElementById('search-input')?.setAttribute('aria-activedescendant', `search-opt-${state.searchState.selectedIdx}`);
  }

  function moveSearchSelection(delta) {
    const len = state.searchState.results.length;
    if (len === 0) return;
    state.searchState.selectedIdx = (state.searchState.selectedIdx + delta + len) % len;
    const list = document.getElementById('search-results-list');
    if (!list) return;
    list.querySelectorAll('.search-result-item').forEach((el, idx) => {
      const selected = idx === state.searchState.selectedIdx;
      el.classList.toggle('is-selected', selected);
      el.setAttribute('aria-selected', String(selected));
      if (selected) {
        document.getElementById('search-input')?.setAttribute('aria-activedescendant', el.id);
        el.scrollIntoView({ block: 'nearest' });
      }
    });
  }

  function activateSearchResult(idx) {
    const entry = state.searchState.results[idx];
    if (!entry) return;
    document.getElementById('search-dialog')?.close();

    const n = entry.node;
    if (n.type === 'folder' && !entry.isAlbumChild) {
      if (entry.inArchive) state.folderView.showArchive = true;
      navigateTo(`#drive/${encodeURIComponent(n.id)}`);
      return;
    }

    const safeUrl = sanitizeUrl(n.url);
    if (safeUrl !== '#') {
      client.trackFileAccess(n);
      window.open(safeUrl, '_blank', 'noopener,noreferrer');
    }
  }

  /* ========================================================================
     9. 主題系統（modern-web-guidance：meta color-scheme + system/light/dark）
     ======================================================================== */

  function initThemeSystem() {
    applyEffectiveTheme();
    state.mediaQueryDark.addEventListener('change', () => {
      applyEffectiveTheme();
    });
    window.addEventListener('storage', e => {
      if (e.key === STORAGE_KEYS.COLOR_SCHEME) {
        applyEffectiveTheme();
        syncThemeButtonsUI();
      }
    });
  }

  function getStoredColorScheme() {
    const v = browserStorage.getItem(STORAGE_KEYS.COLOR_SCHEME);
    return (v === 'light' || v === 'dark') ? v : null;
  }

  function getResolvedTheme() {
    const stored = getStoredColorScheme();
    if (stored) return stored;
    return state.mediaQueryDark.matches ? 'dark' : 'light';
  }

  function applyEffectiveTheme() {
    const stored = getStoredColorScheme();
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.setAttribute('content', stored || 'light dark');
    document.documentElement.dataset.theme = stored || (state.mediaQueryDark.matches ? 'dark' : 'light');
    if (window.PortalDashboard && typeof window.PortalDashboard.refreshChartTheme === 'function') {
      window.PortalDashboard.refreshChartTheme();
    }
  }

  function toggleThemeTwoState() {
    const currentRendered = getResolvedTheme();
    const target = currentRendered === 'dark' ? 'light' : 'dark';
    const systemPref = state.mediaQueryDark.matches ? 'dark' : 'light';
    if (target === systemPref) {
      browserStorage.removeItem(STORAGE_KEYS.COLOR_SCHEME);
    } else {
      browserStorage.setItem(STORAGE_KEYS.COLOR_SCHEME, target);
    }
    applyEffectiveTheme();
    syncThemeButtonsUI();
  }

  function setColorSchemePreference(choice) {
    if (choice === 'system') {
      browserStorage.removeItem(STORAGE_KEYS.COLOR_SCHEME);
    } else if (choice === 'light' || choice === 'dark') {
      browserStorage.setItem(STORAGE_KEYS.COLOR_SCHEME, choice);
    }
    applyEffectiveTheme();
    syncThemeButtonsUI();
  }

  function syncThemeButtonsUI() {
    const current = getStoredColorScheme() || 'system';
    document.querySelectorAll('[data-theme-choice]').forEach(btn => {
      btn.classList.toggle('is-active', btn.dataset.themeChoice === current);
    });
    const hint = document.getElementById('settings-system-hint');
    if (hint) {
      hint.textContent = `目前系統偏好：${state.mediaQueryDark.matches ? '深色' : '淺色'}`;
    }
  }

  /* ========================================================================
     10. 事件委派、跑馬燈、置頂輪播與輔助工具
     ======================================================================== */

  function bindStaticEvents() {
    document.getElementById('brand-home-btn')?.addEventListener('click', () => navigateTo('#'));
    document.getElementById('sidebar-collapse-btn')?.addEventListener('click', toggleSidebar);
    document.getElementById('topbar-toggle-sidebar')?.addEventListener('click', toggleSidebar);
    document.getElementById('sidebar-backdrop')?.addEventListener('click', closeMobileSidebar);
    document.getElementById('topbar-search-btn')?.addEventListener('click', () => openSearchDialog());
    document.getElementById('theme-toggle-btn')?.addEventListener('click', toggleThemeTwoState);
    document.getElementById('topbar-settings-btn')?.addEventListener('click', openSettingsDialog);

    document.getElementById('mobile-nav-home')?.addEventListener('click', () => navigateTo('#'));
    document.getElementById('mobile-nav-menu')?.addEventListener('click', toggleSidebar);
    document.getElementById('mobile-nav-fav')?.addEventListener('click', () => navigateTo('#favorites'));
    document.getElementById('mobile-nav-search')?.addEventListener('click', () => openSearchDialog());

    // 全域事件委派：導航、快捷搜尋、收藏、複製、檔案點擊追蹤、資料夾篩選
    document.addEventListener('click', e => {
      if (e.target.closest('#home-search-trigger')) {
        openSearchDialog();
        return;
      }

      const quickSearchBtn = e.target.closest('[data-quick-search-type]');
      if (quickSearchBtn) {
        openSearchDialog(quickSearchBtn.dataset.quickSearchType);
        return;
      }

      const navEl = e.target.closest('[data-nav]');
      if (navEl) {
        e.preventDefault();
        navigateTo(navEl.dataset.nav);
        return;
      }

      const lazyMoreBtn = e.target.closest('[data-lazy-more]');
      if (lazyMoreBtn) {
        e.preventDefault();
        triggerLazyFolderLoad(lazyMoreBtn.dataset.lazyMore, true);
        return;
      }

      const favBtn = e.target.closest('[data-fav-id]');
      if (favBtn) {
        e.preventDefault();
        e.stopPropagation();
        toggleFavorite(favBtn.dataset.favId);
        return;
      }

      const copyBtn = e.target.closest('[data-copy-url]');
      if (copyBtn) {
        e.preventDefault();
        e.stopPropagation();
        copyText(copyBtn.dataset.copyUrl);
        return;
      }

      const filterBtn = e.target.closest('[data-folder-filter]');
      if (filterBtn) {
        state.folderView.filterType = filterBtn.dataset.folderFilter;
        renderCurrentView();
        return;
      }

      const searchItem = e.target.closest('[data-search-idx]');
      if (searchItem) {
        activateSearchResult(Number(searchItem.dataset.searchIdx));
        return;
      }

      const trackLink = e.target.closest('a[data-track-id]');
      if (trackLink) {
        const item = client.findFileById(trackLink.dataset.trackId);
        if (item) client.trackFileAccess(item);
      }
    });

    document.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (!document.getElementById('passcode-dialog')?.open) {
          openSearchDialog();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key === '\\') {
        e.preventDefault();
        toggleSidebar();
      }
    });

    window.addEventListener('resize', () => {
      clearTimeout(state.resizeTimer);
      state.resizeTimer = setTimeout(initFavoritesMarquee, 120);
    });
  }

  function initFavoritesMarquee() {
    requestAnimationFrame(() => {
      document.querySelectorAll('.favorite-chip').forEach(chip => {
        const wrap = chip.querySelector('.fav-text-wrap');
        const text = chip.querySelector('.fav-text-marquee');
        if (!wrap || !text) return;
        const overflow = text.scrollWidth - wrap.clientWidth;
        if (overflow > 3) {
          text.style.setProperty('--scroll-dist', `-${overflow + 8}px`);
          text.classList.add('animate-marquee');
        } else {
          text.classList.remove('animate-marquee');
          text.style.removeProperty('--scroll-dist');
        }
      });
    });
  }

  function initHorizontalCarousel(carousel, prevBtn, nextBtn, opts) {
    if (!carousel) return;
    const hasMore = (opts && opts.hasMore) || (() => false);
    const onLoadMore = (opts && opts.onLoadMore) || (() => false);
    const controls = carousel.previousElementSibling?.querySelector('.carousel-nav-controls');
    const prefersReducedMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const updateBtns = () => {
      const more = hasMore();
      const maxScroll = carousel.scrollWidth - carousel.clientWidth;
      if (controls) controls.hidden = !more && maxScroll <= 4;
      const prevDisabled = carousel.scrollLeft <= 4;
      const nextDisabled = !more && (maxScroll <= 4 || carousel.scrollLeft >= maxScroll - 4);
      if (prevBtn) {
        const wasFocused = document.activeElement === prevBtn;
        prevBtn.disabled = prevDisabled;
        if (wasFocused && prevDisabled && nextBtn && !nextDisabled) nextBtn.focus();
      }
      if (nextBtn) {
        const wasFocused = document.activeElement === nextBtn;
        nextBtn.disabled = nextDisabled;
        if (wasFocused && nextDisabled && prevBtn && !prevDisabled) prevBtn.focus();
      }
    };

    const loadIfNearEnd = () => {
      if (carousel.scrollLeft <= 0) return;
      let guard = 0;
      while (hasMore() && carousel.scrollLeft + carousel.clientWidth >= carousel.scrollWidth - 120 && guard < 3) {
        if (!onLoadMore()) break;
        guard++;
      }
    };

    const scrollStep = () => Math.max(252, Math.floor(carousel.clientWidth * 0.75));
    const scrollBehavior = () => (prefersReducedMotion() ? 'auto' : 'smooth');

    prevBtn?.addEventListener('click', () => {
      carousel.scrollBy({ left: -scrollStep(), behavior: scrollBehavior() });
    });
    nextBtn?.addEventListener('click', () => {
      if (hasMore() && carousel.scrollLeft + carousel.clientWidth >= carousel.scrollWidth - scrollStep()) {
        onLoadMore();
      }
      carousel.scrollBy({ left: scrollStep(), behavior: scrollBehavior() });
      updateBtns();
    });
    carousel.addEventListener('scroll', () => {
      loadIfNearEnd();
      updateBtns();
    }, { passive: true });

    setTimeout(() => {
      // 超寬螢幕若首批卡片尚未滿版，先補齊到可向右滑動
      let guard = 0;
      while (hasMore() && carousel.scrollWidth <= carousel.clientWidth + 40 && guard < 3) {
        if (!onLoadMore()) break;
        guard++;
      }
      updateBtns();
    }, 60);

    let isDown = false;
    let startX = 0;
    let startScroll = 0;
    carousel.addEventListener('mousedown', e => {
      if (e.target.closest('button, a')) return;
      isDown = true;
      carousel.classList.add('is-dragging');
      startX = e.pageX - carousel.offsetLeft;
      startScroll = carousel.scrollLeft;
    });
    const stopDrag = () => {
      isDown = false;
      carousel.classList.remove('is-dragging');
    };
    carousel.addEventListener('mouseup', stopDrag);
    carousel.addEventListener('mouseleave', stopDrag);
    carousel.addEventListener('mousemove', e => {
      if (!isDown) return;
      e.preventDefault();
      carousel.scrollLeft = startScroll - (e.pageX - carousel.offsetLeft - startX) * 1.4;
    });
  }

  function initRecentCarousel(allFiles, initialCount, batchSize) {
    const carousel = document.getElementById('recent-carousel');
    if (!carousel) return;
    let shown = initialCount;
    const countLabel = document.getElementById('recent-count-label');

    initHorizontalCarousel(
      carousel,
      document.getElementById('recent-prev-btn'),
      document.getElementById('recent-next-btn'),
      {
        hasMore: () => shown < allFiles.length,
        onLoadMore: () => {
          if (shown >= allFiles.length) return false;
          const nextBatch = allFiles.slice(shown, shown + batchSize);
          if (!nextBatch.length) return false;
          carousel.insertAdjacentHTML(
            'beforeend',
            nextBatch.map(item => renderResourceCardHtml(item, { showPath: true })).join('')
          );
          shown += nextBatch.length;
          if (countLabel) countLabel.textContent = `已顯示 ${shown} / ${allFiles.length} 筆`;
          return true;
        }
      }
    );
  }

  function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    if (!sidebar) return;
    if (window.innerWidth < 768) {
      const open = sidebar.classList.toggle('open');
      backdrop?.classList.toggle('is-open', open);
    } else {
      sidebar.classList.toggle('collapsed');
      browserStorage.setItem(STORAGE_KEYS.SIDEBAR_COLLAPSED, sidebar.classList.contains('collapsed') ? 'true' : 'false');
    }
  }

  function closeMobileSidebar() {
    if (window.innerWidth < 768) {
      document.getElementById('sidebar')?.classList.remove('open');
      document.getElementById('sidebar-backdrop')?.classList.remove('is-open');
    }
  }

  function restoreSidebarCollapse() {
    if (window.innerWidth >= 768 && browserStorage.getItem(STORAGE_KEYS.SIDEBAR_COLLAPSED) === 'true') {
      document.getElementById('sidebar')?.classList.add('collapsed');
    }
  }

  function updateMobileNavState() {
    const { type } = state.route;
    document.getElementById('mobile-nav-home')?.classList.toggle('active', type === 'home');
    document.getElementById('mobile-nav-fav')?.classList.toggle('active', type === 'favorites');
  }

  function updateOfflineIndicators(offline) {
    const badge = document.getElementById('offline-badge');
    if (badge) badge.hidden = !offline;
  }

  function getDashboardModule(folder) {
    if (!window.PortalDashboard || typeof window.PortalDashboard.getModuleForFolder !== 'function') return null;
    return window.PortalDashboard.getModuleForFolder(folder);
  }

  function destroyChartsSafe() {
    if (window.PortalDashboard && typeof window.PortalDashboard.destroyCharts === 'function') {
      window.PortalDashboard.destroyCharts();
    }
  }

  function copyText(text) {
    if (!text || text === '#') return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast('已複製連結，可貼給同工分享'),
        () => showToast('無法複製連結，請手動複製')
      );
    } else {
      const input = document.createElement('input');
      input.value = text;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      showToast('已複製連結，可貼給同工分享');
    }
  }

  function bindViewTabsKeyboard(container) {
    const tablist = container.querySelector('.view-tabs');
    if (!tablist) return;
    tablist.addEventListener('keydown', e => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
      if (tabs.length < 2) return;
      e.preventDefault();
      const idx = tabs.indexOf(document.activeElement);
      const next = e.key === 'ArrowRight'
        ? tabs[(idx + 1) % tabs.length]
        : tabs[(idx - 1 + tabs.length) % tabs.length];
      if (next && next.id) {
        const targetId = next.id;
        navigateTo(next.dataset.nav);
        requestAnimationFrame(() => document.getElementById(targetId)?.focus());
      }
    });
  }

  function showToast(message) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    while (container.children.length >= 2) {
      container.firstElementChild.remove();
    }
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 0.18s';
      setTimeout(() => toast.remove(), 200);
    }, 2800);
  }

  function formatRelativeTime(iso) {
    if (!iso) return '';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    const now = Date.now();
    const diffMs = now - date.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);
    if (diffMin < 1) return '剛剛';
    if (diffMin < 60) return `${diffMin} 分鐘前`;
    if (diffHours < 24) return '今天';
    if (diffDays === 1) return '昨天';
    if (diffDays < 30) return `${diffDays} 天前`;
    return `${date.getFullYear()}/${String(date.getMonth() + 1).padStart(2, '0')}/${String(date.getDate()).padStart(2, '0')}`;
  }

  function formatDateTime(iso) {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return String(iso || '');
    return `${date.getFullYear()}/${String(date.getMonth() + 1).padStart(2, '0')}/${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function escapeAttr(str) {
    return escapeHtml(str);
  }
}(typeof window !== 'undefined' ? window : globalThis));
