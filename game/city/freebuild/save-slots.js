'use strict';
/* A read-only slot summary, not a replacement for the simulation's full save validator. */
(function(root,make){const v=make();if(typeof module==='object')module.exports=v;else root.CitySaveSlots=v;})(globalThis,()=>{
 // A transport limit, not a promise that the browser has this much writable space.
 const maxSingleFileBytes=8*1024*1024;
 const B=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:0});
 const byteLabel=bytes=>B.format(bytes)+' 字节';
 const isQuotaError=e=>e?.name==='QuotaExceededError'||e?.name==='NS_ERROR_DOM_QUOTA_REACHED';
 const byteSize=raw=>new Blob([raw]).size;
 const canPreview=bytes=>Number.isSafeInteger(bytes)&&bytes>=0&&bytes<=maxSingleFileBytes;
 const fileLimitNote=bytes=>'此文件 '+byteLabel(bytes)+'，超过单城预览上限 '+byteLabel(maxSingleFileBytes)+'（8 MiB）。';
 const downloadNote=bytes=>canPreview(bytes)
  ?'已请求浏览器下载 JSON 备份（'+byteLabel(bytes)+'）。选回文件可先预览，能否保存取决于浏览器存储空间。'
  :'已请求浏览器下载完整原文。'+fileLimitNote(bytes)+' 请保留为应急备份；当前版本不能直接导入这个文件。';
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
  const blob=new Blob([raw],{type}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);return blob.size;
 }
 return {modes,modeLabel,slotName,downloadName,read,download,maxSingleFileBytes,byteLabel,byteSize,isQuotaError,canPreview,fileLimitNote,downloadNote};
});
