/* Compare current surveyed land offers, without modifying the title register. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object')module.exports=api;else root.LandOptions=api;
})(globalThis,function(){
'use strict';
function compare(tiles,cash,{kind='all',sort='value',reserve=0,within=false}={}){
 if(!Number.isSafeInteger(reserve)||reserve<0)reserve=0;
 const choices=tiles.filter(t=>t.selectable&&!t.owned).map(t=>{
  const remaining=cash-t.cost;
  return {...t,remaining,room:remaining-reserve,within:remaining>=reserve,
   value:t.buildableArea>0?t.cost/t.buildableArea:null};
 });
 const list=choices.filter(t=>(kind==='all'||t.kind===kind)&&(!within||t.within));
 const inexpensive=(a,b)=>a.cost-b.cost;
 const value=(a,b)=>(a.value??Infinity)===(b.value??Infinity)?0:(a.value??Infinity)-(b.value??Infinity);
 const order=sort==='area'?(a,b)=>b.buildableArea-a.buildableArea:sort==='cash'?inexpensive:value;
 return {reserve,total:choices.length,eligible:choices.filter(t=>t.within).length,rows:list.sort((a,b)=>order(a,b)||inexpensive(a,b)||a.id.localeCompare(b.id))};
}
return {compare};
});
