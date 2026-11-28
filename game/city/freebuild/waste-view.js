/* Inspect booked waste collection without projecting or changing it. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object')module.exports=api;else root.WasteView=api;
})(globalThis,function(){
'use strict';
const ADVICE={
 noAccess:'优先恢复地块的可用地面出入口；加清运预算不会使道路接通。',
 noRoute:'检查环卫站与该地块之间两程都可通行，尤其是单行、禁转或断路。',
 noFunding:'清运经费为零。检查环卫预算，但不要把缺路问题混成缺预算。',
 noSite:'没有可工作的环卫站。先布置可接入地面道路的站点。',
 full:'可达站点的吞吐已经用完。考虑增加运力或缩短清运路程。',
 catchup:'仍有积压。已有清运正在处理旧垃圾；核对未来可用的清运能力。',
 collected:'这期无剩余积压，保持接入和运力。'
};
const p=v=>Number.isFinite(v)&&v>=0?v:0;
const clean=k=>Object.hasOwn(ADVICE,k)?k:'unknown';
function inspect(report,current=[],filter='all'){
 const month=Number.isSafeInteger(report?.month)&&report.month>0?report.month:null;
 if(!month)return {month:null,rows:[],reasons:[],total:0};
 const present=new Set(current.map(q=>q.id)),reasons=new Map(),rows=[];
 for(const [id,q] of Object.entries(report.waste?.byLot||{})){
  if(!Number.isFinite(q.x)||!Number.isFinite(q.y))continue;
  const opening=p(q.opening),generated=p(q.generated),collected=p(q.collected),backlog=p(q.backlog),escaped=p(q.escaped),pressure=backlog+escaped;
  if(pressure<=0)continue;
  const reason=clean(q.reason),group=reasons.get(reason)||{reason,count:0,backlog:0,escaped:0};
  group.count++;group.backlog+=backlog;group.escaped+=escaped;reasons.set(reason,group);
  if(filter!=='all'&&filter!==reason)continue;
  rows.push({id,x:q.x,y:q.y,present:present.has(id),opening,generated,collected,backlog,escaped,pressure,reason,
   service:typeof q.service==='string'&&q.service?q.service:null,route:q.service&&Number.isFinite(q.route)?q.route:null,pollution:p(q.pollution),
   balanced:Math.abs(opening+generated-collected-backlog-escaped)<.0011});
 }
 rows.sort((a,b)=>b.pressure-a.pressure||(a.id<b.id?-1:1));
 return {month,rows:rows.slice(0,120),reasons:[...reasons.values()].sort((a,b)=>b.backlog+b.escaped-a.backlog-a.escaped),total:rows.length};
}
return {inspect,ADVICE};
});
