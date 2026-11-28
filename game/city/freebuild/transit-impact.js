(function(root,factory){const api=typeof module==='object'?factory(()=>require('./transit')):factory(()=>root.Transit);if(typeof module==='object')module.exports=api;else root.TransitImpact=api;})(globalThis,function(getTransit){
'use strict';
function snapshot(world,options){
 const roads=new Map((world.network?.edges||[]).map(e=>[e.id,e]));
 const buses=(world.network?.buses||[]).map(b=>{
  const valid=!b.broken&&Array.isArray(b.path)&&b.path.length>0&&b.path.every(p=>roads.has(p.edge));
  return {id:b.id,mode:'bus',valid,length:valid?b.path.reduce((n,p)=>n+(roads.get(p.edge).len||0),0):null,reason:valid?'':'道路公交不能闭合；检查断路、方向与转向。'};
 });
 return [...buses,...getTransit().describeLines(world.transit,options)];
}
function compare(before,after,optionFor){
 const sound=(v)=>new Map(snapshot(v,optionFor(v)).map(l=>[l.mode+':'+l.id,l]));
 const a=sound(before),b=sound(after),rows=[];
 for(const [key,former] of a){
  const latter=b.get(key);
  if(!latter)rows.push({...former,change:'removed'});
  else if(former.valid&&!latter.valid)rows.push({...latter,change:'paused'});
  else if(!former.valid&&latter.valid)rows.push({...latter,change:'restored'});
  else if(former.valid&&latter.valid&&Math.abs(latter.length-former.length)>=2)
   rows.push({...latter,change:'distance',delta:Math.round(latter.length-former.length)});
 }
 for(const [key,l] of b)if(!a.has(key)&&l.valid)rows.push({...l,change:'added'});
 const order={paused:0,removed:1,restored:2,distance:3,added:4};
 rows.sort((a,b)=>order[a.change]-order[b.change]||a.id.localeCompare(b.id));
 return rows;
}
function describe(row){
 const type=row.mode==='bus'?'道路公交':getTransit().MODES[row.mode]?.name||'运输线路',prefix=type+' '+row.id+'：';
 if(row.change==='paused')return prefix+'预计暂停'+(row.reason?' · '+row.reason:'');
 if(row.change==='restored')return prefix+'预计恢复连通';
 if(row.change==='removed')return prefix+'将移除线路';
 if(row.change==='added')return prefix+'新线路连通';
 return prefix+'路径'+(row.delta>0?'加长 ':'缩短 ')+Math.abs(row.delta)+' 米'+(row.mode==='bus'?'（完整环线）':'（单程）');
}
return {snapshot,compare,describe};
});
