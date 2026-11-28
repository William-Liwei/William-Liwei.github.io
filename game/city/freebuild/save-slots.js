'use strict';
/* A read-only slot summary, not a replacement for the simulation's full save validator. */
const CitySaveSlots=(()=>{
 const modes=['career','sandbox'];
 const modeLabel=mode=>mode==='sandbox'?'规划沙盒':'经营模式';
 const slotName=(maps,id,mode)=>maps.defs[id].name+' · '+modeLabel(mode);
 const downloadName=(id,mode,month=null)=>'city-blueprint-'+id+'-'+mode+(Number.isInteger(month)?'-m'+month:'')+'.json';
 function read(storage,maps,id,mode){
  const key=maps.storage(id,mode==='sandbox');let raw;
  try{raw=storage.getItem(key);}catch{return {key,status:'unavailable'};}
  if(raw===null)return {key,status:'empty'};
  try{
   const value=JSON.parse(raw);
   if(value?.version===1&&(value.mapId||'river')===id&&!!value.sandbox===(mode==='sandbox')&&Number.isSafeInteger(value.month)&&value.month>0&&Array.isArray(value.network?.edges)&&Array.isArray(value.network?.nodes)&&Array.isArray(value.network?.buses)&&Array.isArray(value.civic?.lots)&&Array.isArray(value.civic?.zones)&&Array.isArray(value.civic?.services)&&Number.isFinite(value.network.cash)&&Number.isInteger(value.network.next))
    return {key,status:'present',month:value.month,roads:value.network.edges.length,cash:value.network.cash};
  }catch{}
  return {key,status:'unreadable'};
 }
 function download(raw,name,type='application/json'){
  const url=URL.createObjectURL(new Blob([raw],{type})),a=document.createElement('a');
  a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
 }
 return {modes,modeLabel,slotName,downloadName,read,download};
})();
