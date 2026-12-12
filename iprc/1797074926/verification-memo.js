/* Memo AURA verification for APK business. Business requests are verified again by PHP. */
(() => {
  'use strict';
  if(window.RcRisk)return;
  const mount=document.createElement('div');mount.innerHTML="    <div class=\"aura-overlay\" id=\"auraOverlay\" hidden aria-hidden=\"true\" data-ui>\n        <div class=\"aura-modal\" role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"auraTitle\" tabindex=\"-1\">\n            <div class=\"aura-header\">\n                <div class=\"aura-brand\" id=\"auraTitle\">\n                    <div class=\"clear-risk-shield-icon-wrapper\" aria-hidden=\"true\"><div class=\"clear-risk-shield-pulse\"></div>\n                        <svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z\" /></svg>\n                    </div><span>娃娃云域安全_人机验证</span>\n                </div>\n                <button type=\"button\" class=\"aura-close\" id=\"auraClose\" aria-label=\"关闭验证窗口\"><svg width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\"><path d=\"m18 6-12 12M6 6l12 12\" /></svg></button>\n            </div>\n\n            <div class=\"aura-body\">\n                <div class=\"clear-risk-scan-state\" id=\"scanState\">\n                    <div class=\"clear-risk-scan-circle\"></div>\n                    <div class=\"clear-risk-scan-text\"><span id=\"scanText\" role=\"status\">正在评估环境风险</span><div class=\"clear-risk-scan-dots\" aria-hidden=\"true\"><span>.</span><span>.</span><span>.</span></div></div>\n                </div>\n                <div id=\"auraStage\" aria-live=\"polite\"></div>\n            </div>\n\n            <div class=\"aura-footer\">\n                <div class=\"clear-risk-security-status\"><span class=\"clear-risk-status-dot\" id=\"auraStatusDot\"></span><span id=\"auraStatusText\">娃娃云域安全_</span></div>\n                <a class=\"aura-help-link\" href=\"https://security.wawacm.com/ldtj.php\" target=\"_blank\" rel=\"noopener noreferrer\">无法使用验证码？</a>\n            </div>\n        </div>\n    </div>";
  document.body.appendChild(mount.firstElementChild);
  window.RcCaptcha?.language?.();
  const byId=id=>document.getElementById(id);
  const ui={overlay:byId('auraOverlay'),close:byId('auraClose'),scan:byId('scanState'),text:byId('scanText'),stage:byId('auraStage'),status:byId('auraStatusText'),dot:byId('auraStatusDot')};
  const state={id:0,generation:0,pending:null,checking:false,submitting:false,hcaptcha:null,geetest:null};
  const sdkPromises=new Map();
  const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const active=id=>id===state.id&&state.pending!==null;
  const current=(id,generation)=>active(id)&&generation===state.generation;
  function resetCaptcha(){
    state.native?.destroy();state.native=null;
    state.generation++;clearTimeout(state.readyTimer);
    try{state.geetest?.destroy?.();}catch{}
    try{if(state.hcaptcha!==null)window.hcaptcha?.remove?.(state.hcaptcha);}catch{}
    state.geetest=null;state.hcaptcha=null;
  }
  function show(){
    clearTimeout(state.closeTimer);ui.overlay.hidden=false;ui.overlay.setAttribute('aria-hidden','false');ui.overlay.classList.remove('closing');ui.overlay.classList.add('active');
    if(state.form&&!state.formWasInert)state.form.setAttribute('inert','');ui.close.focus();
  }
  function finish(value,error){
    if(!state.pending)return;state.id++;resetCaptcha();state.controller.abort();
    state.submitting=false;state.checking=false;ui.close.disabled=false;
    if(state.form&&!state.formWasInert)state.form.removeAttribute('inert');
    ui.overlay.classList.remove('active');ui.overlay.classList.add('closing');
    state.closeTimer=setTimeout(()=>{ui.overlay.hidden=true;ui.overlay.setAttribute('aria-hidden','true');ui.overlay.classList.remove('closing');ui.stage.innerHTML='';if(state.focus?.isConnected)state.focus.focus();},300);
    const {resolve,reject}=state;state.pending=null;state.options=null;state.form=null;state.context=null;
    if(error)reject(error);else resolve(value);
  }
  function stage(html){ui.scan.classList.add('hidden');ui.stage.innerHTML=html;ui.stage.classList.add('visible');}
  function loading(text){stage(`<div class="aura-submit-state"><div class="aura-submit-spinner" aria-hidden="true"></div><div class="title">请求处理中</div><div class="aura-desc">${escape(text)}</div></div>`);}
  function error(message,id,restart=false){
    show();
    const button=restart?'结束验证':'重新验证';
    stage(`<div class="aura-error-state"><div class="title">验证未完成</div><div class="aura-desc">${escape(message)}</div><button type="button" class="aura-retry">${button}</button></div>`);
    ui.stage.querySelector('.aura-retry').addEventListener('click',()=>{
      if(!active(id))return;
      if(restart)finish(null,Object.assign(Error(message),{code:'risk_restart'}));
      else check(id);
    });
  }
  const restartRequired=e=>['risk_restart','risk_device_proof'].includes(e.code);
  function script(kind){
    const ready=()=>kind==='geetest'?typeof window.initGeetest4==='function':typeof window.hcaptcha?.render==='function';
    if(ready())return Promise.resolve();if(sdkPromises.has(kind))return sdkPromises.get(kind);
    const promise=new Promise((resolve,reject)=>{
      const el=document.createElement('script');el.async=true;el.defer=true;el.dataset.rcCaptcha=kind;
      el.src=kind==='geetest'?'https://static.geetest.com/v4/gt4.js':'https://js.hcaptcha.com/1/api.js?onload=clearHcaptchaReady&render=explicit';
      const failed=()=>{clearTimeout(timer);el.remove();reject(Error('验证码加载失败，请检查网络后重试。'));};
      const timer=setTimeout(failed,12000),loaded=()=>{clearTimeout(timer);if(ready())resolve();else failed();};
      if(kind==='hcaptcha')window.clearHcaptchaReady=loaded;
      el.onload=()=>{if(kind==='geetest')loaded();};el.onerror=failed;document.head.appendChild(el);
    });
    sdkPromises.set(kind,promise);promise.catch(()=>sdkPromises.delete(kind));return promise;
  }
  async function submit(id,proof){
    if(!active(id)||state.submitting)return;state.submitting=true;ui.close.disabled=true;
    const visible=ui.overlay.classList.contains('active');if(visible)loading('正在校验并完成请求…');
    let next=null;
    try{
      const result=await state.options.submit({context:state.context,...proof},state.controller.signal);
      if(!active(id))return;
      if(visible){ui.dot.classList.add('secure');stage('<div class="aura-pass-state"><div class="title">验证通过</div><div class="aura-desc">请求已完成</div></div>');await sleep(220);}
      if(active(id))finish(result);
    }catch(e){
      if(!active(id))return;
      if(e.code==='risk_captcha'){
        const details=e.details||{};
        const previous=state.config.score;
        Object.assign(state.config,details);
        state.config.score=[0,1,2].includes(details.score)?details.score:previous;
        const level=details.challenge_level??details.score;
        next=[1,2,3].includes(level)?level:2;
      }
      else if(restartRequired(e))error(e.message,id,true);
      else if(['risk_context','risk_unavailable'].includes(e.code))error(e.message,id);
      else finish(null,e);
    }finally{state.submitting=false;ui.close.disabled=false;}
    if(next!==null&&active(id)){
      if(state.config.engine==='v3'){
        state.checking=false;
        if(!state.retried){state.retried=true;await check(id);}
        else error('风险状态已更新，请重新验证。',id);
      }else await challenge(id,state.config.score,next);
    }
  }
  async function hcaptcha(id){
    if(!active(id))return;show();resetCaptcha();const generation=state.generation;loading('正在加载 hCaptcha 验证…');
    try{
      await script('hcaptcha');if(!current(id,generation))return;
      if(!state.config.hcaptcha_site_key)throw Error('hCaptcha 尚未配置，请联系管理员。');
      stage('<div id="aura-hcaptcha-container" class="aura-hcaptcha-slot"></div>');
      state.hcaptcha=window.hcaptcha.render('aura-hcaptcha-container',{sitekey:state.config.hcaptcha_site_key,theme:'light',size:ui.stage.clientWidth<304?'compact':'normal',
        callback:token=>{if(current(id,generation)&&typeof token==='string'&&token)submit(id,{type:'hcaptcha',token});},
        'error-callback':()=>{if(current(id,generation))error('hCaptcha 验证失败，请重试。',id);},
        'expired-callback':()=>{if(current(id,generation))error('验证码已过期，请重新验证。',id);}
      });
    }catch(e){if(current(id,generation))error(e.message,id);}
  }
  async function geetest(id){
    if(!active(id))return;show();resetCaptcha();const generation=state.generation;loading('正在加载极验验证…');
    try{
      await script('geetest');if(!current(id,generation))return;
      if(!state.config.captcha_id)throw Error('极验尚未配置');
      stage('<div class="aura-loading">请完成极验验证</div>');
      state.readyTimer=setTimeout(()=>{if(current(id,generation))hcaptcha(id);},12000);
      window.initGeetest4({captchaId:state.config.captcha_id,product:'bind',language:'zho'},object=>{
        if(!current(id,generation)){try{object.destroy();}catch{}return;}state.geetest=object;
        object.onReady(()=>{if(current(id,generation)){clearTimeout(state.readyTimer);object.showCaptcha();}});
        object.onSuccess(()=>{if(current(id,generation)){const proof=object.getValidate();if(proof)submit(id,{type:'geetest',lot_number:proof.lot_number,captcha_output:proof.captcha_output,pass_token:proof.pass_token,gen_time:proof.gen_time});else error('验证结果为空，请重试。',id);}});
        object.onError(()=>{if(current(id,generation))hcaptcha(id);});
        object.onClose(()=>{if(current(id,generation)&&!state.submitting)error('验证已取消，可重新验证。',id);});
      });
    }catch{if(current(id,generation))await hcaptcha(id);}
  }
  async function challenge(id,score,level=score){
    const reason=state.config.challenge_reason==='dual_stack_address'?'网络路径不同，需额外验证':'需额外验证';
    ui.status.textContent=[0,1,2].includes(score)?`风险等级：${score}${level>score?` · ${reason}`:''}`:reason;
    if(level===0){await submit(id,{type:'none'});return;}
    if(state.config.engine==='v3'){
      show();resetCaptcha();stage('');
      if(!window.RcCaptcha){error('验证码资源未加载，请刷新后重试。',id);return;}
      const gen=state.generation;
      state.native=window.RcCaptcha.mount(ui.stage,state.config.challenge,{
        status:text=>{ui.status.textContent=text;},
        pass:proof=>{if(current(id,gen))submit(id,proof);},
        error:e=>{if(current(id,gen))error(e.message,id,restartRequired(e));}
      });
      return;
    }
    if(level===1)await geetest(id);else await hcaptcha(id);
  }
  async function check(id){
    if(!active(id)||state.checking)return;state.checking=true;resetCaptcha();
    ui.scan.classList.remove('hidden');ui.stage.classList.remove('visible');ui.stage.innerHTML='';ui.text.textContent='正在评估环境风险';ui.dot.className='clear-risk-status-dot';ui.status.textContent='娃娃云域安全_';
    try{
      let timezone='UTC';try{timezone=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';}catch{}
      const [result]=await Promise.all([state.options.prepare({action:state.action,timezone},state.controller.signal),sleep(state.options.minScanMs===0||state.options.inline?0:650)]);
      if(!active(id))return;
      if(typeof result?.context!=='string'||![0,1,2].includes(result.score))throw Error('安全验证返回异常，请重试。');
      state.context=result.context;state.config=result;await challenge(id,result.score,[0,1,2,3].includes(result.challenge_level)?result.challenge_level:result.score);
    }catch(e){if(active(id)){if(e.code==='risk_blocked')finish(null,e);else error(e.message||'安全验证暂不可用，请重试。',id,restartRequired(e));}}
    finally{if(active(id))state.checking=false;}
  }
  window.RcRisk={run(action,options){
    if(state.pending)return Promise.reject(Error('另一项安全验证正在进行，请先完成或关闭。'));
    if(!['login','register','default'].includes(action)||typeof options?.prepare!=='function'||typeof options?.submit!=='function')return Promise.reject(Error('安全验证配置不正确。'));
    state.id++;state.retried=false;state.action=action;state.options=options;state.form=options.form;state.formWasInert=Boolean(state.form?.hasAttribute('inert'));state.focus=document.activeElement;state.controller=new AbortController();
    state.pending=new Promise((resolve,reject)=>{state.resolve=resolve;state.reject=reject;});const pending=state.pending;
    if(!options.inline)show();check(state.id);return pending;
  }};
  const cancel=()=>{if(state.pending&&!state.submitting)finish(null,Object.assign(Error('本次验证已取消，输入内容已保留。'),{code:'risk_cancelled'}));};
  ui.close.addEventListener('click',cancel);ui.overlay.addEventListener('click',e=>{if(e.target===ui.overlay)cancel();});
  document.addEventListener('keydown',e=>{
    if(!state.pending||!ui.overlay.classList.contains('active'))return;
    if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();cancel();}
    if(e.key==='Tab'){
      const nodes=[...ui.overlay.querySelectorAll('button:not([disabled]),a[href],iframe,[tabindex="0"]')].filter(el=>!el.hidden);
      const first=nodes[0],last=nodes[nodes.length-1];
      if(first&&e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(last&&!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
    }
  },true);
})();

