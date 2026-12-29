// This bootstrap stays on the application origin. Only the pinned resource may be retried.
(() => {
  const host='https://newcdnjs.wawacm.com/analytics/';
  document.addEventListener('error',event=>{
    const node=event.target, url=node?.src||node?.href;
    if(!url?.startsWith(host))return;
    const path=url.slice(host.length).replace(/^[a-f0-9]{16}\//,'');
    if(!/^(app\.js|intro\.js|app\.css|intro\.css|mark\.svg|assets\/(pages|routes|devices|sources)\.png)$/.test(path))return;
    if(node.tagName==='SCRIPT'){
      const retry=document.createElement('script');
      retry.src='/'+path;
      retry.integrity=node.integrity;
      retry.async=false;
      document.head.append(retry);
    }else if(node.tagName==='LINK')node.href='/'+path;
    else if(node.tagName==='IMG')node.src='/'+path;
  },true);
})();
