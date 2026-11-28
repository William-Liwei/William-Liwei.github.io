/* Read-only regional passenger gateway evidence, based on projected demand allocation, not freight or live completed tickets. */
(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.RegionalPassengers=api;})(globalThis,function(){
 'use strict';
 const passengerModes=new Set(['rail','plane']);
 const asCount=n=>Number.isFinite(n)&&n>=0?Math.round(n):0;
 function collect(metrics={}){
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
   return {id:g.id,name:g.name,mode:g.mode,point:{x:g.x,y:g.y,z:0},services,inbound:total('inbound'),outbound:total('outbound')};
  });
 }
 return {collect};
});
