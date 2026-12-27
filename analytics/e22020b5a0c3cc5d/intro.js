(() => {
  'use strict';
  const $ = s => document.querySelector(s), all = s => [...document.querySelectorAll(s)];
  const sheet=$('#intro-sheet');
  if(sheet)sheet.rel='stylesheet';
  // Published fixture, 20–26 Dec 2026. No visitor or account data is requested on the front page.
  const series = [
    [[464,576,804,694,499,636,682],[377,586,550,479,534,667,620]],
    [[183,203,267,247,179,219,240],[136,202,183,156,174,238,218]],
    [[42.8,50.5,55.1,51.4,49.8,53.6,52.7],[51.6,54.1,58.8,56.7,57.6,48.8,55.2]]
  ];
  let metric=0, day=2;
  const state = (list,selected) => list.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===selected)));
  const label = (i) => (20+i)+' 日　'+series[metric][0][i]+(metric===2?' 秒':'')+' / '+series[metric][1][i]+(metric===2?' 秒':'');
  function select(i) {
    day=i;
    state(all('#points button'),day);
    $('#reading').textContent=label(day);
  }
  const svg=$('#trend'), points=$('#points');
  function plot(n) {
    metric=n;
    state(all('.metrics button'),n);
    const [a,b]=series[n], values=[...a,...b], min=Math.min(...values), max=Math.max(...values);
    const x=i=>(i+.5)*600/7, y=v=>14+(max-v)*161/(max-min);
    function path(row,style) {
      let d='M'+x(0)+' '+y(row[0]);
      for(let i=1;i<7;i++){
        const mid=(x(i)+x(i-1))/2;
        d+=' C'+mid+' '+y(row[i-1])+' '+mid+' '+y(row[i])+' '+x(i)+' '+y(row[i]);
      }
      return '<path d="'+d+'" '+style+'/>';
    }
    svg.innerHTML=[14,67,121,175].map(h=>'<line x1="0" y1="'+h+'" x2="600" y2="'+h+'" stroke="var(--line)"/>').join('')+
      path(b,'stroke="#96a7bf" stroke-dasharray="5 5" stroke-width="2"')+path(a,'stroke="var(--link)" stroke-width="3"');
    points.replaceChildren(...a.map((v,i)=>{
      const button=document.createElement('button'), dot=document.createElement('i');
      button.type='button'; button.textContent='12/'+(20+i);
      button.setAttribute('aria-label',(20+i)+' 日，本周 '+v+'，上周 '+b[i]+(n===2?'，单位秒':''));
      dot.style.top='calc((100% - 25px) * '+(y(v)/195)+')';
      button.append(dot);
      for(const event of ['focus','pointerenter','click'])button.addEventListener(event,()=>select(i));
      return button;
    }));
    select(day);
  }
  all('.metrics button').forEach((b,i)=>b.addEventListener('click',()=>plot(i)));
  plot(0);
  // Match this example's explicit allowlist. Never send the text to the network or browser storage.
  const example=$('#example');
  function clean(){
    let path='—', source='—', note='请输入以 https:// 开头的示例网址。';
    try {
      const u=new URL(example.value.trim());
      if (u.protocol!=='https:' || u.username || u.password) throw Error();
      const p=decodeURIComponent(u.pathname).replace(/\/+/g,'/').replace(/\/$/,'')||'/';
      if(/^\/(?:admin|private|auth|account|login|api|reset)(\/|$)/.test(p))note='此路径已被排除，不会发送访问事件。';
      else {
        path=['/','/docs','/pricing','/blog','/checkout','/success'].includes(p)?p:'/:other';
        const tag=u.searchParams.get('utm_source');
        if(['blog','google','newsletter'].includes(tag))source=tag;
        note=path==='/:other'?'路径未在示例清单中，只记为其他页面。':'只保留已允许的路径和推广标签。订单号、锚点和其他参数都会丢弃。';
      }
    } catch {}
    $('#path').textContent=path;$('#source').textContent=source;$('#note').textContent=note;
  }
  example.addEventListener('input',clean); clean();
  const facts=['在这份示例中，Google 带来了 296 次会话。可以对照不同渠道的推广效果。',
    '首页有 1,670 次浏览，文档页有 339 次。把常读的内容放在访客容易发现的地方。',
    '从首页到文档页，访客走了 120 次。对照入口和出口，找出需要补上指引的页面。',
    '这周有 420 次会话来自 Safari。了解访客使用的浏览器，安排兼容性测试。'];
  const choices=all('.choices button');
  choices.forEach((button,i)=>button.addEventListener('click',()=>{
    state(choices,i);
    all('figure img').forEach((img,j)=>{img.hidden=i!==j;});
    $('#caption').textContent=facts[i];
  }));
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window){
    const observer=new IntersectionObserver(items=>items.forEach(item=>{
      if(item.isIntersecting){item.target.classList.add('shown');observer.unobserve(item.target);}
    }),{threshold:.12});
    all('.privacy>div,.details').forEach(block=>observer.observe(block));
  }
})();
