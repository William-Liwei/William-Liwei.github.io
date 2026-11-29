/* Human-selected switchbacks; this is a candidate, never a bypass around Network/Terrain validation. */
(function(root,make){const x=make(typeof module==='object'?require('./network.js'):root.Network);if(typeof module==='object')module.exports=x;else root.RoadSwitchbacks=x;})(globalThis,N=>{
'use strict';
const max=9,minLeg=7;
const point=v=>v&&[v.x,v.y,v.z].every(Number.isFinite);
const bad=reason=>({ok:false,reason});
function reheight(p,z){return {x:p.x,y:p.y,z:N.clamp(z,-70,70)};}
function plan(walk){
 if(!Array.isArray(walk)||walk.length<2||walk.length>max||!walk.every(point))return bad('请放下 2–9 个有效道路点，再审核。');
 let length=0;const legs=[];
 for(let i=1;i<walk.length;i++){
  const a=walk[i-1],b=walk[i],l=N.dist(a,b);
  if(l<minLeg)return bad('第 '+i+' 段至少 '+minLeg+' 米；请选择较远的拐点。');
  if(i>1){
   const prev=walk[i-2],dx=a.x-prev.x,dy=a.y-prev.y;
   if((dx*(b.x-a.x)+dy*(b.y-a.y))/(l*N.dist(prev,a))<-.985)return bad('第 '+i+' 段折回同一条路；需留出独立回头弯。');
  }
  for(let j=1;j<i-1;j++){
   const x=N.crossingContact(a,b,walk[j-1],walk[j]);
   if(x)return bad('第 '+j+' 与第 '+i+' 段自相交；请错开折返点。');
  }
  legs.push({a,b,length:l});length+=l;
 }
 // Keep every user waypoint; sample centerlines as for regular roads. The
 // cap prevents interpolated roads larger than the existing save envelope.
 const step=Math.max(7,length/392),points=[walk[0]];
 for(const {a,b,length:l} of legs){
  const n=Math.max(1,Math.ceil(l/step));
  for(let j=1;j<=n;j++)points.push(j===n?b:N.mix(a,b,j/n));
 }
 return {ok:true,points,legs,length};
}
function profile(legs,land,limit){
 let total=0,peak=-1,worst=null;
 const evidence=legs.map(({a,b,length},i)=>{
  const z0=land(a)+a.z,z1=land(b)+b.z,steps=Math.max(1,Math.ceil(length/2)),ds=length/steps;
  let last=z0,max=-1,at=a;
  for(let k=1;k<=steps;k++){
   const p=N.mix(a,b,k/steps),h=land(p)+p.z,g=Math.abs(h-last)/ds;
   if(g>max){max=g;at=p;}last=h;
  }
  total+=length;
  if(max>peak){peak=max;worst=at;}
  return {index:i+1,length,rise:z1-z0,peak:max,at,above:max>limit+.002};
 });
 return {legs:evidence,total,peak,limit,worst,elevation:legs.length?land(legs.at(-1).b)+legs.at(-1).b.z-land(legs[0].a)-legs[0].a.z:0};
}
return {max,minLeg,reheight,plan,profile};
});
