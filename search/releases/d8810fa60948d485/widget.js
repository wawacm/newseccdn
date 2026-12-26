(() => {
 'use strict'
 const script=document.currentScript, scriptHost=new URL(script.src).origin
 const api=scriptHost==='https://search.wawa.test:18463'?scriptHost:'https://search.wawacm.com'
 const {key,project,mode='dialog',label='搜索',target,accent='#0769df'}=script.dataset
 if(!/^sq_[a-f0-9]{64}$/.test(key||'')||!/^\d+$/.test(project||''))throw Error('A project and a search-only key are required.')
 const host=document.createElement('div'),root=host.attachShadow({mode:'open'})
 host.dataset.wawaSearch=String(project)
 const mount=target?document.querySelector(target):null
 if(mount)mount.append(host);else script.after(host)
 const node=(tag,text='')=>{const n=document.createElement(tag);n.textContent=text;return n}
 const css=node('style',':host{font:16px/1.55 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif;color-scheme:light dark;--ws:#0769df}*{box-sizing:border-box}button,input{font:inherit;color:inherit}button{background:ButtonFace;color:ButtonText;border:0;border-radius:12px;padding:9px 15px;cursor:pointer}dialog{background:Canvas;color:CanvasText;border:0;width:100vw;height:100dvh;max-width:100vw;max-height:100dvh;padding:0;margin:0}section{margin:0 auto;max-width:780px;padding:24px}form{display:flex;gap:10px;align-items:center}input{border:0;border-radius:12px;padding:14px;flex:1;min-width:0;background:color-mix(in srgb,CanvasText 6%,Canvas)}a{display:block;color:CanvasText;text-decoration:none;padding:16px 10px;border-radius:10px}a:focus-visible,a:hover{background:color-mix(in srgb,var(--ws) 9%,Canvas)}strong{color:var(--ws);display:block}p{margin:5px 0;font-size:15px}mark{background:#ffe092;color:#242424}button[type=submit]{background:var(--ws);color:#fff}div{padding-top:14px}@media(max-width:550px){section{padding:16px}form{gap:6px}button{padding:10px}input{padding:11px}}')
 if(/^#[0-9a-f]{6}$/i.test(accent))host.style.setProperty('--ws',accent)
 const d=node('dialog'),open=node('button',label),close=node('button','关闭'),view=node('section'),input=node('input'),form=node('form'),send=node('button',label),list=node('div')
 input.type='search';input.placeholder=label;input.maxLength=80;input.setAttribute('aria-label',label);list.setAttribute('aria-live','polite');close.type=open.type='button';send.type='submit'
 root.append(css);form.append(input,send);view.append(form,list)
 if(mode==='inline'||mode==='page')root.append(view)
 else{form.append(close);root.append(open,d);d.append(view);open.onclick=()=>{d.showModal();input.focus()};close.onclick=()=>d.close()}
 const post=async (name,data,signal)=>{const res=await fetch(api+'/api/'+name+'?project='+project,{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},body:JSON.stringify({...data,project:Number(project),timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'}),signal,keepalive:name==='click'});if(!res.ok)throw Error('搜索暂不可用');return res.json()}
 const query=(name,q,options={})=>{
  const {page=1,size=10,category,tag,lang,from,until,signal}=options
  const timeout=AbortSignal.timeout(7000)
  return post(name,{q,page,size,category,tag,lang,from,until},signal?AbortSignal.any([signal,timeout]):timeout)
 }
 Object.defineProperty(host,'searchClient',{value:Object.freeze({
  search:(q,options)=>query('search',q,options),
  suggest:(q,options)=>query('suggest',q,options),
  click:(receipt,id)=>post('click',{receipt,id},AbortSignal.timeout(5000)),
  open:()=>{if(!d.open&&d.isConnected)d.showModal();input.focus()},
  close:()=>{if(d.open)d.close();else input.blur()}
 })})
 function paint(tag,obj){
  const e=node(tag),s=Array.from(obj.text);let last=0
  for(const [a,b] of obj.marks){e.append(s.slice(last,a).join(''),node('mark',s.slice(a,b).join('')));last=b}
  e.append(s.slice(last).join(''));return e
 }
 let timer,active
 async function run(page=1,suggest=false){
  clearTimeout(timer);active?.abort();const c=active=new AbortController(),q=input.value.trim()
  list.replaceChildren();if(!q)return
  list.append('搜索中…')
  try{
   const response=await query(suggest?'suggest':'search',q,{page,signal:c.signal})
   if(c!==active)return
   list.replaceChildren()
   for(const item of response.items){
    const u=new URL(item.url);if(!['https:','http:'].includes(u.protocol))continue
    const link=node('a');link.href=u.origin==='https://search.wawa.test'&&u.pathname.startsWith('/examples/')?api+u.pathname:u.href;link.rel='noopener noreferrer';link.append(paint('strong',item.title));if(item.summary)link.append(paint('p',item.summary))
    link.onclick=()=>{if(response.receipt)host.searchClient.click(response.receipt,item.id).catch(()=>{})};list.append(link)
   }
   if(!response.items.length)list.append('没有匹配的结果')
   if(!suggest)for(const [v,text,show] of [[page-1,'上一页',page>1],[page+1,'下一页',page*response.size<response.total]])if(show){const b=node('button',text);b.type='button';b.onclick=()=>run(v);list.append(b)}
  }catch(e){if(c===active)list.textContent='搜索暂不可用，请稍后重试。'}
 }
 form.onsubmit=e=>{e.preventDefault();run()}
 input.oninput=()=>{clearTimeout(timer);active?.abort();timer=setTimeout(()=>run(1,true),240)}
 view.onkeydown=e=>{if(!['ArrowDown','ArrowUp'].includes(e.key))return;e.preventDefault();const nodes=[input,...list.querySelectorAll('a')];nodes[(nodes.indexOf(root.activeElement)+nodes.length+(e.key==='ArrowDown'?1:-1))%nodes.length].focus()}
 host.dispatchEvent(new CustomEvent('wawa-search-ready',{bubbles:true}))
})()
