(()=>{
'use strict';
const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
function choose(set,item) {for(const b of all(set)) b.setAttribute('aria-pressed',String(b===item))}
const menu=$('#menu'),links=$('#links');
function showNav(open) {menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?'关闭导航':'打开导航');links.classList.toggle('expanded',open)}
menu.onclick=()=>showNav(menu.getAttribute('aria-expanded')!=='true');
document.addEventListener('click',e=>{if(!menu.contains(e.target))showNav(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&links.classList.contains('expanded')){showNav(false);menu.focus()}});
document.addEventListener('focusin',e=>{if(!e.target.closest('header'))showNav(false)});
for(const a of all('.actor'))a.onclick=()=>{choose('.actor',a);$('#petline p strong').textContent=a.lastElementChild.textContent;$('#petline p span').textContent=a.dataset.bio};
for(const b of all('[data-lang]'))b.onclick=()=>{
 choose('[data-lang]',b);const post=$('#post-text');post.lang=b.dataset.lang;
 post.textContent=post.lang==='en'?'See you in Tuscany':'托斯卡纳见';
};
const clock=$('#time'),run=$('#run'),status=$('#timer-status');
let minutes=25,left=minutes*60,until=0,tid=null;
const runLabel=(txt,stop=false)=>{run.innerHTML=(stop?'<svg class="ico ico-Pause" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="14" y="3" width="5" height="18" rx="1"/><rect x="5" y="3" width="5" height="18" rx="1"/></svg>':'<svg class="ico ico-Play" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"/></svg>')+'<span>'+txt+'</span>'};
function render(){clock.textContent=String(Math.floor(left/60)).padStart(2,'0')+':'+String(left%60).padStart(2,'0')}
function stop(){clearInterval(tid);tid=null;until=0}
function reset(){stop();left=minutes*60;runLabel('开始专注');status.textContent='网页体验';render()}
function tick(){
 if(!until)return;
 left=Math.max(0,Math.ceil((until-Date.now())/1000));render();
 if(!left){stop();runLabel('再来一轮');status.textContent='完成，休息一下！'}
}
run.onclick=()=>{
 if(tid!==null){tick();if(!left)return;stop();runLabel('继续专注');status.textContent='已暂停';return}
 if(!left)left=minutes*60;
 until=Date.now()+left*1000;runLabel('暂停',true);status.textContent='专注中';tick();tid=setInterval(tick,300)
};
$('#reset').onclick=reset;
for(const b of all('[data-min]'))b.onclick=()=>{if(b.getAttribute('aria-pressed')==='true')return;choose('[data-min]',b);minutes=Number(b.dataset.min);reset()};
document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()});
const search=$('#search'),groups=all('[data-group]'),sections=all('[data-section]');
let current='0';
function showGroup(id,query=''){
 let n=0;const term=query.trim().toLocaleLowerCase();
 for(const b of groups)b.setAttribute('aria-pressed',String(b.dataset.group===(term?'all':id)));
 for(const s of sections){
  const show=term||id==='all'||id===s.dataset.section;
  let m=0;
  for(const row of s.querySelectorAll('article')){
   const hit=show&&(!term||(s.getAttribute('aria-label')+row.textContent).toLocaleLowerCase().includes(term));
   row.hidden=!hit;if(hit)m++
  }
  n+=m;s.hidden=!m;s.querySelector('h3').hidden=!term&&id!=='all';
 }
 $('#result-count').textContent='显示 '+n+' 项功能';$('#empty').hidden=!!n;
}
function selectGroup(id){current=id;search.value='';showGroup(id)}
for(const b of groups)b.onclick=()=>selectGroup(b.dataset.group);
search.addEventListener('input',()=>showGroup(current,search.value));
$('#clear').onclick=()=>{selectGroup('all');search.focus({preventScroll:true})};
showGroup(current);
function osGuide(platform){choose('[data-os]',$('[data-os="'+platform+'"]'));$('#mac-steps').hidden=platform!=='mac';$('#win-steps').hidden=platform!=='win'}
for(const b of all('[data-os]'))b.onclick=()=>osGuide(b.dataset.os);
for(const a of all('a[href="#install"]'))a.addEventListener('click',()=>osGuide('mac'));
for(const a of all('a[data-download]'))a.addEventListener('click',()=>{
 const os=a.dataset.download;osGuide(os);
 const note=$('.download-note');
 if(!a.closest('.pitch'))return;
 note.innerHTML=os==='mac'?'若首次打开时无法验证开发者，请确认来源可信，再去「系统设置」→「隐私与安全性」点「仍要打开」。<a href="#install" data-mac-guide aria-haspopup="dialog">看分步图解</a>':'打开下载的 EXE 前，请核对来源和校验值。<a href="#install">看 Windows 安装步骤</a>';
 note.hidden=false;
 note.querySelector('a').onclick=e=>{
  e.preventDefault();osGuide(os);
  if(os!=='mac'||typeof $('#mac-guide')?.showModal!=='function')$('#install').scrollIntoView({block:'start'});
 };
});
window.addEventListener('hashchange',()=>{if(location.hash==='#install')osGuide('mac')});
for(const b of all('.copy-hash'))b.onclick=async()=>{
 const code=b.parentElement.querySelector('code');let ok=false;
 try{await navigator.clipboard.writeText(code.textContent); ok=true}catch{
   const range=document.createRange();range.selectNodeContents(code);const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);
   try{ok=document.execCommand('copy')}catch{}
   if(ok)sel.removeAllRanges();
 }
 b.lastElementChild.textContent=ok?'已复制':'已选中，请手动复制';
 clearTimeout(b.restore);b.restore=setTimeout(()=>b.lastElementChild.textContent='复制',2400);
};
})();

;(()=>{
'use strict';
const $=(s,root=document)=>root.querySelector(s),all=(s,root=document)=>Array.from(root.querySelectorAll(s));
const viewer=$('#viewer'),order=viewer.dataset.order.split(' '),body=$('.view-body',viewer),zoom=$('#view-zoom');
const photos=new Map(all('[data-photo]').map(i=>[i.dataset.photo,i]));
const pic=document.createElement('img');pic.draggable=false;
let current=0,returnTo=null,swipe=null;
for(const slot of all('[data-duplicate]')){
 const copy=photos.get(slot.dataset.duplicate).cloneNode(false);copy.removeAttribute('data-photo');copy.alt='';slot.append(copy)
}
function setZoom(flag,x=.5,y=.5){
 body.classList.toggle('is-zoom',flag);zoom.setAttribute('aria-pressed',String(flag));
 $('span',zoom).textContent=flag?'适应窗口':'放大';
 if(!flag){body.scrollTo(0,0);return}
 pic.style.setProperty('--native-width',Math.max(pic.naturalWidth,body.clientWidth*1.5)+'px');
 body.scrollTo(Math.max(0,body.scrollWidth*x-body.clientWidth/2),Math.max(0,body.scrollHeight*y-body.clientHeight/2));
}
const grid=$('.photo-index',viewer);
function toggleIndex(on){
 grid.hidden=!on;
 body.hidden=on;zoom.hidden=on;$('#view-grid').hidden=on;
 $('.view-rail').hidden=on;$('.view-desc').hidden=on;
 viewer.classList.toggle('browsing',on);
}
function browse(trigger){
 if(!viewer.open)returnTo=trigger;
 setZoom(false);
 if(!grid.childElementCount){
  for(const [n,key] of order.entries()){
   const btn=document.createElement('button'),label=document.createElement('span');
   const small=photos.get(key).cloneNode(false);small.removeAttribute('data-photo');small.alt='';small.loading='lazy';
   btn.type='button';label.textContent=small.dataset.name;btn.append(small,label);
   btn.onclick=()=>{display(n);$('#view-grid').focus({preventScroll:true})};
   grid.append(btn)
  }
 }
 toggleIndex(true);$('#view-title').textContent='WawaPet · '+order.length+' 张软件界面';
 if(!viewer.open){viewer.showModal();grid.scrollTop=0}
 else grid.children[current].focus({preventScroll:false});
}
$('#all-screens').onclick=e=>browse(e.currentTarget);
$('#view-grid').onclick=e=>browse(e.currentTarget);
function display(n){
 toggleIndex(false);
 current=(n+order.length)%order.length;
 const source=photos.get(order[current]);setZoom(false);
 $('#view-title').textContent=source.dataset.name;
 $('#view-count').textContent=(current+1)+' / '+order.length;
 $('.view-desc').textContent=source.alt+'（示例数据）';
 pic.alt=source.alt;pic.src=source.src;body.append(pic);
}
function inspect(key,trigger){
 returnTo=trigger;display(order.indexOf(key));viewer.showModal()
}
for(const control of all('[data-open]'))control.addEventListener('click',()=>inspect(control.dataset.open,control));
for(const gallery of all('[data-gallery]')){
 const choices=all('[data-view]',gallery),images=all('.screen-button',gallery);
 const select=(btn)=>{
  for(const b of choices)b.setAttribute('aria-pressed',String(btn===b));
  for(const b of images)b.hidden=b.dataset.open!==btn.dataset.view;
  for(const line of all('[data-note]',gallery))line.hidden=line.dataset.note!==btn.dataset.view;
 };
 for(const [n,b] of choices.entries()){
  b.onclick=()=>select(b);
  b.onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
   e.preventDefault();const dir=e.key==='ArrowLeft'?-1:1;
   const next=choices[e.key==='Home'?0:e.key==='End'?choices.length-1:(n+dir+choices.length)%choices.length];select(next);next.focus({preventScroll:true})
  }}
 }
 const big=$('[data-active-photo]',gallery);big.onclick=()=>inspect(images.find(x=>!x.hidden).dataset.open,big);
}
$('#view-prev').onclick=()=>display(current-1);$('#view-next').onclick=()=>display(current+1);
$('#view-close').onclick=()=>viewer.close();
viewer.addEventListener('close',()=>{pic.remove();pic.removeAttribute('src');returnTo?.focus({preventScroll:true});swipe=null});
viewer.addEventListener('keydown',e=>{
 if(!grid.hidden||body.classList.contains('is-zoom'))return;
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();display(current+(e.key==='ArrowLeft'?-1:1))}
});
zoom.onclick=()=>setZoom(!body.classList.contains('is-zoom'));
body.onclick=e=>{
 if(e.target===body){viewer.close();return}
 const r=pic.getBoundingClientRect();setZoom(!body.classList.contains('is-zoom'),(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)
};
body.addEventListener('touchstart',e=>{swipe=!body.classList.contains('is-zoom')&&e.touches.length===1?e.touches[0]:null},{passive:true});
body.addEventListener('touchend',e=>{
 if(!swipe)return;
 const end=e.changedTouches[0],dx=end.clientX-swipe.clientX,dy=end.clientY-swipe.clientY;swipe=null;
 if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.4){if(e.cancelable)e.preventDefault();display(current+(dx<0?1:-1))}
},{passive:false});
})();

;(()=>{
 'use strict';
 const dialog=document.getElementById('mac-guide');
 if(!dialog || typeof dialog.showModal!=='function')return;
 const inside=s=>dialog.querySelector(s);
 const guideBody=inside('.mg-scroll'),security=inside('#mg-security'),help=inside('.mg-help');
 const helpButton=inside('#mg-help-btn');
 function showHelp(open){
  help.hidden=!open;
  helpButton.setAttribute('aria-expanded',String(open));
  helpButton.querySelector('span').textContent=open?'返回安装图解':'没看到「仍要打开」？';
 }
 const key='wawapet.macGuide.0.2.114.shown';
 let seen=false,origin=null,highlight=null,checkFile=false;
 try{seen=sessionStorage.getItem(key)==='yes'}catch{}
 function openGuide(trigger){
  if(dialog.open)return;
  origin=trigger;checkFile=false;showHelp(false);
  dialog.showModal();guideBody.scrollTop=0;
  inside('#mg-close').focus({preventScroll:true});
 }
 for(const link of document.querySelectorAll('a[data-download="mac"]')){
  link.addEventListener('click',event=>{
   if(seen||event.button>0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
   openGuide(link);
   seen=true;
   try{sessionStorage.setItem(key,'yes')}catch{}
  })
 }
 document.addEventListener('click',event=>{
  const trigger=event.target.closest('[data-mac-guide]');
  if(trigger&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey){
   event.preventDefault();openGuide(trigger);
  }
 });
 inside('#mg-jump').onclick=()=>{
  showHelp(false);
  const offset=security.getBoundingClientRect().top-guideBody.getBoundingClientRect().top;
  guideBody.scrollTop+=offset;
  security.focus({preventScroll:true});security.classList.add('mg-point');
  clearTimeout(highlight);highlight=setTimeout(()=>security.classList.remove('mg-point'),1800);
 };
 helpButton.onclick=()=>{
  const opening=help.hidden;
  showHelp(opening);
  guideBody.scrollTop=opening?guideBody.scrollTop+help.getBoundingClientRect().top-guideBody.getBoundingClientRect().top:0;
  if(opening)help.focus({preventScroll:true});
  else guideBody.focus({preventScroll:true});
 };
 inside('#mg-hash').onclick=()=>{checkFile=true;dialog.close()};
 inside('#mg-close').onclick=inside('.mg-done').onclick=()=>dialog.close();
 dialog.addEventListener('click',e=>{
  if(e.target!==dialog)return;
  const r=dialog.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
 });
 dialog.addEventListener('close',()=>{
  clearTimeout(highlight);security.classList.remove('mg-point');
  if(checkFile){
    const hashes=document.querySelector('.hashes');
    hashes.open=true;hashes.querySelector('summary').focus({preventScroll:true});hashes.scrollIntoView({block:'center'});
  }else origin?.focus({preventScroll:true});
  origin=null;
 });
})();
