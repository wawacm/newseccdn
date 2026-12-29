(() => {
  const target = 'https://appsec.wawacm.com'
  const status = document.getElementById('status')
  const params = new URLSearchParams(location.hash.slice(1))
  const wx = new URLSearchParams(location.search)
  const nonce = wx.get('wxState') || params.get('nonce')
  const client = params.get('client')
  history.replaceState(null, '', location.pathname)
  if (!window.opener || window === window.opener || top !== self || !/^[a-f0-9]{32}$/.test(nonce || '')) {
    status.textContent = '请从 AppSec 重新打开验证。'
    return
  }
  function deliver(credential) {
    if (!credential) return
    window.opener.postMessage({type:'appsec-social', nonce, credential}, target)
    status.textContent = '验证已提交，请返回 AppSec。'
    window.close()
  }
  if (wx.get('wxState')) {
    if (wx.get('wx_token')) deliver(wx.get('wx_token'))
    else status.textContent = '微信未返回验证信息，请重试。'
    return
  }
  if (client !== '1077699716327-unvgal8d93f4brhg5jlpmkok36d0c8m8.apps.googleusercontent.com') {
    status.textContent = '登录配置已更新，请重新打开。'
    return
  }
  const script = document.createElement('script')
  script.src = 'https://accounts.google.com/gsi/client'
  script.onerror = () => {status.textContent = 'Google 登录组件加载失败，请检查网络后重试。'}
  script.onload = () => {
    status.textContent = '选择用于 AppSec 的 Google 账号'
    google.accounts.id.initialize({
      client_id:client, nonce, auto_select:false, callback: r => deliver(r.credential)
    })
    google.accounts.id.renderButton(document.getElementById('google'), {theme:'outline', size:'large', text:'continue_with'})
  }
  document.head.append(script)
})()
