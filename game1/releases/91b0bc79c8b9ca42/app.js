import {scene,avatar,colors,firstColumn} from './scene.js?v=318';
const $=s=>document.querySelector(s), app=$('#app'), ui=$('#ui'), overlay=$('#overlay'), controls=$('#controls');
// A brief gateway outage must not leave an invitation stuck on the loading screen.
const depot=new URL('.',import.meta.url);
const remote=depot.origin!==location.origin;
async function catalog(path,min,integrity){
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),integrity?3200:8500);
 try{
   const r=await fetch(path,{signal:ctl.signal,integrity});
   if(!r.ok)throw Error('catalog');
   const data=await r.json();
   if(!Array.isArray(data)||data.length<min)throw Error('catalog');
   return data
 }finally{clearTimeout(timer)}
}
async function loadMaps(){
 for(let attempt=0;;attempt++){
   try{return await catalog('levels.json?v=33',20)}
   catch{
     if(!attempt){await new Promise(ok=>setTimeout(ok,300));continue}
     const box=$('#loading'),button=document.createElement('button');
     button.className='btn';button.textContent='连接失败，重试加载';
     box.replaceChildren(button);
     await new Promise(ok=>button.addEventListener('click',ok,{once:true}));
     box.textContent='正在进入芽芽小队…'
   }
 }
}
const maps=await loadMaps();
let journeyRequest,voyageRequest;
function voyages(){
 const local=()=>catalog('routes-318.json?v=318',9);
 return voyageRequest??=(remote?catalog(new URL('routes-318.json',depot),9,'__ROUTES__').catch(local):local()).catch(e=>{voyageRequest=null;throw e})
}
function journeys(){
 return journeyRequest??=catalog('journeys.json?v=36',4).catch(e=>{journeyRequest=null;throw e})
}
const esc=v=>String(v).replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
const ic=n=>`<svg class="ico" aria-hidden="true"><use href="art/icons.svg#${n}"/></svg>`;
const pic=i=>`<i class="paint" aria-hidden="true" style="background-position:${(i%3)*50}% ${Math.floor(i/3)*50}%"></i>`;
const av=i=>`<img class="avatar" alt="" src="${avatar(i)}">`;
const act=(key,body,cl='',label='')=>`<button type="button" class="${cl}" data-act="${key}" ${label?`aria-label="${label}"`:''}>${body}</button>`;
const tool=(key,name,art)=>act(key,art+`<span>${name}</span>`,'tool',name);
const read=(key,def)=>{try{return JSON.parse(localStorage.getItem('sprout.'+key))??def}catch{return def}};
const put=(key,val)=>localStorage.setItem('sprout.'+key,JSON.stringify(val));
const rid=()=>[...crypto.getRandomValues(new Uint8Array(16))].map(x=>x.toString(16).padStart(2,'0')).join('');
let secret=sessionStorage.getItem('sprout.id')||rid();sessionStorage.setItem('sprout.id',secret);
const hash=new URLSearchParams(location.hash.slice(1));
let pass=(hash.get('host')||'').toUpperCase(),desired=(hash.get('join')||sessionStorage.getItem('sprout.room')||'').toUpperCase();
let explicitJoin=!!hash.get('join')||!!desired&&sessionStorage.getItem('sprout.manual')===desired;
sessionStorage.removeItem('sprout.manual');
if(desired&&localStorage.getItem('sprout.seat.'+desired)){secret=localStorage.getItem('sprout.seat.'+desired);sessionStorage.setItem('sprout.id',secret)}
if(location.hash)history.replaceState(null,'',location.pathname);
const names=['薄荷','橘子','莓莓','葡萄','蓝莓','青豆','柠檬','芝麻'];
const me={screen:'home',maps,skin:read('skin',0),name:read('name','小芽'+(10+parseInt(secret.slice(0,2),16)%90)),
  slot:0,creator:false,room:null,frame:null,bubbles:{},marks:{},dir:0,vertical:0,seq:0,rtt:0,paused:false};
const game=scene(me);
const core=16,chapters=['经典关卡','全新关卡','合作番外'];
const savedLevel=read('trailLevel',null)??read('level',0);
let mode=read('mode',0),level=maps[savedLevel]?savedLevel:0,sfx=read('sound',true),best=read('best',{}),chapter=Math.floor(level/8),tab=0;
const samples=[];
let modal='',online=false,ws,backoff=450,previous=0,pingAt=0,stale=false,toastTimer,plan='',draftSkin=me.skin,again=0;
const M=['结伴闯关','限时挑战','同心寻星','轻跳挑战','默契冲门'];
const rules=['解开机关，摘到金果，全员进门','倒计时结束前，全员进门','摘齐 3 颗星，每人最多 2 颗，第三次落水失败','全队共用跳跃次数，超过本关上限就失败','首人进门后，其他队友须在 8 秒内跟上','连续长图，分踩踏板、避开障碍、全员到终点'];
const modeName=i=>i===5?'长线合作':M[i];
let rankMode=0,rankRows=[],markTime=-1000,offset=0,clockRTT=Infinity;
const leaves=read('goldLeaves',{}),leafTime=i=>Math.floor(maps[i].limit/2);
let jumpLeft=read('jumpLeft',false);
controls.classList.toggle('flipped',jumpLeft);
const earned=(i,f)=>f.d===0&&f.k<=leafTime(i)*60;
let challenge=null,pendingCreate='',inviteOnJoin=false;
const dayLabel=d=>d.slice(5).replace('-','月')+'日';
const dailyValue=r=>r.mode===2?r.score+' 分':(r.ms/1000).toFixed(2)+' 秒';
const dailyName=r=>r.dailyDate===challenge?.date?'今日挑战':dayLabel(r.dailyDate)+'挑战';
function recordDaily(r){
 const history=read('dailyRuns',{}),key=r.dailyDate,old=history[key],f=r.frame;
 const result={level:r.level,mode:r.mode,ms:Math.round(f.k*1000/60),score:f.score||0,falls:f.d};
 // Team score first in star mode. Equal scores are settled by time, then falls.
 if(old&&(old.score>result.score||old.score===result.score&&
    (old.ms<result.ms||old.ms===result.ms&&old.falls<=result.falls)))return;
 history[key]=result;put('dailyRuns',history)
}
function refreshDaily(d){
 if(!d||challenge?.date===d.date)return;
 challenge=d;
 if(me.screen==='home'){
    const area=$('#today');if(area)area.innerHTML=dailyCard();
    if(modal==='dailyScores')show('dailyScores')
 }
 // A room keeps the date chosen by its host even after the daily rotation.
 if(me.room?.daily){
    const label=$('#pinned-day');if(label)label.textContent=dailyName(me.room)
 }
}
const completed=i=>M.some((_,j)=>best[j+'-'+i]);

const bySlot=()=>me.room?.players.find(p=>p.slot===me.slot);
const isHost=()=>me.room?.solo||me.room?.owner===me.slot;
const pad=n=>String(n).padStart(2,'0');
const clock=sec=>`${pad(Math.floor(sec/60))}:${pad(Math.floor(sec%60))}`;
const fmt=ms=>(ms/1000).toFixed(1)+' 秒';
// In a mobile browser the visible rectangle can move independently of the layout viewport.
const viewport=window.visualViewport, safe=$('#safe');
let resizeFrame,settle,layoutWidth=0,orientation=false,lastBounds='';
function fit(){
 const css=getComputedStyle(safe),pad=key=>parseFloat(css[key])||0;
 const l=pad('paddingLeft'),t=pad('paddingTop');
 const width=viewport?.width||innerWidth,height=viewport?.height||innerHeight;
 const w=Math.max(1,width-l-pad('paddingRight')),h=Math.max(1,height-t-pad('paddingBottom'));
 // A keyboard can make a portrait phone temporarily wider than it is high.
 const typing=document.activeElement?.matches('input,textarea,select');
 if(!typing||!layoutWidth||Math.abs(layoutWidth-innerWidth)>60){
   orientation=h>w;layoutWidth=innerWidth
 }
 const x=(viewport?.offsetLeft||0)+l+(orientation?w:0),y=(viewport?.offsetTop||0)+t;
 const a=orientation?h:w,b=orientation?w:h;
 app.style.left=x+'px';app.style.top=y+'px';
 const bounds=[a,b,orientation,devicePixelRatio].join('/');
 if(lastBounds===bounds)return;
 lastBounds=bounds;app.classList.toggle('portrait',orientation);
 document.documentElement.style.fontSize=Math.min(a/1200,b/600)+'px';
 app.style.width=a+'px';app.style.height=b+'px';game.resize()
}
function refit(){
 cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(fit);
 // WebKit can report one last toolbar or keyboard change after its resize event.
 clearTimeout(settle);settle=setTimeout(fit,360)
}
fit();
for(const event of ['resize','orientationchange','pageshow','focusin','focusout'])window.addEventListener(event,refit);
for(const event of ['resize','scroll'])viewport?.addEventListener(event,refit,{passive:true});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refit()});
function stopZoom(e){if(e.cancelable)e.preventDefault()}
for(const event of ['gesturestart','gesturechange'])document.addEventListener(event,stopZoom,{passive:false});
document.addEventListener('touchmove',e=>{if(e.touches.length>1)stopZoom(e)},{passive:false});
let triedFull=false;
const fullscreen=()=>document.fullscreenElement||document.webkitFullscreenElement;
const fullIcon=()=>ic(fullscreen()?'minimize':'maximize');
function fullChanged(){
 refit();
 for(const el of app.querySelectorAll('[data-act="full"]')){
   const title=fullscreen()?'退出全屏':'进入全屏';
   el.setAttribute('aria-label',title);el.innerHTML=fullIcon()+(el.classList.contains('btn')?' '+title:'')
 }
}
for(const event of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(event,fullChanged);
async function toggleFull(automatic=false){
 triedFull=true;
 const root=document.documentElement;
 try{
   if(fullscreen()){
     if(!automatic)await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
     return
   }
   const enter=root.requestFullscreen||root.webkitRequestFullscreen;
   if(!enter||document.fullscreenEnabled===false)throw Error('unsupported');
   await enter.call(root,{navigationUI:'hide'});
   if(fullscreen()&&navigator.maxTouchPoints)try{await screen.orientation.lock('landscape')}catch{}
 }catch{
   if(!automatic)toast('浏览器未允许全屏，横放手机也能玩',3400)
 }finally{refit()}
}
function toast(s,ms=2400){
 let el=$('#toast');el.textContent=s;el.classList.add('on');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('on'),ms)
}
let audio;
function sound(what='click'){
 if(!sfx||!audio||audio.state!=='running')return;
 const o=audio.createOscillator(),g=audio.createGain(),n=audio.currentTime;
 const [a,b,d]=({click:[570,420,.06],jump:[295,780,.14],fruit:[840,1320,.22],fall:[340,85,.21],clear:[470,1180,.36],message:[620,820,.1]})[what];
 o.type=what==='fall'?'triangle':'sine';o.frequency.setValueAtTime(a,n);o.frequency.exponentialRampToValueAtTime(b,n+d);
 g.gain.setValueAtTime(.065,n);g.gain.exponentialRampToValueAtTime(.0001,n+d);o.connect(g);g.connect(audio.destination);o.start(n);o.stop(n+d)
}
function unlock(){if(sfx)try{audio??=new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume().catch(()=>{})}catch{}}
app.addEventListener('pointerdown',unlock,{passive:true});
function send(m){
 if(me.room&&['level','ready','start','retry','next','back','publish','kick'].includes(m.t)){
   m.round=me.room.round;
   if(m.t==='ready')m.value=!bySlot()?.ready
 }
 if(ws?.readyState===1){ws.send(JSON.stringify(m));return true}
 return false
}
function waiting(action){
 if(!online){plan=action;toast('正在连接小队…');return true}return false
}
function stats(){
 for(const el of document.querySelectorAll('.latency')){
    el.innerHTML=ic('wifi')+`<span>${online?(me.rtt?me.rtt+' ms':'在线'):'连接中'}</span>`;
    el.classList.toggle('slow',me.rtt>250)
 }
}
let hudFrame=0,hudFrom=null;
function clearPendingHud(){
 if(hudFrame)cancelAnimationFrame(hudFrame);
 hudFrame=0;hudFrom=null
}
function flushHud(){
 const old=hudFrom,m=me.frame;hudFrame=0;hudFrom=null;
 if(!m||!old||!me.room||me.room.phase!=='play')return;
 if(Array.isArray(m.gold)&&m.gold.length>old?.gold?.length||m.g&&!old?.g||m.stars&&m.stars.filter(Boolean).length>(old?.stars||[]).filter(Boolean).length)sound('fruit');else if(m.stage>old?.stage||m.toss===1||m.leaf>old?.leaf||m.aligned>old?.aligned||m.posted>old?.posted||m.beat>old?.beat||m.mirror?.join()!==old?.mirror?.join()||m.bell>old?.bell||m.light>old?.light)sound('message');else if(m.l&&!old?.l||m.cp>old?.cp)sound('message');else if(m.d>old?.d)sound('fall');
 hud()
}
function connect(){
 if(stale)return;
 previous=Date.now();
 let joining='';
 const socket=ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/live');
 socket.onopen=()=>{
    if(socket!==ws||stale)return;
    // Rebuild latency and prediction on the new route, especially after switching networks.
    samples.length=0;clockRTT=Infinity;me.baseRtt=me.rtt=0;
    previous=Date.now();
    send({t:'hello',workshop:1,road:2,wind:1,cap:1,chime:1,stripFrames:1,key:secret,name:me.name,skin:me.skin,ticket:read('ticket',''),pass});
    // WebSocket delivers commands in order. The server still validates the identity
    // before it handles join. Avoid spending an extra trip on a known invitation.
    if(desired&&/^[A-HJ-NP-Z2-9]{8}$/.test(desired)){
       if(send({t:'join',code:desired,explicit:explicitJoin}))joining=desired
    }
    ping()
 };
 socket.onmessage=e=>{
    if(socket!==ws)return;
    previous=Date.now();const m=JSON.parse(e.data);
    if((m.t==='hello'||m.t==='pong')&&m.daily)refreshDaily(m.daily);
    if(m.t==='pong'){
        const rtt=Date.now()-m.ts;
        if(rtt>0&&rtt<8000){
          if(m.now&&rtt<clockRTT){offset=m.now-(Date.now()-rtt/2);clockRTT=rtt}
          samples.push(rtt);if(samples.length>9)samples.shift();
          const sorted=samples.slice().sort((a,b)=>a-b);
          me.rtt=sorted[Math.floor(sorted.length/2)];me.baseRtt=sorted[0];stats()
        }return
    }
    if(m.t==='grant'){
       put('ticket',m.ticket);me.creator=true;pass='';
       if(modal==='auth'){const act=pendingCreate;closeModal();if(act==='relay')chooseRelay();else if(act==='trip')openTrip();else goCreate(act==='daily')}return
    }
    if(m.t==='hello'){
       me.rally=m.rally===1;
       if(m.v&&m.v<3){$('#net').textContent='游戏正在更新，请稍后刷新';return}
       if(m.now&&!Number.isFinite(clockRTT))offset=m.now-Date.now();me.creator=m.creator;pass='';backoff=450;online=true;me.paused=!!desired;$('#net').textContent='';stats();
       if(desired||joining||plan)cancelTry();else tryReady();
       if(desired){if(!joining)send({t:'join',code:desired,explicit:explicitJoin})}
       else if(plan){let a=plan;plan='';action(a)}
       return
    }
    if(m.t==='error'){
       showLink=inviteOnJoin=false;
       if(m.tag==='journey'||m.tag==='auth'||drillBusy==='start')returnToBench=false;
       unlockDrill();
       if(m.tag==='join'||me.screen==='joining'&&online&&!m.tag){
          me.paused=false;desired='';sessionStorage.removeItem('sprout.room');me.room=null;me.screen='home';render();show('join')
       }else if(m.tag==='auth')show('auth');
       toast(m.msg);return
    }
    if(m.t==='seat'){
       cancelTry();
       if(drillBusy==='start'&&m.solo&&requestTrip?.drill){
          try{sessionStorage.setItem('sprout.section',JSON.stringify({...requestTrip.drill,code:m.code}))}catch{}
       }
       explicitJoin=false;game.halt();me.slot=m.slot;me.seq=0;desired=m.code;if(!m.solo)localStorage.setItem('sprout.seat.'+desired,secret);sessionStorage.setItem('sprout.room',m.code);closeModal();return
    }
    if(m.t==='replaced'){stale=true;$('#net').textContent='此席位已在另一个页面打开';return}
    if(m.t==='kickResult'){
       if(modal==='manage'||modal==='confirmKick')closeModal();
       toast(m.count?'已移出 '+m.count+' 位队友':'队伍有变化，没有移出队友');return
    }
    if(m.t==='left'){
        let restore=false;
        if(me.room?.drill&&!returnToBench){
           try{restore=JSON.parse(sessionStorage.getItem('sprout.section'))?.code===me.room.code}catch{}
        }
        if(!restore)sessionStorage.removeItem('sprout.section');
        unlockDrill();explicitJoin=false;clearMoves();game.halt();
        if(m.kicked){localStorage.removeItem('sprout.seat.'+desired);showLink=inviteOnJoin=false}
        clearPendingHud();
        desired='';sessionStorage.removeItem('sprout.room');me.room=null;me.frame=null;me.screen='home';me.slot=0;me.bubbles={};me.paused=false;
        closeModal();
        if(!m.kicked&&(returnToBench||openAfterLeave||restore)){
           const action=restore?'wbRestoreSection':openAfterLeave||'wbResume';
           openAfterLeave='';returnToBench=false;requestTrip=null;
           me.screen='modes';render();builder(action);return
        }
        render();
        if(m.kicked){toast('房主已将你移出房间',3200);return}
        return
    }
    if(m.t==='mark'){
        const left=Math.min(3500,m.until-Date.now()-offset);
        if(m.round===me.room?.round&&m.slot!==me.slot&&left>120&&m.until>(me.marks[m.slot]?.expires||0)){
          me.marks[m.slot]={...m,expires:m.until,until:performance.now()+left};sound('message')
        }
        return
    }
    if(m.t==='say'){
        me.bubbles[m.slot]={text:m.text,until:performance.now()+4200};sound('message');
        if(m.text.length>18)toast((me.room?.players.find(p=>p.slot===m.slot)?.name||'队友')+' · '+m.text,4100);
        return
    }
    if(m.t==='rallied'&&m.round===me.room?.round){
       if(m.slot===me.slot){if(modal==='tripInfo')closeModal();clearMoves();game.halt()}
       toast((m.slot===me.slot?'已回队':m.slot+'P 已回队')+' · 第 '+m.flag+' 格');return
    }
    if(m.t==='scores'){if(modal==='scores')rank(m.scores);return}
    if(m.t==='state'){
       clearPendingHud();
       if(modal==='boot')closeModal();
       const prev=me.room,selecting=me.screen==='modes'&&m.phase==='room'&&prev?.level===m.level&&prev?.mode===m.mode&&m.owner===me.slot,changed=prev?.round!==m.round||prev?.phase!==m.phase;
       me.room=m;if(m.solo)me.slot=m.pilot||1;me.paused=m.phase==='play'&&m.players.some(p=>!p.online);
       if(selecting&&!me.submitted){game.frame(m.frame,true);return}
       me.submitted=false;mode=m.mode;level=m.level;
       if(me.paused)clearMoves();
       me.screen=m.phase==='room'?'room':'play';
       if(changed){closeModal();clearMoves();me.bubbles={};me.marks={}}
       const reuse=m.drill&&prev?.drill&&m.code===prev.code&&m.phase==='play'&&prev.phase==='play'&&!!$('.section-tools');
       if(drillBusy!=='leave')unlockDrill();
       game.frame(m.frame,true);
       if(reuse){
          for(const el of document.querySelectorAll('.single-bar button'))el.classList.toggle('active',el.dataset.act==='pilot'+m.pilot);
          hud()
       }else render();
       if(modal==='manage')teamPanel();
       if(modal==='confirmKick'&&!canManage())closeModal();
       if((changed||!modal)&&(m.phase==='won'||m.phase==='lost')){
          if(m.journey||m.solo){sound(m.phase==='won'?'clear':'fall')}
          else if(m.phase==='won'){
             let id=mode+'-'+level,ms=Math.round(m.frame.k*1000/60);
             if(m.daily&&m.dailyDate)recordDaily(m);
             if(earned(level,m.frame)&&!leaves[id]){
               leaves[id]=true;put('goldLeaves',leaves)
             }
             best[id]=mode===2?Math.max(best[id]||0,m.frame.score):Math.min(best[id]||Infinity,ms);put('best',best);sound('clear')
          }else sound('fall');
          show('result')
       }else if(changed&&m.phase==='play')sound('message');
       else if(prev&&m.players.length>prev.players.length)toast(m.players.at(-1).name+' 加入了小队');
       if(m.journey&&m.phase==='room'&&isHost()){
          if(showLink&&!m.private){showLink=false;show('invite')}
       }
       if(inviteOnJoin){
          inviteOnJoin=false;
          if(m.phase==='room'&&(m.daily||m.relay)&&isHost()&&m.players.length===1)show('invite')
       }
       if(!me.paused&&me.dir)move(true);
       return
    }
    if(m.t==='f'&&me.room){
       if(me.room.phase==='play'&&m.k<me.frame.k)return;
       if(!hudFrame&&me.room.phase==='play'){
          hudFrom=me.frame;hudFrame=requestAnimationFrame(flushHud)
       }
       if(m.r)[m.d,m.cp,m.hp,m.gold,m.gates,m.locks,m.safe,m.b,m.l,m.g,m.m]=m.r;
       game.frame(m)
    }
 };
 socket.onclose=()=>{
    if(socket!==ws||stale)return;
    socket.onopen=socket.onmessage=socket.onclose=null;
    if(socket.readyState<2)socket.close();
    if(drillBusy==='start'&&!me.room)returnToBench=false;
    unlockDrill();clearPendingHud();showLink=inviteOnJoin=false;game.halt();online=false;me.paused=true;clearMoves();stats();syncCrew();$('#net').textContent=desired?'连接中断，正在回到房间…':'正在重新连接…';
    clearTimeout(again);again=setTimeout(connect,desired&&backoff===450?160:backoff);backoff=Math.min(4000,backoff*1.65)
 };
}
function ping(){pingAt=Date.now();send({t:'ping',ts:pingAt})}
// A half-open connection can stall before hello or during the closing handshake.
function checkLink(){
 if(!ws||stale||!ws.onclose)return;
 const silence=Date.now()-previous;
 const playing=online&&me.room?.phase==='play'&&!me.paused&&!document.hidden;
 // Healthy play sends a full snapshot at least every 200 ms, even at rest.
 const limit=playing?Math.max(3900,Math.min(8500,(me.rtt||250)*3+900)):8500;
 if(silence>limit){ws.onclose();return}
 if(playing&&silence>1650&&Date.now()-pingAt>1250)ping();
 if(ws.readyState===1&&Date.now()-pingAt>=2500)ping()
}
setInterval(checkLink,900);
// A browser can report 'online' with the old, half-open socket still attached.
let recovery=0;
window.addEventListener('online',()=>{
 if(stale||!ws)return;
 clearTimeout(recovery);
 if(ws.readyState>1){
    if(ws.onclose)ws.onclose();
    clearTimeout(again);connect();return
 }
 if(ws.readyState!==1)return;
 const current=ws,seen=previous;
 ping();
 recovery=setTimeout(()=>{
    if(current===ws&&!stale&&previous===seen&&current.onclose)current.onclose()
 },3000)
});
function resumeLink(){
 if(stale||document.hidden)return;
 if(desired&&ws?.readyState>1){if(ws.onclose)ws.onclose();clearTimeout(again);connect();return}
 pingAt=0;checkLink()
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearMoves();else resumeLink()});
window.addEventListener('pageshow',e=>{if(e.persisted)resumeLink()});
const network=()=>`<span class="latency"></span>`;
const gear=()=>act('full',fullIcon(),'circle',fullscreen()?'退出全屏':'进入全屏');
const pack=i=>i>=core?1:0;
const total=i=>pack(i)?maps.length-core:core;
const count=(idx=level)=>maps.filter((_,i)=>pack(i)===pack(idx)&&completed(i)).length;
const finale=i=>i===core-1||i===maps.length-1;
function dailyCard(){
 if(!challenge)return '<span class="day-load">今日挑战 · 正在连接…</span>';
 const d=challenge,run=read('dailyRuns',{})[d.date];
 return `<div class="day-info"><b>${ic('flag')}今日挑战</b><span>${maps[d.level].name} · ${M[d.mode]}</span></div>
    ${act('dailyScores',run?ic('trophy')+dailyValue(run):'我的成绩','day-best','我的挑战成绩')}
    ${act('dailyStart','组队挑战','day-start','组队挑战')}`
}
function home(){
 return `<div class="profile wood">${act('profile',av(me.skin),'profile-av','修改昵称')}<div>${act('profile',esc(me.name)+ic('pencil'),'nickname','修改昵称')}<p>${ic('star')} ${pack(level)?'番外':'已通关'} ${count()} / ${total(level)}</p></div></div>
 <div class="banner wood">${act('modes',pic(0)+'<b>玩法</b>','mode-map')}${act('modes',`<strong>芽芽小队</strong><small>${modeName(mode)} · ${pack(level)?'番外 '+(level-core+1):level+1} / ${total(level)}</small>`,'title-btn')}${act('startHome','开始<br>游戏','sun','开始游戏')}</div>
 <div class="topright">${network()}${gear()}</div>
 <section id="today" aria-label="今日挑战">${dailyCard()}</section>
 <aside class="missions"><div>${act('tab0','闯关目标',tab===0?'sel':'')}${act('tab1','队伍',tab===1?'sel':'')}</div>
 <section>${tab===0?maps.map((l,i)=>[l,i]).filter(([,i])=>Math.floor(i/4)===Math.floor(level/4)).map(([l,i])=>`<p class="${completed(i)?'done':''}">${ic(completed(i)?'circle-check':'leaf')}${l.name}<span>${completed(i)?'已通关':i===level?'当前':'未通关'}</span></p>`).join(''):`<p>${ic('users-round')} 邀请 1 至 7 位好友</p>${act('create','创建房间','sm')}${act('join','输入邀请码','sm')}`}</section></aside>
 <div class="rail">${tool('settings','设置',pic(6))}${tool('skins','皮肤',pic(3))}${tool('guide','玩法指南',pic(5))}${tool('scores','战绩',pic(4))}</div>
 <nav class="dock wood">${tool('single','单人试玩',av((me.skin+1)%8))}${tool('modes','选玩法',pic(8))}${tool('buildHome','造关',ic('pencil'))}${tool('create','建房',pic(1))}${tool('join','搜房',pic(2))}${tool('profile','我的',av(me.skin))}</nav>`
}
function modes(){
 const levels=maps.map((m,i)=>[m,i]).filter(([,i])=>Math.floor(i/8)===chapter);
 return `<div class="modepage"><header>${act(me.room?'roomReturn':'home',ic('x'),'close-mode','关闭玩法')}<h1>${me.room?'选择关卡':'玩法'}</h1>
 ${act('relayPick',ic('flag')+' 接力闯关','relay-pick')}${act('longMode',ic(mode===5?'check':'map')+' 长线合作','relay-pick long-pick'+(mode===5?' chosen':''))}${me.room?'':act('wbHome',ic('map')+' 长途探险','relay-pick trip-pick')+act('wbNew',ic('pencil')+' 造关工坊','relay-pick bench-pick')}<div class="mode-status">${ic('users-round')} 2–8 人 ${ic('star')} ${count(chapter*8)} / ${total(chapter*8)}</div>${network()}${gear()}</header>
 <aside><h2>地图册</h2>${chapters.map((n,i)=>act('page'+i,`<b>${n}</b><small>${['01 – 08','09 – 16','17 – 20'][i]}</small>`,'chapter '+(chapter===i?'sel':''))).join('')}
 ${act('shuffle',ic('rotate-ccw')+' 随机选关','shuffle')}
 ${challenge?act('dailyStart',ic('flag')+' 今日挑战','day-pick'):''}
 <div class="side-actions">${me.room?act('roomReturn',ic('arrow-left')+' 返回房间','sm'):tool('create','建房',pic(1))+tool('join','搜房',pic(2))}</div></aside>
 <article><h2>选择玩法</h2><div class="featured">${M.map((n,i)=>act('mode'+i,`<i class="team team${i}"></i><span>${n}</span>${i===mode?'<b>'+ic('check')+'</b>':''}`,'feature feature'+i+(i===mode?' selected':''))).join('')}</div>
 <h2 class="level-h">${chapters[chapter]} <small>${rules[mode]}</small>${me.room?'':act('wbVoyages',ic('map')+' 长图挑战 '+ic('chevron-right'),'pick-voyage')}</h2>
 <div class="level-grid${chapter===2?' trails':''}">${levels.map(([m,i])=>act('pick'+i,`<span><em>${pad(i+1)}</em>${m.name}</span><small>${mode===5?'连续长图 · 双人机关':mode===1?(chapter===2?m.tag+' · ':'')+m.limit+' 秒':m.tag}</small>${leaves[mode+'-'+i]?`<i class="gold-leaf" aria-label="已获金叶">${ic('leaf')}</i>`:best[mode+'-'+i]?ic('star'):''}`,'level-card land'+i+(level===i?' selected':''))).join('')}</div>
 </article></div>`
}
function canManage(){
 return !!(me.room&&!me.room.solo&&isHost()&&me.room.players.length>1&&me.room.players.some(p=>p.member))
}
function offlineNames(){
 const players=me.room.players.filter(p=>!p.online);
 return players.length>2?players.length+' 位队友':players.map(p=>esc(p.name)).join('、')
}
function manageButton(){
 const n=me.room.players.filter(p=>!p.online).length;
 return act('manage',ic('users-round')+' 管理队友'+(n?' · '+n+' 离线':''),'manage-team')
}
let kickSelection=null;
function teamPanel(){
 if(!canManage())return closeModal();
 clearMoves();modal='manage';kickSelection=null;
 const others=me.room.players.filter(p=>p.slot!==me.slot).sort((a,b)=>a.slot-b.slot);
 const count=others.filter(p=>!p.online).length;
 const rows=others.map(p=>`<div class="mate ${p.online?'':'absent'}">${av(p.skin)}<div><b>${p.slot}P · ${esc(p.name)}</b><small>${p.online?'在线':'离线'}</small></div>${act('dismiss'+p.slot,'移出','dismiss','移出 '+p.slot+'P '+esc(p.name))}</div>`).join('');
 panel('管理队友',`<div class="mates">${rows}</div>${count?btn('clearOffline','清理离线队友（'+count+'）','alt'):''}`,'team-panel'+(others.length>1?' several':''))
}
function askKick(slot){
 if(!canManage())return closeModal();
 const selected=me.room.players.filter(p=>p.slot!==me.slot&&(slot?p.slot===slot:!p.online));
 if(!selected.length)return teamPanel();
 kickSelection={round:me.room.round,targets:selected.map(({slot,member,online})=>({slot,member,online}))};
 const who=slot?selected[0].slot+'P · '+esc(selected[0].name):selected.length+' 位离线队友';
 const note=me.room.phase==='room'?'':me.room.relay?'全队将返回房间，已完成的接力用时保留。':me.room.journey?'全队将返回房间，保留已到达的营地。':'本局会结束，全队返回房间。';
 modal='confirmKick';
 panel('确定移出'+(slot?'队友':'离线队友')+'？',`<h3>${who}</h3><p>${note}移出后不会自动回房，仍可通过原邀请重新加入。</p><div class="row">${btn('manage','取消','alt')}${btn('kickConfirm','确认移出')}</div>`,'wide')
}
function room(){
 const r=me.room,p=bySlot(),n=r.players.length,h=isHost(),all=n>=2&&r.players.every(p=>p.ready&&p.online);
 const seats=Math.min(8,Math.max(n>4?8:n>2?4:2,...r.players.map(p=>p.slot)));
 let slots='';
 for(let i=1;i<=seats;i++){
   let q=r.players.find(p=>p.slot===i);
   slots+=q?`<div class="seat ${q.online?'':'off'}">${av(q.skin)}<div><strong>${esc(q.name)}</strong><small>${q.slot===r.owner?'房主 · ':''}${q.online?(q.ready?'已准备':'待准备'):'掉线'}</small></div>${q.ready&&q.online?ic('check'):''}</div>`:act('invite',ic('plus')+' 邀请队友','seat empty')
 }
 return `<div class="room-top">${act('exit',ic('arrow-left'),'circle','离开房间')}${av(p.skin)}<div><b>${esc(p.name)}</b><small>${h?'房主':'队员'} · ${me.slot}P</small></div></div>
 <div class="topright">${network()}${gear()}</div>
 <div class="roompanel"><h1>${r.relay?act('relayInfo',ic('timer')+(r.relay.times.length===3?'接力完成':'接力 '+(r.relay.leg+1)+'/3')+ic('chevron-right'),'relay-chip','查看接力用时')+' · ':''}${r.daily?`<span id="pinned-day">${dailyName(r)}</span> · `:''}${mode===5?'长线合作':r.journey?(r.private?'私密探险':r.journey.v===2?'自建长图':'长途探险'):M[mode]}</h1><section class="room-box"><header>${r.private?act('invite',ic('link')+' 生成邀请','code'):act('copycode','房间号 <strong>'+r.code+'</strong>'+ic('copy'),'code','复制房间号')}${canManage()?manageButton():`<span>${ic('lock-keyhole')} ${r.private?'仅自己':'仅邀请'}</span>`}</header><div class="slots ${seats>4?'many':''}">${slots}</div></section>
 ${act(r.journey&&mode!==5?'tripInfo':h?'choose':'guide',ic('flag')+(r.journey?esc(r.journey.name)+' · '+(r.journey.v===2?(r.journey.exit-r.journey.start)+' 格':r.journey.zones.length+' 区'):`${level+1} · ${maps[level].name}`)+(h?ic('chevron-right'):''),'map-button',r.journey&&mode!==5?'探险进度':h?'选择关卡':'关卡玩法')}</div>
 <div class="room-left">${tool('invite','分享房间',ic('share-2'))}${tool('chat','聊天频道',ic('message-circle-more'))}</div>
 <div class="room-right">${tool('settings','设置',ic('settings'))}${tool('sound',sfx?'静音':'开声音',ic(sfx?'volume-2':'volume-x'))}${tool('skins','皮肤',ic('shirt'))}</div>
 <div class="room-actions">${r.private?act('invite','生成邀请','room-btn go'):h?act('start',r.journey&&r.frame.cp?'继续探险':r.relay?.times.length===3?'再跑三关':r.relay?.times.length?'继续接力':'开始游戏','room-btn '+(all?'go':'')):act('ready',p.ready?'取消准备':'准备','room-btn '+(!p.ready?'go':''))}${r.private?act('exit','离开房间','room-btn'):act('invite','邀请好友','room-btn')}</div>
 ${act('chat',ic('message-circle-more'),'chat-foot','发送消息')}`
}
function play(){
 const route=me.room.journey;
 return `<div class="play-left">${act('pause',ic('pause'),'circle','游戏菜单')}<div class="stage-name"><small>${me.room.relay?'接力 '+(me.room.relay.leg+1)+'/3 · ':''}${me.room.daily?`<span id="pinned-day">${dailyName(me.room)}</span> · `:''}${me.room.drill?'分段练习 · '+me.room.drill.from+' 格':route?.v===2?(mode===5?'长线合作 · 第 '+(level+1)+' 关':'自建长图 · '+(route.exit-route.start)+' 格'):route?'区域 '+(me.frame.z+1)+' / '+route.zones.length:'第 '+(level+1)+' 关'}</small><b>${route?esc(route.name):maps[level].name}</b></div></div>
 <div class="objective" id="hint"></div>${mode>=2||route?'<div class="starline" id="starline"></div>':''}
 <div class="play-right"><div class="time">${ic('timer')}<b id="clock"></b></div>${network()}${act('settings',ic('settings'),'circle','设置')}</div>
 ${me.room.drill?`<div class="section-tools">${act('drillBack',(me.room.drill.voyage!=null?ic('map')+' 回选关':ic('pencil')+' 回编辑'),'section-back',drillReturn()) }${act('drillRetry',ic('rotate-ccw')+' 重试','section-reset','重试本段')}</div>`:''}
 ${me.room.solo?singleBar():''}
 <div class="play-foot">${me.room.solo?'':act('chat',ic('message-circle-more'),'circle','聊天')+act('markHelp',ic('flag'),'circle','队伍信号和指路')}${me.room.relay||route?act(route?'tripInfo':'relayInfo',ic('users-round')+'<b id="progress"></b>'+ic('chevron-right'),'crew-button',route?'查看探险进度':'查看接力队伍和用时'):'<span id="progress"></span>'}${isHost()&&!me.room.solo?act('confirmRetry',ic('rotate-ccw'),'circle','重新开始'):''}</div>
 ${me.paused?`<div class="waiting">${ic('wifi')} <span>等 ${offlineNames()} 重新连接</span>${canManage()?manageButton():''}</div>`:''}`
}
function hud(){
 if(me.screen!=='play'||!$('#hint'))return;
 const f=me.frame,m=maps[level],done=f.p.filter(p=>p[6]).length;
 if(me.room.solo){
    for(const p of f.p){const b=$('[data-act="pilot'+p[0]+'"]');if(b)b.classList.toggle('inside',!!p[6])}
 }
 if(me.room.journey?.v===2)return roadHud(f);
 if(me.room.journey)return tripHud(f);
 let msg=m.hint;
 const stars=f.stars?.filter(Boolean).length||0;
 if(f.l&&f.g&&mode===2&&stars<3){
    msg=f.stars.filter(x=>x===me.slot).length>=2?'你已收集两颗，请队友摘星！':'跳起来摘星，每人最多两颗'
 }else if(f.l&&f.g)msg=done?'等队友一起进门':'门开啦，一起去出口！';
 else if(f.l)msg=level===3?'一人站在金果下，队友踩肩再跳':'跳起来摘到金果';
 else if(m.kind==='bloom'){
   const side=f.gardeners.indexOf(me.slot);
   msg=f.pour?'站稳，正在浇水　'+Math.floor(f.pour/m.hold*100)+'%':!f.stage?'两人分开，分别踩住左右水阀':side>=0?'花开了！你去踩'+(side?'左':'右')+'边的水阀':'换人踩阀，让第二朵花开放'
 }
 else if(m.kind==='catch'){
   const from=f.stage?'右':'左',to=f.stage?'左':'右';
   msg=f.toss?(me.slot===f.server?'等队友在'+to+'圈接球':'站稳在'+to+'圈，接住彩球！'):(f.stage?'接到了！':'')+from+'圈跳起抛球，'+to+'圈站稳接球'
 }
 else if(m.kind==='forge'){
   msg=f.crew?(me.slot===f.crew?'守住 '+(f.stage+1)+' 号底座，等队友敲钉':'去 '+(f.stage+2)+' 号位置，跳起撞铆钉'):'一人站稳 '+(f.stage+1)+' 号底座，队友去 '+(f.stage+2)+' 号'
 }
 else if(m.kind==='launch'){
   msg=f.stage?'发射成功！落地后全队过桥':f.charge.some(Boolean)?(f.pilots.includes(me.slot)?'站稳不要动，等另一边落地':'快在'+(f.charge[0]?'右':'左')+'台原地跳一下！'):'各站一座发射台，原地跳一下再落回台上'
 }
 else if(m.kind==='wind')msg=f.p.some(x=>x[9])?'顺风飞行中，落地后自动搭桥':f.m?'风道已启动，走到蓝色风扇上':m.hint;
 else if(m.kind==='lantern')msg=!f.light?'左边取灯，两人在拱门下碰面':f.light===1?`${f.holder}P 拿着灯，到拱门下交给队友`:`接灯成功！${f.holder}P 去点亮桥头灯座`;
 else if(m.kind==='ferry')msg=f.crew>=2?'木筏出发啦，站稳别跳！':f.crew?'再来一人站上木筏！':m.hint;
 else if(m.kind==='bell'){
    const next=m.sequence[f.bell];
    msg=`${f.last===me.slot?'换队友':'跳起来'}撞 ${next} 号铃　${m.sequence.map((v,i)=>i<f.bell?'✓':v).join(' · ')}`
 }
 else if(m.kind==='drum')msg=f.k-f.beat<56?'弹起来啦！空中接住金果':m.hint;
 else if(m.kind==='cart')msg=f.crew>=2?'继续按住向右，一起推到旗子下':f.crew?'还差一人，站在车左边按住向右':m.hint;
 else if(m.kind==='prism')msg=f.mirror[0]!==1?'跳撞左镜，直到光线向右':f.mirror[1]!==2?'换人撞右镜，让光线向上':'两面镜子要由不同队友调好';
 else if(m.kind==='lift')msg=f.height>=184?'吊篮到顶，跳起来摘果！':f.height?'踩稳踏板，等吊篮升到顶':m.hint;
 else if(m.kind==='lotus')msg=f.m?`跳向第 ${f.leaf+1} 片荷叶　${f.leaf} / 3`:m.hint;
 else if(m.kind==='post'){
    let i=f.mail.indexOf(me.slot);
    msg=i>=0&&!(f.posted&(1<<i))?(i?'拿蓝信去最左边的蓝信箱':'拿红信去右边的红信箱'):f.mail.includes(0)?'两人分开跳起取信，送到同色信箱':'带信的队友走到同色信箱'
 }
 else if(m.kind==='bubble')msg=f.m?'从岸边起跳，在气泡中再次跳跃游过海沟':m.hint;
 else if(m.kind==='orbit'){
    let green=Math.abs(f.angle-m.targets[f.aligned])<=37;
    msg=f.last===me.slot?'换人！你去踩住左边的踏板':!f.m?'一人踩左踏板，队友去右边的星盘下':green?'亮绿灯了，跳起来撞星盘！':`等星针进入绿色区域再跳　${f.aligned} / 2`
 }
 else if(level===2&&f.b)msg='别松开！队友去踩对岸踏板';
 else if(f.m)msg='保持站位，等队友踩亮另一块踏板';
 if(mode>=2&&$('#starline')){
   let l=$('#starline'),text=`★ ${stars}/3　♥ ${Math.max(0,3-f.d)}/3`;
   if(mode===3)text='剩余跳跃 '+Math.max(0,f.quota-f.jumps)+' / '+f.quota;
   if(mode===4){
     text=f.finishAt?'进门倒计时 '+(Math.max(0,f.finishAt-f.k)/60).toFixed(1)+' 秒':'首人进门后，8 秒内集合';
     if(f.l&&f.g&&!f.finishAt)msg='先在门左边等齐，再一起进门';
     l.classList.toggle('urgent',!!f.finishAt&&f.finishAt-f.k<180)
   }
   if(l.textContent!==text)l.textContent=text
 }
 if(me.room.relay&&me.room.phase==='play'&&done){
   const remaining=f.p.filter(p=>!p[6]);
   if(!remaining.some(p=>p[0]===me.slot)){
     if(!app.classList.contains('watching')){clearMoves();app.classList.add('watching')}
     msg=remaining.length===1?`你已进门 · 点地图给 ${remaining[0][0]}P 指路`:`你已进门 · 还有 ${remaining.length} 人在路上`
   }else if(remaining.length===1)msg='还差你啦，快去出口！'
 }
 if(me.room.solo&&f.p.find(p=>p[0]===me.slot)?.[6]&&done<f.p.length)msg='切换到队友，或点「一起」把大家带到门口';
 if(me.room.relay&&me.room.phase==='won')msg='全队到齐！';
 const update=(id,txt)=>{let el=$(id);if(el&&el.textContent!==txt)el.textContent=txt};
 update('#hint',msg);update('#clock',clock(mode===1?Math.max(0,Math.ceil(m.limit-f.k/60)):Math.floor(f.k/60)));
 update('#progress',`金果 ${f.g}/1  ·  进门 ${done}/${f.p.length}`);
 if(modal==='relayInfo'||modal==='result')syncCrew(done)
}
function render(){
 $('#loading')?.remove();
 app.dataset.screen=me.screen;app.classList.remove('watching');
 ui.innerHTML=({home,room,modes,play})[me.screen]();
 stats();hud();bindControls();if(me.screen==='room')syncCrew()
}
let returnFocus=null;
function panel(title,body,cls='',close=true){
 if(!overlay.firstChild)returnFocus=document.activeElement;
 ui.inert=controls.inert=true;
 overlay.innerHTML=`<div class="shade"><section class="dialog ${cls}" role="dialog" tabindex="-1" aria-modal="true" aria-label="${title}">${close?act('close',ic('x'),'close','关闭'):''}<h2>${title}</h2>${body}</section></div>`;
 overlay.querySelector('.dialog').focus({preventScroll:true})
}
overlay.addEventListener('keydown',e=>{
 if(e.key!=='Tab')return;
 const nodes=overlay.querySelectorAll('button:enabled,input:enabled,select:enabled');
 const first=nodes[0],last=nodes[nodes.length-1];
 if(!first){e.preventDefault();return}
 if(e.shiftKey&&(document.activeElement===first||document.activeElement.matches('.dialog'))){
    e.preventDefault();last.focus()
 }else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
});
const btn=(a,t,cls='')=>act(a,t,'btn '+cls);
const help=()=>`<div class="help"><p>${ic('users-round')}<span>2–8 人。房主建房，朋友用链接或邀请码加入，准备后由房主开始。</span></p><p>${ic('gamepad-2')}<span>按 A / D 或方向键移动，按空格、W 或 ↑ 跳跃。手机按住方向滑动换向，另一指按 JUMP。点地图就能指路。</span></p><p>${ic('sprout')}<span>${me.room?.journey?.v===2?'经过绿旗保存位置，掉落后从最近的旗子重来。所有人都到达终点才会通关。':maps[level].hint+'。'+rules[mode]+'。'}</span></p><p>${ic('leaf')}<span>金叶挑战 · 全队零落水，在 ${leafTime(level)} 秒内过关。原有 16 枚，番外另有 4 枚。</span></p></div>${btn('close','知道了')}`;
let relayStart=0,relayMode=0;
const relayTime=n=>(n/100).toFixed(2)+' 秒';
const relayNames=r=>maps.slice(r.start,r.start+3).map(m=>m.name).join(' → ');
const choice=(items,current)=>items.map((txt,i)=>`<option value="${i}" ${i===current?'selected':''}>${txt}</option>`).join('');
function relayRoute(){
 const run=me.room?.relay;
 panel('接力闯关',`<div class="route-fields">
   <label>起点<select id="route-start">${choice(maps.slice(0,-2).map((m,i)=>pad(i+1)+' · '+m.name),relayStart)}</select></label>
   <label>玩法<select id="route-mode">${choice(M,relayMode)}</select></label>
 </div><div class="route-preview" aria-live="polite">${routePreview()}</div>
 <p>${run?.times.length?'换路线后，这次接力的用时会清空。':'原队连闯三关，只计每关成功通关的时间。'}</p>
 <div class="row">${btn('close','取消','alt')}${btn('relayConfirm',me.room?'选定路线':'组队接力')}</div>`,'relay-sheet')
}
function routePreview(){
 return [0,1,2].map(i=>`<div class="route-tile land${i+relayStart}"><small>第 ${i+1} 棒</small><b>${maps[i+relayStart].name}</b></div>`).join('')
}
overlay.addEventListener('change',e=>{
 if(e.target.id==='solo-map')$('#solo-style').style.display=/^[jv]/.test(e.target.value)?'none':'';
 if(e.target.id==='route-start'){relayStart=+e.target.value;$('.route-preview').innerHTML=routePreview()}
 if(e.target.id==='route-mode')relayMode=+e.target.value
});
// Slot numbers survive reconnects and can have gaps. Only update the open board
// when a new room snapshot arrives or someone crosses the door.
function syncCrew(done=me.frame?.p.filter(p=>p[6]).length){
 const el=$('#relay-crew'),r=me.room;
 if(!el||(!r?.relay&&!r?.journey)||(el.snapshot===r&&el.arrived===done&&el.online===online))return;
 el.snapshot=r;el.arrived=done;el.online=online;
 const players=[...r.players].sort((a,b)=>a.slot-b.slot),waiting=!online||players.some(p=>!p.online);
 const count=$('#relay-count');if(count)count.textContent=players.length+' 人';
 el.style.setProperty('--cols',Math.min(players.length,4));
 el.innerHTML=players.map(p=>{
    const mine=p.slot===me.slot,host=p.slot===r.owner,offline=!p.online||(mine&&!online);
    const arrived=me.frame.p.some(a=>a[0]===p.slot&&a[6]);
    const ready=r.phase==='room'?p.ready:arrived;
    const status=offline?'掉线':r.phase==='room'?(ready?'就绪':'等候'):arrived?'进门':r.phase==='lost'?'未到':'路上';
    const label=esc(`${p.slot}P ${p.name}${mine?'（我）':''}${host?' 房主':''} · ${status}`);
    return `<div class="crew-member ${offline?'crew-offline':ready?'crew-ready':''}" title="${label}" role="group" aria-label="${label}">
      <i>${av(p.skin)}${host?ic('crown'):''}</i><b>${players.length>2?(mine?'我':p.slot+'P'):p.slot+'P · '+(mine?'我':esc(p.name))}</b><span class="crew-state">${status}</span></div>`
 }).join('');
 for(const button of overlay.querySelectorAll('[data-act=next],[data-act=retry]')){
   button.disabled=waiting;
   button.dataset.normal??=button.textContent;
   button.textContent=waiting&&(button.dataset.act==='next'||r.phase==='lost'||r.journey)?'等队友重连':button.dataset.normal
 }
}
function relayBoard(result){
 const r=me.room,run=r.relay,f=me.frame,won=r.phase==='won',failed=r.phase==='lost',done=run.times.length===3;
 const title=done?'接力完成！':failed?'再试第 '+(run.leg+1)+' 棒':won?'第 '+(run.leg+1)+' 棒完成！':'接力进度';
 const summary=failed?['','时间到啦','落水机会用完了','跳跃次数用完了','进门超时'][r.mode]:
   (r.mode===2&&won?f.score+' 分':r.mode===3&&won?'跳跃 '+f.jumps+' / '+f.quota:r.mode===4&&won?'集合 '+Math.max(0,(f.k-f.finishAt+480)/60).toFixed(1)+' 秒':'<span id="relay-count"></span>');
 const rows=[0,1,2].map(i=>{
   const n=run.start+i,ms=run.times[i],now=run.leg===i;
   return `<div class="leg-row ${ms?'leg-done':now?'leg-current':''}"><i class="leg-thumb land${n}"></i>
     <span>${pad(n+1)} · ${maps[n].name}</span>
     <strong>${ms?relayTime(ms):now?(failed?'待重试':r.phase==='play'?'进行中':'待出发'):'—'}</strong></div>`
 }).join('');
 const actions=!result?btn('close','返回'):isHost()?
    `<div class="row">${btn('retry',won?'重跑本关':'重试本关',won?'alt':'')}${won?btn('next',done?'再跑三关':'下一棒'):''}</div>${act('back','返回房间','linkbtn')}`:
    `<p>等房主选择下一步</p>${act('leave','离开房间','linkbtn')}`;
 panel(title,`<div class="relay-meta">${M[r.mode]} · ${summary}${won&&earned(r.level,f)?' <b>'+ic('leaf')+' 本关金叶</b>':''}</div>
 <div id="relay-crew" aria-live="polite" aria-atomic="true"></div>
 <div class="leg-rows">${rows}</div><div class="relay-total">${ic(done?'trophy':'timer')}${done?'三关合计':'已完成用时'}<strong>${relayTime(run.total)}</strong></div>
 ${actions}`,'relay-sheet relay-report',!result);
 syncCrew()
}
function chooseRelay(){
 if(!online){toast('正在重连，稍后再试');return}
 if(me.room&&(!isHost()||me.room.phase!=='room'))return;
 if(!me.room&&!me.creator){pendingCreate='relay';show('auth');return}
 const payload={relay:true,mode:relayMode,level:relayStart};
 if(me.room)me.submitted=true;else inviteOnJoin=true;
 closeModal();send({t:me.room?'level':'create',...payload})
}


function singlePicker(){
 clearMoves();modal='single';
 panel('单人试玩',`<div class="solo-intro">${av(me.skin)}${ic('refresh-cw')}${av((me.skin+1)%8)}</div>
 <label class="solo-field">选择关卡<select id="solo-map">${maps.map((m,i)=>`<option value="${i}" ${i===level?'selected':''}>${pad(i+1)} · ${m.name}</option>`).join('')}<optgroup label="长途探险">${['花涧远足','松果漂流','星夜渡峡'].map((s,i)=>`<option value="j${i}">${s}</option>`).join('')}</optgroup><optgroup label="长图挑战"><option value="v0">晨雾渡口</option><option value="v1">枫叶快递</option><option value="v3">乘风云谷</option><option value="v4">潮汐邮路</option><option value="v6">蘑菇飞瀑</option><option value="v8">铃声峡谷</option></optgroup></select></label>
 <label class="solo-field" id="solo-style">玩法<select id="solo-type"><option value="0">结伴闯关</option><option value="5" ${mode===5?'selected':''}>长线合作</option></select></label>
 <label class="solo-field">操控角色<select id="solo-count"><option value="2">2 个角色</option><option value="3">3 个角色</option><option value="4">4 个角色</option></select></label>
 <p>点头像或按数字 1–4 切换角色，小键盘也可以。按 0 或 F 一起走跳。</p>
 ${btn('singleStart',ic('play')+' 开始试玩')}`,'wide solo-setup')
}
async function singleStart(){
 if(!online||me.room){toast('连接好再出发');return}
 const key=$('#solo-map').value,size=+$('#solo-count').value;
 const settings={t:'practice',size};
 if(key.startsWith('v'))settings.voyage=+key[1];
 else if(key.startsWith('j')){
   const field=$('#solo-map'),count=$('#solo-count'),button=$('[data-act=singleStart]');
   if(button.disabled)return;
   button.disabled=true;
   try{settings.journey=(await journeys())[+key[1]]}
   catch{if(field.isConnected)toast('关卡加载失败，请重新选择');return}
   finally{button.disabled=false}
   if(!field.isConnected||field.value!==key||+count.value!==size||modal!=='single'||me.room||!online)return
 }else {settings.level=+key;settings.mode=+$('#solo-type').value}
 returnToBench=false;send(settings)
}
function singleBar(){
 return `<div class="single-bar">${me.room.players.map(p=>act('pilot'+p.slot,av(p.skin)+p.slot+'P',me.room.pilot===p.slot?'active':'','操控 '+p.slot+'P')).join('')}${act('pilot0',ic('users-round')+' 一起',me.room.pilot===0?'active':'','一起移动和跳跃')}</div>`
}
function selectPilot(slot){
 const r=me.room;
 if(modal||!online||!r?.solo||r.phase!=='play'||!Number.isInteger(slot)||slot<0||slot>r.players.length||me.paused||slot===r.pilot)return;
 clearMoves();
 if(!send({t:'pilot',slot,round:r.round}))return;
 r.pilot=slot;me.slot=slot||1;
 for(const el of document.querySelectorAll('.single-bar button'))el.classList.toggle('active',el.dataset.act==='pilot'+slot);
 hud()
}
function endSolo(){
 const f=me.frame,won=me.room.phase==='won';
 panel(won?'试玩成功！':'再试一次',`<div class="solo-intro">${me.room.players.map(p=>av(p.skin)).join('')}</div>
   <h3>${maps[level].name} · ${(f.k/60).toFixed(2)} 秒</h3>
   <div class="row">${btn('retry','再玩一次','alt')}${won?btn('next',finale(level)?'重新出发':'下一关'):''}</div>${act('leave','结束试玩','linkbtn')}`,'wide',false)
}

let openAfterLeave='',trialCopy=null,factory,requestTrip=null,showLink=false,returnToBench=false,workshopTurn=0,attempt=0;
async function loadWorkshop(){
 const style=document.createElement('link');style.rel='stylesheet';
 const local='workshop-318.css?v=318';
 const loaded=new Promise((ok,bad)=>{
    let retry;
    const fallback=()=>{clearTimeout(retry);style.onerror=bad;style.href=local};
    style.onload=()=>{clearTimeout(retry);ok()};
    if(remote){
       style.crossOrigin='anonymous';style.integrity='__STYLE__';
       style.onerror=fallback;retry=setTimeout(fallback,3200);
       style.href=new URL('workshop-318.css',depot).href
    }else fallback()
 });
 document.head.append(style);
 const source='./workshop.js?v=318'+(attempt?'&retry='+attempt:'');
 let timer;
 try{
    const wait=new Promise((_,bad)=>{timer=setTimeout(bad,12000)});
    const [m,data]=await Promise.race([Promise.all([import(source),journeys(),loaded]),wait]);
    return await m.workshop({
       act,btn,ic,esc,toast,read,put,rid,data,
       currentPlan:()=>me.room&&isHost()?{map:me.room.journey,x:me.room.journey?.v===2?me.scrollX:0}:trialCopy,
       pop:(...args)=>{clearMoves();modal='workshop';panel(...args)},
       run:(plan,test,own,drill=null,voyage=null)=>{requestTrip={plan,test,own,drill,voyage};openTrip()}
    })
 }catch(e){
    style.remove();factory=null;attempt++;throw e
 }finally{clearTimeout(timer)}
}
async function builder(key){
 const room=me.room;
 if(room&&(!isHost()||room.solo||!(key==='wbEditCurrent'||$('.road-editor'))))return;
 const turn=++workshopTurn;
 try{
    let needsAtlas=key==='wbVoyages';
    if(key==='wbRestoreSection'){
       try{needsAtlas=JSON.parse(sessionStorage.getItem('sprout.section'))?.voyage!=null}catch{}
    }
    const [handle,atlas]=await Promise.all([factory??=loadWorkshop(),needsAtlas?voyages():null]);
    if(turn===workshopTurn&&((!me.room&&me.screen==='modes')||(room&&room===me.room&&isHost())))handle(key,atlas)
 }catch{if(turn===workshopTurn)toast('工坊加载失败，请重试')}
}
let drillBusy='';
function unlockDrill(){
 if(!drillBusy)return;
 drillBusy='';
 for(const el of document.querySelectorAll('[data-drill-wait]')){
    el.removeAttribute('aria-busy');el.inert=false;
    if(el.dataset.drillWait)el.innerHTML=el.dataset.drillWait;
    delete el.dataset.drillWait
 }
}
function waitDrill(kind){
 drillBusy=kind;
 const btn=kind==='start'?$('.run-section span, .voyage-sheet [data-act=wbVoyageTry]'):$('#overlay [data-act="'+(kind==='retry'?'drillRetry':'drillBack')+'"]')||$(kind==='retry'?'.section-reset':'.section-back');
 if(btn){btn.dataset.drillWait=btn.innerHTML;btn.textContent=kind==='leave'?'返回中…':kind==='start'?'连接中…':'重试中…';btn.setAttribute('aria-busy','true')}
 if(kind==='start'){
    const board=$('.road-editor, .voyage-sheet');if(board){board.dataset.drillWait='';board.setAttribute('aria-busy','true');board.inert=true}
 }
}
const drillReturn=()=>me.room?.drill?.voyage!=null?'返回选关':'返回编辑';
function drillAction(a){
 if(!me.room?.drill||drillBusy)return;
 if(!online||me.paused)return toast('等待重新连接…');
 clearMoves();game.halt();
 const kind=a==='drillRetry'?'retry':'leave';
 if(send({t:kind}))waitDrill(kind)
}
// Only a deliberate local preview may wait for hello. Never queue creation or auth.
let waitingTry=null;
function cancelTry(){
 const q=waitingTry;
 if(!q)return;
 waitingTry=null;clearTimeout(q.timer);
 if(q.toast===toastTimer){clearTimeout(toastTimer);$('#toast').classList.remove('on')}
 q.button.disabled=false;q.button.removeAttribute('aria-busy');q.button.textContent=q.label
}
function tryReady(){
 const q=waitingTry;
 if(!q)return;
 cancelTry();
 if(!q.button.isConnected||q.trip!==requestTrip||q.turn!==workshopTurn||
    $('#voyage-from')?.value!==q.flag||me.screen!=='modes'||me.room||desired||inviteOnJoin||
    stale||me.paused||plan||sessionStorage.getItem('sprout.room')||new URLSearchParams(location.hash.slice(1)).has('join'))return;
 if(performance.now()>=q.until)return toast('连接超时，请重新点试玩');
 openTrip()
}
document.addEventListener('change',e=>{if(e.target.id==='voyage-from')cancelTry()},true);
window.addEventListener('pagehide',cancelTry);
function openTrip(){
 if(!online&&requestTrip?.test&&requestTrip.voyage!=null&&!me.room&&!desired&&!stale&&!inviteOnJoin&&!plan){
    const button=$('.voyage-sheet [data-act=wbVoyageTry]');
    if(!button||waitingTry)return;
    const q=waitingTry={button,label:button.textContent,turn:workshopTurn,trip:requestTrip,flag:$('#voyage-from').value,until:performance.now()+8000};
    button.disabled=true;button.setAttribute('aria-busy','true');button.textContent='连上就试玩';
    toast('正在连接，连上后会自动试玩');q.toast=toastTimer;
    q.timer=setTimeout(()=>{if(waitingTry===q){cancelTry();toast('连接超时，请重新点试玩')}},8000);
    return
 }
 if(!online||me.room||!requestTrip){toast('连接好再出发');return}
 if(!requestTrip.test&&!me.creator){pendingCreate='trip';show('auth');return}
 returnToBench=requestTrip.own;
 const packet={t:requestTrip.test?'practice':'create'};
 if(requestTrip.voyage!=null)packet.voyage=requestTrip.voyage;
 else packet.journey=requestTrip.plan;
 if(requestTrip.test&&requestTrip.drill)packet.fromFlag=requestTrip.drill.from;
 if(send(packet)&&packet.t==='practice'&&(packet.fromFlag||packet.voyage!=null))waitDrill('start')
}

const leafTotals=new WeakMap();
function flagHelp(f){
 const r=me.room;
 if(!me.rally||r?.journey?.v!==2||r.phase!=='play'||r.solo||!online||me.paused||!f.safe)return null;
 const own=f.p.find(p=>p[0]===me.slot);
 if(!own||own[6])return null;
 const last=f.safe[me.slot],items=r.journey.objects;
 for(let i=firstColumn(items,(last+1)*50);i<items.length;i++){
    const [kind,col]=items[i];
    if((kind==='lock'||kind==='twin'||kind==='chime')&&f.gates[i]!==-1)break;
    if(kind!=='save')continue;
    const lead=f.p.find(p=>p[0]!==me.slot&&p[5]&&!p[6]&&p[2]===454&&f.safe[p[0]]>=col&&Math.abs(p[1]-col*50)<=95);
    if(lead&&own[1]<col*50-20)return {flag:col,slot:lead[0]};
    break
 }
 return null
}
function rallyPanel(){
 const el=$('#rally-actions');if(!el)return;
 const f=me.frame,help=flagHelp(f),cp=f.cp,host=isHost()&&cp&&online&&!me.paused;
 const key=[help?.flag,help?.slot,cp,host,me.paused].join('/');
 if(el.dataset.view===key)return;
 el.dataset.view=key;
 const tip=me.paused?'队友重连后可继续接应':help?help.slot+'P 正在第 '+help.flag+' 格等你':'一人留在下一面绿旗旁，落后的队友就能回队';
 el.innerHTML=`<p>${tip}</p><div class="row">${btn('close','继续','alt')}${help?btn('rally'+help.flag,'回到 '+help.flag+' 格'):''}${host?btn('camp'+cp,'全队回旗',help?'alt':''):''}</div>`
}
function roadHud(f){
 const r=me.room,map=r.journey,done=f.p.filter(p=>p[6]).length,p=f.p.find(p=>p[0]===me.slot);
 if(!p)return;
 const x=p[1]/50,update=(s,v)=>{const t=$(s);if(t&&t.textContent!==v)t.textContent=v};
 const hints={chime:r.solo?'1 号压住左板，切到 2 号在右边跳起撞钟':'一人压住左板，另一人在右边跳起撞钟',cap:'在白箭头处向右跳，踩中菇帽中央弹得更高',wind:'站在风口，箭头亮起后向右跳上高台',twin:r.solo?'切换角色，各站一块踏板，再按 0 一起走':'两位队友各站一块踏板，接通木桥',lock:'两位真人各踩一块踏板，原地一起跳',timer:'踩蓝色开关，趁亮灯过桥',pulse:'看桥上倒计时，亮起时快走',steps:'岸边起跳，在紫色平台上再跳一次',raft:'等浮台靠岸，站上去后松开方向',warp:'向右走进传送门',rock:'红线处会落石，等它落下再通过',pit:'靠近岸边，向前跳过断崖',thorn:'在尖刺前两格向右跳',save:'经过绿旗保存位置，队友到齐补满体力'};
 let i=firstColumn(map.objects,(x-1)*50),next;
 for(;i<map.objects.length;i++){
    const [kind,col]=map.objects[i];
    if(col-x>=17)break;
    if(hints[kind]&&(kind!=='save'||col>=x)&&f.gates[i]!==-1){next=map.objects[i];break}
 }
 if(!leafTotals.has(map))leafTotals.set(map,map.objects.filter(o=>o[0]==='leaf').length);
 let msg=next&&next[1]-x<17?hints[next[0]]:'向右走，到终点门集合';
 if(next?.[0]==='chime'&&f.p.some(q=>q[5]&&q[2]===454&&Math.abs(q[1]-next[1]*50+350)<=38))
    msg=r.solo?'左板已亮，切换队友去右边跳起撞钟':'左板已亮，右边的队友原地起跳！';
 if(next?.[0]==='wind'&&p[2]===284&&p[5])msg='从高台向右再跳一次，越过河面';
 if(next&&f.locks[i])msg='另一位队友快在对面起跳！';
 if(p[6]&&!r.solo){
   if(!app.classList.contains('watching')){clearMoves();app.classList.add('watching')}
   msg='已到终点，点地图给队友指路'
 }else if(p[6])msg='点另一个头像，把队友带到终点';
 if(r.drill&&!r.drill.last&&(!next||next[1]-x>=17||p[6]))msg=p[6]?'切换角色，带队友到绿旗':'走到下一面绿旗集合';
 if(r.phase==='won')msg='全员到齐！';
 const cp=f.safe?.[me.slot]||map.start;
 update('#hint',msg);update('#clock',clock(Math.floor(f.k/60)));
 update('#starline',`体力 ${f.hp}　${cp===map.start?'起点':'已存至 '+cp+' 格'}　金叶 ${f.gold.length}/${leafTotals.get(map)}`);
 const help=flagHelp(f);
 const holding=me.rally&&!r.solo&&cp>map.start&&cp>(f.cp||map.start)&&p[5]&&Math.abs(p[1]-cp*50)<=95;
 update('#progress',help?`回队 · 第 ${help.flag} 格`:holding?'正在接应 · 留在旗旁':`还差 ${Math.max(0,Math.ceil(map.exit-Math.max(map.start,x)))} 格 · 到达 ${done}/${f.p.length}`);
 if(modal==='tripInfo')rallyPanel();
 if(modal==='tripInfo'||modal==='result')syncCrew(done)
}
function roadBoard(result){
 const r=me.room,f=me.frame,map=r.journey,won=r.phase==='won',cp=f.cp||map.start;
 if(r.drill&&result){
    const d=r.drill;
    return panel(won?'本段通过！':'本段再试一次',`<p>第 ${d.from} 格 → ${d.last?'终点':'第 '+d.to+' 格'} · ${(f.k/60).toFixed(2)} 秒</p>
     <p>仅供练习，不计入战绩</p><div class="row">${btn('drillBack',drillReturn(),'alt')}${btn('drillRetry','重试本段')}</div>`,'wide drill-report',false)
 }
 const title=result?(won?'全队到齐！':'体力用完了'):'队伍进度';
 const actions=!result?btn('close',r.phase==='room'?'知道了':'继续'):isHost()?`<div class="row">${!r.solo?btn('back','回房间','alt'):''}${btn('retry',won?'再跑一次':'从保存点重试',won&&mode===5?'alt':'')}${won&&mode===5?btn('next','下一关'):''}</div>${r.solo?act('leave',returnToBench?'返回编辑':'结束试玩','linkbtn'):''}`:act('leave','离开房间','linkbtn');
 panel(title,`<div class="trip-subtitle">${esc(map.name)} · 全长 ${map.exit-map.start} 格</div><div id="relay-crew"></div>
 <div class="relay-total">${ic('leaf')} 金叶 ${f.gold.length} / ${map.objects.filter(o=>o[0]==='leaf').length}<strong>${(f.k/60).toFixed(2)} 秒</strong></div>
 ${!result&&r.phase==='play'&&!r.solo&&me.rally?'<div id="rally-actions"></div>':`<p>${won?'全员通过终点门':f.cp?'全队已存到第 '+cp+' 格，重试从这里出发':'经过绿旗可保存位置，全队到齐后补满体力'}</p>${actions}`}`,'relay-report relay-sheet',!result);
 syncCrew();rallyPanel()
}


const goldCount=f=>f.gold.toString(2).split('1').length-1;
function tripHud(f){
 const r=me.room,z=r.journey.zones[f.z],done=f.p.filter(p=>p[6]).length;
 const inside=f.p.find(p=>p[0]===me.slot)?.[6];
 const hints={
   twin:f.b?'双人桥接通了，走到出口集合':r.solo?'先让一人踩左板，切换角色去踩右板':'两人各踩一块踏板，等桥接通',
   lock:f.b?'同心锁开启，过桥集合！':f.cool>0?'换队友在另一块踏板上跳！ '+(f.cool/60).toFixed(1)+' 秒':'两位队友各站一块踏板，一起跳！',
   timer:f.b?'趁桥还亮着过河，熄灭后能再踩':'踩岸边蓝色按钮，开启限时桥',
   pulse:f.b?'绿桥亮了，趁倒计时过河':'先在岸上等一等，绿桥会再出现',
   warp:'走进蓝色传送门，到对岸集合',
   raft:'等浮台靠岸，走上去再松手，靠岸后下船',
   steps:'在岸边起跳，落到紫色跳台上再跳'
 };
 let msg=hints[z.gear];
 if(z.rock&&f.p.some(q=>!q[6]&&q[1]>=z.shore*50)&&f.rock>=-60)msg='红线内有落石，等它落下再走！';
 if(inside&&r.solo&&done<f.p.length)msg='点另一个头像，带队友到门口';
 else if(inside&&r.phase==='play'&&!r.solo){
   if(!app.classList.contains('watching')){clearMoves();app.classList.add('watching')}
   msg='已到达 · 点地图给队友指路'
 }else if(done===f.p.length-1&&done)msg='还差你啦，到门口集合！';
 if(r.phase==='won')msg='全队到齐！';
 const update=(id,text)=>{let el=$(id);if(el&&el.textContent!==text)el.textContent=text};
 update('#hint',msg);update('#clock',clock(Math.floor(f.k/60)));
 update('#starline',`体力 ${f.hp}　营地 ${f.cp+1}　金叶 ${goldCount(f)}/${r.journey.zones.filter(v=>v.leaf).length}`);
 update('#progress',`抵达 ${done}/${f.p.length} · 第 ${f.z+1} 区`);
 if(modal==='tripInfo'||modal==='result')syncCrew(done)
}
function tripBoard(result){
 if(me.room.journey?.v===2)return roadBoard(result);
 const r=me.room,f=me.frame,won=r.phase==='won',plan=r.journey;
 const heading=result?(won?'远征成功！':'体力用完了'):'探险队伍';
 const actions=result?(isHost()?`<div class="row">${r.solo?'':btn('back','回到房间','alt')}${btn('retry',won?'再跑一趟':'从营地重试')}</div>${r.private?act('leave',returnToBench?'返回编辑':'结束试玩','linkbtn'):''}`:`<p>等房主选择下一步</p>${act('leave','离开房间','linkbtn')}`):btn('close','继续');
 panel(heading,`<div class="trip-subtitle">${esc(plan.name)} · 第 ${f.z+1} / ${plan.zones.length} 区</div>
  <div id="relay-crew" aria-live="polite"></div>
  <div class="trip-path">${plan.zones.map((z,i)=>`<div class="${i<f.z||won?'passed':i===f.z?'here':''}">${z.check?ic('flag'):''}${i+1}${f.gold&(1<<i)?ic('leaf'):''}</div>`).join('')}</div>
  <div class="relay-total">${ic('leaf')} 金叶 ${goldCount(f)} / ${plan.zones.filter(v=>v.leaf).length}<strong>${(f.k/60).toFixed(2)} 秒</strong></div>
  ${!won?`<p>${result?'重试从第 '+(f.cp+1)+' 区开始，保留营地之前的成绩。':'全队进门才换区。营地补满体力，跳起摘金叶。'}${r.solo?'点头像切换，或按 F 同时控制全队。':''}</p>`:''}${actions}`,'relay-report relay-sheet',!result);
 syncCrew()
}

function show(type){
 clearMoves();modal=type;if(type!=='auth')pendingCreate='';
 if(type==='tripInfo')return tripBoard(false);
 if(me.room?.solo&&type==='result'&&!me.room.journey)return endSolo();
 if(me.room?.drill&&type==='pause')return panel('分段练习',`<p>${me.room.drill.from} 格 → ${me.room.drill.last?'终点':me.room.drill.to+' 格'} · 练习不计入战绩</p>
    <p>按 R 重试，按 Esc ${drillReturn()}。</p><div class="options">${btn('close','继续练习')}${btn('drillRetry','重试本段','alt')}${btn('drillBack',drillReturn(),'soft')}</div>`,'wide');
 if(me.room?.solo&&type==='pause')return panel('单人试玩',`<p>点头像、按 1–4 或 Tab 切换角色。按 0 或 F 控制全队。</p><div class="options">${btn('close','继续试玩')}${btn('confirmRetry','重新挑战','alt')}${returnToBench?'':btn('leaveBuild',ic('pencil')+(me.room.journey?' 结束并改编':' 结束并造关'),'alt')}${btn('leave',returnToBench?'返回编辑':'结束试玩','soft')}</div>`,'wide');
 if(type==='result'&&me.room.journey)return tripBoard(true);
 if(type==='relayPick')return relayRoute();
 if(type==='relayInfo')return relayBoard(false);
 if(type==='result'&&me.room.relay)return relayBoard(true);
 if(type==='join')panel('加入房间',`<form data-form="join"><input id="codeinput" placeholder="输入 8 位邀请码" aria-label="邀请码" maxlength="12" autocomplete="off" autocapitalize="characters" spellcheck="false"><button class="btn">加入小队</button></form>`);
 if(type==='auth')panel('房主通行码',`<p>受邀的朋友可以直接用房间号加入。</p><form data-form="auth"><input id="passinput" placeholder="输入房主的临时通行码" aria-label="建房通行码" maxlength="18" autocomplete="off"><button class="btn">验证并建房</button></form>${act('join','用邀请码加入','linkbtn')}`);
 if(type==='skins'||type==='profile'){
    draftSkin=bySlot()?.skin??me.skin;
    panel('我的小芽',`<form data-form="profile"><div class="skin-grid">${colors.map((_,i)=>act('skin'+i,av(i)+`<small>${names[i]}</small>`,draftSkin===i?'picked':'')).join('')}</div><input id="nickinput" aria-label="昵称" maxlength="8" value="${esc(me.name)}" placeholder="取个昵称"><button class="btn">保存</button></form>`,'wide')
 }
 if(type==='guide')panel('闯关指南',help(),'wide');
 if(type==='invite'){
    if(me.room.private)return panel('生成探险邀请？',`<p>好友将能用此链接加入「${esc(me.room.journey.name)}」。组队从第一区开始，草稿仍只在你的浏览器。</p><div class="row">${btn('close','保持私密','alt')}${btn('publish','生成邀请')}</div>`,'wide');
    const link=location.origin+location.pathname+'#join='+desired;
    panel(me.room.journey?'邀请好友探险':me.room.relay?'邀请好友接力':me.room.daily?'邀请好友挑战':'邀请好友',`${me.room.relay?`<h3 class="relay-path">${relayNames(me.room.relay)}</h3>`:''}${me.room.daily?`<h3>${dayLabel(me.room.dailyDate)} · ${maps[level].name} · ${M[mode]}</h3>`:''}<div class="invite-card">${pic(7)}<div><small>房间邀请码</small>${act('copycode',desired+ic('copy'),'bigcode','复制邀请码')}</div></div><p>朋友点开链接，就能进入这个房间。</p><input class="shareurl" aria-label="邀请链接" readonly value="${esc(link)}"><div class="row">${btn('copylink',ic('link')+' 复制链接')}${navigator.share?btn('share',ic('share-2')+' 分享','alt'):''}</div>`,'wide')
 }
 if(type==='dailyScores'&&challenge){
    const d=challenge,history=read('dailyRuns',{}),mine=history[d.date];
    const earlier=Object.entries(history).filter(([date])=>date<d.date).sort(([a],[b])=>b.localeCompare(a)).slice(0,3);
    panel('今日挑战',`<div class="day-sheet">
      <div class="day-cover land${d.level}"><b>${dayLabel(d.date)} · ${maps[d.level].name}</b><span>${M[d.mode]}</span></div>
      <p>${rules[d.mode]}</p>
      <strong>${mine?`个人最佳　${dailyValue(mine)} · 落水 ${mine.falls} 次`:'今天还未通关'}</strong>
      ${earlier.map(([date,r])=>`<div class="day-row"><span>${dayLabel(date)} · ${maps[r.level].name}</span><b>${dailyValue(r)}</b></div>`).join('')}
      <small>北京时间零点换题 · 成绩保存在此浏览器</small>
    </div><div class="row">${btn('join','输入房间号','alt')}${btn('dailyStart',mine?'再来一局':'组队挑战')}</div>`,'wide')
 }
 if(type==='settings')panel('设置',`<div class="options">${btn('sound',ic(sfx?'volume-2':'volume-x')+' 游戏音效　'+(sfx?'开':'关'),'alt')}${btn('full',fullIcon()+(fullscreen()?' 退出全屏':' 进入全屏'),'alt')}${btn('flip',ic('hand')+' 跳跃键移到'+(jumpLeft?'右边':'左边'),'alt')}${btn('guide',ic('book-open')+' 闯关指南','alt')}${me.room?btn('exit','离开房间','soft'):btn('profile','修改昵称','soft')}</div>`);
 if(type==='chat')panel('和队友说',`<div class="quick">${['我来踩！','跳我头上','等一下','一起走！','轮到你了','好耶！'].map((s,i)=>act('say'+i,s,'tag')).join('')}</div><form data-form="chat" class="row"><input id="chatinput" placeholder="发给房间里的朋友" maxlength="48" aria-label="聊天内容"><button class="btn" aria-label="发送">${ic('send')}</button></form>`,'wide');
 if(type==='pause')panel('小队菜单',`<div class="options">${btn('close','继续游戏')}${isHost()?btn('wbEditCurrent',ic('pencil')+(me.room.journey?'改编为我的长图':'进入造关工坊'),'alt'):''}${canManage()?btn('manage',ic('users-round')+' 管理队友','alt'):''}${me.room.relay?btn('relayInfo','接力用时','alt'):''}${btn('guide','闯关指南','alt')}${isHost()?btn('confirmRetry','重新开始','alt')+btn('back','返回房间','soft'):btn('exit','离开房间','soft')}</div>`);
 if(type==='exit')panel('离开房间？',`<p>${me.screen==='play'?'离开后，队友会返回准备房间。':'再次加入需要房间邀请码。'}</p><div class="row">${btn('close','留下','alt')}${btn('leave','离开房间')}</div>`);
 if(type==='confirmRetry')panel('重新挑战本关？',`<p>${me.room.journey?.v===2?(me.frame.cp?'全队会回到第 '+me.frame.cp+' 格的保存点。':'全队会回到起点。'):me.room.journey?'全队会回到第 '+(me.frame.cp+1)+' 区的营地。':'所有队友会一起回到起点。'}</p><div class="row">${btn('close','继续游戏','alt')}${btn('retry','重新开始')}</div>`);
 if(type==='result'){
    let won=me.room.phase==='won',f=me.frame;
    const daily=!!me.room.daily,run=daily&&read('dailyRuns',{})[me.room.dailyDate];
    panel(mode===3?(won?'轻松过关！':'跳跃次数用完啦'):mode===4?(won?'默契满分！':'队友没能及时进门'):mode===2?(won?'群星点亮！':'小队机会用完啦'):won?(finale(level)?(level>=core?'番外全员通关！':'全队大获全胜！'):'全员到齐！'):'时间到啦',`<div class="result-art">${pic(won?4:0)}</div><h3>${maps[level].name} · ${M[mode]}</h3><p class="totals">${f.p.length} 人　 ${fmt(f.k*1000/60)}　 落水 ${f.d} 次</p>
       ${daily?`<div class="day-result">${ic('flag')}${dayLabel(me.room.dailyDate)}挑战 <b>${run?'个人最佳 '+dailyValue(run):'暂未通关'}</b></div>`:''}
       ${won?`<div class="leaf-prize ${earned(level,f)?'got':''}">${ic('leaf')}${earned(level,f)?'获得金叶':`金叶目标 · ${leafTime(level)} 秒内零落水`}</div>`:''}
       ${mode===3?`<div class="star-result">全队跳了 ${f.jumps} 次<small>上限 ${f.quota} 次</small></div>`:mode===4?`<div class="star-result">${won?'集合用时 '+Math.max(0,(f.k-f.finishAt+480)/60).toFixed(1)+' 秒':'集合超时'}<small>限时 8 秒</small></div>`:''}
       ${mode===2?`<div class="star-result">${won?f.score+' 分':'已收集 '+f.stars.filter(Boolean).length+' / 3 颗星'}<small>${f.stars.map((v,i)=>v?`★ ${v}P`:'☆').join('　')}</small></div>`:''}<div class="win-friends">${me.room.players.map(p=>av(p.skin)).join('')}</div>
       ${isHost()?`<div class="row">${btn('retry',daily?'再来一局':'再玩一次',won&&!daily?'alt':'')}${won&&!daily?btn('next',finale(level)?(level>=core?'重玩番外':'从头挑战'):'下一关'):''}</div>${act('back','返回房间','linkbtn')}`:`<p>等房主选择下一步…</p>${act('leave','离开房间','linkbtn')}`}`,'wide result'+(daily?' day-end':'')+(mode>=2?' stars-result':''),false)
 }
 if(type==='scores'){
    rankMode=mode;panel('闯关战绩',`<div class="scoretabs">${M.map((m,i)=>act('rank'+i,m)).join('')}</div><div id="ranking"></div>${btn('close','返回')}`,'wide');
    rank([]);if(me.creator||me.room)send({t:'scores'})
 }
}
function rank(rows){
 rankRows=rows;document.querySelectorAll('.scoretabs button').forEach((b,i)=>b.classList.toggle('chosen',i===rankMode));
 const mode=rankMode,fmtScore=n=>mode===2?n+' 分':fmt(n);
 let el=$('#ranking');if(!el)return;
 el.innerHTML=`<div class="scoreline"><b>金叶 ${maps.slice(0,core).filter((_,j)=>leaves[mode+'-'+j]).length}/${core}</b><b>个人最佳</b><b>${me.creator||me.room?(mode===2?'最高积分':'全队最快'):'已通关'}</b></div>`+maps.map((m,i)=>{
    let p=best[mode+'-'+i],s=rows?.find(x=>+x.mode===mode&&+x.level_id===i);
    return `${i===core?`<div class="scoreline pack-row"><b>番外金叶 ${maps.slice(core).filter((_,j)=>leaves[mode+'-'+(core+j)]).length}/${maps.length-core}</b></div>`:''}<div class="scoreline"><b>${leaves[mode+'-'+i]?`<i class="gold-leaf" aria-label="已获金叶">${ic('leaf')}</i>`:''}${m.name}</b><span>${p?fmtScore(p):'—'}</span><span>${me.creator||me.room?(s?fmtScore(mode===2?s.points:s.best):'—'):(p?'✓':'—')}</span></div>`
 }).join('')
}
function closeModal(){
 cancelTry();
 kickSelection=null;
 ++workshopTurn;
 pendingCreate='';
 clearTimeout(toastTimer);$('#toast').classList.remove('on');
 modal='';overlay.innerHTML='';ui.inert=controls.inert=false;
 if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});
 returnFocus=null;requestAnimationFrame(fit)
}
async function copy(text,ok){
 try{await navigator.clipboard.writeText(text);toast(ok)}
 catch{let a=document.createElement('textarea');document.body.append(a);a.value=text;a.select();let done=document.execCommand('copy');a.remove();toast(done?ok:'请长按复制邀请码或链接')}
}
function goCreate(daily=false){
 if(waiting(daily?'dailyStart':'create')||inviteOnJoin)return;
 if(daily&&!challenge){toast('挑战还在加载，请稍后再试');return}
 if(me.room){
    if(!daily||!isHost()||me.room.phase!=='room')return;
    me.submitted=true;send({t:'level',daily:true});return
 }
 if(!me.creator){pendingCreate=daily?'daily':'normal';show('auth');return}
 closeModal();
 inviteOnJoin=daily;
 if(!send(daily?{t:'create',daily:true}:{t:'create',level,mode})){
    inviteOnJoin=false;toast('正在重连，稍后再试')
 }
}
// Pasting an invitation into an open lobby can be a same-document navigation.
// Use the original seat key on reload when it belongs to a different tab.
function joinCode(code){
 const seat=localStorage.getItem('sprout.seat.'+code);
 if(seat&&seat!==secret){
    sessionStorage.setItem('sprout.room',code);sessionStorage.setItem('sprout.manual',code);
    location.reload();return
 }
 desired=code;explicitJoin=true;plan='';
 if(online)send({t:'join',code,explicit:true});else toast('连接后会自动加入')
}
window.addEventListener('hashchange',()=>{
 cancelTry();
 const code=new URLSearchParams(location.hash.slice(1)).get('join')?.toUpperCase();
 if(!code||!/^[A-HJ-NP-Z2-9]{8}$/.test(code))return;
 history.replaceState(null,'',location.pathname);
 if(me.room||inviteOnJoin||me.screen==='joining'){
    if(code!==desired)toast('请先离开当前房间，再加入新小队');
    return
 }
 closeModal();joinCode(code)
});
function action(a){
 if(!a||drillBusy)return;
 if(waitingTry&&a==='wbVoyageTry')return;
 cancelTry();
 if(a==='drillRetry'||a==='drillBack')return drillAction(a);
 ++workshopTurn;
 sound();const i=Number(a.match(/\d+$/)?.[0]);
 if(/^rally\d+$/.test(a)){
    if(i!==flagHelp(me.frame)?.flag)return toast('请等队友在下一面绿旗站稳');
    clearMoves();closeModal();send({t:'rally',flag:i,round:me.room.round});return
 }
 if(/^camp\d+$/.test(a)&&isHost()&&i===me.frame.cp){
    modal='returnCamp';
    panel('全队回到第 '+i+' 格？',`<p>回到共同保存旗，之后取得的金叶和路段进度会重置。</p><div class="row">${btn('close','取消','alt')}${btn('resetCamp'+i,'全队回旗')}</div>`);return
 }
 if(/^resetCamp\d+$/.test(a)&&isHost()&&modal==='returnCamp'){
    closeModal();if(!online||me.paused||i!==me.frame.cp)return toast('队伍或保存点已变化，请重新确认');
    send({t:'retry',camp:i});return
 }
 if(a==='manage'){teamPanel();return}
 if(a==='clearOffline'||/^dismiss[1-8]$/.test(a)){askKick(a==='clearOffline'?0:i);return}
 if(a==='kickConfirm'){
   const choice=kickSelection;kickSelection=null;
   if(!canManage()||!choice||choice.round!==me.room.round){closeModal();toast('队伍已变化，请重新选择');return}
   closeModal();
   if(!send({t:'kick',targets:choice.targets}))toast('连接中断，未移出队友');
   return
 }
 if(a==='close'){closeModal();return}
 if(a==='buildHome'){if(me.room)return;me.screen='modes';render();builder('wbNew');return}
 if(a==='leaveBuild'&&me.room?.solo&&online){
   trialCopy=me.room.journey?{map:me.room.journey,x:me.scrollX||0}:null;
   openAfterLeave=trialCopy?'wbFromTrial':'wbNew';action('leave');return
 }
 if(a==='single'){singlePicker();return}
 if(a==='singleStart'){singleStart();return}
 if(a.startsWith('pilot')){selectPilot(i);return}
 if(a.startsWith('wb')){builder(a);return}
 if(a==='tripInfo'){show(a);return}
 if(a==='publish'&&me.room?.private&&isHost()){
   if(!online){toast('请等重连后再试');return}
   showLink=true;send({t:'publish'});return
 }
 if(a==='markHelp'){
    clearMoves();modal='signals';
    panel('队伍信号',`<div class="row">${['集合','等我','求助'].map((n,i)=>btn('signal'+i,n,i===0?'':'alt')).join('')}</div><p>也可以直接点地图指路</p>`,'wide');return
 }
 if(/^signal[0-2]$/.test(a)&&modal==='signals'){
    closeModal();if(!online||me.paused||me.room?.phase!=='play')return toast('等队友重新连接');
    if(performance.now()-markTime<450)return toast('稍等一下再发');
    const call=['集合','等我','求助'][i];
    if(send({t:'mark',round:me.room.round,call,at:Math.round(Date.now()+offset)})){
       markTime=performance.now();toast('已发出「'+call+'」',1000)
    }
    return
 }
 if(a.startsWith('rank')){rankMode=i;rank(rankRows);return}
 if(['join','profile','skins','guide','invite','settings','chat','exit','result','pause','scores','confirmRetry'].includes(a)){show(a);return}
 if(a==='home'||a==='roomReturn'||a==='modes'||a==='choose'){
    if(a==='roomReturn'){level=me.room.level;mode=me.room.mode}clearMoves();me.screen=a==='home'?'home':a==='roomReturn'?'room':'modes';chapter=Math.floor(level/8);render();return
 }
 if(a==='tab0'||a==='tab1'){tab=i;render();return}
 if(a.startsWith('page')){chapter=i;render();return}
 if(a==='shuffle'){
   const other=maps.map((_,j)=>j).filter(j=>j!==level&&Math.floor(j/8)===chapter);
   action('pick'+other[Math.floor(Math.random()*other.length)]);return
 }
 if(a==='relayPick'){
    const at=me.room?.relay?.start??(Math.floor(level/8)===chapter?level:chapter*8);
    relayStart=Math.min(maps.length-3,at);relayMode=mode===5?0:mode;show('relayPick');return
 }
 if(a==='relayConfirm'){chooseRelay();return}
 if(a==='relayInfo'){show('relayInfo');return}
 if(a==='dailyStart'){goCreate(true);return}
 if(a==='dailyScores'){show('dailyScores');return}
 if(a==='create'){goCreate();return}
 if(a==='startHome'){if(waiting(a))return;me.creator?goCreate():show('join');return}
 if(a==='longMode'){mode=5;put('mode',5);render();$('.level-h')?.scrollIntoView({block:'nearest'});return}
 if(a.startsWith('mode')||a.startsWith('pick')){
    if(a.startsWith('mode'))mode=i;else level=i;
    put('trailLevel',level>=core?level:null);
    if(level<core)put('level',level);
    put('mode',mode);
    if(me.room){if(a.startsWith('mode')){render();return}me.submitted=true;send({t:'level',level,mode});return}
    if(a.startsWith('pick')){if(!online){plan='startHome';toast('正在连接小队…');return}if(me.creator)goCreate();else{me.screen='home';render();show('join')}}else{render()}
    return
 }
 if(a.startsWith('skin')){
    draftSkin=i;document.querySelectorAll('.skin-grid button').forEach((b,j)=>b.classList.toggle('picked',i===j));return
 }
 if(a.startsWith('say')){send({t:'say',text:document.querySelectorAll('.quick button')[i].textContent});closeModal();return}
 if(a==='flip'){
    clearMoves();jumpLeft=!jumpLeft;put('jumpLeft',jumpLeft);
    controls.classList.toggle('flipped',jumpLeft);show('settings');return
 }
 if(a==='sound'){sfx=!sfx;put('sound',sfx);if(sfx){unlock();sound()}if(modal==='settings')show('settings');else render();return}
 if(a==='full'){toggleFull();return}
 if(a==='copylink'){copy($('#overlay input').value,'邀请链接已复制');return}
 if(a==='copycode'){copy(desired,'邀请码已复制');return}
 if(a==='share'){navigator.share({title:'芽芽小队',text:(me.room?.relay?'来跑三关接力！房间号 ':me.room?.daily?'一起玩'+dailyName(me.room)+'！房间号 ':'一起来闯关！房间号 ')+desired,url:$('#overlay input').value}).catch(()=>{});return}
 if(['start','ready','retry','next','back','leave'].includes(a)){
   if(!online){toast('正在重连，稍后再试');return}
   if(a==='leave'){localStorage.removeItem('sprout.seat.'+desired);desired='';sessionStorage.removeItem('sprout.room')}
   if(!(modal==='result'&&(me.room?.relay||me.room?.journey)&&a!=='leave'))closeModal();
   send({t:a});return
 }
}
app.addEventListener('click',e=>{
 const b=e.target.closest('[data-act]');
 if(b){
   const a=b.dataset.act;
   if(!triedFull&&navigator.maxTouchPoints&&e.isTrusted&&
       (['start','singleStart','wbTest','wbTryTrip'].includes(a)||(a==='ready'&&!bySlot()?.ready)))toggleFull(true);
   action(a);return
 }
 if(e.target.matches('.shade')&&modal!=='result')closeModal()
});
app.addEventListener('submit',e=>{
 e.preventDefault();let name=e.target.dataset.form;
 if(name==='join'){
   const code=$('#codeinput').value.trim().toUpperCase().replace(/[ -]/g,'');
   if(!/^[A-HJ-NP-Z2-9]{8}$/.test(code)){toast('请填 8 位房间邀请码');return}
   joinCode(code);return
 }
 if(name==='auth'){if(online)send({t:'auth',pass:$('#passinput').value.trim().toUpperCase()});else toast('正在连接…');return}
 if(name==='profile'){
    let n=$('#nickinput').value.replace(/[^\p{L}\p{N} ·_-]/gu,'').trim().slice(0,8);if(!n){toast('昵称请用文字或数字');return}
    me.name=n;me.skin=draftSkin;put('name',n);put('skin',draftSkin);send({t:'profile',name:n,skin:me.skin});closeModal();render();return
 }
 if(name==='chat'){let text=$('#chatinput').value.trim();if(text){send({t:'say',text});closeModal()}}
});
const held=new Map();let lastDir=0,pressedAt=0;
function pushMove(dir,jump){
 const now=performance.now(),duration=lastDir&&lastDir!==dir?Math.max(1,Math.round(now-pressedAt)):0;
 if(lastDir!==dir)pressedAt=now;
 send({t:'move',round:me.room?.round,dir,seq:++me.seq,jump,duration})
}
function clearMoves(){
 held.clear();me.dir=me.vertical=0;if($('#nub'))$('#nub').style.transform='';
 if(lastDir&&me.room&&online){
   pushMove(0,false);
   if(me.room.solo)game.acted(false)
 }
 lastDir=0;document.querySelectorAll('.held').forEach(e=>e.classList.remove('held'))
}
function move(force=false,jump=false){
 if(drillBusy||me.paused||app.classList.contains('watching')){clearMoves();return}
 const dirs=[...held.values()];
 me.dir=+dirs.includes('right')-dirs.includes('left');
 me.vertical=+dirs.includes('down')-dirs.includes('up');
 if(me.dir!==lastDir||jump||force){
    if(me.room&&online)pushMove(me.dir,jump);
    lastDir=me.dir;game.acted(jump);if(jump)sound('jump')
 }
 for(let el of controls.querySelectorAll('[data-key]'))el.classList.toggle('held',dirs.includes(el.dataset.key))
}
function bindControls(){
 if(controls.dataset.layout===me.screen)return;
 controls.dataset.layout=me.screen;
 if(me.screen==='modes'){controls.innerHTML='';return}
 const home=me.screen==='home';
 const btn=(key,body,label)=>`<button aria-label="${label}" type="button" class="pad ${key}" data-key="${key}">${body}</button>`;
 controls.innerHTML=(home?`<div id="stick" aria-label="移动摇杆"><div id="nub">${ic('sprout')}</div><i>▲</i><i>▶</i><i>▼</i><i>◀</i></div>`:`<div class="arrows">${btn('left',ic('arrow-big-left'),'向左')}<i></i>${btn('right',ic('arrow-big-right'),'向右')}</div>`)+btn('jump',home?ic('arrow-up'):'JUMP','跳跃')
}
function stick(e){
 let el=$('#stick');if(!el)return;
 let r=el.getBoundingClientRect(),dx=(e.clientX-r.left)/r.width-.5,dy=(e.clientY-r.top)/r.height-.5;
 if(app.classList.contains('portrait'))[dx,dy]=[dy,-dx];
 let k=Math.max(.28,Math.hypot(dx,dy));$('#nub').style.transform=`translate(${dx/k*45}%,${dy/k*45}%)`;
 held.set(e.pointerId,Math.abs(dx)>.09?(dx>0?'right':'left'):'');
 held.set('y'+e.pointerId,Math.abs(dy)>.09?(dy>0?'down':'up'):'');move()
}
controls.addEventListener('pointerdown',e=>{
 let el=e.target.closest('button,#stick');if(!el||modal)return;e.preventDefault();el.setPointerCapture(e.pointerId);
 if(el.id==='stick'){stick(e);return}
 held.set(e.pointerId,el.dataset.key);move(false,el.dataset.key==='jump')
});
controls.addEventListener('pointermove',e=>{
 if(!held.has(e.pointerId))return;
 if(e.target.id==='stick'){stick(e);return}
 if(!e.target.closest('.arrows'))return;
 // Capture keeps the original finger. Hit-test the point to slide between directions.
 const el=document.elementFromPoint(e.clientX,e.clientY)?.closest('.arrows button');
 const key=el?.dataset.key||'';
 if(key!==held.get(e.pointerId)){held.set(e.pointerId,key);move()}
});
function release(e){
 if(!held.has(e.pointerId))return;
 held.delete(e.pointerId);held.delete('y'+e.pointerId);if($('#nub'))$('#nub').style.transform='';move()
}
for(let k of ['pointerup','pointercancel','lostpointercapture'])controls.addEventListener(k,release);
window.addEventListener('blur',clearMoves);
function key(code){
 let home=me.screen==='home';
 return ({ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',Space:'jump',ArrowUp:home?'up':'jump',KeyW:home?'up':'jump',ArrowDown:'down',KeyS:'down'})[code]
}
window.addEventListener('keydown',e=>{
 if(drillBusy)return;
 if(me.room?.drill&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&(!modal||modal==='result'||modal==='pause')&&['KeyR','Escape'].includes(e.code)){
   e.preventDefault();if(!e.repeat)drillAction(e.code==='KeyR'?'drillRetry':'drillBack');return
 }
 if(e.code==='Escape'){if($('.road-editor')&&!me.room){action('wbHome');return}if(modal&&modal!=='result')closeModal();else if(!modal&&me.screen==='modes')action(me.room?'roomReturn':'home');else if(!modal&&me.screen==='play')show('pause');return}
 if(modal||e.target.tagName==='INPUT'||me.screen==='modes')return;
 if(me.room?.solo&&me.screen==='play'&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.isComposing){
    const digit=/^(?:Digit|Numpad)[0-4]$/.test(e.code)?e.code.at(-1):/^[0-4]$/.test(e.key)?e.key:null;
    if(digit!==null||e.code==='Tab'||e.code==='KeyF'){
       e.preventDefault();if(e.repeat)return;
       const slot=e.code==='Tab'?me.slot%me.room.players.length+1:e.code==='KeyF'?(me.room.pilot?0:1):Number(digit);
       if(slot>me.room.players.length)toast('本局有 '+me.room.players.length+' 个角色');
       else selectPilot(slot);
       return
    }
 }
 if(e.code==='Enter'&&me.room&&!me.room.solo){e.preventDefault();show('chat');$('#chatinput').focus();return}
 let k=key(e.code);if(!k)return;e.preventDefault();if(e.repeat||held.has(e.code))return;unlock();held.set(e.code,k);move(false,k==='jump')
});
window.addEventListener('keyup',e=>{if(held.delete(e.code))move()});
$('#scene').addEventListener('pointerdown',e=>{
 if(me.screen!=='play'||me.room?.solo||modal||me.paused||me.room?.phase!=='play'||!online||performance.now()-markTime<450||e.button!==0)return;
 const r=app.getBoundingClientRect();let u=(e.clientX-r.left)/r.width,v=(e.clientY-r.top)/r.height;
 if(app.classList.contains('portrait'))[u,v]=[v,1-u];
 const x=Math.round(u*1200+(me.scrollX||0)),y=Math.round(v*600);if(y<85||y>490)return;
 markTime=performance.now();me.marks[me.slot]={x,y,slot:me.slot,until:markTime+3500};send({t:'mark',x,y,round:me.room.round,at:Math.round(Date.now()+offset)});sound('message')
});
window.addEventListener('contextmenu',e=>{if(e.target.tagName!=='INPUT')e.preventDefault()});
// Do not paint or download the home screen for a direct invitation or seat restore.
if(desired){
 me.screen='joining';me.paused=true;
 $('#loading').textContent='正在加入房间…';
 // A slow or unavailable server must leave the rest of the lobby usable.
 setTimeout(()=>{if(me.screen==='joining'){me.screen='home';me.paused=false;render()}},4500)
}
connect();
if(!desired)render();
