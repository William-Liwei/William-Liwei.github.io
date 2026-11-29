'use strict';
(function(root,make){const api=make();if(typeof module==='object')module.exports=api;else root.CitySaveCheckpoints=api;})(globalThis,()=>{
 const ids=['A','B'], limit=8*1024*1024;
 const bytes=raw=>new Blob([raw]).size;
 function summarize(s){
  if(!s||s.version!==1||!Number.isSafeInteger(s.month)||s.month<1||!Number.isFinite(s.network?.cash)
   ||!Array.isArray(s.network?.edges)||!Array.isArray(s.network?.nodes)||!Array.isArray(s.civic?.lots))return null;
  return {month:s.month,roads:s.network.edges.length,lots:s.civic.lots.length,cash:s.network.cash};
 }
 function create(map,sandbox){
  const points=new Map();
  function capture(id,raw,at=Date.now()){
   if(!ids.includes(id)||typeof raw!=='string')return {ok:false,reason:'unknown'};
   if(points.has(id))return {ok:false,reason:'occupied'};
   const size=bytes(raw), used=[...points.values()].reduce((n,p)=>n+p.bytes,0);
   if(size>limit||used+size>limit)return {ok:false,reason:'size'};
   let parsed;try{parsed=JSON.parse(raw);}catch{return {ok:false,reason:'invalid'}}
   const summary=summarize(parsed);
   if(!summary||(parsed.mapId||'river')!==map||Boolean(parsed.sandbox)!==sandbox)return {ok:false,reason:'invalid'};
   const item=Object.freeze({id,raw,bytes:size,at,summary:Object.freeze(summary)});
   points.set(id,item);
   return {ok:true,item};
  }
  return {capture,get:id=>points.get(id)||null,remove:(id,item)=>points.get(id)===item&&points.delete(id)};
 }
 const delta=(before,after)=>Object.fromEntries(['month','roads','lots','cash'].map(k=>[k,after[k]-before[k]]));
 return {create,summarize,delta,limit};
});
