try{(function(e){const s=document.documentElement,c=new URLSearchParams(location.hash.slice(1));if(c.has("book")||c.has("join")||sessionStorage.hasWorkspace||sessionStorage.join||sessionStorage.openBook)return;const n=localStorage.theme||"system";s.dataset.theme=n==="system"?matchMedia("(prefers-color-scheme:dark)").matches?"dark":"light":n,e(document.getElementById("app"),r=>{r==="theme"&&(localStorage.theme=s.dataset.theme=s.dataset.theme==="dark"?"light":"dark")},location.search.includes("cancelled")?"\u5DF2\u53D6\u6D88\u6388\u6743":"")})(function(e,s,c=""){const n=new Intl.NumberFormat("zh-CN",{maximumFractionDigits:0});document.title="\u4E91\u4EA6\u8868\u683C \xB7 \u5728\u7EBF\u534F\u4F5C\u7535\u5B50\u8868\u683C",e.querySelector(".login")||e.replaceChildren(document.getElementById("tour").content.cloneNode(!0));const r=t=>e.querySelector(t),d=t=>Array.from(e.querySelectorAll(t)),u=d("[data-qty]"),p=d("[data-subtotal]"),b=d(".spark i"),f=r(".intro [role=status]");f.textContent=c,f.hidden=!c;function i(){let t=0,a=0;const l=u.map((o,h)=>{const m=Math.max(0,Math.min(999,Math.floor(Number(o.value)||0)));o.value&&Number(o.value)!==m&&(o.value=m);const g=Number(o.dataset.price)*m;return p[h].textContent="\xA5"+n.format(g),t+=m,a+=g,g}),k=Math.max(1,...l);b.forEach((o,h)=>o.style.width=l[h]*100/k+"%"),r("[data-quantity]").textContent=n.format(t),r("output").textContent="\xA5"+n.format(a)}e.oninput=t=>{t.target.matches("[data-qty]")&&i()},e.onchange=t=>{t.target.matches("[data-qty]")&&!t.target.value&&(t.target.value=0,i())},e.onclick=t=>{if(t.target.closest("[data-guide]")){t.preventDefault(),r("#guide").scrollIntoView({block:"start"});return}const a=t.target.closest("button");if(a){if(a.dataset.act==="reset-demo"){u.forEach(l=>l.value=l.defaultValue),i();return}if(a.hasAttribute("data-try")){u[0].focus(),u[0].select();return}s(a.dataset.act,a)}},i()})}catch{}
(function boot(base,entry,css,calc,revision){
 const cdn=location.hostname==='sheets.wawacm.com'
 const local='/assets/'
 const trace=window.wawaAssetTimings=[]
 function insert(f,root,attempt=0){
   return new Promise((yes,no)=>{
    const style=f.name.endsWith('.css'),el=document.createElement(style?'link':'script')
    el.crossOrigin='anonymous';el.integrity=f.sri;el.referrerPolicy='no-referrer'
    const versioned=root+f.name+(root===base?'?r='+revision+'-v3c1':attempt?'?retry='+attempt:'')
    const started=performance.now(),limit=root===base?1800:f===calc?18000:14000
    const item={file:f.name,source:root===base?'cdn':'origin',attempt,startedMs:Math.round(started),limitMs:limit,state:'loading'}
    if(trace.length>=24)trace.shift()
    trace.push(item)
    const timer=setTimeout(()=>finish('timeout'),limit)
    function finish(state){
      if(item.state!=='loading')return
      clearTimeout(timer);el.onload=el.onerror=null
      item.ms=Math.round(performance.now()-started);item.state=state
      const timing=performance.getEntriesByName(new URL(versioned,location.href).href).at(-1)
      if(timing?.responseStatus)item.http=timing.responseStatus
      if(timing?.encodedBodySize)item.bytes=timing.encodedBodySize
      if(state==='ready'){yes();return}
      if(style)el.disabled=true
      el.remove();no(Error('资源加载失败'))
    }
    el.onload=()=>finish(f===calc&&!window.WawaSheetCalc?.Calc?'unavailable':'ready')
    el.onerror=()=>finish('error')
    if(style){el.rel='stylesheet';el.href=versioned}else el.src=versioned
    document.head.append(el)
   })
 }
 // Keep a slow but valid first download alive while taking one independent
 // route around a cached error. Both URLs are pinned to the same SHA-384.
 function origin(f){
   if(f!==calc)return insert(f,local).catch(()=>insert(f,local,1))
   if(window.WawaSheetCalc?.Calc)return Promise.resolve()
   return new Promise((yes,no)=>{
     let retry=false,done=false,failed=0
     const ok=()=>{if(!done){done=true;clearTimeout(timer);yes()}}
     function again(){
       if(done||retry)return
       if(window.WawaSheetCalc?.Calc){ok();return}
       retry=true;insert(f,local,1).then(ok,fail)
     }
     function fail(e){
       if(done)return
       if(window.WawaSheetCalc?.Calc){ok();return}
       if(++failed===2){clearTimeout(timer);done=true;no(e);return}
       again()
     }
     const timer=setTimeout(again,5000)
     insert(f,local).then(ok,fail)
   })
 }
 const load=f=>cdn?insert(f,base).catch(()=>origin(f)):origin(f)
 window.wawaCalcURL=local+calc.name
 let calculator
 window.loadWawaCalculator=()=>{
   if(window.WawaSheetCalc?.Calc)return Promise.resolve(window.WawaSheetCalc)
   return calculator??=load(calc).then(()=>window.WawaSheetCalc).catch(()=>{
     calculator=null
     throw Object.assign(Error('公式库暂时不可用，点顶部重试计算'),{asset:'calc'})
   })
 }
 Promise.all([load(css),load(entry)]).catch(()=>{
   if(window.__wawaSheetsStarted&&document.querySelector('#app > :not(.loading)'))return
   const b=document.createElement('button');b.textContent='页面加载失败，点此重试';b.onclick=()=>location.reload()
   const intro=document.querySelector('#app .login .intro')
   if(intro)intro.append(b)
   else document.querySelector('#app').replaceChildren(b)
 })
})(...["https://newcdnjs.wawacm.com/sheets/releases/6a46ac5824c27107/",{"name":"app-WPOUQ26D.js","bytes":271201,"sha256":"001d574f04cd98507936aebe41d65fe072feabf88d097146e17d00bea7295eaf","sri":"sha384-fN2A+jkf+4zeU96tgoCJcue7n+/Unm8lF5ec654c68Tzizb2t7L4e9RGL7isptvI"},{"name":"app-HW7HY6IP.css","bytes":38949,"sha256":"7041222462b75552f958459c9899819fea9bbc137858cf8dfb8cde56fa791aac","sri":"sha384-AFAGX63vNmgMiccjIDeSto61KA2SQEIRZZRO4gEhOFoyKrVy3RSr63cLVdIacW11"},{"name":"calc-IXC5PWSK.js","bytes":815472,"sha256":"63f0845e847fc54c668f91473b8b18c67b3de6dbf8f88cf009c5b4e90d1d11c5","sri":"sha384-Ii0WNgjIYrUJnJRUNSZI5Z1KLI/67nzwvVM5/yMo1OqqRZNdzq+UsaC9YLn0rN54"},"6a46ac5824c27107"])