/* Memo-compatible AURA login flow; the backend independently enforces every verdict. */
(() => {
  'use strict';
  if(window.RC_BOOT?.mode!=='login')return;
  window.RcCaptcha?.language?.();
  const byId=id=>document.getElementById(id);
  const ui={overlay:byId('auraOverlay'),close:byId('auraClose'),scan:byId('scanState'),text:byId('scanText'),stage:byId('auraStage'),status:byId('auraStatusText'),dot:byId('auraStatusDot')};
  const state={id:0,challenge:0,pending:null,resolve:null,submitting:false,geetest:null,hcaptcha:null,requests:new Set(),closeTimer:null,readyTimer:null};
  const config=window.RC_BOOT.captcha||{},sdkPromises=new Map();
  const escape=text=>String(text??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const active=id=>id===state.id&&ui.overlay.classList.contains('active');
  const current=(id,generation)=>active(id)&&generation===state.challenge;
  function resetCaptcha(){
    state.native?.destroy();state.native=null;
    state.challenge++;clearTimeout(state.readyTimer);state.readyTimer=null;
    try{state.geetest?.destroy?.();}catch{}
    try{if(state.hcaptcha!==null)window.hcaptcha?.remove?.(state.hcaptcha);}catch{}
    state.geetest=null;state.hcaptcha=null;
  }
  function finish(value){
    if(!state.pending)return;
    state.id++;resetCaptcha();state.requests.forEach(c=>c.abort());state.requests.clear();
    state.submitting=false;ui.close.disabled=false;
    ui.overlay.classList.remove('active');ui.overlay.classList.add('closing');
    document.querySelector('.auth-layout')?.removeAttribute('inert');
    state.closeTimer=setTimeout(()=>{
      ui.overlay.hidden=true;ui.overlay.setAttribute('aria-hidden','true');ui.overlay.classList.remove('closing');ui.stage.innerHTML='';
      if(state.focus?.isConnected)state.focus.focus();
    },320);
    const resolve=state.resolve;state.resolve=null;state.pending=null;state.data=null;resolve(value);
  }
  function stage(html){ui.scan.classList.add('hidden');ui.stage.innerHTML=html;ui.stage.classList.add('visible');}
  function loading(text){stage(`<div class="aura-submit-state"><div class="aura-submit-spinner" aria-hidden="true"></div><div class="title">请求处理中</div><div class="aura-desc">${escape(text)}</div></div>`);}
  function error(text,id){
    stage(`<div class="aura-error-state"><div class="title">验证未完成</div><div class="aura-desc">${escape(text)}</div><button type="button" class="aura-retry">重新验证</button></div>`);
    ui.stage.querySelector('.aura-retry').addEventListener('click',()=>{if(active(id))check(id);});
  }
  function pass(text){ui.dot.classList.add('secure');stage(`<div class="aura-pass-state"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m7 12 3 3 7-7"/></svg><div class="title">验证通过</div><div class="aura-desc">${escape(text)}</div></div>`);}
  async function post(url,data){
    const controller=new AbortController();state.requests.add(controller);
    const timer=setTimeout(()=>controller.abort(),18000);
    try{
      const response=await fetch(url,{method:'POST',credentials:'same-origin',cache:'no-store',signal:controller.signal,headers:{'Content-Type':'application/json','X-CSRF-Token':state.csrf,'Accept':'application/json'},body:JSON.stringify(data)});
      let body;try{body=await response.json();}catch{throw Error('服务返回异常，请稍后重试。');}
      if(!body||typeof body!=='object'||Array.isArray(body))throw Error('服务返回异常，请稍后重试。');
      if(!response.ok){const e=Error(body.error||'验证请求失败。');e.status=response.status;e.details=body.details||{};throw e;}
      return body;
    }finally{clearTimeout(timer);state.requests.delete(controller);}
  }
  function script(kind){
    const ready=()=>kind==='geetest'?typeof window.initGeetest4==='function':typeof window.hcaptcha?.render==='function';
    if(sdkPromises.has(kind))return sdkPromises.get(kind);
    if(ready())return Promise.resolve();
    const promise=new Promise((resolve,reject)=>{
      const el=document.createElement('script');el.async=true;el.defer=true;el.dataset.rcCaptcha=kind;
      el.src=kind==='geetest'?'https://static.geetest.com/v4/gt4.js':'https://js.hcaptcha.com/1/api.js?onload=rcHcaptchaReady&render=explicit';
      const timer=setTimeout(()=>failed(),12000);
      const failed=()=>{clearTimeout(timer);el.remove();reject(Error('验证码加载失败，请检查网络后重试。'));};
      const loaded=()=>{clearTimeout(timer);if(ready())resolve();else failed();};
      if(kind==='hcaptcha')window.rcHcaptchaReady=loaded;
      el.onload=()=>{if(kind==='geetest')loaded();};el.onerror=failed;
      document.head.appendChild(el);
    });
    sdkPromises.set(kind,promise);promise.catch(()=>sdkPromises.delete(kind));return promise;
  }
  async function submit(id,captcha){
    if(!active(id)||state.submitting)return;
    state.submitting=true;ui.close.disabled=true;loading('正在校验并登录控制台…');
    let next=null;
    try{
      const result=await post('/admin/api/login',{...state.data,...captcha});
      if(!active(id))return;
      if(result.ok!==true)throw Error('登录未完成，请重试。');
      pass('登录成功，正在进入控制台');if(active(id))finish(result);
    }catch(e){
      if(active(id)){
        if(e.details?.captcha_required===true){Object.assign(config,e.details);next=[0,1,2].includes(e.details.score)?e.details.score:2;}
        else error(e.name==='AbortError'?'请求超时，请稍后重试。':e.message,id);
      }
    }finally{state.submitting=false;ui.close.disabled=false;}
    if(next!==null&&active(id))await challenge(id,next);
  }
  async function hcaptcha(id){
    if(!active(id))return;resetCaptcha();const generation=state.challenge;loading('正在加载 hCaptcha 验证…');
    try{
      await script('hcaptcha');if(!current(id,generation))return;
      if(!config.hcaptcha_site_key)throw Error('验证码尚未配置，请联系站点管理员。');
      stage('<div id="aura-hcaptcha-container" class="aura-hcaptcha-slot"></div>');
      state.hcaptcha=window.hcaptcha.render('aura-hcaptcha-container',{sitekey:config.hcaptcha_site_key,theme:'light',size:ui.stage.clientWidth<304?'compact':'normal',
        callback:token=>{if(current(id,generation)&&typeof token==='string'&&token)submit(id,{captcha_type:'hcaptcha',hcaptcha_token:token});},
        'error-callback':()=>{if(current(id,generation))error('hCaptcha 验证失败，请重试。',id);},
        'expired-callback':()=>{if(current(id,generation))error('验证码已过期，请重新验证。',id);}
      });
    }catch(e){if(current(id,generation))error(e.message,id);}
  }
  async function geetest(id){
    if(!active(id))return;resetCaptcha();const generation=state.challenge;loading('正在加载极验验证…');
    try{
      await script('geetest');if(!current(id,generation))return;
      if(!config.captcha_id)throw Error('极验未配置');
      stage('<div class="aura-loading">请完成极验验证</div>');
      state.readyTimer=setTimeout(()=>{if(current(id,generation))hcaptcha(id);},12000);
      window.initGeetest4({captchaId:config.captcha_id,product:'bind',language:'zho'},object=>{
        if(!current(id,generation)){try{object.destroy();}catch{}return;}
        state.geetest=object;
        object.onReady(()=>{if(current(id,generation)){clearTimeout(state.readyTimer);state.readyTimer=null;object.showCaptcha();}});
        object.onSuccess(()=>{if(current(id,generation)){const proof=object.getValidate();if(proof)submit(id,{captcha_type:'geetest',lot_number:proof.lot_number,captcha_output:proof.captcha_output,pass_token:proof.pass_token,gen_time:proof.gen_time});else error('验证结果为空，请重试。',id);}});
        object.onError(()=>{if(current(id,generation))hcaptcha(id);});
        object.onClose(()=>{if(current(id,generation)&&!state.submitting)error('验证已取消，可重新验证或关闭窗口。',id);});
      });
    }catch{if(current(id,generation))await hcaptcha(id);}
  }
  async function challenge(id,score){
    ui.status.textContent=`风险等级：${score}`;
    if(config.engine==='v3' && ((config.challenge_level??score)>0)){
      resetCaptcha();stage('');
      if(!window.RcCaptcha || !config.challenge){error('验证码资源未加载，请重试。',id);return;}
      const gen=state.challenge;
      state.native=window.RcCaptcha.mount(ui.stage,config.challenge,{
        status:text=>{ui.status.textContent=text;},
        pass:proof=>{if(current(id,gen))submit(id,{captcha_type:'rc',proof:proof.proof});},
        error:e=>{if(current(id,gen))error(e.message,id);}
      });
      return;
    }
    if(score===0){if(active(id))await submit(id,{captcha_type:'none'});}
    else if(score===1)await geetest(id);else await hcaptcha(id);
  }
  function collectClientSignals(){
    const signals={};
    try{
      signals.timezone_offset=new Date().getTimezoneOffset();
      if(typeof navigator!=='undefined'&&navigator){
        if(typeof navigator.webdriver==='boolean')signals.webdriver=navigator.webdriver;
        if(typeof navigator.platform==='string'&&navigator.platform)signals.platform=navigator.platform.slice(0,64);
        if(Array.isArray(navigator.languages))signals.languages_empty=navigator.languages.length===0;
        const ua=String(navigator.userAgent||'');
        const flags=[];
        for(const k of ['__playwright','__pw_manual','__puppeteer','_phantom','callPhantom','__nightmare','domAutomation','domAutomationController']){
          if(k in window)flags.push(k);
        }
        try{if(typeof document!=='undefined'&&Object.keys(document).some(k=>/^(\$cdc_|cdc_)/.test(k)))flags.push('cdc_webdriver');}catch{}
        if(typeof window.__playwright__binding__==='function')flags.push('playwright_binding');
        if(typeof window.Cypress?.automation==='function')flags.push('cypress_automation');
        if(flags.length)signals.automation_flags=flags.slice(0,8);
        signals.headless=/HeadlessChrome|PhantomJS/i.test(ua);
      }
    }catch{}
    return signals;
  }
  async function probeRTT(){
    if(typeof navigator==='undefined'||typeof performance==='undefined'||typeof performance.now!=='function')return {};
    const out={};
    try{
      if(typeof navigator.connection?.rtt==='number'&&navigator.connection.rtt>=0)out.conn_rtt_ms=Math.round(navigator.connection.rtt);
      const ping=async()=>{const t0=performance.now();const ctrl=new AbortController();const tm=setTimeout(()=>ctrl.abort(),2500);try{await fetch('/api/v1/verification/ping',{method:'HEAD',cache:'no-store',credentials:'omit',signal:ctrl.signal});return Math.round(performance.now()-t0);}catch{return null;}finally{clearTimeout(tm);}};
      const r1=await ping();const r2=await ping();
      const samples=[r1,r2].filter(x=>typeof x==='number'&&x>=0);
      if(samples.length){out.rtt_ms=Math.min(...samples);if(samples.length===2)out.rtt_jitter_ms=Math.abs(samples[1]-samples[0]);}
    }catch{}
    return out;
  }
  // Probe while the user fills out the form. Only the latency readings are
  // shared here. Every attempt still gets its own server-side login decision.
  let sampledAt=Date.now(),latency=probeRTT();
  async function enrichClientSignals(base){
    if(Date.now()-sampledAt>60000){sampledAt=Date.now();latency=probeRTT();}
    Object.assign(base,await latency);
  }
  async function check(id){
    resetCaptcha();ui.scan.classList.remove('hidden');ui.stage.classList.remove('visible');ui.stage.innerHTML='';ui.text.textContent='正在评估环境风险';ui.dot.className='status-dot';
    let result;
    try{
      if(typeof navigator!=='undefined'){await enrichClientSignals(state.data.client_signals);if(!active(id))return;}
      const hints=window.RcCaptcha?.signals()||{};
      Object.assign(state.data,hints);
      result=await post('/admin/api/login/risk',{timezone:state.data.timezone,client_signals:state.data.client_signals,...hints});
    }
    catch(e){if(!active(id))return;if(config.engine==='v3'||e.status===403||e.status===429){error(e.message,id);return;}result={score:2};}
    if(!active(id))return;Object.assign(config,result);
    if(result.blocked===true){ui.status.textContent='访问受限';stage('<div class="aura-error-state"><div class="title">访问受限</div><div class="aura-desc">当前 IP 已被禁止访问，请联系管理员。</div></div>');return;}
    await challenge(id,Number.isInteger(result.score)&&[0,1,2].includes(result.score)?result.score:2);
  }
  window.RCLoginRisk={run(data,csrf){
    if(state.pending)return state.pending;
    clearTimeout(state.closeTimer);resetCaptcha();state.id++;state.csrf=csrf;state.data={...data};
    try{state.data.timezone=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';}catch{state.data.timezone='UTC';}
    state.data.client_signals=collectClientSignals();
    state.focus=document.activeElement;document.querySelector('.auth-layout')?.setAttribute('inert','');
    ui.overlay.hidden=false;ui.overlay.setAttribute('aria-hidden','false');ui.overlay.classList.remove('closing');ui.overlay.classList.add('active');ui.close.focus();
    state.pending=new Promise(resolve=>{state.resolve=resolve;});check(state.id);return state.pending;
  }};
  ui.close.addEventListener('click',()=>{if(!state.submitting)finish(null);});
  ui.overlay.addEventListener('click',event=>{if(event.target===ui.overlay&&!state.submitting)finish(null);});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&state.pending&&!state.submitting){event.preventDefault();finish(null);}});
})();
