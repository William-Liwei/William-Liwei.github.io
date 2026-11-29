/* One restricted repair window. The regular full-price repair remains available. */
(function(root,factory){const api=factory(typeof module==='object'?require('./network.js'):root.Network,typeof module==='object'?require('./drive-review.js'):root.DriveReview);if(typeof module==='object')module.exports=api;else root.RoadWorkWindow=api;})(globalThis,function(N,Drive){
'use strict';
function target(network,id){return network?.edges?.find(e=>e.id===id);}
function alignment(e){return e&&JSON.stringify([e.a,e.b,e.kind,e.lanes,e.oneway===true,e.profile,e.pts.map(p=>[p.x,p.y,p.z])]);}
function normalize(raw,network,month){
 if(!raw||typeof raw.edge!=='string'||!Number.isSafeInteger(month)||month<1||month>=Number.MAX_SAFE_INTEGER||raw.until!==month+1||
  !Number.isSafeInteger(raw.cost)||raw.cost<1||!Number.isSafeInteger(raw.extra)||raw.extra<1||raw.extra>raw.cost)return null;
 const e=target(network,raw.edge);
 if(!e||raw.alignment!==alignment(e))return null;
 return {edge:e.id,until:raw.until,cost:raw.cost,extra:raw.extra,alignment:raw.alignment};
}
function start(network,month,repair,prior,closed=[]){
 const e=target(network,repair?.edge);
 if(!e||prior||closed.includes(e.id)||!Number.isSafeInteger(repair.cost)||repair.cost<4||!Number.isSafeInteger(month)||month<1||month>=Number.MAX_SAFE_INTEGER)return null;
 const extra=Math.floor(repair.cost/4);
 return {edge:e.id,until:month+1,cost:repair.cost-extra,extra,alignment:alignment(e)};
}
function networkWithout(network,edge){
 const next={...network,edges:network.edges.filter(e=>e.id!==edge),buses:network.buses.map(b=>({...b}))};
 N.rebuildBuses(next);return next;
}
function reassess(network,id){
 const e=target(network,id);if(!e)return null;
 const trial=networkWithout(network,id),stopped=[],rerouted=[];
 const existing=new Map(network.buses.map(b=>[b.id,b]));
 for(const b of trial.buses){
  const old=existing.get(b.id);
  if(old.broken)continue;
  if(b.broken)stopped.push(b.id);
  else if(JSON.stringify(old.path)!==JSON.stringify(b.path))rerouted.push(b.id);
 }
 const old=Drive.compare(network,network,e.a,e.b),after=Drive.compare(network,trial,e.a,e.b);
 if(!after.ok)return null;
 const view=(which)=>({before:old[which],after:after[which]});
 return {there:view('there'),back:view('back'),stopped,rerouted};
}
return {normalize,start,reassess};
});
