(() => {
  'use strict';
  const tag = document.currentScript, cfg = tag?.dataset;
  if (!cfg?.site || !window.crypto?.getRandomValues || !window.fetch) return;
  const site = cfg.site, dest = new URL(tag.src).hostname==='newcdnjs.wawacm.com'?'https://analytics.wawacm.com/collect':new URL('/collect', tag.src).href;
  const global = window.WanStats ||= Object.create(null);
  if (Object.hasOwn(global,site) || !/^[a-z0-9][a-z0-9_-]{2,47}$/.test(site)) return;
  const split = (v='') => v.split(',').filter(Boolean);
  const routes = split(cfg.routes ?? '/,/docs,/pricing,/blog,/about,/products,/checkout,/help,/success,/download,/contact');
  const hashRouter=cfg.router==='hash',auto=cfg.auto!=='false';
  const blocked = split(cfg.exclude ?? '/admin,/account,/auth,/reset,/private,/login,/api');
  const allowed = split(cfg.events), labels = split(cfg.utm);
  const props = Object.create(null);
  for (const pair of split(cfg.props)) {
    const [k,...values] = pair.split(':');
    if (k && !/pass|key|token|mail|user|name|phone|auth/i.test(k)) props[k] = values;
  }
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
  function route() {
    const normalized=p=>decodeURIComponent(p).replace(/\/+/g,'/').replace(/\/$/,'')||'/';
    const exclude=p=>blocked.some(x=>x==='/'||p===x||p.startsWith(x+'/'));
    try {
      const base=normalized(location.pathname);
      if(exclude(base))return null;
      if(!hashRouter)return base;
      const match=/^#!?(\/[^?#]*)/.exec(location.hash);
      if(!match)return location.hash?null:base;
      const path=normalized(match[1]);
      return exclude(path)?null:path;
    }catch{return null;}
  }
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
    const path=routes.includes(current)?current:'/:other';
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
    for (const k of Object.keys(props)) if (props[k].includes(values?.[k])) e.props[k]=values[k];
    pending.push(e);if (pending.length>=12) flush();else timer ||= setTimeout(flush,350);
    return true;
  }
  function view() {
    if (!can()) return;
    const current=route();
    if (last===current) return;
    last=current;
    clearInterval(pulse);
    if (emit('pageview')) pulse=setInterval(()=>{if (!document.hidden) emit('pulse');},60000);
  }
  global[site]={
    event:(name,p)=>allowed.includes(name) && emit(name,p),
    page:view,flush,stats:()=>({failed,queued:pending.length}),
    consent:value=>{
      ok=value===true;
      if (ok) {if(auto)view();}
      else {generation++;clearInterval(pulse);clearTimeout(timer);timer=0;last=state=null;pending.length=0;try{sessionStorage.removeItem(key);}catch{}}
    }
  };
  if (cfg.spa!=='false') {
    for (const k of ['pushState','replaceState']) {
      const old=history[k];
      try {history[k]=function(...args){const result=old.apply(this,args);view();return result;};} catch {}
    }
    addEventListener('popstate',view);
    if(hashRouter)addEventListener('hashchange',view);
  }
  addEventListener('pagehide',flush);
  document.addEventListener('visibilitychange',()=>{if (document.hidden) flush();});
  if (auto) view();
})();
