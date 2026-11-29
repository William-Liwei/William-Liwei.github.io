/* Read-only comparison of retained, actually closed months. Missing is not zero. */
(function(root,make){const api=make();if(typeof module==='object')module.exports=api;else root.MonthReview=api;})(globalThis,()=>{
'use strict';
const definitions={
 labor:{title:'就业与工资',rows:[['employed','实际就业','people'],['unreachable','岗位不可达','people'],['vacancies','岗位空缺','people'],['payroll','居民实发工资','money']]},
 market:{title:'市场与货运',rows:[['shortage','市场未满足需求','units'],['arrivals','当月入库进口','units'],['inFlight','月末在途货物','units']]},
 budget:{title:'财政',rows:[['cash','月末市库','money'],['operatingNet','经营净额','money'],['payrollTax','工资税','money'],['businessTax','企业经营税','money'],['reserve','财政准备金','money']]},
 services:{title:'服务覆盖',rows:[['serviceCoverage.fire','消防覆盖','rate'],['serviceCoverage.clinic','诊所覆盖','rate'],['serviceCoverage.school','学位覆盖','rate'],['serviceCoverage.waste','垃圾清运覆盖','rate']]}
};
const validMonth=n=>Number.isSafeInteger(n)&&n>0&&n<=1e9;
const n=x=>Number.isFinite(x)&&Math.abs(x)<=1e12?x:null;
const known=(root,path)=>path.split('.').reduce((v,k)=>v&&Object.hasOwn(v,k)?v[k]:null,root);
function list(report,live){
 const rows=new Map();
 if(!validMonth(live)||!validMonth(report?.last?.month)||report.last.month>live||!Array.isArray(report?.history))return [];
 for(const x of report.history.slice(-24))if(validMonth(x?.month)&&x.month<=report.last.month)rows.set(x.month,x);
 return [...rows.values()].sort((a,b)=>b.month-a.month);
}
function pair(report,live,to,from){
 const saved=list(report,live),target=saved.find(x=>x.month===to)||saved[0]||null;
 if(!target)return {target:null,base:null,groups:[],comparison:false,flags:null};
 const base=saved.find(x=>x.month===from&&x.month<target.month)||saved.find(x=>x.month<target.month)||null;
 const groups=Object.entries(definitions).map(([id,g])=>({id,title:g.title,rows:g.rows.map(([key,label,unit])=>{
  const before=base?n(known(base,key)):null,after=n(known(target,key));
  return {key,label,unit,before,after,delta:before!==null&&after!==null?Math.round((after-before)*1e8)/1e8:null};
 })}));
 const flags=Array.isArray(target.flags)?[...new Set(target.flags)]:null,prior=Array.isArray(base?.flags)?new Set(base.flags):null;
 const changes=flags&&prior?{new:flags.filter(x=>!prior.has(x)),gone:[...prior].filter(k=>!flags.includes(k)),continuing:flags.filter(x=>prior.has(x))}:null;
 return {target:target.month,base:base?.month??null,gap:base?target.month-base.month:null,latest:target.month===report.last.month,groups,comparison:!!base,flags,changes};
}
const exact=(sourceMonth,target)=>validMonth(target)&&sourceMonth===target;
function laborSite(report,lots,target){
 if(!exact(report?.month,target)||!Array.isArray(lots))return null;
 const homes=new Map(lots.filter(l=>l?.level>0&&l.type==='residential'&&Number.isFinite(l.x)&&Number.isFinite(l.y)).map(l=>[l.id,l]));
 return Object.entries(report.byHome||{}).filter(([id,v])=>homes.has(id)&&n(v?.waitingReasons?.unreachable)>0)
  .map(([id,v])=>({id,people:v.waitingReasons.unreachable}))
  .sort((a,b)=>b.people-a.people||a.id.localeCompare(b.id))[0]||null;
}
return {list,pair,exact,laborSite};
});
