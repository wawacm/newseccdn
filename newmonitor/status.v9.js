(() => {
  'use strict';

  const REFRESH_SEC = 300;
  const RING_CIRC = 59.69;

  function pref(key,fallback) {
    try {return JSON.parse(localStorage.getItem(key))??fallback;} catch {return fallback;}
  }
  function setting(key,fallback) {
    try {return localStorage.getItem(key)||fallback;} catch {return fallback;}
  }
  function saveSetting(key,value) {
    try {localStorage.setItem(key,value);} catch {}
  }
  const state = {
    range: ['24h','7d','30d'].includes(setting('nm_range',''))?setting('nm_range'):'7d',
    viewMode: setting('nm_view','group'),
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
    const saved = setting('nm_theme','');
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    applyTheme(saved || (prefersDark ? 'dark' : 'light'));
  }

  function applyTheme(mode) {
    document.documentElement.setAttribute('data-theme', mode);
    saveSetting('nm_theme', mode);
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

  const CACHE_PREFIX='nm_ov_cache_v6_';
  const notice=document.getElementById('status-notice');
  function showNotice(text='') {
    notice.textContent=text;
    notice.hidden=!text;
  }
  function validOverview(d,range) {
    return d?.ok && d.range===range && d.site?.server_time && d.summary && Array.isArray(d.monitors);
  }
  async function readResponse(resp) {
    const error=Object.assign(new Error('暂时无法更新'),{status:resp.status});
    if(!resp.ok || !resp.headers.get('content-type')?.includes('application/json')) throw error;
    const body=await resp.text();
    if(!body.trim()) throw error;
    let data;
    try {data=JSON.parse(body);}catch{throw error;}
    if(!data?.ok) throw error;
    return data;
  }
  let initial;
  try {initial=JSON.parse(document.getElementById('initial-status')?.textContent||'null');}catch{}
  function cachedOverview(range) {
    return [initial,pref(CACHE_PREFIX+range,null),state.data]
      .filter(d=>validOverview(d,range) && Date.now()-d.site.server_time*1000<1800000)
      .sort((a,b)=>b.site.server_time-a.site.server_time)[0];
  }
  async function loadOverview(manual=false,attempt=0) {
    if(attempt===0) clearTimeout(state.retryTimer);
    const reqRange=state.range, seq=++state.loadSeq;
    if(attempt===0 && (!state.data || state.data.range!==reqRange)) {
      const cached=cachedOverview(reqRange);
      if(cached){
        state.data=cached;
        renderAll();
        showNotice(Date.now()-cached.site.server_time*1000>600000?'正在更新 · '+tsToShort(cached.site.server_time)+' 快照':'');
        if(!manual && Date.now()-cached.site.server_time*1000<240000) return;
      }else if(state.data) {
        state.data=null;
        entries.length=0;
        renderIndex();
        els.monitorsContainer.innerHTML='<div class="skeleton-card"></div>';
        showNotice('正在切换统计周期');
      }
    }
    if(manual) els.refreshBtn.classList.add('spinning');
    const ctrl=new AbortController(), timer=setTimeout(()=>ctrl.abort(),10000);
    try {
      const resp=await fetch('/api/public/overview?range='+encodeURIComponent(reqRange),{
        cache:manual?'no-cache':'default',signal:ctrl.signal
      });
      const data=await readResponse(resp);
      if(seq!==state.loadSeq) return;
      if(!validOverview(data,reqRange)) throw new Error();
      if(!state.data || data.site.server_time>=state.data.site.server_time){
        state.data=data;
        try {localStorage.setItem(CACHE_PREFIX+reqRange,JSON.stringify(data));}catch{}
        renderAll();
      }
      const stamp=state.data.site.server_time;
      showNotice(Date.now()-stamp*1000>600000?'上次更新 '+tsToShort(stamp):'');
      state.countdown=REFRESH_SEC;
      updateRefreshRing();
    }catch(e){
      if(seq!==state.loadSeq) return;
      if(attempt===0 && e.status!==429) {
        state.retryTimer=setTimeout(()=>loadOverview(manual,1),1800);
        return;
      }
      const message=e.status===429?'请求较多，请稍后刷新':'暂时无法更新';
      showNotice(state.data?message+' · '+tsToShort(state.data.site.server_time)+' 快照':message);
      if(!state.data){
        els.heroBanner.setAttribute('data-status','pending');
        els.heroIcon.innerHTML=svgStatus('pending',28,true);
        els.heroHeadline.textContent='等待更新';
        for(const k of [els.kpiUptime,els.kpiLatency,els.kpiOnline])k.textContent='—';
        els.monitorsContainer.innerHTML='<div class="stats-empty"><button data-reload>重新加载</button></div>';
      }
    }finally{
      clearTimeout(timer);
      if(seq===state.loadSeq) els.refreshBtn.classList.remove('spinning');
    }
  }


  function renderAll() {
    const d = state.data;
    if (!d) return;

    const title = d.site.title || '娃娃团队 节点可用性监控';
    els.siteTitle.textContent = title;
    document.title = title;
    els.probeOrigin.textContent = d.site.probe_origin || 'CN';

    els.footerClock.textContent = '节点更新 '+tsToShort(d.site.server_time);

    renderHero(d.summary);
    renderVendors(d.vendors || []);
    renderStatusFilter(d.summary);
    renderMonitors(d.monitors || []);
    renderIncidents(d.incidents || []);
    if(typeof state.activeDrawerId==='string')showCalls(state.activeDrawerId,els.drawerBody.querySelector('[aria-pressed="true"]')?.dataset.outcome);
  }

  const noticeDialog = document.getElementById('notice-dialog');
  const noticeButton = document.getElementById('notice-button');
  const noticeList = document.getElementById('notice-list');
  const phases = {info:'公告',investigating:'调查中',diagnosing:'排查中',repairing:'修复中',observing:'观察中',maintenance:'维护中',warning:'波动提醒',critical:'故障通知'};
  const endings = {expired:'已到期',recovered:'已恢复',resolved:'已恢复',ended:'已结束'};
  const tickIcon = '<svg aria-hidden="true" width="15" height="15" viewBox="0 0 16 16" fill="none"><path d="m2.8 8.4 3.1 3.1 7.3-7.2" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  let feed={active:[],history:[]}, noticeBusy=false, noticeNext=0, noticeExpiry=0;
  const reads=new Map(Object.entries(pref('nm_notice_reads',{})));
  const version=a=>[a.updated_at,a.steps?.length||0].join('.');
  const unread=a=>reads.get(String(a.id))!==version(a);
  const stage=a=>a.steps?.at(-1)?.phase || a.level || 'info';
  function noticeBadge(a) {
    const code=a.reason||stage(a);
    return `<span class="notice-stage" data-phase="${esc(code)}"><i aria-hidden="true"></i>${esc(endings[code]||phases[code]||'公告')}</span>`;
  }
  function markNotice(a) {
    reads.delete(String(a.id));
    reads.set(String(a.id),version(a));
    saveSetting('nm_notice_reads',JSON.stringify(Object.fromEntries([...reads].slice(-100))));
  }
  function noticeTime(sec) {
    return new Intl.DateTimeFormat('zh-CN',{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(sec*1000);
  }
  function renderAnnouncements() {
    const now=Date.now()/1000;
    const active=feed.active.filter(a=>!a.ends_at || a.ends_at>now);
    const pending=active.filter(unread);
    const a=pending[0];
    noticeButton.hidden=feed.active.length+feed.history.length===0;
    noticeButton.classList.toggle('has-news',!!a);
    noticeButton.title=a?`公告记录 · ${pending.length} 条未读`:'公告记录';
    noticeExpiry=Math.min(...active.map(x=>x.ends_at||Infinity))*1000;
    const key=a?`${a.id}.${version(a)}.${pending.length}`:'';
    if (els.announcements.dataset.key===key) return;
    els.announcements.dataset.key=key;
    els.announcements.hidden=!a;
    if (!a) {els.announcements.replaceChildren();return;}
    const latest=a.steps?.at(-1);
    const note=latest?.note || (a.steps?.length>1?'':a.content);
    els.announcements.innerHTML=`<article class="notice-strip">
      <button type="button" class="notice-view" data-notice="${a.id}">
        <span class="notice-meta">${noticeBadge(a)}<span>${esc(a.host||'全站')}</span>
          <time>${esc(noticeTime(a.updated_at))}</time>${pending.length>1?`<span>另有 ${pending.length-1} 条</span>`:''}</span>
        <span class="notice-summary"><strong>${esc(a.title)}</strong>${note?`<span>${esc(note)}</span>`:''}</span>
      </button>
      <button type="button" class="notice-read" data-read="${a.id}">${tickIcon}已读</button>
    </article>`;
  }
  function renderTimeline(selected) {
    const now=Date.now()/1000;
    const current=feed.active.filter(a=>!a.ends_at||a.ends_at>now);
    const expired=feed.active.filter(a=>a.ends_at&&a.ends_at<=now).map(a=>({...a,reason:'expired',closed_at:a.ends_at}));
    const old=[...expired,...feed.history];
    const group=(label,items)=>items.length?`<h3>${label}</h3>`+items.map(a=>{
      const steps=a.steps?.length?[...a.steps]:[{phase:a.level,at:a.created_at}];
      if(a.closed_at)steps.push({phase:a.reason,at:a.closed_at});
      const rows=steps.map((s,i)=>`<li><div><b>${esc(endings[s.phase]||phases[s.phase]||'公告')}</b><time>${esc(noticeTime(s.at))}</time></div>
        ${s.note || (!i&&a.content)?`<p>${esc(s.note||a.content)}</p>`:''}</li>`).join('');
      return `<details data-record="${a.id}" ${selected===a.id?'open':''}>
        <summary>${noticeBadge(a)}<strong>${esc(a.title)}</strong>${!a.reason&&unread(a)?'<span class="notice-new">未读</span>':''}${SVG.chevron}</summary>
        <p class="notice-scope">${esc(a.host||'全站')}${!a.closed_at&&a.ends_at?' · 展示至 '+esc(noticeTime(a.ends_at)):''}</p>
        <ol>${rows}</ol>
        ${!a.reason&&unread(a)?`<button type="button" class="notice-read" data-read="${a.id}">${tickIcon}已读</button>`:''}
      </details>`;
    }).join(''):'';
    noticeList.innerHTML=group('当前公告',current)+group('历史公告',old) || '<p class="stats-empty">暂无公告</p>';
  }
  function openNotices(id) {
    renderTimeline(id);
    noticeDialog.showModal();
    noticeList.scrollTop=0;
    if(id)noticeList.querySelector('details[open]')?.scrollIntoView({block:'nearest'});
  }
  function handleNoticeClick(e) {
    const target=e.target.closest('[data-read],[data-notice]');
    if(!target)return;
    if(target.dataset.notice) return openNotices(Number(target.dataset.notice));
    const a=feed.active.find(x=>String(x.id)===target.dataset.read);
    if(!a)return;
    markNotice(a);
    renderAnnouncements();
    if(noticeDialog.open) {
      const record=target.closest('details');
      record.querySelector('.notice-new')?.remove();
      record.querySelector('summary').focus({preventScroll:true});
      target.remove();
    }else noticeButton.focus({preventScroll:true});
  }
  els.announcements.addEventListener('click',handleNoticeClick);
  noticeList.addEventListener('click',handleNoticeClick);
  noticeButton.addEventListener('click',()=>openNotices());
  noticeDialog.addEventListener('click',e=>{if(e.target===noticeDialog)noticeDialog.close();});
  document.getElementById('notice-close').addEventListener('click',()=>noticeDialog.close());
  window.addEventListener('storage',e=>{
    if(e.key!=='nm_notice_reads')return;
    reads.clear();
    for(const [k,v] of Object.entries(pref('nm_notice_reads',{})))reads.set(k,v);
    renderAnnouncements();
    if(noticeDialog.open) renderTimeline(Number(noticeList.querySelector('details[open]')?.dataset.record));
  });

  async function refreshNotices(force=false) {
    if(document.hidden||noticeBusy||(!force&&Date.now()<noticeNext))return;
    noticeBusy=true;
    const ctrl=new AbortController(), timeout=setTimeout(()=>ctrl.abort(),7500);
    try{
      const next=await readResponse(await fetch('/api/public/announcements',{signal:ctrl.signal,credentials:'omit'}));
      if(!Array.isArray(next.active)||!Array.isArray(next.history))return;
      const changed=JSON.stringify(next)!==JSON.stringify(feed);
      feed=next;
      renderAnnouncements();
      if(changed && noticeDialog.open)renderTimeline(Number(noticeList.querySelector('details[open]')?.dataset.record));
    }catch{/* The monitoring dashboard remains available independently. */}
    finally{
      clearTimeout(timeout);noticeBusy=false;
      noticeNext=Date.now()+(feed.active.length?60000:180000);
    }
  }
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden){renderAnnouncements();refreshNotices();}
  });

  function renderHero(sum) {
    els.heroBanner.setAttribute('data-status', sum.status);
    els.brandGlyph.setAttribute('data-status', sum.status);
    els.footerLiveDot.setAttribute('data-status', sum.status);
    els.heroIcon.innerHTML = svgStatus(sum.status, 28, true);

    const headlineMap = {
      up: '所有节点正常',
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

  const serviceNames = {
    chat: '普通模型', media: '普通图片/视频模型', advanced: '高级图片/视频模型',
    search: '搜索可用率', cloud: '云浏览器/沙盒可用率'
  };
  const groupMarks = {
    ai: 'M12 2c.9 6.4 3.6 9.1 10 10-6.4.9-9.1 3.6-10 10C11.1 15.6 8.4 12.9 2 12 8.4 11.1 11.1 8.4 12 2ZM4 2v4M2 4h4',
    iprc: 'M12 2 3.5 5v6c0 5 3.5 8.7 8.5 11 5-2.3 8.5-6 8.5-11V5L12 2Zm-4 10 2.7 2.8L16.5 9',
    login: 'M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5M3 12h12m-5-5 5 5-5 5',
    appsec: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM17.5 14v7M14 17.5h7',
    security: 'M12 4a8 8 0 1 1 0 16 8 8 0 1 1 0-16ZM1 12h5m12 0h5M12 1v5m0 12v5M9 12h2l1-2 1 4 1-2h1',
    ip: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM3 12h18M12 3c-5 4-5 14 0 18 5-4 5-14 0-18Z',
    cheat: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5M10.5 7v4m0 3h.01',
    memo: 'M6 3h12a2 2 0 0 1 2 2v10l-6 6H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM14 21v-6h6M8 8h8M8 12h5',
    cdn: 'M3 4h18v6H3zM3 14h18v6H3zM6 7h1m-1 10h1'
  };
  const order = Object.keys(groupMarks);
  const groupType = host => ({newapi:'login',lineboot:'login',newcdnjs:'cdn'})[host.split('.')[0]] || host.split('.')[0];
  const pct = (n,total) => total ? (100*n/total).toFixed(2)+'%' : '—';
  const numbers = new Intl.NumberFormat('zh-CN');
  const savedFold=pref('nm_fold',[]);
  const collapsed=new Set(Array.isArray(savedFold)?savedFold:[]);
  // Built alongside the visible cards, including filtered and host views.
  const siteIndex = document.getElementById('site-index');
  const indexToggle = siteIndex.querySelector('.index-toggle');
  const indexList = document.getElementById('index-list');
  const entries = [];
  let currentEntry, navFrame, hoverOpened = false;
  function siteHealth(items) {
    const count = status => items.filter(m => m.current_status === status).length;
    if (count('down')) return ['down', count('down') === items.length ? '异常' : '部分异常'];
    if (count('degraded')) return ['degraded','波动'];
    if (count('maintenance')) return ['maintenance','维护中'];
    return count('up') === items.length ? ['up','正常'] : ['pending','待检测'];
  }

  function setIndexOpen(open, hover = false) {
    hoverOpened = open && hover;
    indexToggle.setAttribute('aria-expanded', String(open));
    indexList.inert = !open;
    siteIndex.classList.toggle('is-open', open);
    if (open) revealEntry(currentEntry);
  }

  function revealEntry(entry) {
    if (!entry) return;
    const top = entry.link.offsetTop;
    const bottom = top + entry.link.offsetHeight;
    if (top < indexList.scrollTop) indexList.scrollTop = top;
    else if (bottom > indexList.scrollTop + indexList.clientHeight) indexList.scrollTop = bottom - indexList.clientHeight;
  }

  function syncLocation() {
    navFrame = 0;
    if (siteIndex.hidden) return;
    let active = entries[0];
    const anchor = Math.max(114, innerHeight * .22);
    for (const entry of entries) {
      if (entry.card.getBoundingClientRect().top > anchor) break;
      active = entry;
    }
    if (scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 2) {
      active = entries.at(-1);
    }
    if (currentEntry === active) return;
    currentEntry?.link.removeAttribute('aria-current');
    active.link.setAttribute('aria-current', 'location');
    currentEntry = active;
    if (indexList.inert) revealEntry(active);
  }

  function queueLocation() {
    if (!navFrame) navFrame = requestAnimationFrame(syncLocation);
  }

  function renderIndex() {
    const focusedKey = indexList.contains(document.activeElement) ? document.activeElement.dataset.key : null;
    siteIndex.hidden = entries.length < 2;
    if (siteIndex.hidden) setIndexOpen(false);
    indexList.innerHTML = entries.map(({id,key,title,health:[level,label]}) =>
      `<button type="button" class="index-link" data-key="${esc(key)}" data-health="${level}" aria-controls="site-${id}">
        <span class="index-name">${esc(title)}</span><span class="index-health">${esc(label)}</span><i aria-hidden="true"></i>
      </button>`).join('');
    entries.forEach((entry,i) => {
      entry.card = document.getElementById('site-'+entry.id);
      entry.link = indexList.children[i];
      if (entry.key === focusedKey) entry.link.focus({preventScroll:true});
    });
    currentEntry = null;
    queueLocation();
  }

  siteIndex.addEventListener('pointerenter', e => {
    if (e.pointerType === 'mouse' && indexList.inert) setIndexOpen(true, true);
  });
  siteIndex.addEventListener('pointerleave', () => {
    if (hoverOpened && !indexList.contains(document.activeElement)) setIndexOpen(false);
  });
  indexToggle.addEventListener('click', e => {
    const open = indexList.inert || hoverOpened;
    setIndexOpen(open);
    if (open && e.detail === 0) (currentEntry?.link || indexList.firstElementChild)?.focus({preventScroll:true});
  });
  indexList.addEventListener('click', e => {
    const link = e.target.closest('.index-link');
    if (!link) return;
    const card = document.getElementById(link.getAttribute('aria-controls'));
    const header = card.querySelector('.group-header');
    if (header.getAttribute('aria-expanded') === 'false') header.click();
    setIndexOpen(false);
    header.focus({preventScroll:true});
    card.scrollIntoView({block:'start', behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  });
  document.addEventListener('pointerdown', e => {
    if (!indexList.inert && !siteIndex.contains(e.target)) setIndexOpen(false);
  });
  document.addEventListener('focusin', e => {
    if (!indexList.inert && !siteIndex.contains(e.target)) setIndexOpen(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || indexList.inert) return;
    if (siteIndex.contains(document.activeElement)) indexToggle.focus({preventScroll:true});
    setIndexOpen(false);
  });
  window.addEventListener('scroll', queueLocation, {passive:true});
  window.addEventListener('resize', queueLocation);
  new ResizeObserver(queueLocation).observe(els.monitorsContainer);

  function groupCard(key,title,kind,tally,body,health=['pending','暂无数据']) {
    const id = 'group-' + entries.length;
    entries.push({id,key,title,health});
    const folded = collapsed.has(key) && !state.search && state.statusFilter === 'all';
    return `<section class="group-card" id="site-${id}" data-kind="${esc(kind)}">
      <h2><button class="group-header" aria-expanded="${!folded}" aria-controls="${id}" data-group="${esc(key)}">
        <span class="group-mark" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="${Object.hasOwn(groupMarks,kind)?groupMarks[kind]:groupMarks.cdn}"/></svg></span>
        <span class="group-title">${esc(title)}</span>
        <span class="group-tally">${tally}</span>
        <span class="fold-arrow" aria-hidden="true">${SVG.chevron}</span>
      </button></h2>
      <div id="${id}"${folded?' hidden':''}>${body}</div>
    </section>`;
  }


  function aiCard(q) {
    if (state.vendorFilter || state.statusFilter !== 'all') return '';
    const title = state.viewMode==='group'?'娃娃AI':'ai.wawacm.com';
    const ai = state.data.metrics?.ai;
    const keys = Object.keys(serviceNames).filter(k=>('娃娃ai ai.wawacm.com '+serviceNames[k]).toLowerCase().includes(q));
    if (!keys.length) return '';
    if (!ai) return groupCard('ai',title,'ai','','<div class="stats-empty">调用统计暂不可用</div>');
    const sum = keys.reduce((n,k)=>n+ai[k].success+ai[k].failure,0);
    const header = `<div class="api-line api-columns"><span>真实调用</span><span>调用量</span><span>失败</span><span>可用率</span></div>`;
    const rows=keys.map(k=>{
      const x=ai[k], total=x.success+x.failure;
      return `<button type="button" data-service="${k}" class="api-line api-service" aria-label="${serviceNames[k]}，${total?'可用率 '+pct(x.success,total):'暂无样本'}，查看调用记录">
        <span class="api-name">${serviceNames[k]}</span>
        <span>${numbers.format(total)}</span>
        <span class="${x.failure?'failed-count':''}">${total?numbers.format(x.failure):'—'}</span>
        <span class="ratio-cell">
          <span class="ratio-track" aria-hidden="true">${total?`<i style="width:${100*x.success/total}%"></i>`:''}</span>
          ${total?pct(x.success,total):'暂无数据'}
        </span><span class="row-chevron" aria-hidden="true">${SVG.chevron}</span>
      </button>`;
    }).join('');
    const passed=keys.reduce((n,k)=>n+ai[k].success,0);
    const health=sum?[passed===0?'down':passed===sum?'up':'ratio',pct(passed,sum)]:undefined;
    return groupCard('ai',title,'ai',`<span title="统计更新于 ${tsToShort(state.data.metrics.at)}">${numbers.format(sum)} 次</span>`,header+rows,health);
  }

  function iprcPanel() {
    const d=state.data.metrics?.iprc;
    if(!d) return '<div class="stats-empty">验证统计暂不可用</div>';
    const total=d.success+d.failure;
    const period={ '24h':'今日', '7d':'近 7 天', '30d':'近 30 天' }[state.data.range];
    const latency=kind=>d[kind+'_ms']==null?'—':`${numbers.format(d[kind+'_ms'])}<small> ms</small>`;
    return `<div class="verification">
      <div class="verify-stat"><span>验证成功率</span><strong class="pass">${pct(d.success,total)}</strong></div>
      <div class="verify-stat"><span>验证失败率</span><strong class="${d.failure?'failed-count':''}">${pct(d.failure,total)}</strong></div>
      <div class="verify-stat"><span>冷请求 P95</span><strong>${latency('cold')}</strong></div>
      <div class="verify-stat"><span>热请求 P95</span><strong>${latency('hot')}</strong></div>
      <span class="sample-note">${period} · ${numbers.format(total)} 次验证</span>
      <span class="sample-note">最近 ${numbers.format(d.cold_samples+d.hot_samples)} 次请求</span>
    </div>`;
  }

  function renderMonitors(monitors) {
    const q=state.search.trim().toLowerCase();
    entries.length=0;
    const html=[aiCard(q)];
    const grouped=new Map();
    for(const m of monitors) {
      if(state.statusFilter!=='all' && m.current_status!==state.statusFilter) continue;
      if(state.vendorFilter && (m.cdn_vendor||'直连/其他')!==state.vendorFilter) continue;
      const hay=[m.name,m.host,m.dns_line_name,m.cdn_vendor,m.target_cname,m.group_name];
      if(m.host==='iprc.wawacm.com') hay.push('冷请求 热请求 P95 验证成功率 验证失败率');
      if(q && !hay.join(' ').toLowerCase().includes(q))continue;
      const key=state.viewMode==='host'?m.host:(m.group_name||'服务');
      if(!grouped.has(key)) grouped.set(key,[]);
      grouped.get(key).push(m);
    }
    const rank=entry=>order.indexOf(groupType(entry[1][0].host));
    for(const [title,items] of Array.from(grouped).sort((a,b)=>rank(a)-rank(b))) {
      const count=s=>items.filter(x=>x.current_status===s).length;
      const tallies=[];
      for(const st of ['down','degraded','up']) {
        const n=count(st);
        if (n||st==='up') tallies.push(`<span class="tally-item ${st}">${svgStatus(st,15)}${n}${st==='up'?'/'+items.length:''}</span>`);
      }
      const kind=groupType(items[0].host);
      const stats=items.some(x=>x.host==='iprc.wawacm.com') ? iprcPanel():'';
      html.push(groupCard(state.viewMode+':'+title,title,kind,tallies.join(''),stats+items.map(renderMonitorRow).join(''),siteHealth(items)));
    }
    const focused=els.monitorsContainer.contains(document.activeElement)?document.activeElement.dataset:null;
    els.monitorsContainer.innerHTML=html.join('')||`<div class="empty-state">${SVG.cloud}<span>无匹配结果</span></div>`;
    renderIndex();
    if(focused) for(const key of ['group','service','mid']) if(focused[key]) {
      els.monitorsContainer.querySelector(`[data-${key}="${CSS.escape(focused[key])}"]`)?.focus({preventScroll:true});
    }
  }


  function shouldShowLineTag(m) {
    if (!m.dns_line_name || m.dns_line_name==='中国地区' || m.group_name==='登录接口') return false;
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
      <button type="button" class="monitor-row" data-mid="${m.id}">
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
      </button>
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

  // Keep the recent, already-sanitized checks usable even during an edge timeout.
  let detailRequest, opener;
  const detailCache=new Map();
  function showDrawer(id) {
    detailRequest?.abort();
    state.activeDrawerId=id;
    if(!els.drawer.contains(document.activeElement)) opener=document.activeElement;
    els.drawer.inert=false;
    els.drawerBackdrop.hidden=false;
    els.drawer.setAttribute('aria-hidden','false');
    requestAnimationFrame(()=>{
      if (state.activeDrawerId!==id) return;
      els.drawerBackdrop.classList.add('open');
      els.drawer.classList.add('open');
      els.drawerClose.focus({preventScroll:true});
    });
    els.drawerBody.scrollTop=0;
  }
  function showCalls(key, filter='failure') {
    const x=state.data?.metrics?.ai?.[key];
    if(!x){closeDrawer();return;}
    const total=x.success+x.failure;
    els.drawerGlyph.innerHTML=SVG.pulse;
    els.drawerTitle.textContent=serviceNames[key];
    els.drawerSub.textContent='娃娃AI · '+rangeShort()+' · 更新于 '+tsToShort(state.data.metrics.at);
    const list=x[filter+'_at']||[];
    const ok=filter==='success';
    els.drawerBody.innerHTML=`
      <div class="drawer-kpis">
        <div class="drawer-kpi"><span class="drawer-kpi-head">可用率</span><strong>${pct(x.success,total)}</strong></div>
        <div class="drawer-kpi"><span class="drawer-kpi-head">成功</span><strong class="pass">${numbers.format(x.success)}</strong></div>
        <div class="drawer-kpi"><span class="drawer-kpi-head">失败</span><strong class="${x.failure?'failed-count':''}">${numbers.format(x.failure)}</strong></div>
      </div>
      <div class="log-filters" role="group" aria-label="调用结果">
        <button data-outcome="failure" aria-pressed="${!ok}">最近失败</button>
        <button data-outcome="success" aria-pressed="${ok}">最近成功</button>
      </div>
      <div class="checks-list">${list.map(t=>`<div class="check-row">
        <span class="check-left">${svgStatus(ok?'up':'down',15)}${tsToShort(t)}</span>
        <span class="${ok?'pass':'failed-count'}">${ok?'成功':'失败'}</span>
      </div>`).join('')||`<div class="stats-empty">${total?'本时段无'+(ok?'成功':'失败')+'记录':'本时段暂无真实调用'}</div>`}</div>`;
  }

  async function openDrawer(monitorId) {
    const m=state.data.monitors.find(v=>v.id===monitorId);
    if(!m) return;
    showDrawer(monitorId);
    const range=state.data.range, key=monitorId+':'+range;
    const cached=detailCache.get(key);
    if(cached && Date.now()-cached.ts<240000 && cached.data.monitor.last_checked_at===m.last_checked_at) {
      renderDrawer(cached.data);
      return;
    }
    renderDrawer({monitor:m,checks:m.recent||[]});
    const ctrl=detailRequest=new AbortController();
    const timer=setTimeout(()=>ctrl.abort(),8000);
    try {
      const resp=await fetch(`/api/public/monitors/${monitorId}?range=${encodeURIComponent(range)}`,{signal:ctrl.signal});
      const data=await readResponse(resp);
      if(detailRequest!==ctrl || state.activeDrawerId!==monitorId) return;
      if(data.range!==range || data.monitor?.id!==monitorId || !Array.isArray(data.checks)) throw new Error();
      if(data.monitor.last_checked_at<m.last_checked_at) return;
      if(detailCache.size>=100) detailCache.delete(detailCache.keys().next().value);
      detailCache.set(key,{ts:Date.now(),data});
      renderDrawer(data);
    } catch(e) {
      if(detailRequest!==ctrl || state.activeDrawerId!==monitorId) return;
      const message=e.status===429?'请求较多，暂用最近快照':'已显示最近快照';
      els.drawerBody.insertAdjacentHTML('afterbegin',`<div class="snapshot-note" role="status">${message} <button data-retry>重试</button></div>`);
    } finally {clearTimeout(timer);}
  }

  function closeDrawer() {
    detailRequest?.abort();
    detailRequest=null;
    state.activeDrawerId=null;
    els.drawerBackdrop.classList.remove('open');
    els.drawer.classList.remove('open');
    els.drawer.inert=true;
    els.drawer.setAttribute('aria-hidden','true');
    if(opener?.isConnected) opener.focus({preventScroll:true});
    setTimeout(()=>{if(!state.activeDrawerId) els.drawerBackdrop.hidden=true;},300);
  }


  function renderDrawer(data) {
    const m = data.monitor;
    const snap = m.latest_summary;
    const checks = data.checks || [];

    els.drawerGlyph.innerHTML = svgStatus(m.current_status, 22);
    els.drawerTitle.textContent = m.group_name && state.viewMode==='group' && m.group_name!=='登录接口'?m.group_name+' · '+m.name:m.name;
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
        if(state.activeDrawerId)closeDrawer();
        state.range = btn.dataset.range;
        saveSetting('nm_range', state.range);
        document.querySelectorAll('.seg-btn').forEach(b => {
          const isAct = b.dataset.range === state.range;
          b.classList.toggle('active', isAct);
          b.setAttribute('aria-selected', isAct ? 'true' : 'false');
        });
        loadOverview(false);
      });
    });

    document.querySelectorAll('.view-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.view === state.viewMode);
      btn.addEventListener('click', () => {
        state.viewMode = btn.dataset.view;
        saveSetting('nm_view', state.viewMode);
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
    els.monitorsContainer.addEventListener('click',e=>{
      if(e.target.closest('[data-reload]')) return loadOverview(true);
      const hd=e.target.closest('[data-group]');
      if(hd){
        const closing=hd.getAttribute('aria-expanded')==='true';
        hd.setAttribute('aria-expanded',String(!closing));
        document.getElementById(hd.getAttribute('aria-controls')).hidden=closing;
        if(closing)collapsed.add(hd.dataset.group);
        else collapsed.delete(hd.dataset.group);
        try{localStorage.setItem('nm_fold',JSON.stringify([...collapsed]));}catch{}
        return;
      }
      const service=e.target.closest('[data-service]');
      if(service){showDrawer(service.dataset.service);showCalls(service.dataset.service);return;}
      const row=e.target.closest('.monitor-row');
      if(row)openDrawer(Number(row.dataset.mid));
    });
    els.drawerBody.addEventListener('click',e=>{
      const outcome=e.target.closest('[data-outcome]');
      if(outcome){
        showCalls(state.activeDrawerId,outcome.dataset.outcome);
        els.drawerBody.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
      }
      if(e.target.closest('[data-retry]'))openDrawer(state.activeDrawerId);
    });
    els.drawer.addEventListener('keydown',e=>{
      if(e.key!=='Tab')return;
      const keys=els.drawer.querySelectorAll('button');
      const first=keys[0],last=keys[keys.length-1];
      if(e.shiftKey && document.activeElement===first){e.preventDefault();last.focus();}
      else if(!e.shiftKey && document.activeElement===last){e.preventDefault();first.focus();}
    });

    els.drawerClose.addEventListener('click', closeDrawer);
    els.drawerBackdrop.addEventListener('click', closeDrawer);
    document.addEventListener('keydown', e => {
      if (noticeDialog.open) return;
      if (e.key === 'Escape' && state.activeDrawerId) closeDrawer();
      if (e.key === '/' && document.activeElement !== els.searchInput && !state.activeDrawerId) {
        e.preventDefault();
        els.searchInput.focus();
      }
    });

    els.refreshBtn.addEventListener('click', () => {loadOverview(true);refreshNotices(true);});
    els.themeToggle.addEventListener('click', () => {
      const cur = document.documentElement.getAttribute('data-theme');
      applyTheme(cur === 'dark' ? 'light' : 'dark');
    });
  }

  function startTimers() {
    updateRefreshRing();
    setInterval(() => {
      if (document.hidden) return;
      if(Date.now()>=noticeExpiry) {
        renderAnnouncements();
        if(noticeDialog.open)renderTimeline();
      }
      if(Date.now()>=noticeNext)refreshNotices();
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
  refreshNotices();
})();
