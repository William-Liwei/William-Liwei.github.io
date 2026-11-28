(function(root,factory){
 const api=factory();
 if(typeof module==='object')module.exports=api;else root.FirstCity=api;
})(globalThis,function(){
 'use strict';
 const list=a=>Array.isArray(a)?a:[];
 function assess(world,metrics,forecast){
  const homes=[],jobs=[];
  for(const lot of list(world.civic?.lots)){
   const m=metrics?.lots?.[lot.id];
   if(m?.roadId==null)continue;
   if(lot.type==='residential')homes.push({lot,m});
   else if(['industrial','commercial','office'].includes(lot.type))jobs.push({lot,m});
  }
  const ready=homes.filter(q=>q.m.water>=.25&&q.m.power>=.25);
  const water=homes.filter(q=>q.m.water>=.25).length,power=homes.filter(q=>q.m.power>=.25).length;
  const ground=new Set(list(metrics?.graph?.edges).filter(e=>e.attachable&&[e.a,e.b].some(p=>Math.abs(p?.z||0)<2.5)).map(e=>e.roadId));
  const month=list(world.history).filter(h=>Number.isFinite(h.month)&&Number.isFinite(h.net)&&Number.isFinite(h.pop)).at(-1);
  const residents=homes.reduce((sum,q)=>sum+(q.lot.level>0?Math.max(0,Number(q.lot.occupants)||0):0),0);
  return {street:ground.size,homes:homes.length,jobs:jobs.length,ready:ready.length,water,power,residents,
   month:month?{month:month.month,net:month.net,pop:month.pop}:null,
   nextNet:Number.isFinite(forecast?.net)?forecast.net:null,
   steps:[ground.size>0,homes.length>0,jobs.length>0,ready.length>0,!!month]};
 }
 return {assess};
});
