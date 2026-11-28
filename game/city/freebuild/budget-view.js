/* Read-only city treasury explanation, using the active forecast and last settled ledger. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object')module.exports=api;else root.BudgetView=api;
})(globalThis,function(){
'use strict';
const finite=Number.isFinite, value=v=>finite(v)?v:0;
const sum=rows=>rows.reduce((n,r)=>n+r.amount,0);
const row=(id,label,v)=>({id,label,amount:value(v)});
function forecast(f,t,grant,cash,month){
 const d=f?.finance;
 if(!d||![f.baseNet,f.operatingNet,f.net,d.paid,d.due,d.principal,d.interest,cash,month].every(finite))return null;
 const ops=[
  row('tax','市政税收',t?.income),
  row('facilities','公共服务设施（已剔除旧环卫成本）',-value(t?.expense)+value(f.works?.baseWaste)),
  row('waste','当前环卫预算',-f.works?.wasteSpend),
  row('grant','基础发展补助',grant),row('roads','道路养护',-f.road),row('bus','公交基础预算',-f.bus),
  row('utilities','水电线与稳供',-f.infra),row('parking','停车设施',-f.parking),row('walking','慢行设施',-f.walking),
  row('school','学校运营',-f.school),row('justice','司法与市政运营',-f.justice),row('care','消防、医疗、社区运营',-f.care),
  row('social','照护、安置与科研',-f.social),row('transit','铁路港航净额',f.transit),
  row('district','特别区净额',f.district),row('regional','对外交通净额',f.regionalNet),
  row('supply','供货与产出税差',f.chains),row('work','就业财政净调整',f.laborTax?.adjustment)
 ];
 const balance=value(f.balance?.adjustment),risk=value(f.balance?.incidentCost);
 const operating=[...ops,row('aid','经营规则净调整（含扶持与压力）',balance),row('forecast-risk','已计入的预计应急支出',-risk)];
 const expenseRank=ops.filter(r=>r.amount<0).sort((a,b)=>a.amount-b.amount).slice(0,3);
 const owed=Math.max(0,d.due-d.paid);
 return {month:month+1,cash,operating,baseNet:f.baseNet,operatingNet:f.operatingNet,net:f.net,remaining:cash+f.net,
  debt:{due:d.due,paid:d.paid,principal:d.principal,interest:d.interest,owed,reserve:value(d.reserve)},
  expenseRank,runway:f.net<0?Math.floor(Math.max(0,cash)/(-f.net)):null,
  reconciled:Math.abs(sum(ops)-f.baseNet)<.01&&Math.abs(sum(operating)-f.operatingNet)<.01&&Math.abs(f.operatingNet-d.paid-f.net)<.01};
}
const actualItems=[
 ['opening','期初市库'],['openingNet','基础经营净额'],['balanceAdjustment','经营规则净调整'],
 ['incidentCost','当月应急与转介成本'],['operatingNet','结算经营净额'],['principal','债务本金实付'],['interest','债务利息实付'],
 ['creditDelta','偿债现金变动'],['contractGrants','合约拨款'],['otherDelta','其他现金调整'],
 ['expectedDelta','分项合计变动'],['actualDelta','实测市库变动'],['closing','期末市库']
];
function actual(r){
 const t=r?.treasury;
 if(!Number.isSafeInteger(r?.month)||r.month<1||!t||!finite(t.opening)||!finite(t.closing))return null;
 const checksStatus=r.checks?.cash?.status;
 return {month:r.month,rows:actualItems.map(([id,label])=>({id,label,amount:finite(t[id])?(['principal','interest','incidentCost'].includes(id)?-t[id]:t[id]):null})),
  status:['passed','failed','missing'].includes(checksStatus)?checksStatus:'missing'};
}
return {forecast,actual};
});
