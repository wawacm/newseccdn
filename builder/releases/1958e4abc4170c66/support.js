// The official customer service SDK is loaded only on a visitor's first explicit click.
;(()=>{
 let pending,channel
 document.addEventListener('click',async e=>{
  const button=e.target.closest('button.wb-yun-support')
  if(!button||!e.isTrusted)return
  e.preventDefault()
  let note=button.nextElementSibling
  if(!note?.matches('output.wb-help-status')){
   note=document.createElement('output');note.className='wb-help-status';note.setAttribute('role','status');button.after(note)
  }
  const site=/^support:([a-z0-9][a-z0-9-]{1,39})$/.exec(button.dataset.action||'')?.[1]
  if(!site){note.textContent='请先在建站编辑器填写客服渠道标识。';return}
  if(location.protocol!=='https:'){note.textContent='在线客服需要在已获授权的 HTTPS 网站打开。';return}
  if(channel&&site!==channel){note.textContent='当前页面已连接其他客服渠道，请在独立页面打开。';return}
  if(button.disabled)return
  channel=site;button.disabled=true;note.textContent='正在连接客服…'
  try{
   pending??=new Promise((resolve,reject)=>{
    const s=document.createElement('script')
    s.src='https://newcdnjs.wawacm.com/support/cb431fd319a7f9f7/sdk.js'
    s.integrity='sha384-DKnWTIJhVE+fcUUMXze+uLeAkoCw1hJmQNRf4uLT34X0KCBEuPm8jI5nnCVYLqCp'
    s.crossOrigin='anonymous';s.dataset.site=site;s.referrerPolicy='no-referrer'
    s.onload=()=>window.WawaSupport?.open?resolve():reject()
    s.onerror=reject;document.head.append(s)
   })
   await pending;await window.WawaSupport.open();note.textContent=''
  }catch{pending=channel=null;note.textContent='暂时无法连接客服，请稍后重试。'}
  finally{button.disabled=false}
 })
})();
