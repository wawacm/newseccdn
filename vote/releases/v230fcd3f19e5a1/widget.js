(() => {
  const host=document.currentScript, src=new URL(host.src)
  if(!/^\d+$/.test(host.dataset.board||''))return
  const frame=document.createElement('iframe')
  const origin=src.origin==='https://newcdnjs.wawacm.com'?'https://vote.wawacm.com':src.origin
  frame.src=origin+'/embed?board='+host.dataset.board
  frame.title='产品反馈';frame.loading='lazy';frame.referrerPolicy='no-referrer'
  frame.style.width='100%';frame.height=String(Math.max(320,Math.min(1200,Number(host.dataset.height)||620)))
  frame.style.border='0'
  frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox')
  const mount=()=>{
    const target=host.dataset.target&&document.getElementById(host.dataset.target)
    if(target)target.append(frame)
    else if(document.body.contains(host))host.after(frame)
    else document.body.append(frame)
  }
  if(document.body)mount()
  else document.addEventListener('DOMContentLoaded',mount,{once:true})
})()
