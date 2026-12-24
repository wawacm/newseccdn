(() => {
  'use strict';

  const API_PREFIX = window.__NM_API_PREFIX || '/api';

  const S = {
    authed: false,
    username: '',
    csrf: '',
    tab: 'overview',
    dashboard: null,
    dnsData: null,
    dnsView: 'grouped', // grouped | flat
    dnsFilter: { domain: '', type: '', line: '', vendor: '', q: '', monitored: '' },
    dnsSelected: new Set(),
    monitors: [],
    monFilter: { q: '', status: '', vendor: '', group: '' },
    monSelected: new Set(),
    labResult: null,
    incidents: [],
    channels: [],
    notifyLogs: [],
    announcements: [],
    settings: null,
    sessions: [],
    audits: [],
    iprcEnabled: false,
    iprcPreflight: null,
    auraBusy: false,
    livePollTimer: null,
    ossAuditFilter: { target: '', reason: '', q: '', date: '' },
  };

  const els = {
    loginView: document.getElementById('login-view'),
    appView: document.getElementById('app-view'),
    loginForm: document.getElementById('login-form'),
    loginError: document.getElementById('login-error'),
    loginSubmit: document.getElementById('login-submit'),
    sidebar: document.getElementById('sidebar'),
    navList: document.getElementById('nav-list'),
    navDnsCount: document.getElementById('nav-dns-count'),
    navMonCount: document.getElementById('nav-mon-count'),
    adminUsername: document.getElementById('admin-username'),
    pageHeading: document.getElementById('page-heading'),
    pageSub: document.getElementById('page-sub'),
    tabContent: document.getElementById('tab-content'),
    modalBackdrop: document.getElementById('modal-backdrop'),
    modalTitle: document.getElementById('modal-title'),
    modalBody: document.getElementById('modal-body'),
    modalFooter: document.getElementById('modal-footer'),
    modalClose: document.getElementById('modal-close'),
    toastStack: document.getElementById('toast-stack'),
    auraOverlay: document.getElementById('auraOverlay'),
    auraClose: document.getElementById('auraClose'),
    scanState: document.getElementById('scanState'),
    scanText: document.getElementById('scanText'),
    auraStage: document.getElementById('auraStage'),
    auraStatusDot: document.getElementById('auraStatusDot'),
    auraStatusText: document.getElementById('auraStatusText'),
  };

  // --- Helpers ---
  const fmtCST = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Taipei',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  });
  function tsStr(sec) {
    if (!sec) return '—';
    return fmtCST.format(new Date(Number(sec) * 1000));
  }
  function relCountdown(sec) {
    if (!sec) return '—';
    const diff = Number(sec) - Math.floor(Date.now() / 1000);
    if (diff <= 0) return '即将执行';
    if (diff < 60) return `${diff} 秒后`;
    if (diff < 3600) return `${Math.floor(diff / 60)} 分 ${diff % 60} 秒后`;
    return `${Math.floor(diff / 3600)} 小时后`;
  }
  function esc(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function statusCN(st) {
    return { up: '正常', degraded: '波动观察', down: '确认异常', maintenance: '维护中', paused: '已暂停', pending: '待首检' }[st] || st;
  }
  function toast(msg, kind = 'info') {
    const t = document.createElement('div');
    t.className = `toast ${kind}`;
    t.textContent = msg;
    els.toastStack.appendChild(t);
    setTimeout(() => t.remove(), 3600);
  }

  async function api(path, opts = {}) {
    const method = opts.method || 'GET';
    const headers = { 'Accept': 'application/json', ...(opts.headers || {}) };
    if (method !== 'GET' && method !== 'HEAD') {
      headers['Content-Type'] = 'application/json';
      if (S.csrf) headers['X-CSRF-Token'] = S.csrf;
    }
    const resp = await fetch(API_PREFIX + path, {
      method,
      headers,
      credentials: 'same-origin',
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
    const data = await resp.json().catch(() => ({ ok: false, error: `HTTP ${resp.status}` }));
    if (resp.status === 401 && path !== '/auth/login' && path !== '/auth/me') {
      S.authed = false;
      showLogin();
      throw new Error('会话已过期，请重新登录');
    }
    if (!resp.ok || data.ok === false) {
      throw new Error(data.error || `请求失败 (${resp.status})`);
    }
    return data;
  }

  // --- Theme ---
  function initTheme() {
    const saved = localStorage.getItem('nm_admin_theme') || localStorage.getItem('nm_theme') || 'light';
    document.documentElement.setAttribute('data-theme', saved);
  }
  document.getElementById('admin-theme-btn').addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('nm_admin_theme', next);
  });

  // --- Modal ---
  function openModal(title, bodyHTML, footerHTML) {
    els.modalTitle.textContent = title;
    els.modalBody.innerHTML = bodyHTML;
    els.modalFooter.innerHTML = footerHTML;
    els.modalBackdrop.hidden = false;
  }
  function closeModal() {
    els.modalBackdrop.hidden = true;
    els.modalBody.innerHTML = '';
    els.modalFooter.innerHTML = '';
  }
  els.modalClose.addEventListener('click', closeModal);
  els.modalBackdrop.addEventListener('click', e => {
    if (e.target === els.modalBackdrop) closeModal();
  });

  // --- AURA 光圈扫描弹窗 + 最新 IPRC V3 全题库 (challenge_pool: 2) ---
  let auraStrongBot = false, auraUnusualClicks = 0, auraEnvFlags = 0;
  (function sampleAuraEnv() {
    try {
      const nav = window.navigator, ua = nav.userAgent || '', p = nav.platform || '';
      if (nav.webdriver === true || /HeadlessChrome|PhantomJS|Playwright|Selenium|Puppeteer/i.test(ua) ||
          ['__playwright__binding__', '__pwInitScripts', '__puppeteer_evaluation_script__', '_phantom',
           'callPhantom', 'domAutomationController', '__webdriver_script_fn', '__selenium_evaluate'].some(k => k in window) ||
          Object.keys(document).some(k => /^(?:\$?cdc_|__webdriver|__selenium)/.test(k))) {
        auraStrongBot = true;
      }
      const scr = window.screen || {};
      const conflict = (/Windows NT/i.test(ua) && /Mac|Linux|iPhone/i.test(p)) || (/Android|iPhone|Macintosh/i.test(ua) && /^Win/i.test(p));
      const oversized = scr.width > 0 && scr.height > 0 && (window.outerWidth > scr.width + 100 || window.outerHeight > scr.height + 100);
      auraEnvFlags = Number(conflict) + Number(oversized);
    } catch {}
    document.addEventListener('click', e => {
      if (e.isTrusted === false && (e.detail > 0 || e.clientX || e.clientY)) auraUnusualClicks++;
    }, { passive: true, capture: true });
  })();

  function auraPrefer3d() {
    return auraStrongBot || window.navigator?.webdriver === true ||
      (auraEnvFlags + Number(auraUnusualClicks > 0)) >= 2 || auraUnusualClicks >= 2;
  }

  function auraBrowserTZ() {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Taipei'; } catch { return 'Asia/Taipei'; }
  }

  function auraCollectSignals() {
    const sig = {};
    try {
      sig.timezone_offset = new Date().getTimezoneOffset();
      const nav = window.navigator;
      if (nav) {
        if (typeof nav.webdriver === 'boolean') sig.webdriver = nav.webdriver;
        if (typeof nav.platform === 'string' && nav.platform) sig.platform = nav.platform.slice(0, 64);
        if (Array.isArray(nav.languages)) sig.languages_empty = nav.languages.length === 0;
        const flags = [];
        ['__playwright', '__pw_manual', '__puppeteer', '_phantom', 'callPhantom', '__nightmare', 'domAutomation', 'domAutomationController'].forEach(k => {
          if (k in window) flags.push(k);
        });
        if (Object.keys(document).some(k => /^(\$cdc_|cdc_)/.test(k))) flags.push('cdc_webdriver');
        if (flags.length) sig.automation_flags = flags.slice(0, 8);
        sig.headless = /HeadlessChrome|PhantomJS/i.test(nav.userAgent || '') || (window.outerWidth === 0 && window.innerWidth > 0);
      }
    } catch {}
    return sig;
  }

  let auraCancelFn = null;
  function openAuraModal(scanMsg = '正在评估环境风险') {
    els.auraOverlay.hidden = false;
    els.auraOverlay.setAttribute('aria-hidden', 'false');
    els.auraOverlay.classList.remove('closing');
    els.scanState.classList.remove('hidden');
    els.scanText.textContent = scanMsg;
    els.auraStage.classList.remove('visible');
    els.auraStage.innerHTML = '';
    els.auraStatusDot.classList.remove('secure');
    els.auraStatusText.textContent = '娃娃团队_云域安全';
    requestAnimationFrame(() => els.auraOverlay.classList.add('active'));
  }

  function showAuraStage(html, secure = false, footerText = '娃娃团队_云域安全') {
    els.scanState.classList.add('hidden');
    els.auraStage.innerHTML = html;
    els.auraStatusDot.classList.toggle('secure', secure);
    els.auraStatusText.textContent = footerText;
    requestAnimationFrame(() => els.auraStage.classList.add('visible'));
  }

  function closeAuraModal() {
    els.auraOverlay.classList.remove('active');
    els.auraOverlay.classList.add('closing');
    els.auraOverlay.setAttribute('aria-hidden', 'true');
    setTimeout(() => {
      if (!els.auraOverlay.classList.contains('active')) {
        els.auraOverlay.hidden = true;
        els.auraOverlay.classList.remove('closing');
      }
    }, 280);
  }

  els.auraClose.addEventListener('click', () => {
    if (auraCancelFn) { const fn = auraCancelFn; auraCancelFn = null; fn(); }
    closeAuraModal();
  });

  // Seamless full-viewport IPRC V3 interactive challenge dialog (matching integrations/web-v3/widget.js)
  function openIPRCV3Dialog(session) {
    const url = new URL(session.url);
    if (url.origin !== 'https://iprc.wawacm.com' || url.pathname !== '/verify') {
      throw new Error('验证地址不正确');
    }
    const params = new URLSearchParams(url.hash.slice(1));
    if (params.get('id') !== session.session_id || !params.get('ticket')) {
      throw new Error('验证凭据已失效');
    }
    params.set('embed', window.location.origin);
    if (session.frame_key) {
      params.set('channel', '1');
      if (els.auraOverlay.classList.contains('active')) params.set('scan', 'parent');
    }
    url.hash = params.toString();

    return new Promise((resolve, reject) => {
      const root = document.createElement('div');
      const frame = document.createElement('iframe');
      const closeBtn = document.createElement('button');
      root.setAttribute('role', 'dialog');
      root.setAttribute('aria-modal', 'true');
      root.setAttribute('aria-label', '安全验证');
      root.style.cssText = 'position:fixed;inset:0;z-index:2147483646;background:transparent';
      frame.style.cssText = 'border:0;display:block;width:100%;height:100%;background:transparent';
      frame.referrerPolicy = 'no-referrer';
      frame.title = '人机验证';
      closeBtn.type = 'button';
      closeBtn.textContent = '关闭';
      closeBtn.style.cssText = 'position:absolute;right:18px;top:calc(16px + env(safe-area-inset-top));border:0;padding:8px 14px;background:#fff;color:#475569;border-radius:12px;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,.15)';

      let done = false;
      const timer = setTimeout(() => finish(new Error('验证已超时，请重试')), 300000);
      function finish(err, result) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        window.removeEventListener('message', onMsg);
        root.remove();
        els.auraOverlay.style.removeProperty('visibility');
        if (err) reject(err); else resolve(result);
      }
      function onMsg(ev) {
        if (ev.origin !== url.origin || ev.source !== frame.contentWindow || ev.data?.session_id !== session.session_id) return;
        switch (ev.data.type) {
          case 'iprc-bind':
            if (session.frame_key) {
              frame.contentWindow.postMessage({
                type: 'iprc-frame-key',
                session_id: session.session_id,
                key: session.frame_key,
                prefer_3d: auraPrefer3d(),
              }, url.origin);
            }
            break;
          case 'iprc-ready':
            els.auraOverlay.style.setProperty('visibility', 'hidden', 'important');
            closeBtn.hidden = true;
            frame.focus({ preventScroll: true });
            break;
          case 'iprc-cancel': finish(new Error('验证已取消，请重试')); break;
          case 'iprc-unavailable': finish(new Error('安全验证暂时不可用，请重试')); break;
          case 'rc-verification': finish(null, ev.data); break;
        }
      }
      closeBtn.onclick = () => finish(new Error('验证已取消，请重试'));
      auraCancelFn = () => finish(new Error('验证已取消'));
      window.addEventListener('message', onMsg);
      root.append(frame, closeBtn);
      document.body.appendChild(root);
      frame.src = url.href;
    });
  }

  async function runIPRCV3Challenge(level) {
    if (window.location.protocol !== 'https:') {
      throw new Error('当前触发了 ' + level + ' 级交互安全验证，请通过 https://newmonitor.wawacm.com 访问以加载 V3 验证码');
    }
    const mode = (level === 1 && !auraPrefer3d()) ? 'claw' : 'puzzle';
    const session = await api('/auth/iprc/challenge', {
      method: 'POST',
      body: { mode, context: 'admin-login', channel: 1, step: Math.min(3, Math.max(1, level)) },
    });
    if (!session.url || !session.session_id) throw new Error('安全验证初始化失败，请重试');
    const result = await openIPRCV3Dialog(session);
    if (result.session_id !== session.session_id || !/^rvr_[a-f0-9]{64}$/.test(result.token || '')) {
      throw new Error('验证结果无效，请重试');
    }
    return `iprc3.${mode}.${session.session_id}.${result.token}`;
  }

  // --- Auth Flow ---
  function showLogin() {
    if (S.livePollTimer) { clearInterval(S.livePollTimer); S.livePollTimer = null; }
    els.loginView.hidden = false;
    els.appView.hidden = true;
  }
  function showApp() {
    els.loginView.hidden = true;
    els.appView.hidden = false;
    els.adminUsername.textContent = S.username;
    loadTab(S.tab);
  }

  async function boot() {
    initTheme();
    try {
      const me = await api('/auth/me');
      S.iprcEnabled = Boolean(me.iprc_enabled);
      if (me.authenticated) {
        S.authed = true;
        S.username = me.username;
        S.csrf = me.csrf_token;
        showApp();
      } else {
        showLogin();
      }
    } catch {
      showLogin();
    }
  }

  async function postLoginRaw(payload) {
    const resp = await fetch(API_PREFIX + '/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(payload),
    });
    const data = await resp.json().catch(() => ({ ok: false, error: `HTTP ${resp.status}` }));
    return { status: resp.status, data };
  }

  els.loginForm.addEventListener('submit', async e => {
    e.preventDefault();
    if (S.auraBusy) return;
    els.loginError.hidden = true;
    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;
    if (!username || !password) return;

    if (!S.iprcEnabled) {
      els.loginSubmit.disabled = true;
      try {
        const res = await api('/auth/login', { method: 'POST', body: { username, password } });
        S.authed = true; S.username = res.username; S.csrf = res.csrf_token;
        document.getElementById('login-password').value = '';
        showApp();
      } catch (err) {
        els.loginError.textContent = err.message;
        els.loginError.hidden = false;
      } finally {
        els.loginSubmit.disabled = false;
      }
      return;
    }

    S.auraBusy = true;
    els.loginSubmit.disabled = true;
    let aborted = false;
    auraCancelFn = () => { aborted = true; };

    openAuraModal('正在评估环境风险');
    const started = Date.now();
    const tz = auraBrowserTZ();
    const signals = auraCollectSignals();

    try {
      const pf = await api('/auth/iprc/preflight', {
        method: 'POST',
        body: { timezone: tz, username, client_signals: signals },
      });
      if (aborted) return;

      // Keep the signature twin-ring scan visible for at least 460ms so transition feels intentional
      const wait = Math.max(0, 460 - (Date.now() - started));
      if (wait > 0) await new Promise(r => setTimeout(r, wait));
      if (aborted) return;

      let lvl = auraPrefer3d() ? 3 : Number(pf.effective_level || 0);
      let proof = '';

      if (lvl >= 1) {
        els.scanText.textContent = '正在加载安全挑战';
        proof = await runIPRCV3Challenge(lvl);
        if (aborted) return;
      } else {
        showAuraStage(`
          <div class="aura-pass-state">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m8 12.2 2.8 2.8L16 9.5"/></svg>
            <div class="title">环境安全，验证已通过</div>
            <div class="desc">正在安全登录控制台…</div>
          </div>
        `, true, '环境安全 · 低风险免答题');
        await new Promise(r => setTimeout(r, 420));
        if (aborted) return;
      }

      const submitOnce = async (curProof, curCtx, allowUpgrade) => {
        showAuraStage(`
          <div class="aura-submit-state">
            <div class="aura-submit-spinner"></div>
            <div class="title">正在安全登录</div>
            <div class="desc">正在核验身份与风控凭据…</div>
          </div>
        `, true);
        const { status, data } = await postLoginRaw({
          username,
          password,
          iprc_proof: curProof,
          iprc_ctx: curCtx,
          iprc_tz: tz,
          iprc_signals: signals,
        });
        if (aborted) return;
        if (status === 200 && data.ok) {
          S.authed = true;
          S.username = data.username;
          S.csrf = data.csrf_token;
          document.getElementById('login-password').value = '';
          closeAuraModal();
          showApp();
          return;
        }
        // Backend risk or auth-pressure escalated: seamlessly launch latest V3 challenge!
        if (allowUpgrade && data.need_captcha && data.iprc_score >= 1) {
          const nextLvl = auraPrefer3d() ? 3 : Number(data.iprc_score);
          els.scanState.classList.remove('hidden');
          els.auraStage.classList.remove('visible');
          els.scanText.textContent = '风险升级，正在加载加强验证';
          const newProof = await runIPRCV3Challenge(nextLvl);
          if (aborted) return;
          return submitOnce(newProof, curCtx, false);
        }
        if (allowUpgrade && data.iprc_restart) {
          const pf2 = await api('/auth/iprc/preflight', { method: 'POST', body: { timezone: tz, username, client_signals: signals } });
          if (aborted) return;
          const lvl2 = auraPrefer3d() ? 3 : Number(pf2.effective_level || 0);
          const p2 = lvl2 >= 1 ? await runIPRCV3Challenge(lvl2) : '';
          if (aborted) return;
          return submitOnce(p2, pf2.ctx || '', false);
        }
        throw new Error(data.error || '登录失败');
      };

      await submitOnce(proof, pf.ctx || '', true);
    } catch (err) {
      if (!aborted) {
        const msg = err?.message || '验证未完成';
        showAuraStage(`
          <div class="aura-error-state">
            <div class="title">验证或登录未通过</div>
            <div class="desc">${esc(msg)}</div>
            <button type="button" class="aura-retry" id="auraRetryBtn">返回重试</button>
          </div>
        `, false, '请重试');
        els.loginError.textContent = msg;
        els.loginError.hidden = false;
        const rb = document.getElementById('auraRetryBtn');
        if (rb) rb.addEventListener('click', closeAuraModal);
      }
    } finally {
      auraCancelFn = null;
      S.auraBusy = false;
      els.loginSubmit.disabled = false;
    }
  });

  document.getElementById('logout-btn').addEventListener('click', async () => {
    try { await api('/auth/logout', { method: 'POST', body: {} }); } catch {}
    S.authed = false;
    S.csrf = '';
    showLogin();
  });

  // --- Navigation ---
  const tabMeta = {
    overview: ['监控总览', '境内多线路 CDN 可用率、供应商对比与全局状态'],
    dns: ['DNS 解析站联动', '拉取 dns.wawacm.com 全部解析记录，按指定域名与线路一键加入监控'],
    monitors: ['监控线路管理', '管理多 CDN 线路、低敏防抖策略、解析漂移与批量操作'],
    lab: ['CDN 诊断实验室', '指定任意 Host + CNAME/IP 即时多解析器、多边缘节点拨测诊断'],
    scheduler: ['定时调度中心', '可视化配置全局定时巡检、并发线程、DNS 自动同步与日报推送'],
    ops_oss: ['OSS / 网盘孤立文件清理', '统一管理 AI 与 Memo 孤立文件定时清理策略、实时执行与可视化报表'],
    ops_backup: ['主库全库加密极限压缩备份', '管理 12 库加密本地快照、防满盘清理策略、Binlog 健康与单库明细报表'],
    incidents: ['故障事件中心', '查看已确认故障事件、根因多节点快照与处理说明'],
    notify: ['通知系统对接', '管理 TGNotify 与自定义 Webhook 通道、免打扰时段与投递日志'],
    announcements: ['前台公告与维护', '发布或管理前台 newmonitor.wawacm.com 状态页置顶通知'],
    settings: ['系统设置与审计', '前台展示脱敏、DNS 站对接配置、密码修改、会话与配置备份'],
  };

  els.navList.addEventListener('click', e => {
    const btn = e.target.closest('.nav-item');
    if (!btn) return;
    loadTab(btn.dataset.tab);
    els.sidebar.classList.remove('open');
  });
  document.getElementById('open-sidebar').addEventListener('click', () => els.sidebar.classList.add('open'));
  document.getElementById('close-sidebar').addEventListener('click', () => els.sidebar.classList.remove('open'));

  document.getElementById('quick-sync-dns').addEventListener('click', async () => {
    try {
      toast('正在从 dns.wawacm.com 同步解析记录…');
      const res = await api('/dns/sync', { method: 'POST', body: {} });
      const sum = res.summary;
      const errCnt = Object.keys(sum.errors || {}).length;
      toast(`同步完成：共 ${sum.total_records} 条解析，漂移 ${sum.drift_count} 条${errCnt ? `，${errCnt} 个域名报错` : ''}`, errCnt ? 'err' : 'ok');
      if (S.tab === 'dns' || S.tab === 'overview' || S.tab === 'monitors') loadTab(S.tab);
    } catch (err) {
      toast(err.message, 'err');
    }
  });

  document.getElementById('quick-add-monitor').addEventListener('click', () => openMonitorModal(null));

  async function loadTab(tab) {
    if (S.livePollTimer) { clearInterval(S.livePollTimer); S.livePollTimer = null; }
    S.tab = tab;
    document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    const [h, sub] = tabMeta[tab] || ['控制台', ''];
    els.pageHeading.textContent = h;
    els.pageSub.textContent = sub;
    els.tabContent.innerHTML = '<div class="panel">加载中…</div>';

    try {
      switch (tab) {
        case 'overview': await renderOverview(); break;
        case 'dns': await renderDNS(); break;
        case 'monitors': await renderMonitors(); break;
        case 'lab': renderLab(); break;
        case 'scheduler': await renderScheduler(); break;
        case 'ops_oss': await renderOpsOSS(); break;
        case 'ops_backup': await renderOpsBackup(); break;
        case 'incidents': await renderIncidents(); break;
        case 'notify': await renderNotify(); break;
        case 'announcements': await renderAnnouncements(); break;
        case 'settings': await renderSettings(); break;
      }
    } catch (err) {
      els.tabContent.innerHTML = `<div class="panel"><div class="form-err">${esc(err.message)}</div></div>`;
    }
  }

  // ==================== 1. OVERVIEW ====================
  async function renderOverview() {
    const d = await api('/dashboard');
    S.dashboard = d;
    els.navDnsCount.textContent = d.counts.dns_records;
    els.navMonCount.textContent = d.counts.total_monitors;

    const c = d.counts;
    const sc = d.scheduler;
    els.tabContent.innerHTML = `
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-label">监控线路总数</div>
          <div class="stat-val mono">${c.total_monitors}</div>
          <div class="stat-foot">正常 ${c.up} · 波动 ${c.degraded} · 异常 ${c.down}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">确认异常线路</div>
          <div class="stat-val mono" style="color:${c.down > 0 ? 'var(--down)' : 'var(--up)'}">${c.down}</div>
          <div class="stat-foot">维护中 ${c.maintenance} · 暂停 ${c.paused}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">DNS 站缓存解析</div>
          <div class="stat-val mono">${c.dns_records}</div>
          <div class="stat-foot">${c.dns_drifts > 0 ? `<span style="color:var(--warn)">发现 ${c.dns_drifts} 条解析漂移</span>` : `已覆盖 ${(d.dns_domains || []).join(', ')}`}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">定时调度引擎</div>
          <div class="stat-val mono" style="color:${sc.enabled ? 'var(--up)' : 'var(--warn)'}">${sc.enabled ? '运行中' : '已暂停'}</div>
          <div class="stat-foot">并发 ${sc.active_workers}/${sc.concurrency} · 同步周期 ${sc.dns_sync_interval_min}m</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">通知渠道</div>
          <div class="stat-val mono">${c.channels}</div>
          <div class="stat-foot">${d.has_dns_key ? 'DNS API 已连接' : '未配置 DNS Key'}</div>
        </div>
      </div>

      <div class="grid-2">
        <section class="panel">
          <div class="panel-head">
            <div>
              <h3 class="panel-title">CDN 供应商稳定性对比（24H / 7D 事件）</h3>
              <p class="panel-sub">一眼识别哪家 CDN 供应商存在异常或高频抖动</p>
            </div>
          </div>
          ${(d.vendors || []).length ? `
            <div class="table-wrap">
              <table>
                <thead><tr><th>CDN 供应商</th><th>线路状态</th><th>24H 可用率</th><th>均延迟</th><th>7D 故障</th><th>24H 波动</th></tr></thead>
                <tbody class="mono">
                  ${d.vendors.map(v => `
                    <tr>
                      <td><span class="badge vendor">${esc(v.vendor)}</span></td>
                      <td><span class="badge ${v.status}">${v.up_lines}/${v.total_lines} 正常</span></td>
                      <td>${v.uptime_pct.toFixed(2)}%</td>
                      <td>${v.avg_latency_ms ? v.avg_latency_ms + ' ms' : '—'}</td>
                      <td style="color:${v.incident_count > 0 ? 'var(--down)' : 'inherit'}">${v.incident_count}</td>
                      <td>${v.flap_count}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>` : '<div style="color:var(--ink-3);padding:20px 0">暂无监控线路，前往「DNS 解析站联动」挑选需要监测的域名和线路。</div>'}
        </section>

        <section class="panel">
          <div class="panel-head">
            <div>
              <h3 class="panel-title">近期确认事件与证书预警</h3>
              <p class="panel-sub">最近 7 天确认告警与 21 天内到期 SSL 证书</p>
            </div>
            <button type="button" class="btn btn-outline btn-xs" id="ov-go-dns">去选 DNS 线路 →</button>
          </div>
          ${(d.ssl_expiring || []).length ? `
            <div style="margin-bottom:12px">
              ${d.ssl_expiring.map(x => `<div class="badge warn" style="margin:0 6px 6px 0">SSL 剩余 ${x.days_left} 天 · ${esc(x.host)} (${esc(x.vendor)})</div>`).join('')}
            </div>` : ''}
          ${(d.recent_incidents || []).length ? `
            <div class="table-wrap">
              <table>
                <thead><tr><th>监控线路</th><th>CDN</th><th>状态</th><th>开始时间</th></tr></thead>
                <tbody>
                  ${d.recent_incidents.slice(0, 8).map(inc => `
                    <tr>
                      <td><strong>${esc(inc.monitor_name)}</strong><div class="mono" style="font-size:11px;color:var(--ink-3)">${esc(inc.error_summary)}</div></td>
                      <td><span class="badge vendor">${esc(inc.cdn_vendor || '—')}</span></td>
                      <td><span class="badge ${inc.status === 'resolved' ? 'up' : 'down'}">${inc.status === 'resolved' ? '已恢复' : '故障中'}</span></td>
                      <td class="mono">${tsStr(inc.started_at)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>` : '<div style="color:var(--ink-3);padding:20px 0">过去 7 天无确认故障事件，运行平稳。</div>'}
        </section>
      </div>
    `;
    document.getElementById('ov-go-dns').addEventListener('click', () => loadTab('dns'));
  }

  // ==================== 2. DNS EXPLORER ====================
  async function renderDNS() {
    const f = S.dnsFilter;
    const qs = new URLSearchParams();
    if (f.domain) qs.set('domain', f.domain);
    if (f.type) qs.set('type', f.type);
    if (f.line) qs.set('line', f.line);
    if (f.vendor) qs.set('vendor', f.vendor);
    if (f.q) qs.set('q', f.q);

    const [data, subData] = await Promise.all([
      api('/dns/records?' + qs.toString()),
      api('/subscriptions').catch(() => ({ subscriptions: [] })),
    ]);
    S.dnsData = data;
    S.subscriptions = subData.subscriptions || [];
    const subByFQDN = new Map();
    S.subscriptions.forEach(s => subByFQDN.set(`${s.root_domain}|${s.fqdn}`, s));
    let recs = data.records || [];
    if (f.monitored === 'yes') recs = recs.filter(r => r.monitored);
    if (f.monitored === 'no') recs = recs.filter(r => !r.monitored);

    const domainTabs = [''].concat(data.domains || []);
    const counts = data.domain_counts || {};
    const totalAll = Object.values(counts).reduce((a, b) => a + b, 0);
    els.navDnsCount.textContent = totalAll;

    els.tabContent.innerHTML = `
      <div class="panel">
        <div class="toolbar" style="margin-bottom:14px">
          <div class="preset-row" id="dns-domain-tabs">
            ${domainTabs.map(dm => `
              <button type="button" class="preset-pill ${f.domain === dm ? 'active' : ''}" data-domain="${esc(dm)}">
                ${dm === '' ? `全部域名 (${totalAll})` : `${esc(dm)} (${counts[dm] || 0})`}
              </button>
            `).join('')}
          </div>
          <div class="toolbar-group">
            <span class="mono" style="font-size:11.5px;color:var(--ink-3)">上次同步：${tsStr(Number(data.last_sync_at))}</span>
            <button type="button" class="btn btn-primary btn-sm" id="dns-sync-btn">↻ 拉取最新解析</button>
          </div>
        </div>

        <div class="toolbar" style="margin-bottom:14px">
          <div class="toolbar-group">
            <input type="search" id="dns-q" value="${esc(f.q)}" placeholder="搜索子域名 / CNAME / IP / 备注…">
            <select id="dns-type">
              <option value="">全部类型</option>
              ${(data.types || []).map(t => `<option value="${esc(t)}" ${f.type === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}
            </select>
            <select id="dns-line">
              <option value="">全部线路</option>
              ${(data.lines || []).map(l => `<option value="${esc(l)}" ${f.line === l ? 'selected' : ''}>${esc(l)}</option>`).join('')}
            </select>
            <select id="dns-vendor">
              <option value="">全部 CDN</option>
              ${(data.vendors || []).map(v => `<option value="${esc(v)}" ${f.vendor === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}
            </select>
            <select id="dns-monitored">
              <option value="">监控状态</option>
              <option value="no" ${f.monitored === 'no' ? 'selected' : ''}>未监控</option>
              <option value="yes" ${f.monitored === 'yes' ? 'selected' : ''}>已监控</option>
            </select>
            <button type="button" class="btn btn-outline btn-sm" id="dns-filter-apply">筛选</button>
          </div>
          <div class="toolbar-group">
            <button type="button" class="btn ${S.dnsView === 'grouped' ? 'btn-primary' : 'btn-outline'} btn-xs" id="dns-view-grouped">按域名聚合</button>
            <button type="button" class="btn ${S.dnsView === 'flat' ? 'btn-primary' : 'btn-outline'} btn-xs" id="dns-view-flat">平铺列表</button>
          </div>
        </div>

        <div class="batch-bar" id="dns-batch-bar" ${S.dnsSelected.size ? '' : 'hidden'} style="margin-bottom:12px">
          <span>已勾选 <strong class="mono">${S.dnsSelected.size}</strong> 条 DNS 线路</span>
          <div class="toolbar-group">
            <button type="button" class="btn btn-primary btn-sm" id="dns-batch-add">+ 批量加入监控</button>
            <button type="button" class="btn btn-ghost btn-sm" id="dns-batch-clear">取消勾选</button>
          </div>
        </div>

        <div id="dns-list-wrap">
          ${recs.length === 0 ? '<div style="padding:36px 0;text-align:center;color:var(--ink-3)">暂无解析记录，请点击右上角「拉取最新解析」从 dns.wawacm.com 同步。</div>'
            : (S.dnsView === 'grouped' ? renderDNSGrouped(recs, subByFQDN) : renderDNSFlat(recs))}
        </div>
      </div>
    `;

    // Bind DNS events
    document.getElementById('dns-domain-tabs').addEventListener('click', e => {
      const b = e.target.closest('.preset-pill');
      if (!b) return;
      S.dnsFilter.domain = b.dataset.domain;
      renderDNS();
    });
    document.getElementById('dns-sync-btn').addEventListener('click', async () => {
      try {
        toast('正在从 dns.wawacm.com 同步所有配置域名的解析记录…');
        const res = await api('/dns/sync', { method: 'POST', body: {} });
        toast(`同步成功：共 ${res.summary.total_records} 条解析`, 'ok');
        renderDNS();
      } catch (err) { toast(err.message, 'err'); }
    });
    const applyDNSFilter = () => {
      S.dnsFilter.q = document.getElementById('dns-q').value.trim();
      S.dnsFilter.type = document.getElementById('dns-type').value;
      S.dnsFilter.line = document.getElementById('dns-line').value;
      S.dnsFilter.vendor = document.getElementById('dns-vendor').value;
      S.dnsFilter.monitored = document.getElementById('dns-monitored').value;
      renderDNS();
    };
    document.getElementById('dns-filter-apply').addEventListener('click', applyDNSFilter);
    document.getElementById('dns-q').addEventListener('keydown', e => { if (e.key === 'Enter') applyDNSFilter(); });
    ['dns-type', 'dns-line', 'dns-vendor', 'dns-monitored'].forEach(id => {
      document.getElementById(id).addEventListener('change', applyDNSFilter);
    });
    document.getElementById('dns-view-grouped').addEventListener('click', () => { S.dnsView = 'grouped'; renderDNS(); });
    document.getElementById('dns-view-flat').addEventListener('click', () => { S.dnsView = 'flat'; renderDNS(); });

    document.getElementById('dns-list-wrap').addEventListener('change', e => {
      const cb = e.target.closest('.dns-chk');
      if (!cb) return;
      const key = cb.dataset.key;
      if (cb.checked) S.dnsSelected.add(key); else S.dnsSelected.delete(key);
      const bar = document.getElementById('dns-batch-bar');
      bar.hidden = S.dnsSelected.size === 0;
      bar.querySelector('strong').textContent = S.dnsSelected.size;
    });

    document.getElementById('dns-list-wrap').addEventListener('click', e => {
      const subBtn = e.target.closest('.dns-sub-host');
      if (subBtn) {
        const root = subBtn.dataset.root;
        const fqdn = subBtn.dataset.fqdn;
        const hostRecs = recs.filter(r => r.root_domain === root && r.fqdn === fqdn && ['CNAME', 'A', 'AAAA'].includes(r.record_type));
        openSubscriptionModal(root, fqdn, hostRecs, subByFQDN.get(`${root}|${fqdn}`) || null);
        return;
      }
      const addBtn = e.target.closest('.dns-add-one');
      if (addBtn) {
        const rec = recs.find(r => `${r.root_domain}|${r.record_id}` === addBtn.dataset.key);
        if (rec) openMonitorModalFromDNS(rec);
        return;
      }
      const diagBtn = e.target.closest('.dns-diag-one');
      if (diagBtn) {
        const rec = recs.find(r => `${r.root_domain}|${r.record_id}` === diagBtn.dataset.key);
        if (rec) {
          S.tab = 'lab';
          loadTab('lab').then(() => {
            document.getElementById('lab-host').value = rec.fqdn.startsWith('*.') ? '' : rec.fqdn;
            document.getElementById('lab-mode').value = (rec.record_type === 'A' || rec.record_type === 'AAAA') ? 'direct_ip' : 'cname_multi_ip';
            document.getElementById('lab-target').value = rec.value;
          });
        }
      }
    });

    document.getElementById('dns-batch-clear').addEventListener('click', () => {
      S.dnsSelected.clear();
      renderDNS();
    });
    document.getElementById('dns-batch-add').addEventListener('click', () => openBatchAddFromDNSModal(recs));
  }

  function renderDNSGrouped(recs, subByFQDN) {
    const groups = new Map();
    for (const r of recs) {
      if (!groups.has(r.fqdn)) groups.set(r.fqdn, []);
      groups.get(r.fqdn).push(r);
    }
    const out = [];
    for (const [fqdn, items] of groups.entries()) {
      const webItems = items.filter(x => ['CNAME', 'A', 'AAAA'].includes(x.record_type));
      const root = items[0].root_domain;
      const sub = subByFQDN ? subByFQDN.get(`${root}|${fqdn}`) : null;
      const canSub = webItems.length > 0 && !fqdn.startsWith('*.');
      out.push(`
        <div class="dns-group-card">
          <div class="dns-group-head">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <strong class="mono" style="font-size:13.5px">${esc(fqdn)}</strong>
              <span class="badge">${items.length} 条记录</span>
              ${webItems.length > 1 ? `<span class="badge info">多线路 (${webItems.length})</span>` : ''}
              ${sub && sub.enabled ? '<span class="badge up">整子解析自动同步</span>' : ''}
            </div>
            <div style="display:flex;align-items:center;gap:8px">
              ${canSub ? `<button type="button" class="btn ${sub ? 'btn-outline' : 'btn-primary'} btn-xs dns-sub-host" data-root="${esc(root)}" data-fqdn="${esc(fqdn)}">${sub ? '⚙ 编辑自动同步' : '★ 整子解析自动监控'}</button>` : ''}
              <span class="mono" style="font-size:11.5px;color:var(--ink-3)">${esc(root)}</span>
            </div>
          </div>
          <div class="table-wrap" style="border:0;border-radius:0">
            <table>
              <thead><tr><th style="width:34px"></th><th>类型</th><th>线路</th><th>CDN 识别</th><th>记录值 (CNAME / IP)</th><th>状态</th><th>操作</th></tr></thead>
              <tbody>${items.map(r => renderDNSRow(r, false)).join('')}</tbody>
            </table>
          </div>
        </div>
      `);
    }
    return out.join('');
  }

  function renderDNSFlat(recs) {
    return `
      <div class="table-wrap">
        <table>
          <thead><tr><th style="width:34px"></th><th>完整域名 (FQDN)</th><th>类型</th><th>线路</th><th>CDN 识别</th><th>记录值</th><th>状态</th><th>操作</th></tr></thead>
          <tbody>
            ${recs.map(r => renderDNSRow(r, true)).join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  function renderDNSRow(r, showFQDN = false) {
    const key = `${r.root_domain}|${r.record_id}`;
    const selectable = ['CNAME', 'A', 'AAAA'].includes(r.record_type);
    const checked = S.dnsSelected.has(key) ? 'checked' : '';
    return `
      <tr>
        <td>${selectable ? `<input type="checkbox" class="dns-chk" data-key="${esc(key)}" ${checked}>` : ''}</td>
        ${showFQDN ? `<td class="mono"><strong>${esc(r.fqdn)}</strong></td>` : ''}
        <td class="mono"><span class="badge">${esc(r.record_type)}</span></td>
        <td><span class="badge line">${esc(r.line_name || r.line || '默认')}</span></td>
        <td>${r.cdn_vendor ? `<span class="badge vendor">${esc(r.cdn_vendor)}</span>` : '<span style="color:var(--ink-3)">—</span>'}</td>
        <td class="mono cell-ellipsis" title="${esc(r.value)}">${esc(r.value)}</td>
        <td>
          ${r.status === '0' ? '<span class="badge warn">DNS暂停</span>' : (r.monitored ? '<span class="badge up">已监控</span>' : '<span class="badge">未监控</span>')}
        </td>
        <td style="white-space:nowrap">
          ${selectable ? `
            <button type="button" class="btn btn-primary btn-xs dns-add-one" data-key="${esc(key)}">${r.monitored ? '+ 再加监控' : '+ 加入监控'}</button>
            <button type="button" class="btn btn-outline btn-xs dns-diag-one" data-key="${esc(key)}">即时拨测</button>
          ` : '<span style="color:var(--ink-3);font-size:11.5px">非 Web 解析</span>'}
        </td>
      </tr>
    `;
  }

  function openMonitorModalFromDNS(rec) {
    const isWildcard = rec.fqdn.startsWith('*.');
    const hostGuess = isWildcard ? '' : rec.fqdn;
    const mode = (rec.record_type === 'A' || rec.record_type === 'AAAA') ? 'direct_ip' : 'cname_multi_ip';
    openMonitorModal({
      name: hostGuess ? `${hostGuess} · ${rec.line_name || '默认'}` : '',
      host: hostGuess,
      root_domain: rec.root_domain,
      dns_record_id: rec.record_id,
      dns_line: rec.line,
      dns_line_name: rec.line_name || '默认',
      resolve_mode: mode,
      target_value: rec.value,
      cdn_vendor: rec.cdn_vendor || '',
      scheme: 'https',
      port: 443,
      path: '/',
      method: 'GET',
      expected_status: '200-399',
      schedule_mode: 'interval',
      interval_sec: 180,
      timeout_sec: 10,
      probe_strategy: 'vendor_failover',
      max_probe_ips: 3,
      min_healthy_ips: 1,
      retry_delay_sec: 12,
      fail_threshold: 3,
      recover_threshold: 2,
      alert_cooldown_min: 30,
      alert_priority: 'high',
      ssl_warn_days: 14,
      enabled: true,
      is_public: true,
    });
  }

  function openBatchAddFromDNSModal(allRecs) {
    const chosen = allRecs.filter(r => S.dnsSelected.has(`${r.root_domain}|${r.record_id}`) && !r.fqdn.startsWith('*.'));
    if (!chosen.length) {
      toast('勾选项中无可批量导入的具体子域名（通配符 * 请单独点「加入监控」指定 Host）', 'err');
      return;
    }
    openModal(
      `批量导入 ${chosen.length} 条线路到监控`,
      `
        <div class="stack-form">
          <div style="font-size:12.5px;color:var(--ink-2)">将使用低敏多 IP CDN 供应商策略批量创建监控项：</div>
          <div class="code-pre" style="max-height:130px;overflow:auto">${chosen.map(r => `${r.fqdn}  [${r.line_name}]  →  ${r.value} (${r.cdn_vendor || r.record_type})`).join('\n')}</div>
          <div class="grid-2">
            <label class="field"><span>业务分组</span><input type="text" id="ba-group" value="核心业务"></label>
            <label class="field"><span>探测路径</span><input type="text" id="ba-path" value="/"></label>
            <label class="field"><span>定时频率 (秒)</span>
              <select id="ba-interval">
                <option value="120">每 2 分钟</option>
                <option value="180" selected>每 3 分钟 (推荐)</option>
                <option value="300">每 5 分钟</option>
                <option value="600">每 10 分钟</option>
              </select>
            </label>
            <label class="field"><span>确认异常阈值 (防偶发)</span>
              <select id="ba-fail">
                <option value="2">连续 2 轮失败</option>
                <option value="3" selected>连续 3 轮失败 (推荐)</option>
                <option value="4">连续 4 轮失败</option>
              </select>
            </label>
            <label class="field"><span>最多探测边缘 IP 数</span><input type="number" id="ba-maxip" value="3" min="1" max="8"></label>
            <label class="field"><span>软复检间隔 (秒)</span><input type="number" id="ba-retry" value="12" min="0" max="60"></label>
          </div>
          <div class="toolbar-group">
            <label class="check-row"><input type="checkbox" id="ba-public" checked>在前台状态页公开展示</label>
            <label class="check-row"><input type="checkbox" id="ba-probenow" checked>导入后立即触发首轮探测</label>
          </div>
        </div>
      `,
      `
        <button type="button" class="btn btn-outline" id="ba-cancel">取消</button>
        <button type="button" class="btn btn-primary" id="ba-confirm">确认批量导入 (${chosen.length})</button>
      `
    );
    document.getElementById('ba-cancel').addEventListener('click', closeModal);
    document.getElementById('ba-confirm').addEventListener('click', async () => {
      try {
        const res = await api('/dns/add-monitors', {
          method: 'POST',
          body: {
            items: chosen.map(r => ({ root_domain: r.root_domain, record_id: r.record_id })),
            defaults: {
              group_name: document.getElementById('ba-group').value.trim(),
              path: document.getElementById('ba-path').value.trim() || '/',
              interval_sec: Number(document.getElementById('ba-interval').value),
              fail_threshold: Number(document.getElementById('ba-fail').value),
              max_probe_ips: Number(document.getElementById('ba-maxip').value),
              min_healthy_ips: 1,
              retry_delay_sec: Number(document.getElementById('ba-retry').value),
              recover_threshold: 2,
              is_public: document.getElementById('ba-public').checked,
              probe_now: document.getElementById('ba-probenow').checked,
            },
          },
        });
        S.dnsSelected.clear();
        closeModal();
        toast(`成功导入 ${res.created.length} 条监控线路`, 'ok');
        renderDNS();
      } catch (err) { toast(err.message, 'err'); }
    });
  }

  // ==================== 3. MONITORS ====================
  async function renderMonitors() {
    const [data, foData] = await Promise.all([
      api('/monitors'),
      api('/failover/policies').catch(() => ({ policies: [] })),
    ]);
    S.monitors = data.monitors || [];
    S.failoverPolicies = foData.policies || [];
    const foByMon = new Map();
    S.failoverPolicies.forEach(p => foByMon.set(p.monitor_id, p));
    els.navMonCount.textContent = S.monitors.length;

    const groups = [...new Set(S.monitors.map(m => m.group_name).filter(Boolean))];
    const vendors = [...new Set(S.monitors.map(m => m.cdn_vendor).filter(Boolean))];

    const f = S.monFilter;
    const filtered = S.monitors.filter(m => {
      if (f.status && m.current_status !== f.status) return false;
      if (f.vendor && m.cdn_vendor !== f.vendor) return false;
      if (f.group && m.group_name !== f.group) return false;
      if (f.q) {
        const hay = `${m.name} ${m.host} ${m.target_value} ${m.dns_line_name} ${m.cdn_vendor} ${m.group_name}`.toLowerCase();
        if (!hay.includes(f.q.toLowerCase())) return false;
      }
      return true;
    });

    els.tabContent.innerHTML = `
      <div class="panel">
        <div class="toolbar" style="margin-bottom:14px">
          <div class="toolbar-group">
            <input type="search" id="mon-q" value="${esc(f.q)}" placeholder="搜索名称 / Host / CNAME…">
            <select id="mon-status">
              <option value="">全部状态</option>
              <option value="up" ${f.status === 'up' ? 'selected' : ''}>正常</option>
              <option value="degraded" ${f.status === 'degraded' ? 'selected' : ''}>波动观察</option>
              <option value="down" ${f.status === 'down' ? 'selected' : ''}>确认异常</option>
              <option value="maintenance" ${f.status === 'maintenance' ? 'selected' : ''}>维护中</option>
              <option value="paused" ${f.status === 'paused' ? 'selected' : ''}>已暂停</option>
            </select>
            <select id="mon-vendor">
              <option value="">全部 CDN</option>
              ${vendors.map(v => `<option value="${esc(v)}" ${f.vendor === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}
            </select>
            <select id="mon-group">
              <option value="">全部分组</option>
              ${groups.map(g => `<option value="${esc(g)}" ${f.group === g ? 'selected' : ''}>${esc(g)}</option>`).join('')}
            </select>
          </div>
          <div class="toolbar-group">
            <button type="button" class="btn btn-outline btn-sm" id="mon-refresh">刷新</button>
            <button type="button" class="btn btn-primary btn-sm" id="mon-add-btn">+ 手动新建线路</button>
          </div>
        </div>

        <div class="batch-bar" id="mon-batch-bar" ${S.monSelected.size ? '' : 'hidden'} style="margin-bottom:12px">
          <span>已选 <strong class="mono">${S.monSelected.size}</strong> 条线路</span>
          <div class="toolbar-group">
            <button type="button" class="btn btn-outline btn-xs mon-batch" data-act="probe_now">立即探测</button>
            <button type="button" class="btn btn-outline btn-xs mon-batch" data-act="enable">启用</button>
            <button type="button" class="btn btn-outline btn-xs mon-batch" data-act="disable">暂停</button>
            <button type="button" class="btn btn-outline btn-xs mon-batch" data-act="maintenance_on">进入维护</button>
            <button type="button" class="btn btn-outline btn-xs mon-batch" data-act="maintenance_off">结束维护</button>
            <button type="button" class="btn btn-outline btn-xs mon-batch" data-act="public_on">前台公开</button>
            <button type="button" class="btn btn-outline btn-xs mon-batch" data-act="public_off">前台隐藏</button>
            <button type="button" class="btn btn-danger btn-xs mon-batch" data-act="delete">批量删除</button>
          </div>
        </div>

        ${filtered.length === 0 ? '<div style="padding:36px 0;text-align:center;color:var(--ink-3)">暂无监控线路。你可以从「DNS 解析站联动」一键导入，或点击右上角手动新建。</div>' : `
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th style="width:32px"><input type="checkbox" id="mon-chk-all"></th>
                  <th>状态</th>
                  <th>站点与线路</th>
                  <th>CDN / 目标 CNAME</th>
                  <th>定时与防抖策略</th>
                  <th>24H 态势</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                ${filtered.map(m => {
                  const schedText = m.schedule_mode === 'cron' ? `Cron: ${m.cron_expr}` : `每 ${Math.round(m.interval_sec / 60 * 10) / 10} 分钟`;
                  const driftBadge = m.dns_drift_status
                    ? `<div style="margin-top:4px"><span class="badge warn">DNS 漂移: ${esc(m.dns_drift_value || m.dns_drift_status)}</span>
                       ${m.dns_drift_status === 'changed' ? `<button type="button" class="btn btn-xs btn-success mon-drift-apply" data-id="${m.id}">同步新值</button>` : ''}
                       <button type="button" class="btn btn-xs btn-ghost mon-drift-dismiss" data-id="${m.id}">忽略</button></div>` : '';
                  const bars = (m.buckets || []).slice(-20).map(b => `<span class="mini-bar ${b.status}"></span>`).join('');
                  const fp = foByMon.get(m.id);
                  const fpBadge = fp
                    ? (fp.state === 'failed_over'
                        ? `<span class="badge warn">已容灾切至 ${esc(fp.active_vendor || fp.active_value)}</span>`
                        : (fp.enabled ? `<span class="badge info">容灾护航 (${(fp.fallback_chain || []).length}级)</span>` : '<span class="badge">容灾已停用</span>'))
                    : '';
                  return `
                    <tr>
                      <td><input type="checkbox" class="mon-chk" data-id="${m.id}" ${S.monSelected.has(m.id) ? 'checked' : ''}></td>
                      <td>
                        <span class="badge ${m.current_status}">${statusCN(m.current_status)}</span>
                        ${!m.is_public ? '<div style="font-size:11px;color:var(--ink-3);margin-top:3px">仅后台可见</div>' : ''}
                      </td>
                      <td>
                        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                          <strong>${esc(m.name)}</strong>
                          ${m.subscription_id > 0 ? '<span class="badge up">自动同步</span>' : ''}
                          ${fpBadge}
                        </div>
                        <div class="mono" style="font-size:11.5px;color:var(--ink-3)">前台名：<strong>${esc(m.public_name || m.name)}</strong>${m.public_name_locked ? ' (已锁定)' : ''} · ${esc(m.group_name)}</div>
                        ${m.last_error ? `<div style="font-size:11.5px;color:var(--down);margin-top:2px">${esc(m.last_error.slice(0, 90))}</div>` : ''}
                      </td>
                      <td>
                        <div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:3px">
                          ${m.dns_line_name ? `<span class="badge line">${esc(m.dns_line_name)}</span>` : ''}
                          ${m.cdn_vendor ? `<span class="badge vendor">${esc(m.cdn_vendor)}</span>` : ''}
                        </div>
                        <div class="mono cell-ellipsis" style="font-size:11.5px;color:var(--ink-2)" title="${esc(m.target_value)}">${esc(m.target_value || '系统 DNS')}</div>
                        ${driftBadge}
                      </td>
                      <td class="mono" style="font-size:11.5px;color:var(--ink-2)">
                        <div>${esc(schedText)}</div>
                        <div>测 ${m.max_probe_ips}IP(≥${m.min_healthy_ips}) · ${m.fail_threshold}轮确认</div>
                        <div style="color:var(--ink-3)">下次: ${relCountdown(m.next_check_at)}</div>
                      </td>
                      <td class="mono">
                        <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px">
                          <strong>${m.uptime_24h.toFixed(2)}%</strong>
                          <span style="color:var(--ink-3)">${m.last_latency_ms ? m.last_latency_ms + 'ms' : '—'}</span>
                          ${m.last_http_status ? `<span class="badge">HTTP ${m.last_http_status}</span>` : ''}
                        </div>
                        <div class="mini-bars">${bars}</div>
                      </td>
                      <td style="white-space:nowrap">
                        <button type="button" class="btn btn-outline btn-xs mon-probe" data-id="${m.id}">立即测</button>
                        ${m.dns_record_id ? `<button type="button" class="btn ${fp && fp.state === 'failed_over' ? 'btn-warning' : 'btn-outline'} btn-xs mon-fo" data-id="${m.id}">容灾</button>` : ''}
                        <button type="button" class="btn btn-outline btn-xs mon-hist" data-id="${m.id}">历史</button>
                        <button type="button" class="btn btn-outline btn-xs mon-edit" data-id="${m.id}">编辑</button>
                        <button type="button" class="btn btn-danger btn-xs mon-del" data-id="${m.id}">删</button>
                      </td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
        `}
      </div>
    `;

    // Bind events
    document.getElementById('mon-q').addEventListener('input', e => { S.monFilter.q = e.target.value; renderMonitors(); });
    document.getElementById('mon-status').addEventListener('change', e => { S.monFilter.status = e.target.value; renderMonitors(); });
    document.getElementById('mon-vendor').addEventListener('change', e => { S.monFilter.vendor = e.target.value; renderMonitors(); });
    document.getElementById('mon-group').addEventListener('change', e => { S.monFilter.group = e.target.value; renderMonitors(); });
    document.getElementById('mon-refresh').addEventListener('click', renderMonitors);
    document.getElementById('mon-add-btn').addEventListener('click', () => openMonitorModal(null));

    const chkAll = document.getElementById('mon-chk-all');
    if (chkAll) {
      chkAll.addEventListener('change', () => {
        if (chkAll.checked) filtered.forEach(m => S.monSelected.add(m.id));
        else S.monSelected.clear();
        renderMonitors();
      });
    }
    els.tabContent.querySelectorAll('.mon-chk').forEach(cb => {
      cb.addEventListener('change', () => {
        const id = Number(cb.dataset.id);
        if (cb.checked) S.monSelected.add(id); else S.monSelected.delete(id);
        const bar = document.getElementById('mon-batch-bar');
        bar.hidden = S.monSelected.size === 0;
        bar.querySelector('strong').textContent = S.monSelected.size;
      });
    });

    els.tabContent.querySelectorAll('.mon-batch').forEach(btn => {
      btn.addEventListener('click', async () => {
        const act = btn.dataset.act;
        if (act === 'delete' && !confirm(`确定删除已选中的 ${S.monSelected.size} 条监控线路吗？`)) return;
        try {
          await api('/monitors/batch', { method: 'POST', body: { ids: [...S.monSelected], action: act } });
          S.monSelected.clear();
          toast('批量操作已执行', 'ok');
          renderMonitors();
        } catch (err) { toast(err.message, 'err'); }
      });
    });

    els.tabContent.querySelectorAll('.mon-probe').forEach(btn => {
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        btn.textContent = '探测中…';
        try {
          const res = await api(`/monitors/${btn.dataset.id}/probe`, { method: 'POST', body: {} });
          const sum = res.summary;
          toast(sum.round_ok
            ? `探测通过：HTTP ${sum.http_status} · ${sum.latency_ms}ms (${sum.ips_healthy}/${sum.ips_tested} IP 正常)`
            : `探测未通过：${sum.error_summary}`, sum.round_ok ? 'ok' : 'err');
          renderMonitors();
        } catch (err) {
          toast(err.message, 'err');
          btn.disabled = false;
          btn.textContent = '立即测';
        }
      });
    });

    els.tabContent.querySelectorAll('.mon-edit').forEach(btn => {
      btn.addEventListener('click', () => {
        const m = S.monitors.find(x => x.id === Number(btn.dataset.id));
        if (m) openMonitorModal(m);
      });
    });

    els.tabContent.querySelectorAll('.mon-fo').forEach(btn => {
      btn.addEventListener('click', () => {
        const m = S.monitors.find(x => x.id === Number(btn.dataset.id));
        if (m) openFailoverModal(m, foByMon.get(m.id) || null);
      });
    });

    els.tabContent.querySelectorAll('.mon-hist').forEach(btn => {
      btn.addEventListener('click', () => openMonitorHistoryModal(Number(btn.dataset.id)));
    });

    els.tabContent.querySelectorAll('.mon-del').forEach(btn => {
      btn.addEventListener('click', async () => {
        if (!confirm('确认删除该监控线路及其历史数据？')) return;
        try {
          await api(`/monitors/${btn.dataset.id}`, { method: 'DELETE' });
          toast('已删除监控线路', 'ok');
          renderMonitors();
        } catch (err) { toast(err.message, 'err'); }
      });
    });

    els.tabContent.querySelectorAll('.mon-drift-apply, .mon-drift-dismiss').forEach(btn => {
      btn.addEventListener('click', async () => {
        const apply = btn.classList.contains('mon-drift-apply');
        try {
          await api(`/monitors/${btn.dataset.id}/resolve-drift`, { method: 'POST', body: { apply } });
          toast(apply ? '已同步最新 DNS 目标值' : '已忽略漂移提醒', 'ok');
          renderMonitors();
        } catch (err) { toast(err.message, 'err'); }
      });
    });
  }

  function openMonitorModal(m) {
    const isEdit = Boolean(m && m.id);
    const v = {
      name: '', public_name: '', public_name_locked: false, subscription_id: 0, group_name: '核心业务', tags: '', host: '', root_domain: '', dns_record_id: '',
      dns_line: '', dns_line_name: '默认', resolve_mode: 'cname_multi_ip', target_value: '',
      extra_ips: '', resolvers: '', cdn_vendor: '', scheme: 'https', port: 443, path: '/',
      method: 'GET', custom_headers: '{}', user_agent: '', follow_redirects: false, skip_tls_verify: false,
      expected_status: '200-399', expected_keyword: '', forbidden_keyword: '', expected_header: '',
      schedule_mode: 'interval', interval_sec: 180, cron_expr: '*/3 * * * *', timeout_sec: 10,
      probe_strategy: 'vendor_failover', max_probe_ips: 3, min_healthy_ips: 1, retry_delay_sec: 12,
      fail_threshold: 3, recover_threshold: 2, alert_cooldown_min: 30, alert_priority: 'high',
      ssl_warn_days: 14, enabled: true, is_public: true, maintenance: false, sort_order: 100, notes: '',
      ...(m || {}),
    };

    openModal(
      isEdit ? `编辑监控线路 · #${v.id}` : '新建监控线路',
      `
        <div class="modal-tabs" id="mon-modal-tabs">
          <button type="button" class="modal-tab active" data-pane="base">1. 基础与线路</button>
          <button type="button" class="modal-tab" data-pane="http">2. HTTP 与断言</button>
          <button type="button" class="modal-tab" data-pane="cdn">3. 多 IP 与低敏防抖</button>
          <button type="button" class="modal-tab" data-pane="sched">4. 可视化定时计划</button>
        </div>

        <div class="mon-pane stack-form" data-pane="base">
          <div class="grid-2">
            <label class="field"><span>后台内部名称 (告警与后台展示)</span><input type="text" id="mf-name" value="${esc(v.name)}" placeholder="如 newcdnjs.wawacm.com · 联通线路-1 (七牛云 CDN)"></label>
            <label class="field"><span>前台自定义显示名 (公开页防泄露 CDN)</span><input type="text" id="mf-pubname" value="${esc(v.public_name)}" placeholder="如 联通线路-1 / 境外线路 / 默认线路-1"></label>
            <label class="field"><span>业务分组 (前台卡片标题)</span><input type="text" id="mf-group" value="${esc(v.group_name)}" placeholder="如 newcdnjs.wawacm.com"></label>
            <label class="field"><span>目标站点域名 (Host / TLS SNI) *</span><input type="text" id="mf-host" value="${esc(v.host)}" placeholder="newcdnjs.wawacm.com"></label>
            <label class="field"><span>线路名称</span><input type="text" id="mf-line" value="${esc(v.dns_line_name)}" placeholder="中国联通 / 境外 / 默认"></label>
            <label class="field"><span>探测解析模式</span>
              <select id="mf-rmode">
                <option value="cname_multi_ip" ${v.resolve_mode === 'cname_multi_ip' ? 'selected' : ''}>CNAME 多 IP 供应商探测 (推荐)</option>
                <option value="direct_ip" ${v.resolve_mode === 'direct_ip' ? 'selected' : ''}>直连指定 IP</option>
                <option value="system_dns" ${v.resolve_mode === 'system_dns' ? 'selected' : ''}>直接解析 Host 域名</option>
              </select>
            </label>
            <label class="field"><span>CDN 供应商标签 (仅后台和通知可见)</span><input type="text" id="mf-vendor" value="${esc(v.cdn_vendor)}" placeholder="EdgeOne / Cloudflare / 七牛云 CDN"></label>
            <label class="field"><span>前台命名保护</span>
              <label class="check-row" style="margin-top:8px"><input type="checkbox" id="mf-publock" ${v.public_name_locked ? 'checked' : ''}>锁定自定义前台名（不被自动同步改写）</label>
            </label>
          </div>
          <label class="field"><span>解析目标值 (CNAME 域名 或 直连 IP)</span>
            <input type="text" id="mf-target" value="${esc(v.target_value)}" placeholder="如 appsec.wawacm.com.eo.dnse5.com 或 cffast.wawacm.com">
            <small>CNAME 模式下会自动通过阿里云/DNSPod/百度/本地多解析器提取多条边缘 IP 并绑定上方 Host + SNI 进行检测。</small>
          </label>
          <div class="grid-2">
            <label class="field"><span>附加/备用 IP (可选，逗号分隔)</span><input type="text" id="mf-extraip" value="${esc(v.extra_ips)}" placeholder="留空自动解析"></label>
            <label class="field"><span>排序权重 (小靠前)</span><input type="number" id="mf-sort" value="${v.sort_order}"></label>
          </div>
          <div class="toolbar-group">
            <label class="check-row"><input type="checkbox" id="mf-enabled" ${v.enabled ? 'checked' : ''}>启用定时监控</label>
            <label class="check-row"><input type="checkbox" id="mf-public" ${v.is_public ? 'checked' : ''}>在前台状态页公开</label>
            <label class="check-row"><input type="checkbox" id="mf-maint" ${v.maintenance ? 'checked' : ''}>维护模式 (不告警)</label>
          </div>
        </div>

        <div class="mon-pane stack-form" data-pane="http" hidden>
          <div class="grid-3">
            <label class="field"><span>协议</span>
              <select id="mf-scheme">
                <option value="https" ${v.scheme === 'https' ? 'selected' : ''}>HTTPS</option>
                <option value="http" ${v.scheme === 'http' ? 'selected' : ''}>HTTP</option>
              </select>
            </label>
            <label class="field"><span>端口</span><input type="number" id="mf-port" value="${v.port}"></label>
            <label class="field"><span>请求方法</span>
              <select id="mf-method">
                <option value="GET" ${v.method === 'GET' ? 'selected' : ''}>GET</option>
                <option value="HEAD" ${v.method === 'HEAD' ? 'selected' : ''}>HEAD</option>
              </select>
            </label>
          </div>
          <div class="grid-2">
            <label class="field"><span>请求路径</span><input type="text" id="mf-path" value="${esc(v.path)}" placeholder="/ 或 /health"></label>
            <label class="field"><span>允许状态码</span><input type="text" id="mf-status" value="${esc(v.expected_status)}" placeholder="200-399 或 200,302,405"></label>
            <label class="field"><span>期望页面关键字 (可选)</span><input type="text" id="mf-kw" value="${esc(v.expected_keyword)}"></label>
            <label class="field"><span>禁用关键字/拦截页检测 (可选)</span><input type="text" id="mf-fkw" value="${esc(v.forbidden_keyword)}"></label>
            <label class="field"><span>期望响应头 (可选 Header: 值)</span><input type="text" id="mf-hdr" value="${esc(v.expected_header)}" placeholder="Content-Type: json"></label>
            <label class="field"><span>SSL 证书到期预警天数 (0 关闭)</span><input type="number" id="mf-sslwarn" value="${v.ssl_warn_days}" min="0" max="90"></label>
          </div>
          <label class="field"><span>自定义请求头 JSON</span><textarea id="mf-customhdr" rows="2">${esc(v.custom_headers || '{}')}</textarea></label>
          <div class="toolbar-group">
            <label class="check-row"><input type="checkbox" id="mf-redir" ${v.follow_redirects ? 'checked' : ''}>跟随 301/302 重定向</label>
            <label class="check-row"><input type="checkbox" id="mf-skiptls" ${v.skip_tls_verify ? 'checked' : ''}>跳过 TLS 证书校验 (不推荐)</label>
          </div>
        </div>

        <div class="mon-pane stack-form" data-pane="cdn" hidden>
          <div class="grid-2">
            <label class="field"><span>CDN 多 IP 探测策略</span>
              <select id="mf-strategy">
                <option value="vendor_failover" ${v.probe_strategy === 'vendor_failover' ? 'selected' : ''}>供应商故障转移 (单节点通即判正常，不通自动换下个 IP)</option>
                <option value="sample_all" ${v.probe_strategy === 'sample_all' ? 'selected' : ''}>多节点全采样 (并发测完多 IP，达标数 ≥ 最少正常数即判正常)</option>
              </select>
            </label>
            <label class="field"><span>单次请求超时 (秒)</span><input type="number" id="mf-timeout" value="${v.timeout_sec}" min="2" max="60"></label>
            <label class="field"><span>单轮最多探测边缘 IP 数</span><input type="number" id="mf-maxip" value="${v.max_probe_ips}" min="1" max="12"></label>
            <label class="field"><span>最少正常 IP 数即判定该 CDN 正常</span><input type="number" id="mf-minip" value="${v.min_healthy_ips}" min="1" max="8"></label>
            <label class="field"><span>偶发失败软复检等待 (秒)</span>
              <input type="number" id="mf-retry" value="${v.retry_delay_sec}" min="0" max="120">
              <small>首轮多 IP 均失败后，等待该秒数重新解析并换 IP 复检，通过则不计失败。</small>
            </label>
            <label class="field"><span>连续失败多少轮才确认异常并告警</span>
              <input type="number" id="mf-failth" value="${v.fail_threshold}" min="1" max="20">
              <small>推荐 3~4 轮，避免 CDN 偶发性抖动导致误报。</small>
            </label>
            <label class="field"><span>连续正常多少轮才发恢复通知</span><input type="number" id="mf-recth" value="${v.recover_threshold}" min="1" max="10"></label>
            <label class="field"><span>告警重复冷却时间 (分钟)</span><input type="number" id="mf-cool" value="${v.alert_cooldown_min}" min="0" max="1440"></label>
            <label class="field"><span>告警优先级 (TGNotify)</span>
              <select id="mf-prio">
                <option value="low" ${v.alert_priority === 'low' ? 'selected' : ''}>低 (low)</option>
                <option value="normal" ${v.alert_priority === 'normal' ? 'selected' : ''}>普通 (normal)</option>
                <option value="high" ${v.alert_priority === 'high' ? 'selected' : ''}>重要 (high)</option>
                <option value="urgent" ${v.alert_priority === 'urgent' ? 'selected' : ''}>紧急 (urgent · 可越过免打扰)</option>
              </select>
            </label>
            <label class="field"><span>指定 DNS 解析器 (可选，逗号分隔)</span><input type="text" id="mf-resolvers" value="${esc(v.resolvers)}" placeholder="留空使用全局 223.5.5.5, 119.29.29.29"></label>
          </div>
        </div>

        <div class="mon-pane stack-form" data-pane="sched" hidden>
          <label class="field"><span>定时检测模式</span>
            <select id="mf-smode">
              <option value="interval" ${v.schedule_mode === 'interval' ? 'selected' : ''}>固定间隔模式</option>
              <option value="cron" ${v.schedule_mode === 'cron' ? 'selected' : ''}>高级 Cron 定时表达式 (UTC+8)</option>
            </select>
          </label>

          <div id="mf-interval-box" ${v.schedule_mode === 'cron' ? 'hidden' : ''}>
            <div class="preset-row" style="margin-bottom:10px" id="mf-int-presets">
              ${[60, 120, 180, 300, 600, 900, 1800, 3600].map(sec => `
                <button type="button" class="preset-pill ${v.interval_sec === sec ? 'active' : ''}" data-sec="${sec}">${sec < 3600 ? (sec / 60) + ' 分钟' : '1 小时'}</button>
              `).join('')}
            </div>
            <label class="field"><span>自定义检测间隔 (秒，最小 30)</span><input type="number" id="mf-interval" value="${v.interval_sec}" min="30"></label>
          </div>

          <div id="mf-cron-box" ${v.schedule_mode === 'cron' ? '' : 'hidden'}>
            <div class="preset-row" style="margin-bottom:10px" id="mf-cron-presets">
              <button type="button" class="preset-pill" data-cron="*/3 * * * *">每 3 分钟</button>
              <button type="button" class="preset-pill" data-cron="*/5 * * * *">每 5 分钟</button>
              <button type="button" class="preset-pill" data-cron="*/10 * * * *">每 10 分钟</button>
              <button type="button" class="preset-pill" data-cron="*/5 8-23 * * *">白天每 5 分钟</button>
              <button type="button" class="preset-pill" data-cron="0 * * * *">每小时整点</button>
            </div>
            <label class="field"><span>5 位标准 Cron 表达式 (分 时 日 月 周)</span>
              <div style="display:flex;gap:8px">
                <input type="text" id="mf-cron" class="mono" value="${esc(v.cron_expr || '*/5 * * * *')}">
                <button type="button" class="btn btn-outline btn-sm" id="mf-cron-check">预览执行时间</button>
              </div>
            </label>
            <div class="code-pre" id="mf-cron-preview" style="margin-top:8px">点击「预览执行时间」校验 Cron 表达式</div>
          </div>

          <label class="field"><span>备注说明</span><textarea id="mf-notes" rows="2">${esc(v.notes)}</textarea></label>
        </div>
      `,
      `
        <button type="button" class="btn btn-outline" id="mf-cancel">取消</button>
        <button type="button" class="btn btn-primary" id="mf-save">${isEdit ? '保存更改' : '创建并启用'}</button>
      `
    );

    // Tab switching inside modal
    document.getElementById('mon-modal-tabs').addEventListener('click', e => {
      const btn = e.target.closest('.modal-tab');
      if (!btn) return;
      const pane = btn.dataset.pane;
      document.querySelectorAll('#mon-modal-tabs .modal-tab').forEach(b => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.mon-pane').forEach(p => { p.hidden = p.dataset.pane !== pane; });
    });

    document.getElementById('mf-scheme').addEventListener('change', e => {
      const portEl = document.getElementById('mf-port');
      if (e.target.value === 'http' && portEl.value === '443') portEl.value = '80';
      if (e.target.value === 'https' && portEl.value === '80') portEl.value = '443';
    });

    document.getElementById('mf-smode').addEventListener('change', e => {
      const isCron = e.target.value === 'cron';
      document.getElementById('mf-interval-box').hidden = isCron;
      document.getElementById('mf-cron-box').hidden = !isCron;
    });

    document.getElementById('mf-int-presets').addEventListener('click', e => {
      const b = e.target.closest('.preset-pill');
      if (!b) return;
      document.getElementById('mf-interval').value = b.dataset.sec;
      document.querySelectorAll('#mf-int-presets .preset-pill').forEach(x => x.classList.toggle('active', x === b));
    });

    const previewCron = async () => {
      const expr = document.getElementById('mf-cron').value.trim();
      const box = document.getElementById('mf-cron-preview');
      try {
        const res = await api('/cron/preview', { method: 'POST', body: { expr } });
        box.textContent = '未来 5 次执行 (UTC+8):\n' + (res.next_runs || []).join('\n');
      } catch (err) {
        box.textContent = '表达式无效: ' + err.message;
      }
    };
    document.getElementById('mf-cron-presets').addEventListener('click', e => {
      const b = e.target.closest('.preset-pill');
      if (!b) return;
      document.getElementById('mf-cron').value = b.dataset.cron;
      previewCron();
    });
    document.getElementById('mf-cron-check').addEventListener('click', previewCron);

    document.getElementById('mf-cancel').addEventListener('click', closeModal);
    document.getElementById('mf-save').addEventListener('click', async () => {
      const payload = {
        name: document.getElementById('mf-name').value.trim(),
        public_name: document.getElementById('mf-pubname').value.trim(),
        public_name_locked: document.getElementById('mf-publock').checked,
        subscription_id: v.subscription_id || 0,
        group_name: document.getElementById('mf-group').value.trim(),
        host: document.getElementById('mf-host').value.trim(),
        root_domain: v.root_domain || '',
        dns_record_id: v.dns_record_id || '',
        dns_line: v.dns_line || '',
        dns_line_name: document.getElementById('mf-line').value.trim(),
        resolve_mode: document.getElementById('mf-rmode').value,
        target_value: document.getElementById('mf-target').value.trim(),
        extra_ips: document.getElementById('mf-extraip').value.trim(),
        resolvers: document.getElementById('mf-resolvers').value.trim(),
        cdn_vendor: document.getElementById('mf-vendor').value.trim(),
        scheme: document.getElementById('mf-scheme').value,
        port: Number(document.getElementById('mf-port').value),
        path: document.getElementById('mf-path').value.trim(),
        method: document.getElementById('mf-method').value,
        custom_headers: document.getElementById('mf-customhdr').value.trim() || '{}',
        follow_redirects: document.getElementById('mf-redir').checked,
        skip_tls_verify: document.getElementById('mf-skiptls').checked,
        expected_status: document.getElementById('mf-status').value.trim(),
        expected_keyword: document.getElementById('mf-kw').value.trim(),
        forbidden_keyword: document.getElementById('mf-fkw').value.trim(),
        expected_header: document.getElementById('mf-hdr').value.trim(),
        schedule_mode: document.getElementById('mf-smode').value,
        interval_sec: Number(document.getElementById('mf-interval').value),
        cron_expr: document.getElementById('mf-cron').value.trim(),
        timeout_sec: Number(document.getElementById('mf-timeout').value),
        probe_strategy: document.getElementById('mf-strategy').value,
        max_probe_ips: Number(document.getElementById('mf-maxip').value),
        min_healthy_ips: Number(document.getElementById('mf-minip').value),
        retry_delay_sec: Number(document.getElementById('mf-retry').value),
        fail_threshold: Number(document.getElementById('mf-failth').value),
        recover_threshold: Number(document.getElementById('mf-recth').value),
        alert_cooldown_min: Number(document.getElementById('mf-cool').value),
        alert_priority: document.getElementById('mf-prio').value,
        ssl_warn_days: Number(document.getElementById('mf-sslwarn').value),
        enabled: document.getElementById('mf-enabled').checked,
        is_public: document.getElementById('mf-public').checked,
        maintenance: document.getElementById('mf-maint').checked,
        sort_order: Number(document.getElementById('mf-sort').value) || 100,
        notes: document.getElementById('mf-notes').value.trim(),
      };
      try {
        if (isEdit) {
          await api(`/monitors/${v.id}`, { method: 'PUT', body: payload });
          toast('监控线路已更新', 'ok');
        } else {
          await api('/monitors', { method: 'POST', body: payload });
          toast('监控线路已创建', 'ok');
        }
        closeModal();
        if (S.tab === 'monitors' || S.tab === 'dns' || S.tab === 'overview') loadTab(S.tab);
      } catch (err) { toast(err.message, 'err'); }
    });
  }

  async function openMonitorHistoryModal(monitorId) {
    openModal('历史多节点探测详情', '加载中…', '<button type="button" class="btn btn-outline" id="mh-close">关闭</button>');
    document.getElementById('mh-close').addEventListener('click', closeModal);
    try {
      const res = await api(`/monitors/${monitorId}/checks?hours=48&limit=60`);
      const checks = res.checks || [];
      if (!checks.length) {
        els.modalBody.innerHTML = '<div style="color:var(--ink-3)">暂无探测历史</div>';
        return;
      }
      els.modalBody.innerHTML = `
        <div class="table-wrap">
          <table>
            <thead><tr><th>时间 (UTC+8)</th><th>状态</th><th>HTTP</th><th>延迟 (DNS/TCP/TLS/TTFB)</th><th>多 IP 情况</th><th>详情</th></tr></thead>
            <tbody class="mono">
              ${checks.map(c => `
                <tr>
                  <td>${tsStr(c.checked_at)}</td>
                  <td><span class="badge ${c.effective_status}">${statusCN(c.effective_status)}</span>${c.rechecked ? ' <span class="badge">复检</span>' : ''}</td>
                  <td>${c.http_status || '—'}</td>
                  <td>${c.latency_ms}ms (${c.dns_ms}/${c.tcp_ms}/${c.tls_ms}/${c.ttfb_ms})</td>
                  <td>${c.ips_healthy}/${c.ips_tested} (解 ${c.ips_resolved}) · ${esc(c.selected_ip)}</td>
                  <td style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(c.error_summary)}">${esc(c.error_summary || 'OK')}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    } catch (err) {
      els.modalBody.innerHTML = `<div class="form-err">${esc(err.message)}</div>`;
    }
  }

  // ==================== 4. DIAGNOSTIC LAB ====================
  function renderLab() {
    els.tabContent.innerHTML = `
      <div class="panel">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">CDN 多边缘节点即时拨测实验室</h3>
            <p class="panel-sub">输入任意 Host 和指定 CNAME / IP，立刻从境内服务器经阿里云 DNS / DNSPod / 百度 DNS 提取全部边缘节点并发起真实 SNI+Host 请求</p>
          </div>
        </div>
        <div class="grid-3" style="margin-bottom:12px">
          <label class="field"><span>站点 Host (TLS SNI & HTTP Host) *</span><input type="text" id="lab-host" placeholder="如 appsec.wawacm.com"></label>
          <label class="field"><span>解析模式</span>
            <select id="lab-mode">
              <option value="cname_multi_ip">CNAME 多 IP 探测</option>
              <option value="direct_ip">直连指定 IP</option>
              <option value="system_dns">直接解析 Host</option>
            </select>
          </label>
          <label class="field"><span>目标 CNAME 或 IP</span><input type="text" id="lab-target" placeholder="如 appsec.wawacm.com.eo.dnse5.com"></label>
          <label class="field"><span>协议与路径</span>
            <div style="display:flex;gap:6px">
              <select id="lab-scheme" style="width:95px"><option value="https">HTTPS</option><option value="http">HTTP</option></select>
              <input type="text" id="lab-path" value="/" placeholder="/">
            </div>
          </label>
          <label class="field"><span>允许状态码</span><input type="text" id="lab-status" value="200-399"></label>
          <label class="field"><span>最多探测 IP 数</span><input type="number" id="lab-maxip" value="6" min="1" max="12"></label>
        </div>
        <div class="toolbar">
          <div class="toolbar-group">
            <button type="button" class="btn btn-primary" id="lab-run">▶ 开始多节点拨测</button>
            <button type="button" class="btn btn-outline" id="lab-save-mon" hidden>+ 将此线路保存为监控项</button>
          </div>
          <span style="font-size:12px;color:var(--ink-3)">提示：可在「DNS 解析站联动」点击任意线路的「即时拨测」自动填充</span>
        </div>
      </div>

      <div id="lab-output"></div>
    `;

    document.getElementById('lab-run').addEventListener('click', async () => {
      const btn = document.getElementById('lab-run');
      const host = document.getElementById('lab-host').value.trim();
      if (!host) { toast('请先输入测试域名 Host', 'err'); return; }
      btn.disabled = true;
      btn.textContent = '正在多节点拨测…';
      document.getElementById('lab-output').innerHTML = '<div class="panel">正在通过境内多解析器解析 CNAME 并逐一建立 TLS/HTTP 连接…</div>';
      try {
        const res = await api('/diagnostics/probe', {
          method: 'POST',
          body: {
            host,
            resolve_mode: document.getElementById('lab-mode').value,
            target_value: document.getElementById('lab-target').value.trim(),
            scheme: document.getElementById('lab-scheme').value,
            path: document.getElementById('lab-path').value.trim() || '/',
            expected_status: document.getElementById('lab-status').value.trim() || '200-399',
            max_probe_ips: Number(document.getElementById('lab-maxip').value) || 6,
          },
        });
        S.labResult = res.summary;
        document.getElementById('lab-save-mon').hidden = false;
        renderLabResult(res.summary);
      } catch (err) {
        document.getElementById('lab-output').innerHTML = `<div class="panel"><div class="form-err">${esc(err.message)}</div></div>`;
      } finally {
        btn.disabled = false;
        btn.textContent = '▶ 开始多节点拨测';
      }
    });

    document.getElementById('lab-save-mon').addEventListener('click', () => {
      openMonitorModal({
        host: document.getElementById('lab-host').value.trim(),
        resolve_mode: document.getElementById('lab-mode').value,
        target_value: document.getElementById('lab-target').value.trim(),
        scheme: document.getElementById('lab-scheme').value,
        path: document.getElementById('lab-path').value.trim() || '/',
        expected_status: document.getElementById('lab-status').value.trim() || '200-399',
      });
    });
  }

  function renderLabResult(sum) {
    const r = sum.resolve || {};
    document.getElementById('lab-output').innerHTML = `
      <div class="panel">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">拨测结果 · <span class="badge ${sum.round_ok ? 'up' : 'down'}">${sum.round_ok ? 'CDN 供应商正常' : '探测未达标'}</span></h3>
            <p class="panel-sub mono">目标 ${esc(r.target)} · DNS 耗时 ${sum.dns_ms}ms · 解析器 ${(r.resolvers_ok || []).join(', ') || '—'} · 共发现 ${sum.ips_resolved} 个边缘 IP，正常 ${sum.ips_healthy}/${sum.ips_tested}</p>
          </div>
        </div>
        ${(r.cname_chain || []).length ? `<div class="mono" style="font-size:12px;margin-bottom:10px;color:var(--ink-2)">CNAME 链：${esc(r.target)} → ${r.cname_chain.map(esc).join(' → ')}</div>` : ''}
        <div class="table-wrap">
          <table>
            <thead><tr><th>边缘节点 IP</th><th>判定</th><th>HTTP</th><th>总延迟 (TCP/TLS/TTFB)</th><th>TLS / 证书</th><th>边缘响应头</th></tr></thead>
            <tbody class="mono">
              ${(sum.ip_results || []).map(ip => {
                const hdrs = Object.entries(ip.edge_headers || {}).map(([k, v]) => `${k}: ${v}`).join('\n');
                return `
                  <tr>
                    <td><strong>${esc(ip.ip)}</strong></td>
                    <td><span class="badge ${ip.ok ? 'up' : 'down'}">${ip.ok ? 'PASS' : 'FAIL'}</span></td>
                    <td>${ip.http_status || '—'}</td>
                    <td>${ip.latency_ms}ms (${ip.tcp_ms}/${ip.tls_ms}/${ip.ttfb_ms})</td>
                    <td>${ip.tls_version ? `${esc(ip.tls_version)} ${esc(ip.alpn || '')} · 剩 ${ip.cert_days_left}d` : '—'}</td>
                    <td style="white-space:pre-wrap;font-size:11px;color:${ip.ok ? 'var(--ink-2)' : 'var(--down)'}">${esc(ip.ok ? (hdrs || '—') : ip.error)}</td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // ==================== 5. VISUAL SCHEDULER ====================
  async function renderScheduler() {
    const [setRes, monRes] = await Promise.all([api('/settings'), api('/monitors')]);
    const st = setRes.settings;
    const sc = setRes.scheduler;
    const monitors = (monRes.monitors || []).filter(m => m.enabled).sort((a, b) => a.next_check_at - b.next_check_at);

    els.tabContent.innerHTML = `
      <div class="grid-2">
        <section class="panel stack-form">
          <div class="panel-head">
            <div>
              <h3 class="panel-title">全局定时调度引擎配置</h3>
              <p class="panel-sub">轻量并发保护，避免境内 1.7G 内存主机出现资源抖动</p>
            </div>
            <span class="badge ${sc.enabled ? 'up' : 'warn'}">${sc.enabled ? '调度运行中' : '已暂停'}</span>
          </div>
          <label class="check-row"><input type="checkbox" id="sc-enabled" ${st.scheduler_enabled === 'true' ? 'checked' : ''}>启用后台定时自动探测调度器</label>
          <div class="grid-2">
            <label class="field"><span>最大并发探测线程 (1-16)</span><input type="number" id="sc-conc" value="${esc(st.scheduler_concurrency || '6')}" min="1" max="16"></label>
            <label class="field"><span>历史探测保留天数</span><input type="number" id="sc-ret" value="${esc(st.retention_days || '30')}" min="3" max="180"></label>
          </div>
          <label class="field"><span>全局多解析 DNS 服务器 JSON</span>
            <input type="text" id="sc-resolvers" class="mono" value="${esc(st.default_resolvers || '["223.5.5.5:53","119.29.29.29:53","180.76.76.76:53"]')}">
            <small>并发请求上述 DNS 以获取 CDN 的多条边缘 IP。</small>
          </label>
          <button type="button" class="btn btn-primary btn-sm" id="sc-save-core">保存调度参数</button>
        </section>

        <section class="panel stack-form">
          <div class="panel-head">
            <div>
              <h3 class="panel-title">定时 DNS 同步与每日可用率日报</h3>
              <p class="panel-sub">周期拉取 dns.wawacm.com 感知 CNAME 漂移，并可选推送每日汇总</p>
            </div>
          </div>
          <div class="grid-2">
            <label class="field"><span>DNS 自动同步周期 (分钟，0 关闭)</span><input type="number" id="sc-dnsint" value="${esc(st.dns_sync_interval_min || '30')}" min="0" max="1440"></label>
            <label class="field"><span>每日可用率日报推送时间 (UTC+8)</span><input type="text" id="sc-digtime" class="mono" value="${esc(st.daily_digest_time || '09:00')}" placeholder="09:00"></label>
          </div>
          <label class="check-row"><input type="checkbox" id="sc-autodrift" ${st.dns_auto_update_target === 'true' ? 'checked' : ''}>DNS 解析值变更时自动更新对应监控项的 CNAME/IP 目标</label>
          <label class="check-row"><input type="checkbox" id="sc-digest" ${st.daily_digest_enabled === 'true' ? 'checked' : ''}>启用每日可用率汇总日报推送到通知渠道</label>
          <button type="button" class="btn btn-primary btn-sm" id="sc-save-auto">保存自动化计划</button>
        </section>
      </div>

      <section class="panel">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">定时任务队列（按即将执行时间排序）</h3>
            <p class="panel-sub">当前活跃工作线程 ${sc.active_workers}/${sc.concurrency} · 共 ${monitors.length} 条启用的定时任务</p>
          </div>
        </div>
        ${monitors.length ? `
          <div class="table-wrap">
            <table>
              <thead><tr><th>监控线路</th><th>定时规则</th><th>上次探测</th><th>下次执行 (UTC+8)</th><th>倒计时</th><th>快捷操作</th></tr></thead>
              <tbody class="mono">
                ${monitors.map(m => `
                  <tr>
                    <td><strong>${esc(m.name)}</strong><div style="font-size:11px;color:var(--ink-3)">${esc(m.host)} · ${esc(m.cdn_vendor)}</div></td>
                    <td>${m.schedule_mode === 'cron' ? `Cron: ${esc(m.cron_expr)}` : `每 ${m.interval_sec} 秒`}</td>
                    <td>${tsStr(m.last_checked_at)}</td>
                    <td>${tsStr(m.next_check_at)}</td>
                    <td><span class="badge info">${relCountdown(m.next_check_at)}</span></td>
                    <td><button type="button" class="btn btn-outline btn-xs sc-edit-mon" data-id="${m.id}">修改定时</button></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>` : '<div style="color:var(--ink-3)">当前没有启用的定时监控任务。</div>'}
      </section>
    `;

    document.getElementById('sc-save-core').addEventListener('click', async () => {
      try {
        await api('/settings', {
          method: 'PUT',
          body: {
            scheduler_enabled: document.getElementById('sc-enabled').checked,
            scheduler_concurrency: Number(document.getElementById('sc-conc').value) || 6,
            retention_days: Number(document.getElementById('sc-ret').value) || 30,
            default_resolvers: document.getElementById('sc-resolvers').value.trim(),
          },
        });
        toast('全局调度参数已生效', 'ok');
        renderScheduler();
      } catch (err) { toast(err.message, 'err'); }
    });
    document.getElementById('sc-save-auto').addEventListener('click', async () => {
      try {
        await api('/settings', {
          method: 'PUT',
          body: {
            dns_sync_interval_min: Number(document.getElementById('sc-dnsint').value) || 0,
            dns_auto_update_target: document.getElementById('sc-autodrift').checked,
            daily_digest_enabled: document.getElementById('sc-digest').checked,
            daily_digest_time: document.getElementById('sc-digtime').value.trim() || '09:00',
          },
        });
        toast('自动化计划已保存', 'ok');
      } catch (err) { toast(err.message, 'err'); }
    });
    els.tabContent.querySelectorAll('.sc-edit-mon').forEach(b => {
      b.addEventListener('click', () => {
        const m = monitors.find(x => x.id === Number(b.dataset.id));
        if (m) openMonitorModal(m);
      });
    });
  }

  // ==================== 6. INCIDENTS ====================
  async function renderIncidents() {
    const res = await api('/incidents?days=60');
    const list = res.incidents || [];
    els.tabContent.innerHTML = `
      <div class="panel">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">已确认故障事件列表（近 60 天）</h3>
            <p class="panel-sub">只有多边缘节点连续失败达到阈值后才会生成事件</p>
          </div>
        </div>
        ${list.length ? `
          <div class="table-wrap">
            <table>
              <thead><tr><th>线路 / CDN</th><th>状态</th><th>错误摘要</th><th>开始 / 恢复</th><th>公开说明</th><th>操作</th></tr></thead>
              <tbody>
                ${list.map(inc => `
                  <tr>
                    <td>
                      <strong>${esc(inc.monitor_name)}</strong>
                      <div class="mono" style="font-size:11px;color:var(--ink-3)">${esc(inc.host)} · ${esc(inc.cdn_vendor || '—')} · ${esc(inc.dns_line_name || '—')}</div>
                    </td>
                    <td><span class="badge ${inc.status === 'resolved' ? 'up' : (inc.status === 'acknowledged' ? 'warn' : 'down')}">${inc.status === 'resolved' ? '已恢复' : (inc.status === 'acknowledged' ? '处理中' : '故障中')}</span></td>
                    <td style="max-width:260px;font-size:12px">${esc(inc.error_summary)}</td>
                    <td class="mono" style="font-size:11.5px"><div>起: ${tsStr(inc.started_at)}</div><div>止: ${inc.resolved_at ? tsStr(inc.resolved_at) : '进行中'}</div></td>
                    <td style="font-size:12px">${esc(inc.admin_note || '—')}</td>
                    <td><button type="button" class="btn btn-outline btn-xs inc-edit" data-id="${inc.id}">处理/备注</button></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>` : '<div style="padding:30px 0;text-align:center;color:var(--ink-3)">近 60 天无确认故障事件。</div>'}
      </div>
    `;
    els.tabContent.querySelectorAll('.inc-edit').forEach(btn => {
      btn.addEventListener('click', () => {
        const inc = list.find(x => x.id === Number(btn.dataset.id));
        if (!inc) return;
        openModal(
          `处理故障事件 #${inc.id}`,
          `
            <div class="stack-form">
              <label class="field"><span>事件状态</span>
                <select id="inc-st">
                  <option value="open" ${inc.status === 'open' ? 'selected' : ''}>故障中 (open)</option>
                  <option value="acknowledged" ${inc.status === 'acknowledged' ? 'selected' : ''}>已确认处理中 (acknowledged)</option>
                  <option value="resolved" ${inc.status === 'resolved' ? 'selected' : ''}>标记已恢复 (resolved)</option>
                </select>
              </label>
              <label class="field"><span>运维处理说明 (前台可见)</span><textarea id="inc-note" rows="3">${esc(inc.admin_note)}</textarea></label>
              <label class="check-row"><input type="checkbox" id="inc-pub" ${inc.is_public ? 'checked' : ''}>在前台状态页展示此事件</label>
            </div>
          `,
          `<button type="button" class="btn btn-outline" id="inc-cancel">取消</button><button type="button" class="btn btn-primary" id="inc-save">保存</button>`
        );
        document.getElementById('inc-cancel').addEventListener('click', closeModal);
        document.getElementById('inc-save').addEventListener('click', async () => {
          try {
            await api(`/incidents/${inc.id}`, {
              method: 'PUT',
              body: {
                status: document.getElementById('inc-st').value,
                admin_note: document.getElementById('inc-note').value.trim(),
                is_public: document.getElementById('inc-pub').checked,
              },
            });
            closeModal();
            toast('事件已更新', 'ok');
            renderIncidents();
          } catch (err) { toast(err.message, 'err'); }
        });
      });
    });
  }

  // ==================== 7. NOTIFICATIONS ====================
  async function renderNotify() {
    const [chRes, logRes, setRes] = await Promise.all([api('/channels'), api('/notify-logs'), api('/settings')]);
    const channels = chRes.channels || [];
    const logs = logRes.logs || [];
    const st = setRes.settings;

    els.tabContent.innerHTML = `
      <section class="panel">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">通知渠道管理（支持 TGNotify & 自定义 Webhook）</h3>
            <p class="panel-sub">原生对接 https://tgnotify.wawacm.com/api/v1/notifications，也可添加多路 Webhook</p>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="ch-add">+ 添加通知渠道</button>
        </div>
        ${channels.length ? `
          <div class="table-wrap">
            <table>
              <thead><tr><th>渠道名称</th><th>类型</th><th>接口地址 / Token</th><th>订阅事件</th><th>最近状态</th><th>操作</th></tr></thead>
              <tbody>
                ${channels.map(c => `
                  <tr>
                    <td><strong>${esc(c.name)}</strong> ${c.enabled ? '<span class="badge up">启用</span>' : '<span class="badge">停用</span>'}</td>
                    <td class="mono"><span class="badge vendor">${esc(c.channel_type)}</span></td>
                    <td class="mono" style="font-size:11.5px">
                      <div>${esc(c.endpoint_url)}</div>
                      <div style="color:var(--ink-3)">Token: ${c.has_token ? esc(c.token_masked) : '未设置'}</div>
                    </td>
                    <td class="mono" style="font-size:11.5px">${esc(c.events_json)}</td>
                    <td style="font-size:11.5px">${esc(c.last_status || '尚未发送')}</td>
                    <td style="white-space:nowrap">
                      <button type="button" class="btn btn-success btn-xs ch-test" data-id="${c.id}">测试推送</button>
                      <button type="button" class="btn btn-outline btn-xs ch-edit" data-id="${c.id}">编辑</button>
                      <button type="button" class="btn btn-danger btn-xs ch-del" data-id="${c.id}">删</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>` : '<div style="padding:20px 0;color:var(--ink-3)">暂无通知渠道，点击右上角添加 TGNotify 或 Webhook。</div>'}
      </section>

      <section class="panel">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">全局免打扰时段（Quiet Hours · UTC+8）</h3>
            <p class="panel-sub">静默非紧急告警，紧急级别 (urgent) 可配置是否穿透免打扰</p>
          </div>
        </div>
        <div class="toolbar">
          <div class="toolbar-group">
            <label class="check-row"><input type="checkbox" id="qh-en" ${st.quiet_hours_enabled === 'true' ? 'checked' : ''}>启用免打扰</label>
            <input type="text" id="qh-start" class="mono" value="${esc(st.quiet_hours_start || '23:00')}" style="width:90px">
            <span>至</span>
            <input type="text" id="qh-end" class="mono" value="${esc(st.quiet_hours_end || '08:00')}" style="width:90px">
            <label class="check-row"><input type="checkbox" id="qh-urgent" ${st.quiet_bypass_urgent === 'true' ? 'checked' : ''}>urgent 告警越过免打扰</label>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="qh-save">保存免打扰设置</button>
        </div>
      </section>

      <section class="panel">
        <div class="panel-head">
          <div><h3 class="panel-title">通知投递历史日志</h3></div>
        </div>
        ${logs.length ? `
          <div class="table-wrap">
            <table>
              <thead><tr><th>时间</th><th>渠道</th><th>事件</th><th>标题</th><th>结果</th></tr></thead>
              <tbody class="mono">
                ${logs.map(l => `
                  <tr>
                    <td>${tsStr(l.sent_at)}</td>
                    <td>${esc(l.channel_name)}</td>
                    <td><span class="badge">${esc(l.event_type)}</span></td>
                    <td>${esc(l.title)}</td>
                    <td><span class="badge ${l.success ? 'up' : 'down'}">${l.success ? `成功 (${l.http_status})` : `失败 (${l.http_status})`}</span></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>` : '<div style="color:var(--ink-3)">暂无推送记录</div>'}
      </section>
    `;

    document.getElementById('ch-add').addEventListener('click', () => openChannelModal(null));
    els.tabContent.querySelectorAll('.ch-edit').forEach(b => {
      b.addEventListener('click', () => {
        const c = channels.find(x => x.id === Number(b.dataset.id));
        if (c) openChannelModal(c);
      });
    });
    els.tabContent.querySelectorAll('.ch-test').forEach(b => {
      b.addEventListener('click', async () => {
        b.disabled = true;
        try {
          const res = await api(`/channels/${b.dataset.id}/test`, { method: 'POST', body: {} });
          toast(res.ok ? `测试发送成功 (HTTP ${res.http_status})` : `发送失败 (HTTP ${res.http_status}): ${res.response_text}`, res.ok ? 'ok' : 'err');
          renderNotify();
        } catch (err) { toast(err.message, 'err'); b.disabled = false; }
      });
    });
    els.tabContent.querySelectorAll('.ch-del').forEach(b => {
      b.addEventListener('click', async () => {
        if (!confirm('确认删除此通知渠道？')) return;
        await api(`/channels/${b.dataset.id}`, { method: 'DELETE' });
        toast('已删除渠道', 'ok');
        renderNotify();
      });
    });
    document.getElementById('qh-save').addEventListener('click', async () => {
      try {
        await api('/settings', {
          method: 'PUT',
          body: {
            quiet_hours_enabled: document.getElementById('qh-en').checked,
            quiet_hours_start: document.getElementById('qh-start').value.trim(),
            quiet_hours_end: document.getElementById('qh-end').value.trim(),
            quiet_bypass_urgent: document.getElementById('qh-urgent').checked,
          },
        });
        toast('免打扰设置已保存', 'ok');
      } catch (err) { toast(err.message, 'err'); }
    });
  }

  function openChannelModal(c) {
    const v = {
      id: 0, name: 'TGNotify 主告警', channel_type: 'tgnotify',
      endpoint_url: 'https://tgnotify.wawacm.com/api/v1/notifications',
      enabled: true, default_priority: 'high', custom_headers: '{}',
      events_json: '["down","recovered","ssl_warn","dns_drift","daily_digest"]',
      ...(c || {}),
    };
    let evList = [];
    try { evList = JSON.parse(v.events_json); } catch {}
    const hasEv = e => evList.includes(e);

    openModal(
      v.id ? '编辑通知渠道' : '新增通知渠道',
      `
        <div class="stack-form">
          <div class="grid-2">
            <label class="field"><span>渠道名称</span><input type="text" id="cf-name" value="${esc(v.name)}"></label>
            <label class="field"><span>渠道类型</span>
              <select id="cf-type">
                <option value="tgnotify" ${v.channel_type === 'tgnotify' ? 'selected' : ''}>TGNotify 通知系统</option>
                <option value="webhook" ${v.channel_type === 'webhook' ? 'selected' : ''}>通用 JSON Webhook</option>
              </select>
            </label>
          </div>
          <label class="field"><span>接口 URL</span><input type="url" id="cf-url" value="${esc(v.endpoint_url)}"></label>
          <label class="field"><span>Bearer Token / API 密钥 ${v.has_token ? '(留空保持原密钥不变)' : ''}</span>
            <input type="password" id="cf-token" placeholder="${v.has_token ? '已配置: ' + esc(v.token_masked) : '填入站点 Token'}">
          </label>
          <div class="grid-2">
            <label class="field"><span>默认优先级</span>
              <select id="cf-prio">
                <option value="low" ${v.default_priority === 'low' ? 'selected' : ''}>low</option>
                <option value="normal" ${v.default_priority === 'normal' ? 'selected' : ''}>normal</option>
                <option value="high" ${v.default_priority === 'high' ? 'selected' : ''}>high</option>
                <option value="urgent" ${v.default_priority === 'urgent' ? 'selected' : ''}>urgent</option>
              </select>
            </label>
            <label class="field"><span>自定义请求头 JSON</span><input type="text" id="cf-hdr" value="${esc(v.custom_headers || '{}')}"></label>
          </div>
          <div class="field">
            <span>订阅事件类型</span>
            <div class="toolbar-group">
              <label class="check-row"><input type="checkbox" class="cf-ev" value="down" ${hasEv('down') ? 'checked' : ''}>故障确认</label>
              <label class="check-row"><input type="checkbox" class="cf-ev" value="recovered" ${hasEv('recovered') ? 'checked' : ''}>故障恢复</label>
              <label class="check-row"><input type="checkbox" class="cf-ev" value="ssl_warn" ${hasEv('ssl_warn') ? 'checked' : ''}>SSL 到期提醒</label>
              <label class="check-row"><input type="checkbox" class="cf-ev" value="dns_drift" ${hasEv('dns_drift') ? 'checked' : ''}>DNS 解析漂移</label>
              <label class="check-row"><input type="checkbox" class="cf-ev" value="ops_job" ${hasEv('ops_job') ? 'checked' : ''}>境内运维任务(备份/清理)</label>
              <label class="check-row"><input type="checkbox" class="cf-ev" value="daily_digest" ${hasEv('daily_digest') ? 'checked' : ''}>每日可用率日报</label>
            </div>
          </div>
          <label class="check-row"><input type="checkbox" id="cf-en" ${v.enabled ? 'checked' : ''}>启用该渠道</label>
        </div>
      `,
      `<button type="button" class="btn btn-outline" id="cf-cancel">取消</button><button type="button" class="btn btn-primary" id="cf-save">保存渠道</button>`
    );
    document.getElementById('cf-cancel').addEventListener('click', closeModal);
    document.getElementById('cf-save').addEventListener('click', async () => {
      const evs = [...document.querySelectorAll('.cf-ev:checked')].map(x => x.value);
      try {
        await api('/channels', {
          method: 'POST',
          body: {
            id: v.id,
            name: document.getElementById('cf-name').value.trim(),
            channel_type: document.getElementById('cf-type').value,
            endpoint_url: document.getElementById('cf-url').value.trim(),
            auth_token: document.getElementById('cf-token').value.trim(),
            custom_headers: document.getElementById('cf-hdr').value.trim() || '{}',
            default_priority: document.getElementById('cf-prio').value,
            events_json: JSON.stringify(evs),
            enabled: document.getElementById('cf-en').checked,
          },
        });
        closeModal();
        toast('通知渠道已保存', 'ok');
        renderNotify();
      } catch (err) { toast(err.message, 'err'); }
    });
  }

  // ==================== 8. ANNOUNCEMENTS ====================
  async function renderAnnouncements() {
    const res = await api('/announcements');
    const list = res.announcements || [];
    els.tabContent.innerHTML = `
      <div class="panel">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">前台状态页公告与维护横幅</h3>
            <p class="panel-sub">启用中的公告会直接展示在 newmonitor.wawacm.com 顶部</p>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="ann-add">+ 发布新公告</button>
        </div>
        ${list.length ? `
          <div class="table-wrap">
            <table>
              <thead><tr><th>标题与内容</th><th>级别</th><th>状态</th><th>更新时间</th><th>操作</th></tr></thead>
              <tbody>
                ${list.map(a => `
                  <tr>
                    <td><strong>${esc(a.title)}</strong><div style="font-size:12px;color:var(--ink-2)">${esc(a.content)}</div></td>
                    <td><span class="badge ${a.level === 'critical' ? 'down' : (a.level === 'warning' ? 'warn' : 'info')}">${esc(a.level)}</span></td>
                    <td>${a.active ? '<span class="badge up">展示中</span>' : '<span class="badge">已关闭</span>'}</td>
                    <td class="mono">${tsStr(a.updated_at)}</td>
                    <td style="white-space:nowrap">
                      <button type="button" class="btn btn-outline btn-xs ann-edit" data-id="${a.id}">编辑</button>
                      <button type="button" class="btn btn-danger btn-xs ann-del" data-id="${a.id}">删</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>` : '<div style="padding:26px 0;text-align:center;color:var(--ink-3)">暂无公告</div>'}
      </div>
    `;
    document.getElementById('ann-add').addEventListener('click', () => openAnnModal(null));
    els.tabContent.querySelectorAll('.ann-edit').forEach(b => {
      b.addEventListener('click', () => {
        const a = list.find(x => x.id === Number(b.dataset.id));
        if (a) openAnnModal(a);
      });
    });
    els.tabContent.querySelectorAll('.ann-del').forEach(b => {
      b.addEventListener('click', async () => {
        if (!confirm('确认删除此公告？')) return;
        await api(`/announcements/${b.dataset.id}`, { method: 'DELETE' });
        toast('公告已删除', 'ok');
        renderAnnouncements();
      });
    });
  }

  function openAnnModal(a) {
    const v = { id: 0, title: '', content: '', level: 'info', active: true, pinned: false, ...(a || {}) };
    openModal(
      v.id ? '编辑公告' : '发布状态页公告',
      `
        <div class="stack-form">
          <label class="field"><span>公告标题</span><input type="text" id="af-title" value="${esc(v.title)}" placeholder="如：EdgeOne 华南线路例行维护"></label>
          <label class="field"><span>公告级别</span>
            <select id="af-level">
              <option value="info" ${v.level === 'info' ? 'selected' : ''}>信息 (info)</option>
              <option value="maintenance" ${v.level === 'maintenance' ? 'selected' : ''}>维护通知 (maintenance)</option>
              <option value="warning" ${v.level === 'warning' ? 'selected' : ''}>波动提醒 (warning)</option>
              <option value="critical" ${v.level === 'critical' ? 'selected' : ''}>紧急故障 (critical)</option>
            </select>
          </label>
          <label class="field"><span>正文内容</span><textarea id="af-content" rows="4">${esc(v.content)}</textarea></label>
          <div class="toolbar-group">
            <label class="check-row"><input type="checkbox" id="af-active" ${v.active ? 'checked' : ''}>立即在前台展示</label>
            <label class="check-row"><input type="checkbox" id="af-pinned" ${v.pinned ? 'checked' : ''}>置顶</label>
          </div>
        </div>
      `,
      `<button type="button" class="btn btn-outline" id="af-cancel">取消</button><button type="button" class="btn btn-primary" id="af-save">保存公告</button>`
    );
    document.getElementById('af-cancel').addEventListener('click', closeModal);
    document.getElementById('af-save').addEventListener('click', async () => {
      try {
        await api('/announcements', {
          method: 'POST',
          body: {
            id: v.id,
            title: document.getElementById('af-title').value.trim(),
            content: document.getElementById('af-content').value.trim(),
            level: document.getElementById('af-level').value,
            active: document.getElementById('af-active').checked,
            pinned: document.getElementById('af-pinned').checked,
          },
        });
        closeModal();
        toast('公告已保存', 'ok');
        renderAnnouncements();
      } catch (err) { toast(err.message, 'err'); }
    });
  }

  // ==================== 9. SETTINGS & AUDIT ====================
  async function renderSettings() {
    const [setRes, sessRes, audRes] = await Promise.all([api('/settings'), api('/sessions'), api('/audit')]);
    const st = setRes.settings;
    const sessions = sessRes.sessions || [];
    const audits = audRes.logs || [];

    let domainsText = 'wawacm.com, wxl.pw';
    try { domainsText = JSON.parse(st.dns_domains || '[]').join(', '); } catch {}

    els.tabContent.innerHTML = `
      <div class="grid-2">
        <section class="panel stack-form">
          <div class="panel-head"><h3 class="panel-title">DNS 站 API 对接配置</h3></div>
          <label class="field"><span>DNS 站基础地址</span><input type="url" id="st-dnsbase" value="${esc(st.dns_api_base || 'https://dns.wawacm.com')}"></label>
          <label class="field"><span>只读 API Key ${setRes.has_dns_key ? `(已配置: ${esc(st.dns_api_key_masked)}，留空不修改)` : ''}</span>
            <input type="password" id="st-dnskey" placeholder="dk_...">
          </label>
          <label class="field"><span>要拉取的根域名列表 (逗号分隔)</span>
            <input type="text" id="st-domains" class="mono" value="${esc(domainsText)}" placeholder="wawacm.com, wxl.pw">
            <small>默认同步 wawacm.com 与 wxl.pw，也可追加 wawa.email / yava.pw 等。</small>
          </label>
          <label class="field"><span>自定义 CDN 供应商识别规则 JSON (可选)</span>
            <textarea id="st-vrules" class="mono" rows="2" placeholder='[{"pattern":"mycdn.com","vendor":"自建CDN"}]'>${esc(st.cdn_vendor_rules || '[]')}</textarea>
          </label>
          <button type="button" class="btn btn-primary btn-sm" id="st-save-dns">保存 DNS 对接配置</button>
        </section>

        <section class="panel stack-form">
          <div class="panel-head"><h3 class="panel-title">前台状态页品牌与脱敏控制</h3></div>
          <label class="field"><span>站点主标题</span><input type="text" id="st-title" value="${esc(st.site_title)}"></label>
          <label class="field"><span>副标题</span><input type="text" id="st-sub" value="${esc(st.site_subtitle)}"></label>
          <label class="field"><span>探测节点显示名称</span><input type="text" id="st-origin" value="${esc(st.probe_origin)}"></label>
          <label class="check-row"><input type="checkbox" id="st-hidecdn" ${st.public_hide_cdn_details !== 'false' ? 'checked' : ''}><strong>前台全面隐藏 CDN 供应商 / CNAME / 边缘 IP 与响应头</strong>（强烈推荐，防止针对性刷 CDN 流量；后台与通知仍保留完整信息）</label>
          <label class="check-row"><input type="checkbox" id="st-showcname" ${st.public_show_cname === 'true' ? 'checked' : ''}>（关闭全面隐藏时）前台展示目标 CNAME 地址</label>
          <label class="check-row"><input type="checkbox" id="st-hideip" ${st.public_hide_edge_ips === 'true' ? 'checked' : ''}>（关闭全面隐藏时）前台对边缘 IP 后两段打码</label>
          <div style="font-size:12px;color:var(--ink-3)">DNS 站双向协同状态：${setRes.has_bridge_key ? `<span class="badge up">已启用</span> <span class="mono">${esc(st.dns_bridge_token_masked || '')}</span>` : '<span class="badge warn">未初始化</span>'}</div>
          <button type="button" class="btn btn-primary btn-sm" id="st-save-brand">保存前台展示配置</button>
        </section>

        <section class="panel stack-form">
          <div class="panel-head"><h3 class="panel-title">管理员安全、密码与 IP 白名单</h3></div>
          <div class="grid-2">
            <label class="field"><span>当前密码 *</span><input type="password" id="pw-cur"></label>
            <label class="field"><span>用户名</span><input type="text" id="pw-user" value="${esc(S.username)}"></label>
          </div>
          <label class="field"><span>新密码 (至少 8 位，留空仅改用户名)</span><input type="password" id="pw-new"></label>
          <button type="button" class="btn btn-outline btn-sm" id="pw-save">更新管理员凭据</button>
          <hr style="border:0;border-top:1px solid var(--border);margin:6px 0">
          <label class="field"><span>后台访问 IP / CIDR 白名单 (留空不限制)</span>
            <input type="text" id="st-allowip" class="mono" value="${esc(st.admin_ip_allowlist || '')}" placeholder="如 1.2.3.4, 10.0.0.0/8">
          </label>
          <button type="button" class="btn btn-outline btn-sm" id="st-save-sec">保存白名单</button>
        </section>

        <section class="panel stack-form">
          <div class="panel-head"><h3 class="panel-title">IPRC V3 通用风控验证码（登录防爆破）</h3></div>
          <label class="check-row"><input type="checkbox" id="st-iprc-en" ${st.iprc_enabled === 'true' ? 'checked' : ''}>启用管理后台登录 IPRC V3 通用风控验证 (低风险免答题，暴力尝试自动升档)</label>
          <div class="grid-2">
            <label class="field"><span>IPRC 服务地址</span><input type="url" id="st-iprc-base" value="${esc(st.iprc_api_base || 'https://iprc.wawacm.com')}"></label>
            <label class="field"><span>登记来源 Origin (必须 HTTPS)</span><input type="url" id="st-iprc-origin" value="${esc(st.iprc_origin || 'https://newmonitor.wawacm.com')}"></label>
          </div>
          <label class="field"><span>IPRC API Key ${setRes.has_iprc_key ? `(已配置: ${esc(st.iprc_api_key_masked)}，留空不修改)` : ''}</span>
            <input type="password" id="st-iprc-key" placeholder="rc_...">
          </label>
          <label class="check-row"><input type="checkbox" id="st-iprc-fo" ${st.iprc_fail_open === 'true' ? 'checked' : ''}>IPRC 上游完全不可达时允许降级登录 (Fail-Open，默认关闭)</label>
          <div class="toolbar-group">
            <button type="button" class="btn btn-primary btn-sm" id="st-save-iprc">保存 IPRC 风控配置</button>
            <button type="button" class="btn btn-outline btn-sm" id="st-ping-iprc">测试 IPRC 连通性</button>
          </div>
        </section>

        <section class="panel stack-form">
          <div class="panel-head"><h3 class="panel-title">配置备份与导入</h3></div>
          <p class="panel-sub">支持导出全部监控线路与前台配置为 JSON（不含敏感 API Key），或导入恢复。</p>
          <div class="toolbar-group">
            <a class="btn btn-outline btn-sm" href="${API_PREFIX}/export" target="_blank">↓ 导出 JSON 备份</a>
            <label class="btn btn-outline btn-sm" style="cursor:pointer">↑ 导入 JSON 备份<input type="file" id="imp-file" accept=".json" hidden></label>
          </div>
          <h4 style="margin:12px 0 6px;font-size:13px">当前活跃登录会话</h4>
          <div class="table-wrap">
            <table>
              <thead><tr><th>IP</th><th>最近活跃</th><th>操作</th></tr></thead>
              <tbody class="mono">
                ${sessions.map(s => `
                  <tr>
                    <td>${esc(s.ip)}</td>
                    <td>${tsStr(s.last_seen_at)}</td>
                    <td><button type="button" class="btn btn-danger btn-xs sess-rev" data-prefix="${esc(s.token_hash)}">下线</button></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section class="panel">
        <div class="panel-head"><h3 class="panel-title">后台操作审计日志</h3></div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>时间 (UTC+8)</th><th>操作人</th><th>IP</th><th>动作</th><th>对象</th><th>详情</th></tr></thead>
            <tbody class="mono">
              ${audits.map(a => `
                <tr>
                  <td>${tsStr(a.created_at)}</td>
                  <td>${esc(a.actor)}</td>
                  <td>${esc(a.ip)}</td>
                  <td><span class="badge">${esc(a.action)}</span></td>
                  <td>${esc(a.target)}</td>
                  <td>${esc(a.detail)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </section>
    `;

    document.getElementById('st-save-dns').addEventListener('click', async () => {
      const doms = document.getElementById('st-domains').value.split(/[,，\s]+/).map(x => x.trim().toLowerCase()).filter(Boolean);
      const body = {
        dns_api_base: document.getElementById('st-dnsbase').value.trim(),
        dns_domains: doms,
        cdn_vendor_rules: document.getElementById('st-vrules').value.trim() || '[]',
      };
      const k = document.getElementById('st-dnskey').value.trim();
      if (k) body.dns_api_key = k;
      try {
        await api('/settings', { method: 'PUT', body });
        toast('DNS 站对接配置已保存', 'ok');
        renderSettings();
      } catch (err) { toast(err.message, 'err'); }
    });

    document.getElementById('st-save-brand').addEventListener('click', async () => {
      try {
        await api('/settings', {
          method: 'PUT',
          body: {
            site_title: document.getElementById('st-title').value.trim(),
            site_subtitle: document.getElementById('st-sub').value.trim(),
            probe_origin: document.getElementById('st-origin').value.trim(),
            public_hide_cdn_details: document.getElementById('st-hidecdn').checked,
            public_show_cname: document.getElementById('st-showcname').checked,
            public_hide_edge_ips: document.getElementById('st-hideip').checked,
          },
        });
        toast('前台展示配置已更新', 'ok');
      } catch (err) { toast(err.message, 'err'); }
    });

    document.getElementById('pw-save').addEventListener('click', async () => {
      try {
        const res = await api('/auth/password', {
          method: 'POST',
          body: {
            current_password: document.getElementById('pw-cur').value,
            new_username: document.getElementById('pw-user').value.trim(),
            new_password: document.getElementById('pw-new').value,
          },
        });
        S.username = res.username;
        els.adminUsername.textContent = S.username;
        document.getElementById('pw-cur').value = '';
        document.getElementById('pw-new').value = '';
        toast('管理员凭据已更新', 'ok');
      } catch (err) { toast(err.message, 'err'); }
    });

    document.getElementById('st-save-sec').addEventListener('click', async () => {
      try {
        await api('/settings', { method: 'PUT', body: { admin_ip_allowlist: document.getElementById('st-allowip').value.trim() } });
        toast('IP 白名单已保存', 'ok');
      } catch (err) { toast(err.message, 'err'); }
    });

    document.getElementById('st-save-iprc').addEventListener('click', async () => {
      const body = {
        iprc_enabled: document.getElementById('st-iprc-en').checked,
        iprc_api_base: document.getElementById('st-iprc-base').value.trim(),
        iprc_origin: document.getElementById('st-iprc-origin').value.trim(),
        iprc_fail_open: document.getElementById('st-iprc-fo').checked,
      };
      const k = document.getElementById('st-iprc-key').value.trim();
      if (k) body.iprc_api_key = k;
      try {
        await api('/settings', { method: 'PUT', body });
        S.iprcEnabled = body.iprc_enabled;
        toast('IPRC V3 风控配置已保存', 'ok');
        renderSettings();
      } catch (err) { toast(err.message, 'err'); }
    });

    document.getElementById('st-ping-iprc').addEventListener('click', async () => {
      try {
        const res = await api('/iprc/ping', { method: 'POST', body: {} });
        toast(res.message || 'IPRC 服务正常', 'ok');
      } catch (err) { toast(err.message, 'err'); }
    });

    document.getElementById('imp-file').addEventListener('change', async e => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        const res = await api('/import', { method: 'POST', body: parsed });
        toast(`成功导入 ${res.imported} 条监控线路`, 'ok');
      } catch (err) { toast('导入失败: ' + err.message, 'err'); }
      e.target.value = '';
    });

    els.tabContent.querySelectorAll('.sess-rev').forEach(b => {
      b.addEventListener('click', async () => {
        await api(`/sessions/${encodeURIComponent(b.dataset.prefix)}`, { method: 'DELETE' });
        toast('会话已注销', 'ok');
        renderSettings();
      });
    });
  }

  // ==================== OPS HELPERS ====================
  function fmtBytes(n) {
    n = Number(n || 0);
    if (n <= 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let i = 0;
    while (n >= 1024 && i < units.length - 1) { n /= 1024; i++; }
    return `${n >= 100 ? n.toFixed(1) : n.toFixed(2)} ${units[i]}`;
  }

  function buildDailyBarSVG(series, valueKey, labelFmt) {
    if (!series || !series.length) {
      return '<div style="padding:28px 0;text-align:center;color:var(--ink-3);font-size:12px">暂无趋势数据</div>';
    }
    const items = series.slice(-21);
    const w = 520, h = 140, padT = 18, padB = 22;
    const maxV = Math.max(...items.map(x => Number(x[valueKey] || 0)), 1);
    const colW = w / items.length;
    const barW = Math.max(8, Math.min(26, colW * 0.62));
    const bars = items.map((it, idx) => {
      const v = Number(it[valueKey] || 0);
      const bh = Math.max(2, (v / maxV) * (h - padT - padB));
      const x = idx * colW + (colW - barW) / 2;
      const y = h - padB - bh;
      const dt = (it.date || it.name || '').slice(5, 10);
      const showLbl = items.length <= 10 || idx === 0 || idx === items.length - 1 || idx % Math.ceil(items.length / 6) === 0;
      return `
        <g>
          <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="3" fill="var(--accent)" opacity="0.86">
            <title>${esc(it.date || it.name)}: ${esc(labelFmt(it))}</title>
          </rect>
          ${showLbl ? `<text x="${(x + barW / 2).toFixed(1)}" y="${h - 6}" text-anchor="middle" fill="var(--ink-3)" font-size="10" font-family="var(--font-mono)">${esc(dt)}</text>` : ''}
        </g>
      `;
    }).join('');
    return `
      <svg class="ops-chart-svg" viewBox="0 0 ${w} ${h}">
        <line x1="0" y1="${padT}" x2="${w}" y2="${padT}" stroke="var(--border)" stroke-dasharray="3 3"/>
        <line x1="0" y1="${h - padB}" x2="${w}" y2="${h - padB}" stroke="var(--border)"/>
        ${bars}
      </svg>
    `;
  }

  function startOpsLivePoll(jobType, terminalId, onDone) {
    if (S.livePollTimer) { clearInterval(S.livePollTimer); S.livePollTimer = null; }
    const poll = async () => {
      try {
        const res = await api(`/ops/live/${jobType}`);
        const live = res.live || {};
        const el = document.getElementById(terminalId);
        if (el) {
          el.textContent = live.output || '任务运行中，等待脚本输出…';
          el.scrollTop = el.scrollHeight;
        }
        if (!live.running) {
          clearInterval(S.livePollTimer);
          S.livePollTimer = null;
          if (onDone) onDone();
        }
      } catch {
        clearInterval(S.livePollTimer);
        S.livePollTimer = null;
      }
    };
    S.livePollTimer = setInterval(poll, 2200);
  }

  // ==================== 10. OPS: OSS / NETDISK CLEANUP ====================
  async function renderOpsOSS() {
    const res = await api('/ops/oss/overview');
    const d = res.data;
    const cfg = d.config || {};
    const pol = cfg.policy || {};
    const s4 = cfg.s4 || {};
    const nd = cfg.memo_netdisk || {};
    const dbCfg = cfg.db || {};
    const rep = d.report || {};
    const bt = d.bt_cron || {};
    const sc = d.schedule || {};
    const live = d.live || {};

    const targets = Object.entries(rep.by_target || {});
    const reasons = Object.entries(rep.by_reason || {});

    els.tabContent.innerHTML = `
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-label">累计释放空间</div>
          <div class="stat-val mono" style="color:var(--up)">${fmtBytes(rep.total_freed_bytes)}</div>
          <div class="stat-foot">累计清理 ${rep.total_deleted_files || 0} 个孤立文件</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">近 7 天释放</div>
          <div class="stat-val mono">${fmtBytes(rep.last_7d_bytes)}</div>
          <div class="stat-foot">近 7 天 ${rep.last_7d_files || 0} 个 · 30 天 ${rep.last_30d_files || 0} 个</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">定时调度归属</div>
          <div class="stat-val mono" style="font-size:18px;color:${sc.managed_by_newmonitor ? 'var(--accent)' : (bt.status === 1 ? 'var(--up)' : 'var(--warn)')}">
            ${sc.managed_by_newmonitor ? 'NewMonitor 托管' : (bt.status === 1 ? '宝塔 Cron #' + bt.id : '未启用定时')}
          </div>
          <div class="stat-foot mono">${sc.managed_by_newmonitor ? 'Cron: ' + esc(sc.cron_expr) : (bt.found ? esc(bt.schedule) : '未检测到宝塔任务')}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">最近清理记录时间</div>
          <div class="stat-val mono" style="font-size:16px">${esc(rep.last_run_time || '尚无删除记录')}</div>
          <div class="stat-foot">审计日志 ${fmtBytes(rep.audit_log_bytes)}</div>
        </div>
      </div>

      <section class="panel">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">一键运维操作与实时终端</h3>
            <p class="panel-sub">脚本：/www/server/wawa-oss-cleanup/oss_orphan_cleanup.py · 默认保留活跃会话、回收站与安全宽限期</p>
          </div>
          <div class="toolbar-group">
            <button type="button" class="btn btn-outline btn-sm" id="oss-run-dry">▶ 模拟扫描 (--dry-run)</button>
            <button type="button" class="btn btn-primary btn-sm" id="oss-run-apply">⚡ 立即执行清理 (--apply)</button>
            <a class="btn btn-outline btn-sm" href="${API_PREFIX}/ops/oss/export" target="_blank">↓ 导出 JSONL 报表</a>
            <button type="button" class="btn btn-danger btn-sm" id="oss-clear-audit">清空审计明细</button>
          </div>
        </div>
        <div id="oss-live-wrap" ${live.running ? '' : 'hidden'}>
          <div class="toolbar" style="margin-bottom:8px">
            <span class="badge info">正在运行: ${esc(live.action || '')} (${esc(live.trigger || '')})</span>
            <span class="mono" style="font-size:11.5px;color:var(--ink-3)">自动刷新输出中…</span>
          </div>
          <pre class="live-terminal" id="oss-live-term">${esc(live.output || '等待脚本输出…')}</pre>
        </div>
      </section>

      <div class="grid-2">
        <section class="panel stack-form">
          <div class="panel-head">
            <div>
              <h3 class="panel-title">一键定时设置（支持接管宝塔任务）</h3>
              <p class="panel-sub">宝塔原任务 #${bt.id || 4} 状态：${bt.status === 1 ? '启用中' : '已停用'} (${esc(bt.schedule || '—')})</p>
            </div>
            ${!sc.managed_by_newmonitor
              ? '<button type="button" class="btn btn-primary btn-xs" id="oss-takeover-bt">一键由 NewMonitor 接管定时</button>'
              : '<button type="button" class="btn btn-outline btn-xs" id="oss-release-bt">切回宝塔计划任务</button>'}
          </div>
          <label class="check-row"><input type="checkbox" id="oss-sc-en" ${sc.managed_by_newmonitor ? 'checked' : ''}>启用 NewMonitor 定时触发</label>
          <div class="grid-2">
            <label class="field"><span>Cron 表达式 (UTC+8)</span>
              <input type="text" id="oss-sc-cron" class="mono" value="${esc(sc.cron_expr || '0 4 * * *')}">
            </label>
            <label class="field"><span>定时执行模式</span>
              <select id="oss-sc-mode">
                <option value="apply" ${sc.mode === 'apply' ? 'selected' : ''}>正式清理 (--apply)</option>
                <option value="dry_run" ${sc.mode === 'dry_run' ? 'selected' : ''}>仅模拟扫描 (--dry-run)</option>
              </select>
            </label>
          </div>
          <div class="preset-row" id="oss-cron-presets">
            <button type="button" class="preset-pill" data-c="0 4 * * *">每天 04:00</button>
            <button type="button" class="preset-pill" data-c="30 4 * * *">每天 04:30</button>
            <button type="button" class="preset-pill" data-c="0 4 */2 * *">每 2 天 04:00</button>
            <button type="button" class="preset-pill" data-c="0 4 * * 0">每周日 04:00</button>
          </div>
          <div class="toolbar-group">
            <label class="check-row"><input type="checkbox" id="oss-skip-ai" ${sc.skip_ai ? 'checked' : ''}>跳过 AI S4</label>
            <label class="check-row"><input type="checkbox" id="oss-skip-ms4" ${sc.skip_memo_s4 ? 'checked' : ''}>跳过 Memo S4</label>
            <label class="check-row"><input type="checkbox" id="oss-skip-nd" ${sc.skip_memo_netdisk ? 'checked' : ''}>跳过 Memo 网盘</label>
          </div>
          <label class="field"><span>TGNotify 通知策略</span>
            <select id="oss-sc-notify">
              <option value="on_error" ${sc.notify_mode === 'on_error' ? 'selected' : ''}>仅执行异常时通知 (推荐)</option>
              <option value="always" ${sc.notify_mode === 'always' ? 'selected' : ''}>每次执行完毕推送汇总</option>
              <option value="never" ${sc.notify_mode === 'never' ? 'selected' : ''}>静默不推送</option>
            </select>
          </label>
          <button type="button" class="btn btn-primary btn-sm" id="oss-sc-save">保存定时设置</button>
        </section>

        <section class="panel stack-form">
          <div class="panel-head">
            <div>
              <h3 class="panel-title">清理安全策略配置 (config.json)</h3>
              <p class="panel-sub">主库 ${esc(dbCfg.host || '')} · S4 桶 ${esc(s4.bucket || '')} · 密钥留空自动保持不变</p>
            </div>
          </div>
          ${d.available ? `
            <div class="grid-3">
              <label class="field"><span>AI 活跃宽限(秒)</span><input type="number" id="oc-aigrace" value="${pol.ai_grace_seconds ?? 7200}"></label>
              <label class="field"><span>AI 释放宽限(秒)</span><input type="number" id="oc-airel" value="${pol.ai_released_grace_seconds ?? 1800}"></label>
              <label class="field"><span>AI 匿名宽限(秒)</span><input type="number" id="oc-aianon" value="${pol.ai_anonymous_grace_seconds ?? 86400}"></label>
              <label class="field"><span>Memo S4 宽限(秒)</span><input type="number" id="oc-ms4g" value="${pol.memo_s4_grace_seconds ?? 86400}"></label>
              <label class="field"><span>Memo 过期图宽限(秒)</span><input type="number" id="oc-mexpg" value="${pol.memo_expired_image_grace_seconds ?? 1800}"></label>
              <label class="field"><span>Memo 网盘宽限(秒)</span><input type="number" id="oc-mndg" value="${pol.memo_netdisk_grace_seconds ?? 86400}"></label>
              <label class="field"><span>单次最多删除文件数</span><input type="number" id="oc-maxdel" value="${pol.max_delete_per_run ?? 500}" min="1" max="5000"></label>
              <label class="field"><span>AI 最小引用保护下限</span><input type="number" id="oc-aifloor" value="${pol.min_ai_live_refs_floor ?? 10}" min="0"></label>
              <label class="field"><span>Memo 过期图清理天数</span><input type="number" id="oc-prunedays" value="${pol.memo_prune_deleted_expired_images_days ?? 30}" min="1"></label>
            </div>
            <div class="toolbar-group">
              <label class="check-row"><input type="checkbox" id="oc-nd-en" ${nd.enabled ? 'checked' : ''}>启用 Memo Harbor 网盘清理</label>
              <label class="check-row"><input type="checkbox" id="oc-trash" ${pol.memo_include_trash ? 'checked' : ''}>清理回收站关联文件 (慎开)</label>
              <label class="check-row"><input type="checkbox" id="oc-syncai" ${pol.sync_ai_oss_files_table ? 'checked' : ''}>同步更新 ai_oss_files 表</label>
              <label class="check-row"><input type="checkbox" id="oc-noterr" ${pol.notify_on_error ? 'checked' : ''}>脚本异常自通知</label>
              <label class="check-row"><input type="checkbox" id="oc-notdel" ${pol.notify_on_delete ? 'checked' : ''}>脚本删除自通知</label>
            </div>
            <button type="button" class="btn btn-primary btn-sm" id="oss-cfg-save">更新清理策略配置</button>
          ` : '<div class="form-err">未在本机找到 /www/server/wawa-oss-cleanup/config.json</div>'}
        </section>
      </div>

      <div class="grid-2">
        <section class="panel">
          <div class="panel-head">
            <div><h3 class="panel-title">每日清理释放趋势（近 30 天）</h3><p class="panel-sub">悬停柱子查看当日释放空间与文件数</p></div>
          </div>
          ${buildDailyBarSVG(rep.daily_series || [], 'bytes', it => `${it.count} 个文件 / ${fmtBytes(it.bytes)}`)}
        </section>

        <section class="panel">
          <div class="panel-head">
            <div><h3 class="panel-title">按存储目标与清理原因分类统计</h3></div>
          </div>
          <div class="table-wrap">
            <table>
              <thead><tr><th>分类维度</th><th>项目</th><th>清理数量</th><th>释放空间</th></tr></thead>
              <tbody class="mono">
                ${targets.map(([k, v]) => `<tr><td><span class="badge vendor">目标</span></td><td>${esc(k)}</td><td>${v.count}</td><td>${fmtBytes(v.bytes)}</td></tr>`).join('')}
                ${reasons.map(([k, v]) => `<tr><td><span class="badge line">原因</span></td><td>${esc(k)}</td><td>${v.count}</td><td>${fmtBytes(v.bytes)}</td></tr>`).join('')}
                ${(!targets.length && !reasons.length) ? '<tr><td colspan="4" style="color:var(--ink-3)">暂无分类统计数据</td></tr>' : ''}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section class="panel">
        <div class="panel-head">
          <div><h3 class="panel-title">已清理孤立文件明细报表 (cleanup.jsonl)</h3></div>
          <div class="toolbar-group">
            <input type="search" id="oa-q" value="${esc(S.ossAuditFilter.q)}" placeholder="搜索文件 Key / 路径…">
            <select id="oa-target">
              <option value="">全部目标</option>
              ${targets.map(([k]) => `<option value="${esc(k)}" ${S.ossAuditFilter.target === k ? 'selected' : ''}>${esc(k)}</option>`).join('')}
            </select>
            <select id="oa-reason">
              <option value="">全部原因</option>
              ${reasons.map(([k]) => `<option value="${esc(k)}" ${S.ossAuditFilter.reason === k ? 'selected' : ''}>${esc(k)}</option>`).join('')}
            </select>
            <button type="button" class="btn btn-outline btn-sm" id="oa-search-btn">查询</button>
          </div>
        </div>
        <div id="oss-audit-table">加载明细中…</div>
      </section>

      <section class="panel">
        <div class="panel-head">
          <div><h3 class="panel-title">历史执行记录（NewMonitor 触发 + 宝塔巡检日志）</h3></div>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>来源 / 动作</th><th>状态</th><th>时间</th><th>耗时</th><th>执行摘要</th><th>操作</th></tr></thead>
            <tbody class="mono">
              ${(d.recent_jobs || []).map(j => `
                <tr>
                  <td><span class="badge vendor">${esc(j.action)}</span> <span style="font-size:11px;color:var(--ink-3)">${esc(j.trigger)}</span></td>
                  <td><span class="badge ${j.status === 'success' ? 'up' : (j.status === 'running' ? 'info' : 'down')}">${esc(j.status)}</span></td>
                  <td>${tsStr(j.started_at)}</td>
                  <td>${j.duration_sec}s</td>
                  <td class="cell-ellipsis" title="${esc(j.summary)}">${esc(j.summary || '—')}</td>
                  <td style="white-space:nowrap">
                    <button type="button" class="btn btn-outline btn-xs oss-view-log" data-log="${esc(j.output_text || j.summary)}">日志</button>
                    <button type="button" class="btn btn-danger btn-xs ops-del-run" data-id="${j.id}">删</button>
                  </td>
                </tr>
              `).join('')}
              ${(d.cron_runs || []).map(c => `
                <tr>
                  <td><span class="badge line">宝塔定时日志</span></td>
                  <td><span class="badge ${c.status === 'success' ? 'up' : 'down'}">${esc(c.status)}</span></td>
                  <td>${esc(c.finished_at)}</td>
                  <td>—</td>
                  <td class="cell-ellipsis" title="${esc(c.summary)}">${esc(c.summary)}</td>
                  <td><button type="button" class="btn btn-outline btn-xs oss-view-log" data-log="${esc(c.detail)}">日志</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </section>
    `;

    // Load audit items table
    const loadOSSAudit = async () => {
      const f = S.ossAuditFilter;
      const qs = new URLSearchParams({ limit: '100' });
      if (f.target) qs.set('target', f.target);
      if (f.reason) qs.set('reason', f.reason);
      if (f.q) qs.set('q', f.q);
      const r = await api('/ops/oss/audit?' + qs.toString());
      const items = r.items || [];
      document.getElementById('oss-audit-table').innerHTML = items.length ? `
        <div style="font-size:12px;color:var(--ink-3);margin-bottom:8px">匹配 ${r.total} 条记录（展示最新 ${items.length} 条）</div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>清理时间</th><th>目标</th><th>原因</th><th>对象 Key</th><th>大小</th><th>HTTP</th></tr></thead>
            <tbody class="mono">
              ${items.map(it => `
                <tr>
                  <td>${esc(it.ts)}</td>
                  <td><span class="badge vendor">${esc(it.target)}</span></td>
                  <td><span class="badge line">${esc(it.reason)}</span></td>
                  <td class="cell-ellipsis" title="${esc(it.key)}">${esc(it.key)}</td>
                  <td>${fmtBytes(it.size)}</td>
                  <td>${it.http_status || '—'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>` : '<div style="padding:20px 0;color:var(--ink-3);text-align:center">暂无匹配的清理明细记录</div>';
    };
    loadOSSAudit();

    if (live.running) {
      startOpsLivePoll('oss_cleanup', 'oss-live-term', () => { toast('OSS 孤立文件清理任务已结束', 'ok'); renderOpsOSS(); });
    }

    document.getElementById('oss-cron-presets').addEventListener('click', e => {
      const b = e.target.closest('.preset-pill');
      if (b) document.getElementById('oss-sc-cron').value = b.dataset.c;
    });

    const saveOSSSchedule = async (takeover) => {
      try {
        const body = {
          managed_by_newmonitor: takeover === true ? true : (takeover === false ? false : document.getElementById('oss-sc-en').checked),
          cron_expr: document.getElementById('oss-sc-cron').value.trim(),
          mode: document.getElementById('oss-sc-mode').value,
          skip_ai: document.getElementById('oss-skip-ai').checked,
          skip_memo_s4: document.getElementById('oss-skip-ms4').checked,
          skip_memo_netdisk: document.getElementById('oss-skip-nd').checked,
          notify_mode: document.getElementById('oss-sc-notify').value,
        };
        if (takeover !== undefined) body.takeover_bt = takeover;
        await api('/ops/oss/schedule', { method: 'PUT', body });
        toast(takeover === true ? '已由 NewMonitor 接管定时调度并停用宝塔重复任务' : (takeover === false ? '已切回宝塔原计划任务' : '定时设置已保存'), 'ok');
        renderOpsOSS();
      } catch (err) { toast(err.message, 'err'); }
    };
    document.getElementById('oss-sc-save').addEventListener('click', () => saveOSSSchedule(undefined));
    const tkBtn = document.getElementById('oss-takeover-bt');
    if (tkBtn) tkBtn.addEventListener('click', () => saveOSSSchedule(true));
    const rlBtn = document.getElementById('oss-release-bt');
    if (rlBtn) rlBtn.addEventListener('click', () => saveOSSSchedule(false));

    const cfgBtn = document.getElementById('oss-cfg-save');
    if (cfgBtn) {
      cfgBtn.addEventListener('click', async () => {
        try {
          await api('/ops/oss/config', {
            method: 'PUT',
            body: {
              memo_netdisk: { enabled: document.getElementById('oc-nd-en').checked },
              policy: {
                ai_grace_seconds: Number(document.getElementById('oc-aigrace').value),
                ai_released_grace_seconds: Number(document.getElementById('oc-airel').value),
                ai_anonymous_grace_seconds: Number(document.getElementById('oc-aianon').value),
                memo_s4_grace_seconds: Number(document.getElementById('oc-ms4g').value),
                memo_expired_image_grace_seconds: Number(document.getElementById('oc-mexpg').value),
                memo_netdisk_grace_seconds: Number(document.getElementById('oc-mndg').value),
                max_delete_per_run: Number(document.getElementById('oc-maxdel').value),
                min_ai_live_refs_floor: Number(document.getElementById('oc-aifloor').value),
                memo_prune_deleted_expired_images_days: Number(document.getElementById('oc-prunedays').value),
                memo_include_trash: document.getElementById('oc-trash').checked,
                sync_ai_oss_files_table: document.getElementById('oc-syncai').checked,
                notify_on_error: document.getElementById('oc-noterr').checked,
                notify_on_delete: document.getElementById('oc-notdel').checked,
              },
            },
          });
          toast('OSS 清理配置已原子写入 config.json', 'ok');
          renderOpsOSS();
        } catch (err) { toast(err.message, 'err'); }
      });
    }

    const triggerOSS = async (apply) => {
      if (apply && !confirm('确定立即执行正式孤立文件清理 (--apply) 吗？将按当前宽限期安全规则删除确认孤立对象。')) return;
      try {
        await api('/ops/oss/run', {
          method: 'POST',
          body: {
            apply,
            skip_ai: document.getElementById('oss-skip-ai').checked,
            skip_memo_s4: document.getElementById('oss-skip-ms4').checked,
            skip_memo_netdisk: document.getElementById('oss-skip-nd').checked,
          },
        });
        toast(apply ? '已启动正式清理任务' : '已启动模拟扫描任务 (--dry-run)', 'ok');
        renderOpsOSS();
      } catch (err) { toast(err.message, 'err'); }
    };
    document.getElementById('oss-run-dry').addEventListener('click', () => triggerOSS(false));
    document.getElementById('oss-run-apply').addEventListener('click', () => triggerOSS(true));

    document.getElementById('oss-clear-audit').addEventListener('click', async () => {
      if (!confirm('确认清空 /var/log/wawa-oss-cleanup/cleanup.jsonl 历史审计明细？建议先导出备份。')) return;
      try {
        await api('/ops/oss/audit', { method: 'DELETE' });
        toast('已清空清理审计日志', 'ok');
        renderOpsOSS();
      } catch (err) { toast(err.message, 'err'); }
    });

    document.getElementById('oa-search-btn').addEventListener('click', () => {
      S.ossAuditFilter.q = document.getElementById('oa-q').value.trim();
      S.ossAuditFilter.target = document.getElementById('oa-target').value;
      S.ossAuditFilter.reason = document.getElementById('oa-reason').value;
      loadOSSAudit();
    });

    els.tabContent.querySelectorAll('.oss-view-log').forEach(b => {
      b.addEventListener('click', () => {
        openModal('执行日志详情', `<pre class="live-terminal" style="max-height:60vh">${esc(b.dataset.log)}</pre>`,
          '<button type="button" class="btn btn-outline" id="lg-close">关闭</button>');
        document.getElementById('lg-close').addEventListener('click', closeModal);
      });
    });
    els.tabContent.querySelectorAll('.ops-del-run').forEach(b => {
      b.addEventListener('click', async () => {
        await api(`/ops/runs/${b.dataset.id}`, { method: 'DELETE' });
        toast('已删除记录', 'ok');
        renderOpsOSS();
      });
    });
  }

  // ==================== 11. OPS: ENCRYPTED DB BACKUP ====================
  async function renderOpsBackup() {
    const res = await api('/ops/backup/overview');
    const d = res.data;
    const cfg = d.config || {};
    const le = cfg.local_encrypted || {};
    const src = cfg.source_master || {};
    const tenc = cfg.target_tencent || {};
    const disk = d.disk || {};
    const bl = d.binlog || null;
    const bt = d.bt_cron || {};
    const sc = d.schedule || {};
    const live = d.live || {};
    const snaps = d.snapshots || [];

    const diskPct = Math.min(100, Math.round(disk.disk_used_pct || 0));
    const vaultPct = disk.max_total_backup_gb > 0 ? Math.min(100, Math.round((disk.backup_used_gb / disk.max_total_backup_gb) * 100)) : 0;
    const diskCls = disk.disk_free_gb < disk.min_free_gb ? 'danger' : (diskPct > 80 ? 'warn' : 'ok');
    const vaultCls = vaultPct > 92 ? 'warn' : 'ok';

    const trendSeries = snaps.slice().reverse().map(s => ({ date: s.name, bytes: s.total_enc_bytes, db_count: s.db_count }));

    els.tabContent.innerHTML = `
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-label">本机磁盘可用空间 (防满盘线 ${disk.min_free_gb?.toFixed(1) || 6} GB)</div>
          <div class="stat-val mono" style="color:${disk.disk_free_gb < disk.min_free_gb ? 'var(--down)' : 'var(--up)'}">${(disk.disk_free_gb || 0).toFixed(2)} GB</div>
          <div class="stat-foot mono">已用 ${(disk.disk_used_gb || 0).toFixed(1)} / ${(disk.disk_total_gb || 0).toFixed(1)} GB (${diskPct}%)</div>
          <div class="progress-track"><div class="progress-fill ${diskCls}" style="width:${diskPct}%"></div></div>
        </div>
        <div class="stat-card">
          <div class="stat-label">加密备份库占用 (${disk.snapshot_count || 0} 份快照)</div>
          <div class="stat-val mono">${(disk.backup_used_gb || 0).toFixed(2)} GB</div>
          <div class="stat-foot mono">配额上限 ${disk.max_total_backup_gb || 12} GB · 保留 ${disk.retention_days || 14} 天</div>
          <div class="progress-track"><div class="progress-fill ${vaultCls}" style="width:${vaultPct}%"></div></div>
        </div>
        <div class="stat-card">
          <div class="stat-label">增量 Binlog 归档健康</div>
          <div class="stat-val mono" style="font-size:17px;color:${bl ? 'var(--up)' : 'var(--ink-3)'}">${bl ? esc(bl.file || '正常') : '无健康数据'}</div>
          <div class="stat-foot mono">${bl ? `更新于 ${tsStr(bl.ok)} · 归档占 ${fmtBytes(disk.binlog_dir_bytes)}` : fmtBytes(disk.binlog_dir_bytes)}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">定时调度归属</div>
          <div class="stat-val mono" style="font-size:18px;color:${sc.managed_by_newmonitor ? 'var(--accent)' : (bt.status === 1 ? 'var(--up)' : 'var(--warn)')}">
            ${sc.managed_by_newmonitor ? 'NewMonitor 托管' : (bt.status === 1 ? '宝塔 Cron #' + bt.id : '未启用定时')}
          </div>
          <div class="stat-foot mono">${sc.managed_by_newmonitor ? 'Cron: ' + esc(sc.cron_expr) : (bt.found ? esc(bt.schedule) : '未检测到宝塔任务')}</div>
        </div>
      </div>

      <section class="panel">
        <div class="panel-head">
          <div>
            <h3 class="panel-title">一键运维操作与实时终端</h3>
            <p class="panel-sub">AES-256-GCM + HKDF 流式加密 · 零明文落盘 · 写后自动内存解密 + xz -t 校验</p>
          </div>
          <div class="toolbar-group">
            <button type="button" class="btn btn-outline btn-sm" id="bk-run-check">✓ 健康检查 (--check)</button>
            <button type="button" class="btn btn-outline btn-sm" id="bk-run-prune">✂ 立即清理旧快照 (--prune-only)</button>
            <button type="button" class="btn btn-outline btn-sm" id="bk-run-subset">指定库快速备份</button>
            <button type="button" class="btn btn-primary btn-sm" id="bk-run-full">⚡ 立即全库加密备份</button>
          </div>
        </div>
        <div id="bk-live-wrap" ${live.running ? '' : 'hidden'}>
          <div class="toolbar" style="margin-bottom:8px">
            <span class="badge info">正在运行: ${esc(live.action || '')} (${esc(live.trigger || '')})</span>
            <span class="mono" style="font-size:11.5px;color:var(--ink-3)">全库加密压缩耗时较长，可离开页面后台持续执行…</span>
          </div>
          <pre class="live-terminal" id="bk-live-term">${esc(live.output || '等待脚本输出…')}</pre>
        </div>
      </section>

      <div class="grid-2">
        <section class="panel stack-form">
          <div class="panel-head">
            <div>
              <h3 class="panel-title">一键定时设置（支持接管宝塔任务）</h3>
              <p class="panel-sub">宝塔原任务 #${bt.id || 3} 状态：${bt.status === 1 ? '启用中' : '已停用'} (${esc(bt.schedule || '—')})</p>
            </div>
            ${!sc.managed_by_newmonitor
              ? '<button type="button" class="btn btn-primary btn-xs" id="bk-takeover-bt">一键由 NewMonitor 接管定时</button>'
              : '<button type="button" class="btn btn-outline btn-xs" id="bk-release-bt">切回宝塔计划任务</button>'}
          </div>
          <label class="check-row"><input type="checkbox" id="bk-sc-en" ${sc.managed_by_newmonitor ? 'checked' : ''}>启用 NewMonitor 定时触发备份</label>
          <div class="grid-2">
            <label class="field"><span>Cron 表达式 (UTC+8)</span><input type="text" id="bk-sc-cron" class="mono" value="${esc(sc.cron_expr || '30 3 * * *')}"></label>
            <label class="field"><span>TGNotify 通知策略</span>
              <select id="bk-sc-notify">
                <option value="on_error" ${sc.notify_mode === 'on_error' ? 'selected' : ''}>仅备份异常时通知 (推荐)</option>
                <option value="always" ${sc.notify_mode === 'always' ? 'selected' : ''}>每次备份完成推送汇报</option>
                <option value="never" ${sc.notify_mode === 'never' ? 'selected' : ''}>静默不推送</option>
              </select>
            </label>
          </div>
          <div class="preset-row" id="bk-cron-presets">
            <button type="button" class="preset-pill" data-c="30 3 * * *">每天 03:30</button>
            <button type="button" class="preset-pill" data-c="0 3 * * *">每天 03:00</button>
            <button type="button" class="preset-pill" data-c="30 3 */2 * *">每 2 天 03:30</button>
            <button type="button" class="preset-pill" data-c="30 3 * * 0,3">每周三/日 03:30</button>
          </div>
          <label class="field"><span>限定数据库列表 (留空表示全部 12 库)</span>
            <input type="text" id="bk-sc-dbs" class="mono" value="${esc(sc.dbs || '')}" placeholder="留空全库；或如 dns,memo,wawacm">
          </label>
          <button type="button" class="btn btn-primary btn-sm" id="bk-sc-save">保存备份定时计划</button>
        </section>

        <section class="panel stack-form">
          <div class="panel-head">
            <div>
              <h3 class="panel-title">防满盘清理与极限压缩配置</h3>
              <p class="panel-sub">源从库 ${esc(src.host || '168.110.9.98')}:${src.port || 3306} · 密钥文件与数据库密码自动安全保留</p>
            </div>
          </div>
          ${d.available ? `
            <div class="grid-3">
              <label class="field"><span>快照保留天数</span><input type="number" id="bc-ret" value="${le.retention_days ?? 14}" min="1" max="180"></label>
              <label class="field"><span>备份总容量上限(GB)</span><input type="number" step="0.5" id="bc-maxgb" value="${le.max_total_backup_gb ?? 12}" min="2" max="100"></label>
              <label class="field"><span>磁盘预留红线(GB)</span><input type="number" step="0.5" id="bc-minfree" value="${le.min_free_gb ?? 6}" min="1" max="50"></label>
              <label class="field"><span>最少保留快照份数</span><input type="number" id="bc-minkeep" value="${le.min_keep_snapshots ?? 2}" min="1" max="30"></label>
              <label class="field"><span>XZ 压缩级别 (1-9)</span><input type="number" id="bc-xzlvl" value="${le.xz_level ?? 4}" min="1" max="9"></label>
              <label class="field"><span>XZ 内存上限</span><input type="text" id="bc-xzmem" class="mono" value="${esc(le.xz_memlimit || '256MiB')}"></label>
            </div>
            <label class="field"><span>备份数据库清单 (逗号分隔)</span>
              <input type="text" id="bc-dbs" class="mono" value="${esc((cfg.databases || []).join(', '))}">
            </label>
            <div class="toolbar-group">
              <label class="check-row"><input type="checkbox" id="bc-autodisc" ${cfg.auto_discover_dbs ? 'checked' : ''}>自动发现源库全部业务库</label>
              <label class="check-row"><input type="checkbox" id="bc-xzext" ${le.xz_extreme ? 'checked' : ''}>XZ 极限模式 (-e，更省空间但更耗时)</label>
              <label class="check-row"><input type="checkbox" id="bc-tenc" ${tenc.enabled ? 'checked' : ''}>同步写入腾讯云 RDS</label>
            </div>
            <button type="button" class="btn btn-primary btn-sm" id="bk-cfg-save">更新加密备份策略</button>
          ` : '<div class="form-err">未在本机找到 /etc/wawa-master-to-tencent-backup.json</div>'}
        </section>
      </div>

      <section class="panel">
        <div class="panel-head">
          <div><h3 class="panel-title">全库加密快照容量趋势与清单报表</h3><p class="panel-sub">点击「查看分库明细」可核对 12 库独立体积、耗时与 SHA-256 校验值；支持安全删除旧快照释放磁盘</p></div>
        </div>
        <div style="margin-bottom:14px">
          ${buildDailyBarSVG(trendSeries, 'bytes', it => `${fmtBytes(it.bytes)} (${it.db_count} 库)`)}
        </div>
        ${snaps.length ? `
          <div class="table-wrap">
            <table>
              <thead><tr><th>快照目录</th><th>生成时间</th><th>库数</th><th>加密总大小</th><th>压缩/加密算法</th><th>耗时</th><th>操作</th></tr></thead>
              <tbody class="mono">
                ${snaps.map(s => `
                  <tr>
                    <td><strong>${esc(s.name)}</strong> ${s.subset_only ? '<span class="badge warn">子集</span>' : ''}</td>
                    <td>${esc(s.created_at || '—')}</td>
                    <td>${s.db_count || '—'}</td>
                    <td><strong>${fmtBytes(s.total_enc_bytes)}</strong></td>
                    <td><span class="badge line">${esc(s.compressor || 'xz')}</span> <span class="badge vendor">${esc(s.cipher || 'AES-256-GCM')}</span></td>
                    <td>${s.total_elapsed_sec ? Math.round(s.total_elapsed_sec / 60) + 'm ' + Math.round(s.total_elapsed_sec % 60) + 's' : '—'}</td>
                    <td style="white-space:nowrap">
                      <button type="button" class="btn btn-outline btn-xs bk-snap-detail" data-name="${esc(s.name)}">查看分库明细</button>
                      <button type="button" class="btn btn-danger btn-xs bk-snap-del" data-name="${esc(s.name)}">删除</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>` : '<div style="padding:24px 0;color:var(--ink-3);text-align:center">暂无本地加密快照</div>'}
      </section>

      <section class="panel">
        <div class="panel-head"><div><h3 class="panel-title">历史执行记录（NewMonitor 触发 + 宝塔备份日志）</h3></div></div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>来源 / 动作</th><th>状态</th><th>时间</th><th>耗时</th><th>摘要</th><th>操作</th></tr></thead>
            <tbody class="mono">
              ${(d.recent_jobs || []).map(j => `
                <tr>
                  <td><span class="badge vendor">${esc(j.action)}</span> <span style="font-size:11px;color:var(--ink-3)">${esc(j.trigger)}</span></td>
                  <td><span class="badge ${j.status === 'success' ? 'up' : (j.status === 'running' ? 'info' : 'down')}">${esc(j.status)}</span></td>
                  <td>${tsStr(j.started_at)}</td>
                  <td>${j.duration_sec}s</td>
                  <td class="cell-ellipsis" title="${esc(j.summary)}">${esc(j.summary || '—')}</td>
                  <td style="white-space:nowrap">
                    <button type="button" class="btn btn-outline btn-xs bk-view-log" data-log="${esc(j.output_text || j.summary)}">日志</button>
                    <button type="button" class="btn btn-danger btn-xs bk-del-run" data-id="${j.id}">删</button>
                  </td>
                </tr>
              `).join('')}
              ${(d.cron_runs || []).map(c => `
                <tr>
                  <td><span class="badge line">宝塔定时日志</span></td>
                  <td><span class="badge ${c.status === 'success' ? 'up' : 'down'}">${esc(c.status)}</span></td>
                  <td>${esc(c.finished_at)}</td>
                  <td>—</td>
                  <td class="cell-ellipsis" title="${esc(c.summary)}">${esc(c.summary)}</td>
                  <td><button type="button" class="btn btn-outline btn-xs bk-view-log" data-log="${esc(c.detail)}">日志</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </section>
    `;

    if (live.running) {
      startOpsLivePoll('db_backup', 'bk-live-term', () => { toast('主库加密备份任务已结束', 'ok'); renderOpsBackup(); });
    }

    document.getElementById('bk-cron-presets').addEventListener('click', e => {
      const b = e.target.closest('.preset-pill');
      if (b) document.getElementById('bk-sc-cron').value = b.dataset.c;
    });

    const saveBKSchedule = async (takeover) => {
      try {
        const body = {
          managed_by_newmonitor: takeover === true ? true : (takeover === false ? false : document.getElementById('bk-sc-en').checked),
          cron_expr: document.getElementById('bk-sc-cron').value.trim(),
          dbs: document.getElementById('bk-sc-dbs').value.trim(),
          notify_mode: document.getElementById('bk-sc-notify').value,
        };
        if (takeover !== undefined) body.takeover_bt = takeover;
        await api('/ops/backup/schedule', { method: 'PUT', body });
        toast(takeover === true ? '已由 NewMonitor 接管加密备份定时并停用宝塔重复任务' : (takeover === false ? '已切回宝塔原备份任务' : '备份定时设置已保存'), 'ok');
        renderOpsBackup();
      } catch (err) { toast(err.message, 'err'); }
    };
    document.getElementById('bk-sc-save').addEventListener('click', () => saveBKSchedule(undefined));
    const tkBtn = document.getElementById('bk-takeover-bt');
    if (tkBtn) tkBtn.addEventListener('click', () => saveBKSchedule(true));
    const rlBtn = document.getElementById('bk-release-bt');
    if (rlBtn) rlBtn.addEventListener('click', () => saveBKSchedule(false));

    const cfgBtn = document.getElementById('bk-cfg-save');
    if (cfgBtn) {
      cfgBtn.addEventListener('click', async () => {
        const dbList = document.getElementById('bc-dbs').value.split(/[,，\s]+/).map(x => x.trim()).filter(Boolean);
        try {
          await api('/ops/backup/config', {
            method: 'PUT',
            body: {
              auto_discover_dbs: document.getElementById('bc-autodisc').checked,
              databases: dbList,
              target_tencent: { enabled: document.getElementById('bc-tenc').checked },
              local_encrypted: {
                retention_days: Number(document.getElementById('bc-ret').value),
                max_total_backup_gb: Number(document.getElementById('bc-maxgb').value),
                min_free_gb: Number(document.getElementById('bc-minfree').value),
                min_keep_snapshots: Number(document.getElementById('bc-minkeep').value),
                xz_level: Number(document.getElementById('bc-xzlvl').value),
                xz_memlimit: document.getElementById('bc-xzmem').value.trim() || '256MiB',
                xz_extreme: document.getElementById('bc-xzext').checked,
              },
            },
          });
          toast('主库加密备份配置已原子写入', 'ok');
          renderOpsBackup();
        } catch (err) { toast(err.message, 'err'); }
      });
    }

    const triggerBK = async (action, dbs = '') => {
      try {
        await api('/ops/backup/run', { method: 'POST', body: { action, dbs } });
        toast(`已启动备份运维任务 (${action})`, 'ok');
        renderOpsBackup();
      } catch (err) { toast(err.message, 'err'); }
    };
    document.getElementById('bk-run-check').addEventListener('click', () => triggerBK('check'));
    document.getElementById('bk-run-prune').addEventListener('click', () => {
      if (confirm('确认立即执行防满盘旧快照清理 (--prune-only)？')) triggerBK('prune_only');
    });
    document.getElementById('bk-run-full').addEventListener('click', () => {
      if (confirm('全库加密极限压缩备份约需 30~40 分钟（后台运行不阻塞页面），确定立即开始？')) triggerBK('full_backup');
    });
    document.getElementById('bk-run-subset').addEventListener('click', () => {
      const dbs = prompt('请输入要快速加密备份的数据库名（英文逗号分隔，如 dns,memo,wawacm）：', 'dns,memo');
      if (dbs && dbs.trim()) triggerBK('subset_backup', dbs.trim());
    });

    els.tabContent.querySelectorAll('.bk-snap-detail').forEach(b => {
      b.addEventListener('click', () => {
        const snap = snaps.find(x => x.name === b.dataset.name);
        if (!snap) return;
        openModal(
          `加密快照分库明细 · ${snap.name}`,
          `
            <div class="mono" style="font-size:12px;color:var(--ink-2)">
              源库: ${esc(snap.source_master || '—')} · 算法: ${esc(snap.cipher)} · 压缩: ${esc(snap.compressor)} · 总体积: ${fmtBytes(snap.total_enc_bytes)}
            </div>
            <div class="table-wrap">
              <table>
                <thead><tr><th>数据库</th><th>压缩体积 (xz)</th><th>加密体积 (enc)</th><th>耗时</th><th>SHA-256 校验和</th></tr></thead>
                <tbody class="mono">
                  ${(snap.databases || []).map(dbItem => `
                    <tr>
                      <td><strong>${esc(dbItem.db)}</strong></td>
                      <td>${fmtBytes(dbItem.xz_bytes)}</td>
                      <td>${fmtBytes(dbItem.enc_bytes)}</td>
                      <td>${dbItem.elapsed_sec}s</td>
                      <td style="font-size:11px">${esc((dbItem.sha256 || '').slice(0, 20))}…</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `,
          '<button type="button" class="btn btn-outline" id="sd-close">关闭</button>'
        );
        document.getElementById('sd-close').addEventListener('click', closeModal);
      });
    });

    els.tabContent.querySelectorAll('.bk-snap-del').forEach(b => {
      b.addEventListener('click', async () => {
        const name = b.dataset.name;
        if (!confirm(`确定永久删除加密快照 ${name}？删除后无法恢复（仍受最少保留 ${disk.min_keep_snapshots} 份防线保护）。`)) return;
        try {
          const r = await api(`/ops/backup/snapshots/${encodeURIComponent(name)}`, { method: 'DELETE' });
          toast(`已删除快照 ${name}，释放 ${fmtBytes(r.freed_bytes)}`, 'ok');
          renderOpsBackup();
        } catch (err) { toast(err.message, 'err'); }
      });
    });

    els.tabContent.querySelectorAll('.bk-view-log').forEach(b => {
      b.addEventListener('click', () => {
        openModal('备份执行日志', `<pre class="live-terminal" style="max-height:60vh">${esc(b.dataset.log)}</pre>`,
          '<button type="button" class="btn btn-outline" id="bl-close">关闭</button>');
        document.getElementById('bl-close').addEventListener('click', closeModal);
      });
    });
    els.tabContent.querySelectorAll('.bk-del-run').forEach(b => {
      b.addEventListener('click', async () => {
        await api(`/ops/runs/${b.dataset.id}`, { method: 'DELETE' });
        toast('已删除记录', 'ok');
        renderOpsBackup();
      });
    });
  }

  // ==================== 12. SUBSCRIPTION & FAILOVER MODALS ====================
  function openSubscriptionModal(rootDomain, fqdn, hostRecs, existingSub) {
    const sub = existingSub || {
      root_domain: rootDomain,
      fqdn,
      enabled: true,
      group_name: fqdn,
      naming_mode: 'line_index',
      include_types: 'CNAME,A,AAAA',
      scheme: 'https',
      port: 443,
      path: '/',
      expected_status: '200-399',
      interval_sec: 180,
      fail_threshold: 3,
      retry_delay_sec: 12,
      max_probe_ips: 3,
      is_public: true,
      auto_delete_removed: true,
      monitors: [],
    };
    const monByRecId = new Map();
    (sub.monitors || []).forEach(m => { if (m.dns_record_id) monByRecId.set(m.dns_record_id, m); });

    openModal(
      `${existingSub ? '编辑' : '启用'}整子解析自动监控 · ${fqdn}`,
      `
        <div class="stack-form">
          <div style="font-size:12.5px;color:var(--ink-2)">开启后，在 DNS 站增删改 <strong>${esc(fqdn)}</strong> 的任何线路/记录值时，NewMonitor 将自动同步并保持监控；前台隐藏 CDN 供应商，仅显示下方的前台命名。</div>
          <div class="grid-2">
            <label class="field"><span>前台展示分组名</span><input type="text" id="sub-group" value="${esc(sub.group_name || fqdn)}"></label>
            <label class="field"><span>前台自动命名规则</span>
              <select id="sub-naming">
                <option value="line_index" ${sub.naming_mode === 'line_index' ? 'selected' : ''}>智能线路编号 (如 联通线路-1、境外线路、默认线路-1 · 推荐防泄露 CDN)</option>
                <option value="host_line" ${sub.naming_mode === 'host_line' ? 'selected' : ''}>域名 + 线路编号</option>
                <option value="vendor_line" ${sub.naming_mode === 'vendor_line' ? 'selected' : ''}>线路 + CDN 厂商名</option>
              </select>
            </label>
            <label class="field"><span>协议</span>
              <select id="sub-scheme">
                <option value="https" ${sub.scheme !== 'http' ? 'selected' : ''}>HTTPS</option>
                <option value="http" ${sub.scheme === 'http' ? 'selected' : ''}>HTTP</option>
              </select>
            </label>
            <label class="field"><span>探测路径</span><input type="text" id="sub-path" value="${esc(sub.path || '/')}"></label>
            <label class="field"><span>检测间隔 (秒)</span>
              <select id="sub-int">
                <option value="60" ${sub.interval_sec === 60 ? 'selected' : ''}>每 1 分钟</option>
                <option value="120" ${sub.interval_sec === 120 ? 'selected' : ''}>每 2 分钟</option>
                <option value="180" ${sub.interval_sec === 180 ? 'selected' : ''}>每 3 分钟 (推荐)</option>
                <option value="300" ${sub.interval_sec === 300 ? 'selected' : ''}>每 5 分钟</option>
                <option value="600" ${sub.interval_sec === 600 ? 'selected' : ''}>每 10 分钟</option>
              </select>
            </label>
            <label class="field"><span>连续失败确认阈值</span>
              <select id="sub-fail">
                <option value="2" ${sub.fail_threshold === 2 ? 'selected' : ''}>连续 2 轮</option>
                <option value="3" ${sub.fail_threshold === 3 ? 'selected' : ''}>连续 3 轮 (推荐防抖)</option>
                <option value="4" ${sub.fail_threshold === 4 ? 'selected' : ''}>连续 4 轮</option>
              </select>
            </label>
          </div>
          <div class="toolbar-group">
            <label class="check-row"><input type="checkbox" id="sub-public" ${sub.is_public !== false ? 'checked' : ''}>在前台状态页公开</label>
            <label class="check-row"><input type="checkbox" id="sub-autodel" ${sub.auto_delete_removed !== false ? 'checked' : ''}>DNS 删除记录时自动移除监控</label>
          </div>
          <div>
            <div style="font-size:12px;font-weight:600;margin-bottom:6px;color:var(--ink-2)">当前线路与自定义前台名称（留空则按上方规则自动编号）</div>
            <div class="table-wrap">
              <table>
                <thead><tr><th>DNS 线路</th><th>CDN / 记录值 (仅后台可见)</th><th>自定义前台名称</th></tr></thead>
                <tbody>
                  ${hostRecs.map(r => {
                    const m = monByRecId.get(r.record_id);
                    const curName = m && m.public_name_locked ? m.public_name : '';
                    const ph = m && m.public_name ? m.public_name : '自动编号';
                    return `
                      <tr>
                        <td><span class="badge line">${esc(r.line_name || '默认')}</span></td>
                        <td class="mono" style="font-size:11.5px"><div>${esc(r.cdn_vendor || r.record_type)}</div><div class="cell-ellipsis" style="max-width:220px;color:var(--ink-3)" title="${esc(r.value)}">${esc(r.value)}</div></td>
                        <td><input type="text" class="sub-cname-input" data-recid="${esc(r.record_id)}" value="${esc(curName)}" placeholder="${esc(ph)}" style="width:100%"></td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `,
      `
        ${existingSub ? '<button type="button" class="btn btn-danger" id="sub-del" style="margin-right:auto">取消自动监控</button>' : ''}
        <button type="button" class="btn btn-outline" id="sub-cancel">关闭</button>
        <button type="button" class="btn btn-primary" id="sub-save">保存并同步线路</button>
      `
    );

    document.getElementById('sub-cancel').addEventListener('click', closeModal);
    const delBtn = document.getElementById('sub-del');
    if (delBtn) {
      delBtn.addEventListener('click', async () => {
        if (!confirm(`确认取消 ${fqdn} 的自动同步监控并删除其自动生成的监控项吗？`)) return;
        try {
          await api(`/subscriptions/${existingSub.id}?delete_monitors=true`, { method: 'DELETE' });
          closeModal();
          toast('已取消整子解析自动监控', 'ok');
          renderDNS();
        } catch (err) { toast(err.message, 'err'); }
      });
    }
    document.getElementById('sub-save').addEventListener('click', async () => {
      const customNames = {};
      document.querySelectorAll('.sub-cname-input').forEach(inp => {
        const val = inp.value.trim();
        if (val !== '') customNames[inp.dataset.recid] = val;
      });
      try {
        const res = await api('/subscriptions', {
          method: 'POST',
          body: {
            root_domain: rootDomain,
            fqdn,
            enabled: true,
            group_name: document.getElementById('sub-group').value.trim() || fqdn,
            naming_mode: document.getElementById('sub-naming').value,
            scheme: document.getElementById('sub-scheme').value,
            path: document.getElementById('sub-path').value.trim() || '/',
            interval_sec: Number(document.getElementById('sub-int').value),
            fail_threshold: Number(document.getElementById('sub-fail').value),
            is_public: document.getElementById('sub-public').checked,
            auto_delete_removed: document.getElementById('sub-autodel').checked,
            custom_names: customNames,
            sync_dns_first: true,
            probe_now: true,
          },
        });
        closeModal();
        toast(`已同步 ${(res.subscription?.monitors || []).length} 条线路并启动首轮探测`, 'ok');
        renderDNS();
      } catch (err) { toast(err.message, 'err'); }
    });
  }

  function openFailoverModal(m, existingPolicy) {
    const peers = (S.monitors || []).filter(x => x.id !== m.id && x.host === m.host);
    const isDefault = !m.dns_line_name || m.dns_line_name === '默认' || m.dns_line === 'default';
    let chain = existingPolicy && Array.isArray(existingPolicy.fallback_chain)
      ? existingPolicy.fallback_chain.map(x => ({ ...x }))
      : [];
    const p = existingPolicy || {
      enabled: true,
      failover_ttl: 60,
      auto_failback: true,
      failback_stable_checks: 3,
      min_hold_sec: 300,
      state: 'normal',
    };

    const renderChainRows = () => {
      const box = document.getElementById('fo-chain-list');
      if (!box) return;
      if (!chain.length) {
        box.innerHTML = '<div style="padding:14px;text-align:center;color:var(--ink-3);font-size:12px">尚未添加降级备选。请使用下方按钮按优先级添加 #1 → #2 → #3 降级链路。</div>';
        return;
      }
      box.innerHTML = chain.map((c, idx) => {
        let desc = '';
        if (c.type === 'pause_to_default') desc = '暂停当前非默认分线路解析，自动回退到本域名「默认」线路';
        else if (c.type === 'monitor') {
          const pm = (S.monitors || []).find(x => x.id === Number(c.monitor_id));
          desc = pm ? `切换至 ${pm.cdn_vendor || pm.name} (${pm.target_value})` : `监控项 #${c.monitor_id} (${c.vendor || c.target || ''})`;
        } else {
          desc = `自定义 ${c.record_type || 'CNAME'}: ${c.target} ${c.vendor ? '(' + c.vendor + ')' : ''}`;
        }
        return `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;border-bottom:1px solid var(--border)">
            <div style="min-width:0">
              <span class="badge info mono">#${idx + 1}</span>
              <span style="margin-left:6px;font-size:12.5px">${esc(desc)}</span>
            </div>
            <div style="display:flex;gap:4px;flex-shrink:0">
              <button type="button" class="btn btn-outline btn-xs fo-up" data-i="${idx}" ${idx === 0 ? 'disabled' : ''}>↑</button>
              <button type="button" class="btn btn-outline btn-xs fo-dn" data-i="${idx}" ${idx === chain.length - 1 ? 'disabled' : ''}>↓</button>
              <button type="button" class="btn btn-danger btn-xs fo-rm" data-i="${idx}">删</button>
            </div>
          </div>
        `;
      }).join('');
      box.querySelectorAll('.fo-up').forEach(b => b.addEventListener('click', () => {
        const i = Number(b.dataset.i);
        if (i > 0) { [chain[i - 1], chain[i]] = [chain[i], chain[i - 1]]; renderChainRows(); }
      }));
      box.querySelectorAll('.fo-dn').forEach(b => b.addEventListener('click', () => {
        const i = Number(b.dataset.i);
        if (i < chain.length - 1) { [chain[i + 1], chain[i]] = [chain[i], chain[i + 1]]; renderChainRows(); }
      }));
      box.querySelectorAll('.fo-rm').forEach(b => b.addEventListener('click', () => {
        chain.splice(Number(b.dataset.i), 1);
        renderChainRows();
      }));
    };

    openModal(
      `CDN 多级容灾切换 · ${m.host} (${m.dns_line_name || '默认'})`,
      `
        <div class="stack-form">
          <div class="iprc-shield" style="justify-content:space-between">
            <span>主线路：<strong>${esc(m.cdn_vendor || m.resolve_mode)}</strong> <span class="mono" style="color:var(--ink-3)">${esc(m.target_value)}</span></span>
            <span class="badge ${p.state === 'failed_over' ? 'warn' : (p.state === 'exhausted' ? 'down' : 'up')}">
              ${p.state === 'failed_over' ? `已切换至 ${esc(p.active_vendor || p.active_value)}` : (p.state === 'exhausted' ? '备选耗尽' : '正常运行')}
            </span>
          </div>
          <div class="grid-3">
            <label class="field"><span>容灾切换 TTL (秒)</span><input type="number" id="fo-ttl" value="${p.failover_ttl || 60}" min="30" max="3600"></label>
            <label class="field"><span>切回需原主连续正常</span><input type="number" id="fo-backchk" value="${p.failback_stable_checks || 3}" min="1" max="20"></label>
            <label class="field"><span>最短保持防震荡(秒)</span><input type="number" id="fo-hold" value="${p.min_hold_sec ?? 300}" min="0" max="86400"></label>
          </div>
          <div class="toolbar-group">
            <label class="check-row"><input type="checkbox" id="fo-en" ${p.enabled !== false ? 'checked' : ''}>启用自动容灾切换</label>
            <label class="check-row"><input type="checkbox" id="fo-autoback" ${p.auto_failback !== false ? 'checked' : ''}>原主线路恢复后自动切回</label>
          </div>
          <div>
            <div style="font-size:12px;font-weight:600;margin-bottom:6px;color:var(--ink-2)">多级降级链路（按顺序预检健康，失败自动跳至下一级）</div>
            <div id="fo-chain-list" style="border:1px solid var(--border);border-radius:10px;overflow:hidden;margin-bottom:10px"></div>
            <div class="grid-2" style="gap:8px">
              <div style="display:flex;gap:6px">
                <select id="fo-peer-sel" style="flex:1">
                  <option value="">选择本域名其他监控线路…</option>
                  ${peers.map(x => `<option value="${x.id}">${esc(x.dns_line_name || '默认')} · ${esc(x.cdn_vendor || x.target_value)}</option>`).join('')}
                </select>
                <button type="button" class="btn btn-outline btn-xs" id="fo-add-peer">+ 加入</button>
              </div>
              <div style="display:flex;gap:6px">
                ${!isDefault ? '<button type="button" class="btn btn-outline btn-xs" id="fo-add-def">+ 暂停并回退默认线路</button>' : '<span style="font-size:11.5px;color:var(--ink-3);align-self:center">默认线路请指定备选 CDN 目标</span>'}
              </div>
            </div>
            <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap">
              <select id="fo-cust-type" style="width:92px"><option value="CNAME">CNAME</option><option value="A">A</option><option value="AAAA">AAAA</option></select>
              <input type="text" id="fo-cust-val" placeholder="自定义备选 CNAME 或 IP" style="flex:1;min-width:160px">
              <input type="text" id="fo-cust-ven" placeholder="供应商标签 (可选)" style="width:130px">
              <button type="button" class="btn btn-outline btn-xs" id="fo-add-cust">+ 自定义备选</button>
            </div>
          </div>
          <div id="fo-probe-out" class="code-pre" hidden></div>
        </div>
      `,
      `
        ${existingPolicy ? `
          <button type="button" class="btn btn-outline btn-sm" id="fo-probe-btn">探测整条链路</button>
          ${p.state === 'failed_over'
            ? '<button type="button" class="btn btn-success btn-sm" id="fo-restore-btn">一键切回原线路</button>'
            : '<button type="button" class="btn btn-warning btn-sm" id="fo-switch-btn">演练切换</button>'}
          <button type="button" class="btn btn-danger btn-sm" id="fo-del-btn">删策略</button>
        ` : ''}
        <button type="button" class="btn btn-outline" id="fo-cancel" style="margin-left:auto">取消</button>
        <button type="button" class="btn btn-primary" id="fo-save">保存容灾策略</button>
      `
    );

    renderChainRows();

    document.getElementById('fo-add-peer').addEventListener('click', () => {
      const id = Number(document.getElementById('fo-peer-sel').value);
      if (!id) return;
      const pm = peers.find(x => x.id === id);
      if (!pm) return;
      chain.push({ type: 'monitor', monitor_id: pm.id, vendor: pm.cdn_vendor, target: pm.target_value, label: `${pm.dns_line_name} · ${pm.cdn_vendor}` });
      renderChainRows();
    });
    const defBtn = document.getElementById('fo-add-def');
    if (defBtn) {
      defBtn.addEventListener('click', () => {
        if (chain.some(c => c.type === 'pause_to_default')) return toast('已添加过回退默认线路', 'err');
        chain.push({ type: 'pause_to_default', vendor: '默认线路', label: '暂停本分线路回退默认' });
        renderChainRows();
      });
    }
    document.getElementById('fo-add-cust').addEventListener('click', () => {
      const target = document.getElementById('fo-cust-val').value.trim();
      if (!target) return toast('请填写自定义备选 CNAME 或 IP', 'err');
      chain.push({
        type: 'custom_target',
        record_type: document.getElementById('fo-cust-type').value,
        target,
        vendor: document.getElementById('fo-cust-ven').value.trim() || target,
      });
      document.getElementById('fo-cust-val').value = '';
      document.getElementById('fo-cust-ven').value = '';
      renderChainRows();
    });

    document.getElementById('fo-cancel').addEventListener('click', closeModal);
    document.getElementById('fo-save').addEventListener('click', async () => {
      try {
        await api('/failover/policies', {
          method: 'POST',
          body: {
            monitor_id: m.id,
            enabled: document.getElementById('fo-en').checked,
            failover_ttl: Number(document.getElementById('fo-ttl').value),
            auto_failback: document.getElementById('fo-autoback').checked,
            failback_stable_checks: Number(document.getElementById('fo-backchk').value),
            min_hold_sec: Number(document.getElementById('fo-hold').value),
            fallback_chain: chain,
          },
        });
        closeModal();
        toast('容灾切换策略已保存', 'ok');
        renderMonitors();
      } catch (err) { toast(err.message, 'err'); }
    });

    if (existingPolicy) {
      document.getElementById('fo-probe-btn').addEventListener('click', async () => {
        const out = document.getElementById('fo-probe-out');
        out.hidden = false;
        out.textContent = '正在实时探测原主线路与全部备选降级节点…';
        try {
          const res = await api(`/failover/policies/${existingPolicy.id}/probe-chain`, { method: 'POST', body: {} });
          const lines = [`[原主] ${res.primary.ok ? '✅ 正常' : '❌ 异常'} ${res.primary.vendor} (${res.primary.target}) · ${res.primary.latency_ms}ms ${res.primary.error || ''}`];
          (res.chain || []).forEach((c, i) => {
            lines.push(`[备选 #${i + 1}] ${c.ok ? '✅ 可切换' : '❌ 不可用'} ${c.vendor} (${c.target || ''}) · ${c.latency_ms}ms ${c.error || ''}`);
          });
          out.textContent = lines.join('\n');
        } catch (err) { out.textContent = '探测失败: ' + err.message; }
      });
      const swBtn = document.getElementById('fo-switch-btn');
      if (swBtn) swBtn.addEventListener('click', async () => {
        if (!confirm('确认立即执行容灾演练切换？将会修改 DNS 站该条记录到首个健康的备选线路！')) return;
        try {
          const res = await api(`/failover/policies/${existingPolicy.id}/switch`, { method: 'POST', body: {} });
          closeModal();
          toast(`已切换至 ${res.policy.active_vendor || res.policy.active_value}`, 'ok');
          renderMonitors();
        } catch (err) { toast(err.message, 'err'); }
      });
      const rsBtn = document.getElementById('fo-restore-btn');
      if (rsBtn) rsBtn.addEventListener('click', async () => {
        if (!confirm('确认立即切回原主线路？')) return;
        try {
          await api(`/failover/policies/${existingPolicy.id}/restore`, { method: 'POST', body: {} });
          closeModal();
          toast('已切回原主线路', 'ok');
          renderMonitors();
        } catch (err) { toast(err.message, 'err'); }
      });
      document.getElementById('fo-del-btn').addEventListener('click', async () => {
        if (!confirm('确认删除该容灾策略？')) return;
        try {
          const restore = p.state === 'failed_over' && confirm('当前处于容灾切换状态，删除前是否先自动切回原主线路？');
          await api(`/failover/policies/${existingPolicy.id}?restore_first=${restore}`, { method: 'DELETE' });
          closeModal();
          toast('容灾策略已删除', 'ok');
          renderMonitors();
        } catch (err) { toast(err.message, 'err'); }
      });
    }
  }

  boot();
})();
