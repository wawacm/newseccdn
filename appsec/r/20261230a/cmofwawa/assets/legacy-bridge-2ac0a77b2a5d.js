// Reuse the original application's views under the unified administrator session.
export function installLegacyBridge({api,router,user,settings,notify=()=>{}}) {
  if(window.parent===window)return
  const origin=location.origin, pending=new Map();let serial=0,lastAccess=user.accessToken
  function call(kind,payload={}) {
    payload=JSON.parse(JSON.stringify(payload))
    const id=++serial
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{pending.delete(id);reject(new Error('统一后台暂时没有响应，请重试'))},65000)
      pending.set(id,{resolve,reject,timer});parent.postMessage({channel:'appsec-legacy-v1',kind,id,...payload},origin)
    })
  }
  window.addEventListener('message',event=>{
    if(event.origin!==origin||event.source!==parent||event.data?.channel!=='appsec-unified-v1')return
    const message=event.data
    if(message.kind==='auth'){
      lastAccess=message.accessToken||'';user.setToken(lastAccess,message.refreshToken||'');user.setLoginStatus(Boolean(lastAccess))
      if(message.info)user.setUserInfo(message.info)
      if(message.settings)settings.$patch(message.settings)
      if(message.theme==='dark')document.documentElement.classList.add('dark');else document.documentElement.classList.remove('dark')
    }else if(message.kind==='result'){
      const task=pending.get(message.id);if(!task)return;pending.delete(message.id);clearTimeout(task.timer)
      if(message.error){const error=new Error(message.error);error.code=message.code;task.reject(error)}else task.resolve(message.data)
    }
  })
  for(const method of ['get','post','put','del','request'])api[method]=config=>call('request',{method,config}).catch(error=>{notify(error.message);throw error})
  // Downloads use the original fetch/Blob implementation. Refresh is coordinated by the parent.
  const nativeFetch=window.fetch.bind(window)
  window.fetch=async(input,init={})=>{
    const url=new URL(typeof input==='string'?input:input.url,location.href)
    if(url.origin!==origin||!url.pathname.startsWith('/api/admin/'))return nativeFetch(input,init)
    const headers=new Headers(init.headers);let access=user.accessToken;if(access)headers.set('Authorization',access)
    let result=await nativeFetch(input,{...init,headers})
    if(result.status===401&&!url.pathname.endsWith('/logout')){
      const fresh=await call('refresh',{accessToken:access});user.setToken(fresh.token,fresh.refreshToken);lastAccess=fresh.token
      headers.set('Authorization',fresh.token);result=await nativeFetch(input,{...init,headers})
    }
    return result
  }
  function routeChanged(to){
    const kind=to.path.startsWith('/auth/')?'auth-required':'navigate'
    parent.postMessage({channel:'appsec-legacy-v1',kind,path:to.fullPath,accessToken:lastAccess},origin)
  }
  router.afterEach(routeChanged)
  router.isReady().then(()=>{parent.postMessage({channel:'appsec-legacy-v1',kind:'ready'},origin);routeChanged(router.currentRoute.value)})
  window.addEventListener('pagehide',()=>{for(const task of pending.values()){clearTimeout(task.timer);task.reject(new Error('页面已关闭'))}pending.clear()},{once:true})
}
