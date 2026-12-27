const $ = s => document.querySelector(s)
const q=$('#q'),out=$('#hits'),form=$('#try'),hint=$('#hint')
const theme=matchMedia('(prefers-color-scheme:dark)')
function paint(){
 const mode=localStorage.getItem('appearance')||'system'
 document.documentElement.dataset.theme=mode==='system'?(theme.matches?'dark':'light'):mode
}
paint();theme.addEventListener('change',paint)
$('#theme').onclick=()=>{localStorage.setItem('appearance',document.documentElement.dataset.theme==='dark'?'light':'dark');paint()}
const node=(tag,txt,cls)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(txt)el.textContent=txt;return el}
const svg=kind=>{
 const n=document.createElementNS('http://www.w3.org/2000/svg','svg')
 n.setAttribute('viewBox','0 0 24 24');n.setAttribute('aria-hidden','true')
 const p=document.createElementNS(n.namespaceURI,'path')
 p.setAttribute('d',kind==='doc'?'M6 3h8l5 5v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM13 3v6h6M9 13h6m-6 4h4':'m9 6 6 6-6 6')
 n.append(p);return n
}
let project,task,active,seq=0,composing=false
const post=(path,data,signal)=>fetch('/api/'+path,{method:data?'POST':'GET',signal,cache:'no-store',credentials:'omit',headers:data?{'Content-Type':'application/json'}:{},body:data?JSON.stringify(data):undefined}).then(r=>{if(!r.ok)throw Error('暂时无法载入文档');return r.json()})
function message(text,label,fn){
 const box=node('div',text,'message'),b=node('button',label)
 b.onclick=fn;box.append(b);out.replaceChildren(box)
}
function pending(){
 hint.textContent=q.value.trim()?'正在搜索':'中文文档'
 out.setAttribute('aria-busy','true')
 out.replaceChildren(node('div','正在载入示例…','message'))
}
async function search(){
 clearTimeout(task);active?.abort();active=new AbortController();const ticket=++seq
 const signal=AbortSignal.any([active.signal,AbortSignal.timeout(8500)]),term=q.value.trim()
 pending()
 try{
  if(!project){
   const me=await post('me',null,signal)
   if(ticket!==seq)return
   project=me.projects.find(p=>p.slug==='docs')
   if(!project)throw Error('示例暂时不可用')
   $('#all').href='/search?project='+project.id
  }
  const data=await post(term?'search':'browse',{project:project.id,q:term,size:3,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'},signal)
  if(ticket!==seq||q.value.trim()!==term)return
  hint.textContent=term?'匹配的文档':'中文文档'
  out.replaceChildren()
  if(!data.items.length){message('没有找到相关文档','查看全部示例',()=>{q.value='';search()});return}
  for(const item of data.items.slice(0,3)){
   const url=new URL(item.url)
   if(url.origin!==location.origin||!url.pathname.startsWith('/examples/zh/'))continue
   const link=node('a','','item'),ic=node('span','','doc'),content=node('span')
   ic.append(svg('doc'));content.append(node('strong',item.title.text),node('small',item.summary.text))
   link.href=url.href;link.append(ic,content,svg('chevron'))
   if(data.receipt)link.onclick=()=>fetch('/api/click',{method:'POST',credentials:'omit',keepalive:true,headers:{'Content-Type':'application/json'},body:JSON.stringify({project:project.id,receipt:data.receipt,id:item.id})}).catch(()=>{})
   out.append(link)
  }
 }catch(e){if(ticket===seq&&e.name!=='AbortError'){hint.textContent='中文文档';message(navigator.onLine?'暂时无法载入示例':'网络连接已断开','重新加载',search)}}
 finally{if(ticket===seq)out.setAttribute('aria-busy','false')}
}
q.oninput=()=>{clearTimeout(task);seq++;active?.abort();pending();if(!composing)task=setTimeout(search,260)}
q.oncompositionstart=()=>{composing=true;clearTimeout(task);seq++;active?.abort();pending()}
q.oncompositionend=()=>{composing=false;q.oninput()}
form.onsubmit=e=>{
 e.preventDefault()
 if(q.value.trim())sessionStorage.setItem('wsearch-demo',q.value.trim())
 location.assign($('#all').href)
}
document.querySelectorAll('.examples button').forEach(b=>b.onclick=()=>{q.value=b.textContent;search();q.focus()})
$('.demo').onkeydown=e=>{
 if(e.isComposing)return
 if(e.key==='Escape'){q.value='';search();q.focus();return}
 if(!['ArrowUp','ArrowDown'].includes(e.key))return
 const list=[q,...out.querySelectorAll('a')],n=list.indexOf(document.activeElement)
 if(n<0)return
 e.preventDefault();list[(n+list.length+(e.key==='ArrowDown'?1:-1))%list.length].focus()
}
document.addEventListener('keydown',e=>{if(e.key==='/'&&document.activeElement!==q){e.preventDefault();q.focus()}})
$('#copy').onclick=async e=>{
 const b=e.currentTarget
 try{await navigator.clipboard.writeText($('#sample').textContent);b.textContent='已复制'}
 catch{const range=document.createRange();range.selectNodeContents($('#sample'));getSelection().removeAllRanges();getSelection().addRange(range);b.textContent='已选中，请复制'}
 setTimeout(()=>b.textContent='复制代码',2200)
}
window.addEventListener('online',search)
search()
