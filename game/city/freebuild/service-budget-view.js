/* Read-only quote of the same civic engine used by City Blueprint. */
(function(root,factory){
 const api=factory(typeof module==='object'?require('./civic.js'):root.Civic);
 if(typeof module==='object')module.exports=api;else root.ServiceBudgetView=api;
})(globalThis,function(C){
'use strict';
const THRESHOLD=.35;
function quote(city,roads,options,baseline,type,percent){
 if(!Object.hasOwn(C.SERVICES,type)||!Number.isSafeInteger(percent)||percent<0||percent>150)return null;
 if(type==='waste')return {special:'waste'};
 const before=baseline||C.evaluate(city,roads,options);
 const after=C.evaluate({...city,budgets:{...city.budgets,[type]:percent}},roads,options);
 const metrics=(d)=>{const q=d.services[type];return {cost:q.monthly,active:q.active,capacity:q.capacity};};
 const rows=[];let eligible=0,coveredBefore=0,coveredAfter=0,residentsBefore=0,residentsAfter=0;
 for(const lot of city.lots){
  if(lot.level<=0||!C.acceptsService(type,lot.type))continue;
  const a=before.lots[lot.id],b=after.lots[lot.id];
  if(!Number.isFinite(a?.[type])||!Number.isFinite(b?.[type]))continue;
  eligible++;
  const pop=lot.type==='residential'?Math.max(0,lot.occupants||0):0,pre=a[type]>=THRESHOLD,post=b[type]>=THRESHOLD;
  if(pre){coveredBefore++;residentsBefore+=pop;}if(post){coveredAfter++;residentsAfter+=pop;}
  if(pre!==post)rows.push({id:lot.id,x:lot.x,y:lot.y,zone:lot.type,before:a[type],after:b[type],pop});
 }
 rows.sort((a,b)=>b.pop-a.pop||Math.abs(b.after-b.before)-Math.abs(a.after-a.before)||(a.id<b.id?-1:1));
 return {currentPercent:city.budgets[type]??100,wanted:percent,eligible,coveredBefore,coveredAfter,residentsBefore,residentsAfter,
  changed:rows.length,rows:rows.slice(0,8),before:metrics(before),after:metrics(after)};
}
return {quote,THRESHOLD};
});
