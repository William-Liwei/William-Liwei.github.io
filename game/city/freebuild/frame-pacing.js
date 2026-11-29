/* Rendering-only governor: it is intentionally not a source of simulation time. */
(function(root,make){const api=make();if(typeof module==='object')module.exports=api;else root.FramePacing=api;})(globalThis,()=>{
'use strict';
const tiers=Object.freeze([
 Object.freeze({id:'reduced',name:'轻载',dpr:1,fps:24,actors:84}),
 Object.freeze({id:'balanced',name:'均衡',dpr:1.5,fps:36,actors:188}),
 Object.freeze({id:'clear',name:'清晰',dpr:2,fps:45,actors:330})
]);
function create(at=0){return {level:1,origin:at,at,good:0,slow:0,frames:[],callback:[],due:null,period:0,last:'initial'};}
const quality=s=>tiers[s.level];
function enter(s,at){s.good=s.slow=0;s.due=null;s.period=0;s.origin=at;}
function transition(s,by,at){
 s.level+=by;s.last=by<0?'load':'recovery';s.frames=[];s.callback=[];enter(s,at);return true;
}
function observe(s,{at,work,gap}={}){
 if(![at,work,gap].every(Number.isFinite)||work<0||gap<=0||(gap>=110&&work<=19)||at<s.at)return false;
 s.at=at;s.frames.push(work);s.callback.push(gap);
 if(s.frames.length>24){s.frames.shift();s.callback.shift();}
 const slow=work>19||gap>36,good=work<13.5&&gap<=34;
 s.slow=slow?s.slow+1:Math.max(0,s.slow-1);
 s.good=good?s.good+1:slow?0:Math.max(0,s.good-1);
 if(s.level>0&&s.slow>=8&&at-s.origin>=750)return transition(s,-1,at);
 if(s.level<tiers.length-1&&s.good>=38&&at-s.origin>=3600)return transition(s,1,at);
 return false;
}
function due(s,at,fps,force=false){
 // Carry over the fractional period instead of rounding every interval to
 // the next display refresh. A long gap never generates replay frames.
 if(!Number.isFinite(at)||!Number.isFinite(fps)||fps<=0)return !!force;
 const period=1000/fps;
 if(s.due===null||s.period!==period){s.period=period;s.due=at+period;return true;}
 if(at+.55<s.due)return !!force;
 s.due+=Math.max(1,1+Math.floor((at-s.due)/period))*period;return true;
}
function stats(s){
 const quantile=(values,p)=>values.length?[...values].sort((a,b)=>a-b)[Math.floor((values.length-1)*p)]:null;
 return {...quality(s),samples:s.frames.length,work:quantile(s.frames,.75),callback:quantile(s.callback,.75),reason:s.last};
}
return {tiers,create,quality,observe,enter,due,stats};
});
