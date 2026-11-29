/* Read-only decisions for ParkLife; no second pricing or demand model. */
(function(root,factory){
 const api=factory(typeof module==='object'?require('./park-life.js'):root.ParkLife);
 if(typeof module==='object')module.exports=api;else root.ParkOperations=api;
})(globalThis,function(P){
'use strict';
function compare(city,id,budget,fee,options,baseline,admissions){
 if(!Number.isInteger(budget)||budget<0||budget>125||!Number.isInteger(fee)||fee<0||fee>20)return null;
 const current=baseline||P.evaluate(city.parks,city,options),before=current.districts[id];
 if(!before)return null;
 const trial=structuredClone(city.parks);
 if(!P.setBudget(trial,id,budget)||!P.setFee(trial,id,fee)||admissions!==undefined&&!P.setAdmission(trial,id,admissions))return null;
 const proposed=P.evaluate(trial,city,options),after=proposed.districts[id];
 return after?{before,after,cityBefore:current.totals,cityAfter:proposed.totals}:null;
}
function inspect(park){
 if(!park)return [];
 const rows=[];
 for(const a of park.assets){
  const def=P.ASSETS[a.type];let issue='';
  if(!a.active)issue='设施占地当前不可用';
  else if(a.type==='gate'&&!a.open)issue='入口已关闭';
  else if(a.type==='gate'&&!a.outside)issue='缺少从外部路网可走到的进路';
  else if(!a.throughput)issue='养护经费不足，当前通量为零';
  else if(!a.connected)issue=a.type==='gate'?'入口缺少相接的园内步道':'没有通过园内步道连到开放入口';
  else if(a.visitors>=a.throughput)issue='设施已达到通量上限';
  rows.push({id:a.id,name:def.name,kind:'asset',issue,used:a.visitors,capacity:a.throughput,x:a.x,y:a.y});
 }
 for(const a of park.paths){
  const i=Math.floor((a.points.length-1)/2),b=a.points[i],c=a.points[i+1];
  rows.push({id:a.id,name:P.PATHS[a.type].name,kind:'path',issue:!a.active?'有效步道缺失':a.capacity>0&&a.visitors>=a.capacity?'最繁忙的一段已满负荷':'',
   used:a.visitors,capacity:a.capacity,x:(b.x+c.x)/2,y:(b.y+c.y)/2});
 }
 return rows;
}
return {compare,inspect};
});
