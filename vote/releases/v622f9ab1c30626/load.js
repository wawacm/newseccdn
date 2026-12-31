'use strict'
;(()=>{
 const {base,hash,scripts,css,home,handoff,firstPage,roadFirst}=JSON.parse(document.currentScript.dataset.release)
 // All entry points follow the server manifest's exact query, including a new cache revision.
 const version=css?.includes('?v=')?css.slice(css.indexOf('?v=')):'?v='+base.split('/').at(-2)
 const assets=window.VoteAssets={base,hash,version}
 // No speculative identities or session creation. This request starts on navigation only.
 function begin(){
  const u=new URL(location.href),q=u.searchParams,board=Number(q.get('board')||0)
  const view=q.get('view')||'board'
  const sharedRoad=view==='road'&&u.hash.startsWith('#find=')
  const roadLink=!sharedRoad&&firstPage&&u.pathname==='/'&&board>0&&view==='road'&&(q.has('source')||q.has('stage')||q.has('page')||q.has('recent')||q.has('order'))
  // The application parses explicit filter links. Avoid an unfiltered speculative boot.
  if(u.pathname==='/'&&['board','mine','follow'].includes(view)&&
    (['mine','follow'].includes(view)||['status','kind','sort','category','unread','q','tag','filter'].some(k=>q.has(k))))return
  const initial=roadLink?'road':!sharedRoad&&firstPage&&u.pathname==='/'&&(board>0||(!q.size&&view==='board'))&&['board','road','changes','kanban'].includes(view)&&
   [...q.keys()].every(k=>k==='board'||k==='view')?view:''
  const prefer=initial==='board'&&!q.has('view')
  const stage=q.get('stage'),n=Number(q.get('page'))
  const lane=roadLink?{stage:['planned','building','testing','released'].includes(stage)?stage:'',page:Number.isInteger(n)&&n>0&&n<=5000?n:1,link:1}:{}
  if(roadLink&&board===1&&/^[a-z]{2,16}$/.test(q.get('source')||''))lane.source=q.get('source')
  if(roadLink&&['7','30'].includes(q.get('recent')))lane.recent=q.get('recent')
  if(roadLink&&(q.get('order')==='updated'||(lane.recent&&q.get('order')==='version')))lane.order=q.get('order')
  const url='/api/boot?'+new URLSearchParams({board,...(initial?{initial}:{}),...lane,...(prefer?{prefer:1}:{}),...(u.pathname==='/embed'?{embed:1}:{})})
  const signal=AbortSignal.timeout(12000)
  const response=fetch(url,{priority:roadFirst?'high':'auto',credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'},signal})
  response.catch(()=>{})
  assets.boot={url,response,signal,initial}
  if(roadFirst&&['road','changes'].includes(initial)&&!roadLink){
   const href=location.href
   response.then(r=>{
    if(!r.ok||r.headers.get(initial==='road'?'X-Vote-Road':'X-Vote-Changes')!=='empty')return
    const paint=()=>{
     const line=document.querySelector('#app .initial [role=status]')
     if(!line||href!==location.href||assets.boot?.response!==response)return
     line.textContent=initial==='road'?'路线图暂未发布':'暂时没有更新'
     performance.mark(initial+'-empty')
    }
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',paint,{once:true})
    else paint()
   }).catch(()=>{})
  }
  if(initial==='kanban'){
   const name='sortable.min.js'+version,link=document.createElement('link')
   link.rel='preload';link.as='script';link.href=base+name
   link.crossOrigin='anonymous';link.integrity=hash[name];document.head.append(link)
  }
 }
 if(css&&!home)begin()
 function imageFallback(el){
  if(!(el instanceof HTMLImageElement)||!el.src.startsWith(base))return
  const file=el.src.slice(base.length)
  if(Object.hasOwn(hash,file))el.src='/'+file
 }
 document.addEventListener('error',e=>imageFallback(e.target),true)
 for(const el of document.images)if(el.complete&&!el.naturalWidth)imageFallback(el)
 const styles=(name,welcome=false)=>new Promise((resolve,reject)=>{
  if(!name)return resolve()
  const link=document.createElement('link')
  if(roadFirst)link.media='print'
  if(welcome)link.id='welcome-style'
  link.rel='stylesheet';link.crossOrigin='anonymous';link.integrity=hash[name]
  let local,finished=false,failed=0
  const finish=winner=>{
   if(finished)return
   finished=true;clearTimeout(timer)
   for(const el of [link,local])if(el&&el!==winner)el.remove()
   if(!winner){reject(Error('无法加载样式'));return}
   if(roadFirst)winner.media='all'
   document.getElementById('first-frame')?.remove();resolve()
  }
  const fallback=()=>{
   if(finished||local)return
   clearTimeout(timer)
   if(welcome){
    if(!link.isConnected)return
    link.onerror=()=>finish(null);link.href='/'+name;return
   }
   // Keep the outstanding CDN request: the same-origin fallback can be slower.
   // Both stylesheets require exactly the same release digest.
   local=link.cloneNode(false)
   local.onload=()=>finish(local)
   local.onerror=()=>{if(++failed===2)finish(null)}
   local.href='/'+name;document.head.append(local)
  }
  const timer=setTimeout(fallback,1800)
  link.onload=()=>finish(link)
  link.onerror=()=>{if(++failed===2)finish(null);else fallback()}
  link.href=base+name;document.head.append(link)
 })
 const load=(name,local=false)=>new Promise((resolve,reject)=>{
  const s=document.createElement('script')
  s.integrity=hash[name];s.crossOrigin='anonymous'
  s.async=false;s.onload=resolve;s.onerror=()=>{s.remove();if(local)reject(Error('请刷新页面'));else load(name,true).then(resolve,reject)}
  s.src=(local?'/':base)+name
  document.head.append(s)
 })
 window.voteLoad=load
 function retry(box,text){
  if(!box?.isConnected)return
  const btn=document.createElement('button')
  btn.type='button';btn.textContent='重试';btn.onclick=()=>location.reload()
  box.replaceChildren(text,btn)
 }
 function watch(){
  const box=document.querySelector('#app .initial')
  if(box)setTimeout(()=>retry(box,'加载较慢，可继续等待或重试'),4000)
 }
 async function enter(href){
  // Switch only the home page's three explicit links. Back still opens the original document.
  const template=document.getElementById('vote-shell')
  if(!template||!handoff){location.assign(href);return}
  const back=()=>location.reload()
  history.pushState({},'',href)
  window.addEventListener('popstate',back,{once:true})
  begin()
  document.body.replaceChildren(template.content.cloneNode(true))
  const stage=document.querySelector('#app .initial')
  stage.style.cssText='min-height:70vh;display:flex;flex-direction:column;gap:12px;align-items:center;justify-content:center'
  stage.querySelector('[role=status]').textContent=href.includes('view=road')?'正在加载路线图…':href.includes('view=changes')?'正在加载更新日志…':'正在加载反馈…'
  const jump=document.querySelector('.skip')
  if(jump)jump.hidden=true
  document.getElementById('welcome-style')?.remove()
  document.getElementById('first-frame')?.remove()
  document.title='回声 · 产品反馈'
  window.scrollTo(0,0)
  watch()
  try{
   await styles('app.css'+version)
   if(jump)jump.hidden=false
   await load('icons.js'+version)
   await load('app.js'+version)
  }catch{retry(document.querySelector('#app .initial'),'资源加载失败')}
  finally{window.removeEventListener('popstate',back)}
 }
 if(home&&handoff)window.voteEnter=enter
 document.addEventListener('DOMContentLoaded',async()=>{
  try{
   if(!home)watch()
   const ready=styles(css,home)
   if(home)ready.catch(()=>{})
   else if(roadFirst)ready.catch(()=>{
    const box=document.createElement('div')
    box.className='request-progress slow';box.setAttribute('role','alert')
    document.body.append(box);retry(box,'完整样式加载失败')
   })
   else await ready
   for(const name of scripts)await load(name)
  }catch{retry(document.querySelector('.initial'),'资源加载失败')}
 },{once:true})
})()
