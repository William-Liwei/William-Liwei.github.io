/* Shared oriented footprint / frontage placement for the simulation and UI. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;else root.BuildingPlacement=api;
})(globalThis,()=>{
'use strict';
const TAU=Math.PI*2,EPS=1e-6;
const angle=t=>Number.isFinite(t)?((t%TAU+TAU)%TAU):0;
const turn=t=>((Math.trunc(t||0)%4)+4)%4;
const field=t=>Number.isFinite(t)?{angle:angle(t)}:{};
const axis=t=>{const a=angle(t);return [{x:Math.cos(a),y:Math.sin(a)},{x:-Math.sin(a),y:Math.cos(a)}];};
const dot=(a,b)=>a.x*b.x+a.y*b.y;
const delta=(a,b)=>({x:a.x-b.x,y:a.y-b.y});
const dims=(s,w,d)=>({...s,width:w,depth:d});
const radius=(s,n)=>{const [u,v]=axis(s.angle);return (s.width*Math.abs(dot(u,n))+s.depth*Math.abs(dot(v,n)))/2;};
function corners(s,w,d){
 const [u,v]=axis(s.angle);
 return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>({x:s.x+a*u.x*w/2+b*v.x*d/2,y:s.y+a*u.y*w/2+b*v.y*d/2,z:0}));
}
function overlaps(a,b,pad=0){
 return [...axis(a.angle),...axis(b.angle)].every(n=>Math.abs(dot(delta(a,b),n))<radius(a,n)+radius(b,n)+pad-EPS);
}
function setback(p,w,d,anchor,halfWidth,margin=1){
 const gap=delta(p,anchor),distance=Math.hypot(gap.x,gap.y);
 if(distance<EPS)return false;
 return distance+EPS>=radius(dims(p,w,d),{x:gap.x/distance,y:gap.y/distance})+halfWidth+margin;
}
function entrance(p,d){
 const [,v]=axis(p.angle);
 return {x:p.x+v.x*(d/2+1.4),y:p.y+v.y*(d/2+1.4),z:0};
}
// Precompiled permitted segments. Street frontage is deterministic even
// when the imported road direction is reversed or the pointer is centered.
function compile(edges,width,accept){
 const all=[];
 for(const e of edges||[]){
  if(!accept(e))continue;
  const half=width(e)/2;
  if(!(half>0))continue;
  for(let i=1;i<e.pts.length;i++){
   let a=e.pts[i-1],b=e.pts[i];
   if(a.x>b.x||(a.x===b.x&&a.y>b.y))[a,b]=[b,a];
   const d=delta(b,a),length=Math.hypot(d.x,d.y);
   if(length<=EPS)continue;
   all.push({id:e.id,a,half,length,u:{x:d.x/length,y:d.y/length}});
  }
 }
 return all;
}
function at(p,w,d,roads,{rotation=0,snap=true}={}){
 const raw={x:p.x,y:p.y,z:0,angle:turn(rotation)*Math.PI/2};
 if(!snap)return {point:raw,snapped:false};
 let best=null;
 for(const s of roads){
  const {a,u,half,length}=s,near=delta(p,a);
  // Cheap culling for large cities before scoring a segment.
  if(Math.abs(near.x)>Math.abs(u.x)*length+68||Math.abs(near.y)>Math.abs(u.y)*length+68)continue;
  const t=Math.max(0,Math.min(length,dot(near,u))),anchor={x:a.x+t*u.x,y:a.y+t*u.y,z:0};
  const away=delta(p,anchor),distance=Math.hypot(away.x,away.y);
  if(distance>68)continue;
  let n={x:-u.y,y:u.x};if(dot(away,n)<-EPS)n={x:-n.x,y:-n.y};
  const theta=angle(Math.atan2(n.x,-n.y)+raw.angle);
  const offset=half+radius({width:w,depth:d,angle:theta},n)+3;
  const point={x:anchor.x+n.x*offset,y:anchor.y+n.y*offset,z:0,angle:theta};
  const shift=Math.hypot(point.x-p.x,point.y-p.y);
  if(distance>half+1&&shift>17)continue;
  if(!best||distance<best.distance-EPS||Math.abs(distance-best.distance)<=EPS&&shift<best.shift-EPS)best={distance,shift,point,anchor,roadId:s.id,snapped:true};
 }
 return best||{point:raw,snapped:false};
}
return {angle,turn,field,corners,overlaps,setback,entrance,compile,at};
});
