/* Translate current prerequisites and last month's results without conflating the two. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object')module.exports=api;else root.IndustryView=api;
})(globalThis,function(){
'use strict';
const ACTIONS={
 noRoad:'把设施接到可用的地面道路；检查是否贴路，以及是否误接到高架。',
 utility:'开启水网与电网图层，确认设施所在位置得到实际供应。',
 port:'渔业采集须从设施沿可往返道路到达正在运营的港口。',
 noStaff:'查看就业：需要有闲置劳动力，且居住区与设施之间能够往返。',
 stock:'当地储量已经用尽；可另选仍有资源的区域，不必再增加本区采集设施。',
 reserve:'先开启自然资源图层检查这块地是否适合所选产业。',
 raw:'查看同区采集和仓储，确认有原料，并有双向可达道路。',
 full:'先打通下游客户或货运出口，腾出缓冲空间；仓库只能暂缓。',
 shipments:'检查可往返的货站、客户或对外公路接点；储有货物不代表已经入市。'
};
function conditions(current){
 if(!current)return [];
 return [['noRoad',current.connected===false],['utility',current.utilityReady===false],['port',current.portReady===false]].filter(x=>x[1]).map(x=>x[0]);
}
function inspect(module,live,history,month,capacity){
 const now=conditions(live),valid=Number.isSafeInteger(month)&&month>0&&history?.id===module.id;
 const last=valid?history.reason:null,reason=now[0]||(last&&Object.hasOwn(ACTIONS,last)?last:null);
 const stock=Object.values(module.buffer||{}).reduce((a,v)=>a+(Number.isFinite(v)&&v>0?v:0),0);
 return {reason,now,last,historyMonth:valid?month:null,stock,capacity:Number.isFinite(capacity)&&capacity>0?capacity:null,
  action:reason?ACTIONS[reason]:null,blocked:!!reason};
}
return {ACTIONS,inspect};
});
