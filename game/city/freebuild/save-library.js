'use strict';
/* Transport only: never calls setItem or changes the selected city. */
(function(root,make){const v=make();if(typeof module==='object')module.exports=v;else root.CitySaveLibrary=v;})(globalThis,()=>{
 const format='city-blueprint-slot-backup-v1',modes=['career','sandbox'],maxRaw=6*1024*1024,maxFile=38*1024*1024;
 function slots(maps){return Object.keys(maps.defs).flatMap(id=>modes.map(mode=>({id,mode,key:maps.storage(id,mode==='sandbox')})));}
 function snapshot(store,maps){
  const records=[];let inaccessible=0,total=0;
  for(const {id,mode,key} of slots(maps)){
   let raw;
   try{raw=store.getItem(key);}catch{inaccessible++;continue;}
   if(typeof raw==='string'){total+=raw.length;records.push({id,mode,raw});}
  }
  if(total>maxRaw)throw Error('所有存档总量超过备份上限，请逐格导出。');
  return {inaccessible,backup:{format,records}};
 }
 function parse(text,maps){
  if(typeof text!=='string'||text.length>maxFile)throw Error('备份超过可审阅的大小。');
  let v;
  try{v=JSON.parse(text);}catch{throw Error('无法读取此 JSON 文件。');}
  const valid=new Set(slots(maps).map(s=>s.id+':'+s.mode)),seen=new Set();
  if(!v||v.format!==format||!Array.isArray(v.records)||!v.records.length||v.records.length>valid.size)throw Error('不是受支持的城市蓝图整库备份。');
  let total=0;
  return v.records.map(r=>{
   if(!r||typeof r.id!=='string'||typeof r.mode!=='string')throw Error('备份中有未知或重复的存档位置。');
   const code=r.id+':'+r.mode;
   if(!valid.has(code)||seen.has(code)||typeof r.raw!=='string')throw Error('备份中有未知或重复的存档位置。');
   seen.add(code);total+=r.raw.length;
   if(total>maxRaw)throw Error('备份存档数据超过允许的大小。');
   return {id:r.id,mode:r.mode,raw:r.raw};
  });
 }
 function compare(records,storage,maps,saveSlots){
  return records.map(entry=>{
   const incoming=saveSlots.read({getItem:()=>entry.raw},maps,entry.id,entry.mode);
   const key=maps.storage(entry.id,entry.mode==='sandbox');let local=null,failed=false;
   try{local=storage.getItem(key);}catch{failed=true;}
   const current=saveSlots.read({getItem:()=>{if(failed)throw Error();return local;}},maps,entry.id,entry.mode);
   return {...entry,incoming,current,relation:failed?'unknown':local===null?'empty':local===entry.raw?'same':'different'};
  });
 }
 return { snapshot,parse,compare,maxFile };
});
