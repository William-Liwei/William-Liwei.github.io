/* Read-only, locally bounded evidence for engineering crossings. */
(function(root,make){const x=make(typeof module==='object'?require('./network.js'):root.Network);if(typeof module==='object')module.exports=x;else root.CrossingReview=x;})(globalThis,N=>{
'use strict';
const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const key=p=>Math.round(p.x*5)+','+Math.round(p.y*5);
const cap=280,resultsCap=48;
function near(p,a,b){
 const x=b.x-a.x,y=b.y-a.y,t=N.clamp(((p.x-a.x)*x+(p.y-a.y)*y)/(x*x+y*y||1),0,1);
 return dist(p,{x:a.x+x*t,y:a.y+y*t});
}
function mark(s,p){
 const x=s.b.x-s.a.x,y=s.b.y-s.a.y,len=Math.hypot(x,y)||1,dz=(s.b.z-s.a.z)/len;
 return [-14,14].map(v=>({x:p.x+x*v/len,y:p.y+y*v/len,z:p.z+dz*v}));
}
function scan(network,focus,radius=24){
 if(!valid(focus))return {pairs:[],limited:false};
 radius=N.clamp(Number(radius)||24,4,80);
 const {edges=[],nodes=[]}=network||{},local=[],nodeBy=new Map(nodes.map(n=>[n.id,n]));
 let candidates=0,limited=false;
 for(const edge of edges)for(let k=1;k<edge.pts.length;k++){
  const a=edge.pts[k-1],b=edge.pts[k];
  if(focus.x<Math.min(a.x,b.x)-radius||focus.x>Math.max(a.x,b.x)+radius||
     focus.y<Math.min(a.y,b.y)-radius||focus.y>Math.max(a.y,b.y)+radius)continue;
  const d=near(focus,a,b);if(d>radius)continue;
  local.push({edge,a,b,d});candidates++;
  // Bound the pair loop, while keeping the nearest candidates rather than
  // depending on imported edge order when many roads occupy the map point.
  if(local.length>cap*2){local.sort((x,y)=>x.d-y.d);local.length=cap;limited=true;}
 }
 local.sort((x,y)=>x.d-y.d);if(local.length>cap){local.length=cap;limited=true;}
 const seen=new Map();
 for(let i=0;i<local.length;i++)for(let j=i+1;j<local.length;j++){
  const u=local[i],v=local[j];if(u.edge.id===v.edge.id)continue;
  const meet=N.crossingContact(u.a,u.b,v.a,v.b,focus);if(!meet)continue;
  const point={x:(meet.p.x+meet.q.x)/2,y:(meet.p.y+meet.q.y)/2},d=dist(point,focus);
  if(d>radius)continue;
  const a={edge:u.edge,p:meet.p,strip:mark(u,meet.p)},b={edge:v.edge,p:meet.q,strip:mark(v,meet.q)};
  const [lower,upper]=a.p.z<b.p.z||a.p.z===b.p.z&&a.edge.id<b.edge.id?[a,b]:[b,a];
  const common=[u.edge.a,u.edge.b].find(id=>{
   if(id!==v.edge.a&&id!==v.edge.b)return false;
   const n=nodeBy.get(id);
   return n&&dist(n,point)<.08;
  });
  const status=common?'junction':meet.minGap>=N.crossingRules.stack?'separate':
   meet.minGap>N.crossingRules.same?'tight':meet.kind==='stack'?'overlap':'unlinked';
  // Duplicate samples at a shared vertex represent one physical crossing.
  // Contiguous collinear samples instead get the nearest measured cut per pair.
  const id=[a.edge.id,b.edge.id].sort().join('/')+'/'+meet.kind+(meet.kind==='cross'?'/'+key(point):'');
  const row={id,point,d,lower,upper,gap:meet.gap,minGap:meet.minGap,kind:meet.kind,status,node:common||null};
  const prev=seen.get(id);if(!prev||d<prev.d)seen.set(id,row);
 }
 const pairs=[...seen.values()].sort((a,b)=>a.d-b.d||a.id.localeCompare(b.id));
 return {pairs:pairs.slice(0,resultsCap),limited:limited||pairs.length>resultsCap,candidates};
}
return {scan};
});
