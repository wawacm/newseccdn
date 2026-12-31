(function worker(rev,base,files,loader){
 const cacheName='wawa-v3-'+rev
 const table=new Map(files.flatMap(f=>[['/assets/'+f.name,f],[base+f.name+'?r='+rev+'-v3c1',f]]))
 const early=['/',loader,...files.filter(f=>!f.name.startsWith('calc-')).map(f=>'/assets/'+f.name)]
 self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(early)).then(()=>self.skipWaiting())))
 self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('wawa-')&&k!==cacheName).map(k=>caches.delete(k)))).then(()=>self.clients.claim())))
 self.addEventListener('fetch',e=>{
    const u=new URL(e.request.url),key=u.origin===location.origin?u.pathname:u.href
    if(e.request.method!=='GET'||(u.origin===location.origin&&u.search)||!(key==='/'||key===loader||table.has(key)))return
    e.respondWith((async()=>{
      const c=await caches.open(cacheName)
      if(key==='/')return fetch(e.request).catch(()=>c.match('/'))
      const f=table.get(key),cached=await c.match(key)
      if(cached)return cached
      const res=await fetch(e.request)
      if(res.ok&&f&&e.request.integrity===f.sri)await c.put(key,res.clone())
      return res
    })())
 })
})(...["6a46ac5824c27107","https://newcdnjs.wawacm.com/sheets/releases/6a46ac5824c27107/",[{"name":"app-HW7HY6IP.css","bytes":38949,"sha256":"7041222462b75552f958459c9899819fea9bbc137858cf8dfb8cde56fa791aac","sri":"sha384-AFAGX63vNmgMiccjIDeSto61KA2SQEIRZZRO4gEhOFoyKrVy3RSr63cLVdIacW11"},{"name":"app-WPOUQ26D.js","bytes":271201,"sha256":"001d574f04cd98507936aebe41d65fe072feabf88d097146e17d00bea7295eaf","sri":"sha384-fN2A+jkf+4zeU96tgoCJcue7n+/Unm8lF5ec654c68Tzizb2t7L4e9RGL7isptvI"},{"name":"calc-IXC5PWSK.js","bytes":815472,"sha256":"63f0845e847fc54c668f91473b8b18c67b3de6dbf8f88cf009c5b4e90d1d11c5","sri":"sha384-Ii0WNgjIYrUJnJRUNSZI5Z1KLI/67nzwvVM5/yMo1OqqRZNdzq+UsaC9YLn0rN54"}],"/assets/start-5f13b3e2f374e55c.js"])