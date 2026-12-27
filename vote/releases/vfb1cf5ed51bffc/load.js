'use strict'
;(()=>{
 const {base,hash,scripts}=JSON.parse(document.currentScript.dataset.release)
 window.VoteAssets={base,hash}
 document.addEventListener('error',e=>{
  const el=e.target
  if(!(el instanceof HTMLImageElement||el instanceof HTMLLinkElement))return
  const field=el instanceof HTMLLinkElement?'href':'src',url=el[field]
  if(!url.startsWith(base))return
  const file=url.slice(base.length)
  if(Object.hasOwn(hash,file))el[field]='/'+file
 },true)
 const load=(name,local=false)=>new Promise((resolve,reject)=>{
  const s=document.createElement('script')
  s.integrity=hash[name];s.crossOrigin='anonymous'
  s.async=false;s.onload=resolve;s.onerror=()=>{s.remove();if(local)reject(Error('请刷新页面'));else load(name,true).then(resolve,reject)}
  s.src=(local?'/':base)+name
  document.head.append(s)
 })
 window.voteLoad=load
 for(const name of scripts){
  const l=document.createElement('link')
  l.rel='preload';l.as='script';l.crossOrigin='anonymous';l.integrity=hash[name];l.href=base+name;document.head.append(l)
 }
 document.addEventListener('DOMContentLoaded',async()=>{
  try{for(const name of scripts)await load(name)}
  catch{const box=document.querySelector('.initial');if(box){const btn=document.createElement('button');btn.textContent='资源加载失败，重新加载';btn.onclick=()=>location.reload();box.replaceChildren(btn)}}
 },{once:true})
})()
