/* View-only planning presets and validated local slots, never part of a city save. */
(function(root, factory) {
 const exports = factory();
 if (typeof module==='object') module.exports=exports;
 else root.CityCameraViews=exports;
})(globalThis,()=>{
 'use strict';
 const LIMIT=3, space='city.blueprint.viewmarks.1.';
 const angles=Object.freeze({
  north:Object.freeze({yaw:0,pitch:1.44}),
  overview:Object.freeze({yaw:-Math.PI/4,pitch:.82}),
  street:Object.freeze({yaw:0,pitch:.37})
 });
 const inside=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;
 const slotKey=(map,sandbox)=>space+map+(sandbox?'.sandbox':'.career');
 function view(v){
  if(!v||!inside(v.x,-1e7,1e7)||!inside(v.y,-1e7,1e7))return null;
  const {mode,x,y}=v;
  if(mode==='2d'&&inside(v.zoom,.26,3.2))return {mode,x,y,zoom:v.zoom};
  if(mode==='3d'&&inside(v.yaw,-Math.PI*2,Math.PI*2)&&inside(v.pitch,.14,1.5)&&inside(v.distance,45,3200))
   return {mode,x,y,yaw:v.yaw,pitch:v.pitch,distance:v.distance};
  return null;
 }
 function orientation(key,from){
  if(!Object.hasOwn(angles,key)||!view(from))return null;
  return {mode:'3d',x:from.x,y:from.y,...angles[key],distance:from.mode==='3d'?from.distance:690/from.zoom};
 }
 function name(v){
  return typeof v==='string'?Array.from(v.replace(/[\x00-\x1f\x7f-\x9f]/g,'').trim()).slice(0,20).join(''):'';
 }
 function slots(raw){
  if(raw===null)return Array(LIMIT).fill(null);
  let read;
  try{read=JSON.parse(raw);}catch{return null;}
  if(!Array.isArray(read)||read.length!==LIMIT)return null;
  return read.map(item=>{
   if(item===null)return null;
   const preview=view(item?.view),title=name(item?.name);
   return preview&&title?{name:title,view:preview}:null;
  });
 }
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 return {LIMIT,slotKey,view,orientation,name,slots,same};
});
