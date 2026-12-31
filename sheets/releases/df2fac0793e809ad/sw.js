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
})(...["df2fac0793e809ad","https://newcdnjs.wawacm.com/sheets/releases/df2fac0793e809ad/",[{"name":"app-XK7WZEKB.css","bytes":40613,"sha256":"5253a69385451360a9c20915d3e49ce34a2eada72a66fdf1d748d37d4251a1c8","sri":"sha384-Zv1j3LXSWzevo6vydt0oLxAeWfZ23Pe0i9zzePV8Y4vlAjlhtm60jCLplop/zkVf"},{"name":"app-XYGY35DV.js","bytes":280721,"sha256":"70a5f339751b6111892566a876468feae433a091b133266ba94821ee2e4ec99d","sri":"sha384-IUDDtn9hvw/Hc4UW45w/MCai+ojboOyBYKt/zKxSQkKiTBj/EHX4m1dRN/RQrhOE"},{"name":"calc-IXC5PWSK.js","bytes":815472,"sha256":"63f0845e847fc54c668f91473b8b18c67b3de6dbf8f88cf009c5b4e90d1d11c5","sri":"sha384-Ii0WNgjIYrUJnJRUNSZI5Z1KLI/67nzwvVM5/yMo1OqqRZNdzq+UsaC9YLn0rN54"}],"/assets/start-584488a7ca2dc436.js"])