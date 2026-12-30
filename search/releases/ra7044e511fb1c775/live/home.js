const $ = s => document.querySelector(s)
const out=$('#hits')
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
function highlighted(tag,part){
 const result=node(tag),chars=Array.from(part.text)
 let at=0
 if(part.before)result.append('…')
 for(const [start,end] of part.marks||[]){
  result.append(chars.slice(at,start).join(''),node('mark',chars.slice(start,end).join('')));at=end
 }
 result.append(chars.slice(at).join(''))
 if(part.after)result.append('…')
 return result
}
window.searchDemoReady(data=>{
 out.replaceChildren()
  for(const item of data.items.slice(0,3)){
   const url=new URL(item.url)
   if(url.origin!==location.origin||!url.pathname.startsWith('/examples/zh/'))continue
   const link=node('a','','item'),ic=node('span','','doc'),content=node('span')
   ic.append(svg('doc'));content.append(highlighted('strong',item.title),highlighted('small',item.summary))
   link.href=url.href;link.append(ic,content,svg('chevron'))
   out.append(link)
  }
 return out.childElementCount>0
})
$('#copy').onclick=async e=>{
 const b=e.currentTarget
 try{await navigator.clipboard.writeText($('#sample').textContent);b.textContent='已复制'}
 catch{const range=document.createRange();range.selectNodeContents($('#sample'));getSelection().removeAllRanges();getSelection().addRange(range);b.textContent='已选中，请复制'}
 setTimeout(()=>b.textContent='复制代码',2200)
}
