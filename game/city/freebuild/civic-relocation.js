/* Single-site transfer with the same identities and service coverage model. */
(function(root,make){const x=make();if(typeof module==='object')module.exports=x;else root.CivicRelocation=x;})(globalThis,()=>{
'use strict';
const types=new Set(['park','library','plaza','fire','police','clinic','logistics']);
const supports=type=>types.has(type);
const at=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
function price(base,from,to){
 if(!Number.isFinite(base)||base<=0||!at(from)||!at(to))return null;
 const distance=Math.hypot(to.x-from.x,to.y-from.y);
 if(distance<2||!Number.isFinite(distance))return null;
 const handling=Math.ceil(base*.35),travel=Math.min(Math.floor(base*.3),Math.ceil(distance*2));
 return {distance,handling,travel,cost:handling+travel,rebuild:base};
}
function move(state,id,to){
 if(!at(to)||!Array.isArray(state?.services))return null;
 const sources=state.services.filter(s=>s.id===id);
 if(sources.length!==1||!supports(sources[0].type))return null;
 const source=sources[0],d=Math.hypot(source.x-to.x,source.y-to.y);
 if(!Number.isFinite(d)||d<2)return null;
 return {...state,services:state.services.map(s=>s===source?{...s,x:to.x,y:to.y}:s)};
}
function compare(lots,type,before,after){
 let gains=0,losses=0,from=0,to=0,total=0;const plus=[],minus=[];
 for(const lot of lots){
  if(!at(lot)||!(lot.level>0))continue;
  const a=before?.lots?.[lot.id]?.[type],b=after?.lots?.[lot.id]?.[type];
  if(!Number.isFinite(a)||!Number.isFinite(b))continue;
  total++;from+=Number(a>=.35);to+=Number(b>=.35);
  const p={x:lot.x,y:lot.y};
  if(a<.35&&b>=.35){gains++;if(plus.length<48)plus.push(p);}
  if(a>=.35&&b<.35){losses++;if(minus.length<48)minus.push(p);}
 }
 return {total,from,to,gains,losses,plus,minus};
}
return {supports,price,move,compare};
});
