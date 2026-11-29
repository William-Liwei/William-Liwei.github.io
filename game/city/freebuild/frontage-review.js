/* Detached geometry and skip evidence for new (not already zoned) parcels. */
(function(root,factory){
 const api=factory(typeof module==='object'?require('./roadside-zoning.js'):root.RoadsideZoning);
 if(typeof module==='object')module.exports=api;else root.FrontageReview=api;
})(globalThis,function(Z){
'use strict';
const KEYS={land:'水域或地图边界',road:'道路或地面通行设施',access:'没有有效沿街接入',lot:'已有地块或本次重叠',site:'已有建筑或设施',title:'未取得地权',terrain:'地基不合格',limit:'数量上限'};
const BLOCK=48,EPS=1e-6,valid=q=>q&&Number.isFinite(q.x)&&Number.isFinite(q.y);
function box(points,margin=0){
 const q={l:Infinity,r:-Infinity,t:Infinity,b:-Infinity};
 for(const p of points){q.l=Math.min(q.l,p.x);q.r=Math.max(q.r,p.x);q.t=Math.min(q.t,p.y);q.b=Math.max(q.b,p.y);}
 return {l:q.l-margin,r:q.r+margin,t:q.t-margin,b:q.b+margin};
}
function index(){
 const cells=new Map();
 function visit(b,fn){
  // The editor map is 1,200×800 m. Ignore imported off-map magnitudes
  // when building the spatial index; crossings may still cover valid cells.
  const [left,right,top,bottom]=[Math.max(-1,Math.floor(b.l/BLOCK)),Math.min(25,Math.floor(b.r/BLOCK)),
   Math.max(-1,Math.floor(b.t/BLOCK)),Math.min(17,Math.floor(b.b/BLOCK))];
  for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++)fn(x+','+y);
 }
 return {add(b,item){visit(b,k=>{if(!cells.has(k))cells.set(k,[]);cells.get(k).push(item);});},
  at(b){const out=new Set();visit(b,k=>{for(const a of cells.get(k)||[])out.add(a);});return out;}};
}
const axes=a=>{const x=Math.cos(a.angle||0),y=Math.sin(a.angle||0);return [[x,y],[-y,x]];};
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
function touches(lot,site){
 // Separating axes work for two rotated footprints, including thin crossings
 // where neither shape contains one of the other's corners.
 const U=axes(lot),V=axes(site),delta=[site.x-lot.x,site.y-lot.y];
 const radius=(q,ax,n)=>q.width/2*Math.abs(dot(ax[0],n))+q.depth/2*Math.abs(dot(ax[1],n));
 return [...U,...V].every(n=>Math.abs(dot(delta,n))<radius(lot,U,n)+radius(site,V,n)-EPS);
}
function classify(sites,lanes,{land=()=>true,permit=()=>true,foundation=()=>true}={}){
 const buildings=index(),corridors=index();
 for(const s of sites){
  if(!valid(s)||!(s.width>0&&s.depth>0))continue;
  const [u,v]=axes(s),w=(Math.abs(u[0])*s.width+Math.abs(v[0])*s.depth)/2,h=(Math.abs(u[1])*s.width+Math.abs(v[1])*s.depth)/2;
  buildings.add({l:s.x-w,r:s.x+w,t:s.y-h,b:s.y+h},s);
 }
 for(const lane of lanes){
  if(!(lane.width>0)||!Array.isArray(lane.points))continue;
  for(let k=1;k<lane.points.length;k++){
   const a=lane.points[k-1],b=lane.points[k];
   if(!valid(a)||!valid(b))continue;
   // Grade filtering also happens on the intersected sample in RoadsideZoning.
   if(Math.min(a.z||0,b.z||0)>4.7||Math.max(a.z||0,b.z||0)<-4.7)continue;
   corridors.add(box([a,b],lane.width/2),{points:[a,b],width:lane.width});
  }
 }
 return (lot,footprint,anchor)=>{
  if(!land(lot)||!footprint.every(land))return 'land';
  const bounds=box(footprint);
  // Site protection comes first. Its reason is more useful than the road
  // setback where a station or university is built directly along the road.
  for(const site of buildings.at(bounds))if(touches(lot,site))return site.existingLot?'lot':'site';
  for(const c of corridors.at(bounds))
   if(Z.conflicts([{...lot,id:'trial'}],c.points,{clearance:c.width/2,grade:4.7}).count)return 'road';
  if(!permit(footprint,anchor))return 'title';
  if(!foundation(footprint))return 'terrain';
  return null;
 };
}
function evidence(){
 const counts=Object.fromEntries(Object.keys(KEYS).map(k=>[k,0])),marks=[];
 return {counts,marks,record(reason,p){
  if(!Object.hasOwn(counts,reason))return;
  counts[reason]++;
  if(marks.length<64&&valid(p))marks.push({x:p.x,y:p.y,reason});
 },
 summary(){
  const details=Object.entries(counts).filter(([,n])=>n>0).map(([key,n])=>KEYS[key]+' '+n);
  if(!details.length)return '';
  const total=Object.values(counts).reduce((a,b)=>a+b,0);
  return '跳过 '+total+' 处（'+details.join('，')+'）'+(total>marks.length?'；地图仅标前 '+marks.length+' 处':'；地图标出跳过位置');
 }};
}
return {classify,evidence,touches};
});
