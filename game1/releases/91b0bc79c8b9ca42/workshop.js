import {previewRoute,previewRoad,roadSizes,firstColumn} from './scene.js?v=318';

const devices={lock:'同心锁 · 仅联机',twin:'双人踏板',timer:'回弹桥',steps:'跳台',raft:'往返浮台',warp:'传送门',pulse:'潮汐桥'};
const areas=['朝露','晚霞','枫溪','月谷'];
const tools={start:'起点',exit:'终点',edge:'左岸',shore:'右岸',platform:'跳台',rock:'落石',leaf:'金叶'};
const help={start:'点左侧 1–4 格，至少离岸边 5 格',exit:'点右侧 20–23 格，至少离岸边 3 格',edge:'点第 8–11 格，河宽 5–8 格',shore:'点第 14–17 格，河宽 5–8 格',platform:'在河中点按，高度吸附至 0、1、2 格',rock:'点右岸，离岸边与终点各两格。再点可移除',leaf:'点陆地上方放金叶，跳起拾取。再点可移除'};
const clone=v=>JSON.parse(JSON.stringify(v));
function verify(map){
 if(!/^[\p{L}\p{N} ·_-]{1,12}$/u.test(map.name)||!map.name.trim())return '关卡名请用 1–12 个字';
 for(const [i,z] of map.zones.entries()){
   const say=s=>'第 '+(i+1)+' 区 · '+s,a=z.edge,b=z.shore;
   if(a<8||a>11||b<14||b>17||b-a<5||b-a>8)return say('河宽要有 5–8 格，左岸 8–11，右岸 14–17');
   if(z.start<1||z.start>4||z.start>a-5||z.exit<20||z.exit>23||z.exit<b+3)return say('起点放左侧 1–4 格，终点放右侧 20–23 格');
   if(z.platform<=a||z.platform>=b||z.gear==='steps'&&Math.max(z.platform-a,b-z.platform)>4)return say('跳台与两岸各相距最多 4 格');
   if(z.rock&&(z.rock<b+2||z.rock>z.exit-2))return say('落石离右岸和终点至少各两格');
   if(z.leaf&&!((z.leaf>=z.start&&z.leaf<a)||(z.leaf>b&&z.leaf<z.exit)))return say('金叶下方要有陆地');
   if(z.rock&&z.leaf&&Math.abs(z.rock-z.leaf)<2)return say('金叶离落石至少两格')
 }
 return map.zones.slice(1).some(z=>z.check)?'':'第二区或之后至少要有一处营地'
}
export async function workshop({act,btn,ic,esc,pop,toast,run,read,put,rid,data,currentPlan}){
 // A previously opened 3.6 lobby may still request this module.
 data??=await (await fetch('journeys.json?v=36')).json();
 const saved=()=>read('drafts.v1',[]),$=s=>document.querySelector(s);
 let drafts=saved(),plan=null,id='',page=0,tool='start',collide=false,current=null;
 function write(list){
    try{put('drafts.v1',list);drafts=list;return true}
    catch{toast('本机存储空间不足，草稿未保存');return false}
 }
 function save(){
   const list=saved().filter(x=>x.id!==id);
   if(list.length>=24){toast('已有 24 份草稿，请先删除不用的草稿');return false}
   if(!plan.name.trim()){toast('请先填个关卡名');return false}
   return write([{id,plan:clone(plan)},...list])
 }
 // Files contain only a playable plan. Never merge metadata, local ids or room credentials.
 const fields=(obj,keys)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&
    Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k));
 const zoneKeys=['start','exit','edge','shore','gear','platform','height','rock','leaf','check','pace','skin'];
 const ints=(o,keys)=>keys.every(k=>Number.isSafeInteger(o[k]));
 const sceneOK=o=>ints(o,['pace','skin'])&&o.pace>=1&&o.pace<=3&&o.skin>=0&&o.skin<=3;
 function fileError(p){
   if(p?.v!==1&&p?.v!==2)return '请选择芽芽小队的关卡文件';
   if(typeof p.name!=='string'||!/^[\p{L}\p{N} ·_-]{1,12}$/u.test(p.name)||!p.name.trim())return '关卡名请用 1–12 个字';
   if(p.v===2){
     if(!fields(p,['v','name','start','exit','skin','pace','objects'])||!sceneOK(p)||!ints(p,['start','exit'])||
        p.start<1||!Array.isArray(p.objects))return '长图的起点、场景或物件列表无效';
     if(p.objects.length>240)return '每张图最多 240 个物件';
     for(const row of p.objects){
       if(!Array.isArray(row)||row.length!==3||typeof row[0]!=='string'||!Object.hasOwn(roadSizes,row[0])||
          !ints(row,[1,2])||row[1]<1||row[1]>1e7||row[2]<0||row[2]>(['steps','ledge'].includes(row[0])?2:['cap','wind'].includes(row[0])?1:0))
          return '有无法识别的物件、位置或高度'
     }
     return checkRoad(p)
   }
   if(!fields(p,['v','name','zones'])||!Array.isArray(p.zones)||p.zones.length<3||p.zones.length>6)
      return '旧版关卡需要 3–6 个区域';
   for(const [i,z] of p.zones.entries()){
      if(!fields(z,zoneKeys)||!ints(z,zoneKeys.filter(k=>k!=='gear'&&k!=='check'))||!sceneOK(z)||
         typeof z.gear!=='string'||!Object.hasOwn(devices,z.gear)||typeof z.check!=='boolean'||z.height<0||z.height>2)
         return '第 '+(i+1)+' 区的机关或位置无效'
   }
   if(!p.zones[0].check)return '第一区需要设置营地';
   return verify(p)
 }
 function download(p){
   const issue=fileError(p);if(issue)return toast('请先修正地图。'+issue,3600);
   const blob=new Blob([JSON.stringify(p)],{type:'application/json'});
   const a=document.createElement('a');a.download=p.name+'.sprout.json';a.href=URL.createObjectURL(blob);
   document.body.append(a);a.click();a.remove();
   setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }
 function copyName(title,list){
   const names=new Set(list.map(d=>d.plan.name));
   if(!names.has(title))return title;
   for(let i=1;;i++){
      const suffix='副本'+(i===1?'':i);
      const next=[...title].slice(0,12-suffix.length).join('')+suffix;
      if(!names.has(next))return next
   }
 }
 async function importFile(input){
   const file=input.files?.[0];input.value='';
   if(!file)return;
   if(file.size>8192)return toast('关卡文件不能超过 8 KB');
   if(!file.size)return toast('文件是空的，请重新选择');
   let p;
   try{
     const raw=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
     p=JSON.parse(raw);
   }catch{if(input.isConnected)toast('读取失败，请选择有效的 JSON 关卡文件');return}
   if(!input.isConnected)return;
   // Accept one historic browser draft as well as a standalone v1/v2 map.
   if(fields(p,['id','plan'])&&typeof p.id==='string')p=p.plan;
   const issue=fileError(p);if(issue)return toast(issue,3600);
   const list=saved();if(list.length>=24)return toast('已有 24 份草稿，请先删除不用的草稿');
   const name=copyName(p.name,list);
   const summary=p.v===2?(p.exit-p.start)+' 格 · '+p.objects.filter(o=>o[0]==='save').length+' 个保存点':
        p.zones.length+' 区 · '+p.zones.filter(z=>z.check).length+' 处营地';
   const locked=p.v===2?p.objects.some(o=>o[0]==='lock'):p.zones.some(z=>z.gear==='lock');
   pop('导入关卡',`<canvas width="1200" height="600" id="file-preview" aria-label="关卡起点预览"></canvas>
      <h3>${esc(name)}</h3><p>${summary}${locked?' · 需要两名玩家':''}</p>
      <div class="row">${btn('wbHome','取消','alt')}<button type="button" id="file-save" class="btn">保存并编辑</button></div>`,'file-preview');
   const el=$('#file-preview');
   if(p.v===2)previewRoad(el,p,Math.max(0,p.start*50-180),{tick:0,still:true});
   else previewRoute(el,p.zones[0],0,p.zones.length,false);
   $('#file-save').onclick=()=>{
      const all=saved();if(all.length>=24)return toast('已有 24 份草稿，请先删除不用的草稿');
      const copy={...p,name:copyName(p.name,all)},uuid=rid();
      const problem=fileError(copy);if(problem)return toast(problem);
      if(!write([{id:uuid,plan:copy},...all]))return;
      if(copy.v===2)newRoad(copy,uuid);else draft(copy,uuid)
   }
 }

 let atlas,voyageId=0;
 function voyageSheet(id,from=0){
   voyageId=id;
   const map=atlas[id],obj=map.objects,flags=obj.filter(o=>o[0]==='save').map(o=>o[1]);
   const starts=[map.start,...flags],locked=obj.some(o=>o[0]==='lock');
   const blurb=['两人分踩踏板，等木桥接通再过河。','躲过落石，踩准浮台和潮汐桥的节奏。','两位真人各踩一块踏板，一起跳开同心锁。','先在平地试风，亮起时向右跳上高台，再跳到对岸。','等浮台靠岸，趁潮汐桥亮起时过桥。','两人各踩一块踏板，同时跳起。终点前有两道连锁。','从白箭头向右跳，踩菇帽中心弹得更高。先试平地，再飞过断崖。','踩菇借风越过断崖。遇到同心锁，两人分踩踏板，一起跳开锁。','一人压住左板，另一人跳起撞钟。桥亮后全队过河。'][id];
   const sections=starts.map((x,i)=>`<option value="${x}" ${x===from?'selected':''}>${i?'旗 '+i:'起点'} → ${i<flags.length?'旗 '+(i+1):'终点'} · ${(starts[i+1]||map.exit)-x} 格</option>`).join('');
   pop('长图挑战',`<div class="voyage-list">${atlas.map((m,i)=>act('wbChart'+i,`<canvas class="voyage-art" data-skin="${m.skin}" aria-hidden="true" width="332" height="148"></canvas><span>${['轻松','进阶','仅联机','乘风','潮汐','仅联机','弹跳','仅联机','新图'][i]} · ${m.exit-m.start} 格</span><b>${esc(m.name)}</b>`,'trip-card land'+(16+m.skin)+(i===id?' active':''))).join('')}</div>
     <div class="voyage-body"><canvas width="680" height="340" id="voyage-view" class="land${16+map.skin}" aria-label="路线预览"></canvas>
     <div class="voyage-info"><b>${ic('flag')} ${flags.length} 面保存旗　${ic('leaf')} ${obj.filter(o=>o[0]==='leaf').length} 枚金叶</b>
     <p>${blurb}</p>
     ${locked?`<strong>${ic('lock-keyhole')} 仅限 2–8 人联机</strong>`:`<label>试玩<select id="voyage-from" aria-label="试玩路段"><option value="0">整张地图</option>${sections}</select></label>`}</div></div>
     <div class="row">${btn('wbVoyageCopy',ic('pencil')+' 另存改编','alt')}${locked?'':btn('wbVoyageTry','单人试玩','alt')}${btn('wbVoyageParty',ic('users-round')+' 组队开房')}</div>`,'relay-sheet voyage-sheet');
   const select=$('#voyage-from'),canvas=$('#voyage-view');
   const draw=()=>{
      const x=Number(select?.value)||0;
      if(select)$('[data-act=wbVoyageTry]').textContent=x?'试这段':'单人试玩';
      previewRoad(canvas,map,Math.max(0,(x||map.start)*50-170),{tick:0,still:true,scenic:true})
   };
   if(select)select.onchange=draw;
   draw()
 }
 function gallery(){
   drafts=saved();
   pop('长途探险',`<div class="trip-cards">${data.map((d,i)=>act('wbTrip'+i,`<span>${['轻松','进阶','挑战','仅联机'][i]} · ${d.zones.length} 区</span><b>${d.name}${ic('chevron-right')}</b>`,'trip-card land'+[16,18,19,17,17,19][i])).join('')}</div>
      <div class="trip-caption">${ic('flag')} 全队进门前往下一区，在营地补满体力 ${act('wbVoyages','长图挑战 '+ic('chevron-right'),'voyage-more')}</div>
      <div class="draft-heading"><b>${ic('pencil')} 我的关卡</b><div class="draft-choices"><label class="btn alt map-import">导入关卡<input type="file" id="map-file" aria-label="导入关卡" accept=".json,application/json"></label>${btn('wbBlank','空白地图','alt')}${btn('wbNew',ic('plus')+' 示例地图')}</div></div>
      <div class="draft-list">${drafts.length?drafts.map((d,i)=>`<div class="draft-item">${act('wbOpen'+i,esc(d.plan.name)+ic('pencil'),'draft-name')}<small>${d.plan.v===2?(d.plan.exit-d.plan.start)+' 格':d.plan.zones.length+' 区'}</small>${act('wbExport'+i,'导出','map-export','导出 '+esc(d.plan.name))}${act('wbCopy'+i,'复制')}${act('wbRename'+i,'改名')}${act('wbDelete'+i,'删除')}</div>`).join(''):`<p>草稿保存在本机，导出后可在其他设备打开。</p>`}</div>`,'trip-gallery relay-sheet');
   $('#map-file').onchange=e=>importFile(e.currentTarget)
 }
 function details(i){
   const p=data[i];current=i;
   pop(p.name,`<div class="trip-list">${p.zones.map((z,j)=>`<div><i class="leg-thumb land${16+z.skin}"></i><b>${j+1} · ${areas[z.skin]}</b>${devices[z.gear]}${z.rock?' + 落石':''}${z.check?'<em>营地</em>':''}</div>`).join('')}</div>
     <div class="row">${btn('wbHome','返回','alt')}${btn('wbClone',ic('pencil')+' 改编','alt')}${i===3?'':btn('wbTryTrip','单人试玩','alt')}${btn('wbParty','建房探险')}</div>`,'route-detail relay-sheet')
 }
 const options=(items,value)=>Object.entries(items).map(([k,n])=>`<option value="${k}" ${String(value)===k?'selected':''}>${n}</option>`).join('');

 // Pointer coordinates, the drawing viewport and the server all use the same 50 px grid.
 const categories=[
   ['地形',[['start','起点','sprout'],['save','保存点','flag'],['exit','终点','door-open'],['ledge','高台','arrow-up'],['leaf','金叶','leaf']]],
   ['机关',[['chime','钟桥','volume-2'],['twin','双人踏板','users-round'],['timer','限时桥','timer'],['pulse','潮汐桥','refresh-cw'],['steps','跳台桥','arrow-up'],['raft','浮台','arrow-right'],['warp','传送门','circle-arrow-right'],['cap','弹跳菇','arrow-up'],['wind','上升气流','arrow-up'],['lock','同心锁','lock-keyhole']]],
   ['障碍',[['pit','断崖','arrow-big-right'],['thorn','尖刺','star'],['rock','落石','shield-check']]]
 ];
 const hints={chime:'一人压住左板，另一人在右侧跳起撞钟，桥会保持畅通',cap:'点地面放断崖菇，点高处放平地菇。踩中间弹得更高',wind:'点地面放风口和高台，点高处改用安全平地',start:'点地面移动出发旗',exit:'点地面移动终点门',save:'点地面放保存旗，队友到齐后存进度',leaf:'点按放置跳起可摘的金叶',ledge:'点不同高度，放置高台',steps:'点不同高度，在河中间架跳台',lock:'仅联机 · 两人要在两块踏板上先后起跳',twin:'两人各踩一块踏板，桥才会接通',timer:'踩蓝色踏板，桥会暂时伸出',pulse:'桥会自动伸出、收回',raft:'浮台在两岸间往返',warp:'向右走进传送门，可以跨过河',pit:'点按挖开两格宽的断崖',thorn:'跳过尖刺，碰到会回到保存点',rock:'落石有红线预警，等它落下再走',erase:'点要擦除的物件，可用撤销恢复'};
 let offset=0,group=0,undo=[],redo=[],dirty=false,embedded=false,hover=null,note='',noteUntil=0,viewLoop=0;
 const tip=t=>{note=t;noteUntil=performance.now()+2200};
 const history=(to)=>{to.push({plan:{...plan},chosen,offset});if(to.length>64)to.shift()};
 function checkRoad(p){
   if(!/^[\p{L}\p{N} ·_-]{1,12}$/u.test(p.name)||!p.name.trim())return '请填写 1–12 个字的关卡名';
   if(p.exit-p.start<6)return '终点要在起点右侧至少 6 格';
   if(p.exit>1e7)return '联机终点最远可放在第 1000 万格';
   if(p.objects.length>240)return '物件已满，最多可放 240 个';
   let right=p.start;
   for(const [kind,x] of p.objects){
     const [l,r]=roadSizes[kind];
     if(x-l<right+2)return '物件太近，留出两格落脚处';
     right=x+r
   }
   if(right>p.exit-2)return '终点要放在最后一个物件右边，至少留两格';
   if(new TextEncoder().encode(JSON.stringify(p)).length>7800)return '地图数据量过大，请减少物件';
   return ''
 }
 // Keep the selected practice start separate from editable and exported map data.
 let chosen=0,flagList=[],endFlag=0,blocked=false;
 function refreshFlags(){
   const select=$('#drill-from');if(!select)return;
   const starts=[plan.start,...plan.objects.filter(o=>o[0]==='save').map(o=>o[1])];
   if(!starts.includes(chosen))chosen=plan.start;
   if(select.length===0||starts.length!==flagList.length||starts.some((n,i)=>n!==flagList[i])){
      select.replaceChildren(...starts.map((n,i)=>new Option(i?'旗 '+i+' · '+n+' 格':'起点 · '+n+' 格',String(n))));
      flagList=starts
   }
   select.value=String(chosen);
   endFlag=starts[starts.indexOf(chosen)+1]||plan.exit;
   blocked=plan.objects.some(([kind,x])=>kind==='lock'&&x>chosen&&x<endFlag);
   const btn=$('[data-act=wbSegment]');
   btn.disabled=blocked||!!roadError;
   btn.querySelector('span').textContent=blocked?'需要双人':'试这段';
   btn.title='第 '+chosen+' 格 → '+(endFlag===plan.exit?'终点':'第 '+endFlag+' 格');
   $('.drill-pick').classList.toggle('locked',blocked)
 }
 function selectFlag(x,center){
   chosen=x;refreshFlags();hover=null;
   if(center)pan(Math.max(0,x*50-260));
   tip(blocked?'这段有同心锁，请组队试玩':(chosen===plan.start?'从起点':'从第 '+chosen+' 格')+'练到'+(endFlag===plan.exit?'终点':'第 '+endFlag+' 格'))
 }
 function newRoad(p,uuid='',inside=false,at=0){
   pending=null;plan=clone(p);id=uuid||rid();embedded=inside;chosen=p.start;offset=Math.max(0,at||plan.start*50-200);
   undo=[];redo=[];group=0;tool='save';collide=dirty=false;hover=null;noteUntil=0;
   roadEditor()
 }
 function changed(p){
   history(undo);redo=[];plan=p;dirty=true;hover=null;noteUntil=0
 }
 // The editor never mutates an existing object tuple. History shares unchanged rows.
 function locate(col){
   const a=plan.objects,i=firstColumn(a,col*50);
   if(tool!=='erase')return i;
   for(const n of [i-1,i]){
      if(!a[n])continue;
      const [k,x]=a[n];if(col>=x-roadSizes[k][0]&&col<=x+roadSizes[k][1])return n
   }
   return -1
 }
 function hoverBad(col){
   const a=plan.objects,i=locate(col);
   if(tool==='erase')return i<0;
   const end=o=>o[1]+roadSizes[o[0]][1],start=o=>o[1]-roadSizes[o[0]][0];
   if(tool==='start')return col>plan.exit-6||!!a.length&&col>start(a[0])-2;
   if(tool==='exit')return col>1e7||col<plan.start+6||!!a.length&&col<end(a.at(-1))+2;
   const same=a[i]?.[1]===col,next=a[i+Number(same)],[l,r]=roadSizes[tool];
   return (!same&&a.length>=240)||col-l<(i?end(a[i-1]):plan.start)+2||
     (next?col+r>start(next)-2:col+r+2>plan.exit&&col+r+6>1e7)
 }
 function candidate(col,y){
   const p={...plan,objects:plan.objects.slice()},i=locate(col);
   if(tool==='erase'){
     if(i<0)return {error:'点已有物件就能擦除，起点和终点可移动'};
     p.objects.splice(i,1)
   }else if(tool==='start'||tool==='exit')p[tool]=col;
   else{
     const h=['cap','wind'].includes(tool)?Number(y<360):tool==='ledge'||tool==='steps'?Math.max(1,Math.min(2,Math.round((454-y)/50))):0;
     p.objects.splice(i,Number(p.objects[i]?.[1]===col),[tool,col,h]);
     if(col+roadSizes[tool][1]+2>p.exit)p.exit=col+roadSizes[tool][1]+6
   }
   const error=checkRoad({...p,name:'路线'});
   return {p,error}
 }
 let pending=null;
 function previewRepeat(){
   if(roadError)return tip(roadError);
   const a=plan.objects,span=endFlag-chosen,last=endFlag===plan.exit;
   const first=firstColumn(a,(chosen+1)*50),stop=firstColumn(a,endFlag*50);
   const count=stop-first+1;
   if(a.length+count>240)return tip('复制需 '+count+' 个物件，只剩 '+(240-a.length)+' 个位置');
   if(plan.exit+span>1e7)return tip('复制后终点超出 1000 万格');
   // Share the join flag. A terminal section turns the old door into a flag.
   const middle=a.slice(first,stop).map(([k,x,h])=>[k,x+span,h]);
   const objects=a.slice(0,stop).concat([['save',endFlag,0]],middle,
      a.slice(stop).map(([k,x,h])=>[k,x+span,h]));
   const next={...plan,exit:plan.exit+span,objects},error=checkRoad(next);
   if(error)return tip(error);
   pending={next,at:offset,from:endFlag,to:endFlag+span};
   const el=$('.road-editor');
   el.classList.add('repeating');$('.road-top').inert=true;
   $('#repeat-route').textContent=(chosen===plan.start?'起点':'第 '+chosen+' 格')+' → '+(last?'终点':'第 '+endFlag+' 格');
   $('#repeat-size').textContent='新增 '+span+' 格 · '+count+' 个物件'+(blocked?' · 仅联机':'');
   $('#repeat-target').textContent='副本预览　'+endFlag+' → '+(last?'新终点 '+next.exit:endFlag+span)+' 格';
   const range=$('#repeat-scroll');range.min=endFlag*50-170;range.max=Math.max(+range.min,pending.to*50-1030);range.disabled=range.max===range.min;
   range.oninput=()=>pan(+range.value);
   pan(endFlag*50-170);$('[data-act=wbRepeatCancel]').focus({preventScroll:true})
 }
 function finishRepeat(insert){
   const {next,at,from}=pending;
   pending=null;$('.road-editor').classList.remove('repeating');$('.road-top').inert=false;
   pan(at);
   if(insert){
      changed(next);chosen=from;pan(from*50-170);syncRoad();tip('已插入副本，点撤销可还原')
   }
   $('[data-act=wbRepeat]').focus({preventScroll:true})
 }
 function tray(){
   const b=$('#road-items');if(!b)return;
   b.innerHTML=categories[group][1].map(([k,v,i])=>act('wbBrush-'+k,ic(i)+v,'brush brush-'+k+(k===tool?' chosen':''))).join('');
   for(const el of document.querySelectorAll('.road-groups button'))el.setAttribute('aria-pressed',String(el.dataset.act==='wbSet'+group));
   for(const el of document.querySelectorAll('.road-editor .brush'))el.setAttribute('aria-pressed',String(el.dataset.act==='wbBrush-'+tool));
   syncRoad()
 }
 let roadError='',roadLocked=false;
 function syncRoad(){
   if(!$('#road-items'))return;
   const error=checkRoad(plan),locked=plan.objects.some(o=>o[0]==='lock');
   roadError=error;roadLocked=locked;refreshFlags();
   const can=(key,status)=>{const el=$('.road-editor [data-act="'+key+'"]');if(el)el.disabled=!status};
   can('wbTest',!error&&!locked);can('wbCreate',!error);can('wbUndo',undo.length);can('wbRedo',redo.length);
   $('#wbStats').textContent=(plan.exit-plan.start)+' 格 · '+plan.objects.filter(v=>v[0]==='save').length+' 处保存点';
   const save=$('.road-editor [data-act=wbSave]');save.classList.toggle('dirty',dirty);
   $('.road-editor [data-act=wbCollision]').setAttribute('aria-pressed',String(collide));
   $('#wbHint').textContent=error||hints[tool];
   $('#wbHint').classList.toggle('warn',!!error);
   if(locked&&!error)$('#wbHint').textContent='同心锁需要两位在线玩家，仅可组队试玩';
   $('#roadPos').max=Math.max(1,plan.exit-8,Math.round(offset/50));
   $('#roadPos').value=Math.round(offset/50)
 }
 function pan(value){
   if(pending)value=Math.max(pending.from*50-170,Math.min(value,pending.to*50-1030));
   offset=Math.max(0,Math.round(value));hover=null;
   const s=$('#roadPos');if(!s)return;
   const cell=Math.round(offset/50);
   if(+s.max<cell||!pending&&+s.max>Math.max(1,plan.exit-8,cell))s.max=Math.max(1,plan.exit-8,cell);
   if(+s.value!==cell)s.value=cell;
   if(pending)$('#repeat-scroll').value=offset;
   $('.road-editor [data-act=wbPanLeft]').disabled=offset<=0;
   const idx=$('#roadIndex'),label=Math.floor(offset/50)+' – '+(Math.floor(offset/50)+24)+' 格';
   if(idx.textContent!==label)idx.textContent=label
 }
 function roadEditor(){
   cancelAnimationFrame(viewLoop);
   pop('造关工坊',`<canvas id="draft-board" width="1800" height="900" aria-label="横向地图。拖动平移，点按放置"></canvas>
    <div class="road-top">
      ${embedded?act('close',ic('arrow-left')+' 回游戏','road-back'):act('wbHome',ic('arrow-left')+' 我的关卡','road-back')}
      <input id="draft-name" aria-label="关卡名" maxlength="12" value="${esc(plan.name)}">
      <div class="road-ops">${act('wbUndo',ic('rotate-ccw'),'','撤销')}${act('wbRedo',ic('rotate-ccw'),'','重做')}${act('wbCollision',ic('shield-check'),'','碰撞预览')}</div>
      <b id="wbStats"></b>${btn('wbSave',embedded?'另存草稿':'保存草稿','alt')}
      ${embedded?'':btn('wbTest',ic('play')+' 试玩','test-road')+btn('wbCreate',ic('users-round')+' 组队开房')}
    </div>
    <div class="road-seek">${act('wbOrigin',ic('sprout'),'','回到起点')}<input type="range" min="0" max="100" step="1" id="roadPos" aria-label="地图位置">${act('wbGoal',ic('door-open'),'','前往终点')}<span id="roadIndex"></span></div>
    ${act('wbPanLeft',ic('chevron-left'),'road-pan west','向左查看')}${act('wbPanRight',ic('chevron-right'),'road-pan east','向右延长')}
    ${embedded?'':`<div class="drill-pick">${ic('flag')}<select id="drill-from" aria-label="选择分段试玩起点"></select>${act('wbSegment',ic('play')+'<span>试这段</span>','run-section','从所选旗开始练习')}${act('wbRepeat',ic('copy')+'复制这一段','repeat-section')}</div>
    <b id="repeat-target"></b><div class="repeat-bar"><div><b id="repeat-route"></b><small id="repeat-size"></small></div><input type="range" id="repeat-scroll" aria-label="查看副本"><div>${btn('wbRepeatCancel','取消','alt')}${btn('wbRepeatInsert','插入副本')}</div></div>`}
    <div id="wbHint" role="status"></div>
    <div class="road-rack">
      <div class="road-groups">${categories.map(([title],i)=>act('wbSet'+i,title)).join('')}</div>
      <div id="road-items"></div>
      ${act('wbBrush-erase',ic('recycle')+' 橡皮','brush brush-erase')}
      <div class="road-select"><select id="biome" aria-label="背景">${options(areas,plan.skin)}</select><select id="pace" aria-label="机关速度">${options({1:'舒缓',2:'标准',3:'快速'},plan.pace)}</select></div>
    </div>`,'road-editor',false);
   const board=$('#draft-board'),el=$('.road-editor'),hint=$('#wbHint');
   const pos=e=>{
     const r=board.getBoundingClientRect();
     let u=(e.clientX-r.left)/r.width,v=(e.clientY-r.top)/r.height;
     if($('#app').classList.contains('portrait'))[u,v]=[v,1-u];
     return {x:u*1200,y:v*600,col:Math.max(1,Math.round((u*1200+offset)/50))}
   };
   const picker=$('#drill-from');
   if(picker)picker.onchange=()=>selectFlag(+picker.value,true);
   let grab=null,panHold=null,paintAt=0,pointer=null;
   board.onpointerdown=e=>{
     if(e.button!==0||!e.isPrimary)return;
     pointer=null;const {x,y}=pos(e);board.setPointerCapture(e.pointerId);grab={x,y,offset,id:e.pointerId,drag:false}
   };
   board.onpointermove=e=>{
     if(!grab){
       if(!pending&&e.pointerType!=='touch')pointer=e;
       return
     }
     if(e.pointerId===grab.id){
       const {x,y}=pos(e);
       if(Math.hypot(grab.x-x,grab.y-y)>10)grab.drag=true;
       if(grab.drag){pan(grab.offset+grab.x-x);return}
     }
   };
   board.onpointerup=e=>{
     if(!grab||grab.id!==e.pointerId)return;
     const g=grab;grab=null;if(g.drag||pending)return;
     const {x,col,y}=pos(e);
     if(!embedded&&tool!=='erase'&&y>=303&&y<=396){
        const pick=flagList.find(n=>x+offset>=n*50-14&&x+offset<=n*50+80);
        if(pick!==undefined)return selectFlag(pick,false)
     }
     const {p,error}=candidate(col,y);
     if(error){tip(error);return}
     const moved=p.exit!==plan.exit&&tool!=='exit';changed(p);
     if(tool==='save'||tool==='start')chosen=col;
     syncRoad();
     if(moved)tip('终点已向右延长到第 '+plan.exit+' 格')
   };
   board.onpointercancel=board.onlostpointercapture=()=>{grab=null};
   board.onpointerleave=()=>{hover=pointer=null};
   board.onwheel=e=>{e.preventDefault();pan(offset+(Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY)*1.8)};
   for(const dir of [-1,1]){
     const b=el.querySelector(dir===1?'.east':'.west');
     b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);panHold={dir,t:performance.now()}};
     b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>{panHold=null}
   }
   el.addEventListener('keydown',e=>{
      if(pending&&e.code==='Escape'){e.preventDefault();e.stopPropagation();finishRepeat(false);return}
      if(e.target.matches('select,input'))return;
      const key={ArrowLeft:'wbPanLeft',ArrowRight:'wbPanRight',Home:'wbOrigin',End:'wbGoal'}[e.code]||((e.metaKey||e.ctrlKey)&&e.code==='KeyZ'?(e.shiftKey?'wbRedo':'wbUndo'):'');
      if(key){e.preventDefault();roadAction(key)}
   });
   $('#roadPos').oninput=e=>pan(+e.target.value*50);
   $('#draft-name').oninput=e=>{dirty=true;plan.name=e.target.value;syncRoad()};
   for(const [id,k] of [['biome','skin'],['pace','pace']])$('#'+id).onchange=e=>{changed({...plan,[k]:+e.target.value});syncRoad()};
   tray();pan(offset);tip(embedded?'左右拖动画面，点一下放置物件':'点旗选段，拖动画面铺路');
   function draw(t){
     if(!board.isConnected)return;
     if(panHold&&t-panHold.t>360)pan(offset+panHold.dir*Math.min(80,(t-paintAt)*.78));
     if(t-paintAt>=30||grab||panHold){
       if(pointer&&!pending&&!grab){
         const {col,y}=pos(pointer);
         const [l,r]=roadSizes[tool]||[0,0];
         hover={x:(col+(r-l)/2)*50,y:tool==='leaf'?308:tool==='ledge'||tool==='steps'?Math.max(354,Math.min(404,y)):420,w:(l+r+1)*50,bad:hoverBad(col)}
       }
       pointer=null;
       paintAt=t;previewRoad(board,pending?.next||plan,offset,{tick:Math.floor(t*.06),collision:collide,ghost:hover,chosen:pending?.from||(embedded?0:chosen)});
       const txt=t<noteUntil?note:roadError||(blocked&&!embedded?'这段有同心锁，请组队试玩':roadLocked&&tool!=='erase'?'全图含同心锁，可单练其他段':hints[tool]);
       if(hint.textContent!==txt)hint.textContent=txt
     }
     viewLoop=requestAnimationFrame(draw)
   }
   viewLoop=requestAnimationFrame(draw)
 }
 function roadAction(a){
   if(pending){
      if(a==='wbRepeatInsert'||a==='wbRepeatCancel')return finishRepeat(a==='wbRepeatInsert');
      if(a!=='wbPanLeft'&&a!=='wbPanRight')return
   }
   if(a==='wbRepeat'&&!embedded)return previewRepeat();
   if(a==='wbResume'){embedded=false;hover=null;return roadEditor()}
   if(a==='wbSegment'&&!embedded){
     if(roadError||blocked)return tip(roadError||'这段需要两名真人');
     if((dirty||!saved().some(d=>d.id===id))&&!save())return;
     dirty=false;$('.road-editor [data-act=wbSave]').classList.remove('dirty');
     return run(plan,true,true,{from:chosen,offset,id})
   }
   if(a==='wbPanLeft'||a==='wbPanRight')return pan(offset+(a==='wbPanRight'?650:-650));
   if(a==='wbOrigin'||a==='wbGoal')return pan((a==='wbOrigin'?plan.start-4:plan.exit-17)*50);
   if(a==='wbUndo'||a==='wbRedo'){
      const back=a==='wbUndo',from=back?undo:redo;if(!from.length)return;
      history(back?redo:undo);const state=from.pop();plan=state.plan;chosen=state.chosen;pan(state.offset);dirty=true;
      $('#biome').value=plan.skin;$('#pace').value=plan.pace;$('#draft-name').value=plan.name;
      hover=null;noteUntil=0;syncRoad();return
   }
   if(a.startsWith('wbSet')){group=+a.slice(5);tool=categories[group][1][0][0];noteUntil=0;hover=null;return tray()}
   if(a.startsWith('wbBrush-')){tool=a.slice(8);noteUntil=0;hover=null;return tray()}
   if(a==='wbCollision'){collide=!collide;syncRoad();return tip(collide?'绿色可落脚，红色是危险区':'已关闭碰撞预览')}
   if(a==='wbSave'||a==='wbTest'||a==='wbCreate'){
     const error=checkRoad(plan);if(error)return tip(error);
     if(a==='wbTest'&&plan.objects.some(o=>o[0]==='lock'))return tip('同心锁需要两名真人组队');
     if(!save())return;
     dirty=false;syncRoad();
     if(a==='wbSave')return tip('已保存到我的关卡');
     if(!embedded)run(clone(plan),a==='wbTest',true)
   }
 }


 function expand(old){
   if(old?.v===2)return old;
   if(!old)return {v:2,name:'我的小径',skin:0,pace:2,start:2,exit:45,objects:[['twin',12,0],['leaf',17,0],['save',21,0],['thorn',26,0],['steps',34,1]]};
   const objects=[];let right=2;
   const add=(k,h=0)=>{const [a,b]=roadSizes[k];right+=a+4;objects.push([k,right,h]);right+=b};
   old.zones.forEach((z,i)=>{
      if(i&&z.check)add('save');add(z.gear,z.gear==='steps'?z.height:0);
      if(z.leaf)add('leaf');if(z.rock)add('rock')
   });
   return {v:2,name:old.name.slice(0,9)+'长图',skin:old.zones[0].skin,pace:old.zones[0].pace,start:2,exit:right+5,objects}
 }
 function preview(){
   const canvas=$('#draft-board');if(!canvas)return;
   const z=plan.zones[page];
   previewRoute(canvas,z,page,plan.zones.length,collide);
   const error=verify(plan),state=$('#map-check');
   state.textContent=error||'路线连通';state.classList.toggle('bad',!!error);
   for(const key of ['wbTest','wbCreate'])$('[data-act="'+key+'"]').disabled=!!error;
   if(plan.zones.some(v=>v.gear==='lock')){
     $('[data-act=wbTest]').disabled=true;
     if(!error)state.textContent='同心锁 · 两位在线玩家才能开启'
   }
   $('#tool-note').textContent=help[tool];
   for(const el of document.querySelectorAll('.tool-grid button'))el.setAttribute('aria-pressed',el.dataset.act==='wbTool'+tool?'true':'false');
   $('#device').value=z.gear
 }
 function editor(){
   const z=plan.zones[page];
   pop('造关工坊',`<div class="editor-top">${act('wbHome',ic('arrow-left')+' 我的关卡','edit-back')}${act('wbExpand','转为长图','edit-back')}<input id="draft-name" aria-label="关卡名" maxlength="12" value="${esc(plan.name)}"><div class="zone-tabs">${plan.zones.map((v,i)=>act('wbZone'+i,(v.check?ic('flag'):'')+String(i+1),i===page?'cur':'','第 '+(i+1)+' 区')).join('')}${plan.zones.length<6?act('wbAdd',ic('plus'),'','添加区域'):''}${plan.zones.length>3?act('wbRemove','删区','rm-zone'):''}</div></div>
   <div class="bench"><div class="draft-stage"><canvas width="1200" height="600" id="draft-board" aria-label="点按网格放置物件"></canvas><div id="tool-note"></div></div>
   <div class="toolbox"><div class="tool-grid">${Object.entries(tools).map(([k,v])=>act('wbTool'+k,v)).join('')}${act('wbCamp',ic('flag')+'营地',z.check?'cur':'')}</div>
   <label>过河机关<select id="device">${options(devices,z.gear)}</select></label>
   <label>机关速度<select id="pace">${options({1:'舒缓',2:'标准',3:'快速'},z.pace)}</select></label>
   <label>背景<select id="biome">${options(areas,z.skin)}</select></label>
   <div class="bench-switches">${act('wbCollision',ic('shield-check')+'碰撞预览',collide?'cur':'')}${act('wbErase','清除落石和金叶')}</div></div></div>
   <div class="bench-foot"><b id="map-check" role="status"></b>${btn('wbSave','保存草稿','alt')}${btn('wbTest',ic('play')+' 单人试玩','alt')}${btn('wbCreate','组队开房')}</div>`,'map-editor',false);
   $('#draft-name').oninput=e=>{plan.name=e.target.value;preview()};
   $('#device').onchange=e=>{z.gear=e.target.value;if(z.gear==='steps')tool='platform';preview()};
   $('#pace').onchange=e=>{z.pace=+e.target.value;preview()};
   $('#biome').onchange=e=>{z.skin=+e.target.value;preview()};
   const board=$('#draft-board');
   board.addEventListener('pointerdown',e=>{
     if(e.button!==0||!e.isPrimary)return;
     const b=board.getBoundingClientRect();
     let x=(e.clientX-b.left)/b.width,y=(e.clientY-b.top)/b.height;
     if($('#app').classList.contains('portrait'))[x,y]=[y,1-x];
     x=Math.max(1,Math.min(23,Math.round(x*24)));
     if(tool==='platform'){z.gear='steps';z.height=Math.max(0,Math.min(2,Math.round((454-y*600)/50)))}
     z[tool]=(tool==='rock'||tool==='leaf')&&z[tool]===x?0:x;
     if((tool==='edge'||tool==='shore')&&z.gear!=='steps')z.platform=Math.round((z.edge+z.shore)/2);
     preview()
   });
   preview()
 }
 function draft(p,uuid=''){plan=clone(p);id=uuid||rid();page=0;tool='start';collide=false;editor()}
 function handle(a){
   const i=Number(a.match(/\d+$/)?.[0]),row=drafts[i];
   if(a==='wbVoyages')return voyageSheet(voyageId);
   if(a.startsWith('wbChart')&&atlas?.[i])return voyageSheet(i);
   if(a==='wbVoyageCopy'){
      const list=saved();if(list.length>=24)return toast('已有 24 份草稿，请先删除不用的草稿');
      const copy=clone(atlas[voyageId]),uuid=rid();
      copy.name=copyName(copy.name+'改编',list);
      if(write([{id:uuid,plan:copy},...list]))newRoad(copy,uuid);
      return
   }
   if(a==='wbVoyageTry'||a==='wbVoyageParty'){
      const test=a==='wbVoyageTry',from=test?+$('#voyage-from').value:0;
      return run(atlas[voyageId],test,false,from?{from,voyage:voyageId}:null,voyageId)
   }
   if(pending&&$('.repeating'))return roadAction(a);
   if(a==='wbRestoreSection'){
      let ref;try{ref=JSON.parse(sessionStorage.getItem('sprout.section'))}catch{}
      sessionStorage.removeItem('sprout.section');
      if(Number.isInteger(ref?.voyage)&&atlas?.[ref.voyage])return voyageSheet(ref.voyage,ref.from);
      const draft=saved().find(d=>d.id===ref?.id);
      if(!draft||draft.plan.v!==2){gallery();return toast('请从我的关卡重新打开草稿')}
      newRoad(draft.plan,draft.id);pan(ref.offset);selectFlag(ref.from,false);return
   }
   if(a==='wbHome'){
     if(plan?.v===2&&dirty&&$('#road-items')){if(!plan.name.trim())plan.name='新地图';if(!save())return;dirty=false}
     return gallery()
   }
   if(a==='wbEditCurrent'){const live=currentPlan();if(live)return newRoad(expand(live.map),'',true,live.x);return}
   if(a==='wbExpand'&&plan?.v===1)return newRoad(expand(plan));
   if(a.startsWith('wbTrip'))return details(i);
   if(a==='wbTryTrip')return run(data[current],true,false);
   if(a==='wbParty')return run(data[current],false,false);
   if(a==='wbClone')return draft({...data[current],name:data[current].name+'改编'});
   if(a==='wbBlank')return newRoad({...expand(),name:'新地图',exit:22,objects:[]});
   if(a==='wbNew')return newRoad(expand());
   if(a==='wbFromTrial'){const copy=currentPlan();return newRoad(expand(copy?.map),'',false,copy?.x)}
   if(a.startsWith('wbExport')&&row)return download(row.plan);
   if(a.startsWith('wbOpen'))return row.plan.v===2?newRoad(row.plan,row.id):draft(row.plan,row.id);
   if(a.startsWith('wbCopy')){
     let list=saved();if(list.length>=24)return toast('本机最多可存 24 份草稿');
     const p=clone(row.plan);p.name=p.name.slice(0,9)+'副本';
     if(write([{id:rid(),plan:p},...list]))gallery();return
   }
   if(a.startsWith('wbRename'))return pop('重命名',`<input id="rename-field" maxlength="12" aria-label="新名字" value="${esc(row.plan.name)}"><div class="row">${btn('wbHome','取消','alt')}${btn('wbRenamed'+i,'保存')}</div>`);
   if(a.startsWith('wbDelete'))return pop('删除草稿？',`<p>${esc(row.plan.name)}</p><div class="row">${btn('wbHome','保留','alt')}${btn('wbGone'+i,'删除')}</div>`);
   if(a.startsWith('wbGone')){if(write(saved().filter(x=>x.id!==row.id)))gallery();return}
   if(!plan)return;
   if(plan.v===2)return roadAction(a);
   const z=plan.zones[page];
   if(a==='wbResume')return editor();
   if(a.startsWith('wbTool')){tool=a.slice(6);preview();return}
   if(a.startsWith('wbZone')){page=i;editor();return}
   if(a==='wbAdd'&&plan.zones.length<6){plan.zones.push({...z,skin:(z.skin+1)%4,check:true});page=plan.zones.length-1;editor();return}
   if(a==='wbRemove'&&plan.zones.length>3){plan.zones.splice(page,1);page=Math.max(0,page-1);plan.zones[0].check=true;editor();return}
   if(a==='wbCamp'){if(!page)return toast('第一区是出发营地');z.check=!z.check;editor();return}
   if(a==='wbCollision'){collide=!collide;editor();return}
   if(a==='wbErase'){z.rock=z.leaf=0;preview();return}
   if(a==='wbSave'){if(save())toast('草稿已保存在此浏览器');return}
   if(a==='wbCreate'||a==='wbTest'){
      if(verify(plan))return toast(verify(plan));
      if(save())run(clone(plan),a==='wbTest',true)
   }
 }
 return (a,maps)=>{
   if(maps)atlas=maps;
   if(a.startsWith('wbRenamed')){
     const row=drafts[+a.slice(9)],name=$('#rename-field').value.trim();
     if(!name)return toast('请填写关卡名');
     if(write(saved().map(d=>d.id===row.id?{...d,plan:{...d.plan,name}}:d)))gallery();
     return
   }
   handle(a)
 }
}
