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
