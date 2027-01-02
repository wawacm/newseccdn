'use strict'
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>Array.from(r.querySelectorAll(s))
const assetName=name=>name+(window.VoteAssets.version||'?v='+window.VoteAssets.base.split('/').at(-2))
const staticURL=name=>window.VoteAssets?window.VoteAssets.base+assetName(name):'/'+name
const root=$('#app'),modal=$('#modal'),toast=$('#toast')
const esc=v=>String(v??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]))
const icon=(name,size=18)=>`<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]||''}</svg>`
const b=(action,content,cl='',id='',label='')=>`<button type="button" class="${cl}" data-act="${action}" data-id="${esc(id)}" ${label?`title="${esc(label)}" aria-label="${esc(label)}"`:''}>${content}</button>`
const tit=(ic,text)=>icon(ic)+`<span>${esc(text)}</span>`
const form=(name,body,submit='保存',cl='')=>`<form data-form="${name}" class="${cl}">${body}<div class="actions"><button class="primary" type="submit">${submit}</button></div></form>`
const label=(text,field,cl='')=>`<label class="field ${cl}"><span>${text}</span>${field}</label>`
const input=(name,value='',placeholder='',max=140,req=false,type='text')=>`<input type="${type}" name="${name}" value="${esc(value)}" placeholder="${esc(placeholder)}" maxlength="${max}" ${req?'required':''}>`
const area=(name,value='',ph='',max=8000,rows=5)=>`<textarea required rows="${rows}" maxlength="${max}" name="${name}" placeholder="${esc(ph)}">${esc(value)}</textarea>`
const options=(pairs,sel)=>pairs.map(([v,k])=>`<option value="${esc(v)}" ${String(v)===String(sel)?'selected':''}>${esc(k)}</option>`).join('')
const select=(name,pairs,sel='',attr='')=>`<select name="${name}" ${attr}>${options(pairs,sel)}</select>`
const check=(name,text,on=false,v='1')=>`<label class="check"><input type="checkbox" name="${name}" value="${esc(v)}" ${on?'checked':''}>${esc(text)}</label>`
const shortTime=new Intl.DateTimeFormat('zh-CN',{month:'long',day:'numeric'})
const longTime=new Intl.DateTimeFormat('zh-CN',{year:'numeric',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false})
const date=t=>shortTime.format(t*1000)
const fullDate=t=>longTime.format(t*1000)
const ago=t=>{const d=Math.max(0,Date.now()/1000-t);return d<60?'刚刚':d<3600?Math.floor(d/60)+' 分钟前':d<86400?Math.floor(d/3600)+' 小时前':d<604800?Math.floor(d/86400)+' 天前':date(t)}
const statusIcons={pending:'Clock3',accepted:'CircleDashed',planned:'CircleDot',building:'CircleGauge',testing:'CircleEllipsis',released:'CircleCheck',declined:'CircleX',duplicate:'GitMerge'}
const status=(st,cl='')=>`<span class="state ${st} ${cl}">${icon(statusIcons[st],14)}${esc(ctx.states[st])}</span>`
const catName=id=>ctx.categories.find(c=>c.id===+id)?.name||(ctx.active_category?.id===+id?ctx.active_category.name:'')
function categoryField(i){
 const active=i?.category||category,pairs=ctx.categories.map(c=>[c.id,c.name])
 if(active&&!pairs.some(([id])=>id===active))pairs.unshift([active,i?.category_name||catName(active)])
 const field=label('分类',select('category',pairs,active))
 return !ctx.more_categories?field:`<div class="category-field">${field}${b('findCategory','查找其他分类','subtle')}<div class="field-lookup" hidden></div></div>`
}
const flows=()=>ctx.board.flow.filter(x=>x!=='duplicate').map(st=>[st,ctx.states[st]])
const member=()=>!!ctx.me&&ctx.role!=='guest',staff=()=>['admin','editor','moderator'].includes(ctx.role),editor=()=>['admin','editor'].includes(ctx.role),admin=()=>ctx.role==='admin'
const split=s=>s.split(/[,，、\n]+/).map(x=>x.trim()).filter(Boolean)
const counts=st=>+(ctx.counts.find(c=>c.status===st)?.qty||0)
const modes={board:'反馈广场',mine:'我的反馈',follow:'我的关注',road:'产品路线图',changes:'更新日志',inbox:'消息通知',admin:'管理中心',review:'内容审核',kanban:'需求看板'}
const roles={admin:'管理员',editor:'编辑者',moderator:'审核员',member:'普通用户',guest:'访客'}
const demos=[[2,'林澈','普通用户'],[3,'许安','普通用户'],[1,'苏岚','管理员'],[4,'罗悦','审核员'],[5,'陈墨','编辑者']]
const loc=new URL(location.href), embed=loc.pathname==='/embed'
let ctx={}, board=+(loc.searchParams.get('board')||0), view=loc.pathname==='/admin'?'admin':loc.searchParams.get('view')||'board'
let sort='hot',term='',category=0,tag='',phase='',page=1,rows=[],detail=null,timer,version=0,selected=new Set(),compose='',replyTo=0,dark=localStorage.getItem('color')||'system'
if(embed||!Object.hasOwn(modes,view))view='board'
let onlyUnread=false,followBatch=null,pendingBatch=null,kindFilter=''
let roadSource='',roadStage='',roadNumber=1,roadRecent='',roadOrder=''
let roadTerm='',roadRef='',roadVoted=false
const places=new Map()
const roadStages=['planned','building','testing','released']
function roadLocation(u){
 roadSource=board===1&&view==='road'&&/^[a-z]{2,16}$/.test(u.searchParams.get('source')||'')?u.searchParams.get('source'):''
 roadTerm='';roadVoted=false
 roadRef=view==='road'&&u.hash.startsWith('#find=')?u.hash.slice(6,648):''
 const stage=u.searchParams.get('stage')
 roadStage=view==='road'&&roadStages.includes(stage)?stage:''
 roadRecent=view==='road'&&['7','30'].includes(u.searchParams.get('recent'))?u.searchParams.get('recent'):''
 const order=u.searchParams.get('order')
 roadOrder=view==='road'&&(order==='updated'||(roadRecent&&order==='version'))?order:''
 const n=Number(u.searchParams.get('page'))
 roadNumber=view==='road'&&Number.isInteger(n)&&n>0&&n<=5000?n:1
}
roadLocation(loc)
const kinds={support:'需求',single:'单选',multi:'多选'}
function followLocation(u){
 onlyUnread=view==='follow'&&u.searchParams.get('unread')==='1'
 if(view==='follow')phase=u.searchParams.get('status')||''
}
followLocation(loc)
const trans={'zh-Hans':modes,'zh-Hant':{board:'意見廣場',road:'產品路線圖',changes:'更新日誌'},en:{board:'Feedback',road:'Roadmap',changes:'Changelog'}}
function paintTheme(){document.documentElement.dataset.mode=dark;document.documentElement.dataset.theme=ctx.board?.theme||'blue'}
paintTheme()
function note(msg){clearTimeout(timer);toast.textContent=msg;toast.hidden=false;if(modal.open)modal.append(toast);else document.body.append(toast);timer=setTimeout(()=>toast.hidden=true,3200)}
function failure(e){if(e.name!=='AbortError')note(navigator.onLine?e.message:'网络已断开，请恢复网络后重试')}
// Keep feedback visible above both the page and native dialogs. A stale read must not hide a newer one.
const requests=new Set(),progress=document.createElement('div')
progress.className='request-progress'
progress.setAttribute('role','status')
progress.setAttribute('aria-live','polite')
function showProgress(){
 const active=Array.from(requests).at(-1)
 if(!active){progress.remove();return}
 const parent=modal.open?modal:document.body
 if(progress.parentNode!==parent)parent.append(progress)
 progress.classList.toggle('slow',active.slow)
 progress.textContent=active.label
}
function pending(label){
 const entry={label,slow:false}
 requests.add(entry);showProgress()
 const timer=setTimeout(()=>{entry.slow=true;showProgress()},1400)
 return ()=>{clearTimeout(timer);requests.delete(entry);showProgress()}
}
let pageRead,detailRead,guestRelease=null
async function readPage(name,args){
 pageRead?.abort()
 pageRead=new AbortController()
 const slot=$('#content .loading')
 const timer=slot&&setTimeout(()=>{
   if(slot.isConnected)slot.innerHTML='加载较慢，可继续等待或重试'+b('retryRead','重试','soft')
 },4000)
 try{
   if(name==='list'&&(args.q||args.voted||args.ref||args.tag||args.view_id||args.resume))
     return await api('/api/query'+(embed?'?embed=1':''),{board,...args},null,undefined,pageRead.signal)
   return await get(name,args,pageRead.signal)
 }
 finally{clearTimeout(timer)}
}
// Parent-side IPRC V3 frame channel. The one-time frame key is never put in a URL.
function scanWindow(){
 const box=document.createElement('dialog')
 box.className='aura-overlay active'
 box.setAttribute('aria-label','安全验证')
 box.innerHTML=`<section class="aura-modal"><header><strong>人机验证</strong><button hidden type="button" aria-label="取消验证">${icon('X')}</button></header><div class="aura-body" role="status"><div class="scan-circle"></div><span>正在评估环境风险</span></div><footer>娃娃团队_云域安全</footer></section>`
 const body=$('.aura-body',box),cancel=$('button',box)
 document.body.append(box);box.showModal()
 box.oncancel=e=>e.preventDefault()
 const wait=ms=>new Promise(ok=>setTimeout(ok,ms))
 return {
  close(){box.close();box.remove()},
  async success(){
   await wait(180)
   body.innerHTML=`<div class="risk-ok">${icon('Check',30)}</div><span>验证通过</span>`
   await wait(420)
  },
  open(session){
   const url=new URL(session.url),params=new URLSearchParams(url.hash.slice(1)),id=session.session_id
   if(url.origin!=='https://iprc.wawacm.com'||url.pathname!=='/verify'||url.username||url.password||url.search||
      params.get('id')!==id||!params.get('ticket')||!/^[0-9a-f]{64}$/.test(session.frame_key))throw Error('验证地址无效')
   params.set('embed',location.origin);params.set('channel','1');params.set('scan','parent')
   url.hash=params.toString()
   return new Promise((ok,no)=>{
    const frame=document.createElement('iframe')
    frame.referrerPolicy='no-referrer';frame.title='IPRC 安全验证'
    const leave=()=>finish('验证已取消')
    const until=Math.min(300000,Math.max(0,session.expires_at*1000-Date.now()))
    const timer=setTimeout(()=>finish('验证已过期，请重试'),until)
    const connecting=setTimeout(()=>finish('验证窗口未能连接，请重试'),Math.min(18000,until))
    let done=false
    function finish(error,value){
     if(done)return
     done=true;clearTimeout(timer);clearTimeout(connecting)
     window.removeEventListener('message',message);window.removeEventListener('pagehide',leave)
     frame.remove()
     if(error)no(Error(error));else ok(value)
    }
    function message(e){
     if(e.origin!==url.origin||e.source!==frame.contentWindow||e.data?.session_id!==id)return
     switch(e.data.type){
      case 'iprc-bind':
       frame.contentWindow.postMessage({type:'iprc-frame-key',session_id:id,key:session.frame_key,prefer_3d:navigator.webdriver===true},url.origin);break
      case 'iprc-ready':
       clearTimeout(connecting);box.classList.add('ready');frame.focus();break
      case 'iprc-cancel':leave();break
      case 'iprc-unavailable':finish('安全验证暂不可用');break
      case 'rc-verification':
       if(!/^rvr_[0-9a-f]{64}$/.test(e.data.token)||e.data.scenario!=='default')return finish('验证回执无效')
       finish(null,{session_id:id,token:e.data.token});break
     }
    }
    cancel.hidden=false;cancel.onclick=leave
    box.oncancel=e=>{e.preventDefault();leave()}
    window.addEventListener('message',message);window.addEventListener('pagehide',leave)
    box.append(frame);frame.src=url.href
   })
  }
 }
}
async function api(path,data=null,file=null,key=crypto.randomUUID(),signal){
 const identity=ctx.csrf
 const query=path==='/api/query'||path==='/api/query?embed=1',reading=data===null||query
 const early=data===null&&window.VoteAssets?.boot?.url===path?window.VoteAssets.boot:null
 if(early)delete window.VoteAssets.boot
 const limit=early?.signal||AbortSignal.timeout(reading?12000:22000)
 const headers={Accept:'application/json'},init={headers,credentials:'same-origin',cache:'no-store',signal:signal&&AbortSignal.any?AbortSignal.any([signal,limit]):limit}
 if(data===null&&!ctx.me&&/^\/api\/(list|categories|similar|changes)\?/.test(path))init.credentials='omit'
 if(!ctx.me&&path==='/api/changes?board='+board+'&page=1'&&guestRelease?.board===board)
   headers['X-Vote-Changes']=guestRelease.data.fingerprint
 if(data===null&&ctx.me&&identity&&!path.startsWith('/api/boot?'))headers['X-CSRF-Token']=identity
 if(data!==null){
   if(!query){
    headers['X-Vote-Timezone']=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'
    headers['Idempotency-Key']=key
   }
   if(query&&embed)init.credentials='omit'
   else headers['X-CSRF-Token']=ctx.csrf
   init.method='POST'
   const attachments=Array.isArray(file)?file:file?.size?[file]:[]
   if(attachments.length){
    const f=new FormData();f.append('payload',JSON.stringify(data))
    for(const image of attachments)f.append('image[]',image)
    init.body=f
   }
   else{headers['Content-Type']='application/json';init.body=JSON.stringify(data)}
 }
 const watching=!reading&&!ctx.demo&&data&&!data._proof&&path.startsWith('/api/')&&
  (file?.length||file?.size||!ctx.me||['organize','merge','role','product_role','admit','disable','settings','publish','voters','space','product','board','retry'].includes(path.slice(5))
   ||path==='/api/manage'&&(data.ids?.length>1||'locked' in data||'pinned' in data))
 let scan=watching?scanWindow():null,r,out
 const finish=path.startsWith('/api/similar?')?null:pending(path==='/auth/login'?'正在打开通行证…':path==='/api/assistant'?'正在等待 AI 响应…':reading?'正在加载，请稍候…':'正在提交，请稍候…')
 try{
   try{
     r=await (early?.response||fetch(path,init))
     out=await r.json()
   }catch(err){
     if(signal?.aborted)throw new DOMException('已切换页面','AbortError')
     if(limit.aborted)throw Error(reading?'加载超时，请重试':'请求超时，请先刷新确认操作结果')
     throw Error(navigator.onLine?'连接失败，请稍后重试':'网络已断开，请恢复网络后重试')
   }finally{finish?.()}
   if(signal?.aborted)throw new DOMException('已切换页面','AbortError')
   if(r.status===428&&out.challenge&&!data?._proof){
     scan??=scanWindow()
     const proof=await scan.open(out.challenge)
     scan.close();scan=null
     return await api(path,{...data,_proof:proof},file,key)
   }
   if(r.ok&&r.headers.get('X-Vote-Risk')){scan??=scanWindow();await scan.success()}
 }finally{scan?.close()}
 if(identity!==ctx.csrf)throw new DOMException('身份已变化','AbortError')
 const role=r.headers.get('X-Vote-Role')
 if(role&&ctx.me&&ctx.role!==role){
   clearPrivateView();ctx={};location.reload()
   throw new DOMException('权限已变化','AbortError')
 }
 if(!r.ok){
   const e=new Error(out.error||'请求失败');e.status=r.status;e.aiState=out.ai_state;e.sessionState=out.session_state;e.viewState=out.view_state
   if(r.status===403&&ctx.me&&((query&&data?.lanes!=='road')||path==='/api/view_change'||(!role&&['/api/organize','/api/organize_preview','/api/sheet_summary'].includes(path)))){
     clearPrivateView();ctx={};location.replace('/?board='+board+'&view=board')
     throw new DOMException('权限已变化','AbortError')
   }
   if(e.sessionState==='changed'){
     clearPrivateView();ctx={};location.reload()
   }else if(e.sessionState==='unavailable'){
     clearPrivateView()
     ctx={csrf:out.logout_csrf||identity}
     root.innerHTML=empty('暂时无法核实登录状态','请稍后重试，或退出本机登录。',b('retrySession','重试','primary')+(ctx.csrf?b('logout','退出登录','soft'):''))
   }else if(r.status===401){
     clearPrivateView()
     ctx={};board=0;view='board';kindFilter=phase=term=tag='';onlyUnread=false;category=0;historyTo(0,true)
     root.innerHTML=empty('请重新登录',e.message,b('retrySession','重新登录','primary'))
     if(!embed)setTimeout(()=>{if(!ctx.csrf)refresh().then(()=>{if(!ctx.me)account()}).catch(failure)},250)
   }
   throw e
 }
 return out
}
function script(src){return new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(Error('无法加载组件'));document.head.append(s)})}
const get=(name,args={},signal)=>api('/api/'+name+'?'+new URLSearchParams({board,...args,...(embed?{embed:1}:{})}),null,null,undefined,signal)
const post=(name,data={},file=null,key)=>api('/api/'+name,{...data,board},file,key)
function link(v='board',id=0,n=board){
 const extra=v==='follow'?(onlyUnread?'&unread=1':'')+(phase?'&status='+encodeURIComponent(phase):''):
   v==='road'&&n===board?(roadSource?'&source='+roadSource:'')+(roadStage?'&stage='+roadStage:'')+(roadRecent?'&recent='+roadRecent:'')+(roadOrder?'&order='+roadOrder:'')+(roadNumber>1?'&page='+roadNumber:''):''
 return '/?board='+n+(v!=='board'?'&view='+v:'')+extra+(id?'&item='+id:'')
}
function historyTo(id=0,replace=false){
 if(embed)return
 const state=view==='changes'?{release:history.state?.release||1}:{}
 if(view==='road'&&ctx.board?.id===board){
   const key=history.state?.roadPage||crypto.randomUUID()
   const previous=places.get(key)
   places.delete(key)
   places.set(key,{board,owner:ctx.me?.id,role:ctx.role,term:roadTerm,voted:roadVoted,anchor:id||previous?.anchor||0,top:scrollY})
   if(places.size>12)places.delete(places.keys().next().value)
   state.roadPage=key
 }
 history[replace?'replaceState':'pushState'](state,'',link(view,id))
}
let modalEpoch=0,bootEpoch=0
const viewer=document.createElement('dialog')
viewer.id='viewer'
viewer.setAttribute('aria-label','查看反馈附图')
let currentPhoto=0,swipeStart=null
function dismissViewer(){
 if(viewer.open)viewer.close()
 viewer.replaceChildren();viewer.remove();swipeStart=null
}
function viewPhoto(index){
 const links=$$('.gallery a',modal),count=links.length
 if(!count||!modal.open)return
 currentPhoto=(index+count)%count
 if(!viewer.open){
  document.body.append(viewer)
  viewer.innerHTML=`<div class="viewer-tools">${count>1?b('previousPhoto',icon('ChevronLeft',21),'icon-btn','','上一张'):''}<span aria-live="polite"></span>${count>1?b('nextPhoto',icon('ChevronRight',21),'icon-btn','','下一张'):''}<a class="icon-btn" target="_blank" rel="noopener" aria-label="打开原尺寸图片" title="打开原尺寸图片">${icon('ExternalLink',19)}</a>${b('dismissViewer',icon('X',21),'icon-btn','','关闭大图')}</div><div class="viewer-stage"></div>`
  viewer.showModal()
  $('[data-act=dismissViewer]',viewer).focus()
 }
 const stage=$('.viewer-stage',viewer),link=links[currentPhoto],picture=new Image()
 $('.viewer-tools span',viewer).textContent=(currentPhoto+1)+' / '+count
 $('.viewer-tools a',viewer).href=link.href
 stage.setAttribute('aria-busy','true')
 stage.innerHTML='<span role="status">正在加载…</span>'
 picture.alt='反馈附图 '+(currentPhoto+1)
 picture.onload=()=>{if(!picture.isConnected)return;stage.removeAttribute('aria-busy');$('span',stage)?.remove()}
 picture.onerror=()=>{if(!picture.isConnected)return;stage.removeAttribute('aria-busy');stage.innerHTML=`<span role="alert">图片暂时无法显示 ${b('retryPhoto','重试','soft')}</span>`}
 stage.append(picture);picture.src=link.href
}
viewer.addEventListener('cancel',e=>{e.preventDefault();dismissViewer()})
viewer.addEventListener('click',e=>{if(e.target===viewer)dismissViewer()})
viewer.addEventListener('keydown',e=>{
 if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();viewPhoto(currentPhoto+(e.key==='ArrowRight'?1:-1))}
})
viewer.addEventListener('touchstart',e=>{
 const t=e.touches[0]
 swipeStart=e.touches.length===1&&e.target.closest('.viewer-stage')?[t.clientX,t.clientY]:null
},{passive:true})
viewer.addEventListener('touchend',e=>{
 if(!swipeStart)return
 const t=e.changedTouches[0],dx=t.clientX-swipeStart[0],dy=t.clientY-swipeStart[1]
 swipeStart=null
 if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.8&&(window.visualViewport?.scale??1)===1)viewPhoto(currentPhoto+(dx<0?1:-1))
},{passive:true})
let pictures=[]
function forgetPictures(){
 cancelMatches();detailRead?.abort()
 dismissViewer()
 for(const {src} of pictures)URL.revokeObjectURL(src)
 pictures=[]
 const f=$('input[name=image]',modal);if(f)f.value=''
 $('#picture-preview',modal)?.replaceChildren()
}
function showPictures(){
 const list=$('#picture-preview',modal),total=pictures.reduce((sum,p)=>sum+p.file.size,0)
 list.innerHTML=pictures.map(({file,src},n)=>`<div><img src="${src}" alt="${esc(file.name)}">${b('removePicture',icon('X',15),'',n,'移除第 '+(n+1)+' 张图片')}</div>`).join('')
 $('#picture-size',modal).textContent=pictures.length?`${pictures.length} / 4 张 · ${Math.max(1,Math.ceil(total/1024))} KiB`:'最多 4 张 · 共 3 MiB'
}
// Read from the picker while its temporary path is still valid. A stream lets
// the browser spool large files without a whole-file JavaScript ArrayBuffer.
async function snapshotUpload(file) {
  try {
    const blob = await new Response(file.stream()).blob()
    if (blob.size !== file.size) throw Error('Incomplete file')
    return new File([blob], file.name, { type: file.type, lastModified: file.lastModified })
  } catch {
    throw Error('无法读取文件，请先保存到本机，再重新选择')
  }
}


function pickPictures(input){
 const added=Array.from(input.files);input.value=''
 if(!added.length)return
 if(pictures.length+added.length>4)return note('最多添加 4 张图片')
 if(added.some(f=>!f.size||!['image/jpeg','image/png','image/webp'].includes(f.type)))return note('请选择 JPEG、PNG 或 WebP 图片')
 if([...pictures.map(p=>p.file),...added].reduce((sum,f)=>sum+f.size,0)>3145728)return note('图片总计不能超过 3 MiB')
 for(const file of added){
   const copy=snapshotUpload(file)
   copy.catch(()=>{}) // A failed read is reported on submit.
   pictures.push({file,copy,src:URL.createObjectURL(file)})
 }
 delete input.form.dataset.key
 showPictures()
}
function dialog(title,body,wide=false){
 forgetPictures()
 ++modalEpoch
 document.body.append(toast)
 modal.innerHTML=`<div class="dialog-head"><h2 id="modal-title">${esc(title)}</h2>${b('close',icon('X',20),'icon-btn','','关闭')}</div><div class="dialog-content">${body}</div>`
 modal.className=typeof wide==='string'?wide:wide?'wide':'';if(!modal.open)modal.showModal();modal.scrollTop=0
 showProgress()
}
function closeDialog(){
 pendingBatch=null;aiState=null;forgetPictures();++modalEpoch
 if(modal.open)modal.close()
 showProgress();document.body.append(toast);detail=null;replyTo=0
 if(new URL(location.href).searchParams.has('item')){historyTo(0,true);rememberList()}
}
function dismissDialog(){
 if(matchView){resumeDraft();return}
 const restore=detail&&view==='road'
 const saved=restore&&places.get(history.state?.roadPage)
 closeDialog()
 if(restore)restoreRoad(saved||{top:scrollY})
}
modal.addEventListener('cancel',e=>{e.preventDefault();dismissDialog()})
modal.addEventListener('click',e=>{if(e.target===modal){let r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dismissDialog()}})
function clearPrivateView(){
 resetBulk()
 guestRelease=sheetPreview=null
 clearTimeout(delay);++version;++bootEpoch;closeDialog();modal.replaceChildren();root.replaceChildren()
 places.clear();roadTerm=roadRef='';roadVoted=false
 pageRead?.abort();ctx.saved_views=[];activeView=null;term=phase=tag=kindFilter='';category=0;onlyUnread=false;sort='hot'
 if(view==='follow')followLocation(new URL(location.href))
 stats=null;rows=[];selected.clear();followBatch=null;aiState=null
}
function empty(text='还没有反馈',sub='',action=''){return `<div class="empty">${icon('Inbox',35)}<strong>${esc(text)}</strong>${sub?`<p>${esc(sub)}</p>`:''}${action}</div>`}
const aiLabels={summary:'整理近期反馈',cluster:'按主题分组',roadmap:'梳理路线图',read:'解读一条反馈',create:'撰写新建议',edit:'改写我的反馈',comment:'发表评论',follow:'关注或取消关注',support:'支持或撤回',delete:'删除我的反馈',announce:'发送公告',manage:'更新路线图',release:'起草更新日志',publish:'发布更新日志'}
const aiRequest=(op,data={},key)=>post('assistant',{op,protocol:2,...data},null,key)
let aiState=null,aiRefreshing=false
function aiError(e){
 aiState=null
 if(e.status===401||e.sessionState)return
 const renew=e.aiState==='renew'
 dialog('回声 AI',`<div class="stack ai-panel"><p role="alert">${esc(e.status?e.message:'暂时无法核实 AI 账户，请检查网络后重试。')}</p>${renew?b('renewAI','重新登录 AppSec','primary'):b('ai','重新检查','primary')}${b('close','返回反馈板','soft')}</div>`)
}
async function aiPanel(recheck=false){
 if(aiRefreshing&&recheck)return
 if(!recheck){
  aiState=null
  dialog('回声 AI','<div class="ai-panel loading" role="status">正在核实通行证…</div>')
 }
 const epoch=modalEpoch
 aiRefreshing=true
 let r
 try{
  r=await aiRequest('status')
  if(r.status!=='unbound'&&!(r.status==='connected'&&r.account))throw Error()
 }catch(e){if(epoch===modalEpoch)aiError(e);return}
 finally{aiRefreshing=false}
 if(epoch!==modalEpoch||!modal.open)return
 if(recheck&&r.account&&r.account===aiState?.account){
  const panel=$('.ai-panel',modal)
  if(panel){panel.inert=false;panel.hidden=false;panel.removeAttribute('aria-busy')}
  return
 }
 aiState=r
 if(r.status==='unbound')return dialog('回声 AI',`<div class="stack ai-panel"><div class="ai-mark">${icon('Sparkles',24)}</div><h2>在统一账户中心绑定 AI</h2><p>在「AI 账户关联」中绑定自己的账户，完成后回到这里即可使用。</p><a class="primary" href="https://appsec.wawacm.com/user-center.html?section=ai" target="_blank" rel="noopener noreferrer">打开统一账户中心 ${icon('ArrowUpRight',16)}</a>${b('ai','刷新绑定状态','soft')}</div>`)
 const actions=['summary','cluster','roadmap','read','create','edit','comment','follow','support','delete',...(staff()?['announce','manage']:[]),...(editor()?['release','publish']:[])]
 const history=(r.recent||[]).map(x=>`<div class="ai-recent"><span>${esc(aiLabels[x.capability]||'账户校验')}</span><small>${esc(({returned:'已生成',denied:'未执行',calling:'处理中',preview:'已预览',confirmed:'已确认',failed:'调用失败'})[x.outcome]||x.outcome)} · ${ago(x.created)}</small></div>`).join('')
 dialog('回声 AI',`<div class="ai-panel stack"><div class="ai-identity"><span class="ai-mark">${icon('Sparkles',21)}</span><div class="crop"><strong>${esc(r.name)}</strong><small>今天调用 ${Number(r.today||0)} 次</small></div>${b('ai','刷新','subtle')}</div>
 ${form('aiAsk',label('要做什么',select('tool',actions.map(k=>[k,aiLabels[k]])))+'<div id="aiOptions" class="stack"></div>'+label('给 AI 的要求',area('prompt','','例如，按使用场景整理近期建议，列出要先解决的问题。',1400,4))+'<small>仅发送你的要求、分类和可读反馈。锁定、待审、禁止 AI 读取的反馈以及附件、评论和私有备注不会发送。</small>','生成并预览','stack')}
 ${history?'<details><summary>最近使用记录</summary>'+history+'</details>':''}</div>`)
 aiOptions('summary')
}
function checkAIOnReturn(){
 const panel=modal.open&&$('.ai-panel',modal)
 if(!panel||document.hidden||aiRefreshing)return
 panel.inert=true;panel.setAttribute('aria-busy','true')
 aiPanel(true).catch(failure)
}
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden)return checkAIOnReturn()
 const panel=modal.open&&$('.ai-panel',modal)
 if(panel){panel.hidden=true;panel.inert=true}
})
window.addEventListener('focus',checkAIOnReturn)
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
window.addEventListener('storage',e=>{if(e.key==='vote-session-change'){clearPrivateView();ctx={};location.reload()}})
window.addEventListener('pagehide',()=>{if($('.ai-panel',modal)){aiState=null;++modalEpoch;modal.replaceChildren()}})

function aiOptions(tool){
 let html=''
 if(['summary','cluster','roadmap'].includes(tool))html=label('筛选最近 12 条可读反馈',input('query','','可选关键词',70))
 else if(tool!=='create')html+=label(tool==='publish'?'更新草稿编号':'反馈编号',input('ids','',['manage','release'].includes(tool)?'最多 12 条，用逗号分隔':'例如 23',138,true))
 if(['create','release'].includes(tool))html+=label('标题',input('title','','写下标题',140,true))
 if(tool==='create')html+=categoryField()
 if(tool==='release')html+=label('版本',input('milestone','','例如 2.1',60,true))
 if(tool==='manage')html+=label('目标状态',select('status',flows().filter(([v])=>editor()||['accepted','pending','declined'].includes(v))))
 if(tool==='manage'&&editor())html+=label('目标版本',input('milestone','','留空保留当前版本',60))
 if(['follow','support'].includes(tool))html+=label('确认意图',select('on',tool==='follow'?[['1','关注'],['0','取消关注']]:[['1','支持'],['0','撤回支持']]))
 $('#aiOptions').innerHTML=html;$('#aiOptions').hidden=!html
}
async function aiGenerate(a,f){
 const epoch=modalEpoch
 const btn=$('button[type=submit]',f);btn.textContent='正在整理…'
 let r
 try{r=await aiRequest('ask',{...a,account:aiState?.account,ids:split(a.ids||'').map(Number),category:+a.category||0,on:a.on==='1'},f.dataset.key)}
 catch(e){if(epoch!==modalEpoch)return;if(e.aiState||e.status===403)return aiError(e);throw e}
 finally{btn.textContent='生成并预览'}
 if(epoch!==modalEpoch)return
 if(!r.account||r.account!==aiState?.account)return aiPanel()
 aiState=r
 const p=r.preview||{},names={id:'编号',ids:'反馈',selection:'支持状态',on:'关注状态',category:'分类',title:'标题',tags:'标签',milestone:'版本',links:'已发布反馈',mode:'发送方式',status:'目标状态',scene:'使用场景',extra:'自定义字段',priority:'优先度'}
 const fields=Object.entries(p).filter(([k])=>k!=='body').map(([k,v])=>{
   const val=k==='on'?v?'关注':'取消关注':k==='selection'?v.length?'支持':'撤回支持':k==='category'?catName(v)||v:k==='mode'?v==='announcement'?'团队公告':'公开评论':k==='status'?ctx.states[v]:typeof v==='object'?JSON.stringify(v):v
   return `<div class="ai-recent"><small>${esc(names[k]||k)}</small><strong>${esc(val)}</strong></div>`
 }).join('')
 const draft=r.draft?`<h3>${esc(r.draft.title)} · ${esc(r.draft.milestone)}</h3><div class="ai-copy">${esc(r.draft.body)}</div>`:''
 const groups=(r.groups||[]).map(group=>`<section class="ai-group"><h3>${esc(group.topic)}</h3><p>${esc(group.summary)}</p><div class="tags">${group.ids.map(id=>`<a class="chip" href="${link('board',id)}" target="_blank" rel="noopener">#${id}</a>`).join('')}</div></section>`).join('')
 const sources=groups?'':r.sources.map(k=>`<a class="chip" href="${link('board',k)}" target="_blank" rel="noopener">#${k}</a>`).join('')
 dialog(r.ticket?'确认操作':'整理结果',`<div class="stack ai-panel"><div class="ai-recent"><strong>${esc(aiLabels[a.tool])}</strong><small>${esc(r.model)}</small></div>${fields}${draft}<div class="ai-copy">${esc(r.answer)}</div>${groups}${sources?'<div class="tags">'+sources+'</div>':''}
 ${r.ticket?`<small>确认前不会写入。预览到 ${new Date(r.expires*1000).toLocaleTimeString('zh-CN')} 失效。${['announce','comment','manage','publish'].includes(r.tool)?'按现有规则通知订阅者。':''}</small>${b('aiConfirm','确认'+esc(aiLabels[a.tool]),r.tool==='delete'?'primary ai-danger':'primary')}`:''}
 ${b('ai',r.ticket?'放弃并返回':'返回','soft')}</div>`)
}

function account(reason=''){
 const themeSeg=`<div class="acc-section"><span class="acc-caption">外观</span><div class="acc-segment" role="group" aria-label="外观模式">${['system','light','dark'].map((m,i)=>b('theme',icon(['Monitor','Sun','Moon'][i],15)+`<span>${['跟随系统','浅色','深色'][i]}</span>`,dark===m?'active':'',m)).join('')}</div></div>`
 if(ctx.demo){
  const list=`<div class="demo-list">${demos.map(([id,n,r])=>b('demo',avatar(n,id)+`<span>${n}</span><small>${r}</small>${ctx.me?.id===id?icon('Check'):''}`,'demo-row',id)).join('')}</div>`
  dialog('切换演示身份',`<div class="acc-shell">${list}${themeSeg}</div>`,'account-dialog')
  return
 }
 if(!ctx.me){
  const copy=reason?esc(reason):'通过 AppSec 通行证登录<br>提交建议、参与投票并跟进进展'
  const login=`<div class="auth-actions acc-auth">${b('login',tit('LogIn','使用 AppSec 登录'),'primary acc-btn-main')}${b('register','注册通行证','soft acc-btn-sub')}</div>`
  const body=`<div class="acc-shell">
   <div class="acc-hero"><div class="acc-logo"><img src="${staticURL('mark.svg')}" width="38" height="38" alt=""></div><h3>登录回声</h3><p>${copy}</p></div>
   ${ctx.login?login:empty('AppSec 暂未接入','本站尚未登记回调，登录暂不可用。')}
   <div class="acc-note">${icon('Eye',14)}<span>免登录即可浏览广场、路线图与更新日志</span></div>
   ${themeSeg}
  </div>`
  dialog('我的账号',body,'account-dialog')
  return
 }
 const role=roles[ctx.role]||'成员'
 const place=ctx.board?`${ctx.board.workspace} · ${ctx.board.product_name}`:'回声通行证'
 const rows=[
  member()&&ctx.board?`<button type="button" class="acc-row" data-act="notify" data-id=""><span class="acc-ic">${icon(ctx.me.notify?'Bell':'BellOff',17)}</span><span class="acc-label"><strong>关注通知</strong><small>关注内容有状态更新时站内提醒</small></span><span class="acc-pill ${ctx.me.notify?'on':''}">${ctx.me.notify?'已开启':'已关闭'}</span></button>`:'',
  ctx.assistant&&member()?`<button type="button" class="acc-row" data-act="ai" data-id=""><span class="acc-ic">${icon('Sparkles',17)}</span><span class="acc-label"><strong>回声 AI</strong><small>汇总反馈、起草建议与更新日志</small></span><span class="acc-chevron">${icon('ChevronRight',16)}</span></button>`:'',
  `<button type="button" class="acc-row" data-act="requestJoin" data-id=""><span class="acc-ic">${icon('Users',17)}</span><span class="acc-label"><strong>加入工作区</strong><small>生成一次性加入码提交给管理员</small></span><span class="acc-chevron">${icon('ChevronRight',16)}</span></button>`
 ].filter(Boolean).join('')
 const body=`<div class="acc-shell">
  <div class="acc-profile">${avatar(ctx.me.name,ctx.me.id).replace('class="avatar','class="avatar acc-avatar')}<div class="acc-identity"><strong class="crop">${esc(ctx.me.name)}</strong><small class="crop">${esc(place)}</small></div><span class="acc-role">${esc(role)}</span></div>
  <div class="acc-menu">${rows}</div>
  ${themeSeg}
  <button type="button" class="acc-logout" data-act="logout" data-id="">${tit('LogOut','退出登录')}</button>
 </div>`
 dialog('我的账号',body,'account-dialog')
}
const avatar=(name,n)=>`<span class="avatar a${n%5}">${esc(name?.slice(0,1)||'访')}</span>`
function navItem(id,ic,title=modes[id],count=''){
 return b('nav',tit(ic,title)+(count?`<em>${count}</em>`:''),'navitem '+(view===id&&!category?'active':''),id)
}
function sidebar(){
 const n=ctx.me?.name??(ctx.demo?'体验账号':'登录'), pr=ctx.board
 return `<aside class="sidebar" id="side"><div class="side-top"><a class="brand" href="${window.VoteAssets?'/':link()}"><img width="31" height="31" src="${staticURL('mark.svg')}" alt="">回声</a>${b('mobile',icon('X'),'icon-btn mobile','','收起菜单')}</div>
 ${b('products',`<span class="product-icon">${icon('NotebookPen',19)}</span><span class="crop">${esc(pr.product_name)}</span>${icon('ChevronsUpDown',16)}`,'product-select')}
 <nav>${navItem('board','MessagesSquare')}${navItem('road','Map')}${navItem('changes','Megaphone')}</nav>
 <div class="navgroup"><div class="caption">分类</div>${ctx.categories.slice(0,6).map((c,i)=>b('category',`<span class="catdot d${i%5}"></span><span class="crop">${esc(c.name)}</span><em>${c.qty}</em>`,'navitem cat '+(category===c.id?'active':''),c.id)).join('')}${ctx.categories.length>6||ctx.more_categories?b('allCategories',tit('Tags','全部分类'),'navitem '+(category&&!ctx.categories.slice(0,6).some(x=>x.id===category)?'active':'')):''}</div>
 <div class="navgroup"><div class="caption">个人</div>${ctx.assistant&&member()?b('ai',tit('Sparkles','回声 AI'),'navitem'):''}${navItem('mine','FileText')}${navItem('follow','Bookmark',modes.follow,ctx.follow_unread||'')}${navItem('inbox','Bell',modes.inbox,ctx.unread||'')}</div>
 ${staff()?`<div class="navgroup"><div class="caption">团队</div>${editor()?navItem('kanban','Columns3'):''}${navItem('review','ClipboardList')}${navItem('admin','Settings2')}</div>`:''}
 <div class="side-bottom">${b('account',avatar(n,ctx.me?.id||0)+`<span class="crop">${esc(n)}</span>`+icon('ChevronsUpDown',15),'profile')}${b('cycle',icon(dark==='dark'?'Sun':'Moon',18),'icon-btn','','切换明暗模式')}</div></aside><div id="shade"></div>`
}
function header(){
 const title=category?catName(category):(trans[document.documentElement.lang]?.[view]||modes[view])
 return `<div class="pagehead"><div class="pagetitle">${b('mobile',icon('Menu',22),'icon-btn mobile','','展开菜单')}<h1>${esc(title)}</h1></div><div class="head-actions">${b('share',icon('Share2',18),'icon-btn','','分享或嵌入')}${view==='changes'&&editor()?b('release',tit('Plus','写更新'),'primary'):['board','mine','follow'].includes(view)?b('new',tit('Plus','提交反馈'),'primary'):''}</div></div>`
}
function aside(){
 const r=ctx.latest
 return `<aside class="rail"><section class="road-box"><div class="section-title"><h2>产品路线图</h2>${b('nav',icon('ArrowUpRight',18),'icon-btn','road','查看路线图')}</div>
 ${['planned','building','testing','released'].filter(s=>ctx.board.flow.includes(s)).map(st=>b('phase',status(st,'plain')+`<span>${counts(st)}</span>`,'phase',st)).join('')}</section>
 ${r?`<section class="latest"><div class="section-title"><h2>最近更新</h2>${b('nav',icon('ArrowUpRight',18),'icon-btn','changes','查看更新日志')}</div>${b('nav',`<img src="${staticURL('cover.svg')}" width="600" height="302" alt="蓝色群山间的帆船"><span class="version-line">v${esc(r.milestone)} <time>${date(r.published)}</time></span><strong>${esc(r.title)}</strong>`,'latest-link','changes')}</section>`:''}</aside>`
}
function followTools(){
 return `<div class="follow-tools"><label class="unread-toggle"><input type="checkbox" id="unread-only" ${onlyUnread?'checked':''}><span>只看未读</span></label><button type="button" disabled data-act="readPage">${icon('CheckCheck',18)}<span>本页标为已读</span></button></div>`
}
function setFollowBatch(batch=null){
 followBatch=batch
 const btn=$('[data-act=readPage]');if(!btn)return
 btn.disabled=!batch
 $('span',btn).textContent=batch?'本页标为已读 · '+batch.entries.length:'本页标为已读'
}
function previewFollowPage(){
 if(!followBatch||view!=='follow'||!member())return
 const batch=followBatch,ids=new Set(batch.entries.map(([id])=>id))
 const items=rows.filter(i=>ids.has(i.id))
 if(items.length!==ids.size)return
 const scope=[ctx.board.product_name,ctx.board.name,phase?ctx.states[phase]:'全部状态',kinds[kindFilter],tag?'#'+tag:'',onlyUnread?'只看未读':'',term?'搜索「'+term+'」':''].filter(Boolean).map(esc).join(' · ')
 pendingBatch={batch,board,owner:ctx.me.id,key:crypto.randomUUID()}
 dialog('将 '+items.length+' 条进展标为已读？',`<div class="batch-review"><p>${scope} · 第 ${page} 页</p><ul>${items.map(i=>`<li>${esc(i.title)}</li>`).join('')}</ul><p>只处理以上建议。期间有新进展的建议仍会保留未读。</p><div class="actions">${b('close','取消','soft')}${b('confirmReadPage','确认标为已读','primary')}</div></div>`)
}
async function confirmFollowPage(){
 const request=pendingBatch
 if(!request||request.owner!==ctx.me?.id||request.board!==board||view!=='follow')return
 let r
 try{r=await post('follow_batch',{batch:request.batch},null,request.key)}
 catch(e){
   if([403,409].includes(e.status)&&pendingBatch===request){
     clearPrivateView()
     await start()
   }
   throw e
 }
 if(request!==pendingBatch||request.owner!==ctx.me?.id||request.board!==board)return
 closeDialog();setFollowBatch();followCount(r.follow_unread)
 await loadList(false,onlyUnread?1:page)
 note('已标记 '+r.marked+' 条'+(r.skipped?'，另有 '+r.skipped+' 条已变化，未处理':''))
}
function hasFilters(){return Boolean(term||kindFilter||phase||category||tag||onlyUnread)}
let activeView=null
function useFilters(f,id=null,cat=null){
 if(cat)ctx.active_category=cat
 view=f.filter||'board';term=f.q;sort=f.sort;phase=f.status;category=f.category;kindFilter=f.kind;tag=f.tag;onlyUnread=!!f.unread
 activeView=id?{id,owner:ctx.me.id,board,signature:JSON.stringify(currentFilters())}:null
}
function currentFilters(){
 return {filter:view==='board'?'':view,q:term,sort,status:phase,category,kind:kindFilter,tag,unread:view==='follow'&&onlyUnread?1:0}
}
function savedTools(){
 if(embed||!member()||!Array.isArray(ctx.saved_views))return ''
 const entries=ctx.saved_views
 const current=activeView?.owner===ctx.me.id&&activeView.board===board&&activeView.signature===JSON.stringify(currentFilters())
   ?entries.find(v=>v.id===activeView.id):null
 const menu=entries.length?`<label class="filter view-picker ${current?'selected':''}">${icon(current?'BookmarkCheck':'Bookmark',16)}<span>${esc(current?.name||'常用视图')}</span>${icon('ChevronDown',14)}
   <select id="saved-view" aria-label="切换常用视图"><option value="" disabled ${current?'':'selected'}>常用视图</option>${options(entries.map(v=>[v.id,v.name+(v.default?' · 默认':'')]),current?.id)}</select></label>`:''
 const save=!current&&entries.length<12&&(hasFilters()||sort!=='hot'||view!=='board')
 return menu+(entries.length?b('manageViews',icon('Settings',16),'icon-btn','','管理常用视图'):'')+
   (save?b('saveView',tit(entries.length?'Plus':'Bookmark','保存视图'),'save-view'):'')
}
function viewManage(){
 const rows=ctx.saved_views.map(v=>`<div class="view-row"><span>${esc(v.name)}${v.default?'<small class="default-badge">默认</small>':''}</span>
 ${b(v.default?'unsetDefault':'makeDefault',v.default?'恢复默认':'设为默认视图','view-preference',v.id,(v.default?'恢复默认，取消 ':'设为默认视图 ')+v.name)}
 ${b('renameView',icon('Pencil',17),'icon-btn',v.id,'重命名 '+v.name)}${b('deleteView',icon('Trash2',17),'icon-btn',v.id,'删除 '+v.name)}</div>`).join('')
 dialog('管理常用视图',rows||empty('还没有常用视图'))
}
async function setDefaultView(id,on,el){
 const owner=ctx,entry=ctx.saved_views.find(v=>v.id===id)
 if(!entry||modal.dataset.saving)return
 modal.dataset.saving='1'
 try{
   const previous=ctx.saved_views.find(v=>v.default)?.id||''
   const restore=!on&&selectedView(id)
   const req={op:'default',id,rev:entry.rev,on,previous,show_board:restore}
   const r=await post('view_change',req,null,el.dataset.key||=crypto.randomUUID())
   if(owner!==ctx||owner.board.id!==board)return
   for(const v of ctx.saved_views){
     v.default=on&&v.id===id
     if(v.id===id)v.rev=r.rev
   }
   syncFilters()
   if(restore&&r.data&&selectedView(id)){
     await returnToBoard(r.data);note('已恢复默认，显示全部反馈');return
   }
   if(el.isConnected&&modal.open){
     viewManage()
     $('[data-id="'+id+'"]',modal)?.focus()
   }
   note(on?'下次打开此板时将显示这个视图':'下次打开此板时将显示全部反馈')
 }catch(e){
   if(owner===ctx&&[404,409].includes(e.status)){
    if(el.isConnected&&modal.open)await syncChangedViews('视图已更新，已显示本板全部反馈')
    return
   }
   throw e
 }finally{delete modal.dataset.saving}
}
function viewEditor(op,id){
 const entry=ctx.saved_views.find(v=>v.id===id)
 if(op!=='save'&&!entry)return
 const remove=op==='delete'
 const title=remove?'删除视图':op==='save'?'保存常用视图':'重命名视图'
 const body=remove?`<p class="view-confirm">确定删除「${esc(entry.name)}」？反馈和关注会保留。</p>`
   :label('视图名称',`<input name="name" required maxlength="32" autocomplete="off" placeholder="例如，开发中的需求" value="${esc(entry?.name)}">`)
 dialog(title,form('savedView',body,remove?'确认删除':'保存',remove?'view-remove':''))
 const f=$('form',modal)
 f.viewRequest=op==='save'?{op,filters:currentFilters()}:{op,id,rev:entry.rev}
 $('input',f)?.select()
}
function selectedView(id){
 return activeView?.id===id&&activeView?.owner===ctx.me?.id&&activeView?.board===board&&activeView.signature===JSON.stringify(currentFilters())
}
async function syncChangedViews(message){
 // A different tab may have replaced the default. Reload the authorized index
 // and the unfiltered list together, without selecting that new default.
 const target=board
 view='board';clearPrivateView()
 history.replaceState({},'','/?board='+target+'&view=board')
 root.innerHTML='<main class="initial loading" role="status">正在同步常用视图…</main>'
 await start()
 if(board===target&&view==='board'&&$('#list')&&!modal.open){
   note(message)
   const focus=$('#saved-view')||$('#search')
   focus?.focus({preventScroll:true})
 }
}
async function returnToBoard(data){
 clearTimeout(delay);pageRead?.abort();++bootEpoch;closeDialog();modal.replaceChildren()
 activeView=null;view='board';term=tag=phase=kindFilter='';category=0;onlyUnread=false;sort='hot'
 history.replaceState({},'','/?board='+board+'&view=board')
 await render({view,board,data})
 $('#search')?.focus({preventScroll:true})
}
async function changeView(f,name){
 const request={...f.viewRequest},owner=ctx
 if(request.op==='delete'&&selectedView(request.id))request.show_board=true
 if(request.op!=='delete')request.name=name.trim()
 let result
 try{result=await post('view_change',request,null,f.dataset.key)}
 catch(e){
   if(owner===ctx&&(e.status===404||e.viewState==='stale')){
     if(f.isConnected&&modal.open)await syncChangedViews(e.status===404?'视图已删除，已显示本板全部反馈':'视图已在别处修改，本次更改未保存')
     return
   }
   throw e
 }
 if(owner!==ctx||board!==ctx.board?.id)return
 const {id,rev}=result
 const entry={...ctx.saved_views.find(v=>v.id===id),id,rev,name:request.name}
 const dropped=request.op==='delete'&&selectedView(id)
 if(request.op==='save'){
   if(!ctx.saved_views.some(v=>v.id===id))ctx.saved_views.push(entry)
   activeView={id,owner:ctx.me.id,board,signature:JSON.stringify(request.filters)}
 }else if(request.op==='rename')ctx.saved_views=ctx.saved_views.map(v=>v.id===id?entry:v)
 else{
   ctx.saved_views=ctx.saved_views.filter(v=>v.id!==id)
   if(activeView?.id===id)activeView=null
 }
 syncFilters()
 if(dropped){await returnToBoard(result.data);note('视图已删除，已返回反馈广场');return}
 if(!f.isConnected||!modal.open)return
 if(request.op!=='save'&&ctx.saved_views.length)viewManage()
 else{closeDialog();modal.replaceChildren();$('#saved-view')?.focus({preventScroll:true})}
 note({save:'已保存视图',rename:'已重命名',delete:'已删除视图'}[request.op])
}
async function openView(id){
 if(!ctx.saved_views?.some(v=>v.id===id))return
 clearTimeout(delay);++bootEpoch
 const seq=++version,owner=ctx,list=$('#list')
 setFollowBatch();list.setAttribute('aria-busy','true')
 $('#more').replaceChildren()
 list.innerHTML='<div class="loading" role="status">正在切换视图…</div>'
 try{
   const r=await readPage('list',{view_id:id})
   if(seq!==version||ctx!==owner||!list.isConnected)return
   ctx.saved_views=r.views
   useFilters(r.filters,id,r.category)
   historyTo(0,true)
   await render({view,board,data:r.data})
   $('#saved-view')?.focus({preventScroll:true})
 }catch(e){
   if(seq!==version||ctx!==owner||!list.isConnected||e.name==='AbortError')return
   if([404,409].includes(e.status)){
     await syncChangedViews(e.status===404?'视图已删除，已显示本板全部反馈':'视图条件已失效，已显示本板全部反馈')
     return
   }
   rows=[];syncFilters();list.removeAttribute('aria-busy')
   list.innerHTML=empty('无法打开视图',e.message,b('retryView','重试','soft',id))
 }
}
// Sender adapted from the shared cloud-v1 transfer.js. No receiver or file storage here.
const sendSummary=(()=>{
const duration=5*60*1000
const validStamp=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value)
const changed='登录账号已变化，请刷新后再试'
const mismatch='两个网站的通行证不同，请切换到同一个 AppSec 账号后重试'
const expired='传送已结束，请从原页面重新打开'
let active


function linkOrigin(key) {
    return 'https://sheets.wawacm.com'
}
const proofHeaders=(peer,nonce)=>({'X-Cloud-Transfer':peer+'.'+nonce})

async function identify(peer,nonce){
    const result=await adapter.session(proofHeaders(peer,nonce))
    if(!validStamp(result?.stamp))throw Error('请先在本站账号设置中关联 AppSec 通行证')
    return result
}
function confirmSame(a,b){
    if(a.stamp!==b.stamp||String(a.id)!==String(b.id)||a.csrf!==b.csrf)throw Error(changed)
}

function send(target,makeFile){
    if(target!=='sheets')return
    if(active&&!active.window.closed){active.window.focus();return}
    active?.stop()
    const nonce=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
    const from='vote'
    const origin=linkOrigin(target)
    const child=window.open(origin+'/#cloud='+from+'.'+nonce,'_blank')
    if(!child){failure(Error('浏览器拦截了新窗口，请允许本站打开窗口后重试'));return}
    const stop=()=>{
        clearInterval(timer)
        window.removeEventListener('message',onMessage)
        if(active?.window===child)active=null
    }
    const deadline=Date.now()+duration
    const timer=setInterval(()=>{
        if(child.closed||Date.now()>=deadline)stop()
    },1000)
    active={window:child,stop}
    const initial=identify(target,nonce).then(value=>({value}),error=>({error}))
    async function onMessage(event){
        if(event.source!==child||event.origin!==origin||event.data?.nonce!==nonce)return
        if(event.data.type==='yunyi-cancel'){stop();return}
        if(event.data.type!=='yunyi-ready')return
        const port=event.ports[0]
        if(!port)return
        window.removeEventListener('message',onMessage)
        port.onmessage=({data})=>{
            if(data?.type==='saved')note('已保存到'+'云亦表格')
            if(data?.type==='saved'||data?.type==='closed'){port.close();stop()}
        }
        try{
            const {value:first,error}=await initial
            if(error)throw error
            if(event.data.stamp!==first.stamp)throw Error(mismatch)
            const file=await makeFile()
            if(!(file instanceof Blob)||!file.name||!file.size)throw Error('没有可传送的内容')
            if(target==='sheets'&&file.size>12582912)throw Error('云亦表格单个文件上限为 12 MiB，请拆分后再试')
            if(target==='memo'&&file.size>104857600)throw Error('Memo 单个文档上限为 100 MiB')
            confirmSame(first,await identify(target,nonce))
            if(child.closed||active?.window!==child||Date.now()>=deadline)throw Error(expired)
            port.postMessage({type:'file',file,stamp:first.stamp})
        }catch(e){
            port.postMessage({type:'error',message:e.message||'读取文件失败'})
            port.close()
            stop()
        }
    }
    window.addEventListener('message',onMessage)
    initial.then(({error})=>{
        if(!error||active?.window!==child)return
        stop()
        child.close()
        failure(error)
    })
}


 const adapter={async session(headers){
   const {csrf,me}=ctx,expected=board
   if(!me||!editor()||!ctx.board.browse)throw Error('当前反馈板不允许导出')
   const res=await fetch('/api/sheet_session?board='+expected,{cache:'no-store',credentials:'same-origin',headers:{...headers,'X-CSRF-Token':csrf},signal:AbortSignal.timeout(10000)})
   if(ctx.csrf!==csrf||expected!==board||!res.ok)throw Error(res.status===503?'表格互通暂不可用，请稍后重试':'请核对登录账号和导出权限')
   return {id:me.id,csrf,stamp:(await res.json()).stamp}
 }}
 return (csv,owner)=>send('sheets',async()=>{
   if(ctx!==owner||!modal.open||!$('#summary-count',modal))throw Error(changed)
   return new File(['\ufeff',csv],'回声反馈汇总.csv',{type:'text/csv;charset=utf-8'})
 })
})()
let sheetPreview
// Selection and undo stay in this tab and this board session only.
const picks=new Map()
let bulkActive=false,bulkScope='',bulkUndo,bulkPreview,undoTimer
function resetBulk(){
 clearTimeout(undoTimer);picks.clear();bulkScope='';bulkActive=false;bulkPreview=bulkUndo=null
}
function canBulk(){
 return !embed&&view==='board'&&editor()&&ctx.me&&ctx.board?.id===board&&!!ctx.csrf
}
function bindBulk(){
 const key=editor()&&ctx.me&&ctx.board?.id===board?[ctx.csrf,board,ctx.me.id,ctx.role].join(':'):''
 if(key!==bulkScope){resetBulk();bulkScope=key}
}
function bulkTools(){
 if(!canBulk())return ''
 return b('bulkMode',bulkActive?'退出整理':tit('ListFilter','批量整理'),'soft')+
  (bulkUndo?b('bulkUndo',tit('RotateCcw','撤销上次整理'),'soft'):'')
}
function bulkPick(i){
 if(!bulkActive||!canBulk()||!i.edit_stamp)return ''
 return `<label class="bulk-pick"><input type="checkbox" name="bulkPick" aria-label="选择反馈 #${i.id}" value="${i.id}" ${picks.has(i.id)?'checked':''}></label>`
}
function updatePicks(){
 const bar=$('#bulk-bar')
 if(!bar)return
 if(!bulkActive||!canBulk()){bar.replaceChildren();return}
 const eligible=rows.filter(i=>i.edit_stamp),here=eligible.filter(i=>picks.has(i.id)).length
 const off=picks.size-here
 bar.innerHTML=`<strong role="status">已选 ${picks.size} 条${off?' · 本页外 '+off+' 条':''}</strong>`+
   (eligible.length?b('pickPage',here===eligible.length?'取消本页':'选中本页','subtle'):'')+
   (picks.size?b('clearPicks','清空','subtle')+b('bulkEdit','改状态或分类','primary')+
   (ctx.board.browse?b('pickSummary','汇总所选到表格','soft'):''):'<small>最多选 50 条，可跨页勾选</small>')
}
function changePicks(items,on){
 if(!bulkActive||!canBulk())return
 const add=items.filter(i=>i.edit_stamp&&!picks.has(i.id))
 if(on&&picks.size+add.length>50)note('最多选择 50 条，请逐条勾选或先清空')
 else if(on)for(const i of add)picks.set(i.id,{id:i.id,stamp:i.edit_stamp})
 else for(const i of items)picks.delete(i.id)
 for(const el of $$('input[name=bulkPick]'))el.checked=picks.has(+el.value)
 updatePicks()
}
function bulkEdit(){
 if(!canBulk()||!picks.size)return
 const keep=[['','保持不变']]
 const field=label('分类',select('category',[...keep,...ctx.categories.map(c=>[c.id,c.name])]))
 const categories=ctx.more_categories?`<div class="category-field">${field}${b('findCategory','查找其他分类','subtle')}<div class="field-lookup" hidden></div></div>`:field
 dialog('整理 '+picks.size+' 条反馈',form('organize',label('状态',select('status',[...keep,...flows()]))+categories,'预览变更'))
}
function bulkStats(r){return ` ${r.changed} 条，跳过 ${r.skipped} 条，保持不变 ${r.unchanged} 条`}
async function previewBulk(payload,description){
 if(!canBulk())return
 const owner=ctx,epoch=modalEpoch,scope=bulkScope
 const r=await post('organize_preview',payload)
 if(owner!==ctx||epoch!==modalEpoch||scope!==bulkScope||!canBulk())return
 dialog(payload.undo?'撤销上次整理':'确认批量整理',`<div class="stack"><strong id="bulk-impact">将${payload.undo?'还原':'更改'}${bulkStats(r)}</strong>
 <p>${esc(description)}</p><small>有冲突或已锁定的反馈会跳过，不发送通知。${payload.undo?'':'可在本页 10 分钟内撤销上次整理。'}</small>
 <div class="actions">${b('close','取消','soft')}${r.changed?b('commitBulk',payload.undo?'确认撤销':'确认更改','primary'):''}</div></div>`)
 bulkPreview={owner,scope,payload,epoch:modalEpoch,key:crypto.randomUUID()}
}
async function commitBulk(){
 const op=bulkPreview
 if(!op||op.epoch!==modalEpoch||op.owner!==ctx||op.scope!==bulkScope||!canBulk())return
 const r=await post('organize',op.payload,null,op.key)
 if(op.owner!==ctx||op.scope!==bulkScope)return
 bulkPreview=null
 if(op.epoch===modalEpoch)closeDialog()
 if(op.payload.undo)bulkUndo=null
 if(r.until){
   bulkUndo=op.key
   clearTimeout(undoTimer)
   undoTimer=setTimeout(()=>{bulkUndo=null;if(canBulk())syncFilters()},Math.max(0,r.until*1000-Date.now()))
 }
 if(r.counts)ctx.counts=r.counts
 for(const c of r.categories||[]){
   const prior=ctx.categories.find(x=>x.id===c.id)
   if(prior)prior.qty=c.qty
   const el=$('#side [data-act=category][data-id="'+c.id+'"] em')
   if(el)el.textContent=c.qty
 }
 if(canBulk()){
   picks.clear();syncFilters();updatePicks()
   if($('.rail'))$('.rail').outerHTML=aside()
   await loadList(false,page)
 }
 note((op.payload.undo?'已还原':'已更改')+bulkStats(r))
}
async function previewSummary(picked=false){
 const owner=ctx,epoch=++modalEpoch,filters=currentFilters()
 if(view!=='board'||!editor()||!ctx.board.browse)return
 const entries=[...picks.values()]
 if(picked&&(!canBulk()||!entries.length))return
 const {rows}=await api('/api/sheet_summary',picked?{board,entries}:{board,filters})
 if(picked&&(!bulkActive||entries.length!==picks.size||entries.some(e=>picks.get(e.id)!==e)))return
 if(epoch!==modalEpoch||owner!==ctx||view!=='board'||JSON.stringify(filters)!==JSON.stringify(currentFilters()))return
 const lines=rows.map(r=>[Object.hasOwn(statusIcons,r.status)?ctx.states[r.status]:'其他',Object.hasOwn(kinds,r.kind)?kinds[r.kind]:'其他',Number(r.qty),r.kind==='support'?Number(r.supports):''])
 if(!lines.length){note('当前筛选没有可汇总的反馈');return}
 const head=['状态','类型','反馈数','支持票']
 const csv=[head,...lines].map(row=>row.join(',')).join('\r\n')
 dialog('发送到云亦表格',`<div class="stack"><strong id="summary-count">${picked?'所选':'当前筛选'}共 ${lines.reduce((n,r)=>n+r[2],0)} 条公开反馈</strong><table class="sheet-counts">${[head,...lines].map(row=>'<tr>'+row.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')}</table><small>仅发送上表统计，不含标题、正文、账号、搜索词或投票明细。请在表格中确认导入。</small>${b('sendSummary','在云亦表格中打开','primary')}</div>`)
 sheetPreview={owner,csv,epoch:modalEpoch}
}
function sourceKey(value){return Object.keys(ctx.sources||{}).find(k=>ctx.sources[k]===value)||''}
function sourceTools(road=false){
 if(board!==1||!ctx.sources||embed)return ''
 const code=road?roadSource:sourceKey(tag)
 const entries=[['','全部产品'],...Object.entries(ctx.sources)]
 return `<label class="filter source-picker ${code?'selected':''}">${icon('Layers',16)}<span>${esc(ctx.sources[code]||'来源产品')}</span>${icon('ChevronDown',14)}${select('source',entries,code,'id="source-filter" aria-label="来源产品"')}</label>`+
  (code?b(road?'sourceBoard':'sourceRoad',road?'查看反馈':'查看路线图','soft',code):'')
}

function filterSummary(){
 return (view==='board'?sourceTools()+bulkTools()+(!bulkActive&&editor()&&ctx.board.browse?b('previewSummary',tit('ChartColumn','汇总到表格'),'soft'):''):'')+savedTools()+(tag&&!(view==='board'&&sourceKey(tag))?b('clearTag',esc('#'+tag)+icon('X',14),'chip','','移除标签 '+tag):'')+
   (hasFilters()?b('clearFilters',tit('RotateCcw','清除筛选'),'clear-filters'):'')
}
function syncFilters(){
 const box=$('#filter-tags')
 if(!box)return
 box.innerHTML=filterSummary()
 for(const [id,value,placeholder] of [['kind-filter',kindFilter,'类型'],['phase',phase,view==='follow'?'全部状态':'状态']]){
   const control=$('#'+id),label=control.closest('.filter')
   label.classList.toggle('selected',!!value)
   $('span',label).textContent=value?control.selectedOptions[0].textContent:placeholder
 }
}
function filters(){
 return `<div class="toolbar"><div class="search">${icon('Search',17)}<input type="search" id="search" autocomplete="off" enterkeyhint="search" aria-label="搜索反馈" placeholder="搜索反馈" maxlength="100" value="${esc(term)}"></div>
 <div class="sort">${[['hot','热门'],['new','最新'],['votes','票数'],['trend','趋势']].map(([v,n])=>b('sort',n,sort===v?'active':'',v)).join('')}</div>
 <label class="filter kind-filter ${kindFilter?'selected':''}">${icon('Layers',17)}<span>${kinds[kindFilter]||'类型'}</span>${icon('ChevronDown',14)}${select('kind-filter',[['','全部类型'],...Object.entries(kinds)],kindFilter,'id="kind-filter" aria-label="按反馈类型筛选"')}</label>
 <label class="filter ${phase?'selected':''}">${icon('ListFilter',17)}<span>${phase?esc(ctx.states[phase]):view==='follow'?'全部状态':'状态'}</span>${icon('ChevronDown',14)}${select('filter',[['','全部状态'],...flows().filter(([s])=>s!=='pending')],phase,'id="phase" aria-label="按状态筛选"')}</label></div>
 ${view==='follow'?followTools():''}<div id="filter-tags">${filterSummary()}</div><div id="bulk-bar"></div>`
}
function voteButton(i){
 const on=!!i.selection?.length
 return `<button type="button" class="vote ${on?'voted':''}" data-act="${i.kind==='support'?'vote':'item'}" data-id="${i.id}" aria-pressed="${on}" aria-label="${i.kind==='support'?(on?'撤回支持':'支持'):'参与意见投票'} ${esc(i.title)}" ${i.kind==='support'&&(i.closed||i.locked||i.status==='pending')?'disabled':''}>${icon(i.kind==='support'?'ChevronUp':'ChartColumn',20)}<span>${i.total??'—'}</span></button>`
}
function itemCard(i){
 return `<article class="feedback" data-row="${i.id}">${view==='review'?check('pick','',selected.has(i.id),i.id):bulkPick(i)}${voteButton(i)}<div class="copy"><div class="row-title"><a data-act="item" data-id="${i.id}" href="${link(view,i.id)}">${i.progress_unread?'<span class="progress-unread">未读</span>':''}${i.pinned?icon('Pin',15):''}${esc(i.title)}${i.locked?icon('Lock',14):''}</a>${status(i.status)}</div>
 <p>${esc(i.body)}</p><div class="meta">${i.kind!=='support'?`<span class="poll-mark">${i.kind==='single'?'单选':'多选'}</span>`:''}<span>${esc(i.category_name||catName(i.category))}</span><i></i><time title="${fullDate(i.created)}">${ago(i.created)}</time>${i.tags?i.tags.split(',').slice(0,1).map(t=>b('tag','#'+esc(t),'tag',t)).join(''):''}
 ${b('item',icon('MessageCircle',15)+i.replies,'replies',i.id,'查看评论')}</div></div></article>`
}
function renderList(){
 updatePicks()
 const list=$('#list');if(!list)return
 if(!rows.length&&page>1&&['board','mine'].includes(view)){
   list.innerHTML=empty('这一页没有反馈','',b('listPage','回到第一页','soft',1));return
 }
 if(!rows.length&&view==='follow'&&hasFilters()){
   list.innerHTML=empty(onlyUnread?'没有未读进展':'没有符合条件的关注','',b('resetFollows','查看全部关注','soft'))
   return
 }
 list.innerHTML=rows.map(itemCard).join('')||empty(hasFilters()?'没有匹配的反馈':view==='review'?'没有待审建议':view==='follow'?'还没有关注的建议':'这里还没有反馈',hasFilters()?'换个关键词或放宽筛选条件。':view==='follow'?'在建议详情点「关注」，就能在这里跟进进展。':'',view==='board'?b('new','提交反馈','soft'):view==='follow'?b('nav','逛逛反馈广场','soft','board'):'')
}
async function loadList(append=false,requestedPage=1,initial=null){
 clearTimeout(delay)
 const seq=++version, el=$('#list');if(!el)return
 const follows=view==='follow'
 if(follows)setFollowBatch()
 if(!append){el.setAttribute('aria-busy','true');$('#more').replaceChildren();$('#list-pages')?.replaceChildren()}
 let data
 try{
   data=initial??await readPage('list',{sort,filter:['mine','follow','review'].includes(view)?view:'',q:term,category,status:phase,tag,...(kindFilter?{kind:kindFilter}:{}),page:append?page+1:requestedPage,...(follows?{unread:onlyUnread?1:0}:{})})
 }catch(e){
   if(seq!==version||!el.isConnected||e.name==='AbortError')return
   el.removeAttribute('aria-busy')
   if(e.status===403){await boardAccessLost();return}
   if(follows){
     rows=[];$('#more').replaceChildren()
     el.innerHTML=empty('暂时无法读取关注',e.message,b('reload','重新加载','soft'))
     return
   }
   if(!append&&e.status!==403&&$('#search')){
     rows=[];$('#more').replaceChildren()
     el.innerHTML=empty('无法加载反馈',e.message,b('retryFilters','重试','soft',requestedPage));return
   }
   throw e
 }
 if(seq!==version||!el.isConnected)return
 if(follows&&!data.items.length&&requestedPage>1)return loadList()
 rows=append?[...rows,...data.items]:data.items;page=data.page;renderList();el.removeAttribute('aria-busy')
 if(follows)setFollowBatch(data.progress_batch)
 const paged=!embed&&['board','mine'].includes(view)
 if(paged){
   if(!$('#list-pages'))el.insertAdjacentHTML('beforebegin','<div id="list-pages"></div>')
   $('#list-pages').innerHTML=pageTools('listPage',page,data.more)
   rememberList()
 }
 $('#more').innerHTML=paged?pager('listPage',page,data.more):follows?pager('followPage',page,data.more):data.more?b('more','加载更多','soft'):''
}
// The URL and history only carry public navigation and an opaque handle.
// Results are never saved. Every Back navigation rechecks access and reads the requested page.
function rememberList(anchor=0){
 if(embed||!['board','mine'].includes(view)||ctx.board?.id!==board||!$('#list:not([aria-busy])')||new URL(location.href).searchParams.has('item'))return
 if(anchor&&!rows.some(r=>r.id===anchor))return
 const key=history.state?.votePage||crypto.randomUUID()
 const id=activeView&&selectedView(activeView.id)?activeView.id:null
 places.delete(key)
 places.set(key,{board,view,owner:ctx.me?.id,role:ctx.role,page,id,filters:id?null:currentFilters(),anchor})
 if(places.size>12)places.delete(places.keys().next().value)
 if(history.state?.votePage!==key)history.replaceState({votePage:key},'')
}
async function boardAccessLost(){
 clearPrivateView()
 if(embed){root.innerHTML=empty('没有访问权限');return}
 view='board';board=0
 history.replaceState({},'','/?view=board')
 root.innerHTML='<main class="initial loading" role="status">正在返回可访问的反馈板…</main>'
 const epoch=++bootEpoch
 try{
   const fresh=await get('boot',{initial:'board'})
   if(epoch!==bootEpoch)return
   ctx=fresh;paintTheme()
   if(!fresh.board){root.innerHTML=empty('暂无可访问的反馈板','',b('home','返回首页','soft'));return}
   board=fresh.board.id
   history.replaceState({},'','/?board='+board+'&view=board')
   const first=ctx.initial;delete ctx.initial
   await render(first);note('访问权限已变化，已返回可访问的反馈板')
 }catch(e){
   if(epoch===bootEpoch&&!e.sessionState&&e.status!==401)root.innerHTML=empty('暂时无法读取反馈板','',b('retrySession','重新加载','soft'))
 }
}
async function restoreList(place){
 const epoch=++bootEpoch,owner=ctx
 ++version;rows=[];selected.clear()
 root.innerHTML='<main class="initial loading" role="status">正在恢复筛选和页码…</main>'
 try{
   const args=place.id?{view_id:place.id}:{resume:place.filters}
   const r=await readPage('list',{...args,page:place.page})
   if(epoch!==bootEpoch||owner!==ctx)return
   if(!r.filters||!r.data)return start(true)
   if(r.views)ctx.saved_views=r.views
   useFilters(r.filters,place.id,r.category)
   await render({view,board,data:r.data})
   if(epoch!==bootEpoch||owner!==ctx)return
   const anchor=place.anchor&&$('[data-row="'+place.anchor+'"] .row-title a')
   if(anchor){anchor.focus({preventScroll:true});anchor.scrollIntoView({block:'center'})}
   else window.scrollTo(0,0)
 }catch(e){
   if(epoch!==bootEpoch||owner!==ctx||e.sessionState||e.name==='AbortError')return
   if(e.status===403)return boardAccessLost()
   if([404,409,422].includes(e.status))return syncChangedViews('原筛选已失效，已显示本板全部反馈')
   root.innerHTML=empty('暂时无法恢复列表',e.message,b('retryPlace','重试','soft'))
 }
}
function entryArgs(){
 const q=new URL(location.href).searchParams
 if(view==='road'&&(roadRef||roadTerm||roadVoted))return {}
 if(!embed&&view==='road'&&board&&(roadSource||q.has('stage')||q.has('page')||q.has('recent')||q.has('order')))
   return {initial:'road',stage:roadStage,page:roadNumber,link:1,...(roadSource?{source:roadSource}:{}),...(roadRecent?{recent:roadRecent}:{}),...(roadOrder?{order:roadOrder}:{})}
 if(embed||location.pathname!=='/'||!['board','mine','follow'].includes(view)||(!board&&q.size))return null
 if(['item','new','login','ai'].some(k=>q.has(k)))return null
 if(!q.has('view')&&['mine','follow'].includes(q.get('filter')))view=q.get('filter')
 if([...q.keys()].every(k=>k==='board'))return {initial:'board',prefer:1}
 const explicit={initial:view,link:1}
 if(q.get('category')&&/^[1-9][0-9]{0,8}$/.test(q.get('category')))explicit.category=+q.get('category')
 if(Object.hasOwn(statusIcons,q.get('status'))&&!['pending','duplicate'].includes(q.get('status')))explicit.status=q.get('status')
 if(Object.hasOwn(kinds,q.get('kind')))explicit.kind=q.get('kind')
 if(['hot','new','votes','trend'].includes(q.get('sort')))explicit.sort=q.get('sort')
 if(view==='follow'&&q.get('unread')==='1')explicit.unread=1
 if(q.has('q')||q.has('tag')){
   term=[...(q.get('q')||'').trim()].slice(0,100).join('')
   tag=[...(q.get('tag')||'').trim()].slice(0,32).join('')
   category=explicit.category||0;phase=explicit.status||'';sort=explicit.sort||'hot';kindFilter=explicit.kind||'';onlyUnread=!!explicit.unread
   q.delete('q');q.delete('tag');history.replaceState({},'','/?'+q)
   return category?{category}:{}
 }
 if(view==='board'&&q.has('view')&&[...q.keys()].every(k=>['board','view'].includes(k)))return {initial:'board'}
 return explicit
}
async function boot(historyView=false,entry=false){
 const supplied=entry?entryArgs():null
 const combined=board>0&&!embed&&(view==='kanban'||(historyView&&window.VoteAssets&&['board','changes','road'].includes(view)))
 const initial=window.VoteAssets?.boot?.initial??(combined?view:'')
 if(view==='kanban'&&!embed)prepareDrag()
 const epoch=++bootEpoch
 let fresh
 try{fresh=await get('boot',supplied??(category?{category}:initial===view?{initial}:{}))}
 catch(e){
   if(epoch!==bootEpoch)return false
   if(!entry||embed||!board||e.sessionState||!(e.status===403||supplied?.link&&e.status===422))throw e
   const badStage=view==='road'&&e.status===422
   view=badStage?'road':'board';roadSource=roadStage=roadRecent=roadOrder=roadTerm=roadRef='';roadVoted=false;roadNumber=1;term=phase=tag=kindFilter='';sort='hot';category=0;onlyUnread=false;activeView=null
   if(e.status===403)board=0
   fresh=await get('boot',{initial:view})
   if(epoch!==bootEpoch)return false
   if(fresh.board)history.replaceState({},'','/?board='+fresh.board.id+'&view='+view)
   note('原列表不可用，已返回可访问的反馈板')
 }
 if(epoch!==bootEpoch)return false
 if(ctx.me&&(ctx.me.id!==fresh.me?.id||ctx.role!==fresh.role||ctx.board?.id!==fresh.board?.id))clearPrivateView()
 ctx=fresh;paintTheme()
 if(!ctx.board){
   if(!ctx.demo&&!ctx.me&&ctx.login&&!embed){
     root.innerHTML=`<main class="passport" id="main"><div class="passport-inner"><img src="${staticURL('mark.svg')}" width="62" height="62" alt=""><h1>登录回声</h1><p>提出建议、参与投票，跟进产品进展。</p>${b('login',tit('LogIn','使用 AppSec 登录'),'primary')}${b('register','注册通行证','register-link')}</div></main>`
   }else root.innerHTML=empty(ctx.me?'还未加入工作区':'请先登录','此工作区仅对成员开放。',embed?'':b('account',ctx.me?'我的账号':ctx.demo?'选择演示身份':'登录','primary'))
   return false
 }
 board=ctx.board.id
 if(entry&&ctx.initial?.filters)useFilters(ctx.initial.filters,ctx.initial.view_id,ctx.initial.category)
 if(ctx.default_unavailable)note('默认视图的条件已失效，已显示全部反馈')
 return true
}
async function render(first=null){
 bindBulk()
 ++version;selected.clear();followBatch=null
 if(view==='follow'&&ctx.board&&!flows().some(([s])=>s===phase&&s!=='pending'))phase=''
 if(!ctx.board)return
 if((['admin','review'].includes(view)&&!staff())||(view==='kanban'&&!editor())||(['mine','follow','inbox'].includes(view)&&!member())){
   view='board';if(location.pathname!=='/admin')historyTo(0,true);account()
 }
 const list=['board','mine','follow','review'].includes(view)
 root.innerHTML=`<div class="shell ${embed?'embedded':''} ${view==='kanban'?'fluid':''}">${embed?'':sidebar()}<main id="main" tabindex="-1">${embed?`<div class="pagehead"><h1>${esc(ctx.board.product_name)}</h1><a href="${link()}" target="_blank" rel="noopener">打开反馈板 ${icon('ArrowUpRight')}</a></div>`:header()}<div id="content" class="${list&&view!=='review'&&!embed?'columns':''}">${list?`<div class="feed">${view==='review'?`<div class="bar">${select('batch',flows(),'accepted','aria-label="批量状态"')}${b('batch','批量修改','primary')}</div>`:filters()}<div id="list" aria-live="polite"><div class="loading" role="status">正在加载…</div></div><div id="more"></div></div>${view==='review'||embed?'':aside()}`:'<div class="loading" role="status">正在加载…</div>'}</div></main></div>`
 const frame=$('#content')
 try{
    const initial=first?.view===view&&first.board===board?first.data:null
    if(list)await loadList(false,1,initial)
    else if(view==='changes')await releases(1,initial)
    else if(view==='road'||view==='kanban')await roadmap(view==='road'?roadNumber:1,initial)
    else if(view==='admin')await managePanel()
    else if(view==='inbox')await inbox()
 }catch(e){
    if(!frame.isConnected||e.name==='AbortError')return
    if(e.status===403){clearPrivateView();root.innerHTML=empty('没有访问权限',e.message,b('home','返回首页','soft'));return}
    frame.innerHTML=empty('无法加载',e.message,b('reload','重新加载','soft'))
 }
}
async function refresh(entry=false){
 if(!await boot(false,entry))return
 const first=ctx.initial;delete ctx.initial
 await render(first)
}
async function nav(v='board',args={}){
 if(['mine','follow','inbox'].includes(v)&&!member()){$('.shell')?.classList.remove('show');account('登录后即可查看我的反馈、关注与消息通知。');return}
 ++version;++bootEpoch;pageRead?.abort();clearTimeout(delay);closeDialog()
 const keep=args.keep&&view===v&&!args.board
 if(!keep){
   activeView=null
   category=0;phase=tag=term=kindFilter='';sort='hot';onlyUnread=false
 }
 roadSource=roadStage=roadRecent=roadOrder=roadTerm=roadRef='';roadVoted=false;roadNumber=1
 if(v==='road'&&args.source&&Object.hasOwn(ctx.sources||{},args.source))roadSource=args.source
 view=v;category=args.category??category;phase=args.phase??phase;tag=args.tag??tag;rows=[]
 if(args.board)board=+args.board
 historyTo(0,!!keep);window.scrollTo(0,0)
 // Each data request verifies its own session and board role. Don't run a second boot on every tab.
 if(!args.board&&ctx.board?.id===board&&(!category||catName(category)))await render()
 else{
   root.innerHTML='<main class="initial loading" role="status">正在打开反馈板…</main>'
   try{await refresh(!!args.board)}catch(e){
     if(!e.sessionState&&e.status!==401&&e.name!=='AbortError')root.innerHTML=empty('无法打开反馈板',e.message,b('retrySession','重试','soft')+b('home','返回首页','soft'))
   }
 }
}
async function start(historyView=false){
 try{
   if(!await boot(historyView,true))return
   const first=ctx.initial;delete ctx.initial
   const showing=render(first),q=new URL(location.href).searchParams
   const id=+q.get('item')
   if(id)await openItem(id,false)
   if(location.pathname==='/auth/error'){note('授权未完成，请重新登录');if(ctx.board&&!ctx.me)account()}
   if(location.pathname==='/auth/error')sessionStorage.removeItem('vote-open-ai')
   if(!embed&&ctx.board&&!ctx.demo&&(q.get('ai')==='1'||sessionStorage.getItem('vote-open-ai')==='1'&&ctx.me)){
    sessionStorage.removeItem('vote-open-ai')
    if(!ctx.me)account()
    else if(!member())note('加入当前工作区后即可使用 AI')
    else if(ctx.assistant)await aiPanel()
    else note('回声 AI 暂不可用，仍可手动处理反馈')
    await showing
    return
   }
   if(!embed&&ctx.board&&(!ctx.demo||q.has('product'))&&(q.has('new')||q.has('login'))){
    historyTo(0,true);if(q.has('new'))itemForm();else if(!ctx.me)account()
   }
   await showing
 }
 catch(e){if(e.sessionState||e.status===401||e.name==='AbortError')return;root.innerHTML=empty(e.status===403?'没有访问权限':'加载失败',e.message,(e.status===403?'':b('retrySession','重试','primary'))+b('home','返回反馈广场','soft'))}
}
window.addEventListener('popstate',event=>{
 clearTimeout(delay);pageRead?.abort();forgetPictures();const u=new URL(location.href);++modalEpoch;modal.close();detail=null;pendingBatch=followBatch=null;view=u.searchParams.get('view')||'board';if(!Object.hasOwn(modes,view))view='board';board=+u.searchParams.get('board')||(ctx.board?.id||0);category=0;term=phase=tag=kindFilter='';sort='hot';activeView=null;followLocation(u);roadLocation(u)
 if(view==='changes'&&!u.searchParams.has('item')&&event.state?.release&&ctx.board?.id===board&&$('.updates')){
   const {release,top,anchor}=event.state
   const el=$('#content')
   el.style.minHeight=el.offsetHeight+'px';el.innerHTML='<div class="loading" role="status">正在更新日志…</div>'
   modal.replaceChildren()
   releases(release).then(()=>{
     if(!el.isConnected)return
     el.style.minHeight=''
     if(anchor)$('[data-act=item][data-id="'+anchor+'"]',el)?.focus({preventScroll:true})
     window.scrollTo(0,top||0)
   }).catch(e=>{if(el.isConnected&&e.name!=='AbortError'){if(e.status===403)boardAccessLost();else el.innerHTML=empty('无法读取日志',e.message,b('reload','重试','soft'))}})
   return
 }
 const saved=places.get(event.state?.roadPage)
 if(view==='road'&&!roadRef&&saved&&saved.board===board&&ctx.board?.id===board&&saved.owner===ctx.me?.id&&saved.role===ctx.role){
   roadTerm=saved.term;roadVoted=!!saved.voted&&member()
   if(!u.searchParams.has('item')){restoreRoad(saved);return}
 }
 if(view==='road'&&ctx.me)root.innerHTML='<main class="initial loading" role="status">正在加载路线图…</main>'
 const place=places.get(event.state?.votePage)
 if(place&&!u.searchParams.has('item')&&ctx.board?.id===board&&place.board===board&&(place.view===view||!u.searchParams.has('view'))&&place.owner===ctx.me?.id&&place.role===ctx.role){
   restoreList(place).catch(failure);return
 }
 start(true)
})
window.addEventListener('offline',()=>note('网络已断开，恢复连接后再提交'))
window.addEventListener('online',()=>note('网络已恢复'))
// A preview shares the open dialog, keeping the original form and File objects intact.
let matchTimer,matchSearch,matchView=null
function cancelMatches(){
 clearTimeout(matchTimer);matchSearch?.abort();matchView?.read?.abort()
 matchView=null
}
function findMatches(input,wait=330){
 const box=$('#similar',modal),q=input.value.trim()
 clearTimeout(matchTimer);matchSearch?.abort()
 box.hidden=true;box.replaceChildren()
 if([...q].length<2)return
 matchTimer=setTimeout(async()=>{
  if(!box.isConnected||!modal.open)return
  const search=matchSearch=new AbortController()
  box.hidden=false;box.setAttribute('aria-busy','true');box.textContent='正在查找相似反馈…'
  try{
   const found=(await get('similar',{q},search.signal)).filter(i=>i.id!==detail?.id)
   if(search.signal.aborted||!box.isConnected||q!==input.value.trim())return
   box.hidden=!found.length
   box.innerHTML='<strong>相似反馈</strong>'+found.map(i=>`<a data-act="match" data-id="${i.id}" href="${link('board',i.id)}"><span>${esc(i.title)}</span>${i.status?status(i.status,'plain'):''}${icon('ChevronRight',16)}</a>`).join('')
  }catch(e){
   if(search.signal.aborted||!box.isConnected)return
   if(e.status===403)return denyBoard()
   box.innerHTML='相似反馈暂时不可用 '+b('retryMatches','重试','soft')
  }finally{if(matchSearch===search)box.removeAttribute('aria-busy')}
 },wait)
}
function denyBoard(){
 clearPrivateView()
 root.innerHTML=empty('没有访问权限','',b('home','返回首页','soft'))
}
function resumeDraft(){
 const m=matchView
 if(!m)return
 m.read?.abort();matchView=null
 m.panel.remove();m.form.hidden=false
 $('#modal-title').textContent=m.heading
 modal.scrollTop=m.scroll
 const focus=m.trigger.isConnected?m.trigger:$('input[name=title]',m.form)
 focus.focus({preventScroll:true})
}
async function previewMatch(trigger,id){
 const form=$('form[data-form=compose]',modal)
 if(!form||$('button[type=submit]',form).disabled)return
 const panel=document.createElement('section')
 panel.className='match-preview'
 matchView={form,panel,id,trigger,scroll:modal.scrollTop,heading:$('#modal-title').textContent}
 form.hidden=true;form.after(panel);modal.scrollTop=0
 $('#modal-title').textContent='相似反馈'
 panel.innerHTML=b('resumeDraft',tit('ChevronLeft','返回草稿'),'subtle')+'<div class="match-content"></div>'
 $('button',panel).focus({preventScroll:true})
 await readMatch(matchView)
}
async function readMatch(m){
 const box=$('.match-content',m.panel)
 m.read?.abort();m.read=new AbortController()
 box.innerHTML='<div class="loading" role="status">正在加载反馈…</div>'
 try{
  const i=await get('item',{id:m.id,preview:1},m.read.signal)
  if(matchView!==m)return
  m.item=i
  const support=member()&&i.kind==='support'
  const canVote=support&&!i.locked&&!i.closed&&i.status!=='pending'
  const voted=!!i.selection?.length
  box.innerHTML=`<div class="stack"><h2>${esc(i.title)}</h2><div class="meta">${status(i.status)}${esc(i.category_name)}${i.kind==='support'?'<i></i>'+esc(i.total)+' 人支持':''}</div>
   <article class="md">${i.html}</article>
   ${member()&&i.kind!=='support'?poll(i,true):''}
   <div class="tools">${canVote?b('matchSupport',tit(voted?'Check':'ChevronUp',voted?'撤回支持':'支持'),'soft'+(voted?' active':'')):''}
   ${member()?b('matchFollow',tit(i.following?'BookmarkCheck':'Bookmark',i.following?'取消关注':'关注'),'soft'+(i.following?' active':'')):''}
   <a href="${link('board',m.id)}" target="_blank" rel="noopener">查看完整反馈 ${icon('ArrowUpRight',15)}</a></div></div>`
 }catch(e){
  if(matchView!==m||e.name==='AbortError')return
  if(e.status===403)return denyBoard()
  if(e.status===404)m.trigger.remove()
  box.innerHTML=empty(e.status===404?'这条反馈已不可用':'暂时无法加载反馈',e.message,e.status===404?'':b('retryMatch','重试','soft'))
 }
}
async function writeMatch(action,el){
 const m=matchView,i=m?.item
 if(!i||m.writing||!member())return
 const follow=action==='matchFollow'
 const selection=follow||action==='withdraw'?[]:action==='matchSupport'?(i.selection.length?[]:[0]):new FormData(el).getAll('choice').map(Number)
 if(action==='poll'&&!selection.length)throw Error('请至少选择一项')
 m.writing=true
 try{
  const result=follow?await post('follow',{id:i.id,on:!i.following}):await post('vote',{id:i.id,selection})
  if(follow&&view==='follow')loadList(false,page).catch(failure)
  if(!follow&&result.id===i.id){
   const row=rows.find(r=>r.id===i.id)
   if(row){Object.assign(row,result);renderList()}
  }
  if(matchView!==m)return
  if(follow){
   i.following=!i.following;el.classList.toggle('active',i.following)
   el.innerHTML=tit(i.following?'BookmarkCheck':'Bookmark',i.following?'取消关注':'关注')
   note(i.following?'已加入「我的关注」':'已取消关注')
  }else if(i.kind==='support'){
   Object.assign(i,result)
   const voted=!!i.selection.length
   el.classList.toggle('active',voted);el.innerHTML=tit(voted?'Check':'ChevronUp',voted?'撤回支持':'支持')
   $('.meta',m.panel).lastChild.textContent=i.total+' 人支持'
   note(voted?'已支持':'已撤回支持')
  }else{note(selection.length?'投票已保存':'已撤回投票');await readMatch(m)}
 }catch(e){
  if(matchView!==m)return
  if([403,404,409].includes(e.status))await readMatch(m)
  throw e
 }finally{m.writing=false}
}
function itemForm(i=null){
 if(!i)detail=null
 if(!member()&&!ctx.board.anon)return account('登录后即可提交反馈，并在发布后跟进处理进度。')
 compose=i?'edit':'create'
 const source=i?split(i.tags).find(v=>sourceKey(v)):''
 const extra=ctx.board.fields.map(k=>label(esc(k),input('extra',i?.extra?.[k]||'','选填',200))).join('')
 const polls=`<div id="poll-setup" class="stack" hidden>${label('选项 · 每行一个','<textarea name="choices" rows="4" maxlength="1200" placeholder="文件夹&#10;标签&#10;全文搜索"></textarea>')}
 <div class="pair">${label('结果公开时间',select('reveal',[['always','随时可见'],['after_vote','投票后'],['after_close','截止后']]))}${label('截止日期',input('until','','',40,false,'datetime-local'))}</div>
 ${check('changeable','允许改投和撤回',true)}${check('anonymous','隐藏投票者身份',true)}<small>每个账号一票。匿名只隐藏身份，不能保证每人仅有一个账号。</small></div>`
 dialog(i?'编辑反馈':'提交反馈',form('compose',`${!member()?'<p class="hint">匿名提交将进入审核。登录后可以管理自己的反馈。</p>':''}
 ${i?'':label('类型',select('kind',[['support','功能建议与反馈'],['single','单选投票'],['multi','多选投票']]))}
 ${ctx.sources?label('来源产品',select('productSource',[['','未指定'],...Object.entries(ctx.sources)],sourceKey(source))):''}
 ${label('标题',input('title',i?.title,'用一句话说明你的想法',140,true))}<div id="similar" aria-live="polite" hidden></div>
 ${label('描述',area('body',i?.body,'遇到了什么问题？你希望怎样改进？'))}
 ${i?'':polls}<div class="pair">${categoryField(i)}${label('优先度',select('priority',[[0,'较低'],[1,'一般'],[2,'较高']],i?.priority??1))}</div>
 <details ${i?'open':''}><summary>标签、使用场景及更多信息</summary><div class="stack">${label('标签',input('tags',i?.tags,'用逗号分隔，最多 6 个'))}${label('使用场景',input('scene',i?.scene,'例如通勤或会议记录',360))}${extra}</div></details>
 ${i?'':ctx.attachments_available===false?'<small>图片上传暂未开放，可以先提交文字反馈。</small>':`<div class="pictures"><label class="add-picture"><span>${tit('Image','添加图片')}</span><small id="picture-size" aria-live="polite">最多 4 张 · 共 3 MiB</small><input type="file" name="image" multiple accept="image/jpeg,image/png,image/webp" aria-label="添加图片" aria-describedby="picture-size"></label><div id="picture-preview"></div></div>`}`,i?'保存修改':'提交反馈'))
 const sourceSelect=$('select[name=productSource]',modal)
 if(sourceSelect){
   const title=$('input[name=title]',modal),tags=$('input[name=tags]',modal)
   const sync=()=>{sourceSelect.value=sourceKey(split(tags.value).find(v=>sourceKey(v)))}
   // The existing asynchronous menu assigns tags.value without dispatching input.
   const value=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')
   Object.defineProperty(tags,'value',{configurable:true,get:value.get,set(v){value.set.call(this,v);sync()}})
   tags.oninput=sync
   sourceSelect.onchange=()=>{
     const current=split(tags.value),old=current.find(v=>sourceKey(v)),next=ctx.sources[sourceSelect.value]
     const rest=current.filter(v=>!sourceKey(v))
     tags.value=[...(next?[next]:[]),...rest].join('，')
     if(old&&title.value.startsWith('【'+old+'】'))title.value=(next?'【'+next+'】':'')+title.value.slice(old.length+2)
     title.dispatchEvent(new Event('input',{bubbles:true}))
   }
   sync()
 }
 $('input[name=title]',modal)?.focus()
}
function poll(i,preview=false){
 const locked=i.closed||i.locked||i.status==='pending'||(!i.changeable&&i.selection.length)
 const choices=i.choices.map((t,n)=>{
   const pct=i.total?Math.round(i.results?.[n]*100/i.total):0
   return `<label class="choice">${i.visible?`<span class="progress" style="width:${pct}%"></span>`:''}<input type="${i.kind==='multi'?'checkbox':'radio'}" name="choice" value="${n}" ${i.selection.includes(n)?'checked':''} ${locked?'disabled':''}><span>${esc(t)}</span>${i.visible?`<small>${i.results[n]} 票 · ${pct}%</small>`:''}</label>`
 }).join('')
 return `<section class="poll"><div class="bar"><strong>${i.kind==='multi'?'多选':'单选'}投票</strong><small>${i.visible?i.total+' 人参与':i.reveal==='after_vote'?'投票后公开结果':'截止后公开结果'}</small></div>
 <form data-form="poll">${choices}<small>${i.closed?'已截止':i.until_at?fullDate(i.until_at)+' 截止':'长期开放'} · ${i.changeable?'可改投':'不可改投'} · ${i.anonymous?'匿名展示':'已授权的管理员可查参与名单'}</small>
 ${locked?'':`<div class="actions">${i.selection.length?b('withdraw','撤回投票','soft'):''}<button class="primary" type="submit">${i.selection.length?'确认改投':'提交投票'}</button></div>`}</form>
 ${preview?'':voteHistory(i)}</section>`
}
function controls(i){
 if(!staff()||i.target)return ''
 const edit=editor()?`${label('版本',input('milestone',i.milestone,'例如 2.6.0',60))}${i.kind==='support'?b('merge',tit('GitMerge','合并到其他建议'),'soft'):''}`:''
 return `<details class="admin-tools"><summary>${icon('Settings2',16)} 管理反馈</summary>${form('manage',`<div class="pair">${label('状态',select('status',editor()?flows():flows().filter(([k])=>['pending','accepted','declined',i.status].includes(k)),i.status))}${categoryField(i)}</div><div class="bar">${check('pinned','置顶',i.pinned)}${check('locked','锁定',i.locked)}</div>${edit}${admin()&&ctx.board.voters&&!i.anonymous&&i.reveal==='always'?b('voters','查看参与名单 · 将记录审计','soft'):''}`,'保存管理设置')}</details>`
}
function commentHtml(c){
 const parent=detail.comments.find(x=>x.id===c.parent)
 return `<div class="comment ${c.mode}"><div class="byline">${avatar(c.name,c.id)}<strong>${esc(c.name)}</strong>${c.mode==='note'?'<span class="private">仅团队可见</span>':c.mode==='announcement'?'<span class="official">团队公告</span>':''}${c.state==='pending'?status('pending'):''}<time>${ago(c.created)}</time></div>
 ${c.parent?`<div class="replyto">回复 ${parent?esc(parent.name):'#'+c.parent}</div>`:''}<div class="md">${c.html}</div><div class="comment-actions">${c.state==='approved'&&c.mode!=='note'&&member()&&!detail.locked?b('reply','回复','subtle',c.id):''}${staff()&&c.state==='pending'?b('approve','通过审核','subtle',c.id):''}${staff()||c.mine&&!detail.locked?b('delcomment','删除','subtle',c.id):''}</div></div>`
}
async function openItem(id,push=true,cp=1){
 if(embed){window.open(link('board',id),'_blank','noopener');return}
 const placeholder=!modal.open
 if(placeholder)dialog('反馈详情','<div class="loading" role="status">正在加载反馈…</div>',true)
 const epoch=++modalEpoch
 let i
 detailRead?.abort();detailRead=new AbortController()
 try{i=await get('item',{id,page:cp},detailRead.signal)}
 catch(e){
   if(epoch!==modalEpoch)return
   if(!placeholder)throw e
   dialog('反馈详情',empty('无法加载反馈',e.message,b('retryItem','重试','soft',id)),true)
   return
 }
 if(epoch!==modalEpoch)return
 if(push){
   if(view==='changes')history.replaceState({release:history.state?.release||1,top:scrollY,anchor:id},'')
   rememberList(id)
   if(view==='road'){
     const place=places.get(history.state?.roadPage)
     if(place){place.anchor=id;place.top=scrollY}
   }
   historyTo(id)
 }
 detail=i;replyTo=0

 const own=i.mine&&!i.locked&&!i.target
 dialog('反馈 #'+i.id,`${i.target?`<div class="notice">已合并到 ${b('item','反馈 #'+i.target+icon('ArrowRight',15),'subtle',i.target)}</div>`:''}
 <div class="detail-title">${i.kind==='support'&&!i.target?voteButton(i):''}<div><h2>${esc(i.title)}</h2><div class="meta">${status(i.status)}${esc(i.author_name)}<i></i>${date(i.created)}<i></i>${esc(i.category_name||catName(i.category))}</div></div></div>
 <article class="md detail-body">${i.html}</article>${i.images.length?`<div class="gallery">${i.images.map((m,n)=>`<a data-act="viewPhoto" data-id="${n}" href="/api/image?board=${board}&id=${m.id}" target="_blank" rel="noopener"><img loading="lazy" class="attachment" alt="反馈附图 ${n+1}" src="/api/image?board=${board}&id=${m.id}"></a>`).join('')}</div>`:''}
 ${i.scene?`<p class="context">使用场景　${esc(i.scene)}</p>`:''}
 ${Object.entries(i.extra).filter(([,v])=>v).map(([k,v])=>`<p class="context">${esc(k)}　${esc(v)}</p>`).join('')}
 <div class="tags">${i.tags.split(',').filter(Boolean).map(t=>b('tag','#'+esc(t),'chip',t)).join('')}${i.milestone?`<span class="chip">v${esc(i.milestone)}</span>`:''}${i.priority!==1?`<span class="chip">${i.priority?'高优先度':'低优先度'}</span>`:''}</div>
 ${i.kind!=='support'?poll(i):''}
 <div class="tools">${!i.target?b('follow',tit(i.following?'BookmarkCheck':'Bookmark',i.following?'取消关注':'关注'),i.following?'soft active':'soft'):''}${b('copy',tit('Link','复制链接'),'soft',i.id)}
 ${typeof i.ai_blocked==='boolean'&&i.mine?b('aiShield',tit(i.ai_blocked?'EyeOff':'Eye',i.ai_blocked?'已禁止 AI 读取':'禁止 AI 读取'),'soft'):''}${own?b('edit',icon('Pencil',16),'icon-btn','','编辑')+b('delete',icon('Trash2',16),'icon-btn','','删除反馈'):''}${b('flag',icon('Flag',16),'icon-btn','','举报')}</div>
 ${i.kind==='support'?voteHistory(i):''}
 ${i.merged.length?`<div id="sec-merged" class="stack">${sectionHTML(i,'merged')}</div>`:''}
 <details class="timeline" ${view==='follow'||i.progress_stamp?'open':''}><summary>状态时间线</summary><div id="sec-timeline">${sectionHTML(i,'timeline')}</div></details>
 ${controls(i)}
 <div class="section-title"><h3>讨论 · ${i.replies}</h3></div>
 ${i.target?'':!member()?b('account','登录后参与讨论','soft'):i.locked&&!staff()?'<small>此反馈已锁定</small>':form('comment',`<div id="replyto" hidden></div>${area('body','','写下你的看法，输入 @名字 提及成员',3000,3)}${staff()?select('mode',[['comment','公开评论'],['announcement','团队公告'],['note','私有备注']],'','aria-label="评论可见性"'):''}`,tit('Send','发送'),'comment-form')}
 <div class="comments">${i.comments.map(commentHtml).join('')}</div><div class="bar">${cp>1?b('commentPage','上一页','soft',cp-1):''}${i.more?b('commentPage','下一页','soft',cp+1):''}</div>`,true)
 if(i.progress_stamp)requestAnimationFrame(()=>markProgress(i))
}
function followCount(count){
 ctx.follow_unread=count
 const nav=$('[data-act=nav][data-id=follow]')
 if(!nav)return
 $('em',nav)?.remove()
 if(count){const badge=document.createElement('em');badge.textContent=String(count);nav.append(badge)}
}
async function markProgress(i){
 if(!i?.progress_stamp||!member()||document.hidden||!modal.open||detail!==i||i.marking)return
 const oldBoard=board,owner=ctx.me.id
 i.marking=true
 try{
  const r=await post('follow_seen',{id:i.id,stamp:i.progress_stamp})
  if(oldBoard!==board||owner!==ctx.me?.id)return
  delete i.progress_stamp;followCount(r.follow_unread)
  if(view==='follow'){await loadList(false,page);return}
  const row=rows.find(x=>x.id===i.id);if(row)row.progress_unread=false
  $(`[data-row="${i.id}"] .progress-unread`)?.remove()
 }catch(e){if(detail===i)failure(e)}finally{i.marking=false}
}
document.addEventListener('visibilitychange',async()=>{
 if(document.hidden)return
 if(!embed&&ctx.me&&['board','mine','road','kanban'].includes(view)&&ctx.board?.id===board){
   const owner=ctx,scope=board
   try{await get('list',{scope:1})}
   catch(e){
     if(ctx!==owner||scope!==board||e.sessionState||e.name==='AbortError')return
     if(e.status===403)return boardAccessLost()
     clearPrivateView();root.innerHTML=empty('暂时无法确认访问权限','',b('retrySession','重试','soft'));return
   }
 }
 if(view==='follow'&&member()){
   const current=ctx,scope=board
   try{
     const check=await get('boot')
     if(ctx!==current||scope!==board||view!=='follow')return
     if(check.csrf!==current.csrf||check.me?.id!==current.me?.id||check.role!==current.role){
       clearPrivateView();ctx={};location.reload();return
     }
     followCount(check.follow_unread)
     if(!modal.open)await loadList(false,page)
   }catch(e){
     if(ctx===current&&e.status===403){clearPrivateView();await start()}
     else failure(e)
     return
   }
 }
 markProgress(detail)
})
function pageTools(action,n,more){
 if(n===1&&!more)return ''
 const step=(target,ic,text,off)=>`<button type="button" class="page-step" data-act="${action}" data-id="${target}" aria-label="${text}" title="${text}" ${off?'disabled':''}>${icon(ic,17)}</button>`
 return `<form class="page-turn" data-turn="${action}" aria-label="跳转页码">
  ${step(n-1,'ChevronLeft','上一页',n<=1)}
  <label>第 <input type="number" inputmode="numeric" name="page" aria-label="页码" min="1" max="5000" step="1" required value="${n}"> 页</label>
  <button type="submit" class="page-go">跳转</button>${step(n+1,'ChevronRight','下一页',!more||n>=5000)}</form>`
}
async function turnPage(action,n){
 if(!Number.isInteger(n)||n<1||n>5000)return
 const owner=ctx,original=view
 try{
   if(action==='roadPage'&&view==='road'){
     if($('.roadmap[aria-busy]')||$('#road-voted[data-next]'))return
     await roadmap(n)
   }
   else if(action==='listPage'&&['board','mine'].includes(view))await loadList(false,n)
   else return
   if(owner===ctx&&view===original){
     const target=view==='road'?$('.roadmap .ticket-title'):$('#list .row-title a')
     target?.focus({preventScroll:true});window.scrollTo(0,0)
   }
 }catch(e){
    if(e.status===403&&owner===ctx)return boardAccessLost()
    throw e
 }
}
function pager(action,n,more,prefix=''){
 if(n>=5000)more=false
 if(n<=1&&!more)return ''
 const button=(p,ic,name)=>b(action,icon(ic,16),'soft',prefix+p,name)
 return `<nav class="pager" aria-label="翻页">${n>1?button(n-1,'ChevronLeft','上一页'):''}<small>第 ${n} 页</small>${more?button(n+1,'ChevronRight','下一页'):''}</nav>`
}
async function releases(n=1,initial=null){
 const el=$('#content'),owner=ctx
 const prior=!ctx.me&&n===1&&guestRelease?.board===board?guestRelease.data:null
 if(!initial&&!ctx.me&&!ctx.latest&&n===1)el.innerHTML='<div class="loading" role="status">正在检查是否有新版本…</div>'
 let res=initial??await readPage('changes',{page:n})
 if(!el.isConnected||owner!==ctx)return
 if(res.unchanged){
   if(!prior||prior.fingerprint!==res.fingerprint)throw Error('更新日志已变化，请重试')
   res=prior
 }
 const rr=res.items
 if(n===1&&!ctx.me&&ctx.board.browse&&res.fingerprint&&JSON.stringify(res).length<262144)guestRelease={board,data:res}
 if(!embed&&!new URL(location.href).searchParams.has('item'))history.replaceState({release:n},'')
 el.innerHTML=`<div class="updates">${rr.map((r,i)=>`<article class="update">${!i&&n===1?`<img class="release-cover" src="${staticURL('cover.svg')}" alt="群山湖畔">`:''}<div class="version-line">v${esc(r.milestone)} <time>${r.published?date(r.published):'未发布草稿'}</time></div><h2>${esc(r.title)}</h2><div class="md">${r.html}</div><div class="tools">${r.links.map(id=>b('item','需求 #'+id,'soft',id)).join('')}${!r.published?b('publish','发布更新','primary',r.id):''}</div></article>`).join('')||empty('暂时没有更新')}${pager('releasePage',n,res.more)}</div>`
}
let releaseChoices=new Set()
function releasedRows(result){
 return result.items.map(i=>check('links',i.title,releaseChoices.has(i.id),i.id)).join('')+pager('linkPage',result.page,result.more)||'<small>请先将关联的需求改为已发布。</small>'
}
async function releaseForm(){
 const epoch=++modalEpoch
 const done=await get('list',{status:'released',limit:25,sort:'new',page:1})
 if(epoch!==modalEpoch)return
 releaseChoices=new Set()
 dialog('编写更新日志',form('release',`${label('版本',input('milestone','','例如 2.5.0',60,true))}${label('标题',input('title','','这次更新带来了什么？',140,true))}${label('内容',area('body','','支持 Markdown 或纯文本',12000,7))}<strong>关联已发布需求 <small id="linkCount"></small></strong><div class="stack" id="releaseLinks">${releasedRows(done)}</div>${b('preview','预览内容','soft')}<article id="preview" class="md" hidden></article>`,'保存为草稿'))
}
const ticket=(i,kan)=>`<div class="ticket" data-key="${i.id}" data-pos="${i.seq}">${kan?`<span class="drag" title="拖动调整">${icon('GripVertical',16)}</span>`:''}<div>${b('item',esc(i.title),'ticket-title',i.id)}<div class="meta">${i.kind==='support'?icon('ChevronUp',14)+(i.total??'—'):icon('ChartColumn',14)+'意见投票'}<i></i>${esc(i.category_name||catName(i.category))}${(kan||i.progress_at)&&i.milestone?`<small>v${esc(i.milestone)}</small>`:''}${i.progress_at?`<i></i><time datetime="${new Date(i.progress_at*1000).toISOString()}" title="${esc(fullDate(i.progress_at))}">${ago(i.progress_at)}更新</time>`:''}</div></div>${kan?b('move',icon('Ellipsis',16),'icon-btn',i.id,'更改状态和顺序'):status(i.status)} </div>`
async function lanePage(el,id){
 const [stage,num]=id.split('-'),lane=el.closest('.lane'),list=$('.drop',lane)
 const res=await get('list',{sort:'road',status:stage,limit:40,page:+num})
 if(!el.isConnected)return
 list.innerHTML=res.items.map(i=>ticket(i,true)).join('')
 $('.pager',lane).outerHTML=pager('lanePage',res.page,res.more,stage+'-')
 lane.scrollIntoView({block:'start',inline:'nearest'})
 $('.ticket-title,.pager button',lane)?.focus({preventScroll:true})
}
let dragReady
function prepareDrag(){
 if(window.Sortable)return Promise.resolve(true)
 if(!dragReady)dragReady=(window.voteLoad?window.voteLoad(assetName('sortable.min.js')):script('/sortable.min.js'))
  .then(()=>!!window.Sortable,()=>false).finally(()=>{dragReady=null})
 return dragReady
}
async function restoreRoad(saved){
 const owner=ctx,frame=$('#content'),shell=$('.shell')
 // Keep the scroll extent, never the old cards. A fresh scoped read gates redisplay.
 if(!frame||!shell||!$('.roadmap',frame))return start(true)
 const height=frame.offsetHeight
 shell.inert=true;shell.style.visibility='hidden'
 frame.replaceChildren();frame.style.minHeight=height+'px'
 const loading=document.createElement('div')
 loading.className='initial loading';loading.setAttribute('role','status')
 loading.style.cssText='position:fixed;inset:0;pointer-events:none'
 loading.textContent='正在更新路线图…'
 root.append(loading)
 modal.replaceChildren()
 const current=()=>view==='road'&&owner===ctx&&frame.isConnected&&token===version
 const load=roadmap(roadNumber),token=version
 try{
   await load
   if(!current()||!$('.roadmap',frame))return
   shell.inert=false;shell.style.visibility='';frame.style.minHeight=''
   const ticket=saved.anchor&&$('.ticket[data-key="'+saved.anchor+'"] .ticket-title',frame)
   if(ticket)ticket.focus({preventScroll:true})
   window.scrollTo(0,saved.top||0)
 }catch(e){
   if(!current()||e.name==='AbortError')return
   if(e.status===422)return start(true)
   root.innerHTML=empty('无法刷新路线图',e.message,b('retrySession','重试','primary'))
 }finally{loading.remove()}
}
function roadTools(states,stage,recent,n,more,order){
 if(!states.length)return ''
 const range=[['','全部时间'],['7','近 7 天'],['30','近 30 天']]
 const sortBy=order||(recent?'updated':'version')
 const control=(key,title,ic,choices,value)=>`<label class="filter ${value&&value!=='version'?'selected':''}">${icon(ic,17)}<span>${esc(choices.find(([v])=>v===value)?.[1]||choices[0][1])}</span>${icon('ChevronDown',15)}${select(key,choices,value,`id="road-${key}" aria-label="${title}"`)}</label>`
 return `<div class="road-tools"><div class="road-filters">${control('stage','筛选路线图状态','ListFilter',[['','全部状态'],...states.map(st=>[st,ctx.states[st]])],stage)}${control('recent','公开更新时间','Clock3',range,recent)}${control('order','路线图排序','ListOrdered',[['version','按版本'],['updated','最近更新']],sortBy)}</div>${pageTools('roadPage',n,more)}</div>`
}
async function roadmap(n=1,initial=null,stage=roadStage,recent=roadRecent,order=roadOrder,word=roadTerm,voted=roadVoted){
 clearTimeout(delay)
 if(!recent&&order==='version')order=''
 const kan=view==='kanban',el=$('#content'),states=ctx.board.flow.filter(st=>!['pending','duplicate','declined',...(!kan?['accepted']:[])].includes(st))
 const ready=kan&&prepareDrag()
 const mode=kan?'kanban':'road',seq=++version
 voted=!!voted&&!kan&&!embed&&member()&&!roadRef
 const find=!kan&&(word||roadRef)
 const params={sort:'road',lanes:mode,page:n,...(!kan&&stage?{stage}:{}),...(!kan&&recent?{recent}:{}),...(!kan&&order?{order}:{})}
 if(!kan&&roadSource)params.source=roadSource
 if(voted)params.voted=true
 if(find){
   if(roadRef)params.ref=roadRef
   else params.q=word
 }
 let result
 try{result=(find||voted)?await readPage('list',params):initial??await readPage('list',params)}
 catch(e){
   if(!el.isConnected||seq!==version)return
   if(roadRef&&e.status===422){
     roadRef='';historyTo(0,true);note('搜索链接已失效，已恢复路线图')
     return roadmap(1,null,stage,recent,order,'')
   }
   if(e.status===403&&!kan)return boardAccessLost()
   throw e
 }
 if(!el.isConnected||seq!==version)return
 const card=i=>ticket(i,kan)
 if(voted&&result.voted!==true)throw Error('投票筛选暂时不可用，请重试')
 if(find&&(!result.searched||(roadRef&&!result.query)))throw Error('暂时无法搜索，请重试')
 const timed=!kan&&(roadSource||voted||!!find||!!recent||order==='updated')
 if(timed&&(result.recent!==Number(recent)||!Array.isArray(result.items)||(order&&result.order!==order)))throw Error('此排序暂时不可用，请重试')
 const data=timed?[result]:states.filter(st=>kan||!stage||stage===st).map(st=>result.lanes[st]||{items:[],page:n,more:false})
 if(!kan){
   roadStage=stage;roadNumber=n;roadRecent=recent;roadOrder=order;roadTerm=result.query??word;roadRef='';roadVoted=voted
   if(!new URL(location.href).searchParams.has('item'))historyTo(0,true)
   const more=data.some(x=>x.more)
   const tools=roadTools(states,stage,recent,n,more,order)
   const emptyRoad=n>1?empty('这一页没有需求','',b('roadPage','回到第一页','soft',1)):
     roadTerm?empty('没有匹配的路线图卡片','',b('clearRoad','清除搜索','soft')):
     voted?empty('暂时没有符合条件的已投票需求','',b('showAllRoad','查看全部需求','soft')):
     recent?empty('近 '+recent+' 天没有更新','',b('clearRecent','查看全部时间','soft')):
     stage?empty('此状态下暂无需求','',b('allRoad','查看全部状态','soft')):empty('路线图暂未发布')
   let sections
   if(timed&&result.order!=='version'){
     sections=result.items.length?`<section class="recent-progress">${result.items.map(card).join('')}</section>`:''
   }else{
     const grouped=new Map()
     for(const r of data)for(const i of r.items){const v=i.milestone||'';if(!grouped.has(v))grouped.set(v,[]);grouped.get(v).push(i)}
     const groups=[...grouped]
     if(!timed)groups.sort(([a],[b])=>b.localeCompare(a,undefined,{numeric:true}))
     sections=groups.map(([v,items])=>`<section><h2>${esc(ctx.board.product_name)} · ${v?'v'+esc(v):'待定版本'}</h2>${items.map(card).join('')}</section>`).join('')
   }
   let input=$('#road-search',el)
   if(!input){
     el.innerHTML=`<div class="road-query"><label class="search road-search">${icon('Search',17)}<input id="road-search" type="search" aria-label="搜索路线图标题" placeholder="搜索路线图标题" maxlength="100" enterkeyhint="search" autocomplete="off" spellcheck="false"></label>${member()&&!embed?'<button type="button" class="soft" id="road-voted" data-act="roadVoted" aria-pressed="false">'+icon('ChevronUp',16)+'我投过票</button>':''}</div><div class="roadmap"></div>`
     input=$('#road-search',el)
   }
   const voter=$('#road-voted',el)
   if(voter){delete voter.dataset.next;voter.setAttribute('aria-pressed',String(roadVoted))}
   if(input.value.trim()!==roadTerm)input.value=roadTerm
   const panel=$('.roadmap',el)
   panel.removeAttribute('aria-busy')
   panel.innerHTML=(ctx.sources&&!embed?'<div class="source-bar">'+sourceTools(true)+'</div>':'')+tools+`<div class="road-results" aria-live="polite">${sections||emptyRoad}${pager('roadPage',n,more)}</div>`
   return
 }
 el.innerHTML=`<div class="kanban">${states.map((st,k)=>`<section class="lane"><div class="lane-head">${status(st,'plain')}<span>${counts(st)}</span></div><div class="drop" data-state="${st}">${data[k].items.map(card).join('')}</div>${pager('lanePage',1,data[k].more,st+'-')}</section>`).join('')}</div>`
 const panel=$('.kanban',el)
 panel.classList.add('preparing')
 await activateDrag(panel,ready)
}
async function activateDrag(panel,ready){
 const loaded=await ready
 if(!panel.isConnected||view!=='kanban')return
 if(!loaded){
   if(!panel.previousElementSibling)panel.insertAdjacentHTML('beforebegin',`<div class="drag-error" role="status">拖动暂不可用，可点卡片右侧菜单移动。${b('retryDrag','重试','soft')}</div>`)
   return
 }
 if(panel.previousElementSibling?.matches('.drag-error'))panel.previousElementSibling.remove()
 panel.classList.remove('preparing')
 for(const d of $$('.drop',panel))Sortable.create(d,{group:'tickets',handle:'.drag',animation:130,ghostClass:'ghost',onEnd:async e=>{
  if(e.from===e.to&&e.oldIndex===e.newIndex)return
  const left=e.item.previousElementSibling,right=e.item.nextElementSibling
  const seq=left&&right?(+left.dataset.pos+ +right.dataset.pos)/2:left?+left.dataset.pos+1024:right?+right.dataset.pos-1024:1024
  try{await post('manage',{id:+e.item.dataset.key,status:e.to.dataset.state,seq});note('已更新看板')}catch(err){failure(err)}await refresh()
 }})
}
async function inbox(n=1){
 const el=$('#content'),res=await readPage('inbox',{page:n}),msgs=res.items
 if(!el.isConnected)return
 el.innerHTML=`<div class="inbox"><div class="bar">${b('notify',tit(ctx.me.notify?'BellOff':'Bell',ctx.me.notify?'关闭关注通知':'开启关注通知'),'soft')}${msgs.length?b('seen','全部标为已读','subtle'):''}</div>${msgs.map(m=>b('item',`<span>${m.seen?'':'• '}${esc(m.message)}</span><small>${ago(m.created)}</small>`,'mail-row',m.item)).join('')||empty('还没有通知','开启通知后，关注的反馈有进展时会显示在这里。')}${pager('inboxPage',n,res.more)}</div>`
}
let stats,memberQuery='',memberNumber=1
async function memberPanel(n=1,q=''){
 const epoch=++modalEpoch,res=await get('members',{page:n,q})
 if(epoch!==modalEpoch)return
 memberQuery=q;memberNumber=n
 dialog('成员权限',`<div class="bar"><span>${esc(ctx.board.workspace)} · #${ctx.board.space}</span>${b('admit',tit('Plus','添加成员'),'soft')}</div>
 <form data-form="memberSearch" class="member-search">${input('q',q,'按昵称查找',100,false,'search')}<button type="submit" class="soft">查找</button></form>
 <p class="hint">左侧为工作区角色，右侧为产品角色。修改工作区角色会清除产品例外。</p>
 ${res.items.map(m=>`<div class="adminrow"><span>${esc(m.name)}${m.disabled?'<small> 已停用</small>':''}</span>${m.id===ctx.me.id?roles[m.role]:'<div>'+select('role',Object.entries(roles),m.role,`aria-label="${esc(m.name)} 的工作区角色" data-person="${m.id}"`)+(m.role==='admin'?'':select('product_role',[['','沿用工作区'],...Object.entries(roles)],m.product_role??'',`aria-label="${esc(m.name)} 的产品角色" data-person="${m.id}"`))+'</div>'}</div>`).join('')||empty('没有匹配的成员')}${pager('memberPage',n,res.more)}`,true)
}
async function managePanel(){
 const el=$('#content'),s=await readPage('stats');if(!el.isConnected)return;stats=s
 const stat=(n,v)=>`<div class="metric"><span>${esc(n)}</span><strong>${esc(v)}</strong></div>`
 const all=ctx.counts.reduce((a,r)=>a+r.qty,0)
 const q=n=>s.queue.find(r=>r.state===n)?.qty||0
 const actions=editor()?`<div class="tools">${b('nav',tit('Columns3','需求看板'),'soft','kanban')}${b('nav',tit('Megaphone','更新日志'),'soft','changes')}${['csv','json'].map(x=>`<a class="soft" href="/api/export?board=${board}&format=${x}" download>${tit('Download',x.toUpperCase())}</a>`).join('')}</div>`:''
 el.innerHTML=`<div class="dashboard"><div class="metrics">${stat('提交总数',s.submissions)}${stat('需求支持票',s.votes)}${stat('平均发布用时',s.duration==null?'—':(+s.duration/86400).toFixed(1)+' 天')}</div>${actions}
 <div class="dash-grid"><section><h2>热门分类</h2>${s.categories.map(c=>`<div class="chart-row"><span>${esc(c.name)}</span><progress value="${c.qty}" max="${Math.max(s.submissions,1)}"></progress><strong>${c.qty}</strong></div>`).join('')||'<small>暂无数据</small>'}</section>
 <section><h2>审核与通知</h2><div class="bar">${b('nav','审核建议','soft','review')}<small>公开反馈 ${all} 条</small></div><p>待投递 ${q(0)}　成功 ${q(1)}　失败 ${q(2)}</p>${q(2)&&admin()?b('retry','重试失败任务','soft'):''}<small>近 24 小时风控　${s.risk.map(r=>esc(({throttle:'限速',unavailable:'不可用',demo:'模拟',deny:'拒绝',pass:'放行',verified:'核验通过',challenge:'挑战'})[r.decision]||r.decision)+' '+r.qty).join('　')||'无记录'}</small></section></div>
 ${admin()?`<section><h2>工作区与产品</h2><div class="tools">${b('settings',tit('Settings','反馈板设置'),'soft')}${ctx.owner?b('members',tit('Users','成员权限'),'soft'):''}${b('categories',tit('Tags','管理分类'),'soft')}${(ctx.owner?[['space','工作区'],['product','产品'],['board','反馈板']]:[['board','反馈板']]).map(([key,n])=>b('structure',tit('Plus',n),'soft',key)).join('')}</div></section>`:''}
 ${admin()&&ctx.services?`<section><h2>服务接入</h2><p>${ctx.services.iprc?'IPRC 已配置':'IPRC 待授权，图片上传和敏感操作暂不可用。'}</p><small>${ctx.services.mirrors.length?'已配置图片副本 · '+ctx.services.mirrors.map(n=>'OSS'+Number(n)).join('、'):'图片仅保存在业务主库'}</small></section>`:''}
 <section><h2>审核记录</h2><p>近 30 天 · 新提交 ${s.review_summary.submitted} 条，送审 ${s.review_summary.moderated} 条（${s.review_summary.submitted?Math.round(s.review_summary.moderated*100/s.review_summary.submitted)+'%':'暂无比例'}）</p><small>人工复核 ${s.false_positive.reviewed} 次，标记误判 ${s.false_positive.mistaken} 次</small>
 ${firstModeration(s,'decisions')}</section>
 <section><h2>待审评论与举报</h2>${firstModeration(s,'reviews')}${firstModeration(s,'flags')}${!s.reviews.length&&!s.flags.length?'<p>暂无待处理内容</p>':''}</section>
 <section><h2>操作记录</h2><div id="audit-rows">${auditHTML({items:s.audit,page:1,more:s.more_audit})}</div></section></div>`
}
function firstModeration(s,part){
 return `<div id="mod-${part}">${moderationRows(part,{items:s[part],page:1,more:s['more_'+part]})}</div>`
}
function moderationRows(part,res){
 const decisions={throttle:'限速',deny:'拒绝',challenge:'挑战'}
 const actions={vote:'投票',comment:'评论',create:'提交反馈',manage:'管理反馈',merge:'合并',role:'修改角色',product_role:'产品权限',settings:'板设置',admit:'添加成员',publish:'发布',voters:'查看名单',retry:'重试',space:'工作区',product:'产品',board:'反馈板',disable:'禁用'}
 const rows=res.items.map(d=>{
  if(part==='decisions')return `<div class="adminrow"><span>${fullDate(d.created)} · ${esc(actions[d.action]||d.action)} / ${esc(decisions[d.decision]||d.decision)}</span><div>${b('riskGood',d.mistaken===0?'已确认正常':'正常','soft',d.id)}${b('riskBad',d.mistaken===1?'已标误判':'误判','soft',d.id)}</div></div>`
  if(part==='flags')return `<div class="adminrow">${d.removed?`<span>反馈已删除 · ${esc(d.reason)}</span>`:b('item',esc('#'+d.item+' · '+d.reason),'subtle',d.item)}${b('resolve','标为已处理','soft',d.id)}</div>`
  return `<div class="adminrow">${b('item',esc(d.name+' · '+d.body),'subtle',d.item)}<div>${b('okComment','通过','soft',d.item+'-'+d.id)}${b('noComment','删除','soft',d.item+'-'+d.id)}</div></div>`
 })
 return rows.join('')+pager('moderationPage',res.page,res.more,part+'-')
}
function auditHTML(res){
 const row=h=>`<div class="audit"><span>${esc(h.name)}　${esc(({manage:'更新反馈',status:'切换状态',created:'新建反馈',merge_from:'合并来源',merged:'已合并',publish:'发布更新',note:'私有备注',view_voters:'查阅名单',settings:'修改设置',role:'成员授权',admit:'添加成员',product_role:'更新产品权限',edit:'编辑',delete:'删除',delete_comment:'删除评论',approve_comment:'审核评论',review_comment:'送审评论',draft:'新建草稿',category:'编辑分类',product:'新增产品',space:'新增工作区',board:'新增反馈板',resolve:'处理举报',risk_review:'风控复核'})[h.action]||h.action)} ${h.item?'#'+h.item:''} ${h.action==='status'?esc(ctx.states[h.detail]):''}</span><small>${fullDate(h.created)}</small></div>`
 return (res.items.map(row).join('')||'<p>暂无记录</p>')+pager('auditPage',res.page,res.more)
}
function voteHistory(i){
 return i.previous.length?`<details class="personal-history"><summary>我的投票记录</summary><div id="sec-previous">${sectionHTML(i,'previous')}</div></details>`:''
}
function sectionHTML(i,part,res={items:i[part],more:i['more_'+part],page:1}){
 const rows=res.items
 let html=''
 if(part==='previous')html=rows.map(h=>{
   const label=h.action==='withdraw'?'撤回':i.kind==='support'?'支持':(h.action==='change'?'改投 · ':'投票 · ')+JSON.parse(h.selection).map(k=>i.choices[k]).join('、')
   return `<p>${fullDate(h.created)} · ${esc(label)}</p>`
 }).join('')
 if(part==='timeline')html='<ul>'+rows.map(h=>`<li><time>${fullDate(h.created)}</time>${h.action==='merged'?'合并至 #'+esc(h.detail):h.action==='merge_from'?'合并了 #'+esc(h.detail):h.action==='milestone'?(h.detail?'目标版本 '+esc(h.detail):'已移除目标版本'):status(h.detail,'plain')}</li>`).join('')+'</ul>'
 if(part==='merged')html=rows.map(m=>b('item','合并自 #'+m.id+' '+esc(m.title),'subtle',m.id)).join('')
 return html+pager('sectionPage',res.page,res.more,part+'-')
}
async function replacePage(target,fetchRows,html){
 if(!target)return
 const stamp=target.dataset.stamp=crypto.randomUUID()
 target.setAttribute('aria-busy','true')
 try{
   const res=await fetchRows()
   if(!target.isConnected||stamp!==target.dataset.stamp)return
   target.innerHTML=html(res)
   target.tabIndex=-1;target.focus({preventScroll:true});target.scrollIntoView({block:'nearest'})
 }finally{if(stamp===target.dataset.stamp)target.removeAttribute('aria-busy')}
}
function directoryHTML(mode,res){
 const row=x=>mode==='products'?b('product',`<span class="product-icon">${icon('NotebookPen')}</span><span>${esc(x.product_name)} <small>${esc(x.name)}</small>${ctx.more_boards?`<small class="workspace-label">${esc(x.workspace)}</small>`:''}</span>${x.id===board?icon('Check'):''}`,'demo-row',x.id):
   b(mode==='manage'?'rename':mode==='pick'?'chooseCategory':'category',`<span>${esc(x.name)}</span>${mode==='manage'?icon('Pencil',16):`<small>${x.qty}</small>`}`,'demo-row',x.id)
 return (res.items.map(row).join('')||empty('没有找到匹配项'))+pager('directoryPage',res.page,res.more)
}
function directoryBody(mode){
 const prod=mode==='products',more=prod?ctx.more_boards:ctx.more_categories,items=prod?ctx.boards:ctx.categories
 const q=prod?'搜索工作区、产品或反馈板':'搜索分类'
 return `<div class="directory" data-mode="${mode}">${more||items.length>6?`<div class="member-search"><input type="search" aria-label="${q}" maxlength="100" placeholder="${q}">${b('directorySearch','查找','soft')}</div>`:''}
 <div class="directory-rows">${directoryHTML(mode,{items,more,page:1})}</div>${mode==='manage'?b('structure',tit('Plus','添加分类'),'soft','category'):''}</div>`
}
async function directoryPage(el,n){
 const dir=el.closest('.directory'),mode=dir.dataset.mode,input=$('input',dir)
 if(n===0)dir.dataset.query=input.value.trim()
 const q=dir.dataset.query||''
 await replacePage($('.directory-rows',dir),()=>get(mode==='products'?'boards':'categories',{q,page:n||1}),res=>directoryHTML(mode,res))
}
function settings(){
 const p=ctx.board
 dialog('反馈板设置',form('settings',`<div class="pair">${label('产品名称',input('product_name',p.product_name,'',80,true))}${label('反馈板名称',input('name',p.name,'',60,true))}</div><div class="pair">${label('预留域名',input('domain',p.domain,'仅保存，不修改解析',120))}${label('主题色',select('theme',[['blue','海蓝'],['green','松绿'],['orange','暖橙']],p.theme))}</div>
 ${check('browse','允许访客浏览',p.browse)}${check('anon','允许访客匿名提交，始终先审核',p.anon)}${check('review','普通成员提交和评论需要审核',p.review)}${check('voters','管理员可审计查阅非匿名投票的参与名单',p.voters)}
 ${label('自定义字段',input('fields',p.fields.join('，'),'用逗号分隔，最多六项',256))}
 <details><summary>状态流程</summary><div class="stack">${Object.entries(ctx.states).map(([k,n])=>check('flow',n,p.flow.includes(k),k)).join('')}<small>待审核、已收录、已发布和重复为必需状态。</small></div></details>
 ${check('api','开放匿名只读 API，需同时允许访客浏览',p.api)}
 <code>${esc(location.origin)}/feed?board=${board}</code>
 ${label('Webhook 接收端',select('hook',[['','停用'],...stats.hooks.map(k=>[k,k==='mock'?'模拟接收端':k])],p.hook))}`))
}
function share(ref=''){
 const args=new URLSearchParams({board,view:['board','mine','follow','road'].includes(view)?view:'board'})
 if(view==='road'){
   if(roadSource)args.set('source',roadSource)
   if(roadStage)args.set('stage',roadStage)
   if(roadRecent)args.set('recent',roadRecent)
   if(roadOrder)args.set('order',roadOrder)
   if(roadNumber>1&&!roadVoted)args.set('page',roadNumber)
 }
 if(['board','mine','follow'].includes(view)){
   if(category)args.set('category',category)
   if(phase)args.set('status',phase)
   if(kindFilter)args.set('kind',kindFilter)
   if(sort!=='hot')args.set('sort',sort)
   if(onlyUnread&&view==='follow')args.set('unread','1')
 }
 const url=location.origin+'/?'+args+(ref?'#find='+ref:'')
 const sri=window.VoteAssets?` integrity="${window.VoteAssets.hash['widget.js']}" crossorigin="anonymous"`:''
 const widget=`<script defer${sri} src="${window.VoteAssets?staticURL('widget.js'):location.origin+'/widget.js'}" data-board="${board}"></script>`
 dialog('分享反馈板',`<div class="stack">${view==='road'&&roadVoted?'<small>分享会移除「我投过票」，从第一页打开。</small>':''}${view==='road'&&roadTerm?(ref?'<small>此链接有效 7 天，有权查看该板的人可以看到搜索词。</small>':'<small>普通链接不含搜索词。</small>'+b('shareRoadSearch','生成含搜索词的链接（7 天）','soft')):(term||tag)?'<small>链接不包含搜索词和标签。</small>':''}${label('产品链接',`<input readonly value="${esc(url)}">`)}${b('clipboard','复制产品链接','soft',url)}${label('嵌入代码',`<textarea rows="3" readonly>${esc(widget)}</textarea>`)}${b('clipboard','复制嵌入代码','soft',widget)}<small>${ctx.demo?'仅对已连接私有网络的访客开放。':''}跨站嵌入需登记来源，投票和登录会在独立页面完成。</small></div>`)
}
async function copyText(value){try{await navigator.clipboard.writeText(value);note('已复制')}catch{dialog('复制内容',`<textarea readonly rows="4">${esc(value)}</textarea>`);$('textarea',modal).select()}}
const num=id=>Number(id)
async function updateDetail(id=detail?.id){
 const scope=ctx,n=['board','mine','follow'].includes(view)?page:1,el=$('#list')
 if(id&&modal.open&&detail?.id===id&&$('.detail-title',modal))await openItem(id,false)
 if(scope===ctx&&el?.isConnected&&view!=='admin')await loadList(false,n)
}
async function save(action,data,msg='已保存',refreshPage=true){
 await post(action,data);closeDialog();if(refreshPage)await refresh();note(msg)
}
async function interact(act,id,el){
 const n=Number(id),i=detail
 if(act==='retryMatch'&&matchView)return readMatch(matchView)
 if(el.closest('.match-preview')&&['matchFollow','matchSupport','withdraw'].includes(act))return writeMatch(act,el)
 switch(act){
 case 'sourceRoad':await nav('road',{source:id});break
 case 'sourceBoard':await nav('board',{tag:ctx.sources?.[id]||''});break
 case 'bulkMode':
  if(canBulk()){bulkActive=!bulkActive;picks.clear();syncFilters();renderList();$('[data-act=bulkMode]')?.focus({preventScroll:true})}
  break
 case 'pickPage':{
  const eligible=rows.filter(i=>i.edit_stamp)
  changePicks(eligible,eligible.some(i=>!picks.has(i.id)));break
 }
 case 'clearPicks':picks.clear();changePicks([],false);break
 case 'bulkEdit':bulkEdit();break
 case 'bulkUndo':if(bulkUndo)await previewBulk({undo:bulkUndo},'将状态和分类恢复到上次整理前。');break
 case 'commitBulk':await commitBulk();break
 case 'pickSummary':await previewSummary(true);break
 case 'previewSummary':await previewSummary();break
 case 'sendSummary':if(sheetPreview?.epoch===modalEpoch&&sheetPreview.owner===ctx)sendSummary(sheetPreview.csv,ctx);break
 case 'saveView':viewEditor('save');break
 case 'makeDefault':case 'unsetDefault':await setDefaultView(id,act==='makeDefault',el);break
 case 'manageViews':viewManage();break
 case 'renameView':viewEditor('rename',id);break
 case 'deleteView':viewEditor('delete',id);break
 case 'retryView':await openView(id);break
 case 'viewPhoto':viewPhoto(n);break
 case 'dismissViewer':dismissViewer();break
 case 'previousPhoto':case 'nextPhoto':viewPhoto(currentPhoto+(act==='nextPhoto'?1:-1));break
 case 'retryPhoto':viewPhoto(currentPhoto);break
 case 'removePicture':{
   const removed=pictures.splice(n,1)[0]
   if(removed)URL.revokeObjectURL(removed.src)
   delete el.form.dataset.key
   showPictures()
   const btns=$$('#picture-preview button')
   ;(btns[Math.min(n,btns.length-1)]||$('input[name=image]',modal)).focus()
   break
 }
 case 'ai':await aiPanel();break
 case 'renewAI':{
  await api('/auth/logout',{})
  try{localStorage.setItem('vote-session-change',crypto.randomUUID())}catch{}
  aiState=null;closeDialog();await boot()
  sessionStorage.setItem('vote-open-ai','1')
  location.assign((await api('/auth/login',{intent:'login'})).url);break
 }
 case 'aiShield':
  if(i.ai_blocked&&!confirm('允许回声 AI 再次读取这条反馈？'))break
  await aiRequest('shield',{id:i.id,block:!i.ai_blocked});await updateDetail();note(i.ai_blocked?'已允许 AI 读取':'AI 将跳过这条反馈');break
 case 'aiConfirm':{
  if(!aiState?.ticket)break
  if(['delete','publish','manage','announce'].includes(aiState.tool)&&!confirm('确认'+aiLabels[aiState.tool]+'？这会改变真实数据。'))break
  const epoch=modalEpoch;let result
  try{result=await aiRequest('confirm',{ticket:aiState.ticket,confirm:true})}
  catch(e){if(epoch!==modalEpoch)break;if(e.aiState||[403,409].includes(e.status)){aiError(e);break}throw e}
  if(epoch!==modalEpoch)break
  aiState=null;closeDialog();await refresh();note(result.status==='pending'||result.state==='pending'?'已提交审核':'操作已完成');break
 }
 case 'account':account();break
 case 'mobile':$('.shell').classList.toggle('show');break
 case 'theme':case 'cycle':dark=act==='theme'?id:dark==='dark'||(dark==='system'&&matchMedia('(prefers-color-scheme:dark)').matches)?'light':'dark';localStorage.setItem('color',dark);paintTheme();if(act==='theme')account();break
 case 'login':case 'register':{
  const group=el.closest('.auth-actions,.passport-inner')
  if(group?.getAttribute('aria-busy')==='true')break
  const epoch=modalEpoch
  group?.setAttribute('aria-busy','true')
  try{
   const {url}=await api('/auth/login',{intent:act})
   if(!el.isConnected||epoch!==modalEpoch)break
   if(!embed&&new URL(location.href).searchParams.get('ai')==='1')sessionStorage.setItem('vote-open-ai','1')
   location.assign(url)
   el.dataset.redirecting='1'
   setTimeout(()=>{delete el.dataset.redirecting;group?.removeAttribute('aria-busy')},15000)
  }finally{if(!el.dataset.redirecting)group?.removeAttribute('aria-busy')}
  break
 }
 case 'demo':case 'logout':{
  sessionStorage.removeItem('vote-open-ai')
  await api('/auth/'+act,act==='demo'?{id:n}:{})
  try{localStorage.setItem('vote-session-change',crypto.randomUUID())}catch{}
  clearPrivateView();ctx={}
  root.innerHTML='<main class="initial" role="status">正在切换身份…</main>'
  ++bootEpoch;if(act==='logout')board=0
  view=act==='demo'&&n===1&&location.pathname==='/admin'?'admin':'board'
  category=0;phase=tag=term=kindFilter='';onlyUnread=false;sort='hot'
  try{await refresh()}catch(err){
   if(err.sessionState||err.status===401)throw err
   if(err.status!==403){root.innerHTML=empty('加载失败',err.message,b('home','重新加载','soft'));throw err}
   board=0;view='board';await refresh()
  }
  historyTo(0,true);break
 }
 case 'products':dialog('切换产品',directoryBody('products'));break
 case 'allCategories':dialog('全部分类',directoryBody('filter'));break
 case 'directoryPage':case 'directorySearch':await directoryPage(el,n);break
 case 'findCategory':{
  const box=$('.field-lookup',el.parentElement)
  box.hidden=!box.hidden
  if(!box.hidden){box.innerHTML=directoryBody('pick');$('input',box).focus()}
  el.textContent=box.hidden?'查找其他分类':'收起分类';break
 }
 case 'chooseCategory':{
  const field=el.closest('.category-field'),select=$('select',field)
  const current=ctx.categories.map(c=>[c.id,c.name])
  if(!current.some(([key])=>key===n))current.unshift([n,$('span',el).textContent])
  if(field.closest('[data-form=organize]'))current.unshift(['','保持不变'])
  select.innerHTML=options(current,n)
  select.dispatchEvent(new Event('input',{bubbles:true}))
  $('.field-lookup',field).hidden=true;$('[data-act=findCategory]',field).textContent='查找其他分类';select.focus();break
 }
 case 'sectionPage':{
   const [part,num]=id.split('-')
   await replacePage($('#sec-'+part),()=>get('section',{id:i.id,part,page:num}),res=>sectionHTML(i,part,res));break
 }
 case 'moderationPage':{
  const [part,num]=id.split('-')
  await replacePage($('#mod-'+part),()=>get('moderation',{part,page:num}),res=>moderationRows(part,res));break
 }
 case 'auditPage':await replacePage($('#audit-rows'),()=>get('audit',{page:n}),auditHTML);break
 case 'product':await nav('board',{board:n});break
 case 'category':await nav('board',{category:n,keep:true});break
 case 'phase':await nav('board',{phase:id,keep:true});break
 case 'tag':await nav(['mine','follow'].includes(view)?view:'board',{tag:id,keep:true});break
 case 'clearTag':tag='';syncFilters();$('#search')?.focus({preventScroll:true});await loadList();break
 case 'clearFilters':
  term=phase=tag=kindFilter='';category=0;onlyUnread=false;historyTo(0,true)
  await render();$('#search')?.focus({preventScroll:true});break
 case 'retryFilters':await loadList(false,n||1);break
 case 'retryDrag':await activateDrag($('.kanban'),prepareDrag());break
 case 'nav':await nav(id);break
 case 'sort':sort=id;syncFilters();$$('.sort button').forEach(x=>x.classList.toggle('active',x.dataset.id===id));await loadList();break
 case 'readPage':previewFollowPage();break
 case 'confirmReadPage':await confirmFollowPage();break
 case 'resetFollows':await nav('follow');break
 case 'followPage':await loadList(false,n);$('#unread-only')?.focus();break
 case 'more':await loadList(true);break
 case 'lanePage':await lanePage(el,id);break
 case 'retryPlace':{
   const saved=places.get(history.state?.votePage)
   if(saved)await restoreList(saved);else await start(true)
   break
 }
 case 'listPage':case 'roadPage':await turnPage(act,n);break
 case 'roadVoted':case 'showAllRoad':{
   if(!member()||view!=='road'||embed)return
   const choice=$('#road-order')
   const button=$('#road-voted')
   if(!button)return
   button.dataset.next=String(act==='roadVoted'&&!roadVoted)
   await filterRoad($('#road-stage')?.value||'', $('#road-recent')?.value||'','road-voted',choice?.dataset.choice||roadOrder)
   break
 }
 case 'allRoad':await filterRoad('',roadRecent);break
 case 'clearRecent':await filterRoad(roadStage,'','road-recent');break
 case 'releasePage':case 'inboxPage':
  await ({releasePage:releases,inboxPage:inbox})[act](n)
  $('#main')?.focus();window.scrollTo(0,0);break
 case 'new':if(embed)window.open(link(),'_blank','noopener');else itemForm();break
 case 'edit':itemForm(i);break
 case 'share':share();break
 case 'shareRoadSearch':{
   if(view!=='road'||!roadTerm)return
   const owner=ctx,epoch=modalEpoch,word=roadTerm
   let r
   try{r=await api('/api/query',{board,lanes:'road',sort:'road',q:word,share:true})}
   catch(e){if(owner===ctx&&e.status===403)return boardAccessLost();throw e}
   if(owner===ctx&&epoch===modalEpoch&&word===roadTerm&&/^[A-Za-z0-9_-]{44,640}$/.test(r.ref||''))share(r.ref)
   break
 }
 case 'clearRoad':{
   const input=$('#road-search');input.value='';input.focus();findRoad(input,true);break
 }
 case 'retryRoad':findRoad($('#road-search'),true);break
 case 'clipboard':await copyText(id);break
 case 'copy':await copyText(location.origin+link('board',n));break
 case 'retryItem':closeDialog();await openItem(n);break
 case 'item':await openItem(n);break
 case 'close':dismissDialog();break
 case 'match':await previewMatch(el,n);break
 case 'resumeDraft':resumeDraft();break
 case 'retryMatches':findMatches($('form[data-form=compose] input[name=title]',modal),0);break
 case 'retryRead':await render();break
 case 'retrySession':location.reload();break
 case 'reload':await refresh();break
 case 'home':location.assign('/');break
 case 'vote':{
  if(embed)return window.open(link('board',n),'_blank','noopener')
  if(!member())return account('登录后即可为认同的建议投票支持。')
  const r=i?.id===n?i:rows.find(x=>x.id===n);if(!r)return
  const res=await post('vote',{id:n,selection:r.selection.length?[]:[0]})
  for(const a of [i,...rows])if(a?.id===n)Object.assign(a,res)
  if(!res.selection.length)note('已撤回支持')
  for(const x of $$(`button[data-act="vote"][data-id="${id}"]`)){
    x.classList.toggle('voted',!!res.selection.length);x.setAttribute('aria-pressed',String(!!res.selection.length))
    x.setAttribute('aria-label',(res.selection.length?'撤回支持 ':'支持 ')+r.title);$('span',x).textContent=res.total
  }break
 }
 case 'withdraw':if($('form[data-form=poll] button[type=submit]').disabled)return;await post('vote',{id:i.id,selection:[]});await updateDetail(i.id);break
 case 'follow':{
  if(!member())return account('登录后即可关注这条反馈，接收进度提醒。')
  await post('follow',{id:i.id,on:!i.following})
  if(i.following&&view==='follow'){closeDialog();await refresh()}
  else await updateDetail()
  note(i.following?'已取消关注':'已加入「我的关注」');break
 }
 case 'notify':await post('notify',{on:!ctx.me.notify});await boot();if(modal.open)account();else await render();note(ctx.me.notify?'已开启站内通知':'已关闭站内通知');break
 case 'seen':await save('seen',{},'已标为已读');break
 case 'reply':{
  const c=i.comments.find(x=>x.id===n);replyTo=n;const t=$('#replyto');t.hidden=false;t.innerHTML='回复 '+esc(c.name)+b('cancelReply',icon('X',15),'icon-btn','','取消回复')
  $('textarea[name=body]',modal).focus();break
 }
 case 'cancelReply':replyTo=0;$('#replyto').hidden=true;break
 case 'commentPage':await openItem(i.id,false,n);break
 case 'delcomment':case 'approve':
  if(act==='delcomment'&&!confirm('确定删除这条评论？'))return
  await post('comment_state',{id:i.id,comment:n,state:act==='approve'?'approved':'deleted'});await updateDetail();break
 case 'okComment':case 'noComment':{
  if(act==='noComment'&&!confirm('确定删除这条待审评论？'))return
  const [item,comment]=id.split('-').map(Number)
  await save('comment_state',{id:item,comment,state:act==='okComment'?'approved':'deleted'});break
 }
 case 'flag':if(!member())return account('登录后即可提交举报，协助维护社区秩序。');dialog('举报反馈',form('flag',label('原因',area('reason','','请说明需要审核的内容',300,3)),'提交举报'));break
 case 'delete':if(confirm('确定删除这条反馈？'))await save('delete',{id:i.id},'反馈已删除');break
 case 'merge':dialog('合并重复建议',form('merge',`<p>将 #${i.id} 的全部评论和关注合并到目标建议。共同支持者只计一票，旧链接会保留。</p>${label('目标建议编号',input('target','','输入数字编号',12,true,'number'))}<div id="merge-match"></div>`,'确认合并'));break
 case 'voters':{const r=await post('voters',{id:i.id,offset:n});dialog('参与名单',`<p>${esc(r.names.join('、')||'暂无记录')}</p>${r.names.length===100?b('voters','下一页','soft',n+100):''}`);break}
 case 'batch':if(!selected.size)throw Error('请先勾选反馈');await save('manage',{ids:[...selected],status:$('[name=batch]').value},'已批量更新');break
 case 'release':await releaseForm();break
 case 'linkPage':{
  const target=$('#releaseLinks'),result=await get('list',{status:'released',limit:25,sort:'new',page:n})
  if(target.isConnected){target.innerHTML=releasedRows(result);$('input,button',target)?.focus()}
  break
 }
 case 'preview':{const v=await post('preview',{body:$('textarea[name=body]',modal).value});$('#preview').hidden=false;$('#preview').innerHTML=v.html;break}
 case 'publish':if(confirm('发布后，已开启通知的关注者会收到更新。确认发布？'))await save('publish',{id:n},'更新已发布');break
 case 'move':{
  const row=el.closest('.ticket')
  dialog('移动反馈',form('move',input('id',n,'',12,true,'hidden')+label('状态',select('status',flows(),row.closest('.drop').dataset.state))+label('位置',select('position',[['first','最前'],['last','最后']]))));break
 }
 case 'settings':settings();break
 case 'categories':dialog('管理分类',directoryBody('manage'));break
 case 'rename':case 'structure':{const type=act==='rename'?'category':id;dialog((act==='rename'?'修改':'新建')+({category:'分类',space:'工作区',board:'反馈板',product:'产品'})[type],form(type,input('id',act==='rename'?n:0,'',12,false,'hidden')+label('名称',input('name',act==='rename'?$('span',el).textContent:'','',60,true))));break}
 case 'members':await memberPanel();break
 case 'memberPage':await memberPanel(n,memberQuery);break
 case 'requestJoin':dialog('加入工作区',form('requestJoin',label('工作区编号',input('space','','由工作区管理员提供',16,true,'number')),'生成加入码'));break
 case 'admit':dialog('添加成员',form('admit',`<p>${esc(ctx.board.workspace)} · 工作区编号 ${ctx.board.space}</p><p class="hint">请对方在账号菜单选择「加入工作区」，输入此编号后，将生成的加入码交给你。</p>${label('加入码',input('code','','加入后默认为普通用户',40,true))}`,'添加成员'));break
 case 'riskGood':case 'riskBad':await save('risk_review',{id:n,mistaken:act==='riskBad'});break
 case 'resolve':case 'retry':await save(act,{id:n});break
 }
}
async function submit(f){
 const fd=new FormData(f),a=Object.fromEntries(fd),i=detail,kind=f.dataset.form
 const on=k=>fd.has(k)
 switch(kind){
 case 'organize':{
  if(!a.status&&!a.category)return note('请选择要更改的状态或分类')
  const summary=[a.status&&'状态改为「'+ctx.states[a.status]+'」',a.category&&'分类改为「'+f.elements.category.selectedOptions[0].textContent+'」'].filter(Boolean).join('，')
  await previewBulk({entries:[...picks.values()],status:a.status,category:+a.category},summary)
  break
 }
 case 'savedView':await changeView(f,a.name);break
 case 'aiAsk':await aiGenerate(a,f);break
 case 'memberSearch':await memberPanel(1,a.q);break
 case 'requestJoin':{
  const grant=await api('/auth/membership',{space:+a.space})
  dialog('工作区 #'+grant.space,`<div class="stack">${label('一次性加入码',`<input readonly value="${esc(grant.code)}">`)}${b('clipboard','复制加入码','primary',grant.code)}<small>请仅交给该工作区管理员。有效至 ${fullDate(grant.expires)}，退出账号或重新生成后失效。</small></div>`)
  break
 }
 case 'admit':await post('admit',{code:a.code.trim()},null,f.dataset.key);await memberPanel();note('成员已加入');break
 case 'compose':{
  const data={...a,tags:split(a.tags),extra:Object.fromEntries(ctx.board.fields.map((k,n)=>[k,fd.getAll('extra')[n]])),choices:split(a.choices||''),until_at:a.until?Math.floor(new Date(a.until).getTime()/1000):0,changeable:on('changeable'),anonymous:on('anonymous')}
  delete data.image;if(compose==='edit')data.id=i.id
  const batch=pictures.slice()
  const files=await Promise.all(batch.map(p=>p.copy))
  if(!f.isConnected||pictures.length!==batch.length||batch.some((p,i)=>p!==pictures[i]))return
  const r=await post(compose,data,files,f.dataset.key)
  closeDialog();view='board';term=phase=tag=kindFilter='';category=0;sort='new';await refresh()
  if(!r.guest)await openItem(r.id||i.id)
  note(r.status==='pending'?'已提交，等待审核':compose==='edit'?'已保存修改':'反馈已提交');break
 }
 case 'comment':{
   const r=await post('comment',{id:i.id,parent:replyTo,body:a.body,mode:a.mode||'comment'},null,f.dataset.key);await updateDetail();note(r.state==='pending'?'评论等待审核':'已发送');break
 }
 case 'poll':{
  if(f.closest('.match-preview'))return writeMatch('poll',f)
  if(!member())return account('登录后即可参与投票。')
  const selection=fd.getAll('choice').map(Number);if(!selection.length)throw Error('请至少选择一项')
  await post('vote',{id:i.id,selection});await updateDetail(i.id);note('投票已保存');break
 }
 case 'flag':await save('flag',{id:i.id,reason:a.reason},'已提交审核');break
 case 'manage':{
  const changes={...a,id:i.id}
  for(const k of ['locked','pinned']){
   delete changes[k]
   if(on(k)!==Boolean(i[k]))changes[k]=on(k)
  }
  await save('manage',changes);break
 }
 case 'merge':await post('merge',{id:i.id,target:+a.target});await refresh();await openItem(+a.target);note('建议已合并');break
 case 'release':await save('release',{...a,links:[...releaseChoices]},'已存为草稿，请确认预览后发布');break
 case 'move':{
   await save('manage',{id:+a.id,status:a.status,position:a.position});break
 }
 case 'settings':await save('settings',{...a,flow:fd.getAll('flow'),fields:split(a.fields)},'设置已保存');break
 case 'category':case 'space':case 'product':case 'board':{
   const r=await post(kind,{name:a.name,id:+a.id});closeDialog();if(kind==='category')await refresh();else await nav('board',{board:r.id});note('已保存');break
 }
 }
}
document.addEventListener('click',async e=>{
 if(e.target.id==='shade')return $('.shell').classList.remove('show')
 const el=e.target.closest('[data-act]');if(!el||el.disabled||el.dataset.busy)return
 if(el.tagName==='A'&&(e.metaKey||e.ctrlKey||e.shiftKey))return
 if(el.matches('.navitem.active')&&$('#content .loading'))return
 if(el.closest('.auth-actions[aria-busy=true],.passport-inner[aria-busy=true]'))return
 e.preventDefault();el.dataset.busy='1';el.setAttribute('aria-busy','true')
 try{await interact(el.dataset.act,el.dataset.id,el)}catch(e){failure(e)}finally{delete el.dataset.busy;el.removeAttribute('aria-busy')}
})
document.addEventListener('submit',async e=>{
 e.preventDefault();const f=e.target,btn=$('button[type=submit]',f);if(!btn||btn.disabled)return
 if(f.dataset.turn){
   btn.disabled=true
   try{await turnPage(f.dataset.turn,Number(f.elements.page.value))}catch(err){failure(err)}finally{btn.disabled=false}
   return
 }
 btn.disabled=true;btn.setAttribute('aria-busy','true');f.dataset.key ||=crypto.randomUUID()
 try{await submit(f)}catch(e){failure(e)}finally{btn.disabled=false;btn.removeAttribute('aria-busy')}
})
document.addEventListener('change',async e=>{
 const x=e.target
 try{
  if(x.name==='tool'&&x.form?.dataset.form==='aiAsk')aiOptions(x.value)
  if(x.id==='saved-view')await openView(x.value)
  if(['road-stage','road-recent','road-order'].includes(x.id)){
    const order=$('#road-order')
    if(x===order)order.dataset.choice=x.value
    await filterRoad($('#road-stage').value,$('#road-recent').value,x.id,order.dataset.choice||roadOrder)
  }
  if(x.id==='source-filter'){
   if(view==='road'){
     roadSource=x.value
     await filterRoad(roadStage,roadRecent,'source-filter')
   }else if(view==='board'){tag=ctx.sources[x.value]||'';syncFilters();await loadList()}
  }
  if(x.id==='phase'||x.id==='kind-filter'){
    if(x.id==='phase')phase=x.value;else kindFilter=x.value
    if(view==='follow')historyTo(0,true)
    syncFilters();await loadList()
  }
  if(x.id==='unread-only'&&view==='follow'){onlyUnread=x.checked;historyTo(0,true);syncFilters();await loadList()}
  if(x.name==='image')pickPictures(x)
  if(x.name==='kind')$('#poll-setup').hidden=x.value==='support'
  if(x.name==='links'){
   if(x.checked&&releaseChoices.size>=30){x.checked=false;return note('一次最多关联 30 条需求')}
   if(x.checked)releaseChoices.add(+x.value);else releaseChoices.delete(+x.value)
   $('#linkCount').textContent=releaseChoices.size?'已选 '+releaseChoices.size+' 条':''
  }
  if(x.name==='bulkPick')changePicks(rows.filter(i=>i.id===+x.value),x.checked)
  if(x.name==='pick')x.checked?selected.add(+x.value):selected.delete(+x.value)
  if(['role','product_role'].includes(x.name)){await post(x.name,{id:+x.dataset.person,role:x.value});await memberPanel(memberNumber,memberQuery);note('角色已更新')}
  if(x.name==='mode')x.closest('form').classList.toggle('private-form',x.value==='note')
 }catch(err){failure(err)}
})
let delay,mergeDelay
function pendingRoadVote(){
 const next=$('#road-voted')?.dataset.next
 return next===undefined?roadVoted:next==='true'
}
async function filterRoad(stage,recent,focus='road-stage',order=roadOrder,voted=pendingRoadVote()){
 const control=$('#road-stage'),range=$('#road-recent'),ordering=$('#road-order'),owner=ctx
 try{
   await roadmap(1,null,stage,recent,order,$('#road-search')?.value.trim()??roadTerm,voted)
   if(owner===ctx&&view==='road')$('#'+focus)?.focus({preventScroll:true})
 }catch(e){
   if(owner!==ctx||e.name==='AbortError')return
   if(e.status===403)return boardAccessLost()
   const voter=$('#road-voted');if(voter)delete voter.dataset.next
   if(control?.isConnected){control.value=roadStage;$('.roadmap')?.removeAttribute('aria-busy')}
   if(range?.isConnected)range.value=roadRecent
   if(ordering?.isConnected){delete ordering.dataset.choice;ordering.value=roadOrder||(roadRecent?'updated':'version')}
   if(e.status===422){await nav('road',{board});return}
   throw e
 }
}
function findRoad(x,now=false,composing=false){
 if(!x?.isConnected||view!=='road')return
 clearTimeout(delay);pageRead?.abort()
 const ticket=++version,word=x.value.trim(),panel=$('.roadmap')
 if(composing){panel.removeAttribute('aria-busy');return}
 panel.setAttribute('aria-busy','true')
 const run=async()=>{
   if(!x.isConnected||ticket!==version)return
   const choice=$('#road-order')
   try{await roadmap(1,null,$('#road-stage')?.value||'', $('#road-recent')?.value||'',choice?.dataset.choice||roadOrder,word,pendingRoadVote())}
   catch(e){
     if(!x.isConnected||ticket+1!==version||e.name==='AbortError')return
     panel.removeAttribute('aria-busy')
     $('.road-results',panel).innerHTML=empty('搜索暂时不可用',e.message,b('retryRoad','重试','soft'))
   }
 }
 if(now||!word)run()
 else delay=setTimeout(run,260)
}
function searchInput(x,now=false){
 clearTimeout(delay);++version;pageRead?.abort()
 if(view==='follow')setFollowBatch()
 term=x.value.trim();syncFilters()
 $('#list').setAttribute('aria-busy','true')
 $('#more').replaceChildren();$('#list-pages')?.replaceChildren()
 if(now||!term)loadList().catch(failure)
 else delay=setTimeout(()=>loadList().catch(failure),260)
}
document.addEventListener('compositionend',e=>{if(e.target.id==='road-search')findRoad(e.target);if(e.target.id==='search'&&e.target.isConnected)searchInput(e.target)})
document.addEventListener('input',e=>{
 const x=e.target
 if(x.form&&x.name!=='image')delete x.form.dataset.key
 if(x.id==='road-search')findRoad(x,false,e.isComposing)
 if(x.id==='search'){if(e.isComposing)clearTimeout(delay);else searchInput(x)}
 if(x.name==='title'&&$('#similar',modal))findMatches(x)
 if(x.name==='target'){
  clearTimeout(mergeDelay);const box=$('#merge-match')
  mergeDelay=setTimeout(async()=>{try{const m=await get('item',{id:x.value});box.textContent=m.title+' · '+(m.total??'—')+' 票'}catch{box.textContent='请检查建议编号'}},240)
 }
})
document.addEventListener('keydown',e=>{
 if(e.key==='Enter'&&!e.isComposing&&e.target.id==='road-search'){e.preventDefault();findRoad(e.target,true);return}
 if(e.key==='Enter'&&!e.isComposing&&e.target.id==='search'){e.preventDefault();searchInput(e.target,true);return}
 if(e.key==='Enter'&&!e.isComposing&&e.target.matches('.directory input[type=search]')){e.preventDefault();directoryPage(e.target,0).catch(failure);return}
 if(e.key==='Escape')$('.shell')?.classList.remove('show');if(e.key==='/'&&!modal.open&&$('#search,#road-search')&&!e.target.matches('input,textarea,select')){e.preventDefault();$('#search,#road-search').focus()}})
start()
