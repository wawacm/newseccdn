/* RC hosted page. Session tickets replace third-party cookies; no vendor secrets here. */
(() => {
 'use strict';
 const hash=new URLSearchParams(location.hash.slice(1));
 const id=hash.get('id'),ticket=hash.get('ticket'),deviceProof=hash.get('device_proof');
 // Keep the ticket in memory; remove it from the address bar/history entry.
 history.replaceState(null,'',location.pathname);
 const note=document.getElementById('verify-note');
 document.documentElement.classList.add('rc-hosted');
 if(window.parent!==window)note.hidden=true;
 let origin=null;
 async function post(route,payload,signal) {
  const controller=new AbortController(),abort=()=>controller.abort();
  if(signal.aborted)abort();signal.addEventListener('abort',abort,{once:true});
  const timer=setTimeout(abort,18000);
  try {
   const response=await fetch('/api/v1/verification/'+route,{method:'POST',credentials:'omit',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({session_id:id,ticket,...payload,...(deviceProof?{device_proof:deviceProof}:{})}),signal:controller.signal});
   const body=await response.json().catch(()=>null);
   if(!body)throw Object.assign(Error('验证服务暂不可用，请重试。'),{code:'risk_unavailable'});
   if(!response.ok)throw Object.assign(Error(body.error||'验证服务暂不可用。'),{code:body.details?.code||'risk_context',details:body.details||{}});
   return body;
  }catch(error){
   if(signal.aborted || typeof error.code==='string')throw error;
   throw Object.assign(Error('验证连接超时或中断，请重试。'),{code:'risk_unavailable'});
  }finally{clearTimeout(timer);signal.removeEventListener('abort',abort);}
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
 async function collectAllSignals(){
  const signals=collectClientSignals();
  if(typeof navigator==='undefined')return signals;
  try{
   const rtt=await probeRTT();
   Object.assign(signals,rtt);
  }catch{}
  return signals;
 }
 if(!id||!ticket){note.textContent='请从你的业务页面重新发起安全验证。';return;}
 // Embedded business adapters can hide their loading control once our own dialog is ready.
 // Only a server-verified origin receives a successful proof.
 const embed=hash.get('embed');
 // The embedded adapter already scored the request. Its signed frame channel
 // is for a stand-alone puzzle or claw, which does not use a second RTT sample.
 const linked=Boolean(embed && window.parent!==window && hash.get('channel')==='1');
 const parentScan=linked && hash.get('scan')==='parent';
 // The one-use frame key never rides in the URL, history, localStorage or cookies.
 function receiveFrameKey(signal){
  if(hash.get('channel')!=='1')return Promise.resolve({});
  if(window.parent===window||!embed||!/^https:\/\/[a-z0-9.-]+$/.test(embed))
   return Promise.reject(Error('请从原页面重新发起验证。'));
  return new Promise((resolve,reject)=>{
   const timer=setTimeout(cancel,4000);
   function clean(){
    clearTimeout(timer);
    window.removeEventListener('message',receive);
    signal.removeEventListener('abort',cancel);
   }
   function cancel(){clean();reject(Error('验证窗口连接中断，请重试。'));}
   function receive(e){
    if(e.source!==window.parent || e.origin!==embed || e.data?.type!=='iprc-frame-key' ||
       e.data.session_id!==id || typeof e.data.key!=='string' || !/^[a-f0-9]{64}$/.test(e.data.key))return;
    clean();resolve({frame_key:e.data.key,frame_origin:embed});
   }
   if(signal.aborted){cancel();return;}
   window.addEventListener('message',receive);
   signal.addEventListener('abort',cancel,{once:true});
   parentEvent('iprc-bind');
  });
 }
 const parentEvent=type=>{
  if (window.parent!==window && embed && /^https:\/\/[a-z0-9.-]+$/.test(embed))
   window.parent.postMessage({type,session_id:id},embed);
 };
 if(embed && window.parent!==window) note.hidden=true;
 window.RcRisk.run('default',{
  minScanMs:0,inline:parentScan,
  prepare:async(request,signal)=>{
   try {
    const [cs,channel]=await Promise.all([linked?collectClientSignals():collectAllSignals(),receiveFrameKey(signal)]);
    const r=await post('prepare',{...channel,timezone:request.timezone,client_signals:cs,...window.RcCaptcha?.signals()},signal);
    if(r.engine==='legacy' && document.body?.dataset?.native==='1'){
     location.replace('/verify?legacy=1#'+hash.toString());
     return new Promise(()=>{});
    }
    origin=r.origin;return r;
   }finally{if(parentScan)parentEvent('iprc-ready');}
  },
  submit:async(risk,signal)=>post('complete',risk,signal)
 }).then(result=>{
  note.textContent='验证已完成，请返回原页面继续。';
  const event={type:'rc-verification',session_id:id,token:result.token,scenario:result.scenario};
  if(origin&&window.parent!==window)window.parent.postMessage(event,origin);
  if(origin&&window.opener)window.opener.postMessage(event,origin);
 }).catch(error=>{
  note.hidden=false;
  note.textContent=error.code==='risk_cancelled'?'本次验证已取消，请返回原页面。':error.message;
  parentEvent(error.code==='risk_cancelled'?'iprc-cancel':'iprc-unavailable');
 });
 if(!parentScan)parentEvent('iprc-ready');
})();
