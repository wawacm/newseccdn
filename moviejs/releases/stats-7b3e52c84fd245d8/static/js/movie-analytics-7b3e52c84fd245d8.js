(() => {
  'use strict';
  const tag = document.currentScript, cfg = tag?.dataset;
  // Movie's public page types only. Never include a film ID, a search term, or the playing URL.
  if (location.origin !== 'https://movie.wxl.pw' || self !== top || cfg?.site !== 'movie' ||
      !window.crypto?.getRandomValues || !window.fetch || navigator.doNotTrack === '1' ||
      window.doNotTrack === '1' || navigator.globalPrivacyControl) return;
  const site = 'movie', dest = 'https://analytics.wawacm.com/collect';
  const pages = {"1":"/","2":"/map","7":"/label","10":"/vod","11":"/vodtype","12":"/vodshow","13":"/vodsearch","14":"/voddetail","15":"/vodplay","16":"/voddown","17":"/role","20":"/art","21":"/art","22":"/art","23":"/artsearch","24":"/artdetail","30":"/topic","33":"/topic","34":"/topic","80":"/actor","81":"/actor","82":"/actor","83":"/actor","84":"/actor","90":"/role","92":"/role","93":"/role","94":"/role","100":"/plot","103":"/plot","104":"/plot"};
  const page = Object.hasOwn(pages,cfg.page) ? pages[cfg.page] : null;
  if (!page || /^\/(?:index\.php\/)?(?:user|admin|gbook|login|auth|account|api|ajax|private|static|install|cmofwawa\.php)(?:[/.]|$)/i.test(location.pathname)) return;
  const global = window.WanStats ||= Object.create(null);
  if (Object.hasOwn(global,site) || !/^[a-z0-9][a-z0-9_-]{2,47}$/.test(site)) return;
  const allowed = ['detail_page','play_page'], labels = ["google","bing","newsletter","email","organic","social","cpc","wawacm","wechat","qq","weibo","telegram"];
  const key = 'wan:'+site, pending=[];
  const id = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2,'0')).join('');
  let ok = cfg.consent !== 'required', last, state, timer, pulse, active=0, retrying=0, failed=0, generation=0;
  const can = () => ok && cfg.admin !== 'true' && navigator.doNotTrack !== '1' && window.doNotTrack !== '1' && !navigator.globalPrivacyControl;
  function visit() {
    const now=Date.now();
    if (!state) try {state=JSON.parse(sessionStorage.getItem(key));} catch {}
    const valid=v=>typeof v==='string' && /^[a-f0-9]{32}$/.test(v);
    if (!state || !valid(state.v) || !Number.isSafeInteger(state.created) || now-state.created>=86400000 || now<state.created) state={created:now,v:id()};
    if (!valid(state.s) || !(state.created<=state.start && state.start<=state.t && state.t<=now) || now-state.t>=1800000 || now-state.start>=1800000) {state.s=id();state.start=now;}
    state.t=now;
    try {sessionStorage.setItem(key,JSON.stringify(state));} catch {}
    return {session:state.s, visitor:state.v};
  }
  function route() { return page; }
  function send(events,attempt=0,epoch=generation) {
    if (epoch!==generation || !can() || !events.length) return;
    if (active>=4) {failed+=events.length;return;}
    const controller = new AbortController(), stop=setTimeout(()=>controller.abort(),7000);
    active++;
    fetch(dest,{method:'POST',body:JSON.stringify({site,consent:cfg.consent==='required' && ok,events}),
      headers:{'Content-Type':'text/plain;charset=UTF-8'},signal:controller.signal,referrerPolicy:'no-referrer',
      keepalive:true,credentials:'omit',redirect:'error',cache:'no-store'})
      .then(r=>{if (r.status===429||r.status>=500) throw Error();if (!r.ok) failed+=events.length;})
      .catch(()=>{if (epoch!==generation) return;
        if (attempt<2 && can() && retrying<4) {retrying++;setTimeout(()=>{retrying--;send(events,attempt+1,epoch);},800*3**attempt+Math.random()*250);}
        else failed+=events.length;}).finally(()=>{clearTimeout(stop);active--;});
  }
  function flush() {
    clearTimeout(timer);timer=0;
    if (active>=4) {failed+=pending.length;pending.length=0;return;}
    send(pending.splice(0,16));
  }
  function emit(kind,values={}) {
    if (!can()) return false;
    const current=route();if (!current) return false;
    const path=current;
    const e={id:id(),...visit(),at:Math.floor(Date.now()/1000),kind,path,props:{},
      screen:innerWidth<480?'xs':innerWidth<768?'sm':innerWidth<1024?'md':innerWidth<1440?'lg':'xl'};
    if (kind==='pageview') {
      try {const h=new URL(document.referrer).hostname;
        if (h!==location.hostname && /^(?:[a-z0-9-]{1,32}\.){1,3}[a-z]{2,18}$/.test(h) && !/[0-9]{6}|[a-f0-9]{14}/.test(h)) {
          const parts=h.split('.');
          e.ref=parts.slice(/\.(?:co|com|org|net|gov)\.[a-z]{2}$/.test(h)?-3:-2).join('.');
        }} catch {}
      const query=new URLSearchParams(location.search);
      for (const k of ['source','medium','campaign']) {const v=query.get('utm_'+k);if (labels.includes(v)) e[k]=v;}
    }
    pending.push(e);if (pending.length>=12) flush();else timer ||= setTimeout(flush,350);
    return true;
  }
  function view() {
    if (!can()) return;
    const current=route();
    if (last===current) return;
    last=current;
    clearInterval(pulse);
    if (!emit('pageview')) return;
    if (current==='/voddetail') emit('detail_page');
    if (current==='/vodplay') emit('play_page');
    pulse=setInterval(()=>{if (!document.hidden) emit('pulse');},60000);
  }
  global[site]={
    event:(name,p)=>allowed.includes(name) && emit(name,p),
    page:view,flush,stats:()=>({failed,queued:pending.length}),
    consent:value=>{
      ok=value===true;
      if (ok) {view();}
      else {generation++;clearInterval(pulse);clearTimeout(timer);timer=0;last=state=null;pending.length=0;try{sessionStorage.removeItem(key);}catch{}}
    }
  };
  addEventListener('pagehide',flush);
  document.addEventListener('visibilitychange',()=>{if (document.hidden) flush();});
  view();
})();
