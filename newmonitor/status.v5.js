(() => {
  'use strict';

  const REFRESH_SEC = 60;
  const RING_CIRC = 59.69;

  const state = {
    range: localStorage.getItem('nm_range') || '24h',
    viewMode: localStorage.getItem('nm_view') || 'group',
    statusFilter: 'all',
    vendorFilter: '',
    search: '',
    data: null,
    countdown: REFRESH_SEC,
    activeDrawerId: null,
    retryTimer: null,
    loadSeq: 0,
  };

  const els = {
    brandGlyph: document.getElementById('brand-glyph'),
    siteTitle: document.getElementById('site-title'),
    announcements: document.getElementById('announcements-section'),
    heroBanner: document.getElementById('hero-banner'),
    heroIcon: document.getElementById('hero-icon'),
    heroHeadline: document.getElementById('hero-headline'),
    kpiUptime: document.getElementById('kpi-uptime'),
    kpiLatency: document.getElementById('kpi-latency'),
    kpiOnline: document.getElementById('kpi-online'),
    vendorsSection: document.getElementById('vendors-section'),
    statusPills: document.getElementById('status-pills'),
    monitorsContainer: document.getElementById('monitors-container'),
    incidentsContainer: document.getElementById('incidents-container'),
    searchInput: document.getElementById('search-input'),
    refreshBtn: document.getElementById('refresh-btn'),
    refreshRing: document.getElementById('refresh-ring'),
    themeToggle: document.getElementById('theme-toggle'),
    probeOrigin: document.getElementById('probe-origin'),
    footerLiveDot: document.getElementById('footer-live-dot'),
    footerClock: document.getElementById('footer-clock'),
    tooltip: document.getElementById('hb-tooltip'),
    drawerBackdrop: document.getElementById('drawer-backdrop'),
    drawer: document.getElementById('detail-drawer'),
    drawerClose: document.getElementById('drawer-close'),
    drawerGlyph: document.getElementById('drawer-glyph'),
    drawerTitle: document.getElementById('drawer-title'),
    drawerSub: document.getElementById('drawer-sub'),
    drawerBody: document.getElementById('drawer-body'),
  };

  // --- SVG Glyph Library (Apple HIG × GitHub Green/Red) ---
  function svgStatus(status, size = 18, onBanner = false) {
    const s = size;
    if (onBanner) {
      switch (status) {
        case 'up':
          return `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none"><circle cx="12" cy="12" r="10.5" fill="rgba(255,255,255,0.2)"/><path d="m7.8 12.2 2.9 2.9 5.6-5.8" stroke="#fff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
        case 'down':
          return `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none"><circle cx="12" cy="12" r="10.5" fill="rgba(255,255,255,0.2)"/><path d="m8.8 8.8 6.4 6.4M15.2 8.8l-6.4 6.4" stroke="#fff" stroke-width="2.3" stroke-linecap="round"/></svg>`;
        case 'degraded':
          return `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none"><path d="M12 3.2 21.4 19.6a1.1 1.1 0 0 1-.95 1.65H3.55a1.1 1.1 0 0 1-.95-1.65L12 3.2Z" fill="rgba(255,255,255,0.22)"/><path d="M12 9.2v4.6" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="16.8" r="1.2" fill="#fff"/></svg>`;
        case 'maintenance':
          return `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none"><circle cx="12" cy="12" r="10.5" fill="rgba(255,255,255,0.2)"/><path d="M14.8 7.5a3.2 3.2 0 0 0-4.1 4.1l-3.4 3.4a1.1 1.1 0 1 0 1.6 1.6l3.4-3.4a3.2 3.2 0 0 0 4.1-4.1l-1.7 1.7-1.6-1.6 1.7-1.7Z" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
        default:
          return `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none"><circle cx="12" cy="12" r="9.5" stroke="rgba(255,255,255,0.45)" stroke-width="2"/><path d="M12 7.5V12l3 2" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      }
    }

    switch (status) {
      case 'up':
        return `<svg viewBox="0 0 20 20" width="${s}" height="${s}" fill="none" aria-label="正常"><circle cx="10" cy="10" r="8.5" fill="var(--green-bright)"/><path d="m6.4 10.2 2.4 2.4 4.8-5" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      case 'down':
        return `<svg viewBox="0 0 20 20" width="${s}" height="${s}" fill="none" aria-label="异常"><circle cx="10" cy="10" r="8.5" fill="var(--red)"/><path d="m7.2 7.2 5.6 5.6M12.8 7.2l-5.6 5.6" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>`;
      case 'degraded':
        return `<svg viewBox="0 0 20 20" width="${s}" height="${s}" fill="none" aria-label="波动"><path d="M10 2.3 18.2 16.5a1 1 0 0 1-.86 1.5H2.66a1 1 0 0 1-.86-1.5L10 2.3Z" fill="var(--amber)"/><path d="M10 7.6v4" stroke="#fff" stroke-width="1.9" stroke-linecap="round"/><circle cx="10" cy="14.3" r="1.1" fill="#fff"/></svg>`;
      case 'maintenance':
        return `<svg viewBox="0 0 20 20" width="${s}" height="${s}" fill="none" aria-label="维护"><circle cx="10" cy="10" r="8.5" fill="var(--blue)"/><path d="M12.3 6.4a2.6 2.6 0 0 0-3.3 3.3l-2.8 2.8a.9.9 0 1 0 1.3 1.3l2.8-2.8a2.6 2.6 0 0 0 3.3-3.3l-1.4 1.4-1.3-1.3 1.4-1.4Z" stroke="#fff" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      default:
        return `<svg viewBox="0 0 20 20" width="${s}" height="${s}" fill="none" aria-label="待检"><circle cx="10" cy="10" r="8" fill="var(--bar-empty)"/><circle cx="10" cy="10" r="2.8" fill="var(--ink-tertiary)"/></svg>`;
    }
  }

  const SVG = {
    chevron: '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m6.2 3.8 4.2 4.2-4.2 4.2"/></svg>',
    bolt: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9 1.8 3.8 9h4l-.8 5.2L12.2 7h-4L9 1.8Z"/></svg>',
    lock: '<svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="7.2" width="9" height="6.6" rx="1.6"/><path d="M5.5 7.2V5.3a2.5 2.5 0 0 1 5 0v1.9"/></svg>',
    cloud: '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4.6 12.5h7.2a2.7 2.7 0 0 0 .4-5.36A4 4 0 0 0 4.5 6.2a2.9 2.9 0 0 0 .1 6.3Z"/></svg>',
    layers: '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m8 2.2 5.6 3-5.6 3-5.6-3 5.6-3Z"/><path d="m2.4 8.2 5.6 3 5.6-3M2.4 11.1l5.6 3 5.6-3"/></svg>',
    clock: '<svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="8" cy="8" r="5.6"/><path d="M8 4.8V8l2 1.3"/></svg>',
    shield: '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 1.8 13 3.8v4c0 3-2.1 5.4-5 6.4-2.9-1-5-3.4-5-6.4v-4L8 1.8Z"/></svg>',
    server: '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><rect x="2.2" y="2.8" width="11.6" height="4.2" rx="1.2"/><rect x="2.2" y="9" width="11.6" height="4.2" rx="1.2"/><circle cx="4.8" cy="4.9" r=".7" fill="currentColor"/><circle cx="4.8" cy="11.1" r=".7" fill="currentColor"/></svg>',
    pulse: '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M1.8 8.6h2.6l1.7-4.4 2.7 7.6 1.7-3.2h3.7"/></svg>',
    info: '<svg viewBox="0 0 18 18" width="16" height="16" fill="none"><circle cx="9" cy="9" r="7.5" fill="var(--blue)"/><path d="M9 8.2v4.1" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/><circle cx="9" cy="5.7" r="1" fill="#fff"/></svg>',
  };

  // --- Theme ---
  function initTheme() {
    const saved = localStorage.getItem('nm_theme');
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    applyTheme(saved || (prefersDark ? 'dark' : 'light'));
  }

  function applyTheme(mode) {
    document.documentElement.setAttribute('data-theme', mode);
    localStorage.setItem('nm_theme', mode);
    const meta = document.getElementById('theme-color-meta');
    if (meta) meta.setAttribute('content', mode === 'dark' ? '#000000' : '#ffffff');
  }

  // --- Formatters (UTC+8) ---
  const fmtFull = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Taipei',
    month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  });
  const fmtShort = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Taipei',
    month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
  });
  const fmtTimeOnly = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Taipei',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  });

  function tsToFull(sec) {
    return sec ? fmtFull.format(new Date(sec * 1000)) : '—';
  }
  function tsToShort(sec) {
    return sec ? fmtShort.format(new Date(sec * 1000)) : '—';
  }
  function tsToClock(sec) {
    return sec ? fmtTimeOnly.format(new Date(sec * 1000)) : '—';
  }
  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  function formatDuration(sec) {
    if (!sec || sec < 60) return `${Math.max(0, sec || 0)}s`;
    if (sec < 3600) return `${Math.floor(sec / 60)}m`;
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    return m ? `${h}h ${m}m` : `${h}h`;
  }
  function rangeShort() {
    return state.range === '7d' ? '7D' : (state.range === '30d' ? '30D' : '24H');
  }

  function updateRefreshRing() {
    const ratio = Math.max(0, Math.min(1, (REFRESH_SEC - state.countdown) / REFRESH_SEC));
    els.refreshRing.setAttribute('stroke-dashoffset', (RING_CIRC * ratio).toFixed(2));
  }

  const CACHE_PREFIX = 'nm_ov_cache_v1_';
  const CACHE_MAX_AGE_MS = 6 * 3600 * 1000;

  function readOverviewCache(range) {
    try {
      const raw = localStorage.getItem(CACHE_PREFIX + range);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      if (!obj || !obj.ts || !obj.data || !obj.data.ok) return null;
      if (Date.now() - obj.ts > CACHE_MAX_AGE_MS) return null;
      return obj.data;
    } catch {
      return null;
    }
  }

  function writeOverviewCache(range, data) {
    try {
      localStorage.setItem(CACHE_PREFIX + range, JSON.stringify({ ts: Date.now(), data }));
    } catch {
      // ignore quota or private-mode errors
    }
  }

  // --- Fetch Overview (instant localStorage SWR + silent retry + timeout) ---
  async function loadOverview(manual = false, attempt = 0) {
    if (attempt === 0 && state.retryTimer) {
      clearTimeout(state.retryTimer);
      state.retryTimer = null;
    }
    if (!manual && attempt === 0 && (!state.data || state.data.range !== state.range)) {
      const cached = readOverviewCache(state.range);
      if (cached) {
        state.data = cached;
        renderAll();
      }
    }
    const reqRange = state.range;
    const seq = ++state.loadSeq;
    if (manual && attempt === 0) els.refreshBtn.classList.add('spinning');
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 10000) : null;
    try {
      const resp = await fetch(`/api/public/overview?range=${encodeURIComponent(reqRange)}`, {
        cache: manual ? 'no-cache' : 'default',
        signal: ctrl ? ctrl.signal : undefined,
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      if (!data.ok) throw new Error(data.error || 'load failed');
      if (seq !== state.loadSeq) return;
      state.data = data;
      writeOverviewCache(reqRange, data);
      state.countdown = REFRESH_SEC;
      updateRefreshRing();
      renderAll();
    } catch {
      if (seq !== state.loadSeq) return;
      if (attempt < 2) {
        const delay = attempt === 0 ? 1800 : 4000;
        state.retryTimer = setTimeout(() => loadOverview(manual, attempt + 1), delay);
        return;
      }
      if (!state.data || manual) {
        els.heroBanner.setAttribute('data-status', 'down');
        els.heroIcon.innerHTML = svgStatus('down', 28, true);
        els.heroHeadline.textContent = '连接异常';
      }
    } finally {
      if (timer) clearTimeout(timer);
      if (manual && (seq === state.loadSeq)) {
        setTimeout(() => els.refreshBtn.classList.remove('spinning'), 320);
      }
    }
  }

  function renderAll() {
    const d = state.data;
    if (!d) return;

    const title = d.site.title || '娃娃团队 节点可用性监控';
    els.siteTitle.textContent = title;
    document.title = title;
    els.probeOrigin.textContent = d.site.probe_origin || 'CN';

    renderAnnouncements(d.announcements || []);
    renderHero(d.summary);
    renderVendors(d.vendors || []);
    renderStatusFilter(d.summary);
    renderMonitors(d.monitors || []);
    renderIncidents(d.incidents || []);
  }

  function renderAnnouncements(list) {
    if (!list.length) {
      els.announcements.hidden = true;
      els.announcements.innerHTML = '';
      return;
    }
    els.announcements.hidden = false;
    els.announcements.innerHTML = list.map(a => {
      const icon = a.level === 'critical' ? svgStatus('down', 16)
        : (a.level === 'warning' ? svgStatus('degraded', 16) : SVG.info);
      return `
        <article class="announcement-card" data-level="${esc(a.level)}">
          <span class="announcement-icon">${icon}</span>
          <div class="announcement-content">
            <div class="announcement-title">${esc(a.title)}</div>
            ${a.content ? `<p class="announcement-body">${esc(a.content)}</p>` : ''}
          </div>
        </article>
      `;
    }).join('');
  }

  function renderHero(sum) {
    els.heroBanner.setAttribute('data-status', sum.status);
    els.brandGlyph.setAttribute('data-status', sum.status);
    els.footerLiveDot.setAttribute('data-status', sum.status);
    els.heroIcon.innerHTML = svgStatus(sum.status, 28, true);

    const headlineMap = {
      up: '全部正常',
      down: `${sum.down_lines} 项异常`,
      degraded: `${sum.degraded_lines} 项波动`,
      maintenance: '维护中',
      pending: '探测中',
      empty: '待配置',
    };
    els.heroHeadline.textContent = headlineMap[sum.status] || '同步中';

    els.kpiUptime.textContent = sum.total_lines > 0 ? `${sum.uptime_pct.toFixed(2)}%` : '—';
    els.kpiLatency.textContent = sum.avg_latency_ms > 0 ? `${sum.avg_latency_ms}ms` : '—';
    els.kpiOnline.textContent = `${sum.up_lines}/${sum.total_lines}`;
  }

  function renderVendors(vendors) {
    if (!vendors.length) {
      els.vendorsSection.hidden = true;
      els.vendorsSection.innerHTML = '';
      return;
    }
    els.vendorsSection.hidden = false;
    els.vendorsSection.innerHTML = vendors.map(v => {
      const selected = state.vendorFilter === v.vendor ? 'selected' : '';
      return `
        <button type="button" class="vendor-chip ${selected}" data-vendor="${esc(v.vendor)}" title="${esc(v.vendor)} (${v.up_lines}/${v.total_lines})">
          ${svgStatus(v.status, 14)}
          <span>${esc(v.vendor)}</span>
          <span class="v-pct mono">${v.uptime_pct.toFixed(1)}%</span>
        </button>
      `;
    }).join('');
  }

  function renderStatusFilter(sum) {
    const pills = [
      { key: 'all', icon: SVG.layers, count: sum.total_lines, title: '全部' },
      { key: 'up', icon: svgStatus('up', 14), count: sum.up_lines, title: '正常' },
      { key: 'down', icon: svgStatus('down', 14), count: sum.down_lines, title: '异常' },
    ];
    if (sum.degraded_lines > 0 || state.statusFilter === 'degraded') {
      pills.splice(2, 0, { key: 'degraded', icon: svgStatus('degraded', 14), count: sum.degraded_lines, title: '波动' });
    }
    els.statusPills.innerHTML = pills.map(p => `
      <button type="button" class="sf-btn mono ${state.statusFilter === p.key ? 'active' : ''} ${p.count > 0 ? 'has-items' : ''}" data-status="${p.key}" title="${p.title}" aria-label="${p.title}">
        ${p.icon}
        <span>${p.count}</span>
      </button>
    `).join('');
  }

  function renderMonitors(monitors) {
    const q = state.search.trim().toLowerCase();
    const filtered = monitors.filter(m => {
      if (state.statusFilter !== 'all' && m.current_status !== state.statusFilter) return false;
      if (state.vendorFilter && (m.cdn_vendor || '直连/其他') !== state.vendorFilter) return false;
      if (q) {
        const hay = `${m.name} ${m.host} ${m.dns_line_name} ${m.cdn_vendor} ${m.target_cname || ''} ${m.group_name}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (!filtered.length) {
      els.monitorsContainer.innerHTML = `
        <div class="empty-state">
          ${SVG.cloud}
          <span>${monitors.length === 0 ? '暂无监控项' : '无匹配结果'}</span>
        </div>`;
      return;
    }

    const grouped = new Map();
    for (const m of filtered) {
      const key = state.viewMode === 'host' ? m.host : (m.group_name || '服务');
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push(m);
    }

    const html = [];
    for (const [groupTitle, items] of grouped.entries()) {
      const upCnt = items.filter(x => x.current_status === 'up').length;
      const downCnt = items.filter(x => x.current_status === 'down').length;
      const degCnt = items.filter(x => x.current_status === 'degraded').length;

      const tallies = [];
      if (downCnt > 0) tallies.push(`<span class="tally-item down">${svgStatus('down', 13)}${downCnt}</span>`);
      if (degCnt > 0) tallies.push(`<span class="tally-item degraded">${svgStatus('degraded', 13)}${degCnt}</span>`);
      tallies.push(`<span class="tally-item up">${svgStatus('up', 13)}${upCnt}/${items.length}</span>`);

      html.push(`
        <section class="group-card">
          <div class="group-header">
            <span class="group-title">${esc(groupTitle)}</span>
            <span class="group-tally mono">${tallies.join('')}</span>
          </div>
          ${items.map(renderMonitorRow).join('')}
        </section>
      `);
    }
    els.monitorsContainer.innerHTML = html.join('');
  }

  function shouldShowLineTag(m) {
    if (!m.dns_line_name) return false;
    const name = String(m.name || '');
    const line = String(m.dns_line_name || '');
    if (name.includes(line)) return false;
    const core = line.replace(/^中国/, '').replace(/线路$/, '');
    if (core && name.includes(core)) return false;
    return true;
  }

  function renderMonitorRow(m) {
    const hasChecks = m.total_checks > 0;
    const upClass = !hasChecks ? 'empty' : (m.uptime_pct < 98 ? 'bad' : (m.uptime_pct < 99.6 ? 'warn' : ''));
    const lat = m.last_latency_ms > 0 ? m.last_latency_ms : (m.avg_latency_ms > 0 ? m.avg_latency_ms : 0);

    let sslTag = '';
    if (m.ssl_days_left >= 0 && m.ssl_days_left <= 21) {
      const cls = m.ssl_days_left <= 7 ? 'ssl-bad' : 'ssl-warn';
      sslTag = `<span class="mini-tag ${cls} mono" title="SSL 剩余天数">${SVG.lock}${m.ssl_days_left}d</span>`;
    }

    const buckets = m.buckets || [];
    const barsHTML = buckets.map((b, i) => `
      <div class="hb-bar" data-s="${esc(b.status)}" data-mid="${m.id}" data-bi="${i}"></div>
    `).join('');

    return `
      <div class="monitor-row" data-mid="${m.id}">
        <div class="row-top">
          <div class="row-left">
            <span class="status-svg">${svgStatus(m.current_status, 18)}</span>
            <span class="monitor-name">${esc(m.name)}</span>
            ${shouldShowLineTag(m) ? `<span class="mini-tag">${esc(m.dns_line_name)}</span>` : ''}
            ${m.cdn_vendor ? `<span class="mini-tag">${esc(m.cdn_vendor)}</span>` : ''}
            ${sslTag}
          </div>

          <div class="row-right mono">
            ${lat > 0 ? `<span class="row-lat" title="响应延迟">${SVG.bolt}${lat}ms</span>` : ''}
            <span class="row-uptime ${upClass}">${hasChecks ? m.uptime_pct.toFixed(2) + '%' : '—'}</span>
            <span class="row-chevron" aria-hidden="true">${SVG.chevron}</span>
          </div>
        </div>

        <div class="hb-strip" aria-label="可用率时间轴">${barsHTML}</div>
      </div>
    `;
  }

  function renderIncidents(incidents) {
    if (!incidents.length) {
      els.incidentsContainer.innerHTML = `
        <div class="incident-clean">
          ${svgStatus('up', 16)}
          <span>${rangeShort()} 无异常事件</span>
        </div>`;
      return;
    }

    els.incidentsContainer.innerHTML = incidents.map(inc => {
      const resolved = inc.status === 'resolved';
      return `
        <article class="incident-card ${resolved ? '' : 'active'}">
          <div class="inc-head">
            <div class="inc-left">
              ${svgStatus(resolved ? 'up' : 'down', 17)}
              <span>${esc(inc.monitor_name)}</span>
              ${inc.cdn_vendor ? `<span class="mini-tag">${esc(inc.cdn_vendor)}</span>` : ''}
            </div>
            <div class="inc-meta mono">
              <span>${SVG.clock}${formatDuration(inc.duration_sec)}</span>
              <span>${tsToShort(inc.started_at)}</span>
            </div>
          </div>
          ${inc.error_summary ? `<div class="inc-err mono">${esc(inc.error_summary)}</div>` : ''}
          ${inc.admin_note ? `<div class="inc-note">${esc(inc.admin_note)}</div>` : ''}
        </article>
      `;
    }).join('');
  }

  // --- Heartbeat Tooltip ---
  function showBarTooltip(barEl) {
    if (!state.data) return;
    const mid = Number(barEl.dataset.mid);
    const bi = Number(barEl.dataset.bi);
    const mon = state.data.monitors.find(m => m.id === mid);
    if (!mon || !mon.buckets || !mon.buckets[bi]) return;
    const b = mon.buckets[bi];
    const rect = barEl.getBoundingClientRect();

    let rowHTML = `${svgStatus('empty', 13)}<span>无数据</span>`;
    if (b.total > 0) {
      const st = b.status === 'up' ? 'up' : (b.status === 'down' ? 'down' : (b.status === 'maintenance' ? 'maintenance' : 'degraded'));
      const latTxt = b.avg_latency_ms > 0 ? ` · ${b.avg_latency_ms}ms` : '';
      rowHTML = `${svgStatus(st, 13)}<span class="mono">${b.uptime_pct.toFixed(1)}%${latTxt}</span>`;
    }

    els.tooltip.innerHTML = `
      <div class="tt-row">${rowHTML}</div>
      <div class="tt-time mono">${tsToShort(b.start_at)} – ${tsToClock(b.end_at)}</div>
    `;
    const left = Math.min(window.innerWidth - 110, Math.max(110, rect.left + rect.width / 2));
    els.tooltip.style.left = `${left}px`;
    els.tooltip.style.top = `${Math.max(70, rect.top)}px`;
    els.tooltip.hidden = false;
  }

  // --- Apple Slide-Over Detail Sheet ---
  async function openDrawer(monitorId) {
    state.activeDrawerId = monitorId;
    els.drawerBackdrop.hidden = false;
    els.drawer.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => {
      els.drawerBackdrop.classList.add('open');
      els.drawer.classList.add('open');
    });
    els.drawerGlyph.innerHTML = svgStatus('pending', 20);
    els.drawerTitle.textContent = '…';
    els.drawerSub.textContent = '';
    els.drawerBody.innerHTML = '<div class="skeleton-card"></div>';

    try {
      const resp = await fetch(`/api/public/monitors/${monitorId}?range=${encodeURIComponent(state.range)}`, { cache: 'no-store' });
      const data = await resp.json();
      if (!data.ok) throw new Error(data.error || '加载失败');
      renderDrawer(data);
    } catch (err) {
      els.drawerBody.innerHTML = `<div class="empty-state">${svgStatus('down', 18)}<span>${esc(err.message)}</span></div>`;
    }
  }

  function closeDrawer() {
    state.activeDrawerId = null;
    els.drawerBackdrop.classList.remove('open');
    els.drawer.classList.remove('open');
    els.drawer.setAttribute('aria-hidden', 'true');
    setTimeout(() => {
      if (!state.activeDrawerId) els.drawerBackdrop.hidden = true;
    }, 300);
  }

  function renderDrawer(data) {
    const m = data.monitor;
    const snap = m.latest_summary;
    const checks = data.checks || [];

    els.drawerGlyph.innerHTML = svgStatus(m.current_status, 22);
    els.drawerTitle.textContent = m.name;
    els.drawerSub.textContent = `${m.host}${m.target_cname ? ' → ' + m.target_cname : ''}`;

    const upCls = m.total_checks === 0 ? '' : (m.uptime_pct < 98 ? 'bad' : (m.uptime_pct < 99.6 ? 'warn' : 'up'));

    const tags = [];
    if (m.cdn_vendor) tags.push(`<span class="mini-tag">${SVG.cloud}${esc(m.cdn_vendor)}</span>`);
    if (shouldShowLineTag(m)) tags.push(`<span class="mini-tag">${esc(m.dns_line_name)}</span>`);
    if (m.ssl_days_left >= 0) {
      const cls = m.ssl_days_left <= 7 ? 'ssl-bad' : (m.ssl_days_left <= 21 ? 'ssl-warn' : '');
      tags.push(`<span class="mini-tag ${cls} mono">${SVG.lock}${m.ssl_days_left}d</span>`);
    }

    const totalMs = Math.max(1, (snap?.dns_ms || 0) + (snap?.tcp_ms || 0) + (snap?.tls_ms || 0) + (snap?.ttfb_ms || 0));
    const pct = v => `${Math.max(3, Math.round((v || 0) * 100 / totalMs))}%`;

    const waterfallHTML = snap ? `
      <div>
        <div class="d-sec-title"><span>${SVG.bolt}耗时分段</span><span class="mono">${totalMs}ms</span></div>
        <div class="waterfall-bar">
          <div class="wf-dns" style="width:${pct(snap.dns_ms)}"></div>
          <div class="wf-tcp" style="width:${pct(snap.tcp_ms)}"></div>
          <div class="wf-tls" style="width:${pct(snap.tls_ms)}"></div>
          <div class="wf-ttfb" style="width:${pct(snap.ttfb_ms)}"></div>
        </div>
        <div class="wf-legend mono">
          <span><i class="wf-dot wf-dns"></i>DNS ${snap.dns_ms}ms</span>
          <span><i class="wf-dot wf-tcp"></i>TCP ${snap.tcp_ms}ms</span>
          <span><i class="wf-dot wf-tls"></i>TLS ${snap.tls_ms}ms</span>
          <span><i class="wf-dot wf-ttfb"></i>TTFB ${snap.ttfb_ms}ms</span>
        </div>
      </div>` : '';

    const ipListHTML = snap && snap.ip_results && snap.ip_results.length ? `
      <div>
        <div class="d-sec-title">
          <span>${SVG.server}边缘节点</span>
          <span class="mono">${snap.ips_healthy}/${snap.ips_tested}</span>
        </div>
        <div class="ip-list mono">
          ${snap.ip_results.map(r => `
            <div class="ip-row">
              <span class="ip-left">
                ${svgStatus(r.ok ? 'up' : 'down', 14)}
                <strong>${esc(r.ip)}</strong>
                ${r.tls_version ? `<span class="mini-tag">${esc(r.tls_version)}</span>` : ''}
              </span>
              <span class="ip-right ${r.ok ? '' : 'bad'}">
                ${r.ok ? `${r.http_status} · ${r.latency_ms}ms` : esc(r.error || 'ERR')}
              </span>
            </div>
          `).join('')}
        </div>
      </div>` : '';

    const chartHTML = buildLatencyAreaChart(checks.slice().reverse(), m.current_status);

    const recentChecksHTML = checks.length ? `
      <div>
        <div class="d-sec-title"><span>${SVG.clock}最近探测</span><span class="mono">${checks.length}</span></div>
        <div class="checks-list mono">
          ${checks.slice(0, 12).map(c => `
            <div class="check-row">
              <span class="check-left">
                ${svgStatus(c.effective_status, 14)}
                <span>${tsToClock(c.checked_at)}</span>
              </span>
              <span class="check-right ${c.round_ok ? '' : 'bad'}">
                ${c.round_ok ? `${c.http_status} · ${c.latency_ms}ms · ${c.ips_healthy}/${c.ips_tested}` : esc(c.error_summary || 'ERR')}
              </span>
            </div>
          `).join('')}
        </div>
      </div>` : '';

    els.drawerBody.innerHTML = `
      ${tags.length ? `<div class="drawer-tags">${tags.join('')}</div>` : ''}
      <div class="drawer-kpis mono">
        <div class="drawer-kpi">
          <span class="drawer-kpi-head">${SVG.shield}${rangeShort()}</span>
          <strong class="${upCls}">${m.total_checks > 0 ? m.uptime_pct.toFixed(2) + '%' : '—'}</strong>
        </div>
        <div class="drawer-kpi">
          <span class="drawer-kpi-head">${SVG.bolt}AVG</span>
          <strong>${m.avg_latency_ms > 0 ? m.avg_latency_ms + 'ms' : '—'}</strong>
        </div>
        <div class="drawer-kpi">
          <span class="drawer-kpi-head">${SVG.pulse}防抖</span>
          <strong>${m.fail_threshold}×</strong>
        </div>
      </div>
      ${waterfallHTML}
      <div>
        <div class="d-sec-title"><span>${SVG.pulse}延迟趋势</span><span class="mono">${rangeShort()}</span></div>
        <div class="chart-box">${chartHTML}</div>
      </div>
      ${ipListHTML}
      ${recentChecksHTML}
    `;
  }

  function buildLatencyAreaChart(checks, status) {
    const valid = checks.filter(c => c.latency_ms > 0);
    if (valid.length < 2) {
      return '<div style="text-align:center;padding:28px 0;color:var(--ink-tertiary);font-size:12px">—</div>';
    }
    const w = 440, h = 110, padT = 10, padB = 10;
    const vals = valid.map(c => c.latency_ms);
    const maxV = Math.max(...vals, 40);
    const minV = Math.min(...vals);
    const pts = valid.map((c, i) => {
      const x = (i / (valid.length - 1)) * w;
      const y = padT + (1 - (c.latency_ms / maxV)) * (h - padT - padB);
      return [x, y];
    });
    const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
    const areaPath = `${linePath} L${w},${h - padB} L0,${h - padB} Z`;
    const strokeColor = status === 'down' ? 'var(--red)' : (status === 'degraded' ? 'var(--amber)' : 'var(--green-bright)');
    return `
      <svg class="chart-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">
        <defs>
          <linearGradient id="latGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${strokeColor}" stop-opacity="0.22"/>
            <stop offset="100%" stop-color="${strokeColor}" stop-opacity="0"/>
          </linearGradient>
        </defs>
        <line x1="0" y1="${padT}" x2="${w}" y2="${padT}" stroke="var(--hairline)" stroke-dasharray="3 3"/>
        <line x1="0" y1="${h / 2}" x2="${w}" y2="${h / 2}" stroke="var(--hairline)" stroke-dasharray="3 3"/>
        <path d="${areaPath}" fill="url(#latGrad)"/>
        <path d="${linePath}" fill="none" stroke="${strokeColor}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      <div class="chart-axis mono">
        <span>${minV}ms</span>
        <span>${maxV}ms</span>
      </div>
    `;
  }

  // --- Event Listeners ---
  function bindEvents() {
    document.querySelectorAll('.seg-btn').forEach(btn => {
      const act = btn.dataset.range === state.range;
      btn.classList.toggle('active', act);
      btn.setAttribute('aria-selected', act ? 'true' : 'false');
      btn.addEventListener('click', () => {
        state.range = btn.dataset.range;
        localStorage.setItem('nm_range', state.range);
        document.querySelectorAll('.seg-btn').forEach(b => {
          const isAct = b.dataset.range === state.range;
          b.classList.toggle('active', isAct);
          b.setAttribute('aria-selected', isAct ? 'true' : 'false');
        });
        loadOverview(true);
      });
    });

    document.querySelectorAll('.view-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.view === state.viewMode);
      btn.addEventListener('click', () => {
        state.viewMode = btn.dataset.view;
        localStorage.setItem('nm_view', state.viewMode);
        document.querySelectorAll('.view-btn').forEach(b => b.classList.toggle('active', b === btn));
        if (state.data) renderMonitors(state.data.monitors || []);
      });
    });

    els.statusPills.addEventListener('click', e => {
      const btn = e.target.closest('.sf-btn');
      if (!btn) return;
      state.statusFilter = btn.dataset.status;
      els.statusPills.querySelectorAll('.sf-btn').forEach(b => b.classList.toggle('active', b === btn));
      if (state.data) renderMonitors(state.data.monitors || []);
    });

    els.searchInput.addEventListener('input', () => {
      state.search = els.searchInput.value;
      if (state.data) renderMonitors(state.data.monitors || []);
    });

    els.vendorsSection.addEventListener('click', e => {
      const chip = e.target.closest('.vendor-chip');
      if (!chip) return;
      const v = chip.dataset.vendor;
      state.vendorFilter = state.vendorFilter === v ? '' : v;
      renderVendors(state.data.vendors || []);
      renderMonitors(state.data.monitors || []);
    });

    els.monitorsContainer.addEventListener('mouseover', e => {
      const bar = e.target.closest('.hb-bar');
      if (bar) showBarTooltip(bar);
    });
    els.monitorsContainer.addEventListener('mouseout', e => {
      if (e.target.closest('.hb-bar')) els.tooltip.hidden = true;
    });
    els.monitorsContainer.addEventListener('click', e => {
      const row = e.target.closest('.monitor-row');
      if (row) openDrawer(Number(row.dataset.mid));
    });

    els.drawerClose.addEventListener('click', closeDrawer);
    els.drawerBackdrop.addEventListener('click', closeDrawer);
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && state.activeDrawerId) closeDrawer();
      if (e.key === '/' && document.activeElement !== els.searchInput && !state.activeDrawerId) {
        e.preventDefault();
        els.searchInput.focus();
      }
    });

    els.refreshBtn.addEventListener('click', () => loadOverview(true));
    els.themeToggle.addEventListener('click', () => {
      const cur = document.documentElement.getAttribute('data-theme');
      applyTheme(cur === 'dark' ? 'light' : 'dark');
    });
  }

  function startTimers() {
    const updateClock = () => {
      els.footerClock.textContent = fmtTimeOnly.format(new Date());
    };
    updateClock();
    updateRefreshRing();
    setInterval(() => {
      updateClock();
      if (document.hidden) return;
      state.countdown--;
      if (state.countdown <= 0) {
        loadOverview(false);
        state.countdown = REFRESH_SEC;
      }
      updateRefreshRing();
    }, 1000);
  }

  initTheme();
  bindEvents();
  startTimers();
  loadOverview(false);
})();
