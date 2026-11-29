(function(root,factory){
 const api=factory();
 if(typeof module==='object')module.exports=api;else root.CityPreferences=api;
})(globalThis,function(){
 'use strict';
 const key='city.blueprint.settings.1';
 const object=value=>value&&typeof value==='object'&&!Array.isArray(value);
 function latest(storage){
  const raw=storage.getItem(key);if(raw===null)return {};
  const value=JSON.parse(raw);
  if(!object(value))throw new TypeError('Invalid city preferences record');
  return value;
 }
 function read(storage){try{return latest(storage);}catch{return {};}}
 function update(storage,patch){
  // Read at the moment of editing, not when the tab opened. Unchecked
  // settings aren't written by unrelated controls. Malformed data is retained.
  const merged={...latest(storage),...patch};
  storage.setItem(key,JSON.stringify(merged));
  return merged;
 }
 function overlayInfo(record){
  const value=record.overlay;
  if(typeof value!=='string'||!value.length)return null;
  const defaults={serviceOps:'交通运营',gridLife:'水电设施与稳供',works:'道路养护与环卫',campuses:'大学校园',parks:'公园规划',wellbeing:'满意度与幸福度',
   progress:'土地与科技',social:'市民照护与科研',industry:'产业供应链',earth:'海拔与坡度',labor:'就业与收入',care:'消防与医疗',justice:'司法与市政',
   schoolAccess:'学位与通学',incidents:'应急事件',active:'步行与骑行',connections:'对外连接',resources:'自然资源',districts:'特别分区',
   routes:'铁路、水运和航线',land:'建设潜力',police:'警务覆盖',power:'电力覆盖'};
  const named=record.overlayLabel;
  const title=Object.hasOwn(defaults,value)?defaults[value]:named?.id===value&&typeof named.title==='string'&&named.title.length<=60?named.title:'';
  return {value,title};
 }
 return {key,read,latest,update,overlayInfo};
});
