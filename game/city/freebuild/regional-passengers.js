/* Read-only regional passenger gateway evidence, based on projected demand allocation, not freight or live completed tickets. */
(function(root,factory){const api=factory(typeof module==='object'?()=>require('./transit'):()=>root.Transit);if(typeof module==='object')module.exports=api;else root.RegionalPassengers=api;})(globalThis,function(transit){
 'use strict';
 const passengerModes=new Set(['rail','plane']);
 const asCount=n=>Number.isFinite(n)&&n>=0?Math.round(n):0;
 function collect(metrics={}){
  const T=transit();
  const routes=Object.values(metrics.lines||{}).filter(l=>passengerModes.has(l.mode));
  const flow=new Map();
  for(const j of metrics.regionalJourneys||[]){
   const inbound=j.from?.startsWith('@'),outbound=j.to?.startsWith('@');if(inbound===outbound)continue;
   const id=inbound?j.from:j.to,key=JSON.stringify([id,j.line]),row=flow.get(key)||{inbound:0,outbound:0};
   row[inbound?'inbound':'outbound']+=asCount(j.count);flow.set(key,row);
  }
  return (metrics.gates||[]).filter(g=>passengerModes.has(g.mode)).map(g=>{
   const services=routes.filter(l=>l.mode===g.mode&&l.stops?.includes(g.id)).map(l=>{
    const running=l.valid&&l.passengerEnabled!==false,capacity=running?asCount(l.capacity):0,used=running?asCount(l.passengers):0;
    const routeFlow=running?flow.get(JSON.stringify([g.id,l.id])):null;
    const inbound=routeFlow?.inbound||0,outbound=routeFlow?.outbound||0;
    const sealed=!l.valid?'blocked':l.passengerEnabled===false?'research':!capacity?'zero':used>=capacity?'full':'space';
    return {id:l.id,kind:sealed,reason:l.reason||'',capacity,used,inbound,outbound,
     terminals:(l.points||[]).filter(p=>!p.external&&Number.isFinite(p.x)&&Number.isFinite(p.y)).map(p=>({id:p.id,x:p.x,y:p.y,z:p.z||0,name:p.name,type:p.type}))};
   });
   const total=key=>services.reduce((n,x)=>n+x[key],0);
   return {id:g.id,name:g.name,mode:g.mode,point:{x:g.x,y:g.y,z:0},services,inbound:total('inbound'),outbound:total('outbound'),quota:T.passengerQuota(metrics.passengerQuotas?.[g.id])};
  });
 }
 const airFare=metrics=>Object.values(metrics.lines||{}).filter(q=>q.mode==='plane').reduce((n,q)=>n+asCount(q.income),0);
 function record(metrics,month){
  return {month,airportFare:airFare(metrics),rows:Object.fromEntries(collect(metrics).map(q=>[q.id,{inbound:q.inbound,outbound:q.outbound,quota:q.quota}]))};
 }
 function restore(raw,month){
  if(!Number.isInteger(raw?.month)||raw.month!==month)return null;
  const rows={},T=transit();
  for(const id of T.PASSENGER_GATE_IDS){
   const q=raw.rows?.[id];
   if(!q||!Number.isInteger(q.inbound)||!Number.isInteger(q.outbound))continue;
   const quota=T.passengerQuota(q.quota);
   if(q.inbound<0||q.inbound>quota.inbound||q.outbound<0||q.outbound>quota.outbound)continue;
   rows[id]={inbound:q.inbound,outbound:q.outbound,quota};
  }
  return {month,airportFare:Math.min(asCount(raw.airportFare),1e8),rows};
 }
 return {collect,airFare,record,restore};
});
