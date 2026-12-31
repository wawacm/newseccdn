'use strict'
;(()=>{
const root=document.documentElement
try{root.dataset.mode=localStorage.getItem('color')||'system'}catch{}
document.getElementById('mode').onclick=()=>{
 const dark=root.dataset.mode==='dark'||(root.dataset.mode==='system'&&matchMedia('(prefers-color-scheme:dark)').matches)
 root.dataset.mode=dark?'light':'dark'
 try{localStorage.setItem('color',root.dataset.mode)}catch{}
}
for(const img of document.images){img.addEventListener('error',()=>{const path=new URL(img.src);if(path.origin!==location.origin)img.src='/'+path.pathname.split('/').pop()},{once:true});if(img.complete&&!img.naturalWidth)img.dispatchEvent(new Event('error'))}
const accountLinks=['enter','passport'].map(id=>document.getElementById(id))
const waiting=document.createElement('div')
waiting.className='handoff-status';waiting.setAttribute('role','status')
let pendingLink,reset
function done(){
 clearTimeout(reset)
 pendingLink?.removeAttribute('aria-busy');pendingLink=null
 waiting.remove()
}
function opening(link,text){
 done()
 pendingLink=link;link.setAttribute('aria-busy','true')
 waiting.textContent=text;document.body.append(waiting)
 reset=setTimeout(done,20000)
}
window.addEventListener('pageshow',done)
document.addEventListener('click',e=>{
 if(!root.contains(accountLinks[0]))return
 const a=e.target.closest('a[href]')
 if(!a||e.defaultPrevented||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button||a.target||a.origin!==location.origin||a.hash)return
 if(window.voteEnter&&a.pathname==='/'&&['?board=1','?board=1&view=road','?board=1&view=changes'].includes(a.search)){
  e.preventDefault()
  if(pendingLink)return
  window.voteEnter(a.href)
  return
 }
 opening(a,'正在打开…')
})
for(const link of accountLinks)link.addEventListener('click',async e=>{
 if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button||!link.href.includes('login='))return
 e.preventDefault()
 if(pendingLink)return
 opening(link,'正在打开通行证…')
 const signal=AbortSignal.timeout(12000)
 try{
  const boot=await (await fetch('/api/boot?board=1&passport=1',{cache:'no-store',signal})).json()
  if(pendingLink!==link)return
  if(boot.me){location.href='/?board=1';return}
  if(!boot.login||!boot.csrf)throw Error()
  const res=await fetch('/auth/login',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':boot.csrf},body:'{"intent":"login"}',signal})
  const url=new URL((await res.json()).url)
  if(!res.ok||url.origin!=='https://appsec.wawacm.com')throw Error()
  if(pendingLink===link)location.assign(url.href)
 }catch{if(pendingLink===link)location.assign(link.href)}
})
if(document.cookie.split(';').some(x=>x.trim()==='__Host-vote-return=1')){
 for(const id of ['enter','passport']){const el=document.getElementById(id);el.textContent='进入反馈广场';el.href='/?board=1'}
}
})()
