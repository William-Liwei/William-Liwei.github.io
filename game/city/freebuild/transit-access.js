(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.TransitAccess=api;})(globalThis,function(){
'use strict';
const clip=(x,a,b)=>Math.min(b,Math.max(a,x));
const xy=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
const dist=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
function create(network,isLand=()=>true){
 const sections=[];
 for(const e of network.edges||[]){
  if(e.kind!=='road')continue;
  for(let i=1;i<e.pts.length;i++){
   const a=e.pts[i-1],b=e.pts[i];if(!xy(a)||!xy(b))continue;
   const dz=(b.z||0)-(a.z||0),z=(a.z||0);let lo=0,hi=1;
   if(dz){const m=(-1.99-z)/dz,k=(1.99-z)/dz;lo=Math.max(0,Math.min(m,k));hi=Math.min(1,Math.max(m,k));}
   else if(Math.abs(z)>1.99)continue;
   if(hi<lo)continue;
   const dx=b.x-a.x,dy=b.y-a.y,n=dx*dx+dy*dy;if(!n||!Number.isFinite(n))continue;
   sections.push({a,dx,dy,n,lo,hi,e:e.id});
  }
 }
 const missing=(code,reason)=>({ok:false,code,reason});
 return function(p,radius){
  if(!xy(p)||!isLand(p))return missing('off_land','站点不在可步行的陆地');
  let best=null,bestDistance=radius,barrier=false;
  for(const s of sections){
   // An edge can slope away immediately after its low point, so project onto its actual street-level span.
   const t=clip(((p.x-s.a.x)*s.dx+(p.y-s.a.y)*s.dy)/s.n,s.lo,s.hi);
   const q={x:s.a.x+s.dx*t,y:s.a.y+s.dy*t,z:0},gap=dist(p,q);if(gap>=bestDistance)continue;
   const steps=Math.max(1,Math.ceil(gap/3));let continuous=true;
   for(let i=1;i<=steps;i++){
    const f=i/steps;
    if(!isLand({x:p.x+(q.x-p.x)*f,y:p.y+(q.y-p.y)*f,z:0})){continuous=false;break;}
   }
   if(!continuous){barrier=true;continue;}
   best={ok:true,edge:s.e,distance:gap,point:q};bestDistance=gap;
  }
  return best||(barrier?missing('barrier','附近道路与站点之间隔着水面或不可达地形'):missing('missing_street','范围内没有可接入的地面普通道路'));
 };
}
return {create};
});
