// The link remains usable without JavaScript. No requests are made while typing.
;(()=>{
 const a=document.currentScript?.previousElementSibling
 if(!(a instanceof HTMLAnchorElement)||!a.hasAttribute('data-search-project'))return
 const u=new URL(a.href)
 if(u.origin!=='https://search.wawacm.com'||u.pathname!=='/search'||!/^\?project=[1-9]\d{0,14}&public=1$/.test(u.search))return
 const form=document.createElement('form'),q=document.createElement('input'),go=document.createElement('button')
 form.setAttribute('role','search')
 q.type='search';q.placeholder='搜索站内内容';q.setAttribute('aria-label',q.placeholder)
 q.maxLength=80;q.autocomplete='off';q.spellcheck=false
 go.type='submit';go.textContent='搜索'
 form.addEventListener('submit',e=>{
  e.preventDefault()
  const link=document.createElement('a')
  u.hash=q.value.trim()?new URLSearchParams({q:q.value.trim()}).toString():''
  link.href=u.href;link.rel='noopener noreferrer';link.target='_blank';link.click()
 })
 form.append(q,go);a.replaceWith(form)
})()
