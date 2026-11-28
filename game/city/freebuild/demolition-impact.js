/* Draft-only structural consequences of a road demolition. No city settlement. */
(function(root,factory){const api=typeof module==='object'?factory(require('./network.js'),require('./civic.js'),require('./parking.js')):factory(root.Network,root.Civic,root.Parking);if(typeof module==='object')module.exports=api;else root.DemolitionImpact=api;})(globalThis,function(N,C,P){
'use strict';
function roads(state,closed){
 const source=state.network;
 if(!closed.size)return source;
 return {...source,edges:source.edges.filter(e=>!closed.has(e.id)),buses:source.buses.map(b=>({...b}))};
}
function assess(before,after,{closed=[]}={}){
 const blocked=new Set(closed),old=roads(before,blocked),next=roads(after,blocked);
 if(blocked.size){N.rebuildBuses(old);N.rebuildBuses(next);}
 const running=new Set(old.buses.filter(b=>!b.broken).map(b=>b.id));
 const buses=next.buses.filter(b=>b.broken&&running.has(b.id)).map(b=>b.id);
 const oldGraph=C.network(N.mapRoads(old)),nextGraph=C.network(N.mapRoads(next));
 const connected=(graph,x,max)=>{const found=C.projectRoad(graph,x);return !!found&&found.distance<=max;};
 const removed=new Set(before.civic.lots.map(l=>l.id));
 for(const l of after.civic.lots)removed.delete(l.id);
 const frontages=before.civic.lots.filter(l=>removed.has(l.id));
 const lots=after.civic.lots.filter(l=>l.level>0&&connected(oldGraph,l,C.DEFAULTS.maxAccess)&&!connected(nextGraph,l,C.DEFAULTS.maxAccess));
 const services=after.civic.services.filter(l=>connected(oldGraph,l,C.DEFAULTS.serviceAccess)&&!connected(nextGraph,l,C.DEFAULTS.serviceAccess));
 const parking=(after.parking?.lots||[]).filter(p=>P.access(old,p)&&!P.access(next,p));
 const marks=[...frontages,...lots,...services,...parking].filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y))
   .slice(0,120).map(p=>({x:p.x,y:p.y,z:0}));
 return {buses,lots:lots.length,services:services.length,parking:parking.length,
  residents:lots.reduce((sum,l)=>sum+(l.type==='residential'?Math.max(0,Math.round(Number(l.occupants)||0)):0),0),marks};
}
return {assess};
});
