/* Detached alternatives compare against one confirmed-city baseline. */
(function(root,make){const x=make();if(typeof module==='object')module.exports=x;else root.BlueprintAlternatives=x;})(globalThis,()=>{
'use strict';
const name=key=>key==='B'?'方案 B':'方案 A';
const other=key=>key==='B'?'A':'B';
const array=x=>Array.isArray(x)?x:[];
const finite=v=>Number.isFinite(v)?v:0;
function newPlan(base,scene){
 return {world:base,items:[],redos:[],ghosts:[],scene};
}
function fork(active,base,scene,copy=false){
 if(!copy)return newPlan(base,scene);
 // Earlier plan snapshots are immutable as in normal batch undo/redo.
 // Branches own their stacks and independently owned current snapshot.
 return {world:structuredClone(active.world),items:active.items.slice(),redos:active.redos.slice(),ghosts:[],scene:active.scene,located:active.located};
}
function work(plan,drawing){
 return {items:array(plan?.items).length,redo:array(plan?.redos).length,points:array(drawing?.draft).length};
}
function hasWork(plan,drawing){
 const a=work(plan,drawing);
 return a.items+a.redo+a.points>0;
}
function summary(base,plan){
 const w=plan?.world||base,old=array(base?.civic?.lots),ids=new Set(array(w?.civic?.lots).map(l=>l.id));
 let built=0,vacant=0;
 for(const lot of old)if(!ids.has(lot.id)){if(lot.level>0||lot.occupants>0)built++;else vacant++;}
 const roads=city=>array(city?.network?.edges).reduce((n,e)=>n+finite(e.len),0);
 return {items:array(plan?.items).length,spent:finite(base?.network?.cash)-finite(w?.network?.cash),
  balance:finite(w?.network?.cash),built,vacant,roadDelta:Math.round(roads(w)-roads(base))};
}
return {name,other,newPlan,fork,work,hasWork,summary};
});
