/* Fictional, treasury-funded housing support. Reads the observed city model, never appends to payroll. */
(function(root,make){const api=make();if(typeof module==='object')module.exports=api;else root.HousingSupport=api;})(globalThis,()=>{
 'use strict';
 const MAX_CAP=4000,MAX_ROWS=MAX_CAP,UNIT_LIMIT=14,THRESHOLD=.55,MIN_CLAIM=12;
 const RANGE=Object.freeze({MAX_CAP,UNIT_LIMIT,THRESHOLD,MIN_CLAIM});
 const bounded=(n,max)=>Number.isFinite(n)?Math.max(0,Math.min(max,n)):0;
 const whole=(n,max)=>Math.floor(bounded(n,max));
 const round=n=>Math.round(n*1000)/1000;
 const validCap=n=>Number.isSafeInteger(n)&&n>=0&&n<=MAX_CAP;
 const create=()=>({version:1,revision:0,cap:0,lastMonth:0,last:null,history:[]});
 const safeId=k=>typeof k==='string'&&k.length>0&&k.length<=72&&!['__proto__','prototype','constructor'].includes(k);
 const dict=v=>v&&typeof v==='object'&&!Array.isArray(v);
 function cleanRow(r){
  if(!dict(r)||!safeId(r.id))return null;
  const requested=whole(r.requested,6300),paid=whole(r.paid,requested),population=whole(r.population,450);
  if(!population||!paid)return null;
  return {id:r.id,population,requested,paid,pressure:round(bounded(r.pressure,20))};
 }
 function totals(v={}){
  const cap=whole(v.cap,MAX_CAP),cashLimit=whole(v.cashLimit,cap),spend=whole(v.spend,cashLimit);
  return {month:whole(v.month,1e9),cap,cashLimit,spend,unspent:cashLimit-spend,
   requested:whole(v.requested,1e8),observed:whole(v.observed,4000),eligible:whole(v.eligible,4000),
   paidLots:whole(v.paidLots,4000),paidResidents:whole(v.paidResidents,1.8e6),unfilled:whole(v.unfilled,4000)};
 }
 function normalize(raw,maxMonth=1e9){
  const s=create();if(raw?.version!==1)return s;
  s.cap=validCap(raw.cap)?raw.cap:0;s.revision=whole(raw.revision,1e9);s.lastMonth=whole(raw.lastMonth,maxMonth);
  if(raw.last?.month===s.lastMonth&&s.lastMonth){
   const base=totals(raw.last),byLot=Object.create(null);let money=0,people=0;
   for(const row of Object.values(dict(raw.last.byLot)?raw.last.byLot:{}).slice(0,MAX_ROWS)){
    const r=cleanRow(row);if(!r||Object.hasOwn(byLot,r.id)||money+r.paid>base.spend)continue;
    byLot[r.id]=r;money+=r.paid;people+=r.population;
   }
   if(money===base.spend&&people===base.paidResidents&&Object.keys(byLot).length===base.paidLots)s.last={...base,byLot};
  }
  if(Array.isArray(raw.history))s.history=raw.history.slice(-24).filter(dict).map(totals).filter(q=>q.month>0&&q.month<=s.lastMonth);
  return s;
 }
 function configure(s,cap){
  if(!validCap(cap))return false;
  if(s.cap!==cap){s.cap=cap;s.revision++;}
  return true;
 }
 function quote(cap,report,cash,liveIds){
  if(!validCap(cap))return null;
  const cashLimit=Math.min(cap,whole(cash,MAX_CAP)),byLot=Object.create(null),targets=[];
  let observed=0;
  for(const row of Object.values(dict(report?.byLot)?report.byLot:{}).slice(0,4000)){
   if(!row?.observed||!safeId(row.id)||liveIds&&!liveIds.has(row.id))continue;
   const population=whole(row.population,450);if(!population)continue;
   const rent=bounded(row.details?.rentPerResident,500),wages=bounded(row.details?.payrollPerResident,1e7);
   if(!Number.isFinite(row.details?.rentPerResident)||!Number.isFinite(row.details?.payrollPerResident))continue;
   observed++;
   // Matches the wellbeing income denominator. The ¥22 scale only prevents
   // near-zero modeled wages from making an unbounded ratio; it is not income.
   const reference=wages+22,pressure=rent/reference,gap=rent-THRESHOLD*reference;
   const requested=Math.floor(Math.min(Math.max(0,gap),UNIT_LIMIT)*population+1e-8);
   if(requested>=MIN_CLAIM)targets.push({id:row.id,population,requested,pressure});
  }
  targets.sort((a,b)=>b.pressure-a.pressure||a.id.localeCompare(b.id));
  let left=cashLimit,unfilled=0,paidLots=0,paidResidents=0,requested=0;
  for(const r of targets){
   const paid=Math.min(left,r.requested);left-=paid;requested+=r.requested;
   if(paid<r.requested)unfilled++;
   if(!paid)continue;
   byLot[r.id]={...r,pressure:round(r.pressure),paid};paidLots++;paidResidents+=r.population;
  }
  return {...totals({month:report?.month,cap,cashLimit,spend:cashLimit-left,requested,observed,eligible:targets.length,paidLots,paidResidents,unfilled}),byLot};
 }
 function advance(s,report,cash){
  const month=whole(report?.month,1e9);if(month<=s.lastMonth)return null;
  const q=quote(s.cap,report,cash);
  s.lastMonth=month;s.last=q;s.history=[...s.history,totals(q)].slice(-24);
  return q;
 }
 return {RANGE,create,normalize,configure,quote,advance};
});
