/* Neighborhood-level diagnostics on the settled labor ledger. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object')module.exports=api;else root.LaborView=api;
})(globalThis,function(){
'use strict';
const GUIDE={
 noJobs:{description:'对照当前需求规划能提供岗位的工商业或办公地块；分区以后还需成长为实际岗位。'},
 qualification:{label:'查看通学覆盖',description:'先核对当地学校和实际入学；学历不会在新增校舍时立刻改变。'},
 unreachable:{label:'查看通勤选择',description:'优先检查从这些住区到岗位是否能双向通行，再考虑新增道路。'},
 experience:{label:'查看见习与晋升',description:'适当增加零经验岗位、见习或可提供指导的单位，待下次月结。'},
 capacity:{label:'查看通勤容量',description:'线路已通仍可能没有座位、班次或停车位；比较现有高峰承载。'},
 competition:{description:'能到达的合适岗位已招满；先看行业空缺，再增加对应岗位。'},
 searchLimit:{description:'搜索达本月上限不是“路不通”；查看更近岗位或用通勤面板比较。'}
};
const integer=v=>Number.isSafeInteger(v)&&v>=0?v:0;
function inspect(ledger,lots,filter='all',limit=8){
 const valid=Number.isSafeInteger(ledger?.month)&&ledger.month>0,positions=new Map((lots||[]).filter(v=>v.type==='residential'&&v.level>0).map(q=>[q.id,q]));
 const groups=Object.keys(GUIDE).map(key=>({key,count:0,homes:0})),rows=[];
 if(!valid)return {month:null,groups:[],rows:[],total:0,stale:0};
 let stale=0;
 for(const [key,v] of Object.entries(ledger.byHome||{})){
  const pop=integer(v.unemployed),lot=positions.get(key),counts=groups.map(({key})=>({key,count:integer(v.waitingReasons?.[key])})).filter(x=>x.count>0);
  if(!lot){stale+=pop;continue;}
  for(const reason of counts){const g=groups.find(g=>g.key===reason.key);g.count+=reason.count;g.homes++;}
  if(!pop)continue;
  const ranked=counts.sort((a,b)=>b.count-a.count),match=filter==='all'?ranked[0]:ranked.find(x=>x.key===filter);
  if(filter!=='all'&&!match)continue;
  rows.push({id:key,count:filter==='all'?pop:match.count,unemployed:pop,workers:integer(v.workers),dominant:match?.key??null,lot});
 }
 return {month:ledger.month,groups:groups.filter(q=>q.count>0).sort((a,b)=>b.count-a.count),total:rows.length,stale,
  rows:rows.sort((a,b)=>b.count-a.count||(a.id<b.id?-1:1)).slice(0,Math.max(0,Math.min(40,limit)))};
}
return {GUIDE,inspect};
});
