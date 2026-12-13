(function(root){
'use strict';
const N=42, R=['food','wood','gold','stone'], A=['乡聚时代','诸侯时代','城邦时代'];
const names={food:'粮',wood:'木',gold:'金',stone:'石'};
const U={villager:{name:'乡民',hp:38,atk:3,range:.7,speed:2.18,c:{food:50},t:9},scout:{name:'斥候',hp:63,atk:6,range:.75,speed:3.5,c:{food:65},t:11},spear:{name:'长枪兵',hp:64,atk:11,range:.9,speed:2.16,c:{food:45,wood:25},t:10},bow:{name:'弓手',hp:45,atk:8,range:4.2,speed:2.05,c:{wood:35,gold:26},t:11},horse:{name:'骑兵',hp:115,atk:17,range:.85,speed:3.55,c:{food:75,gold:55},t:15},ram:{name:'攻城车',hp:175,atk:25,range:1,speed:1.38,c:{wood:130,gold:65},t:19}};
const B={hall:{name:'乡邑中心',hp:620,r:1.29,train:['villager'],cap:10},house:{name:'民居',hp:160,r:.65,c:{wood:35},t:7,cap:5},store:{name:'仓栈',hp:160,r:.66,c:{wood:55},t:8},farm:{name:'耕田',hp:100,r:.74,c:{wood:45},t:6},camp:{name:'兵营',hp:250,r:.91,c:{wood:95},t:13,train:['spear']},range:{name:'弓营',hp:225,r:.83,c:{wood:110},t:13,age:1,train:['bow']},stable:{name:'马厩',hp:270,r:.91,c:{wood:120},t:15,age:1,train:['horse']},tower:{name:'望楼',hp:330,r:.61,c:{wood:35,stone:85},t:14,age:1},siege:{name:'工坊',hp:290,r:.9,c:{wood:140,stone:25},t:17,age:2,train:['ram']}};
const rules=[{food:330,wood:120},{food:590,gold:240}];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y), idx=(x,y)=>y*N+x;
const docks=e=>e.kind==='b'&&(!e.left)&&['hall','store'].includes(e.type);
function make(seed=8031,difficulty='normal'){
 let s=seed>>>0;const rand=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
 const g={N,seed,difficulty,t:0,units:[],buildings:[],nodes:[],shots:[],events:[],id:1,terrain:[],seen:new Uint8Array(N*N),vision:new Uint8Array(N*N),win:null,aiAt:0,raid:0,stats:[{kills:0,lost:0},{kills:0,lost:0}],p:[0,1].map(()=>({age:0,agePending:false,res:{food:205,wood:175,gold:50,stone:65}}))};
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const water=Math.abs(x-(20.3+Math.sin(y*.21)*2.3))<1.25 && !((y>=11&&y<=15)||(y>=26&&y<=30));g.terrain.push(water?5:Math.floor(rand()*5));}
 const player={x:8.5,y:31.5}, rival={x:33,y:9};
 function node(type,x,y,n){if(!land(g,x,y)||g.nodes.some(t=>dist(t,{x,y})<.56))return;g.nodes.push({id:g.id++,kind:'n',type,x,y,n,max:n,h:rand()});}
 [player,rival].forEach((o,i)=>{
  addB(g,i,'hall',o.x,o.y,true);
  addB(g,i,'house',o.x+(i?2:-2),o.y+1.6,true);
  for(let j=0;j<5;j++) addU(g,i,'villager',o.x-1.2+j*.6,o.y+2.4);
  addU(g,i,'scout',o.x+1.6,o.y+2.8);
  for(let j=0;j<12;j++){const a=j*.68;node('wood',o.x+(i?5:-5)+Math.cos(a)*(1.9+j%3*.42),o.y-2+Math.sin(a)*2.4,112);}
  for(let j=0;j<5;j++)node('food',o.x+(i?-3.5:3.7)+Math.cos(j*1.25)*1.32,o.y+Math.sin(j*1.25)*1.5,155);
  for(let j=0;j<4;j++)node('gold',o.x+(i?-4:3),o.y-3-j*.73,156);
  for(let j=0;j<4;j++)node('stone',o.x+(i?3:-3)+j*.66,o.y+5.1,148);
 });
 for(const [cx,cy] of [[7,10],[13,19],[26,12],[34,27],[28,32],[12,7],[36,19]]){
 for(let j=0;j<16;j++)node('wood',cx+(rand()-.5)*7,cy+(rand()-.5)*6,115);
 }
 for(let i=0;i<7;i++){node(i<3?'gold':'stone',24+(rand()-.5)*6,18+(rand()-.5)*6,172);node('food',15+(rand()-.5)*5,22+(rand()-.5)*6,140);}
 refreshVision(g);return g;
}
function terrain(g,x,y){return g.terrain[idx(clamp(Math.floor(x),0,N-1),clamp(Math.floor(y),0,N-1))];}
function land(g,x,y){return x>=0&&y>=0&&x<N&&y<N&&terrain(g,x,y)!==5;}
function at(g,id){return g.units.find(e=>e.id===id&&e.hp>0)||g.buildings.find(e=>e.id===id&&e.hp>0)||g.nodes.find(e=>e.id===id&&e.n>0);}
function addU(g,p,type,x,y){const d=U[type],o={kind:'u',id:g.id++,p,type,x,y,hp:d.hp,max:d.hp,cd:0,dir:1,order:null,route:null,bag:0,bagType:null};g.units.push(o);return o;}
function addB(g,p,type,x,y,ready=false){const d=B[type],o={kind:'b',id:g.id++,p,type,x,y,r:d.r,hp:ready?d.hp:Math.ceil(d.hp*.28),max:d.hp,left:ready?0:d.t,time:d.t||1,q:[],cd:0,rally:null};if(type==='farm')o.n=230;g.buildings.push(o);return o;}
function pop(g,p){return [g.units.filter(x=>x.p===p&&x.hp>0).length+g.buildings.filter(x=>x.p===p&&x.hp>0).reduce((n,b)=>n+b.q.filter(q=>q.type!=='age').length,0),g.buildings.filter(x=>x.p===p&&x.hp>0&&!x.left).reduce((n,b)=>n+(B[b.type].cap||0),0)];}
function can(g,p,c){return Object.entries(c||{}).every(([r,n])=>g.p[p].res[r]+1e-7>=n);}
function pay(g,p,c){for(const [r,n] of Object.entries(c||{}))g.p[p].res[r]-=n;}
function ev(g,p,msg){if(p===0)g.events.push({t:g.t,msg});if(g.events.length>20)g.events.shift();}
function order(u,o){u.order=o;u.route=null;u.sleep=0;u.returning=false;}
function validBuild(g,x,y,type){
 const r=B[type]?.r;if(!r || !land(g,x,y))return false;
 for(const xx of [-r,0,r])for(const yy of [-r,0,r])if(!land(g,x+xx,y+yy))return false;
 return !g.buildings.some(e=>e.hp>0&&dist(e,{x,y})<e.r+r+.24)&&!g.nodes.some(e=>e.n>0&&dist(e,{x,y})<r+.54);
}
function build(g,p,type,x,y,workers){
 const d=B[type];if(!d?.c||g.p[p].age<(d.age||0)||!can(g,p,d.c)||!validBuild(g,x,y,type))return false;
 const v=workers.filter(u=>u&&u.p===p&&u.type==='villager'&&u.hp>0);if(!v.length)return false;
 pay(g,p,d.c);const b=addB(g,p,type,x,y);v.forEach(u=>order(u,{k:'build',id:b.id}));return b;
}
function train(g,b,type){
 if(!b||b.kind!=='b'||b.left||b.hp<=0||b.q.length>=6)return false;
 const p=b.p;if(type==='age'){const d=rules[g.p[p].age];if(b.type!=='hall'||!d||g.p[p].agePending||!can(g,p,d))return false;pay(g,p,d);g.p[p].agePending=true;b.q.push({type,left:19+g.p[p].age*10,total:19+g.p[p].age*10});return true;}
 if(!(B[b.type].train||[]).includes(type))return false;
 const d=U[type],[used,cap]=pop(g,p);if(used>=cap||!can(g,p,d.c))return false;
 pay(g,p,d.c);b.q.push({type,left:d.t,total:d.t});return true;
}
function nearest(list,from,filter,max=Infinity){let best=null,m=max;for(const e of list)if(filter(e)){const d=dist(e,from);if(d<m){m=d;best=e;}}return best;}
function swept(g,a,b){
 const l=dist(a,b),n=Math.ceil(l*3.1);
 for(let i=1;i<=n;i++){const x=a.x+(b.x-a.x)*i/n,y=a.y+(b.y-a.y)*i/n;if(!land(g,x,y))return false;}
 return true;
}
function path(g,u,d){
 if(swept(g,u,d))return [d];
 const sx=clamp(Math.floor(u.x),0,N-1),sy=clamp(Math.floor(u.y),0,N-1),ex=clamp(Math.floor(d.x),0,N-1),ey=clamp(Math.floor(d.y),0,N-1);
 const start=idx(sx,sy),end=idx(ex,ey),q=[start],prev=new Int16Array(N*N).fill(-1);prev[start]=start;
 for(let i=0;i<q.length&&prev[end]<0;i++){const n=q[i],x=n%N,y=(n/N)|0;for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const xx=x+a,yy=y+b;if(!land(g,xx,yy))continue;const k=idx(xx,yy);if(prev[k]!==-1)continue;prev[k]=n;q.push(k);}}
 if(prev[end]<0)return [];
 const rev=[d];for(let n=end;n!==start;n=prev[n])rev.push({x:n%N+.5,y:((n/N)|0)+.5});return rev.reverse();
}
function move(g,u,d,dt,reach=.16){
 if(dist(u,d)<=reach){u.moving=false;return true;}
 if(!u.route||!u.route.length||dist(u.dest,d)>.68){u.route=path(g,u,d);u.dest={x:d.x,y:d.y};}
 if(!u.route.length){u.moving=false;return false;}
 let w=u.route[0],l=dist(u,w);if(l<.13){u.route.shift();w=u.route[0];if(!w)return false;l=dist(u,w);}
 const dx=w.x-u.x,dy=w.y-u.y,n=Math.min(l,U[u.type].speed*dt);
 if(l>1e-5){u.x+=dx/l*n;u.y+=dy/l*n;if(Math.abs(dx-dy)>.03)u.dir=dx-dy>0?1:-1;u.moving=true;}return false;
}
function visible(g,e){return e.p===0||!!g.vision[idx(clamp(e.x|0,0,N-1),clamp(e.y|0,0,N-1))];}
function refreshVision(g){
 g.vision.fill(0);for(const e of [...g.units,...g.buildings])if(e.p===0&&e.hp>0){const r=e.kind==='b'?7:e.type==='scout'?7:5.2;
 for(let y=Math.max(0,(e.y-r)|0);y<Math.min(N,e.y+r+1);y++)for(let x=Math.max(0,(e.x-r)|0);x<Math.min(N,e.x+r+1);x++)if(Math.hypot(x+.5-e.x,y+.5-e.y)<r){g.seen[idx(x,y)]=1;g.vision[idx(x,y)]=1;}}
}
function hit(g,a,b,power,range){
 const extra=(a.type==='spear'&&b.type==='horse'?12:a.type==='horse'&&b.type==='bow'?6:a.type==='ram'&&b.kind==='b'?32:0);
 b.hp-=power+extra;b.flash=.17;
 if(range>2)g.shots.push({x:a.x,y:a.y,xx:b.x,yy:b.y,t:.23,p:a.p});
 if(b.hp<=0){g.stats[a.p].kills++;g.stats[b.p].lost++;if(b.type==='hall'){g.win=a.p;ev(g,0,a.p===0?'敌方乡邑中心已陷落':'己方乡邑中心已陷落');}}
}
function gather(g,u,o,dt){
 let target=at(g,o.id),type=o.r||u.bagType;
 if(target&&target.kind==='b'&&target.left){if(move(g,u,target,dt,target.r+.2))target.left=Math.max(.001,target.left-dt);return;}
 if(!target||(target.n||0)<=.01){target=nearest([...g.nodes,...g.buildings],u,e=>((e.kind==='n'&&e.type===type)||(e.type==='farm'&&e.p===u.p&&type==='food'&&!e.left))&&e.n>0&&(!u.p?visible(g,e):true),8);
 if(target){o.id=target.id;u.route=null;}else if(u.bag<.01){order(u,null);return;}else u.returning=true;}
 if(u.bag>=10.95||u.bag>0&&u.bagType!==type)u.returning=true;
 if(u.returning){
  const dock=nearest(g.buildings,u,e=>e.p===u.p&&e.hp>0&&docks(e));
  if(dock&&move(g,u,dock,dt,dock.r+.27)){g.p[u.p].res[u.bagType]+=u.bag;u.bag=0;u.returning=false;u.route=null;}
  return;
 }
 if(target&&move(g,u,target,dt,(target.r||.45)+.28)){const n=Math.min(11-u.bag,target.n,dt*(target.type==='farm'?3.3:3.05));target.n-=n;u.bag+=n;u.bagType=type;u.working=true;if(target.n<.01)u.returning=true;}
}
function step(g,dt){
 if(g.win!==null)return;g.t+=dt;
 if(g.t>=g.aiAt){g.aiAt=g.t+.85;ai(g);refreshVision(g);}
 for(const b of g.buildings){
  if(b.hp<=0)continue;b.flash=Math.max(0,(b.flash||0)-dt);
  if(b.left)continue;
  if(b.q.length){const q=b.q[0];q.left-=dt;if(q.left<=0){b.q.shift();if(q.type==='age'){g.p[b.p].age++;g.p[b.p].agePending=false;ev(g,b.p,'已进入'+A[g.p[b.p].age]);}else{const loc=freeSpawn(g,b);const u=addU(g,b.p,q.type,loc.x,loc.y);if(b.rally)order(u,{...b.rally});}}}
  if(b.type==='tower'||b.type==='hall'){
   b.cd=Math.max(0,b.cd-dt);if(!b.cd){const r=b.type==='tower'?5.4:3.25;const e=nearest(g.units,b,e=>e.hp>0&&e.p!==b.p,r);if(e){hit(g,b,e,b.type==='tower'?12:8,r);b.cd=b.type==='tower'?1.3:1.7;}}}
 }
 for(const u of g.units){
  if(g.win!==null)break;if(u.hp<=0)continue;
  u.flash=Math.max(0,(u.flash||0)-dt);u.cd=Math.max(0,u.cd-dt);u.working=false;u.moving=false;
  const def=U[u.type],o=u.order;
  if(o?.k==='gather'){gather(g,u,o,dt);continue;}
  if(o?.k==='build'){
   const b=at(g,o.id);if(!b||!b.left){if(b?.type==='farm')order(u,{k:'gather',id:b.id,r:'food'});else order(u,null);continue;}
   if(move(g,u,b,dt,b.r+.25)){const chunk=Math.min(b.left,dt);b.left=Math.max(0,b.left-dt);b.hp=Math.min(b.max,b.hp+b.max*.72*chunk/b.time);u.working=true;if(!b.left){b.hp=Math.min(b.max,b.hp+1);ev(g,b.p,B[b.type].name+'已建成');}}continue;
  }
  if(o?.k==='move'){if(move(g,u,o,dt))order(u,null);continue;}
  let t=o?.k==='attack'?at(g,o.id):null;
  if(!t&&u.type!=='villager')t=nearest(g.units,u,e=>e.p!==u.p&&e.hp>0&&(!u.p?visible(g,e):true),Math.max(3.2,def.range));
  if(!t&&o?.k==='raid')t=nearest([...g.units,...g.buildings],u,e=>e.p!==u.p&&e.hp>0&&(!u.p?visible(g,e):true),4.8);
  if(t){const r=def.range+(t.r||0);if(dist(u,t)>r)move(g,u,t,dt,r*.97);else if(!u.cd){hit(g,u,t,def.atk+g.p[u.p].age,def.range);u.cd=u.type==='ram'?1.8:u.type==='bow'?1.13:.96;u.swing=.2;}}
  else if(o?.k==='raid'){if(move(g,u,o,dt))order(u,null);}
  else if(o?.k==='attack')order(u,null);
  u.swing=Math.max(0,(u.swing||0)-dt);
 }
 g.shots=g.shots.filter(x=>(x.t-=dt)>0);
 for(let i=0;i<g.units.length;i++){const a=g.units[i];if(a.hp<=0)continue;for(let j=i+1;j<g.units.length;j++){const b=g.units[j];if(b.hp<=0)continue;const d=dist(a,b);if(d<.30){const dx=d<.001?1:(a.x-b.x)/d,dy=d<.001?0:(a.y-b.y)/d,m=(.30-d)*.34;for(const [e,s] of [[a,1],[b,-1]])if(land(g,e.x+dx*m*s,e.y+dy*m*s)){e.x+=dx*m*s;e.y+=dy*m*s;}}}}
 if(g.units.length>120)g.units=g.units.filter(u=>u.hp>0);
}
function freeSpawn(g,b){for(let j=0;j<12;j++){const a=j*Math.PI/6,p={x:b.x+Math.cos(a)*(b.r+.44),y:b.y+Math.sin(a)*(b.r+.44)};if(land(g,p.x,p.y)&&!g.units.some(u=>u.hp>0&&dist(u,p)<.30))return p;}return {x:b.x,y:b.y};}
function ai(g){
 const p=1,home=g.buildings.find(b=>b.p===p&&b.type==='hall'&&b.hp>0);if(!home)return;
 const cfg=g.difficulty==='easy'?{first:160,every:85,pop:13}:g.difficulty==='hard'?{first:60,every:49,pop:25}:{first:105,every:66,pop:20};
 const workers=g.units.filter(u=>u.hp>0&&u.p===p&&u.type==='villager');
 const bases=g.buildings.filter(b=>b.hp>0&&b.p===p);
 const [cnt,cap]=pop(g,p),res=g.p[p].res;
 if(workers.length<Math.min(12,cfg.pop)&&home.q.length===0&&g.t>4)train(g,home,'villager');
 function place(type){
  const v=nearest(workers,home,u=>u.order?.k!=='build');if(!v)return false;
  for(let r=2.4;r<7;r+=1)for(let j=0;j<14;j++){const a=j*Math.PI/7,x=Math.round(home.x+Math.cos(a)*r)+.5,y=Math.round(home.y+Math.sin(a)*r)+.5;
   if(validBuild(g,x,y,type))return build(g,p,type,x,y,[v]);}
 }
 if(cap-cnt<=2&&cnt<cfg.pop&&!bases.some(b=>b.type==='house'&&b.left))place('house');
 if(g.t>30&&!bases.some(b=>b.type==='camp'))place('camp');
 if(g.t>55&&g.p[p].age===0&&home.q.length<2)train(g,home,'age');
 if(g.p[p].age===1&&!bases.some(b=>b.type==='range'))place('range');
 if(g.p[p].age===1&&g.t>178)train(g,home,'age');
 if(g.p[p].age>1&&!bases.some(b=>b.type==='siege'))place('siege');
 if(!bases.some(b=>b.type==='farm'&&b.left)&&res.wood>=85&&g.t>70&&bases.filter(b=>b.type==='farm'&&b.n>.1).length<3)place('farm');
 for(const b of bases)if(!b.left&&!b.q.length&&cnt<cfg.pop&&['camp','range','siege'].includes(b.type)&&g.t>40)train(g,b,B[b.type].train[0]);
 const want=workers.map((_,i)=>i%7<3?'food':i%7<5?'wood':i%7===5?'gold':'stone');
 workers.forEach((u,i)=>{if(u.order&&(!u.order.id||at(g,u.order.id)))return;
 const type=want[i];const sink=nearest([...g.nodes,...bases],home,e=>((e.type===type&&e.kind==='n')||(e.type==='farm'&&type==='food'&&!e.left))&&e.n>.05,14);
 if(sink)order(u,{k:'gather',id:sink.id,r:type});
 });
 const army=g.units.filter(u=>u.p===p&&u.hp>0&&u.type!=='villager');
 const target=g.buildings.find(b=>b.p===0&&b.type==='hall'&&b.hp>0);
 if(target&&g.t>cfg.first&&g.t>g.raid&&army.length>=2){g.raid=g.t+cfg.every;army.forEach(a=>order(a,{k:'raid',x:target.x,y:target.y}));ev(g,0,'烽火警报：赤岭军离开营地');}
 for(const u of army)if(!u.order&&target&&dist(u,home)>8)order(u,{k:'raid',x:target.x,y:target.y});
}
const api={N,R,A,names,U,B,rules,make,step,build,train,order,validBuild,land,terrain,visible,refreshVision,at,pop,can,dist,addU,addB,path};
if(typeof module==='object')module.exports=api;else root.RTS=api;
})(typeof globalThis==='object'?globalThis:this);
