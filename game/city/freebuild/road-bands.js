/* Presentation-only clipped road segments, never a simulation graph. */
(function(root,make){const x=make();if(typeof module==='object')module.exports=x;else root.RoadBands=x;})(globalThis,()=>{
'use strict';
const levels=Object.freeze({all:'全部道路',street:'地面道路',bridge:'高架道路',tunnel:'地下道路'}),rules=Object.freeze({below:-3,above:4});
const normalize=k=>Object.hasOwn(levels,k)?k:'all',z=p=>Number.isFinite(p.z)?p.z:0;
const same=(a,b)=>a&&b&&Math.hypot(a.x-b.x,a.y-b.y,z(a)-z(b))<1e-6;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function cut(points,band){
 band=normalize(band);
 if(band==='all')return points.length>1?[points]:[];
 const lo=band==='street'?rules.below:band==='bridge'?rules.above:-Infinity;
 const hi=band==='street'?rules.above:band==='tunnel'?rules.below:Infinity;
 let current=[],paths=[];
 const flush=()=>{if(current.length>1)paths.push(current);current=[];};
 const point=(a,b,t)=>{
  if(t<1e-10)return a;if(t>1-1e-10)return b;
  const alt=z(a)+(z(b)-z(a))*t;
  return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:Math.abs(alt-lo)<1e-8?lo:Math.abs(alt-hi)<1e-8?hi:alt};
 };
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],d=z(b)-z(a);let l=0,r=1;
  if(Math.abs(d)<1e-10){
   const h=z(a);
   if(h<lo||h>hi||band==='bridge'&&h===lo||band==='tunnel'&&h===hi){flush();continue;}
  }else{
   const u=(lo-z(a))/d,v=(hi-z(a))/d;
   l=Math.max(0,Math.min(u,v));r=Math.min(1,Math.max(u,v));
   if(r-l<1e-9){flush();continue;}
  }
  const x=point(a,b,l),y=point(a,b,r);if(same(x,y)){flush();continue;}
  if(!same(current.at(-1),x)){flush();current.push(x);}
  current.push(y);
  if(r<1-1e-9)flush();
 }
 flush();return paths;
}
function result(edges,band){
 band=normalize(band);
 if(band==='all')return {edges,length:edges.reduce((a,e)=>a+(e.len||0),0),count:edges.length};
 const out=[];let length=0,count=0;
 for(const e of edges){
  const pts=e.pts||e.points||[],runs=cut(pts,band);
  if(!runs.length)continue;
  count++;
  for(const path of runs){
   const n=path.slice(1).reduce((s,p,i)=>s+Math.hypot(p.x-path[i].x,p.y-path[i].y),0);
   if(!n)continue;
   out.push({...e,pts:path,len:n,a:same(pts[0],path[0])?e.a:null,b:same(pts.at(-1),path.at(-1))?e.b:null});length+=n;
  }
 }
 return {edges:out,length,count};
}
function pick(edges,p,project,radius=16){
 let best=null,bestD=radius;
 for(const e of edges)for(let i=1;i<e.pts.length;i++){
  const a=project(e.pts[i-1]),b=project(e.pts[i]);if(!a||!b||![a.x,a.y,b.x,b.y].every(Number.isFinite))continue;
  const dx=b.x-a.x,dy=b.y-a.y,t=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
  const d=Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);
  if(d<bestD){bestD=d;best={id:e.id,d,point:{x:e.pts[i-1].x+t*(e.pts[i].x-e.pts[i-1].x),y:e.pts[i-1].y+t*(e.pts[i].y-e.pts[i-1].y),z:z(e.pts[i-1])+t*(z(e.pts[i])-z(e.pts[i-1]))}};}
 }
 return best;
}
return {levels,rules,normalize,cut,result,pick};
});
