(function(root,factory){const api=typeof module==='object'?factory(require('./network.js'),require('./transit.js')):factory(root.Network,root.Transit);if(typeof module==='object')module.exports=api;else root.TransitService=api;})(globalThis,function(N,T){
'use strict';
const SPEC={
 bus:{name:'巴士',headway:45,fare:2,layover:4,slots:8,variants:{standard:{name:'标准巴士',seats:28,speed:1,maint:74},articulated:{name:'铰接巴士',seats:52,speed:.9,maint:118,garage:true},express:{name:'快速巴士',seats:35,speed:1.12,maint:103,garage:true},electric:{name:'纯电巴士',seats:39,speed:.98,maint:43,garage:true,charge:true}}},
 metro:{name:'地铁',headway:42,fare:4,layover:6,slots:9,variants:{short:{name:'短编组',seats:48,speed:1,maint:150},long:{name:'长编组',seats:108,speed:.96,maint:265},rapid:{name:'快速编组',seats:74,speed:1.2,maint:220}}},
 tram:{name:'有轨电车',headway:57,fare:3,layover:4,slots:7,variants:{street:{name:'街面电车',seats:29,speed:1,maint:92},light:{name:'长编组轻轨',seats:66,speed:1.08,maint:164},heritage:{name:'观光电车',seats:19,speed:.72,maint:55}}},
 rail:{name:'区域铁路',headway:80,fare:6,layover:8,slots:7,variants:{local:{name:'区域通勤列车',seats:55,speed:1,maint:174},regional:{name:'跨城快速列车',seats:96,speed:1.2,maint:284},double:{name:'双层通勤列车',seats:148,speed:.89,maint:320}}},
 ferry:{name:'客运轮渡',headway:72,fare:5,layover:7,slots:6,variants:{launch:{name:'近岸渡船',seats:32,speed:1,maint:99},catamaran:{name:'快速双体船',seats:52,speed:1.42,maint:172,garage:true},large:{name:'大型渡轮',seats:106,speed:.84,maint:240,garage:true}}}
};
const MODES=Object.freeze(Object.fromEntries(Object.entries(SPEC).map(([id,m])=>[id,Object.freeze({...m,variants:Object.freeze(Object.fromEntries(Object.entries(m.variants).map(([k,v])=>[k,Object.freeze(v)])))})])));
const TAXI_DEPOT=Object.freeze({name:'出租车场',cost:7200,monthly:195,cars:4,maxCars:8,fixed:75,perCar:30,w:12,h:9,access:48,color:'#ce9d28'});
const BUS_CHARGER=Object.freeze({cost:1800,monthly:72,bays:2,range:1050,turnaround:10});
const OPERATING_DAY=900,SPANS=Object.freeze({
 all:{name:'全时段',windows:[[0,900]]},day:{name:'日间',windows:[[0,630]]},peak:{name:'通勤双峰',windows:[[0,230],[410,630]]}
});
const spanModes=new Set(['metro','rail','tram']);
const DWELLS=Object.freeze([0,4,8]);
const dwellValue=v=>DWELLS.includes(v)?v:0;
const stopDwell=(line,i,seconds)=>i>0&&i<line.stops.length-1&&!line.externalStops?.includes(line.stops[i])?seconds:0;
const spanValue=v=>Object.hasOwn(SPANS,v)?v:'all';
function spanOpen(span,time){
 span=spanValue(span);if(span==='all')return true;
 const at=(time%OPERATING_DAY+OPERATING_DAY)%OPERATING_DAY;
 return SPANS[span].windows.some(([start,end])=>at>=start&&at<end);
}
function lastSpanDeparture(line,departure){
 if(line.span==='all'||!Number.isFinite(departure)||!spanOpen(line.span,departure))return null;
 const base=Math.floor(departure/OPERATING_DAY)*OPERATING_DAY,phase=departure-base;
 const bounds=SPANS[spanValue(line.span)].windows.find(([start,end])=>phase>=start&&phase<end);
 return bounds?departure+Math.max(0,Math.floor((base+bounds[1]-departure-1e-7)/line.headway))*line.headway:null;
}
function nextSpanDeparture(line,first){
 if(!Number.isFinite(first)||!Number.isFinite(line?.headway)||line.headway<1)return null;
 for(let i=0;i<160;i++){const time=first+i*line.headway;if(spanOpen(line.span,time))return time;}
 return null;
}
const LIMIT={lines:96,depots:24,walkQueue:420,stopQueue:100,taxiQueue:96,active:650,events:500};
const finite=Number.isFinite,xy=p=>p&&finite(p.x)&&finite(p.y);
const str=s=>typeof s==='string'&&s.length>0&&s.length<=96;
const bound=(v,d,a,b)=>finite(+v)?Math.max(a,Math.min(b,+v)):d;
const pathLength=p=>p.slice(1).reduce((sum,q,i)=>sum+Math.hypot(q.x-p[i].x,q.y-p[i].y),0);
const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const baseVehicle=m=>Object.keys(m.variants)[0];
const key=(...p)=>JSON.stringify(p);
const money=()=>({fareRevenue:0,taxiRevenue:0,distanceExpense:0,dispatchExpense:0,transferSavings:0,discountedBoardings:0,journeySavings:0,cappedBoardings:0});
const transferDiscount=(fare,rebate,previous,next)=>previous&&next&&previous!==next&&finite(fare)&&fare>0&&finite(rebate)?Math.min(fare,Math.max(0,rebate)):0;
// Citywide local-ticket maximum applied after any individual line transfer rebate.
const journeyLimit=v=>finite(v)&&v>=1&&v<=25?Math.round(v*10)/10:0;
const cents=v=>Math.round(v*100)/100;
function journeyCharge(fare,rebate,previous,next,limit,spent=0){
 const transfer=transferDiscount(fare,rebate,previous,next),net=cents(fare-transfer),cap=journeyLimit(limit);
 const charge=cap?cents(Math.min(net,Math.max(0,cents(cap-spent)))):net;
 return {charge,transfer,saved:cents(net-charge)};
}
const taxiSize=p=>Number.isInteger(p?.fleet)&&p.fleet>=1&&p.fleet<=TAXI_DEPOT.maxCars?p.fleet:TAXI_DEPOT.cars;
const taxiMonthly=amount=>TAXI_DEPOT.fixed+amount*TAXI_DEPOT.perCar;
const taxiNumber=id=>+(id?.split(':')[1]||0);
const tally=()=>({boarded:0,completed:0,abandoned:0,denied:0,departures:0,dwellCalls:0,dwellSeconds:0,dwellLate:0,taxiCompleted:0,taxiAbandoned:0});
const mayBoard=(r,stop)=>!r?.noBoard?.includes(stop);
function stopRules(raw){
 const table=Object.create(null);
 for(const [id,values] of Object.entries(raw||{}).slice(0,LIMIT.lines*4)){
  if(!/^(?:bus:B[0-9]+(?::(?:return|run[0-9]+))?|(?:metro|tram|rail|ferry):L[0-9]+:(?:out|back))$/.test(id)||!Array.isArray(values))continue;
  const stops=[...new Set(values.filter(s=>str(s)&&/^(bus|metro|tram|rail|ferry):[A-Za-z0-9-]+$/.test(s)).slice(0,12))];
  if(stops.length)table[id]=stops;
 }
 return table;
}
function chargerStates(raw){
 return Object.fromEntries(Object.entries(raw||{}).slice(0,LIMIT.depots).filter(([id,enabled])=>/^S[0-9]{1,8}$/.test(id)&&typeof enabled==='boolean'));
}
// A saved setting must have the same shape before and after recreation.
function storedSetting(r){
 const span=spanValue(r.span),dwell=dwellValue(r.dwell);
 return {vehicle:r.vehicle,headway:bound(r.headway,60,12,300),fare:bound(r.fare,4,0,25),transferRebate:bound(r.transferRebate,0,0,25),...(span==='all'?{}:{span}),...(dwell?{dwell}:{})};
}
function normalize(raw={}){
 const saved=raw&&typeof raw==='object'?raw:{},settings=Object.create(null),depots=[],ids=new Set();
 for(const [id,r] of Object.entries(saved.settings||{}).slice(0,LIMIT.lines))if(str(id)&&str(r?.vehicle))settings[id]=storedSetting(r);
 let next=1;
 for(const p of (Array.isArray(saved.taxiDepots)?saved.taxiDepots:[]).slice(0,LIMIT.depots))if(/^X[0-9]{1,8}$/.test(p?.id)&&xy(p)&&p.x>=0&&p.y>=0&&p.x<3000&&p.y<3000&&!ids.has(p.id)){
  ids.add(p.id);depots.push({id:p.id,x:p.x,y:p.y,z:0,...(taxiSize(p)===TAXI_DEPOT.cars?{}:{fleet:taxiSize(p)})});next=Math.max(next,+p.id.slice(1)+1);
 }
 return {settings,localFareLimit:journeyLimit(saved.localFareLimit),busChargers:chargerStates(saved.busChargers),boardingRules:stopRules(saved.boardingRules),taxiDepots:depots,next:Math.round(bound(saved.next,next,next,99999999)),time:bound(saved.time,0,0,1e12)};
}
function sanitize(raw={}){
 const base=normalize(raw),arr=(k,n)=>Array.isArray(raw?.[k])?raw[k].filter(q=>q&&typeof q==='object').slice(0,n):[];
 const id=v=>typeof v==='string'&&v.length<=240?v:null;
 const val=v=>typeof v==='number'&&finite(v)?v:null;
 const counters=(input,sample)=>Object.fromEntries(Object.keys(sample).map(k=>[k,bound(input?.[k],0,0,1e12)]));
 return {...base,seq:bound(raw?.seq,0,0,1e12),period:counters(raw?.period,money()),totals:counters(raw?.totals,tally()),
  nextDepart:Object.fromEntries(Object.entries(raw?.nextDepart||{}).slice(0,LIMIT.lines*4).filter(([k,v])=>str(k)&&finite(v))),
  seatPlans:Object.fromEntries(Object.entries(raw?.seatPlans||{}).slice(0,LIMIT.lines*4).filter(([k,v])=>str(k)&&v&&str(v.stop)&&finite(v.due)&&Number.isInteger(v.seats)&&v.seats>0&&v.seats<=100).map(([k,v])=>[k,{stop:v.stop,due:v.due,seats:v.seats}])),
  lineCounters:Object.fromEntries(Object.entries(raw?.lineCounters||{}).slice(0,LIMIT.lines).filter(([k])=>str(k)).map(([k,v])=>[k,counters(v,tally())])),
  riders:arr('riders',LIMIT.walkQueue).map(r=>({id:id(r.id),on:id(r.on),party:val(r.party),index:val(r.index),start:val(r.start),ready:val(r.ready),deadline:val(r.deadline),spent:val(r.spent),fareLimit:journeyLimit(r.fareLimit),chargedLeg:val(r.chargedLeg),wait:val(r.wait),lastWalk:val(r.lastWalk),legs:Array.isArray(r.legs)?r.legs.slice(0,4).map(l=>({line:id(l?.line),from:id(l?.from),to:id(l?.to),transfer:val(l?.transfer)})):[]})),
  vehicles:arr('vehicles',LIMIT.active).map(v=>({id:id(v.id),line:id(v.line),index:val(v.index),next:val(v.next),start:val(v.start),dwell:dwellValue(v.dwell),opened:val(v.opened),live:!!v.live,capacity:val(v.capacity),fare:val(v.fare),transferRebate:val(v.transferRebate),liveAt:val(v.liveAt),seenAt:val(v.seenAt),protectedStop:id(v.protectedStop),protectedSeats:val(v.protectedSeats),visits:Array.isArray(v.visits)?v.visits.slice(0,20).filter(finite):[],on:Array.isArray(v.on)?v.on.slice(0,200).map(id).filter(Boolean):[]})),
  taxiJobs:arr('taxiJobs',LIMIT.taxiQueue).map(j=>({id:id(j.id),party:val(j.party),from:id(j.from),to:id(j.to),start:val(j.start),deadline:val(j.deadline)})),
  cabs:arr('cabs',LIMIT.depots*TAXI_DEPOT.maxCars).map(c=>({id:id(c.id),stage:id(c.stage),job:id(c.job),meters:val(c.meters),start:val(c.start),due:val(c.due),wait:val(c.wait),fare:val(c.fare),trip:{ride:{from:id(c.trip?.ride?.from),to:id(c.trip?.ride?.to)}}}))};
}
function create(raw={},options={}){
 const {network={},transitState={},transitMetrics={},transitOptions={},commuteLines=[],loads={},isLand=()=>true,onFinish=()=>{}}=options;
 const net={nodes:[],edges:[],buses:[],...network};
 raw=sanitize(raw);
 const state=normalize(raw),edges=new Map(net.edges.map(e=>[e.id,e])),nodes=new Map(net.nodes.map(p=>[p.id,p]));
 let now=state.time;
 const cityStations=Array.isArray(transitState.stations)?transitState.stations:[];
 const busGraph=N.graph(net,'bus',loads),carGraph=N.graph(net,'car',loads);
 const roadTypes=e=>e.kind==='road'&&e.pts?.length>1&&e.pts.every(p=>Math.abs(p.z||0)<=4);
 const frontage=net.edges.filter(roadTypes),roadNodes=new Set(frontage.flatMap(e=>[e.a,e.b]));
 const along=(p,q)=>{const k=Math.max(1,Math.ceil(d(p,q)/4));for(let i=0;i<=k;i++)if(!isLand({x:p.x+(q.x-p.x)*i/k,y:p.y+(q.y-p.y)*i/k,z:0}))return false;return true;};
 function access(p,r=48){
  if(str(p))return roadNodes.has(p)?p:null;
  if(!xy(p)||!isLand(p))return null;
  const s=N.snap({nodes:[],edges:frontage},{...p,z:0},r,true),e=edges.get(s?.edge);
  if(!e||!along(p,s))return null;
  return (d(s,e.pts[0])<=d(s,e.pts.at(-1))?e.a:e.b);
 }
 const chargerSites=cityStations.filter(p=>p.type==='busDepot').map(p=>({id:p.id,x:p.x,y:p.y,node:access(p,55)}));
 const chargerById=new Map(chargerSites.map(x=>[x.id,x]));
 for(const id of Object.keys(state.busChargers))if(!chargerById.has(id))delete state.busChargers[id];
 const busDepots=chargerSites.filter(p=>p.node);
 const routeMeters=p=>p.reduce((sum,e)=>sum+(edges.get(e.edge)?.len??Infinity),0);
 const yardDepots=cityStations.filter(p=>p.type==='shipyard').filter(p=>access(p,56));
 const pool=new Map(),physical=new Map(),routes=new Map(),linesById=new Map(),nextDepart=new Map();
 const riders=new Map(),vehicles=new Map(),queuedAt=new Map(),taxiJobs=new Map(),cabs=new Map();
 const totals=tally(),cash=money(),lineCounters=new Map();
 for(const k in totals)totals[k]=Math.floor(bound(raw?.totals?.[k],0,0,1e12));
 for(const k in cash)cash[k]=bound(raw?.period?.[k],0,0,1e12);
 function lineCounter(id){if(!lineCounters.has(id)){const out=tally();for(const k in out)out[k]=Math.floor(bound(raw?.lineCounters?.[id]?.[k],0,0,1e12));lineCounters.set(id,out);}return lineCounters.get(id);}
 function wet(p){return p?.wet&&(!transitOptions.water||transitOptions.water(p.wet))?p.wet:null;}
 function wetYard(model,yard){
  if(!T||typeof transitOptions.water!=='function'||!wet(yard))return false;
  return model.points.some(p=>{
   if(p.external||!wet(p)||d(p,yard)>=290)return false;
   const a=wet(p),b=wet(yard);
   if(d(a,b)<6)for(let i=0;i<=6;i++){if(!transitOptions.water({x:a.x+(b.x-a.x)*i/6,y:a.y+(b.y-a.y)*i/6,z:0}))return false;if(i===6)return true;}
   return T.waterRoute(a,b,transitOptions)?.length>1;
  });
 }
 const explicitTransfers=new Map((options.transfers||[]).filter(t=>str(t?.from)&&str(t.to)&&finite(t.seconds)&&t.seconds>=0&&t.seconds<=180).map(t=>[key(t.from,t.to),t.seconds]));
 const busDefs=new Map();
 for(const l of commuteLines.slice(0,LIMIT.lines*3))if(l?.mode==='bus'&&str(l.busId)&&str(l.id)&&Array.isArray(l.stops)&&l.stops.length>1&&new Set(l.stops).size===l.stops.length&&l.stops.every(str)&&Array.isArray(l.ride)&&l.ride.length===l.stops.length-1&&l.ride.every(x=>finite(x)&&x>0)){
   if(!busDefs.has(l.busId))busDefs.set(l.busId,[]);
   busDefs.get(l.busId).push({...l});
 }
 // Keep paused physical services visible without allocating a vehicle or carrying passengers.
 // Only probe a bounded number of directed legs after the network has already rejected a loop.
 let inboundBusNodes;
 function busDiagnosis(b){
  const stops=Array.isArray(b.stops)?b.stops:[];
  const cityPoint=id=>{const p=nodes.get(id);return p&&xy(p)?{x:p.x,y:p.y}:null;};
  const marker=(id,number)=>({node:id,number,point:cityPoint(id)});
  if(!inboundBusNodes)inboundBusNodes=new Set(Object.values(busGraph).flatMap(arcs=>arcs.map(x=>x.to)));
  const isolated=stops.findIndex(id=>!busGraph[id]?.length||!inboundBusNodes.has(id));
  if(isolated>=0)return {code:'isolated_stop',from:marker(stops[isolated],isolated+1),
   reason:'第 '+(isolated+1)+' 站缺少可进出的公交道路；检查拆除、道路闭锁或单行方向。'};
  if(b.broken&&stops.length>1){
   const legs=Array.from({length:Math.min(11,stops.length-1)},(_,i)=>[i,i+1]);legs.push([stops.length-1,0]);
   for(const [from,to] of legs)if(!N.path(busGraph,stops[from],stops[to])?.length)
    return {code:'blocked_leg',from:marker(stops[from],from+1),to:marker(stops[to],to+1),
     reason:(to===0?'回程未接通：':'站间未接通：')+'第 '+(from+1)+' 站 → 第 '+(to+1)+' 站。检查单行方向、转向规则或断路。'};
  }
  return {code:b.broken?'broken_loop':'no_service_path',from:stops.length?marker(stops[0],1):null,
   reason:b.broken?'无法形成合法的闭环。检查连续转向、单行方向或断路。':'当前找不到可排班的站间路径。检查站点和道路后再开行。'};
 }
 for(const b of net.buses.slice(0,70)){
  if(!str(b?.id))continue;
  if(b.broken||!busDefs.has(b.id)){
   const issue=busDiagnosis(b);
   physical.set(b.id,{id:b.id,mode:'bus',valid:false,reason:issue.reason,issue,depots:[],definitions:[],legacy:false});
   continue;
  }
  const depots=[],range=[],meters=routeMeters(b.path||[]),head=b.stops[0];
  for(const depot of busDepots){
   if(!b.stops.some(s=>busGraph[s]?.length&&N.path(busGraph,depot.node,s)!==null&&N.path(busGraph,s,depot.node)!==null))continue;
   depots.push(depot.id);
   if(!(meters>0&&meters<=BUS_CHARGER.range))continue;
   // Include the actual turn into the first loop edge and out of the final one.
   const x=N.path(busGraph,depot.node,head,null,b.path[0].edge),y=N.path(busGraph,head,depot.node,b.path.at(-1).edge);
   const total=x&&y?meters+routeMeters(x)+routeMeters(y):Infinity;
   if(total<=BUS_CHARGER.range)range.push({id:depot.id,metres:Math.round(total)});
  }
  physical.set(b.id,{id:b.id,mode:'bus',valid:true,depots,range,metres:Math.round(meters),definitions:busDefs.get(b.id),legacy:!depots.length});
 }
 const chargingReach=new Map(chargerSites.map(q=>[q.id,[]]));
 for(const l of physical.values())for(const q of l.range||[])chargingReach.get(q.id).push({id:l.id,metres:q.metres});
 const railModels=[];
 for(const m of Object.values(transitMetrics?.lines||{}).slice(0,LIMIT.lines)){
  if(m?.passengerEnabled===false||!str(m?.id)||!Object.hasOwn(MODES,m.mode)||m.mode==='bus'||physical.has(m.id))continue;
  const supports=MODES[m.mode],points=m.points||[],segments=m.segments||[];
  const valid=!!m.valid&&points.length>=2&&new Set(points.map(p=>p.id)).size===points.length&&points.every(p=>str(p.id)&&xy(p))&&segments.length===points.length-1&&segments.every(s=>Array.isArray(s)&&s.length>=2&&s.every(xy)&&pathLength(s)>1);
  const deps=m.mode==='ferry'?(valid?yardDepots.filter(y=>wetYard(m,y)).map(y=>y.id):[]):[];
  const physicalLine={id:m.id,mode:m.mode,valid,reason:valid?'':m.reason||'线路设施或路径无效',depots:deps,definitions:[],model:m};
  if(valid&&(m.mode==='ferry'||m.depots>0)){
   const ride=segments.map(p=>pathLength(p)/Math.max(5,T.MODES[m.mode].speed/3.6)+supports.layover*.42),stops=points.map(p=>m.mode+':'+p.id);
   for(const reverse of [false,true]){
    const r={id:m.mode+':'+m.id+(reverse?':back':':out'),[m.mode+'Id']:m.id,mode:m.mode,stops:reverse?[...stops].reverse():stops,
      ride:reverse?[...ride].reverse():ride,externalStops:points.filter(p=>p.external).map(p=>m.mode+':'+p.id),segments:reverse?[...segments].reverse().map(s=>[...s].reverse()):segments};
    physicalLine.definitions.push(r);
   }
   if(m.mode!=='ferry')railModels.push(physicalLine);
  }else if(valid){physicalLine.valid=false;physicalLine.reason='缺少相连车辆段';}
  physical.set(m.id,physicalLine);
 }
 // Existing rail adjudication counts reachable depots but does not expose their IDs.
 // Group lines sharing physical segment(s) or stops to share that actual count, rather than duplicating fleet on every route.
 const signatures=new Map(),tree=new Map(railModels.map(p=>[p.id,p.id]));
 function leader(i){while(tree.get(i)!==i)i=tree.get(i);return i;}
 for(const p of railModels){
  const marks=p.model.points.map(x=>'s:'+x.id);
  for(const s of p.model.segments)for(let j=1;j<s.length;j++){
   const a=s[j-1],b=s[j],loc=q=>[q.x,q.y,q.z||0].map(v=>Math.round(v)).join(',');marks.push('e:'+[loc(a),loc(b)].sort().join('/'));
  }
  for(const s of marks){
   const k=p.mode+'/'+s,first=signatures.get(k);if(first)tree.set(leader(p.id),leader(first));else signatures.set(k,p.id);
  }
 }
 for(const p of railModels){
  const id=p.mode+':network:'+leader(p.id);
  p.depots=[id];pool.set(id,Math.max(pool.get(id)||0,Math.trunc(p.model.depots)*MODES[p.mode].slots));
 }
 for(const p of physical.values())for(const id of p.depots)if(!pool.has(id))pool.set(id,MODES[p.mode].slots);
 const canDwell=p=>spanModes.has(p.mode)&&p.definitions.some(r=>r.stops.some((_,i)=>stopDwell(r,i,1)));
 function remaining(v,r){
  const motion=r.motion||r.ride;
  return v.next+motion.slice(v.index).reduce((n,x,j)=>n+x+(j===0&&finite(v.opened)?0:stopDwell(r,v.index+j,v.dwell)),0);
 }
 function requested(p,setting=state.settings[p.id]){
  const m=MODES[p.mode];
  const vehicle=Object.hasOwn(m.variants,setting?.vehicle)?setting.vehicle:baseVehicle(m);
  return {vehicle,headway:Math.round(bound(setting?.headway,m.headway,12,300)),fare:Math.round(bound(setting?.fare,m.fare,0,25)*10)/10,transferRebate:Math.round(bound(setting?.transferRebate,0,0,25)*10)/10,span:spanModes.has(p.mode)?spanValue(setting?.span):'all',dwell:canDwell(p)?dwellValue(setting?.dwell):0};
 }
 const enabledChargers=p=>(p.range||[]).filter(x=>state.busChargers[x.id]===true);
 let charging=new Map();
 function rebuild(initial=false){
  const used=new Map(),previous=new Map(routes);charging=new Map();routes.clear();linesById.clear();
  // Reserve one unit per viable line before adding frequency, avoiding starvation by ID ordering.
  const pending=[];
  for(const p of physical.values()){
   const m=MODES[p.mode],cfg=requested(p),electric=!!m.variants[cfg.vehicle].charge,options=enabledChargers(p),ids=options.map(x=>x.id);
   const plug=id=>Math.min(BUS_CHARGER.bays-(charging.get(id)||0),pool.get(id)-(used.get(id)||0))>0;
   const restricted=(m.variants[cfg.vehicle].garage&&!p.depots.length)||(electric&&!ids.some(plug));
   const v=restricted?m.variants[baseVehicle(m)]:m.variants[cfg.vehicle];
   const normalized={...cfg,vehicle:restricted?baseVehicle(m):cfg.vehicle};
   const rideSeconds=p.definitions.reduce((l,r)=>l+r.ride.reduce((a,b)=>a+b,0),0)/v.speed;
   const dwellSeconds=p.definitions.reduce((sum,r)=>sum+r.stops.reduce((n,_,i)=>n+stopDwell(r,i,cfg.dwell),0),0);
   const cycle=Math.max(12,rideSeconds+dwellSeconds+p.definitions.length*m.layover+(v.charge?BUS_CHARGER.turnaround:0));
   const design={...normalized,requested:cfg,id:p.id,mode:p.mode,valid:p.valid,reason:p.reason||'',capacity:v.seats,monthly:0,fleet:0,cycle,headway:null,currentFare:normalized.fare,
      issue:p.issue||null,garage:!!p.depots.length,depots:p.depots.length,garageCapacity:p.depots.reduce((s,id)=>s+(pool.get(id)||0),0),vehicleName:v.name,canDwell:canDwell(p),designHeadway:normalized.headway,usesLiveRoad:p.mode==='bus',speedFactor:v.speed,
      ...(p.mode==='bus'?{chargingOptions:options,chargedAt:{},chargerFallback:electric&&restricted?(!p.range?.length?'no-return-range':!options.length?'not-enabled':'full'):null}: {})};
   const take=()=>{
    if(!p.depots.length)return (p.legacy||p.mode==='ferry')&&!design.fleet?(design.fleet++,true):false;
    const id=v.charge?ids.find(plug):p.depots.find(i=>(used.get(i)||0)<pool.get(i));if(!id)return false;
    used.set(id,(used.get(id)||0)+1);
    if(v.charge){charging.set(id,(charging.get(id)||0)+1);design.chargedAt[id]=(design.chargedAt[id]||0)+1;}
    design.fleet++;return true;
   };
   const target=Math.min(15,Math.ceil(cycle/normalized.headway));
   if(p.valid&&p.definitions.length){take();pending.push({p,m,v,design,cycle,take,target});}
   linesById.set(p.id,design);lineCounter(p.id);
  }
  // Repeated allocation keeps shared garage fleets finite and gives each operating route a chance to scale.
  for(let pass=1;pass<15;pass++)for(const x of pending)if(x.design.fleet===pass&&x.target>pass)x.take();
  for(const {p,m,v,design,cycle} of pending){
   if(!design.fleet){design.valid=false;design.reason='同一车辆段的车辆全部被其他线路占用';continue;}
   design.headway=Math.max(design.designHeadway,Math.ceil(cycle/design.fleet));design.monthly=design.fleet*v.maint;
   let offset=0;
   for(const def of p.definitions){
    const motion=def.ride.map(s=>s/v.speed),holds=motion.map((_,i)=>stopDwell(def,i,design.dwell));
    const r={...def,motion,holds,dwell:design.dwell,ride:motion.map((s,i)=>s+holds[i]),offset,physicalId:p.id,capacity:design.capacity,headway:design.headway,fare:design.currentFare,localFareLimit:state.localFareLimit,span:design.span,transferRebate:design.transferRebate,fleet:design.fleet,vehicle:design.vehicle};
    r.noBoard=(state.boardingRules[r.id]||[]).filter(s=>r.stops.indexOf(s)>=0&&r.stops.indexOf(s)<r.stops.length-1&&!r.externalStops?.includes(s));
    routes.set(r.id,r);
    if(!r.busId){
     const old=previous.get(r.id),persist=raw?.nextDepart?.[r.id];
     if(initial&&finite(persist)&&persist>=now&&persist<now+2000&&spanOpen(r.span,persist))nextDepart.set(r.id,persist);
     else if(!old||old.headway!==r.headway||old.span!==r.span||old.dwell!==r.dwell){
      // Old trips keep their original open-door commitment. When dwell changes,
      // let all existing trips on this physical line clear before retiming.
      const safe=old&&old.dwell!==r.dwell?[...vehicles.values()].reduce((n,w)=>{
       const prior=previous.get(w.line);return prior?.physicalId===p.id?Math.max(n,remaining(w,prior)):n;
      },now):now;
      const start=r.span==='all'?safe+offset:offset+Math.max(0,Math.ceil((safe-offset-1e-7)/r.headway))*r.headway;
      nextDepart.set(r.id,nextSpanDeparture(r,start));
     }
    }
    offset+=r.ride.reduce((a,b)=>a+b,0)+m.layover;
   }
  }
  for(const id of nextDepart.keys())if(!routes.has(id))nextDepart.delete(id);
 }
 rebuild(true);
 const seatPlans=new Map();
 const reserveLimit=capacity=>Math.floor(capacity/2);
 function seatTarget(route,stop){
  const i=route?.stops.indexOf(stop)??-1;
  return route&&!route.busId&&i>0&&i<route.stops.length-1&&!route.externalStops?.includes(stop)&&mayBoard(route,stop)?i:-1;
 }
 function planFits(route,plan){
  return !!plan&&plan.due===nextDepart.get(route?.id)&&seatTarget(route,plan.stop)>=0&&
   Number.isInteger(plan.seats)&&plan.seats>0&&plan.seats<=reserveLimit(route.capacity);
 }
 for(const [id,plan] of Object.entries(raw.seatPlans))if(planFits(routes.get(id),plan))seatPlans.set(id,plan);
 function seatQuote(id,stop,seats){
  const route=routes.get(id),due=nextDepart.get(id),index=seatTarget(route,stop);
  if(!route||route.busId||!finite(due)||index<0)return {ok:false,why:'unsupported'};
  const waitingAt=point=>[...(queuedAt.get(key(id,point))||[])].reduce((n,k)=>{
   const r=riders.get(k);return n+(r&&!r.on&&r.ready<=now&&r.deadline>=now&&(mayBoard(route,point)||r.chargedLeg===r.index)?r.party:0);
  },0);
  const limit=reserveLimit(route.capacity),upstream=route.stops.slice(0,index).reduce((n,p)=>n+waitingAt(p),0);
  const old=seatPlans.get(id),planned=planFits(route,old)?{...old}:null;
  const inTransit=[...vehicles.values()].some(v=>v.line===id&&v.protectedStop);
  const seatsOk=Number.isInteger(seats)&&seats>=1&&seats<=limit;
  return {ok:seatsOk&&!planned,why:!seatsOk?'seats':planned?'planned':null,id,stop,seats,due,
   capacity:route.capacity,limit,upstream,atStop:waitingAt(stop),inTransit,planned};
 }
 function reserveNext(id,stop,seats,expectedDue){
  const q=seatQuote(id,stop,seats);
  if(!q.ok||q.due!==expectedDue)return {...q,ok:false,why:q.ok?'stale':q.why};
  seatPlans.set(id,{stop,seats,due:q.due});
  return q;
 }
 function cancelReservation(id,plan){
  const route=routes.get(id),saved=seatPlans.get(id);
  if(!planFits(route,saved)||!plan||plan.due!==saved.due||plan.stop!==saved.stop||plan.seats!==saved.seats)return false;
  return seatPlans.delete(id);
 }
 function setLine(id,patch={}){
  const p=physical.get(id);if(!p)return {ok:false,reason:'线路不存在'};
  const m=MODES[p.mode],cfg={...requested(p),...patch};
  if(cfg.span!==spanValue(cfg.span)||!spanModes.has(p.mode)&&cfg.span!=='all')return {ok:false,reason:'这个交通方式不支持该发车时段。'};
  if(!DWELLS.includes(cfg.dwell)||cfg.dwell&&!canDwell(p))return {ok:false,reason:'只有带本地中途站的地铁、电车或客运铁路可延长开门。'};
  const dwellChanged=cfg.dwell!==requested(p).dwell;
  if((cfg.span!==requested(p).span||dwellChanged)&&[...seatPlans].some(([i,v])=>{
   const route=routes.get(i),other=physical.get(route?.physicalId);
   return planFits(route,v)&&(other?.id===id||dwellChanged&&other?.depots.some(d=>p.depots.includes(d)));
  }))return {ok:false,reason:'本线或共用车辆段有仍有效的下班留座；请先取消留座，再修改发车时段或开门长度。'};
  if(!Object.hasOwn(m.variants,cfg.vehicle))return {ok:false,reason:'车型不属于该交通方式'};
  if(m.variants[cfg.vehicle].garage&&!p.depots.length&&!(m.variants[cfg.vehicle].charge&&cfg.vehicle===requested(p).vehicle))return {ok:false,reason:p.mode==='ferry'?'高速或大型渡船需要相通航道上的船坞':'该车型需要可双向调度的公交车场'};
  if(m.variants[cfg.vehicle].charge&&cfg.vehicle!==requested(p).vehicle&&!enabledChargers(p).length)return {ok:false,reason:'电车需要启用充电站，且首站往返与完整环线合计不得超过 '+BUS_CHARGER.range+' 米。'};
  if(!finite(+cfg.headway)||cfg.headway<12||cfg.headway>300||!finite(+cfg.fare)||cfg.fare<0||cfg.fare>25)return {ok:false,reason:'班距为 12–300 秒，票价为 0–25'};
  if(!finite(+cfg.transferRebate)||cfg.transferRebate<0||cfg.transferRebate>25)return {ok:false,reason:'每次跨线换乘抵扣为 0–25 元'};
  state.settings[id]=storedSetting(requested(p,cfg));rebuild();
  for(const [line,plan] of seatPlans)if(!planFits(routes.get(line),plan))seatPlans.delete(line);
  return {ok:true,line:{...linesById.get(id)}};
 }
 const stopLocations=new Map();
 for(const b of busDefs.values())for(const r of b)for(const [i,id] of r.stops.entries()){const p=nodes.get(r.rawStops?.[i]);if(p)stopLocations.set(id,p);}
 for(const p of physical.values())for(const a of p.model?.points||[])if(!a.external)stopLocations.set(p.mode+':'+a.id,a);
 let walkGraph=null;const transfersCache=new Map();
 function transferTime(a,b){
  if(a===b)return 0;const id=key(a,b);
  if(explicitTransfers.has(id))return explicitTransfers.get(id);
  if(transfersCache.has(id))return transfersCache.get(id);
  const x=stopLocations.get(a),y=stopLocations.get(b);
  let t=null;
  if(x&&y&&d(x,y)<170){
   const u=access(x,45),v=access(y,45);
   if(u&&v){
    walkGraph??=N.graph({...net,edges:frontage},'walk');
    const road=N.path(walkGraph,u,v);
    const meters=road&&road.reduce((s,p)=>s+edges.get(p.edge).len,d(x,nodes.get(u))+d(y,nodes.get(v)));
    if(meters!=null&&meters<=180)t=Math.max(1,meters/2.8);
   }
  }
  if(transfersCache.size>300)transfersCache.clear();transfersCache.set(id,t);return t;
 }
 function validateLegs(input){
  if(!Array.isArray(input)||!input.length||input.length>4)return null;
  let prev=null;const result=[];
  for(const l of input){
   const r=routes.get(l?.line);const a=r?.stops.indexOf(l?.from),b=r?.stops.indexOf(l?.to);
   if(!r||a<0||b<=a)return null;
   const transfer=!prev?0:transferTime(prev.to,l.from);
   if(!finite(transfer))return null;
   result.push({line:r.id,from:l.from,to:l.to,transfer});prev=l;
  }
  return result;
 }
 function localLegs(legs){
  return legs.every(l=>{
   const r=routes.get(l.line);return !r.externalStops?.length||!r.stops.slice(r.stops.indexOf(l.from),r.stops.indexOf(l.to)+1).some(id=>r.externalStops.includes(id));
  });
 }
 function put(r){
  const l=r.legs[r.index],k=key(l.line,l.from);
  let list=queuedAt.get(k);if(!list){list=new Set();queuedAt.set(k,list);}
  if(list.size>=LIMIT.stopQueue)return false;list.add(r.id);return true;
 }
 function requeueAfterReload(r){
  r.on=null;r.ready=Math.max(now,r.ready);
  const route=routes.get(r.legs[r.index]?.line);
  if(r.chargedLeg===r.index)r.deadline=Math.max(r.deadline,now+Math.min(600,Math.max(120,(route?.headway||60)*2)));
  return put(r);
 }
 function clean(r){
  const l=r.legs[r.index],k=l&&key(l.line,l.from),list=k&&queuedAt.get(k);if(!list)return;
  list.delete(r.id);if(!list.size)queuedAt.delete(k);
 }
 function fail(r,at,reason){
  clean(r);riders.delete(r.id);totals.abandoned+=r.party;
  const l=routes.get(r.legs[r.index]?.line);if(l)lineCounter(l.physicalId).abandoned+=r.party;
  onFinish({id:r.id,ok:false,mode:'transit',reason,at,party:r.party,seconds:at-r.start});
 }
 function submit(p){
  const legs=validateLegs(p?.legs);
  if(!str(p?.id)||!legs||riders.has(p.id)||taxiJobs.has(p.id)||riders.size>=LIMIT.walkQueue||!finite(p.at)||p.at<now||p.at>now+1000)return false;
  const party=Math.trunc(p.party??1);
  if(!finite(party)||party<1||party>12||legs.some(x=>routes.get(x.line).capacity<party||!mayBoard(routes.get(x.line),x.from)))return false;
  const fareLimit=localLegs(legs)?state.localFareLimit:0;
  const quote=legs.reduce((total,leg,i)=>{const cur=routes.get(leg.line),prev=i?routes.get(legs[i-1].line)?.physicalId:null;
   return cents(total+journeyCharge(cur.fare,cur.transferRebate,prev,cur.physicalId,fareLimit,total).charge);},0);
  if(finite(p.maxFare)&&quote>p.maxFare+1e-9)return false;
  const walk=bound(p.walk,0,0,300),patience=bound(p.patience,230,15,1200);
  const r={id:p.id,party,legs,index:0,start:p.at,ready:p.at+walk,deadline:p.at+patience,on:null,spent:0,fareLimit,wait:0,lastWalk:bound(p.lastWalk,0,0,300)};
  if(!put(r))return false;riders.set(r.id,r);return true;
 }
 function begin(r,id,at,live){
  if(vehicles.size>=LIMIT.active||vehicles.has(id))return null;
  const v={id,line:r.id,index:0,next:at,start:at,seenAt:at,visits:[],on:new Set(),live,capacity:r.capacity,fare:r.fare,transferRebate:r.transferRebate,dwell:r.dwell||0};
  vehicles.set(id,v);lineCounter(r.physicalId).departures++;totals.departures++;
  return v;
 }
 // Early relief replaces the next scheduled departure, not an extra fleet unit.
 // The opposite direction keeps its scheduled departures and assigned units.
 function dispatchQuote(id){
  const route=routes.get(id),line=route&&linesById.get(route.physicalId),due=nextDepart.get(id);
  if(!route||route.busId||!finite(due)||!line?.valid||!line.fleet)return {ok:false,why:'unsupported'};
  const start=route.stops[0],ridersHere=[...(queuedAt.get(key(id,start))||[])].map(k=>riders.get(k)).filter(r=>r&&!r.on&&r.ready<=now&&r.deadline>=now&&(mayBoard(route,start)||r.chargedLeg===r.index));
  const waiting=ridersHere.reduce((n,r)=>n+r.party,0),rideTime=r=>r.ride.reduce((n,v)=>n+v,0);
  const advance=Math.max(0,Math.floor(due-now)),following=nextSpanDeparture(route,due+route.headway);
  const expense=Math.round(6+rideTime(route)*.15+(MODES[route.mode].variants[route.vehicle]?.maint||0)*.04);
  const quote={id,start,now,due,following,advance,expense,waiting,capacity:route.capacity,fleet:line.fleet,ok:false};
  if(planFits(route,seatPlans.get(id)))return {...quote,why:'reservation'};
  if(!spanOpen(route.span,now))return {...quote,why:'window'};
  if(advance<8)return {...quote,why:'soon'};
  if(!waiting)return {...quote,why:'empty'};
  if(vehicles.size>=LIMIT.active)return {...quote,why:'limit'};
  // Intervals are [departure, finishing); an arriving vehicle returns to the
  // available pool before any coincident scheduled departure takes place.
  const end=now+rideTime(route),intervals=[];
  for(const v of vehicles.values()){
   const assigned=routes.get(v.line);if(assigned?.physicalId!==route.physicalId)continue;
   intervals.push([now,remaining(v,assigned)]);
  }
  for(const [other,first] of nextDepart){
   const next=routes.get(other);if(other===id||next?.physicalId!==route.physicalId)continue;
   let frames=0;
   for(let at=first;at<end&&frames<64;at=nextSpanDeparture(next,at+next.headway)??Infinity,frames++){
    const stop=at+rideTime(next);if(stop>now)intervals.push([Math.max(now,at),stop]);
   }
   if(frames===64)return {...quote,why:'fleet'};
  }
  for(const at of new Set([now,...intervals.map(([a])=>a)]))
   if(intervals.filter(([a,b])=>a<=at&&at<b).length>=line.fleet)return {...quote,why:'fleet'};
  return {...quote,ok:true,why:null};
 }
 function dispatchEarly(id,expected){
  const q=dispatchQuote(id);
  if(!q.ok||expected&&(expected.due!==q.due||expected.expense!==q.expense||expected.now!==q.now))return {...q,ok:false};
  const route=routes.get(id),v=begin(route,'run:'+(++seq),now,false);if(!v)return {...q,ok:false,why:'limit'};
  const prior=lineCounter(route.physicalId).boarded;
  nextDepart.set(id,q.following);cash.dispatchExpense+=q.expense;serve(v,now);
  return {...q,boarded:lineCounter(route.physicalId).boarded-prior};
 }
 function serve(v,at){
  const line=routes.get(v.line),stop=line?.stops[v.index];
  if(!stop){
   for(const id of v.on){const r=riders.get(id);if(r)fail(r,at,'service-changed');}
   vehicles.delete(v.id);return;
  }
  const counter=lineCounter(line.physicalId);
  for(const id of v.on){
   const r=riders.get(id);if(!r){v.on.delete(id);continue;}
   if(r.legs[r.index].to!==stop)continue;
   v.on.delete(id);r.on=null;r.index++;
   if(r.index>=r.legs.length){
    r.ready=at+r.lastWalk;
   }else{
    r.ready=at+r.legs[r.index].transfer;
    if(!put(r))fail(r,at,'transfer-queue-full');
   }
  }
  const delay=!v.live?stopDwell(line,v.index,v.dwell):0,opened=v.opened;
  if(delay&&!finite(opened)){
   // Alight at arrival; boards are attempted once after this window closes.
   v.opened=at;v.next=at+delay;return;
  }
  if(finite(opened)){
   delete v.opened;
   for(const c of [totals,counter]){c.dwellCalls++;c.dwellSeconds+=at-opened;}
  }
  let available=v.capacity;for(const q of v.on)available-=riders.get(q)?.party||0;
  if(v.protectedStop){
   const target=seatTarget(line,v.protectedStop);
   if(target<0||v.index>=target){delete v.protectedStop;delete v.protectedSeats;}
   else available-=v.protectedSeats;
  }
  const list=queuedAt.get(key(line.id,stop));
  if(list)for(const id of [...list].sort((a,b)=>riders.get(a).ready-riders.get(b).ready)){
   const r=riders.get(id);if(!r)continue;
   if(r.ready>at)continue;
   if(r.deadline<at){fail(r,at,'wait-timeout');continue;}
   if(!mayBoard(line,stop)&&r.chargedLeg!==r.index)continue;
   if(r.party>available){totals.denied+=r.party;counter.denied+=r.party;continue;}
   clean(r);v.on.add(id);r.on=v.id;r.wait+=at-r.ready;available-=r.party;
   // Recreating the road simulator can requeue already-paid live riders at
   // their original stop. Keep the receipt by rider/leg even if their bus ID changed.
   if(r.chargedLeg!==r.index){
    const previous=r.index?routes.get(r.legs[r.index-1].line)?.physicalId:null;
    const ticket=journeyCharge(v.fare,v.transferRebate,previous,line.physicalId,r.fareLimit,r.spent/r.party),charged=cents(ticket.charge*r.party);
    r.spent=cents(r.spent+charged);cash.fareRevenue=cents(cash.fareRevenue+charged);r.chargedLeg=r.index;
    if(ticket.transfer>0){cash.transferSavings=cents(cash.transferSavings+ticket.transfer*r.party);cash.discountedBoardings+=r.party;}
    if(ticket.saved>0){cash.journeySavings=cents(cash.journeySavings+ticket.saved*r.party);cash.cappedBoardings+=r.party;}
   }
   totals.boarded+=r.party;counter.boarded+=r.party;
   if(finite(opened)&&r.ready>opened+1e-7){totals.dwellLate+=r.party;counter.dwellLate+=r.party;}
  }
  if(v.index===line.stops.length-1){
   for(const id of v.on){const r=riders.get(id);if(r)fail(r,at,'service-ended');}
   vehicles.delete(v.id);
  }else if(!v.live){v.start=at;v.next=at+line.motion[v.index];v.index++;}
 }
 function visit(lineId,vehicleId,stop,at){
  const r=routes.get(lineId);if(!r?.busId||!str(vehicleId)||!finite(at)||at<now||at>now+1000)return false;
  const i=r.stops.indexOf(stop);if(i<0)return false;
  const id=key(lineId,vehicleId);
  let v=vehicles.get(id);
  if(i===0&&!v)v=begin(r,id,at,true);
  if(!v||v.index+v.visits.length!==i||at<(v.visits.at(-1)??v.seenAt))return false;
  v.visits.push(at);v.seenAt=at;
  if(at===now&&v.visits.length===1){v.visits.shift();serve(v,at);v.index++;}
  return true;
 }
 const taxiDepotAccess=new Map(),taxiPaths=new Map();
 const taxiTime=(e)=>e.len/Math.max(3,e.speed/3.6)*(1+.9*Math.max(0,+loads[e.id]||0)/N.capacity(e));
 function taxiRoute(a,b,arrive=null){
  const k=key(a,b,arrive);
  if(taxiPaths.has(k))return taxiPaths.get(k);
  const path=N.path(carGraph,a,b,arrive),last=path?.at(-1)?.edge??arrive,len=path?.reduce((t,p)=>t+edges.get(p.edge).len,0);
  const route=path&&{from:a,to:b,arrival:arrive,last,path,length:len,seconds:Math.max(1,path.reduce((t,p)=>t+taxiTime(edges.get(p.edge)),0))};
  if(taxiPaths.size>=640)taxiPaths.clear();taxiPaths.set(k,route);return route;
 }
 function idleCab(id,p,node){return {id,depot:p.id,node,job:null,stage:'idle',meters:0};}
 function parkCabs(p){
  const node=access(p,TAXI_DEPOT.access);
  if(!node)return;
  taxiDepotAccess.set(p.id,node);
  for(let i=1;i<=taxiSize(p);i++){const id=p.id+':'+i;if(!cabs.has(id))cabs.set(id,idleCab(id,p,node));}
 }
 for(const p of state.taxiDepots)parkCabs(p);
 function taxiFleetQuote(id,desired){
  const depot=state.taxiDepots.find(q=>q.id===id);
  if(!depot)return {ok:false,reason:'此出租车场已经不存在。'};
  if(!Number.isInteger(desired)||desired<1||desired>TAXI_DEPOT.maxCars)return {ok:false,reason:'每处车场可配置 1–8 辆出租车。'};
  const current=taxiSize(depot),connected=taxiDepotAccess.has(id),fleet=[...cabs.values()].filter(c=>c.depot===id);
  const busy=fleet.filter(c=>c.stage!=='idle');
  const row=count=>{
   const qualified=busy.filter(c=>taxiNumber(c.id)<=count).length;
   return {count,monthly:taxiMonthly(count),idle:connected?Math.max(0,count-qualified):0,retiring:busy.length-qualified};
  };
  return {ok:true,id,connected,busy:busy.length,before:row(current),after:row(desired)};
 }
 function setTaxiFleet(id,desired){
  const q=taxiFleetQuote(id,desired);
  if(!q.ok||q.before.count===desired)return q;
  const depot=state.taxiDepots.find(p=>p.id===id);
  if(desired===TAXI_DEPOT.cars)delete depot.fleet;else depot.fleet=desired;
  parkCabs(depot);
  for(const [key,c] of cabs)if(c.depot===id&&c.stage==='idle'&&taxiNumber(key)>desired)cabs.delete(key);
  return q;
 }

 function addTaxiDepot(p){
  if(state.taxiDepots.length>=LIMIT.depots)return {ok:false,reason:'出租车场达到上限'};
  if(!xy(p)||p.x<0||p.y<0||p.x>=3000||p.y>=3000)return {ok:false,reason:'场站位置无效'};
  for(const x of [-TAXI_DEPOT.w,TAXI_DEPOT.w])for(const y of [-TAXI_DEPOT.h,TAXI_DEPOT.h])if(!isLand({x:p.x+x,y:p.y+y,z:0}))return {ok:false,reason:'车场用地须在陆地上'};
  if(!access(p,TAXI_DEPOT.access))return {ok:false,reason:'车场需接通地面街道'};
  const n=N.snap({nodes:[],edges:frontage},{...p,z:0},TAXI_DEPOT.access,true),edge=edges.get(n?.edge);
  if(edge&&d(n,p)<N.crossSection(edge).width/2+Math.max(TAXI_DEPOT.w,TAXI_DEPOT.h)+1)return {ok:false,reason:'车场占地与道路相交'};
  const overlap=state.taxiDepots.some(q=>Math.abs(p.x-q.x)<2*TAXI_DEPOT.w&&Math.abs(p.y-q.y)<2*TAXI_DEPOT.h)
    ||cityStations.some(q=>d(p,q)<TAXI_DEPOT.w+(T?.FACILITIES?.[q.type]?.radius||9))
    ||options.occupied?.some(q=>xy(q)&&d(p,q)<TAXI_DEPOT.w+(q.radius||9));
  if(overlap)return {ok:false,reason:'车场占地与已有设施重叠'};
  const depot={id:'X'+state.next++,x:p.x,y:p.y,z:0};state.taxiDepots.push(depot);parkCabs(depot);
  return {ok:true,cost:TAXI_DEPOT.cost,id:depot.id,depot:{...depot}};
 }
 function removeTaxiDepot(id){
  const index=state.taxiDepots.findIndex(p=>p.id===id);
  if(index<0)return {ok:false,reason:'出租车场不存在'};
  if([...cabs.values()].some(c=>c.depot===id&&c.stage!=='idle'))return {ok:false,reason:'仍有车辆运营，请等车辆回场'};
  state.taxiDepots.splice(index,1);taxiDepotAccess.delete(id);
  for(const [k,c] of cabs)if(c.depot===id)cabs.delete(k);
  return {ok:true};
 }
 function taxiChoice(from,to,cab){
  const pickup=taxiRoute(cab.node,from);if(!pickup)return null;
  const ride=taxiRoute(from,to,pickup.last);if(!ride?.path.length)return null;
  const back=taxiRoute(to,cab.node,ride.last);if(!back)return null;
  return {pickup,ride,back,meters:pickup.length+ride.length+back.length};
 }
 function requestTaxi(p){
  if(!str(p?.id)||taxiJobs.has(p.id)||riders.has(p.id)||!finite(p.at)||p.at<now||p.at>now+1000||taxiJobs.size>=LIMIT.taxiQueue)return {ok:false,reason:'出租车请求无效或队列已满'};
  const from=access(p.from,50),to=access(p.to,50);
  if(!from||!to||from===to)return {ok:false,reason:'起终点须接入不同地面街道节点'};
  const depots=[...taxiDepotAccess].filter(([id,node])=>taxiChoice(from,to,{depot:id,node}));
  if(!depots.length)return {ok:false,reason:'没有可合法接客、送客并返场的出租车场'};
  const party=Math.round(bound(p.party,1,1,4));
  const j={id:p.id,from,to,party,start:p.at,deadline:p.at+bound(p.patience,110,10,500),cab:null,wait:0,fare:0};
  taxiJobs.set(j.id,j);if(p.at===now)dispatch(now);
  return {ok:true,id:j.id,status:j.cab?'dispatched':'queued'};
 }
 function finishTaxi(j,at,ok,reason){
  taxiJobs.delete(j.id);totals[ok?'taxiCompleted':'taxiAbandoned']+=j.party;
  if(ok)cash.taxiRevenue+=j.fare;
  onFinish({id:j.id,mode:'taxi',ok,reason,at,seconds:at-j.start,wait:j.wait,party:j.party,fare:ok?j.fare:0});
 }
 function dispatch(at){
  for(const j of taxiJobs.values()){
   if(j.cab||j.start>at||j.deadline<at)continue;
   let best=null;
   for(const c of cabs.values()){
    if(c.stage!=='idle')continue;
    const trip=taxiChoice(j.from,j.to,c);
    if(!trip||at+trip.pickup.seconds>j.deadline)continue;
    if(!best||trip.pickup.seconds<best.trip.pickup.seconds||trip.pickup.seconds===best.trip.pickup.seconds&&trip.meters<best.trip.meters)best={c,trip};
   }
   if(best){
    const {c,trip}=best;j.cab=c.id;j.wait=at+trip.pickup.seconds-j.start;j.fare=Math.round((4+trip.ride.length*.042)*10)/10;
    c.job=j.id;c.trip=trip;c.stage='pickup';c.start=at;c.due=at+trip.pickup.seconds;
   }
  }
 }
 function moveTaxi(c,at){
  const route=c.trip[c.stage],j=taxiJobs.get(c.job);
  c.meters+=route.length;cash.distanceExpense+=route.length*.018;
  if(c.stage==='pickup')c.stage='ride';
  else if(c.stage==='ride'){c.stage='back';if(j)finishTaxi(j,at,true);}
  else{
   const target=state.taxiDepots.find(p=>p.id===c.depot);
   if(!target||taxiNumber(c.id)>taxiSize(target))cabs.delete(c.id);
   else{c.stage='idle';c.job=null;delete c.trip;delete c.start;delete c.due;}
   dispatch(at);return;
  }
  c.start=at;c.due=at+c.trip[c.stage].seconds;
 }
 const copy=value=>JSON.parse(JSON.stringify(value));
 for(const q of (Array.isArray(raw?.riders)?raw.riders:[]).slice(0,LIMIT.walkQueue)){
  const legs=validateLegs(q?.legs);
  if(!str(q?.id)||!legs||riders.has(q.id)||![q.start,q.ready,q.deadline].every(finite)||q.start>now+1000||q.ready>now+1500||q.deadline>now+2500||!Number.isInteger(q.index)||q.index<0||q.index>legs.length)continue;
  const r={id:q.id,legs,index:q.index,party:Math.round(bound(q.party,1,1,12)),start:q.start,ready:q.ready,deadline:q.deadline,on:typeof q.on==='string'&&q.on.length<=240?q.on:null,spent:bound(q.spent,0,0,1200),fareLimit:localLegs(legs)?journeyLimit(q.fareLimit):0,chargedLeg:q.index<legs.length&&(q.chargedLeg===q.index||q.on)?q.index:null,wait:bound(q.wait,0,0,4800),lastWalk:bound(q.lastWalk,0,0,300)};
  if(!r.on&&r.index<legs.length&&!put(r))continue;riders.set(r.id,r);
 }
 for(const q of (Array.isArray(raw?.vehicles)?raw.vehicles:[]).slice(0,LIMIT.active)){
  const r=routes.get(q?.line);
  if(typeof q?.id!=='string'||q.id.length>240||!r||vehicles.has(q.id)||!Number.isInteger(q.index)||q.index<0||q.index>=r.stops.length||!!q.live!==!!r.busId||(!q.live&&(!finite(q.next)||q.next<now||q.next>now+2000)))continue;
  const v={id:q.id,line:r.id,index:q.index,next:q.next,live:!!q.live,start:finite(q.start)?q.start:now,seenAt:finite(q.seenAt)?Math.min(now+1000,q.seenAt):now,visits:q.visits.filter(a=>a>=now&&a<=now+1000).sort((a,b)=>a-b).slice(0,r.stops.length-q.index),on:new Set(),capacity:Math.round(bound(q.capacity,r.capacity,1,200)),fare:bound(q.fare,r.fare,0,25),transferRebate:bound(q.transferRebate,0,0,25)};
  if(!v.live&&spanModes.has(r.mode)){
   v.dwell=dwellValue(q.dwell);
   if(finite(q.opened)&&q.opened<=now&&stopDwell(r,v.index,v.dwell)>0&&Math.abs(v.next-q.opened-v.dwell)<1e-6)v.opened=q.opened;
  }
  if(seatTarget(r,q.protectedStop)>=q.index&&q.protectedStop&&Number.isInteger(q.protectedSeats)&&
     q.protectedSeats>=1&&q.protectedSeats<=reserveLimit(v.capacity)){
   v.protectedStop=q.protectedStop;v.protectedSeats=q.protectedSeats;
  }
  for(const id of (Array.isArray(q.on)?q.on:[]).slice(0,200)){const x=riders.get(id);if(x?.on===v.id&&x.legs[x.index]?.line===r.id)v.on.add(id);}
  // Live bus IDs are available on in-session rebuilds only when Studio preserved
  // its simulator; call resetLive() for a reload with freshly generated vehicles.
  vehicles.set(v.id,v);
 }
 for(const r of riders.values())if(r.on&&!vehicles.get(r.on)?.on.has(r.id)){
  if(!requeueAfterReload(r))riders.delete(r.id);
 }
 // A rider already being carried has no remaining pickup deadline. Recover
 // such jobs so an in-flight cab (including one marked for retirement) keeps
 // the customer and fare instead of losing its job during reload.
 const activeTaxiJobs=new Set(raw.cabs.filter(c=>['pickup','ride'].includes(c.stage)&&str(c.job)&&finite(c.due)&&c.due>=now&&c.due<=now+3000).map(c=>c.job));
 for(const q of raw.taxiJobs)if(str(q?.id)&&roadNodes.has(q.from)&&roadNodes.has(q.to)&&finite(q.start)&&finite(q.deadline)&&(q.deadline>=now||activeTaxiJobs.has(q.id))&&q.deadline<=now+1800&&!taxiJobs.has(q.id)&&!riders.has(q.id)){
  taxiJobs.set(q.id,{id:q.id,from:q.from,to:q.to,party:Math.round(bound(q.party,1,1,4)),start:q.start,deadline:q.deadline,cab:null,wait:0,fare:0});
 }
 for(const q of (Array.isArray(raw?.cabs)?raw.cabs:[]).slice(0,LIMIT.depots*TAXI_DEPOT.maxCars)){
  const cabId=q?.id;
  const matched=typeof cabId==='string'&&/^(X[0-9]{1,8}):([1-8])$/.exec(cabId);
  if(!matched)continue;
  let c=cabs.get(cabId),extra=false;
  if(!c){
   const depot=state.taxiDepots.find(p=>p.id===matched[1]),node=taxiDepotAccess.get(matched[1]);
   if(!depot||node==null||+matched[2]<=taxiSize(depot))continue;
   c=idleCab(cabId,depot,node);extra=true;
  }
  c.meters=bound(q.meters,0,0,1e12);
  const j=taxiJobs.get(q.job);
  const src=j||q.trip?.ride;
  if(!['pickup','ride','back'].includes(q.stage)||!src||!roadNodes.has(src.from)||!roadNodes.has(src.to)||!finite(q.due)||q.due<now||q.due>now+3000||!finite(q.start)||q.start>now||q.stage!=='back'&&(!j||j.cab))continue;
  const trip=taxiChoice(src.from,src.to,c);if(!trip)continue;
  c.job=q.job;c.trip=trip;c.stage=q.stage;c.start=q.start;c.due=q.due;if(extra)cabs.set(c.id,c);
  if(j){j.cab=c.id;j.wait=bound(q.wait,0,0,1000);j.fare=bound(q.fare,0,0,250);}
 }
 function resetLive(){
  for(const [id,v] of vehicles)if(v.live){
   for(const p of v.on){const r=riders.get(p);if(r&&!requeueAfterReload(r))fail(r,now,'reset-queue-full');}
   vehicles.delete(id);
  }
 }
 let seq=Math.round(bound(raw?.seq,0,0,1e12));
 function step(until){
  if(!finite(until)||until<now)return now;
  dispatch(now);
  for(let n=0;n<LIMIT.events;n++){
   let at=until,rank=Infinity,task=null;
   function event(when,order,fn){if(!finite(when)||when>at||when===at&&order>=rank)return;at=Math.max(now,when);rank=order;task=fn;}
   for(const [id,due] of nextDepart)event(due,2,t=>{
    const r=routes.get(id),reserved=seatPlans.get(id),useReservation=planFits(r,reserved);
    seatPlans.delete(id);
    nextDepart.set(id,nextSpanDeparture(r,t+r.headway));
    const v=begin(r,'run:'+(++seq),t,false);
    if(v){
     if(useReservation){v.protectedStop=reserved.stop;v.protectedSeats=reserved.seats;}
     serve(v,t);
    }
   });
   for(const v of vehicles.values()){
    if(v.live&&v.visits.length)event(v.visits[0],2,t=>{v.visits.shift();serve(v,t);v.index++;});
    if(v.live&&!v.visits.length)event(v.seenAt+Math.max(250,(routes.get(v.line)?.headway||100)*4),4,t=>{
     for(const p of v.on){const r=riders.get(p);if(r)fail(r,t,'vehicle-out-of-service');}
     vehicles.delete(v.id);
    });
    if(!v.live)event(v.next,1,t=>serve(v,t));
   }
   for(const r of riders.values()){
    if(r.on)continue;
    if(r.index===r.legs.length)event(r.ready,1,t=>{
     riders.delete(r.id);totals.completed+=r.party;
     const last=routes.get(r.legs.at(-1)?.line);if(last)lineCounter(last.physicalId).completed+=r.party;
     onFinish({id:r.id,mode:'transit',ok:true,at:t,seconds:t-r.start,wait:r.wait,fare:r.spent,party:r.party});
    });else event(r.deadline,3,t=>fail(r,t,'wait-timeout'));
   }
   for(const j of taxiJobs.values())if(!j.cab){
    if(j.start>now)event(j.start,1,dispatch);
    event(j.deadline,3,t=>finishTaxi(j,t,false,'taxi-wait-timeout'));
   }
   for(const c of cabs.values())if(c.stage!=='idle')event(c.due,1,t=>moveTaxi(c,t));
   if(!task){now=until;dispatch(now);return now;}
   now=at;task(at);
  }
  return now;
 }
 const measured=new WeakMap();
 function geo(points,frac){
  let cum=measured.get(points);if(!cum){cum=[0];for(let i=1;i<points.length;i++)cum.push(cum.at(-1)+d(points[i-1],points[i]));measured.set(points,cum);}
  const q=frac*cum.at(-1);let l=1,r=cum.length-1;
  while(l<r){const m=(l+r)>>1;if(cum[m]<q)l=m+1;else r=m;}
  const a=points[l-1],b=points[l],f=cum[l]>cum[l-1]?(q-cum[l-1])/(cum[l]-cum[l-1]):0;
  return {x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f,z:(a.z||0)+((b.z||0)-(a.z||0))*f,angle:Math.atan2(b.y-a.y,b.x-a.x)};
 }
 function agents(at=now,opts={}){
  const all=[];
  if(opts.lines!==false)for(const v of vehicles.values()){
   if(v.live||v.index<1||all.length>=72)continue;
   const r=routes.get(v.line),geom=r?.segments?.[v.index-1],mode=T?.MODES?.[r?.mode];
   if(!geom?.length||!mode||at<v.start||at>v.next)continue;
   const doorsOpen=finite(v.opened)&&at>=v.opened&&at<v.next,
    frac=doorsOpen?1:Math.max(0,Math.min(1,(at-v.start)/((v.opened??v.next)-v.start))),ridersOn=[...v.on].reduce((s,id)=>s+(riders.get(id)?.party||0),0);
   all.push({...geo(geom,frac),id:'service:'+v.id,kind:mode.vehicle,mode:r.mode,color:mode.color,line:r.physicalId,physicalId:r.physicalId,riders:ridersOn,doorsOpen,underground:r.mode==='metro',size:r.capacity>=100?1.2:1});
  }
  for(const c of cabs.values()){
   if(c.stage==='idle')continue;
   const r=c.trip[c.stage],frac=Math.max(0,Math.min(1,(at-c.start)/(c.due-c.start)));
   let q=frac*r.length,p=nodes.get(r.from),angle=0;
   for(const e of r.path){
    const road=edges.get(e.edge);let delta=Math.min(q,road.len);
    const pts=e.reverse?[...road.pts].reverse():road.pts;
    for(let i=1;i<pts.length;i++){
     const a=pts[i-1],b=pts[i],len=d(a,b);
     if(delta>len+.0001){delta-=len;p=b;continue;}
     const s=len?Math.min(1,delta/len):0;p={x:a.x+(b.x-a.x)*s,y:a.y+(b.y-a.y)*s,z:(a.z||0)+((b.z||0)-(a.z||0))*s};angle=Math.atan2(b.y-a.y,b.x-a.x);break;
    }
    if(q<=road.len)break;q-=road.len;
   }
   if(p)all.push({...p,angle,id:'taxi:'+c.id,kind:'taxi',mode:'taxi',color:TAXI_DEPOT.color,stage:c.stage,riders:c.stage==='ride'?(taxiJobs.get(c.job)?.party||1):0});
  }
  return all;
 }
 function chargerExpense(){return chargerSites.filter(p=>state.busChargers[p.id]===true).length*BUS_CHARGER.monthly;}
 function baseExpense(){return [...linesById.values()].reduce((s,l)=>s+l.monthly,0)+state.taxiDepots.reduce((sum,p)=>sum+taxiMonthly(taxiSize(p)),0)+chargerExpense();}
 function period(){
  const fleetExpense=baseExpense(),income=cash.fareRevenue+cash.taxiRevenue,expense=fleetExpense+cash.distanceExpense+cash.dispatchExpense;
  return {...cash,fleetExpense,chargerExpense:chargerExpense(),income,expense,net:income-expense};
 }
 function settle(){const v=period();Object.assign(cash,money());return v;}
 // The live queue and vehicle records are directional. Do not merge the up and down platforms
 // just because they share a physical stop, nor count a future trip as people already approaching.
 const queueStage=(r)=>r.start>now?'scheduled':r.ready>now?'approaching':'waiting';
 function boardGateQuote(id,stop,closed){
  const route=routes.get(id),index=route?.stops.indexOf(stop)??-1;
  if(!route||index<0||index>=route.stops.length-1||route.externalStops?.includes(stop)||!stopLocations.has(stop))return {ok:false,why:'invalid'};
  const counts={waiting:0,approaching:0,scheduled:0,transfers:0,paid:0,alighting:0};
  for(const r of riders.values()){
   if(r.on&&r.legs[r.index]?.line===id&&r.legs[r.index]?.to===stop)counts.alighting+=r.party;
   const current=r.legs[r.index];
   if(!r.on&&current?.line===id&&current.from===stop){
    if(r.chargedLeg===r.index)counts.paid+=r.party;else counts[queueStage(r)]+=r.party;
   }else if(r.legs.slice(r.index+1).some(l=>l.line===id&&l.from===stop))counts.transfers+=r.party;
  }
  const was=!mayBoard(route,stop),next=closed===true;
  const conflict=next&&!was&&seatPlans.get(id)?.stop===stop&&planFits(route,seatPlans.get(id));
  const others=[...routes.values()].filter(q=>q.id!==id&&q.stops.indexOf(stop)>=0&&q.stops.indexOf(stop)<q.stops.length-1&&mayBoard(q,stop)).length;
  return {ok:!conflict,why:conflict?'reservation':null,id,stop,was,closed:next,counts,others,point:stopLocations.get(stop),unchanged:was===next};
 }
 function setBoardGate(id,stop,closed){
  const q=boardGateQuote(id,stop,closed);
  if(!q.ok||q.unchanged)return q;
  const r=routes.get(id);
  const next=closed?[...new Set([...r.noBoard,stop])]:r.noBoard.filter(s=>s!==stop);
  // Bounded state; a player may reopen any platform before enabling another.
  if(closed&&!state.boardingRules[id]&&Object.keys(state.boardingRules).length>=LIMIT.lines*4||next.length>12)return {...q,ok:false,why:'limit'};
  if(next.length)state.boardingRules[id]=next;else delete state.boardingRules[id];
  r.noBoard=next;return q;
 }
 function lineActivity(physicalId){
  const line=linesById.get(physicalId),model=physical.get(physicalId);
  if(!line||!model)return null;
  const dirs=new Map();
  const railSources=new Map((model.model?.points||[]).map(p=>[model.mode+':'+p.id,p]));
  for(const route of routes.values()){
   if(route.physicalId!==physicalId)continue;
   const stops=route.stops.map((id,i)=>{
    const local=stopLocations.get(id),source=railSources.get(id),external=Boolean(source?.external||route.externalStops?.includes(id));
    const point=!external&&xy(local)?{x:local.x,y:local.y}:null;
    return {id,name:source?.name||(route.busId?'站点 '+(route.rawStops?.[i]||id):id),external,point,
     board:i<route.stops.length-1&&mayBoard(route,id),terminal:i===route.stops.length-1,closed:!mayBoard(route,id),plannedDwell:route.holds[i]||0,doors:null,waiting:0,approaching:0,scheduled:0};
   });
   dirs.set(route.id,{id:route.id,stops,vehicles:0,occupied:0,seats:0,observedHeadway:route.headway});
  }
  const stopsByRoute=new Map([...dirs.values()].map(dir=>[dir.id,new Map(dir.stops.map(s=>[s.id,s]))]));
  for(const r of riders.values()){
   if(r.on||r.index>=r.legs.length)continue;
   const leg=r.legs[r.index],stop=stopsByRoute.get(leg.line)?.get(leg.from);
   if(stop)stop[queueStage(r)]+=r.party;
  }
  for(const v of vehicles.values()){
   const dir=dirs.get(v.line);if(!dir)continue;
   dir.vehicles++;dir.seats+=v.capacity;
   if(finite(v.opened)&&v.next>now){
    const stop=dir.stops[v.index];if(stop)stop.doors=Math.min(stop.doors??Infinity,v.next);
   }
   for(const id of v.on){const r=riders.get(id);if(r?.on===v.id)dir.occupied+=r.party;}
  }
  return {id:physicalId,valid:line.valid,dwell:line.dwell,totals:{...lineCounter(physicalId)},directions:[...dirs.values()]};
 }
 function pressure(physicalId){
  const l=linesById.get(physicalId),status=lineCounters.get(physicalId);if(!l)return null;
  const paths=new Set([...routes.values()].filter(q=>q.physicalId===physicalId).map(q=>q.id));
  let waiting=0,over=0,oldest=null;
  if(l.valid)for(const r of riders.values()){
   if(r.on||r.index>=r.legs.length||queueStage(r)!=='waiting')continue;
   const leg=r.legs[r.index];if(!paths.has(leg.line))continue;
   const server=routes.get(leg.line),age=Math.max(0,now-r.ready);
   waiting+=r.party;over+=age>server.headway?r.party:0;
   const from=server.stops.indexOf(leg.from),to=server.stops.indexOf(leg.to);
   if(!oldest||oldest.age<age)oldest={age,stop:leg.from,direction:leg.line,number:from+1,destination:to+1,headway:server.headway,point:stopLocations.has(leg.from)?{x:stopLocations.get(leg.from).x,y:stopLocations.get(leg.from).y}:null};
  }
  return {valid:l.valid,waiting,over,oldest,denied:status?.denied||0,abandoned:status?.abandoned||0,departures:status?.departures||0};
 }
 function localFareQuote(value){
  if(value!==0&&!journeyLimit(value))return {ok:false,reason:'票价封顶为 1–25 元，或关闭。'};
  const after=journeyLimit(value),before=state.localFareLimit;
  const existing=[...riders.values()].reduce((n,r)=>n+r.party,0);
  return {ok:true,before,after,existing,unchanged:before===after};
 }
 function setLocalFareLimit(value){
  const q=localFareQuote(value);if(!q.ok)return q;
  state.localFareLimit=q.after;
  // This is a ticket policy, not a schedule rebuild. Every previously accepted
  // rider holds their original ticket terms and stays in their original vehicle/queue.
  for(const route of routes.values())route.localFareLimit=q.after;
  return q;
 }
 function chargerRows(){
  return chargerSites.map(p=>{
   const installed=Object.hasOwn(state.busChargers,p.id),enabled=state.busChargers[p.id]===true;
   return {id:p.id,x:p.x,y:p.y,connected:!!p.node,installed,enabled,used:charging.get(p.id)||0,monthly:enabled?BUS_CHARGER.monthly:0,
    eligible:chargingReach.get(p.id).map(x=>({...x}))};
  });
 }
 function setBusCharger(id,enabled){
  const p=chargerById.get(id);if(!p||typeof enabled!=='boolean')return {ok:false,reason:'未找到可用公交车场。'};
  const installed=Object.hasOwn(state.busChargers,id),current=state.busChargers[id]===true;
  if(current===enabled)return {ok:true,unchanged:true,cost:0};
  if(enabled&&!installed&&Object.keys(state.busChargers).length>=LIMIT.depots)return {ok:false,reason:'全城充电改造数量已达上限。'};
  if(enabled&&!p.node&&!installed)return {ok:false,reason:'先让公交车场接通地面道路，再安装充电设备。'};
  const cost=enabled&&!installed?BUS_CHARGER.cost:0;
  state.busChargers[id]=enabled;rebuild();
  return {ok:true,cost};
 }
 function report(){
  const waiting=Object.create(null),pending=Object.create(null),active=Object.create(null),queueByStop=[];
  for(const r of riders.values())if(!r.on&&r.index<r.legs.length){
   const leg=r.legs[r.index],id=routes.get(leg.line)?.physicalId;if(!id)continue;
   const stage=queueStage(r);if(stage==='scheduled')continue;
   const b=stage==='waiting'?waiting:pending;b[id]=(b[id]||0)+r.party;
  }
  for(const [k,ids] of queuedAt){
   const count=[...ids].reduce((s,id)=>{const r=riders.get(id);return s+(r&&r.ready<=now?r.party:0);},0);
   if(count){const [line,stop]=JSON.parse(k);queueByStop.push({line,stop,count});}
  }
  for(const v of vehicles.values()){const id=routes.get(v.line)?.physicalId;if(id)active[id]=(active[id]||0)+1;}
  const upcoming=new Map();
  for(const [id,at] of nextDepart){const r=routes.get(id);if(r)(upcoming.get(r.physicalId)||upcoming.set(r.physicalId,[]).get(r.physicalId)).push({id,at,last:lastSpanDeparture(r,at)});}
  return {time:now,localFareLimit:state.localFareLimit,chargers:chargerRows(),lines:Object.fromEntries([...linesById].map(([id,l])=>[id,{...l,openWindow:spanOpen(l.span,now),upcoming:upcoming.get(id)||[],...lineCounter(id),waiting:waiting[id]||0,approaching:pending[id]||0,active:active[id]||0}])),
   queueByStop,totals:{...totals,waiting:Object.values(waiting).reduce((a,b)=>a+b,0),approaching:Object.values(pending).reduce((a,b)=>a+b,0)},period:period(),
   taxi:(()=>{
    const depots=state.taxiDepots.map(p=>{
     const q=taxiFleetQuote(p.id,taxiSize(p)),r=q.before;
     return {...p,connected:q.connected,cars:q.connected?r.count:0,configured:r.count,idle:r.idle,monthly:r.monthly,busy:q.busy,retiring:r.retiring};
    });
    const sum=k=>depots.reduce((n,d)=>n+d[k],0);
    return {depots,fleet:sum('cars'),idle:sum('idle'),busy:sum('busy'),retiring:sum('retiring'),monthly:sum('monthly'),
     waiting:[...taxiJobs.values()].filter(j=>!j.cab&&j.start<=now).length,completed:totals.taxiCompleted,abandoned:totals.taxiAbandoned};
   })()};
 }
 function snapshot(){
  return copy({...state,time:now,seq,totals,period:cash,lineCounters:Object.fromEntries(lineCounters),nextDepart:Object.fromEntries(nextDepart),seatPlans:Object.fromEntries([...seatPlans].filter(([id,p])=>planFits(routes.get(id),p))),riders:[...riders.values()],vehicles:[...vehicles.values()].map(v=>({...v,on:[...v.on]})),taxiJobs:[...taxiJobs.values()],cabs:[...cabs.values()].map(c=>{
   if(c.stage==='idle')return c;const j=taxiJobs.get(c.job);return {...c,trip:{ride:{from:c.trip.ride.from,to:c.trip.ride.to}},wait:j?.wait,fare:j?.fare};
  })});
 }
 return {setLine,setBusCharger,chargerRows,localFareQuote,setLocalFareLimit,report,lineActivity,pressure,boardGateQuote,setBoardGate,seatQuote,reserveNext,cancelReservation,dispatchQuote,dispatchEarly,lines:()=>[...routes.values()].map(q=>({...q,nextDeparture:nextDepart.get(q.id)})),submit,visit,step,snapshot,resetLive,addTaxiDepot,removeTaxiDepot,requestTaxi,taxiFleetQuote,setTaxiFleet,agents,settle,now:()=>now};
}
return {MODES,TAXI_DEPOT,BUS_CHARGER,create,normalize,sanitize,transferDiscount,journeyCharge,DWELLS,SPANS,OPERATING_DAY,spanOpen,nextSpanDeparture};
});
