'use strict';
(() => {
const E=window.RTS,$=s=>document.getElementById(s),cv=$('world'),ctx=cv.getContext('2d'),mini=$('minimap'),mc=mini.getContext('2d');
const player='#65d6c9',enemy='#ef7e59', light='#f3de9a',cols=['#68874c','#718f51','#6d8950','#789553','#627e46'];
const resourceColors={food:'#f0ac7b',wood:'#b0d58d',gold:'#f4ce6b',stone:'#d5d5cd'};
const resword={food:'粮食',wood:'木材',gold:'黄金',stone:'石料'};
const xy=(a,b)=>({x:a,y:b}),clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
const local={
 build:[['house','Q'],['store','W'],['farm','E'],['camp','R'],['range','T'],['stable','Y'],['tower','U'],['siege','I']],
 train:{villager:'V',spear:'Q',bow:'Q',horse:'Q',ram:'Q',age:'G'}
};
let g=E.make(), playing=false,paused=false,modal='start',selected=[],placing=null,mode=null,pt=null,drag=null,marker=null,keys=new Set(),toastUntil=0,speed=1,uw=0,uh=0,frameTime=0,clock=0,hudAt=0,lastPanel='',lastGameEnd=null;
const cam={x:8.5,y:32.8,z:1}; const touches=new Map();let pinch=null;
const width=()=>cv.clientWidth,height=()=>cv.clientHeight;
const mid=()=>xy(width()/2,height()*.48);
function projection(x,y){const m=mid(),dx=x-cam.x,dy=y-cam.y;return {x:m.x+(dx-dy)*23*cam.z,y:m.y+(dx+dy)*12*cam.z};}
function unprojection(x,y){const m=mid(),dx=(x-m.x)/(23*cam.z),dy=(y-m.y)/(12*cam.z);return {x:cam.x+(dx+dy)/2,y:cam.y+(dy-dx)/2};}
function home(){const h=g.buildings.find(b=>b.type==='hall'&&b.p===0);if(h){cam.x=h.x;cam.y=h.y+1.2;}}
function canvasSize(c){const d=Math.min(devicePixelRatio||1,2),w=Math.round(c.clientWidth*d),h=Math.round(c.clientHeight*d);if(c.width!==w||c.height!==h){c.width=w;c.height=h;}return d;}
function poly(c,points,f,stroke=null){c.beginPath();points.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.closePath();if(f){c.fillStyle=f;c.fill();}if(stroke){c.strokeStyle=stroke;c.stroke();}}
function line(c,x,y,x2,y2,col,w=1){c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.strokeStyle=col;c.lineWidth=w;c.stroke();}
function el(c,x,y,rx,ry,f,stroke=null){c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);if(f){c.fillStyle=f;c.fill();}if(stroke){c.strokeStyle=stroke;c.stroke();}}
function p(a){return a.map(s=>xy(s[0],s[1]));}
function hash(n){return ((Math.imul(n+71,1597334677)>>>9)%8192)/8192;}
function bar(percent,w=29){const f=clamp(percent,0,1);ctx.fillStyle='#191f16';ctx.fillRect(-w/2,-1,w,5);ctx.fillStyle=f>.55?'#a9d884':f>.28?'#dfba5d':'#ed785c';ctx.fillRect(-w/2+1,0,(w-2)*f,3);}
function tile(x,y){
 const n=y*E.N+x,seen=g.seen[n],vis=g.vision[n],t=g.terrain[n],s=projection(x,y),z=cam.z;
 if(s.x<-52*z||s.x>width()+52*z||s.y<-42*z||s.y>height()+35*z)return;
 const plat=p([[s.x,s.y],[s.x+23*z+.4,s.y+12*z],[s.x,s.y+24*z+.6],[s.x-23*z-.4,s.y+12*z]]);
 const bank=t!==5&&[[1,0],[-1,0],[0,1],[0,-1]].some(([a,b])=>g.terrain[(y+b)*E.N+x+a]===5);
 const color=t===5?'#427b83':bank?'#8d9561':cols[t];
 poly(ctx,plat,seen?color: t===5?'#223c3c':'#253326');
 if(seen){
  const c=hash(n),X=s.x+(c-.5)*24*z,Y=s.y+12*z+(hash(n+502)-.5)*8*z;
  if(t===5){line(ctx,X-8*z,Y,X+7*z,Y+1.4*z,'#79abaaaa',z);if(c>.43)line(ctx,X-5*z,Y+3*z,X+4*z,Y+3*z,'#294f59aa',z);}
  else if(c>.24){line(ctx,X,Y,X+3*z,Y-2*z,c>.7?'#b5b87a99':'#4b754a77',z);if(c>.65)line(ctx,X+5*z,Y+3*z,X+6.5*z,Y,'#9eac6c99',z);}
  if(!vis)poly(ctx,plat,'#12231e78');
 }
}
function tree(o){
 const s=.83+o.h*.43;ctx.scale(s,s);
 el(ctx,3,1,13,5,'#2836196e');ctx.fillStyle='#644c2d';ctx.fillRect(-2,-22,3.5,22);
 const cs=['#314e30','#3b6237','#4e7340','#698c48','#89a657'];
 el(ctx,0,-19,14,11,cs[0]);el(ctx,-8,-22,9,10,cs[1]);el(ctx,6,-23,12,11,cs[1]);el(ctx,0,-30,11,11,cs[2]);el(ctx,-3,-31,7,8,cs[3]);el(ctx,-4,-35,3.6,3,cs[4]);
 for(let j=0;j<9;j++){const k=hash(o.id*11+j);ctx.fillStyle=j%2?'#87a65a88':'#253f2c77';ctx.fillRect((k-.5)*19,-21-hash(o.id+j+80)*16,2,1.2);}
}
function node(o){
 if(o.type==='wood')return tree(o);
 const st=o.type==='stone',gold=o.type==='gold';el(ctx,3,2,13,5,'#28361960');
 if(st||gold){for(let i=0;i<3;i++){const x=(i-1)*7,y=i%2*-4,h=i===1?13:9;poly(ctx,p([[x-6,y],[x-6,y-h/2],[x-1,y-h],[x+4,y-h+.5],[x+7,y-h/2],[x+6,y+1],[x+1,y+3]]),gold?'#a7823b':'#798379','#4f624f');poly(ctx,p([[x-6,y-h/2],[x-1,y-h],[x+4,y-h],[x+7,y-h/2],[x+2,y-h/2+2]]),gold?'#e6c46a':'#bec8b1');line(ctx,x+1,y+2,x+2,y-h/2+2,gold?'#795d39':'#637066');}return;}
 el(ctx,-5,-4,10,6,'#3a6738');el(ctx,4,-6,9,8,'#487e45');el(ctx,0,-9,8,5,'#649950');
 for(let i=0;i<9;i++){let a=hash(o.id*7+i),b=hash(o.id*9+i);el(ctx,(a-.5)*18,-2-b*10,1.5,1.4,i%2?'#dc8260':'#ac5352');}
}
function houseBody(w,h,color,highlight){
 const a=w*1.06,k=w*.54,b=w*.83,r=w*.42;
 poly(ctx,p([[-a,-k],[0,-2*k],[a,-k],[0,0]]),'#e1d1a1','#4b4934');
 poly(ctx,p([[-a,-k],[0,0],[0,-h],[-a,-h-k]]),'#b09d72','#514c37');
 poly(ctx,p([[0,0],[a,-k],[a,-h-k],[0,-h]]),'#d3c49a','#5e563d');
 for(const q of [-.65,-.27,.31,.65]){const x=q*a,top=-h-Math.abs(x)*.5;line(ctx,x,top,x,top+h,'#6d4c39',1.7);}
 ctx.fillStyle='#403f32';ctx.fillRect(4,-h+2,4.6,h-4);ctx.fillRect(-9,-h-2,4.4,h-4);
 const y=-h-k;
 poly(ctx,p([[-a-4,y+1],[-b,y-10],[0,y-22],[b,y-10],[a+4,y+1],[0,y+k+4]]),color,'#272e27');
 poly(ctx,p([[-a-4,y+1],[-b,y-10],[0,y-22],[0,y-9],[0,y+k+4]]),highlight,'#493a2d');
 for(let q=0;q<5;q++){const z=q/5;line(ctx,-b-(a+4-b)*z,y-10+11*z,0,y-22+(k+26)*z,'#eee1b12a');line(ctx,0,y-22+(k+26)*z,b+(a+4-b)*z,y-10+11*z,'#17201948');}
 line(ctx,-a-5,y+1,0,y+k+4,'#292c24',2);line(ctx,0,y+k+4,a+5,y+1,'#252c25',2);
 line(ctx,-b,y-10,0,y-22,'#c7b26b',1.5);line(ctx,0,y-22,b,y-10,'#806d50',1.5);
}
function building(o,on){
 const c=o.p?enemy:player,roof=o.p?'#88504a':'#3d6a65',lit=o.p?'#a86453':'#55827a';
 let r=o.r*23;el(ctx,4,3,r*1.13,r*.35,'#17281766');
 if(on){ctx.lineWidth=1.7;el(ctx,0,0,r*1.07,r*.46,null,light);}
 if(o.type==='farm'){poly(ctx,p([[-17,0],[0,-9],[18,0],[0,9]]),'#8d6c43','#d5ae6c');for(let i=0;i<6;i++){const a=-13+i*4.5;line(ctx,a,-Math.min(i,5-i)*2.4,a+11,5-Math.abs(i-2)*1.7,o.n>0?'#dabc6a':'#67583e',1.8);}if(on){ctx.save();ctx.translate(0,-17);bar(o.n/230);ctx.restore();}}
 else if(o.left){poly(ctx,p([[-r,0],[0,-r*.52],[r,0],[0,r*.52]]),'#ad9462','#dbc288');for(const a of [-.7,-.34,.34,.7])line(ctx,r*a,2,r*a,-13-Math.abs(a)*5,'#70533a',1.5);
 ctx.save();ctx.translate(0,-23);bar(1-o.left/o.time);ctx.restore();}
 else{
  if(o.type==='hall'){
   ctx.save();ctx.translate(-21,-3);houseBody(14,13,roof,lit);ctx.restore();ctx.save();ctx.translate(20,-3);houseBody(14,13,roof,lit);ctx.restore();
   houseBody(23,17,roof,lit);ctx.save();ctx.translate(0,-18);houseBody(15,13,roof,lit);ctx.restore();line(ctx,13,-48,13,-75,'#d4bc82');poly(ctx,p([[13,-75],[28,-71],[13,-66]]),c,'#574835');
  }else if(o.type==='tower'){houseBody(11,30,roof,lit);line(ctx,8,-56,8,-67,'#cfbf8b');poly(ctx,p([[8,-66],[22,-63],[8,-57]]),c);}
  else{
   houseBody(r*.75,o.type==='house'?9:13,roof,lit);
   if(o.type==='stable'||o.type==='siege'){line(ctx,-r+2,0,-r+2,-14,'#776045',2);line(ctx,-r+2,-14,r*.1,-4,'#a48c5a',2);}
   if(o.type==='camp'||o.type==='range'){line(ctx,r*.73,-9,r*.73,-33,'#e0ca96');poly(ctx,p([[r*.73,-33],[r*.73+12,-29],[r*.73,-24]]),c);}
  }
  if(on||o.hp<o.max){ctx.save();ctx.translate(0,o.type==='hall'?-77:o.type==='tower'?-71:-40);bar(o.hp/o.max,Math.max(25,r*1.5));ctx.restore();}
 }
}
function unit(o,on){
 const c=o.p?enemy:player, dark=o.p?'#9b4939':'#2e766b', walk=o.moving?Math.sin(clock*18+o.id)*2.5:0;
 const horse=o.type==='horse'||o.type==='scout';el(ctx,1,2,horse?12:8,horse?4.5:3.2,'#26321993');
 if(on){ctx.lineWidth=1.5;el(ctx,0,0,horse?12.7:8,horse?5.4:4,null,light);}
 if(o.type==='ram'){ctx.scale(o.dir,1);poly(ctx,p([[-13,0],[-14,-10],[-8,-19],[8,-19],[13,-9],[12,0]]),'#a5804b','#463e2b');poly(ctx,p([[-14,-10],[-8,-19],[8,-19],[13,-10]]),dark,'#554330');line(ctx,-9,-7,18,-7,'#534232',3);el(ctx,-8,1,3.5,4,'#4e4430','#c09f66');el(ctx,8,1,3.5,4,'#4e4430','#c09f66');}
 else{
  ctx.save();ctx.scale(o.dir,1);
  if(horse){line(ctx,-7,-5,-9+walk,1,'#53452e',2.4);line(ctx,6,-5,7-walk,1,'#57452b',2.3);el(ctx,-1,-7,9.5,4.7,o.type==='scout'?'#9f744c':'#7d6145','#51432a');poly(ctx,p([[4,-9],[7,-16],[11,-17],[12,-13],[8,-9]]),'#b99665','#58442e');line(ctx,-7,-7,-13,-4,'#644829',2);}
  const y=horse?-10:0;
  if(!horse){line(ctx,-2.2,-5,-3+walk,0,'#484530',2.5);line(ctx,2.2,-5,2-walk,0,'#3c3d2a',2.5);}
  poly(ctx,p([[-4.5,y-4],[-4,y-12],[0,y-15],[4,y-12],[4.5,y-4]]),o.flash?'#efa394':dark,'#2d3a2d');
  line(ctx,-3,y-11,-3,y-6,c,2);line(ctx,3,y-10,5,y-8,c,2);el(ctx,0,y-16,2.7,3.15,'#ddb184','#634b36');
  if(o.type!=='villager')poly(ctx,p([[-3.3,y-16],[-2.2,y-20],[2,y-20],[3.6,y-16]]),'#c3c3a6','#535647');else line(ctx,-3,y-18,2.5,y-18,'#65523b',3);
  if(o.type==='spear'){line(ctx,6,y-3,11+(o.swing?4:0),y-21,'#d5b878',1.3);poly(ctx,p([[10,y-19],[11,y-24],[13,y-20]]),'#e3d6ac');}
  else if(o.type==='bow'){ctx.beginPath();ctx.arc(5,y-9,5,-1.1,1.1);ctx.strokeStyle='#dbaf70';ctx.stroke();line(ctx,7.3,y-13.4,7.3,y-4.6,'#dfd7b0',.8);}
  else if(o.type==='horse'){line(ctx,4,y-10,13,y-13+(o.swing?4:0),'#e7dcc1',1.8);}
  else if(o.type==='villager'&&o.working){line(ctx,4,y-8,9,y-4+Math.sin(clock*15)*3,'#cbb47d',1.7);}
  if(o.bag>0&&o.returning)el(ctx,-4,y-9,3,4,resourceColors[o.bagType]||'#d7b479','#64512d');
  ctx.restore();
 }
 if(on||o.hp<o.max){ctx.save();ctx.translate(0,horse?-34:-25);bar(o.hp/o.max,20);ctx.restore();}
}
function render(){
 const d=canvasSize(cv);ctx.setTransform(d,0,0,d,0,0);const w=width(),h=height();ctx.fillStyle='#202e22';ctx.fillRect(0,0,w,h);
 for(let s=0;s<2*E.N-1;s++)for(let x=Math.max(0,s-E.N+1);x<=Math.min(E.N-1,s);x++)tile(x,s-x);
 const objects=[...g.nodes.filter(o=>o.n>0&&g.seen[(o.y|0)*E.N+(o.x|0)]),...g.buildings.filter(o=>o.hp>0&&E.visible(g,o)),...g.units.filter(o=>o.hp>0&&E.visible(g,o))].sort((a,b)=>a.x+a.y-b.x-b.y);
 for(const o of objects){const s=projection(o.x,o.y);if(s.x<-100||s.x>w+100||s.y<-70||s.y>h+100)continue;
 ctx.save();ctx.translate(s.x,s.y);ctx.scale(cam.z,cam.z);if(o.kind==='n'&&!E.visible(g,o))ctx.globalAlpha=.58;
 if(o.kind==='b')building(o,selected.includes(o.id));else if(o.kind==='u')unit(o,selected.includes(o.id));else node(o);
 ctx.restore();}
 for(const a of g.shots){const f=1-a.t/.23,x=a.x+(a.xx-a.x)*f,y=a.y+(a.yy-a.y)*f,s=projection(x,y),t=projection(x+(a.xx-a.x)*.09,y+(a.yy-a.y)*.09);line(ctx,s.x,s.y-9-Math.sin(f*Math.PI)*9,t.x,t.y-10-Math.sin(f*Math.PI)*9,a.p?'#ffbe8a':'#f0eaaa',1.7);}
 if(marker&&marker.until>clock){const m=projection(marker.x,marker.y),f=(marker.until-clock)/.65;ctx.globalAlpha=f;el(ctx,m.x,m.y,(12-f*6)*cam.z,(6-f*3)*cam.z,null,marker.attack?'#f77f69':light);ctx.globalAlpha=1;}
 if(placing&&pt){const at=gridAt(pt),s=projection(at.x,at.y),v=canPlace(at),c=v?'#b9eed16b':'#f771637a';el(ctx,s.x,s.y,E.B[placing].r*28*cam.z,E.B[placing].r*13*cam.z,c,v?'#c7eac7':'#ff8970');ctx.save();ctx.translate(s.x,s.y-6);ctx.scale(cam.z,cam.z);ctx.globalAlpha=.58;houseBody(E.B[placing].r*16,11,v?'#3b6c64':'#8e493c',v?'#689685':'#b66a55');ctx.restore();}
 if(drag&&pt&&drag.moved&&drag.type==='mouse'){ctx.fillStyle='#d8e8a724';ctx.strokeStyle='#e9dea2';ctx.lineWidth=1;const x=Math.min(drag.x,pt.x),y=Math.min(drag.y,pt.y);ctx.fillRect(x,y,Math.abs(pt.x-drag.x),Math.abs(pt.y-drag.y));ctx.strokeRect(x,y,Math.abs(pt.x-drag.x),Math.abs(pt.y-drag.y));}
}
function drawMini(){
 const d=canvasSize(mini),w=mini.clientWidth,h=mini.clientHeight,a=w/E.N,b=h/E.N;mc.setTransform(d,0,0,d,0,0);mc.fillStyle='#18261d';mc.fillRect(0,0,w,h);
 for(let y=0;y<E.N;y++)for(let x=0;x<E.N;x++){const n=y*E.N+x;if(!g.seen[n])continue;const t=g.terrain[n];mc.fillStyle=t===5?'#508a91':g.vision[n]?'#6b8953':'#455840';mc.fillRect(x*a,y*b,a+.15,b+.15);}
 for(const o of [...g.buildings,...g.units])if(o.hp>0&&E.visible(g,o)){mc.fillStyle=o.p?enemy:player;const r=o.type==='hall'?2.7:o.kind==='b'?1.6:.92;mc.fillRect(o.x*a-r,o.y*b-r,r*2,r*2);}
 const pts=[unprojection(0,0),unprojection(width(),0),unprojection(width(),height()),unprojection(0,height())].map(q=>xy(q.x*a,q.y*b));poly(mc,pts,null,'#f1e2a8');
}
function timeStr(n){return String(Math.floor(n/60)).padStart(2,'0')+':'+String(Math.floor(n%60)).padStart(2,'0');}
function notify(t){$('toast').textContent=t;toastUntil=clock+3.2;}
function current(){selected=selected.filter(i=>E.at(g,i)?.p===0);return selected.map(i=>E.at(g,i));}
function units(){return current().filter(e=>e.kind==='u');}
const cost=c=>Object.entries(c).map(([r,n])=>E.names[r]+n).join(' · ');
function hud(force=false){
 const pp=g.p[0],pop=E.pop(g,0);$('resources').innerHTML=E.R.map(r=>'<div class="res" style="--r:'+resourceColors[r]+'"><span class="rd">'+resword[r]+'</span><b>'+Math.floor(pp.res[r])+'</b></div>').join('')+'<div class="res" style="--r:#c9d7eb"><span class="rd">人口</span><b>'+pop.join('/')+'</b></div>';
 $('era').textContent=E.A[pp.age];$('time').textContent=timeStr(g.t);
 const me=current(),first=me[0],b=me.length===1&&first?.kind==='b'?first:null;
 const label=e=>(e.kind==='b'?E.B[e.type]:E.U[e.type]).name;
 const grouping=me.reduce((m,o)=>(m[o.type]=(m[o.type]||0)+1,m),{});
 $('selection').textContent=me.length>1?me.length+' 个单位':first?label(first):'未选择';
 $('details').textContent=me.length>1?Object.entries(grouping).map(([k,n])=>(E.U[k]||E.B[k]).name+' ×'+n).join(' · '):first?(first.left?'施工中 · ':'生命 ')+Math.ceil(first.hp)+' / '+first.max+(first.bag>0?' · 携带 '+Math.floor(first.bag)+' '+resword[first.bagType]:''):'左键点选或拖框，右键对地面下令。';
 $('queue').replaceChildren();
 if(b?.q.length){const q=b.q[0],size=b.q.length,prog=document.createElement('progress');prog.max=q.total;prog.value=q.total-q.left;$('queue').textContent=(q.type==='age'?'升级时代':E.U[q.type].name)+' · '+Math.ceil(q.left)+' 秒'+(size>1?' · 队列 '+size:'');$('queue').append(prog);}
 else if(b?.left){const prog=document.createElement('progress');prog.max=b.time;prog.value=b.time-b.left;$('queue').append(prog);}
 const controls=[];
 if(me.some(x=>x.type==='villager'))for(const [t,k] of local.build){const def=E.B[t],age=pp.age>=(def.age||0);controls.push(['b:'+t,def.name,age?cost(def.c):E.A[def.age]+'解锁',k,age&&E.can(g,0,def.c),t===placing]);}
 if(b&&!b.left){for(const t of E.B[b.type].train||[]){const def=E.U[t];controls.push(['t:'+t,'训练'+def.name,cost(def.c)+' · '+def.t+'秒',local.train[t],E.can(g,0,def.c)&&pop[0]<pop[1]&&b.q.length<6,false]);}
 if(b.type==='hall'&&pp.age<2){const c=E.rules[pp.age];controls.push(['t:age','升'+E.A[pp.age+1],pp.agePending?'升级已排队':cost(c),'G',!pp.agePending&&E.can(g,0,c),false]);}
 if(E.B[b.type].train?.length)controls.push(['rally','设置集结点','点地图指定','F',true,mode==='rally']);}
 if(me.some(x=>x.kind==='u')){controls.push(['attack','进攻移动','点地图指定','A',true,mode==='attack']);controls.push(['stop','停止','清除命令','S',true,false]);}
 if(!me.length){controls.push(['idle','闲置乡民','循环选中','.',true,false]);controls.push(['base','选中乡邑','查看训练和升级','H',true,false]);}
 const state=JSON.stringify(controls);if(force||state!==lastPanel){lastPanel=state;$('commands').replaceChildren(...controls.map(([id,t,s,k,ok,on])=>{const z=document.createElement('button');z.type='button';z.dataset.id=id;z.dataset.key=k;z.className='cmd'+(on?' active':'');z.setAttribute('aria-disabled',String(!ok));z.setAttribute('aria-label',t+'，'+s);z.innerHTML='<b>'+t+'</b><small>'+s+'</small><kbd>'+k+'</kbd>';return z;}));}
 const events=g.events.filter(e=>g.t-e.t<12).slice(-3);$('log').replaceChildren(...events.map(e=>{const x=document.createElement('div');x.textContent=e.msg;return x;}));
 if(toastUntil<clock)$('toast').textContent='';
 $('hint').textContent=placing?'放置'+E.B[placing].name+' · 左键落位／Esc 取消':mode==='attack'?'进攻移动：沿途主动迎敌 · 点地图下令':mode==='rally'?'点地图设置生产集结点':me.length?'右键移动、采集或攻击 · 小地图可移视角':'建议：先让乡民分别采粮和伐木，再建兵营。';
 $('paused').hidden=!paused||!!modal;$('pause').textContent=paused?'▶':'Ⅱ';drawMini();
}
function act(id){
 if(!playing||g.win!==null||modal)return;
 const [k,t]=id.split(':'),first=current()[0];
 if(k==='b'){const d=E.B[t];if(g.p[0].age<(d.age||0))return notify('先升到'+E.A[d.age]);if(!E.can(g,0,d.c))return notify('资源不足：'+cost(d.c));placing=placing===t?null:t;mode=null;}
 if(k==='t'){if(!E.train(g,first,t))return notify('无法排队：检查资源、人口和训练队列');notify(t==='age'?'已安排升级':E.U[t].name+'加入队列');}
 if(k==='stop'){units().forEach(u=>E.order(u,null));placing=null;mode=null;}
 if(k==='base'){const b=g.buildings.find(e=>e.hp>0&&e.p===0&&e.type==='hall');if(b){selected=[b.id];home();}}
 if(k==='idle'){const a=g.units.filter(u=>u.hp>0&&u.p===0&&u.type==='villager'&&!u.order);if(!a.length)return notify('没有闲置乡民');const u=a[(a.findIndex(v=>v.id===first?.id)+1)%a.length];selected=[u.id];cam.x=u.x;cam.y=u.y;}
 if(k==='rally'||k==='attack'){mode=mode===k?null:k;placing=null;}
 hud();
}
function picked(p){
 let best=null,d=Infinity;
 for(const o of [...g.units,...g.buildings,...g.nodes]){
  if(o.kind==='n'?o.n<=.01||!E.visible(g,o):o.hp<=0||!E.visible(g,o))continue;
  const s=projection(o.x,o.y),hh=(o.kind==='u'?13:o.type==='hall'?27:o.type==='wood'?13:o.kind==='b'&&o.type!=='farm'?13:3)*cam.z;
  const hit=Math.hypot((p.x-s.x), (p.y-s.y+hh)*1.22),r=(o.kind==='u'?11:o.kind==='b'?Math.max(12,o.r*20):9)*cam.z;
  if(hit<r&&hit<d){d=hit;best=o;}
 }return best;
}
function gridAt(p){const a=unprojection(p.x,p.y);return xy(Math.floor(a.x)+.5,Math.floor(a.y)+.5);}
function canPlace(q){return placing&&E.validBuild(g,q.x,q.y,placing)&&g.vision[(q.y|0)*E.N+(q.x|0)]&&E.can(g,0,E.B[placing].c);}
function issue(p){
 const q=unprojection(p.x,p.y),e=picked(p),us=units();
 if(mode==='rally'){
  const b=current()[0];if(!b||!E.land(g,q.x,q.y))return notify('请选择陆地上的集结点');
  b.rally=e?.kind==='n'&&b.type==='hall'?{k:'gather',id:e.id,r:e.type}:{k:'move',...q};if(b.rally.k==='gather'){q.x=e.x;q.y=e.y;}mode=null;
 }else{
  if(!us.length)return;
  if(mode!=='attack'&&e&&(e.p===1)){us.forEach(u=>E.order(u,{k:'attack',id:e.id}));q.x=e.x;q.y=e.y;}
  else if(mode!=='attack'&&e&&(e.kind==='n'||(e.type==='farm'&&e.p===0))){const workers=us.filter(u=>u.type==='villager');workers.forEach(u=>E.order(u,{k:'gather',id:e.id,r:e.type==='farm'?'food':e.type}));if(!workers.length)return notify('选中乡民才能采集');q.x=e.x;q.y=e.y;}
  else if(mode!=='attack'&&e?.kind==='b'&&e.p===0&&e.left){us.filter(u=>u.type==='villager').forEach(u=>E.order(u,{k:'build',id:e.id}));}
  else{
   if(!E.land(g,q.x,q.y))return notify('目标需在陆地上，部队会寻找渡口');
   const n=Math.ceil(Math.sqrt(us.length)),w=.55,order=mode==='attack'?'raid':'move';
   us.forEach((u,i)=>{const dest=xy(q.x+(i%n-(n-1)*.5)*w,q.y+(Math.floor(i/n)-(n-1)*.5)*w);E.order(u,{k:order,...(E.land(g,dest.x,dest.y)?dest:q)});});
  }
 }
 marker={...q,attack:mode==='attack'||e?.p===1,until:clock+.65};mode=null;hud();
}
function select(p,ev){
 if(placing){const q=gridAt(p);if(!canPlace(q))return notify('这里不能建造：需在视野内、地基空旷且资金足够');if(E.build(g,0,placing,q.x,q.y,units())){notify('已放置'+E.B[placing].name);placing=null;}hud();return;}
 if(mode)return issue(p);
 const e=picked(p);if(e?.p===0){if(ev.shiftKey&&selected.includes(e.id))selected=selected.filter(i=>i!==e.id);else if(ev.shiftKey)selected.push(e.id);else selected=[e.id];}
 else if(ev.pointerType!=='mouse'&&units().length)issue(p);
 else if(!ev.shiftKey)selected=[];
 hud();
}
function rel(ev,c=cv){const r=c.getBoundingClientRect();return xy(ev.clientX-r.left,ev.clientY-r.top);}
cv.addEventListener('pointerdown',e=>{
 if(!playing||modal||e.button===2)return;
 const q=rel(e);pt=q;if(e.pointerType==='touch'){touches.set(e.pointerId,q);if(touches.size===2){const [a,b]=[...touches.values()];pinch={x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:E.dist(a,b)};drag=null;}}
 if(!pinch)drag={...q,id:e.pointerId,type:e.pointerType,moved:false,cx:cam.x,cy:cam.y};
 try{cv.setPointerCapture(e.pointerId)}catch{} e.preventDefault();
});
cv.addEventListener('pointermove',e=>{
 const q=rel(e);pt=q;if(touches.has(e.pointerId))touches.set(e.pointerId,q);
 if(pinch&&touches.size===2){const [a,b]=[...touches.values()],x=(a.x+b.x)/2,y=(a.y+b.y)/2,d=E.dist(a,b),old=unprojection(pinch.x,pinch.y),now=unprojection(x,y);cam.x=clamp(cam.x+old.x-now.x,-3,45);cam.y=clamp(cam.y+old.y-now.y,-3,45);cam.z=clamp(cam.z*d/Math.max(1,pinch.d),.65,1.75);pinch={x,y,d};return;}
 if(drag&&E.dist(drag,q)>7){drag.moved=true;
  if(drag.type!=='mouse'){const a=unprojection(drag.x,drag.y),b=unprojection(q.x,q.y);cam.x=clamp(drag.cx+a.x-b.x,-3,45);cam.y=clamp(drag.cy+a.y-b.y,-3,45);}}
});
cv.addEventListener('pointerup',e=>{
 const q=rel(e),old=drag;touches.delete(e.pointerId);if(pinch){if(touches.size===0)pinch=null;drag=null;return;}drag=null;if(!old||old.id!==e.pointerId||modal)return;
 if(old.moved&&old.type==='mouse'){
  const list=g.units.filter(u=>{const s=projection(u.x,u.y);return u.p===0&&u.hp>0&&s.x>=Math.min(old.x,q.x)&&s.x<=Math.max(old.x,q.x)&&s.y>=Math.min(old.y,q.y)&&s.y<=Math.max(old.y,q.y)+7;}).map(u=>u.id);
  selected=e.shiftKey?[...new Set([...selected,...list])]:list;hud();
 }else if(!old.moved)select(q,e);
});
cv.addEventListener('pointercancel',()=>{drag=null;touches.clear();pinch=null;});
cv.addEventListener('contextmenu',e=>{e.preventDefault();if(!playing||modal)return;if(placing){placing=null;hud();return;}issue(rel(e));});
cv.addEventListener('wheel',e=>{if(!playing||modal)return;e.preventDefault();const p=rel(e),a=unprojection(p.x,p.y);cam.z=clamp(cam.z*Math.exp(-e.deltaY*.0015),.6,1.85);const b=unprojection(p.x,p.y);cam.x=clamp(cam.x+a.x-b.x,-3,45);cam.y=clamp(cam.y+a.y-b.y,-3,45);},{passive:false});
mini.addEventListener('pointerdown',e=>{const q=rel(e,mini);cam.x=clamp(q.x/mini.clientWidth*E.N,0,E.N);cam.y=clamp(q.y/mini.clientHeight*E.N,0,E.N);});
$('commands').addEventListener('click',e=>{const b=e.target.closest('[data-id]');if(b)act(b.dataset.id);});
$('home').addEventListener('click',()=>act('base'));
$('pause').addEventListener('click',()=>{if(playing&&!modal){paused=!paused;hud();}});
function overlay(name){
 modal=name;$('overlay').hidden=!name;if(!name){hud(true);return;}
 const end=name==='result',help=name==='help';$('startOptions').hidden=help;
 $('title').textContent=end?(g.win===0?'得胜而归':'乡邑失守'):'人民时代';
 $('subtitle').textContent=end?'渡河之战 · 结算':help?'战场手册':'渡 河 之 战';
 $('intro').textContent=end?('用时 '+timeStr(g.t)+' · 击溃 '+g.stats[0].kills+' · 损失 '+g.stats[0].lost):help?'选乡民右键点浆果、树林、矿石；采到的资源会送回中心或仓栈。选中心募乡民、升时代；选兵营训练长枪兵。兵种有克制：长枪对骑兵、骑兵对弓手、攻城车对建筑。':'自河西一座乡邑起家。调配乡民、发展兵种，夺取渡口，攻下赤岭军的乡邑中心。';
 $('start').textContent=end?'再打一局':'进入战局';$('start').hidden=help;$('resume').hidden=!help;
}
$('help').addEventListener('click',()=>overlay('help'));$('resume').addEventListener('click',()=>overlay(playing?null:'start'));
$('start').addEventListener('click',()=>{
 g=E.make(8031+Math.floor(Math.random()*120000),$('difficulty').value);playing=true;paused=false;lastGameEnd=null;selected=[];placing=null;mode=null;clock=0;hudAt=0;home();cam.z=width()<580?.80:1;overlay(null);notify('战局开始 · 先分配乡民采集');
});
window.addEventListener('keydown',ev=>{
 if(ev.target.matches('select,input,textarea')||ev.repeat&&[' ','Escape'].includes(ev.key))return;
 const k=ev.key.toUpperCase();if(!playing)return;
 if(k==='ESCAPE'){if(modal==='help')overlay(null);else if(!modal&& (placing||mode)){placing=null;mode=null;hud();}else if(!modal)overlay('help');return;}
 if(modal)return;
 if(k===' '){ev.preventDefault();paused=!paused;hud();return;}
 if(k==='H'){act('base');return;}if(k==='.'){act('idle');return;}
 if(['ARROWUP','ARROWDOWN','ARROWLEFT','ARROWRIGHT'].includes(k)){ev.preventDefault();keys.add(k);return;}
 const cmd=[...$('commands').children].find(b=>b.dataset.key===k);
 if(cmd&&!ev.repeat){act(cmd.dataset.id);return;}
 if('WASD'.includes(k))keys.add(k);
});
window.addEventListener('keyup',e=>keys.delete(e.key.toUpperCase()));window.addEventListener('blur',()=>keys.clear());
function loop(ms){
 const dt=Math.min(.055,Math.max(0,(ms-frameTime)/1000));frameTime=ms;clock+=dt;
 if(playing&&!paused&&!modal){
  const x=Number(keys.has('D')||keys.has('ARROWRIGHT'))-Number(keys.has('A')||keys.has('ARROWLEFT')),y=Number(keys.has('S')||keys.has('ARROWDOWN'))-Number(keys.has('W')||keys.has('ARROWUP'));
  cam.x=clamp(cam.x+(x+y)*9*dt,-3,45);cam.y=clamp(cam.y+(-x+y)*9*dt,-3,45);E.step(g,dt*speed);
  if(g.win!==null&&lastGameEnd===null){lastGameEnd=g.win;overlay('result');}
 }
 render();if(clock>=hudAt){hudAt=clock+.2;hud();}
 requestAnimationFrame(loop);
}
home();overlay('start');requestAnimationFrame(loop);
})();
