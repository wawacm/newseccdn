export const colors=[
 ['#169d9c','#67dfc6','#146577','#ffbf37'],['#f58439','#ffc062','#bf4e2b','#548ee6'],
 ['#e3547c','#ff94aa','#aa335e','#8acd5b'],['#9a71cc','#d9a4ef','#694297','#ffae42'],
 ['#418dd9','#7ecaff','#2c579e','#fd6851'],['#79ae45','#bbdf69','#4a782e','#ffcf48'],
 ['#edb432','#ffde69','#bb7718','#e96046'],['#647384','#97b1bb','#435265','#f16469']];
const art = name=>{let img=new Image();img.src=`art/${name}.webp`;return img};
const backgrounds=[];
const background=i=>backgrounds[i]??=art(['lands','coasts','workshops','tides','trails'][i]);
const canvas=document.getElementById('scene');let c=canvas.getContext('2d');
const font='"PingFang SC","Microsoft YaHei",sans-serif';
const clamp=(n,l,h)=>Math.min(h,Math.max(l,n));
function box(x,y,w,h,r,fill,border='',bw=2){
 c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();
 if(border){c.lineWidth=bw;c.strokeStyle=border;c.stroke()}
}
function oval(x,y,a,b,col){
 c.beginPath();c.ellipse(x,y,a,b,0,0,Math.PI*2);c.fillStyle=col;c.fill()
}
function line(x,y,x2,y2,col,w=2){
 c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.lineWidth=w;c.strokeStyle=col;c.stroke();
}
function label(t,x,y,size,fill='#fff',stroke='#633b25',sw=3){
 c.font=`800 ${size}px ${font}`;c.textAlign='center';c.lineJoin='round';
 if(stroke){c.lineWidth=sw;c.strokeStyle=stroke;c.strokeText(t,x,y)}
 c.fillStyle=fill;c.fillText(t,x,y)
}
function diamond(x,y,s,fill){
 c.beginPath();c.moveTo(x,y-s);c.lineTo(x+s*.28,y-s*.28);c.lineTo(x+s*.8,y);c.lineTo(x+s*.24,y+s*.22);c.lineTo(x,y+s);c.lineTo(x-s*.24,y+s*.22);c.lineTo(x-s*.8,y);c.lineTo(x-s*.28,y-s*.28);c.closePath();c.fillStyle=fill;c.fill();
}
// Pixel costumes are drawn from little blocks. Body, feet, leaves and eyes animate independently.
export function sprout(ctx,skin=0,step=0,facing=1,up=false,blink=false){
 const [mid,light,shade,scarf]=colors[skin]||colors[0],ink='#523525',milk='#fff1cf';
 const q=(x,y,w,h,col)=>{ctx.fillStyle=col;ctx.fillRect(x,y,w,h)};
 ctx.save();ctx.scale(facing,1);ctx.translate(-12,-27);
 const foot=(x,y)=>{q(x,y,6,3,ink);q(x+1,y,4,2,'#95513c');q(x+2,y,3,1,'#d68c50')};
 foot(5,24-(up?2:step>0?2:0));foot(14,24-(up?0:step<0?2:0));
 q(5,16,14,8,ink);q(6,18,12,6,shade);q(7,19,10,4,mid);q(11,22,2,3,ink);q(11,22,2,1,shade);
 q(8,20,2,1,light);q(14,20,2,1,light);
 let arm=up?15:18;
 q(3,arm,4,5,ink);q(4,arm+1,2,3,shade);q(4,arm+3,2,1,milk);
 q(17,arm,4,5,ink);q(18,arm+1,2,3,mid);q(18,arm+3,2,1,milk);
 q(4,17,16,3,ink);q(5,17,14,2,scarf);q(7,19,3,2,scarf);q(6,18,2,1,'#ffdf8b');
 q(6,5,12,14,ink);q(4,6,16,12,ink);q(3,7,18,10,ink);q(2,9,20,7,ink);
 q(6,6,12,12,shade);q(4,7,16,10,shade);q(3,9,18,6,shade);
 q(6,6,11,10,mid);q(4,8,15,7,mid);q(5,7,14,8,mid);q(7,6,9,1,light);q(5,7,3,1,light);q(4,8,2,2,light);
 q(6,10,13,7,ink);q(5,11,15,5,ink);q(8,9,9,2,ink);
 q(6,11,13,5,'#ffca8c');q(8,10,9,7,'#ffca8c');q(7,11,11,5,milk);q(8,10,9,6,milk);q(6,12,13,3,milk);
 q(7,14,2,1,'#ff967f');q(16,14,2,1,'#ff967f');
 q(9,blink?13:11,1,blink?1:3,ink);q(15,blink?13:11,1,blink?1:3,ink);
 q(11,14,3,1,ink);q(12,15,1,1,'#f17a52');
 q(11,3,2,4,ink);q(6,1,5,1,ink);q(5,2,7,2,ink);q(7,4,5,1,ink);
 q(6,2,4,1,'#a6dc53');q(8,3,3,1,'#67b139');
 q(14,0,5,1,ink);q(13,1,7,2,ink);q(12,2,6,2,ink);q(12,4,4,1,ink);
 q(14,1,5,1,'#d1ea6c');q(13,2,5,1,'#9cd646');q(13,3,3,1,'#68ad33');
 ctx.restore()
}
const pics=new Map();
export function avatar(skin){
 if(!pics.has(skin)){let el=document.createElement('canvas');el.width=96;el.height=108;let z=el.getContext('2d');z.scale(4,4);z.translate(12,27);sprout(z,skin);pics.set(skin,el.toDataURL())}
 return pics.get(skin)
}
// Reuse the same pixel costume across frames and players. Direction is a transform.
const costumes=new Map();
function costume(skin,step,up,blink){
 const key=skin*8+(up?3:step+1)+(blink?4:0);
 let tile=costumes.get(key);
 if(!tile){
   tile=document.createElement('canvas');tile.width=96;tile.height=108;
   const ctx=tile.getContext('2d');ctx.scale(4,4);ctx.translate(12,27);
   sprout(ctx,skin,step,1,up,blink);costumes.set(key,tile)
 }
 return tile
}
function player(p,body,t,me,scene,bubble){
 let {x,y,v,dir,ground,end,face}=body;
 if(end)return;
 let home=scene==='home', room=scene==='room';
 let scale=home?3.45:room?2.67:2.23;
 let walk=ground&&!!dir,step=walk?Math.sin(t/65):0;
 if(ground)oval(x,y+2,scale*9,scale*2.3,'rgba(64,48,27,.22)');
 c.save();c.translate(Math.round(x),Math.round(y-(walk?Math.abs(step)*2:0)));
 c.scale(scale*(face||1),scale);c.imageSmoothingEnabled=false;
 c.drawImage(costume(p.skin,Math.abs(step)>.3?Math.sign(step):0,!ground,(t+p.slot*343)%3450>3290),-12,-27,24,27);c.restore();
 let ty=y-scale*27-9;
 let txt=home?p.name:`${p.slot}P ${room&&[...p.name].length>4?[...p.name].slice(0,3).join('')+'…':p.name}${p.ready&&room?' ✓':''}`;
 if(home||room)label(txt,clamp(x,61,1139),ty,home?20:15,'#fff','#593c28',4);
 else{
    const nm=me?'我':p.slot+'P';
    box(x-14,ty-17,28,19,8,me?'#ffec80':'#fff9e9','#6a452c',1.5);
    label(nm,x,ty-3,13,'#59311f','',0)
 }
 if(me&&!home){c.beginPath();c.moveTo(x-5,ty+3);c.lineTo(x+5,ty+3);c.lineTo(x,ty+9);c.closePath();c.fillStyle='#f98a34';c.fill()}
 if(bubble&&bubble.until>t){
    let txt=bubble.text.slice(0,18);c.font='bold 16px '+font;let w=c.measureText(txt).width+22, bx=scene==='play'&&x>1185?x:clamp(x,15+w/2,1185-w/2);
    box(bx-w/2,ty-53,w,31,13,'#fffdf5','#ac6938');label(txt,bx,ty-32,16,'#603320','',0);
 }
}
function grass(x,y,w,index){
 index%=4;
 const night=index===3,forest=index===2;
 const tops=night?['#4f8d98','#84d7b3','#324e78']:forest?['#519773','#ade380','#38705f']:index===1?['#c87b32','#ffcc56','#a65430']:['#71ae40','#b5e653','#397c47'];
 const soil=night?'#373d68':forest?'#5f574a':index===1?'#994e36':'#955739';
 const inner=night?'#515681':forest?'#716952':index===1?'#c37445':'#bd7945';
 c.save();c.beginPath();c.roundRect(x,y,w,630-y,9);c.clip();c.fillStyle=soil;c.fillRect(x,y,w,620-y);
 for(let j=0;j<5;j++){
   for(let i=-1;i<w/52+1;i++){
      let k=x+i*52+(j%2)*26;box(k+1,y+17+j*28,49,26,5,inner);box(k+4,y+19+j*28,39,4,2,'#ffffff16');
      if((i+j)%3===0)box(k+16,y+29+j*28,10,5,3,'#25173828');
   }
 }
 box(x,y,w,20,4,tops[2]);
 for(let i=0;i<w;i+=17){let h=9+Math.abs(Math.sin(i+index)*8);box(x+i-2,y+5,21,h,7,tops[2]);box(x+i,y+3,18,h-2,7,tops[0])}
 box(x,y,w,11,4,tops[0]);box(x,y,w,5,2,tops[1]);c.restore();
 for(let i=12;i<w;i+=53){
   const n=Math.sin(i*8+x);if(n<-.3)continue;
   let a=x+i,b=y-1;
   line(a,b,a-5,b-6,tops[0],2);line(a,b,a+3,b-8,tops[0],2);
   if(n>.6){oval(a-5,b-8,4,4,night?'#bdefff':'#fff8cd');oval(a-5,b-8,1.8,1.8,'#ffb41a')}
 }
}
function lantern(x,y,on=true){
 if(on){oval(x,y,31,31,'#ffe05940');oval(x,y,22,22,'#ffe75b75')}
 line(x,y+12,x,y+23,'#932a24',4);
 box(x-9,y-20,18,6,3,'#ffbf4b','#724126');
 box(x-15,y-15,30,30,12,on?'#f04b32':'#86655f','#783324',2.5);
 box(x-9,y-14,18,28,8,on?'#ff9148':'#ab8671');
 if(on){oval(x,y,5,11,'#ffe66c');oval(x-7,y-7,3,4,'#fff9ba')}
 box(x-9,y+12,18,5,2,'#fcca5e','#733a20');
}
function goldStar(x,y,t){
 y+=Math.sin(t/277+x)*4;oval(x,y,27,27,'#fff8b460');
 c.save();c.translate(x,y);c.rotate(Math.cos(t/430+x)*.13);
 c.beginPath();
 for(let i=0;i<10;i++){
   let a=i*Math.PI/5,r=i%2?9:18;c.lineTo(Math.sin(a)*r,-Math.cos(a)*r)
 }
 c.closePath();c.lineJoin='round';c.strokeStyle='#fffbe3';c.lineWidth=7;c.stroke();
 c.strokeStyle='#b56a15';c.lineWidth=3;c.stroke();c.fillStyle='#ffdf3f';c.fill();c.restore();
 oval(x-4,y-4,2.5,2,'#fffbe3');diamond(x+20,y-13,4,'#fff')
}
function envelope(x,y,i,scale=1){
 c.save();c.translate(x,y);c.scale(scale,scale);
 const ink=i?'#204b72':'#96292b',col=i?'#55c7ff':'#ff6f55';
 box(-21,-15,42,30,5,'#fff6d7',ink,3);
 line(-19,-11,0,3,col,4);line(0,3,19,-11,col,4);
 oval(0,3,5,5,ink);oval(0,2,4,4,col);c.restore()
}
function machines(m,f,t){
 const y=454,sun='#ffec8a',ink='#613323';
 if(m.kind==='drum'){
   const beat=Math.max(0,1-(f.k-f.beat)/25);
   const [a,b]=m.drums;
   line(a,479,b,479,'#693423',12);line(a,478,b,478,'#f59d49',6);
   for(const [i,x] of m.drums.entries()){
     const h=beat*(i?12:-8),top=y-h;
     box(x-47,top-4,94,35+h,9,i?'#257e81':'#d54b38',ink,3);
     for(let j=-3;j<=3;j++)oval(x+12*j,top+11,3,3,'#fbd064');
     box(x-52,top-9,104,14,7,i?'#b3ffe7':'#ffdf95',ink,3);
     box(x-40,top-7,80,4,2,'#fff5c8');
     if(!f.l)label(i?'↑':'↓',x,390+Math.sin(t/230)*5,32,sun,'#8c4424',5)
   }
   oval((a+b)/2,479,13,13,ink);oval((a+b)/2,478,9,9,'#e5a446');
   if(!f.l)for(let j=0;j<6;j++)diamond(b,223+(j*22-t/19%22),4,'#fffdc0')
 }else if(m.kind==='cart'){
   const x=m.start+f.rail;
   line(m.start-55,454,m.stop+53,454,'#70432a',8);
   line(m.start-55,452,m.stop+53,452,'#f0c99d',3);
   line(m.stop,453,m.stop,355,'#7b4633',5);oval(m.stop,353,5,5,sun);
   box(m.stop,358,39,23,4,f.l?'#55ad57':'#ee5e32','#803934');label(f.l?'✓':'★',m.stop+18,375,17,'#fff','',0);
   for(let j=-1;j<2;j++)oval(x+j*19,400-Math.cos(j)*6,16,14,j?'#78584a':'#997362');
   box(x-40,397,80,42,[3,3,10,10],'#b56834',ink,3);
   box(x-44,393,88,10,4,'#edb357',ink,3);
   for(const j of [-1,1]){oval(x+j*23,445,11,11,'#4d4050');oval(x+j*23,445,6,6,'#e9bb76')}
   label(f.l?'✓':Math.min(2,f.crew)+' / 2',x,428,18,'#fff8d1','#713920',3);
   if(!f.l)label('→',x-65,402,26,'#fff799',ink,4)
 }else if(m.kind==='prism'){
   const [a,b]=m.prisms,yy=292;
   const beam=(x,y,u,v,on)=>{line(x,y,u,v,on?'#fbb8359b':'#5866a56a',10);line(x,y,u,v,on?'#fffdba':'#f3faffb8',4)};
   const left=f.mirror[0]===1,right=left&&f.mirror[1]===2;
   beam(a,176,a,yy,true);beam(a,yy,b,yy,left);beam(b,yy,b,176,right);
   if(!left)beam(a,yy,a+(f.mirror[0]===2?-70:0),yy+(f.mirror[0]===2?0:78),true);
   if(left&&!right)beam(b,yy,b+(f.mirror[1]===1?0:71),yy+(f.mirror[1]===1?71:0),true);
   for(let [i,x] of m.prisms.entries()){
     const on=i?right:left,mv=f.mirror[i];
     oval(x,173,21,21,'#55518b');oval(x,173,16,16,i&&!right?'#7785b1':'#ffc444');diamond(x,173,14,'#fff7b3');
     oval(x,yy,32,32,'#433d73');oval(x,yy,28,28,on?'#84edca':'#8ccdff');
     c.save();c.translate(x,yy);c.rotate([0,.7854,-.7854][mv]);box(-24,-5,48,10,5,'#fffbe6','#456194',2);c.restore();
     if(!f.l)label(on?'✓':'↑',x,yy+62,25,on?'#b5ffab':'#fffab3','#344f74',4)
   }
 }else if(m.kind==='lift'){
   const x=m.liftX,h=454-f.height;
   for(let i of [-1,1]){
     let px=x+i*74;
     line(px,167,px,455,'#6e4234',5);line(px+1,167,px+1,454,'#f3bb78',2);
     oval(px,166,13,13,'#67412e');oval(px,166,9,9,'#efbd68');
     line(px,h-27,px,h,'#6f4b38',8);oval(px,h-27,6,6,'#ffd57b')
   }
   box(x-83,h,166,21,7,'#b46239','#703621',3);box(x-77,h+1,154,7,3,'#fbd675');
   for(let k=-2;k<=2;k++)oval(x+k*32,h+13,3,3,'#733d24');
   if(!f.l)label('↑',x,h-28,27,'#ffdd71','#6c4630',4)
 }else if(m.kind==='lotus'){
   for(const [i,[x,h]] of m.leaves.entries()){
     c.save();c.globalAlpha=f.l?.5:f.m?1:.46;
     const lit=f.leaf>i;
     line(x,h+5,x+7,534,'#468355',5);
     oval(x,h+6,68,12,'#206951');oval(x,h,68,11,lit?'#a8e85f':'#57bd8a');
     line(x-50,h,x+43,h,'#cce675',3);
     for(let j=-1;j<=1;j++){oval(x+j*9,h-10+Math.abs(j)*4,8,11,lit?'#ff8cab':'#ffefcd')}
     oval(x,h-5,9,5,'#f5b448');c.restore();
     if(!f.l)label(lit?'✓':String(i+1),x,h-36,22,lit?'#c7ff8d':'#fff','#265853',4)
   }
 }else if(m.kind==='post'){
   for(const [i,x] of m.boxes.entries()){
     const posted=f.posted&(1<<i),col=i?'#338ed1':'#ea5a45';
     box(x-6,409,12,45,3,'#a5683c',ink);
     box(x-26,372,52,48,[17,17,5,5],col,ink,3);
     box(x-17,383,34,8,4,'#563636','#ffd8a1');
     label(posted?'✓':i?'B':'A',x,412,16,'#fff','',0);
     if(!f.mail[i]){const u=m.letters[i],h=289+Math.sin(t/240+i)*4;oval(u,h,29,28,'#fff8d783');envelope(u,h,i);label(i?'B':'A',u,h-23,15,'#fff',i?'#245685':'#982d24',3)}
   }
 }else if(m.kind==='bubble'&&!f.l){
   let x=m.edge-45,w=m.shore-m.edge+92;
   c.save();c.globalAlpha=f.m?1:.45;
   const water=c.createLinearGradient(0,167,0,488);
   water.addColorStop(0,'#befaff11');water.addColorStop(1,'#24b0ddd1');
   box(x,167,w,313,32,water,'#dbffffb3',2);
   for(let i=0;i<22;i++){
     const bx=x+30+(i*107)%(w-58)+Math.sin(t/350+i)*9,by=462-((t/(f.m?5:39)+i*37)%272),r=5+i%5*3;
     oval(bx,by,r,r,'#81ecff44');c.strokeStyle='#c5ffffba';c.lineWidth=2;c.stroke();oval(bx-r*.35,by-r*.4,r*.23,r*.16,'#f3ffff')
   }
   label('↑　↑　↑',x+w/2,367+Math.sin(t/280)*4,29,'#e9ffff','#0a769e',4);c.restore()
 }else if(m.kind==='orbit'){
   const x=m.dial,h=272,angle=f.angle*Math.PI/120-Math.PI/2,goal=m.targets[Math.min(1,f.aligned)]*Math.PI/120-Math.PI/2;
   oval(x,h,76,76,'#3c285f');oval(x,h,72,72,'#9b734b');oval(x,h,68,68,'#35345f');
   for(let i=0;i<24;i++)oval(x+Math.cos(i*Math.PI/12)*59,h+Math.sin(i*Math.PI/12)*59,2,2,'#fff6b7');
   c.beginPath();c.arc(x,h,57,goal-.97,goal+.97);c.strokeStyle='#8eed8c';c.lineWidth=12;c.stroke();
   line(x,h,x+Math.cos(angle)*54,h+Math.sin(angle)*54,'#fff5ae',5);
   oval(x,h,17,17,'#da9239');diamond(x,h,15,'#fff5ab');
   if(!f.l){box(x+81,h-15,60,30,12,'#392d58','#f0c978');label(f.aligned+' / 2',x+111,h+6,18,'#fff','',0)}
 }
}

function trails(m,f,t){
 const dark='#5c3c32',cream='#fff2c3',mint='#82ebbd',gold='#ffc552',coral='#fa7950';
 const disc=(x,y,r,col,edge=dark)=>{
    oval(x,y,r+3,r+3,edge);oval(x,y,r,r,col);oval(x-r*.37,y-r*.46,r*.24,r*.16,'#ffffff80')
 };
 const pad=(x,col,text)=>{
    box(x-48,443,96,18,7,dark);box(x-45,441,90,13,5,col,dark,2.5);
    box(x-40,443,80,3,2,'#ffffff86');box(x-26,456,52,24,8,dark,'#ffe9b8');
    label(text,x,474,16,cream,'',0)
 };
 const streak=(x,y,dx,dy,col)=>{
    c.save();c.setLineDash([5,9]);line(x,y,dx,dy,col,3);c.restore()
 };
 const flower=(x,y,open,col)=>{
    c.save();c.translate(x,y);
    line(0,9,0,65,'#325c38',8);line(-2,10,-2,63,'#82c83d',3);
    for(let side of [-1,1]){
       c.save();c.translate(side*13,46);c.rotate(-side*.54);oval(0,0,18,8,'#346635');oval(0,-1,16,6,'#8cce46');c.restore()
    }
    if(open){
       for(let j=0;j<8;j++){c.rotate(Math.PI/4);oval(0,-20,12,18,dark);oval(0,-20,10,16,col);oval(0,-24,5,8,'#fff6ca8c')}
       disc(0,0,13,gold);for(let j of [-1,1])oval(j*4,-1,1.8,2.5,dark);
    }else{
       oval(0,0,18,24,'#2d684d');oval(0,0,15,21,'#9dd34a');
       oval(0,-9,11,14,col);line(-12,8,1,16,'#468c4a',5);line(2,16,14,4,'#468c4a',5)
    }
    c.restore()
 };
 if(m.kind==='bloom'){
    const x=314;
    for(const [i,px] of m.pads.entries()){
       const col=i?'#68c6ff':'#ff9c6a';
       box(px-29,287,58,40,12,'#286778',dark,3);box(px-25,290,50,32,9,col);
       label(f.l?'✓':f.stage?f.gardeners[1-i]+'P':i?'右':'左',px,314,21,'#fff','#304052',3);
       if(f.pour){
         const a=i?-1:1;
         for(let j=0;j<9;j++){let u=(t/700+j/9)%1;oval(px+a*121*u,330+19*u-146*u*(1-u),3.5,4,'#3f98c7');oval(px+a*121*u,329+19*u-146*u*(1-u),2.2,3,'#a6faff')}
       }
    }
    flower(x-36,347,f.stage>=1,'#ffeccd');flower(x+36,347,f.stage>=2,'#ff9979');
    box(x-69,408,138,45,13,'#bc6039',dark,3);box(x-76,402,152,16,6,'#ffbd73',dark,3);
    box(x-46,427,92,15,6,'#653623');box(x-43,430,86*(f.l?1:f.pour/m.hold),9,4,mint);
    if(!f.l)label(f.stage?'换位':'浇水',x,254,22,cream,dark,5)
 }else if(m.kind==='catch'){
    for(const [i,x] of m.rings.entries()){
       const serving=i===f.stage&&!f.toss;
       const col=f.l?mint:serving?gold:'#6ed5fa';
       pad(x,col,i?'右':'左');
       oval(x,443,52,10,'#704045');oval(x,441,49,8,col);oval(x,441,40,5,'#703c33');
       if(!f.l){
         const dest=i===(1-f.stage);
         if(!dest&&f.toss)continue;
         box(x-32,204,64,32,11,dest?'#286984':'#b9493e','#fff5c2');
         label(dest?'接住':'起跳',x,227,18,'white','',0);
         if(dest){streak(x,246,x,359,'#fffbcc');label('↓',x,364,27,cream,dark,4)}
       }
    }
    if(!f.l){
       let from=m.rings[f.stage],to=m.rings[1-f.stage],q=clamp(f.toss/m.airtime,0,1);
       const point=u=>[from+(to-from)*u,294+110*u-660*u*(1-u)];
       for(let a=1;a<17;a++){const [x,y]=point(a/17);oval(x,y,3,3,'#fff7d5d9')}
       const [x,y]=point(q);
       c.save();c.translate(x,y+(f.toss?0:Math.sin(t/240)*4));c.rotate(7*q+t*.0007);
       disc(0,0,23,cream);for(let k=0;k<3;k++){c.rotate(2*Math.PI/3);c.beginPath();c.moveTo(0,0);c.arc(0,0,22,0,Math.PI/3);c.fillStyle=['#f06349','#fcba32','#36b8b4'][k];c.fill()}
       disc(0,0,5,cream);c.restore()
    }
    for(let i=0;i<2;i++){disc(312+i*34,435,12,i<f.stage?mint:'#7a4b52');if(i<f.stage)label('✓',312+i*34,441,14,dark,'',0)}
 }else if(m.kind==='forge'){
    for(const [i,x] of m.posts.entries()){
       const base=i===f.stage&&!f.l,hit=i===f.stage+1&&!f.l;
       const col=i<f.stage||f.l?mint:base?(f.crew?mint:gold):hit?coral:'#bca48d';
       if(i<=f.stage+1)pad(x,col,String(i+1));
       if(base){box(x-40,266,80,30,10,'#225e54',cream);label(f.crew?'已稳住':'站这里',x,287,17,'#fff','',0);label('↓',x,340,27,gold,dark,4)}
       if(hit){
          streak(x,302,x,419,'#fff3c7');
          box(x-12,275,24,47,4,'#8994a2',dark,3);box(x-27,268,54,23,7,col,dark,3);
          box(x-23,271,46,6,3,'#fff6bb');line(x-8,308,x+9,302,'#fff5df',4);
          label('↑',x,356+Math.sin(t/230)*5,28,cream,dark,5);
          label('跳撞',x,250,19,cream,dark,5)
       }
    }
    for(let i=f.stage;i<3;i++){
       const a=m.ends[i],b=m.ends[i+1];streak(a+5,475,b-4,475,'#fffad4bb')
    }
 }else if(m.kind==='launch'){
    for(const [i,x] of m.rockets.entries()){
       const col=f.l?mint:i?'#a6a6ff':'#57dfdf',charge=f.charge[i];
       const dx=m.targets[i]-x;
       if(!f.l){
         for(let j=0;j<26;j++){let u=j/26;oval(x+u*dx,450-880*u*(1-u),3,3,j%2?col:'#fff8e7')}
         if(!f.stage){
            box(x-41,292,82,33,12,'#342e5c','#ffdf89');
            label(charge?'站稳':'跳落',x,315,18,charge?mint:cream,'',0);
            if(charge){box(x-40,330,80,10,5,'#392948');box(x-38,332,76*charge/m.window,6,4,gold)}
            else label('↑',x,365+Math.sin(t/290)*4,27,cream,'#3a2856',4)
         }
       }
       pad(x,charge?gold:col,i?'B':'A');
       for(let side of [-1,1]){
          let k=x+side*51;box(k-8,418,16,40,5,'#56497c','#302349');
          box(k-8,415,16,17,5,col,'#302349');oval(k-1,417,5,3,cream);
          if(f.stage&&!f.l)for(let j=0;j<7;j++){let u=(t/380+j/7)%1;diamond(k+Math.sin(j*3)*14,423-u*72,5*(1-u),cream)}
       }
    }
 }
}


function mechanisms(m,f,t){
 if(f.stage!=null)trails(m,f,t);
 machines(m,f,t);
 if(m.kind==='wind'){
   const x=m.launch,active=f.m||f.p.some(p=>p[9]),u=t/440;
   if(!f.l){
     for(let j=0;j<23;j++){
       const k=(j/23+(active?t/1360:0))%1;
       const px=x+(m.land-x)*k,py=427-880*k*(1-k);
       oval(px,py,4,3.5,active?'#f7ffff':'#eefaff8c')
     }
     label('↑',x,383+Math.sin(u*2)*6,32,'#d7fcff','#186787',5);
     for(let j=0;j<3;j++){
       const yy=437-(t/(active?4:24)+j*22)%65;
       line(x-19,yy,x,yy-10,'#edfdffcc',4);line(x,yy-10,x+19,yy,'#edfdffcc',4)
     }
   }
   box(x-52,446,104,21,7,'#2789a3','#1c5264',3);
   box(x-47,440,94,13,6,active?'#b2fbff':'#72d0ef','#255174',3);
   for(let i=-3;i<=3;i++)line(x+i*12-4,450,x+i*12+4,443,'#226379',4)
 }else if(m.kind==='lantern'){
   const x=m.arch;
   for(let k of [-1,1]){
     let a=x+k*71;
     box(a-8,316,16,138,4,'#cb6342','#73342b',3);
     box(a-14,433,28,21,4,'#ae8f77','#6b493b');
     line(a-k*22,307,a-k*22,336,'#86352a',3);
     lantern(a-k*22,345,f.light>=2)
   }
   box(x-87,297,174,24,6,'#dc6943','#843928',3);
   box(x-96,292,192,9,4,'#473f55','#342a3b');
   box(x-39,290,78,30,6,'#873728','#ffcc65',2);
   label(f.light>=2?'已交接':'交灯',x,311,16,'#ffeab8','',0);
   if(!f.light)lantern(m.pickup,400+Math.sin(t/340)*5);
   box(m.beacon-7,391,14,63,3,'#b36138','#743d2e');
   box(m.beacon-18,399,36,9,4,'#f3c979','#653122');
   lantern(m.beacon,379,!!f.l);
   if(f.light===2)label('↓',m.beacon,334+Math.sin(t/305)*5,26,'#fff48b','#94381f',4)
 }else if(m.kind==='ferry'&&!f.l){
   const x=m.jetty+f.boat;
   for(const j of [-1,1]){
     let a=x+j*70;
     box(a-5,423,10,46,4,'#ba6d37','#633f2c');
     box(a-8,419,16,9,4,'#ffd775','#67391f');
     oval(a,477,23,10,'#325a70');oval(a,476,16,6,'#4390aa')
   }
   c.beginPath();c.moveTo(x-70,431);c.quadraticCurveTo(x,455,x+70,431);c.strokeStyle='#9d5628';c.lineWidth=5;c.stroke();
   box(x-96,454,192,21,7,'#9b522c','#543525',3);
   for(let j=0;j<8;j++){
     let a=x-96+24*j;
     box(a,454,24,15,4,'#eb994b','#814424');box(a+2,455,20,5,2,'#ffdb88')
   }
   for(let j of [-1,1]){box(x+j*71-5,454,10,20,2,'#fff0ab','#714830',2)}
   box(x-30,482,60,25,11,f.crew>=2?'#187a73':'#8c4427','#ffe9ac');
   label(Math.min(2,f.crew)+' / 2',x,500,17,'#fff','',0);
   label('→',m.dock,438+Math.sin(t/340)*5,33,'#fff9c5','#2b705b',4)
 }else if(m.kind==='bell'){
   for(const [i,x] of m.bells.entries()){
     const lit=f.l||m.sequence[f.bell]===i+1;
     let y=292+Math.sin(t/310+i)*2;
     line(x,161,x,y-25,'#574b54',5);line(x-1,161,x-1,y-25,'#dfa750',2);
     box(x-14,156,28,9,4,'#d9b267','#55415a');
     if(lit)oval(x,y,41,41,'#ffda6b44');
     oval(x,y+21,8,10,'#f88439');box(x-6,y-32,12,12,5,'#f7c657','#6c4245');
     box(x-23,y-24,46,40,[22,22,3,3],lit?'#ffcc47':'#94bed6','#49394c',3);
     box(x-28,y+11,56,10,5,lit?'#ffeb78':'#b9d6e4','#503a40',3);
     label(String(i+1),x,y+6,23,'#4f3740','',0);
     if(lit&&!f.l)label('↑',x,y+65+Math.sin(t/201)*4,26,'#fff083','#55364c',4)
   }
 }
 if(f.stars)for(const [i,[x,y]] of m.stars.entries())if(!f.stars[i])goldStar(x,y,t)
}
function directions(model,t){
 let badges;
 for(const [slot,b] of Object.entries(model.marks)){
   if(b.until<t){delete model.marks[slot];continue}
   const p=model.room.players.find(v=>v.slot===b.slot);if(!p)continue;
   const {x,y}=b,col=colors[p.skin][2];
   if(b.call){
      const left=model.room.journey?.v===2?model.scrollX||0:0,off=x-left;
      const dx=left+clamp(off,91,1109);
      let dy=clamp(y-66,139,303);
      if(off<0||off>1200)dy=354;
      badges??=[];
      // Keep simultaneous requests from teammates near the same edge readable.
      while(dy>122&&badges.some(b=>Math.abs(b.x-dx)<161&&Math.abs(b.y-dy)<44))dy-=45;
      if(dy<122)continue;
      badges.push({x:dx,y:dy});
      const title=(off<0?'◀ ':'')+slot+'P '+b.call+(off>1200?' ▶':'');
      c.save();c.globalAlpha=clamp((b.until-t)/350,0,1);
      box(dx-80,dy-29,160,42,18,b.call==='求助'?'#a8402e':'#195d53','#ffe9aa',3);
      label(title,dx,dy,22,'#fff','',0);c.restore();continue
   }
   c.save();c.globalAlpha=clamp((b.until-t)/390,0,1);
   const q=((b.until-t)%850)/850;
   c.beginPath();c.arc(x,y,12+(1-q)*20,0,Math.PI*2);c.strokeStyle='#fff';c.lineWidth=4;c.stroke();c.strokeStyle=col;c.lineWidth=2;c.stroke();
   oval(x,y,7,7,'#fff');oval(x,y,5,5,col);line(x,y-44,x,y-5,'white',6);line(x,y-44,x,y-5,col,3);
   const dx=x-(model.scrollX||0)>1140?x-40:x;
   box(dx,y-51,40,25,7,col,'#fff',2);label(slot+'P',dx+20,y-33,16,'#fff','',0);c.restore()
 }
}

function board(m,f,t){
 const {edge,shore,pads,seed,exit}=m;
 let y=454;
 if(f.b||f.rim>edge){
   const end=f.b?shore:f.rim;
   line(edge-2,y+12,end+2,y+12,'#633d31',9);
   let len=end-edge,n=Math.ceil(len/31);
   for(let i=0;i<n;i++){
     let x=edge+i*len/n;
     box(x,y,len/n-1,18,3,'#ce763a','#704431',2);box(x+1,y+1,len/n-4,6,2,'#ffce75');
     oval(x+7,y+9,2,2,'#9d572e')
   }
 }else if(m.kind!=='ferry'){
   c.save();c.setLineDash([5,11]);line(edge+7,y+2,shore-7,y+2,'#fffbd6a6',3);c.restore()
 }
 for(let [i,x] of pads.entries()){
   let down=f.l||(f.m&(1<<i));let green=!!down;
   box(x-41,y-10,82,13,4,'#eab872','#674229',2);
   box(x-33,y-(down?10:18),66,down?5:13,4,green?'#7ec643':'#e65443','#71442e',2);
   box(x-29,y-(down?10:17),58,4,2,green?'#c1ee65':'#ff9281');
   if(!f.l){let by=y-48+Math.sin(t/260+i)*4;label(green?'✓':'↓',x,by,26,green?'#aaf265':'#ffec62','#854424',4)}
 }
 mechanisms(m,f,t);
 let [dx,dy]=exit,open=f.l&&f.g&&(!f.stars||f.stars.every(Boolean));
 box(dx-44,dy-112,88,114,[44,44,6,6],'#874825','#54311f',4);
 box(dx-38,dy-106,76,106,[38,38,4,4],'#efaf58','#ffdc89',3);
 box(dx-30,dy-95,60,95,[30,30,2,2],open?'#fff9bb':'#754333','#603928',3);
 if(!open){
    for(let i=-2;i<=2;i++)line(dx+i*11,dy-84+Math.abs(i)*5,dx+i*11,dy-4,'#895237',9);
    box(dx-10,dy-57,20,24,10,'#633722','#f9db79',5);box(dx-15,dy-47,30,23,5,'#ffa944','#703417',2);oval(dx,dy-38,3,4,'#78371c')
 }else{
    oval(dx,dy-44,19,38,'#fffde6');label('→',dx,dy-33,30,'#d48822','',0);
    for(let j=0;j<5;j++)diamond(dx+Math.cos(t/480+j*2)*36,dy-((t/19+25*j)%99),5,'#fff6a0')
 }
 label(open?'集合！':'出口',dx,dy-125,18,'#fff','#59351f',4);
 if(!f.g){
   let [sx,sy]=seed;sy+=Math.sin(t/290)*4;
   oval(sx,sy,30,30,'#fff6a436'); oval(sx,sy,22,22,'#fff6a464');
   line(sx,sy-11,sx+3,sy-23,'#744a21',4);
   oval(sx+9,sy-20,8,4,'#508f2c');oval(sx+10,sy-22,7,3,'#a9e755');
   oval(sx,sy,17,16,'#94491e');oval(sx,sy-1,15,14,'#ffac22');oval(sx,sy-4,13,10,'#ffdc37');oval(sx-6,sy-8,4,3,'#fffce4');
   diamond(sx+20,sy-15,6,'#fffedb');diamond(sx-22,sy+8,4,'#fffedb');
   if(m.kind==='stack'||m.kind==='final'){c.save();c.setLineDash([3,8]);line(sx,sy+28,sx,448,'#fff7c4b0',2);c.restore();oval(sx,452,26,5,'#fff4aaad')}
 }
}
let terrain=null,paintedLevel=-1;
function routeMap(zone){
 return {edge:zone.edge*50,shore:zone.shore*50,exit:[zone.exit*50,454],kind:'journey',zone}
}
function routeBoard(z,f,preview=false){
 const a=z.edge*50,b=z.shore*50,door=z.exit*50;
 const small=(s,x,y,fill='#4a362a')=>{const w=18+s.length*15;box(x-w/2,y-19,w,26,9,fill,'#fff3cc',2);label(s,x,y,15,'#fff','',0)};
 const plank=(x,y,w,fill='#d18b4b')=>{
   box(x,y,w,22,7,fill,'#703d27',3);box(x+2,y+1,w-4,6,3,'#ffe693');
   for(let u=x+11;u<x+w-3;u+=25){line(u,y+9,u,y+18,'#894e31',2);oval(u+6,y+11,1.7,1.7,'#fff0c3')}
 };
 if(!z.strip){
 const flag=z.start*50,open=f.l||preview;
 line(flag,453,flag,338,'#694327',7);oval(flag,337,7,7,'#fff6ab');
 c.fillStyle=z.check?'#108865':'#3f85c8';c.beginPath();c.moveTo(flag,341);c.lineTo(flag+61,349);c.lineTo(flag+48,360);c.lineTo(flag+61,375);c.lineTo(flag,371);c.fill();
 label(z.check?'营地':'起点',flag+24,363,16,'#fff','',0);
 box(door-42,340,84,114,35,'#83452e','#4e3323',4);box(door-34,347,68,107,32,open?'#ffe58b':'#986b58','#ffc770',4);
 box(door-26,357,52,94,28,open?'#fff8d0':'#67472f');label(open?'➜':'×',door,419,31,open?'#cc6c27':'#ffd370','',0);
 small(f.z===f.lastZone?'终点':'集合',door,321,'#87522d');
 }
 if(z.gear==='steps'){
    const x=z.platform*50,y=454-z.height*50;
    plank(x-70,y,140,'#b176ce');for(let j=-1;j<=1;j++)oval(x+38*j,y+23,18,9,'#bcbce7');
    small('跳台',x,y-23,'#674579')
 }else if(z.gear==='chime'){
    const x=a-50,on=!!(f.m&1),open=f.b;
    if(open)plank(a,454,b-a,'#168670');
    else for(let u=a+5;u<b;u+=30)box(u,453,21,7,3,'#fff3c9b3');
    for(const [u,lit] of [[a-200,on],[x,open]]){
      box(u-42,444,84,12,6,'#763b2a');box(u-37,lit?444:435,74,lit?8:16,6,lit?'#66e5af':u===x?'#ffca53':'#58c0ec','#67412d',3)
    }
    small(open?'已接通':on?'守住！':'压住',a-200,340,on?'#186954':'#285578');
    const ink='#6d382a',brass=open?'#67e2b5':on?'#ffcb48':'#e4a361';
    line(x,235,x,260,ink,6);oval(x,261,10,10,ink);oval(x,261,6,6,'#ffe88a');
    oval(x,307,9,9,ink);oval(x,307,6,6,'#ffe089');
    box(x-20,264,40,40,[20,20,6,6],brass,ink,4);box(x-28,294,56,12,6,brass,ink,4);
    line(x-11,276,x-11,287,'#fff8cc',5);
    for(const side of [-1,1])if(on){line(x+32*side,271,x+42*side,263,ink,4);line(x+35*side,284,x+49*side,284,ink,4)}
    label(open?'✓':'↑',x,353,27,'#fff7c9',ink,5);small(open?'钟桥已开':'跳起撞钟',a+122,393,open?'#166149':'#864122')
 }else if(z.gear==='raft'){
    const x=f.cool||a+52;
    line(a+12,486,b-12,486,'#f8dc9e',3);
    plank(x-82,454,164,'#268c87');oval(x-57,477,17,9,'#965339');oval(x+57,477,17,9,'#965339');
    small('摆渡',x,400,'#275971')
 }else if(z.gear==='warp'){
    for(const [x,col] of [[a-36,'#4d5ee5'],[b+32,'#a64aca']]){
      c.save();c.globalAlpha=.77;oval(x,400,31,55,col);c.restore();
      c.beginPath();c.ellipse(x,400,30,53,0,0,Math.PI*2);c.strokeStyle='#fff8bd';c.lineWidth=4;c.stroke();
      label('»',x,411,34,'white','',0)
    }
    small('传送',(a+b)/2,395,'#6846a1');
    for(let x=a+24;x<b;x+=42)label('›',x,439,27,'#fff9c8','#694685',3)
 }else if(!z.strip||!z.leaf&&!z.rock){
    if(f.b)plank(a,454,b-a,z.gear==='twin'?'#a26f39':'#19947b');
    else for(let x=a+3;x<b;x+=29)box(x,457,21,6,3,'#fff4c5bb');
    if(z.gear!=='pulse'){
      for(let j=z.gear==='timer'?1:0;j<2;j++){
        const x=a-(j===1?50:200),pressed=(f.m&(1<<j))||(z.gear==='twin'&&f.cool&(1<<j));
        box(x-39,446,78,10,5,'#714626');
        box(x-34,pressed?445:437,68,pressed?7:14,5,pressed?'#62e285':j?'#53c4ee':'#ff9061','#724325',2);
        small(z.gear==='timer'?'踩亮':pressed?'✓':z.gear==='lock'?(j?'右 · 跳':'左 · 跳'):j?'右':'左',x,339,pressed?'#267047':'#794d2a')
      }
    }
    let notice=z.gear==='lock'?(f.b?'已解锁':f.cool>0?(f.cool/60).toFixed(1)+' 秒':'同心锁'):z.gear==='twin'?(f.b?'已接通':'双人踏板'):z.gear==='timer'&&!f.cool?'限时桥':(f.b?'收桥 ':'开桥 ')+(Math.abs(f.cool)/60).toFixed(1)+' 秒';
    small(notice,(a+b)/2,389,f.b?'#176655':'#895125')
 }
 if(z.rock){
    const x=z.rock*50;
    c.save();c.fillStyle=f.rock>=-38?'#f14d383f':'#e67f291c';c.fillRect(x-38,110,76,344);c.restore();
    for(let j=-2;j<=2;j++){line(x+j*14-5,455,x+j*14+2,465,'#fff1a4',5);line(x+j*14+2,465,x+j*14+9,455,'#95351c',5)}
    const y=f.rock<0?142:100+9*f.rock;
    oval(x,y,25,23,'#5a3833');oval(x-2,y-3,22,19,'#8e6651');oval(x-8,y-9,8,4,'#c49770');
    if(f.rock<0)small(preview?'落石':f.rock< -60?'落石 '+Math.ceil(-f.rock/60):'快避开',x,207,f.rock< -60?'#8e4429':'#bb2b1d')
 }
 if(z.leaf&&!(f.gold&(1<<f.z))){
   const x=z.leaf*50;
   oval(x,306,28,28,'#ffeb9080');c.save();c.translate(x,306);c.rotate(-.83);oval(0,0,24,13,'#aa5d12');oval(0,-1,21,10,'#ffc228');line(-24,0,17,0,'#fff2a8',3);line(0,0,7,-7,'#ffef9c',2);c.restore();
   diamond(x+22,281,7,'#fffde7')
 }
}
export function previewRoute(canvas,z,idx,count,collision){
 const ctx=canvas.getContext('2d'),bg=background(4),prior=c;
 c=ctx;
 try{
   c.fillStyle='#b5def1';c.fillRect(0,0,1200,600);
   if(bg.complete&&bg.naturalWidth){
     const w=bg.naturalWidth/2,h=bg.naturalHeight/2;
     c.drawImage(bg,z.skin%2*w,Math.floor(z.skin/2)*h,w,h,0,0,1200,600)
   }else if(!bg.complete)bg.addEventListener('load',()=>{if(canvas.isConnected)previewRoute(canvas,z,idx,count,collision)},{once:true});
   c.fillStyle='#2e929f';c.fillRect(0,506,1200,94);
   grass(-12,454,z.edge*50+12,z.skin);grass(z.shore*50,454,1212-z.shore*50,z.skin);
   if(collision){
     c.fillStyle='#ef406551';c.fillRect(z.edge*50,474,(z.shore-z.edge)*50,126);
     if(z.rock)c.fillRect(z.rock*50-38,112,76,342);
     for(const [x,w] of [[0,z.edge*50],[z.shore*50,1200-z.shore*50]])box(x,450,w,9,2,'#3df798');
     if(z.gear==='steps')box(z.platform*50-81,444-z.height*50,162,10,2,'#3df798');
   }
   routeBoard(z,{z:idx,lastZone:count-1,m:0,b:z.gear==='pulse',cool:z.gear==='pulse'?180:0,rock:-140,gold:0},true);
   for(let j=1;j<24;j++){line(j*50,0,j*50,565,'#3b344544',1.6);label(String(j),j*50,583,21,'white','#4e3622',4)}
   for(let j=0;j<9;j++)line(0,454-j*50,1200,454-j*50,'#3b344531',1.5)
 }finally{c=prior}
}

function landscape(index,t,f,map){
 const terrainKey=map.zone?'j'+[index,map.edge,map.shore].join('-'):index;
 if(!terrain||paintedLevel!==terrainKey){
   terrain=document.createElement('canvas');terrain.width=1800;terrain.height=900;
   let view=c;c=terrain.getContext('2d');c.scale(1.5,1.5);
   grass(-12,454,map.edge+12,index);grass(map.shore,454,1212-map.shore,index);
   if(map.exit[1]<454)grass(974,map.exit[1],237,index);
   paintedLevel=terrainKey;c=view;
 }
 const bg=background(Math.floor(index/4));
 if(bg.complete&&bg.naturalWidth){
    let w=bg.naturalWidth/2,h=bg.naturalHeight/2;
    c.drawImage(bg,(index%2)*w+2,Math.floor(index%4/2)*h+2,w-4,h-4,0,0,1200,600);
 }
 for(let j=0;j<22;j++)diamond((j*197+t*.012)%1210,180+Math.sin(j*35+ t/1800)*160,1.8+j%3,'#fff8d393');
 c.fillStyle=['#50b8c9','#e4a361','#339c99','#37639a'][index%4];c.fillRect(0,517,1200,96);
 for(let i=0;i<13;i++){let a=(t/22+i*47)%490;box(map.edge-50+a,525+i%4*16,22+i%2*12,3,2,'#e3fff266')}
 c.drawImage(terrain,0,0,1200,600);
 if(map.zone)routeBoard(map.zone,{...f,lastZone:map.lastZone});else board(map,f,t)
}

// The editor and the actual game draw the same visible slice of the strip.
export const roadSizes={chime:[7,3],cap:[4,3],wind:[5,3],twin:[7,3],lock:[7,3],timer:[4,3],steps:[3,3],raft:[3,3],warp:[3,3],pulse:[3,3],pit:[1,1],rock:[1,1],thorn:[1,1],ledge:[1,1],leaf:[0,0],save:[0,0]};
// Sorted columns let both the camera and prediction skip a long offscreen prefix.
export function firstColumn(objects,x){
 let lo=0,hi=objects.length;
 while(lo<hi){
    const mid=(lo+hi)>>>1;
    if(objects[mid][1]*50<x)lo=mid+1;else hi=mid
 }
 return lo
}
function roadState(map,frame,i){
 const [kind,col]=map.objects[i],x=col*50,t=frame.k,pace=map.pace;
 const gate=frame.gates?.[i],lock=frame.locks?.[i];
 let b=!!gate,cool=gate===-1?3:gate?Math.max(1,gate-t):lock?lock[2]-t:0,m=0;
 if(kind==='pulse'){
    const span=270-pace*30,u=t%(span+115);b=u<span;cool=b?span-u:u-span-115
 }else if(kind==='raft'){
    const dt=170-20*pace,half=dt+72,u=Math.abs(t%(2*half)-half);
    cool=x-100+Math.round(200*clamp((half-u-36)/dt,0,1))
 }else if(kind==='lock'&&lock)m=+!!lock[0]+2*!!lock[1];
 else if(kind==='chime'||kind==='twin'||kind==='timer'||kind==='lock'){
    if(b)m=3;
    else for(const p of frame.p||[])if(!p[6]&&p[5]&&p[2]===454){
      if(Math.abs(p[1]-x+350)<=38)m|=1;
      if(Math.abs(p[1]-x+200)<=38)m|=2
    }
 }
 const period=265-35*pace;
 return {b,cool,m,rock:(t+col*7)%period-period+48,gold:frame.gold?.includes(i)?1:0,z:0}
}
function nearestRim(map,f,x){
 for(let i=firstColumn(map.objects,x-350);i<map.objects.length;i++){
    const [kind,col]=map.objects[i],d=col*50-x;
    if(d< -350)continue;if(d>350)break;
    if((kind==='wind'||kind==='cap')&&map.objects[i][2]===1)continue;
    if(kind!=='pit'&&roadSizes[kind][1]!==3)continue;
    const v=roadState(map,f,i);
    if(v.b||kind==='warp'||kind==='raft')continue;
    const r=kind==='pit'?50:150;
    return {kind:'road',edge:col*50-r,shore:col*50+r}
 }
 return {kind:'road',edge:Infinity,shore:-Infinity}
}
function flagAt(x,title,on){
 line(x,452,x,326,'#563627',7);oval(x,324,7,7,'#fff0a1');
 c.fillStyle=on?'#167961':'#306aa7';c.beginPath();c.moveTo(x,329);c.lineTo(x+76,333);c.lineTo(x+64,349);c.lineTo(x+76,368);c.lineTo(x,364);c.fill();
 label(title,x+33,354,16,'#fff','',0)
}
const strips=new Map();
function surface(a,b,skin,collision){
 if(b<=a)return;
 let tile=strips.get(skin);
 if(!tile){
   tile=document.createElement('canvas');tile.width=800;tile.height=180;
   const prev=c;c=tile.getContext('2d');c.translate(0,-420);grass(-18,454,850,skin);c=prev;strips.set(skin,tile)
 }
 let x=a;
 while(x<b){
   const at=((x%800)+800)%800,w=Math.min(b-x,800-at);
   c.drawImage(tile,at,0,w,180,x,420,w,180);x+=w
 }
 if(collision)box(a,451,b-a,8,2,'#3bffc7')
}
// A wind column, its landing platform and the timer share one grid anchor.
function springCap(x,safe,collision,t){
 const brown='#712d31',cream='#fff3c7';
 box(x-19,414,38,safe?42:158,14,'#f1c88c',brown,4);
 box(x-11,427,10,safe?20:135,5,cream);
 oval(x,421,66,12,brown);oval(x,419,62,10,'#fdb06b');
 for(let j=-3;j<=3;j++)line(x+j*14,419,x+j*8,428,brown,2);
 c.beginPath();c.moveTo(x-64,417);c.bezierCurveTo(x-57,380,x+57,380,x+64,417);
 c.quadraticCurveTo(x,406,x-64,417);c.fillStyle='#ed5446';c.fill();c.strokeStyle=brown;c.lineWidth=4;c.stroke();
 oval(x-42,403,7,5,cream);oval(x+42,403,7,5,cream);
 box(x-32,396,64,13,7,'#ffce4a',brown,2);
 for(let j=-1;j<=1;j++){const u=x+j*17;line(u-5,405,u,400,brown,3);line(u,400,u+5,405,brown,3)}
 const y=423+Math.sin(t*.11)*3;
 box(x-197,435,44,10,5,'#fff8cf',brown,2);
 line(x-182,y+6,x-168,y-8,brown,8);line(x-182,y+6,x-168,y-8,'white',4);
 line(x-180,y-8,x-168,y-8,'white',4);line(x-168,y-8,x-168,y+4,'white',4);
 if(collision){line(x-73,408,x+73,408,'#73f5cc',4);line(x-32,408,x+32,408,'#ffed61',5)}
}
function windFan(x,col,t,pace,safe,collision){
 const span=162-18*pace,u=(t+7*col)%(span+90),on=u<span;
 const pad=x-191,ink=on?'#12605b':'#5b4d55',shine=on?'#7dffe4':'#e6d8c2';
 c.save();
 if(on){
   const g=c.createLinearGradient(0,234,0,450);
   g.addColorStop(0,'#a6fff800');g.addColorStop(1,'#22d4cdb0');c.fillStyle=g;c.fillRect(pad-51,234,103,215);
   for(let i=0;i<4;i++){
      const y=435-(t*2+i*46)%184;
      c.globalAlpha=Math.min(1,(y-240)/54);
      for(const dx of [-25,13]){
         line(pad+dx,y,pad+dx+12,y-10,'#13645d',7);line(pad+dx+12,y-10,pad+dx+24,y,'#13645d',7);
         line(pad+dx,y,pad+dx+12,y-10,'#e8fff4',4);line(pad+dx+12,y-10,pad+dx+24,y,'#e8fff4',4)
      }
   }
   c.globalAlpha=1
 }
 box(pad-51,442,103,15,6,ink,'#fff6d1',2);
 for(let i=-2;i<=2;i++)box(pad+18*i-5,446,11,6,3,shine);
 box(pad-66,193,132,35,13,ink,'#fffbcc',2);
 label((on?'起跳 ':'等风 ')+((on?span-u:span+90-u)/60).toFixed(1)+' 秒',pad,217,18,'#fff','',0);
 box(x-79,284,158,23,10,'#39867e','#224c55',3);box(x-78,284,156,9,5,'#9cfbda');
 for(const n of [-1,0,1]){const a=x+n*37;line(a-5,298,a+3,302,'#d5f7df',3);line(a+3,302,a+8,298,'#d5f7df',3)}
 if(safe)label('练习风口',x,332,18,'#fff','#235452',4);
 if(collision){box(pad-51,413,103,40,3,'#5affae66');box(x-90,279,180,10,3,'#5affae99')}
 c.restore()
}
function roadPaint(map,f,offset,edit,scenic=false){
 const bg=background(4),skin=map.skin,left=Math.floor(offset),right=left+1200;
 if(scenic)c.clearRect(0,0,1200,600);
 else{c.fillStyle='#b5def1';c.fillRect(0,0,1200,600)}
 if(bg.complete&&bg.naturalWidth){
   const w=bg.naturalWidth/2,h=bg.naturalHeight/2,drift=Math.round(left*.11)%2400;
   for(let i=0;i<4;i++){
     const x=i*1200-drift;if(x>=1200||x<=-1200)continue;
     c.save();c.translate(x+(i%2?1200:0),0);c.scale(i%2?-1:1,1);
     c.drawImage(bg,(skin%2)*w+2,Math.floor(skin/2)*h+2,w-4,h-4,0,0,1200,600);c.restore()
   }
 }
 c.save();c.translate(-left,0);
 c.fillStyle=['#50b8c9','#e4a361','#339c99','#37639a'][skin];c.fillRect(left,514,1200,90);
 const objects=[];
 let end=left;
 for(let i=firstColumn(map.objects,left-430);i<map.objects.length;i++){
   const [kind,col,height]=map.objects[i],x=col*50;
   if(x<left-430)continue;if(x>right+430)break;
   const gap=(kind==='wind'||kind==='cap')&&height===1?0:kind==='pit'?50:roadSizes[kind][1]===3?150:0;
   if(gap&&x+gap>left&&x-gap<right){
     surface(end,Math.min(x-gap,right),skin,edit?.collision);
     end=Math.max(end,x+gap);
     if(edit?.collision)box(x-gap,457,gap*2,100,0,'#e72f385f');
     for(let j=0;j<4;j++)box(x-gap+5+(f.k+j*63)%(gap*2-30),522+12*j,23,3,2,'#e5fff3bb');
   }
   objects.push([kind,col,height,i])
 }
 surface(end,right,skin,edit?.collision);
 if(edit){
   for(let j=Math.ceil(left/50);j*50<right;j++){
     line(j*50,60,j*50,480,j%5?'#fff9df66':'#fffeeed1',j%5?1:1.8);
     if(j%2===0)label(String(j),j*50,475,15,'#fff9dd','#503120',3)
   }
   for(let j=1;j<=7;j++)line(left,454-j*50,right,454-j*50,'#f9fae948',1.3)
 }
 for(const [kind,col,h,i] of objects){
    const x=col*50,s=roadState(map,f,i);
    if(kind==='cap'){springCap(x,h===1,edit?.collision,f.k);continue}
    if(kind==='wind'){windFan(x,col,f.k,map.pace,h===1,edit?.collision);continue}
    if(kind==='save'){flagAt(x,!edit&&f.cp>=col?'已保存':'保存点',true);continue}
    if(kind==='thorn'){
      box(x-39,448,78,9,3,'#973626','#561d1a',2);
      for(let j=-1;j<=1;j++){
        const a=x+j*23;c.beginPath();c.moveTo(a-12,448);c.lineTo(a,421);c.lineTo(a+12,448);c.closePath();
        c.fillStyle='#ff704e';c.fill();c.strokeStyle='#733529';c.lineWidth=3;c.stroke();line(a,428,a-5,443,'#fff3be',3);
      }
      if(edit?.collision)box(x-33,424,66,30,2,'#fb282b75');continue
    }
    if(kind==='pit'){
       for(const a of [x-64,x+64]){line(a-6,457,a,469,'#ffe997',5);line(a+6,457,a,469,'#ffe997',5)}
       continue
    }
    if(edit?.collision&&kind==='rock')box(x-38,110,76,343,3,'#e8383d66');
    if(edit?.collision&&['steps','ledge'].includes(kind))box(x-81,444-h*50,162,10,2,'#3df798');
    const gear=kind==='ledge'?'steps':kind;
    routeBoard({strip:true,gear,edge:col-3,shore:col+3,platform:col,height:h,rock:kind==='rock'?col:0,leaf:kind==='leaf'?col:0},s,!!edit)
 }
 const start=map.start*50,door=map.exit*50;
 if(start>left-90&&start<right+90){
    flagAt(start,'起点',false);
    if(edit){c.save();c.translate(start,454);c.scale(2.2,2.2);sprout(c,0);c.restore()}
 }
 if(f.flagEnd){if(door>left-90&&door<right+90)flagAt(door,'到这里',true)}
 else if(door>left-80&&door<right+80){
    box(door-43,340,86,114,[40,40,6,6],'#89432b','#492e23',4);
    box(door-34,347,68,107,[34,34,3,3],'#ffdf86','#ffba56',4);
    box(door-26,357,52,95,[27,27,3,3],'#fff9c8');label('➜',door,419,33,'#c36b26','',0);
    box(door-35,302,70,28,10,'#774321','#fff5c9',2);label('终点',door,322,18,'#fff7d9','',0)
 }
 if(edit?.chosen&&edit.chosen*50>=left-90&&edit.chosen*50<=right+10){
    const x=edit.chosen*50;
    c.beginPath();c.moveTo(x-12,292);c.lineTo(x+12,292);c.lineTo(x,309);c.closePath();
    c.fillStyle='#ffda5a';c.fill();c.strokeStyle='#704624';c.lineWidth=3;c.stroke()
 }
 if(edit?.ghost){
    const {x,y,w,bad}=edit.ghost;
    box(x-w/2,y-28,w,55,8,bad?'#e8494150':'#3fec9955',bad?'#e43b33':'#fafff5',3)
 }
 c.restore()
}
// All eight cards and the still preview use the same decoded scene atlas.
const latestPreview=new WeakMap();
export function previewRoad(el,map,offset,opts){
 if(opts.still){
   const bg=background(4);
   if(!bg.naturalWidth){
      if(!latestPreview.has(el))bg.addEventListener('load',()=>{
         const draw=latestPreview.get(el);latestPreview.delete(el);
         if(el.isConnected)draw?.()
      },{once:true});
      latestPreview.set(el,()=>previewRoad(el,map,offset,opts))
   }else if(opts.scenic&&!el.dataset.sharp){
      const w=bg.naturalWidth/2,h=bg.naturalHeight/2;
      for(const tile of el.closest('.voyage-sheet').querySelectorAll('.voyage-art')){
         const skin=Number(tile.dataset.skin);
         tile.getContext('2d').drawImage(bg,(skin%2)*w+2,Math.floor(skin/2)*h+2,w-4,h-4,0,0,tile.width,tile.height)
      }
      el.dataset.sharp='1'
   }
 }
 const old=c;c=el.getContext('2d');c.save();
 try{c.setTransform(el.width/1200,0,0,el.height/600,0,0);roadPaint(map,{k:opts.tick,gold:[],cp:0},offset,opts.scenic?null:opts,opts.scenic)}
 finally{c.restore();c=old}
}


export function scene(model){
 let route=null,road=null,focusSlot=0,focusX=0;
 let poses={},prev=performance.now(),screen='',lastRound='';
 let walker={x:602,y:388,dir:0,face:1,v:0,ground:true,z:0};
 const resize=()=>{
   let ratio=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(canvas.clientWidth*ratio);canvas.height=Math.round(canvas.clientHeight*ratio)
 };
 resize();window.addEventListener('resize',()=>requestAnimationFrame(resize));
 function halt(){
   for(const b of Object.values(poses)){b.air=b.catchup=b.spring=null;b.dir=0;b.input={}}
 }
 function frame(f,reset=false){
   const time=performance.now();
   if(reset&&model.room){
     road=model.room.journey?.v===2&&model.room.phase!=='room'?model.room.journey:null;
     if(!road||lastRound!==model.room.round){focusSlot=0;model.scrollX=0}
     route=model.room.journey?.v===1?{...routeMap(model.room.journey.zones[f.z]),lastZone:model.room.journey.zones.length-1}:null;
     background(route||road?4:Math.floor(model.room.level/4))
   }
   if(reset&&model.room?.round!==lastRound){poses={};lastRound=model.room?.round}
   if(model.paused)halt();
   const fallen=f.d>model.frame?.d;
   if(model.room?.drill&&!model.room.drill.last)f.flagEnd=true;
   model.frame=f;
   for(const [slot,x,y,v,dir,ground,end,ack,on,flight=0] of f.p){
      let b=poses[slot];
      const respawn=road&&b&&(fallen&&y===454&&Math.abs(b.x-x)>65||Math.abs(x-(b.target?.x??x))>295)||fallen&&x<345&&y===454&&b&&(b.y>470||b.x-x>140)||route?.zone.gear==='warp'&&b&&x-b.x>215;
      if(!b||respawn||reset&&b.target?.on===0&&model.room.phase==='play'&&Math.abs(b.x-x)>160)poses[slot]=b={x,y,v,face:dir||1,dir,ground,end,input:{}};
      // A stalled TCP stream can deliver a whole jump before the next paint.
      // Preserve at most one measured apex, not a queue of old positions.
      if(!model.room?.solo&&slot!==model.slot){
        const before=b.target;
        if(reset||model.paused||flight||on||end||respawn||fallen||model.room.phase!=='play'){
           b.air=b.catchup=null
        }else if(!ground){
           b.catchup=null;
           if(before?.ground&&v<0)b.air={start:time,floor:before.y,top:y,shown:b.y};
           if(b.air)b.air.top=Math.min(b.air.top,y)
        }else if(b.air){
           const arc=b.air;b.air=null;
           if(time-arc.start<125&&Math.abs(y-arc.floor)<3&&y-arc.top>65&&y-arc.shown<32){
              b.catchup={at:time,x,y,dir,top:arc.top}
           }
        }
      }
      b.target={slot,x,y,v,dir,ground,end,ack,on,flight,time,k:f.k};
      if(model.room?.solo||slot===model.slot){
        const input=b.input;
        if(model.room.phase!=='play'&&model.room.phase!=='room')input.walk=null;
        if(ack>=input.seq)input.moveAt=0;
        if(input.walk?.pendingStop===ack&&!dir&&ground&&y===454){
           // Consume the confirmed difference from future strides, never move backwards.
           const walk=input.walk;
           walk.reserve=clamp((walk.x-x)*walk.dir/5,0,6);
           walk.pendingStop=0
        }
        if(input.walk&&ack>=input.walk.seq){
           if(dir!==input.walk.dir||end||flight||respawn||on)input.walk=null;
           else if(input.walk.tick==null)input.walk.tick=f.k-1
        }
        // Infer the spring impulse from the first descending-contact sample.
        // The existing velocity/height pair distinguishes both impulses without another packet.
        if(road&&v<=-15&&y<=408&&y>300){
           for(const speed of [19.5,17.25]){
              const n=(v+speed)/.75;
              if(n<0||!Number.isInteger(n)||Math.abs(y-(408-speed*n+.375*n*(n+1)))>.11)continue;
              const tick=f.k-n;
              if(b.spring?.tick!==tick){
                 const at=b.spring&&!b.spring.tick?b.spring.at:time-n/.06;
                 b.spring={at,speed,tick};input.lastJump=null
              }
              break
           }
        }
        if(b.spring&&(end||flight||reset||model.paused||ground&&(b.spring.tick||ack>=b.spring.seq&&time-b.spring.at>700)))b.spring=null;
        if(respawn||flight||end||v < -15||road&&input.lastJump&&y<input.lastJump.y-135||model.frame.height>0&&ground)input.lastJump=null;
        if(input.lastJump&&ack>=input.lastJump.seq){
           if(!ground)input.lastJump.air=true;
           else if(input.lastJump.air||time-input.lastJump.at>650)input.lastJump=null;
        }
      }
   }
 }
 function acted(jump){
    if(model.screen==='home'){
       if(jump&&!walker.z){walker.v=-12;walker.ground=false}
       return
    }
    const at=performance.now();
    // A solo handoff must leave the previous actor's unacknowledged stop and jump intact.
    // In group control all actors see the input now, even during a delayed downlink.
    for(const [key,b] of Object.entries(poses)){
       if(Number(key)!==model.slot&&!(model.room?.solo&&model.room.pilot===0))continue;
       const input=b.input;
       input.moveAt=at;input.seq=model.seq;
       if(!model.dir||model.paused)input.walk=null;
       else if(input.walk?.dir!==model.dir){
          input.walk={at,seq:model.seq,dir:model.dir,x:b.x,tick:null,steps:0,
             // A newer turn may begin while the previous stop is still travelling.
             pendingStop:road&&b.target.ack<model.seq-1?model.seq-1:0}
       }
       if(jump&&b.ground&&!model.paused&&!b.end){
          // Show the first step immediately, including taps just before a paint.
          const floor=b.y;b.y-=5;
          input.lastJump={at:at-6,y:floor,seq:model.seq,air:false};b.v=-14.4;b.ground=false
       }
    }
 }
 function advance(b,mine,now,dt){
   const a=b.target;if(!a||model.paused)return;
   const solo=model.room?.solo,local=(mine||solo)&&!a.end;
   const dir=local?(mine||model.room.pilot===0?model.dir:0):a.dir;
   const {walk,lastJump,moveAt,seq}=b.input;
   if(dir)b.face=dir;
   b.dir=dir;b.end=a.end;
   const elapsed=clamp(now-a.time,0,95);
   const lead=local?Math.min(165,(model.baseRtt||model.rtt)*.5)+elapsed:elapsed;
   const adjust=(err,friction,max)=>clamp(err*(1-Math.pow(friction,dt)),-max*dt,max*dt);
   if(a.flight){
      const map=model.maps[model.room.level],u=clamp((a.flight-1+(model.paused?0:elapsed*.06))/66,0,1);
      const dual=map.kind==='launch',side=dual&&model.frame.pilots[0]===a.slot?0:1;
      const from=dual?map.rockets[side]:map.launch,to=dual?map.targets[side]:map.land;
      b.x+=adjust(from+(to-from)*u-b.x,.46,15);
      b.y+=adjust(454-880*u*(1-u)-b.y,.44,19);
      b.v=a.v;b.ground=false;b.face=1;return
   }
   // Other players ease toward a confirmed position. Extrapolating stale
   // direction packets past a stop makes the next packet pull them back.
   let dest=local?a.x+a.dir*lead*.3:a.x;
   // Wait for the server to see a key edge. Old frames mustn't undo a local release.
   const pending=local&&moveAt&&a.ack<seq;
   const course=!local?null:road?nearestRim(road,model.frame,a.x):model.screen==='play'?(route||model.maps[model.room.level]):null;
   const rim=model.frame?.rim??course?.edge;
   // PHP walks in five-unit steps. Its last supported step can fall short
   // of the geometric edge by up to four units. Keep the same foot grid.
   const bank=solo&&dir>0&&a.x<=rim+11?a.x+5*Math.floor((rim+11-a.x)/5):rim+11;
   const shore=course?.shore-11;
   const farBank=solo&&dir<0&&a.x>=shore?a.x-5*Math.floor((a.x-shore)/5):shore;
   // Count only time since the direction actually changed. A whole render
   // interval on keydown used to add a phantom step, especially on slow frames.
   let stride=dt;
   if(local&&dir&&walk?.dir===dir){
      const age=Math.max(0,(now-walk.at)*.06);
      // Half a step covers the server's nearest-tick rounding at release.
      const steps=Math.max(walk.steps,.5,age-.5-(walk.reserve||0));
      stride=clamp(steps-walk.steps,0,3);
      walk.steps=steps;
      // Stop extrapolating on a stalled socket. An old packet must never
      // substitute for the acknowledgement of a later direction change.
      if(pending&&now-moveAt>2300)stride=0;
   }
   // Compare the held key's wall time with the ticks actually acknowledged.
   // Advance free movement on flat ground or a regular jump. The server still owns every collision.
   const floorWalk=local&&course&&walk?.tick!=null&&dir===walk.dir&&dir===a.dir&&
       !a.on&&!a.flight&&(a.ground&&a.y===454||!a.ground&&a.y<454&&(a.v>=-14.4||b.spring))&&
       !['cart','ferry','lift','bubble'].includes(course.kind);
   if(local&&model.screen==='room'&&walk&&dir===walk.dir&&dir===a.dir&&!a.on){
      // Waiting rooms do not advance the game timer. Use the press origin
      // instead of treating each arriving sample as a brand new walk.
      const gap=(walk.x-a.x)*dir+5*walk.steps;
      if(gap>=690)stride=0;
      dest=clamp(a.x+dir*clamp(gap,0,690),19,1181)
   }else if(floorWalk){
      const remaining=clamp(walk.steps-(a.k-walk.tick),0,138);
      if(remaining>=138)stride=0;
      dest=a.x+dir*5*remaining;
      if(!model.frame.b&&a.ground&&!lastJump){
         if(a.x<=rim+11)dest=Math.min(dest,bank);
         if(a.x>=shore)dest=Math.max(dest,farBank)
      }
      dest=clamp(dest,road?road.start*50-30:19,road?road.exit*50+40:1181)
   }
   if(local)b.x+=dir*5*stride;
   if(local&&course&&!model.frame.b&&a.ground&&a.y===454&&!lastJump&&!a.on){
      // A late snapshot must not let a grounded player walk on a missing bridge.
      if(dir>0&&a.x<=rim+11)b.x=Math.min(b.x,bank);
      if(dir<0&&a.x>=shore)b.x=Math.max(b.x,farBank)
   }
   if(!pending){
      const err=dest-b.x;
      if(!dir&&!a.dir&&a.ground&&Math.abs(err)<1)dest=b.x=a.x;
      else if(!local&&road&&!a.on&&!a.end){
         // Catch up to the newest confirmed sample after a stall, without
         // replaying buffered frames or extrapolating past a stop.
         const gap=Math.abs(err),speed=5+Math.min(3.5,Math.max(0,gap-13)*.32);
         b.x+=Math.sign(err)*Math.min(gap,speed*dt)
      }else if(!local&&dir*err>0&&Math.abs(err)<=40&&!a.on){
         // Smooth a teammate's three-tick samples at walking speed. Leave
         // larger gaps to the bounded catch-up used after network stalls.
         b.x+=dir*Math.min(Math.abs(err),(5+Math.max(0,Math.abs(err)-20)*.2)*dt)
      }else if(!local||!dir||Math.abs(err)>7)b.x+=adjust(dest-b.x,local?.84:.62,local?7:13);
   }
   if(local&&course?.kind==='cart'&&!model.frame.l&&dir===1&&a.x<=course.start+model.frame.rail)b.x=Math.min(b.x,course.start+model.frame.rail-41);
   b.x=clamp(b.x,road?road.start*50-30:19,road?road.exit*50+40:1181);
   if(local&&course?.kind==='bubble'&&model.frame.m&&!model.frame.l&&b.x>=course.edge-45)b.input.lastJump=null;
   // At tick 34 a regular jump from the bank crosses the mushroom at y=408.
   // Sample the foot at contact, even when the renderer skips a frame.
   if(local&&road&&!b.spring&&lastJump?.y===454&&now-lastJump.at>=34/.06&&now-lastJump.at<700){
      const t=lastJump.at+34/.06,x=b.x-dir*.3*(now-t);
      const obj=road.objects[firstColumn(road.objects,x-73)];
      if(obj?.[0]==='cap'&&Math.abs(x-50*obj[1])<=73){
         b.spring={at:t,speed:Math.abs(x-50*obj[1])<=32?19.5:17.25,seq:lastJump.seq};
         b.input.lastJump=null
      }
   }
   if(local&&b.spring){
      const {at,speed,tick}=b.spring,n=Math.max(0,(now-at)*.06);
      if(n<112&&(tick||n<78)){
         const y=Math.min(454,408-speed*n+.375*n*(n+1));
         b.y+=clamp(y-b.y,-22*dt,22*dt);b.v=-speed+.75*n;b.ground=false;return
      }
      b.spring=null
   }
   // Replay one local ballistic arc, never a second jump when an old takeoff arrives late.
   if(local&&b.input.lastJump){
      const age=now-lastJump.at,n=clamp(age*.06,0,37.4);
      if(age<640||age<3500&&(a.ack<lastJump.seq||lastJump.air&&!a.ground&&a.y<lastJump.y)){
        let y=lastJump.y+Math.min(0,-14.4*n+.375*n*(n+1));
        if(a.ground&&a.ack>=lastJump.seq&&a.y<lastJump.y)y=Math.min(y,a.y);
        b.y+=clamp(y-b.y,-18*dt,18*dt);b.v=-14.4+.75*n;b.ground=age>=630;return
      }
      b.input.lastJump=null
   }
   if(!local&&b.catchup){
      const arc=b.catchup,u=clamp((now-arc.at+9)/275,0,1);
      if(u<1&&!model.paused&&a.ground&&!a.end&&a.y===arc.y&&(!a.dir||a.dir===arc.dir)&&Math.abs(a.x-arc.x)<98){
         const height=Math.min(132,arc.y-arc.top);
         b.y+=clamp(arc.y-4*height*u*(1-u)-b.y,-18*dt,18*dt);
         b.v=u<.5?-1:1;b.ground=false;return
      }
      b.catchup=null
   }
   let n=Math.min(5,lead*.06);
   let destY=a.ground||model.paused?a.y:a.y+a.v*n+.375*n*n;
   if(!a.ground&&a.y<454)destY=Math.min(model.screen==='room'?479:454,destY);
   if(solo&&a.ground&&b.y>a.y)b.y=a.y;
   b.y+=adjust(destY-b.y,.52,19);b.v=a.v;b.ground=a.ground;
   if(a.ground&&Math.abs(b.y-a.y)<2)b.y=a.y;
   if(b.air)b.air.shown=Math.min(b.air.shown,b.y)
 }
 function paint(now){
   requestAnimationFrame(paint);
   let dt=Math.min(3,(now-prev)*.06);prev=now;
   if(model.screen==='modes'||model.screen==='joining'||document.hidden)return;
   if(screen!==model.screen){screen=model.screen;resize()}
   c.setTransform(canvas.width/1200,0,0,canvas.height/600,0,0);
   c.clearRect(0,0,1200,600);
   if(model.screen==='home'){
      // The stationary garden already belongs to the canvas CSS background.
      for(let j=0;j<16;j++)diamond(422+(j*471%365)+Math.sin(now/1200+j)*6,95+(j*37%114),2+Math.sin(now/370+j)*1.7,'#ffffdbcc');
      walker.dir=model.dir;
      if(model.dir)walker.face=model.dir;
      walker.x=clamp(walker.x+model.dir*3.5*dt,97,1103);
      walker.y=clamp(walker.y+model.vertical*2.7*dt,309,492);
      walker.v+=.76*dt;walker.z=Math.min(0,walker.z+walker.v*dt);
      if(!walker.z){walker.v=0;walker.ground=true}
      if(walker.z)oval(walker.x,walker.y,28,7,'#65442938');
      player({name:model.name,skin:model.skin,slot:1},{...walker,y:walker.y+walker.z},now,true,'home',model.bubbles[0]);
      return;
   }
   if(!model.room||!model.frame)return;
   // Draw the camera and every actor from the same simulation instant.
   // Once the player stops, no trailing camera motion should slide them back.
   for(const p of model.room.players){
      const pose=poses[p.slot];if(!pose)continue;
      const a=pose.target;
      // Unseen remote teammates need only the side indicator. Retain the
      // normal camera path while following a teammate after finishing.
      if(road&&a&&!model.paused&&!model.room.solo&&p.slot!==model.slot&&!poses[model.slot]?.target?.end&&
         (Math.max(pose.x,a.x)<model.scrollX-230||Math.min(pose.x,a.x)>model.scrollX+1430)){
         pose.x=a.x;pose.y=a.y;pose.end=a.end;pose.dir=a.dir;pose.v=a.v;pose.ground=a.ground;pose.catchup=null;
         if(a.dir)pose.face=a.dir;
      }else advance(pose,p.slot===model.slot,now,dt)
   }
   if(model.screen==='room'){
      c.fillStyle='#fffcf7';c.fillRect(0,0,1200,600);
      c.fillStyle='#ff9052';c.fillRect(0,479,1200,121);
      c.fillStyle='#ffad72';c.fillRect(0,479,1200,5)
   }else if(road){
      const followed=poses[model.slot]?.end?model.frame.p.find(p=>!p[6])?.[0]||model.slot:model.slot;
      const x=Math.round(poses[followed]?.x??road.start*50);
      const target=clamp(x-418,0,Math.max(0,road.exit*50-990));
      const travel=x-focusX,delta=target-model.scrollX;
      if(focusSlot!==followed||Math.abs(travel)>80)model.scrollX=target;
      else if(delta*travel>0){
         // Follow only as far as the actor actually walked on this frame.
         const step=Math.round(delta*(1-Math.pow(.76,dt)));
         model.scrollX+=Math.sign(travel)*Math.min(Math.abs(travel),Math.abs(step))
      }
      focusSlot=followed;focusX=x;
      roadPaint(road,model.frame,model.scrollX,null);
      c.save();c.translate(-model.scrollX,0)
   }else if(route)landscape(16+route.zone.skin,now,model.frame,route);
   else landscape(model.room.level,now,model.frame,model.maps[model.room.level]);
   let ps=[...model.room.players].sort((a,b)=>(a.slot===model.slot)-(b.slot===model.slot));
   for(let p of ps){
      let b=poses[p.slot];if(!b)continue;
      if(road&&(b.x<model.scrollX-190||b.x>model.scrollX+1390))continue;
      c.globalAlpha=p.online?1:.45;
      player(p,b,now,p.slot===model.slot,model.screen,model.bubbles[p.slot]);
      if(model.screen==='play'&&model.frame.holder===p.slot)lantern(b.x+27,b.y-66+Math.sin(now/175)*3);
      if(model.screen==='play'&&model.frame.mail){
        const i=model.frame.mail.indexOf(p.slot);
        if(i>=0&&!(model.frame.posted&(1<<i)))envelope(b.x+25,b.y-59,i,.73)
      }
      c.globalAlpha=1
   }
   if(model.screen==='play'&&model.room.phase==='play')directions(model,now);
   if(road){
     c.restore();
     const groups=[[],[]];
     for(const p of ps){
       const b=poses[p.slot];if(!b||b.end||model.marks[p.slot]?.call)continue;
       const x=b.x-model.scrollX;
       if(x<0||x>1200)groups[x<0?0:1].push(p.slot)
     }
     for(const [side,slots] of groups.entries())if(slots.length){
       const x=side?1140:60;
       box(x-54,244,108,32,15,'#244b42dd','#fff5c9',2);
       const txt=slots.length>3?slots.length+' 人':slots.join('·')+'P';
       label(side?txt+' ›':'‹ '+txt,x,266,18,'#fff','',0)
     }
   }
 }
 requestAnimationFrame(paint);
 return {frame,acted,resize,halt}
}
