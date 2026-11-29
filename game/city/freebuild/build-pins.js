/* Browser-local tool templates; never contains placement, city or finance state. */
(function(root,make){const x=make();if(typeof module==='object')module.exports=x;else root.BuildPins=x;})(globalThis,()=>{
'use strict';
const key='city.blueprint.build-pins.1',limit=6;
const safeName=s=>typeof s==='string'?s.replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,32):'';
const record=v=>v&&typeof v==='object'&&!Array.isArray(v);
function api(specs){
 function capture(tool,opts){
  if(typeof tool!=='string'||!Object.hasOwn(specs,tool)||!record(opts))return null;
  const clean={};
  for(const [name,rule] of Object.entries(specs[tool])){
   const v=opts[name];
   if(rule==='bool'&&typeof v==='boolean')clean[name]=v;
   else if(Array.isArray(rule)&&(typeof v==='string'||typeof v==='number')&&rule.includes(String(v)))clean[name]=String(v);
   else if(record(rule)&&typeof v==='number'&&Number.isFinite(v)&&v>=rule.min&&v<=rule.max)clean[name]=v===0?0:v;
   else return null;
  }
  return {tool,options:clean};
 }
 const signature=p=>JSON.stringify([p.tool,p.options]);
 function normalize(raw){
  const input=Array.isArray(raw)?raw:[],ids=new Set(),keys=new Set(),pins=[];
  for(const entry of input.slice(0,48)){
   if(pins.length>=limit)break;
   const p=record(entry)&&capture(entry.tool,entry.options),id=entry?.id;
   if(!p||typeof id!=='string'||!/^bp[1-9][0-9]{0,7}$/.test(id)||ids.has(id)||keys.has(signature(p)))continue;
   ids.add(id);keys.add(signature(p));pins.push({id,...p,name:safeName(entry.name)});
  }
  return pins;
 }
 function read(storage){
  const data=storage.getItem(key);if(data===null)return [];
  const raw=JSON.parse(data);if(!Array.isArray(raw))throw TypeError('Build shortcuts must be a list');
  return normalize(raw);
 }
 function mutate(list,op){
  const pins=normalize(list),err=(reason,id)=>({ok:false,reason,id}),i=pins.findIndex(p=>p.id===op?.id);
  if(op?.action==='add'){
   const p=capture(op.tool,op.options);if(!p)return err('unsupported');
   const duplicate=pins.find(v=>signature(v)===signature(p));if(duplicate)return err('duplicate',duplicate.id);
   if(pins.length>=limit)return err('full');
   let n=1;while(pins.some(p=>p.id==='bp'+n))n++;
   const id='bp'+n;pins.push({id,...p,name:safeName(op.name)});return {ok:true,pins,id};
  }
  if(i<0)return err('missing');
  const id=pins[i].id;
  if(op.expect&&(op.expect.template!==signature(pins[i])||op.expect.name!==pins[i].name))return err('changed',id);
  if(op.action==='remove')pins.splice(i,1);
  else if(op.action==='rename')pins[i]={...pins[i],name:safeName(op.name)};
  else if(op.action==='move'){
   if(op.direction!==1&&op.direction!==-1)return err('unsupported');
   const at=i+op.direction;if(at<0||at>=pins.length)return err('boundary');
   [pins[i],pins[at]]=[pins[at],pins[i]];
  }else return err('unsupported');
  return {ok:true,pins,id};
 }
 function write(storage,op){
  const out=mutate(read(storage),op);
  if(out.ok)storage.setItem(key,JSON.stringify(out.pins));
  return out;
 }
 return {capture,normalize,read,write,mutate,signature};
}
return {key,limit,api,safeName};
});
