(() => {
'use strict';
const style=document.createElement('style');style.textContent="dialog:has(#wan-sheet){width:min(94vw,930px);max-width:94vw}#wan-sheet,.sheet-scroll{min-width:0;max-width:100%}.sheet-scroll{border:1px solid var(--line);border-radius:12px;overflow:auto;max-height:48vh}.sheet-scroll table{width:100%;font-variant-numeric:tabular-nums;border-spacing:0;white-space:nowrap;font-size:13px}.sheet-scroll th,.sheet-scroll td{padding:11px 13px;text-align:right;border-bottom:1px solid var(--line)}.sheet-scroll th{position:sticky;top:0;background:var(--sidebar);font-weight:600}.sheet-scroll tr:last-child td{border:0}.sheet-scroll tr>:first-child{text-align:left;position:sticky;left:0;background:var(--paper)}.sheet-scroll thead tr>:first-child{z-index:1;background:var(--sidebar)}.sheet-actions{display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap}@media(max-width:520px){.sheet-actions .btn{width:100%;justify-content:center}#wan-sheet .tabs{display:flex}}\n";style.textContent+="#wan-sheet .goal-toggle{display:inline-flex;gap:5px;align-items:center;max-width:230px;white-space:normal;text-align:left;overflow-wrap:anywhere;color:var(--blue);font-weight:550;padding:5px 2px;background:none;border:0;cursor:pointer}.goal-toggle svg{width:13px;height:13px;flex:none}.goal-toggle[aria-expanded=true] svg{transform:rotate(180deg)}#wan-sheet:has(#goal-result:not([hidden])) .sheet-scroll{max-height:23dvh}.goal-detail{border:1px solid var(--line);border-radius:12px;padding:15px;display:grid;gap:10px}.goal-detail .split{flex-wrap:wrap;gap:6px;overflow-wrap:anywhere;font-size:14px}.goal-pair{display:grid;grid-template-columns:1fr 1fr;gap:10px}.goal-pair section{display:grid;gap:6px;align-content:start;padding:12px;border-radius:9px;background:var(--sidebar);font-size:13px;min-width:0;font-variant-numeric:tabular-nums}.goal-pair strong{font-size:20px;line-height:1.15;letter-spacing:-.02em}.goal-detail small{color:var(--minor);line-height:1.5}@media(max-width:600px){.goal-detail{padding:10px}.goal-pair{gap:6px}.goal-pair section{padding:8px;font-size:12px}.goal-pair strong{font-size:17px}.goal-pair small{font-size:11px}#wan-sheet .goal-toggle{max-width:102px}}\n";document.head.append(style);
let current;
let landing=null;
function goalResult(l,row){
  const d=l.data,i=d.rows.indexOf(row),target=d.target||site.opts.goal;
  const reason=(!d.target||d.target!==site.opts.goal||!Array.isArray(d.achieved?.[i]))?'目标关联不足':
    row[0]==='未浏览页面'?'没有可关联的落地页':row[0]==='/:other'?'路径已合并，无法区分单页':'';
  function stats(n,goals,known,old){
    const note=old&&!d.available?'对照期无明细':reason||(!n?'没有会话':known?'目标口径待重算':
      (!Number.isSafeInteger(goals)||goals<0||goals>n)?'目标关联不足':'');
    return note?{n,note,goals:null,lost:null,rate:null}:{n,note:'',goals,lost:n-goals,rate:100*goals/n};
  }
  const now=stats(row[1],d.achieved?.[i]?.[0],l.report.total?.unknown,false);
  const prior=stats(row[2],d.achieved?.[i]?.[1],l.report.previous?.unknown,true);
  const delta=now.rate===null||prior.rate===null?null:now.rate-prior.rate;
  return {target,now,prior,delta};
}
function goalCells(l,row){
  const {target,now,prior,delta}=goalResult(l,row);
  const rounded=n=>n===null?null:+n.toFixed(2);
  return [target||null,now.goals,now.lost,rounded(now.rate),prior.goals,prior.lost,rounded(prior.rate),rounded(delta),now.note,prior.note];
}
function goalPanel(l,row){
  const {target,now,prior,delta}=goalResult(l,row);
  const card=(name,x,start,end)=>'<section><small>'+name+' · '+esc(start)+' 至 '+esc(end)+'</small>'+
    (x.note?'<strong>'+esc(x.note)+'</strong>':'<strong>'+x.rate.toFixed(2)+'%</strong><span>达成 '+number(x.goals)+' / '+number(x.n)+' · 流失 '+number(x.lost)+'</span>')+'</section>';
  const deltaText=delta===null?'无可比数据':Math.abs(delta)<0.005?'持平至两位小数':(delta>0?'+':'')+delta.toFixed(2)+' 个百分点';
  return '<div class="goal-detail" role="region" aria-label="目标达成与流失"><div class="split"><b>'+esc(row[0])+' → '+esc(target||'未设置目标')+'</b><span>'+deltaText+'</span></div>'+
    '<div class="goal-pair">'+card('本期',now,l.data.from,l.data.to)+card('对照',prior,l.data.comparisonFrom,l.data.comparisonTo)+'</div>'+
    '<small>达成率 = 触发目标的会话 ÷ 该页落地会话。每个会话最多计一次，未达成计为流失。</small></div>';
}
function goalDraw(l){
  const rows=l.dom.querySelector('tbody');
  rows.querySelectorAll('button[data-goal]').forEach(button=>{
    const i=Number(button.dataset.goal);
    button.onclick=()=>{
      if(!valid(l))return;
      const row=l.items[i];
      if(!row)return;
      const open=l.selected!==row;
      l.selected=open?row:null;
      rows.querySelectorAll('button[data-goal]').forEach(t=>t.setAttribute('aria-expanded',String(open&&button===t)));
      const out=l.dom.querySelector('#goal-result');
      out.innerHTML=open?goalPanel(l,row):'';
      out.hidden=!open;
      if(open)out.scrollIntoView({block:'nearest'});
    };
  });
  const detail=l.dom.querySelector('#goal-result');
  if(l.selected&&!l.items.includes(l.selected))l.selected=null;
  detail.hidden=!l.selected;
  detail.innerHTML=l.selected?goalPanel(l,l.selected):'';
}


function landingRows(l){
  const d=l.data,rows=[['来源维度','来源','落地页','本期开始','本期结束','本期会话','对照开始','对照结束','对照会话','会话增减','转化目标','本期达成','本期流失','本期达成率 (%)','对照达成','对照流失','对照达成率 (%)','达成率变化 (百分点)','本期说明','对照说明']];
  for(const item of l.items){const [path,a,b]=item;
    rows.push([dims[l.by],l.title,path,d.from,d.to,a,d.available?d.comparisonFrom:null,d.available?d.comparisonTo:null,b,b===null?null:a-b,...goalCells(l,item)]);
  }
  return rows;
}
function showLanding(l){
  if(l!==landing||l.report!==report||l.key!==readKey()||l.seq!==seq||l.user!==me?.sub||l.site!==site||!dialog.open)return;
  const d=l.data;
  modal('落地页',`<div id="wan-sheet" class="stack"><div class="split"><strong>${esc(l.title)}</strong>${btn('landback','返回来源','','quiet')}</div>
    <small>${esc(d.from)} 至 ${esc(d.to)} · ${esc(site.tz)}${filter?' · 已沿用报表筛选':''}</small>
    <small>${d.available?'对照 '+esc(d.comparisonFrom)+' 至 '+esc(d.comparisonTo):'对照期无可用明细'} · 会话首次浏览的页面</small>
    <input id="land-search" type="search" placeholder="筛选落地页" maxlength="120" aria-label="筛选落地页">
    <div class="sheet-scroll" tabindex="0"><table><thead><tr><th>落地页 · 看目标</th><th>本期会话</th><th>对照会话</th><th>增减</th></tr></thead><tbody></tbody></table></div>
    <div id="goal-result" aria-live="polite" hidden></div>\n    <div class="split"><small id="land-total" aria-live="polite"></small>${btn('landpreview','预览汇总表','file','btn primary')}</div></div>`);
  l.dom=$('#wan-sheet');current=l;
  const search=$('#land-search');
  const draw=()=>{
    l.query=search.value;
    const q=l.query.trim().toLowerCase();
    l.items=d.rows.filter(([path])=>path.toLowerCase().includes(q));
    const fmt=n=>n===null?'—':number(n);
    l.dom.querySelector('tbody').innerHTML=l.items.map(([path,a,b],i)=>'<tr><td><button type="button" class="goal-toggle" data-goal="'+i+'" aria-expanded="'+(l.selected===l.items[i])+'" aria-controls="goal-result" aria-label="'+esc(path)+' 的目标转化">'+esc(path)+icon('down')+'</button></td><td>'+fmt(a)+'</td><td>'+fmt(b)+'</td><td>'+(b===null?'—':(a>b?'+':'')+fmt(a-b))+'</td></tr>').join('')||'<tr><td colspan="4">没有匹配的落地页</td></tr>';
    goalDraw(l);
    $('#land-total').textContent=l.items.length+' 行 · 本期 '+number(l.items.reduce((n,r)=>n+r[1],0))+' 个会话';
    $('[data-act="landpreview"]').disabled=!l.items.length;
  };
  search.value=l.query;search.oninput=draw;draw();
}
async function openLanding(by,source,back){
  if(!['ref','source'].includes(by)||!report||reading||shared||isPublic()||!me?.sub||!displayed||displayed.actor!==me.sub||displayed.key!==readKey()||displayed.seq!==seq)return;
  const l=current=landing={report,site,seq,user:me.sub,csrf:me.csrf,key:readKey(),by,title:pretty(by,source)||'未标记',query:'',back};
  modal('落地页','<div id="wan-sheet" class="stack" role="status">正在汇总会话…</div>');
  l.dom=$('#wan-sheet');
  const body={goalDetail:true,by,source,from:report.from,to:report.to,available:!!report.comparisonAvailable,...comparison,...(filter||{})};
  try{
    l.data=await verify(l,'landing',{},body);
    if(valid(l))showLanding(l);
  }catch(e){
    if(valid(l))l.dom.innerHTML='<p>'+esc(e.message)+'</p>'+btn('landback','返回来源');
  }
}
function goBack(){
  const l=landing;
  if(!l)return;
  if(l.back){const {html,title}=l.back;modal(title,html);current=landing=null;}
  else{dialog.close();l.trigger?.focus()}
}

document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&current&&valid(current))verify(current,'preview').catch(message);
});
const message=e=>{const node=$('dialog .error');if(node)node.textContent=e.message;else notify(e.message)};
const valid=x=>x&&x===current&&dialog.open&&x.dom?.isConnected&&x.report===report&&x.site===site&&
  x.key===readKey()&&x.seq===seq&&x.user===me?.sub&&x.csrf===me?.csrf&&me.expires*1000>Date.now()&&
  !shared&&!isPublic()&&['owner','reader'].includes(site.role);
async function verify(x,action,headers={},extra={}){
  if(!valid(x))throw Error('报表已变化，请重新打开汇总表');
  const r=await fetch(endpoint('sheet'),{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',
    headers:{...headers,'Content-Type':'application/json','X-CSRF':x.csrf},signal:AbortSignal.timeout(18000),
    body:JSON.stringify({...extra,action,rev:x.site.rev})});
  if(!valid(x))throw Error('报表已变化，请重新打开汇总表');
  if([401,403,404,409].includes(r.status)){
    current=null;dialog.close();dialog.replaceChildren();void load();
    throw Error('权限或账号已变化，请重新查看报表');
  }
  if(r.status===422){
    const why=(await r.json()).error;
    throw Error(why==='filter_range'?'明细超过 25 万条，请缩短日期范围。':'请选取保留期内的日期，最多 31 天。');
  }
  if(!r.ok)throw Error('暂时无法核对权限，请稍后再试');
  const data=await r.json();
  if(!valid(x))throw Error('报表已变化，请重新打开汇总表');
  return data;
}
function table(r,funnel){
  const rows=[];
  if(funnel){
    const names=site.opts.funnel;
    rows.push(['周期','开始','结束','步骤','到达会话','上一步会话','流失会话','流失率 (%)']);
    function append(period,start,end,t){
      const a=funnelCounts(t,names.length);
      if(!a)return;
      names.forEach((name,i)=>{
        const n=i?a[i-1]:null,lost=i?n-a[i]:null;
        rows.push([period,start,end,name,a[i],n,lost,n?+(100*lost/n).toFixed(2):null]);
      });
    }
    append('本期',r.from,r.to,r.total);
    if(r.comparisonAvailable)append('对照',r.comparisonFrom,r.comparisonTo,r.previous);
  }else{
    rows.push(['周期','开始','结束','浏览量','会话','估算访客日','平均秒数','跳出率 (%)','活跃会话']);
    const append=(period,start,end,t)=>rows.push([period,start,end,t.pv,t.sessions,t.visitors,t.sessions?t.avg:null,t.sessions?t.bounceRate:null,t.active]);
    for(const t of r.series){
      append('本期',t.start,t.end,t.a);
      if(r.comparisonAvailable)append('对照',t.previousStart,t.previousEnd,t.b);
    }
  }
  return rows;
}
function csv(value){
  if(typeof value==='number'&&Number.isFinite(value))return '"'+value+'"';
  let s=String(value??'').replace(/[\x00-\x1f\x7f]/g,' ');
  if(/^[\s\u200B-\u200F\uFEFF]*[=+\-@＝＋－＠]/u.test(s))s="'"+s;
  return '"'+s.replaceAll('"','""')+'"';
}
function file(x){
  if(!valid(x))throw Error('请重新选择报表');
  const content=x.rows.map(r=>r.map(csv).join(',')).join('\r\n');
  return new File(['\ufeff',content,'\r\n'],'简析-'+(x.landing?'落地页':x.funnel?'漏斗':'趋势')+'-'+x.report.from+'-'+x.report.to+'.csv',{type:'text/csv;charset=utf-8'});
}
async function preview(funnel,l=null){
  if(!report||reading||!displayed||!readKey()||displayed.key!==readKey()||displayed.actor!==me?.sub||displayed.site!==site||displayed.seq!==seq||isPublic()||shared)return;
  if(funnel&&!(page==='goals'&&site.opts.funnel?.length>1&&funnelCounts(report.total,site.opts.funnel.length)))funnel=false;
  const x=current={report,site,funnel,seq,key:readKey(),user:me.sub,csrf:me.csrf,landing:!!l,rows:l?landingRows(l):table(report,funnel)};
  modal('汇总表预览','<div id="wan-sheet" aria-live="polite">正在核对导出权限…</div>');
  x.dom=$('#wan-sheet');
  const data=await verify(x,'preview');
  if(!valid(x))return;
  const canFunnel=!l&&page==='goals'&&site.opts.funnel?.length>1&&funnelCounts(report.total,site.opts.funnel.length);
  const row=(cells,k)=>'<tr>'+cells.map(v=>'<'+k+'>'+esc(v??'—')+'</'+k+'>').join('')+'</tr>';
  const pager=x.rows.length>13;
  x.dom.innerHTML='<div class="stack">'+(l?btn('landreturn','返回落地页','','quiet'):'')+(canFunnel?'<div class="tabs">'+[false,true].map(v=>btn('sheet:'+(v?'f':'t'),v?'漏斗步骤':'日期趋势','',v===funnel?'on':'','aria-pressed="'+(v===funnel)+'"')).join('')+'</div>':'')+
    '<small>'+esc(site.name)+' · '+esc(site.tz)+(filter?' · 已筛选':'')+' · '+(x.rows.length-1)+' 行'+((l?l.data.available:report.comparisonAvailable)?'':' · 无对照数据')+'</small>'+
    '<div class="sheet-scroll" role="region" aria-label="汇总表" tabindex="0"><table><thead>'+row(x.rows[0],'th')+'</thead><tbody></tbody></table></div>'+
    (pager?'<div class="split">'+btn('sheetpage:-1','上一页','','quiet')+'<small id="sheet-position"></small>'+btn('sheetpage:1','下一页','','quiet')+'</div>':'')+
    '<small>仅含汇总数据。空值表示无数据。'+(data.enabled?'在表格中确认后创建独立副本。':'')+'</small>'+
    '<div class="sheet-actions">'+btn('sheetcsv','下载 CSV','download')+(data.enabled?btn('sheetsend','在云亦表格中打开','file','btn primary'):'')+'</div></div>';
  x.draw=i=>{
    if(!valid(x))return;
    const start=1+12*i;
    if(i<0||start>=x.rows.length)return;
    x.i=i;x.dom.querySelector('tbody').innerHTML=x.rows.slice(start,start+12).map(t=>row(t,'td')).join('');
    if(pager){
      $('#sheet-position').textContent=(i+1)+' / '+Math.ceil((x.rows.length-1)/12);
      $('[data-act="sheetpage:-1"]').disabled=!i;$('[data-act="sheetpage:1"]').disabled=start+12>=x.rows.length;
    }
  };x.draw(0);
}
dialog.addEventListener('close',()=>{if(!dialog.open&&current){current.dom?.replaceChildren();current=landing=null}});
window.wanSheet=async(a,k,el)=>{
  const x=current;
  try{
    if(a==='landing'){
      const back=dialog.open?{html:$('.dialogbody').firstElementChild.outerHTML+$('.dialogbody').children[1].outerHTML,title:$('#dtitle').textContent}:null;
      await openLanding(k,el.dataset.val,back);
    }else if(a==='landback')goBack();
    else if(a==='landpreview'&&valid(landing))await preview(false,landing);
    else if(a==='landreturn'&&valid(x))showLanding(landing);
    else if(a==='sheet')await preview(k==='f');
    else if(valid(x)){
      if(a==='sheetpage')x.draw(x.i+Number(k));
      if(a==='sheetcsv'){
        await verify(x,'download');
        const f=file(x),el=document.createElement('a');
        el.href=URL.createObjectURL(f);el.download=f.name;el.click();setTimeout(()=>URL.revokeObjectURL(el.href),30000);
      }
      if(a==='sheetsend')send('sheets',async()=>file(x));
    }
  }catch(e){message(e)}
};
const siteKey='analytics',sites={sheets:{url:'https://sheets.wawacm.com/',title:'云亦表格'}};
const notice=notify,showError=message;
function installProtocol(site){
  const sendRoutes={analytics:['sheets'],booking:['sheets'],ai:['memo','sheets','builder'],memo:['sheets'],sheets:['memo']}
const duration=5*60*1000
const validStamp=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value)
const changed='登录账号已变化，请刷新后再试'
const mismatch='两个网站的通行证不同，请切换到同一个 AppSec 账号后重试'
const expired='传送已结束，请从原页面重新打开'
const recordKey='yunyi-incoming-v1'
let active
let adapter

function linkOrigin(key) {
    return key==='publicAI'?'https://ai.wawa.email':new URL(sites[key].url).origin
}
const proofHeaders=(peer,nonce)=>({'X-Cloud-Transfer':peer+'.'+nonce})

async function identify(peer,nonce){
    const result=await adapter.session(proofHeaders(peer,nonce))
    if(!validStamp(result?.stamp))throw Error('请先在本站账号设置中关联 AppSec 通行证')
    return result
}
function confirmSame(a,b){
    if(a.stamp!==b.stamp||String(a.id)!==String(b.id)||a.csrf!==b.csrf)throw Error(changed)
}

function send(target,makeFile){
    if(!sendRoutes[site]?.includes(target)||!adapter)return
    if(active&&!active.window.closed){active.window.focus();return}
    active?.stop()
    const nonce=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
    const from=location.origin==='https://ai.wawa.email'?'publicAI':site
    const origin=linkOrigin(target)
    const child=window.open(origin+'/#cloud='+from+'.'+nonce,'_blank')
    if(!child){showError(Error('浏览器拦截了新窗口，请允许本站打开窗口后重试'));return}
    const stop=()=>{
        clearInterval(timer)
        window.removeEventListener('message',onMessage)
        if(active?.window===child)active=null
    }
    const deadline=Date.now()+duration
    const timer=setInterval(()=>{
        if(child.closed||Date.now()>=deadline)stop()
    },1000)
    active={window:child,stop}
    const initial=identify(target,nonce).then(value=>({value}),error=>({error}))
    async function onMessage(event){
        if(event.source!==child||event.origin!==origin||event.data?.nonce!==nonce)return
        if(event.data.type==='yunyi-cancel'){stop();return}
        if(event.data.type!=='yunyi-ready')return
        const port=event.ports[0]
        if(!port)return
        window.removeEventListener('message',onMessage)
        port.onmessage=({data})=>{
            if(data?.type==='saved')notice('已保存到'+sites[target].title)
            if(data?.type==='saved'||data?.type==='closed'){port.close();stop()}
        }
        try{
            const {value:first,error}=await initial
            if(error)throw error
            if(event.data.stamp!==first.stamp)throw Error(mismatch)
            const file=await makeFile()
            if(!(file instanceof Blob)||!file.name||!file.size)throw Error('没有可传送的内容')
            if(target==='sheets'&&file.size>12582912)throw Error('云亦表格单个文件上限为 12 MiB，请拆分后再试')
            if(target==='memo'&&file.size>104857600)throw Error('Memo 单个文档上限为 100 MiB')
            confirmSame(first,await identify(target,nonce))
            if(child.closed||active?.window!==child||Date.now()>=deadline)throw Error(expired)
            port.postMessage({type:'file',file,stamp:first.stamp})
        }catch(e){
            port.postMessage({type:'error',message:e.message||'读取文件失败'})
            port.close()
            stop()
        }
    }
    window.addEventListener('message',onMessage)
    initial.then(({error})=>{
        if(!error||active?.window!==child)return
        stop()
        child.close()
        showError(error)
    })
}


  adapter={session:async headers=>{
    const x=current,data=await verify(x,'send',headers);
    return {stamp:data.stamp,id:x.user,csrf:x.csrf};
  }};
  return send;
}
const send=installProtocol(siteKey);
})();
