/* Bounded, read-only treasury timeline from real settlement evidence. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;else root.CityBudgetRunway=api;
})(globalThis,function(){
'use strict';
const finite=Number.isFinite,whole=Number.isSafeInteger,range=(n,a,b)=>whole(n)&&n>=a&&n<=b;
const HORIZONS=[3,6],BASIC_THRESHOLD=.25;
function assumptions(raw){
 if(!raw||!HORIZONS.includes(raw.horizon)||!range(raw.tax,5,16)||!range(raw.fire,0,150)||!['normal','frequent'].includes(raw.frequency))return null;
 return {horizon:raw.horizon,tax:raw.tax,fire:raw.fire,frequency:raw.frequency};
}
function householdRisk(lots,metrics){
 const out={residents:0,atRisk:0,waterRisk:0,powerRisk:0,noRoad:0};
 for(const l of lots||[]){
  if(l.type!=='residential'||!(l.level>0)||!finite(l.occupants)||l.occupants<=0)continue;
  const n=Math.round(l.occupants),m=metrics?.[l.id],offRoad=!m?.roadId;
  const water=!finite(m?.water)||m.water<BASIC_THRESHOLD,power=!finite(m?.power)||m.power<BASIC_THRESHOLD;
  out.residents+=n;
  if(water)out.waterRisk+=n;
  if(power)out.powerRisk+=n;
  if(offRoad)out.noRoad+=n;
  if(offRoad||water||power)out.atRisk+=n;
 }
 return out;
}
function settlement(ledger,balance,households,drivers={}){
 const t=ledger?.treasury,c=ledger?.services?.fire;
 if(!whole(ledger?.month)||ledger.month!==balance?.month||ledger.checks?.cash?.status!=='passed'||
    ![t?.opening,t?.closing,t?.operatingNet,t?.principal,t?.interest,t?.overdue,t?.starter,t?.serviceMatch,t?.contractGrants,t?.incidentCost,t?.otherDelta].every(finite))return null;
 return {month:ledger.month,opening:t.opening,closing:t.closing,operating:t.operatingNet,aid:t.starter+t.serviceMatch,
  grant:t.contractGrants,debtPaid:t.principal+t.interest,overdue:t.overdue,incidents:t.incidentCost,other:t.otherDelta,
  fireCoverage:finite(c?.reach)?c.reach:null,fireExpense:finite(c?.spent)?c.spent:null,
  tax:finite(drivers.tax)?drivers.tax:null,busBase:finite(drivers.busBase)?drivers.busBase:null,serviceAdjustment:finite(drivers.serviceAdjustment)?drivers.serviceAdjustment:null,
  ...households};
}
function timeline(rows,horizon){
 if(!HORIZONS.includes(horizon)||!Array.isArray(rows)||rows.length!==horizon||!rows.every((r,i)=>{
  return whole(r?.month)&&[r.opening,r.closing,r.operating,r.aid,r.debtPaid,r.overdue,r.grant,r.other,r.atRisk,r.residents].every(finite)&&
   (!i||r.month===rows[i-1].month+1&&r.opening===rows[i-1].closing)&&
   Math.abs(r.closing-(r.opening+r.operating-r.debtPaid+r.grant+r.other))<.01;
 }))return null;
 const first=(predicate)=>rows.find(predicate)?.month??null;
 return {rows,closing:rows.at(-1).closing,
  firstNegative:first(r=>r.closing<0),firstOverdue:first(r=>r.overdue>0),firstRisk:first(r=>r.atRisk>0),
  peakRisk:Math.max(...rows.map(r=>r.atRisk)),totalAid:rows.reduce((n,r)=>n+r.aid,0)};
}
function compare(baseRows,trialRows,request){
 const q=assumptions(request);
 if(!q)return null;
 const base=timeline(baseRows,q.horizon),trial=timeline(trialRows,q.horizon);
 if(!base||!trial||base.rows[0].month!==trial.rows[0].month||base.rows[0].opening!==trial.rows[0].opening)return null;
 return {base,trial,request:q,endingDelta:trial.closing-base.closing};
}
return {BASIC_THRESHOLD,assumptions,householdRisk,settlement,timeline,compare};
});
