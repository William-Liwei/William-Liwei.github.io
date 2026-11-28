/* Current sector profile and read-only view of actual settled employment. */
(function(root,factory){
 const api=factory(typeof module==='object'?require('./economy.js'):root.Economy);
 if(typeof module==='object')module.exports=api;else root.SectorView=api;
})(globalThis,function(E){
'use strict';
function inspect(key,city,econ,ledger){
 const definition=E.SECTORS[key];if(!definition)return null;
 const current=econ?.sectors?.[key]??null;
 const lots=new Map((city.civic?.lots||[]).filter(q=>q.level>0&&E.sector(q)?.id===key).map(q=>[q.id,q]));
 const month=Number.isSafeInteger(ledger?.month)&&ledger.month>0?ledger.month:null;
 const productRows=(recipe,role)=>Object.entries(recipe).map(([id,weight])=>({id,weight,role,name:E.PRODUCTS[id].name}));
 const products=[...productRows(definition.inputs,'需求'),...productRows(definition.products,'生产')];
 const residential=definition.zone==='residential',view=[];
 let receipt=null,former=0;
 if(month){
  const map=residential?ledger.byHome:ledger.byWork;
  for(const [id,q] of Object.entries(map||{})){
   if(!residential&&q.sector!==key)continue;
   const lot=lots.get(id);
   if(lot)view.push({id,x:lot.x,y:lot.y,amount:residential?q.workers:q.jobs,employed:residential?q.employed:q.employees,
    open:residential?q.unemployed:q.vacancies,payroll:q.payroll,tax:residential?null:q.tax});
   else if(!residential)former++;
  }
  receipt=residential?(view.length?view.reduce((a,q)=>({jobs:a.jobs+q.amount,employees:a.employees+q.employed,payroll:a.payroll+q.payroll,vacancies:a.vacancies+q.open}),{jobs:0,employees:0,payroll:0,vacancies:0}):null):ledger.bySector?.[key]??null;
 }
 return {definition,current,products,month,receipt,former,residential,total:view.length,
  rows:view.sort((a,b)=>b.open-a.open||b.amount-a.amount||(a.id<b.id?-1:1)).slice(0,8)};
}
function policyQuote(key,finance,economy,{stance,tax}){
 const current=E.policyFacts({...finance,economy},key);
 const draft=structuredClone(economy);
 if(tax!==null&&(!Number.isInteger(tax)||tax<0||tax>20)||!current||!E.setPolicy(draft,key,{stance,tax}))return null;
 const next=E.policyFacts({...finance,economy:draft},key);
 return {current,next};
}
return {inspect,policyQuote};
});
