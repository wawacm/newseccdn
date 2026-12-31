if(!window.searchCompat){
window.searchModule=true
// The tiny same-origin loader pins every executable CDN asset and handles network / SRI failures.
;(()=>{
 const el=document.currentScript||document.querySelector('script[data-workspace]')
 // The pinned workspace module can finish before this small file. Both use one boot and stylesheet.
 if(el.dataset.workspace){
  if(window.searchShell||window.searchBoot)return
  window.searchShell=true
 }
 // The parser runs this script before the form becomes interactive. The input itself
 // holds the last choice, so an edit, including clearing the field, always wins.
 const early=new AbortController()
 let composing=false
 if(el.dataset.page==='home'){
  const listen=(name,fn)=>document.addEventListener(name,fn,{capture:true,signal:early.signal})
  const hint=q=>{
   const label=document.getElementById('hint')
   if(label)label.textContent=q.value.trim()?'正在搜索':'中文文档'
  }
  listen('click',e=>{
   const choice=e.target.closest?.('.examples button')
   if(!choice||choice.onclick)return
   const q=document.getElementById('q')
   q.value=choice.textContent;composing=false;hint(q);q.focus({preventScroll:true})
  })
  listen('input',e=>{if(e.target.id==='q')hint(e.target)})
  listen('compositionstart',e=>{if(e.target.id==='q')composing=true})
  listen('compositionend',e=>{if(e.target.id==='q')composing=false})
  listen('submit',e=>{
   if(e.target.id!=='try'||e.target.onsubmit)return
   e.preventDefault()
   const term=document.getElementById('q').value.trim()
   if(term)sessionStorage.setItem('wsearch-demo',term)
   location.assign('/search?demo=docs')
  })
 }
 // One page-local promise. Run the session check in parallel with the workspace bundle.
 if(el.dataset.boot==='me'&&['/console','/search'].includes(location.pathname)){
  // A still-in-flight P loader reads this attribute too. It must not start a second session fetch.
  el.dataset.boot='started'
  const uri=new URL('/api/me',location.origin)
  if(location.pathname==='/search'&&el.dataset.workspace){
   const url=new URL(location.href)
   try{
    const project=url.searchParams.get('project'),demo=url.searchParams.get('demo')==='docs'
    const opening=demo?'docs':project||(!sessionStorage.getItem('project')?'first':'')
    if(!history.state?.wsRequery&&!sessionStorage.getItem('wsearch-demo')&&/^(?:docs|first|[1-9]\d{0,14})$/.test(opening)){
     uri.searchParams.set('opening',opening)
     uri.searchParams.set('timezone',Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC')
    }
   }catch{/* Restricted storage keeps the ordinary identity check. */}
  }
  window.searchBoot=fetch(uri,{cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(13500)})
   .then(response=>({response}),error=>({error}))
 }
 const load=(type,local=false)=>{
  const css=type==='css',name=el.dataset.page+'.'+type
  const workspace=!css&&el.dataset.workspace
  if(workspace&&window.searchModule)return
  if(workspace&&local)window.searchCompat=true
  // During a rolling release either origin can answer. Pin the new module and the previous CDN build separately.
  const tag=document.createElement(css?'link':'script')
  const src=workspace&&!local?el.dataset.workspace:((local&&!workspace?'/live/':el.dataset.base)+name+(local&&!workspace?'':el.dataset.suffix))
  if(css){tag.rel='stylesheet';tag.href=src}else{tag.type='module';tag.src=src}
  tag.integrity=workspace&&!local?el.dataset.workspaceSri:el.dataset[type];tag.crossOrigin='anonymous'
  let done=false
  function fallback(){
   if(done)return
   done=true;clearTimeout(timer);tag.remove()
   if(!local){load(type,true);return}
   const msg=document.createElement('p');msg.setAttribute('role','alert');msg.textContent='资源加载失败，请刷新后重试。'
   document.body.prepend(msg)
  }
  const timer=css?setTimeout(fallback,local?9000:4200):null
  tag.onerror=fallback;tag.onload=()=>{
   done=true;clearTimeout(timer)
   if(!css){
    early.abort()
    if(composing)document.getElementById('q')?.dispatchEvent(new Event('compositionstart'))
   }
  }
  document.head.append(tag)
 }
 document.addEventListener('error',event=>{const n=event.target;if(n instanceof HTMLImageElement&&n.src===el.dataset.base+'mark.svg'+el.dataset.suffix)n.src='/mark.svg'},true)
 load('css')
 if(window.searchModule)return
 // Only preloads race the deadline. A slow CDN response must never execute a
 // second module after the same-origin copy has started.
 const preload=document.querySelector('link[rel="modulepreload"]')
 document.addEventListener('DOMContentLoaded',()=>{
  if(!preload||!preload.relList.supports?.('modulepreload'))return load('js',!el.dataset.workspace)
  let chosen=false
  function choose(local){
   if(chosen)return
   chosen=true;clearTimeout(timer)
   preload.onload=preload.onerror=null
   load('js',local)
  }
  const timer=setTimeout(()=>choose(true),el.dataset.workspace?9000:2500)
  preload.onload=()=>choose(false)
  preload.onerror=()=>choose(true)
  if(performance.getEntriesByName(preload.href).length)choose(false)
 },{once:true})
})()

// The deadline belongs to this page only. Never store a term, token or body.
function retryDeadline(r){
 const value=r.headers.get('Retry-After')?.trim()||''
 const now=Date.now(),server=Date.parse(r.headers.get('Date')||'')
 const seconds=/^\d+$/.test(value)?Number(value):NaN
 const ms=Number.isFinite(seconds)?seconds*1000:
  /^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun), .* GMT$/.test(value)?Date.parse(value)-(Number.isFinite(server)?server:now):0
 return Number.isSafeInteger(ms)&&ms>0?now+ms:0
}
function indicateLimit(btn,until){
 const label=btn.textContent
 btn.classList.add('rate-wait')
 const tick=()=>{
  if(!btn.isConnected)return
  const n=Math.max(0,Math.ceil((until-Date.now())/1000))
  btn.disabled=n>0
  btn.textContent=n?label+' ('+n+'s)':label
  if(n)setTimeout(tick,Math.min(1000,Math.max(1,until-Date.now()-(n-1)*1000)))
 }
 tick()
}
const $=s=>document.querySelector(s)
const paths={
 spark:'<path d="M11 3c0 6-2 8-8 9 6 1 8 3 8 9 1-6 3-8 9-9-6-1-8-3-9-9ZM19 2v5m-2.5-2.5h5"/>',
 search:'<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',doc:'<path d="M6 2.8h8l5 5V20a1.4 1.4 0 0 1-1.4 1.4H6A1.5 1.5 0 0 1 4.5 20V4.3A1.5 1.5 0 0 1 6 2.8Z"/><path d="M13.5 3v5H19M8 12h7.5M8 16h5"/>',
 moon:'<path d="M20.5 14.3A9 9 0 1 1 9.7 3.5a7.6 7.6 0 0 0 10.8 10.8Z"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
 down:'<path d="m6 9 6 6 6-6"/>',go:'<path d="m9 6 6 6-6 6"/>',arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>',
 filter:'<path d="M3 7h5m4 0h9M3 17h10m4 0h4"/><circle cx="10" cy="7" r="2.2"/><circle cx="15" cy="17" r="2.2"/>',
 user:'<circle cx="12" cy="8" r="3.7"/><path d="M4.5 21a7.5 7.5 0 0 1 15 0"/>',
 source:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/>',
 chart:'<path d="M4 20V10m8 10V4m8 16v-7"/>',gear:'<circle cx="12" cy="12" r="8.7"/><circle cx="12" cy="12" r="3.1"/>',
 key:'<circle cx="8" cy="15" r="5"/><path d="m12 12 9-9m-3 3 3 3m-7 1 2 2"/>',check:'<path d="m4 11 5 6L20 6"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
 book:'<path d="M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1Zm0 0v14"/>',
 upload:'<path d="M12 16V3m-5 5 5-5 5 5M4 15v4q0 2 2 2h12q2 0 2-2v-4"/>'
}
function el(tag,cls,...children){
 const x=document.createElement(tag);if(cls)x.className=cls
 x.append(...children.filter(c=>c!==null&&c!==undefined&&c!==false));return x
}
function icon(key,size=19){
 const n=document.createElementNS('http://www.w3.org/2000/svg','svg')
 for(const [k,v] of Object.entries({width:size,height:size,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':1.8,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))n.setAttribute(k,v)
 n.innerHTML=paths[key];return n
}
function button(label,run,cls='',symbol=''){
 const b=el('button',cls,symbol?icon(symbol,17):null,label);b.type='button'
 b.onclick=async()=>{if(b.disabled)return;b.disabled=true;try{await run(b)}catch(e){fail(e)}finally{b.disabled=false}};return b
}
const main=$('#main'),dialog=$('#dialog'),body=$('#dialog-body')
const params=new URLSearchParams(location.search)
let me,project,tab='documents',timer,mode=localStorage.getItem('appearance')||'system',busy=0
const palette=matchMedia('(prefers-color-scheme:dark)')
const lang=localStorage.getItem('lang')||'zh-CN'
const strings={'zh-CN':['搜索文档、标题或关键词','全部文档','搜索结果','筛选','没有找到相关内容','换个关键词，或减少筛选条件。','搜索','管理','访客','正在搜索…','清除筛选','下一页','上一页'],'zh-TW':['搜尋文件、標題或關鍵字','全部文件','搜尋結果','篩選','找不到相關內容','試試其他關鍵字或減少篩選條件。','搜尋','管理','訪客','搜尋中…','清除篩選','下一頁','上一頁'],en:['Search documents, titles or keywords','All documents','Results','Filters','No results','Try another keyword or remove a filter.','Search','Manage','Guest','Searching…','Clear filters','Next','Previous']}
const t=strings[lang]||strings['zh-CN']
document.documentElement.lang=lang; $('#search-nav').textContent=t[6];$('#manage-nav').textContent=t[7]
const admin=location.pathname==='/console'
const shared=!admin&&params.has('public')
const publicId=shared&&params.get('public')==='1'&&/^[1-9]\d{0,14}$/.test(params.get('project'))?Number(params.get('project')):0
let sharedWord=shared?window.searchPublicWord||'':'';delete window.searchPublicWord

$(admin?'#manage-nav':'#search-nav').setAttribute('aria-current','page')
function paint(){
 const dark=mode==='dark'||(mode==='system'&&palette.matches)
 document.documentElement.dataset.theme=dark?'dark':'light'
 $('#theme').replaceChildren(icon(dark?'sun':'moon',20))
}
paint();palette.addEventListener('change',paint)
$('#theme').onclick=()=>{mode=document.documentElement.dataset.theme==='dark'?'light':'dark';localStorage.setItem('appearance',mode);paint()}
$('#close-dialog').append(icon('close'));$('#close-dialog').onclick=()=>dialog.close()
dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
function modal(title,...contents){$('#dialog-title').textContent=title;body.replaceChildren(...contents);if(!dialog.open)dialog.showModal();dialog.scrollTop=0}
function toast(s){clearTimeout(timer);$('#toast').hidden=false;$('#toast').textContent=s;timer=setTimeout(()=>$('#toast').hidden=true,3400)}
function fail(e){
 const msg=navigator.onLine?e.message:'网络连接已断开'
 if(dialog.open){body.querySelector('.danger.message')?.remove();body.prepend(el('p','danger message',msg))}else toast(msg)
}
function recheckAi(){
 if(document.visibilityState==='visible'&&!document.querySelector('iframe[src^="https://iprc.wawacm.com/"]'))
  for(const view of document.querySelectorAll('.ai-scope'))if(!view.closest('dialog:not([open])'))view.refreshAi?.()
}
document.addEventListener('visibilitychange',recheckAi)
// A history entry stores a random handle and a preload hint. The matching tab holds one short-lived
// sealed set of controls, never documents, snippets, URLs, session values or raw terms.
const placeKey='wsearch-place-1'
let returningFromCache=false,hiddenSearch=false
function discardPlace(){try{sessionStorage.removeItem(placeKey)}catch{}}
function takePlace(){
 try{
  const id=history.state?.wsPlace
  if(!id||(!returningFromCache&&performance.getEntriesByType('navigation')[0]?.type!=='back_forward'))return
  const item=JSON.parse(sessionStorage.getItem(placeKey)||'null')
  if(!item||item.id!==id)return
  discardPlace()
  history.replaceState(null,'')
  if(item.until>Date.now()&&item.path===location.pathname&&item.selected===sessionStorage.getItem('project')&&item.box.length<300000)return item
 }catch{}finally{returningFromCache=false}
}
async function placeCipher(id,account,p){
 if(account&&!account.csrf)throw Error('session')
 const scope=JSON.stringify(['wsearch-place-1',id,location.pathname,p.tenant,p.id,p.role,account?.subject,account?.csrf])
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(scope))
 return crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['encrypt','decrypt'])
}
async function sealPlace(state,account,p){
 const id=crypto.randomUUID(),iv=crypto.getRandomValues(new Uint8Array(12)),key=await placeCipher(id,account,p)
 const until=Date.now()+600000
 const raw=new TextEncoder().encode(JSON.stringify({...state,until}))
 if(raw.length>200000)return null
 const data=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,raw))
 let binary=''
 for(let offset=0;offset<data.length;offset+=8192)binary+=String.fromCharCode(...data.subarray(offset,offset+8192))
 return {id,iv:Array.from(iv),box:btoa(binary),pid:p.id,until,path:location.pathname,selected:sessionStorage.getItem('project')}
}
async function unsealPlace(v,account,p){
 if(!v||p?.id!==v.pid)return null
 try{
  const key=await placeCipher(v.id,account,p),data=Uint8Array.from(atob(v.box),c=>c.charCodeAt(0))
  const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:new Uint8Array(v.iv)},key,data)
  const state=JSON.parse(new TextDecoder().decode(raw))
  if(state.until!==v.until||state.until<=Date.now()||!Number.isSafeInteger(state.hit)||!Number.isInteger(state.page)||state.page<1||state.page>10000||typeof state.q!=='string'||state.q.length>160)return null
  return state
 }catch{return null}
}
function requestFilters(applied){
 const f={}
 for(const k of ['category','tag','lang','from','until'])if(typeof applied[k]==='string'&&applied[k])f[k]=applied[k]
 if(f.from)f.from=Date.parse(f.from)/1000
 if(f.until)f.until=Date.parse(f.until)/1000+86399
 return f
}
async function authorisedPlace(v,account,p,first){
 const saved=await unsealPlace(v,account,p)
 if(!saved||me.user!==account||project!==p)return null
 const {q,page,applied,cursors}=saved
 const args={workspace:true,returning:true,q,page,...requestFilters(applied)}
 if(!q)args.after=cursors[page]||0
 // Do not place old controls in the page until the selected document is still visible.
 const result=first&&!q&&page===1&&!Object.keys(applied).length?first:await call(q?'search':'browse',args)
 if(me.user!==account||project!==p||!result.items.some(x=>x.id===saved.hit))return null
 return {...saved,result}
}
addEventListener('pagehide',()=>{
 if(!$('#q'))return
 hiddenSearch=true;initSeq++;document.onkeydown=null
 $('#q').value='';main.replaceChildren();dialog.close();body.replaceChildren()
 $('#account').replaceChildren();$('#account').onclick=null
 me=null;project=null
})
addEventListener('pageshow',e=>{
 if(!e.persisted)return
 if(hiddenSearch){hiddenSearch=false;returningFromCache=true;init()}
 else if(me?.user)location.reload()
})
addEventListener('storage',e=>{if(e.key==='search-session-ended'){discardPlace();if(me?.user)location.replace('/console')}})
function offline(){$('#offline').hidden=navigator.onLine}
let reconnect=null
addEventListener('online',()=>{
 offline()
 if(reconnect?.input.isConnected)reconnect.online()
 else if(admin&&!document.querySelector('.retry-opening'))init()
})
addEventListener('offline',offline);offline()
function state(title,msg,btn=null,symbol='search'){return el('div','empty',icon(symbol,34),el('h2','',title),el('p','',msg),btn)}
function note(s){return el('p','note',s)}
function field(label,name,val='',type='text',props={}){
 let n
 if(Array.isArray(type)){n=el('select');for(const opt of type){const [k,v]=Array.isArray(opt)?opt:[opt,opt];n.append(new Option(v,k))}}
 else if(type==='textarea')n=el('textarea')
 else{n=el('input');n.type=type}
 n.name=name;n.value=val;Object.assign(n,props)
 return el('label','field',label,n)
}
let renewing,initSeq=0
function armExpiry(user){
 clearTimeout(window.sessionEnd)
 if(admin&&user)window.sessionEnd=setTimeout(()=>location.replace('/console'),Math.max(0,(user.ttl??(user.expires-Date.now()/1000))*1000)+1200)
}
async function refreshSession(){
 const previous=me.user,updated=await request('/api/me')
 if(updated.user?.subject!==previous.subject||updated.user.csrf===previous.csrf){
  if(updated.user?.subject!==previous.subject){
   dialog.close();body.replaceChildren();main.replaceChildren();sessionStorage.removeItem('project')
   location.replace(admin?'/console':'/search')
  }
  return false
 }
 if(me.user!==previous)return false
 me.user=updated.user;armExpiry(me.user)
 return true
}
async function request(path,data,signal,retry=true){
 const subject=me?.user?.subject,sent=me?.user?.csrf||'',c=AbortSignal.timeout(path.startsWith('/api/ai/')?16500:13500)
 const boot=!shared&&path==='/api/me'&&window.searchBoot
 let r
 if(boot){
  delete window.searchBoot
  const first=await boot;if(first.error)throw first.error
  r=first.response
 }else r=await fetch(path,{method:data?'POST':'GET',signal:signal?AbortSignal.any([signal,c]):c,headers:data?{'Content-Type':'application/json','X-CSRF-Token':sent}:{},body:data?JSON.stringify(data):undefined,cache:'no-store',credentials:shared?'omit':'same-origin'})
 if(r.status===429&&/^\/api\/(me|browse|search)(?:[?]|$)/.test(path)){
  const until=retryDeadline(r)
  r.body?.cancel().catch(()=>{})
  throw Object.assign(Error('请求过于频繁，请稍后重试'),{status:429,until})
 }
 const j=await r.json().catch(()=>({error:'暂时无法连接服务'}))
 if(!r.ok){
  if(retry&&sent&&data&&subject===me?.user?.subject&&(r.status===401||r.status===403)&&r.headers.get('X-Search-Session')==='recheck'){
   const fresh=sent!==me.user?.csrf||await (renewing??=refreshSession().finally(()=>{renewing=null}))
   // Only the read-only account status can be repeated automatically. Never replay a write.
   if(fresh&&subject===me?.user?.subject&&path==='/api/ai/status')return request(path,data,signal,false)
   if(fresh)throw Error('登录已续期，请核对后重新操作。')
  }
  throw Object.assign(Error(j.error||'请求失败'),{status:r.status})
 }
 return j
}
const call=(op,data={},signal)=>request('/api/'+op,{project:project?.id||0,...(['search','suggest','browse','click'].includes(op)?{timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'}:{}),...data},signal)
function dest(raw){
 const u=new URL(raw);if(!/^https?:$/.test(u.protocol))throw Error('地址无效')
 return u.host==='search.wawa.test'?u.pathname+u.search:u.href
}
function marked(obj){
 const out=el('span'),chars=Array.from(obj.text);let at=0
 if(obj.before)out.append('…')
 for(const [start,end] of obj.marks){out.append(chars.slice(at,start).join(''),el('mark','',chars.slice(start,end).join('')));at=end}
 out.append(chars.slice(at).join(''));if(obj.after)out.append('…');return out
}
function scope(){
 const sel=el('select');sel.setAttribute('aria-label','切换项目')
 if(me.previous)sel.append(new Option('上一页项目','prev'))
 for(const p of me.projects)sel.append(new Option(p.name,p.id,false,p.id===project.id))
 if(me.next)sel.append(new Option('下一页项目','more'))
 sel.onchange=async()=>{
  let next=me.projects.find(p=>p.id===+sel.value)
  if(!next){
   const back=sel.value==='prev';sel.disabled=true
   try{
    const page=await request('/api/me?'+(back?'before='+me.previous:'after='+me.next))
    if(!sel.isConnected)return
    if(!page.projects.length){await init();return}
    me=page;next=page.projects.at(back?-1:0)
   }catch(e){sel.value=String(project.id);sel.disabled=false;fail(e);return}
  }
  discardPlace();project=next;sessionStorage.setItem('project',project.id)
  // A public picker hint is never an authorization source. Do not send private project IDs on a later visit.
  if(!admin&&!me.user&&project.role==='guest')sessionStorage.setItem('wsearch-public',String(project.id))
  else sessionStorage.removeItem('wsearch-public')
  tab='documents';render()
 }
 return el('div','scope',el('label','scope-selector',el('h1','',project.name),me.projects.length>1||me.previous||me.next?icon('down',23):null,sel),admin&&me.user&&me.risk?button('新建项目',newProject,'','plus'):null)
}
function account(){
 const picker=field('界面语言','language',lang,[['zh-CN','简体中文'],['zh-TW','繁體中文'],['en','English']])
 picker.lastChild.onchange=e=>{localStorage.setItem('lang',e.target.value);location.reload()}
 const appearance=field('外观','appearance',mode,[['system','跟随系统'],['light','浅色'],['dark','深色']])
 appearance.lastChild.onchange=e=>{mode=e.target.value;localStorage.setItem('appearance',mode);paint()}
 const items=[picker,appearance]
 if(me.user&&me.login)items.unshift(note('AppSec 用户编号 '+me.user.subject))
 if(me.user&&me.login){
  items.push(button('AI 账户',()=>tools().accountPanel(),'','user'))
  if(project?.role&&project.role!=='guest')items.push(button('AI 助手',()=>tools().openAssistant(),'','spark'))
 }
 if(me.user)items.push(button('退出搜索站',async()=>{await request('/auth/logout',{});sessionStorage.clear();localStorage.setItem('search-session-ended',String(Date.now()));location.assign('/')},'danger'))
 else if(me.login){const login=el('a','','使用 AppSec 登录');login.href='/auth/login';items.push(login)}
 else items.push(note('私有测试入口只供演示。请在正式站使用统一登录。'))
 modal(me.user?.nickname||'访客设置',el('div','stack',...items))
}
async function init(retryDraft=null){
 const id=++initSeq,place=shared?null:takePlace()
 if(shared){
  delete window.searchBoot
  const draft=window.searchDraft
  if(draft?.composing)await new Promise(r=>{draft.resume=r})
  if(id!==initSeq)return
  const q=draft?.edited?draft.box.value:sharedWord
  sharedWord='';delete window.searchDraft
  if(!publicId){main.replaceChildren(state('链接无效','请向站长获取新的公开搜索链接。'));return}
  me={user:null,projects:[]};project={id:publicId,name:'站内搜索',role:'guest'}
  $('#account').hidden=true
  render(null,null,{q,focus:!!draft&&document.activeElement===draft.box,start:q.length,end:q.length})
  return
 }
 try{
  const retrying=!!retryDraft&&retryDraft===window.searchDraft&&retryDraft.box.isConnected
  const next=await request(retrying?'/api/me?opening='+encodeURIComponent(retryDraft.selected)+'&timezone='+encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'):'/api/me')
  if(id!==initSeq)return
  if(me?.user?.csrf!==next.user?.csrf){dialog.close();body.replaceChildren()}
  me=next
  const wanted=Number(place?.pid||params.get('project')||sessionStorage.getItem('project'))
  project=!admin&&!place&&params.get('demo')==='docs'?me.projects.find(p=>p.slug==='docs'):me.projects.find(p=>p.id===wanted)
  if(!project&&me.next&&Number.isSafeInteger(wanted)&&wanted>me.next){
   const found=await request('/api/me?after='+(wanted-1))
   if(id!==initSeq)return
   if(found.projects[0]?.id===wanted){me=found;project=found.projects[0]}
  }
  if(admin&&me.user&&!['owner','admin','editor'].includes(project?.role))project=me.projects.find(p=>['owner','admin','editor'].includes(p.role))||project
  if(!admin&&!project&&params.has('project')&&!place){
   delete window.searchDraft;main.replaceChildren(state('项目不可用','请确认项目链接或登录后重试。',button('返回首页',()=>location.assign('/'))));return
  }
  project=project||me.projects[0]
  armExpiry(me.user)
  $('#account').replaceChildren(el('span','avatar',icon('user',17)),el('span','',me.user?.nickname||t[8]));$('#account').onclick=account
  const first=next.opening
  delete next.opening
  const opening=(id===1||retrying)&&!admin&&!me.user&&project?.role==='guest'&&first?.project===project?.id?first?.result:null
  const restored=place&&project?await authorisedPlace(place,me.user,project,opening):null
  const draft=window.searchDraft
  let initial=null
  if((id===1||retrying)&&draft?.box.isConnected&&!restored&&!place&&!me.user&&project?.role==='guest'&&
     (draft.selected==='first'||draft.selected===String(project.id)||draft.selected==='docs'&&project.slug==='docs')){
   if(draft.composing)await new Promise(done=>{draft.resume=done})
   if(id!==initSeq)return
   if(draft.box.isConnected&&window.searchDraft===draft)
    initial={q:draft.box.value,focus:document.activeElement===draft.box,start:draft.box.selectionStart,end:draft.box.selectionEnd}
  }
  if(id===initSeq){delete window.searchDraft;render(opening,restored,initial)}
 }catch(e){
  if(id!==initSeq)return
  const draft=window.searchDraft
  if(draft?.box.isConnected&&![401,403].includes(e.status)){
   const bar=draft.box.parentElement
   const again=button('重试',()=>{if(id===initSeq&&!draft.composing)return init(draft)},'retry-opening')
   main.replaceChildren(bar,state(e.status===429?'请求过于频繁':'暂时无法连接',e.status===429?'请稍后重试。':e.name==='TimeoutError'?'连接超时，请重试。':'请检查网络后重试。',again))
   if(e.status===429)indicateLimit(again,e.until)
  }else{
   delete window.searchDraft
   const again=button('重试',()=>init(),'retry-opening')
   main.replaceChildren(state('暂时无法连接',e.message,again))
   if(e.status===429)indicateLimit(again,e.until)
  }
 }
}
function render(opening=null,restored=null,initial=null){
 busy++
 main.classList.toggle('wide',admin);main.replaceChildren();document.onkeydown=null
 if(!project){const ready=me.user&&me.risk;main.append(state('还没有项目',me.user&&!me.risk?'当前入口未接通安全验证，暂时无法新建项目。':'登录后创建项目，添加第一批文档。',button(ready?'新建项目':'账号设置',ready?newProject:account)));return}
 if(admin){dashboard(restored);return}
 main.append(shared?el('h1','','站内搜索'):scope());searchPanel(main,opening,restored,initial)
}
function searchPanel(root,opening=null,restored=null,initial=null){
 const input=el('input');Object.assign(input,{type:'search',placeholder:t[0],maxLength:80,autocomplete:'off',spellcheck:false})
 if(!admin&&project.slug==='docs'){input.value=(sessionStorage.getItem('wsearch-demo')||'').slice(0,80);sessionStorage.removeItem('wsearch-demo')}
 if(restored)input.value=restored.q
 else if(initial)input.value=initial.q
 input.id='q';input.setAttribute('role','combobox');input.setAttribute('aria-controls','suggest');input.setAttribute('aria-label',t[0]);input.setAttribute('aria-expanded','false')
 input.setAttribute('aria-keyshortcuts','/ Control+k Meta+k ArrowDown ArrowUp Alt+ArrowDown')
 input.title=lang==='en'?'Alt + ↓ to return to the last result':lang==='zh-TW'?'Alt + ↓ 回到上次聚焦的結果':'Alt + ↓ 回到上次聚焦的结果'
 const sug=el('div','suggest');sug.id='suggest';sug.hidden=true;sug.setAttribute('role','listbox')
 const clear=button('',()=>{input.value='';input.focus();load(1)},'icon','close');clear.setAttribute('aria-label','清空搜索')
 const submit=button('',()=>load(1),'submit','arrow');submit.setAttribute('aria-label',t[6])
 const hint=el('kbd','','/'),box=el('div','searchbox',icon('search',23),input,clear,hint,submit)
 const wrap=el('div','search-wrap',box,sug)
 const title=el('h2'),count=el('span'),out=el('div');out.setAttribute('aria-live','polite')
 const live=el('div','inline',title,count)
 const [cat,tag,language,from,until,apply,any,invalid,clearQuery,remove,quick,cancel]=({
  en:['Category','Tag','Language','From','Through','Apply filters','Any','End date must be on or after the start date.','Clear search','Remove','Quick filters','Cancel'],
  'zh-TW':['分類','標籤','語言','起始日期','截止日期','套用篩選','不限','截止日期不能早於起始日期。','清空搜尋','移除','快速篩選','取消']
 })[lang]||['分类','标签','语言','起始日期','截止日期','应用筛选','不限','截止日期不能早于起始日期。','清空搜索','移除','快速筛选','取消']
 const labels={category:cat,tag,lang:language,from,until},languages={'zh-CN':'简体中文','zh-TW':'繁體中文',en:'English'}
 const filter=el('form','filters',field(cat,'category','','text',{placeholder:any,maxLength:64}),field(tag,'tag','','text',{placeholder:any,maxLength:64}),field(language,'lang','',[['',any],...Object.entries(languages)]),field(from,'from','','date'),field(until,'until','','date'))
 const error=el('p','filter-error'),applyButton=el('button','primary',apply),criteria=el('div','criteria')
 applyButton.type='submit';error.setAttribute('role','alert');error.hidden=criteria.hidden=filter.hidden=true
 const toggle=el('button','filter-button',icon('filter',17),t[3]);toggle.type='button';toggle.onclick=e=>edit(filter.hidden,e.detail===0)
 filter.id='query-filters';toggle.setAttribute('aria-controls',filter.id);toggle.setAttribute('aria-expanded','false')
 filter.append(error,el('div','filter-actions',button(cancel,()=>edit(false),'cancel-filter'),applyButton))
 const [relaxLabel,restoreLabel,relaxedLabel,chooseLabel]=({
  en:['Remove one filter','Restore filters','Removed','Choose a filter to remove'],
  'zh-TW':['放寬一項篩選','恢復原條件','已放寬','選擇要放寬的條件']
 })[lang]||['放宽一项筛选','恢复原条件','已放宽','选择要放宽的条件']
 const recovery=el('div','row recovery')
 recovery.hidden=true;recovery.setAttribute('role','status')
 const [phraseLabel,tooLong]=({
  en:['Exact phrase','Use at most 78 characters for an exact phrase.'],
  'zh-TW':['精確片語','精確片語最多可輸入 78 個字元。']
 })[lang]||['精确短语','精确短语最多可输入 78 个字符。']
 const [emptyExact,tryWords,regular,backExact]=({
  en:['No exact match','Try a broader search','Using regular search','Restore exact phrase'],
  'zh-TW':['找不到完全相符的片語','改用一般搜尋','已改用一般搜尋','恢復精確片語']
 })[lang]||['没有完全匹配的短语','改用普通搜索','已改用普通搜索','恢复精确短语']
 const quoted=q=>q.length>2&&q.startsWith('"')&&q.endsWith('"')&&!!q.slice(1,-1).trim()
 const phrase=button(phraseLabel,()=>{
  const q=input.value.trim()
  if(composing||!q||!input.isConnected)return
  if(!quoted(q)&&q.length>input.maxLength-2){toast(tooLong);return}
  if(original?.exact&&q===original.q){restoreOriginal();return}
  input.value=quoted(q)?q.slice(1,-1).trim():'"'+q+'"'
  close();load(1)
 },'phrase-match')
 phrase.setAttribute('aria-pressed','false')
 root.append(wrap,el('div','tools',live,el('div','search-actions',phrase,toggle)),filter,criteria,recovery,out)
 const cursors=restored?.cursors||[0,0]
 let index=-1,ac,task,seq=0,composing=false,current=[],inFlight='',shown='',shownAt=0,target=input.value.trim(),applied={},accessLost=false
 function close(){sug.hidden=true;input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');index=-1}
 function setButtons(){
  clear.hidden=submit.hidden=!input.value;hint.hidden=!!input.value
  const q=input.value.trim()
  phrase.hidden=!q||composing||!q.replaceAll('"','').trim()
  phrase.setAttribute('aria-pressed',String(quoted(q)))
 }
 function edit(open,keyboard=false){
  close();filter.hidden=!open;error.hidden=true;toggle.setAttribute('aria-expanded',String(open))
  for(const key of Object.keys(labels))filter.elements.namedItem(key).value=applied[key]||''
  if(open&&keyboard)filter.elements.namedItem('category').focus({preventScroll:true})
  if(!open)toggle.focus({preventScroll:true})
 }
 let original=null
 function labelFor(k,v){return labels[k]+' '+(k==='lang'?languages[v]:v)}
 function forget(){
  original=null;recovery.hidden=true;recovery.replaceChildren()
 }
 function restoreOriginal(){
  if(!original||!input.isConnected||input.value.trim()!==original.q)return
  const saved=original
  forget()
  input.value=saved.exact||saved.q
  commit(saved.filters,false,true)
  close();load(1)
  ;(saved.exact?phrase:toggle).focus({preventScroll:true})
 }
 function showRecovery(){
  if(!original)return
  const removed=Object.keys(original.filters).filter(k=>!applied[k]).map(k=>labels[k])
  const changes=[]
  if(original.exact)changes.push(regular)
  if(removed.length)changes.push(relaxedLabel+' '+removed.join(lang==='en'?', ':'、'))
  const undo=button(original.exact&&!removed.length?backExact:restoreLabel,restoreOriginal,'restore-filters')
  recovery.replaceChildren(el('span','note',changes.join(lang==='en'?'. ':'，')),undo)
  recovery.hidden=false
  return undo
 }
 function widenPhrase(q,id){
  const text=q.slice(1,-1).trim()
  if(!text||quoted(text))return null
  return button(tryWords,()=>{
   if(seq!==id||!input.isConnected||input.value.trim()!==q||!quoted(q)||composing)return
   original={filters:{...(original?.filters||applied)},q:text,exact:q}
   input.value=text;close()
   const undo=showRecovery()
   load(1)
   undo?.focus({preventScroll:true})
  },'primary widen-phrase')
 }
 function relaxAction(){
  const choice=el('select','relax-choice')
  choice.setAttribute('aria-label',chooseLabel)
  for(const [k,v] of Object.entries(applied))choice.append(new Option(labelFor(k,v),k))
  if(applied.tag)choice.value='tag'
  const go=button(relaxLabel,()=>{
   if(!choice.isConnected||!Object.hasOwn(applied,choice.value))return
   original??={filters:{...applied},q:input.value.trim()}
   commit({...applied,[choice.value]:''},true)
  },'primary relax-one')
  return el('div','relax-controls',choice,go,button(t[10],()=>commit({}),'clear-all'))
 }
 function commit(values,relaxing=false,restoring=false){
  const next={}
  for(const k of Object.keys(labels))if(values[k]?.trim())next[k]=values[k].trim()
  const changed=JSON.stringify(applied)!==JSON.stringify(next)
  applied=next;if(!restoring)edit(false)
  if(!changed)return
  if(!relaxing)forget()
  showRecovery()
  const n=Object.keys(applied).length
  toggle.replaceChildren(icon('filter',17),n?t[3]+' · '+n:t[3])
  criteria.replaceChildren();criteria.hidden=!n
  for(const [k,v] of Object.entries(applied)){
   const label=labelFor(k,v)
   const b=button(el('span','',label),()=>commit({...applied,[k]:''}),'criterion')
   b.dataset.key=k;b.append(icon('close',14));b.setAttribute('aria-label',remove+' '+label);b.title=label
   criteria.append(b)
  }
  if(n)criteria.append(button(t[10],()=>commit({}),'clear-all'))
  if(!restoring)load(1)
  return true
 }
 filter.oninput=()=>{error.hidden=true}
 filter.onkeydown=e=>{if(e.key==='Escape'&&!e.isComposing){e.preventDefault();edit(false)}}
 filter.onsubmit=e=>{
  e.preventDefault()
  const f=Object.fromEntries(new FormData(filter))
  if(f.from&&f.until&&Date.parse(f.from)>Date.parse(f.until)){
   error.textContent=invalid;error.hidden=false;filter.elements.namedItem('until').focus();return
  }
  commit(f)
 }
 let selection=[0,0],openingResult=false,lastRow=-1
 function moveTo(i,offset=null){
  const row=out.querySelector('#hit-'+i)
  if(!row)return
  if(document.activeElement===input)selection=[input.selectionStart,input.selectionEnd]
  close()
  row.focus({preventScroll:true})
  if(offset===null)row.scrollIntoView({block:'nearest',inline:'nearest'})
  else{
   const align=()=>{
    if(!row.isConnected||document.activeElement!==row)return
    const rect=row.getBoundingClientRect()
    scrollBy(0,rect.top-Math.min(Math.max(6,offset),Math.max(6,innerHeight-rect.height-6)))
   }
   align();requestAnimationFrame(align)
  }
 }
 function backToInput(){
  close();input.focus({preventScroll:true})
  input.setSelectionRange(...selection)
  box.scrollIntoView({block:'nearest'})
 }
 function rowKeys(e,i,page,next){
  if(e.defaultPrevented||e.isComposing||composing||e.keyCode===229||e.metaKey||e.altKey||e.ctrlKey||e.shiftKey)return
  if(e.key==='Enter'&&e.repeat){e.preventDefault();return}
  const end=current.length-1
  switch(e.key){
   case 'ArrowUp':i?moveTo(i-1):backToInput();break
   case 'ArrowDown':moveTo(Math.min(end,i+1));break
   case 'Home':moveTo(0);break
   case 'End':moveTo(end);break
   case 'Escape':backToInput();break
   case 'PageUp':if(page===1)return;load(page-1,false,null,'last');break
   case 'PageDown':if(!next)return;load(page+1,false,null,'first');break
   default:return
  }
  e.preventDefault()
 }
 async function follow(e,row,item,page,receipt){
  const plain=!e.defaultPrevented&&e.button===0&&!e.metaKey&&!e.altKey&&!e.shiftKey&&!e.ctrlKey
  if(plain&&!shared){
   e.preventDefault()
   if(openingResult)return
   openingResult=true
   const turn=seq,account=me.user,p=project
   try{
    const place=await sealPlace({q:input.value.trim(),applied,original,page,cursors:cursors.slice(0,page+1),
     hit:item.id,offset:row.getBoundingClientRect().top,selection},account,p)
    if(!row.isConnected||turn!==seq||project!==p||me.user!==account)return
    if(place){
     sessionStorage.setItem(placeKey,JSON.stringify(place))
     history.replaceState({wsPlace:place.id,wsRequery:!!(input.value.trim()||page!==1||Object.keys(applied).length)},'')
     history.scrollRestoration='manual'
    }
   }catch{discardPlace()}finally{openingResult=false}
   if(!row.isConnected||turn!==seq||project!==p||me.user!==account)return
  }
  if(receipt)fetch('/api/click',{credentials:shared?'omit':'same-origin',method:'POST',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({project:project.id,id:item.id,receipt})}).catch(()=>{})
  if(plain&&!shared)location.assign(row.href)
 }
 function shortcuts(items){
  const row=el('div','quick-facets')
  row.setAttribute('role','group');row.setAttribute('aria-label',quick)
  // Only the currently authorised page contributes options. No second metadata request.
  for(const k of ['category','tag']){
   if(applied[k])continue
   const values=new Set()
   for(const item of items){
    const names=k==='category'?[item.category]:Array.isArray(item.tags)?item.tags:[]
    for(const v of names){
     if(typeof v==='string'&&v.trim()===v&&v&&Array.from(v).length<=64)values.add(v)
     if(values.size===3)break
    }
    if(values.size===3)break
   }
   for(const v of values){
    const b=button((k==='tag'?'#':'')+v,()=>commit({...applied,[k]:v}),'quick-facet')
    b.dataset.key=k;b.setAttribute('aria-label',labels[k]+' '+v);b.title=labels[k]+' '+v
    row.append(b)
   }
  }
  if(row.childElementCount)out.append(row)
 }
 const [cancelled,retry]=({en:['Search cancelled','Search again'],'zh-TW':['已取消搜尋','重新搜尋']})[lang]||['已取消搜索','重新搜索']
 function cancelQuery(){
  if(!input.isConnected||composing||!out.querySelector('.cancel-search'))return
  clearTimeout(task);seq++;ac?.abort();inFlight='';shown='';current=[];close()
  const resume=button(retry,()=>{input.focus({preventScroll:true});load(1)},'resume-search')
  out.replaceChildren(el('div','pending search-wait',cancelled,resume))
  if(limitUntil>Date.now())indicateLimit(resume,limitUntil)
  input.focus({preventScroll:true})
 }
 function reset(){
  lastRow=-1;clearTimeout(task);seq++;ac?.abort();inFlight='';shown='';close()
  setButtons();current=[];count.textContent='';title.textContent=input.value.trim()?t[2]:t[1]
  // Input invalidation and dispatch share the same pending row, including during IME commits.
  if(!out.querySelector('.search-wait .cancel-search')){
   const stop=button(cancel,btn=>{if(btn.isConnected)cancelQuery()},'cancel-search')
   out.replaceChildren(el('div','pending search-wait',t[9],stop))
  }
 }
 function deny(message){
     clearTimeout(task)
     accessLost=true;seq++;ac?.abort();inFlight='';shown='';current=[];forget();close()
     const retryAccess=button('重新验证',()=>init())
     discardPlace();sug.replaceChildren();input.value='';document.onkeydown=null
     root.replaceChildren(state('无法显示结果',message,retryAccess))
 }
 let validating=null,limitUntil=0
 reconnect={input,online(){
  if(accessLost||validating)return
  const msg=out.querySelector('.retry-search')?.parentElement.querySelector('p')
  if(msg&&Date.now()>=limitUntil)msg.textContent='网络已恢复'
  if(!me.user)return
  const who=me.user,owner=project
  // Revalidate without including the query. A failed check cannot replay an old request.
  const turn=++seq
  ac?.abort();clearTimeout(task);inFlight='';shown='';current=[];close();sug.replaceChildren()
  count.textContent='';out.replaceChildren(el('div','pending','正在验证权限…'))
  validating=request('/api/me'+(me.previous&&owner.id>1?'?after='+(owner.id-1):'')).then(fresh=>{
   if(!input.isConnected||me.user!==who||project!==owner)return
   if(fresh.user?.subject!==who.subject||!fresh.projects.some(p=>p.id===owner.id&&p.tenant===owner.tenant&&p.role===owner.role)){
    deny('当前项目访问权限已变化。');return
   }
   me.user=fresh.user;armExpiry(me.user)
   if(turn===seq){
    const again=button(retry,()=>load(1),'resume-search')
    out.replaceChildren(state('网络已恢复','',again))
    if(limitUntil>Date.now())indicateLimit(again,limitUntil)
   }
  }).catch(e=>{
   if(!input.isConnected||project!==owner)return
   if(e.status!==429){deny('请重新验证访问权限。');return}
   limitUntil=Math.max(limitUntil,e.until)
   clearTimeout(task);seq++;accessLost=true;forget();sug.replaceChildren();discardPlace()
   const again=button('重新验证',()=>{accessLost=false;reconnect.online()},'retry-opening')
   out.replaceChildren(state('请求过于频繁','请稍后重新验证。',again))
   indicateLimit(again,limitUntil)
  }).finally(()=>{validating=null})
 }}
 function suggestLink(link,term,turn){
  if(admin||me.user||!term||!Number.isSafeInteger(link?.board)||link.board<1||!Number.isSafeInteger(link.epoch))return null
  const valid=()=>input.isConnected&&idProject===project&&turn===seq&&!me.user&&input.value.trim()===term
  const idProject=project
  return button('去提建议',()=>{
   if(!valid())return
   const choice=el('input');choice.type='checkbox'
   const status=el('div','note');status.setAttribute('role','status')
   const confirm=button('确认复制关键词',async()=>{
    if(!valid()||!choice.checked)return
    try{await navigator.clipboard.writeText(term);status.textContent='已复制。你可以在回声中自行粘贴。'}
    catch{status.textContent='复制失败，可手动选中下方关键词复制。'}
   })
   const preview=field('只复制到本机剪贴板','copy-term',term,'text',{readOnly:true})
   const extra=el('div','stack',preview,confirm)
   const holder=el('div');holder.hidden=true;holder.append(extra)
   choice.onchange=()=>{holder.hidden=!choice.checked;status.textContent=''}
   const go=button('前往回声',async()=>{
    if(!valid())return
    status.textContent='正在核对反馈入口…'
    try{
     const r=await call('feedback/open',{board:link.board,epoch:link.epoch})
     if(!valid()||!dialog.open||!go.isConnected||r.board!==link.board)return
     location.assign('https://vote.wawacm.com/?board='+link.board+'&new=1')
    }catch(e){
     if(!go.isConnected||!valid())return
     if([401,403,404].includes(e.status)){
      dialog.close();out.querySelector('.feedback-open')?.remove();toast('反馈入口已关闭或变更，请重新搜索。')
     }else status.textContent='暂时无法核对入口，请稍后再试。'
    }
   },'primary')
   modal('向站长提建议',el('div','stack',note('将打开回声公开板 '+link.board+'，不会发送搜索词。请在回声中确认后提交。'),
    el('label','row',choice,'我想手动复制关键词'),holder,status,
    el('div','inline',button('取消',()=>dialog.close()),go)))
  },'feedback-open')
 }
 function limited(page){
  const id=seq
  const again=button(input.value.trim()?retry:'重试',()=>{
   if(id!==seq||composing||!input.isConnected||Date.now()<limitUntil)return
   input.focus({preventScroll:true});return load(page)
  },'retry-search')
  const stop=button(cancel,()=>{if(id===seq)cancelQuery()},'cancel-search')
  out.replaceChildren(state('请求过于频繁','请稍后重试。',el('div','row',again,stop)))
  indicateLimit(again,limitUntil)
 }
 async function load(page=1,instant=false,first=null,focus=null){
  if(validating){const turn=seq;await validating;if(seq!==turn)return}
  if(accessLost||!input.isConnected||composing)return
  clearTimeout(task);target=input.value.trim();setButtons()
  if(original&&target!==original.q)forget()
  const q=target,f=requestFilters(applied),query={q,page,...f,workspace:true}
  if(!q)query.after=cursors[page]||0
  const key=JSON.stringify(query)
  if(inFlight===key||(shown===key&&performance.now()-shownAt<1000)){if(!instant)close();return}
  if(page===1)cursors.length=2
  reset()
  if(Date.now()<limitUntil){limited(page);return}
  ac=new AbortController();const id=seq,owner=project,identity=me.user;inFlight=key
  try{
   const r=first&&((focus==='return'&&first===restored?.result)||(!q&&page===1&&!Object.keys(f).length&&Array.isArray(first.items)))?first:await call(q?'search':'browse',query,ac.signal)
   if(seq!==id||!input.isConnected||input.value.trim()!==q||owner!==project||identity!==me.user)return
   shown=key;shownAt=performance.now()
   if(!q)cursors[page+1]=r.next
   current=r.items;title.textContent=q?t[2]:t[1];count.textContent=String(r.total)+(r.limited?'+':'')
   out.replaceChildren()
   if(!current.length){
    if(page>1){out.append(button(t[12],()=>load(page-1)));return}
    const narrowed=Object.keys(applied).length>0
    const feedback=suggestLink(r.feedback,q,id)
    const wider=quoted(q)?widenPhrase(q,id):null
    if(wider){
     const help=({en:'Keep filters and allow corrections and synonyms.','zh-TW':'保留篩選，允許錯字修正和同義詞。'})[lang]||'保留筛选，允许纠错和同义词匹配。'
     out.append(state(emptyExact,help,el('div','widen-actions',wider,narrowed?relaxAction():null,feedback)));return
    }
    const action=narrowed?relaxAction():q?button(clearQuery,()=>clear.click()):null
    out.append(state(q||narrowed?t[4]:'暂无文档',q||narrowed?t[5]:'这个范围内还没有可见的文档。',feedback?el('div','widen-actions',action,feedback):action));return
   }
   shortcuts(current)
   if(r.fuzzy)out.append(note('包含拼写相近的结果'))
   const list=el('ul','results'),next=q?page*r.size<r.total:!!r.next
   list.setAttribute('aria-label',t[2])
   current.forEach((item,i)=>{
    const text=el('div','result-text',el('h3','',marked(item.title)),el('p','',marked(item.summary)))
    const crumbs=el('div','crumbs')
    const trail=[...new Set([...(item.breadcrumbs||[]).filter(x=>x!==project.name&&x!=='云亦搜索'),item.category].filter(Boolean))]
    trail.forEach((v,j)=>{if(j)crumbs.append(icon('go',12));crumbs.append(v)})
    if(item.published)crumbs.append(el('span','','·'),new Date(item.published*1000).toLocaleDateString(lang,{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'}))
    text.append(crumbs)
    const row=el('a','result',el('div','doc-icon',icon('doc',22)),text,el('span','go',icon('go',18)))
    row.href=dest(item.url);row.id='hit-'+i;row.rel='noopener noreferrer'
    row.setAttribute('aria-keyshortcuts','ArrowUp ArrowDown Home End PageUp PageDown Enter Escape')
    row.onkeydown=e=>rowKeys(e,i,page,next)
    row.onfocus=()=>{lastRow=i;row.classList.add('active')}
    row.onblur=()=>row.classList.remove('active')
    row.onclick=e=>follow(e,row,item,page,r.receipt)
    list.append(el('li','',row))
   })
   out.append(list)
   if(instant&&q&&document.activeElement===input)showSuggestions(current.slice(0,5))
   if(r.total>r.size||page>1)out.append(el('div','pagin',page>1?button(t[12],()=>load(page-1)):null,String(page),(q?page*r.size<r.total:r.next)?button(t[11],()=>load(page+1)):null))
   if(focus==='return'){
    selection=restored.selection
    moveTo(current.findIndex(x=>x.id===restored.hit),restored.offset)
    restored=null
   }else if(focus)moveTo(focus==='last'?current.length-1:0)
   else if(page>1)box.scrollIntoView({block:'nearest'})
  }catch(e){
   if(seq===id&&input.isConnected&&e.name!=='AbortError'){
    if(e.status===429){limitUntil=e.until;limited(page);return}
    if(e.status===401||e.status===403||shared&&e.status===404){deny(shared?'此项目未开放公开搜索。':e.message);return}
    shown=''
    const why=!navigator.onLine?'网络已断开':e.name==='TimeoutError'?'等待超时':e instanceof TypeError?'网络异常，请重试。':e.message
    const again=button(q?retry:'重试',()=>{
     if(id!==seq||!input.isConnected||composing||input.value.trim()!==q)return
     input.focus({preventScroll:true});return load(page)
    },'retry-search')
    out.replaceChildren(state('无法显示结果',why,again))

   }
  }finally{if(seq===id)inFlight=''}
 }
 function showSuggestions(items){
  sug.replaceChildren();index=-1
  for(const [i,item] of items.entries()){
   const b=button(marked(item.title),()=>{input.value=item.title.text;load();input.focus()},'','search')
   b.id='choice-'+i;b.setAttribute('role','option');b.setAttribute('aria-selected','false')
   b.onpointerdown=e=>e.preventDefault();sug.append(b)
  }
  sug.hidden=!items.length;input.setAttribute('aria-expanded',!sug.hidden)
 }
 input.oninput=e=>{
  setButtons()
  if(accessLost||composing||e?.isComposing||target===input.value.trim())return
  target=input.value.trim();forget();reset()
  // Pasted phrases and committed IME words arrive as a unit. Keep ordinary typing debounced.
  const ready=e?.inputType==='insertFromPaste'||e?.type==='compositionend'||Array.from(e?.data||'').length>1
  // A committed phrase has no remaining IME fragments. Collapse input + compositionend in one task.
  task=setTimeout(()=>{if(input.isConnected)load(1,true)},ready?0:140)
 }
 input.addEventListener('compositionstart',()=>{if(accessLost)return;composing=true;target=null;forget();reset()})
 input.addEventListener('compositionend',e=>{composing=false;input.oninput(e)})
 input.onblur=()=>{setTimeout(()=>{if(document.activeElement!==input)close()},130)}
 input.onkeydown=e=>{
  if(!e.isComposing&&!composing&&e.keyCode!==229&&e.altKey&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&e.key==='ArrowDown'){
   if(lastRow>=0&&current[lastRow]&&input.value.trim()===target&&input.isConnected){e.preventDefault();moveTo(lastRow)}
   return
  }
  if(e.isComposing||composing||e.keyCode===229||e.altKey||e.metaKey||e.ctrlKey||e.shiftKey)return
  if(e.key==='Escape'&&out.querySelector('.cancel-search')){e.preventDefault();cancelQuery();return}
  if(e.key==='Escape'){e.preventDefault();if(!sug.hidden){close();clearTimeout(task)}else if(input.value)clear.click();else input.blur();return}
  if(e.key==='Enter'){
   e.preventDefault()
   if(!sug.hidden&&index>=0){sug.children[index].click();return}
   // Confirm the live first page once. Do not extend this behaviour to signed-in or private views.
   const q=input.value.trim()
   if(q&&q===target&&!admin&&!me.user&&project.role==='guest'&&current.length&&shown&&performance.now()-shownAt<5000&&
      shown===JSON.stringify({q,page:1,...requestFilters(applied),workspace:true})){
    moveTo(0);return
   }
   load();return
  }
  if(!['ArrowUp','ArrowDown'].includes(e.key))return
  e.preventDefault();const dir=e.key==='ArrowDown'?1:-1
  if(!sug.hidden){
   clearTimeout(task);const n=sug.children.length;index=index<0?(dir===1?0:n-1):(index+n+dir)%n
   Array.from(sug.children).forEach((x,i)=>x.setAttribute('aria-selected',i===index));input.setAttribute('aria-activedescendant','choice-'+index);sug.children[index].scrollIntoView({block:'nearest',inline:'nearest'})
  }else if(current.length)moveTo(dir===1?0:current.length-1)
 }
 document.onkeydown=e=>{if(!dialog.open&&!composing&&!e.isComposing&&e.keyCode!==229&&((e.key==='/'&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))||((e.metaKey||e.ctrlKey)&&e.key==='k'))){e.preventDefault();input.focus();input.select()}}
 if(restored){
  original=restored.original
  if(!commit(restored.applied,true,true))showRecovery()
  load(restored.page,false,restored.result,'return')
 }else{
  if(initial?.focus){input.focus({preventScroll:true});input.setSelectionRange(initial.start,initial.end)}
  load(1,false,opening)
 }
}

function consoleTools(ctx){
 const {el,icon,button,field,modal,note,call,request,toast,fail,state,scope,searchPanel,dialog,main,init,me,project}=ctx
 const panel=el('section','panel'),side=el('div','side')
 const can=['owner','admin'].includes(project?.role)
 const guarded=(...args)=>{const b=button(...args);if(!me.risk){b.disabled=true;b.title='当前私有入口未接通 IPRC 安全验证'}return b}
 const tabs=[['documents','索引文档','doc'],['search','测试搜索','search'],['assistant','AI 助手','spark'],['sources','数据源','source'],['stats','搜索分析','chart'],['evaluate','质量评估','check'],['settings','搜索设置','gear'],['keys','接入密钥','key'],['members','项目成员','user']]
 let active='documents',round=0
 function form(title,fields,save,action='保存'){
  const f=el('form','stack',...fields)
  const submit=el('button','primary',action);submit.type='submit';f.append(submit)
  f.onsubmit=async e=>{e.preventDefault();submit.disabled=true;try{const v=Object.fromEntries(new FormData(f));const keep=await save(v);if(!keep){dialog.close();toast('已保存');show(active)}}catch(e){fail(e)}finally{submit.disabled=false}}
  modal(title,f)
 }
 const parse=s=>s.split(/[\n,，]/).map(x=>x.trim()).filter(Boolean)
 const fmt=n=>n?new Date(n*1000).toLocaleString():'—'
 const entry=(name,sub,...actions)=>el('div','entry',el('div','',el('strong','',name),sub?el('p','',sub):null),el('div','inline',...actions))
 const bar=(title,...buttons)=>el('div','section-head',el('h2','',title),el('div','inline',...buttons))
 const metrics=items=>el('div','metric',...items.map(([k,v])=>el('div','',el('b','',String(v)),el('span','',k))))
 // Adapted from the authorized IPRC Web V3 fullscreen integration.
  const global=window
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
  // One full-viewport hosted dialog, with a local close button until it announces readiness.
  function openHostedVerification(session) {
    const url=new URL(session.url);
    if (url.origin!=='https://iprc.wawacm.com'||url.pathname!=='/verify') throw Error('验证地址不正确');
    const params=new URLSearchParams(url.hash.slice(1));
    if (params.get('id')!==session.session_id||!params.get('ticket')) throw Error('验证凭据已失效');
    params.set('embed',location.origin);
    url.hash=params.toString();
    return new Promise((resolve,reject)=>{
      const root=document.createElement('div'), frame=document.createElement('iframe'), close=document.createElement('button');
      const previous=document.activeElement;
      root.setAttribute('role','dialog');
      root.setAttribute('aria-modal','true');
      root.setAttribute('aria-label','安全验证');
      root.style.cssText='position:fixed;inset:0;z-index:2147483646;background:transparent';
      frame.style.cssText='border:0;display:block;width:100%;height:100%;background:transparent';
      frame.referrerPolicy='no-referrer';
      frame.title='人机验证';
      close.type='button';
      close.textContent='关闭';
      close.style.cssText='position:absolute;right:18px;top:calc(16px + env(safe-area-inset-top));border:0;padding:10px;background:white;color:#475569;border-radius:12px';
      const unlock=lockPage();
      function leave(){finish(Error('验证已取消，请重试。'));}
      let done=false;
      const timer=setTimeout(()=>finish(Error('验证已超时，请重试')),300000);
      function finish(error,result) {
        if(done)return;
        done=true;
        clearTimeout(timer);
        global.removeEventListener('message',message);
        global.removeEventListener('pagehide',leave);
        root.remove();
        unlock();
        if (previous?.isConnected) previous.focus?.({preventScroll:true});
        if(error)reject(error);else resolve(result);
      }
      function message(event) {
        if (event.origin!==url.origin||event.source!==frame.contentWindow||event.data?.session_id!==session.session_id)return;
        switch(event.data.type) {
          case 'iprc-ready':
            close.hidden=true;
            frame.focus({preventScroll:true});
            break;
          case 'iprc-cancel':finish(Error('验证已取消，请重试。'));break;
          case 'iprc-unavailable':finish(Error('安全验证暂时不可用，请重试。'));break;
          case 'rc-verification':finish(null,event.data);break;
        }
      }
      close.onclick=()=>finish(Error('验证已取消，请重试。'));
      global.addEventListener('message',message);
      root.append(frame,close);
      global.addEventListener('pagehide',leave);
      document.body.appendChild(root);
      frame.src=url.href;
    });
  }
 async function safe(op,payload={}){
  if(!me.risk)throw Error('此操作需要 IPRC 校验。当前私有入口没有已登记的风控凭据或可信公网地址。')
  if(op==='projects/create')payload={project:0,...payload}
  const data={project:project?.id||0,...payload}
  // The hosted V3 page owns the AURA scan and any challenge. No SDK or account data on the CDN.
  const was=dialog.open;if(was)dialog.close()
  try{
   const context={project:data.project,op,payload:data}
   const session=await call('risk/create',{...context,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'})
   const commit=await call('risk/commit',{...context,session_id:session.session_id})
   if(commit.recorded!==true)throw Error('验证尚未登记')
   const proof=await openHostedVerification(session)
   if(!proof.token||proof.session_id!==session.session_id)throw Error('验证已失效')
   return await call(op,{...payload,proof:{session_id:proof.session_id,token:proof.token}})
  }finally{if(was&&!dialog.open)dialog.showModal()}
 }
 function confirm(title,msg,cb){
  modal(title,el('p','',msg),button('确认',async()=>{await cb();dialog.close();toast('操作已提交');show(active)},'primary'))
 }
 const aiStatus=()=>call('ai/status',{project:0})
 function centerLink(text){
  const a=el('a','ai-go',text,icon('arrow',16))
  a.href='https://appsec.wawacm.com/user-center.html?section=ai';a.target='_blank';a.rel='noopener noreferrer';return a
 }
 function observeStatus(root,paint){
  let generation=0
  async function sync(){
   const id=++generation
   paint(null)
   try{
    const result=await aiStatus()
    if(id===generation&&root.isConnected)paint(result)
   }catch(e){if(id===generation&&root.isConnected)paint(null,e)}
  }
  root.refreshAi=sync
  queueMicrotask(sync)
 }
 function accountPanel(){
  const detail=el('div','stack ai-scope')
  modal('AI 账户',detail)
  observeStatus(detail,(d,err)=>{
   const refresh=button('刷新状态',()=>detail.refreshAi())
   if(!d){detail.replaceChildren(note(err?'暂时无法核实 AI 账户，请稍后重试。':'正在核实 AI 账户…'),...(err?[refresh]:[]));return}
   if(d.status==='unbound'){
    detail.replaceChildren(note('还没有共享的 AI 账户。在统一账户中心完成一次绑定，返回后即可使用。'),centerLink('前往统一账户中心'),refresh);return
   }
   const u=d.usage
   detail.replaceChildren(el('strong','',d.name),note('今日已发起 '+u.calls+' 次模型请求，已上报 '+u.units+' 个 Token'+(+u.unreported?'，另有 '+u.unreported+' 次未上报。':'。')))
   if(project?.role&&project.role!=='guest')detail.append(button('打开项目助手',openAssistant,'primary'))
   detail.append(centerLink('在统一账户中心管理'),refresh)
  })
 }
 function assistantBox(){
  const prompt=field('想在「'+project.name+'」里做什么？','prompt','','textarea',{placeholder:can?'搜索团队权限，或给「登录」添加同义词「登入」':'搜索团队权限',maxLength:800,rows:3,required:true})
  const output=el('div','ai-output'),info=el('div','toolbar'),box=el('div','ai-box ai-scope')
  let revision='',previous='',turn=0
  output.setAttribute('aria-live','polite')
  const preview=button('生成预览',async()=>{
   const value=prompt.lastChild.value.trim()
   if(!value){prompt.lastChild.focus();return}
   if(!revision)return
   const request=crypto.randomUUID(),generation=++turn,expected=revision
   output.replaceChildren(note('正在生成操作预览…'))
   let plan
   try{plan=await call('ai/plan',{prompt:value,request,revision,project:project.id})}
   catch(e){if(generation===turn)output.replaceChildren(note(e.message),button('刷新账户状态',()=>box.refreshAi()));return}
   if(generation!==turn||!output.isConnected||revision!==expected||prompt.lastChild.value.trim()!==value)return
   if(!plan.plan){output.replaceChildren(note(plan.answer||'请补充操作信息。'),note('未执行任何操作。'));return}
   const done=button(plan.write?(plan.tool==='remove'?'确认删除并验证':'确认修改并验证'):'确认读取',async()=>{
    if(generation!==turn||expected!==revision)return
    const p={plan:plan.plan,confirm:true,project:project.id}
    const result=plan.write?await safe('ai/apply',p):await call('ai/read',p)
    if(generation!==turn||!output.isConnected||revision!==expected)return
    output.replaceChildren()
    if(plan.write)output.append(el('strong','','操作已提交'),note(plan.preview[0]))
    else if(result.items){
     if(!result.items.length)output.append(note('没有可显示的结果。'))
     for(const item of result.items)output.append(entry((item.title||item.name)+' · #'+item.id,item.excerpt||[item.state,item.paused?'已暂停':''].filter(Boolean).join(' · ')))
    }else output.append(metrics([['搜索',result.searches],['无结果',result.misses],['点击',result.clicks]]))
   },plan.tool==='remove'?'danger':'primary')
   output.replaceChildren(el('h3','','操作预览'),...plan.preview.map(line=>el('p','',line)),...(plan.regression?[regressionView(plan.regression)]:[]),note('仅限当前项目和本次会话，3 分钟内有效。'),el('div','row',done,button('取消',()=>{turn++;output.replaceChildren();prompt.lastChild.focus()})))
  },'primary','arrow')
  prompt.lastChild.addEventListener('input',()=>{turn++;output.replaceChildren()})
  const actions=el('div','toolbar',preview,button('AI 账户',accountPanel))
  const privacy=note('只发送本次指令。文档留在搜索站，锁定内容不会出现在助手结果中。')
  box.append(info,prompt,actions,privacy,output)
  observeStatus(box,(d,err)=>{
   const ready=d?.status==='connected'&&!!d.revision
   revision=ready?d.revision:''
   if(!d||revision!==previous){turn++;output.replaceChildren()}
   if(d&&revision!==previous){prompt.lastChild.value='';previous=revision}
   prompt.hidden=actions.hidden=privacy.hidden=!ready
   prompt.lastChild.disabled=!ready
   if(ready){info.replaceChildren(note('当前 AI 账户 · '+d.name));return}
   const retry=button('刷新状态',()=>box.refreshAi())
   if(d?.status==='unbound')info.replaceChildren(note('尚未在统一账户中心绑定 AI 账户。'),centerLink('前往统一账户中心'),retry)
   else if(err)info.replaceChildren(note('暂时无法核实 AI 账户，请稍后重试。'),retry)
   else info.replaceChildren(note('正在核实 AI 账户…'))
  })
  return box
 }
 function openAssistant(){modal('项目助手',assistantBox())}
 function create(){
  form('新建项目',[field('项目名称','name','','text',{required:true,maxLength:96}),field('英文标识','slug','','text',{placeholder:'product-docs',required:true,pattern:'[a-z][a-z0-9-]{1,58}'}),field('所属空间','tenant','0',[['0','新建独立空间'],...(project?.role==='owner'?[[String(project.tenant),'与当前项目相同']]:[])])],async v=>{
   const r=await safe('projects/create',v);sessionStorage.setItem('project',String(r.id));dialog.close();await init();return true
  },'创建项目')
 }
 async function docs(before=0){
  const batch=await call('documents',{before,summary:true})
  const {items:list,summary:p}=Array.isArray(batch)?{items:batch,summary:await call('projects/info')}:batch
  const head=bar('索引文档',can&&!p.building?guarded('重建索引',()=>confirm('重建索引','旧版本会继续提供查询，完成后自动切换。',()=>safe('rebuild'))):null,can&&list.length?button('导出本页',async()=>{
   const rows=await call('documents/export',{before})
   const file=URL.createObjectURL(new Blob([JSON.stringify(rows,null,2)],{type:'application/json'}))
   const a=el('a');a.href=file;a.download=project.slug+'-documents.json';a.click();setTimeout(()=>URL.revokeObjectURL(file),1500)
  }):null,button('刷新',()=>show(active)))
  const items=list.map(d=>entry(d.title,d.category+' · v'+d.version+' · '+(d.indexed===d.version?'已索引':'排队中'),button('预览',async()=>{
   const row=await call('preview',{id:d.id})
   const link=el('a','','查看原文');link.href=ctx.dest(row.url);link.target='_blank';link.rel='noreferrer noopener'
   const actions=el('div','toolbar',link)
   if(me.login&&row.ai){
    if(!row.ai.source_allowed)actions.append(note('上游文档已禁止 AI 读取'))
    else if(can)actions.append(guarded(row.ai.locked?'允许 AI 读取':'禁止 AI 读取',()=>confirm(row.ai.locked?'允许 AI 读取':'禁止 AI 读取',row.ai.locked?'助手将可在原有权限内读取这篇文档。':'这篇文档对所有项目助手隐藏，普通搜索不受影响。',()=>safe('ai/protect',{id:row.id,version:row.version,locked:!row.ai.locked})),'','lock'))
   }
   if(can&&row.source_kind!=='push')actions.append(button('重新抓取',async()=>{await call('documents/refetch',{id:d.id});dialog.close();toast('已加入队列')}))
   if(can)actions.append(guarded('删除',()=>confirm('删除文档','将从本项目移除这篇文档。',()=>safe('documents/delete',{id:d.id,version:d.version})),'danger'))
   modal(row.title,note([...(row.meta.breadcrumbs||[]),row.visibility,'版本 '+row.version].join(' › ')),el('p','',row.body),actions)
  })))
  return [head,metrics([['文档',p.doc_count],['当前索引','v'+p.live],['状态',p.building?'重建中':'可用']]),...items,list.length===0?note('还没有可见文档。'):null,el('div','toolbar',before?button('返回首页',()=>show(active)):null,list.length===30?button('下一页',()=>show(active,list.at(-1).id)):null)]
 }
 async function addSource(){
  const p=await call('projects/info')
  const approved=Object.entries(p.approved).map(([k,v])=>k+' '+v.join('、')).join('，')
  form('添加数据源',[
   note('项目编号 '+project.id+' · '+(approved?'已批准范围 '+approved:'请先由服务器管理员批准域名和路径。')),
   el('div','pair',field('名称','name','','text',{required:true}),field('类型','kind','web',[['web','网站'],['sitemap','Sitemap'],['rss','RSS / Atom'],['json','JSON'],['url','单网址'],['batch','批量网址'],['push','Push API'] ])),
   field('授权域名，逗号分隔','domains','','text',{required:true,placeholder:'docs.example.com'}),
   field('入口网址，每行一条。Push 可留空','seeds','','textarea'),
   el('div','pair',field('包含路径','include','/'),field('排除路径','exclude','')),
   el('div','pair',field('保留的参数','params','page'),field('分类','category','文档')),
   el('div','pair',field('抓取深度','depth','2','number'),field('最大页数','pages','200','number')),
   el('div','pair',field('总流量上限（MB）','mb','10','number'),field('最长用时（秒）','duration','1800','number')),
   el('div','pair',field('请求间隔（秒）','interval','2','number'),field('并发上限','concurrency','1','number')),
   el('div','pair',field('更新周期（秒，0 为手动）','schedule','0','number'),field('可见范围','visibility','team',[['team','团队成员'],['public','公开查询']])),
   field('抓取标识','ua','WawaSearchBot/1.0'),field('允许的协议','http','0',[['0','仅 HTTPS'],['1','HTTPS 与 HTTP']])
  ],async v=>{for(const k of ['domains','include','exclude','params','seeds'])v[k]=parse(v[k]);v.bytes=+v.mb*1048576;v.http=v.http==='1';await safe('sources/add',v)},'添加')
 }
 function tune(s){
  const c=s.config
  const num=(name,label,min,max)=>field(label,name,c[name],'number',{min,max,required:true})
  form('抓取设置',[
   el('div','pair',num('depth','深度',0,10),num('pages','页数',1,100000)),
   el('div','pair',num('duration','最长用时（秒）',10,86400),num('bytes','总流量（字节）',1024,1073741824)),
   el('div','pair',num('interval','最短间隔（秒）',1,600),num('concurrency','并发上限',1,3)),
   num('schedule','更新周期（秒，0 为手动）',0,2592000),field('抓取标识','ua',c.ua,'text',{required:true,maxLength:100})
  ],async v=>{await safe('sources/configure',{id:s.id,...v})})
 }
 function pages(items,cursor,field='id'){
  if(!cursor&&items.length<100)return null
  return el('div','toolbar',cursor?button('返回首页',()=>show(active)):null,items.length===100?button('下一页',()=>show(active,items.at(-1)[field])):null)
 }
 async function sources(before=0){
  const items=await call('sources',{before})
  return [bar('数据源',button('刷新',()=>show(active)),can?guarded('添加',addSource,'primary','plus'):null),...items.map(s=>{
   if(s.state==='withdrawn')return entry(s.name,'授权已撤销 · 已停止收录')
   const c=s.config;const status=s.paused?'已暂停':({idle:'待启动',running:'抓取中',failed:'有失败项',truncated:'已达页数上限',complete:'已完成'}[s.state]||s.state)
   return entry(s.name,(s.kind==='push'?'#'+s.id+' · ':'')+status+' · '+s.kind.toUpperCase()+' · '+s.fetched+'/'+s.queued+' · '+c.domains.join(', '),button('详情',async()=>{
    const jobs=await call('jobs',{id:s.id})
    const history=el('div','stack')
    function renderJobs(rows){
     history.append(...rows.map(j=>entry(new URL(j.url).pathname,(j.reason||j.status)+' · 尝试 '+j.attempts+' 次')))
     if(rows.length===60){
      const more=button('更早的任务',async()=>{
       const older=await call('jobs',{id:s.id,before:rows.at(-1).id})
       history.replaceChildren();renderJobs(older)
      })
      history.append(more)
     }
     if(rows!==jobs)history.append(button('最新任务',()=>{history.replaceChildren();renderJobs(jobs)}))
    }
    renderJobs(jobs)
    const limits=s.kind==='push'?note('仅通过绑定此数据源的写入密钥接收文档。'):el('div','',
      note('已收取 '+(s.bytes_in/1024).toFixed(1)+' KiB / '+(c.bytes/1048576).toFixed(1)+' MiB · 最多 '+c.pages+' 页'),
      note('深度 '+c.depth+' · 每 '+c.interval+' 秒 · 并发 '+c.concurrency+' · 最长 '+c.duration+' 秒'),
      note(c.schedule?'下一轮 '+fmt(s.next_run):'手动更新'),can&&s.state!=='running'?guarded('抓取设置',()=>tune(s)):null)
    modal(s.name,note('允许 '+c.domains.join('、')+' '+c.include.join('，')+'　排除 '+(c.exclude.join('，')||'无')),limits,history)
   }),can?button(s.paused?'恢复':'暂停',async()=>{await call('sources/pause',{id:s.id,paused:!s.paused});await show(active)}):null,can&&!s.paused&&s.state!=='running'&&s.kind!=='push'?button('抓取',async()=>{await call('sources/start',{id:s.id});await show(active)}):null)
  }),pages(items,before),!items.length?note(before?'已到列表末尾。':'添加站点或 Push 数据源后，就可以开始收录。'):null]
 }
 function regressionView(r){
  const wrap=el('section','regression')
  wrap.setAttribute('aria-label','常用词影响')
  const risk=r.warnings.length
  const headline=!r.sample?'暂无常用词可比较':risk?risk+' 个常用词的结果可能变差':
   r.partial||r.limited?'仅完成部分检查':!r.compared?'常用词的匹配范围不变':'前 5 条结果未发现退步'
  wrap.append(el('strong',risk?'danger':'',headline))
  if(!r.sample){
   wrap.append(el('div','reg-detail','近 30 天内，公开统计词至少被搜索 3 次才会列入。'))
   return wrap
  }
  wrap.append(el('div','reg-detail','近 30 天 · 已检查 '+r.checked+'/'+r.sample+' 个常用词'+(r.ai?' · 仅限允许 AI 读取的公开文档':' · 仅公开结果')))
  if(r.partial)wrap.append(el('div','reg-detail danger','已到检查时限，剩余词尚未比较。'))
  if(r.limited)wrap.append(el('div','reg-detail','部分查询达到检索上限，仅比较可见排名。'))
  for(const [i,w] of r.warnings.entries()){
   const line=el('summary','',el('b','',w.term),el('span','',w.times+' 次搜索'),el('span','danger',w.empty?'将无结果':w.losses.length+' 条受影响'))
   const detail=el('details','reg-change',line)
   detail.open=i===0
   for(const hit of w.losses){
    const after=hit.kind==='lower'?'第 '+hit.to+' 位':hit.kind==='outside'?'前 20 未见':'不再匹配'
    detail.append(el('div','reg-hit',el('span','',hit.title),el('span','reg-rank','第 '+hit.from+' 位 → '+after)))
   }
   wrap.append(detail)
  }
  return wrap
 }
 function reviewChange(title,description,payload,confirmLabel,commit,valid=()=>true){
  const content=el('div','stack')
  content.setAttribute('aria-live','polite')
  const cancel=button('取消',()=>dialog.close())
  const current=()=>dialog.open&&content.isConnected&&valid()
  const load=async()=>{
   content.replaceChildren(note('正在比较常用词的公开结果…'),cancel)
   try{
    const report=await call('quality/regression',{project:project.id,...payload})
    if(!current())return
    const apply=guarded(confirmLabel,async()=>{
     if(!current())return
     await commit(report.epoch)
     dialog.close()
    },'primary')
    content.replaceChildren(regressionView(report),note(description),el('div','row',apply,cancel))
   }catch(e){if(current())content.replaceChildren(note(e.message),el('div','row',button('重试',load),cancel))}
  }
  modal(title,content)
  load()
 }
 let statsDays=30,dates=null
 function trendView(data){
  if(!data.daily)return null
  const rows=data.daily,max=Math.max(1,...rows.map(r=>r.misses))
  const svg=(name,attrs)=>{const x=document.createElementNS('http://www.w3.org/2000/svg',name);for(const [k,v] of Object.entries(attrs))x.setAttribute(k,v);return x}
  const chart=svg('svg',{viewBox:'0 0 600 126',width:'100%',role:'img','aria-label':'每日无结果次数，按日期从左到右'})
  const w=600/rows.length
  rows.forEach((r,i)=>{
   const height=Math.max(2,94*r.misses/max),width=Math.min(38,w*.72)
   const bar=svg('rect',{x:i*w+(w-width)/2,y:120-height,width,height,rx:Math.min(5,height/2),fill:'var(--blue, #0071e3)',opacity:r.misses?1:.2})
   const label=svg('title',{});label.textContent=r.day+' · '+r.misses+' 次无结果'
   bar.append(label);chart.append(bar)
   if(rows.length<=7||r.misses===max&&rows.findIndex(v=>v.misses===max)===i){
    const n=svg('text',{x:Math.max(30,Math.min(570,i*w+w/2)),y:Math.max(18,113-height),'text-anchor':'middle',fill:'currentColor','font-size':19})
    n.textContent=String(r.misses);chart.append(n)
   }
  })
  const details=el('details','',el('summary','',data.since+' 至 '+data.until+' · 每日明细'),
   ...rows.map(r=>entry(r.day,r.misses+' 次无结果 / '+r.searches+' 次搜索')))
  return el('section','stack',el('h3','','无结果趋势'),chart,details)
 }
 async function stats(page=1){
  const data=await call('statistics',{project:project.id,days:statsDays,page,trend:true,...dates})
  const {rows,totals:a,missing,undo}=data
  const range=field('统计时段','period',dates?'custom':String(data.days),[['1','今天'],['7','近 7 天'],['14','近 14 天'],['30','近 30 天'],...(data.daily?[['custom','自选日期']]:[])])
  const dateProps={min:data.min,max:data.today}
  const from=field('开始日期','from',data.since,'date',dateProps),to=field('结束日期','to',data.until,'date',dateProps)
  const custom=el('div','',el('div','pair',from,to),el('div','row',button('应用日期',()=>{
   const start=from.lastChild.value,end=to.lastChild.value
   if(!start||!end||start<data.min||end>data.today||start>end)throw Error('请选择最近 31 天内有效的起止日期')
   dates={from:start,to:end};show('stats',1)
  },'primary')))
  custom.firstChild.style.marginBottom='12px';custom.style.marginBottom='18px'
  custom.hidden=!dates
  range.lastChild.onchange=()=>{
   if(range.lastChild.value==='custom'){custom.hidden=false;from.lastChild.focus();return}
   dates=null;statsDays=Number(range.lastChild.value);show('stats',1)
  }
  const download=data.daily?button('下载匿名汇总',async btn=>{
   const report=await call('statistics',{project:project.id,download:true,from:data.since,to:data.until})
   if(!btn.isConnected||!Array.isArray(report.daily))return
   const lines=['日期 (UTC),搜索次数,无结果次数,点击次数']
   for(const row of report.daily){
    if(!/^\d{4}-\d\d-\d\d$/.test(row.day)||![row.searches,row.misses,row.clicks].every(v=>Number.isSafeInteger(v)&&v>=0))throw Error('汇总格式错误，请重试')
    lines.push([row.day,row.searches,row.misses,row.clicks].join(','))
   }
   const url=URL.createObjectURL(new Blob(['\ufeff'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'}))
   const a=el('a');a.href=url;a.download='search-'+data.since+'-'+data.until+'.csv'
   a.click();setTimeout(()=>URL.revokeObjectURL(url),1500)
  }):null
  const header=bar('公开搜索',range,download)
  const actions=el('div','inline')
  if(page>1)actions.append(button('上一页',()=>show('stats',page-1)))
  if(data.more)actions.append(button('下一页',()=>show('stats',page+1)))
  const entries=missing.map(x=>entry(x.term,x.misses+' 次无结果 · 最近 '+x.last_miss+(x.early!=null&&x.recent!=null?' · 前后各 '+data.half+' 天 '+x.early+' → '+x.recent:''),button('试搜',()=>trial(x.term),'','search'),can?button('加入测试集',()=>evaluationForm(x.term),'','plus'):null))
  const rollback=undo&&can?entry('最近添加的同义词',undo.term+' ↔ '+undo.word,guarded('撤回',()=>{
   reviewChange('撤回同义词','将移除「'+undo.term+'」与「'+undo.word+'」这次新增的关联。',{id:undo.id},'确认撤回并验证',async epoch=>{
    await safe('quality/undo',{id:undo.id,epoch,confirm:true,project:project.id})
    toast('已撤回');show('stats',page)
   })
  })):null
  return [header,custom,metrics([['搜索次数',a.searches],['零结果',a.misses],['点击率',+a.searches?(100*a.clicks/a.searches).toFixed(1)+'%':'—']]),
   trendView(data),bar('无结果查询',actions),rollback,...entries,
   entries.length?null:note('所选时段暂无可显示的查询。'),
   note('按 UTC 日期统计。仅显示公开统计词，所选时段内至少搜索 3 次。'),
   el('h3','','热门关键词'),...rows.map(x=>entry(x.term,x.times+' 次搜索 · '+x.clicks+' 次点击')),rows.length?null:note('可在搜索设置中添加公开统计词。')]
 }
 function trial(term){
  const content=el('div','stack'),result=el('div','quality-result')
  result.setAttribute('aria-live','polite')
  const summary=(title,d)=>el('section','quality-sample',el('strong','',title+' · '+d.total+(d.limited?'+':'')+' 条'),
   ...d.titles.map(t=>el('p','',t)))
  let revision=0
  const load=async()=>{
   const id=++revision
   result.replaceChildren(note('正在试搜…'))
   try{
    const r=await call('quality/preview',{term,project:project.id})
    if(id!==revision||!content.isConnected||!dialog.open)return
    result.replaceChildren(summary('当前公开结果',r.before))
   }catch(e){if(id===revision)result.replaceChildren(note(e.message),button('重试',load))}
  }
  content.append(result)
  if(can){
   const word=field('添加同义词','word','','text',{placeholder:'输入希望一起搜索的词',maxLength:24,required:true})
   const compare=button('预览效果',async()=>{
    const value=word.lastChild.value.trim()
    if(!value){word.lastChild.focus();return}
    const id=++revision
    save.replaceChildren();result.replaceChildren(note('正在比较公开结果…'))
    try{
     const r=await call('quality/preview',{project:project.id,term,word:value})
     if(id!==revision||!content.isConnected||!dialog.open)return
     result.replaceChildren(summary('当前',r.before),summary('添加后',r.after))
     const commit=guarded('确认保存并验证',async()=>{
      if(id!==revision||!content.isConnected||!dialog.open)return
      const saved=await safe('quality/save',{project:project.id,plan:r.plan,confirm:true})
      if(!saved.ok)throw Error('保存未完成')
      dialog.close();toast('已添加同义词，可在搜索分析中撤回');show('stats')
     },'primary')
     save.replaceChildren(regressionView(r.regression),commit)
    }catch(e){if(id===revision)result.replaceChildren(note(e.message),button('重新试搜',load))}
   })
   const save=el('div','stack')
   word.lastChild.oninput=()=>{revision++;save.replaceChildren();result.replaceChildren(note('预览不会改变正式结果。'))}
   word.lastChild.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();compare.click()}}
   content.append(word,el('div','row',compare,button('取消',()=>dialog.close())),save)
  }
  modal('试搜「'+term+'」',content)
  load()
 }
 function evaluationForm(phrase='',original=null){
  const editing=original!==null
  const term=field('重点查询','phrase',phrase,'text',{required:true,maxLength:80,readOnly:editing})
  const expected=field('期望文档网址','expected',original||'','url',{required:true,maxLength:2048,placeholder:'https://…'})
  const picks=el('div','eval-picks')
  const choose=button('从索引中选择',async()=>{
   let stamp=0
   async function page(before=0){
    const id=++stamp
    picks.replaceChildren(note('正在读取索引文档…'))
    try{
     const rows=await call('documents',{project:project.id,before})
     if(id!==stamp||!picks.isConnected)return
     picks.replaceChildren(...rows.map(d=>button(el('span','',el('strong','',d.title),el('small','',d.url)),()=>{
      expected.lastChild.value=d.url;picks.replaceChildren();expected.lastChild.focus()
     },'eval-pick')))
     if(!rows.length)picks.append(note('没有更多可见文档。'))
     if(before)picks.append(button('返回首页',()=>page()))
     if(rows.length===30)picks.append(button('下一页',()=>page(rows.at(-1).id)))
     picks.scrollTop=0
    }catch(e){picks.replaceChildren(note(e.message),button('重试',()=>page(before)))}
   }
   await page()
  })
  form(editing?'修改期望结果':'加入测试集',[term,expected,el('div','inline',choose),picks],async v=>{
   await call('evaluate/save',{...v,original,project:project.id})
   dialog.close();toast('已保存到重点查询');await show('evaluate');return true
  },'保存查询')
 }
 function position(x){
  if(!x)return '未测试'
  if(x.empty)return '零结果'
  return x.rank?'第 '+x.rank+' 位':(x.limited?'前十未见 · 候选受限':'前十未见')
 }
 function trend(row){
  const a=row.previous,b=row.current
  if(!a||!b)return ''
  const weight=x=>x.rank??(x.empty?12:11)
  return weight(a)<weight(b)?'下降':weight(a)>weight(b)?'改善':'持平'
 }
 async function evaluate(){
  let rows=await call('evaluate',{project:project.id}),running=false
  const root=el('div','evaluation'),result=el('div'),status=el('p','note'),changes=el('div','toolbar')
  status.setAttribute('role','status')
  const filter=field('显示','delta','all',[['all','全部查询'],['changed','有变化'],['down','排名下降'],['miss','未进前十']])
  filter.lastChild.onchange=paint
  const add=can?button('添加查询',()=>evaluationForm(),'','plus'):null
  const run=button('批量试搜',async()=>{
   if(running)return
   running=true
   const abort=new AbortController()
   const stop=button('停止',()=>abort.abort())
   changes.replaceChildren(stop)
   status.textContent='正在试搜 0 / '+rows.length
   if(add)add.disabled=true
   result.inert=true
   let cursor=null
   try{
    do{
     const next=await call('evaluate/run',{project:project.id,cursor},abort.signal)
     if(!root.isConnected||abort.signal.aborted)return
     cursor=next.cursor
     status.textContent='正在试搜 '+next.done+' / '+next.total
     if(cursor===null)rows=next.rows
    }while(cursor)
    filter.lastChild.value='all';paint()
   }catch(e){
    if(!root.isConnected)return
    status.textContent=e.name==='AbortError'?'已停止。刷新可查看最近完成的结果。':e.message
   }finally{
    running=false;result.inert=false;if(add)add.disabled=false
    changes.replaceChildren(filter)
   }
  },'primary','search')
  function paint(){
   const complete=rows.filter(r=>r.current),first=complete.filter(r=>r.current.rank===1).length
   const down=complete.filter(r=>trend(r)==='下降').length,empty=complete.filter(r=>r.current.empty).length
   const last=Math.max(0,...complete.map(r=>r.current.at))
   status.textContent=last?'上次试搜 '+fmt(last)+' · 已测 '+complete.length+' / '+rows.length:'按当前账号的可见范围检查前十条结果，不计入搜索统计。'
   const selected=rows.filter(r=>{
    switch(filter.lastChild.value){
     case 'changed':return ['下降','改善'].includes(trend(r))
     case 'down':return trend(r)==='下降'
     case 'miss':return r.current&&!r.current.rank
     default:return true
    }
   })
   result.replaceChildren()
   if(complete.length)result.append(metrics([['首位命中',first],['零结果',empty],['排名下降',down]]))
   for(const row of selected){
    const delta=trend(row)
    const detail=el('div','eval-meta',el('strong','',row.phrase),el('p','',row.title))
    const line=el('div','eval-position',row.previous?position(row.previous)+' → ':null,position(row.current))
    if(delta)line.append(el('span',delta==='下降'?'danger':delta==='改善'?'improved':'',delta))
    else if(row.current)line.append(el('span','','首次试搜'))
    detail.append(line)
    const actions=can?el('div','inline',button('修改期望',()=>evaluationForm(row.phrase,row.expected)),
     button('移除',()=>confirm('移除重点查询','从测试集中移除「'+row.phrase+'」？文档和线上排序会保留。',()=>call('evaluate/remove',{project:project.id,phrase:row.phrase,original:row.expected,confirm:true})),'danger')):null
    result.append(el('div','entry eval-row',detail,actions))
   }
   if(!selected.length)result.append(note(rows.length?'没有符合筛选条件的查询。':can?'添加一条重点查询，或从搜索分析的无结果列表中选择。':'管理员还没有添加可见的重点查询。'))
  }
  changes.append(filter);changes.hidden=!rows.length
  root.append(bar('重点查询',add,rows.length?run:null),status,changes,result)
  paint();return [root]
 }
 function sharing(p){
  if(!can||p.id!==project.id||p.settings.listed!==true)return []
  const url=new URL('/search?project='+project.id+'&public=1',location.origin)
  const snippet='<a data-search-project href="'+url.href.replace('&','&amp;')+'" rel="noreferrer noopener" target="_blank">站内搜索</a>\n<script defer src="https://newcdnjs.wawacm.com/search/releases/launch-d7a5a04d086c8324/launch.js" integrity="sha384-FEVowDqvL9uXrZgqdPK5yoaLRInQm3UfjNNrm8EAlVYmmhn0HNKdjkFtWb/SWgoA" crossorigin="anonymous"></script>'
  const box=el('textarea')
  box.readOnly=true;box.rows=2;box.value=url.href;box.setAttribute('aria-label','分享内容')
  const preview=el('input')
  preview.type='search';preview.maxLength=80;preview.placeholder='输入关键词，以访客身份试搜'
  preview.autocomplete='off';preview.setAttribute('aria-label',preview.placeholder)
  const open=()=>{
   const u=new URL(url)
   if(preview.value.trim())u.hash=new URLSearchParams({q:preview.value.trim()}).toString()
   window.open(u.href,'_blank','noopener,noreferrer')
  }
  preview.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229){e.preventDefault();open()}}
  const copy=async(value,label)=>{
   box.value=value;box.rows=value===snippet?5:2
   try{await navigator.clipboard.writeText(value);toast(label+'已复制')}
   catch{box.focus();box.select();toast('已选中，请手动复制')}
  }
  return [bar('分享公开搜索'),el('div','stack',el('div','inline',preview,button('预览',open,'primary','search')),box,
   el('div','inline',button('复制链接',()=>copy(url.href,'链接')),button('复制嵌入代码',()=>copy(snippet,'嵌入代码'))),
   note('建站器可直接引用链接，或将代码放入 HTML 区块。只显示公开文档。'))]
 }

 async function settings(){
  const p=await call('projects/info'),c=p.settings
  const lines=obj=>Object.entries(obj||{}).map(([k,v])=>k+' = '+(Array.isArray(v)?v.join(', '):v)).join('\n')
  const f=el('form','stack',
   el('div','pair',field('标题权重','titleWeight',c.titleWeight,'number',{min:1,max:50}),field('正文权重','bodyWeight',c.bodyWeight,'number',{min:1,max:50})),
   field('同义词，每行一组','synonyms',lines(c.synonyms),'textarea',{placeholder:'登录 = 登入, sign in'}),
   field('置顶文档，每行一条','pins',lines(c.pins),'textarea',{placeholder:'入门 = https://docs.example.com/start'}),
   field('停用词','stop',(c.stop||[]).join(', ')),
   field('公开统计词，留空仅统计总量','analyticsTerms',(c.analyticsTerms??Object.entries(c.synonyms||{}).flatMap(([term,group])=>[term,...group])).join(', '),'textarea'),
   field('允许嵌入的 HTTPS 来源','origins',(c.origins||[]).join('\n'),'textarea'),
   field('访客入口','listed',c.listed?'yes':'no',[['no','仅使用查询密钥'],['yes','允许站内访客查看公开文档']]))
  const feedback=field('无结果时的回声公开板链接','feedback',c.feedbackBoard?'https://vote.wawacm.com/?board='+c.feedbackBoard:'','url',{maxLength:100,placeholder:'https://vote.wawacm.com/?board=1'})
  const board=()=>{
   const value=feedback.lastChild.value.trim()
   if(!value)return 0
   const m=/^https:\/\/vote[.]wawacm[.]com\/\?board=([1-9]\d{0,8})(?:&new=1)?$/.exec(value)
   if(!m)throw Error('请使用 https://vote.wawacm.com/?board=编号 的公开板链接')
   return Number(m[1])
  }
  if(can){
   const holder=el('div','',el('div','stack',feedback,el('div','inline',button('预览反馈板',()=>{
    const n=board();if(!n)throw Error('请先填写公开板链接')
    window.open('https://vote.wawacm.com/?board='+n+'&new=1','_blank','noopener,noreferrer')
   }),button('移除链接',()=>{feedback.lastChild.value='';feedback.lastChild.focus();toast('保存设置后撤销入口')})),note('仅访客无结果时显示。保存后生效，关闭访客入口会移除链接。')))
   const sync=()=>{holder.hidden=f.elements.listed.value!=='yes'}
   f.elements.listed.onchange=sync;sync();f.append(holder)
  }
  if(can&&me.risk)f.append(guarded('保存设置',async()=>{
   const v=Object.fromEntries(new FormData(f))
   const pairs=(s,multi)=>Object.fromEntries(s.split('\n').filter(x=>x.trim()).map(line=>{const i=line.indexOf('=');if(i<1)throw Error('请用等号连接关键词和内容');const value=line.slice(i+1).trim();return [line.slice(0,i).trim(),multi?parse(value):value]}))
   const settings={...v,synonyms:pairs(v.synonyms,true),pins:pairs(v.pins,false),stop:parse(v.stop),analyticsTerms:parse(v.analyticsTerms),origins:parse(v.origins),listed:v.listed==='yes'}
   delete settings.feedback
   const selected=settings.listed?board():0
   const change=selected===(c.feedbackBoard||0)?{}:{feedbackBoard:selected}
   const commit=async epoch=>{
    await safe('settings/save',{settings,epoch,project:project.id,...change})
    toast('已保存');show('settings')
   }
   if(lines(settings.synonyms)===lines(c.synonyms))return commit(p.epoch)
   const original=JSON.stringify(v)
   reviewChange('同义词变更预览','仅比较同义词。确认后会保存本页所有设置。',{synonyms:settings.synonyms,epoch:p.epoch},'确认保存并验证',commit,
    ()=>f.isConnected&&JSON.stringify(Object.fromEntries(new FormData(f)))===original)
  },'primary'))
  else f.querySelectorAll('textarea,input,select').forEach(x=>x.disabled=true)
  if(can&&me.risk)f.elements.synonyms.oninput=()=>{f.lastChild.textContent=f.elements.synonyms.value===lines(c.synonyms)?'保存设置':'预览并保存'}
  f.onsubmit=e=>e.preventDefault()
  return [...sharing(p),bar('搜索设置'),f]
 }
 function issuedKey(key){
  const template=document.querySelector('#widget-template')?.content.textContent
  const embed=template&&/^sq_[a-f0-9]{64}$/.test(key)
  const preview=el('pre','',key),notice=el('div','note')
  notice.setAttribute('role','status');notice.hidden=true
  async function copy(text,label){
   notice.hidden=false
   try{await navigator.clipboard.writeText(text);notice.textContent=label+'已复制'}
   catch{
    preview.textContent=text
    const range=document.createRange();range.selectNodeContents(preview)
    const selection=getSelection();selection.removeAllRanges();selection.addRange(range)
    notice.textContent='已选中，请手动复制'
   }
  }
  const actions=el('div','toolbar',button('复制密钥',()=>copy(key,'密钥')))
  if(embed){
   const mode=el('select');mode.setAttribute('aria-label','嵌入方式')
   for(const [value,label] of [['dialog','弹窗'],['inline','行内'],['page','搜索页']])mode.append(new Option(label,value))
   actions.append(mode,button('复制嵌入代码',()=>copy(template.replace('项目编号',String(project.id)).replace('sq_查询密钥',key).replace('data-mode="dialog"','data-mode="'+mode.value+'"'),'嵌入代码'),'primary'))
  }
  modal('请立即保存密钥',note(embed?'仅显示一次。请在搜索设置中登记嵌入页面的 HTTPS 来源。':'仅显示一次。写入密钥请保存在服务器。'),preview,actions,notice)
  dialog.addEventListener('close',()=>{
   preview.remove();actions.remove();notice.remove()
   if(panel.isConnected)show(active)
  },{once:true})
 }
 async function keys(before=0){
  const list=await call('keys',{before})
  return [bar('接入密钥',guarded('新建密钥',async()=>{
   const first=await call('sources')
   const sources=first.filter(s=>s.kind==='push'&&s.state!=='withdrawn')
   form('新建密钥',[field('名称','label','站内搜索'),field('用途','scope','search',[['search','仅查询公开内容'],['push','写入指定数据源']]),field('查询分类，留空表示不限','category'),first.length===100?field('Push 数据源编号','source','','number',{min:1,placeholder:'仅写入时填写'}):field('Push 数据源','source','',[['','仅写入时选择'],...sources.map(s=>[s.id,s.name])]),el('div','pair',field('每分钟请求数','rpm','60','number'),field('有效天数','days','30','number'))],async v=>{
    const result=await safe('keys/create',v);issuedKey(result.key);return true
   },'生成密钥')
  },'primary','plus')),note('项目编号 '+project.id+' · 查询密钥只能搜索本项目的公开文档。'),...list.map(k=>entry(k.label,k.scope+' · '+k.rpm+' 次/分 · '+(k.revoked?'已撤销':fmt(k.expires)),!k.revoked?guarded('撤销',()=>confirm('撤销密钥','使用此密钥的调用将立即失效。',()=>safe('keys/revoke',{id:k.id})),'danger'):null)),pages(list,before)]
 }
 async function members(after=''){
  const list=await call('members',{after})
  const edit=(s='',r='reader')=>form('项目成员',[field('AppSec 用户编号','subject',s,'text',{required:true,readOnly:!!s}),field('权限','role',r,[['reader','只读'],['editor','编辑'],['admin','管理'],['remove','移除']])],async v=>{await safe('members/change',v)})
  return [bar('项目成员',project.role==='owner'?guarded('添加成员',()=>edit(),'primary','plus'):null),...list.map(m=>entry(m.subject,({owner:'所有者',reader:'只读',editor:'编辑',admin:'管理员'})[m.role],project.role==='owner'&&m.role!=='owner'?guarded('修改',()=>edit(m.subject,m.role)):null)),pages(list,after,'subject')]
 }
 async function show(key,cursor,restored=null){
  const generation=++round;active=key;document.onkeydown=null
  for(const b of side.children)b.setAttribute('aria-current',b.dataset.key===key?'page':'false')
  panel.replaceChildren(el('div','pending','正在加载…'))
  if(key==='assistant'){panel.replaceChildren(bar('AI 助手'),assistantBox());return}
  if(key==='search'){panel.replaceChildren();searchPanel(panel,null,restored);return}
  try{const data=await ({documents:docs,sources,stats,evaluate,settings,keys,members})[key](cursor)
   if(generation===round)panel.replaceChildren(...data.filter(Boolean))
  }catch(e){if(generation===round)panel.replaceChildren(state('无法加载',e.message,button('重试',()=>show(key))))}
 }
 function run(restored=null){
  if(!me.user||!['admin','owner','editor'].includes(project.role)){
   if(!me.user&&me.login){
    main.append(state('登录云亦搜索','使用统一通行证管理项目、数据源和搜索组件。',button('使用 AppSec 登录',()=>location.assign('/auth/login'),'primary'),'lock'))
   }else if(me.user&&project.role==='reader'&&me.login){
    main.append(scope(),bar('AI 助手'),assistantBox())
   }else if(me.user&&me.risk){
    main.append(scope(),state('创建你的第一个搜索项目','填写项目名称，再添加已授权的网站或文档。',button('创建项目',create,'primary','plus'),'book'))
   }else main.append(scope(),state('需要项目管理权限',me.login?'暂时无法验证当前来源。':'访客可以检索公开示例文档。',button('返回搜索',()=>location.assign('/search'),'primary'),'lock'))
   return
  }
  for(const [key,name,symbol] of tabs){
   if(key==='assistant'&&!me.login)continue
   if(['keys','members'].includes(key)&&!can)continue
   const b=button(name,()=>show(key),'',symbol);b.dataset.key=key;side.append(b)
  }
  main.append(scope())
  if(can&&!me.risk)main.append(note('此入口未接通 IPRC。需要安全验证的操作已停用。'))
  main.append(el('div','shell',side,panel))
  show(restored?'search':active,undefined,restored)
 }
 return {run,create,accountPanel,openAssistant}
}

function tools(){return consoleTools({el,icon,button,field,modal,note,call,request,toast,fail,state,scope,searchPanel,dialog,main,init,me,project,dest})}
function newProject(){tools().create()}
function dashboard(restored){tools().run(restored)}
init()

}
