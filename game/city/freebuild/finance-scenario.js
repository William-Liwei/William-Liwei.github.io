/* Read-only comparison for fictional game financing. Projects on detached copies. */
(function(root,factory){
 const api=factory(typeof module==='object'?require('./municipal-finance.js'):root.MunicipalFinance);
 if(typeof module==='object')module.exports=api;else root.FinanceScenario=api;
})(globalThis,function(V){
'use strict';
function schedule(state,loan,quote){
 const draft={...state,loans:state.loans.filter(l=>l.id===loan.id),last:null,history:[]};
 const steps=[];
 for(let i=0;i<quote.term&&draft.loans.length;i++){
  const r=V.advance(draft,null,{month:quote.firstDue+i,cash:100000000,operatingNet:0});
  steps.push({month:r.month,principal:r.principal,interest:r.interest,paid:r.paid,remaining:r.debt});
 }
 if(draft.loans.length||steps.reduce((n,r)=>n+r.principal,0)!==quote.amount)return null;
 const totalInterest=steps.reduce((n,r)=>n+r.interest,0);
 return {steps,totalInterest,cost:totalInterest+quote.fee,totalPaid:quote.amount+totalInterest+quote.fee};
}
function compare(state,amount,input){
 const month=input.month+1;
 const current=V.forecast(state,null,{...input,month});
 const options=Object.entries(V.PRODUCTS).map(([id,product])=>{
  const quote=V.quoteLoan(state,id,amount,input);
  if(!quote.ok)return {id,name:product.name,ok:false,reason:quote.reason};
  const draft=structuredClone(state);
  const applied=V.applyLoan(draft,quote,input);
  if(!applied.ok)return {id,name:product.name,ok:false,reason:applied.reason};
  const cash=input.cash+applied.cashDelta;
  const next=V.forecast(draft,null,{...input,cash,month});
  const newLine=next.loans.find(l=>l.id===applied.loan.id);
  const plan=schedule(draft,applied.loan,quote);
  if(!newLine||!plan)return {id,name:product.name,ok:false,reason:'暂时无法核对这笔借款的月供'};
  return {id,name:product.name,ok:true,quote,next,first:newLine,cash,plan};
 });
 return {amount,month,current,options};
}
return {compare};
});
