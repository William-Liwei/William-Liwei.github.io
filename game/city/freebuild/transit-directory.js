(function(root,factory){const api=typeof module==='object'?factory(require('./transit')):factory(root.Transit);if(typeof module==='object')module.exports=api;else root.TransitDirectory=api;})(globalThis,function(T){
'use strict';
const xy=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
const distance=points=>points.slice(1).reduce((n,p,i)=>n+Math.hypot(p.x-points[i].x,p.y-points[i].y,(p.z||0)-(points[i].z||0)),0);
const labels={bus:'道路公交',...Object.fromEntries(Object.entries(T.MODES).map(([k,v])=>[k,v.name]))};
function compose(network,transport,metrics,operating={}){
 const nodes=new Map((network.nodes||[]).map(p=>[p.id,p])),edges=new Map((network.edges||[]).map(e=>[e.id,e]));
 const gates=new Map((metrics?.gates||[]).map(p=>[p.id,p]));
 const local=new Map((transport.stations||[]).map(p=>[p.id,p]));
 const stop=(id,p,name)=>({id,name,point:xy(p)&&!p.external?{x:p.x,y:p.y}:null,external:Boolean(p?.external),missing:!p});
 const out=[];
 for(const b of network.buses||[]){
  const status=b.broken||operating[b.id]?.valid===false?'paused':'active';
  const path=(b.path||[]).flatMap(h=>{const p=edges.get(h.edge)?.pts||[];return h.reverse?[...p].reverse():p;});
  const stops=b.stops.map(id=>stop(id,nodes.get(id),'道路站点 '+id));
  out.push({id:b.id,mode:'bus',name:labels.bus,status,stops,path:status==='active'?path:[],
   length:status==='active'&&path.length>=2?distance(path):null,reason:operating[b.id]?.reason||(b.broken?'道路环线无法闭合':''),
   operations:Boolean(operating[b.id]),role:'市内客运'});
 }
 for(const v of transport.lines||[]){
  const evidence=metrics?.lines?.[v.id],paused=!evidence?.valid||operating[v.id]?.valid===false;
  const path=evidence?.valid?(evidence.path||[]):[],mode=v.mode;
  const stops=v.stops.map(id=>{
   const p=local.get(id)||gates.get(id);
   const name=p?.name||(p?((T.FACILITIES[p.type]?.name||'站点')+' '+id):('无有效站点 '+id));
   return stop(id,p,name);
  });
  out.push({id:v.id,mode,name:labels[mode]||'运输',status:paused?'paused':'active',stops,path,
   length:path.length>=2?distance(path):null,reason:operating[v.id]?.reason||evidence?.reason||'',operations:Boolean(operating[v.id]),
   role:T.MODES[mode]?.freightOnly?'货运专用':mode==='rail'&&evidence?.passengerEnabled===false?'货运铁路':stops.some(s=>s.external)?'含对外连接':'市内客运'});
 }
 return out.sort((a,b)=>a.mode.localeCompare(b.mode)||a.id.localeCompare(b.id,'en',{numeric:true}));
}
function filter(rows,{mode='all',status='all',query=''}={}){
 const tokens=String(query).toLowerCase().trim().slice(0,100).split(/\s+/).filter(Boolean);
 return rows.filter(r=>(mode==='all'||mode===r.mode)&&(status==='all'||status===r.status)
  &&tokens.every(v=>[r.id,r.name,r.role,...r.stops.map(s=>s.name)].join(' ').toLowerCase().includes(v)));
}
return {compose,filter,labels};
});
