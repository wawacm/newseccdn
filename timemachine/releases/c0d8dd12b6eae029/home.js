'use strict';
const el=q=>document.querySelector(q),slider=el('input[type=range]'),stage=el('.compare');
function reveal(v){
    slider.value=v;
    stage.style.setProperty('--split',slider.value+'%');
    slider.setAttribute('aria-valuetext','改版前 '+slider.value+'%，改版后 '+(100-slider.value)+'%');
    for(const b of document.querySelectorAll('[data-reveal]')) b.setAttribute('aria-pressed',String(Math.abs(+b.dataset.reveal-v)<3));
}
slider.oninput=()=>reveal(+slider.value);
for(const b of document.querySelectorAll('[data-reveal]'))b.onclick=()=>reveal(+b.dataset.reveal);
reveal(+slider.value);
const html=document.documentElement,notice=el('#notice');
try{
    if(['light','dark'].includes(localStorage.getItem('tm-theme')))html.dataset.theme=localStorage.getItem('tm-theme');
    if(/^#view=\d+\.[a-f0-9]{64}$/.test(location.hash))sessionStorage.setItem('tm-view',location.hash);
}catch{}
el('#theme').onclick=()=>{
    html.dataset.theme=getComputedStyle(html).colorScheme==='dark'?'light':'dark';
    try{localStorage.setItem('tm-theme',html.dataset.theme)}catch{}
};
function state(){
    const msg=!navigator.onLine?'网络已断开，请联网后登录。':location.hash==='#expired'?'授权已失效，请重新登录。':location.hash==='#cancelled'?'你已取消登录。':location.hash.startsWith('#view=')?'请使用收到分享的通行证登录。':'';
    notice.textContent=msg;notice.hidden=!msg;
}
state();addEventListener('online',state);addEventListener('offline',state);
if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(items=>items.forEach(i=>{
        if(i.isIntersecting){i.target.classList.add('visible');observer.unobserve(i.target)}
    }),{threshold:.12});
    document.querySelectorAll('.story>*,.privacy>*,footer').forEach(x=>observer.observe(x));
}
