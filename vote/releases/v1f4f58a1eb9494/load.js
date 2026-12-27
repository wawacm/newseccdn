'use strict'
;(()=>{
 const {base,hash,scripts,css,home}=JSON.parse(document.currentScript.dataset.release)
 window.VoteAssets={base,hash}
 // The authenticated boot is consumed once, by this page's original board only.
 if(css&&!home){
  const board=Number(new URLSearchParams(location.search).get('board')||0)
  const url='/api/boot?'+new URLSearchParams({board,...(location.pathname==='/embed'?{embed:1}:{})})
  const signal=AbortSignal.timeout(12000)
  const response=fetch(url,{credentials:'same-origin',cache:'no-store',headers:{Accept:'application/json'},signal})
  response.catch(()=>{})
  window.VoteAssets.boot={url,response,signal}
 }
 function imageFallback(el){
  if(!(el instanceof HTMLImageElement)||!el.src.startsWith(base))return
  const file=el.src.slice(base.length)
  if(Object.hasOwn(hash,file))el.src='/'+file
 }
 document.addEventListener('error',e=>imageFallback(e.target),true)
 for(const el of document.images)if(el.complete&&!el.naturalWidth)imageFallback(el)
 const styles=()=>new Promise((resolve,reject)=>{
  if(!css)return resolve()
  const link=document.createElement('link')
  link.rel='stylesheet';link.crossOrigin='anonymous';link.integrity=hash[css]
  const fallback=()=>{
   clearTimeout(timer)
   link.onerror=()=>reject(Error('无法加载样式'))
   link.href='/'+css
  }
  const timer=setTimeout(fallback,1800)
  link.onload=()=>{clearTimeout(timer);document.getElementById('first-frame')?.remove();resolve()}
  link.onerror=fallback
  link.href=base+css;document.head.append(link)
 })
 const load=(name,local=false)=>new Promise((resolve,reject)=>{
  const s=document.createElement('script')
  s.integrity=hash[name];s.crossOrigin='anonymous'
  s.async=false;s.onload=resolve;s.onerror=()=>{s.remove();if(local)reject(Error('请刷新页面'));else load(name,true).then(resolve,reject)}
  s.src=(local?'/':base)+name
  document.head.append(s)
 })
 window.voteLoad=load
 document.addEventListener('DOMContentLoaded',async()=>{
  try{
   const ready=styles()
   // Home already has the complete responsive layout. The board needs its full theme before rendering data.
   if(home)ready.catch(()=>{})
   else await ready
   for(const name of scripts)await load(name)
  }catch{
   const box=document.querySelector('.initial')
   if(box){const btn=document.createElement('button');btn.textContent='资源加载失败，重新加载';btn.onclick=()=>location.reload();box.replaceChildren(btn)}
  }
 },{once:true})
})()
