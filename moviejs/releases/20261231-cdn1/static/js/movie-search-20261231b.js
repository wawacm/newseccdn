(function(){'use strict';
var root=document.getElementById('movie-smart-search');if(!root)return;
var query=root.getAttribute('data-query')||'',base=root.getAttribute('data-base')||'/',enabled=root.getAttribute('data-enabled')==='1';
var converted=root.getAttribute('data-converted')||'',needsRemote=root.getAttribute('data-needs-remote')==='1',rawMode=root.getAttribute('data-raw')==='1';
var button=document.getElementById('movie-deep-search'),panel=document.getElementById('movie-search-progress'),stage=document.getElementById('movie-search-stage'),detail=document.getElementById('movie-search-detail'),note=document.getElementById('movie-search-note'),elapsed=document.getElementById('movie-search-elapsed'),retry=document.getElementById('movie-search-retry');
var close=document.getElementById('movie-search-close'),buttonLabel=button.querySelector('span'),defaultLabel=buttonLabel?buttonLabel.textContent:'';
var convertBanner=document.getElementById('movie-search-convert-banner'),convertText=document.getElementById('movie-search-convert-text'),convertLinks=document.getElementById('movie-search-convert-links');
var active=null,generation=0,timer=null,clock=null,elapsedSince=0,lastMode='normalize',bgImageTimer=null;
var phases={claim:'正在准备搜索',claim_reply:'正在准备搜索',submit_reply:'正在确认搜索结果',fail_submit_reply:'正在安排重试',metadata_search:'正在查询各地区片名',metadata_details:'正在核对影片资料',resolve:'正在识别大陆片名',source_fetch:'正在查找匹配影片',source_parse:'正在整理搜索结果',normalize:'正在整理影片详情',image_cookie:'正在准备海报',image_upload:'正在上传海报',image_fallback:'正在重试海报上传',prepare:'正在整理搜索结果',submit:'正在保存搜索结果',fail_prepare:'正在安排重试',fail_submit:'正在安排重试',discover:'正在查找匹配影片',detail:'正在解析影片详情',image:'正在后台同步海报',finished:'搜索已完成'};
var reasons={search_not_configured:'智能搜索尚未配置，请稍后再试。',search_rate_limited:'搜索过于频繁，请稍后再试。',search_global_limited:'当前外部搜索名额暂满，请稍后再试。',search_backlog_limited:'待处理任务较多，请稍后再试。',queue_budget:'今日接力额度接近上限，任务已保留等待恢复。',neurons_budget:'今日AI额度暂满，任务已保留等待恢复。',site_response_invalid:'网站接口暂时不可用，已保留任务重试。',expired_ticket:'任务凭据已过期，请重新尝试。',request_budget:'本账户请求额度接近上限，任务已保留。',lease_lost:'处理节点正在切换，稍候继续。'};
function storage(key,value){try{if(value===undefined)return sessionStorage.getItem(key);sessionStorage.setItem(key,value);}catch{}return null;}
function endpoint(action){return base+'api.php?s=searchai/'+action;}
function signal(ms){return typeof AbortSignal!=='undefined'&&AbortSignal.timeout?AbortSignal.timeout(ms):undefined;}
async function api(action,body,timeoutMs){var r=await fetch(endpoint(action),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),credentials:'same-origin',cache:'no-store',signal:signal(timeoutMs||25000)});var d=await r.json();if(!r.ok||d.code!==1){var error=Error(d.error||'search_unavailable');error.retryAfter=Number(d.retry_after||r.headers.get('Retry-After')||0);error.httpStatus=r.status;throw error;}return d.data;}
function show(title,message,finished,state){panel.hidden=false;panel.setAttribute('data-finished',finished?'1':'0');panel.setAttribute('data-state',state||(finished?'done':'working'));button.setAttribute('aria-expanded','true');stage.textContent=title;note.textContent=message||'';}
function busy(value){button.disabled=false;button.setAttribute('aria-busy',value?'true':'false');if(buttonLabel)buttonLabel.textContent=value&&lastMode==='collect'?'查看深度搜索进度':defaultLabel;retry.hidden=value;}
function stop(){clearTimeout(timer);clearInterval(clock);timer=clock=null;active=null;busy(false);}
function runClock(since){clearInterval(clock);elapsedSince=since||Date.now();clock=setInterval(function(){elapsed.textContent='已耗时 '+Math.max(0,Math.floor((Date.now()-elapsedSince)/1000))+' 秒';},1000);}
function dismiss(){var wasFocused=panel.contains(document.activeElement);panel.hidden=true;button.setAttribute('aria-expanded','false');if(wasFocused){try{button.focus({preventScroll:true});}catch{button.focus();}}}
function paintImage(element,value){if(!value)return;try{var image=new URL(value,location.href);if(!['https:','http:'].includes(image.protocol))return;element.style.backgroundImage='url('+JSON.stringify(image.href)+')';element.setAttribute('data-original',image.href);element.setAttribute('data-background',image.href);}catch{}}
function showConvertBanner(fromText,toText){
 if(!convertBanner||!convertText||!toText||toText===fromText)return;
 converted=toText;
 convertBanner.hidden=false;
 convertText.textContent='已自动将「'+fromText+'」转为简体「'+toText+'」搜索';
 if(convertLinks){
  while(convertLinks.firstChild)convertLinks.removeChild(convertLinks.firstChild);
  var searchBase=location.pathname||'/vodsearch/-------------/';
  var a1=document.createElement('a');a1.href=searchBase+'?wd='+encodeURIComponent(toText);a1.textContent='仅搜简体';
  var a2=document.createElement('a');a2.href=searchBase+'?wd='+encodeURIComponent(fromText)+'&raw=1';a2.textContent='搜索原词';
  convertLinks.appendChild(a1);convertLinks.appendChild(a2);
 }
}
function addResults(results,append){
 var list=document.getElementById('movie-search-results');if(!list)return 0;
 var added=0;
 for(var r of results||[]){
  var id=String(r.vod_id);if(!/^\d+$/.test(id))continue;
  var picUrl=r.vod_pic||r.preview_pic||'';
  var existing=list.querySelector('[data-vod-id="'+id+'"]');
  if(existing){var oldImage=existing.querySelector('.img-wrapper-pic');if(oldImage&&r.vod_pic)paintImage(oldImage,r.vod_pic);continue;}
  var url;try{url=new URL(r.url,location.href);if(url.origin!==location.origin)continue;}catch{continue;}
  var li=document.createElement('li');li.className='col-xs-4 col-md-3 col-lg-2 smart-search-new';li.dataset.vodId=id;
  var pic=document.createElement('div');pic.className='pic';var a=document.createElement('a');a.href=url.href;a.title=r.vod_name;
  var img=document.createElement('div');img.className='img-wrapper img-wrapper-pic';paintImage(img,picUrl);a.appendChild(img);
  var badge=document.createElement('span');badge.className='smart-search-added';badge.textContent='已找到';pic.appendChild(a);pic.appendChild(badge);
  var name=document.createElement('div');name.className='name';var h=document.createElement('h3'),link=document.createElement('a');link.href=url.href;link.textContent=r.vod_name;h.appendChild(link);
  var p=document.createElement('p');p.className='item-status text-overflow';p.textContent=[r.vod_remarks,r.vod_year].filter(Boolean).join(' · ');name.appendChild(h);name.appendChild(p);li.appendChild(pic);li.appendChild(name);list.insertBefore(li,append?null:list.firstChild);
  var empty=document.querySelector('.ewave-empty');if(empty)empty.hidden=true;
  var total=document.querySelector('.ewave-total');if(total)total.textContent=String(Number(total.textContent||0)+1);
  added++;
 }
 return added;
}
var previewPanel=document.getElementById('movie-search-sources');
var previewGoogle=document.getElementById('movie-search-translation');
var previewAI=document.getElementById('movie-search-ai');
var resolving=null;
function displaySource(element,text,pending){
 if(!element)return;
 element.textContent=text;
 element.setAttribute('data-pending',pending?'1':'0');
}
function searchEmpty(waiting){
 var empty=document.querySelector('.ewave-empty'),cards=document.getElementById('movie-search-results');
 if(empty)empty.hidden=!!waiting||!!(cards&&cards.querySelector('[data-vod-id]'));
}
function cancelPreview(){
 if(!resolving)return;
 searchEmpty(false);
 clearTimeout(resolving.fastTimer);clearTimeout(resolving.aiTimer);
 resolving=null;
 if(previewPanel){previewPanel.hidden=true;previewPanel.setAttribute('aria-busy','false');}
}
function finishSource(mine,channel,result,failure){
 var run=resolving;
 if(!run||mine!==generation||run.mine!==mine||!run[channel])return;
 run[channel]=false;
 clearTimeout(channel==='ai'?run.aiTimer:run.fastTimer);
 var ai=channel==='ai';
 var label=ai?'AI':result&&result.provider==='microsoft'?'微软':'Google';
 var title='';
 if(result){
  if(ai){
   var named=(Array.isArray(result.titles)?result.titles:[]).find(function(t){return t&&t.verified===true&&typeof t.name==='string';});
   if(named)title=named.name;
  }else if(result.changed&&typeof result.simplified==='string')title=result.simplified;
  addResults(result.results,true);
 }
 if(title&&title!==query){
  if(ai||(!run.aiTitle&&title!==run.best)){run.best=title;showConvertBanner(query,title);}
  run[ai?'aiTitle':'fastTitle']=title;
 }
 var message=title&&title!==query?label+' · '+title:failure?label+' 暂时不可用':ai?'AI 未找到其他片名':'未找到其他译名';
 displaySource(ai?previewAI:previewGoogle,message,false);
 if(run.ai||run.fast)return;
 var fallback=run.best||converted;
 if(previewPanel){
  previewPanel.setAttribute('aria-busy','false');
  // A single title is already in the banner; keep the two sources only when they differ.
  var distinct=run.aiTitle&&run.fastTitle&&run.aiTitle!==run.fastTitle;
  previewPanel.hidden=!!fallback&&!distinct;
  if(!distinct&&!fallback){
   displaySource(previewGoogle,'',false);
   displaySource(previewAI,run.aiError?'片名核对暂不可用，可继续查看原词结果。':'没有找到其他译名，可继续搜索原词。',false);
  }
 }
 if(!run.aiError&&!needsRemote)storage('movie-search-resolved:'+query,String(Date.now()));
 searchEmpty(false);resolving=null;stop();
}
function validTranslation(s){
 return typeof s==='string'&&s!==query&&s.length<=120&&/[\u3400-\u9fff]/.test(s)&&!/[<>\x00-\x1f\x7f]/.test(s);
}
async function googleTitle(){
 // Only the title goes to Google. Never send login cookies, tickets or the search URL.
 var key='movie-zh-v1:'+query;
 try{
  var saved=JSON.parse(storage(key));
  if(saved&&Date.now()-saved.at<600000&&validTranslation(saved.title))return saved.title;
 }catch{}
 var url='https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=zh-CN&dt=t&q='+encodeURIComponent(query);
 var r=await fetch(url,{mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store',signal:signal(3500)});
 if(!r.ok)throw Error('translation_unavailable');
 var data=await r.json();
 if(!Array.isArray(data)||!Array.isArray(data[0]))return '';
 var text=data[0].map(function(seg){return Array.isArray(seg)&&typeof seg[0]==='string'?seg[0]:'';}).join('').trim();
 if(!validTranslation(text))return '';
 storage(key,JSON.stringify({at:Date.now(),title:text}));
 return text;
}
async function previewTranslation(mine){
 var title='';
 try{title=await googleTitle();}catch{}
 if(mine!==generation||!resolving||!resolving.fast)return;
 if(title){
  resolving.fastTitle=title;
  if(!resolving.best){resolving.best=title;showConvertBanner(query,title);}
  displaySource(previewGoogle,'正在查找「'+title+'」',true);
 }
 try{
  var result=await api('resolve',{query:query,preview:true,translation:title},7000);
  finishSource(mine,'fast',result,false);
 }catch(e){
  finishSource(mine,'fast',title?{changed:true,simplified:title}:null,true);
 }
}
async function startPreview(mine){
 searchEmpty(true);
 var useTranslation=needsRemote&&(!converted||/[a-z\u3040-\u30ff\uac00-\ud7af]/i.test(query));
 resolving={mine:mine,fast:useTranslation,ai:true,best:'',since:Date.now()};
 if(previewPanel){previewPanel.hidden=false;previewPanel.setAttribute('aria-busy','true');}
 displaySource(previewGoogle,useTranslation?'正在翻译为简体中文':'',useTranslation);
 displaySource(previewAI,'AI 正在核对片名',true);
 // Launch independently. A slow Worker bootstrap must never hold back the preview.
 resolving.aiTimer=setTimeout(function(){finishAI(mine,null,true);},100000);
 var workerTask=api('start',{query:query,mode:'normalize'},20000);
 if(useTranslation){
  previewTranslation(mine);
  resolving.fastTimer=setTimeout(function(){finishSource(mine,'fast',null,true);},11500);
 }
 try{
  var task=await workerTask;
  if(mine!==generation||!resolving||!resolving.ai)return;
  if(!task||!task.ticket||!task.worker)throw Error('worker_unavailable');
  active=task;active.at=active.lastKick=Date.now();active.index=(task.workers||[]).indexOf(task.worker);
  schedule(mine,task.status&&task.status.state==='done'?0:850);
 }catch(e){finishAI(mine,null,true);}
}
function finishAI(mine,state,error){
 if(mine!==generation||!resolving||!resolving.ai)return;
 clearTimeout(timer);active=null;resolving.aiError=!!error;
 finishSource(mine,'ai',state,error);
}
function pollImagesInBackground(ticket,rounds){
 clearTimeout(bgImageTimer);
 if(!ticket||rounds<=0)return;
 bgImageTimer=setTimeout(async function(){
  try{
   var s=await api('status',{ticket:ticket},12000);
   addResults(s.results);
   if(!['done','partial','failed'].includes(s.state)&&s.pending>0)pollImagesInBackground(ticket,rounds-1);
  }catch{}
 },6000);
}
function render(s){stage.textContent=phases[s.stage]||'正在搜索';elapsedSince=Date.now()-Math.max(0,Number(s.elapsed_ms)||0);elapsed.textContent='已耗时 '+Math.floor(Math.max(0,Number(s.elapsed_ms)||0)/1000)+' 秒';detail.textContent=s.mode==='collect'?'找到 '+s.found+' 条 · 已入库 '+s.ingested+' 部'+(s.images_done?' · 海报 '+s.images_done+' 张':''):'正在关联原词与大陆片名';addResults(s.results);note.textContent=s.state==='paused'?(reasons[s.error]||'任务暂时等待资源恢复。'):s.estimated_remaining_ms!=null?'预计还需约 '+Math.ceil(s.estimated_remaining_ms/1000)+' 秒':'您可以继续浏览，找到的结果会自动显示。';}
function schedule(mine,delay){clearTimeout(timer);timer=setTimeout(function(){poll(mine);},delay);}
async function poll(mine){if(!active||mine!==generation)return;var token=active.ticket;
 try{
  var s=await api('status',{ticket:token},resolving?8000:25000);
  if(mine!==generation||!active)return;
  if(resolving){
   if(['done','partial','failed','paused'].includes(s.state)){
    finishAI(mine,s,s.state==='failed'||s.state==='paused');return;
   }
  }else render(s);
  if(['done','partial','failed'].includes(s.state)){show(s.mode==='collect'?(s.state==='done'?'深度搜索已完成':'已显示可用结果，部分项目待处理'):'片名关联已完成',s.found===0&&s.mode==='collect'?'目前没有找到符合片名关联规则的可用片源。':s.failed||(s.warnings||[]).length?'未完成项已记录在后台，其他结果可直接观看。':'',true);stop();storage('movie-search-task:'+query,'');retry.hidden=false;return;}if(s.state==='paused'){schedule(mine,60000);return;}
if(active.autonomous&&Date.now()-(active.lastKick||active.at||0)<180000){schedule(mine,document.hidden?15000:(resolving&&Date.now()-resolving.since<10000?2200:4000));return;}if(active.autonomous)active.lastKick=Date.now();var r=await fetch(active.worker+(active.autonomous?'/v1/kick':'/v1/advance'),{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:'{}',cache:'no-store',signal:signal(25000)});var d=await r.json();if(!r.ok||d.status==='quota')throw Error(d.error||d.reason||'worker_unavailable');if(mine!==generation)return;if(d.autonomous===true){active.autonomous=true;active.lastKick=Date.now();}if(d.reason==='queue_budget'||d.error==='request_budget'){note.textContent=reasons[d.reason||d.error];schedule(mine,60000);return;}if(d.phase)stage.textContent=phases[d.phase]||'正在处理';if(d.reason)note.textContent=reasons[d.reason]||'单个阶段暂时失败，任务将重试。';active.errors=0;schedule(mine,document.hidden?15000:d.status==='idle'?4000:1200);
}catch(e){if(!active||mine!==generation)return;if(resolving&&(e.message==='expired_ticket'||(active.errors||0)>=4)){finishAI(mine,null,true);return;}
 if(e.message==='expired_ticket'){stop();show('任务凭据已过期','任务仍在后台继续，可重新获取进度。',true);retry.hidden=false;return;}active.errors=(active.errors||0)+1;note.textContent=reasons[e.message]||'连接暂时失败，正在自动重试。';if(active.errors>=3&&active.workers.length>1){active.index=(active.index+1)%active.workers.length;active.worker=active.workers[active.index];active.errors=0;}schedule(mine,Math.min(30000,3000*(active.errors+1)));}}
async function start(mode){
 if(active&&lastMode===mode)return;
 if(!enabled){show('暂未开放','智能搜索正在配置中，现有本站搜索可继续使用。',true);return;}
 if(!query.trim()){show('请输入片名','输入片名后再进行深度搜索。',true);return;}
 generation++;cancelPreview();stop();var mine=generation;lastMode=mode;busy(true);
 if(mode==='normalize'){return startPreview(mine);}
 show('正在为您深度搜索','',false);
 detail.textContent='正在并行搜索可用片源，请稍候…';
 elapsed.textContent='已耗时 0 秒';runClock();
 try{
  var task;
  try{task=await api('collect',{query:query},25000);}
  catch(err){if(err.retryAfter||['search_rate_limited','search_global_limited','search_backlog_limited','search_not_configured','invalid_keyword'].includes(err.message))throw err;task=await api('start',{query:query,mode:'collect'},20000);}
  if(mine!==generation)return;
  if(task&&task.fast===true&&task.status){
   var st=task.status;
   if(task.converted)showConvertBanner(query,task.converted);
   addResults(st.results);
   var durSec=Math.max(0.1,(Number(st.elapsed_ms)||0)/1000).toFixed(1);
   elapsed.textContent='已耗时 '+durSec+' 秒';
   detail.textContent='已扫描 '+st.sources_done+'/'+st.sources_total+' 个来源 · 找到 '+st.found+' 条 · 入库/更新 '+st.ingested+' 部';
   var hasAny=(st.results&&st.results.length>0)||st.ingested>0;
   show(hasAny?'深度搜索已完成':'深度搜索已完成',hasAny?(st.images_pending>0?'影片已可直接观看，海报正在后台同步。':'找到的影片已直接显示在列表中。'):'暂未在外部片源找到该片，请检查片名或稍后再试。',true,'done');
   stop();storage('movie-search-task:'+query,'');retry.hidden=false;
   if(task.ticket&&st.images_pending>0)pollImagesInBackground(task.ticket,15);
   return;
  }
  active=task;active.at=active.lastKick=Date.now();active.index=(task.workers||[]).indexOf(task.worker);
  storage('movie-search-task:'+query,JSON.stringify({mode:mode,task:task,at:Date.now()}));
  schedule(mine,0);
 }catch(e){
  if(mine!==generation)return;
  stop();
  show('搜索暂不可用',(reasons[e.message]||'连接暂时不可用，请重新尝试。')+(e.retryAfter?' 约'+Math.ceil(e.retryAfter/60)+'分钟后可再试；站内搜索不受影响。':''),true,'error');
  retry.hidden=false;
  if(e.retryAfter){retry.disabled=true;setTimeout(function(){retry.disabled=false;},Math.min(86400,e.retryAfter)*1000);}
 }
}
button.addEventListener('click',function(){
 if(lastMode==='collect'&&button.getAttribute('aria-busy')==='true'){panel.hidden=false;button.setAttribute('aria-expanded','true');return;}
 start('collect');
});
if(close)close.addEventListener('click',dismiss);
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!panel.hidden)dismiss();});
retry.addEventListener('click',function(){start(lastMode);});
document.addEventListener('visibilitychange',function(){if(active&&!document.hidden)schedule(generation,0);});
try{var previous=JSON.parse(storage('movie-search-task:'+query));if(previous&&Date.now()-previous.at<3500000&&previous.mode==='collect'){active=previous.task;lastMode='collect';generation++;busy(true);show('正在恢复深度搜索进度','',false);runClock(previous.at);schedule(generation,0);}}catch{}
if(!active&&!rawMode&&enabled&&query&&query.length<=120&&root.getAttribute('data-page')==='1'&&root.getAttribute('data-resolved')!=='1'){
 var recent=Number(storage('movie-search-resolved:'+query)||0);
 var count=Number(root.getAttribute('data-count')||0);
 var shouldResolve=needsRemote||(count===0&&!converted);
 if(shouldResolve&&(needsRemote||Date.now()-recent>600000))start('normalize');
}
})();
