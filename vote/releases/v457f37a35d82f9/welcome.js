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
for(const link of accountLinks)link.addEventListener('click',async e=>{
 if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button||!link.href.includes('login='))return
 e.preventDefault()
 if(link.getAttribute('aria-busy')==='true')return
 link.setAttribute('aria-busy','true')
 try{
  const boot=await (await fetch('/api/boot?board=1',{cache:'no-store'})).json()
  if(boot.me){location.href='/?board=1';return}
  if(!boot.login||!boot.csrf)throw Error()
  const res=await fetch('/auth/login',{method:'POST',headers:{'Content-Type':'application/json','X-CSRF-Token':boot.csrf},body:'{"intent":"login"}'})
  const url=new URL((await res.json()).url)
  if(!res.ok||url.origin!=='https://appsec.wawacm.com')throw Error()
  location.assign(url.href)
 }catch{location.assign(link.href)}finally{link.removeAttribute('aria-busy')}
})
if(document.cookie.split(';').some(x=>x.trim()==='__Host-vote-return=1')){
 for(const id of ['enter','passport']){const el=document.getElementById(id);el.textContent='进入反馈广场';el.href='/?board=1'}
}
})()
