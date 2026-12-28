'use strict';
const $=s=>document.querySelector(s), shell=$('#shell'), dialog=$('#dialog');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={
 bookmark:'M6 3h12a1 1 0 0 1 1 1v17l-7-4-7 4V4a1 1 0 0 1 1-1Z',
 assistant:'M3 17h3m-1.5-1.5v3M17 3v4m-2-2h4M11 5c0 5 2 7 7 7-5 0-7 2-7 7 0-5-2-7-7-7 5 0 7-2 7-7ZM19 16v5m-2.5-2.5h5',
 home:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 traffic:'M3 18 10 11 14 15 21 6 M15 6h6v6', pages:'M6 3h8l5 5v13H6z M14 3v6h5 M9 13h7 M9 17h5',
 goals:'M22 12a10 10 0 1 1-10-10 M18 12a6 6 0 1 1-6-6 M12 12 21 3 M21 3v5 M21 3h-5',
 device:'M3 5h13v12H3z M6 20h6 M9 17v3 M17 10h5v11h-5z',
 health:'M2 12h5l3-8 4 16 3-8h5', settings:'M3 6h5m4 0h9M3 18h9m4 0h5M3 12h12m4 0h2 M8 4h4v4H8z M12 16h4v4h-4z M15 10h4v4h-4z',
 help:'M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0 M12 11v6 M12 7v.4',
 globe:'M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0 M2 12h20 M12 2C6 7 6 17 12 22C18 17 18 7 12 2Z',
 down:'M6 9l6 6 6-6', switch:'M8 9l4-4 4 4M8 15l4 4 4-4',
 date:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2 M7 3v4M17 3v4M3 10h18',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5', close:'M5 5l14 14M5 19 19 5', add:'M12 4v16 M4 12h16',
 arrow:'M9 5l7 7-7', moon:'M21 14a9 9 0 0 1-11-11 9 9 0 1 0 11 11Z', sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
 menu:'M3 6h18M3 12h18M3 18h18', code:'m8 6-6 6 6 6m8-12 6 6-6 6M14 4l-4 16',
 exit:'M11 4H4v16h7M9 12h12m-5-5 5 5-5 5', refresh:'M21 11a9 9 0 1 0-2 7 M21 4v7h-7',filter:'M3 4h18L14 12v7l-4 2v-9Z',
 copy:'M8 8h12v13H8z M4 16V3h12',file:'M5 3h14v18H5z M8 7h8 M8 11h8 M8 15h4',
 lock:'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3'
};
const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24" class="icon"><path d="${icons[k]||icons.home}"/></svg>`;
const btn=(a,text,i='',cls='btn',extra='')=>`<button type="button" class="${cls}" data-act="${esc(a)}" ${extra}>${i?icon(i):''}${text}</button>`;
const tool=(a,i,name)=>btn(a,'',i,'tool',`aria-label="${name}" title="${name}"`);
const nameMap={overview:'数据概览',traffic:'流量来源',pages:'访问页面',device:'访客环境',goals:'事件与转化',health:'采集状态',setup:'接入指南',settings:'站点设置',reports:'定期报告'};
const navigation={overview:'home',pages:'pages',traffic:'traffic',device:'device',goals:'goals',reports:'file',health:'health',setup:'code',settings:'settings'};
const dims={path:'热门页面',entry:'入口页面',exit:'退出页面',route:'访问路径',ref:'来源网站',source:'UTM 来源',medium:'媒介',campaign:'推广活动',goalCampaign:'活动转化',device:'设备类型',os:'操作系统',screen:'屏幕宽度',browser:'浏览器',country:'国家或地区',trust:'采集方式',event:'自定义事件',property:'事件属性'};
const metrics={pv:'页面浏览',visitors:'估算访客日',sessions:'会话',avg:'平均时长',bounceRate:'跳出率',active:'活跃会话',events:'自定义事件',goals:'目标达成',conversion:'转化率'};
const translations={direct:'直接访问',desktop:'电脑',mobile:'手机',tablet:'平板',browser:'浏览器上报',server:'服务端签名',ZZ:'未知',other:'其他','-':'未标注','/:other':'其他页面',xs:'小于 480 px',sm:'480–767 px',md:'768–1023 px',lg:'1024–1439 px',xl:'1440 px 及以上'};
const errors={owner_limit:'已达到个人站点上限，请联系管理员。',sample_readonly:'演示站只供查看。',risk_timeout:'安全验证超时，请重试。',risk_cancel:'验证已取消，操作未执行。',risk_rate:'验证过于频繁，请稍后再试。',csrf:'页面凭证已过期，请重新登录。',login:'请登录后查看站点。',scope:'你没有这个站点的访问权限。',owner:'仅站点所有者可以执行此操作。',site:'未找到站点，或站点未开放分享。',denied:'本次授权已取消或过期。',revision:'设置已变化，请刷新后再试。',exists:'这个站点 ID 已被使用。',timezone_locked:'已有数据，无法修改历史时区。',summary_range:'日期超出该站点的汇总保留期。',raw_range:'筛选需要保留期内的原始记录，最多可选 31 天。',filter_range:'明细超过 25 万条，请缩短筛选日期。',risk_unavailable:'当前来源无法进行 IPRC 验证，此操作未执行。',risk:'未通过风险验证。',integration:'验证服务暂时不可用，操作未执行。',busy:'正在生成报表，请稍后重试。',offline:'网络已断开，恢复后将重新读取数据。',appsec_unregistered:'此站点尚未在 AppSec 登记。',domain:'请填写纯域名，不带协议、端口和路径。',goal:'目标必须是已允许的自定义事件。',funnel:'漏斗需要 2 至 6 个有效步骤。',remove_filter:'请先取消筛选再导出明细。',rate:'上报过于频繁。',badjson:'属性需要合法的 JSON 对象。'};
Object.assign(errors,{edge_me_unavailable:'暂时无法读取登录状态，请重新连接。',compare_range:'请选一段结束于本期之前的等长日期。',view_title:'请输入 1 至 48 字的名称。',view_invalid:'请检查筛选值，勿填写邮箱、查询参数或私人信息。',view_limit:'本站已保存 30 个筛选，请先删除不再使用的筛选。',view_missing:'此筛选已经不存在，请重新打开常用筛选。',view_changed:'筛选已在其他窗口更改，请重新打开后编辑。',view_duplicate:'已有同名筛选，请换一个名称。',session_unavailable:'暂时无法核验通行证，请稍后重试。',range:'请选择有效日期范围。'});
const localeSlots={'zh-Hans':'zh-CN','zh-Hant':'zh-TW',en:'en-US'};
const locale=localeSlots[document.documentElement.lang]||localeSlots['zh-Hans'];
const number=n=>Number(n||0).toLocaleString(locale,{maximumFractionDigits:1});
const duration=s=>s>=60?Math.floor(s/60)+' 分 '+Math.floor(s%60)+' 秒':number(s)+' 秒';
const value=(k,n)=>n===null?'—':k==='avg'?duration(n):number(n)+(['bounceRate','conversion'].includes(k)?'%':'');
const dateOf=(tz='UTC')=>new Intl.DateTimeFormat('sv-SE',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const shift=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+864e5*n).toISOString().slice(0,10);
const short=d=>d?.slice(5).replace('-','/');
let comparison={},me,site,report,page='overview',metric='pv',grain='day',from,to,rollingDays=0,filter=null,seq=0,noticeTimer,drawer={},extras={},liveTimer;
function recent(days,today=dateOf(site.tz)){
  comparison={};rollingDays=days;to=today;from=shift(today,1-days);
}
let shared=location.pathname.match(/^\/share\/([a-z0-9_-]+)$/)?.[1],offline=false;
const theme=localStorage.getItem('wan-theme')||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');
document.documentElement.dataset.theme=theme;
const isPublic=()=>site?.role==='public',owner=()=>site?.role==='owner';
function notify(t) {clearTimeout(noticeTimer);$('#notice').textContent=t;noticeTimer=setTimeout(()=>$('#notice').textContent='',4200);}
function modal(title,html) {
  dialog.innerHTML=`<div class="dialoghead split"><h2 id="dtitle">${esc(title)}</h2>${tool('close','close','关闭')}</div><div class="dialogbody stack">${html}<div class="error" role="alert"></div></div>`;
  dialog.setAttribute('aria-labelledby','dtitle');if(!dialog.open) dialog.showModal();
}
function fail(e) {
  const msg=errors[e.message]||(navigator.onLine?'操作未完成，请检查输入或稍后重试。':errors.offline);
  if (dialog.open && $('dialog .error')) $('dialog .error').textContent=msg;else notify(msg);
}
async function api(path,body) {
  const init={method:body?'POST':'GET',cache:'no-store',credentials:'same-origin',
    headers:body?{'Content-Type':'application/json','X-CSRF':me?.csrf||''}:path.endsWith('/views')?{'X-CSRF':me?.csrf||''}:{},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(20000)};
  let resp=await fetch(path,init),result=await resp.json();
  // Only a rejected EO registration-channel read can be repeated. Keep the original deadline.
  if(init.method==='GET' && (path==='/api/me'||path.startsWith('/api/me?')) && !resp.redirected &&
     resp.status===503 && resp.headers.get('X-Wan-Retry')==='me-route' && result?.error==='edge_me_unavailable'){
    await new Promise(resolve=>setTimeout(resolve,180+Math.floor(Math.random()*120)));
    resp=await fetch(path,init);
    result=await resp.json();
  }
  if(!resp.ok){
    if(result.error==='session_changed'){location.reload();throw Error(result.error);}
    if(!shared && (result.error==='session_unavailable'||(resp.status===401&&me?.sub))){
      clearInterval(liveTimer);++seq;dialog.close();dialog.replaceChildren();
      me={csrf:result.csrf||me?.csrf,sites:[],sub:'',registered:true};site=report=filter=null;viewItems=[];
      shell.innerHTML=`<main class="loading">${brand}${result.error==='session_unavailable'?blank(errors.session_unavailable,'retry','重试')+(me.csrf?btn('logout','退出登录','exit','quiet'):''):blank('请重新登录通行证。','login','通行证登录')}</main>`;
    }
    throw Error(result.error);
  }
  return result;
}
// Use a native modal so a hosted frame stays keyboard-accessible above the settings dialog.
function challengeToken(overlay,session) {
  const url=new URL(session.url),args=new URLSearchParams(url.hash.slice(1));
  if(url.origin!=='https://iprc.wawacm.com'||url.pathname!=='/verify'||url.search||url.username||url.password||
    args.get('id')!==session.session_id||!args.get('ticket')||!/^[a-f0-9]{64}$/.test(session.frame_key))throw Error('risk');
  const ttl=Math.min(300000,session.expires_at*1000-Date.now());
  if(!Number.isFinite(ttl)||ttl<=0)throw Error('risk');
  args.set('embed',location.origin);args.set('channel','1');args.set('scan','parent');
  url.hash=args.toString();
  return new Promise((resolve,reject)=>{
    const frame=document.createElement('iframe'),close=document.createElement('button');
    frame.title='人机验证';frame.referrerPolicy='no-referrer';
    close.type='button';close.className='btn';close.textContent='取消验证';
    const cancel=()=>finish(null,'risk_cancel');
    const timer=setTimeout(()=>finish(null,'risk_timeout'),ttl);
    function finish(token,error) {
      clearTimeout(timer);removeEventListener('message',message);removeEventListener('pagehide',cancel);
      overlay.removeEventListener('cancel',cancel);
      frame.remove();close.remove();overlay.classList.remove('frame-ready');
      if (error)reject(Error(error));else resolve(token);
    }
    function message(e) {
      const m=e.data;
      if(e.origin!==url.origin||e.source!==frame.contentWindow||m?.session_id!==session.session_id)return;
      switch(m.type) {
        case 'iprc-bind':
          frame.contentWindow.postMessage({type:'iprc-frame-key',session_id:session.session_id,key:session.frame_key},url.origin);break;
        case 'iprc-ready':overlay.classList.add('frame-ready');close.focus({preventScroll:true});break;
        case 'iprc-cancel':cancel();break;
        case 'iprc-unavailable':finish(null,'risk_unavailable');break;
        case 'rc-verification':
          if(typeof m.token==='string' && /^rvr_[a-f0-9]{64}$/.test(m.token))finish(m.token);
          else finish(null,'risk');
      }
    }
    addEventListener('message',message);addEventListener('pagehide',cancel);
    overlay.addEventListener('cancel',cancel);close.onclick=cancel;
    overlay.append(frame,close);frame.src=url.href;
  });
}
async function verifiedChange(path,body) {
  const overlay=document.createElement('dialog');
  overlay.className='aura-overlay active';overlay.setAttribute('aria-label','安全验证');
  overlay.innerHTML='<section><div class="scan-circle" aria-hidden="true"><svg viewBox="0 0 32 32"><path d="m7 16 6 6 12-13"/></svg></div><strong role="status">正在验证</strong><small>娃娃团队_云域安全</small></section>';
  overlay.oncancel=e=>e.preventDefault();
  document.body.append(overlay);overlay.showModal();
  try {
    let result=await api(path,body);
    if(result.challenge){
      const proof=await challengeToken(overlay,result.challenge);
      result=await api(path,{...body,proof});
      if(result.challenge)throw Error('risk');
    }
    overlay.classList.add('passed');overlay.querySelector('strong').textContent='验证通过';
    await new Promise(resolve=>setTimeout(resolve,380));
    return result;
  }finally{overlay.close();overlay.remove();}
}
function endpoint(action){return '/api/sites/'+site.id+'/'+action;}
function params(extra={}){return new URLSearchParams({from,to,grain,...comparison,...(filter||{}),...extra}).toString();}
function url(extra={}){
  const period=rollingDays?{last:rollingDays}:{from,to};
  const query=new URLSearchParams({...period,grain,...comparison,...(filter||{}),...extra});
  if(isPublic())query.set('site',site.id);
  else if(page==='overview'&&!extra.only)query.set('panel','overview');
  return (isPublic()?'/api/public':endpoint('report'))+'?'+query;
}
function available(){return Object.keys(navigation).filter(k=>isPublic()?['overview','pages','traffic','device'].includes(k):owner()||!['settings','setup'].includes(k));}
const brandLogo=document.querySelector('meta[name="wan-tracker"]')?.content.replace(/track[.]js$/,'mark.svg')||'/mark.svg';
const brand=`<div class="brand"><img crossorigin="anonymous" src="${esc(brandLogo)}" width="32" height="32" alt=""><span>简析</span></div>`;
function navItems(){
  const switchTheme=document.documentElement.dataset.theme==='dark';
  const nav=available().map(k=>btn('page:'+k,`<span>${nameMap[k]}</span>`,navigation[k],'nav',`aria-label="${nameMap[k]}" title="${nameMap[k]}" ${page===k?'aria-current="page"':''}`)).join('');
  const item=(a,t,i)=>btn(a,`<span>${t}</span>`,i,'nav',`aria-label="${t}" title="${t}"`);
  return `<nav aria-label="网站统计">${nav}${me?.sub&&!isPublic()?item('assistant','AI 助手','assistant'):''}</nav><div class="bottom">${item('info','统计口径','help')}${item('theme',switchTheme?'浅色模式':'深色模式',switchTheme?'sun':'moon')}${me?.sub?item('logout','退出登录','exit'):item('login',me?.registered?'通行证登录':'接入状态','lock')}</div>`;
}
function layout() {
  const siteBtn=btn('sites',`<span class="info"><strong>${esc(site.name)}</strong><small>${isPublic()?'公开报表':owner()?'所有者':'只读'} · ${esc(site.tz.split('/').pop())}</small></span>${icon('switch')}`,'globe','site','aria-label="切换站点"');
  shell.innerHTML=`<aside class="side">${brand}${siteBtn}${navItems()}</aside><div class="mobile">${brand}${siteBtn}${tool('menu','menu','导航菜单')}</div><div class="content"><main id="main" tabindex="-1"></main></div>`;
}
function header(){
  const range=!['health','setup','settings','reports'].includes(page);
  const label=rollingDays===1?'今天':rollingDays?'最近 '+rollingDays+' 天':from===to?short(from):short(from)+' – '+short(to);
  return `<header class="head"><div class="title"><h1>${nameMap[page]}</h1>${range?`<span class="live" title="最近 5 分钟内有事件的会话"><b id="live">${report?.live??'–'}</b> 近 5 分钟在线</span>`:''}</div>
  <div class="toolbar">${range?btn('dates',esc(label)+icon('down'),'date')+(!isPublic()?btn('filters','筛选','filter')+tool('views','bookmark','常用筛选')+tool('export','download','导出报表'):'')+tool('refresh','refresh','刷新数据'):''}${page==='settings'?btn('create','新建站点','add','btn primary'):''}</div></header>${filter&&range?btn('remove',esc(dims[filter.dim]+' · '+filter.value)+icon('close'),'','pill'):''}`;
}
// Export the very same bounded, private comparison displayed in this dialog.
let changesData=null,changeRequest=0;
const deltaNumber=n=>Number(n).toLocaleString(locale,{maximumFractionDigits:2});
const changeUnit=k=>k==='avg'?' 秒':k==='bounceRate'?' 个百分点':'';
const signedChange=(n,k)=>(n>0?'+':'')+deltaNumber(n)+changeUnit(k);
function changesRender(group='ref',limit=8){
  const d=changesData,k=d.metric;
  const desc={retention:'两期都需要完整明细。请缩短日期范围，每期最多 31 天。',pending:'当前数据正在汇总，请稍后刷新。',history:'上期或本期的明细不完整，无法可靠比较。',volume:'两期合计超过 25 万条记录，请缩短日期范围。',empty:'两个周期都没有符合条件的会话。',denominator:'其中一期没有会话，无法比较平均值或比例。'};
  const period=`<small>${esc(d.from)} 至 ${esc(d.to)}<br>对比 ${esc(d.previousFrom)} 至 ${esc(d.previousTo)} · ${esc(d.tz)}</small>`;
  const clear=d.filter.length?btn('changeClear','清除筛选 · '+esc(dims[d.filter[0]])+' '+esc(d.filter[1]),'close','pill'):'';
  if(!d.available){
    modal('变化原因',`<div class="change-box stack">${period}${clear}<p role="status">${desc[d.reason]||'数据不足'}</p><div class="row">${btn('dates','更换日期','date')}${btn('changes','重新计算','refresh','quiet')}</div></div>`);return;
  }
  const info=d.changePct===null?'上期为零，不计算增幅':d.changePct===0?'持平':(d.changePct>0?'增长 ':'下降 ')+deltaNumber(Math.abs(d.changePct))+'%';
  const amount=v=>deltaNumber(v)+(k==='avg'?' 秒':k==='bounceRate'?'%':'');
  const tip=k==='pv'?'浏览计入实际页面和会话首次来源。':k==='visitors'?'访客日计入当日首次有效事件的来源与页面。':'会话计入首次来源和入口页面。';
  const ratio=['avg','bounceRate'].includes(k)?'各组按当期总会话数折算贡献。':'';
  const rows=d.groups[group],peak=Math.max(1,...rows.map(r=>Math.abs(r.delta)));
  const items=rows.slice(0,limit).map((r,i)=>{
    const label=r.label===''?'无页面':r.label==='(other)'?'其余来源':Object.hasOwn(translations,r.label)?translations[r.label]:r.label;
    return `<button class="change-item" type="button" data-act="changePick:${group}:${i}" ${r.drillable?'':'disabled'}><span>${esc(label)}<small>${esc(amount(r.previous))} → ${esc(amount(r.current))}</small></span><span class="bartrack"><i class="${r.delta<0?'loss':'gain'}" style="width:${Math.abs(r.delta)*50/peak}%"></i></span><b class="${r.delta<0?'down':r.delta>0?'up':''}">${esc(signedChange(r.delta,k))}</b></button>`;
  }).join('');
  modal('变化原因',`<div class="change-box stack">${clear}<div class="change-total">${period}<h3>${metrics[k]} <strong>${esc(signedChange(d.delta,k))}</strong></h3><div>${esc(amount(d.previous))} → ${esc(amount(d.current))} · ${esc(info)}</div></div>
    <div class="split"><div class="tabs">${['ref','path'].map((g,i)=>btn('changeTab:'+g,i?'页面':'来源','',group===g?'on':'',`aria-pressed="${g===group}"`)).join('')}</div>${btn('changeExport','导出 CSV','download','quiet')}</div>
    <div class="change-list">${items||'<p class="muted">暂无分组记录</p>'}${rows.length>limit?btn('changeMore:'+group+':'+(limit+12),'显示更多','down','quiet'):''}</div>
    <small>${tip}${ratio}点选条目可${d.filter.length?'替换当前筛选，':''}查看匹配的完整会话。${d.partialToday?'今天仍在采集。':''}</small></div>`);
}
async function changesOpen(){
  if(isPublic()||!site||!me?.sub||!report)return;
  const n=++changeRequest;
  changesData=null;
  modal('变化原因','<p id="changes-wait" role="status">正在比较两个周期…</p>');
  try{
    const d=await api(endpoint('changes')+'?'+params({metric}));
    if(n!==changeRequest||!dialog.open||!$('#changes-wait'))return;
    changesData=d;changesRender();
  }catch(e){if(n===changeRequest&&$('#changes-wait')){modal('变化原因',btn('changes','重试','refresh'));fail(e);}}
}
function changesExport(){
  const d=changesData;if(!d?.available)return;
  const rows=[['指标','时区','上期开始','上期结束','本期开始','本期结束','筛选维度','筛选值','分组','名称','上期贡献','本期贡献','增减','单位','本期含今天']];
  const unit=changeUnit(d.metric).trim()||({visitors:'访客日',sessions:'会话',active:'会话'})[d.metric]||'次';
  const prefix=[metrics[d.metric],d.tz,d.previousFrom,d.previousTo,d.from,d.to,d.filter[0]||'',d.filter[1]||''];
  rows.push([...prefix,'total','合计',d.previous,d.current,d.delta,unit,d.partialToday?'是':'否']);
  for(const [g,list] of Object.entries(d.groups)){
    for(const r of list)rows.push([...prefix,g,r.label||'无页面',r.previous,r.current,r.delta,unit,d.partialToday?'是':'否']);
  }
  const quote=x=>typeof x==='number'?String(x):'"'+(/^\s*[=+@\-]/.test(x)?"'":'')+String(x).replaceAll('"','""')+'"';
  const file=new Blob(['\ufeff'+rows.map(r=>r.map(quote).join(',')).join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'});
  const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download=`${site.id}-${d.metric}-${d.from}-${d.to}.csv`;
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
dialog.addEventListener('close',()=>{if(!dialog.open){++changeRequest;changesData=null;}});


function footer() {
  return `<div class="endnote"><span>${esc(site.tz)}</span><span>·</span><span>原始记录 ${site.opts.ttl} 天</span><span>·</span><span>估算访客按日累计</span><span>·</span><a href="https://ip.wawacm.com" target="_blank" rel="noreferrer">IPRC</a><a href="https://ipdata.co" target="_blank" rel="noreferrer">ipdata.co</a><a href="https://db-ip.com" target="_blank" rel="noreferrer">IP Geolocation by DB-IP</a></div>`;
}
function diff(k) {
  const a=report.total[k],b=report.previous[k];
  if (!report.comparisonAvailable || a===null || b===null || (['avg','bounceRate'].includes(k)&&(!report.previous.sessions||!report.total.sessions)))return '<span class="diff">暂无对照</span>';
  if(!b)return '<span class="diff">'+(a?'上期为零':'持平')+'</span>';
  const n=(a-b)/b*100;
  return `<span class="diff ${n===0?'':(k==='bounceRate'?n<0:n>0)?'up':'down'}">${n>0?'↗ ':n<0?'↘ ':''}${number(Math.abs(n))}%</span>`;
}
const spanDates=(a,b)=>a===b?a:a+' – '+b;
function compareSummary(){
  const r=report;
  if(!r.comparisonAvailable)return '<small>对照期数据不足</small>';
  const valid=!['avg','bounceRate'].includes(metric)||(r.total.sessions&&r.previous.sessions);
  const change=valid?signedChange(r.total[metric]-r.previous[metric],metric):'暂无对照';
  return `<div class="period-summary"><span>${esc(spanDates(r.comparisonFrom,r.comparisonTo||shift(r.from,-1)))}</span><strong>${esc(change)}</strong></div>`;
}
function hero(){
  const cards=['pv','visitors','sessions','avg','bounceRate','active'];
  return `<section class="panel hero"><div class="metrics">${cards.map(k=>btn('metric:'+k,`<span class="metriclabel">${metrics[k]}</span><div class="value">${value(k,report.total[k])}</div>${diff(k)}`,'','metric'+(metric===k?' chosen':''),`aria-pressed="${metric===k}"`)).join('')}</div>
    <div class="split trendtop"><div class="legend"><span class="dotlabel">${metrics[metric]}</span>${report.comparisonAvailable?'<span class="dotlabel old">'+(comparison.compareFrom?'自选对照':'上一周期')+'</span>':''}</div>
    <div class="tabs">${['day','week','month'].map((k,i)=>btn('grain:'+k,['日','周','月'][i],'',grain===k?'on':'',`aria-pressed="${grain===k}"`)).join('')}</div></div>
    <div class="chart" id="chart"></div>${!isPublic()?'<div class="change-link">'+compareSummary()+btn('changes','变化原因','traffic','quiet')+'</div>':''}</section>`;
}
function chart() {
  const el=$('#chart');if(!el||!report)return;
  const w=el.clientWidth,h=el.clientHeight,rows=report.series,n=rows.length;if(!w||!n)return;
  if (!report.total.sessions&&!report.previous.sessions) {el.innerHTML='<div class="empty">所选日期内还没有访问记录</div>';return;}
  const compact=w<500, left=compact?35:51, width=w-left-12, top=12, height=h-top-32;
  const max=Math.max(1,...rows.flatMap(r=>[r.a[metric],report.comparisonAvailable?r.b[metric]:0]));
  const base=10**Math.floor(Math.log10(max/4)),step=[1,1.5,2,2.5,3,4,5,6,8,10].map(m=>m*base).find(s=>s*4>=max)||max/4;
  const cap=step*4,x=i=>left+width*(n<2?.5:i/(n-1)),y=v=>top+height*(1-v/cap);
  const path=key=>rows.map((r,i)=>(i?'L':'M')+x(i).toFixed(2)+' '+y(r[key][metric]).toFixed(2)).join(' ');
  const tick=v=>metric==='avg'?number(v)+'s':v>=10000?number(v/1000)+'k':number(v)+(metric==='bounceRate'?'%':'');
  let svg=`<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${metrics[metric]}趋势">`;
  for(let j=0;j<=4;j++)svg+=`<path class="tick" d="M${left} ${y(j*step)}h${width}"/><text x="${left-9}" y="${y(j*step)+4}" text-anchor="end">${tick(j*step)}</text>`;
  const spacing=Math.ceil(n/(compact?4:9));
  rows.forEach((r,i)=>{
    if(i===n-1 || (i%spacing===0 && (n-1-i>=spacing*.65))) svg+=`<text x="${x(i)}" y="${h-6}" text-anchor="${i===n-1&&n>1?'end':i===0&&n>1?'start':'middle'}">${grain==='day'?short(r.start):r.label.slice(5)}</text>`;
  });
  svg+=`<path class="area" d="${path('a')} L${x(n-1)} ${y(0)} L${x(0)} ${y(0)}Z"/>`;
  if(report.comparisonAvailable) svg+=`<path class="past" d="${path('b')}"/>`;
  svg+=`<path class="line" d="${path('a')}"/>`;
  if(n===1&&report.comparisonAvailable)svg+=`<circle cx="${x(0)}" cy="${y(rows[0].b[metric])}" r="5.8" fill="none" stroke="var(--minor)" stroke-width="2"/>`;
  if(n<16)rows.forEach((r,i)=>svg+=`<circle cx="${x(i)}" cy="${y(r.a[metric])}" r="3.6" fill="var(--paper)" stroke="var(--blue)" stroke-width="2.1"/>`);
  svg+='</svg><div id="tip" class="tip" hidden></div>';
  const half=width/Math.max(1,n-1)/2;
  rows.forEach((r,i)=>{
    const l=Math.max(0,x(i)-half),rr=Math.min(w,x(i)+half);
    svg+=btn('point:'+i,'','','hot',`style="left:${l}px;width:${rr-l}px" aria-label="${r.start} ${value(metric,r.a[metric])}${report.comparisonAvailable?'，对照 '+(r.previousStart||'')+' '+value(metric,r.b[metric]):''}，查看这段时间"`);
  });
  el.innerHTML=svg;
  el.querySelectorAll('.hot').forEach((b,i)=>{
    const show=()=>{const r=rows[i],tip=$('#tip');tip.innerHTML=`${spanDates(r.start,r.end)}<br><b>${value(metric,r.a[metric])}</b>${report.comparisonAvailable?'<br>'+(r.previousStart?spanDates(r.previousStart,r.previousEnd):'上期')+'<br>'+value(metric,r.b[metric]):''}`;tip.hidden=false;
      tip.style.left=Math.max(0,Math.min(w-tip.offsetWidth,x(i)+8))+'px';tip.style.top=Math.max(0,y(r.a[metric])-tip.offsetHeight-7)+'px';};
    b.onfocus=b.onmouseenter=show;b.onblur=b.onmouseleave=()=>{$('#tip').hidden=true;};
  });
}
function pretty(k,v){
  if(k==='country'&&v!=='ZZ'&&/^[A-Z]{2}$/.test(v))try{return new Intl.DisplayNames([locale],{type:'region'}).of(v);}catch{}
  return Object.hasOwn(translations,v)?translations[v]:v;
}
const filters=['path','ref','source','medium','campaign','device','browser','os','screen','country','event','trust'];
function rank(k,count=10,all=report.tables){
  const rows=all[k]||[],max=Math.max(1,rows[0]?.[1]||0);
  return rows.slice(0,count).map(([v,n])=>{
    const content=`<span class="fill" style="width:${Math.max(1,97*n/max)}%"></span><span class="ranktext">${k==='path'?icon('pages'):k==='ref'?icon('globe'):''}<span class="label">${esc(pretty(k,v))}</span></span><strong>${number(n)}</strong>`;
    return !isPublic()&&filters.includes(k)&&v!=='(other)'?btn('drill:'+k,content,'','rank',`data-val="${esc(v)}"`):`<div class="rank">${content}</div>`;
  }).join('')||'<div class="empty">暂无数据</div>';
}
function table(k,count=10){
  const unit=({path:'浏览次数',event:'事件次数',property:'出现次数',route:'转移次数',goalCampaign:'转化会话'})[k]||'会话数';
  return `<section class="panel"><div class="split panelhead"><h2>${dims[k]}</h2>${report.tables[k]?.length>count||report.more[k]?btn('more:'+k,'查看全部'+icon('arrow'),'','quiet'):''}</div><div class="split caption"><span>${({path:'路径',ref:'域名',country:'地区',device:'设备'})[k]||'名称'}</span><span>${unit}</span></div>${rank(k,count)}</section>`;
}
function grid(keys,count=10){return '<div class="grid">'+keys.map(k=>table(k,count)).join('')+'</div>';}
function facts(items){return '<div class="facts">'+items.map(([k,v])=>`<div><span class="muted">${esc(k)}</span><strong>${esc(v)}</strong></div>`).join('')+'</div>';}
function goals(){
  const t=report.total,counts=t.steps;
  return `<div class="stack"><section class="panel stack">${facts([['目标 · '+site.opts.goal,t.unknown?'—':number(t.goals)],['转化率',value('conversion',t.conversion)],['自定义事件',number(t.events)],['活跃会话',number(t.active)]])}<h2>转化漏斗</h2>${t.unknown?'<p class="muted">部分日期正在重算或明细已过期，暂不显示整段转化数据。</p>':site.opts.funnel.map((name,i)=>`<div class="rank"><span class="fill" style="width:${(counts[i]||0)/Math.max(1,counts[0]||0)*100}%"></span><span>${esc(name)}</span><span class="row"><b>${number(counts[i])}</b><span class="ratio">${number((counts[i]||0)/Math.max(1,counts[0]||0)*100)}%</span></span></div>`).join('')}</section>${grid(['event','property','campaign','goalCampaign'])}<section class="panel"><h2>次日与 7 日留存</h2>${!site.opts.retention?'<p class="section-note">默认关闭。仅接受明确同意的签名事件，按月更换标识。</p>':`<p class="section-note">按所选日期内的首次授权访问分组。次日和第 7 日须完整结束，跨月留空。</p>${(extras.cohorts||[]).map(c=>`<div class="split listrow">${c.cohort} · ${number(c.n)} 个标识<span>${[1,7].map(n=>c['d'+n]===null?'—':number(100*c['d'+n]/c.n)+'%').join(' / ')}</span></div>`).join('')||'<div class="empty">还没有授权样本</div>'}`}</section></div>`;
}
function health(){
  const {counts:c,queue:q,quota,audit}=extras;
  const names={origin:'来源域名不符',signature:'签名错误',bot:'机器人',excluded:'隐私与排除规则',rate:'超出速率',risk:'风控拒绝',replay:'重放',invalid:'格式错误',clock:'时间无效',path:'屏蔽路径',quota:'超出配额',disk:'磁盘保护',backpressure:'积压保护'};
  const drops=Object.entries(c).filter(([k])=>!['accepted','duplicate'].includes(k));
  return `<div class="stack"><section class="panel stack"><h2>今日采集</h2>${facts([['已接收',number(c.accepted)],['已去重',number(c.duplicate)],['已丢弃',number(drops.reduce((n,[,v])=>n+v,0))],['每日额度',number(quota)]])}</section><section class="panel stack"><h2>汇总队列</h2>${facts([['待处理日期',q.pending],['最早任务等待',q.delay+' 秒'],['缓存',q.cache?'在线':'降级'],['待重试节点',q.retry]])}</section>
  <div class="grid"><section class="panel"><h2>异常来源与丢弃原因</h2>${drops.map(([k,v])=>`<div class="split listrow"><span>${esc(names[k]||k)}</span>${number(v)}</div>`).join('')||'<div class="empty">今天没有丢弃记录</div>'}${(extras.anomalies||[]).map(x=>`<div class="split listrow"><span>来源 ${esc(x.source)}</span><span>${number(x.hits)} 条</span></div>`).join('')}</section><section class="panel"><h2>最近操作</h2>${audit.map(r=>`<div class="split listrow"><span>${esc(r.action)} · ${esc(r.outcome)}</span><small>${new Date(r.at*1000).toLocaleString(locale)}</small></div>`).join('')}</section></div></div>`;
}
const field=(name,title,v='',type='text',attrs='')=>`<label>${title}<input type="${type}" name="${name}" value="${esc(v)}" ${attrs}></label>`;
const choice=(name,title,opts,v)=>`<label>${title}<select name="${name}">${Object.entries(opts).map(([k,t])=>`<option value="${esc(k)}" ${v===k?'selected':''}>${esc(t)}</option>`).join('')}</select></label>`;
const check=(k,title,on)=>`<label class="check"><input type="checkbox" name="${k}" ${on?'checked':''}>${title}</label>`;
function settings(create=false){
  const s=create?{name:'',id:'',tz:Intl.DateTimeFormat().resolvedOptions().timeZone,opts:me.defaults}:site,o=s.opts;
  return `<form id="${create?'create':'update'}">
  ${field('name','站点名称',s.name,'text','required maxlength="64"')}
  <div class="fields">${field('id','站点 ID',s.id,'text',create?'required pattern="[a-z0-9][a-z0-9_\\-]{2,47}" placeholder="my-site"':'readonly')}${field('tz','IANA 时区',s.tz,'text','required placeholder="Asia/Shanghai"')}</div>
  ${field('domains','允许的域名，多个用逗号隔开',o.domains.join(', '),'text','required placeholder="example.com, www.example.com"')}
  ${choice('report','默认报表',Object.fromEntries(['overview','traffic','goals','health'].map(k=>[k,nameMap[k]])),o.report)}
  ${create?'':`<details open><summary>事件与转化</summary><div class="stack">${field('events','自定义事件',o.events.join(', '))}${field('goal','转化目标',o.goal)}${field('funnel','漏斗步骤，按顺序填写',o.funnel.join(', '))}<label>属性与可选值<textarea name="props">${esc(JSON.stringify(o.props))}</textarea></label>${field('utm','允许的 UTM 标签',o.utm.join(', '))}</div></details>
  <details><summary>采集范围与隐私</summary><div class="stack">
    ${field('routes','允许记录的静态路径',o.routes.join(', '))}${field('exclude','忽略的路径前缀',o.exclude.join(', '))}${field('internal','内部 IP 或网段',o.internal.join(', '))}
    ${check('excludeAdmins','忽略标记为管理员的访问',o.excludeAdmins)}${check('trustedOnly','仅接受签名服务端事件',o.trustedOnly)}
    ${check('consent','获得明确同意后再采集',o.consent)}${check('retention','启用经授权的月内留存',o.retention)}
    ${check('aiAllowed','允许 AI 查询本站汇总',o.aiAllowed)}${check('public','允许通过分享链接查看汇总',o.public)}
    ${o.public?`<a href="/share/${s.id}" target="_blank" rel="noreferrer">查看分享页</a>`:''}
  </div></details>
  <details><summary>保留期限、限额与定期报告</summary><div class="stack">
    <div class="fields">${field('ttl','明细保留天数',o.ttl,'number','min="1" max="90" required')}${field('summaryDays','汇总保留天数',o.summaryDays,'number','min="1" max="730" required')}</div>
    <div class="fields">${field('quota','每日事件上限',o.quota,'number','min="1" max="1000000" required')}${field('burst','每来源每分钟上限',o.burst,'number','min="10" max="10000" required')}</div>
    ${choice('schedule','报告保存在站内',{off:'关闭',daily:'每天',weekly:'每周',monthly:'每月'},o.schedule)}
  </div></details>`}
  <div class="row"><button class="btn primary" type="submit">${create?'创建站点':'保存设置'}</button></div></form>`;
}
function setup(){
  const o=site.opts,id=site.id,base=location.origin;
  const publicWeb=location.origin==='https://analytics.wawacm.com';
  const tracker=publicWeb?document.querySelector('meta[name="wan-tracker"]')?.content:null;
  const sdk=`<script async crossorigin="anonymous" referrerpolicy="no-referrer" src="${tracker||base+'/track.js'}"${tracker?' integrity="'+document.querySelector('meta[name="wan-sri"]' ).content+'"':''} data-site="${id}"
 data-events="${o.events}" data-routes="${o.routes}" data-utm="${o.utm}"
 data-props="${Object.entries(o.props).map(([k,v])=>[k,...v].join(':')).join(',')}"
 data-exclude="${o.exclude}" data-spa="true"${o.consent?' data-consent="required"':''}></script>`;
  const event=`const stats = window.WanStats?.['${id}'];
${o.consent?'// 仅在同意后调用\nstats?.consent(true);\n':''}stats?.page(); // 仅路径改变时计入，自动合并重复路由
stats?.event('${o.goal}', { plan: 'pro' });`;
  const port=publicWeb?443:location.port==='19445'?19445:19443;
  const php=`<?php
${o.consent?"if (($hasConsent ?? false) !== true) return ['status'=>'skipped'];\n":''}$key = getenv('WAN_INGEST_KEY');
${publicWeb?"if (!$key) throw new RuntimeException('请配置上报密钥');":"$ca = getenv('WAN_CA_FILE');\nif (!$key || !$ca) throw new RuntimeException('请配置上报密钥和 CA');"}
// 首次创建后保存这三个值，重送时沿用
$eventId ??= bin2hex(random_bytes(16));
$sessionId ??= bin2hex(random_bytes(16));
$eventTime ??= time();
$ts = time();
$nonce = bin2hex(random_bytes(16));
$payload = json_encode(['site'=>'${id}',${o.consent?"'consent'=>true,":''}
 'events'=>[['id'=>$eventId, 'at'=>$eventTime,
 'session'=>$sessionId, 'kind'=>'${o.goal}', 'path'=>'/']]], JSON_THROW_ON_ERROR);
$sig = hash_hmac('sha256', "v1\\n".$ts."\\n".$nonce."\\n".$payload, $key);
$ch = curl_init('https://analytics.wawacm.com:${port}/collect');
curl_setopt_array($ch, [CURLOPT_POSTFIELDS=>$payload,
 CURLOPT_RETURNTRANSFER=>true, CURLOPT_TIMEOUT=>5,
 ${publicWeb?'':"CURLOPT_RESOLVE=>['analytics.wawacm.com:"+port+":127.0.0.1'],"}
 CURLOPT_PROXY=>'', CURLOPT_FOLLOWLOCATION=>false,
 CURLOPT_SSL_VERIFYPEER=>true, CURLOPT_SSL_VERIFYHOST=>2,${publicWeb?'':' CURLOPT_CAINFO=>$ca,'}
 CURLOPT_HTTPHEADER=>['Content-Type: application/json',
  'X-Analytics-Time: '.$ts, 'X-Analytics-Nonce: '.$nonce,
  'X-Analytics-Signature: '.$sig]]);
$result = curl_exec($ch);
$status = curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
if ($result === false) throw new RuntimeException('未收到确认');
if ($status === 204) return ['status'=>'excluded', 'dropped'=>1];
if ($status !== 200) throw new RuntimeException('上报未确认', $status);
return json_decode($result, true, 8, JSON_THROW_ON_ERROR);`;
  const samples=o.trustedOnly?[['PHP 签名上报',php]]:[['异步采集脚本',sdk],['手动事件与 SPA 路由',event],['PHP 签名上报',php]];
  const hint=o.trustedOnly?'本站只接受签名事件，请从服务端接入。':'匿名事件适合观察趋势，重要转化请用签名上报。管理员页面请省略脚本或标记 data-admin="true"。修改白名单后应更新嵌入代码。';
  return `<div class="stack">${samples.map(([title,code],i)=>`<section class="panel"><div class="split"><h2>${title}</h2>${btn('copy:code'+i,'复制','copy','quiet')}</div>
    ${!i&&!o.trustedOnly?choice('router','路由方式',{path:'路径 · /docs',hash:'哈希 · #/docs',manual:'手动调用 page()'},'path'):''}
    <pre id="code${i}">${esc(code)}</pre></section>`).join('')}<p class="muted">${hint} ${publicWeb?'PHP 示例通过 HTTPS 直连正式采集入口。':'PHP 示例使用本机 '+port+' 隧道，WAN_CA_FILE 指向私有 CA 公钥证书。'}隐私排除后无需重送。${o.consent?'请从业务系统传入明确同意结果 $hasConsent。':''}</p></div>`;

}
function section(){
  switch(page){
    case 'overview':return hero()+grid(['path','ref','device','country'],5);
    case 'traffic':return grid(isPublic()?['ref','source','medium','campaign']:['ref','source','medium','campaign','trust','goalCampaign']);
    case 'pages':return grid(['path','entry','exit','route']);
    case 'device':return grid(['device','browser','os','country','screen']);
    case 'goals':return goals();
    case 'setup':return setup();
    case 'health':return health();
    case 'reports':return `<section class="panel"><div class="split panelhead"><h2>站内报告</h2><span class="muted">${({off:'未开启',daily:'每日',weekly:'每周',monthly:'每月'})[site.opts.schedule]}</span></div>${extras.items.map(x=>`<div class="split listrow"><span>${esc(x.period)}</span>${x.pending?'<span class="muted">重新汇总中</span>':`<a href="${endpoint('scheduled')}?period=${encodeURIComponent(x.period)}" download>下载 JSON</a>`}</div>`).join('')||'<p class="empty">尚未生成定期报告</p>'}</section>`;
    case 'settings':return `<div class="grid"><section class="panel">${settings()}</section><div class="stack"><section class="panel stack"><h2>只读成员</h2><form id="members">${field('members','AppSec 用户编号，用逗号隔开',extras.members.join(', '))}<button class="btn" type="submit">保存成员</button></form></section>
    <section class="panel stack"><h2>访问密钥</h2><p class="muted">轮换后旧密钥立即失效。新密钥只显示一次。</p>${btn('rotate:api','轮换报表密钥','refresh')}${btn('rotate:ingest','轮换上报密钥','refresh')}</section>
    <section class="panel stack"><h2>删除数据</h2><div class="row">${btn('purge','清空数据','','btn danger')}${btn('delete','删除站点','','btn danger')}</div></section></div></div>`;
  }
}
function unpackPlot(data){
  if(!data.plotKeys)return data;
  const expand=values=>Object.fromEntries(data.plotKeys.map((k,i)=>[k,values[i]]));
  data.series=data.series.map(([label,start,end,previousStart,previousEnd,a,b])=>
    ({label,start,end,previousStart,previousEnd,a:expand(a),b:expand(b)}));
  delete data.plotKeys;return data;
}
function draw(){const main=$('#main');if (!main)return;main.innerHTML=header()+section()+footer();chart();}
function blank(msg,action='refresh',text='重试'){
  return `<div class="panel empty"><p>${esc(msg)}</p>${btn(action,text,'','btn')}</div>`;
}
// No report cache. Only an identical action on this live, already visible report may be a no-op.
let displayed=null,reading=null,polling=false;
function readKey(){
  return me?.sub && !shared && !isPublic() && ['overview','pages','traffic','device','goals'].includes(page)
    ? [page,site.id,site.rev,site.role,url()].join('|') : '';
}
function markDisplayed(){
  const key=readKey();
  displayed=key&&report?{key,at:performance.now(),day:report.today,seq}:null;
}
async function load(rebuild=true,selection=false){
  const key=readKey();
  if(key&&selection&&me.expires*1000>Date.now()&&navigator.onLine){
    if(reading?.key===key&&reading.seq===seq)return reading.done;
    if(!reading&&displayed?.key===key&&displayed.seq===seq&&report&&$('#live')&&
       performance.now()-displayed.at<10000&&displayed.day===dateOf(site.tz))return;
  }
  displayed=null;
  const task={key,seq:seq+1};reading=task;
  try{task.done=readReport(rebuild);await task.done;}
  finally{if(reading===task)reading=null;}
}
async function readReport(rebuild) {
  const request=++seq;if(rebuild)layout();
  if(!$('#main'))return;
  if(rebuild)$('#main').innerHTML=`<div class="loading" aria-busy="true">正在读取报表…</div>`;
  try{
    let path=({health:'health',settings:'members',reports:'scheduled'})[page];
    const info=page==='setup'?{}:await api(path?endpoint(path):url());
    if(request!==seq)return;
    if(path)extras=info;
    else if(page!=='setup'){
      report=isPublic()?info.report:unpackPlot(info);
      if(isPublic())site=info.site;
      from=report.from;to=report.to;
      if(page==='goals'&&site.opts.retention){
        const result=await api(endpoint('retention')+'?'+params());
        if(request!==seq)return;
        extras=result;
      }
    }
    if(request!==seq)return;
    draw();markDisplayed();
  }catch(e){
    if(request!==seq)return;
    const main=$('#main');if(!main)return;
    main.innerHTML=header()+blank(errors[e.message]||'报表暂时不可用。',filter?'remove':'refresh',filter?'清除筛选':'重新加载');
  }
}
async function selectSite(s,initial){
  displayed=reading=null;viewItems=[];site=s;report=null;extras={};filter=null;metric='pv';grain='day';
  page=s.opts?.report||'overview';recent(Math.min(7,s.opts?.summaryDays||7));
  if(!isPublic())localStorage.setItem('wan-current',s.id);
  if(initial?.site===s.id && initial.report && ['overview','traffic'].includes(page)){
    ++seq;report=unpackPlot(initial.report);from=report.from;to=report.to;layout();draw();markDisplayed();
  }else await load();
  clearInterval(liveTimer);liveTimer=setInterval(poll,10000);
}
function loginStatus(){
  if(me.registered)location.assign('/auth/login');
  else {
    const a=me.access||{};
    const state=[
      ['登录回调地址',a.callback?'已匹配':'需要专用入口'],
      ['SSH 来源',a.sshPeer?'已识别':'未确认'],
      ['AppSec 凭据',a.passportConfigured?'已配置':'待登记'],
      ['IPRC 凭据',a.riskConfigured?'已配置':'待登记']
    ];
    modal('接入状态',`<p>${a.passportConfigured?'请通过专用入口登录。':'当前可查看模拟报表，管理功能等待通行证登记。'}</p>
      <div>${state.map(([label,status])=>`<div class="split listrow"><span>${label}</span><b>${status}</b></div>`).join('')}</div>
      ${!a.callback?'<p class="muted">在已授权的 Mac 上双击“打开私有管理入口.command”，即可使用默认 HTTPS 地址。</p>':''}`);
  }
}
async function start(){
  ++seq;displayed=reading=null;clearInterval(liveTimer);
  try{
    const preferred=shared?'':localStorage.getItem('wan-current')||'';
    me=shared?{sub:'',sites:[],registered:true}:await api('/api/me?initial=1&panel=overview'+(/^[a-z0-9_-]{3,48}$/.test(preferred)?'&preferred='+encodeURIComponent(preferred):''));
    const authResult=new URLSearchParams(location.search).get('auth');
    const denied=authResult==='denied';
    if(authResult==='unavailable'){notify('登录服务暂不可用，请重新登录。');history.replaceState(null,'',location.pathname);}
    if(denied){notify(errors.denied);history.replaceState(null,'',location.pathname);}
    if(!shared && !me.sub && location.pathname==='/dashboard' && me.registered){
      shell.innerHTML=`<main class="loading">${brand}${blank(denied?'本次登录没有完成。':'登录后查看你的站点。','login','通行证登录')}<a href="/">返回首页</a></main>`;return;
    }
    if (shared||!me.sub) {
      // Only the explicitly published, immutable synthetic example can render without an API request.
      const sample=shared==='sample-seoul'?document.querySelector('#wan-sample'):null;
      const info=sample?JSON.parse(sample.content.textContent):await api('/api/public?site='+encodeURIComponent(shared||'sample-seoul')+(shared==='sample-seoul'?'&demo=1':'')).catch(()=>null);
      if(sample)info.report.today=dateOf(info.site.tz);
      if(!info){shell.innerHTML=`<main class="loading">${brand}${blank(shared?errors.site:'请使用统一通行证登录。','login',me.registered?'通行证登录':'查看接入状态')}</main>`;return;}
      comparison={};site=info.site;report=info.report;
      if(info.sample){rollingDays=0;from=report.from;to=report.to;}
      else recent(Math.min(7,site.opts.summaryDays),report.today);
      layout();draw();
    } else if(me.sites.length){
      const first=me.initial;delete me.initial;
      await selectSite(me.sites.find(s=>s.id===preferred)||me.sites[0],first);
    }
    else{shell.innerHTML=`<main class="loading">${brand}${blank('创建第一个站点，开始接收访问数据。','create','新建站点')}${btn('assistant','AI 助手','assistant')}${btn('logout','退出登录','exit','quiet')}</main>`;return;}
    clearInterval(liveTimer);liveTimer=setInterval(poll,10000);
  }catch(e){if(e.message==='session_unavailable')return;shell.innerHTML=`<main class="loading">${blank(errors[e.message]||'无法连接统计服务。','retry','重新连接')}</main>`;}
}
async function poll(){
  if(polling||reading||document.hidden||dialog.open||!site||!navigator.onLine)return;
  polling=true;
  try{await pollOnce();}finally{polling=false;}
}
async function pollOnce(){
  if(page==='reports' && extras.items?.some(x=>x.pending)){await load(false);return;}
  if(!report||!$('#live'))return;
  const before=seq;
  try{
    if(shared==='sample-seoul'&&!rollingDays&&report.to==='2026-12-26'&&report.from==='2026-12-20')return;
    const v=await api(isPublic()?url():endpoint('live'));if(before!==seq||dialog.open)return;
    const data=isPublic()?v.report:v;
    if(data.rev && data.rev!==site.rev){await start();return;}
    if(data.version!==report.version || (data.today && data.today!==report.today)) {
      if(isPublic()){report=data;site=v.site;from=data.from;to=data.to;draw();}else await load(false);
    }else if($('#live'))$('#live').textContent=data.live;
  }catch(e){
    if(before!==seq)return;
    if(['login','scope','site'].includes(e.message)){clearInterval(liveTimer);location.reload();}
    else if(['summary_range','raw_range'].includes(e.message))await load(false);
  }
}

let viewItems=[];
const viewSpec=()=>({...filter,...comparison,...(rollingDays?{last:rollingDays}:{from,to}),metric,grain});
const periodLabel=s=>s.last?(s.last===1?'今天':'最近 '+s.last+' 天'):s.from+' 至 '+s.to;
function viewForm(item=null){
  if(shared||isPublic()||!me?.sub)return;
  const q=item?item.spec:viewSpec(),today=report?.today||dateOf(site.tz);
  const max=Math.min(site.opts.ttl,31),min=shift(today,1-site.opts.ttl);
  const dateAttrs=`min="${min}" max="${today}" required`;
  const fixed=!q.last;
  modal(item?'编辑常用筛选':'新增常用筛选',`<form id="savedView" data-id="${item?.id||''}">
    ${field('title','筛选名称',item?.title||'','text','required maxlength="48" placeholder="例如，近 7 天的搜索流量" autocomplete="off"')}
    <div class="fields">${choice('dim','筛选维度',Object.fromEntries(filters.map(d=>[d,dims[d]])),q.dim||'ref')}
    ${field('value','精确匹配值',q.value||'','text','required maxlength="120" placeholder="例如 news.example"')}</div>
    <div class="fields">${choice('period','日期范围',{rolling:'相对日期',fixed:'固定日期'},fixed?'fixed':'rolling')}
    <div id="rollingField">${field('last','最近天数',q.last||Math.min(7,max),'number',`required min="1" max="${max}"`)}</div></div>
    <div class="fields" id="fixedFields">${field('from','开始日期',q.from||from,'date',dateAttrs)}${field('to','结束日期',q.to||to,'date',dateAttrs)}</div>
    <div class="fields">${choice('metric','概览指标',Object.fromEntries(Object.entries(metrics).slice(0,6)),q.metric)}${choice('grain','趋势粒度',{day:'按日',week:'按周',month:'按月'},q.grain)}</div>
    ${q.compareFrom?comparisonFields(q,min,today):''}<small id="viewPeriod"></small>
    <div class="split"><div>${item?btn('viewDelete:'+item.id,'删除','','quiet danger'):btn('views','取消','','quiet')}</div>
    <button class="btn primary" type="submit">${item?'更新并应用':'保存并应用'}</button></div></form>`);
  updateViewPeriod();$('#savedView [name=title]').focus();
}
function updateViewPeriod(){
  const form=$('#savedView');if(!form)return;
  const fixed=form.elements.period.value==='fixed';
  for(const [sel,visible] of [['#rollingField',!fixed],['#fixedFields',fixed]]){
    const box=$(sel);box.hidden=!visible;box.querySelectorAll('input').forEach(el=>el.disabled=!visible);
  }
  const today=report?.today||dateOf(site.tz),days=Number(form.elements.last.value);
  const b=fixed?form.elements.to.value:today,a=fixed?form.elements.from.value:shift(today,1-Math.min(31,Math.max(1,days||1)));
  const n=1+(Date.parse(b)-Date.parse(a))/864e5;
  if(form.elements.compareMode && updateComparison(form,a,b)){$('#viewPeriod').textContent=site.tz;return;}
  $('#viewPeriod').textContent=!a||!b||n<1||n>31?'请选择 1 至 31 天。':
    shift(a,-n)<shift(today,1-site.opts.ttl)?'上一周期超出明细保留期，仅显示本期。':
    `上一周期  ${shift(a,-n)} 至 ${shift(a,-1)} · ${site.tz}`;
}
async function viewList(){
  if(shared||isPublic()||!me?.sub)return;
  const sid=site.id;
  modal('常用筛选','<p id="viewsWait" role="status">正在读取…</p>');
  const wait=$('#viewsWait');
  try{
    const r=await api(endpoint('views'));if(!wait.isConnected||!dialog.open||site?.id!==sid)return;
    viewItems=r.items;
    const rows=viewItems.map(item=>{
      const q=item.spec;
      return `<div class="view-row"><button type="button" data-act="viewUse:${item.id}"><strong>${esc(item.title)}</strong>
        <small>${esc(dims[q.dim])} · ${esc(q.value)}　${esc(periodLabel(q))}</small></button>
        ${btn('viewEdit:'+item.id,'编辑','','quiet',`aria-label="编辑 ${esc(item.title)}"`)}</div>`;
    }).join('');
    modal('常用筛选',`<div class="view-list"><div class="split"><small>仅自己可见 · ${esc(site.name)}</small>${btn('viewNew',filter?'保存当前筛选':'新增筛选','add','btn primary')}</div>
      ${rows||'<p class="view-empty">还没有保存的筛选</p>'}</div>`);
  }catch(e){if(wait.isConnected){modal('常用筛选',btn('views','重新读取','refresh'));fail(e);}}
}
async function useView(item){
  const q=item.spec;
  if(q.last)recent(q.last,report?.today||dateOf(site.tz));else{rollingDays=0;from=q.from;to=q.to;}
  comparison=q.compareFrom?{compareFrom:q.compareFrom,compareTo:q.compareTo}:{};
  filter={dim:q.dim,value:q.value};grain=q.grain;metric=q.metric;page='overview';dialog.close();await load();
}
function findView(id){
  const item=viewItems.find(v=>v.id===id);if(!item||shared||isPublic()||!me?.sub)throw Error('view_missing');
  return item;
}
async function saveView(form,f){
  const id=form.dataset.id,item=id?findView(id):null;
  const spec={dim:f.get('dim'),value:f.get('value').trim(),grain:f.get('grain'),metric:f.get('metric'),
    ...(f.get('period')==='rolling'?{last:Number(f.get('last'))}:{from:f.get('from'),to:f.get('to')})};
  if(f.get('compareMode')==='custom'){
    const z=spec.to||report.today,a=spec.from||shift(z,1-spec.last);
    Object.assign(spec,selectedComparison(f,a,z));
  }
  const result=await api(endpoint('views'),{...(item?{op:'update',id,rev:item.rev}:{op:'create'}),title:f.get('title').trim(),spec});
  if(form.isConnected&&dialog.open){await useView(result.item);notify(item?'常用筛选已更新':'已保存到常用筛选');}
}
dialog.addEventListener('input',e=>{if(e.target.closest('#savedView'))updateViewPeriod();});
dialog.addEventListener('close',()=>{if(!dialog.open)viewItems=[];});
function exportChoices(){
  drawer={cursors:['0']};
  const links=[['csv','趋势数据 CSV'],['json','汇总报表 JSON']].map(([format,title])=>
    `<a class="btn" download href="${endpoint('export')}?${esc(params(format==='csv'?{format,compare:1}:{format}))}">${icon('download')}${title}</a>`).join('');
  modal('导出当前日期',`<div class="stack">${links}${owner()&&!filter?btn('part:0','事件明细 NDJSON','pages'):''}</div>`);
}
async function exportPart(index) {
  const state=drawer,after=state.cursors?.[index];
  if(!owner()||filter||after===undefined)return;
  modal('事件明细',`<p role="status" aria-busy="true">正在检查可下载的明细…</p>${btn('export','返回导出选项')}`);
  const notice=$('dialog [aria-busy]');
  let r;
  try {r=await api(endpoint('parts')+'?'+params({after,...(state.until?{until:state.until}:{})}));}
  catch(e){if(notice.isConnected&&dialog.open){notice.remove();fail(e);}return;}
  if(!dialog.open||!notice.isConnected||state!==drawer)return;
  state.until=r.until;
  if(r.more)state.cursors[index+1]=r.last;
  const link=endpoint('export')+'?'+params({format:'raw',after,until:r.last});
  const detail=r.count?`<p class="muted">${esc(r.from)} 至 ${esc(r.to)} · ${number(r.count)} 条</p>
    <a class="btn primary" download href="${esc(link)}">${icon('download')}下载第 ${index+1} 份 NDJSON</a>`:
    `<p>所选日期内没有可下载的明细。</p><p class="muted">明细保留 ${site.opts.ttl} 天，历史汇总可另行导出。</p>`;
  modal('事件明细',`${detail}${index||r.more?`<div class="split">${btn('part:'+(index-1),'上一份','','btn',index?'':'disabled')}${btn('part:'+(index+1),'下一份','','btn',r.more?'':'disabled')}</div>`:''}
    ${btn('export','返回导出选项','','quiet')}`);
  $('dialog a[download],dialog .quiet')?.focus({preventScroll:true});
}
function comparisonFields(q,min,today){
  return `${choice('compareMode','对比方式',{previous:'上一周期',custom:'自选对比日期'},q.compareFrom?'custom':'previous')}
    <div class="fields compare-fields" hidden>${field('compareFrom','对照开始',q.compareFrom||'','date',`min="${min}" max="${today}" disabled required`)}
    ${field('compareTo','对照结束',q.compareTo||'','date','readonly disabled')}</div>`;
}
function updateComparison(form,a,b){
  const e=form.elements,box=form.querySelector('.compare-fields');
  if(!box)return false;
  const custom=e.compareMode.value==='custom';
  box.hidden=!custom;e.compareFrom.disabled=e.compareTo.disabled=!custom;
  if(!custom)return false;
  const n=1+(Date.parse(b)-Date.parse(a))/864e5;
  if(!a||!b||n<1||n>366){e.compareTo.value='';return true;}
  e.compareFrom.max=shift(a,-n);
  if(!e.compareFrom.dataset.touched&&(!e.compareFrom.value||e.compareFrom.value>e.compareFrom.max))e.compareFrom.value=e.compareFrom.max;
  e.compareTo.value=e.compareFrom.value?shift(e.compareFrom.value,n-1):'';
  return true;
}
function selectedComparison(f,a,z){
  if(f.get('compareMode')!=='custom')return {};
  const x=f.get('compareFrom');
  if(!x||!a||!z||z<a)throw Error('compare_range');
  const y=shift(x,(Date.parse(z)-Date.parse(a))/864e5);
  if(y>=a)throw Error('compare_range');
  return {compareFrom:x,compareTo:y};
}
function syncDates(form){
  const e=form.elements;
  const manual=updateComparison(form,e.from.value,e.to.value);
  form.querySelector('small').textContent=site.tz+(manual?' · 对照结束日期按本期天数自动计算。':' · 与上一段等长日期对照。');
}
dialog.addEventListener('input',e=>{
  if(e.target.name==='compareFrom')e.target.dataset.touched='1';
  const form=e.target.closest('#dates');if(form)syncDates(form);
});
// The server supplies the site's calendar day. UTC arithmetic keeps dates stable through DST.
function quickPeriods(today){
  const monday=shift(today,-((new Date(today+'T00:00:00Z').getUTCDay()+6)%7));
  const yesterday=shift(today,-1);
  const period=(id,label,vs,a,b)=>({id,label,vs,a,b,x:shift(a,-7),y:shift(b,-7)});
  return [
    period('yesterday','昨天','上周同日',yesterday,yesterday),
    period('full7','近 7 个完整日','前 7 日',shift(today,-7),yesterday),
    period('week','本周至今','上周同期',monday,today),
    period('lastWeek','上周','前一周',shift(monday,-7),shift(monday,-1))
  ];
}
function dateLimit(today){
  return shift(today,1-(filter?Math.min(site.opts.ttl,site.opts.summaryDays):site.opts.summaryDays));
}
function quickButtons(today,limit){
  if(isPublic()||shared||!me?.sub)return '';
  const dates=(a,b)=>a===b?a:a+' 至 '+b;
  const options=quickPeriods(today);
  const buttons=options.map(({id,label,vs,a,b,x,y})=>{
    const selected=!rollingDays&&from===a&&to===b&&report?.comparisonFrom===x;
    const disabled=x<limit;
    const hint=dates(a,b)+' 对比 '+dates(x,y)+(disabled?'，超出保留期':'');
    return btn('quick:'+id,`<strong>${label}</strong><span>对比 ${vs}</span>`,'','period-choice',
      `aria-pressed="${selected}" aria-label="${label}对比${vs}，${hint}" title="${hint}"${disabled?' disabled':''}`);
  });
  return `<section class="quick-dates" aria-label="快捷对比"><div>快捷对比</div><div class="periods">${buttons.join('')}</div>${options.some(q=>q.x<limit)?'<small>灰色选项的对照日期超出数据保留期。</small>':''}</section>`;
}
function dates(){
  const today=report?.today||dateOf(site.tz),limit=dateLimit(today);
  const attrs=`min="${limit}" max="${today}" required`;
  modal('选择日期',`<div class="row date-ranges">${[1,7,30,90].filter(n=>n<=(filter?Math.min(31,site.opts.ttl):site.opts.summaryDays)).map(n=>btn('range:'+n,n===1?'今天':'最近 '+n+' 天','','btn',`aria-pressed="${rollingDays===n}"`)).join('')}</div>${quickButtons(today,limit)}<form id="dates" data-today="${esc(today)}"><div class="fields">${field('from','开始日期',from,'date',attrs)}${field('to','结束日期',to,'date',attrs)}</div>${isPublic()?'':comparisonFields(comparison,limit,today)}<small></small><button class="btn primary" type="submit">应用日期</button></form>`);
  syncDates($('#dates'));
}
function showInfo(){
  modal('统计口径',`<div class="stack"><p><b>页面浏览</b> 统计页面打开和 SPA 路径变化。自定义事件和心跳另计。</p><p><b>估算访客日</b> 每个站点按自然日去重，再把各天相加。标签页关闭、清除存储或跨设备，可能多算同一个人。</p><p><b>会话</b> 按站点时区在午夜拆分。SDK 每 30 分钟轮换会话。最近 5 分钟有事件的会话计入在线。</p><p><b>平均时长</b> 取会话首尾事件之差，每次最多 30 分钟，单次无后续事件计 0 秒。当前共 ${duration(report?.total.duration||0)}。</p><p><b>活跃与跳出</b> 持续至少 10 秒、浏览至少两页或达成目标，都算活跃。仅浏览一页且未达成目标，计为跳出。跳出率以全部会话为分母。</p><p><b>隐私</b> 默认不写统计 Cookie，不跨站识别。只记录白名单路径、粗略来源、设备和国家分组、允许的事件与属性。不会持久保存原始 IP 或 UA。尊重 DNT 与 GPC。</p><p><b>国家或地区</b> 上报时先用本地库估算，后台仅用 IPv4 /24 或 IPv6 /48 网段向自有 IPRC 查询。上游可能使用外部归属地数据源。只保存国家或地区代码。异常流量和高风险操作单独进行安全检查。</p><p>明细保留 ${site.opts.ttl} 天，汇总保留 ${site.opts.summaryDays} 天。所有者可导出或删除数据。</p></div>`);
}
async function more(k,p=1) {
  const info=await api(url({page:p,only:k})),r=isPublic()?info.report:info;
  modal(dims[k],`<div>${rank(k,10,r.tables)}</div><div class="split">${btn('list:'+k+':'+(p-1),'上一页','','btn',p<2?'disabled':'')}<span class="muted">第 ${p} 页</span>${btn('list:'+k+':'+(p+1),'下一页','','btn',r.more[k]?'':'disabled')}</div>`);
}
async function mutation(action,data){
  const id=site?.id;
  const prior=site?.opts,next=data.opts;
  const high=action!=='create' && (action!=='update'||(prior.trustedOnly&&!next.trustedOnly)||(prior.consent&&!next.consent)||
    (next.aiAllowed&&!prior.aiAllowed)||(next.public&&!prior.public)||(next.retention&&!prior.retention));
  const send=high?verifiedChange:api;
  const result=action==='create'?await api('/api/sites',data):await send(endpoint(action),{...data,rev:site.rev,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone});
  if(result.challenge)throw Error('risk');
  dialog.close();me=await api('/api/me');
  if(action==='delete'){await start();return;}
  site=me.sites.find(s=>s.id===(result.site?.id||id));
  if(action==='create'){await selectSite(site);page='setup';await load();}
  else {if(action==='purge')report=null;await load();}
  if(result.api||result.ingest)modal('请保存密钥',`<p>仅显示一次。请保存在服务器的密钥管理器中，不要嵌入浏览器脚本。</p>${['api','ingest'].filter(k=>result[k]).map(k=>`<div class="split"><b>${k==='api'?'报表读取':'服务端上报'}</b>${btn('copy:'+k,'复制','copy','quiet')}</div><pre id="${k}">${esc(result[k])}</pre>`).join('')}`);
  else notify('已保存');
}
function formOptions(f,o){
  const list=k=>String(f.get(k)||'').split(/[,，\n]/).map(s=>s.trim()).filter(Boolean);
  const result={...o,domains:list('domains').map(v=>v.toLowerCase()),report:f.get('report')};
  if(f.has('goal')){
    for(const k of ['routes','exclude','internal','events','funnel','utm'])result[k]=list(k);
    for(const k of ['goal','schedule'])result[k]=f.get(k);
    for(const k of ['ttl','summaryDays','quota','burst'])result[k]=Number(f.get(k));
    for(const k of ['aiAllowed','excludeAdmins','trustedOnly','retention','public','consent'])result[k]=f.has(k);
    try{result.props=JSON.parse(f.get('props'));}catch{throw Error('badjson');}
  }
  return result;
}
document.addEventListener('change',e=>{
  if(page!=='setup'||e.target.name!=='router')return;
  const attr={hash:'data-spa="true" data-router="hash"',path:'data-spa="true"',manual:'data-spa="false" data-auto="false"'}[e.target.value];
  const code=$('#code0');
  code.textContent=code.textContent.replace(/data-spa="(?:true|false)"(?: data-(?:router="hash"|auto="false"))?/,attr);
  const copy=$('[data-act="copy:code0"]');
  copy.innerHTML=icon('copy')+'复制';
});
document.addEventListener('submit',async e=>{
  e.preventDefault();const form=e.target,f=new FormData(form),action=form.getAttribute('id'),b=e.submitter;
  if(b)b.disabled=true;
  try{
    if(action==='savedView')await saveView(form,f);
    else if(action==='dates'){
      const a=f.get('from'),z=f.get('to');if(z<a||shift(a,365)<z)throw Error('summary_range');
      comparison=selectedComparison(f,a,z);
      rollingDays=0;from=a;to=z;dialog.close();await load(true,true);
    }else if(action==='filters'){
      filter={dim:f.get('dim'),value:f.get('value').trim()};dialog.close();await load(true,true);
    }else if(['create','update'].includes(action)){
      await mutation(action,{id:f.get('id'),name:f.get('name').trim(),tz:f.get('tz').trim(),opts:formOptions(f,action==='create'?me.defaults:site.opts)});
    }else if(action==='members')await mutation('members',{members:f.get('members').split(/[,，\s]+/).filter(Boolean)});
    else if(action==='risk')await mutation(form.dataset.op,Object.fromEntries(f));
  }catch(err){fail(err);}finally{if(b)b.disabled=false;}
});
document.addEventListener('click',async e=>{
  const target=e.target.closest('[data-act]');if(!target)return;
  const [a,k,v]=target.dataset.act.split(':');
  try {
    switch(a){
      case 'close':dialog.close();break;
      case 'menu':modal('导航',navItems());break;
      case 'theme':
        document.documentElement.dataset.theme=document.documentElement.dataset.theme==='dark'?'light':'dark';
        localStorage.setItem('wan-theme',document.documentElement.dataset.theme);dialog.close();
        if($('.side')){const m=$('#main');layout();$('#main').replaceWith(m);chart();}break;
      case 'info':showInfo();break;
      case 'sites':modal('切换站点',`<div>${(me.sites.length?me.sites:[site]).map(s=>btn('site:'+s.id,esc(s.name),'globe','nav')).join('')}</div>${me.sub?btn('create','新建站点','add','btn primary'):btn('login',me.registered?'通行证登录':'接入状态','lock')}`);break;
      case 'site':dialog.close();if(shared&&me.sub){localStorage.setItem('wan-current',k);location.assign('/dashboard');return;}if(!isPublic())await selectSite(me.sites.find(s=>s.id===k));break;
      case 'page':dialog.close();page=k;window.scrollTo(0,0);await load(true,true);break;
      case 'metric':metric=k;draw();$('[data-act="metric:'+k+'"]')?.focus({preventScroll:true});break;
      case 'changes':await changesOpen();break;
      case 'changeTab':changesRender(k);break;
      case 'changeMore':changesRender(k,Number(v));break;
      case 'changeExport':changesExport();break;
      case 'changeClear':filter=null;dialog.close();await load();break;
      case 'changePick':{
        const row=changesData?.groups[k]?.[Number(v)];if(!row?.drillable)break;
        filter={dim:k,value:row.label};dialog.close();await load();break;}
      case 'grain':grain=k;await load(false,true);break;
      case 'dates':dates();break;
      case 'range':recent(Number(k),report?.today||dateOf(site.tz));dialog.close();await load(true,true);break;
      case 'quick':{
        if(!me?.sub||shared||isPublic()||!dialog.open||!$('#dates'))break;
        const today=$('#dates').dataset.today;
        const q=quickPeriods(today).find(x=>x.id===k);
        if(!q||q.x<dateLimit(today))throw Error(filter?'raw_range':'summary_range');
        rollingDays=0;from=q.a;to=q.b;comparison={compareFrom:q.x,compareTo:q.y};
        dialog.close();await load(true,true);break;}
      case 'point':{const p=report.series[Number(k)];if(comparison.compareFrom)comparison={compareFrom:p.previousStart,compareTo:p.previousEnd};rollingDays=0;from=p.start;to=p.end;grain='day';await load();break;}
      case 'more':await more(k);break;
      case 'list':await more(k,Number(v));break;
      case 'views':await viewList();break;
      case 'viewNew':viewForm();break;
      case 'viewUse':await useView(findView(k));break;
      case 'viewEdit':viewForm(findView(k));break;
      case 'viewDelete':{
        const item=findView(k);
        modal('删除常用筛选',`<p>删除「${esc(item.title)}」？已打开的报表和统计数据会保留。</p><div class="split">${btn('viewEdit:'+k,'取消')}${btn('viewConfirm:'+k,'确认删除','','btn danger')}</div>`);break;}
      case 'viewConfirm':{
        const item=findView(k);target.disabled=true;
        try{await api(endpoint('views'),{op:'delete',id:k,rev:item.rev});if(target.isConnected&&dialog.open)await viewList();}
        finally{target.disabled=false;}break;}
      case 'filters':modal('筛选会话',`<form id="filters">${choice('dim','包含以下维度',Object.fromEntries(filters.map(d=>[d,dims[d]])),filter?.dim||'path')}${field('value','精确匹配值',filter?.value||'','text','required maxlength="120" placeholder="/docs"')}<p class="muted">筛选命中条件的完整会话，仅在明细保留期内可用。</p><button class="btn primary" type="submit">应用筛选</button></form>${btn('views','常用筛选','bookmark','quiet')}`);break;
      case 'drill':dialog.close();filter={dim:k,value:target.dataset.val};page='overview';await load();break;
      case 'remove':filter=null;await load();break;
      case 'export':exportChoices();break;
      case 'part':await exportPart(Number(k));break;
      case 'refresh':await load();break;
      case 'retry':location.reload();break;
      case 'login':loginStatus();break;
      case 'logout':await api('/auth/logout',{});location.replace('/');break;
      case 'create':modal('新建站点',settings(true));break;
      case 'rotate':
      case 'purge':
      case 'delete':
        modal(a==='rotate'?'轮换密钥':a==='purge'?'清空统计数据':'删除整个站点',`<form id="risk" data-op="${a}">${a==='rotate'?`<input type="hidden" name="which" value="${k}"><p>原密钥会立即失效，请同步更新你的服务器。</p>`:field('confirm','此操作不可撤销。输入 '+esc(site.id)+' 以确认。','','text','required autocomplete="off"')}<button class="btn danger" type="submit">继续验证</button></form>`);break;
      case 'copy':await navigator.clipboard.writeText(document.getElementById(k).textContent);target.textContent='已复制';break;
    }
  }catch(err){fail(err);}
});
dialog.addEventListener('close',()=>{if(!dialog.open)dialog.replaceChildren();});
let resizeTimer;
addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(chart,90);});
addEventListener('offline',()=>{offline=true;notify(errors.offline);});
addEventListener('online',()=>{if(offline){offline=false;if(page!=='settings')load(false);notify('网络已恢复');}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll();});
// Only the current website session can obtain a fresh account context.
Object.assign(errors,{
  ai_session:'本次会话需要重新登录通行证。',ai_paused:'AI 助手已暂停，你仍可正常查看报表。',ai_unavailable:'暂时无法连接账户服务，请稍后重试。',
  ai_changed:'账户或权限已变化，请刷新后重新操作。',ai_identity:'通行证身份未能通过核验。',ai_conflict:'账户状态有冲突，请稍后重试。',
  ai_locked:'本站已禁止 AI 读取。',ai_refresh:'请刷新助手后重试。',ai_retired:'请刷新控制台以使用新版助手。',ai_quota:'今日额度已用完。',
  ai_rate:'调用较频繁，请稍后重试。',ai_sensitive:'请移除网址、邮箱、密钥或其他敏感信息。',ai_expired:'预览已失效，请重新生成。',
  ai_confirm:'请核对站点 ID 并确认。',ai_response:'未收到有效的 AI 结果，请重试。',ai_tool:'请检查筛选值或操作参数。',ai_denied:'当前账户没有此能力。'
});

const aiLabels={...nameMap,...metrics,...dims,overview:'访问概览',traffic:'流量来源',conversions:'转化表现',devices:'访客设备',health:'采集状态',settings:'报表设置',live:'实时会话',report:'默认报表',schedule:'定期报告',publish:'公开报表',unpublish:'关闭分享',purge:'清空统计',goal:'转化目标',funnel:'转化漏斗',rename:'站点名称',ask:'对话',explain:'解读',off:'关闭',daily:'每天',weekly:'每周',monthly:'每月',executed:'已执行',preview:'已预览',ok:'已完成',rejected:'已拒绝',failed:'失败',unknown:'结果未知',pending:'进行中',counts:'采集计数',queue:'处理队列',quota:'每日配额',trend:'每日浏览',duration:'总时长（秒）'};
function aiLabel(v){return typeof v==='boolean'?(v?'开启':'关闭'):Array.isArray(v)?v.join(' → '):Object.hasOwn(aiLabels,v)?aiLabels[v]:String(v??'');}
let aiState=null,aiDraft=null,aiStep=0,aiTimer;
const aiPost=(op,data={})=>api('/api/ai/'+op,{...data,site:site?.id,...(op==='status'?{}:{context:aiState?.context})});
const aiBack=()=>btn('assistant','返回助手','arrow','quiet');
const aiPrimary=(action,text)=>btn(action,text,'','btn primary');
function aiView(title,body){
  if(!dialog.open)return;
  modal(title,`<div class="ai-box stack">${body}</div>`);dialog.scrollTop=0;
}
function aiError(err) {
  if(!dialog.open||!$('.ai-box'))return;
  if(['login','csrf'].includes(err.message)){location.replace('/dashboard');return;}
  if(['ai_expired','ai_confirm','ai_tool','ai_sensitive','ai_quota','goal','raw_range','summary_range','date','filter_range','risk_cancel','risk_timeout','risk','risk_unavailable'].includes(err.message)){
    fail(err);return;
  }
  ++aiStep;aiState=aiDraft=null;
  aiView('AI 助手',`<p role="alert">${esc(errors[err.message]||errors.ai_unavailable)}</p>${err.message==='ai_session'?aiPrimary('aiLogin','重新登录通行证'):btn('assistant','重新检查','refresh')}`);
}
function aiRender(a){
  aiDraft=null;aiState=a;
  if(a.status==='unbound'){
    aiView('尚未绑定 AI 账户',`<p>请在统一账户中心选择支持共享的应用，绑定一次自己的娃娃 AI。完成后回到这里即可使用。</p><a class="btn primary" href="https://appsec.wawacm.com/user-center.html?section=ai" target="_blank" rel="noreferrer noopener">前往统一账户中心</a>${btn('assistant','刷新状态','refresh')}`);return;
  }
  if(a.status!=='connected'||!a.context)throw Error('ai_response');
  const profile=`<div class="ai-profile"><span>${icon('lock')}</span><div><strong>${esc(a.name||'娃娃 AI')}</strong><small>已通过通行证连接</small></div>${btn('assistant','刷新','refresh','quiet')}</div>`;
  let content;
  if(!site?.opts?.aiAllowed)content=`<p>${!site?'创建站点后即可选择是否开放汇总。':owner()?'本站汇总目前受保护。开启后，成员可用自己的 AI 查看汇总。':'站点所有者未开放汇总。'}</p>${owner()?aiPrimary('aiEnable','允许读取本站汇总'):''}`;
  else {
    const opts=site.opts,days=Math.min(7,opts.summaryDays),now=dateOf(site.tz);
    const dimOptions={'':'全部会话',...Object.fromEntries(filters.map(d=>[d,dims[d]]))};
    const dateAttrs=`min="${shift(now,1-opts.summaryDays)}" max="${now}" required`;
    content=a.canChat?`<form id="aiAsk" class="stack"><label>询问 ${esc(site.name)}<textarea required rows="2" maxlength="800" name="message" placeholder="这段时间的转化率有什么变化？"></textarea></label>
      <details class="ai-filters" ${filter?'open':''}><summary>${icon('filter')} 日期与筛选<span>${esc(short(from||shift(now,1-days)))} – ${esc(short(to||now))}</span></summary>
      <div class="fields">${field('from','开始日期',from||shift(now,1-days),'date',dateAttrs)}${field('to','结束日期',to||now,'date',dateAttrs)}
      ${choice('dim','筛选维度',dimOptions,filter?.dim||'')}${field('value','精确匹配值',filter?.value||'','text','maxlength="120" placeholder="例如 mobile"')}</div></details>
      <small>只发送问题、日期和汇总数字。筛选值留在简析，请勿在问题中填写隐私信息。</small>
      <button class="btn primary" type="submit">发送问题和汇总</button></form>`:'<p>当前账户暂无可用的文字模型，仍可使用快捷查询。</p>';
    content+=`<div class="row">${btn('aiQuick:overview','访问概览')}${btn('aiQuick:traffic','流量来源')}${btn('aiQuick:live','实时在线')}</div>
      <div class="row">${a.canChat?btn('aiRequest','让 AI 操作','assistant'):''}${owner()?btn('aiGoal','设置目标','goals'):''}${btn('aiUsage','我的用量','file','quiet')}</div>`;
  }
  aiView('AI 助手',profile+content);
}
async function aiOpen(){
  const step=++aiStep;aiState=aiDraft=null;
  modal('AI 助手','<div class="ai-box muted" role="status">正在核验通行证…</div>');
  try{const a=await aiPost('status');if(step===aiStep&&$('.ai-box'))aiRender(a);}
  catch(err){if(step===aiStep)aiError(err);}
}
function aiPreview(r){
  if(!$('.ai-box'))return;
  if(!r.preview){
    const d=r.report;
    const summary=d?`<div class="ai-review"><small>${esc(d.from)} 至 ${esc(d.to)} · ${d.filtered?'筛选后的会话':'全部会话'}</small><h3>${number(d.total.pv)} 次浏览 · ${number(d.total.sessions)} 次会话</h3>${d.comparisonAvailable?'':'<small>上期数据不完整，无法对照</small>'}</div>`:'';
    aiView('AI 回答',`${summary}<p class="ai-answer">${esc(r.reply)}</p>${aiBack()}`);return;
  }
  aiDraft=r;const p=r.preview;
  let summary=p.write?`${'before' in p?esc(aiLabel(p.before))+' → ':''}<strong>${esc(aiLabel(p.after))}</strong>`:p.args.days?'最近 '+Number(p.args.days)+' 天的汇总':'仅查看当前站点';
  if(!p.write&&p.args.dim)summary+=' · '+esc(dims[p.args.dim])+' = '+esc(p.args.value);
  const consequence=['goal','funnel'].includes(p.tool)?'将重新计算保留期内的转化，过期明细无法重算。':'此操作会影响数据或可见范围。';
  const warning=p.high?`<p>${consequence}请核对并输入站点 ID <b>${esc(site.id)}</b>。</p>${field('phrase','站点 ID','','text','required autocomplete="off"')}`:'';
  aiView('确认操作',`<div class="ai-review"><small>${esc(site.name)} · ${esc(site.id)}</small><h3>${esc(p.title)}</h3><p>${summary}</p></div><form id="aiApply" class="stack">${warning}<div class="row"><button class="btn primary">${p.write?'确认执行':'查看结果'}</button>${btn('assistant','取消')}</div></form>`);
}

function aiResult(d){
  const row=(k,v)=>`<div class="split"><span>${esc(k)}</span><b>${esc(v)}</b></div>`;
  const list=(k,rows)=>`<h3>${esc(aiLabel(k))}</h3>${rows.join('')||'<small>暂无数据</small>'}`;
  let html=d.from?`<small>${esc(d.from)} 至 ${esc(d.to)}</small>`:'';
  for(const [k,v] of Object.entries(d.total||d)){
    if(v==null||typeof v==='object'||!Object.hasOwn(aiLabels,k))continue;
    html+=row(aiLabel(k),typeof v==='number'?value(k,v):aiLabel(v));
  }
  for(const [k,items] of Object.entries(d.tables||{}))html+=list(k,items.map(x=>row(x[0],number(x[1]))));
  for(const k of ['counts','queue','funnel','trend'])if(d[k])html+=list(k,Object.entries(d[k]).map(([name,n])=>row(name,n)));
  aiView('查询结果',html+aiBack());
}
async function aiAction(a,k){
  const step=aiStep;
  if(a==='assistant')return aiOpen();
  if(a==='aiLogin'){
    sessionStorage.setItem('wan-open-assistant','1');await api('/auth/logout',{});location.assign('/auth/login');
  }else if(a==='aiEnable'){
    aiView('允许 AI 读取本站汇总',`<p>所有者和只读成员可以用各自的 AI 查询汇总。只读成员无法修改设置。原始明细、密钥和成员名单不会发送给 AI。</p>${aiPrimary('aiAllow','同意并开启')}${aiBack()}`);
  }else if(a==='aiAllow'){
    await mutation('update',{id:site.id,name:site.name,tz:site.tz,opts:{...site.opts,aiAllowed:true}});await aiOpen();
  }else if(a==='aiQuick'){
    const r=await aiPost('preview',{tool:k,args:{}});if(step===aiStep)aiPreview(r);
  }else if(a==='aiRequest'){
    aiView('让 AI 操作',`<form id="aiCommand" class="stack"><label>你想做什么？<textarea required rows="3" maxlength="800" name="message" placeholder="${owner()?'把默认报表改为流量来源':'查看近 7 天手机端访问概览'}"></textarea></label><small>只发送这段文字。核对并确认预览后，简析才会执行。</small><button class="btn primary">生成操作预览</button></form>${aiBack()}`);
  }else if(a==='aiGoal'&&owner()){
    const choices=Object.fromEntries(site.opts.events.map(v=>[v,v]));
    aiView('设置转化目标',`<form id="aiGoal" class="stack">${choice('value','目标事件',choices,site.opts.goal)}<button class="btn primary">查看更改</button></form>${aiBack()}`);
  }else if(a==='aiUsage'){
    const r=await aiPost('usage'),t=r.today||{};if(step!==aiStep)return;
    const history=r.history.map(x=>`<div class="split"><div><b>${esc(aiLabel(x.capability))}</b><small>${esc(x.model)} ${esc(new Date(x.at*1000).toLocaleString(locale))}</small></div><span>${esc(errors[x.reason]||aiLabel(x.outcome))}</span></div>`).join('');
    aiView('本站 AI 用量',`<div class="ai-review"><small>今天 · UTC</small><h3>${number(t.calls)} 次调用${r.limit==null?'':' / '+number(r.limit)+' 次'}</h3><p>已报告 ${number(t.billed_tokens)} 个 token，${number(t.unknown_calls)} 次用量未知，${number(t.rejected)} 次超额拒绝。</p></div>${history||'<small>暂无调用记录</small>'}${aiBack()}`);
  }
}
dialog.addEventListener('submit',async e=>{
  const id=e.target.id;
  if(!['aiAsk','aiCommand','aiApply','aiGoal'].includes(id))return;
  e.preventDefault();e.stopPropagation();
  const button=e.submitter,old=button?.textContent;if(button){button.disabled=true;button.textContent='处理中…';}
  const data=new FormData(e.target),step=aiStep;
  try{
    if(id==='aiApply'){
      const p=aiDraft,body={site:site.id,context:aiState.context,ticket:p.ticket,rev:p.rev,confirm:true,phrase:data.get('phrase'),timezone:Intl.DateTimeFormat().resolvedOptions().timeZone};
      const r=await (p.preview.high?verifiedChange:api)('/api/ai/apply',body);
      if(step!==aiStep)return;
      if(r.site){dialog.close();me=await api('/api/me');await selectSite(me.sites.find(x=>x.id===r.site.id));notify('已执行并记入审计');}
      else aiResult(r.result);
    }else{
      const args={from:data.get('from'),to:data.get('to')};
      if(data.get('value')?.trim()&&!data.get('dim')&&id==='aiAsk')throw Error('ai_tool');
      if(data.get('dim')){args.dim=data.get('dim');args.value=data.get('value').trim();if(!args.value)throw Error('ai_tool');}
      const message=data.get('message');
      const r=await (id==='aiAsk'?aiPost('explain',{message,args,confirm:true}):id==='aiGoal'?aiPost('preview',{tool:'goal',args:{value:data.get('value')}}):aiPost('ask',{message}));
      if(step===aiStep)aiPreview(r);
    }
  }catch(err){if(step===aiStep)aiError(err);}finally{if(button){button.disabled=false;button.textContent=old;}}
});
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-act]');if(!b)return;
  const [a,k]=b.dataset.act.split(':');if(a!=='assistant'&&!a.startsWith('ai'))return;
  const step=aiStep;b.disabled=true;
  try{await aiAction(a,k);}catch(err){if(step===aiStep)aiError(err);}finally{b.disabled=false;}
});
dialog.addEventListener('close',()=>{if(!dialog.open){aiStep++;aiState=aiDraft=null;clearTimeout(aiTimer);}});
function aiResume(){
  clearTimeout(aiTimer);
  if(!dialog.open||!$('.ai-box')||document.hidden||$('.aura-overlay'))return;
  const step=aiStep;
  aiTimer=setTimeout(async()=>{
    if(step!==aiStep||!$('.ai-box'))return;
    try{
      const a=await aiPost('status');
      if(step!==aiStep||!$('.ai-box'))return;
      if(!aiState||a.status!==aiState.status||a.context!==aiState.context){++aiStep;aiRender(a);}
    }catch(err){if(step===aiStep)aiError(err);}
  },180);
}
async function refreshPrivateDialog(){
  if(document.hidden||shared||!me?.sub||!dialog.open||$('.aura-overlay')||$('.ai-box'))return;
  const csrf=me.csrf;
  try{const fresh=await api('/api/me');if(me?.csrf===csrf && fresh.csrf!==csrf)location.reload();}
  catch(e){if(dialog.open)dialog.close();fail(e);}
}
addEventListener('focus',refreshPrivateDialog);
addEventListener('focus',aiResume);
addEventListener('online',aiResume);
document.addEventListener('visibilitychange',aiResume);
addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
addEventListener('pagehide',()=>{if(dialog.open){aiStep++;aiState=aiDraft=changesData=null;dialog.close();dialog.replaceChildren();}});
dialog.addEventListener('change',e=>{
  const form=e.target.closest('#aiAsk');if(!form)return;
  const data=new FormData(form);
  form.querySelector('summary span').textContent=short(data.get('from'))+' – '+short(data.get('to'));
});
if(location.hash==='#assistant'&&!shared)sessionStorage.setItem('wan-open-assistant','1');
start().then(()=>{
  if(me?.sub&&!shared&&sessionStorage.getItem('wan-open-assistant')){
    sessionStorage.removeItem('wan-open-assistant');history.replaceState(null,'',location.pathname);aiOpen();
  }
});
