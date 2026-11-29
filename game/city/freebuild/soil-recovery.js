/* Simulated soil deposits from actual extractive industries, retained after demolition. */
(function(root,make){const v=make();if(typeof module==='object')module.exports=v;else root.SoilRecovery=v;})(globalThis,()=>{
 'use strict';
 const STEP=26,MAX=700,HISTORY=24,RADIUS=86,PRICE=22,MOBILIZE=80,CAP=1800;
 const DEP=Object.freeze({mine:.42,oil:.64}),EPS=.001;
 const bound=(n,max)=>Number.isFinite(n)?Math.max(0,Math.min(max,n)):0,whole=(n,max)=>Math.floor(bound(n,max));
 const num=n=>Math.round(n*1000)/1000;
 const id=(x,y)=>'soil:'+x+':'+y;
 function point(k){
  const m=typeof k==='string'&&/^soil:(0|[1-9][0-9]?):(0|[1-9][0-9]?)$/.exec(k);
  if(!m)return null;
  const [i,j]=m.slice(1).map(Number);
  return i<47&&j<31?{x:Math.min(1199,i*STEP+STEP/2),y:j*STEP+STEP/2,i,j}:null;
 }
 const tile=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.y>=0&&p.x<=1200&&p.y<=800?id(Math.floor(p.x/STEP),Math.floor(p.y/STEP)):null;
 const create=()=>({version:1,month:0,cells:Object.create(null),plan:null,history:[]});
 const validBudget=n=>Number.isSafeInteger(n)&&n>=0&&n<=CAP;
 function order(v){
  return point(v?.id)&&validBudget(v.budget)&&v.budget>=MOBILIZE+PRICE&&Number.isSafeInteger(v.month)&&v.month>0?{id:v.id,budget:v.budget,month:v.month}:null;
 }
 function receipt(v){
  const r=order(v);if(!r)return null;
  const reasons=['paid','road','cash','clean'];
  return {...r,from:num(bound(v.from,145)),removed:num(bound(v.removed,145)),after:num(bound(v.after,145)),cost:whole(v.cost,CAP),
   reason:reasons.includes(v.reason)?v.reason:'clean'};
 }
 function normalize(v,cityMonth=1e9){
  const s=create();if(v?.version!==1)return s;
  s.month=whole(v.month,cityMonth);
  for(const [k,n] of Object.entries(v.cells&&typeof v.cells==='object'?v.cells:{}).slice(0,MAX)){
   if(point(k)&&bound(n,145)>.02)s.cells[k]=num(bound(n,145));
  }
  const p=order(v.plan);if(p&&p.month>s.month&&p.month<=cityMonth+1)s.plan=p;
  if(Array.isArray(v.history))s.history=v.history.slice(-HISTORY).map(receipt).filter(r=>r&&r.month<=s.month);
  return s;
 }
 const ranked=s=>Object.entries(s.cells).map(([id,value])=>({id,value,...point(id)})).sort((a,b)=>b.value-a.value||a.id.localeCompare(b.id));
 function forecast(s,pointId,budget,cash,access,month){
  const p=point(pointId),amount=num((s.cells[pointId]||0)*.91);
  if(!p||!validBudget(budget)||budget<MOBILIZE+PRICE)return null;
  return perform({id:pointId,budget,month},amount,cash,access);
 }
 function configure(s,pointId,budget,month){
  if(budget===0){s.plan=null;return true;}
  const p=order({id:pointId,budget,month});
  if(!p||!s.cells[pointId]||month<=s.month)return false;
  s.plan=p;return true;
 }
 function perform(p,opening,cash,access){
  const geo=point(p.id),money=Math.min(p.budget,whole(cash,CAP));
  const reachable=geo&&typeof access==='function'&&access(geo)===true;
  const removed=reachable&&opening>EPS&&money>=MOBILIZE+PRICE?num(Math.min(opening,Math.floor((money-MOBILIZE)/PRICE))):0;
  const cost=removed?MOBILIZE+Math.ceil(removed*PRICE-1e-9):0,after=num(opening-removed);
  return {...p,from:opening,removed,after,cost,reason:removed?'paid':opening<=EPS?'clean':!reachable?'road':'cash'};
 }
 function advance(s,month,industry,cash,access){
  if(!Number.isSafeInteger(month)||month<=s.month)return null;
  const next=Object.create(null),duration=s.month?Math.min(120,month-s.month):1;
  for(const [k,n] of Object.entries(s.cells))if(n*Math.pow(.91,duration)>.02)next[k]=num(n*Math.pow(.91,duration));
  if(industry?.month===month&&Array.isArray(industry.modules)){
   for(const v of industry.modules.slice(0,160)){
    if(typeof v?.type!=='string'||!Object.hasOwn(DEP,v.type))continue;
    const k=tile(v),made=(bound(v.production,500)+bound(v.processed,500)*1.15)*DEP[v.type];
    if(k&&made>.02)next[k]=num(bound((next[k]||0)+made,145));
   }
  }
  let result=null;
  if(s.plan?.month===month){
   result=perform(s.plan,next[s.plan.id]||0,cash,access);
   if(result.after>.02)next[result.id]=result.after;else delete next[result.id];
   s.history=[...s.history,result].slice(-HISTORY);
  }
  if(s.plan?.month<=month)s.plan=null;
  s.cells=Object.assign(Object.create(null),Object.fromEntries(Object.entries(next).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,MAX)));
  s.month=month;
  return result;
 }
 function exposure(s,p){
  const k=tile(p);if(!k||!s?.cells)return 0;
  const {i,j}=point(k);let intensity=0;
  for(let x=Math.max(0,i-4);x<=i+4;x++)for(let y=Math.max(0,j-4);y<=j+4;y++){
   const stock=s.cells[id(x,y)];if(!stock)continue;
   const d=Math.hypot(p.x-Math.min(1199,x*STEP+STEP/2),p.y-(y*STEP+STEP/2));if(d>=RADIUS)continue;
   intensity+=stock/250*(1-d/RADIUS);
  }
  return Math.min(.65,intensity);
 }
 return {CAP,PRICE,MOBILIZE,create,normalize,point,tile,ranked,forecast,configure,advance,exposure};
});
