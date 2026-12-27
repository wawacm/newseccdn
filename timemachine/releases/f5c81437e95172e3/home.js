'use strict';
// Optional effects only. The controls are active before this request completes.
function observeStories(){
    if(!('IntersectionObserver' in window))return;
    const observer=new IntersectionObserver(items=>items.forEach(i=>{
        if(i.isIntersecting){i.target.classList.add('visible');observer.unobserve(i.target)}
    }),{threshold:.12});
    document.querySelectorAll('.story>*,.privacy>*,footer').forEach(x=>observer.observe(x));
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',observeStories,{once:true});
else observeStories();
