/* Read-only affordability check for fictional municipal capital spending. */
(function(root,factory){
 const api=factory(typeof module==='object'?require('./municipal-finance.js'):root.MunicipalFinance);
 if(typeof module==='object')module.exports=api;else root.DevelopmentView=api;
})(globalThis,function(V){
'use strict';
const LIMIT=50000000, integer=n=>Number.isSafeInteger(n);
function plan(credit,city,scenario){
 const {amount,monthly,horizon}=scenario, {cash,operating,month}=city;
 if(![amount,monthly].every(n=>integer(n)&&n>=0&&n<=LIMIT)||![3,6].includes(horizon))return {ok:false,reason:'input'};
 if(![cash,operating,month].every(integer)||month<1)return {ok:false,reason:'state'};
 const available=Math.max(0,cash),shortage=Math.max(0,amount-available),reserve=V.report(credit).reserve;
 if(shortage>0||amount&&cash<0)return {ok:false,reason:'upfront',shortage,available,reserve};
 function timeline(opening,net){
  const detached=structuredClone(credit),rows=[];
  for(let i=1;i<=horizon;i++){
   const r=V.advance(detached,null,{month:month+i,cash:opening,operatingNet:net});
   rows.push({month:r.month,opening,operating:r.operatingNet,due:r.due,paid:r.paid,overdue:r.overdue,closing:r.projectedCash});
   opening=r.projectedCash;
  }
  return {rows,firstNegative:rows.find(r=>r.closing<0)?.month??null,firstUnpaid:rows.find(r=>r.paid<r.due)?.month??null};
 }
 const base=timeline(cash,operating),withProject=timeline(cash-amount,operating-monthly);
 return {ok:true,base,withProject,opening:cash,afterUpfront:cash-amount,amount,monthly,reserve,horizon};
}
return {LIMIT,plan};
});
