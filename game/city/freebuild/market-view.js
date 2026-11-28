/* Read-only demand evidence; every bar and ranking is based on a settled product row. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object')module.exports=api;else root.MarketView=api;
})(globalThis,function(){
'use strict';
const quantity=v=>Number.isFinite(v)&&v>=0?v:null;
const components=[['freshUsed','本地供给'],['reserveUsed','库存补充'],['imports','进口已用'],['shortage','未满足']];
const label=(q,key)=>String(q?.name||key);
function priority(ledger,limit=6){
 if(!Number.isSafeInteger(ledger?.month)||ledger.month<=0)return [];
 return Object.entries(ledger.products||{}).flatMap(([id,q])=>{
  const demand=quantity(q?.demand),lack=quantity(q?.shortage);
  return demand>0&&lack>0&&lack<=demand+1e-7?[{id,name:label(q,id),unit:q.unit||'',demand,shortage:lack,ratio:Math.min(1,lack/demand)}]:[];
 }).sort((a,b)=>b.ratio-a.ratio||(a.id<b.id?-1:1)).slice(0,Math.max(0,Math.min(24,limit)));
}
function allocation(q){
 const demand=quantity(q?.demand);
 if(demand===null)return {ok:false,reason:'missing'};
 if(demand===0)return {ok:false,reason:'none'};
 const bars=components.map(([id,label])=>({id,label,amount:quantity(q[id])}));
 if(bars.some(x=>x.amount===null))return {ok:false,reason:'missing'};
 const total=bars.reduce((n,v)=>n+v.amount,0);
 if(total<=0||Math.abs(total-demand)>1e-7)return {ok:false,reason:'mismatch'};
 return {ok:true,demand,fulfilledRatio:Math.min(1,(demand-q.shortage)/demand),bars:bars.map(x=>({...x,ratio:x.amount/total}))};
}
function trend(ledger,key){
 const month=ledger?.month,latest=ledger?.products?.[key];
 const none={rows:[],shortageCount:0,usable:0,repeated:false,latest:null,prior:null};
 if(!Number.isSafeInteger(month)||month<1||!latest)return none;
 const extract=(m,p)=>{
  if(!p||!Number.isSafeInteger(m)||m<1||![p.price,p.demand,p.shortage,p.imports].every(v=>quantity(v)!==null)||p.shortage>p.demand)return null;
  return {month:m,price:p.price,demand:p.demand,shortage:p.shortage,imports:p.imports};
 };
 const window=new Map();
 for(const r of (ledger.history||[])){
  if(r.month<=month-6||r.month>month)continue;
  const v=extract(r.month,r.productHistory?.[key]);if(v)window.set(v.month,v);
 }
 const tail=extract(month,latest);if(tail)window.set(month,tail);
 const rows=Array.from({length:Math.min(6,month)},(_,i)=>{
  const m=month-Math.min(6,month)+i+1;
  return window.get(m)||{month:m,unavailable:true};
 });
 const usable=rows.filter(r=>!r.unavailable),recent=usable.filter(r=>r.month>=month-2),shortageCount=recent.filter(r=>r.shortage>0).length;
 return {rows,shortageCount,usable:recent.length,repeated:shortageCount>=2,latest:tail,prior:usable.filter(q=>q.month<month).at(-1)||null};
}
return {priority,allocation,trend};
});
