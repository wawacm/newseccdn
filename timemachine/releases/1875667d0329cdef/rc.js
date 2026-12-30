/* Browser SDK: only short-lived session URLs, never an RC API key. */
(function(global){
 'use strict';
 var ORIGIN='https://iprc.wawacm.com';
  // The dialog is a separate browsing context. Lock the caller as well as the
  // iframe so iOS cannot hand a drag back to a page already scrolled partway.
  function lockPage() {
    const html=document.documentElement, body=document.body;
    if (!html || !body) return function(){};
    const key=Symbol.for('iprc.scrollLock');
    if (html[key]) { html[key].count++; return html[key].release; }
    const x=global.scrollX, y=global.scrollY, undo=[];
    function set(node,name,value) {
      const s=node.style, old=s.getPropertyValue(name), priority=s.getPropertyPriority(name);
      s.setProperty(name,value,'important');
      undo.push(()=>old?s.setProperty(name,old,priority):s.removeProperty(name));
    }
    const stop=e=>{ if(e.cancelable && !e.ctrlKey) e.preventDefault(); };
    for (const node of [html,body]) {
      set(node,'overflow-x','hidden');set(node,'overflow-y','hidden');
      set(node,'overscroll-behavior-x','none');set(node,'overscroll-behavior-y','none');
    }
    if (global.navigator.maxTouchPoints>0 || 'ontouchstart' in global) {
      set(body,'position','fixed');set(body,'top',-y+'px');set(body,'left',-x+'px');
      set(body,'width','100%');
    }
    for (const name of ['touchmove','wheel']) {
      global.addEventListener(name,stop,{capture:true,passive:false});
    }
    const lock=html[key]={count:1,release(){
      if (--lock.count) return;
      delete html[key];
      for (const name of ['touchmove','wheel']) global.removeEventListener(name,stop,true);
      while(undo.length)undo.pop()();
      if (global.scrollX!==x || global.scrollY!==y) {
        set(html,'scroll-behavior','auto');
        global.scrollTo(x,y);
        undo.pop()();
      }
    }};
    return lock.release;
  }
 global.RCVerification={open:function(options){
  return new Promise(function(resolve,reject){
   var u;
   try{u=new URL(options.url);if(u.origin!==ORIGIN||u.pathname!=='/verify')throw Error('验证地址不正确');}catch(e){reject(e);return;}
   var params=new URLSearchParams(u.hash.slice(1)),id=params.get('id');
   if(!id||!params.get('ticket')){reject(Error('缺少短期验证凭据'));return;}
   var root=document.createElement('div');root.setAttribute('role','dialog');root.setAttribute('aria-label','安全验证');
   root.style.cssText='position:fixed;left:0;right:0;top:0;bottom:0;z-index:2147483000;background:transparent;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:12px';
   var panel=document.createElement('div');panel.style.cssText='width:100%;max-width:520px;height:90vh;max-height:650px;background:transparent;border-radius:20px;overflow:hidden;display:flex;flex-direction:column';
   var tools=document.createElement('div');tools.style.cssText='padding:10px;display:flex;justify-content:space-between;gap:12px';
   var fallback=document.createElement('a');fallback.style.cssText='background:white;border-radius:10px;padding:6px 10px';fallback.href=options.url;fallback.target='_blank';fallback.rel='noopener';fallback.textContent='无法显示？在新页面验证';
   var close=document.createElement('button');close.type='button';close.textContent='关闭';
   var frame=document.createElement('iframe');frame.title='RC 安全验证';frame.style.cssText='border:0;width:100%;flex:1;min-height:0;background:transparent';frame.referrerPolicy='no-referrer';
   tools.appendChild(fallback);tools.appendChild(close);panel.appendChild(tools);panel.appendChild(frame);root.appendChild(panel);document.body.appendChild(root);
   var unlock=lockPage();
   function leave(){finish(Error('验证已取消，请重试。'));}
   global.addEventListener('pagehide',leave);
   var timer=setTimeout(function(){finish(Error('验证超时，请重试'));},(options.timeout||360)*1000),poll=null,polling=false,done=false;
   function finish(error,value){if(done)return;done=true;clearTimeout(timer);clearInterval(poll);global.removeEventListener('message',message);global.removeEventListener('pagehide',leave);root.remove();unlock();if(error)reject(error);else resolve(value);}
   function message(event){
    if(event.origin!==ORIGIN||event.source!==frame.contentWindow||(!event.data||event.data.type!=='rc-verification')||event.data.session_id!==id)return;
    finish(null,event.data); // The business backend must still consume this result.
   }
   close.onclick=function(){finish(Object.assign(Error('验证已取消'),{code:'cancelled'}));};
   global.addEventListener('message',message);frame.src=options.url;
   // Optional own-backend poll supports the top-level fallback even with noopener.
   if(typeof options.check==='function')poll=setInterval(function(){
    if(polling||done)return;polling=true;
    return Promise.resolve().then(function(){return options.check(id);}).then(function(r){
     if(r&&r.verified)finish(null,{type:'rc-verification',session_id:id,server_verified:true,data:r});
    }).catch(function(e){if(e&&e.terminal)finish(e);}).then(function(){polling=false;});
   },2500);
  });
 }};
})(window);

/* Opt-in v2 preloading. Existing open() callers retain their original behavior. */
(function(global){
 'use strict';
 global.RCVerification.preload=function(options){
  var handle={},ready,latest=null,running=false,used=false;
  if(typeof options.create!=='function'||typeof options.commit!=='function')throw Error('预检需配置自己的 create 和 commit 后端');
  function renew(){used=false;latest=null;ready=Promise.resolve().then(function(){return options.create();}).then(function(c){if(!c||!c.url||!c.session_id)throw Error('预检返回异常');latest=c;return c;});handle.ready=ready;ready.catch(function(){});return ready;}
  handle.open=function(){
   if(running)return Promise.reject(Error('验证正在进行'));running=true;
   var p=(used?renew():ready).catch(function(){return renew();}).then(function(c){
    if(c.expires_at&&c.expires_at*1000<Date.now()+10000)return renew();return c;
   }).then(function(c){
    used=true;
    return Promise.resolve(options.commit(c)).then(function(r){
     if(!r||r.recorded!==true)throw Error('实际提交尚未登记');
     return global.RCVerification.open({url:c.url,check:options.check,timeout:options.timeout});
    });
   });
   return p.then(function(r){running=false;return r;},function(e){running=false;throw e;});
  };
  handle.refresh=function(){if(running)return Promise.reject(Error('验证正在进行'));return renew();};
  renew();return handle;
 };
 var script=document.currentScript;
 var createUrl=script&&script.getAttribute('data-rc-preload'),commitUrl=script&&script.getAttribute('data-rc-commit');
 if(!createUrl||!commitUrl)return;
 function ownPost(url,data){
  if(new URL(url,global.location.href).origin!==global.location.origin)return Promise.reject(Error('预检和提交须指向自己的同源后端'));
  var headers={'Content-Type':'application/json'},meta=document.querySelector('meta[name="csrf-token"]');
  if(meta)headers['X-CSRF-Token']=meta.getAttribute('content');
  return fetch(url,{method:'POST',credentials:'same-origin',cache:'no-store',headers:headers,body:JSON.stringify(data)}).then(function(r){return r.json().then(function(b){if(!r.ok)throw Error(b.error||'请求失败');return b;});});
 }
 function start(){
  var timezone='UTC';try{timezone=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';}catch(e){}
  global.RCVerification.prepared=global.RCVerification.preload({
   create:function(){return ownPost(createUrl,{timezone:timezone});},
   commit:function(c){return ownPost(commitUrl,{session_id:c.session_id});}
  });
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})(window);
