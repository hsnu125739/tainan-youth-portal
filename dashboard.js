/**
 * 臺南市召會青少年服事入口網站 - 5 大歸屬型彈性子儀表板模組
 * 對外介面：window.PortalDashboard
 * 嚴格對齊 GAS backend JSON 契約，無別名與猜測性多格式防禦。
 */
(function (root) {
  'use strict';

  /* ==========================================================================
     1. 模組註冊表（新增子儀表板只需擴充此物件與對應 renderer）
     ========================================================================== */
  const DASHBOARD_MODULES = {
    calendar: {
      id: 'calendar',
      label: '青少年行事曆',
      shortLabel: '行事曆',
      folderName: null,
      folderId: null,
      description: '原表七日週次行事曆、每週固定服事與學校重要日程'
    },
    'church-life': {
      id: 'church-life',
      label: '召會生活統計',
      shortLabel: '召會生活',
      folderName: '1召會生活',
      folderId: null,
      description: '52 週出席趨勢、人群結構、照顧區／大區基數對比與受浸來源'
    },
    campus: {
      id: 'campus',
      label: '全臺南校園排',
      shortLabel: '校園排',
      folderName: '2校園經營',
      folderId: null,
      description: '活躍排統計、本週未點名警示、4 指標週趨勢與單一校園追蹤'
    },
    conference: {
      id: 'conference',
      label: '當期特會報名',
      shortLabel: '特會報名',
      folderName: '4寒暑假行動',
      folderId: null,
      description: '19 大區報名人數、身分佔比、性別結構與特會時間表摘要'
    },
    derong: {
      id: 'derong',
      label: '得榮少年趨勢',
      shortLabel: '得榮少年',
      folderName: '5得榮少年',
      folderId: null,
      description: '歷期人數與增減率、申請年日／年度分布、留存率與月平均'
    }
  };

  function getModuleForFolder(folder) {
    if (!folder) return null;
    const mods = Object.values(DASHBOARD_MODULES);
    for (let i = 0; i < mods.length; i += 1) {
      const m = mods[i];
      if (!m.folderName) continue;
      if (folder.name && folder.name === m.folderName) return m;
    }
    return null;
  }

  /* ==========================================================================
     2. 純函式工具（日期、數值、篩選、彙總、XSS 防護）
     ========================================================================== */
  const CATEGORY_LABELS = {
    senior: '高中',
    junior: '國中',
    community: '社區排'
  };

  const CALENDAR_DAY_LABELS = ['日', '一', '二', '三', '四', '五', '六'];

  const CALENDAR_DEFAULT_LEGEND = {
    staff: [
      { label: '得少', tone: 'derong' },
      { label: '特會、訓練', tone: 'conference' },
      { label: '成全聚會', tone: 'perfecting' },
      { label: '福音', tone: 'gospel' },
      { label: '召會行動', tone: 'church' },
      { label: '家長服事者相調', tone: 'parents' }
    ],
    youth: [
      { label: '得少', tone: 'derong' },
      { label: '特會、訓練', tone: 'conference' },
      { label: '成全聚會', tone: 'perfecting' },
      { label: '福音', tone: 'gospel' }
    ]
  };

  function classifyCalendarTone(title) {
    const t = String(title || '');
    if (/得榮|得少|生命成長園/.test(t)) return 'derong';
    if (/召會|同工訓練|國際華語/.test(t)) return 'church';
    if (/家長|服事團/.test(t)) return 'parents';
    if (/成全聚會|外出相調成全/.test(t)) return 'perfecting';
    if (/福音/.test(t)) return 'gospel';
    if (/PSRP|錄影訓練/.test(t)) return 'training';
    if (/特會|訓練|新生命之旅|海外相調/.test(t)) return 'conference';
    return 'neutral';
  }

  const HTML_ESCAPE_MAP = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  };

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch]);
  }

  function safeExternalUrl(url) {
    if (typeof url !== 'string') return '';
    const trimmed = url.trim();
    if (!trimmed) return '';
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    return '';
  }

  function round1(num) {
    return Math.round(num * 10) / 10;
  }

  function mean(values) {
    if (!Array.isArray(values) || values.length === 0) return 0;
    let sum = 0;
    let count = 0;
    for (let i = 0; i < values.length; i += 1) {
      const v = values[i];
      if (typeof v === 'number' && Number.isFinite(v)) {
        sum += v;
        count += 1;
      }
    }
    return count > 0 ? round1(sum / count) : 0;
  }

  function formatPct(value, total) {
    if (!Number.isFinite(total) || total <= 0) return 0;
    return round1((value / total) * 100);
  }

  function formatNumber(n) {
    if (!Number.isFinite(n)) return '—';
    return Number.isInteger(n) ? String(n) : n.toFixed(1);
  }

  function formatUpdatedAt(isoString) {
    if (!isoString) return '';
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${y}/${m}/${day} ${hh}:${mm}`;
  }

  function parseLocalDate(dateStr) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || ''));
    if (!match) return null;
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }

  function formatLocalDateStr(dateObj) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function getTodayLocalStr() {
    return formatLocalDateStr(new Date());
  }

  function buildWeeklySlotsFromRoutine(routineList) {
    const slots = {};
    if (!Array.isArray(routineList)) return slots;
    routineList.forEach((item) => {
      const d = String(item.day || '');
      const text = [item.time, item.title].filter(Boolean).join(' ').trim();
      if (!text) return;
      const targets = [];
      if (/主日|週日|星期日/.test(d)) targets.push(0);
      else if (/週一|星期一/.test(d)) targets.push(1);
      else if (/週二|星期二/.test(d)) targets.push(2);
      else if (/週三.*五/.test(d)) targets.push(3, 4, 5);
      else if (/週三|星期三/.test(d)) targets.push(3);
      else if (/週四|星期四/.test(d)) targets.push(4);
      else if (/週五|星期五/.test(d)) targets.push(5);
      else if (/週六|星期六/.test(d)) targets.push(6);
      else if (/平日/.test(d)) targets.push(1, 2, 3, 4, 5);
      targets.forEach((idx) => {
        if (!slots[idx]) slots[idx] = [];
        slots[idx].push(text);
      });
    });
    return slots;
  }

  /* ---------- 行事曆週次網格純計算（優先使用後端原表 grid，否則由 events 降級建表） ---------- */
  function resolveCalendarGrid(data, audience) {
    const aud = audience === 'youth' ? 'youth' : 'staff';
    const nativeGrid = data && data.grid && data.grid[aud];
    if (nativeGrid && Array.isArray(nativeGrid.weeks) && nativeGrid.weeks.length > 0) {
      return {
        weeklySlots: nativeGrid.weeklySlots || {},
        legend: Array.isArray(nativeGrid.legend) && nativeGrid.legend.length > 0
          ? nativeGrid.legend
          : CALENDAR_DEFAULT_LEGEND[aud],
        weeks: nativeGrid.weeks
      };
    }

    // 舊版 GAS 快取或離線快照降級：由 flat events 自動建立七日週次網格
    const allEvents = Array.isArray(data && data.events) ? data.events : [];
    const filtered = allEvents
      .filter((ev) => ev.audience === 'both' || ev.audience === aud)
      .map((ev) => {
        const s = parseLocalDate(ev.startDate);
        const e = parseLocalDate(ev.endDate || ev.startDate);
        return s && e ? { ...ev, _s: s, _e: e >= s ? e : s } : null;
      })
      .filter(Boolean)
      .sort((a, b) => a._s - b._s || a.title.localeCompare(b.title, 'zh-Hant'));

    const weeklySlots = aud === 'staff' ? buildWeeklySlotsFromRoutine(data && data.weeklyRoutine) : {};
    if (!filtered.length) {
      return { weeklySlots, legend: CALENDAR_DEFAULT_LEGEND[aud], weeks: [] };
    }

    const minDate = filtered[0]._s;
    const maxDate = filtered.reduce((acc, ev) => (ev._e > acc ? ev._e : acc), filtered[0]._e);
    const startSun = new Date(minDate.getFullYear(), minDate.getMonth(), minDate.getDate() - minDate.getDay());
    const endSat = new Date(maxDate.getFullYear(), maxDate.getMonth(), maxDate.getDate() + (6 - maxDate.getDay()));

    const weeks = [];
    let nextWeekNum = null;
    for (let cursor = new Date(startSun.getTime()); cursor <= endSat && weeks.length < 60; cursor.setDate(cursor.getDate() + 7)) {
      const weekStart = new Date(cursor.getTime());
      const weekEnd = new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate() + 6);
      const days = [];
      for (let d = 0; d < 7; d += 1) {
        const dt = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + d);
        days.push({
          date: formatLocalDateStr(dt),
          label: `${dt.getMonth() + 1}/${dt.getDate()}`,
          holiday: false
        });
      }

      const weekEvents = filtered.filter((ev) => ev._s <= weekEnd && ev._e >= weekStart);
      let weekNum = '';
      const labelEv = weekEvents.find((ev) => ev.weekLabel && ev._s >= weekStart);
      if (labelEv) {
        const m = /開學第(\d+)週/.exec(labelEv.weekLabel);
        if (m) {
          weekNum = m[1];
          nextWeekNum = Number(m[1]) + 1;
        } else {
          weekNum = labelEv.weekLabel;
        }
      } else if (nextWeekNum !== null) {
        weekNum = String(nextWeekNum);
        nextWeekNum += 1;
      }

      const lanes = [];
      const laneMasks = [];
      weekEvents.forEach((ev) => {
        const segStart = ev._s > weekStart ? ev._s : weekStart;
        const segEnd = ev._e < weekEnd ? ev._e : weekEnd;
        const col = Math.round((segStart.getTime() - weekStart.getTime()) / 86400000);
        const endCol = Math.round((segEnd.getTime() - weekStart.getTime()) / 86400000);
        const span = Math.max(1, Math.min(7 - col, endCol - col + 1));

        let placed = -1;
        for (let li = 0; li < lanes.length; li += 1) {
          let free = true;
          for (let c = col; c < col + span; c += 1) {
            if (laneMasks[li][c]) { free = false; break; }
          }
          if (free) { placed = li; break; }
        }
        if (placed === -1) {
          placed = lanes.length;
          lanes.push([]);
          laneMasks.push(new Array(7).fill(false));
        }
        for (let c = col; c < col + span; c += 1) laneMasks[placed][c] = true;
        lanes[placed].push({
          col,
          span,
          text: ev.title,
          tone: classifyCalendarTone(ev.title)
        });
      });

      weeks.push({ weekNum, days, lanes, schoolNote: '' });
    }

    return {
      weeklySlots,
      legend: CALENDAR_DEFAULT_LEGEND[aud],
      weeks
    };
  }

  /* ---------- 召會生活純計算 ---------- */
  function computeChurchLifeStats(data, segmentKey) {
    const seg = data && data.segmentData && data.segmentData[segmentKey];
    if (!seg) return null;
    const base = Number(seg.base) || 0;
    const w = seg.weekly || {};
    const lordsTableAvg = mean(w.lordsTable);
    const smallGroupAvg = mean(w.smallGroup);
    const homeVisitedAvg = mean(w.homeVisited);
    const churchLifeAvg = mean(w.churchLife);

    return {
      base,
      lordsTableAvg,
      lordsTablePct: formatPct(lordsTableAvg, base),
      smallGroupAvg,
      smallGroupPct: formatPct(smallGroupAvg, base),
      homeVisitedAvg,
      homeVisitedPct: formatPct(homeVisitedAvg, base),
      churchLifeAvg,
      churchLifePct: formatPct(churchLifeAvg, base)
    };
  }

  /* ---------- 校園排純計算 ---------- */
  function computeCampusView(data, category, selectedSchoolId) {
    const schools = Array.isArray(data && data.schools) ? data.schools : [];
    const activeSchools = schools.filter((s) => s.active);
    const filteredSchools = category === 'all'
      ? activeSchools
      : activeSchools.filter((s) => s.category === category);

    const weeks = Array.isArray(data && data.weeks) ? data.weeks : [];
    const bySchoolWeekly = (data && data.bySchoolWeekly) || {};

    // 單一真相來源：一律依篩選後學校的 bySchoolWeekly 即時彙總每週 4 指標
    const len = weeks.length;
    const weeklyTotals = {
      smallGroup: new Array(len).fill(0),
      friends: new Array(len).fill(0),
      prayer: new Array(len).fill(0),
      gospelVisit: new Array(len).fill(0)
    };
    for (let i = 0; i < filteredSchools.length; i += 1) {
      const records = bySchoolWeekly[filteredSchools[i].id] || [];
      const recordByWeek = new Map();
      for (let r = 0; r < records.length; r += 1) {
        recordByWeek.set(records[r].week, records[r]);
      }
      for (let wIdx = 0; wIdx < len; wIdx += 1) {
        const rec = recordByWeek.get(weeks[wIdx]);
        if (!rec || rec.paused) continue;
        weeklyTotals.smallGroup[wIdx] += Number(rec.smallGroup) || 0;
        weeklyTotals.friends[wIdx] += Number(rec.friends) || 0;
        weeklyTotals.prayer[wIdx] += Number(rec.prayer) || 0;
        weeklyTotals.gospelVisit[wIdx] += Number(rec.gospelVisit) || 0;
      }
    }

    let lastIdx = weeks.length - 1;
    while (lastIdx > 0 && (
      (Number(weeklyTotals.smallGroup[lastIdx]) || 0) === 0 &&
      (Number(weeklyTotals.friends[lastIdx]) || 0) === 0 &&
      (Number(weeklyTotals.prayer[lastIdx]) || 0) === 0 &&
      (Number(weeklyTotals.gospelVisit[lastIdx]) || 0) === 0
    )) {
      lastIdx -= 1;
    }
    const latestSmallGroup = lastIdx >= 0 ? Number(weeklyTotals.smallGroup[lastIdx]) || 0 : 0;
    const latestFriends = lastIdx >= 0 ? Number(weeklyTotals.friends[lastIdx]) || 0 : 0;
    const latestWeekLabel = lastIdx >= 0 ? (weeks[lastIdx] || '') : '';

    const unrolledAll = Array.isArray(data && data.unrolledSchools) ? data.unrolledSchools : [];
    const unrolledFiltered = category === 'all'
      ? unrolledAll
      : unrolledAll.filter((u) => u.category === category);

    const ranking = filteredSchools.map((s) => ({
      ...s,
      avgTotal: round1((Number(s.avgSmallGroup) || 0) + (Number(s.avgFriends) || 0))
    })).sort((a, b) => b.avgTotal - a.avgTotal);

    const resolvedSchoolId = filteredSchools.some((s) => s.id === selectedSchoolId)
      ? selectedSchoolId
      : (ranking[0] ? ranking[0].id : '');

    const schoolSeries = resolvedSchoolId ? (bySchoolWeekly[resolvedSchoolId] || []) : [];

    return {
      activeCount: filteredSchools.length,
      totalActiveCount: activeSchools.length,
      latestSmallGroup,
      latestFriends,
      latestTotal: latestSmallGroup + latestFriends,
      latestWeekLabel,
      unrolledFiltered,
      unrolledTotal: unrolledAll.length,
      weeks,
      weeklyTotals,
      ranking,
      selectedSchoolId: resolvedSchoolId,
      schoolSeries,
      filteredSchools
    };
  }

  /* ---------- 特會報名純計算 ---------- */
  function computeConferenceStats(data, sortMode) {
    const roles = Array.isArray(data && data.roles) ? data.roles : [];
    const districts = Array.isArray(data && data.districts) ? data.districts : [];

    const roleTotals = { youth: 0, leader: 0, staff: 0, parent: 0 };
    let brotherTotal = 0;
    let sisterTotal = 0;
    let roleSum = 0;

    for (let i = 0; i < roles.length; i += 1) {
      const r = roles[i];
      const b = Number(r.brother) || 0;
      const s = Number(r.sister) || 0;
      const sum = b + s;
      roleTotals[r.key] = sum;
      brotherTotal += b;
      sisterTotal += s;
      roleSum += sum;
    }

    const total = Number.isFinite(data && data.total) ? data.total : roleSum;
    const sortedDistricts = districts.slice().sort((a, b) => (
      sortMode === 'count' ? (b.count - a.count) || (a.number - b.number) : (a.number - b.number)
    ));

    return {
      total,
      roleTotals,
      brotherTotal,
      sisterTotal,
      brotherPct: formatPct(brotherTotal, brotherTotal + sisterTotal),
      sisterPct: formatPct(sisterTotal, brotherTotal + sisterTotal),
      sortedDistricts
    };
  }

  /* ---------- 得榮少年純計算 ---------- */
  function computeDerongStats(data) {
    const terms = Array.isArray(data && data.terms) ? data.terms : [];
    const tenureYears = Array.isArray(data && data.tenureYears) ? data.tenureYears : [];
    const retention = Array.isArray(data && data.retention) ? data.retention : [];

    const latestTerm = terms.length > 0 ? terms[terms.length - 1] : null;
    let totalTenure = 0;
    let weightedSum = 0;
    let threePlusCount = 0;
    const parsedBuckets = [];

    for (let i = 0; i < tenureYears.length; i += 1) {
      const item = tenureYears[i];
      const yrs = Number(item.years);
      const cnt = Number(item.count) || 0;
      if (!Number.isFinite(yrs) || cnt <= 0) continue;
      parsedBuckets.push({ yrs, cnt });
      totalTenure += cnt;
      weightedSum += yrs * cnt;
      if (yrs >= 3) threePlusCount += cnt;
    }

    parsedBuckets.sort((a, b) => a.yrs - b.yrs);

    // 計算中位數
    let medianYears = 0;
    if (totalTenure > 0) {
      const half = totalTenure / 2;
      let acc = 0;
      for (let i = 0; i < parsedBuckets.length; i += 1) {
        acc += parsedBuckets[i].cnt;
        if (acc >= half) {
          medianYears = parsedBuckets[i].yrs;
          break;
        }
      }
    }

    const avgYears = totalTenure > 0 ? round1(weightedSum / totalTenure) : 0;
    const threePlusPct = formatPct(threePlusCount, totalTenure);
    const latestRetention = retention.length > 0 ? retention[retention.length - 1] : null;

    return {
      latestTerm,
      latestCount: latestTerm ? Number(latestTerm.count) || 0 : 0,
      totalTenure,
      avgYears,
      medianYears,
      threePlusPct,
      latestRetention
    };
  }

  /* ==========================================================================
     3. Chart.js 主題與實例生命週期管理
     ========================================================================== */
  const chartEntries = [];

  function isDarkTheme() {
    if (typeof document === 'undefined') return false;
    const attr = document.documentElement.getAttribute('data-theme');
    if (attr === 'dark') return true;
    if (attr === 'light') return false;
    return typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  function readCssVar(name, fallback) {
    if (typeof document === 'undefined' || typeof getComputedStyle !== 'function') return fallback;
    const val = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return val || fallback;
  }

  function getChartTheme() {
    const dark = isDarkTheme();
    return {
      dark,
      text: readCssVar('--text-primary', dark ? '#e5e5e3' : '#2f2e2a'),
      muted: readCssVar('--text-muted', dark ? '#a8a8a3' : '#65635e'),
      grid: dark ? 'rgba(230, 230, 230, 0.11)' : 'rgba(55, 53, 47, 0.10)',
      cardBg: readCssVar('--bg-card', dark ? '#162032' : '#ffffff'),
      tooltipBg: dark ? '#2b2f38' : '#1f2329',
      tooltipText: '#f8fafc',
      tooltipBorder: dark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.2)',
      palette: dark
        ? ['#60a5fa', '#2dd4bf', '#f59e0b', '#fb7185', '#a78bfa', '#4ade80', '#94a3b8', '#818cf8']
        : ['#2383e2', '#0d9488', '#d97706', '#e11d48', '#7c3aed', '#16a34a', '#64748b', '#4338ca'],
      mutedBar: dark ? 'rgba(148, 163, 184, 0.45)' : 'rgba(100, 116, 139, 0.36)',
      warn: dark ? '#fb923c' : '#c2410c'
    };
  }

  function alphaHex(hex, alpha) {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return hex;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function destroyCharts(container) {
    for (let i = chartEntries.length - 1; i >= 0; i -= 1) {
      const entry = chartEntries[i];
      const match = !container || container === entry.container || container.contains(entry.container);
      if (match) {
        entry.chart.destroy();
        chartEntries.splice(i, 1);
      }
    }
  }

  function basePlugins(theme, showLegend) {
    return {
      legend: {
        display: showLegend !== false,
        position: 'top',
        align: 'start',
        labels: {
          color: theme.text,
          boxWidth: 10,
          boxHeight: 10,
          usePointStyle: true,
          pointStyle: 'circle',
          padding: 12,
          font: { size: 12, family: '-apple-system, BlinkMacSystemFont, "Noto Sans TC", sans-serif' }
        }
      },
      tooltip: {
        backgroundColor: theme.tooltipBg,
        titleColor: theme.tooltipText,
        bodyColor: theme.tooltipText,
        borderColor: theme.tooltipBorder,
        borderWidth: 1,
        padding: 10,
        cornerRadius: 8,
        displayColors: true,
        boxPadding: 4
      }
    };
  }

  function baseAxis(theme, opts) {
    const o = opts || {};
    const ticks = {
      color: theme.muted,
      font: { size: 11, family: '-apple-system, BlinkMacSystemFont, "Noto Sans TC", sans-serif' },
      padding: 6,
      maxRotation: o.maxRotation != null ? o.maxRotation : 0,
      autoSkip: o.autoSkip !== false
    };
    // 僅在明確提供 formatter 時設定 callback，避免 undefined 覆蓋 Chart.js CategoryScale 預設文字標籤
    if (typeof o.tickCallback === 'function') {
      ticks.callback = o.tickCallback;
    }
    return {
      grid: {
        display: o.grid !== false,
        color: theme.grid,
        drawTicks: false
      },
      border: { display: false },
      ticks
    };
  }

  function createChart(container, canvas, buildConfig) {
    if (!canvas || typeof Chart === 'undefined') return null;
    const theme = getChartTheme();
    const config = buildConfig(theme);
    const chart = new Chart(canvas, config);
    chartEntries.push({ chart, container, buildConfig });
    return chart;
  }

  function refreshChartTheme() {
    const theme = getChartTheme();
    for (let i = 0; i < chartEntries.length; i += 1) {
      const entry = chartEntries[i];
      const next = entry.buildConfig(theme);
      entry.chart.data = next.data;
      entry.chart.options = next.options;
      entry.chart.update('none');
    }
  }

  /* ==========================================================================
     4. 通用 DOM 渲染片段
     ========================================================================== */
  function renderSourceLink(url) {
    const safeUrl = safeExternalUrl(url);
    if (!safeUrl) return '';
    return `<a class="dash-source-link" href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer">開啟原始試算表 <span aria-hidden="true">↗</span></a>`;
  }

  function renderHeader(mod, response, extraTitle) {
    const title = extraTitle || mod.label;
    const updated = formatUpdatedAt(response && response.updatedAt);
    const metaText = updated ? `${mod.description} ・ 更新於 ${updated}` : mod.description;
    return `
      <header class="dash-header">
        <div class="dash-title-group">
          <h2 class="dash-title">${escapeHtml(title)}</h2>
          <p class="dash-meta">${escapeHtml(metaText)}</p>
        </div>
        ${renderSourceLink(response && response.sourceUrl)}
      </header>
    `;
  }

  function renderKpiCard(label, value, sub, warn) {
    return `
      <div class="dash-kpi-card${warn ? ' dash-kpi-card--warn' : ''}">
        <span class="dash-kpi-label">${escapeHtml(label)}</span>
        <strong class="dash-kpi-value dash-num">${escapeHtml(value)}</strong>
        ${sub ? `<span class="dash-kpi-sub">${escapeHtml(sub)}</span>` : ''}
      </div>
    `;
  }

  function renderEmpty(message, hint) {
    return `
      <div class="dash-empty" role="status">
        <p>${escapeHtml(message)}</p>
        ${hint ? `<span class="dash-meta">${escapeHtml(hint)}</span>` : ''}
      </div>
    `;
  }

  function renderLoading(container, moduleId) {
    if (!container) return;
    destroyCharts(container);
    const mod = DASHBOARD_MODULES[moduleId];
    const label = mod ? `載入「${mod.label}」中…` : '載入儀表板資料中…';
    container.innerHTML = `
      <section class="dash-root dash-skeleton" aria-busy="true" aria-label="${escapeHtml(label)}">
        <div class="dash-header">
          <div class="dash-title-group">
            <div class="dash-skeleton-line dash-skeleton-line--title"></div>
            <div class="dash-skeleton-line dash-skeleton-line--meta"></div>
          </div>
        </div>
        <div class="dash-kpi-grid">
          <div class="dash-skeleton-kpi"></div>
          <div class="dash-skeleton-kpi"></div>
          <div class="dash-skeleton-kpi"></div>
          <div class="dash-skeleton-kpi"></div>
        </div>
        <div class="dash-grid dash-grid--2">
          <div class="dash-skeleton-chart"></div>
          <div class="dash-skeleton-chart"></div>
        </div>
      </section>
    `;
  }

  function renderError(container, message, onRetry) {
    if (!container) return;
    destroyCharts(container);
    container.innerHTML = `
      <section class="dash-root">
        <div class="dash-error" role="alert">
          <p class="dash-alert-title">無法載入數據儀表板</p>
          <p class="dash-meta">${escapeHtml(message || '請檢查網路連線或稍後再試。')}</p>
          ${typeof onRetry === 'function' ? '<button type="button" class="dash-toggle-btn" data-action="dash-retry">重新載入</button>' : ''}
        </div>
      </section>
    `;
    if (typeof onRetry === 'function') {
      const btn = container.querySelector('[data-action="dash-retry"]');
      if (btn) btn.addEventListener('click', onRetry);
    }
  }

  function validateChartLibrary(container) {
    if (typeof Chart === 'undefined') {
      const note = document.createElement('div');
      note.className = 'dash-alert dash-alert--warn';
      note.textContent = '圖表元件（Chart.js）尚未載入，請確認網路連線或重新整理頁面。';
      container.prepend(note);
      return false;
    }
    return true;
  }

  /* ==========================================================================
     5. 子儀表板 1：行事曆（忠實呈現原始七日週次網格表格並微調質感）
     ========================================================================== */
  function escapeMultiline(text) {
    return escapeHtml(text).replace(/\r?\n/g, '<br>');
  }

  function renderCalendarLegend(legend, hasHolidays) {
    const items = Array.isArray(legend) ? legend : [];
    if (!items.length && !hasHolidays) return '';
    return `
      <div class="cal-legend" aria-label="色塊圖例">
        ${items.map((it) => `
          <span class="cal-legend-item">
            <span class="cal-legend-swatch cal-tone--${escapeHtml(it.tone || 'neutral')}" aria-hidden="true"></span>
            <span>${escapeHtml(it.label)}</span>
          </span>
        `).join('')}
        ${hasHolidays ? `
          <span class="cal-legend-item">
            <span class="cal-legend-swatch cal-swatch--holiday" aria-hidden="true"></span>
            <span>連假／假日</span>
          </span>
        ` : ''}
      </div>
    `;
  }

  function renderCalendarSheetTable(grid, termLabel, todayStr) {
    const weeks = Array.isArray(grid && grid.weeks) ? grid.weeks : [];
    if (!weeks.length) {
      return renderEmpty('尚未載入行事曆資料');
    }

    const slots = (grid && grid.weeklySlots) || {};
    const hasRoutine = CALENDAR_DAY_LABELS.some((_, idx) => Array.isArray(slots[idx]) && slots[idx].length > 0);
    const hasSchool = weeks.some((wk) => Boolean(wk.schoolNote && String(wk.schoolNote).trim()));
    const today = todayStr || getTodayLocalStr();

    const colgroupHtml = `
      <colgroup>
        <col class="cal-col-w-week">
        ${CALENDAR_DAY_LABELS.map(() => '<col class="cal-col-w-day">').join('')}
        ${hasSchool ? '<col class="cal-col-w-school">' : ''}
      </colgroup>
    `;

    const routineRowHtml = hasRoutine ? `
      <tr class="cal-row-routine">
        <th scope="row" class="cal-col-week-head cal-routine-head">每週<br>固定</th>
        ${CALENDAR_DAY_LABELS.map((_, idx) => {
          const items = Array.isArray(slots[idx]) ? slots[idx] : [];
          return `
            <td class="cal-routine-cell${idx === 0 || idx === 6 ? ' is-weekend' : ''}">
              ${items.map((txt) => `<div class="cal-routine-item">${escapeHtml(txt)}</div>`).join('')}
            </td>
          `;
        }).join('')}
        ${hasSchool ? '<th scope="col" rowspan="2" class="cal-col-school-head">學校行事曆</th>' : ''}
      </tr>
    ` : '';

    const weekdayRowHtml = `
      <tr class="cal-row-weekdays">
        <th scope="col" class="cal-col-week-head">開學<br>週次</th>
        ${CALENDAR_DAY_LABELS.map((lbl, idx) => `
          <th scope="col" class="cal-day-head${idx === 0 || idx === 6 ? ' is-weekend' : ''}">${lbl}</th>
        `).join('')}
        ${!hasRoutine && hasSchool ? '<th scope="col" class="cal-col-school-head">學校行事曆</th>' : ''}
      </tr>
    `;

    const bodyRowsHtml = weeks.map((wk) => {
      const days = Array.isArray(wk.days) ? wk.days : [];
      const lanes = Array.isArray(wk.lanes) ? wk.lanes : [];
      const laneCount = Math.max(1, lanes.length);
      const rowCount = 1 + laneCount;
      const isCurrentWeek = days.some((d) => d && d.date === today);

      const weekRowHtml = `
        <tr class="cal-row-dates${isCurrentWeek ? ' is-current-week' : ''}">
          <th scope="rowgroup" rowspan="${rowCount}" class="cal-col-week dash-num${isCurrentWeek ? ' is-current-week' : ''}">${escapeHtml(wk.weekNum || '')}</th>
          ${CALENDAR_DAY_LABELS.map((_, idx) => {
            const d = days[idx] || {};
            const isToday = Boolean(d.date && d.date === today);
            const isMonthStart = Boolean(d.date && d.date.endsWith('-01'));
            const cls = [
              'cal-date-cell',
              'dash-num',
              idx === 0 || idx === 6 ? 'is-weekend' : '',
              d.holiday ? 'is-holiday' : '',
              isMonthStart ? 'is-month-start' : '',
              isToday ? 'is-today' : ''
            ].filter(Boolean).join(' ');
            const labelHtml = isToday
              ? `<span class="cal-today-badge">${escapeHtml(d.label || '')}</span>`
              : escapeHtml(d.label || '');
            return `<td class="${cls}">${labelHtml}</td>`;
          }).join('')}
          ${hasSchool ? `<td rowspan="${rowCount}" class="cal-col-school">${wk.schoolNote ? escapeMultiline(wk.schoolNote) : ''}</td>` : ''}
        </tr>
      `;

      // 以佔位矩陣正確處理同行 colspan 與跨列 rowSpan
      const occupied = Array.from({ length: laneCount }, () => new Array(7).fill(false));
      const eventRows = [];

      for (let li = 0; li < laneCount; li += 1) {
        const lane = Array.isArray(lanes[li]) ? lanes[li] : [];
        const byCol = new Array(7).fill(null);
        lane.forEach((ev) => {
          const c = Number(ev.col);
          if (c >= 0 && c < 7 && !byCol[c]) byCol[c] = ev;
        });

        const isLastLane = li === laneCount - 1;
        const cells = [];
        for (let c = 0; c < 7; c += 1) {
          if (occupied[li][c]) continue;
          const ev = byCol[c];
          if (ev) {
            const span = Math.max(1, Math.min(7 - c, Number(ev.span) || 1));
            const rSpan = Math.max(1, Math.min(laneCount - li, Number(ev.rowSpan) || 1));
            for (let lr = li; lr < li + rSpan; lr += 1) {
              for (let cc = c; cc < c + span; cc += 1) occupied[lr][cc] = true;
            }
            const reachesEnd = (li + rSpan) === laneCount;
            const tone = escapeHtml(ev.tone || 'neutral');
            const textStr = String(ev.text || '');
            const cellCls = [
              'cal-event-cell',
              `cal-tone--${tone}`,
              !textStr ? 'is-continuation' : '',
              reachesEnd ? 'is-week-end' : ''
            ].filter(Boolean).join(' ');
            const attrs = [
              span > 1 ? `colspan="${span}"` : '',
              rSpan > 1 ? `rowspan="${rSpan}"` : '',
              textStr ? `title="${escapeHtml(textStr.replace(/\r?\n/g, ' '))}"` : ''
            ].filter(Boolean).join(' ');
            cells.push(`<td ${attrs} class="${cellCls}">${textStr ? `<div class="cal-event-text">${escapeMultiline(textStr)}</div>` : ''}</td>`);
          } else {
            cells.push(`<td class="cal-empty-cell${isLastLane ? ' is-week-end' : ''}"></td>`);
          }
        }
        eventRows.push(`<tr class="cal-row-events${isCurrentWeek ? ' is-current-week' : ''}${isLastLane ? ' is-week-end' : ''}">${cells.join('')}</tr>`);
      }

      return weekRowHtml + eventRows.join('');
    }).join('');

    return `
      <div class="cal-sheet-wrap" role="region" tabindex="0" aria-label="${escapeHtml(termLabel)}七日週次行事曆表格">
        <table class="cal-sheet-table">
          ${colgroupHtml}
          <thead>
            ${routineRowHtml}
            ${weekdayRowHtml}
          </thead>
          <tbody>
            ${bodyRowsHtml}
          </tbody>
        </table>
      </div>
    `;
  }

  function mountCalendar(container, response, config) {
    const opts = config || {};
    const state = {
      audience: 'staff',
      expanded: Boolean(opts.startExpanded)
    };

    function paint() {
      const data = (response && response.data) || {};
      const todayStr = opts.todayStr || getTodayLocalStr();
      const grid = resolveCalendarGrid(data, state.audience);
      const termLabel = data.term ? `${data.term} 行事曆` : DASHBOARD_MODULES.calendar.label;
      const updated = formatUpdatedAt(response && response.updatedAt);
      const hasHolidays = grid.weeks.some((wk) => (wk.days || []).some((d) => d && d.holiday));
      const hasToday = grid.weeks.some((wk) => (wk.days || []).some((d) => d && d.date === todayStr));

      const toolbarHtml = `
        <div class="cal-toolbar">
          <div class="cal-toolbar-left">
            <div class="dash-segmented" role="group" aria-label="行事曆版本切換">
              <button type="button" class="dash-seg-btn${state.audience === 'staff' ? ' is-active' : ''}" data-cal-audience="staff" aria-pressed="${state.audience === 'staff'}">服事者完整版</button>
              <button type="button" class="dash-seg-btn${state.audience === 'youth' ? ' is-active' : ''}" data-cal-audience="youth" aria-pressed="${state.audience === 'youth'}">青少年版</button>
            </div>
            ${renderCalendarLegend(grid.legend, hasHolidays)}
          </div>
          <div class="cal-toolbar-actions">
            ${hasToday ? '<button type="button" class="dash-toggle-btn" data-cal-jump-today>移至本週</button>' : ''}
            ${!opts.startExpanded ? `
              <button type="button" class="dash-toggle-btn" data-cal-expand aria-expanded="${state.expanded}">
                ${state.expanded ? '收合捲動檢視' : '展開全表'}
              </button>
            ` : ''}
          </div>
        </div>
        <p class="cal-scroll-hint">左右滑動檢視完整七日行事曆</p>
      `;

      const tableHtml = renderCalendarSheetTable(grid, termLabel, todayStr);

      if (opts.homeMode) {
        container.innerHTML = `
          <div class="cal-home">
            <div class="dash-header">
              <div class="dash-title-group">
                <span class="dash-meta">${escapeHtml(termLabel)}${updated ? ` ・ 更新於 ${updated}` : ''}</span>
              </div>
              ${renderSourceLink(response && response.sourceUrl)}
            </div>
            ${toolbarHtml}
            ${tableHtml}
          </div>
        `;
      } else {
        container.innerHTML = `
          <section class="dash-root">
            ${renderHeader(DASHBOARD_MODULES.calendar, response, termLabel)}
            ${toolbarHtml}
            ${tableHtml}
          </section>
        `;
      }

      const wrap = container.querySelector('.cal-sheet-wrap');
      if (wrap && state.expanded) wrap.classList.add('is-expanded');

      container.querySelectorAll('[data-cal-audience]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.audience = btn.getAttribute('data-cal-audience');
          paint();
        });
      });

      const expandBtn = container.querySelector('[data-cal-expand]');
      if (expandBtn && wrap) {
        expandBtn.addEventListener('click', () => {
          state.expanded = !state.expanded;
          wrap.classList.toggle('is-expanded', state.expanded);
          expandBtn.setAttribute('aria-expanded', String(state.expanded));
          expandBtn.textContent = state.expanded ? '收合捲動檢視' : '展開全表';
        });
      }

      const jumpBtn = container.querySelector('[data-cal-jump-today]');
      if (jumpBtn) {
        jumpBtn.addEventListener('click', () => {
          const target = container.querySelector('.cal-row-dates.is-current-week');
          if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
      }
    }

    paint();
  }

  function renderHomeCalendar(container, response) {
    if (!container) return;
    destroyCharts(container);
    if (!response || !response.data) {
      container.innerHTML = renderEmpty('尚未載入行事曆資料');
      return;
    }
    mountCalendar(container, response, {
      homeMode: true,
      startExpanded: false
    });
  }

  /* ==========================================================================
     6. 子儀表板 2：1召會生活（church-life）
     ========================================================================== */
  function renderChurchLife(container, response) {
    const data = response && response.data;
    if (!data || !data.segmentData) {
      container.innerHTML = `<section class="dash-root">${renderHeader(DASHBOARD_MODULES['church-life'], response)}${renderEmpty('尚無召會生活統計資料')}</section>`;
      return;
    }

    const metrics = Array.isArray(data.metrics) ? data.metrics : [];
    const segments = Array.isArray(data.segments) ? data.segments : [];
    const state = {
      segment: segments[0] ? segments[0].key : 'all',
      selectedMetrics: metrics.slice(0, 3).map((m) => m.key),
      areaView: 'careZones'
    };

    function paint() {
      destroyCharts(container);
      const stats = computeChurchLifeStats(data, state.segment);
      if (!stats) {
        container.innerHTML = renderEmpty('找不到對應切面的統計資料');
        return;
      }

      const activeSegObj = segments.find((s) => s.key === state.segment);
      const segLabel = activeSegObj ? activeSegObj.label : state.segment;

      container.innerHTML = `
        <section class="dash-root">
          ${renderHeader(DASHBOARD_MODULES['church-life'], response)}
          <div class="dash-kpi-grid">
            ${renderKpiCard(`${segLabel}基數`, formatNumber(stats.base), data.periodLabel || '')}
            ${renderKpiCard('主日平均', formatNumber(stats.lordsTableAvg), `達成率 ${stats.lordsTablePct}%`)}
            ${renderKpiCard('小排平均', formatNumber(stats.smallGroupAvg), `達成率 ${stats.smallGroupPct}%`)}
            ${renderKpiCard('家聚會受訪平均', formatNumber(stats.homeVisitedAvg), `達成率 ${stats.homeVisitedPct}%`)}
            ${renderKpiCard('召會生活平均', formatNumber(stats.churchLifeAvg), `達成率 ${stats.churchLifePct}%`)}
          </div>

          <div class="dash-toolbar">
            <div class="dash-filter-group">
              <label class="dash-filter-label" for="cl-segment-select">人群切面</label>
              <select id="cl-segment-select" class="dash-select" data-cl-segment>
                ${segments.map((s) => `<option value="${escapeHtml(s.key)}"${s.key === state.segment ? ' selected' : ''}>${escapeHtml(s.label)}</option>`).join('')}
              </select>
            </div>
            <div class="dash-chip-group" role="group" aria-label="聚會指標篩選（可複選）">
              ${metrics.map((m) => {
                const active = state.selectedMetrics.includes(m.key);
                return `<button type="button" class="dash-chip${active ? ' is-active' : ''}" data-cl-metric="${escapeHtml(m.key)}" aria-pressed="${active}">${escapeHtml(m.label)}</button>`;
              }).join('')}
            </div>
          </div>

          <div class="dash-grid dash-grid--2">
            <article class="dash-card dash-card--wide">
              <div class="dash-card-head">
                <h3 class="dash-card-title">${escapeHtml(segLabel)} ${Array.isArray(data.weeks) && data.weeks.length > 0 ? `${data.weeks.length} 週` : '每週'}聚會趨勢</h3>
                <span class="dash-card-sub">已選 ${state.selectedMetrics.length} 項指標</span>
              </div>
              <div class="dash-chart-wrap dash-chart-wrap--lg"><canvas data-chart="cl-weekly"></canvas></div>
            </article>

            <article class="dash-card">
              <div class="dash-card-head">
                <h3 class="dash-card-title">當期人群結構</h3>
                <span class="dash-card-sub">國高中／聖徒福友／性別／得少</span>
              </div>
              <div class="dash-comp-grid">
                <div class="dash-comp-item"><span class="dash-card-sub">國高中</span><div class="dash-chart-wrap dash-chart-wrap--sm"><canvas data-chart="cl-comp-stage"></canvas></div></div>
                <div class="dash-comp-item"><span class="dash-card-sub">聖徒／福友</span><div class="dash-chart-wrap dash-chart-wrap--sm"><canvas data-chart="cl-comp-identity"></canvas></div></div>
                <div class="dash-comp-item"><span class="dash-card-sub">弟兄／姊妹</span><div class="dash-chart-wrap dash-chart-wrap--sm"><canvas data-chart="cl-comp-gender"></canvas></div></div>
                <div class="dash-comp-item"><span class="dash-card-sub">得榮少年</span><div class="dash-chart-wrap dash-chart-wrap--sm"><canvas data-chart="cl-comp-derong"></canvas></div></div>
              </div>
            </article>

            <article class="dash-card">
              <div class="dash-card-head">
                <h3 class="dash-card-title">基數 vs 主日 vs 家聚會</h3>
                <div class="dash-segmented" role="group" aria-label="區域層級切換">
                  <button type="button" class="dash-seg-btn${state.areaView === 'careZones' ? ' is-active' : ''}" data-cl-area="careZones" aria-pressed="${state.areaView === 'careZones'}">5 照顧區</button>
                  <button type="button" class="dash-seg-btn${state.areaView === 'districts' ? ' is-active' : ''}" data-cl-area="districts" aria-pressed="${state.areaView === 'districts'}">19 大區</button>
                </div>
              </div>
              <div class="dash-chart-wrap"><canvas data-chart="cl-area"></canvas></div>
            </article>

            <article class="dash-card">
              <div class="dash-card-head">
                <h3 class="dash-card-title">跨期聚會對比</h3>
                <span class="dash-card-sub">${escapeHtml((data.termComparison && data.termComparison.terms || []).join(' / '))}</span>
              </div>
              <div class="dash-chart-wrap"><canvas data-chart="cl-terms"></canvas></div>
            </article>

            <article class="dash-card">
              <div class="dash-card-head">
                <h3 class="dash-card-title">受浸來源構成</h3>
                <span class="dash-card-sub">堆疊人數</span>
              </div>
              <div class="dash-chart-wrap"><canvas data-chart="cl-baptism"></canvas></div>
            </article>
          </div>
        </section>
      `;

      // 綁定互動
      const segSelect = container.querySelector('[data-cl-segment]');
      if (segSelect) {
        segSelect.addEventListener('change', () => {
          state.segment = segSelect.value;
          paint();
        });
      }

      container.querySelectorAll('[data-cl-metric]').forEach((chip) => {
        chip.addEventListener('click', () => {
          const key = chip.getAttribute('data-cl-metric');
          const idx = state.selectedMetrics.indexOf(key);
          if (idx >= 0) {
            if (state.selectedMetrics.length === 1) return; // 至少保留一項指標
            state.selectedMetrics.splice(idx, 1);
          } else {
            state.selectedMetrics.push(key);
          }
          paint();
        });
      });

      container.querySelectorAll('[data-cl-area]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.areaView = btn.getAttribute('data-cl-area');
          paint();
        });
      });

      if (!validateChartLibrary(container)) return;

      // 圖表 1：52 週趨勢折線圖
      const weeklyCanvas = container.querySelector('[data-chart="cl-weekly"]');
      const segWeekly = (data.segmentData[state.segment] && data.segmentData[state.segment].weekly) || {};
      createChart(container, weeklyCanvas, (theme) => ({
        type: 'line',
        data: {
          labels: data.weeks || [],
          datasets: state.selectedMetrics.map((mKey) => {
            const mIdx = metrics.findIndex((m) => m.key === mKey);
            const mObj = metrics[mIdx];
            const color = theme.palette[(mIdx >= 0 ? mIdx : 0) % theme.palette.length];
            return {
              label: mObj ? mObj.label : mKey,
              data: segWeekly[mKey] || [],
              borderColor: color,
              backgroundColor: alphaHex(color, 0.14),
              borderWidth: 2,
              pointRadius: 0,
              pointHoverRadius: 4,
              tension: 0.25,
              spanGaps: true
            };
          })
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: basePlugins(theme, true),
          scales: {
            x: baseAxis(theme, { grid: false, maxRotation: 0 }),
            y: { ...baseAxis(theme), beginAtZero: true }
          }
        }
      }));

      // 圖表 2：人群結構 4 張小環圈圖
      const compMap = [
        { key: 'stage', selector: '[data-chart="cl-comp-stage"]' },
        { key: 'identity', selector: '[data-chart="cl-comp-identity"]' },
        { key: 'gender', selector: '[data-chart="cl-comp-gender"]' },
        { key: 'derong', selector: '[data-chart="cl-comp-derong"]' }
      ];
      compMap.forEach((cm, offset) => {
        const items = (data.composition && data.composition[cm.key]) || [];
        const cEl = container.querySelector(cm.selector);
        if (!items.length || !cEl) return;
        createChart(container, cEl, (theme) => ({
          type: 'doughnut',
          data: {
            labels: items.map((it) => it.label),
            datasets: [{
              data: items.map((it) => it.count),
              backgroundColor: [theme.palette[(offset * 2) % theme.palette.length], theme.palette[(offset * 2 + 1) % theme.palette.length]],
              borderColor: theme.cardBg,
              borderWidth: 2
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '62%',
            plugins: {
              ...basePlugins(theme, true),
              legend: {
                ...basePlugins(theme, true).legend,
                position: 'bottom',
                labels: {
                  ...basePlugins(theme, true).legend.labels,
                  boxWidth: 8,
                  boxHeight: 8,
                  padding: 5,
                  font: { size: 10.5, family: '-apple-system, BlinkMacSystemFont, "Noto Sans TC", sans-serif' }
                }
              }
            }
          }
        }));
      });

      // 圖表 3：照顧區 / 大區基數對比
      const areaRows = state.areaView === 'careZones' ? (data.careZones || []) : (data.districts || []);
      const areaCanvas = container.querySelector('[data-chart="cl-area"]');
      createChart(container, areaCanvas, (theme) => ({
        type: 'bar',
        data: {
          labels: areaRows.map((r) => r.name),
          datasets: [
            { label: '基數', data: areaRows.map((r) => r.base), backgroundColor: theme.mutedBar, borderRadius: 4 },
            { label: '主日', data: areaRows.map((r) => r.lordsTable), backgroundColor: theme.palette[0], borderRadius: 4 },
            { label: '家聚會', data: areaRows.map((r) => r.homeMeeting), backgroundColor: theme.palette[1], borderRadius: 4 }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: basePlugins(theme, true),
          scales: {
            x: baseAxis(theme, { grid: false, maxRotation: state.areaView === 'districts' ? 45 : 0, autoSkip: false }),
            y: { ...baseAxis(theme), beginAtZero: true }
          }
        }
      }));

      // 圖表 4：跨期對比
      const tc = data.termComparison || { terms: [] };
      const termsCanvas = container.querySelector('[data-chart="cl-terms"]');
      createChart(container, termsCanvas, (theme) => ({
        type: 'bar',
        data: {
          labels: tc.terms || [],
          datasets: [
            { label: '主日', data: tc.lordsTable || [], backgroundColor: theme.palette[0], borderRadius: 4 },
            { label: '小排', data: tc.smallGroup || [], backgroundColor: theme.palette[1], borderRadius: 4 },
            { label: '家聚會', data: tc.homeMeeting || [], backgroundColor: theme.palette[2], borderRadius: 4 },
            { label: '召會生活', data: tc.churchLife || [], backgroundColor: theme.palette[4], borderRadius: 4 }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: basePlugins(theme, true),
          scales: {
            x: baseAxis(theme, { grid: false }),
            y: { ...baseAxis(theme), beginAtZero: true }
          }
        }
      }));

      // 圖表 5：受浸來源堆疊圖
      const bs = data.baptismSources || { terms: [], series: [] };
      const baptismCanvas = container.querySelector('[data-chart="cl-baptism"]');
      createChart(container, baptismCanvas, (theme) => ({
        type: 'bar',
        data: {
          labels: bs.terms || [],
          datasets: (bs.series || []).map((s, idx) => ({
            label: s.label,
            data: s.values || [],
            backgroundColor: theme.palette[idx % theme.palette.length],
            borderRadius: 2
          }))
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: basePlugins(theme, true),
          scales: {
            x: { ...baseAxis(theme, { grid: false }), stacked: true },
            y: { ...baseAxis(theme), stacked: true, beginAtZero: true }
          }
        }
      }));
    }

    paint();
  }

  /* ==========================================================================
     7. 子儀表板 3：2校園經營（campus）
     ========================================================================== */
  function renderCampus(container, response) {
    const data = response && response.data;
    if (!data || !Array.isArray(data.schools)) {
      container.innerHTML = `<section class="dash-root">${renderHeader(DASHBOARD_MODULES.campus, response)}${renderEmpty('尚無校園排統計資料')}</section>`;
      return;
    }

    const state = {
      category: 'all',
      schoolId: data.schools[0] ? data.schools[0].id : ''
    };

    function paint() {
      destroyCharts(container);
      const view = computeCampusView(data, state.category, state.schoolId);
      state.schoolId = view.selectedSchoolId;
      const selectedSchool = view.filteredSchools.find((s) => s.id === state.schoolId);
      const pausedWeeks = view.schoolSeries.filter((r) => r.paused).map((r) => r.week);

      const alertHtml = view.unrolledFiltered.length > 0
        ? `
          <div class="dash-alert dash-alert--warn" role="status">
            <div class="dash-alert-title">⚠️ 本週尚未點名校園（${view.unrolledFiltered.length} 校）</div>
            <div class="dash-alert-meta">對應週次：${escapeHtml(data.unrolledWeekDate || '最新一週')}</div>
            <div class="dash-badge-list">
              ${view.unrolledFiltered.map((u) => `<span class="dash-badge dash-badge--warn">${escapeHtml(u.name)}（${escapeHtml(CATEGORY_LABELS[u.category] || u.category)}）</span>`).join('')}
            </div>
          </div>
        `
        : `
          <div class="dash-alert" role="status">
            <div class="dash-alert-title">目前篩選範圍皆已完成點名</div>
            <div class="dash-alert-meta">對應週次：${escapeHtml(data.unrolledWeekDate || '最新一週')}</div>
          </div>
        `;

      const rankingHeight = Math.max(240, view.ranking.length * 26);

      container.innerHTML = `
        <section class="dash-root">
          ${renderHeader(DASHBOARD_MODULES.campus, response)}
          <div class="dash-kpi-grid">
            ${renderKpiCard('活躍排數', String(view.activeCount), state.category === 'all' ? `${data.termLabel || ''} 高中/國中/社區排` : `${CATEGORY_LABELS[state.category]}（總計 ${view.totalActiveCount}）`)}
            ${renderKpiCard('最新週總人數', String(view.latestTotal), `${view.latestWeekLabel ? view.latestWeekLabel + ' · ' : ''}小排 ${view.latestSmallGroup} ＋ 福友 ${view.latestFriends}`)}
            ${renderKpiCard('福音朋友人數', String(view.latestFriends), view.latestWeekLabel || '最新有紀錄週次')}
            ${renderKpiCard('尚未點名校數', String(view.unrolledFiltered.length), data.unrolledWeekDate || '', view.unrolledFiltered.length > 0)}
          </div>

          ${alertHtml}

          <div class="dash-toolbar">
            <div class="dash-segmented" role="group" aria-label="校園分類篩選">
              <button type="button" class="dash-seg-btn${state.category === 'all' ? ' is-active' : ''}" data-camp-cat="all" aria-pressed="${state.category === 'all'}">全部</button>
              <button type="button" class="dash-seg-btn${state.category === 'senior' ? ' is-active' : ''}" data-camp-cat="senior" aria-pressed="${state.category === 'senior'}">高中</button>
              <button type="button" class="dash-seg-btn${state.category === 'junior' ? ' is-active' : ''}" data-camp-cat="junior" aria-pressed="${state.category === 'junior'}">國中</button>
              <button type="button" class="dash-seg-btn${state.category === 'community' ? ' is-active' : ''}" data-camp-cat="community" aria-pressed="${state.category === 'community'}">社區排</button>
            </div>
            <div class="dash-filter-group">
              <label class="dash-filter-label" for="camp-school-select">單一校園追蹤</label>
              <select id="camp-school-select" class="dash-select" data-camp-school${view.filteredSchools.length === 0 ? ' disabled' : ''}>
                ${view.filteredSchools.length === 0
                  ? '<option value="" disabled selected>無符合分類之校園</option>'
                  : view.filteredSchools.map((s) => `<option value="${escapeHtml(s.id)}"${s.id === state.schoolId ? ' selected' : ''}>${escapeHtml(s.name)}（${escapeHtml(CATEGORY_LABELS[s.category] || s.category)}）</option>`).join('')}
              </select>
            </div>
          </div>

          <div class="dash-grid dash-grid--2">
            <article class="dash-card dash-card--wide">
              <div class="dash-card-head">
                <h3 class="dash-card-title">每週 4 指標趨勢</h3>
                <span class="dash-card-sub">小排參加／福音朋友／校園禱告／福音出訪</span>
              </div>
              ${view.filteredSchools.length === 0
                ? renderEmpty('目前分類尚無活躍校園排資料', '請切換至其他分類檢視。')
                : '<div class="dash-chart-wrap dash-chart-wrap--lg"><canvas data-chart="camp-weekly"></canvas></div>'}
            </article>

            <article class="dash-card">
              <div class="dash-card-head">
                <h3 class="dash-card-title">各校平均人數排行</h3>
                <span class="dash-card-sub">小排 ＋ 福友平均</span>
              </div>
              ${view.ranking.length === 0
                ? renderEmpty('無符合分類之校園排行')
                : `<div class="dash-chart-wrap" style="height:${rankingHeight}px"><canvas data-chart="camp-ranking"></canvas></div>`}
            </article>

            <article class="dash-card">
              <div class="dash-card-head">
                <h3 class="dash-card-title">${escapeHtml(selectedSchool ? `${selectedSchool.name} 近週追蹤` : '單一校園近週追蹤')}</h3>
                <span class="dash-card-sub">${view.filteredSchools.length === 0 ? '無可追蹤校園' : (pausedWeeks.length ? `暫停週次：${escapeHtml(pausedWeeks.join('、'))}` : '無暫停週次')}</span>
              </div>
              ${view.filteredSchools.length === 0
                ? renderEmpty('目前分類尚無單一校園追蹤資料')
                : `<div class="dash-chart-wrap"><canvas data-chart="camp-school"></canvas></div>`}
              ${pausedWeeks.length ? `<div class="dash-badge-list">${pausedWeeks.map((pw) => `<span class="dash-badge dash-badge--muted">⏸ ${escapeHtml(pw)} 小排暫停</span>`).join('')}</div>` : ''}
            </article>
          </div>
        </section>
      `;

      container.querySelectorAll('[data-camp-cat]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.category = btn.getAttribute('data-camp-cat');
          paint();
        });
      });

      const schoolSel = container.querySelector('[data-camp-school]');
      if (schoolSel) {
        schoolSel.addEventListener('change', () => {
          state.schoolId = schoolSel.value;
          paint();
        });
      }

      if (view.filteredSchools.length === 0) return;
      if (!validateChartLibrary(container)) return;

      // 圖表 1：4 指標週趨勢
      createChart(container, container.querySelector('[data-chart="camp-weekly"]'), (theme) => ({
        type: 'line',
        data: {
          labels: view.weeks,
          datasets: [
            { label: '小排參加', data: view.weeklyTotals.smallGroup, borderColor: theme.palette[0], borderWidth: 2, tension: 0.25, pointRadius: 2 },
            { label: '福音朋友', data: view.weeklyTotals.friends, borderColor: theme.palette[1], borderWidth: 2, tension: 0.25, pointRadius: 2 },
            { label: '校園禱告', data: view.weeklyTotals.prayer, borderColor: theme.palette[2], borderWidth: 2, tension: 0.25, pointRadius: 2 },
            { label: '福音出訪', data: view.weeklyTotals.gospelVisit, borderColor: theme.palette[4], borderWidth: 2, tension: 0.25, pointRadius: 2 }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: basePlugins(theme, true),
          scales: {
            x: baseAxis(theme, { grid: false, maxRotation: 30 }),
            y: { ...baseAxis(theme), beginAtZero: true }
          }
        }
      }));

      // 圖表 2：各校平均排行橫條圖
      createChart(container, container.querySelector('[data-chart="camp-ranking"]'), (theme) => ({
        type: 'bar',
        data: {
          labels: view.ranking.map((s) => s.name),
          datasets: [
            { label: '小排平均', data: view.ranking.map((s) => s.avgSmallGroup), backgroundColor: theme.palette[0], borderRadius: 3 },
            { label: '福友平均', data: view.ranking.map((s) => s.avgFriends), backgroundColor: theme.palette[1], borderRadius: 3 }
          ]
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: basePlugins(theme, true),
          scales: {
            x: { ...baseAxis(theme), stacked: true, beginAtZero: true },
            y: { ...baseAxis(theme, { grid: false, autoSkip: false }), stacked: true }
          }
        }
      }));

      // 圖表 3：單一校園各週追蹤（標註暫停週次）
      createChart(container, container.querySelector('[data-chart="camp-school"]'), (theme) => ({
        type: 'bar',
        data: {
          labels: view.schoolSeries.map((r) => (r.paused ? `${r.week} (暫停)` : r.week)),
          datasets: [
            {
              label: '小排參加',
              data: view.schoolSeries.map((r) => (r.paused ? 0 : r.smallGroup)),
              backgroundColor: view.schoolSeries.map((r) => (r.paused ? theme.mutedBar : theme.palette[0])),
              borderRadius: 4
            },
            {
              label: '福音朋友',
              data: view.schoolSeries.map((r) => (r.paused ? 0 : r.friends)),
              backgroundColor: theme.palette[1],
              borderRadius: 4
            },
            {
              label: '禱告',
              data: view.schoolSeries.map((r) => (r.paused ? 0 : r.prayer)),
              backgroundColor: theme.palette[2],
              borderRadius: 4
            },
            {
              label: '出訪',
              data: view.schoolSeries.map((r) => (r.paused ? 0 : r.gospelVisit)),
              backgroundColor: theme.palette[4],
              borderRadius: 4
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: basePlugins(theme, true),
          scales: {
            x: baseAxis(theme, { grid: false, maxRotation: 30 }),
            y: { ...baseAxis(theme), beginAtZero: true }
          }
        }
      }));
    }

    paint();
  }

  /* ==========================================================================
     8. 子儀表板 4：4寒暑假行動（conference）
     ========================================================================== */
  function renderConference(container, response) {
    const data = response && response.data;
    if (!data || !Array.isArray(data.roles)) {
      container.innerHTML = `<section class="dash-root">${renderHeader(DASHBOARD_MODULES.conference, response)}${renderEmpty('尚無當期特會報名資料')}</section>`;
      return;
    }

    const state = { sortMode: 'number' };

    function paint() {
      destroyCharts(container);
      const stats = computeConferenceStats(data, state.sortMode);
      const schedule = Array.isArray(data.schedule) ? data.schedule : [];

      const scheduleHtml = schedule.length === 0
        ? renderEmpty('尚未設定特會時間表摘要')
        : `
          <div class="dash-table-wrap" role="region" tabindex="0" aria-label="特會時間表摘要">
            <table class="dash-table">
              <thead>
                <tr>
                  <th scope="col">日程</th>
                  <th scope="col">日期</th>
                  <th scope="col">時段</th>
                  <th scope="col">內容</th>
                </tr>
              </thead>
              <tbody>
                ${schedule.map((d) => (d.slots || []).map((slot, idx) => `
                  <tr>
                    ${idx === 0 ? `<th scope="row" rowspan="${d.slots.length}">${escapeHtml(d.day)}</th>` : ''}
                    ${idx === 0 ? `<td rowspan="${d.slots.length}" class="dash-num">${escapeHtml(d.date)}</td>` : ''}
                    <td class="dash-num">${escapeHtml(slot.time)}</td>
                    <td>${escapeHtml(slot.title)}</td>
                  </tr>
                `).join('')).join('')}
              </tbody>
            </table>
          </div>
        `;

      container.innerHTML = `
        <section class="dash-root">
          ${renderHeader(DASHBOARD_MODULES.conference, response, data.title || DASHBOARD_MODULES.conference.label)}
          <div class="dash-kpi-grid">
            ${renderKpiCard('總報名人數', String(stats.total), '已去識別化彙總')}
            ${renderKpiCard('青少年', String(stats.roleTotals.youth), `${formatPct(stats.roleTotals.youth, stats.total)}%`)}
            ${renderKpiCard('隊輔', String(stats.roleTotals.leader), `${formatPct(stats.roleTotals.leader, stats.total)}%`)}
            ${renderKpiCard('服事者', String(stats.roleTotals.staff), `${formatPct(stats.roleTotals.staff, stats.total)}%`)}
            ${renderKpiCard('家長', String(stats.roleTotals.parent), `${formatPct(stats.roleTotals.parent, stats.total)}%`)}
            ${renderKpiCard('弟兄 / 姊妹', `${stats.brotherTotal} / ${stats.sisterTotal}`, `${stats.brotherPct}% / ${stats.sisterPct}%`)}
          </div>

          <div class="dash-grid dash-grid--2">
            <article class="dash-card dash-card--wide">
              <div class="dash-card-head">
                <h3 class="dash-card-title">19 大區報名人數分布</h3>
                <div class="dash-segmented" role="group" aria-label="大區排序方式">
                  <button type="button" class="dash-seg-btn${state.sortMode === 'number' ? ' is-active' : ''}" data-conf-sort="number" aria-pressed="${state.sortMode === 'number'}">依區序</button>
                  <button type="button" class="dash-seg-btn${state.sortMode === 'count' ? ' is-active' : ''}" data-conf-sort="count" aria-pressed="${state.sortMode === 'count'}">依人數排序</button>
                </div>
              </div>
              <div class="dash-chart-wrap dash-chart-wrap--lg"><canvas data-chart="conf-districts"></canvas></div>
            </article>

            <article class="dash-card">
              <div class="dash-card-head">
                <h3 class="dash-card-title">報名身分佔比</h3>
                <span class="dash-card-sub">四大身分構成</span>
              </div>
              <div class="dash-chart-wrap"><canvas data-chart="conf-roles"></canvas></div>
            </article>

            <article class="dash-card">
              <div class="dash-card-head">
                <h3 class="dash-card-title">各身分性別結構</h3>
                <span class="dash-card-sub">弟兄／姊妹堆疊人數</span>
              </div>
              <div class="dash-chart-wrap"><canvas data-chart="conf-gender"></canvas></div>
            </article>

            <article class="dash-card dash-card--wide">
              <div class="dash-card-head">
                <h3 class="dash-card-title">特會時間表摘要</h3>
                <span class="dash-card-sub">不含個人時段確認備註</span>
              </div>
              ${scheduleHtml}
            </article>
          </div>
        </section>
      `;

      container.querySelectorAll('[data-conf-sort]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.sortMode = btn.getAttribute('data-conf-sort');
          paint();
        });
      });

      if (!validateChartLibrary(container)) return;

      // 圖表 1：大區人數長條圖
      createChart(container, container.querySelector('[data-chart="conf-districts"]'), (theme) => ({
        type: 'bar',
        data: {
          labels: stats.sortedDistricts.map((d) => d.name),
          datasets: [{
            label: '報名人數',
            data: stats.sortedDistricts.map((d) => d.count),
            backgroundColor: theme.palette[0],
            borderRadius: 4
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: basePlugins(theme, false),
          scales: {
            x: baseAxis(theme, { grid: false, maxRotation: 45, autoSkip: false }),
            y: { ...baseAxis(theme), beginAtZero: true }
          }
        }
      }));

      // 圖表 2：身分佔比環圈圖
      createChart(container, container.querySelector('[data-chart="conf-roles"]'), (theme) => ({
        type: 'doughnut',
        data: {
          labels: data.roles.map((r) => r.label),
          datasets: [{
            data: data.roles.map((r) => (Number(r.brother) || 0) + (Number(r.sister) || 0)),
            backgroundColor: data.roles.map((_, i) => theme.palette[i % theme.palette.length]),
            borderColor: theme.cardBg,
            borderWidth: 2
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '60%',
          plugins: {
            ...basePlugins(theme, true),
            legend: { ...basePlugins(theme, true).legend, position: 'bottom' }
          }
        }
      }));

      // 圖表 3：各身分性別堆疊長條圖
      createChart(container, container.querySelector('[data-chart="conf-gender"]'), (theme) => ({
        type: 'bar',
        data: {
          labels: data.roles.map((r) => r.label),
          datasets: [
            { label: '弟兄', data: data.roles.map((r) => r.brother), backgroundColor: theme.palette[0], borderRadius: 3 },
            { label: '姊妹', data: data.roles.map((r) => r.sister), backgroundColor: theme.palette[3], borderRadius: 3 }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: 'index', intersect: false },
          plugins: basePlugins(theme, true),
          scales: {
            x: { ...baseAxis(theme, { grid: false }), stacked: true },
            y: { ...baseAxis(theme), stacked: true, beginAtZero: true }
          }
        }
      }));
    }

    paint();
  }

  /* ==========================================================================
     9. 子儀表板 5：5得榮少年（derong）
     ========================================================================== */
  function renderDerong(container, response) {
    const data = response && response.data;
    if (!data || !Array.isArray(data.terms)) {
      container.innerHTML = `<section class="dash-root">${renderHeader(DASHBOARD_MODULES.derong, response)}${renderEmpty('尚無得榮少年趨勢資料')}</section>`;
      return;
    }

    destroyCharts(container);
    const stats = computeDerongStats(data);
    const ma = data.monthlyAverage || { months: [], lordsTable: [], smallGroup: [], churchLife: [] };

    container.innerHTML = `
      <section class="dash-root">
        ${renderHeader(DASHBOARD_MODULES.derong, response)}
        <div class="dash-kpi-grid">
          ${renderKpiCard('最新期人數', String(stats.latestCount), stats.latestTerm ? stats.latestTerm.term : '')}
          ${renderKpiCard('平均申請年日', `${formatNumber(stats.avgYears)} 年`, `合計樣本 ${stats.totalTenure} 人`)}
          ${renderKpiCard('年日中位數', `${stats.medianYears} 年`, '申請年資分布')}
          ${renderKpiCard('3 年以上佔比', `${stats.threePlusPct}%`, '持續受助比例')}
          ${renderKpiCard('最新一年後留存率', stats.latestRetention ? `${formatNumber(stats.latestRetention.ratePct)}%` : '—', stats.latestRetention ? stats.latestRetention.pair : '')}
        </div>

        <div class="dash-grid dash-grid--2">
          <article class="dash-card dash-card--wide">
            <div class="dash-card-head">
              <h3 class="dash-card-title">歷期人數與增減率</h3>
              <span class="dash-card-sub">${escapeHtml(data.terms.length >= 2 ? `${data.terms[0].term}～${data.terms[data.terms.length - 1].term} 組合圖` : '人數與增減率組合圖')}</span>
            </div>
            <div class="dash-chart-wrap dash-chart-wrap--lg"><canvas data-chart="dr-terms"></canvas></div>
          </article>

          <article class="dash-card">
            <div class="dash-card-head">
              <h3 class="dash-card-title">申請年日分布</h3>
              <span class="dash-card-sub">依年資區間人數</span>
            </div>
            <div class="dash-chart-wrap"><canvas data-chart="dr-tenure"></canvas></div>
          </article>

          <article class="dash-card">
            <div class="dash-card-head">
              <h3 class="dash-card-title">申請開始年度分布</h3>
              <span class="dash-card-sub">民國年度人數</span>
            </div>
            <div class="dash-chart-wrap"><canvas data-chart="dr-start-years"></canvas></div>
          </article>

          <article class="dash-card">
            <div class="dash-card-head">
              <h3 class="dash-card-title">年度一年後留存率走勢</h3>
              <span class="dash-card-sub">百分比 (%)</span>
            </div>
            <div class="dash-chart-wrap"><canvas data-chart="dr-retention"></canvas></div>
          </article>

          <article class="dash-card">
            <div class="dash-card-head">
              <h3 class="dash-card-title">得少召會生活月平均</h3>
              <span class="dash-card-sub">青少年＋小五六</span>
            </div>
            <div class="dash-chart-wrap"><canvas data-chart="dr-monthly"></canvas></div>
          </article>
        </div>
      </section>
    `;

    if (!validateChartLibrary(container)) return;

    // 圖表 1：歷期人數與增減率組合圖
    createChart(container, container.querySelector('[data-chart="dr-terms"]'), (theme) => ({
      data: {
        labels: data.terms.map((t) => t.term),
        datasets: [
          {
            type: 'bar',
            label: '人數',
            data: data.terms.map((t) => t.count),
            backgroundColor: theme.palette[0],
            borderRadius: 4,
            yAxisID: 'y'
          },
          {
            type: 'line',
            label: '增減率 (%)',
            data: data.terms.map((t) => t.growthPct),
            borderColor: theme.palette[2],
            backgroundColor: theme.palette[2],
            borderWidth: 2,
            pointRadius: 3,
            tension: 0.25,
            spanGaps: true,
            yAxisID: 'y1'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: basePlugins(theme, true),
        scales: {
          x: baseAxis(theme, { grid: false }),
          y: { ...baseAxis(theme), beginAtZero: true, position: 'left' },
          y1: {
            ...baseAxis(theme, { grid: false, tickCallback: (v) => `${v}%` }),
            position: 'right'
          }
        }
      }
    }));

    // 圖表 2：申請年日分布
    createChart(container, container.querySelector('[data-chart="dr-tenure"]'), (theme) => ({
      type: 'bar',
      data: {
        labels: (data.tenureYears || []).map((t) => `${t.years} 年`),
        datasets: [{
          label: '人數',
          data: (data.tenureYears || []).map((t) => t.count),
          backgroundColor: theme.palette[1],
          borderRadius: 4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: basePlugins(theme, false),
        scales: {
          x: baseAxis(theme, { grid: false }),
          y: { ...baseAxis(theme), beginAtZero: true }
        }
      }
    }));

    // 圖表 3：申請開始年度分布
    createChart(container, container.querySelector('[data-chart="dr-start-years"]'), (theme) => ({
      type: 'bar',
      data: {
        labels: (data.startYears || []).map((y) => `${y.year} 年`),
        datasets: [{
          label: '人數',
          data: (data.startYears || []).map((y) => y.count),
          backgroundColor: theme.palette[4],
          borderRadius: 4
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: basePlugins(theme, false),
        scales: {
          x: baseAxis(theme, { grid: false }),
          y: { ...baseAxis(theme), beginAtZero: true }
        }
      }
    }));

    // 圖表 4：年度留存率走勢
    createChart(container, container.querySelector('[data-chart="dr-retention"]'), (theme) => ({
      type: 'line',
      data: {
        labels: (data.retention || []).map((r) => r.pair),
        datasets: [{
          label: '一年後留存率 (%)',
          data: (data.retention || []).map((r) => r.ratePct),
          borderColor: theme.palette[5],
          backgroundColor: alphaHex(theme.palette[5], 0.16),
          fill: true,
          borderWidth: 2,
          pointRadius: 4,
          tension: 0.2
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: basePlugins(theme, true),
        scales: {
          x: baseAxis(theme, { grid: false }),
          y: {
            ...baseAxis(theme, { tickCallback: (v) => `${v}%` }),
            min: 0,
            max: 100
          }
        }
      }
    }));

    // 圖表 5：得少月平均
    createChart(container, container.querySelector('[data-chart="dr-monthly"]'), (theme) => ({
      type: 'line',
      data: {
        labels: ma.months || [],
        datasets: [
          { label: '主日', data: ma.lordsTable || [], borderColor: theme.palette[0], borderWidth: 2, tension: 0.25, pointRadius: 2 },
          { label: '小排', data: ma.smallGroup || [], borderColor: theme.palette[1], borderWidth: 2, tension: 0.25, pointRadius: 2 },
          { label: '召會生活', data: ma.churchLife || [], borderColor: theme.palette[4], borderWidth: 2, tension: 0.25, pointRadius: 2 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: basePlugins(theme, true),
        scales: {
          x: baseAxis(theme, { grid: false }),
          y: { ...baseAxis(theme), beginAtZero: true }
        }
      }
    }));
  }

  /* ==========================================================================
     10. 統一子儀表板入口
     ========================================================================== */
  const MODULE_RENDERERS = {
    calendar: (container, response) => mountCalendar(container, response, { homeMode: false, startExpanded: true }),
    'church-life': renderChurchLife,
    campus: renderCampus,
    conference: renderConference,
    derong: renderDerong
  };

  function renderSubDashboard(container, moduleId, response, options) {
    if (!container) return;
    destroyCharts(container);
    const renderer = MODULE_RENDERERS[moduleId];
    if (!renderer) {
      renderError(container, `找不到儀表板模組：${moduleId}`, options && options.onRetry);
      return;
    }
    if (!response || !response.ok || !response.data) {
      renderError(container, (response && response.message) || '儀表板回應內容不完整。', options && options.onRetry);
      return;
    }
    renderer(container, response);
  }

  const PortalDashboard = {
    MODULES: DASHBOARD_MODULES,
    getModuleForFolder,
    renderHomeCalendar,
    renderSubDashboard,
    renderLoading,
    renderError,
    refreshChartTheme,
    destroyCharts
  };

  if (root && typeof root === 'object') {
    root.PortalDashboard = PortalDashboard;
  }

  // Node 測試環境匯出純計算函式（瀏覽器不暴露內部細節）
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      ...PortalDashboard,
      pure: {
        escapeHtml,
        safeExternalUrl,
        mean,
        formatPct,
        resolveCalendarGrid,
        computeChurchLifeStats,
        computeCampusView,
        computeConferenceStats,
        computeDerongStats
      }
    };
  }
}(typeof window !== 'undefined' ? window : globalThis));
