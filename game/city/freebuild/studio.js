'use strict';
(()=>{
const CH=ConstructionHistory,GR=GridResilience,PW=PublicWorks,WM=WorkMobility,SL=SystemLedger,CL=CampusLife,PL=ParkLife,CR=Careers,WB=Wellbeing,H=CargoLogistics,HG=CargoGateways,V=MunicipalFinance,W=MarketCycle,B=CityBalance,G=Progression,R=SocialCare,X=IndustryAreas,F=TerrainWork,Z=RoadsideZoning,S=TransitService,L=Labor,K=CareServices,J=Justice,Q=Education,I=CivicIncidents,A=ActiveTravel,P=Parking,N=Network,C=Civic,U=Utilities,T=Transit,E=Economy,D=Districts,M=CityMaps,$=s=>document.getElementById(s);
const BP=globalThis.BuildingPlacement;
const parameters=new URLSearchParams(location.search),map=M.select(parameters.get('map')),mapId=map.id,sandbox=parameters.get('mode')==='sandbox',startDifficulty=parameters.get('difficulty')==='challenge'?'challenge':'standard';
const systemContext='city-'+mapId+(sandbox?'-sandbox':'-career'),scenarioRunner=parameters.get('ledger-runner')==='1'&&parent!==window;
let scenarioOverride=null,scenarioControl='';
const constructionHistory=CH.create({contextId:systemContext});let editSaving=false,strokeHistory=[],panHeld=false,snapHeld=false;
const canvas=$('map'),view=new CityView(canvas,{width:1200,height:800}),storeKey=M.storage(mapId,sandbox),prefKey=CityPreferences.key,format=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:0});
let prefs={};if(!scenarioRunner)try{prefs=CityPreferences.read(localStorage);localStorage.setItem('city.blueprint.map.1',mapId);localStorage.setItem('city.blueprint.mode.1',sandbox?'sandbox':'career')}catch{}
const graphicsPacer=FramePacing;let adaptiveDraw=graphicsPacer.create(performance.now());
const drawProfiles={eco:{dpr:1,fps:20,actors:56},normal:{dpr:2,fps:30,actors:285},high:{dpr:2,fps:45,actors:420},adaptive:graphicsPacer.tiers[1]};
let picture=Object.hasOwn(drawProfiles,prefs.picture)?prefs.picture:'normal';
const activeDraw=()=>picture==='adaptive'?graphicsPacer.quality(adaptiveDraw):drawProfiles[picture];
view.dprCap=activeDraw().dpr;
$('map-name').textContent=map.name;document.querySelector('.brand p').textContent=(sandbox?'规划沙盒':'自由经营')+' · '+map.name;
const serviceNames={fire:'消防',police:'警务',water:'供水',power:'电力',health:'医疗',clinic:'医疗',education:'教育',school:'教育',waste:'环卫站',park:'绿地',library:'图书馆',plaza:'市民广场',logistics:'物流中心'};
const labels={residential:'住宅',commercial:'商业',office:'办公',industrial:'工业'};
const techLabels={earthworks:'整地',arterial:'六/八车道路',signals:'交通信号',highway:'高速公路',bridge:'高架与桥梁',tunnel:'隧道',tram:'有轨电车',busLane:'公交专用车道',metro:'地铁',rail:'客运铁路',cargoRail:'货运铁路',cargoPort:'货运港口',cargoYard:'货物转运场',airport:'客运机场',cargoAirport:'货运机场',vocational:'职业学校',research:'科研院所',university:'大学',universityArea:'大学特别区',hospital:'综合医院',elder:'养老院',crematorium:'火葬场',industryProcessor:'产业加工厂',industryStorage:'产业仓库',mine:'采矿区',oil:'石油区',industryIntensive:'集约采集政策'};
const defaults={gridAsset:'solar',campusDistrict:'',campusAsset:'engineering',parkDistrict:'',parkMode:'asset',parkAsset:'gate',parkPath:'trail',socialType:"cemetery",industryKind:"extractor",earthMode:"level",earthRadius:42,earthAmount:5,earthTarget:10,earthSmooth:60,frontageMode:"route",careType:"fire",justiceType:"police",schoolType:'primary',schoolFunding:100,activeType:'sidewalk',activeAction:'build',activeHeight:6,activeApproach:'stairs',profile:'r2',oneway:false,bus:false,startZ:0,endZ:0,shape:'line',roadPackage:'off',roadPackageZone:'residential',roadBearing:'free',signalAction:'switch',signalPriority:'on',signalEW:50,signalCycle:26,signalOffset:0,parkingType:'small',parkingFee:0,parkingMode:'build',parkingShare:'shared',snap:true,flip:false,zone:'residential',density:2,depth:38,side:'both',service:'waste',utilityType:'water',utilitySnap:true,utilityShape:'straight',stationType:'tramStop',trackMode:'tram',trackStart:0,trackEnd:0,transitMode:'tram',districtType:'farm'};
function normalizeSignals(input,nodes){
 const valid=new Set(nodes.map(n=>n.id));
 if(!input||typeof input!=='object')return {};
 return Object.fromEntries(Object.entries(input).flatMap(([k,v])=>{
  if(!valid.has(k)||!/^n[0-9]+$/.test(k))return [];
  if(typeof v==='boolean')return [[k,v]];
  if(v&&typeof v==='object'&&[v.ew,v.cycle,v.offset].every(Number.isFinite))return [[k,{enabled:v.enabled!==false,ew:N.clamp(v.ew,.2,.8),cycle:N.clamp(v.cycle,12,80),offset:N.clamp(v.offset,-80,80),...(v.priority===true?{priority:true}:{})}]];
  return [];
 }));
}
function careerProduction(v,month){
 if(v?.month!==month)return {month:0,products:{}};
 const n=x=>Math.round((Number.isFinite(x)?Math.max(-1e8,Math.min(1e8,x)):0)*100)/100;
 return {month,products:Object.fromEntries(Object.entries(E.PRODUCTS).map(([k])=>{
  const q=v.products?.[k];return [k,{output:n(q?.output),neutral:n(q?.neutral),delta:n(q?.delta)}];
 }))};
}
function restoreWellbeingApplied(v,month){
 if(v?.month!==month)return {month:0,byLot:{}};
 return {month,byLot:Object.fromEntries(Object.entries(v.byLot||{}).slice(0,4000).filter(([,q])=>q&&[q.extra,q.before,q.base,q.actual].every(x=>Number.isFinite(x)&&Math.abs(x)<=10000)))};
}
const RACK_FEES=Object.freeze({0:0,4:24,12:62,24:110});
const bikeStation=s=>s&&/^(metroStation|railStation|tramStop|ferryTerminal)$/.test(s.type);
function normalizeBikeHubs(raw,transit){
 return Object.fromEntries((transit?.stations||[]).filter(bikeStation).filter(s=>Number.isInteger(raw?.[s.id])&&raw[s.id]>0&&Object.hasOwn(RACK_FEES,raw[s.id])).map(s=>[s.id,raw[s.id]]));
}
function bikeHubOptions(tr,routeMap){
 return (tr.transit.stations||[]).filter(bikeStation).map(s=>{
  const mode=T.FACILITIES[s.type].mode,platform=mode+':'+s.id;
  const dirs=(routeMap?.lines||[]).filter(l=>l.stops.includes(platform));
  const usable=!!routeMap?.stops?.[platform]?.accessible&&dirs.some(l=>l.stops.indexOf(platform)<l.stops.length-1&&!l.noBoard?.includes(platform))&&dirs.some(l=>l.stops.indexOf(platform)>0);
  return {...s,id:'bike:'+s.id,station:s.id,platform,spots:tr.bikeHubs[s.id]||0,fee:0,usable};
 });
}
const stateStore={make:()=>({version:1,network:N.create(),civic:C.create(17),mapId,sandbox,utilities:U.create(),transit:T.create(),bikeHubs:{},regionalPassengerQuotas:{},regionalPassengerRecord:null,districts:D.create(),economy:E.create(),parking:P.normalize(),activeTravel:A.create(),civicEvents:I.create(44017),education:Q.create(mapId),justice:J.create(mapId),care:K.create(mapId),labor:L.create(mapId),transitService:S.normalize(),terrain:F.create(mapId),industry:X.create(mapId),soil:SoilRecovery.create(),social:R.create(mapId),progression:G.create({mapId,sandbox}),balance:B.create({sandbox,mode:startDifficulty}),market:W.create(mapId),cargo:H.create(mapId),wellbeing:WB.create(mapId),careers:CR.create(mapId),parks:PL.create(mapId),campus:CL.create(mapId),systemLedger:SL.create(systemContext),workMobility:mobilityState(null,0),housingAid:HousingSupport.create(),publicWorks:PW.create(mapId),grid:GR.create(mapId),gridDrill:null,mobilityPolicy:{staggered:false},careerProduction:{month:0,products:{}},wellbeingApplied:{month:0,byLot:{}},credit:V.create({month:1}),signals:{},roadWorkWindow:null,month:1,contracts:{},history:[],finance:{tax:9,debt:0,frequency:"normal"}}),restore(raw){
 if(raw?.version!==1||!Array.isArray(raw.network?.edges)||!Array.isArray(raw.network?.nodes)||!Array.isArray(raw.network?.buses)||!Array.isArray(raw.civic?.lots)||!Array.isArray(raw.civic?.zones)||!Array.isArray(raw.civic?.services)||!Number.isInteger(raw.month)||raw.month<1||!Number.isFinite(raw.network.cash)||!Number.isInteger(raw.network.next))throw Error('不兼容的城市存档');
 if((raw.mapId||'river')!==mapId||!!raw.sandbox!==sandbox)throw Error('此存档属于其他地图或模式，请先从大厅切换。');
 raw.mapId=mapId;
 const u=raw.utilities?U.restore(raw.utilities):U.create(), tt=raw.transit?T.normalize(raw.transit,{water:N.water}):T.create(), dd=raw.districts?D.normalize(raw.districts,{mapId,water:N.water,isBuildable:p=>M.land(p)}):D.create(), ee=raw.economy?E.restore(raw.economy):E.create();
 if(!u||!tt||!dd||!ee)throw Error('水电、交通、特别分区或产业存档无效');
 Object.assign(raw,{utilities:u,transit:tt,districts:dd,economy:ee,parking:P.normalize(raw.parking),activeTravel:A.normalize(raw.activeTravel),civicEvents:I.normalize(raw.civicEvents,44017),education:Q.normalize(raw.education,mapId),justice:J.normalize(raw.justice,mapId),care:K.normalize(raw.care,mapId),labor:L.normalize(raw.labor,mapId),transitService:(S.sanitize||S.normalize)(raw.transitService),terrain:F.normalize(raw.terrain,mapId),industry:X.normalize(raw.industry,mapId),soil:SoilRecovery.normalize(raw.soil,raw.month),social:R.normalize(raw.social,mapId),progression:G.normalize(raw.progression,{mapId,sandbox,...(!raw.progression?{legacy:true}:{})}),balance:B.normalize(raw.balance,{sandbox,...(!raw.balance?{legacy:true}:{})}),market:W.normalize(raw.market,mapId),cargo:H.normalize(raw.cargo,mapId),wellbeing:WB.normalize(raw.wellbeing,mapId),careers:CR.normalize(raw.careers,mapId),parks:PL.normalize(raw.parks,mapId),campus:CL.normalize(raw.campus,mapId),systemLedger:SL.normalize(raw.systemLedger,systemContext),workMobility:mobilityState(raw.workMobility,raw.month),housingAid:HousingSupport.normalize(raw.housingAid,raw.month),publicWorks:PW.normalize(raw.publicWorks,mapId),grid:GR.normalize(raw.grid,mapId),gridDrill:raw.gridDrill&&[raw.month,raw.month+1].includes(raw.gridDrill.month)&&['dry','outage'].includes(raw.gridDrill.kind)?raw.gridDrill:null,mobilityPolicy:{staggered:raw.mobilityPolicy?.staggered===true},careerProduction:careerProduction(raw.careerProduction,raw.month),wellbeingApplied:restoreWellbeingApplied(raw.wellbeingApplied,raw.month),credit:V.normalize(raw.credit,{legacyDebt:raw.finance?.debt,month:raw.month}),signals:normalizeSignals(raw.signals,raw.network.nodes)});
 const {nodes,edges,buses}=raw.network;
 if(nodes.length>1500||edges.length>1800||buses.length>200||raw.civic.lots.length>4000)throw Error('存档规模超出预览版上限');
 const ids=new Set();for(let n of nodes){if(typeof n.id!=='string'||ids.has(n.id)||![n.x,n.y,n.z].every(Number.isFinite))throw Error('无效节点');ids.add(n.id)}
 const eids=new Set();for(let e of edges){if(typeof e.id!=='string'||eids.has(e.id)||!ids.has(e.a)||!ids.has(e.b)||!Array.isArray(e.pts)||e.pts.length<2||e.pts.length>500||!e.pts.every(p=>[p.x,p.y,p.z].every(Number.isFinite))||![2,3,4,6,8].includes(e.lanes)||!['road','highway','ramp'].includes(e.kind)||!Number.isFinite(e.speed)||e.speed<1)throw Error('无效道路');e.len=N.length(e.pts);eids.add(e.id);}
 if(buses.some(b=>!/^B[0-9]+$/.test(b.id)||!Array.isArray(b.stops)||b.stops.length<2||!b.stops.every(s=>ids.has(s)))||raw.civic.lots.some(l=>!Number.isFinite(l.x)||!Number.isFinite(l.y)||!Object.hasOwn(labels,l.type))||raw.civic.services.some(s=>!Number.isFinite(s.x)||!Number.isFinite(s.y)))throw Error('无效设施或地块');
 for(const site of raw.civic.services)if(Object.hasOwn(site,'angle')){if(Number.isFinite(site.angle))site.angle=BP.angle(site.angle);else delete site.angle;}
 raw.bikeHubs=normalizeBikeHubs(raw.bikeHubs,tt);
 raw.regionalPassengerQuotas=T.normalizePassengerQuotas(raw.regionalPassengerQuotas);
 raw.regionalPassengerRecord=RegionalPassengers.restore(raw.regionalPassengerRecord,raw.month);
 raw.roadWorkWindow=RoadWorkWindow.normalize(raw.roadWorkWindow,raw.network,raw.month);
 raw.finance={tax:N.clamp(Math.round(+raw.finance?.tax||9),5,16),debt:V.report(raw.credit).debt,frequency:raw.finance?.frequency==="frequent"?"frequent":"normal"};
 raw.network.turns=N.normalizedTurns(raw.network);
 U.bootstrap(raw.utilities,raw.civic,N.mapRoads(raw.network));
 N.rebuildBuses(raw.network);
 raw.contracts=Object.fromEntries(Object.entries(raw.contracts||{}).filter(([k,v])=>Contracts.ids.includes(k)&&Number.isInteger(v)&&v>0&&v<=raw.month));
 raw.history=Array.isArray(raw.history)?raw.history.slice(-18).filter(r=>r&&[r.month,r.pop,r.net,r.bus].every(Number.isFinite)):[];
 return raw;
}};
const onLand=p=>M.land(p);
const landSurface={...map,mapWidth:1200,mapHeight:800};
const terrainActive=()=>!!map.elevation||!!city?.terrain?.revision;
const parkedLand=(p,pad=0)=>city?.parking?.lots.some(l=>{
 const d=P.LOTS[l.type];return insideSite(p,l,d.w,d.h,pad);
});
const campusLand=(p,pad=0)=>city?.education?.sites.some(s=>{const q=Q.TYPES[s.type];return insideSite(p,s,q.width,q.depth,pad);});
const justiceLand=(p,pad=0)=>city?.justice?.sites.some(s=>{const q=J.TYPES[s.type];return !!q&&insideSite(p,s,q.width,q.depth,pad);});
const careLand=(p,pad=0)=>city?.care?.sites.some(s=>{const q=K.TYPES[s.type];return !!q&&insideSite(p,s,q.width,q.depth,pad);});
const socialLand=(p,pad=0)=>city?.social?.sites.some(s=>{const q=R.TYPES[s.type];return insideSite(p,s,q.width,q.depth,pad);});
function insideSite(p,site,w,d,pad=0){const a=site.angle||0,c=Math.cos(a),s=Math.sin(a),x=p.x-site.x,y=p.y-site.y;return Math.abs(x*c+y*s)<w/2+pad&&Math.abs(-x*s+y*c)<d/2+pad;}
const roadOpts={isBuildable:p=>onLand(p)&&!parkedLand(p,2.5)&&!campusLand(p,3)&&!justiceLand(p,3)&&!careLand(p,3)&&!socialLand(p,3)};
let serviceOps=null,serviceClock=0,serviceOwner=null,serviceStopMarks=[],serviceNumbers=0,lastServiceMonth=null;
let industryReport=null,socialReport=null,selectedTile=null,progressLayerCache=null;
const reserveFloor=$('industry-reserve-floor'),reserveApply=$('industry-reserve-apply');
let reserveProof=null;
let coverageGrid=null,sceneWorld=null,edgeTraffic={},pending=null,utilityMetrics=null,regional=null,transitMetrics=null,districtMetrics=null,econ=null,micro=null,pedestrians=null;
let surveyPoints=[],pinnedRoadUpgrade=null,driveProbe={ids:[],direction:'there'},opts={...defaults},tool='road',draft=[],hover=null,selected={},layer='none',playing=false,forecast=null,metrics={},load={},trips=[],city=null;
let renderer3d=null,mode3d=false,orbitTouch=false,scenePrefs={};
try{scenePrefs=JSON.parse(localStorage.getItem('city.blueprint.scene.1'))||{}}catch{}
let camera={x:600,y:400,zoom:1}, drag=null,panMode=false,mapFocus=false, lastAuto=0, clock=0, previous=0;
function starter(){
 if(mapId==='basin')return BasinStart.populate(stateStore.make(),sandbox);
 if(mapId==='alpine'){const a=stateStore.make();a.network.cash=sandbox?2600000:map.cash;N.add(a.network,N.plan({x:8,y:470,z:0},{x:205,y:470,z:0}),{profile:'r2'});return a;}
 if(mapId!=='river')return regionalStarter();
 const s=stateStore.make(),n=s.network, xy=(x,y,z=0)=>({x,y,z}), local=(a,b,o={})=>N.add(n,N.plan(a,b),{profile:'r2',...o});
 local(xy(310,125),xy(310,675),{profile:'r4',bus:true});
 local(xy(880,135),xy(880,655),{profile:'r4',bus:true});
 local(xy(120,275),xy(505,275));
 local(xy(700,275),xy(1060,275));
 local(xy(150,505),xy(470,505));
 local(xy(720,525),xy(1090,525));
 local(xy(310,405),xy(460,405,23),{profile:'r4'});
 local(xy(460,405,23),xy(730,405,23),{profile:'r4'});
 local(xy(730,405,23),xy(880,405),{profile:'r4'});
 local(xy(135,565),xy(305,645));
 local(xy(905,600),xy(1085,692));
 const roads=N.mapRoads(n), p=(x,y)=>({x,y});
 for(let [type,points,depth,density] of [
 ['residential',[p(145,275),p(299,275)],44,2],['commercial',[p(320,275),p(465,275)],38,3],
 ['residential',[p(175,505),p(295,505)],38,2],['office',[p(730,275),p(870,275)],47,3],
 ['industrial',[p(900,525),p(1065,525)],40,2],['residential',[p(891,275),p(1030,275)],42,2],
 ['commercial',[p(880,432),p(880,522)],38,3]
 ])C.zoneFrontage(s.civic,{type,points,depth,density,side:'both',...roadOpts},roads,roadOpts);
 for(let [type,x,y] of [['water',334,306],['power',334,374],['fire',285,352],['police',327,542],['water',858,423],['power',901,351],['police',904,560],['fire',900,378],['park',125,513],['school',858,553],['clinic',856,636],['park',900,610]])C.addService(s.civic,{type,x,y,...roadOpts},roads,roadOpts);
 for(let k=0;k<16;k++)C.tick(s.civic,roads,roadOpts);
 const stops=[N.snap(n,xy(310,275),16,false)?.node,N.snap(n,xy(880,525),16,false)?.node].filter(Boolean);if(stops.length===2)N.bus(n,stops);
 U.bootstrap(s.utilities,s.civic,roads);n.cash=sandbox?2600000:map.cash;return s;
}
function regionalStarter(){
 const s=stateStore.make(),n=s.network,pt=(x,y,z=0)=>({x,y,z});
 const coastal=mapId==='coast', yw=coastal?275:421,ye=coastal?275:330,bx=coastal?325:306,ex=coastal?914:860;
 const add=(a,b,profile='r2')=>N.add(n,N.plan(a,b),{profile});
 add(pt(8,yw),pt(coastal?490:488,yw),'r4');add(pt(690,ye),pt(1192,ye),'r4');
 add(pt(bx,yw-110),pt(bx,yw+160));add(pt(ex,ye-145),pt(ex,ye+120));
 const roads=N.mapRoads(n);
 for(const [type,x1,x2,y] of [['residential',bx-122,bx-20,yw],['commercial',bx+18,bx+132,yw],['industrial',ex+20,ex+131,ye],['residential',ex-132,ex-18,ye]])C.zoneFrontage(s.civic,{type,points:[pt(x1,y),pt(x2,y)],depth:34,density:2,side:'both'},roads,roadOpts);
 for(const [type,x,y] of [['water',bx+16,yw+86],['power',bx-17,yw+63],['fire',bx+19,yw-69],['water',ex+16,ye-86],['power',ex-18,ye-65],['police',ex-17,ye+72]])C.addService(s.civic,{type,x,y},roads,roadOpts);
 for(let k=0;k<13;k++)C.tick(s.civic,roads,roadOpts);
 U.bootstrap(s.utilities,s.civic,roads);n.cash=sandbox?2600000:map.cash;return s;
}
let lastStored=null,saveError='',saveConflict=false,recoveryRaw=null;
const recoveryHint='原存档无法读取，已保留原始数据。本页暂不写入；请先导出原始存档，再明确选择导入或重建。';
function reportSaveProblem(msg,conflict=false){
 saveError=msg;saveConflict=conflict;
 $('save-warning-text').textContent=msg;
 $('save-warning').hidden=!msg;
 if(conflict){
  playing=false;$('auto').setAttribute('aria-pressed','false');$('auto').textContent='▶';
 }
}
function checkCanSave(replacing=false){
 if(scenarioRunner)return true;
 if(!saveConflict){
  try{
   const actual=localStorage.getItem(storeKey);
   if(actual===lastStored){if(recoveryRaw!==null&&!replacing){reportSaveProblem(recoveryHint);return false;}return true;}
   reportSaveProblem('另一个标签页更新了此城市。本页不会覆盖它；可以导出本页的进度，再重开游戏。',true);
  }catch{reportSaveProblem('保存失败：浏览器无法读取本机存档，请先导出 JSON。');}
 }
 return false;
}
function save(next=city,replacing=false){
 if(buildDepth)return false;
 if(scenarioRunner)return true;
 if(!checkCanSave(replacing))return false;
 try{
  if(!replacing&&serviceOps&&serviceOwner===city&&(next===city||next.transitService===city.transitService||JSON.stringify(next.transitService)===JSON.stringify(city.transitService)))next.transitService=serviceOps.snapshot();
  const saved=JSON.stringify(next);
  localStorage.setItem(storeKey,saved);if(!editSaving&&(next!==city||replacing))CH.clear(constructionHistory,'已切换存档或修改市政设置');lastStored=saved;recoveryRaw=null;updateRawExport();reportSaveProblem('');return true;
 }catch(e){
  const quota=CitySaveSlots.isQuotaError(e);
  reportSaveProblem(quota
   ?'浏览器本机存储空间不足，原存档未被覆盖。请先导出要保留的进度，再腾出空间后重试。'
   :'保存失败：浏览器无法写入本机存档，请先导出 JSON。');
  return false;
 }
}
window.addEventListener('storage',e=>{
 if((e.key===storeKey||e.key===null)&&e.newValue!==lastStored)checkCanSave();
});
function notify(msg,bad=false){$('notice').textContent=msg;$('notice').classList.toggle('bad',bad);clearTimeout(notify.timer);if(msg)notify.timer=setTimeout(()=>{$('notice').textContent=''},5300)}
function loadCity(){
 if(scenarioRunner)return stateStore.make();
 try{lastStored=localStorage.getItem(storeKey);}catch{return starter();}
 if(lastStored===null)return starter();
 try{return stateStore.restore(JSON.parse(lastStored));}
 catch{recoveryRaw=lastStored;return starter();}
}
city=loadCity();
function changeCity(s){if(batch)return false;if(!save(s,true))return false;city=s;comparison=null;draft=[];surveyPoints=[];crossingFocus=null;crossingPair=null;driveProbe={ids:[],direction:'there'};selected={};playing=false;flowKey='';flowClock=0;showTools();$('auto').setAttribute('aria-pressed','false');$('auto').textContent='▶';refresh();return true;}
const help={roadSection:'点现有普通地面道路选分段点；每侧至少 22 m。可微调里程后再审核，不会重铺或增加停车位。',crossing:'查看立体交会、真实节点与地表高程。只读；不能把视觉重叠当成道路相接。',survey:'点击地图测量海拔、地权和坡度。第二点显示两点间的直线剖面；第三点开始新测量。不会施工或扣款。',driveReview:'点选两个真实路口或道路端点，分别查看驾车去程与返程。仅测试目前路网，不扣款、不推进月份。',gridLife:'建发电、水处理、泵站或储备。实体设施接入同类型管线才可用；泵站、净水和污水处理还需要真实电力。',campusLife:'在大学区内建设绑定的大学主楼，再放置配套。校内设施须与大学主楼有实际步行连通，且有合格工作人员。',parkLife:'先画特别公园区；在右侧公园管理启用。建入口，铺数段相通步道，再在步道旁放设施。各项施工均可先放入批量蓝图。',landTitle:"点击地块查看报价，只有与已拥有地块共享边的地块可买。购买也能加入批量蓝图，再接着规划施工。",social:"墓园与火葬场承接真实死亡事件；家庭和养老设施提供有限名额，研究所需要可通勤的合格工作人员。",industry:"先划一个特别产业区，再把采集站、加工厂或仓库建在该区内。加工和出货要用接通的道路、工人、以及必要的水电。",earth:"选择整地方式，指向地图看报价，点击加入蓝图。现有道路、轨道、已开发地块、水域及保护山脊不会被改动。",taxiDepot:"出租车队须有普通道路出入口。有限车辆要先到乘客处接人，再沿合法路线送达；右侧公共交通运营可试叫一辆。",careBuild:"消防队需要装备补给；诊所处理急症，重症按可达道路转到医院，社区中心只为可达住区提供有限走访。",justiceBuild:"建设后由警务、法院和监狱分别处理不同阶段。设施要有普通道路；市政厅可切换政策。返回右侧图层查看拥堵在哪一环。",schoolBuild:'选校种，在普通道路或人行道旁选一块陆地。学位有限，学生必须有通学路线；推进一月才更新实际入学。',active:'选择步行道、自行车道或人行天桥，再点起终点。立体天桥两端要能走到地面，不能作为机动车捷径。也可以用试走检查真正可达。',parking:'普通道路自带有限路侧位，私家车按同一到达节点找位，公交和货车不占位。选择建造、调整收费或安排换乘专用位。别让收费车库挡住路面或占到旧地块。',junction:'点地图上的路口，再选择驶入方向。勾选要禁止的出口；应用后先审核蓝图，不会直接改路。转向规则影响汽车、货车和道路公交，不影响步行。',utility:'选水管或电线，沿地面点起点和终点；同类线相交即接通。可建独立支线，水电不会互串。首次编辑每一类网络会启用真实供给。',station:'先建有道路接驳的车站、港口、机场或车辆段。码头和船坞需要岸边，机场需要完整的陆地跑道。',track:'选地面铁路、地铁或电车轨道，在地图点起点和终点；端点贴近已有轨道、对应站点或车辆段才能接通。地面铁路可接东西边界口。',line:'选择运输方式和站点，依次加入。铁路、地铁、电车需要接通对应车辆段；轮渡和货轮必须有连续水域；飞机可选图外航点。',district:'选择独立特别分区，先打开资源图层找合适位置，然后点至少三个角。资源与运输条件共同决定产出。',signal:'点路口切换信号，或自定东西向时间配额、周期与相位。提高某向配额会压缩另一向；下游没空间时，绿灯也不会放行。',road:'直线点起终点；曲线依次点起点、控制点、终点。可分别调起终点高程。红色预览不可建设，选择「不吸附」可自由落点。',upgrade:'先选新断面，再点击现有同类型道路。单行方向按原路绘制方向。',bus:'按发车顺序在普通道路上点至少两个站，可选路口或路段中间。系统沿可行车方向闭环，遇单行须有回程。',frontage:'选两点自动沿相连普通街道，或点对角框选区域内的街道。可选侧向、纵深、密度。方框不生成独立分区；跳过的位置会显示首个阻挡原因。',polygon:'在地图点至少三个角，完成后按按钮或 Enter。区域不限栅格，地块仍需接近地面道路才能成长。',service:'选择设施，再点地图放置；设施须靠近可服务道路。可在此调服务预算，右侧图层检查实际覆盖。',inspect:'点道路、设施或分区看属性。高架与地面叠在一起时，可用图层辅助识别。',erase:'点击一段道路，确认后才拆除。相交分段有独立路段，断开的公交会暂停。'};
const toolNames={roadSection:'道路分段',crossing:'道路交会剖面',driveReview:'驾车试路',gridLife:'水电设施',campusLife:'大学校园',parkLife:'公园步道',active:'慢行设施',parking:'停车设施',junction:'路口规则',utility:'水电线路',station:'枢纽设施',track:'轨道',line:'运输线路',district:'特别分区',signal:'交通信号',road:'道路',upgrade:'道路改造',bus:'公交线路',frontage:'沿街分区',polygon:'多边形分区',service:'公共服务',inspect:'查阅',erase:'拆除'};
const WB_ACTIONS={employment:'检查附近空缺与居民技能，优先增加他们可以到达的岗位。',commute:'检查住区与岗位之间的断路、单行和换乘，优先恢复一条往返通路。',housing:'查看就业工资和市场账本，增加平价住宅与必需品的稳定供给。',environment:'把高噪声装卸区与住宅隔开，改善污废处理。',amenities:'先检查水电，再补近处可达、未超载的学校、诊所或绿地。',safety:'检查消防、医疗与警务覆盖，以及附近的未处理事件。'};
const WB_COMPONENTS={employment:'就业稳定',commute:'通勤可达',housing:'生活负担',environment:'污染与噪声',amenities:'设施便利',safety:'社区安全'};
const wellNumber=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:1});
const wellNum=x=>wellNumber.format(Number.isFinite(x)?x:0);
let wellMarkerCache=null;
function wellbeingTone(v){return v>=70?'#7ae6a0':v>=50?'#ffd172':'#f78b74';}
function wellbeingMarkers(){
 const r=WB.report(city.wellbeing),short=$('wellbeing-map-score').value==='satisfaction';
 if(wellMarkerCache?.source===r.byLot&&wellMarkerCache.short===short)return wellMarkerCache.points;
 const points=Object.values(r.byLot||{}).filter(q=>q.population>0).map(q=>({id:q.id,x:q.x,y:q.y,population:q.population,color:wellbeingTone(short?q.satisfaction:q.happiness),value:short?q.satisfaction:q.happiness,arrow:q.migration?.exitResidents>0}));
 wellMarkerCache={source:r.byLot,short,points};return points;
}
function wellbeingReason(q){
 const raw=q?.reason||q?.reasons?.[0],labels=WB.REASONS||{};
 return (raw&&(labels[raw]||WB_COMPONENTS[raw]||raw))||'暂无持续压力';
}
function wellbeingBuildingInfo(lot){
 const q=WB.report(city.wellbeing).byLot?.[lot.id],move=city.wellbeingApplied?.byLot?.[lot.id];
 if(!q)return [];
 return [['当月满意度／长期幸福度',wellNum(q.satisfaction)+' / '+wellNum(q.happiness)],['主要生活压力',clean(wellbeingReason(q))],
  ...(move?[['因长期趋势而追加的人口调整',(move.extra>0?'+':'')+wellNum(move.extra)+' 人']]:[])];
}
function selectWellbeingLot(id){
 const q=WB.report(city.wellbeing).byLot?.[id];if(!q)return;
 const chooser=$('wellbeing-lot');
 if(![...chooser.options].some(x=>x.value===id))chooser.add(new Option('住区 '+id+' · 直接定位',id));
 chooser.value=id;focusView(q.x,q.y,1.45);selected={lot:id};renderWellbeingDetail();renderDetails();
}
function renderWellbeingDetail(){
 const r=WB.report(city.wellbeing),q=r.byLot?.[$('wellbeing-lot').value],t=$('wellbeing-inspect');
 if(!q){t.innerHTML='';return;}
 const d=q.details||{},v=q.migration||{},actual=city.wellbeingApplied?.byLot?.[q.id];
 t.innerHTML=lines([['当月满意度／长期幸福度',wellNum(q.satisfaction)+' / '+wellNum(q.happiness)],
  ['主要压力',clean(wellbeingReason(q))],['持续不佳',wellNum(q.badMonths)+' 月'],...Object.entries(WB_COMPONENTS).map(([k,label])=>[label,wellNum(q.components?.[k])+' / 100']),
  ['通勤估计',d.employed&&Number.isFinite(d.commuteMinutes)?wellNum(d.commuteMinutes)+' 分钟':'—'],['没有可达岗位的求职者',wellNum(d.unreachable)+' 人'],['工资用于住房及日常开支',Number.isFinite(d.burden)?wellNum(d.burden*100)+'%':'—'],
  ...(d.rentSupportPerResident?[['每人参考住房成本／补助后','¥'+wellNum(d.rentPerResident)+'／¥'+wellNum(d.rentAfterSupport)]]:[]),
  ['下月迁居压力',wellNum(v.exitResidents)+' 人迁出 / '+wellNum(v.inResidents)+' 人迁入'],
  ...(actual?[['本月较原增长趋势的净调整',(actual.extra>0?'+':'')+wellNum(actual.extra)+' 人']]:[])]);
 const advice=WB_ACTIONS[q.reason]||WB_ACTIONS[q.reasons?.find(k=>Object.hasOwn(WB_ACTIONS,k))];
 if(advice){const p=document.createElement('p');p.className='help';p.textContent=advice;t.append(p);}
}
function renderWellbeing(){
 const r=WB.report(city.wellbeing),t=r.totals||{},a=city.wellbeingApplied?.byLot||{},moved=Object.values(a),rows=Object.values(r.byLot||{}).filter(v=>v.population>0);
 $('wellbeing-status').textContent=r.month?'第 '+r.month+' 月 · '+wellNum(rows.length)+' 个住区样本':'推进一个月后按住区记录满意度。旧存档不会补算历史。';
 const weighted=k=>rows.reduce((n,v)=>n+(v[k]||0)*v.population,0)/Math.max(1,rows.reduce((n,v)=>n+v.population,0));
 $('wellbeing-summary').innerHTML=lines([['全城当月满意度',r.month?wellNum(t.satisfaction??weighted('satisfaction')):'—'],['全城长期幸福度',r.month?wellNum(t.happiness??weighted('happiness')):'—'],
  ['本月长期趋势额外调整',(moved.length?wellNum(moved.reduce((n,q)=>n+q.extra,0)):'0')+' 人'],['下月面临迁出压力',wellNum(rows.reduce((n,q)=>n+(q.migration?.exitResidents||0),0))+' 人']]);
 const mode=$('wellbeing-sort').value,sel=$('wellbeing-lot'),prior=sel.value;
 rows.sort((x,y)=>mode==='exit'?(y.migration?.exitResidents||0)-(x.migration?.exitResidents||0)||x.happiness-y.happiness:mode==='long'?x.happiness-y.happiness:x.satisfaction-y.satisfaction);
 sel.replaceChildren(...rows.slice(0,180).map(q=>new Option('住区 '+q.id+' · '+wellNum(mode==='long'?q.happiness:q.satisfaction)+' 分',q.id)));
 if(rows.slice(0,180).some(q=>q.id===prior))sel.value=prior;
 $('wellbeing-locate').disabled=!sel.value;renderWellbeingDetail();
 const trend=$('wellbeing-history');trend.replaceChildren();
 for(const h of (r.history||[]).slice(-8).reverse()){
  const p=document.createElement('li'),t=h.totals||h;p.textContent='第 '+h.month+' 月：满意度 '+wellNum(t.satisfaction)+'／长期幸福度 '+wellNum(t.happiness);trend.append(p);
 }
}
const aidDialog=$('housing-aid-dialog'),aidCap=$('housing-aid-cap');
 let aidProof=null;
 const aidKey=()=>JSON.stringify([city.month,city.housingAid.revision,city.network.cash,aidCap.valueAsNumber]);
 const aidAmount=n=>'¥'+format.format(n);
 function renderHousingLot(){
  const r=city.housingAid.last?.byLot?.[$('housing-aid-lot').value],q=r&&WB.report(city.wellbeing).byLot[r.id];
  const live=r&&city.civic.lots.find(l=>l.type==='residential'&&l.id===r.id);
  $('housing-aid-locate').disabled=!live||!q;
  $('housing-aid-lot-detail').innerHTML=r?lines([['实际发放／估算申请',aidAmount(r.paid)+'／'+aidAmount(r.requested)],
   ['住区受助前负担比',wellNum(r.pressure*100)+'%'],
   ...(q?[['每人参考住房成本／补助后','¥'+wellNum(q.details.rentPerResident)+'／¥'+wellNum(q.details.rentAfterSupport??q.details.rentPerResident)],
   ['本月住房负担分项',wellNum(q.components.housing)+' / 100']]:[]),
   ...(!live?[['地块状态','地块已经不在；历史付款仍保留']]:[])]):'';
 }
 function renderHousingAid(){
  const s=city.housingAid,q=s.last,select=$('housing-aid-lot'),prev=select.value;
  $('housing-aid-confirm').disabled=!aidProof||aidKey()!==aidProof||aidCap.valueAsNumber===s.cap||!!(pending||batch||saveConflict);
  $('housing-aid-actual').innerHTML=q?lines([['第 '+q.month+' 月实付',aidAmount(q.spend)],['当时额度／市库允许',aidAmount(q.cap)+'／'+aidAmount(q.cashLimit)],
   ['领取的住区／居民',q.paidLots+'／'+q.paidResidents],['未足额覆盖住区',q.cap?q.unfilled:'该月未启用']]):'<p>尚无可展示的付款记录。</p>';
  const hits=Object.values(q?.byLot||{}).sort((a,b)=>b.paid-a.paid||a.id.localeCompare(b.id));
  select.replaceChildren(...hits.map(r=>new Option(r.id+' · '+aidAmount(r.paid),r.id)));select.disabled=!hits.length;
  if(hits.some(r=>r.id===prev))select.value=prev;
  renderHousingLot();
  $('housing-aid-history').replaceChildren(...s.history.slice(-8).reverse().map(v=>{
   const li=document.createElement('li');li.textContent='第 '+v.month+' 月 · 实付 '+aidAmount(v.spend)+'／当时额度 '+aidAmount(v.cap)+' · '+v.paidLots+' 处住区';return li;
  }));
 }
 function resetAidPreview(){aidProof=null;$('housing-aid-comparison').replaceChildren();renderHousingAid();}
 $('housing-aid-open').onclick=()=>{
  aidCap.value=city.housingAid.cap;resetAidPreview();
  $('housing-aid-status').textContent='当前每月上限 '+aidAmount(city.housingAid.cap)+'。没有发放前不扣款。';aidDialog.showModal();
 };
 $('housing-aid-close').onclick=()=>aidDialog.close();
 aidCap.oninput=()=>{
  resetAidPreview();
  $('housing-aid-status').textContent='仅更改试用额度；市库和实际政策未变。';
 };
 $('housing-aid-preview').onclick=()=>{
  if(!aidCap.reportValidity())return;
  const last=WB.report(city.wellbeing),live=new Set(city.civic.lots.filter(l=>l.type==='residential'&&l.occupants>0).map(l=>String(l.id)));
  const q=HousingSupport.quote(aidCap.valueAsNumber,last,city.network.cash,live);
  const base=HousingSupport.quote(city.housingAid.cap,last,city.network.cash,live);if(!q||!base)return;
  aidProof=aidKey();
  $('housing-aid-status').textContent=last.month?'使用第 '+last.month+' 月观察样本与当前市库，只作固定条件比较。新入住、工资和新月余额会影响实付。':'尚未结算住房与工资，暂无可核对住区；可先保存下一期额度，不会预付。';
  $('housing-aid-comparison').innerHTML=lines([['可核对样本／达条件',q.observed+'／'+q.eligible],
   ['预计实付',aidAmount(base.spend)+' → '+aidAmount(q.spend)],['预计领款住区',base.paidLots+' → '+q.paidLots],
   ['预计未足额',base.unfilled+' → '+q.unfilled],['试用额度／受市库限制',aidAmount(q.cap)+'／'+aidAmount(q.cashLimit)]]);
  const list=document.createElement('ul');
  for(const r of Object.values(q.byLot).sort((a,b)=>b.pressure-a.pressure||a.id.localeCompare(b.id)).slice(0,6)){const li=document.createElement('li');li.textContent=r.id+' · 预计 '+aidAmount(r.paid)+'／申请 '+aidAmount(r.requested);list.append(li);}
  if(list.children.length)$('housing-aid-comparison').append(list);
  renderHousingAid();
 };
 $('housing-aid-confirm').onclick=()=>{
  if(pending||batch||!aidProof||aidKey()!==aidProof||!checkCanSave())return;
  const tr=structuredClone(city);
  if(!HousingSupport.configure(tr.housingAid,aidCap.valueAsNumber)||!save(tr)){
   $('housing-aid-status').textContent=saveError||'未更新住房额度。';return;
  }
  city=tr;refresh();resetAidPreview();$('housing-aid-status').textContent='已保存下一期额度；未扣款、未推进月份。';
 };
 $('housing-aid-lot').onchange=renderHousingLot;
 $('housing-aid-locate').onclick=()=>{
  const k=$('housing-aid-lot').value;if(!city.civic.lots.some(l=>l.id===k&&l.type==='residential'))return;
  aidDialog.close();setLayer('wellbeing');selectWellbeingLot(k);
 };
 $('wellbeing-show').onclick=()=>{showObserve('layers');setLayer('wellbeing');};
$('wellbeing-sort').onchange=renderWellbeing;
$('wellbeing-lot').onchange=renderWellbeingDetail;
$('wellbeing-map-score').onchange=()=>{wellMarkerCache=null;lastSignature='';setLayer('wellbeing');};
$('wellbeing-locate').onclick=()=>selectWellbeingLot($('wellbeing-lot').value);
const layers={soil:['历史土壤污染','越深的棕色代表较多的矿油残留；标记是真实存量位置，不代表当前排烟。可在产业供应链看治理。'],gridLife:['水电设施与稳供','设施标记显示发电、供水、调蓄、备用和处理功能。切换水网和电网图层可看实际供给。'],works:['道路养护与环卫','路面：绿为状态良好、黄为磨损、红为严重磨损。深色的建筑标记表示有待清运垃圾。'],campuses:['大学校园','学校、院系、宿舍、图书馆和实验楼。校内通路断开会影响招生和科研。'],parks:['公园规划','入口和设施须接进真实步道；亮色标记连接，游客必须能从城市走到入口。'],wellbeing:['满意度与幸福度','绿：70 分及以上，黄：50–69 分，珊瑚红：低于 50 分。可切换当月满意度和长期幸福度；点击住区查看原因。'],progress:["土地与科技","经营模式的新城须先购买相邻地块，再动土。科技树按可验证的经营里程碑和科研院所发放点数。老存档原施工范围保持不变。"],social:["市民照护与科研","显示墓园、火葬场、婴幼儿与产后照护中心、养老院和研究所。右侧可查经费、名额、等候与科研点。"],industry:["产业供应链","查看各区的开采、加工、仓储、外运和剩余资源。把采集、加工、仓库和市场用可以往返的道路串起来。"],earth:["海拔与坡度","5 米一条等高线。越密越陡，坡地可先整平；深色山脊受保护。土方可先列入蓝图，取消不扣款。"],serviceOps:["交通运营","读取各线路的容量、班距、待乘人次、车队成本和票款。出租车场按可达道路派车。"],labor:["就业与收入","住宅按就业比例显示颜色，企业点显示岗位是否空缺。右侧可区分交通不通、技能不符和岗位不足。"],care:["消防与医疗","地图显示消防、诊所、医院、社区中心和转诊等候点；绿色表示上月接受过社区走访的住宅。"],justice:["司法与市政","蓝色：调查。紫色：法院候审。橙色：待转送。地块上的点可在司法面板定位；路网单行和封路影响转送。"],schoolAccess:['学位与通学','圆点标出住区：绿色已入学，黄色有人候补，红色有需求但无人入学。校旁显示上月实际用位；切断道路会在下月重新分配。'],incidents:['应急事件','图标是待处理事件；点列表定位，事件优先级会改变有限服务如何派出。风险热区不是已发生事件。'],active:['步行与骑行','淡蓝为步行道，金色为天桥，绿色为自行车道。用「慢行」的试走功能检查连通。'],parking:['停车','P 表示公共场库，数字是已用／总位；红色已满，灰色未接通。小圆点是路侧位，蓝色队尾表示等待停车。'],connections:['对外连接','公路、铁路、港口和航空的城市外接点；铁路必须铺轨连到边界。'],resources:['自然资源','选特别分区类型后查看相应资源。'],districts:['特别分区','显示特别区边界及其用途。'],routes:['铁路、水运和航线','可查看有效线路和已建轨道、车辆段。'],none:['实景','鸟瞰地形、建筑、人车与道路。'],traffic:['道路交通','橙线：该方向正在排队。紫线：队尾堵住上游入口。用查阅工具点击道路查看停在哪、为什么。'],transit:['公共交通','青色标出有效公交线路；断线不发车。'],elevation:['高程／隧道','高架、桥梁与地下通道按高程显色。'],zones:['土地用途','住区、商业、办公与工业分色。'],land:['建设潜力','有道路、基础设施和服务的地块更容易升高密度。'],fire:['消防覆盖','由消防站经路网抵达；互不连通的道路不会跨河覆盖。'],police:['警务覆盖','由警务设施经道路提供。'],water:['供水覆盖','供水设施经道路计算覆盖；本版没有独立管线。'],power:['电力覆盖','电力设施经道路计算覆盖；本版没有独立电网。']};
const dedicatedCivicTypes=new Set(['fire','police','school','clinic']);
function civicTypes(){return C.SERVICE_TYPES||Object.fromEntries(Object.entries(C.SERVICES||{}).filter(([id])=>!dedicatedCivicTypes.has(id)));}
function serviceKeys(){let v=civicTypes();return Array.isArray(v)?v.map(x=>typeof x==='string'?x:x.id||x.type):Object.keys(v).length?Object.keys(v):['fire','police','water','power'];}
for(let k of serviceKeys())if(!layers[k])layers[k]=[(serviceNames[k]||k)+'覆盖','沿可达道路计算服务覆盖，地块得分可用查阅工具查看。'];
layers.water[1]='蓝线是水管。连接到供水源且有余量才供水；独立网络未启用时保留旧存档供水方式。';
layers.power[1]='金线是电网。异种线路不串联，断开后影响实际地块。';
const layerGroups={
 '总览与规划':['progress','industry','earth','none','zones','districts','elevation','resources'],
 '出行与对外连接':['serviceOps','traffic','transit','routes','parking','active','connections'],
 '水电与环境':['gridLife','water','power','sewage','waste','soil','pollution','noise'],
 '市政与生活':['works','campuses','parks','wellbeing','social','labor','care','justice','schoolAccess','incidents','services','fire','police','health','education','clinic','school','park','library','plaza','logistics']
};
const grouped=new Set();
function layerOptions(keys){return keys.filter(k=>Object.hasOwn(layers,k)&&!grouped.has(k)).map(k=>{grouped.add(k);return '<option value="'+k+'">'+layers[k][0]+'</option>';}).join('');}
$('layer').innerHTML=Object.entries(layerGroups).map(([name,keys])=>{const x=layerOptions(keys);return x?'<optgroup label="'+name+'">'+x+'</optgroup>':'';}).join('')+
 (Object.keys(layers).some(k=>!grouped.has(k))?'<optgroup label="其他服务">'+layerOptions(Object.keys(layers))+'</optgroup>':'');
const directLayers=CityBuildPalette.mountLayers($('layer'),$('layer-palette'),$('layer-shortcuts'));
CityBuildPalette.decorateTools($('tools'));
let commuteModel=null,commuteMap=null,commuteInputs=null,serviceBase=null,commuteLast=[],commuteId=0,commuteSchedule=new Map(),commuteDirect=new Map(),commutePairs=new Map(),commuteHistory=new Map();
const justiceStage={investigation:"调查中",court:"等待审理",transfer:"等待转送"};
let effective=null,careSnapshot=null,justiceCaseCost=0,justiceSnapshot=null,civicEventLoss=0,eventRisk=null,batch=null,buildDepth=0;
// Compare two non-scenery layers without changing the saved default.
const recentLayers=[];
const sceneLayers=new Set(['none','works','wellbeing','elevation']);
function paintLayerTools(){
 for(const b of $('layer-shortcuts').querySelectorAll('[data-quick-layer]'))b.setAttribute('aria-pressed',String(layer===b.dataset.quickLayer));
 const target=recentLayers.find(k=>k!==layer),compare=$('layer-compare'),scenery=$('layer-scenery');
 compare.disabled=!target;compare.textContent=target?'对照：'+layers[target][0]:'暂无另一图层';
 scenery.disabled=layer==='none';
 const unsupported=mode3d&&!sceneLayers.has(layer);
 $('layer-view-note').hidden=$('layer-use-2d').hidden=!unsupported;
}
for(const b of $('layer-shortcuts').querySelectorAll('[data-quick-layer]'))b.onclick=()=>setLayer(b.dataset.quickLayer);
$('layer-compare').onclick=()=>{const target=recentLayers.find(k=>k!==layer);if(target)setLayer(target);};
$('layer-scenery').onclick=()=>setLayer('none');
$('layer-use-2d').onclick=()=>{switchScene(false);canvas.focus({preventScroll:true});canvas.scrollIntoView({block:'nearest'});};
function setLayer(k){
 if(!Object.hasOwn(layers,k))return;
 if(k!=='none'){
  const old=recentLayers.indexOf(k);if(old>=0)recentLayers.splice(old,1);
  recentLayers.unshift(k);recentLayers.splice(2);
 }
 layer=k;paintLayerTools();$('layer').value=k;directLayers.paint(k);$('legend').textContent=layers[k][1];$('flow-panel').hidden=!['traffic','parking'].includes(k);if(metrics.graph)paintCoverage();$('commute-panel').hidden=k!=='transit';if(k==='transit'){commuteFill();renderCommute();}if(k==='incidents')renderCivicEvents();$('education-panel').hidden=k!=='schoolAccess';if(k==='schoolAccess')renderEducation();$('justice-panel').hidden=k!=='justice';if(k==='justice')renderJustice();$('care-panel').hidden=k!=='care';if(k==='care')renderCare();$('labor-panel').hidden=k!=='labor';if(k==='labor')renderLabor();$('service-ops').hidden=k!=='serviceOps';if(k==='serviceOps'){fillServiceOps();renderServiceOps();}if(k==='earth')renderEarthInfo();$('earth-panel').hidden=k!=='earth';$('industry-panel').hidden=k!=='industry';if(k==='industry')renderIndustry();$('social-panel').hidden=k!=='social';if(k==='social')renderSocial();$('progress-panel').hidden=k!=='progress';if(k==='progress')renderProgress();$('wellbeing-panel').hidden=k!=='wellbeing';if(k==='wellbeing')renderWellbeing();}
const admissionStage=$('admission-stage'),admissionMode=$('admission-mode'),admissionBottleneck=$('admission-bottleneck');
for(const [key,v] of Object.entries(Q.TYPES))admissionStage.add(new Option(v.name,key));
for(const [key,v] of Object.entries(Q.ADMISSION))admissionMode.add(new Option(v.name,key));
$('layer').onchange=e=>setLayer(e.target.value);setLayer(Object.hasOwn(layers,prefs.overlay)?prefs.overlay:'none');
function lines(entries){return entries.map(([k,v])=>'<div class="line"><span>'+k+'</span><span>'+v+'</span></div>').join('');}
function stats(){
 if(layer==='wellbeing')renderWellbeing();
 const t=metrics.totals||{};renderContracts();renderCivicEvents();if(layer==='schoolAccess')renderEducation();if(layer==='justice')renderJustice();if(layer==='care')renderCare();if(layer==='labor')renderLabor();if(layer==='earth')renderEarthInfo();if(layer==='industry')renderIndustry();if(layer==='social')renderSocial();if(layer==='progress')renderProgress();$('event-status').textContent=[incident.name,incident.detail].filter(Boolean).join(' · ');
 showBudgetSignal();
 $('cash').textContent='¥'+format.format(city.network.cash);$('pop').textContent=format.format(t.population||0);
 $('jobs').textContent=format.format(t.jobs||0);const net=forecast?.net??(t.net||0);
 $('net').textContent=(net>0?'+':'')+'¥'+format.format(net);$('month').textContent='第 '+city.month+' 月';
 const u=utilityMetrics?.types||{};
 $('regional').innerHTML=lines([['水网',u.water?.managed?u.water.connectedLots+' 地块':'兼容供水'],['电网',u.power?.managed?u.power.connectedLots+' 地块':'兼容供电'],['铁路等客运',(transitMetrics?.total?.passengers||0)+' 人'],['对外到货／交付',format.format(cargoNumbers().arrivedImports||0)+' / '+format.format(cargoNumbers().paidExports||0)+' 单位'],['公路外接',cargoGateways.filter(x=>x.mode==='road'&&x.connected).length+' / '+M.gates(mapId).length],['在途货运',format.format(cargoNumbers().inFlight||0)+' 单位'],['特别区岗位',format.format(districtMetrics?.total?.jobs||0)]]);
 $('summary').innerHTML=lines([['道路',city.network.edges.length+' 段'],['税率',city.finance.tax+'%'],['营运补助','¥'+format.format(forecast?.balance?.isNeutral?grant:(forecast?.balance?.starter||0)+(forecast?.balance?.serviceMatch||0))+' / 月'],['未偿借款','¥'+format.format(city.finance.debt)],['分区',city.civic.zones.length+' 片'],['服务',city.civic.services.length+' 处'],['公交',(effective||city.network).buses.filter(b=>!b.broken).length+' 条运营'],['跨河通勤',format.format(trafficStats.cross)+' 人 / 月'],['未通达岗位',format.format(trafficStats.unserved)+' 人 / 月'],['步行／骑行',format.format(trafficStats.walkers||0)+' / '+format.format(trafficStats.cyclists||0)+' 人 / 月']])+(comparison?'<p class="help">'+comparison+'</p>':'');
}
function contractInputs(){const t=metrics.totals||{},s=metrics.services||{},workers=trafficStats.drivers+trafficStats.walkers+trafficStats.busRiders+(trafficStats.railRiders||0)+(trafficStats.cyclists||0)+trafficStats.unserved;return {population:t.population,developed:t.developedLots,access:workers?100*(workers-trafficStats.unserved)/workers:0,buses:(effective||city.network).buses.filter(b=>!b.broken).length,busRiders:trafficStats.busRiders,fire:(s.fire?.coverage||0)*100,police:(s.police?.coverage||0)*100,waterLots:utilityMetrics?.types?.water?.managed?utilityMetrics.types.water.reliableLots:0,powerLots:utilityMetrics?.types?.power?.managed?utilityMetrics.types.power.reliableLots:0,regionalPassenger:(transitMetrics?.total?.inbound||0)+(transitMetrics?.total?.outbound||0)+(regional?.visitors||0),regionalCargo:(cargoNumbers().arrivedImports||0)+(cargoNumbers().paidExports||0),districtGoods:districtMetrics?.total?.goods,processed:Object.values(econ?.lots||{}).filter(z=>z.zone==='industrial'&&z.sector!=='urban_farms').reduce((n,z)=>n+Object.values(z.output||{}).reduce((a,b)=>a+b,0),0)};}
function renderContracts(){
 const r=Contracts.report(city.contracts,contractInputs());
 $('contracts').innerHTML=r.map(d=>'<div class="contract"><b>'+(d.done?'✓ ':'')+d.title+'</b><p>'+d.checks.map(o=>o.name+' '+o.current+' / '+o.target+o.unit).join(' · ')+'</p><p>'+(d.done?'已领建设拨款':'达标发放')+' ¥'+format.format(d.reward)+'</p></div>').join('');
 const hist=(city.history||[]).slice(-6);
 $('history').innerHTML=hist.length?'<table class="history"><tr><th>月</th><th>人口</th><th>结余</th><th>公交</th></tr>'+hist.map(r=>'<tr><td>'+r.month+'</td><td>'+r.pop+'</td><td>'+r.net+'</td><td>'+r.bus+'</td></tr>').join('')+'</table>':'<p class="help">推进一月后查看记录。公交为模拟通勤人次，拨款不计入经营结余。</p>';
}
function htmlSel(name,label,values){return '<label class="field">'+label+'<select id="'+name+'">'+Object.entries(values).map(([k,v])=>'<option value="'+k+'" '+(String(opts[name])===k?'selected':'')+'>'+v+'</option>').join('')+'</select></label>'}
function checkbox(name,label){return '<label class="check"><input id="'+name+'" type="checkbox" '+(opts[name]?'checked':'')+'>'+label+'</label>'}
function value(name,label,min,max){return '<label class="field">'+label+'<input id="'+name+'" type="number" min="'+min+'" max="'+max+'" step="1" value="'+opts[name]+'"></label>'}
function listOptions(obj){return Object.fromEntries(Object.entries(obj).map(([id,value])=>[id,value.name]));}
function clean(value){return String(value).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));}
function hasRoad(p,r=85,n=effective||city.network){return !!N.snap({nodes:[],edges:n.edges.filter(e=>e.kind==='road')},{x:p.x,y:p.y,z:0},r,true);}
const transitRoadCache=new WeakMap();
function transitRoadProof(p,r,net=effective||city.network){
 let info=transitRoadCache.get(net);
 if(!info||info.next!==net.next||info.edges!==net.edges){
  info={next:net.next,edges:net.edges,lookup:TransitAccess.create(net,onLand)};transitRoadCache.set(net,info);
 }
 return info.lookup(p,Math.min(112,Math.max(58,(Number(r)||16)*2.7)));
}
function transitOpts(net=effective||city.network){
 const proof=(p,r)=>transitRoadProof(p,r,net);
 return {water:N.water,isBuildable:onLand,width:1200,height:800,mapId,centerline:N.river,river:N.river,roadAccess:(p,r)=>proof(p,r).ok,roadEvidence:proof};
}
function districtOpts(net=effective||city.network){const stations=city.transit.stations;return {...transitOpts(net),transit:city.transit,waterAt:p=>U.isManaged(city.utilities,'water')?U.at(utilityMetrics,'water',p):1,powerAt:p=>U.isManaged(city.utilities,'power')?U.at(utilityMetrics,'power',p):1,roadAccess:(p,r)=>hasRoad(p,Math.min(76,Number(r)||58),net),seaports:stations.filter(s=>s.type==='cargoPort'||s.type==='ferryTerminal'),airports:stations.filter(s=>s.type==='airport'||s.type==='cargoAirport')};}
let turnNode=null,turnEnter=null,movingService=null;
function showTools(){const v=withBuildCity(()=>showToolsWork());placementOptions();renderEditActions();paintQuickBuild();return v;}
function showToolsWork(){
 $('tools').querySelectorAll('[data-tool]').forEach(b=>{b.classList.toggle('active',b.dataset.tool===tool);b.setAttribute('aria-pressed',b.dataset.tool===tool);});
 const chosen=$('tools').querySelector('[data-tool].active');
 $('tool-current-name').textContent=chosen?.textContent.trim()||toolNames[tool]||'设施调整';
 let s='';
 if(['road','upgrade'].includes(tool)){
  const profile=N.profiles[opts.profile],dedicated=N.crossSection({...profile,oneway:opts.oneway||profile.oneway,bus:true}).busOffsets.length;
  if(!dedicated)opts.bus=false;
  s=htmlSel('profile','道路断面',Object.fromEntries(Object.entries(N.profiles).map(([k,v])=>[k,v.name])))+checkbox('oneway','单向通行：起点 → 终点')+(tool==='upgrade'&&opts.oneway?checkbox('flip','单行方向反转'):'' )+(dedicated?checkbox('bus','预留 '+dedicated+' 条公交专用车道'):'<p class="help">公交专用道需在同一方向保留普通车道；可改用单向或更宽的普通道路。</p>');
 }
 if(tool==='road'){
  const advanced=$('road-advanced')?.open?' open':'';
  s+=htmlSel('shape','铺设方式',{line:'任意角度直线',curve:'自由曲线（控制点）',switchback:'多点山路（分段标高）'})+
   htmlSel('roadPackage','随道路一起施工',{off:'只修路',frontage:'修路＋沿街分区',full:'修路＋水电＋沿街分区'})+
   (opts.roadPackage!=='off'?htmlSel('roadPackageZone','新路两侧用途',labels)+'<p class="help">配套与道路同一张报价；地权、余额或接入不足时整包不施工。</p>':'')+
   '<div class="row road-height-presets" aria-label="道路高程预设"><button id="ground">地面</button><button id="bridge">桥 +18 m</button><button id="tunnel">隧道 −16 m</button><button id="grade">上坡 0→18</button></div>'+
   '<details id="road-advanced"'+advanced+'><summary>精调方向、高程与吸附</summary>'+
   (opts.shape==='line'?htmlSel('roadBearing','直线方向',{free:'任意角度',diag:'每 45° 对齐',ortho:'每 90° 对齐'}):'')+
   '<div class="row">'+value('startZ','起点高程 m',-70,70)+value('endZ',opts.shape==='switchback'?'下一个点高程 m':'终点高程 m',-70,70)+'</div>'+checkbox('snap','吸附到同层路口／路段')+'</details>';
 }
 if(tool==='roadSection')s='<p id="road-section-summary" class="help" role="status"></p><label class="field">距原起点的沿路里程 m<input id="road-section-distance" type="number" step="any" min="0" required></label><div class="row"><button type="button" id="road-section-review">审核道路分段</button><button type="button" id="road-section-reset">清除选择</button></div>';
 if(tool==='frontage')s=htmlSel('frontageMode','选择方式',{route:'两点自动沿路',waypoints:'经指定街道（多点）',region:'框选区域内街道',rezone:'改划未开发地块'})+htmlSel('zone','用地',labels)+htmlSel('density','容许密度',{1:'低密 · 低层',2:'中密 · 多层',3:'高密 · 塔楼'})+(opts.frontageMode!=='rezone'?value('depth','纵深 m',18,72)+htmlSel('side',opts.frontageMode==='region'?'相对于道路铺设方向':'相对于画线前进方向',{both:'双侧',left:'左侧',right:'右侧'}):'');
 if(tool==='active'){
  s=htmlSel('activeAction','慢行操作',{build:'建设慢行设施',walk:'试走步行',stepFree:'无台阶通行对比',bike:'试走骑行',bikeCommute:'骑行通勤评估（往返）'});
  if(opts.activeAction==='build')s+=htmlSel('activeType','设施种类',Object.fromEntries(Object.entries(A.TYPES).map(([k,v])=>[k,v.name])))+
   (opts.activeType==='bridge'?htmlSel('activeApproach','接入方式',{stairs:'楼梯过街天桥',ramp:'普通坡道步行桥（可跨水）',stepFree:'无台阶长坡桥（最大纵坡 1:12）'})+value('activeHeight','桥面高程（米）',6,24):'');
 }
 if(tool==='parking'){
  const variants=Object.fromEntries(Object.entries(P.LOTS).map(([k,v])=>[k,v.label+' · '+v.slots+' 位']));
  s=htmlSel('parkingMode','停车设施操作',{build:'新建停车场／车库',price:'调整已建设施收费',reserve:'安排换乘专用位'});
  if(opts.parkingMode==='build')s+=htmlSel('parkingType','设施规格',variants);
  if(opts.parkingMode==='reserve'){
   s+=htmlSel('parkingShare','停车位如何分给两类车辆',{shared:'全部共享（默认）','0':'0% 换乘 · 全部普通停车','25':'25% 换乘专用','50':'50% 换乘专用','75':'75% 换乘专用','100':'100% 换乘专用'});
   s+='<p class="help">点击地图上的停车场可先看位数，再确认。专用位不借给另一类车；会影响下月通勤以及重新计算的实时车辆。不改收费。</p>';
  }else s+=value('parkingFee','停车每次收费 ¥',0,12);
  if(opts.parkingMode==='build'){const v=P.LOTS[opts.parkingType];s+='<p class="help">造价 ¥'+format.format(v.cost)+' · 养护 ¥'+v.monthly+'／月'+(v.entry?' · 入口间隔 '+v.entry+' 模拟秒':'')+'。收费影响车位选择和出价意愿；抽样收费不直接计入月度财政。</p>';}
 }
 if(tool==='signal'){
  s=htmlSel('signalAction','信号操作',{switch:'切换信号开关',timing:'自定配时',busPriority:'公交接近时延长现有绿灯'});
  if(opts.signalAction==='busPriority')s+=htmlSel('signalPriority','公交优先策略',{on:'启用 · 最多延长 2.4 秒',off:'关闭优先，保留配时'})+'<p class="help">点选已有信号。只在同方向绿灯将尽、公交接近且下游有空位时延长，每次绿灯最多一次；保留全红和冲突检查。可试跑，对其他方向的影响不保证总是减少。</p>';
  if(opts.signalAction==='timing')s+=value('signalEW','东西向时间配额 %',20,80)+value('signalCycle','全周期（秒）',12,80)+value('signalOffset','相位提前（秒）',-80,80);
 }
 if(tool==='gridLife'){
  const d=GR.TYPES[opts.gridAsset];s=htmlSel('gridAsset','水电设施',listOptions(GR.TYPES))+'<p class="help">造价 ¥'+format.format(d.cost)+' · 养护 ¥'+format.format(d.monthly)+'／月</p>';
 }
 if(tool==='utility')s=htmlSel('utilityType','线路类型',{water:'供水管网',power:'输配电网'})+htmlSel('utilityShape','线路画法',{straight:'两点直线',waypoints:'手动拐点'})+checkbox('utilitySnap','吸附同类线路')+'<p class="help">首段实际建设会启用该类型独立供给；先检查旧有主线。</p>';
 if(tool==='station')s=htmlSel('stationType','枢纽与配套',listOptions(T.FACILITIES))+'<p class="help">造价 ¥'+format.format(T.FACILITIES[opts.stationType].cost)+' · 月费 ¥'+format.format(T.FACILITIES[opts.stationType].monthly)+'</p>';
 if(tool==='track')s=htmlSel('trackMode','轨道类别',listOptions(Object.fromEntries(Object.entries(T.MODES).filter(([,m])=>m.track))))+(opts.trackMode==='metro'?'<p class="help">地下标准标高 −12 m</p>':'<div class="row">'+value('trackStart','起点高程 m',0,50)+value('trackEnd','终点高程 m',0,50)+'</div>');
 if(tool==='line')s=htmlSel('transitMode','运输方式',listOptions(T.MODES));
 if(tool==='district')s=htmlSel('districtType','特别分区用途',listOptions(D.TYPES));
 if(tool==='campusLife'){
  const q=city.campus.campuses;
  if(!q.some(x=>x.districtId===opts.campusDistrict))opts.campusDistrict=q[0]?.districtId||'';
  s=q.length?htmlSel('campusDistrict','施工校区',Object.fromEntries(q.map(x=>[x.districtId,'大学区 '+clean(x.districtId)])))+
    htmlSel('campusAsset','校园配套',listOptions(CL.ASSETS)):'<p class="help">先绘制大学区，在区内建大学主楼，再从右侧大学管理启用。</p>';
 }
 if(tool==='parkLife'){
  const list=parkZones().filter(z=>city.parks.parks.some(q=>q.districtId===z.id));
  if(!list.some(z=>z.id===opts.parkDistrict))opts.parkDistrict=list[0]?.id||'';
  s=list.length?htmlSel('parkDistrict','施工公园',Object.fromEntries(list.map(z=>[z.id,'公园 '+clean(z.id)])))+
   htmlSel('parkMode','建设类型',{asset:'地面设施或入口',path:'绘制公园步道'})+
   (opts.parkMode==='path'?htmlSel('parkPath','步道类别',listOptions(PL.PATHS)):htmlSel('parkAsset','公园设施',listOptions(PL.ASSETS))):
   '<p class="help">请先用「特别分区 → 公园区」画边界，再在右侧「公园管理」启用。</p>';
 }
 if(tool==='social'){
  const q=R.TYPES[opts.socialType];
  s=htmlSel('socialType','市民服务设施',listOptions(R.TYPES))+'<p class="help">造价 ¥'+format.format(q.cost)+' · 额定 '+q.capacity+' · 月费 ¥'+format.format(q.monthly)+'</p>';
 }
 if(tool==='industry'){
  const q=X.MODULES[opts.industryKind];
  s=htmlSel('industryKind','产业设施',listOptions(X.MODULES))+'<p class="help">基准造价 ¥'+format.format(q.cost)+' · '+q.jobs+' 个基准岗位；随产业类型而变</p>';
 }
 if(tool==='earth'){
  s=htmlSel('earthMode','整地方式',listOptions(F.TOOLS))+value('earthRadius','笔刷半径 m',16,96)+
   (opts.earthMode==='level'?value('earthTarget','平台海拔 m',-30,160):opts.earthMode==='smooth'?value('earthSmooth','平滑强度 %',1,100):value('earthAmount','高度变化 m',1,26));
 }
 if(tool==='careBuild'){
  const q=K.TYPES[opts.careType];
  s=htmlSel('careType','服务设施种类',listOptions(K.TYPES))+'<p class="help">造价 ¥'+format.format(q.cost)+' · 基准月费 ¥'+format.format(q.monthly)+'</p>';
 }
 if(tool==='justiceBuild'){
  const q=J.TYPES[opts.justiceType];
  s=htmlSel('justiceType','市政设施种类',listOptions(J.TYPES))+
   '<p class="help">造价 ¥'+format.format(q.cost)+' · 月费 ¥'+format.format(q.monthly)+'</p>';
 }
 if(tool==='schoolBuild'){
  const q=Q.TYPES[opts.schoolType];
  s=htmlSel('schoolType','学校种类',listOptions(Q.TYPES))+value('schoolFunding','初始运营经费 %',0,100)+
   '<p class="help">'+q.capacity+' 个标准学位 · 积满 '+q.duration+' 个游戏月完成学段 · 最大步行 '+q.range+' m · 造价 ¥'+format.format(q.cost)+'</p>';
 }
 if(tool==='serviceMove'){
  const site=city.civic.services.find(x=>x.id===movingService);
  s=site?'<p class="help">正在迁移 '+clean(C.SERVICES[site.type].name)+' '+clean(site.id)+'。点地图选新址，审核后才迁移。</p>':'<p class="help">原设施不在当前城市或蓝图内。</p>';
  s+='<div class="row"><button id="service-move-source" type="button"'+(site?'':' disabled')+'>回到原址</button><button id="service-move-cancel" type="button">退出迁移</button></div>';
 }
 if(tool==='service')s=htmlSel('service','服务种类',Object.fromEntries(serviceKeys().map(k=>[k,serviceNames[k]||k])))+'<label class="field">运营预算 %<input type="number" id="service-budget" min="25" max="150" step="5" value="'+(city.civic.budgets?.[opts.service]??100)+'"></label>';
 $('options').innerHTML=s;const locked=featureFor(tool).map(key=>G.checkFeature(city.progression,key)).find(q=>!q.ok);$('tool-help').textContent=(help[tool]||'')+(locked?' '+locked.reason:'');
 if($('service-move-cancel'))$('service-move-cancel').onclick=()=>leaveServiceMove();
 if($('service-move-source'))$('service-move-source').onclick=()=>withBuildCity(()=>{
  const q=city.civic.services.find(x=>x.id===movingService);if(q)focusView(q.x,q.y,1.25);
 });
 $('options').querySelectorAll('select,input').forEach(el=>el.addEventListener('change',()=>{if(pending&&el.id!=='service-budget'&&continuousPlan(pending))adoptPending(false);if(batch?.roadChain&&['profile','shape','startZ'].includes(el.id)){batch.roadChain=null;draftGesture=null;}if(el.id==='road-section-distance'){if(el.value!==''&&el.valueAsNumber>=0&&Number.isFinite(el.valueAsNumber))withBuildCity(()=>roadSectionSet(el.valueAsNumber));return;}if(el.id==='service-budget'){if(batch||pending){showTools();return notify('经营预算不属于施工蓝图，请先完成当前批次',true);}CH.clear(constructionHistory,'已修改公共服务预算');renderEditActions();C.setBudget(city.civic,opts.service,+el.value);refresh();save();return}opts[el.id]=el.type==='checkbox'?el.checked:el.type==='number'?N.clamp(+el.value,+el.min,+el.max):el.value;if(el.id==='service'){showTools();setLayer(opts.service)}
 if(el.id==='profile'||el.id==='oneway'||el.id==='signalAction'||el.id==='parkingMode'||el.id==='parkingType'){showTools();hintDraft();$(el.id)?.focus({preventScroll:true});}
 if(['industryKind','socialType','gridAsset'].includes(el.id))showTools();
 if(['parkDistrict','parkMode','parkPath','parkAsset','campusDistrict','campusAsset'].includes(el.id)){draft=[];showTools();hintDraft();}
 if(el.id==='earthMode'){showTools();$(el.id)?.focus({preventScroll:true});}
 if(el.id==='frontageMode'){draft=[];strokeHistory=[];showTools();hintDraft();$('frontageMode')?.focus({preventScroll:true});}
 if(['schoolType','justiceType','careType'].includes(el.id)){showTools();$(el.id)?.focus({preventScroll:true});}
 if(['activeAction','activeType'].includes(el.id)){draft=[];activeResult=null;bikeProof=null;accessProof=null;activeProbe=null;showTools();}
 if(el.id==='roadPackage'){showTools();$('roadPackage')?.focus({preventScroll:true});}
 if(el.id==='shape'){draft=[];strokeHistory=[];showTools();hintDraft();$('shape')?.focus({preventScroll:true});}
 if(el.id==='utilityShape'){draft=[];showTools();$('utilityShape')?.focus({preventScroll:true});}
 if(el.id==='startZ'&&!usingSwitchback()){draft=[];hintDraft();}
 if(['stationType','trackMode','transitMode','utilityType','districtType'].includes(el.id)){draft=[];showTools();if(el.id==='utilityType')setLayer(opts.utilityType);if(el.id==='districtType')setLayer('resources');}
 updatePreview();}));
 $('options').querySelectorAll('select').forEach(CityBuildPalette.makeField);
 if($('road-section-distance')){
  $('road-section-review').onclick=()=>withBuildCity(roadSectionReview);
  $('road-section-reset').onclick=()=>{draft=[];strokeHistory=[];withBuildCity(roadSectionPaint);updatePreview();renderEditActions();};
  withBuildCity(roadSectionPaint);
 }
 for(let [id,a,b] of [['ground',0,0],['bridge',18,18],['tunnel',-16,-16],['grade',0,18]])if($(id))$(id).onclick=()=>{opts.startZ=a;opts.endZ=b;if(!usingSwitchback())draft=[];showTools();updatePreview()};
 $('actions').innerHTML=(['bus','frontage','polygon','line','district'].includes(tool)||tool==='parkLife'&&opts.parkMode==='path')?'<button id="finish">完成'+toolNames[tool]+'</button><button id="undo">撤回最后一点</button>':'';
 if(usingSwitchback()){
  $('actions').innerHTML='<p id="switchback-summary" class="help" role="status"></p><ol id="switchback-legs"></ol><label class="field">已放道路点<select id="switchback-node"></select></label><label class="field">编辑该点标高 m<input id="switchback-height" type="number" min="-70" max="70" step="any" required></label><div class="row"><button type="button" id="switchback-height-apply">更改此点标高</button><button type="button" id="switchback-undo">撤回最后一点</button><button type="button" id="switchback-review">审核整条山路</button></div>';
  $('switchback-node').onchange=e=>{switchPointIndex=+e.currentTarget.value;$('switchback-height').value=draft[switchPointIndex]?.z??0;};
  $('switchback-height-apply').onclick=()=>withBuildCity(()=>{
   const p=draft[switchPointIndex],v=$('switchback-height');if(pending||!requireFullRoadView()||!p||!v.reportValidity())return;
   if(Math.abs(p.z-v.valueAsNumber)<1e-7)return;
   draft[switchPointIndex]=roadSwitch.reheight(p,v.valueAsNumber);strokeHistory=[];updatePreview();
   notify('标高已改，原平面位置不变；重新挑选可再次吸附。');
  });
  $('switchback-undo').onclick=()=>{if(requireFullRoadView())strokeUndo(false);};
  $('switchback-review').onclick=()=>withBuildCity(switchbackReview);
  withBuildCity(paintSwitchback);
 }
 if(utilityWaypoints())$('actions').innerHTML='<button type="button" id="finish">审核整条线路</button><button type="button" id="undo">撤回最后一点</button><p class="help" id="utility-draft-summary" role="status"></p>';
 if(batch&&$('service-budget'))$('service-budget').disabled=true;
 if(tool==='line'){
  const list=T.stopOptions(city.transit,opts.transitMode,transitOpts());
  $('actions').innerHTML='<select aria-label="站点或外部连接" id="line-stop"><option value="">选择站点或外部连接</option>'+list.map(k=>'<option value="'+clean(k.id)+'">'+clean(k.name||k.id)+'</option>').join('')+'</select><button id="line-add">加入线路</button><div class="help" id="line-points">'+draft.map(x=>clean(x.name||x.id)).join(' → ')+'</div>'+$('actions').innerHTML;
  $('line-add').onclick=()=>joinStop(list.find(k=>k.id===$('line-stop').value));
  for(const z of city.transit.lines.filter(l=>l.mode===opts.transitMode)){
   const v=transitMetrics?.lines?.[z.id];
   const row=document.createElement('div');row.className='line';const text=document.createElement('span');text.textContent=z.id+' '+(v?.valid?((v.passengers||0)+' 人／'+format.format(cargoOnLine(z.id))+' 货运作业'):(v?.reason||'未运营'));row.append(text);const btn=document.createElement('button');btn.textContent='撤线';btn.onclick=()=>withBuildCity(()=>{const tr=structuredClone(city),r=T.remove(tr.transit,z.id);beginPlan(tr,r,{points:v?.path||[],kind:'line'},'撤除运输线路','line');});row.append(btn);$('actions').append(row);
  }
 }
 if(tool==='bus'){$('actions').innerHTML+=city.network.buses.map(b=>'<div class="line"><span>'+b.id+' · '+(b.broken?'断线':b.stops.length+' 站')+'</span><button data-bus-edit="'+b.id+'">调整站序</button><button data-remove="'+b.id+'">撤线</button></div>').join('');
 $('actions').querySelectorAll('[data-bus-edit]').forEach(b=>b.onclick=()=>openBusRepair(b.dataset.busEdit));
 $('actions').querySelectorAll('[data-remove]').forEach(btn=>btn.onclick=()=>withBuildCity(()=>{
  const tr=structuredClone(city),line=tr.network.buses.find(b=>b.id===btn.dataset.remove);if(!line)return;
  const points=line.path.flatMap(h=>{const e=tr.network.edges.find(e=>e.id===h.edge);return e?(h.reverse?[...e.pts].reverse():e.pts):[]});
  tr.network.buses=tr.network.buses.filter(b=>b.id!==line.id);
  beginPlan(tr,{ok:true},{points,kind:'erase'},'撤除公交 '+line.id,'bus','取消线路后不再收取运营费');
 }));}
 if(tool==='active'&&opts.activeAction==='bikeCommute'){
  $('actions').innerHTML='<div class="row" aria-label="骑行通勤方向"><button type="button" id="bike-there">显示去程</button><button type="button" id="bike-back">显示返程</button></div><p id="bike-proof" class="help" role="status"></p>';
  for(const direction of ['there','back'])$('bike-'+direction).onclick=()=>{bikeDirection=direction;showBikeProof();updatePreview();};
  showBikeProof();
 }
 if(tool==='active'&&opts.activeAction==='stepFree'){
  $('actions').innerHTML='<div class="row" aria-label="无台阶路线对比"><button type="button" id="active-ordinary">常规路线</button><button type="button" id="active-stepFree">无台阶路线</button></div><p id="access-proof" class="help" role="status"></p>';
  for(const key of ['ordinary','stepFree'])$('active-'+key).onclick=()=>setAccessProbe(key);
  showAccessProof();
 }
 if(tool==='junction')renderTurnEditor();
 if(tool==='upgrade'&&pinnedRoadUpgrade){
  const target=city.network.edges.find(e=>e.id===pinnedRoadUpgrade);
  if(target){
   const p=document.createElement('p'),go=document.createElement('button');
   p.className='help';p.textContent='已选定路段 '+target.id+' · 调整参数后可直接审核';
   go.type='button';go.id='upgrade-pinned';go.textContent='审核已选路段';
   go.onclick=()=>withBuildCity(()=>{const current=city.network.edges.find(e=>e.id===pinnedRoadUpgrade);if(current)upgradeRoad(current);});
   $('actions').append(p,go);
  }
 }
 if(tool==='crossing'){
  $('actions').innerHTML='<p id="crossing-status" class="help" role="status"></p><label class="field">交会路对<select id="crossing-pair"></select></label><svg id="crossing-section-svg" role="img" aria-label="道路竖向示意" viewBox="0 0 290 122" hidden></svg><p id="crossing-readout" class="help"></p><div class="row"><button type="button" id="crossing-locate">定位交会</button><button type="button" id="crossing-reset">清除测点</button></div>';
  $('crossing-pair').onchange=e=>{crossingPair=e.currentTarget.value;updatePreview();};
  $('crossing-locate').onclick=()=>withBuildCity(()=>{const row=showCrossingData();if(row){focusView(row.point.x,row.point.y,1.42);updatePreview();}});
  $('crossing-reset').onclick=()=>{crossingFocus=null;crossingPair=null;updatePreview();};
  showCrossingData();
 }
 if(tool==='survey'){
  $('actions').innerHTML='<p id="survey-report" class="help" role="status"></p><div class="row"><button type="button" id="survey-locate">定位最大坡度</button><button type="button" id="survey-reset">重新测量</button></div>';
  $('survey-reset').onclick=()=>{surveyPoints=[];hover=null;updatePreview();};
  $('survey-locate').onclick=()=>withBuildCity(()=>{
   const data=surveyData();if(!data?.steep)return;
   focusView(data.steep.x,data.steep.y,1.2);if(mode3d)scenePreference();hover=null;updatePreview();
   canvas.scrollIntoView({block:'nearest'});canvas.focus({preventScroll:true});
  });
 }
 if(tool==='driveReview'){
  $('actions').innerHTML='<p id="drive-result" class="help" role="status"></p><div class="row" aria-label="查看驾车路线"><button type="button" id="drive-there">显示去程</button><button type="button" id="drive-back">显示返程</button><button type="button" id="drive-reset">重新选点</button></div>';
  $('drive-there').onclick=()=>{driveProbe.direction='there';updatePreview();};
  $('drive-back').onclick=()=>{driveProbe.direction='back';updatePreview();};
  $('drive-reset').onclick=()=>{driveProbe={ids:[],direction:'there'};updatePreview();};
 }
 if($('finish')){$('finish').onclick=finish;$('undo').onclick=()=>{if(tool==='frontage')strokeUndo(false);else{draft.pop();updatePreview();hintDraft();}};if(tool==='frontage'||utilityWaypoints())hintDraft();}
}
const toolSwitch=$('tool-switch');
let queuedTool=null,allowToolDrop=false;
$('tool-switch-keep').onclick=()=>toolSwitch.close();
$('tool-switch-drop').onclick=()=>{
 const b=queuedTool;
 toolSwitch.close();
 if(!b)return;
 allowToolDrop=true;
 try{b.click();}finally{allowToolDrop=false;}
};
toolSwitch.addEventListener('close',()=>{if(!toolSwitch.open)queuedTool=null;});
$('tools').onclick=e=>{let b=e.target.closest('[data-tool]');if(!b||!requireFullRoadView())return;if(b.dataset.tool!==tool){
 if(draft.length&&!pending&&!allowToolDrop){
  queuedTool=b;
  $('tool-switch-message').textContent='切换到「'+b.textContent.trim()+'」会放弃这笔未完成的 '+draft.length+' 个绘制点。已加入清单的草图会保留。';
  if(!toolSwitch.open)toolSwitch.showModal();$('tool-switch-keep').focus();return;
 }
 buildCategory=buildGroups.indexOf(b.closest('.tool-group'));if(finder.value)finder.value='';updateToolFinder();if(pending&&(!continuousPlan(pending)||!adoptPending(false)))return;if(batch)batch.roadChain=null;draftGesture=null;tool=b.dataset.tool;pinnedRoadUpgrade=null;strokeHistory=[];draft=[];selected={};turnNode=null;turnEnter=null;turnPreview=null;if(tool==='bus')setLayer('transit');if(tool==='line'||tool==='track'||tool==='station')setLayer('routes');if(tool==='utility')setLayer(opts.utilityType);if(tool==='district')setLayer('resources');if(tool==='signal'||tool==='junction'||tool==='driveReview')setLayer('traffic');if(tool==='crossing'){crossingFocus=null;crossingPair=null;}if(tool==='survey'){surveyPoints=[];setLayer('earth');}if(tool==='driveReview')driveProbe={ids:[],direction:'there'};if(tool==='parking')setLayer('parking');if(tool==='active'){activeResult=null;bikeProof=null;accessProof=null;setLayer('active');}if(tool==='service')setLayer(opts.service);if(tool==='schoolBuild')setLayer('schoolAccess');if(tool==='justiceBuild')setLayer('justice');if(tool==='careBuild')setLayer('care');if(tool==='taxiDepot')setLayer('serviceOps');if(tool==='earth')setLayer('earth');if(tool==='industry')setLayer('industry');if(tool==='social')setLayer('social');if(tool==='landTitle')setLayer('progress');if(tool==='polygon'||tool==='frontage')setLayer('zones');showTools();updatePreview()}};
const turnPoint=(e,n)=>{
 const f=Math.min(.45,(16+N.crossSection(e).width*.24)/Math.max(e.len,1));
 return N.sample(e.pts,e.a===n.id?f:1-f);
};
function bearing(n,p){return ['东','东南','南','西南','西','西北','北','东北'][((Math.round(Math.atan2(p.y-n.y,p.x-n.x)/(.25*Math.PI))%8)+8)%8];}
function turnLabel(n,entry,exit){
 if(entry.id===exit.id)return '掉头';
 const a=turnPoint(entry,n),b=turnPoint(exit,n),angle=Math.atan2(b.y-n.y,b.x-n.x)-Math.atan2(n.y-a.y,n.x-a.x);
 const d=(angle+3*Math.PI)%(2*Math.PI)-Math.PI;
 return Math.abs(d)<Math.PI*.21?'直行':Math.abs(d)>Math.PI*.79?'大角度转向':d>0?'右转':'左转';
}
function renderTurnEditor(){return withBuildCity(()=>renderTurnEditorWork());}
function renderTurnEditorWork(){
 const target=$('actions'),n=city.network.nodes.find(n=>n.id===turnNode);
 if(!n){target.innerHTML='<p class="help">请选择有至少两段道路的路口。</p>';return;}
 const roads=N.approaches(city.network,n.id),entries=roads.filter(e=>N.enters(e,n.id));
 const exits=roads.filter(e=>N.exits(e,n.id));if(!entries.length||!exits.length){target.innerHTML='<p class="help">无有效驶入或驶出方向。请先改造单行方向。</p>';return;}
 const entry=entries.find(e=>e.id===turnEnter)||entries[0];turnEnter=entry.id;
 const has=new Set((city.network.turns||[]).filter(r=>r.node===n.id&&r.enter===entry.id).map(r=>r.exit));
 const name=e=>bearing(n,turnPoint(e,n))+'侧 · '+(N.profiles[e.profile]?.name||'道路')+' · '+e.id;
 target.innerHTML='<div class="field">路口 '+clean(n.id)+' · '+Math.round(n.z)+' m</div><label class="field">驶入方向<select id="turn-entry">'+entries.map(e=>'<option value="'+clean(e.id)+'" '+(e.id===turnEnter?'selected':'')+'>'+clean(name(e))+'</option>').join('')+'</select></label><div class="turn-exits"><small>勾选要禁止的出口</small>'+exits.map(e=>'<label class="check"><input type="checkbox" data-turn-exit value="'+clean(e.id)+'" '+(has.has(e.id)?'checked':'')+'>'+clean(turnLabel(n,entry,e)+' · '+name(e))+'</label>').join('')+'</div><button id="turn-review" disabled>预览规则变更</button>';
 const checked=()=>[...target.querySelectorAll('[data-turn-exit]:checked')].map(e=>e.value);
 function update(){
  const blocked=new Set(checked());
  $('turn-review').disabled=has.size===blocked.size&&[...has].every(id=>blocked.has(id));
  turnGuide(n,entry,exits,blocked);
 }
 $('turn-entry').onchange=e=>{turnEnter=e.target.value;renderTurnEditor();};
 target.querySelectorAll('[data-turn-exit]').forEach(el=>el.onchange=update);
 $('turn-review').onclick=()=>withBuildCity(()=>{
  const blocked=checked(),trial=structuredClone(city),r=N.setTurns(trial.network,n.id,entry.id,blocked);
  const changed=exits.find(e=>e.id!==entry.id&&has.has(e.id)!==blocked.includes(e.id));
  const from=entry.a===n.id?entry.b:entry.a,to=changed?(changed.a===n.id?changed.b:changed.a):null;
  const trialRoute=net=>{
   const res=to&&N.path(N.graph(net,'car'),from,to);
   if(!res)return null;
   const path=res.map(h=>({h,e:net.edges.find(v=>v.id===h.edge)}));
   return {len:Math.round(path.reduce((x,{e})=>x+e.len,0)),points:path.flatMap(({h,e},i)=>(h.reverse?[...e.pts].reverse():e.pts).slice(i?1:0))};
  };
  const before=changed?trialRoute(city.network):null,after=changed?trialRoute(trial.network):null;
  const journey=changed&&from!==to?' · 相邻街段试走 '+(before?before.len+' m':'不通')+' → '+(after?after.len+' m':'不通'):'';
  const info=blocked.length+' 个禁止转向'+journey;
  beginPlan(trial,r,{...turnPreview,points:[n],kind:'junction',detour:journey&&after?.points},'调整 '+n.id+' 路口规则','junction',info);
 });
 update();
}
let turnPreview=null;
function turnGuide(n,entry,exits,blocked){
 turnPreview={points:[n],kind:'junction',movement:{entry:turnPoint(entry,n),at:n,exits:exits.map(e=>({point:turnPoint(e,n),blocked:blocked.has(e.id),uturn:e.id===entry.id}))}};
 updatePreview();
}
function joinStop(s){if(!s)return notify('请选择站点',true);if(draft.some(p=>p.id===s.id))return notify('该站点已在线路内',true);draft.push(s);showTools();hintDraft();updatePreview();}
function hintDraft(){
 const n=draft.length,$h=$('tool-help');let details=help[tool]||'';
 if(tool==='frontage'){
  details=opts.frontageMode==='rezone'?'点选矩形两角，按地块中心选择。只改划未开发的临街地块；改变用途按新用途正常划地费计价，只改密度免费。':opts.frontageMode==='waypoints'?'按顺序点选 2–12 个沿街位置，指定途经街道；点「完成」打开施工确认。':opts.frontageMode==='region'?'点选矩形对角，只为框内的现有地面街道划地。':'点选起点和终点，系统自动沿连通街道规划。';
  if($('finish'))$('finish').disabled=!!pending||n<2;
  if($('undo'))$('undo').disabled=!!pending||!n;
 }
 if(usingSwitchback())details='依次点地图放下转折点。每点可独立调整标高（相对地面）；拖动地图不会落点。看分段纵坡后一次审核，不会提前扣款。';
 if(utilityWaypoints()){
  details='依次点选起点和拐点（最多 '+UTILITY_WAYPOINT_LIMIT+' 点）。点「审核整条线路」才生成蓝图；折线按整条计一次基础费。';
  const q=n>=2?utilityDraft(draft):null, summary=$('utility-draft-summary');
  if($('finish'))$('finish').disabled=!!pending||!q?.ok;
  if($('undo'))$('undo').disabled=!!pending||!n;
  if(summary)summary.textContent=q?.ok?'已落点报价 ¥'+format.format(q.cost)+' · '+q.info:q?.reason||'至少选择两点；不扣款。';
 }
 $h.textContent=details+(n?' 已选 '+n+' 点。':'');
}
const getRoads=()=>N.mapRoads(city.network);
const roadsAt=()=>getRoads();
let flowMode='auto',flowClock=0,flowKey='';
let trafficStats={cross:0,unserved:0};let grant=0,edgeFlows={},comparison=null,incident={},activeRoads=[],roadIdentity=null,roadClosure='';
function applyIncident(){
 incident=map.rain?CityEvents.status(city):{phase:'normal',name:'区域运输',detail:mapId==='basin'?'镜湖是内陆闭水湖。对外通道走公路、铁路与空域；湖上只能通本地航线。':'此地图不受周期汛期封桥影响；外部铁路的运力更重要。',closed:[]};if(scenarioOverride?.kind==='road')incident={...incident,closed:[...new Set([...(incident.closed||[]),scenarioOverride.id])]};if(city.roadWorkWindow&&(city.roadWorkWindow.until===city.month+1||city.roadWorkWindow.until===city.month)){
  const edge=city.roadWorkWindow.edge;
  incident={...incident,roadwork:edge,otherClosures:incident.closed,closed:[...new Set([...(incident.closed||[]),edge])],detail:incident.detail+' · '+edge+' 施工封闭，次月结算后自动开放。'};
 }
 const blocked=new Set(incident.closed||[]);
 const n=city.network, closure=JSON.stringify([incident.closed||[],city.publicWorks.revision]);
 if(roadIdentity===n&&closure===roadClosure)return;
 roadIdentity=n;roadClosure=closure;
 effective=operatingNetwork(n,blocked);
 activeRoads=N.mapRoads(effective);
}
function operatingNetwork(n,blocked){
 const source=blocked.size?{...n,edges:n.edges.filter(e=>!blocked.has(e.id))}:n,actual=PW.applyNetwork(city.publicWorks,source);
 if(!blocked.size&&actual===n)return n;
 const rebuilt={...actual,buses:n.buses.map(b=>({...b}))};N.rebuildBuses(rebuilt);return rebuilt;
}
function buildTraffic(){
 const n=effective||city.network,g=N.graph(n,'car',load),walk=N.graph(n,'walk'),byId=new Map(n.edges.map(e=>[e.id,e])),nodes=new Map(n.nodes.map(x=>[x.id,x]));
 const walkBike=city.activeTravel.links.length?A.build(city.activeTravel,n):null,activeCache=new Map();
 activeTrips=[];
 function linked(a,b,mode){
  if(!walkBike)return null;
  const key=mode+':'+a+'>'+b;
  if(!activeCache.has(key))activeCache.set(key,A.route(walkBike,a,b,mode));
  return activeCache.get(key);
 }
 load={};edgeFlows={};trips=[];trafficStats={cross:0,unserved:0,drivers:0,walkers:0,busRiders:0};const cap=150;
 const urbanDemand=new Map(),pairs=new Map(),walkPairs=new Map(),bt=new Map(),l=city.civic.lots;
 const modeNode=lot=>{const direct=byId.get(metrics.lots?.[lot.id]?.roadId);if(direct)return N.dist(nodes.get(direct.a),lot)<N.dist(nodes.get(direct.b),lot)?direct.a:direct.b;const hit=N.snap(n,{x:lot.x,y:lot.y,z:0},110,true);if(hit?.node)return hit.node;if(hit?.edge){let e=byId.get(hit.edge);if(!e)return null;return N.dist(nodes.get(e.a),lot)<N.dist(nodes.get(e.b),lot)?e.a:e.b;}return null;};
 const home=l.filter(x=>x.type==='residential'&&x.level>0).map(l=>({l,node:modeNode(l)}));
 const developedJobs=l.filter(x=>x.type!=='residential'&&x.level>0).map(l=>({l,node:modeNode(l),left:Math.max(1,Math.round(l.occupants||metrics.lots?.[l.id]?.capacity||1))}));
 const sites=developedJobs.filter(x=>x.node);
 const pools=new Map();for(const job of sites){if(!pools.has(job.node))pools.set(job.node,[]);pools.get(job.node).push(job);}
 const trees=new Map(),buses=n.buses.filter(x=>!x.broken&&x.path.length);
 const busGraph=N.graph(n,'bus'),busDepots=city.transit.stations.filter(s=>s.type==='busDepot'&&hasRoad(s,55,n)).map(s=>n.nodes.filter(a=>N.dist(a,s)<100).sort((a,b)=>N.dist(a,s)-N.dist(b,s))[0]).filter(Boolean);
 const depotLines=new Set(buses.filter(b=>busDepots.some(depot=>b.stops.some(stop=>N.path(busGraph,depot.id,stop)!==null&&N.path(busGraph,stop,depot.id)!==null))).map(b=>b.id));
 const railShare=transitMetrics?.total?.localPassengers||0;
 function route(cache,graph,a,b){const k=a+'>'+b;if(!cache.has(k))cache.set(k,N.path(graph,a,b));return cache.get(k)}
 function stopWithin(lot,bus){return bus.stops.find(id=>N.dist(nodes.get(id),lot)<104);}
 let operatedLines=null;
 function currentLines(){
  if(operatedLines)return operatedLines;
  const base=CommuteNetwork.create({network:n,transitMetrics,isLand:onLand,frequency:city.finance.frequency,depotLines});
  return operatedLines=new Map(makeService(city,base.lines,n,base.transfers).lines().map(l=>[l.id,l]));
 }
 function liveRoadPath(leg){
  if(!leg||!Array.isArray(leg.path))return false;
  for(const id of [leg.accessEdge,leg.arrivalEdge])if(id&&!byId.has(id))return false;
  let exit=leg.accessNode||null,last=leg.accessEdge||null;
  for(const seg of leg.path){
   const edge=byId.get(seg.edge);if(!edge||edge.oneway&&seg.reverse)return false;
   const from=seg.reverse?edge.b:edge.a;
   if(exit!==null&&(exit!==from||n.turns?.some(t=>t.node===from&&t.enter===last&&t.exit===edge.id)))return false;
   exit=seg.reverse?edge.a:edge.b;last=edge.id;
  }
  if(exit&&leg.arrivalNode&&exit!==leg.arrivalNode)return false;
  if(exit&&last&&leg.arrivalEdge&&n.turns?.some(t=>t.node===exit&&t.enter===last&&t.exit===leg.arrivalEdge))return false;
  return true;
 }
 const employment=L.report(city.labor),workUnits=[],bookedModes=city.workMobility?.month===employment.month&&employment.month>0;
 if(employment.month){
  const homeBy=new Map(home.map(r=>[String(r.l.id),r])),workBy=new Map(developedJobs.map(r=>[String(r.l.id),r])),groups=new Map();
  for(const q of employment.assignments){
   const key=JSON.stringify([q.home,q.work,q.mode,q.parking?.site,q.bikeRail?.station,q.outbound?.legs,q.returnTrip?.legs,q.parking?.driveOut?.path,q.parking?.driveBack?.path]);let entry=groups.get(key);
   if(!entry){const h=homeBy.get(q.home),dst=workBy.get(q.work);if(!h||!dst)continue;entry={...h,dst,mode:q.mode,assignment:q,total:0};groups.set(key,entry);}
   entry.total+=q.count;
  }
  for(const q of groups.values())workUnits.push(q);
  trafficStats.unserved=employment.totals.unemployed;
 }else for(const h of home)workUnits.push({...h,total:Math.max(1,Math.round((h.l.occupants||1)*.56))});
 const cyclePairs=new Map();bookedBikes=[];
 for(let {l:from,node:a,total,dst:assigned,mode:assignedMode,assignment} of workUnits){
  if(assigned&&assignedMode==='bike'){
   const key=JSON.stringify([from.id,assigned.l.id]);
   if(!cyclePairs.has(key)&&cyclePairs.size<460)cyclePairs.set(key,walkBike?A.assessBike(walkBike,from,assigned.l,{water:N.water,maxSeconds:250}):null);
   const trip=cyclePairs.get(key);
   if(trip?.ok){
    bookedBikes.push({from,to:assigned.l,people:total,trip});
    trafficStats.cyclists=(trafficStats.cyclists||0)+total;
    if((from.x<N.river(from.y))!==(assigned.l.x<N.river(assigned.l.y)))trafficStats.cross+=total;
    for(const dir of [trip.there,trip.back])if(activeTrips.length<36)activeTrips.push({...dir.path,mode:'bike',start:-activeTrips.length*1700});
    continue;
   }
   trafficStats.disrupted=(trafficStats.disrupted||0)+total;
   const alternative=walkBike&&N.dist(from,assigned.l)<=280?A.route(walkBike,from,assigned.l,'walk',{water:N.water,radius:36}):null;
   if(alternative?.meters<=335&&A.route(walkBike,assigned.l,from,'walk',{water:N.water,radius:36})?.meters<=335){
    trafficStats.walkers+=total;
    if(activeTrips.length<36)activeTrips.push({...alternative,mode:'walk',start:-activeTrips.length*1700});
    continue;
   }
   if(a&&assigned.node&&route(pairs,g,a,assigned.node)!==null&&route(pairs,g,assigned.node,a)!==null)assignedMode='drive';
   else{trafficStats.unserved+=total;continue;}
  }

  let bikeAccess=null;
  if(assigned&&['transit','pr','bikeRail'].includes(assignedMode)){
   const lines=currentLines(),valid=[assignment.outbound,assignment.returnTrip].every(trip=>validBookedTrip(trip,lines));
   const rack=assignedMode==='bikeRail'&&city.transit.stations.find(s=>s.id===assignment.bikeRail?.station&&bikeStation(s));
   if(rack&&city.bikeHubs[rack.id]&&walkBike){
    const key=JSON.stringify([from.id,'rack',rack.id]);
    if(!cyclePairs.has(key)&&cyclePairs.size<460)cyclePairs.set(key,A.assessBike(walkBike,from,rack,{water:N.water,maxSeconds:250}));
    bikeAccess=cyclePairs.get(key);
   }
   const canCollect=assignedMode!=='bikeRail'||bikeAccess?.ok;
   const access=assignedMode!=='pr'||(city.parking.lots.some(p=>String(p.id)===String(assignment.parking?.site))&&liveRoadPath(assignment.parking?.driveOut)&&liveRoadPath(assignment.parking?.driveBack));
   if(!valid||!access||!canCollect){
    trafficStats.disrupted=(trafficStats.disrupted||0)+total;
    const b=assigned.node,near=N.dist(from,assigned.l)<=165;
    if(near&&((route(walkPairs,walk,a,b)!==null&&route(walkPairs,walk,b,a)!==null)||(linked(a,b,'walk')&&linked(b,a,'walk'))))assignedMode='walk';
    else if(a&&b&&route(pairs,g,a,b)!==null&&route(pairs,g,b,a)!==null)assignedMode='drive';
    else {trafficStats.unserved+=total;continue;}
   }
  }
  if(assigned&&['transit','pr','bikeRail'].includes(assignedMode)){
   if(assignedMode==='bikeRail'&&bikeAccess?.ok){
    trafficStats.bikeRailRiders=(trafficStats.bikeRailRiders||0)+total;
    for(const dir of [bikeAccess.there,bikeAccess.back])if(activeTrips.length<36)activeTrips.push({...dir.path,mode:'bike',start:-activeTrips.length*1700});
   }
   const rail=assignment.outbound?.legs?.some(v=>/^(rail|metro|tram|ferry):/.test(v.line));
   if(rail)trafficStats.railRiders=(trafficStats.railRiders||0)+total;else trafficStats.busRiders+=total;
   if((from.x<N.river(from.y))!==(assigned.l.x<N.river(assigned.l.y)))trafficStats.cross+=total;
   if(assignedMode==='pr'){
    trafficStats.parkRiders=(trafficStats.parkRiders||0)+total;
    for(const side of ['driveOut','driveBack']){
     const leg=assignment.parking?.[side],path=leg?.path;
     for(const id of new Set([leg?.accessEdge,leg?.arrivalEdge]))if(id)load[id]=(load[id]||0)+total;
     if(!path?.length)continue;
     const key='pr:'+side+':'+path.map(x=>x.edge+(x.reverse?'r':'')).join('/'),profile=side==='driveOut'?'commute':'home';
     if(!urbanDemand.has(key))urbanDemand.set(key,{p:path,count:0,profile});
     urbanDemand.get(key).count+=total;
     for(const e of path)load[e.edge]=(load[e.edge]||0)+total;
    }
   }
   continue;
  }
  if(!a){trafficStats.unserved+=total;continue;}
  let best=null;
  if(!trees.has(a))trees.set(a,N.pathsFrom(g,a));
  const tree=trees.get(a);
  if(assigned){
   const b=assigned.node,slow=walkBike&&assignedMode==='walk'?A.route(walkBike,{x:from.x,y:from.y,z:0},{x:assigned.l.x,y:assigned.l.y,z:0},'walk',{water:N.water,radius:48}):null;
   best={dst:assigned,road:assignedMode==='walk'?[]:tree.route(b)||[],slow};
  }else for(const [node,batch] of pools){const distance=tree.distances[node];if(!Number.isFinite(distance)&&!walkBike||Number.isFinite(distance)&&distance>(best?.cost??Infinity))continue;
   for(const dst of batch){
    if(dst.left<1)continue;
    let slow=null,bike=null;
    if(!Number.isFinite(distance)&&walkBike&&N.dist(from,dst.l)<420){
     slow=linked(a,node,'walk');bike=linked(a,node,'bike');
    }
    const cost=(distance??((bike?.seconds??slow?.seconds??Infinity)/2))+N.dist(from,dst.l)*.004;
    if(Number.isFinite(cost)&&(!best||cost<best.cost))best={dst,cost,slow,bike};
   }
  }
  if(best&&!assigned)best.road=tree.route(best.dst.node)||[];
  if(!best){trafficStats.unserved+=total;continue;}
  let {dst,road}=best,b=dst.node;
  if(assignedMode==='drive'&&a!==b&&(!road.length||!route(pairs,g,b,a))){trafficStats.unserved+=total;continue;}
  let commuters=assigned?total:Math.min(total,dst.left);if(!assigned)dst.left-=commuters;trafficStats.unserved+=total-commuters;
  if((from.x<N.river(from.y))!==(dst.l.x<N.river(dst.l.y)))trafficStats.cross+=commuters;
  const straight=N.dist(from,dst.l);let wr=assignedMode==='walk'||straight<180?route(walkPairs,walk,a,b):null,busLine=null;
  if(straight>95)busLine=buses.find(bus=>{let x=stopWithin(from,bus),y=stopWithin(dst.l,bus);return x&&y&&x!==y;});
  const altWalk=best.slow||(!wr&&walkBike&&straight<240?linked(a,b,'walk'):null);
  const cycle=best.bike||(walkBike&&straight<330?linked(a,b,'bike'):null);
  const withoutCar=!road.length&&a!==b;
  let foot=wr&&(!bookedModes||!assigned)?Math.max(1,Math.round(commuters*.45)):0;
  if((!bookedModes||!assigned)&&altWalk?.usesDedicated&&altWalk.seconds<=170)foot=Math.min(commuters,Math.max(foot,Math.round(commuters*.50)));
  if(assignedMode==='walk')foot=commuters;
  else if(withoutCar)foot=altWalk&&(!cycle||altWalk.seconds<=cycle.seconds*1.25)?commuters:0;
  const transit=(!bookedModes||!assigned)&&assignedMode!=='walk'&&!withoutCar&&busLine?Math.round((commuters-foot)*((city.finance.frequency==='frequent'?.70:.50)+(depotLines.has(busLine.id)?.08:0))):0;
  const nearby=(!bookedModes||!assigned)&&assignedMode!=='walk'&&!withoutCar&&railShare>0&&Object.values(transitMetrics.lines).some(line=>line.valid&&line.passengers>0&&line.points?.some(p=>!p.external&&N.dist(p,from)<100)&&line.points?.some(p=>!p.external&&N.dist(p,dst.l)<100));
  const multi=nearby?Math.round((commuters-foot-transit)*.28):0;
  const riders=assignedMode==='walk'||bookedModes&&assigned?0:withoutCar?commuters-foot:cycle?.usesDedicated?Math.max(0,Math.round((commuters-foot-transit-multi)*.425)):0;
  const drivers=commuters-foot-transit-multi-riders;
  if(activeTrips.length<36&&riders>0&&cycle)activeTrips.push({...cycle,mode:'bike',start:-activeTrips.length*1700});
  if(activeTrips.length<36&&foot>0&&altWalk?.usesDedicated)activeTrips.push({...altWalk,mode:'walk',start:-activeTrips.length*1700});
  trafficStats.cyclists=(trafficStats.cyclists||0)+riders;
  trafficStats.drivers+=drivers;trafficStats.walkers+=foot;trafficStats.busRiders+=transit;trafficStats.railRiders=(trafficStats.railRiders||0)+multi;
  const bank=p=>p.x<N.river(p.y)?'西岸':'东岸', k=bank(from)+'住宅 → '+bank(dst.l)+labels[dst.l.type];
  function visual(path,kind,count){
    if(!path?.length||count<=0||trips.length>=cap)return;
    let p=path.map(e=>({...e,l:byId.get(e.edge)?.len||0})).filter(e=>e.l>0);
    if(!p.length)return;const total=p.reduce((s,a)=>s+a.l,0);for(let i=0;i<Math.min(kind==='walker'?3:4,Math.max(1,Math.ceil(count/8)))&&trips.length<cap;i++){trips.push({p,total,kind,phase:((trips.length*0.618+.04+i*.09)%1),speed:kind==='walker'?16:kind==='bus'?45:52});}
  }
  for(let e of road){load[e.edge]=(load[e.edge]||0)+drivers;if(drivers){const flows=edgeFlows[e.edge]??={};flows[k]=(flows[k]||0)+drivers;}}
  function commute(p,count,profile){
    if(!p?.length||count<=0)return;
    const key=profile+':'+p.map(t=>t.edge+(t.reverse?'r':'')).join('/');
    if(!urbanDemand.has(key))urbanDemand.set(key,{p,profile,count:0});
    urbanDemand.get(key).count+=count;
  }
  if(drivers>0){commute(road,drivers,'commute');commute(route(pairs,g,b,a),drivers,'home');}
  if(foot>0&&!altWalk?.usesDedicated)visual(wr,'walker',foot);
  if(busLine)bt.set(busLine.id,(bt.get(busLine.id)||0)+transit);
 }
 for(const {p,profile,count} of [...urbanDemand.values()].sort((a,b)=>b.count-a.count).slice(0,180)){
  // Aggregate equivalent commutes before sampling; the simulated fleet has a hard cap.
  const total=p.reduce((n,h)=>n+(byId.get(h.edge)?.len||0),0);
  trips.push({p,total,kind:'car',profile,parking:true,parkDwell:profile==='home'?37:48,phase:((trips.length*.618+.04)%1),speed:52,interval:N.clamp(88/(1+Math.sqrt(count)),4,50)});
 }
 for(let b of buses){for(let e of b.path)load[e.edge]=(load[e.edge]||0)+2;const p=b.path.map(e=>({...e,l:byId.get(e.edge)?.len||0})).filter(e=>e.l>0);const total=p.reduce((s,a)=>s+a.l,0);if(total)for(let i=0;i<(total>760?2:1)+(depotLines.has(b.id)?1:0)+(city.finance.frequency==='frequent'?1:0);i++)trips.push({p,total,kind:'bus',busId:b.id,phase:i*.5,speed:47,stops:b.stops,riders:bt.get(b.id)||0});}
 if(regional){for(const [id,count] of Object.entries(regional.loads))load[id]=(load[id]||0)+count;trips.push(...regional.paths.map(p=>({...p,profile:p.kind==='truck'?'freight':'steady'})));}
 resetFlow(n,depotLines);
 pedestrians=Pedestrians.create(n,trips);
 buildTraffic.edges=byId;edgeTraffic=Object.fromEntries(n.edges.map(e=>[e.id,Math.min(1,(load[e.id]||0)/N.capacity(e))]));
}
function resetCommute(n,depotLines){
 const parking=P.build(n,city.parking);
 const p={network:n,transitMetrics,parking:city.parking,parkingConfig:parking,isLand:onLand,extraWalking:city.activeTravel.links.length?((g)=>(a,b)=>A.route(g,a,b,'walk'))(A.build(city.activeTravel,n)):null,loads:load,frequency:city.finance.frequency,depotLines};
 const base=CommuteNetwork.create(p);serviceBase={lines:base.lines,transfers:base.transfers,network:n};
 if(serviceOps&&serviceOwner===city)city.transitService=serviceOps.snapshot();
 serviceOps=makeService(city,base.lines,n,base.transfers);serviceOwner=city;
 serviceOps.resetLive?.();serviceClock=serviceOps.now();
 commuteInputs=p;
 commuteMap=CommuteNetwork.create({...p,operatingLines:serviceOps.lines()});
 if(layer==='serviceOps'){fillServiceOps();renderServiceOps();}
 commuteLast=[];commuteSchedule=new Map();commuteDirect=new Map();commutePairs=new Map();commuteHistory=new Map();
 commuteModel=CommuteOperations.create({lines:commuteMap.lines,transfers:commuteMap.transfers,onFinish:r=>{
  commuteDirect.delete(r.id);
  const key=commutePairs.get(r.id);commutePairs.delete(r.id);
  if(key){
   const observations=commuteHistory.get(key)||{},prev=observations[r.mode];
   const cost=r.ok?r.total+(100-r.quality)*.75:305;
   observations[r.mode]={cost:prev?.cost*.35+cost*.65||cost,ok:r.ok};commuteHistory.set(key,observations);
   if(commuteHistory.size>60)commuteHistory.delete(commuteHistory.keys().next().value);
  }
  commuteLast.push(r);if(commuteLast.length>18)commuteLast.shift();
 }});
 for(const l of commuteMap.lines)if(!l.busId)commuteSchedule.set(l.id,l.span&&l.span!=='all'&&Number.isFinite(l.nextDeparture)?Math.max(0,l.nextDeparture-serviceClock):l.offset||0);
}
function commuteParked(e){
 if(commuteDirect.has(e.journeyId)){commuteModel?.arrived(e.journeyId,{...e,lastWalk:commuteDirect.get(e.journeyId)});return;}
 commuteModel?.parked(e.journeyId,e);
}
function commuteBus(e){
 const value=commuteMap?.liveBusStops?.[e.busId]?.[e.node];if(!value)return;
 for(const l of commuteMap.lines)if(l.busId===e.busId&&l.stops.includes(value)){commuteModel.visit(l.id,e.vehicleId,value,e.at);serviceOps?.visit(l.id,e.vehicleId,value,serviceClock+e.at);}
}
function commuteLots(type){
 return city.civic.lots.filter(l=>l.level>0&&(type==='home'?l.type==='residential':l.type!=='residential')).slice(0,120);
}
function commuteFill(){
 for(const [id,type] of [['commute-from','home'],['commute-to','work']]){
  const el=$(id),sel=el.value;
  const data=commuteLots(type);
  el.replaceChildren(...data.map((l,i)=>new Option((type==='home'?'住宅 ':'工作地 ')+(i+1)+' · '+Math.round(l.x)+', '+Math.round(l.y),l.id)));
  if(data.some(l=>l.id===sel))el.value=sel;
 }
}
function commutePoint(l,n){
 if(!l)return null;
 const pt=N.snap(n,{x:l.x,y:l.y,z:0},48,true);
 if(!pt)return null;
 const e=pt.edge?n.edges.find(e=>e.id===pt.edge):null;
 const near=e?[e.a,e.b].map(id=>n.nodes.find(k=>k.id===id)).filter(Boolean).sort((a,b)=>N.dist(a,l)-N.dist(b,l))[0]:null;
 return {...l,node:pt.node??near?.id};
}
function addCommute(){
 if(!micro||!commuteModel||!commuteMap)return false;
 const observation=commuteModel.stats();if(observation.total-observation.finished-observation.failed>=32){ $('commute-note').textContent='当前观测已满，请等一些样本到达。';return false;}
 const n=effective||city.network,from=commutePoint(city.civic.lots.find(l=>l.id===$('commute-from').value),n),to=commutePoint(city.civic.lots.find(l=>l.id===$('commute-to').value),n),method=$('commute-method').value;
 if(!from||!to){$('commute-note').textContent='请先建成有道路接驳的住宅和工作地。';return false;}
 const key=from.id+'>'+to.id,observed=commuteHistory.get(key)||{};
 const carPath=N.path(N.graph(n,'car',load),from.node,to.node);
 const lengths=new Map(n.edges.map(e=>[e.id,e]));
 const target=n.nodes.find(x=>x.id===to.node),carWalk=target?N.dist(to,target)/1.5:0;
 const direct=carPath?.length?{ok:true,mode:'car',lastWalk:carWalk,seconds:carWalk+5+carPath.reduce((sum,p)=>{
   const e=lengths.get(p.edge);return sum+(e?.len||0)/Math.max(3,(e?.speed||30)/3.6)*(1+Math.min(2,(load[p.edge]||0)/Math.max(1,N.capacity(e)))*.55);
 },0)}:null;
 const plain=method==='car'||method==='pr'?null:commuteMap.plan({from,to,allowParking:false,prefer:'transit'});
 const pr=method==='car'||method==='transit'?null:commuteMap.plan({from,to,allowParking:true,prefer:'pr'});
 const options=(method==='car'?[direct]:method==='transit'?[plain]:method==='pr'?[pr?.mode==='pr'?pr:null]:[direct,plain,pr?.mode==='pr'?pr:null]).filter(x=>x?.ok);
 const mode=options.sort((a,b)=>(observed[a.mode]?.cost??a.seconds)-(observed[b.mode]?.cost??b.seconds))[0];
 if(!mode){$('commute-note').textContent=method==='car'?'没有可用的驾车路线。':'没有找到可用的公交／地铁接驳。先接通停车入口与车站，并开通线路。';return false;}
 const real=mode.mode,id='journey-'+(++commuteId),at=micro.now(),lastWalk=mode.lastWalk||0;
 const path=real==='car'?carPath:mode.pr?.roadPath;
 if((real==='car'||real==='pr')&&(!path?.length||!micro.offer({p:path,parking:true,parkingSite:mode.pr?.site??null,transferParking:real==='pr',journeyId:id,parkDwell:real==='pr'?300:60}))){
  $('commute-note').textContent='该出行没有可走的驾车路，或样本出行已达上限。';return false;
 }
 if(!commuteModel.submit({id,at,direct:real==='car',pr:real==='pr',walk:mode.walk||mode.pr?.walk||0,lastWalk,legs:mode.legs,patience:290}))return false;
 commutePairs.set(id,key);if(real==='car')commuteDirect.set(id,lastWalk);
 $('commute-note').textContent=(real==='car'?'直驾':real==='pr'?'停车换乘':'公交／地铁')+'样本已出发；完成后显示实际用时。';
 return true;
}
function commuteTick(){
 if(!micro||!commuteModel)return;
 const now=micro.now();
 serviceOps?.step(serviceClock+now);
 for(const l of commuteMap.lines)if(!l.busId){
  let at=commuteSchedule.get(l.id)??0;
  const step=Math.max(9,l.headway||35);
  while(at<=now){if(at>=commuteModel.now()&&S.spanOpen(l.span,serviceClock+at))commuteModel.departure(l.id,at);at+=step;}
  commuteSchedule.set(l.id,at);
 }
 commuteModel.step(now);
}
function renderCommute(){
 if(!commuteModel||layer!=='transit')return;
 const x=commuteModel.stats(),done=commuteLast.at(-1);
 $('commute-totals').textContent='已完成 '+x.finished+' 趟 · 途中 '+Math.max(0,x.total-x.finished-x.failed)+' 趟 · 候车 '+(x.state.waiting||0)+' 人 · 满载未上 '+x.missed+' 次 · 未成行 '+x.failed+' 趟';
 if(done){
  const label=done.mode==='pr'?'停车换乘':done.mode==='car'?'直驾':'公交／地铁';
  const name={drive:'驾驶',park:'等车位',walk:'步行',wait:'候车',ride:'乘车',transfer:'换乘步行'};
  $('commute-detail').textContent=done.ok?label+' · '+Math.round(done.total)+' 秒 · 体验 '+done.quality+'/100 · '+Object.entries(done.parts).filter(([,v])=>v>.1).map(([k,v])=>name[k]+' '+Math.round(v)).join('／'):label+' · 等候太久，未成行';
 }else $('commute-detail').textContent='暂无完成样本。';
}
$('commute-start').onclick=()=>{if(pending||batch)return notify('请先完成当前蓝图',true);addCommute();renderCommute();};
function advanceCommuteObservation(sec){
 if(pending||batch||modalOpen())return;
 for(let i=0;i<Math.min(Math.max(sec,0),300)*4;i++){micro?.step(.25);commuteTick();}
 liveQueues=null;renderCommute();lastSignature='';
}
$('commute-fast').onclick=()=>advanceCommuteObservation(30);
function resetFlow(n=effective||city.network,depotLines){
 const descriptors=trips.filter(t=>t.kind!=='walker');
 const key=JSON.stringify([flowMode,city.activeTravel,city.finance.frequency,n.buses.map(b=>[b.id,b.broken,b.stops,b.path]),city.signals,city.transit.lines,city.transit.stations,city.transit.tracks,n.edges.map(e=>[e.id,e.a,e.b,e.len,e.speed,e.lanes,e.oneway,e.bus,e.kind]),n.turns,city.parking,city.transitService?.settings,city.transitService?.busChargers,city.transitService?.taxiDepots?.map(({id,x,y})=>[id,x,y]),city.progression.unlocked]);
 const same=micro&&flowKey===key;
 if(!same){flowKey=key;resetCommute(n,depotLines);}
 const options=serviceOps?.report().lines||{},byBus=new Set(),activeDescriptors=[];
 for(const t of descriptors){
  if(t.kind!=='bus'||!options[t.busId]){activeDescriptors.push(t);continue;}
  if(byBus.has(t.busId))continue;byBus.add(t.busId);
  const q=options[t.busId],electric=q.vehicle==='electric';
  for(let i=0;i<q.fleet;i++)activeDescriptors.push({...t,tag:'fleet:'+t.busId+':'+i,phase:i/Math.max(1,q.fleet),interval:q.headway,terminal:t.stops[0],electric,
   speed:electric?t.speed*q.speedFactor:t.speed,terminalDwell:Math.max(0,(q.headway||0)*q.fleet-q.cycle)+(electric?S.BUS_CHARGER.turnaround:0)});
 }
 if(same){serviceOwner=city;micro.updateDemand(activeDescriptors);return;}
 micro=Traffic.create(n,activeDescriptors,{seed:17,maxVehicles:180,warmupSeconds:5,signal:true,
   signals:city.signals,parking:P.build(n,city.parking),onPark:commuteParked,onBusStop:commuteBus,profileMode:flowMode,profileOffset:Math.max(0,flowClock/1000-5)});
 liveQueues=null;
}
function getAgents(t){
 if(!animate)return [];
 const marks=[];
 for(const probe of [...activeTrips,...(activeProbe?[activeProbe]:[])]){
  if(!probe?.points?.length||probe.points.length<2)continue;
  const age=(t-probe.start)/1000,duration=Math.max(1,probe.seconds);
  if(probe===activeProbe&&age>duration)continue;
  const f=probe===activeProbe?age/duration:((age/duration)%1+1)%1;
  let meters=f*probe.meters;
  for(let i=1;i<probe.points.length;i++){
   const a=probe.points[i-1],b=probe.points[i],d=Math.hypot(b.x-a.x,b.y-a.y,(b.z||0)-(a.z||0));
   if(meters<=d){marks.push({...N.mix(a,b,d?N.clamp(meters/d,0,1):0),priority:probe===activeProbe,angle:Math.atan2(b.y-a.y,b.x-a.x),kind:probe.mode==='bike'?'bike':'walk',color:'#f7d67b'});break;}
   meters-=d;
  }
 }
 for(const q of parkVisualTrips){
  const phase=((t*.00123+q.phase)%(2*q.length)+2*q.length)%(2*q.length),back=phase>q.length;
  let left=back?2*q.length-phase:phase;
  for(const seg of q.segments){
   if(left<=seg.length){marks.push({...N.mix(seg.a,seg.b,left/seg.length),z:0,kind:'walk',angle:seg.angle+(back?Math.PI:0),id:q.id,color:q.color});break;}
   left-=seg.length;
  }
 }
 return [...marks,...(micro?.agents()||[]),...(pedestrians?.agents(t)||[]),...T.agents(transitMetrics,t).filter(q=>!serviceOps||!['metro','rail','tram','ferry'].includes(q.mode)||q.freight>0&&q.mode==='rail'),...(serviceOps?.agents()||[])];
}
function renderFlow(s){
 if(!s||!['traffic','parking'].includes(layer))return;
 const name=flowMode==='auto'?s.periodName:flowMode==='low'?'固定低峰':'固定高峰';
 const w=s.rolling;
 $('flow-stats').innerHTML=lines([
 ['时段',name],['近 30 秒 · 到达／完成',w.offered+' / '+w.completed+' 辆'],['在路／候入',s.vehicles+' / '+s.backlog+' 辆'],
 ['实时排队',s.queued+' 辆'],['回堵入口',s.spillback+' 个'],['累计换道',s.laneChanges+' 次'],
 ['本轮未入场',s.lostDemand+' 辆'],
 ...(layer==='traffic'?Object.entries(s.busPriority||{}).filter(([,q])=>q.enabled).slice(0,10).map(([id,q])=>[
  '公交优先 '+clean(id),'延长 '+q.grants+' 次／'+wellNum(q.extra)+' 秒 · 额外绿灯过公交 '+q.buses+' 辆、其他 '+q.others+' 辆 · 信号等候 '+wellNum(q.wait)+' 车·秒']):[]),
 ...(s.parking?[['停车已占／总数',s.parking.occupied+' / '+s.parking.capacity+' 位'],['满位点／停车队首',s.parking.full+' 处 / '+s.parking.waiting+' 辆'],
  ['已停车／离位',s.parking.served+' / '+s.parking.released+' 辆'],
  ['停车等候原因','满位 '+s.parking.causes.full+' · 价高 '+s.parking.causes.price+' · 入口排队 '+s.parking.causes.entry+' · 无接点 '+s.parking.causes.unconnected+' · 不合泊位用途 '+s.parking.causes.allocation]]:[])
 ]);
}
$('flow-mode').onchange=e=>{flowMode=e.target.value;resetFlow();renderFlow(micro.stats());lastSignature='';};
function paintCoverage(){coverageGrid=null;if(!serviceKeys().includes(layer)&&layer!=='resources')return;
 const cells=[],dopt=layer==='resources'?districtOpts():null;for(let y=6;y<800;y+=12)for(let x=6;x<1200;x+=12){const p={x,y};let v=layer==='resources'?(X.TYPES[opts.districtType]?X.resource(city.industry,opts.districtType,p,{...dopt,month:city.month}).strength:D.resource(opts.districtType,p,dopt)):(['water','power'].includes(layer)&&U.isManaged(city.utilities,layer)?(onLand(p)?U.at(utilityMetrics,layer,p):0):C.serviceAt(metrics,layer,p));if(v>0)cells.push({x,y,strength:v});}
 coverageGrid={key:layer,cells};
}
let cargoGateways=[];
function cargoNumbers(){return H.report(city.cargo).last?.totals||{};}
function cargoOnLine(id){const g=H.report(city.cargo).last?.gateways?.find(x=>x.id.endsWith('-'+id)&&x.mode!=='road');return (g?.departed||0)+(g?.arrived||0);}
let parksView=null,parkRouteCache=null,parkVisualTrips=[];
function makeParkActors(r){
 const list=[];
 for(const p of Object.values(r?.districts||{})){
  const park=city.parks.parks.find(x=>x.districtId===p.id);
  for(const v of (p.paths||[])){
   if(v.visitors<=0||list.length>=32)continue;
   const points=park?.paths.find(x=>x.id===v.id)?.points;
   if(!points)continue;
   const segments=points.slice(1).map((b,i)=>{const a=points[i];return {a,b,length:N.dist(a,b),angle:Math.atan2(b.y-a.y,b.x-a.x)};}).filter(v=>v.length>.1);
   const length=segments.reduce((n,v)=>n+v.length,0);if(!length)continue;
   const num=Math.min(4,1+Math.floor(v.visitors/21));
   for(let i=0;i<num&&list.length<32;i++)list.push({id:'park-visitor-'+v.id+'-'+i,segments,length,phase:2*length*(i+.28)/num,color:['#f0c887','#adc5d2','#dcab9d','#a5bc8a'][i]});
  }
 }
 return list;
}
function parkZones(tr=city){return tr.districts.districts.filter(z=>z.type==='park');}
function parkOperatingOptions(tr=city){
 if(!tr.parks.parks.length)return {land:onLand,water:N.water};
 const net=effective||tr.network,a=tr.activeTravel;
 if(!parkRouteCache||parkRouteCache.net!==net||parkRouteCache.a!==a)parkRouteCache={net,a,g:A.build(a,net),cache:new Map(),at:new Map()};
 const c=parkRouteCache,wet=N.water;
 const fp=p=>({x:p.x,y:p.y,z:0});
 function gateAccess(p){
  const k=p.x+':'+p.y;if(!c.at.has(k))c.at.set(k,!!A.route(c.g,fp(p),fp(p),'walk',{radius:27,water:wet}));
  return c.at.get(k);
 }
 return {land:onLand,water:wet,gateAccess,labor:L.report(tr.labor),dayVisitorOrigins:regional?.dayVisitorOrigins||[],accessFor(home,gate){
  if(N.dist(home,gate)>490)return Infinity;
  const k=[home.x,home.y,gate.x,gate.y].join(':');
  if(!c.cache.has(k)){
   if(c.cache.size>=14000)c.cache.clear();
   c.cache.set(k,A.route(c.g,fp(home),fp(gate),'walk',{radius:41,water:wet})?.meters??Infinity);
  }
  return c.cache.get(k);
 }};
}
function wellbeingParkMetrics(){
 if(!parksView||!city.parks.parks.length)return metrics;
 return {...metrics,lots:Object.fromEntries(Object.entries(metrics.lots||{}).map(([id,q])=>{
  const v=PL.sample(parksView,id);return [id,v>q.park?{...q,park:v}:q];
 }))};
}
function parkFoot(p,t){const a=PL.ASSETS[t];return padShape(p,a.width,a.depth);}
function parkHit(p,tr=city,alsoPaths=true){
 for(const q of tr.parks.parks){
  const a=q.assets.find(x=>{const d=PL.ASSETS[x.type];return Math.abs(p.x-x.x)<d.width/2+2&&Math.abs(p.y-x.y)<d.depth/2+2;});
  if(a)return a;
  const path=alsoPaths&&nearestPolyline(q.paths,p,10/camera.zoom);if(path)return path;
 }
 return null;
}
function parkObstacles(tr){
 return [...tr.civic.lots.filter(l=>l.level>0),...tr.civic.services,...tr.education.sites,...tr.justice.sites,...tr.care.sites,...tr.social.sites,
  ...tr.transit.stations.map(v=>({...v,width:(T.FACILITIES[v.type]?.radius||10)*2,depth:(T.FACILITIES[v.type]?.radius||10)*2})),
  ...tr.industry.modules,...tr.parking.lots,...tr.parks.parks.filter(q=>q.districtId!==opts.parkDistrict).flatMap(q=>q.assets.map(v=>({...v,...PL.ASSETS[v.type]})))];
}
function parkBuild(p,pts){
 const tr=structuredClone(city),type=pts?opts.parkPath:opts.parkAsset;
 if(!opts.parkDistrict)return {ok:false,reason:'请先在公园管理里启用一个特别公园区'};
 if(!pts&&p){
  const d=PL.ASSETS[type],near=N.snap({nodes:[],edges:tr.network.edges.filter(e=>e.kind==='road')},{...p,z:0},Math.hypot(d.width,d.depth)/2+15,true);
  const e=near&&tr.network.edges.find(v=>v.id===near.edge);
  if(e&&N.dist(p,near)<N.crossSection(e).width/2+Math.min(d.width,d.depth)*.49)return {ok:false,reason:'设施不能盖到行车道；入口请放在路边'};
  facilityClaim(tr,p,d.width,d.depth);
 }
 if(pts)constructionLots(tr,{points:pts,clearance:PL.PATHS[type].width/2});
 const r=PL.plan(tr.parks,tr,{districtId:opts.parkDistrict,kind:pts?'path':'asset',type,...p,points:pts},{land:onLand,water:N.water,occupied:parkObstacles(tr),cash:tr.network.cash});
 if(!r.ok)return r;
 if(!PL.add(tr.parks,r))return {ok:false,reason:'施工项目没有加入蓝图'};
 tr.network.cash-=r.cost;
 const f=pts?null:parkFoot(p,type);
 return {...r,tr,geometry:pts?{kind:'active',points:pts,width:PL.PATHS[type].width}:{kind:'service',points:f,closed:true,foundation:f},
   title:'建设 '+(pts?PL.PATHS[type].name:PL.ASSETS[type].name)};
}
function placeParkItem(p){
 if(opts.parkMode==='path'){
  if(draft.length>=24)return notify('一段可以有 24 个点。完成后可接着建下一段',true);
  draft.push({...p,z:0});notify('已选步道第 '+draft.length+' 点；可继续或点完成');return;
 }
 const q=parkBuild(p);
 if(!q.ok)return notify(q.reason,true);
 beginPlan(q.tr,q,q.geometry,q.title,'parkLife','与入口和步道相接后才能开放');
}
function campusZones(tr=city){return tr.districts.districts.filter(z=>z.type==='university');}
function campusOptions(tr=city){return {network:tr===city?(effective||tr.network):tr.network,activeTravel:tr.activeTravel,land:onLand,water:N.water};}
function campusAssets(tr=city){return tr.campus.campuses.flatMap(q=>q.assets);}
function campusAt(p,tr=city){return campusAssets(tr).find(v=>{const q=CL.ASSETS[v.type];return Math.abs(p.x-v.x)<q.width/2+2&&Math.abs(p.y-v.y)<q.depth/2+2;});}
function campusStart(p){
 const d=CL.ASSETS[opts.campusAsset],tr=structuredClone(city),pad=padShape(p,d.width,d.depth);
 if(!opts.campusDistrict)return notify('先在大学管理里绑定大学主楼与大学区',true);
 facilityClaim(tr,p,d.width,d.depth);
 const occupied=[...parkObstacles(tr),...tr.parks.parks.flatMap(q=>q.assets.map(v=>({...v,width:PL.ASSETS[v.type].width,depth:PL.ASSETS[v.type].depth})))];
 const q=CL.plan(tr.campus,tr,{districtId:opts.campusDistrict,type:opts.campusAsset,...p},{...campusOptions(tr),cash:tr.network.cash,occupied});
 if(!q.ok)return notify(q.reason,true);
 if(!CL.add(tr.campus,q))return notify('无法把校园配套列入施工蓝图',true);
 tr.network.cash-=q.cost;
 beginPlan(tr,q,{kind:'service',closed:true,points:pad,foundation:pad},'建设 '+d.name,'campusLife','须通过步行路线连到大学主楼；启用后按实际工作人员和学生运营');
}
function campusProductivity(careers=true){
 const base=careers?(CR.report(city.careers).activity||{}):{},college=CL.report(city.campus).activity||{};
 const out={...base};
 for(const [id,f] of Object.entries(college))if(Number.isFinite(f))out[id]=Math.min(1.35,Math.max(.75,(out[id]??1)*f));
 return out;
}
function mobilityState(v,month){
 const integer=x=>Number.isFinite(x)?Math.trunc(N.clamp(x,0,1000000)):0;
 const rows=(data,keys,limit)=>Array.isArray(data)?data.slice(0,limit).map(r=>Object.fromEntries(keys.map(k=>[k,typeof r?.[k]==='string'?r[k].slice(0,150):integer(r?.[k])]))):[];
 const numbers=(keys,r)=>Object.fromEntries(keys.map(k=>[k,integer(r?.[k])]));
 const raw=v?.month===month?v:{};
 return {month:raw.month||0,assigned:numbers(['walk','bike','bikeRail','drive','transit','pr'],raw.assigned),
  shifts:numbers(['early','day','late'],raw.shifts),reasons:numbers(Object.keys(WM.REASONS),raw.reasons),
  ...numbers(['operatedLines','total','denied','rejections','pairs','routes'],raw),searchLimit:!!raw.searchLimit,cycleLimited:!!raw.cycleLimited,staggered:!!raw.staggered,
  lines:rows(raw.lines,['line','mode','physicalId','boardings','peakLoad','capacity'],200),
  lots:rows(raw.lots,['id','peak','capacity','commuters'],120),bikeRacks:rows(raw.bikeRacks,['id','peak','capacity','commuters'],90)};
}
function monthlyMobility(){
 const n=effective||city.network;
 const hasBike=city.activeTravel.links.some(r=>r.type==='bike');
 const hasTransit=n.buses.some(b=>!b.broken&&b.path?.length)||Object.values(transitMetrics?.lines||{}).some(l=>l.valid&&['metro','rail','tram','ferry'].includes(l.mode)&&l.points?.filter(p=>!p.external).length>=2);
 if(!hasBike&&!hasTransit)return null;
 const localWalk=city.activeTravel.links.length?A.build(city.activeTravel,n):null;
 const cycle=hasBike?(a,b)=>A.assessBike(localWalk,a,b,{water:N.water,maxSeconds:250}):null;
 const model={network:n,isLand:onLand,loads:load,cycle,config:{staggered:city.mobilityPolicy.staggered,pathBudget:1800}};
 if(!hasTransit)return WM.create(model);
 const parkingConfig=P.build(n,city.parking);
 const depots=city.transit.stations.filter(s=>s.type==='busDepot'&&hasRoad(s,55,n));
 const fleetByDepot=new Set(n.buses.filter(b=>depots.some(d=>b.stops.some(id=>{const q=n.nodes.find(x=>x.id===id);return q&&N.dist(q,d)<110;}))).map(b=>b.id));
 const args={network:n,transitMetrics,parking:city.parking,parkingConfig,isLand:onLand,extraWalking:localWalk?(a,b)=>A.route(localWalk,a,b,'walk'):null,loads:load,frequency:city.finance.frequency,depotLines:fleetByDepot,maxWalk:230,maxTransfers:2};
 const base=CommuteNetwork.create(args),service=makeService(city,base.lines,n,base.transfers),lines=service.lines();
 if(!lines.length)return hasBike?WM.create(model):null;
 const planner=CommuteNetwork.create({...args,operatingLines:lines});
 return WM.create({...model,planner,lines:planner.lines,parkingConfig,bikeSites:hasBike?bikeHubOptions(city,planner).filter(s=>s.usable&&s.spots):[]});
}
const GRID_DRILLS={dry:{name:'枯水演练',weather:{drought:1,purity:.6}},outage:{name:'供电中断演练',weather:{solar:.20,wind:.23}}};
let gridPlan=null,gridFrameMonth=0,gridCost=0,gridFrameDuration=false;
function utilityScenario(target){
 const base=U.evaluate(target.utilities,target.civic);
 if(!target.grid.enabled)return {results:base,plan:null};
 const legacy=Object.values(base.sources).filter(q=>q.active).map(q=>{
  const p=target.civic.services.find(v=>v.id===q.id);return {...q,x:p.x,y:p.y};
 });
 const drill=target.gridDrill?.month===target.month?GRID_DRILLS[target.gridDrill.kind]:null;
 const supply=base.componentDemand,powerKey=Object.entries(supply.power).sort((a,b)=>b[1]-a[1])[0]?.[0]??legacy.find(q=>q.type==='power')?.component;
 const outages=drill&&target.gridDrill.kind==='outage'&&powerKey!=null?{power:{[powerKey]:.82}}:null;
 const geo={legacy,demand:supply,weather:drill?.weather,outages,isLand:onLand,water:N.water,
  access:(type,p)=>U.isManaged(target.utilities,type)?U.connections(base,p,type)[0]?.component??null:null,
  distance:(type,a,b,component)=>U.routeDistance(base,a,b,type,component)};
 const plan=GR.prepare(target.grid,target,geo);
 const results=U.evaluate(target.utilities,target.civic,{syntheticSources:plan.sources,sourceOverrides:plan.overrides,quality:plan.quality,strictComponents:true});
 return {results,plan,geo};
}
function advancedUtilityEvaluation(settle){
 const {results,plan,geo}=utilityScenario(city);
 if(!plan){gridPlan=null;gridCost=0;return results;}
 if(settle){
  const x=GR.advance(city.grid,city,{...geo,plan,usage:results.sources});
  if(!x.ok)console.warn('Grid settlement rejected:',x.reason);
  gridFrameMonth=city.month;gridFrameDuration=true;gridCost=x.ok?x.totals.cost:plan.upkeep;
 }else{
  const book=GR.report(city.grid);gridCost=gridFrameDuration&&gridFrameMonth===city.month?book.totals.cost:plan.upkeep;
 }
 gridPlan=plan;return results;
}
function wastewaterAround(lot){
 if(!city.grid.enabled||!U.isManaged(city.utilities,'water'))return 0;
 const key=utilityMetrics?.details?.[lot.id]?.water?.component,r=GR.report(city.grid).byComponent.water[key];
 return r?.used>0?.14*N.clamp(1-(r.treated||0)/r.used,0,1):0;
}
function gridAt(p){
 return city.grid.sites.find(v=>{const q=GR.TYPES[v.kind];return Math.abs(p.x-v.x)<q.width/2+2&&Math.abs(p.y-v.y)<q.depth/2+2;});
}
function placeGrid(p){
 const trial=structuredClone(city),d=GR.TYPES[opts.gridAsset],g=padShape(p,d.width,d.depth);
 const n=trial.network,point={...p,z:0},hit=N.snap({nodes:[],edges:n.edges.filter(e=>e.kind==='road')},point,Math.hypot(d.width,d.depth)/2+13,true);
 const edge=hit&&n.edges.find(v=>v.id===hit.edge);
 if(edge&&N.dist(hit,p)<N.crossSection(edge).width/2+Math.min(d.width,d.depth)*.5)return notify('设施不能盖到机动车道',true);
 facilityClaim(trial,p,d.width,d.depth);
 const q=GR.add(trial.grid,trial,{kind:opts.gridAsset,...p},{isLand:onLand,water:N.water,cash:trial.network.cash,occupied:[...parkObstacles(trial),...campusAssets(trial)]});
 if(!q.ok)return notify(gridError(q.reason),true);
 U.setManaged(trial.utilities,d.type);
 trial.network.cash+=q.cashDelta;
 beginPlan(trial,q,{kind:'service',closed:true,points:g,foundation:g},'建设 '+d.name,'gridLife','必须接入同类型实体管线才可用；天气和储备按月结算');
}
const gridError=k=>GR.REASONS[k]||({invalidAsset:'选择有效设施',limit:'设施达到上限',land:'占地必须位于可建陆地',overlap:'与既有建筑重叠',cash:'市库不足'})[k]||'当前不能建设';
function refresh(settleLabor=false,campusSession=null){
 applyIncident();const fin=city.finance;
 utilityMetrics=advancedUtilityEvaluation(settleLabor);
 regional=Outside.assess(effective,M.gates(mapId),city.civic,map,N);
 const districtBase=D.evaluate(city.districts,city.civic,districtOpts());
 parksView=PL.evaluate(city.parks,city,parkOperatingOptions());
 parkVisualTrips=makeParkActors(parksView);
 industryReport=X.report(city.industry,city,industryOptions());
 districtMetrics=CL.merge(PL.merge(X.merge(districtBase,industryReport),parksView),CL.report(city.campus,city.campus.campuses.length?city:undefined,campusOptions()));
 updateDistrictTransit();
 const supply=supplyOptions(settleLabor?H.begin(city.cargo,city,{gateways:cargoGateways}).imports:city.cargo.inbound);E.allocate(city.civic,{...fin,economy:city.economy},supply);
 econ=E.evaluate(city.civic,{...fin,economy:city.economy},supply);
 metrics=C.evaluate(city.civic,activeRoads,civicOptions());
 if(settleLabor){
  const career=CR.prepare(city.careers,city),mobility=monthlyMobility();
  const family=(city.social.familyCap||city.social.familyHistory.length)?R.familyPlan(city.social,city,city.month,socialOptions()):null;
  const employed=L.advance(city.labor,city,{education:Q.report(city.education),economy:econ,civicMetrics:metrics,network:effective||city.network,activeTravel:city.activeTravel,water:N.water,career,mobility,roadLoads:load,familySupport:family?.slotsByHome});
  R.recordFamily(city.social,family,employed);
  city.workMobility=mobilityState(mobility?{...mobility.report(),month:city.month,staggered:city.mobilityPolicy.staggered}:null,city.month);
  const transitionAccess=city.careers.transitionCap?Q.workshopAccess(city.education,city,{...campusOptions(),workshopMonth:city.month}):null;
  CR.advance(city.careers,city,employed,career,{transitionAccess});
  industryReport=X.advance(city.industry,city,industryOptions());
  SoilRecovery.advance(city.soil,city.month,industryReport,city.network.cash,city.soil.plan?soilAccess():null);
  parksView=PL.advance(city.parks,city,parkOperatingOptions());
  parkVisualTrips=makeParkActors(parksView);
  districtMetrics=CL.merge(PL.merge(X.merge(districtBase,industryReport),parksView),CL.report(city.campus,city.campus.campuses.length?city:undefined,campusOptions()));
  R.advance(city.social,city,{...socialOptions(),incidents:city.civicEvents,labor:L.report(city.labor),industry:industryReport});
  const academy=campusSession?CL.advance(city.campus,city,{...campusOptions(),education:Q.report(city.education),labor:L.report(city.labor),industry:industryReport,social:R.report(city.social,city,socialOptions())},campusSession):CL.report(city.campus);
  const industrial=X.merge(districtBase,industryReport),recreation=PL.merge(industrial,parksView);
  districtMetrics=CL.merge(recreation,academy);districtEvidence=districtEvidenceOf(districtBase,[industrial,recreation,districtMetrics]);
  G.advance(city.progression,city,{network:effective,civicMetrics:metrics});
  updateDistrictTransit();
  const available=H.begin(city.cargo,city,{gateways:cargoGateways});
  const baseSupply=supplyOptions(available.imports),fiscal={...fin,economy:city.economy};
  const raw=E.evaluate(city.civic,fiscal,baseSupply);
  const prices=Object.fromEntries(Object.entries(W.report(city.market).products||{}).map(([k,p])=>[k,p.price]));
  const quote=H.plan(city.cargo,city,{gateways:cargoGateways,market:raw,prices});
  let finalSupply={...baseSupply,imports:quote.imports,exports:quote.exports};
  econ=E.evaluate(city.civic,fiscal,finalSupply);
  const result=H.advance(city.cargo,city,{gateways:cargoGateways,market:econ,plan:quote,prices});
  if(!result.ok){
   // An inconsistent cargo frame must never remove or create market stock.
   finalSupply=supplyOptions();econ=E.evaluate(city.civic,fiscal,finalSupply);
   console.warn('Cargo settlement rejected:',result.reason);
  }
  const factors=Object.values(finalSupply.activity||{}),neutral=factors.some(v=>Math.abs(v-1)>.001)?E.evaluate(city.civic,fiscal,{...finalSupply,activity:campusProductivity(false)}):econ;
  city.careerProduction=careerProduction({month:city.month,products:Object.fromEntries(Object.keys(E.PRODUCTS).map(k=>[k,{
   output:econ.products[k].output,neutral:neutral.products[k].output,delta:econ.products[k].output-neutral.products[k].output
  }]))},city.month);
  W.advance(city.market,city,econ,{supply:finalSupply,labor:L.report(city.labor)});
  metrics=C.evaluate(city.civic,activeRoads,civicOptions());
  const wellbeingSource={civicMetrics:wellbeingParkMetrics(),labor:L.report(city.labor),market:W.report(city.market),incidents:I.report(city.civicEvents),industry:industryReport,social:R.report(city.social,city,socialOptions())};
  const eligible=city.housingAid.cap>0?WB.forecast(city.wellbeing,city,wellbeingSource):{month:city.month};
  const housingPaid=HousingSupport.advance(city.housingAid,eligible,city.network.cash);
  WB.advance(city.wellbeing,city,{...wellbeingSource,rentSupport:housingPaid?.byLot});
 }
 if(settleLabor&&city.labor.last){
  const {byWork,...f}=L.fiscal(city.labor,city,{economy:econ,civicMetrics:metrics});
  city.labor.last.fiscal=f;
  for(const sector of Object.values(city.labor.last.bySector))sector.tax=0;
  for(const [id,w] of Object.entries(city.labor.last.byWork)){
   w.tax=byWork[id]||0;
   if(city.labor.last.bySector[w.sector])city.labor.last.bySector[w.sector].tax+=w.tax;
  }
 }
 socialReport=R.report(city.social,city,socialOptions());
 const pop=metrics.totals?.population||0;
 grant=Math.max(0,Math.round(map.grant-pop*1.45));
 const works=PW.forecast(city.publicWorks,city,publicWorksOptions());
 const road=works.roadSpend;
 const bus=(fin.frequency==='frequent'?410:220)*city.network.buses.filter(b=>!b.broken).length,interest=0,principal=0;
 const virtualCargoIncome=Object.values(transitMetrics.lines||{}).reduce((n,l)=>n+(l.cargo||0)*({rail:9,ship:12,cargoPlane:21}[l.mode]||0),0);
 const settledCargo=H.report(city.cargo).last;
 // Service income follows completed orders rather than the old estimate; private cargo value is not city income.
 const cargoLevy=settledCargo?Math.round((settledCargo.totals.arrivedImports||0)*.75+(settledCargo.totals.paidExports||0)*1.20):0;
 const infra=(utilityMetrics.maintenance||0)+gridCost, transit=Math.round(((transitMetrics.total?.net||0)-virtualCargoIncome)*(map.port+map.air)/2),district=Math.round(districtMetrics.total?.net||0),regionalNet=(regional.net||0)-(regional.freight||0)*17+cargoLevy;
 const parking=city.parking.lots.reduce((v,l)=>v+P.LOTS[l.type].monthly,0);
 const bikeRackExpense=Object.values(normalizeBikeHubs(city.bikeHubs,city.transit)).reduce((sum,n)=>sum+RACK_FEES[n],0);
 const walking=Math.round(city.activeTravel.links.reduce((v,l)=>v+(Number(A.TYPES[l.type].maintenance)||0)*l.length,0))+bikeRackExpense;
 const upkeep=techCosts().careUpkeep??1,social=Math.round(R.maintenance(city.social)*upkeep),care=Math.round(K.maintenance(city.care,city,careOpts())*upkeep),justice=J.maintenance(city.justice,city,{network:effective||city.network,water:N.water}),school=Q.maintenance(city.education),chains=Math.round(econ.totals?.taxAdjustment||0),laborTax=L.report(city.labor).month?L.fiscal(city.labor,city,{economy:econ,civicMetrics:metrics}):null;forecast={laborTax,social,care,justice,school,works,road,bus,infra,parking,walking,bikeRackExpense,transit,district,regionalNet,chains,interest,principal,net:grant+(metrics.totals?.net||0)+(works.baseWaste-works.wasteSpend)-road-bus-infra-parking-walking-school-justice-care-social+transit+district+regionalNet+chains+(laborTax?.adjustment||0)};
 forecast.baseNet=forecast.net;forecast.inputs=balanceInputs();
 forecast.balance=B.forecast(city.balance,city,forecast.inputs);forecast.operatingNet=forecast.balance.net;
 forecast.finance=V.forecast(city.credit,city,{cash:city.network.cash,operatingNet:forecast.operatingNet,month:city.month+1});
 forecast.net=forecast.finance.net;forecast.interest=forecast.finance.interest;forecast.principal=forecast.finance.principal;buildTraffic();sceneWorld=showWorld();paintCoverage();stats();renderOperationsCheck();renderDetails();if(tool==='active'&&opts.activeAction==='bikeCommute'&&bikeProof){bikeProof=null;showBikeProof();updatePreview();}if(tool==='active'&&opts.activeAction==='stepFree'&&accessProof){accessProof=null;activeResult=null;activeProbe=null;showAccessProof();updatePreview();}
 if(tool==='driveReview'||tool==='survey'||tool==='crossing')updatePreview();}
const firstCityDialog=$('first-city-dialog');
function firstCityAction(action){
 if(pending||draft.length)return;
 firstCityDialog.close();
 if(action==='budget'||action==='lot-growth-open'||action==='grid-open'){$(action).click();return;}
 const pick=action==='house'||action==='jobs'?'frontage':action==='water'||action==='power'?'service':action;
 if(pick==='service')opts.service=action;
 if(pick==='frontage'){opts.zone=action==='house'?'residential':'commercial';opts.density=1;opts.frontageMode='route';}
 if(pick==='road'){opts.profile='r2';opts.startZ=opts.endZ=0;opts.shape='line';opts.oneway=false;opts.bus=false;}
 $('tool-search').value='';updateToolFinder();
 $('tools').querySelector('[data-tool="'+pick+'"]')?.click();
 if(pick==='service')setLayer(action);
 if(pick==='frontage')setLayer('zones');
 showTools();hover=null;updatePreview();canvas.scrollIntoView({block:'nearest'});canvas.focus({preventScroll:true});
}
function showFirstCity(){
 if(modalOpen())return;
 const v=FirstCity.assess(city,metrics,forecast),blocked=!!pending||!!draft.length,number=x=>format.format(x);
 const powerAction=U.isManaged(city.utilities,'power')?'grid-open':'power';
 const waterAction=U.isManaged(city.utilities,'water')?'grid-open':'water';
 const steps=[
  ['street','一条可临街建设的道路',v.street?'当前 '+number(v.street)+' 条普通临街路段。':'还没有可临街建设的地面道路。','先沿平坦陆地拉一条短的双向街道，审核造价后再施工。高架和高速不能作为楼房门口。',[['道路 · 双向两车道','road']]],
  ['homes','规划住宅',v.homes?'已有 '+number(v.homes)+' 块接入街道的住宅用地。':'还没有接入街道的住宅用地。','在这条街上点两处，用沿街分区划低密住宅。不需手动盖普通住宅。',[['低密沿街住宅','house']]],
  ['jobs','留出就业用地',v.jobs?'已有 '+number(v.jobs)+' 块接入街道的商办或工业用地。':'还没有接入街道的商办或工业用地。','先在附近短街划一点低密商业，避免一开始给道路和设施付过多养护；用地不是已兑现的岗位。',[['低密沿街商业','jobs']]],
  ['utilities','给住宅接通基础水电',v.homes?number(v.ready)+'／'+number(v.homes)+' 块住宅同时有基础水电；达到供水阈值 '+number(v.water)+'，达到供电阈值 '+number(v.power)+'。':'先划住宅；此处才会显示实际水电覆盖。','同一块住宅需同时有水、电。启用实体管网后，应检查设施有没有接到同类型线路以及实际供给。',[['查供水',waterAction],['查供电',powerAction]]],
  ['month','查看一次真实月结',v.month?'第 '+v.month.month+' 月记录：'+number(v.month.pop)+' 人，月度结余 ¥'+number(v.month.net)+'。':'尚无已结算月份。','当前可见 '+number(v.residents)+' 位有道路接入的住户'+(v.nextNet==null?'。':'；下一月预计结余 ¥'+number(v.nextNet)+'（未入账）。')+'回地图用「推进一月」，再检查成长与财政，不必急着扩张。',[['查看财政','budget'],['查看地块成长','lot-growth-open']]]
 ];
 const next=v.steps.indexOf(false),done=v.steps.filter(Boolean).length;
 $('first-city-progress').textContent=done+'／5 项已有实况证据'+(next>=0?' · 建议先做第 '+(next+1)+' 项。':' · 可以继续探索公共交通和产业。');
 $('first-city-mode').textContent=(sandbox?'沙盒：可练习，和经营档分开。':'经营：先看地权和资金，别把钱全用在首轮施工。')+(batch?' 仅计算已施工项目，批量蓝图待提交不计入。':'')+(blocked?' 有尚未完成的施工，关闭向导后先收尾或取消。':'');
 $('first-city-steps').replaceChildren(...steps.map(([id,title,evidence,how,actions],i)=>{
  const li=document.createElement('li'),h=document.createElement('h3'),p=document.createElement('p'),hint=document.createElement('p'),buttons=document.createElement('div');
  li.dataset.phase=id;li.dataset.complete=String(v.steps[i]);li.dataset.next=String(i===next);
  h.textContent=(v.steps[i]?'已达成 · ':'待完成 · ')+title;p.textContent=evidence;hint.className='help';hint.textContent=how;
  buttons.setAttribute('role','group');buttons.setAttribute('aria-label',title+'操作');
  for(const [label,action] of actions){const b=document.createElement('button');b.type='button';b.textContent=label;b.dataset.guideAction=action;b.disabled=blocked;b.onclick=()=>firstCityAction(action);buttons.append(b);}
  li.append(h,p,hint,buttons);return li;
 }));
 firstCityDialog.showModal();$('first-city-close').focus();
}
$('first-city-open').onclick=showFirstCity;
$('first-city-close').onclick=()=>firstCityDialog.close();
function showObserve(key,focus=false){
 const next=$('observe-'+key);
 if(!next)return;
 for(const b of document.querySelectorAll('[data-observe]')){
  const active=b.dataset.observe===key;
  b.setAttribute('aria-pressed',String(active));
  $(b.getAttribute('aria-controls')).hidden=!active;
  if(active&&focus)b.focus({preventScroll:true});
 }
 $('reports-region').scrollTop=0;
}
function revealSelection(){
 renderDetails();
 if(!Object.keys(selected).length||mapFocus)return;
 showObserve('inspect');
 if(batchMobileLayout.matches)setMobilePanel('data',false);
}
function operationsChecklist(){
 const developed=city.civic.lots.filter(l=>l.level>0),homes=developed.filter(l=>l.type==='residential');
 let served=0,connectedDry=0,disconnected=0;
 for(const l of homes){
  const m=metrics.lots?.[l.id],n=Math.max(0,l.occupants||0);
  if(!m?.roadId)disconnected+=n;
  else if(m.water<.25||m.power<.25)connectedDry+=n;
  else served+=n;
 }
 const residents=served+connectedDry+disconnected;
 const severed=developed.filter(l=>!metrics.lots?.[l.id]?.roadId).length,blocked=trafficStats.disrupted||0;
 const pausedBus=(effective||city.network).buses.filter(b=>b.broken).length;
 const financial=forecast.net<0;
 const open=(cargoGateways||[]).filter(g=>g.connected).length;
 const queued=Number(city.cargo?.last?.totals?.queued)||0;
 return [
  {id:'access',action:'mobility-open',title:'道路与通勤',state:severed||blocked?'watch':'okay',detail:severed||blocked?severed+' 宗已开发地块失去道路；'+blocked+' 人原通勤受影响':'道路接入正常；'+(trafficStats.unserved||0)+' 人尚未匹配通勤'},
  ...(pausedBus?[{id:'bus',action:'service-ops-interruptions',title:'道路公交停运',state:'watch',detail:pausedBus+' 条线路断开。查看受影响线路与断点。'}]:[]),
  {id:'utility',action:'grid-open',title:'供水与供电',state:connectedDry?'watch':disconnected||!residents?'setup':'okay',detail:connectedDry?Math.round(connectedDry)+' 位已接道路住户仍缺水或电':disconnected?'先恢复道路接入，再检查这些住户的水电':residents?Math.round(served)+' 位住户已获基本水电':'住户入住后开始统计'},
  {id:'budget',action:'budget',title:'下一月财政',state:financial?'watch':'okay',detail:(financial?'预计赤字 ':'预计结余 ')+'¥'+format.format(Math.abs(Math.round(forecast.net||0)))+' · 未计入本月现金'},
  {id:'cargo',action:'cargo-open',title:'对外货运',state:!open&&queued>0?'watch':open?'okay':'setup',detail:open?open+' 个口岸可接受货运':queued>0?'无连通口岸；上次结算还有 '+format.format(queued)+' 单位排队':'无连通口岸；需要对外运货时再设接点或货站'}
 ];
}
function renderOperationsCheck(){
 const all=operationsChecklist(),alerts=all.filter(q=>q.state==='watch'),other=all.filter(q=>q.state!=='watch');
 $('operations-month').textContent='第 '+city.month+' 月';
 const label=alerts.length?alerts.length+' 项需要关注':'暂无待处理事项';
 if($('operations-status').textContent!==label)$('operations-status').textContent=label;
 function row(q){
  const b=document.createElement('button'),t=document.createElement('strong'),d=document.createElement('small');
  b.type='button';b.className='operations-note';b.dataset.state=q.state;b.dataset.check=q.id;
  t.textContent=q.title;d.textContent=q.detail;b.append(t,d);b.onclick=()=>{
   if(q.action!=='service-ops-interruptions')return $(q.action)?.click();
   showObserve('layers');
   setLayer('serviceOps');
   const line=Object.values(serviceOps?.report().lines||{}).find(l=>l.mode==='bus'&&!l.valid);
   if(line){const select=$('service-ops-line');select.closest('details').open=true;select.value=line.id;serviceLineForm();renderServiceOps();select.focus({preventScroll:true});}
   $('service-ops-title').scrollIntoView({block:'nearest',behavior:'instant'});
  };return b;
 }
 for(const [id,items] of [['operations-rows',alerts],['operations-other',other]]){
  const el=$(id),signature=JSON.stringify(items);
  if(el.dataset.signature!==signature){el.dataset.signature=signature;el.replaceChildren(...items.map(row));}
 }
}
function transitDemandLots(){
 const other=Object.fromEntries(Object.entries(districtMetrics.districts).filter(([,d])=>!X.TYPES[d.type]));
 return [...city.civic.lots,...D.freightLots({districts:other}),...X.freightLots(industryReport)];
}
function passengerNetworkFor(quotas,lots=transitDemandLots()){
 return T.evaluate(city.transit,{...city.civic,lots},{...transitOpts(),airportBoost:districtMetrics.airportBoost,
  railPassenger:G.checkFeature(city.progression,'rail').ok,railCargo:G.checkFeature(city.progression,'cargoRail').ok,
  passengerRailPermit:mapId==='basin'?line=>BasinStart.passengerPermit(city.transit,line):null,passengerQuotas:quotas});
}
function updateDistrictTransit(){
 const lots=transitDemandLots();
 transitMetrics=passengerNetworkFor(city.regionalPassengerQuotas,lots);
 cargoGateways=HG.collect(effective||city.network,M.gates(mapId),lots,transitMetrics,N,map.freight);
}
function supplyOptions(imports={},exports={}){
 const local=industryReport?.local||{};
 const rpt=L.report(city.labor),staff=rpt.month?Object.create(null):null;
 if(staff)for(const [id,w] of Object.entries(rpt.byWork||{}))staff[id]=w.employees;
 if(staff)for(const l of city.civic.lots)if(l.type!=='residential'&&!Object.hasOwn(staff,l.id))staff[l.id]=0;
 const priceIndex=Object.fromEntries(Object.entries(W.report(city.market).products||{}).map(([id,p])=>[id,p.priceIndex]));
 const input={staff,activity:campusProductivity(),priceIndex,outside:true,local,imports,exports,importsOnly:true,exportsOnly:true,context(lot){return {waterfront:Math.abs(lot.x-N.river(lot.y))<M.width(lot.y)+55,access:hasRoad(lot,35),traffic:(regional?.visitors||0)/100,education:D.sample(districtMetrics,'education',lot)};}};
 return W.prepare(city.market,city,input,{labor:rpt});
}
function publicWorksOptions(){
 const baseRoad=Math.round(city.network.edges.reduce((n,e)=>n+e.len*(e.lanes*.28+(e.pts.some(q=>Math.abs(q.z)>3)?.85:0)),0));
 return {assetNetwork:city.network,network:effective||city.network,baseRoad,baseWaste:metrics.services?.waste?.monthly||0,loads:load,water:N.water,isLand:onLand};
}
function civicOptions(){
 const serviceOps={network:effective||city.network,water:N.water};
 const growthProviders=[
  ...(K.growthProviders?.(city.care,city,serviceOps)||[]),
  ...(J.growthProviders?.(city.justice,city,serviceOps)||[])
 ];
 const schoolGrowth=Q.growthCoverage?.(city.education,city,campusOptions())||null;
 return {...roadOpts,growthProviders,schoolGrowth,canDevelop:l=>!terrainActive()||foundation(lotFootprint(l)).ok,tax:city.finance.tax,utilityFor(lot,type){if(type==='waste'){const w=PW.sample(city.publicWorks,lot.id);if(w)return w.coverage;}return ['water','power'].includes(type)&&U.isManaged(city.utilities,type)?utilityMetrics?.lots?.[lot.id]?.[type]||0:null;},
 districtFor:lot=>({park:Math.max(D.sample(districtMetrics,'park',lot),PL.sample(parksView,lot)),education:Math.max(D.sample(districtMetrics,'education',lot),CL.sample(CL.report(city.campus),lot)),pollution:D.sample(districtMetrics,'pollution',lot)+(PW.sample(city.publicWorks,lot.id)?.pollution||0)+wastewaterAround(lot),soil:SoilRecovery.exposure(city.soil,lot)}),
 sectorFor:lot=>E.modifiers(lot,{...city.finance,economy:city.economy},econ)};
}
function justiceEventCity(){
 const newPolice=J.responders(city.justice).map(q=>({...q,funding:city.justice.sites.find(s=>s.id===q.id)?.funding??100}));
 const sites=[...newPolice,...K.responders(city.care,city)];
 return sites.length?{...city,civic:{...city.civic,services:[...city.civic.services,...sites]}}:city;
}
function justiceOpts(tr=city){return {network:tr.network,water:N.water,land:p=>onLand(p)&&!campusLand(p,3)&&!parkedLand(p,3)&&!careLand(p,3)&&!socialLand(p,3)};}
function justiceCandidate(tr,p){
 const q=J.TYPES[opts.justiceType],net=tr.network;
 const near=N.snap({nodes:[],edges:net.edges.filter(e=>e.kind==='road')},{...p,z:0},35,true);
 if(near){
  const e=net.edges.find(x=>x.id===near.edge);
  if(e&&!BP.setback(p,q.width,q.depth,near,N.crossSection(e).width/2))return {ok:false,reason:'设施占地不能压住地面道路'};
 }
 if(tr.civic.lots.some(l=>BP.overlaps({...p,width:q.width,depth:q.depth},{...l,width:l.width||12,depth:l.depth||12},1)))return {ok:false,reason:'设施占地与既有分区地块重叠'};
 return J.plan(tr.justice,tr,{...p,type:opts.justiceType},justiceOpts(tr));
}
function justiceShape(p,type){const q=J.TYPES[type],w=q.width/2,d=q.depth/2;
 return {kind:'service',closed:true,points:[{x:p.x-w,y:p.y-d},{x:p.x+w,y:p.y-d},{x:p.x+w,y:p.y+d},{x:p.x-w,y:p.y+d}]};}
function justiceAt(p){return city.justice.sites.find(s=>{const q=J.TYPES[s.type];return q&&insideSite(p,s,q.width,q.depth,3);});}
function renderJustice(){
 const v=justiceSnapshot=J.report(city.justice,city,{network:effective||city.network,water:N.water});
 const cases=v.cases||[],inmates=v.inmates||[],policy=v.policy?.selected||'balanced',staff=v.sites||[];
 $('justice-status').textContent=cases.length+' 宗待处理 · '+inmates.length+' 人在押 · 每月运转 ¥'+format.format(v.maintenance||0);
 $('justice-results').textContent=v.month?'第 '+v.month+' 月 · 新登记 '+(v.last?.received||0)+' 宗 · 完成调查 '+(v.last?.investigated||0)+' 宗 · 释放 '+(v.last?.released||0)+' 人':'推进月份后可查流转结果。';
 $('justice-queues').innerHTML=lines(Object.entries(justiceStage).map(([k,n])=>[n,cases.filter(x=>x.stage===k).length+' 宗']));
 const sel=$('justice-policy');if(!sel.children.length){for(const [k,q] of Object.entries(J.POLICIES)){const o=document.createElement('option');o.value=k;o.textContent=q.name||q.label||k;sel.append(o);}}
 sel.value=policy;
 const policyHint=()=>{const q=J.POLICIES[sel.value];$('justice-policy-help').textContent=(q?.detail||q?.description||q?.name||'')+(v.policy?.active?' · 仅影响与市政厅双向连通的机构。':' · 需要接通道路且经费至少 50% 的市政厅。');};
 policyHint();sel.onchange=policyHint;
 const blocked=!!(pending||batch);
 sel.disabled=$('justice-policy-apply').disabled=blocked||!staff.some(q=>q.type==='hall'&&q.connected&&q.funding>=50);
 $('justice-policy-apply').onclick=()=>{if(pending||batch)return;const tr=structuredClone(city);if(!J.setPolicy(tr.justice,sel.value))return;
  if(!save(tr)){notify(saveError,true);return;}city=tr;refresh();notify('市政政策已保存，推进月份后生效');};
 const siteList=$('justice-sites');siteList.replaceChildren();
 for(const q of staff){
  const kind=J.TYPES[q.type],row=document.createElement('div');row.className='school-entry';
  const title=document.createElement('span');title.textContent=(q.legacy?'原有':'')+kind.name+' · '+q.used+'/'+q.capacity+(q.connected?(q.governed?' · 政策生效':''):' · 未接通');
  const siteBtn=document.createElement('button');siteBtn.textContent='定位';siteBtn.onclick=()=>{focusView(q.x,q.y,1.3);selected={justice:q.id};renderDetails();};
  row.append(title,siteBtn);
  if(!q.legacy){
   const f=document.createElement('input');f.type='number';f.required=true;f.min=0;f.max=100;f.step=1;f.value=q.funding;f.setAttribute('aria-label',kind.name+' '+q.id+' 运营经费');
   const apply=document.createElement('button');apply.textContent='设置经费';apply.disabled=blocked;apply.onclick=()=>{
    if(pending||batch||!f.reportValidity())return;const tr=structuredClone(city);if(!J.setFunding(tr.justice,q.id,+f.value))return;
    if(!save(tr)){notify(saveError,true);return;}city=tr;refresh();notify('已更新设施经费');
   };
   row.append(f,apply);
  }
  siteList.append(row);
 }
 if(!siteList.children.length)siteList.textContent='在「建设 → 司法与市政」规划设施。';
 const list=$('justice-cases');list.replaceChildren();
 for(const q of cases.slice(0,20)){
  const row=document.createElement('div');row.className='civic-event';const title=document.createElement('span');
  title.textContent=q.id+' · '+(justiceStage[q.stage]||q.stage)+(q.reason?' · '+(J.REASONS[q.reason]||q.reason):'')+(q.stage==='investigation'&&q.required?' · '+q.work+'/'+q.required:'');
  const b=document.createElement('button');b.textContent='定位';b.disabled=!Number.isFinite(q.x)||!Number.isFinite(q.y);
  b.onclick=()=>{focusView(q.x,q.y,1.3);};row.append(title,b);list.append(row);
 }
 if(!list.children.length)list.textContent='没有待办案件。已响应的治安事件进入案件队列。';
 const logs=$('justice-log');logs.replaceChildren();
 const actions={received:'登记',community:'转社区服务',dropped:'未登记',expired:'处理期限已过',reassigned:'办案移交',intake:'登记',opened:'立案',investigated:'调查完成',filed:'送审',dismissed:'结案',convicted:'裁定',sentenced:'裁定',admitted:'入所',released:'释放',diverted:'转社区服务',closed:'结案',waiting:'等待'};
 for(const q of (v.log||[]).slice(-10).reverse()){
  const li=document.createElement('li');li.textContent='第 '+q.month+' 月 · '+(q.id||'')+' · '+(J.ACTIONS?.[q.action]||actions[q.action]||q.action)+(q.reason?'（'+(J.REASONS[q.reason]||q.reason)+'）':'');logs.append(li);
 }
 if(!logs.children.length)logs.textContent='暂无流转记录。';
}
$('justice-show').onclick=()=>{showObserve('layers');setLayer('justice');};
function renderLabor(){
 const v=L.report(city.labor),t=v.totals||{},f=forecast?.laborTax||v.fiscal||{};
 const employed=t.employed??t.matched??0,jobseekers=t.unemployed??t.seeking??0,open=t.vacancies??0;
 $('labor-status').textContent=v.month?'第 '+v.month+' 月 · '+employed+' 人已就业 · '+jobseekers+' 人求职 · '+open+ ' 个空缺 · 毕业后上岗 '+(t.graduatesHired||0)+' 人':'推进一月，开始按真实住户与企业岗位匹配。';
 $('labor-ledger').innerHTML=lines([['工资总额','¥'+format.format(f.wages??f.payroll??t.wages??0)],['企业经营税','¥'+format.format(f.businessTax??0)],['工资税','¥'+format.format(f.payrollTax??0)],['财政实际调整','¥'+format.format(f.adjustment??0)]]);
 const sectors=Object.entries(v.bySector||{}).filter(([,x])=>(x.jobs??x.slots??0)>0||x.employees||x.employed);
 $('labor-sectors').innerHTML=sectors.length?lines(sectors.map(([k,w])=>[clean(E.SECTORS[k]?.name||w.name||k),(w.employees??w.employed??0)+' / '+(w.jobs??w.slots??0)+' 人 · '+(w.vacancies??0)+' 空缺'])):'暂无营业企业。';
 renderLaborTriage(v);
}
function renderLaborTriage(v=L.report(city.labor)){
 const choose=$('labor-reason-filter'),prev=choose.value,area=$('labor-priority-homes'),action=$('labor-reason-action');
 let q=LaborView.inspect(v,city.civic.lots,prev||'all');
 const filters=['all',...q.groups.map(x=>x.key)];
 if([...choose.options].map(x=>x.value).join()!==filters.join()){
  choose.replaceChildren(new Option('全部原因','all'),...q.groups.map(x=>new Option(L.REASONS[x.key]||x.key,x.key)));
  if(filters.includes(prev))choose.value=prev;
 }
 if(choose.value!==prev)q=LaborView.inspect(v,city.civic.lots,choose.value);
 choose.disabled=!q.groups.length;
 $('labor-reasons').innerHTML=q.groups.length?lines(q.groups.map(({key,count,homes})=>[clean(L.REASONS[key]),format.format(count)+' 人 · '+homes+' 处住区'])):
  q.month?'在仍存续的住区里，没有已记录的求职障碍。':'先推进一个月，按实际求职分配记录障碍。';
 $('labor-neighborhood-status').textContent=q.month?'第 '+q.month+' 月已结算 · '+(q.total?'显示 '+q.rows.length+' / '+q.total+' 处相关住区。':'没有与当前筛选匹配的住区。')+(q.stale?' '+q.stale+' 名求职者原住区已变动，不列入定位。':''):'未结算，不把未评估住区当作无障碍。';
 const dominant=choose.value==='all'?q.groups[0]?.key:choose.value,guide=LaborView.GUIDE[dominant];
 $('labor-reason-guide').textContent=guide?'建议（'+L.REASONS[dominant]+'）：'+guide.description:'';
 action.hidden=!guide?.label;action.textContent=guide?.label||'';action.onclick=()=>{
  if(dominant==='qualification')setLayer('schoolAccess');
  if(dominant==='unreachable'||dominant==='capacity')$('mobility-open').click();
  if(dominant==='experience')$('career-open').click();
 };
 area.replaceChildren(...q.rows.map(x=>{
  const row=document.createElement('div'),label=document.createElement('b'),button=document.createElement('button'),reason=document.createElement('small');
  row.className='labor-triage-row';row.dataset.home=x.id;
  label.textContent='住区 '+x.id+' · '+(choose.value==='all'?x.unemployed+' 人求职':x.count+' 人受此限制');
  reason.textContent=(x.dominant?L.REASONS[x.dominant]:'没有分项记录')+' · 劳动人口 '+x.workers+' 人';
  button.type='button';button.textContent='定位';button.setAttribute('aria-label','定位住区 '+x.id);
  button.onclick=()=>{focusView(x.lot.x,x.lot.y,1.4);selected={lot:x.id};renderDetails();};
  row.append(label,button,reason);return row;
 }));
}
$('labor-reason-filter').onchange=()=>renderLaborTriage();
function parkManageAction(kind){
 if(pending||batch||!checkCanSave())return $('park-status').textContent='请先处理当前蓝图。';
 const id=$('park-zone').value,tr=structuredClone(city),p=tr.parks.parks.find(v=>v.districtId===id);
 let okay=false;
 if(kind==='adopt')okay=!!PL.adopt(tr.parks,tr,id);
 if(kind==='release')okay=PL.release(tr.parks,id);
 if(kind==='settings'){
  const b=$('park-budget'),f=$('park-fee');if(!b.reportValidity()||!f.reportValidity())return;
  okay=PL.setBudget(tr.parks,id,+b.value)&&PL.setFee(tr.parks,id,+f.value)&&PL.setAdmission(tr.parks,id,$('park-admissions').value);
 }
 if(kind==='toggle'){
  const a=p?.assets.find(g=>g.id===$('park-gate').value&&g.type==='gate');if(a)okay=PL.setGate(tr.parks,a.id,!a.open);
 }
 if(!okay)return $('park-status').textContent=kind==='release'?'需要先拆除园内设施和步道。':'设置不可用，请重新选择公园。';
 if(!save(tr))return $('park-status').textContent=saveError;
 city=tr;opts.parkDistrict=id;refresh();showTools();renderParks();$('park-status').textContent=kind==='adopt'?'已启用。先把入口放在靠近道路的一侧。':kind==='release'?'已恢复旧公园区。':'已保存。已结算财政不会被追扣。';
}
function renderParks(){
 const select=$('park-zone'),old=select.value||opts.parkDistrict,list=parkZones();
 select.replaceChildren(...list.map(p=>new Option('公园区 '+p.id,p.id)));
 if(list.some(p=>p.id===old))select.value=old;
 const id=select.value,planned=city.parks.parks.find(q=>q.districtId===id),book=PL.report(city.parks),x=parksView?.districts[id],last=book.districts[id];
 $('park-adopt').disabled=!id||!!planned||!!(pending||batch);$('park-release').disabled=!planned||!!(pending||batch);
 $('park-build').disabled=!planned;
 $('park-settings').hidden=!planned;
 $('park-summary').innerHTML=x?lines([['运营状态',PL.REASONS[x.reason]||x.reason],['主题与等级',(PL.THEMES[x.theme]||x.theme)+' · '+(PL.BANDS[x.band]||x.band)],
  ['预计居民／来客',wellNum(x.visitors-x.guestVisitors)+' / '+wellNum(x.guestVisitors)],['预计访客／待入',wellNum(x.visitors)+' / '+wellNum(x.waiting)],['入口／游憩接通',x.connectedGates+' / '+x.connectedAttractions],['预计满意／拥挤',wellNum(x.enjoyment*100)+'% / '+wellNum(x.crowding*100)+'%'],
  ['预计门票餐饮／养护','¥'+wellNum(x.income)+' / ¥'+wellNum(x.expense)],['已结算上次月报',last?'第 '+book.month+' 月 · '+last.visitors+' 访客 · 净额 '+moneyBadge(last.net):'尚未结算']]):
  id?'此处目前沿用旧公园规则。启用后将按真实入口、路径和设施结算。':'还没有公园区。先用建设工具的「特别分区 → 公园区」绘制边界。';
 if(planned){
  $('park-budget').value=planned.budget;$('park-fee').value=planned.fee;$('park-admissions').value=planned.admission;
  const gates=planned.assets.filter(v=>v.type==='gate');careerSelect($('park-gate'),gates,v=>v.id+' · '+(v.open?'开放':'关闭'));
  $('park-toggle').disabled=!gates.length||!!(pending||batch);
 }
 $('park-admissions-actual').innerHTML=last?lines([
  ['第 '+book.month+' 月接待规则',PL.ADMISSIONS[last.admission]],['居民／来客入园',wellNum(last.visitors-last.guestVisitors)+'／'+wellNum(last.guestVisitors)],
  ['居民／来客未入园',wellNum(last.waiting-last.guestWaiting)+'／'+wellNum(last.guestWaiting)],['已付来客门票','¥'+wellNum(last.guestTickets)]
 ]):'<p>尚未结算。市库收入以月报为准。</p>';
 const history=$('park-admissions-history');
 history.replaceChildren(...(book.admissionHistory||[]).filter(r=>r.id===id).slice(-6).reverse().map(r=>{
  const li=document.createElement('li');
  li.textContent='第 '+r.month+' 月 · '+PL.ADMISSIONS[r.admission]+' · 来客 '+r.guestVisitors+' 人入园 · 门票 ¥'+r.guestTickets;
  return li;
 }));
 clearParkPreview();
 renderParkAssets(x);
}
function clearParkPreview(){
 $('park-comparison').replaceChildren();$('park-compare-status').textContent='';
}
function showParkPreview(){
 const b=$('park-budget'),f=$('park-fee'),id=$('park-zone').value;
 if(!b.reportValidity()||!f.reportValidity())return;
 const q=ParkOperations.compare(city,id,b.valueAsNumber,f.valueAsNumber,parkOperatingOptions(),parksView,$('park-admissions').value);
 clearParkPreview();
 if(!q){$('park-compare-status').textContent='该公园的试算当前不可用。';return;}
 const {before,after,cityBefore,cityAfter}=q,n=wellNum,pct=x=>wellNum(x*100)+'%',arrow=(a,b,fmt=n)=>fmt(a)+' → '+fmt(b);
 $('park-compare-status').textContent='同一月份、地图、居民和对外道路到达条件：当前 → 试算。没有改设置或动账。';
 $('park-comparison').innerHTML=lines([
  ['公园入园／待入',arrow(before.visitors,after.visitors)+' ／ '+arrow(before.waiting,after.waiting)],
  ['居民／来客入园',arrow(before.visitors-before.guestVisitors,after.visitors-after.guestVisitors)+' ／ '+arrow(before.guestVisitors,after.guestVisitors)],
  ['来客未入园／其门票',arrow(before.guestWaiting,after.guestWaiting)+' ／ '+arrow(before.guestTickets,after.guestTickets,moneyBadge)],
  ['公园访客体验／拥挤',arrow(before.enjoyment,after.enjoyment,pct)+' ／ '+arrow(before.crowding,after.crowding,pct)],
  ['公园收入／养护',arrow(before.income,after.income,moneyBadge)+' ／ '+arrow(before.expense,after.expense,moneyBadge)],
  ['公园净额',arrow(before.net,after.net,moneyBadge)],
  ['全市公园入园人数',arrow(cityBefore.visitors,cityAfter.visitors)],
  ['试算运营状况',PL.REASONS[after.reason]]
 ]);
}
function renderParkAssets(x=parksView?.districts[$('park-zone').value]){
 const items=$('park-assets'),only=$('park-focus').value==='issues',rows=ParkOperations.inspect(x);
 items.replaceChildren();
 for(const v of rows){
  if(only&&!v.issue)continue;
  const row=document.createElement('li'),name=document.createElement('span'),b=document.createElement('button');
  row.dataset.parkItem=v.id;
  name.textContent=v.name+' · '+v.id+' · '+v.used+' / '+v.capacity+' · '+(v.issue||'当前未见连接或容量问题');
  b.type='button';b.textContent='定位';b.setAttribute('aria-label','定位 '+v.name+' '+v.id);
  b.onclick=()=>{
   $('park-dialog').close();setLayer('parks');
   selected={park:v.id};focusView(v.x,v.y,1.48);renderDetails();
  };
  row.append(name,b);items.append(row);
 }
 if(!items.children.length)items.textContent=only?'没有符合筛选的设施或步道。':'还没有园内设施或步道。';
}
$('park-budget').oninput=clearParkPreview;
$('park-fee').oninput=clearParkPreview;
$('park-admissions').onchange=clearParkPreview;
$('park-preview').onclick=showParkPreview;
$('park-focus').onchange=()=>renderParkAssets();
$('park-open').onclick=()=>{renderParks();$('park-status').textContent='';$('park-dialog').showModal();};
$('park-close').onclick=()=>$('park-dialog').close();
$('park-zone').onchange=renderParks;
$('park-adopt').onclick=()=>parkManageAction('adopt');
$('park-release').onclick=()=>parkManageAction('release');
$('park-apply').onclick=()=>parkManageAction('settings');
$('park-toggle').onclick=()=>parkManageAction('toggle');
$('park-build').onclick=()=>{
 opts.parkDistrict=$('park-zone').value;$('park-dialog').close();setLayer('parks');
 document.querySelector('[data-tool=parkLife]').click();
 const q=parksView?.districts[opts.parkDistrict];if(q)focusView(q.focus.x,q.focus.y,1.18);
};
const systemFields=[
 ['失去可达岗位的求职者','labor','waiting.unreachable'],['实际就业','labor','employed'],['实发工资','labor','payroll','money'],
 ['家庭购买力','market','households.affordability'],['商品短缺','market','shortage'],['到货','cargo','arrivedImports'],
 ['工资税','labor','tax.payrollTax','money'],['企业经营税','labor','tax.businessTax','money'],['市库本月变化','treasury','actualDelta','money'],
 ['市库月末现金','treasury','closing','money'],['消防覆盖','services','fire.reach','percent'],['诊所覆盖','services','clinic.reach','percent'],
 ['学校学位覆盖','services','school.reach','percent'],['防火运营经费','services','fire.funded','money']
];
let lastStudy=null,studyFrame=null,studyCancel=null;
const auditValue=(o,k)=>k.split('.').reduce((v,x)=>v?.[x],o);
const auditFormatted=(n,kind='number')=>Number.isFinite(n)?kind==='money'?moneyBadge(n):kind==='percent'?wellNum(n*100)+'%':wellNum(n):'—';
function renderSystems(){
 const r=SL.report(city.systemLedger),q=r.last;
 $('system-period').textContent=q?'第 '+q.month+' 月实际结算 · 非预测':'推进一月，开始保留跨系统的真实月报。';
 $('system-summary').innerHTML=q?lines(systemFields.map(([label,g,k,f])=>[label,auditFormatted(auditValue(q[g],k),f)])):'';
 const node=$('system-checks');node.replaceChildren();
 for(const [k,x] of Object.entries(q?.checks||{})){
  const li=document.createElement('li'),name=SL.CHECKS[k];li.dataset.status=x.status;
  li.textContent=(typeof name==='string'?name:k)+'：'+(x.status==='passed'?'对上了':x.status==='failed'?'未对上（差额 '+auditFormatted(x.difference)+'）':'未有足够记录');node.append(li);
 }
 $('system-flags').textContent=(q?.flags||[]).map(k=>SL.REASONS[k]||k).join('；');
 const history=$('system-history');history.replaceChildren();
 for(const x of r.history.slice(-10).reverse()){
  const li=document.createElement('li');li.textContent='第 '+x.month+' 月 · 就业 '+auditFormatted(x.employed)+' · 工资 '+auditFormatted(x.payroll,'money')+' · 市库 '+auditFormatted(x.cash,'money');history.append(li);
 }
 const road=$('system-road'),v=road.value||selected.edge;
 const items=[...city.network.edges].sort((a,b)=>Number(b.id===v)-Number(a.id===v)||b.len-a.len).slice(0,900);
 road.replaceChildren(...items.map(e=>new Option(e.id+' · '+(N.profiles[e.profile]?.name||'道路')+' · '+Math.round(e.len)+' 米',e.id)));
 if(items.some(e=>e.id===v))road.value=v;
 renderSystemScenario();
}
function renderSystemScenario(){
 const type=$('system-kind').value;
 $('system-road-field').hidden=type!=='road';$('system-tax-field').hidden=type!=='tax';$('system-budget-field').hidden=type!=='school';
 $('system-run').disabled=!!studyFrame||type==='road'&&!$('system-road').value||type==='school'&&!city.education.sites.length;
}
function showSystemStudy(result){
 const table=$('system-comparison');table.replaceChildren();
 if(!result?.ok)return;
 const html=systemFields.map(([label,g,k,f])=>{
  const a=auditValue(result.base[g],k),b=auditValue(result.changed[g],k),d=Number.isFinite(a)&&Number.isFinite(b)?b-a:null;
  return [label,auditFormatted(a,f)+' → '+auditFormatted(b,f)+(d===null?'':'（'+(d>0?'+':'')+auditFormatted(d,f)+'）')];
 });
 table.innerHTML=lines(html);
}
function beginSystemStudy(){
 if(studyFrame||pending||batch)return;
 const type=$('system-kind').value,field=type==='tax'?$('system-tax'):type==='school'?$('system-budget'):null;
 if(field&&!field.reportValidity())return;
 const p=type==='road'?{kind:type,id:$('system-road').value}:type==='tax'?{kind:type,value:+$('system-tax').value}:{kind:'school',value:+$('system-budget').value};
 if(!p.id&&p.kind==='road')return;
 const msg=$('system-scenario-status');const nonce=globalThis.crypto?.randomUUID?.()||String(Date.now())+'-'+Math.random();
 const src=new URL(location.href);src.searchParams.set('ledger-runner','1');src.searchParams.delete('view');src.searchParams.delete('menu');src.hash='';
 const frame=document.createElement('iframe');frame.setAttribute('sandbox','allow-scripts');frame.title='本地只读对照';frame.hidden=true;
 const finish=(d)=>{
  window.removeEventListener('message',receive);clearTimeout(timer);frame.remove();studyFrame=null;studyCancel=null;
  lastStudy=d;
  if(d?.ok)msg.textContent='完成：同一份城市、下一结算月，仅改一项。差额为试验 − 基准；未修改存档。';
  else msg.textContent=d?.reason||'已取消；存档未变。';
  showSystemStudy(d);renderSystemScenario();
 };
 const receive=e=>{
  if(e.source!==frame.contentWindow||e.data?.type!=='city-system-result'||e.data.nonce!==nonce)return;
  finish(e.data.result);
 };
 const timer=setTimeout(()=>finish({ok:false,reason:'对照没有在限定时间内完成。当前存档未变。'}),35000);
 window.addEventListener('message',receive);
 const frozen=structuredClone(city);
 if(serviceOps&&serviceOwner===city)frozen.transitService=structuredClone(serviceOps.snapshot());
 frame.addEventListener('load',()=>frame.contentWindow?.postMessage({type:'city-system-study',nonce,world:frozen,lever:p},'*'),{once:true});
 studyFrame=frame;studyCancel=()=>finish(null);lastStudy=null;
 msg.textContent='正在同一份城市副本上运行两次下一月，不会保存……';showSystemStudy(null);renderSystemScenario();frame.src=src.href;document.body.append(frame);
}
function serveSystemStudy(e){
 if(!scenarioRunner||e.source!==parent||e.data?.type!=='city-system-study'||typeof e.data.nonce!=='string')return;
 const {world,lever,nonce}=e.data;
 const run=(knob,context)=>{
  const trial=stateStore.restore(structuredClone(world));trial.systemLedger=SL.create(context);
  if(knob?.kind==='tax')trial.finance.tax=N.clamp(Math.round(knob.value),5,16);
  if(knob?.kind==='school')for(const s of trial.education.sites)Q.setFunding(trial.education,s.id,N.clamp(Math.round(knob.value),0,100));
  scenarioOverride=knob;scenarioControl=context;
  changeCity(trial);
  tick();
  return SL.report(city.systemLedger).last;
 };
 let result;
 try{
  if(!['road','tax','school'].includes(lever?.kind)||lever.kind==='road'&&!world?.network?.edges?.some(x=>x.id===lever.id)||lever.kind!=='road'&&!Number.isFinite(lever.value))throw Error('试验设置无效，存档未变。');
  const control='study-'+nonce,base=run(null,control),changed=run(lever,control);
  const delta=SL.compare(base,changed,{controlId:control,lever:lever.kind==='road'?'road:'+lever.id:lever.kind+':'+lever.value,controlled:true});
  result={...delta,base,changed};
 }catch(err){result={ok:false,reason:err?.message||'试验没能完成；存档未变。'};}
 parent.postMessage({type:'city-system-result',nonce,result},'*');
}
window.addEventListener('message',serveSystemStudy);
$('systems-open').onclick=()=>{renderSystems();$('systems-dialog').showModal();};
$('system-close').onclick=()=>$('systems-dialog').close();
$('systems-dialog').addEventListener('close',()=>studyCancel?.());
$('system-kind').onchange=renderSystemScenario;
$('system-run').onclick=beginSystemStudy;
function renderMobility(){
 const q=city.workMobility,e=L.report(city.labor),t=q.assigned,list=$('mobility-capacity'),lots=$('mobility-lots');
 $('mobility-status').textContent=q.month?'第 '+q.month+' 月 · '+q.operatedLines+' 个可用于通勤的运营方向 · '+(q.staggered?'采用错峰':'未错峰'):'推进一月且存在可用客运线或专用骑行设施后，会进行真实往返分配。';
 $('mobility-summary').innerHTML=lines([['上班步行／自驾',wellNum(q.month?t.walk:e.totals.walking)+' / '+wellNum(q.month?t.drive:e.totals.driving)],['骑行通勤',wellNum(q.month?t.bike:e.totals.cycling)+' 人'],['自行车转乘',wellNum(t.bikeRail)+' 人'],['公交轨道水运／停车换乘',wellNum(t.transit)+' / '+wellNum(t.pr)],['早班／标准／晚班',wellNum(q.shifts.early)+' / '+wellNum(q.shifts.day)+' / '+wellNum(q.shifts.late)],['无可达岗位',wellNum(Object.values(e.byHome).reduce((n,h)=>n+(h.waitingReasons.unreachable||0),0))],['已找到岗位但通勤容量不足',wellNum(Object.values(e.byHome).reduce((n,h)=>n+(h.waitingReasons.capacity||0),0))]]);
 list.replaceChildren();
 for(const v of q.lines){
  const l=document.createElement('li');l.textContent=(S.MODES[v.mode]?.name||v.mode)+' '+(v.physicalId||v.line)+' · 单班最忙路段 '+v.peakLoad+' / '+v.capacity+' 座 · 去返共计 '+v.boardings+' 次上车';list.append(l);
 }
 if(!list.children.length)list.textContent='没有已占座的真实通勤线路。';
 lots.replaceChildren();for(const v of q.lots){
  const l=document.createElement('li');l.textContent=v.id+' · 同时占位 '+v.peak+' / '+v.capacity+' · 换乘 '+v.commuters+' 人';lots.append(l);
 }
 if(!lots.children.length)lots.textContent='没有被选用的停车换乘场。';
 const configured=$('mobility-parking-policies');configured.replaceChildren();
 const connected=new Set(P.build(effective||city.network,city.parking).configs.filter(x=>x.type!=='curb').map(x=>x.id));
 for(const v of city.parking.lots.filter(v=>P.reservedShare(v.transferShare)!==null)){
  const l=document.createElement('li');l.textContent=P.LOTS[v.type].label+' '+v.id+' · '+parkingAllocationText(P.allocations(v))+(connected.has(v.id)?'':' · 目前未接通');configured.append(l);
 }
 if(!configured.children.length)configured.textContent='暂无专用位，公共场库默认共享。';
 $('mobility-reasons').textContent=Object.entries(q.reasons).filter(([,v])=>v>0).map(([key,v])=>(WM.REASONS[key]||key)+' '+v+' 组').join('；');if(q.searchLimit)$('mobility-reasons').textContent+='。路线搜索已到上限，保留可以验证的路线。';
 if(q.cycleLimited)$('mobility-reasons').textContent+=' 大城市的骑行核对已达本月搜索上限，未核对者不会被计成骑行。';
 $('mobility-staggered').checked=city.mobilityPolicy.staggered;
 $('mobility-apply').disabled=!!(pending||batch);
 renderBikeRacks();
}
let rackDraft=null;
function selectedRack(){
 return bikeHubOptions(city,commuteMap).find(r=>r.station===$('bike-rack-site').value);
}
function resetRackQuote(){
 rackDraft=null;$('bike-rack-save').disabled=true;
 const r=selectedRack(),n=+$('bike-rack-size').value,status=$('bike-rack-proof');
 $('bike-rack-preview').disabled=!r||n===r.spots||hasUnconfirmedWork()||!Object.hasOwn(RACK_FEES,n);
 $('bike-rack-locate').disabled=!r;
 const row=city.workMobility.bikeRacks.find(q=>q.id===r?.station);
 status.textContent=!r?'建成客运车站后可查看车架。':
  (r.usable?'站台当前可上车并返回。':'目前不能证明可从同站往返乘车；检查站点连通、方向和上客。')+
  ' 现有 '+r.spots+' 位 · ¥'+RACK_FEES[r.spots]+'／月。'+
  (row?' 第 '+city.workMobility.month+' 月：'+row.commuters+' 人使用，一度占 '+row.peak+'／'+row.capacity+' 位。':' 尚无本站实际使用记录。');
 if(hasUnconfirmedWork())status.textContent+=' 先完成或取消当前施工。';
}
function chooseRack(){const r=selectedRack();$('bike-rack-size').value=String(r?.spots||0);resetRackQuote();}
function renderBikeRacks(){
 const el=$('bike-rack-site'),old=el.value,rows=bikeHubOptions(city,commuteMap);
 el.replaceChildren(...(rows.length?rows.map(r=>new Option(T.FACILITIES[r.type].name+' '+r.station+(r.usable?'':' · 未证实往返'),r.station)):[new Option('无客运车站','')]));
 if(rows.some(r=>r.station===old))el.value=old;
 el.disabled=!rows.length;$('bike-rack-size').disabled=!rows.length;chooseRack();
}
$('bike-rack-site').onchange=chooseRack;$('bike-rack-size').onchange=resetRackQuote;
$('bike-rack-preview').onclick=()=>{
 const r=selectedRack(),n=+$('bike-rack-size').value;if(!r||n===r.spots||hasUnconfirmedWork()||!Object.hasOwn(RACK_FEES,n))return;
 rackDraft={city,month:city.month,station:r.station,n};
 $('bike-rack-save').disabled=false;
 const prior=city.workMobility.bikeRacks.find(q=>q.id===r.station);
 $('bike-rack-proof').textContent='同一站点车架 '+r.spots+' → '+n+' 位，养护 ¥'+RACK_FEES[r.spots]+' → ¥'+RACK_FEES[n]+'／月。'+
  (prior&&prior.peak>n?' 新容量低于最近实际同时占用的 '+prior.peak+' 位。':'')+
  ' 现在不扣费、不会改变本月通勤；下月需要实际自行车往返、同站上车与取车，以及两程列车座位。';
};
$('bike-rack-save').onclick=()=>{
 const d=rackDraft,r=selectedRack();if(!d||d.city!==city||d.month!==city.month||d.station!==r?.station||d.n!==+$('bike-rack-size').value||hasUnconfirmedWork())return;
 if(!checkCanSave()){$('bike-rack-proof').textContent=saveError;return;}
 const trial=structuredClone(city);trial.bikeHubs=normalizeBikeHubs({...trial.bikeHubs,[d.station]:d.n},trial.transit);
 if(!save(trial)){$('bike-rack-proof').textContent=saveError||'车架方案没有保存。';return;}
 city=trial;refresh();renderMobility();
 $('bike-rack-proof').textContent='已保存 '+d.n+' 位，养护 ¥'+RACK_FEES[d.n]+'／月。下月才分配实际通勤。';
};
$('bike-rack-locate').onclick=()=>{
 const r=selectedRack();if(!r)return;
 $('mobility-dialog').close();setLayer('routes');focusView(r.x,r.y,1.35);(mode3d?$('map3d'):canvas).focus({preventScroll:true});
};
$('mobility-open').onclick=()=>{renderMobility();$('mobility-policy-status').textContent='';$('mobility-dialog').showModal();};
$('mobility-close').onclick=()=>$('mobility-dialog').close();
$('mobility-apply').onclick=()=>{
 if(pending||batch||!checkCanSave())return;
 const trial=structuredClone(city);trial.mobilityPolicy.staggered=$('mobility-staggered').checked;
 if(!save(trial))return $('mobility-policy-status').textContent=saveError;
 city=trial;refresh();renderMobility();$('mobility-policy-status').textContent='已保存，下月岗位与班次重分配时生效。';
};
const worksColors={bad:'#de8270',worn:'#d4b46e',good:'#75b785'};
function listedRoadCondition(q){
 const report=PW.report(city.publicWorks);return report.assets[q.id]?.condition??100;
}
function renderWorksDetail(){
 const r=PW.report(city.publicWorks),id=$('works-road').value,e=city.network.edges.find(x=>x.id===id),c=e&&listedRoadCondition(e),a=r.roads.byEdge[id];
 $('works-detail').innerHTML=e?lines([['路况',wellNum(c)+' / 100'],['近期负荷',a?wellNum(a.load):'尚未结算'],['近期磨损',a?wellNum(a.wear):'—'],
  ['当前限速估计',wellNum(e.speed*PW.factors(c).speed)+' km/h'],['当前通行能力',wellNum(PW.factors(c).capacity*100)+'%']]):'';
 $('works-priority').value=String(r.assets[id]?.priority||0);
 const q=e&&PW.quoteRepair(city.publicWorks,city,id);$('works-repair').disabled=!q?.ok;
 $('works-repair').textContent=q?.ok?'审核不停路大修 · ¥'+wellNum(q.cost):'审核不停路大修';
 const current=city.roadWorkWindow,normal=e&&PW.quoteRepair(city.publicWorks,city,id,{cash:1e9}),offer=roadWindowOffer(normal);
 $('works-window-current').textContent=current?'正在封闭 '+current.edge+' · 第 '+current.until+' 月结算后自动开放。已付 ¥'+wellNum(current.cost)+'；提前开放补差 ¥'+wellNum(current.extra)+'。':'目前没有封闭大修。';
 const activeTarget=current?.edge===e?.id&&!!current,weather=(incident.closed||[]).includes(id)&&!activeTarget;
 $('works-window-proof').textContent=activeTarget?'可重新比较当前路网下的绕行。':current?'同一时间只安排一段封闭大修。':
  weather?'该路段已因其他事件关闭。':!offer&&e?'路况尚未达到大修门槛。':'';
 $('works-window-check').disabled=!offer&&!activeTarget;
 $('works-window-repair').disabled=!offer||city.network.cash<offer.cost;
 $('works-window-repair').textContent=offer?'审核封路大修 · ¥'+wellNum(offer.cost):'审核封路大修';
 $('works-window-open').hidden=!current;
 $('works-window-open').disabled=!current||city.network.cash<current.extra||!!(pending||batch);
 $('works-window-open').textContent=current?'审核提前开放 '+current.edge+' · ¥'+wellNum(current.extra):'审核提前开放';
 $('works-where').disabled=!e;$('works-priority-apply').disabled=!e||!!(pending||batch);
}
function renderWorks(){
 const r=PW.report(city.publicWorks),w=r.waste,roads=r.roads,f=PW.forecast(city.publicWorks,city,publicWorksOptions());
 $('works-period').textContent=r.month?'第 '+r.month+' 月已结算。铺面磨损会降低通行速度与容量；极差路段不会自动封闭。':'旧城路面起始为良好。推进一月后开始记录磨损和清运。';
 $('works-ledger').innerHTML=lines([['道路平均状态',r.month?wellNum(roads.avgCondition)+'/100':'100/100'],['严重磨损路段',wellNum(roads.poor)],
  ['清运量／新增垃圾',wellNum(w.collected)+' / '+wellNum(w.generated)],['留待下月／环境散失',wellNum(w.backlog)+' / '+wellNum(w.escaped)],['垃圾清运能力',wellNum(w.capacity)],
  ['下月道路／环卫预算','¥'+wellNum(f.roadSpend)+' / ¥'+wellNum(f.wasteSpend)]]);
 $('works-road-funding').value=r.funding.roads;$('works-waste-funding').value=r.funding.waste;
 const selectedId=$('works-road').value||selected.edge,roadsList=[...city.network.edges].sort((a,b)=>Number(b.id===selectedId)-Number(a.id===selectedId)||listedRoadCondition(a)-listedRoadCondition(b)||b.len-a.len);
 careerSelect($('works-road'),roadsList.slice(0,1200),q=>q.id+' · '+Math.round(q.len)+' 米 · '+wellNum(listedRoadCondition(q))+' 分');
 if(roadsList.some(e=>e.id===selectedId))$('works-road').value=selectedId;
 renderWorksDetail();
 const list=$('works-waste-sites');list.replaceChildren();
 for(const [id,site] of Object.entries(w.bySite||{})){
  const li=document.createElement('li');li.textContent=id+' · '+(site.connected?'清运 '+wellNum(site.collected)+' / '+wellNum(site.capacity)+(site.recovered?' · 实收回收物 '+wellNum(site.recovered):''):'没接通往返清运路线');list.append(li);
 }
 if(!list.children.length)list.textContent='没有可统计的环卫站。';
 renderWasteTriage(r);
 renderRecycling(r);
}
let recyclingQuote=null;
const recyclingChoice=$('works-recycling-mode');
const recyclingKey=()=>JSON.stringify([city.month,city.publicWorks.revision,recyclingChoice.value]);
const formatRecoveryCash=n=>(n<0?'−':n>0?'+':'')+'¥'+wellNum(Math.abs(n));
function renderRecycling(r=PW.report(city.publicWorks),reset=false){
 if(reset||recyclingChoice.dataset.policy!==r.recycling){
  recyclingChoice.dataset.policy=r.recycling;recyclingChoice.value=r.recycling;
  recyclingQuote=null;$('works-recycling-compare').replaceChildren();
 }else if(recyclingQuote&&recyclingQuote.key!==recyclingKey()){
  recyclingQuote=null;$('works-recycling-compare').replaceChildren();
  $('works-recycling-status').textContent='结算或运营设置已变动，请重新比较。';
 }
 $('works-recycling-apply').disabled=!recyclingQuote||recyclingQuote.key!==recyclingKey()||recyclingChoice.value===r.recycling||!!(pending||batch||saveConflict);
 const old=r.month?r.waste.recycling:null;
 $('works-recycling-actual').innerHTML=old?lines([
  ['第 '+r.month+' 月实际执行',PW.RECYCLING[old.mode]],['分拣清运／普通处置',wellNum(old.recovered)+'／'+wellNum(old.disposed)],
  ['新产可回收物／参与环卫站',wellNum(old.eligible)+'／'+wellNum(old.stations)],
  ['分拣支出／销售收入','¥'+wellNum(old.processing)+'／¥'+wellNum(old.revenue)],
  ['计入市库净额',formatRecoveryCash(old.net)],
  ...r.history.slice(-5,-1).reverse().map(x=>['第 '+x.month+' 月',PW.RECYCLING[x.recycling.mode]+' · '+wellNum(x.recycling.recovered)+' 回收 · '+formatRecoveryCash(x.recycling.net)])
 ]):'<p>尚未结算清运。</p>';
}
function resetRecyclingQuote(){
 recyclingQuote=null;$('works-recycling-compare').replaceChildren();renderRecycling();
}
recyclingChoice.onchange=()=>{
 resetRecyclingQuote();
 $('works-recycling-status').textContent='仅更改试用范围；当前执行「'+PW.RECYCLING[city.publicWorks.recycling]+'」。';
};
$('works-recycling-check').onclick=()=>{
 const q=PW.compareRecycling(city.publicWorks,city,recyclingChoice.value,publicWorksOptions());if(!q)return;
 recyclingQuote={key:recyclingKey()};
 const pair=f=>f(q.from)+' → '+f(q.to);
 $('works-recycling-status').textContent='按当前道路、垃圾量与经费试算一次，不推进月份。下月天气、发展和路网变动可能改变结果。';
 $('works-recycling-compare').innerHTML=lines([
  ['现行 → 所选',pair(x=>PW.RECYCLING[x.mode])],
  ['回收／普通处置',pair(x=>wellNum(x.recovered)+'／'+wellNum(x.disposed))],
  ['未运走的积存／散失',pair(x=>wellNum(x.backlog)+'／'+wellNum(x.escaped))],
  ['分拣支出／收入',pair(x=>'¥'+wellNum(x.processing)+'／¥'+wellNum(x.revenue))],
  ['回收净额',pair(x=>formatRecoveryCash(x.net))]
 ]);
 renderRecycling();
};
$('works-recycling-apply').onclick=()=>{
 if(pending||batch||!recyclingQuote||recyclingQuote.key!==recyclingKey()||!checkCanSave())return;
 const tr=structuredClone(city);
 if(!PW.setRecycling(tr.publicWorks,recyclingChoice.value)||!save(tr)){
  $('works-recycling-status').textContent=saveError||'未保存分类范围。';return;
 }
 city=tr;refresh();renderRecycling(PW.report(city.publicWorks),true);
 $('works-recycling-status').textContent='已保存下一期运营范围；现在未扣款、没有推进月份。';
};
let wasteTriage=null;
function renderWasteTriage(report=PW.report(city.publicWorks)){
 const filter=$('works-waste-filter'),old=filter.value,lot=$('works-waste-lot'),oldLot=lot.value,catalog=x=>PW.REASONS[x]||'原因无记录';
 let v=WasteView.inspect(report,city.civic.lots,old||'all');
 const names=['all',...v.reasons.map(x=>x.reason)];
 if([...filter.options].map(x=>x.value).join()!==names.join()){
  filter.replaceChildren(new Option('全部原因','all'),...v.reasons.map(x=>new Option(catalog(x.reason),x.reason)));
  if(names.includes(old))filter.value=old;
 }
 if(filter.value!==old)v=WasteView.inspect(report,city.civic.lots,filter.value);
 wasteTriage=v;
 $('works-waste-triage-status').textContent=!v.month?'推进一个月后才有实际清运与积存。':v.total?'第 '+v.month+' 月已结算 · 显示 '+v.rows.length+'／'+v.total+' 处尚未清完或有环境散失的位置。':'第 '+v.month+' 月结算没有符合筛选的缺口。';
 $('works-waste-reasons').innerHTML=v.reasons.length?lines(v.reasons.map(x=>[clean(catalog(x.reason)),x.count+' 处 · 积存 '+wellNum(x.backlog)+'／散失 '+wellNum(x.escaped)])):'';
 lot.replaceChildren(...v.rows.map(x=>new Option(x.id+' · '+catalog(x.reason)+(x.present?'':' · 原地块已移除'),x.id)));
 if(v.rows.some(x=>x.id===oldLot))lot.value=oldLot;
 lot.disabled=!v.rows.length;filter.disabled=!v.reasons.length;
 renderWasteLot();
}
function currentWasteLot(){return wasteTriage?.rows.find(x=>x.id===$('works-waste-lot').value);}
function renderWasteLot(){
 const q=currentWasteLot();
 $('works-waste-locate').disabled=!q;
 $('works-waste-advice').textContent=q?(WasteView.ADVICE[q.reason]||'该记录没有足够证据判断原因。')+(q.present?'':' 原地块虽已拆除，但积存不会自动消失。'):'';
 $('works-waste-lot-info').innerHTML=q?lines([
  ['期初积存／本月新增',wellNum(q.opening)+'／'+wellNum(q.generated)],['实际清走／留待下月',wellNum(q.collected)+'／'+wellNum(q.backlog)],
  ['未留存的环境散失',wellNum(q.escaped)],['本期记录',q.balanced?'物料账对齐':'物料账有差额'],
  ['结算中的主要服务站',q.service?clean(q.service)+(q.route===null?'':' · '+wellNum(q.route)+' 米'):'本期未清走'],
  ['地点污染值',wellNum(q.pollution*100)+'%']]):'';
}
$('works-waste-filter').onchange=()=>renderWasteTriage();
$('works-waste-lot').onchange=renderWasteLot;
$('works-waste-locate').onclick=()=>{
 const q=currentWasteLot();if(!q)return;
 $('works-dialog').close();setLayer('works');focusView(q.x,q.y,1.4);selected=q.present?{lot:q.id}:{};revealSelection();
 if(!q.present)notify('已定位到原地块上的实际积存');
};
function setWorksPolicy(kind){
 if(pending||batch||!checkCanSave())return;
 const c=structuredClone(city);
 if(kind==='budget'){
  const x=$('works-road-funding'),y=$('works-waste-funding');if(!x.reportValidity()||!y.reportValidity())return;
  if(!PW.setFunding(c.publicWorks,'roads',+x.value)||!PW.setFunding(c.publicWorks,'waste',+y.value))return;
 }else if(!PW.setPriority(c.publicWorks,$('works-road').value,+$('works-priority').value))return;
 if(!save(c))return $('works-status').textContent=saveError;
 city=c;refresh();renderWorks();$('works-status').textContent='已保存。运营养护从下次月结起计算。';
}
function previewWorksRepair(){return withBuildCity(()=>{
 if(pending||!checkCanSave())return;
 const id=$('works-road').value,e=city.network.edges.find(q=>q.id===id);if(!e)return;
 const trial=structuredClone(city),q=PW.quoteRepair(trial.publicWorks,trial,e.id),book=PW.applyRepair(trial.publicWorks,trial,q);
 if(!book.ok){$('works-status').textContent=PW.REASONS[book.reason]||'当前无法审核大修';return;}
 trial.network.cash+=book.cashDelta;$('works-dialog').close();
 return beginPlan(trial,q,{kind:'road',points:e.pts,width:N.crossSection(e).width},'大修 '+e.id,'worksRepair','恢复到 100 分；路段宽度、车道与转向不改动');
});}
$('works-open').onclick=()=>{renderWorks();renderRecycling(PW.report(city.publicWorks),true);$('works-status').textContent='';
 $('works-recycling-status').textContent='当前执行「'+PW.RECYCLING[city.publicWorks.recycling]+'」。';$('works-dialog').showModal();};
$('works-close').onclick=()=>$('works-dialog').close();
$('works-roads-layer').onclick=()=>{$('works-dialog').close();setLayer('works');};
$('works-funding-apply').onclick=()=>setWorksPolicy('budget');
$('works-road').onchange=renderWorksDetail;
$('works-priority-apply').onclick=()=>setWorksPolicy('priority');
$('works-repair').onclick=previewWorksRepair;

function roadWindowOffer(quote){
 if(batch||pending||!quote?.ok)return null;
 return RoadWorkWindow.start(city.network,city.month,quote,city.roadWorkWindow,incident.closed||[]);
}
function roadWindowEvidence(q){
 const length=r=>r?wellNum(r.metres)+' 米':'无可行路线';
 const movement=x=>length(x.before)+' → '+length(x.after);
 const members=a=>a.slice(0,6).join('、')+(a.length>6?' 等':'');
 return '端点双向驾车：去程 '+movement(q.there)+'，返程 '+movement(q.back)+'；公交 '+q.rerouted.length+' 条改道'+(q.rerouted.length?'（'+members(q.rerouted)+'）':'')+'，'+q.stopped.length+' 条暂停'+(q.stopped.length?'（'+members(q.stopped)+'）':'')+'。';
}
function inspectRoadWindow(){
 const id=$('works-road').value,normal=PW.quoteRepair(city.publicWorks,city,id,{cash:1e9}),offer=roadWindowOffer(normal);
 const active=city.roadWorkWindow?.edge===id;
 if(active){
  const network=operatingNetwork(city.network,new Set(incident.otherClosures||[])),q=RoadWorkWindow.reassess(network,id);
  $('works-window-proof').textContent=q?roadWindowEvidence(q)+' 按当前路网重算。检查没有开放道路。':'该路段还有其他封路原因；提前结束大修不会解除它们。';
  return null;
 }
 const q=offer&&RoadWorkWindow.reassess(effective||city.network,id);
 if(q)$('works-window-proof').textContent=roadWindowEvidence(q)+' 不停路 ¥'+wellNum(normal.cost)+'；封路 ¥'+wellNum(offer.cost)+'，节省 ¥'+wellNum(offer.extra)+'。只比较当前路网，城市没有更改。';
 return q?{q,normal,offer}:null;
}
function previewRoadWindow(){
 if(!checkCanSave())return;
 const detail=inspectRoadWindow();
 if(!detail||city.network.cash<detail.offer.cost)return;
 const {q,normal,offer}=detail,trial=structuredClone(city),e=trial.network.edges.find(x=>x.id===offer.edge);
 if(!PW.applyRepair(trial.publicWorks,trial,normal,{cash:1e9}).ok)return;
 trial.network.cash-=offer.cost;trial.roadWorkWindow=offer;
 $('works-dialog').close();
 const detour=q.there.after?.points||q.back.after?.points;
 beginPlan(trial,{ok:true},{kind:'road',points:e.pts,width:N.crossSection(e).width,detour},'封路大修 '+e.id,'worksRepair',roadWindowEvidence(q)+' 第 '+offer.until+' 月结算后自动开放');
}
function previewRoadWindowOpening(){
 const w=city.roadWorkWindow;
 if(!w||batch||pending||!checkCanSave()||city.network.cash<w.extra)return;
 const e=city.network.edges.find(x=>x.id===w.edge);if(!e)return;
 const trial=structuredClone(city);trial.roadWorkWindow=null;trial.network.cash-=w.extra;
 $('works-dialog').close();beginPlan(trial,{ok:true},{kind:'road',points:e.pts,width:N.crossSection(e).width},'提前开放 '+e.id,'worksRepair','补交原有折扣，恢复正常路网；汛期、单行和转向规则仍然有效');
}
$('works-window-check').onclick=inspectRoadWindow;
$('works-window-repair').onclick=previewRoadWindow;
$('works-window-open').onclick=previewRoadWindowOpening;

$('works-where').onclick=()=>{
 const e=city.network.edges.find(q=>q.id===$('works-road').value),p=e?.pts[Math.floor(e.pts.length/2)];if(!p)return;
 $('works-dialog').close();setLayer('works');selected={edge:e.id};focusView(p.x,p.y,1.5);revealSelection();
};
const gridCohorts={homes:'住宅',businesses:'商业、工业与办公',other:'其他地块'};
function showGridPriority(reset=false){
 const t=$('grid-priority-type').value,mode=$('grid-priority-mode'),status=$('grid-priority-status'),out=$('grid-priority-comparison'),b=$('grid-priority-apply');
 const current=U.priority(city.utilities,t),enabled=U.isManaged(city.utilities,t);
 if(reset)mode.value=current;
 b.disabled=!enabled||mode.value===current||!!(pending||batch);
 mode.disabled=!enabled;
 if(!enabled){out.replaceChildren();status.textContent='这个网络还是兼容供给；建实体线路后可设置。';return;}
 const trial=U.restore(city.utilities);
 if(!trial||!U.setPriority(trial,t,mode.value))return;
 const done=mode.value===current?utilityMetrics:U.evaluate(trial,city.civic,gridPlan?{
  syntheticSources:gridPlan.sources,sourceOverrides:gridPlan.overrides,quality:gridPlan.quality,strictComponents:true
 }:{});
 const rows=U.allocationImpact(city.civic,t,utilityMetrics,done);
 if(!Object.keys(rows).length){out.replaceChildren();status.textContent='当前：'+U.MARKS[current]+'；还没有地块需求。';return;}
 status.textContent='当前：'+U.MARKS[current]+' · 可用设施与线路保持不变。'+(current===mode.value?'当前供给／需求、稳定供给地块数。':'当前 → 试用，不写设置、不改月结。');
 const compare=(a,b,fmt=wellNum)=>current===mode.value?fmt(a):fmt(a)+' → '+fmt(b);
 const total=Object.values(rows).reduce((n,v)=>[n[0]+v.before,n[1]+v.after,n[2]+v.demand],[0,0,0]);
 out.innerHTML=lines(Object.entries(rows).map(([k,v])=>[gridCohorts[k],compare(v.before,v.after)+' / '+wellNum(v.demand)+' 单位 · '+compare(v.reliableBefore,v.reliableAfter)+' / '+v.count+' 宗稳定供给']).concat([
  ['全市实际分配／需求',compare(total[0],total[1])+' / '+wellNum(total[2])+' 单位']
 ]));
}
$('grid-priority').ontoggle=()=>{if($('grid-priority').open)showGridPriority(true);};
$('grid-priority-type').onchange=()=>showGridPriority(true);
$('grid-priority-mode').onchange=()=>showGridPriority();
$('grid-priority-apply').onclick=()=>{
 const t=$('grid-priority-type').value,mode=$('grid-priority-mode').value;
 if(pending||batch||!checkCanSave()||mode===U.priority(city.utilities,t))return;
 const tr=structuredClone(city);if(!U.setPriority(tr.utilities,t,mode))return;
 if(!save(tr))return $('grid-status').textContent=saveError;
 city=tr;refresh();renderGrid();
 $('grid-status').textContent='已保存 '+U.TYPES[t].name+' 的分配顺序，已结算月份不变。';
};
function renderGrid(){
 const g=GR.report(city.grid),q=gridPlan,w=g.last?.weather||q?.weather||{},p=g.totals,s=utilityMetrics?.types||{};
 $('grid-period').textContent=g.enabled?(g.month?'第 '+g.month+' 月已经结算 · 地块供给来自真实管线':'稳供硬件已启用。推进一月，开始按天气和储备结算。'):'旧档兼容模式；建第一座新水电设施会启用稳供模型。';
 $('grid-summary').innerHTML=lines([
  ['电力供应／需求',wellNum(s.power?.supplied)+' / '+wellNum(s.power?.demand)],
  ['供水／需求',wellNum(s.water?.supplied)+' / '+wellNum(s.water?.demand)],
  ['太阳能／风能／备用出力',wellNum(p.solar)+' / '+wellNum(p.wind)+' / '+wellNum(p.backup)],
  ['电池入库／放电／库存',wellNum(p.batteryCharged)+' / '+wellNum(p.batteryDischarged)+' / '+wellNum(p.batteryClosing)],
  ['水库入库／出水／库存',wellNum(p.reservoirCharged)+' / '+wellNum(p.reservoirDischarged)+' / '+wellNum(p.reservoirClosing)],
  ['净水环节用电',wellNum(p.powerInternal)],['已处理污水',wellNum(p.treated)],['本月燃料与设施运转',moneyBadge(p.cost)],
  ['日照／风力／旱情',wellNum((w.solar||0)*100)+'% / '+wellNum((w.wind||0)*100)+'% / '+wellNum((w.drought||0)*100)+'%']]);
 const select=$('grid-site'),old=select.value;careerSelect(select,g.sites,x=>GR.TYPES[x.kind].name+' · '+x.id);
 if(g.sites.some(v=>v.id===old))select.value=old;
 $('grid-drills').hidden=!sandbox||!g.enabled;$('grid-drill-result').textContent=city.gridDrill?.month>city.month?'已预约第 '+city.gridDrill.month+' 月'+GRID_DRILLS[city.gridDrill.kind].name:'';
 const islands=$('grid-islands');islands.replaceChildren();
 for(const [type,set] of Object.entries(g.byComponent)){for(const [id,x] of Object.entries(set).slice(0,48)){
  const li=document.createElement('li');li.textContent=(type==='water'?'水网':'电网')+' '+id+' · 已供 '+wellNum(x.used)+' ／需求 '+wellNum(x.need)+(type==='water'?' · 水质 '+wellNum(x.waterQuality*100)+'%':'');islands.append(li);
 }}
 renderGridSite();
 if($('grid-priority').open)showGridPriority(true);
}
function renderGridSite(){
 const id=$('grid-site').value,r=GR.report(city.grid),s=city.grid.sites.find(v=>v.id===id),q=gridPlan?.byAsset?.[id],monthly=r.byAsset[id];
 $('grid-funding').value=s?.funding??100;$('grid-fund').disabled=!s||!!(batch||pending);$('grid-locate').disabled=!s;
 $('grid-site-detail').innerHTML=s?lines([['当前连接',q?.connected?'已接通 '+q.component:'未接通实体网络'],['设施状态',gridError(q?.reason)],['上次月结供出',wellNum(monthly?.used)],['本月可储量',wellNum(r.storage[id])]]):'可从「建设 → 水电设施」新建。';
 showGridReserve(true);renderBackupPolicy(s);
}
function showGridReserve(reset=false){
 const id=$('grid-site').value,r=GR.report(city.grid),s=r.sites.find(v=>v.id===id),q=gridPlan?.byAsset?.[id],box=$('grid-reserve');
 box.hidden=!s||!GR.TYPES[s.kind].storage;
 if(box.hidden){box.open=false;$('grid-reserve-comparison').replaceChildren();$('grid-reserve-history').replaceChildren();return;}
 const floor=$('grid-reserve-floor'),em=$('grid-reserve-emergency'),current=GR.reservePolicy(s);
 if(reset){floor.value=String(current.floor);em.checked=current.emergency;}
 if(+floor.value===0)em.checked=false;
 em.disabled=+floor.value===0;
 const changed=current.floor!==+floor.value||current.emergency!==em.checked,stock=r.storage[id]||0;
 $('grid-reserve-apply').disabled=!changed||!!(pending||batch);
 const proposed={...s,reserveFloor:+floor.value,reserveEmergency:em.checked};
 const active=q?.connected&&s.funding>0,stress=q?.reserveStress===1;
 const a=GR.reserveDispatch(s,stock,stress,active),b=GR.reserveDispatch(proposed,stock,stress,active);
 const compare=(x,y)=>changed?wellNum(x)+' → '+wellNum(y):wellNum(x);
 $('grid-reserve-comparison').innerHTML=lines([
  ['当前库存',wellNum(stock)],
  ['最低储备目标',compare(a.threshold,b.threshold)],
  ['当前可动用库存（未扣出力限制）',compare(a.available,b.available)],
  ['计算条件',!q?.connected?'未接通实体网络，不能供出':s.funding===0?'无运营经费，不能供出':stress?'本分区当前符合严重扰动阈值':'当前没有达到严重扰动阈值'],
  ['策略状态',changed?'所选试用值未保存，库存与已结算账不变。':b.released?'按设置可动用保留量，实际供出以月结为准。':'已保存，只有实际出库才扣储量。']
 ]);
 const m=r.byAsset[id];
 $('grid-reserve-history').innerHTML=m?lines([
  ['第 '+r.month+' 月实际出库／期末库存',wellNum(m.discharged)+' / '+wellNum(m.closing)],
  ['该月开库时保留量',wellNum(m.reserveHeld)+(m.reserveReleased?' · 严重扰动允许使用保留量':'')]
 ]):'<p class="help">推进一个月后查看实际出库与库存。</p>';
}
const backupBox=$('grid-backup'),backupCap=$('grid-backup-cap'),backupOnly=$('grid-backup-only');
let backupQuoteKey=null;
const backupKey=()=>JSON.stringify([city.month,city.grid.revision,$('grid-site').value,backupCap.valueAsNumber,backupOnly.checked]);
function clearBackupQuote(){
 backupQuoteKey=null;$('grid-backup-apply').disabled=true;$('grid-backup-quote').replaceChildren();
}
function backupScope(r){return r.backupToWaterOnly?'仅水设备':'一般供电';}
function renderBackupPolicy(site){
 backupBox.hidden=site?.kind!=='backup';clearBackupQuote();
 if(backupBox.hidden){backupBox.open=false;return;}
 const g=GR.report(city.grid),live=GR.backupPolicy(site),r=g.byAsset[site.id];
 backupCap.value=live.cap;backupOnly.checked=live.waterOnly;
 const key=live.cap<0?'不限额':wellNum(live.cap);
 $('grid-backup-status').textContent='已保存上限 '+key+' · '+(live.waterOnly?'仅供相连水设备':'可向一般地块供电')+'。';
 $('grid-backup-history').innerHTML=r?lines([
  ['第 '+g.month+' 月实际出力／水设备占用',wellNum(r.used)+'／'+wellNum(r.internal)],
  ['该站实际燃料／供电范围','¥'+wellNum(r.fuelCost)+'／'+backupScope(r)],
  ...g.backupHistory.filter(v=>v.id===site.id&&v.month!==g.month).slice(-4).reverse().map(v=>['第 '+v.month+' 月',wellNum(v.used)+' 发电 · '+wellNum(v.internal)+' 供水设备 · ¥'+wellNum(v.fuelCost)])
 ]):'推进月份后查看实际分账。';
}
backupCap.oninput=backupOnly.onchange=()=>{
 clearBackupQuote();$('grid-backup-status').textContent='选项未保存，已结算结果与库存不变。';
};
function backupTrial(id,cap,only){
 const target={...city,month:city.month+1,grid:structuredClone(city.grid)};
 if(cap!==null&&!GR.setBackupPolicy(target.grid,id,cap,only))return null;
 const {results,plan,geo}=utilityScenario(target);if(!plan)return null;
 const result=GR.advance(target.grid,target,{...geo,plan,usage:results.sources});
 return result.ok?{result,row:result.byAsset[id]}:null;
}
$('grid-backup-preview').onclick=()=>{
 if(!backupCap.reportValidity())return;
 const id=$('grid-site').value,a=backupTrial(id,null,false),b=backupTrial(id,backupCap.valueAsNumber,backupOnly.checked);
 if(!a?.row||!b?.row){$('grid-backup-status').textContent='当前结构不足以比较该站。';return;}
 const old=GR.backupPolicy(city.grid.sites.find(x=>x.id===id)),arrow=fn=>wellNum(fn(a))+' → '+wellNum(fn(b));
 backupQuoteKey=backupKey();$('grid-backup-apply').disabled=!!(pending||batch||saveConflict)||(old.cap===backupCap.valueAsNumber&&old.waterOnly===backupOnly.checked);
 $('grid-backup-status').textContent='固定当前道路、地块与管线，按下一月天气和已排定演练试算，不改库存。';
 $('grid-backup-quote').innerHTML=lines([
  ['本电站出力／供水设备',arrow(v=>v.row.used)+' ／ '+arrow(v=>v.row.internal)],
  ['本电站燃料费用','¥'+arrow(v=>v.row.fuelCost)],['全市燃料费用','¥'+arrow(v=>v.result.totals.fuel)],
  ['电网地块供电／缺供',arrow(v=>v.result.totals.powerSupplied)+' ／ '+arrow(v=>v.result.totals.powerShortage)],
  ['全市供水／缺供',arrow(v=>v.result.totals.waterSupplied)+' ／ '+arrow(v=>v.result.totals.waterShortage)]
 ]);
};
$('grid-backup-apply').onclick=()=>{
 if(!backupQuoteKey||backupKey()!==backupQuoteKey||pending||batch||!checkCanSave())return;
 const tr=structuredClone(city);if(!GR.setBackupPolicy(tr.grid,$('grid-site').value,backupCap.valueAsNumber,backupOnly.checked)||!save(tr)){
  $('grid-backup-status').textContent=saveError||'未保存此电站策略。';return;
 }
 city=tr;refresh();renderGrid();$('grid-backup-status').textContent='已保存，只有实际发电才记下月燃料；未扣款或重算历史。';
};
function gridChange(kind,arg){
 if(pending||batch||!checkCanSave())return;
 const tr=structuredClone(city);
 if(kind==='fund'){
  if(!$('grid-funding').reportValidity()||!GR.setFunding(tr.grid,$('grid-site').value,+$('grid-funding').value))return;
 }else if(kind==='reserve'){
  if(!GR.setReservePolicy(tr.grid,$('grid-site').value,+$('grid-reserve-floor').value,$('grid-reserve-emergency').checked))return;
 }else{
  if(!sandbox||!tr.grid.enabled)return;
  tr.gridDrill=arg?{kind:arg,month:city.month+1}:null;
 }
 if(!save(tr))return $('grid-status').textContent=saveError;
 city=tr;refresh();renderGrid();$('grid-status').textContent='已保存。不会补扣过去费用或改变已结算储量。';
}
$('grid-open').onclick=()=>{renderGrid();$('grid-status').textContent='';$('grid-dialog').showModal();};
$('grid-close').onclick=()=>$('grid-dialog').close();
$('grid-site').onchange=renderGridSite;
$('grid-fund').onclick=()=>gridChange('fund');
$('grid-reserve-floor').onchange=()=>showGridReserve();
$('grid-reserve-emergency').onchange=()=>showGridReserve();
$('grid-reserve-apply').onclick=()=>gridChange('reserve');
$('grid-dry').onclick=()=>gridChange('drill','dry');
$('grid-outage').onclick=()=>gridChange('drill','outage');
$('grid-drill-cancel').onclick=()=>gridChange('drill',null);
$('grid-locate').onclick=()=>{
 const a=city.grid.sites.find(v=>v.id===$('grid-site').value);if(!a)return;
 $('grid-dialog').close();setLayer('gridLife');focusView(a.x,a.y,1.4);selected={grid:a.id};revealSelection();
};
function renderCampus(){
 const list=campusZones(),sel=$('campus-zone'),prior=sel.value||opts.campusDistrict;
 sel.replaceChildren(...list.map(z=>new Option('大学区 '+z.id,z.id)));if(list.some(z=>z.id===prior))sel.value=prior;
 const districtId=sel.value,z=list.find(x=>x.id===districtId),p=city.campus.campuses.find(x=>x.districtId===districtId),q=CL.report(city.campus),v=q.districts[districtId];
 const sites=city.education.sites.filter(s=>s.type==='university'&&z&&D.inPolygon(s,z.points)&&(!city.campus.campuses.some(c=>c.siteId===s.id)||p?.siteId===s.id));
 careerSelect($('campus-university'),sites,s=>'大学主楼 '+s.id);if(p)$('campus-university').value=p.siteId;
 $('campus-adopt').disabled=!districtId||!!p||!sites.length||!!(pending||batch);
 $('campus-build').disabled=!p;$('campus-release').disabled=!p||!!(pending||batch);
 $('campus-management').hidden=!p;
 if(p)$('campus-budget').value=p.budget;
 const available=p&&CL.prepare(city.campus,city,campusOptions()).profile(p.siteId);
 $('campus-summary').innerHTML=!z?'先在「特别分区」选择大学区，画边界。':!p?'在区内用「学校 → 大学」建设主楼，选择后绑定。启用后该区不再收取旧大学区的费用，主楼学校费用保留。':lines([
  ['主楼',p.siteId],['下期增设学位',wellNum(available?.bonus)+' 位'],['真实通学扩展',wellNum(available?.rangeBonus)+' 米'],
  ['已结算入学／毕业',wellNum(v?.enrolled)+' / '+wellNum(v?.graduates)],['设有专业的毕业生',wellNum(v?.specializedGraduates)],
  ['宿舍入住／可用床位',wellNum(v?.bedsUsed)+' / '+wellNum(v?.beds)],['教职到岗／需求',wellNum(v?.staff)+' / '+wellNum(v?.jobs)],
  ['本月总产出／用于产业委托',wellNum(v?.research)+' / '+wellNum(v?.commissionPoints)],['校园累计公开科研点',wellNum(q.points)],['校园收支净额',moneyBadge(v?.net)],
  ['说明',v?'第 '+q.month+' 月结算。设施要实际接通、有人运营。':'先推进一月，让已连通设施分配教职。']]);
 const program=$('campus-programs');program.innerHTML=p?lines(Object.entries(CL.DISCIPLINES).map(([k,d])=>{
  const u=v?.byProgram?.[k],a=v?.byDegree?.[k],n=typeof u==='number'?u:u?.enrolled,graduated=typeof a==='number'?a:a?.graduates;
  return [d.name,wellNum(n)+' 在读 · '+wellNum(graduated)+' 毕业 · 本地行业需求 '+wellNum(q.industryDemand?.[k])];
 })):'';
 renderCampusCommission(p,q);
 const labs=$('campus-buildings');labs.replaceChildren();
 for(const a of (p?.assets||[])){
  const status=v?.assets?.find(x=>x.id===a.id),li=document.createElement('li'),b=document.createElement('button');
  li.textContent=CL.ASSETS[a.type].name+' · '+a.id+(status?' · '+(status.active?'运营中':status.connected?'未达运营条件':'未接主楼'):' · 暂无结算')+' ';
  b.type='button';b.textContent='定位';b.onclick=()=>{$('campus-dialog').close();setLayer('campuses');focusView(a.x,a.y,1.35);selected={campus:a.id};revealSelection();};
  li.append(b);labs.append(li);
 }
}
const commissionSelect=$('campus-commission-mode'),commissionButton=$('campus-commission-apply');
commissionSelect.replaceChildren(new Option('不承接，全部保留为公开研究','off'),
 ...Object.entries(CL.DISCIPLINES).map(([k,d])=>new Option(d.name,k)));
let commissionDraft=null;
const commissionKey=()=>JSON.stringify([city.month,$('campus-zone').value,commissionSelect.value]);
function renderCampusCommission(c,q){
 commissionDraft=null;$('campus-commission-compare').replaceChildren();commissionButton.disabled=true;
 commissionSelect.value=c?.commission||'off';
 $('campus-commission-status').textContent='下一期：'+(CL.DISCIPLINES[commissionSelect.value]?.name||'全量公开研究')+'。不另收签约费。';
 const list=$('campus-commission-history');
 const recent=(q.commissionHistory||[]).filter(r=>r.districtId===c?.id).slice(-6).reverse();
 list.replaceChildren(...recent.map(r=>{
  const li=document.createElement('li'),why=CL.COMMISSION_REASON[r.reason];
  li.textContent='第 '+r.month+' 月 · '+CL.DISCIPLINES[r.discipline].name+' · 本地雇主 '+r.partners+' · 交付 '+r.points+' 点 · 实收 ¥'+format.format(r.income)+(r.points?'':' · '+why);
  return li;
 }));
 if(!recent.length)list.textContent='尚未结算委托。';
}
commissionSelect.onchange=()=>{
 commissionDraft=null;commissionButton.disabled=true;$('campus-commission-compare').replaceChildren();
 $('campus-commission-status').textContent='仅修改试用方向；此前配置及已结算记录没有变化。';
};
$('campus-commission-preview').onclick=()=>{
 const id=$('campus-zone').value,kind=commissionSelect.value,old=city.campus.campuses.find(c=>c.id===id);
 const quote=CL.quoteCommission(city.campus,city,id,kind,{...campusOptions(),labor:L.report(city.labor)});
 if(!quote){$('campus-commission-status').textContent='没有可承接的实际校区。';return;}
 commissionDraft=commissionKey();
 const pair=f=>f(quote.original)+' → '+f(quote.proposed);
 const names=o=>CL.DISCIPLINES[o.discipline]?.name||'公开研究';
 $('campus-commission-status').textContent=quote.baselineMonth?'按第 '+quote.baselineMonth+' 月科研产出和当前可运营校区估算。下月按实际师生、雇主和共享额度重新结算。':'尚无已结算研究，试算暂为零；可先保存下一期方向。';
 $('campus-commission-compare').innerHTML=lines([
  ['当前 → 试用方向',pair(names)],['有真实在岗人员的本地雇主',pair(o=>wellNum(o.partners))],['校区可用的共享额度',pair(o=>wellNum(o.available))],
  ['原学科产出／可转委托',pair(o=>wellNum(o.produced)+'／'+wellNum(o.points))],
  ['额外收入／减少公开研究',pair(o=>'¥'+format.format(o.income)+'／'+wellNum(o.points)+' 点')],
  ['试用结果',!quote.proposed.ready&&kind!=='off'?'校区暂无可用实验室':CL.COMMISSION_REASON[quote.proposed.reason]]
 ]);
 commissionButton.disabled=kind===(old?.commission||'off')||!!(pending||batch||saveConflict);
};
commissionButton.onclick=()=>{
 if(pending||batch||!commissionDraft||commissionDraft!==commissionKey()||!checkCanSave())return;
 const tr=structuredClone(city),id=$('campus-zone').value;
 if(!CL.setCommission(tr.campus,id,commissionSelect.value)||!save(tr)){
  $('campus-commission-status').textContent=saveError||'未保存委托方向。';return;
 }
 city=tr;refresh();renderCampus();
 $('campus-commission-status').textContent='已保存下一期方向；未预收、未扣科研点，也未推进月份。';
};
function updateCampus(kind){
 if(pending||batch||!checkCanSave())return $('campus-status').textContent='请先处理当前蓝图。';
 const id=$('campus-zone').value,tr=structuredClone(city);let ok=false;
 if(kind==='adopt')ok=!!CL.adopt(tr.campus,tr,id,$('campus-university').value);
 if(kind==='release')ok=CL.release(tr.campus,id);
 if(kind==='budget'){const n=$('campus-budget');if(!n.reportValidity())return;ok=CL.setBudget(tr.campus,id,+n.value);}
 if(!ok)return $('campus-status').textContent=kind==='release'?'请先拆除校内配套。':'无法应用。请确认有可绑定的校区和大学主楼。';
 if(!save(tr))return $('campus-status').textContent=saveError;
 city=tr;opts.campusDistrict=id;refresh();showTools();renderCampus();$('campus-status').textContent='已保存，下次月结后生效。';
}
$('campus-open').onclick=()=>{renderCampus();$('campus-status').textContent='';$('campus-dialog').showModal();};
$('campus-close').onclick=()=>$('campus-dialog').close();
$('campus-zone').onchange=renderCampus;
$('campus-adopt').onclick=()=>updateCampus('adopt');
$('campus-release').onclick=()=>updateCampus('release');
$('campus-apply').onclick=()=>updateCampus('budget');
$('campus-build').onclick=()=>{
 opts.campusDistrict=$('campus-zone').value;$('campus-dialog').close();setLayer('campuses');
 document.querySelector('[data-tool=campusLife]').click();
 const c=city.campus.campuses.find(q=>q.districtId===opts.campusDistrict),school=city.education.sites.find(v=>v.id===c?.siteId);if(school)focusView(school.x,school.y,1.2);
};
function careerBuildingInfo(lot){
 const r=CR.report(city.careers),a=lot.type==='residential'?r.byHome[lot.id]:r.byWork[lot.id];if(!a)return [];
 return [['人均工作经验',wellNum(a.meanExperience)+' 月'],['实发工资／经验等加成','¥'+wellNum(a.payroll)+'／¥'+wellNum(a.premium)],
  ...(lot.type!=='residential'?[['员工熟练度产能',wellNum(a.activity*100)+'%']]:[])];
}
function careerSelect(el,rows,toLabel){
 const old=el.value;el.replaceChildren(...rows.map(v=>new Option(toLabel(v),v.id)));if(rows.some(v=>v.id===old))el.value=old;el.disabled=!rows.length;
}
function renderCareerDetails(){
 const r=CR.report(city.careers),labor=L.report(city.labor),w=r.byWork[$('career-work').value],h=r.byHome[$('career-home').value],p=city.careerProduction.products?.[$('career-product').value];
 const title=k=>L.ROLES[k].name;
 $('career-work-detail').innerHTML=w?lines([
  ['经验／见习／晋升',wellNum(w.meanExperience)+' 月／'+w.trained+' 人／'+w.promoted+' 人'],['实际工资总额','¥'+wellNum(w.payroll)],
  ['熟练度产能',wellNum(w.activity*100)+'% · '+w.mentors+' 位可指导员工'],
  ...Object.entries(w.requirements).filter(([k])=>labor.byWork?.[w.id]?.slots?.[k]>0).map(([k,a])=>{
   const slots=labor.byWork[w.id].slots[k];return [title(k),w.roles[k]+' / '+slots+' 位 · ¥'+wellNum(w.posted[k])+' ／人 · '+a.education+(a.experience?'＋ '+a.experience+' 月经验':' · 可零经验')];
  })]):'暂无已结算的企业数据。';
 $('career-home-detail').innerHTML=h?lines([['就业／劳动人口',h.employed+' / '+h.workers+' 人'],['实发／经验及留任加成','¥'+wellNum(h.payroll)+' / ¥'+wellNum(h.premium)],['本月见习／晋升',h.trained+' / '+h.promoted+' 人'],['平均经验',wellNum(h.meanExperience)+' 月']]):'暂无已结算的居民收入。';
 $('career-product-detail').innerHTML=p?lines([['结算产出',wellNum(p.output)],['无经验影响时',wellNum(p.neutral)],['熟练度带来的差额',(p.delta>0?'+':'')+wellNum(p.delta)]]):'推进一月后有对照。';
 $('career-home-locate').disabled=!h;$('career-work-locate').disabled=!w;
}
function careerPolicyView(){
 const k=$('career-policy').value;
 $('career-policy-help').textContent=CR.POLICIES[k]?.description||'';
 $('career-policy-apply').disabled=k===CR.report(city.careers).policy||!!(pending||batch);
}
function renderCareers(){
 const r=CR.report(city.careers),t=r.totals,v=$('career-policy'),products=$('career-product');
 if(!v.options.length)v.replaceChildren(...Object.entries(CR.POLICIES).map(([k,q])=>new Option(q.name,k)));
 if(!products.options.length)products.replaceChildren(...Object.values(E.PRODUCTS).map(q=>new Option(q.name,q.id)));
 v.value=r.policy;careerPolicyView();
 $('career-period').textContent=r.month?'第 '+r.month+' 月已结算 · '+(CR.POLICIES[r.settledPolicy]?.name||'当期政策已计入工资'):'推进一月后记录工作经验、实发工资与产能变化。';
 $('career-overview').innerHTML=lines([['真实岗位实发工资','¥'+wellNum(t.payroll)],['经验／留任加成','¥'+wellNum(t.premium)],['本月见习／晋升',t.trained+' / '+t.promoted+' 人'],['已就业居民平均经验',wellNum(t.meanExperience)+' 月']]);
 careerSelect($('career-work'),Object.values(r.byWork).sort((a,b)=>b.employed-a.employed||a.id.localeCompare(b.id)).slice(0,400),v=>v.name+' · '+v.id);
 careerSelect($('career-home'),Object.values(r.byHome).sort((a,b)=>b.workers-a.workers||a.id.localeCompare(b.id)).slice(0,400),v=>'住区 '+v.id+' · '+v.employed+' 人就业');
 const history=$('career-history');history.replaceChildren();
 for(const h of r.history.slice(-14).reverse()){
  const li=document.createElement('li');li.textContent='第 '+h.month+' 月 · '+(h.action==='promoted'?'晋升':'见习')+' '+h.count+' 人 · '+(E.SECTORS[h.sector]?.name||h.work)+' · '+L.ROLES[h.role].name;history.append(li);
 }
 if(!history.children.length)history.textContent='尚无见习或晋升记录。';
 renderCareerDetails();renderTransition();
}
function locateCareer(id){
 const q=city.civic.lots.find(x=>x.id===id);if(!q)return;
 $('career-dialog').close();setLayer('labor');focusView(q.x,q.y,1.45);selected={lot:id};revealSelection();
}
$('career-open').onclick=()=>{renderCareers();$('career-feedback').textContent='';$('career-dialog').showModal();};
$('career-close').onclick=()=>$('career-dialog').close();
$('career-policy').onchange=careerPolicyView;
$('career-work-locate').onclick=()=>locateCareer($('career-work').value);
$('career-home-locate').onclick=()=>locateCareer($('career-home').value);
for(const id of ['career-home','career-work','career-product'])$(id).onchange=renderCareerDetails;
$('career-policy-apply').onclick=()=>{
 if(pending||batch||!checkCanSave())return;
 const tr=structuredClone(city),k=$('career-policy').value;
 if(!CR.setPolicy(tr.careers,k))return;
 if(!save(tr))return $('career-feedback').textContent=saveError;
 city=tr;refresh();renderCareers();$('career-feedback').textContent='已保存，下月结算生效；本月工资和岗位不变。';
};
let transitionQuote=null;
const transitionCapLabel=v=>v?'每月最多 '+v+' 人':'未启用';
function resetTransitionQuote(){
 transitionQuote=null;$('transition-quote').replaceChildren();$('transition-note').textContent='';$('transition-apply').disabled=true;
}
function transitionRows(node,rows){
 node.replaceChildren();
 for(const v of rows){
  const d=document.createElement('div'),title=document.createElement('span'),where=document.createElement('button');
  d.className='school-entry';title.textContent=v.home+' · 原厂 '+v.work+' · 职校 '+v.school+' · '+v.count+' 人';
  where.type='button';where.textContent='定位';where.setAttribute('aria-label','定位参训住区 '+v.home);
  where.onclick=()=>{
   $('career-dialog').close();setLayer('labor');focusView(v.x,v.y,1.45);
   selected=city.civic.lots.some(q=>String(q.id)===v.home)?{lot:v.home}:null;renderDetails();
  };
  d.append(title,where);node.append(d);
 }
}
function renderTransition(){
 resetTransitionQuote();const s=city.careers;$('transition-cap').value=String(s.transitionCap);
 $('transition-status').textContent='当前政策：'+transitionCapLabel(s.transitionCap)+'。';
 const logs=$('transition-history');logs.replaceChildren();
 for(const v of s.transitionHistory.slice().reverse()){
  const li=document.createElement('li');li.textContent='第 '+v.month+' 月 · 符合 '+v.eligible+' 人 · 空位 '+v.seats+' · 实训 '+v.enrolled+' 人 · 支出 ¥'+format.format(v.cost);logs.append(li);
 }
 if(!logs.children.length)logs.textContent='暂无结算。旧存档不默认启用。';
 transitionRows($('transition-details'),s.transitionHistory.at(-1)?.rows||[]);
}
$('transition-cap').onchange=resetTransitionQuote;
$('transition-preview').onclick=()=>{
 const cap=+$('transition-cap').value;resetTransitionQuote();
 const a=Q.workshopAccess(city.education,city,campusOptions()),p=CR.compareTransition(city.careers,city,cap,a);if(!p)return;
 transitionQuote={cap,month:city.month};
 const d=document.createElement('p'),div=document.createElement('div');d.textContent='上限：原岗位已关闭 '+p.proposed.eligible+' 人 · 职校可用 '+p.proposed.seats+' 席 · 当前 '+p.current.enrolled+' → 所选 '+p.proposed.enrolled+' 人 · 最多支出 ¥'+format.format(p.proposed.cost);
 $('transition-quote').append(d,div);transitionRows(div,p.proposed.rows);
 $('transition-note').textContent='按现有路网和上次职校留位估算。实际会先分配正常岗位和学生座位，只有仍未获聘且走得到职校的人才参训。';
 $('transition-apply').disabled=!!(pending||batch)||cap===city.careers.transitionCap;
};
$('transition-apply').onclick=()=>{
 const p=transitionQuote;if(pending||batch||!p||p.cap!==+$('transition-cap').value)return;
 if(p.month!==city.month){resetTransitionQuote();$('transition-note').textContent='城市已推进月份，请重新比较。';return;}
 const tr=structuredClone(city);if(!CR.setTransitionCap(tr.careers,p.cap))return;
 if(!save(tr)){$('transition-note').textContent=saveError;return;}
 city=tr;refresh();renderTransition();$('transition-note').textContent='已保存，下次结算只按实际参训扣款。';
};
$('labor-show').onclick=()=>{showObserve('layers');setLayer('labor');};
function makeService(tr,lines=commuteMap?.lines||[],n=tr.network,transfers=commuteMap?.transfers||[]){
 return S.create(tr.transitService,{network:n,transitState:tr.transit,transitMetrics,commuteLines:lines,transfers,loads:load,isLand:onLand,transitOptions:transitOpts(n)});
}
function serviceFormat(mode){return S.MODES[mode]?.name||mode;}
function fillServiceOps(){
 if(!serviceOps)return;
 const d=serviceOps.report().lines,x=$('service-ops-line'),key=x.value;
 x.replaceChildren(...Object.values(d).map(q=>new Option(serviceFormat(q.mode)+' · '+q.id+(q.valid?'':' · 暂停'),q.id)));
 if(d[key])x.value=key;
 for(const [id,kind] of [['service-taxi-from','home'],['service-taxi-to','work']]){
  const el=$(id),prior=el.value;const list=commuteLots(kind);
  el.replaceChildren(...list.map((l,i)=>new Option((kind==='home'?'住宅':'工作地')+' '+(i+1)+' · '+Math.round(l.x)+', '+Math.round(l.y),l.id)));
  if(list.some(l=>String(l.id)===prior))el.value=prior;
 }
 serviceLineForm();
}
const regionalPassengerDialog=$('regional-passengers-dialog');
let regionalPassengerRows=[],passengerQuotaProof=null;
function regionalPassengerFocus(point,layerName){
 regionalPassengerDialog.close();setLayer(layerName);focusView(point.x,point.y,1.4);
 const surface=mode3d?$('map3d'):canvas;surface.scrollIntoView({block:'nearest',behavior:'instant'});surface.focus({preventScroll:true});
}
function selectedPassengerGateway(){return regionalPassengerRows.find(x=>x.id===$('regional-passengers-gate').value);}
const quotaInput=key=>$('regional-quota-'+key);
function currentPassengerQuote(){
 const gate=selectedPassengerGateway(),inbound=quotaInput('inbound'),outbound=quotaInput('outbound');
 if(!gate||!inbound.validity.valid||!outbound.validity.valid)return null;
 return {id:gate.id,inbound:inbound.valueAsNumber,outbound:outbound.valueAsNumber};
}
function passengerChanges(a,b){return !!(a&&b&&(a.inbound!==b.inbound||a.outbound!==b.outbound));}
function clearPassengerProof(){
 passengerQuotaProof=null;$('regional-quota-comparison').replaceChildren();$('regional-quota-save').disabled=true;
 const q=currentPassengerQuote(),gate=selectedPassengerGateway();
 $('regional-quota-preview').disabled=!q||!passengerChanges(q,gate.quota)||hasUnconfirmedWork();
 $('regional-quota-feedback').textContent=hasUnconfirmedWork()?'先收尾或取消未确认的施工，再比较配额。':'';
}
function resetPassengerForm(){
 const gate=selectedPassengerGateway(),q=gate?.quota,book=city.regionalPassengerRecord,r=book?.rows?.[gate?.id];
 for(const k of ['inbound','outbound']){
  const n=quotaInput(k);n.value=q?.[k]??'';n.disabled=!gate;
 }
 $('regional-quota-history').textContent=r?'第 '+book.month+' 月快照 · 配额 '+r.quota.inbound+' 入／'+r.quota.outbound+' 出，分配 '+r.inbound+' 入／'+r.outbound+' 出。':'此口岸尚无按月保存的客流分配快照。';
 clearPassengerProof();
}
for(const k of ['inbound','outbound'])quotaInput(k).oninput=clearPassengerProof;
$('regional-quota-preview').onclick=()=>{
 const q=currentPassengerQuote(),gate=selectedPassengerGateway();
 if(!q||!passengerChanges(q,gate.quota)||hasUnconfirmedWork())return;
 const lots=transitDemandLots(),old=passengerNetworkFor(city.regionalPassengerQuotas,lots);
 const quotas=T.normalizePassengerQuotas({...city.regionalPassengerQuotas,[q.id]:q}),after=passengerNetworkFor(quotas,lots);
 const beforeRows=RegionalPassengers.collect(old),rows=RegionalPassengers.collect(after);
 const delta=rows.find(x=>x.id===q.id),base=beforeRows.find(x=>x.id===q.id);
 if(!delta||!base)return;
 const shifted=rows.filter(r=>r.id!==q.id&&passengerChanges(r,beforeRows.find(x=>x.id===r.id)));
 const fmt=format.format.bind(format),trip=x=>fmt(x.inbound)+' 入／'+fmt(x.outbound)+' 出';
 const list=[
  ['选中口岸的实际分配',trip(base)+' → '+trip(delta)],
  ['所有外联口岸的实际分配',trip(old.total)+' → '+trip(after.total)],
  ['本地客运',fmt(old.total.localPassengers)+' → '+fmt(after.total.localPassengers)+' 人'],
  ['航班月度票款推演','¥'+fmt(RegionalPassengers.airFare(old))+' → ¥'+fmt(RegionalPassengers.airFare(after))],
  ...shifted.map(r=>[r.name+'的联动',trip(beforeRows.find(x=>x.id===r.id))+' → '+trip(r)])
 ];
 $('regional-quota-comparison').replaceChildren(...list.map(([key,value])=>{const row=document.createElement('li');row.textContent=key+'：'+value;return row;}));
 passengerQuotaProof={owner:city,month:city.month,selection:q,quotas};
 $('regional-quota-save').disabled=false;$('regional-quota-feedback').textContent='使用相同市况比较，未保存。配额不是乘客保证，铁路实际票款仍由完成的行程计。';
};
$('regional-quota-save').onclick=()=>{
 const q=currentPassengerQuote(),p=passengerQuotaProof,status=$('regional-quota-feedback');
 if(!p||q?.id!==p.selection.id||passengerChanges(q,p.selection)||p.owner!==city||p.month!==city.month||hasUnconfirmedWork()){status.textContent='市况或选项已变，请重新比较。';return;}
 if(!checkCanSave()){status.textContent=saveError||'存档不可写。';return;}
 const tr=structuredClone(city);tr.regionalPassengerQuotas=p.quotas;
 if(!save(tr)){status.textContent=saveError||'未保存配额。';return;}
 city=tr;refresh();regionalPassengerRows=RegionalPassengers.collect(transitMetrics);renderRegionalPassenger();
 status.textContent='配额已保存，不收费。显示的是新计划，已安排的样本行程不取消，已保存的月度快照不改。';
};
function renderRegionalPassenger(){
 const gate=selectedPassengerGateway(),out=$('regional-passengers-results');
 $('regional-passengers-status').textContent=!gate?'此地图没有可查的客运外联。':!gate.services.length?'尚未有已保存的客运线路连到此口岸。':
  '月度推演 · 入城 '+format.format(gate.inbound)+' 人／出城 '+format.format(gate.outbound)+' 人。此处只统计此口岸。';
 $('regional-passengers-find').disabled=!gate;
 $('regional-passengers-find').onclick=()=>{
  if(gate)regionalPassengerFocus({x:N.clamp(gate.point.x,0,1200),y:N.clamp(gate.point.y,0,800)},'connections');
 };
 out.replaceChildren(...(gate?.services||[]).map(l=>{
  const row=document.createElement('li'),label=document.createElement('strong'),report=document.createElement('p');
  row.dataset.line=l.id;row.dataset.kind=l.kind;label.textContent=l.id+' · '+(T.MODES[gate.mode]?.name||gate.mode);
  if(l.kind==='blocked')report.textContent='线路不通 · '+(l.reason||'检查站点、轨道与配套设施。');
  else if(l.kind==='research')report.textContent='设施连通，但尚未解锁区域铁路客运。';
  else if(l.kind==='zero')report.textContent='线路没有可分配的客运容量。';
  else{
   const tail=l.kind==='full'?'；全线容量已分完（包含本地客运）。':'；全线仍有容量。';
   report.textContent='本口岸入 '+format.format(l.inbound)+' 人／出 '+format.format(l.outbound)+' 人。全线已分配 '+format.format(l.used)+'／'+format.format(l.capacity)+' 人'+tail+(!l.inbound&&!l.outbound?' 当前没有客流被分配到此口岸。':'');
  }
  row.append(label,report);
  for(const q of l.terminals){
   const b=document.createElement('button');b.type='button';b.textContent='定位 '+(q.name||T.FACILITIES[q.type]?.name||'本地设施')+' '+q.id;
   b.onclick=()=>regionalPassengerFocus(q,'routes');row.append(b);
  }
  return row;
 }));
 resetPassengerForm();
}
$('regional-passengers-open').onclick=()=>{
 if(modalOpen())return;
 regionalPassengerRows=RegionalPassengers.collect(transitMetrics);
 const select=$('regional-passengers-gate'),prior=select.value;
 select.replaceChildren(...regionalPassengerRows.map(g=>new Option(g.name+' · '+(T.MODES[g.mode]?.name||g.mode),g.id)));
 if(regionalPassengerRows.some(g=>g.id===prior))select.value=prior;
 select.disabled=!regionalPassengerRows.length;
 renderRegionalPassenger();regionalPassengerDialog.showModal();select.focus({preventScroll:true});
};
$('regional-passengers-close').onclick=()=>regionalPassengerDialog.close();
regionalPassengerDialog.addEventListener('close',()=>{passengerQuotaProof=null;});
$('regional-passengers-gate').onchange=renderRegionalPassenger;
const transitDirectoryDialog=$('transit-directory-dialog');
let transitDirectoryRows=[];
function renderTransitDirectory(){
 const rows=TransitDirectory.filter(transitDirectoryRows,{mode:$('transit-directory-mode').value,status:$('transit-directory-status').value,query:$('transit-directory-query').value});
 $('transit-directory-summary').textContent='显示 '+rows.length+' / '+transitDirectoryRows.length+' 条线路'+(rows.length?'。':transitDirectoryRows.length?'。试试清除筛选。':'。可在建设台开通首条线路。');
 $('transit-directory-results').replaceChildren(...rows.map(v=>{
  const row=document.createElement('li'),name=document.createElement('strong'),details=document.createElement('p'),buttons=document.createElement('div');row.dataset.line=v.id;row.dataset.state=v.status;
  name.textContent=v.name+' '+v.id+' · '+(v.status==='active'?'可用':'暂停');
  details.textContent=v.stops.length+' 站 · '+v.role+(v.length===null?'':' · '+format.format(v.length)+' 米'+(v.mode==='bus'?'／环线':'／单程'));
  const route=document.createElement('details'),summary=document.createElement('summary'),list=document.createElement('ol');
  summary.textContent='展开站序';
  for(const s of v.stops){const li=document.createElement('li');li.textContent=s.name+(s.external?' · 图外':s.missing?' · 未接入现有站点':'');list.append(li);}
  route.append(summary,list);
  if(v.reason){const note=document.createElement('p');note.className='help';note.textContent=v.reason;route.append(note);}
  const btn=(label,fn)=>{const a=document.createElement('button');a.type='button';a.textContent=label;a.onclick=fn;buttons.append(a);};
  if(v.path.length>=2||v.stops.some(s=>s.point)){
   btn(v.path.length>=2?'定位全线':'定位可用站点',()=>{
    const points=v.path.length>=2?v.path:v.stops.flatMap(s=>s.point?[s.point]:[]);
    transitDirectoryDialog.close();
    setLayer(v.mode==='bus'?'transit':'routes');
    fitBatchGeometry([{geometry:{points}}]);const surface=mode3d?$('map3d'):canvas;
    surface.scrollIntoView({block:'nearest',behavior:'instant'});surface.focus({preventScroll:true});
   });
  }
  if(v.operations)btn('查看运营',()=>{
   transitDirectoryDialog.close();setLayer('serviceOps');const x=$('service-ops-line');x.closest('details').open=true;x.value=v.id;serviceLineForm();renderServiceOps();
   x.scrollIntoView({block:'nearest',behavior:'instant'});x.focus({preventScroll:true});
  });
  row.append(name,details,route,buttons);return row;
 }));
}
$('transit-directory-open').onclick=()=>{
 if(modalOpen())return;
 transitDirectoryRows=TransitDirectory.compose(effective||city.network,city.transit,transitMetrics,serviceOps?.report().lines);
 const mode=$('transit-directory-mode'),prev=mode.value;
 mode.replaceChildren(new Option('全部方式','all'),...[...new Set(transitDirectoryRows.map(r=>r.mode))].map(k=>new Option(TransitDirectory.labels[k]||k,k)));
 if([...mode.options].some(o=>o.value===prev))mode.value=prev;
 renderTransitDirectory();transitDirectoryDialog.showModal();$('transit-directory-query').focus({preventScroll:true});
};
$('transit-directory-close').onclick=()=>transitDirectoryDialog.close();
$('transit-directory-mode').onchange=$('transit-directory-status').onchange=$('transit-directory-query').oninput=renderTransitDirectory;
const stationTripDialog=$('station-trip-dialog');
let stationTrip=null;
function stationTripName(id){
 const p=stationTrip?.map.stops[id],q=stationTrip?.facilities.get(p?.node);
 return p?.mode==='bus'?'道路公交站 '+p.node:q?(T.FACILITIES[q.type]?.name||'车站')+' '+q.id:id;
}
function renderStationTrip(){
 const results=$('station-trip-results'),status=$('station-trip-status'),from=$('station-trip-from').value,to=$('station-trip-to').value;
 results.replaceChildren();$('station-trip-swap').disabled=!from||!to||from===to;
 if(!from||!to){status.textContent='需要至少两座可达站点和正在营运的客运线路。';return;}
 if(from===to){status.textContent='请选择两个不同站点。';return;}
 const stepFree=$('station-trip-stepfree').checked;
 if(stepFree&&!stationTrip.stepFreeModel){
  const graph=A.build(city.activeTravel,effective||city.network),stops=stationTrip.map.stops;
  const entrance=k=>{const p=stops[k];return p.mode==='bus'?p.node:{...p,z:0};};
  stationTrip.stepFreeModel=StationTrip.create({...stationTrip.tripInputs,walkConnection:edge=>{
   const path=A.route(graph,entrance(edge.from),entrance(edge.to),'walk',{water:N.water,stepFree:true,radius:47,maxSeconds:230});
   return path&&path.meters<=220?{...edge,metres:path.meters,seconds:path.seconds+2,maxGrade:path.maxGrade}:null;
  }});
 }
 const resultsBy=(stepFree?stationTrip.stepFreeModel:stationTrip.model).compare(from,to);
 if(!resultsBy?.fastest){status.textContent=stepFree?'未找到经过无台阶街面核对的完整行程。可取消筛选，查看常规换乘。':'找不到从此站出发、在所选站下车的路径。可对调方向检查返程，或换一个站点。';return;}
 const {fastest,direct}=resultsBy,sec=x=>format.format(x)+' 秒';
 status.textContent=direct?(fastest===direct?'目前直达最快；所选方向无需换乘。':
  '直达约 '+sec(direct.total)+'；换乘方案约 '+sec(fastest.total)+'，预计节省 '+sec(direct.total-fastest.total)+'。'):
  '所选方向没有直达；最快预计 '+sec(fastest.total)+'，需换乘 '+(fastest.legs.length-1)+' 次。';
 function option(title,route){
  const article=document.createElement('article'),header=document.createElement('h3'),summary=document.createElement('p'),list=document.createElement('ol');
  header.textContent=title+' · 约 '+sec(route.total)+' · ¥'+serviceFareNumber.format(route.fare)+'／人';
  summary.className='help';const sum=k=>route.legs.reduce((n,q)=>n+q[k],0);
  summary.textContent='候车约 '+sec(sum('wait'))+' · 乘车约 '+sec(sum('travel'))+' · 换乘走路约 '+sec(sum('walk'))+'，各项分别取整。'+(sum('rebate')>0?' 按当前票制换乘少付 ¥'+serviceFareNumber.format(sum('rebate'))+'／人。':'')+(sum('capSaving')>0?' 整趟封顶再少付 ¥'+serviceFareNumber.format(sum('capSaving'))+'／人。':'');
  for(const [i,v] of route.legs.entries()){
   const li=document.createElement('li');li.dataset.direction=v.line;
   const leg=serviceFormat(v.mode)+' '+v.physical+'：'+stationTripName(v.from)+' → '+stationTripName(v.to);
   li.textContent=(i?(v.walk?'先沿步行路走 '+Math.round(v.metres)+' 米'+(Number.isFinite(v.maxGrade)?'（最大纵坡 '+(v.maxGrade*100).toFixed(1)+'%）':'')+' · ':'同站换乘 · ')+leg:leg)+' · ¥'+serviceFareNumber.format(v.fare)+(v.rebate?'（抵扣 ¥'+serviceFareNumber.format(v.rebate)+'）':'')+(v.capSaving?'（封顶少付 ¥'+serviceFareNumber.format(v.capSaving)+'）':'');list.append(li);
  }
  if(route.legs.some(q=>{const l=stationTrip.map.lines?.find(l=>l.id===q.line);return l&&(l.span&&l.span!=='all'||l.dwell>0); })){
   summary.textContent+=' 限时段或延长开门按当前尚未发车的班次计算；不猜测途中车辆。';
  }
  article.append(header,summary,list);results.append(article);
 }
 if(fastest===direct)option('最快 · 直达',fastest);
 else{option('最快 · 换乘',fastest);if(direct)option('备选 · 直达',direct);}
 const locate=document.createElement('button');locate.type='button';locate.textContent='定位起点和终点';
 locate.onclick=()=>{
  const points=[stationTrip.map.stops[from],stationTrip.map.stops[to]];
  stationTripDialog.close();fitBatchGeometry([{geometry:{points}}]);
  const surface=mode3d?$('map3d'):canvas;surface.scrollIntoView({block:'nearest',behavior:'instant'});surface.focus({preventScroll:true});
 };
 results.append(locate);
}
$('station-trip-open').onclick=()=>{
 if(modalOpen())return;
 const map=commuteMap||{},upcoming=new Map((serviceOps?.lines()||[]).map(l=>[l.id,l.nextDeparture]));
 const tripInputs={...map,lines:map.lines?.map(l=>({...l,nextDeparture:upcoming.get(l.id)})),at:serviceOps?.now()||0},model=StationTrip.create(tripInputs);
 stationTrip={map,model,tripInputs,facilities:new Map(city.transit.stations.map(q=>[q.id,q]))};
 const sorted=model.platforms.map(id=>[id,stationTripName(id)]).sort((a,b)=>a[1].localeCompare(b[1],'zh-CN', {numeric:true}));
 for(const key of ['from','to']){
  const sel=$('station-trip-'+key),prev=sel.value;
  sel.replaceChildren(...(sorted.length?sorted.map(([id,name])=>new Option(name,id)):[new Option('无可用站点','')]));
  if(sorted.some(([id])=>id===prev))sel.value=prev;
  else if(key==='to'&&sorted.length>1)sel.selectedIndex=1;
  sel.disabled=sorted.length<2;
 }
 renderStationTrip();stationTripDialog.showModal();$('station-trip-from').focus({preventScroll:true});
};
$('station-trip-close').onclick=()=>stationTripDialog.close();
$('station-trip-from').onchange=$('station-trip-to').onchange=$('station-trip-stepfree').onchange=renderStationTrip;
$('station-trip-swap').onclick=()=>{
 const a=$('station-trip-from'),b=$('station-trip-to'),prev=a.value;a.value=b.value;b.value=prev;renderStationTrip();
};
const busRepairDialog=$('bus-repair-dialog');
let busRepair=null;
function openBusRepair(id){
 if(modalOpen())return;
 if(batch||pending||draft.length)return notify('请先完成或取消未确认的施工与画线，再调整公交。',true);
 const actual=city.network.buses.find(b=>b.id===id);if(!actual)return notify('线路不再存在。',true);
 const roadNodes=new Set(city.network.edges.filter(e=>e.kind==='road').flatMap(e=>[e.a,e.b]));
 const nodes=city.network.nodes.filter(n=>roadNodes.has(n.id)&&Math.abs(n.z||0)<3);
 busRepair={id,original:[...actual.stops],stops:[...actual.stops],nodes,base:city};
 $('bus-repair-prior').textContent=id+' · 目前 '+actual.stops.length+' 站 · '+(actual.broken?'暂停':'可用')+'；原站序 '+actual.stops.join(' → ')+'。';
 renderBusRepair();busRepairDialog.showModal();$('bus-repair-close').focus({preventScroll:true});
}
function busRepairButton(label,key,disabled,run,aria){
 const b=document.createElement('button');b.type='button';b.textContent=label;b.dataset.busEdit=key;b.disabled=disabled;
 if(aria)b.setAttribute('aria-label',aria);
 b.onclick=()=>{
  run();renderBusRepair();const next=$('bus-repair-stops').querySelector('[data-bus-edit="'+key+'"]:not(:disabled)');
  (next||$('bus-repair-node')).focus({preventScroll:true});
 };
 return b;
}
function renderBusRepair(){
 const draft=busRepair;if(!draft)return;
 const nodes=new Map(city.network.nodes.map(p=>[p.id,p])),choices=$('bus-repair-node'),prior=choices.value;
 $('bus-repair-stops').replaceChildren(...draft.stops.map((id,i)=>{
  const row=document.createElement('li'),name=document.createElement('span'),n=nodes.get(id),actions=document.createElement('div');
  name.textContent=id+(n?' · '+Math.round(n.x)+', '+Math.round(n.y):' · 已移除');
  const move=shift=>{[draft.stops[i],draft.stops[i+shift]]=[draft.stops[i+shift],draft.stops[i]];};
  actions.append(
   busRepairButton('上移','up-'+i,i===0,()=>move(-1),'上移第 '+(i+1)+' 站'),
   busRepairButton('下移','down-'+i,i===draft.stops.length-1,()=>move(1),'下移第 '+(i+1)+' 站'),
   busRepairButton('移除','remove-'+i,draft.stops.length<=2,()=>draft.stops.splice(i,1),'移除第 '+(i+1)+' 站')
  );
  row.dataset.stop=id;row.append(name,actions);return row;
 }));
 const available=draft.nodes.filter(n=>!draft.stops.includes(n.id));
 choices.replaceChildren(new Option('选择地面道路节点',''),...available.map(n=>new Option(n.id+' · '+Math.round(n.x)+', '+Math.round(n.y),n.id)));
 if(available.some(n=>n.id===prior))choices.value=prior;
 choices.disabled=!available.length||draft.stops.length>=40;
 $('bus-repair-add').disabled=!choices.value||choices.disabled;
 const changed=JSON.stringify(draft.stops)!==JSON.stringify(draft.original);
 let quote=null,reason='站序尚未变更。';
 if(changed){
  const network=structuredClone(city.network),r=N.reviseBus(network,draft.id,draft.stops);
  if(r.ok){
   const rows=new Map(network.edges.map(e=>[e.id,e]));
   const points=r.path.flatMap(h=>{const e=rows.get(h.edge);return h.reverse?[...e.pts].reverse():e.pts;});
   const meters=r.path.reduce((n,h)=>n+rows.get(h.edge).len,0);
   quote={network,result:r,points,meters};
   reason='闭环通过 · 站点 '+draft.original.length+' → '+draft.stops.length+' · 环线约 '+format.format(meters)+' 米；仍未保存。';
  }else reason=r.reason;
 }
 draft.quote=quote;$('bus-repair-preview').disabled=!quote;$('bus-repair-evidence').textContent=reason;
}
$('bus-repair-node').onchange=()=>$('bus-repair-add').disabled=!$('bus-repair-node').value;
$('bus-repair-add').onclick=()=>{
 const id=$('bus-repair-node').value;
 if(!busRepair||!id||busRepair.stops.length>=40||busRepair.stops.includes(id)||!busRepair.nodes.some(n=>n.id===id))return;
 busRepair.stops.push(id);renderBusRepair();$('bus-repair-node').focus({preventScroll:true});
};
$('bus-repair-close').onclick=()=>busRepairDialog.close();
busRepairDialog.addEventListener('close',()=>{busRepair=null;});
$('bus-repair-preview').onclick=()=>{
 const plan=busRepair,quote=plan?.quote;
 if(!quote||plan.base!==city||pending||batch||draft.length)return;
 const trial=structuredClone(city);trial.network=quote.network;busRepairDialog.close();
 beginPlan(trial,quote.result,{points:quote.points,kind:'bus'},'调整道路公交 '+plan.id,'bus',
  '站点 '+plan.original.length+' → '+plan.stops.length+' · 环线约 '+format.format(quote.meters)+' 米 · 保留原线路编号与运营设置');
};
function serviceLineForm(){
 const q=serviceOps?.report().lines[$('service-ops-line').value],sel=$('service-ops-vehicle');
 sel.replaceChildren(...Object.entries(S.MODES[q?.mode]?.variants||{}).map(([k,v])=>{
  const o=new Option(v.name+' · '+v.seats+' 位',k);o.disabled=v.charge?(!q.chargingOptions?.length&&q.requested?.vehicle!==k):!!v.garage&&!q.garage;return o;
 }));
 if(q)sel.value=q.requested?.vehicle==='electric'?'electric':q.vehicle;
 $('service-ops-headway').value=q?.designHeadway??q?.headway??45;$('service-ops-fare').value=q?.currentFare??2;
 $('service-ops-transfer-rebate').value=q?.transferRebate??0;
 const scheduled=['metro','rail','tram'].includes(q?.mode);
 $('service-span-wrap').hidden=!scheduled;$('service-span-tip').hidden=!scheduled;$('service-ops-span').value=q?.span||'all';
 $('service-ops-span').disabled=!scheduled||!q.valid||!!(pending||batch);
 const canDwell=q?.canDwell===true;
 $('service-dwell-wrap').hidden=!canDwell;$('service-dwell-help').hidden=!canDwell;
 $('service-ops-dwell').value=q?.dwell||0;$('service-ops-dwell').disabled=!canDwell||!q?.valid||hasUnconfirmedWork();
 $('service-bus-repair').hidden=q?.mode!=='bus';
 const disabled=!q?.valid||!!(pending||batch);
 for(const id of ['service-ops-vehicle','service-ops-headway','service-ops-fare','service-ops-transfer-rebate','service-ops-apply'])$(id).disabled=disabled;
}
function renderServiceOps(){
 if(!serviceOps||layer!=='serviceOps')return;
 const q=serviceOps.report(),v=q.lines[$('service-ops-line').value],t=q.taxi,p=q.period;
 const marks=new Map();for(const z of q.queueByStop){const pt=commuteMap?.stops?.[z.stop];if(!pt)continue;const m=marks.get(z.stop)||{x:pt.x,y:pt.y,count:0};m.count+=z.count;marks.set(z.stop,m);}serviceStopMarks=[...marks.values()];
 const routes=Object.values(q.lines),paused=routes.filter(r=>!r.valid).length;
 const tally=(routes.length-paused)+' 条营运 · '+paused+' 条暂停 · 候车 '+q.totals.waiting+' 人 · 累计满载未上 '+q.totals.denied+' 人次 · 放弃 '+q.totals.abandoned+' 人';
 if($('service-ops-total').textContent!==tally)$('service-ops-total').textContent=tally;
 $('service-ops-line-readout').dataset.state=v&&!v.valid?'paused':'service';
 $('service-ops-line-readout').textContent=!v?'先规划并接通公交、地铁、电车、铁路或轮渡线路。':!v.valid
  ?'暂停营运 · 当前不发车、不占用车队。'+(v.reason||'请检查线路设施与路径。')
  :[v.fleet+' 辆／组在编',v.capacity+' 位／车','实际计划班距 '+Math.round(v.headway)+' 秒','候车 '+v.waiting+' 人',v.garage?'车辆库容量 '+v.garageCapacity:'基础调度',...(v.chargerFallback?[busChargeReason(v.chargerFallback)]:v.vehicle==='electric'?['由 '+Object.keys(v.chargedAt).join('、')+' 供给充电位']:[]),...(v.span&&v.span!=='all'?[v.openWindow?'在发车时段':'当前不再发车；途中未取消']:[])].join(' · ');
 $('service-ops-locate').hidden=!v?.issue?.from?.point;
 $('service-ops-taxi').textContent=t.fleet+' 辆接通 · '+t.idle+' 辆空闲可派 · '+t.busy+' 辆在忙'+(t.retiring?'（其中 '+t.retiring+' 辆回场后退出）':'')+' · '+t.waiting+' 单等候；累计完成 '+t.completed+' 单。';
 $('taxi-fleet-open').disabled=!t.depots.length||!!(pending||batch);
 const f=q.localFareLimit?'当前每人单程最多 '+fareLimitLabel(q.localFareLimit)+'；可在「站到站试算」查看合计。':'未封顶；各线独立收费，可叠加已有换乘抵扣。';
 if($('local-fare-current').textContent!==f)$('local-fare-current').textContent=f;
 $('local-fare-open').disabled=hasUnconfirmedWork();
 const ev=q.chargers.length?q.chargers.filter(x=>x.enabled).length+' 处已启用 · '+q.chargers.reduce((n,x)=>n+x.used,0)+' 个有效充电位已配电车；当前养护 ¥'+format.format(q.period.chargerExpense)+'／月。':'先在交通设施中接建公交车场。';
 if($('bus-charge-current').textContent!==ev)$('bus-charge-current').textContent=ev;
 $('bus-charge-open').disabled=!q.chargers.length||hasUnconfirmedWork();
 renderServiceActivity();
 renderServiceInterchanges();
 renderServicePressure(p);
}
let servicePressurePoint=null,lastServicePressureLedger='';
function renderServicePressure(current=serviceOps?.report().period){
 if(!$('service-pressure').open||layer!=='serviceOps'||!current)return;
 const sample=serviceOps.pressure($('service-ops-line').value),oldest=sample?.oldest;
 const text=!sample?'先在上方选择线路。':!sample.valid?'线路暂停，不计作仍在站点候车。':!oldest?'这条线路目前没有已到站的候车乘客。':
  sample.waiting+' 人已到站；最长等候 '+format.format(oldest.age)+' 秒（第 '+oldest.number+' 站开往第 '+oldest.destination+' 站，计划班距 '+oldest.headway+' 秒）。';
 const reason=sample?(sample.over?sample.over+' 人的等待已超过计划班距。':'目前没有已到站乘客等候超过计划班距。')+
  ' 此线累计满载未上 '+sample.denied+' 人次、放弃 '+sample.abandoned+' 人。满载未上按登车尝试计；久等也可能由发车间隔或路况造成。':'';
 if($('service-pressure-text').textContent!==text)$('service-pressure-text').textContent=text;
 if($('service-pressure-reason').textContent!==reason)$('service-pressure-reason').textContent=reason;
 servicePressurePoint=oldest?.point||null;$('service-pressure-focus').hidden=!servicePressurePoint;
 const posted=city.serviceLedger;
 const signature=JSON.stringify([city.month,current.fareRevenue,current.taxiRevenue,current.fleetExpense,current.dispatchExpense,current.transferSavings,current.discountedBoardings,current.journeySavings,current.cappedBoardings,current.net,posted?.month,posted?.fareRevenue,posted?.taxiRevenue,posted?.fleetExpense,posted?.dispatchExpense,posted?.transferSavings,posted?.discountedBoardings,posted?.journeySavings,posted?.cappedBoardings,posted?.net]);
 if(signature===lastServicePressureLedger)return;
 lastServicePressureLedger=signature;
 $('service-ops-finance').innerHTML=lines([['已收乘车票款','¥'+format.format(current.fareRevenue)],['换乘少收票款（已扣除）','¥'+serviceFareNumber.format(current.transferSavings||0)+' · '+format.format(current.discountedBoardings||0)+' 人次'],['封顶少收票款（已扣除）','¥'+serviceFareNumber.format(current.journeySavings||0)+' · '+format.format(current.cappedBoardings||0)+' 人次'],['已收出租车费','¥'+format.format(current.taxiRevenue)],['按当前配置预计车队养护','¥'+format.format(current.fleetExpense)],['提前发车调度支出','¥'+format.format(current.dispatchExpense||0)],['本期待结算净额','¥'+format.format(current.net)]]);
 const filled=posted&&Number.isInteger(posted.month)&&posted.month<=city.month&&posted.month>0&&[posted.fareRevenue,posted.taxiRevenue,posted.fleetExpense,posted.net].every(Number.isFinite);
 $('service-ops-posted').innerHTML=filled?lines([['已记账月份','第 '+posted.month+' 月'],['乘车票款','¥'+format.format(posted.fareRevenue)],['已入账换乘少收票款','¥'+serviceFareNumber.format(posted.transferSavings||0)+' · '+format.format(posted.discountedBoardings||0)+' 人次'],['已入账封顶少收票款','¥'+serviceFareNumber.format(posted.journeySavings||0)+' · '+format.format(posted.cappedBoardings||0)+' 人次'],['出租车费','¥'+format.format(posted.taxiRevenue)],['车队养护','¥'+format.format(posted.fleetExpense)],['已入账提前发车调度费','¥'+format.format(posted.dispatchExpense||0)],['营运净额','¥'+format.format(posted.net)]]):'<p>还没有可用的公交营运月结。</p>';
}
$('service-pressure').addEventListener('toggle',()=>renderServicePressure());
$('service-pressure-focus').onclick=()=>serviceCameraPoint(servicePressurePoint);
let serviceActivityOwner='',serviceActivitySignature='';
function serviceCameraPoint(p){
 if(!p)return;
 focusView(p.x,p.y,1.4);lastSignature='';
 (mode3d?$('map3d'):canvas).scrollIntoView({block:'nearest',behavior:'instant'});
}
function renderServiceActivity(){
 if(!$('service-activity').open||layer!=='serviceOps')return;
 const activity=serviceOps?.lineActivity($('service-ops-line').value),dirs=activity?.directions||[];
 const select=$('service-activity-direction'),owner=(activity?.id||'-')+'|'+dirs.map(d=>d.id).join('|');
 if(owner!==serviceActivityOwner){
  const prev=select.value;
  select.replaceChildren(...dirs.map((d,i)=>new Option('方向 '+(i+1)+' · '+d.stops[0].name+' 至 '+d.stops.at(-1).name,d.id)));
  if(dirs.some(d=>d.id===prev))select.value=prev;
  serviceActivityOwner=owner;
 }
 select.disabled=!dirs.length;
 const dir=dirs.find(d=>d.id===select.value)||dirs[0];
 const message=dir?(dir.vehicles?'已观测 '+dir.vehicles+' 辆／组 · 车上 '+dir.occupied+' / '+dir.seats+' 位 · 可用 '+Math.max(0,dir.seats-dir.occupied)+' 位':'此方向暂无正在观测的车辆。'):(activity&&!activity.valid?'此线路暂停，没有站点队列或载客。':'暂无可查的营运方向。');
 if($('service-activity-vehicles').textContent!==message)$('service-activity-vehicles').textContent=message;
 $('stop-gate-open').disabled=!dir?.stops.some(s=>!s.external&&!s.terminal&&s.point)||hasUnconfirmedWork();
 $('service-activity-table').hidden=!dir;
 const dwell=$('service-activity-dwell'),shown=!!(activity?.dwell||activity?.totals?.dwellCalls||dir?.stops.some(s=>s.doors!==null));
 dwell.hidden=!shown;
 if(shown){
  const active=dir?.stops.find(s=>s.doors!==null);
  const text='已完成 '+(activity.totals.dwellCalls||0)+' 次延长开门 · '+format.format(activity.totals.dwellSeconds||0)+' 秒 · '+(activity.totals.dwellLate||0)+' 人在常规到站时刻之后赶上。'+
   (active?' 此方向 '+active.name+' 正开门，关门模拟时间 '+format.format(active.doors)+' 秒。':' 此方向目前没有列车正在延长开门。');
  if(dwell.textContent!==text)dwell.textContent=text;
 }
 const signature=(dir?.id||'-')+'|'+JSON.stringify(dir?.stops||[]);
 if(signature===serviceActivitySignature)return;
 serviceActivitySignature=signature;
 const body=$('service-activity-stops'),activeStop=document.activeElement?.dataset?.activityStop;
 body.replaceChildren(...(dir?.stops||[]).map((stop,i)=>{
  const row=document.createElement('tr'),name=document.createElement('th');
  name.scope='row';name.dataset.board=String(stop.board);
  const title=(i+1)+'. '+stop.name+(stop.external?'（图外）':'')+(stop.terminal?' · 终点':stop.closed?' · 只下不上':'')+(stop.plannedDwell?' · 额外开门 '+stop.plannedDwell+' 秒':'')+(stop.doors!==null?' · 正开门':'');
  if(stop.point){
   const button=document.createElement('button');button.type='button';button.textContent=title;button.dataset.activityStop=stop.id;
   button.setAttribute('aria-label','定位 '+title);button.onclick=()=>serviceCameraPoint(stop.point);name.append(button);
  }else name.textContent=title;
  row.append(name);
  for(const n of [stop.waiting,stop.approaching,stop.scheduled]){const cell=document.createElement('td');cell.textContent=stop.terminal?'—':String(n);row.append(cell);}
  return row;
 }));
 if(activeStop)for(const b of body.querySelectorAll('button'))if(b.dataset.activityStop===activeStop){b.focus({preventScroll:true});break;}
}
const stopGateDialog=$('stop-gate-dialog');
let stopGateDraft=null;
function stopGateReport(){
 const draft=stopGateDraft,stop=$('stop-gate-site').value,closed=$('stop-gate-mode').value==='closed';
 const q=draft&&serviceOps?.boardGateQuote(draft.direction,stop,closed),c=q?.counts;
 $('stop-gate-locate').disabled=!q?.point;
 $('stop-gate-save').disabled=!q?.ok||q.unchanged;
 $('stop-gate-proof').textContent=!c?'没有可变更的方向或站点。':
  (q.was?'目前只下不上。':'目前正常上下客。')+' 此方向已有 '+c.waiting+' 人候车、'+c.approaching+' 人接近站点、'+c.scheduled+' 人尚未出发，另有 '+c.transfers+' 人已安排后续换乘至此。'+
  (c.paid||c.alighting?' 已付本段待重上 '+c.paid+' 人，车上将在此下车 '+c.alighting+' 人。':'')+
  ' 同一站台其余可上客方向 '+q.others+' 个，不会一并关闭。'+
  (q.why==='reservation'?' 本站仍有下班留座；请先取消留座，再限制上客。':'')+
  (closed?' 原候车不撤票，可等恢复，也可能自然超时；新的通勤、试乘及换乘规划不会从此方向上车。':'');
 return q;
}
function chooseStopGate(){
 const q=stopGateDraft&&serviceOps?.boardGateQuote(stopGateDraft.direction,$('stop-gate-site').value,false);
 $('stop-gate-mode').value=q?.was?'closed':'open';$('stop-gate-feedback').textContent='';stopGateReport();
}
$('stop-gate-open').onclick=()=>{
 if(modalOpen()||hasUnconfirmedWork()||!serviceBase||!commuteInputs)return;
 const physical=$('service-ops-line').value,activity=serviceOps?.lineActivity(physical);
 const dir=activity?.directions.find(d=>d.id===$('service-activity-direction').value);
 const sites=dir?.stops.filter(s=>!s.external&&!s.terminal&&s.point)||[];
 if(!sites.length)return;
 const el=$('stop-gate-site'),prior=el.value;
 el.replaceChildren(...sites.map(s=>new Option(s.name+(s.closed?' · 只下不上':''),s.id)));
 if(sites.some(s=>s.id===prior))el.value=prior;
 stopGateDraft={owner:city,direction:dir.id};
 chooseStopGate();stopGateDialog.showModal();el.focus({preventScroll:true});
};
$('stop-gate-site').onchange=chooseStopGate;
$('stop-gate-mode').onchange=()=>{$('stop-gate-feedback').textContent='';stopGateReport();};
$('stop-gate-cancel').onclick=()=>stopGateDialog.close();
stopGateDialog.addEventListener('close',()=>{stopGateDraft=null;});
$('stop-gate-locate').onclick=()=>{const q=stopGateReport();if(q?.point){stopGateDialog.close();serviceCameraPoint(q.point);}};
$('stop-gate-save').onclick=()=>{
 if(stopGateDraft?.owner!==city||hasUnconfirmedWork()||!serviceBase||!commuteInputs)return;
 const status=$('stop-gate-feedback');const q=stopGateReport();
 if(!q?.ok||q.unchanged)return;
 if(!checkCanSave()){status.textContent=saveError||'存档不可写。';return;}
 const trial=structuredClone(city);trial.transitService=serviceOps.snapshot();
 const next=makeService(trial,serviceBase.lines,serviceBase.network,serviceBase.transfers),fresh=next.setBoardGate(q.id,q.stop,q.closed);
 if(!fresh.ok){status.textContent='站点状态已变化。请关闭后重新检查。';return;}
 trial.transitService=next.snapshot();
 if(!save(trial)){status.textContent=saveError||'无法保存站点设置。';return;}
 city=trial;serviceOps=next;serviceOwner=city;
 commuteMap=CommuteNetwork.create({...commuteInputs,operatingLines:next.lines()});commuteModel?.setBoardGate(q.id,q.stop,q.closed);
 stopGateDialog.close();refresh();renderServiceOps();
 notify(q.closed?'已设为只下不上。此方向车辆仍按时停靠。':'已恢复此方向站点上客。');
};
const interchangeUi={map:null,line:null,stations:[],direction:''};
function interchangeLabel(id){
 const p=commuteMap?.stops[id],station=city.transit.stations.find(s=>s.id===p?.node&&p.mode!=='bus');
 return station?(T.FACILITIES[station.type]?.name||serviceFormat(p.mode)+'站')+' '+station.id:'站点 '+(p?.node||id);
}
function selectInterchange(el,values,placeholder){
 const prev=el.value;
 el.replaceChildren(...(values.length?values.map(([id,name])=>new Option(name,id)):[new Option(placeholder,'')]));
 if(values.some(([id])=>id===prev))el.value=prev;
 el.disabled=!values.length;
}
function renderServiceInterchanges(fromControls=false){
 const panel=$('service-interchanges');if(!panel.open||layer!=='serviceOps')return;
 const line=$('service-ops-line').value,direction=$('service-interchange-direction'),station=$('service-interchange-station');
 const map=commuteMap,changed=interchangeUi.map!==map||interchangeUi.line!==line;
 if(!changed&&!fromControls)return;
 if(changed){
  interchangeUi.map=map;interchangeUi.line=line;
  const directions=(map?.lines||[]).filter(l=>l.physicalId===line);
  selectInterchange(direction,directions.map(l=>[l.id,interchangeLabel(l.stops[0])+' → '+interchangeLabel(l.stops.at(-1))]),'没有可查方向');
 }
 if(changed||interchangeUi.direction!==direction.value){
  interchangeUi.direction=direction.value;
  const reachable=map?.interchanges(direction.value)?.stations||[];interchangeUi.stations=reachable;
  selectInterchange(station,reachable.map(s=>[s.id,interchangeLabel(s.id)+(s.connections.length?' · '+s.connections.length+' 个方向／站台':' · 无接驳')]),'没有可到达的本地站');
 }
 const a=interchangeUi.stations.find(s=>s.id===station.value),status=$('service-interchange-status'),result=$('service-interchange-results');
 status.textContent=!a?'该线路没有可用的本地到达方向。':!a.connections.length?'此处没有步行可达、可继续乘坐的其它营运方向。':a.connections.length+' 个可换乘的方向／站台。';
 result.replaceChildren(...(a?.connections||[]).map(c=>{
  const row=document.createElement('li'),name=document.createElement('strong'),walk=document.createElement('p'),button=document.createElement('button');
  row.dataset.direction=c.line;row.dataset.point=c.board;
  name.textContent=serviceFormat(c.mode)+' '+c.physicalId+' · '+interchangeLabel(c.board)+' → '+interchangeLabel(c.towards);
  walk.textContent=c.seconds===0?'同一站点，无站间步行':'沿可通行路径步行 '+Math.round(c.metres)+' 米 · 约 '+c.seconds+' 模拟秒';
  walk.className='help';button.type='button';button.textContent=c.seconds===0?'定位共用站点':'定位两处站点';
  button.onclick=()=>{
   const from=map.stops[a.id],to=map.stops[c.board];if(!from||!to)return;
   if(c.seconds===0)serviceCameraPoint(from);
   else{
    fitBatchGeometry([{geometry:{points:[from,to]}}]);
    const surface=mode3d?$('map3d'):canvas;surface.scrollIntoView({block:'nearest',behavior:'instant'});
   }
  };
  row.append(name,walk,button);return row;
 }));
}
$('service-interchanges').addEventListener('toggle',()=>renderServiceInterchanges(true));
$('service-interchange-direction').onchange=$('service-interchange-station').onchange=()=>renderServiceInterchanges(true);
$('service-activity').addEventListener('toggle',renderServiceActivity);
$('service-activity-direction').addEventListener('change',renderServiceActivity);
$('service-ops-line').onchange=()=>{serviceLineForm();renderServiceOps();};
$('service-ops-show').onclick=()=>{showObserve('layers');setLayer('serviceOps');};
$('service-bus-repair').onclick=()=>openBusRepair($('service-ops-line').value);
$('service-ops-locate').onclick=()=>{
 const to=serviceOps?.report().lines[$('service-ops-line').value]?.issue?.from?.point;
 serviceCameraPoint(to);
};
const dispatchDialog=$('dispatch-dialog');
let dispatchPending=null;
const dispatchReasons={window:'当前不在发车时段；不能用提前发车绕过该设置。',soon:'离下一班太近，无需提前。',empty:'始发站当前无人等候；未出发和接近中的行人不计入。',reservation:'本班已有中途站留座安排；先撤销留座才可提前发车。',limit:'模拟车队已达上限，不能发车。',fleet:'当前在途车和另一方向的计划将占用全部配车，不可提前。',unsupported:'此线路没有可提前的定时班次。'};
function renderDispatchQuote(){
 const select=$('dispatch-direction'),q=serviceOps?.dispatchQuote(select.value);
 dispatchPending=q?.ok?{quote:q,owner:city}:null;
 $('dispatch-evidence').textContent=!q?.due?(dispatchReasons[q?.why]||dispatchReasons.unsupported):
  '始发站已到 '+q.waiting+' 人 · 本班 '+q.capacity+' 座 · 线路配车 '+q.fleet+' 辆／组。'+(q.ok?'可提前 '+q.advance+' 秒。'+
   ' 后续原定班次仍在模拟第 '+Math.ceil(q.following)+' 秒。':(dispatchReasons[q.why]||'此时不可提前。'));
 $('dispatch-cost').textContent=q?.ok?'调度支出 ¥'+format.format(q.expense)+'，月末只记一次；乘客实际登车才收票款。尚未发车。':'';
 $('dispatch-confirm').disabled=!dispatchPending;
}
$('dispatch-open').onclick=()=>{
 if(modalOpen()||pending||batch||!serviceOps)return;
 const physical=$('service-ops-line').value,list=serviceOps.lineActivity(physical)?.directions||[];
 const rows=list.filter(d=>serviceOps.dispatchQuote(d.id).why!=='unsupported');
 const select=$('dispatch-direction'),prev=select.value;
 select.replaceChildren(...(rows.length?rows.map(d=>new Option(d.stops[0].name+' → '+d.stops.at(-1).name,d.id)):[new Option('此线路没有定时班次','')]));
 if(rows.some(d=>d.id===prev))select.value=prev;select.disabled=!rows.length;
 renderDispatchQuote();dispatchDialog.showModal();$('dispatch-cancel').focus({preventScroll:true});
};
$('dispatch-direction').onchange=renderDispatchQuote;
$('dispatch-cancel').onclick=()=>dispatchDialog.close();
dispatchDialog.addEventListener('close',()=>{dispatchPending=null;});
$('dispatch-confirm').onclick=()=>{
 const p=dispatchPending;
 if(!p||p.owner!==city||!serviceBase||!serviceOps||pending||batch)return;
 if(!checkCanSave()){$('dispatch-evidence').textContent=saveError||'存档不可写；没有发车。';return;}
 const tr=structuredClone(city);tr.transitService=serviceOps.snapshot();
 const proof=makeService(tr,serviceBase.lines,serviceBase.network,serviceBase.transfers);
 const result=proof.dispatchEarly(p.quote.id,p.quote);
 if(!result.ok){renderDispatchQuote();return;}
 tr.transitService=proof.snapshot();
 if(!save(tr)){$('dispatch-evidence').textContent=saveError||'保存失败，未提前发车。';return;}
 city=tr;serviceOps=proof;serviceOwner=city;refresh();dispatchDialog.close();
 $('dispatch-receipt').textContent='已提前 '+result.advance+' 秒发车；始发站实际登车 '+result.boarded+' 人 · 调度 ¥'+format.format(result.expense)+' 待本月结算。';
};
const reserveDialog=$('reserve-dialog');
let reserveDirections=[],reservePending=null;
function reserveText(q){
 if(!q||q.why==='unsupported')return '本线路没有合用的定时方向或本地可上车的中途站。';
 const at='模拟第 '+Math.ceil(q.due)+' 秒发车；总计 '+q.capacity+' 座。';
 if(q.planned){
  const name=reserveDirections.find(x=>x.id===q.id)?.stops.find(x=>x.id===q.planned.stop)?.name||'已选中途站';
  return '已安排本班为「'+name+'」保留 '+q.planned.seats+' 座。'+at;
 }
 const present='目前所选站候车 '+q.atStop+' 人，上游合计 '+q.upstream+' 人。';
 const active=q.inTransit?' 上一次留座车辆正在运行，只能为下一班另作安排。':'';
 if(q.why==='seats')return at+present+'请输入 1–'+q.limit+' 个座位。'+active;
 return at+present+'在到达所选站前，本班最多开放 '+(q.capacity-q.seats)+' 个座位。'+active;
}
function renderReserveQuote(){
 const direction=$('reserve-direction'),stop=$('reserve-stop'),field=$('reserve-seats');
 const q=serviceOps?.seatQuote(direction.value,stop.value,field.valueAsNumber);
 const available=q&&q.why!=='unsupported';
 reservePending=available?{quote:q,owner:city}:null;
 field.max=available?q.limit:1;
 field.disabled=!available||!!q.planned;
 stop.disabled=!available||!!q.planned;
 $('reserve-confirm').disabled=!q?.ok;
 $('reserve-cancel').hidden=!q?.planned;
 $('reserve-evidence').textContent=reserveText(q);
}
function fillReserveStops(){
 const direction=reserveDirections.find(d=>d.id===$('reserve-direction').value),sel=$('reserve-stop'),input=$('reserve-seats');
 const stops=direction?.stops.slice(1,-1).filter(s=>!s.external&&s.board)||[];
 sel.replaceChildren(...(stops.length?stops.map(s=>new Option(s.name,s.id)):[new Option('没有可用中途站','')]));
 const q=serviceOps?.seatQuote(direction?.id,sel.value,1);
 input.value=q?.planned?.seats||Math.min(8,q?.limit||1);
 if(q?.planned)sel.value=q.planned.stop;
 renderReserveQuote();
}
$('reserve-open').onclick=()=>{
 if(modalOpen()||pending||batch||!serviceOps)return;
 const line=serviceOps.lineActivity($('service-ops-line').value),sel=$('reserve-direction'),prev=sel.value;
 reserveDirections=(line?.directions||[]).filter(d=>d.stops.slice(1,-1).some(s=>!s.external&&s.board&&serviceOps.seatQuote(d.id,s.id,1).why!=='unsupported'));
 sel.replaceChildren(...(reserveDirections.length?reserveDirections.map(d=>new Option(d.stops[0].name+' → '+d.stops.at(-1).name,d.id)):[new Option('无可用定时方向','')]));
 if(reserveDirections.some(d=>d.id===prev))sel.value=prev;
 sel.disabled=!reserveDirections.length;
 fillReserveStops();reserveDialog.showModal();$('reserve-close').focus({preventScroll:true});
};
$('reserve-direction').onchange=fillReserveStops;
$('reserve-stop').onchange=renderReserveQuote;
$('reserve-seats').oninput=renderReserveQuote;
$('reserve-close').onclick=()=>reserveDialog.close();
reserveDialog.addEventListener('close',()=>{reservePending=null;});
function applyReservation(cancel){
 const p=reservePending;
 if(!p||p.owner!==city||!serviceBase||!serviceOps||pending||batch)return;
 if(!checkCanSave()){$('reserve-evidence').textContent=saveError||'存档不可写；没有改变留座。';return;}
 const tr=structuredClone(city);tr.transitService=serviceOps.snapshot();
 const proof=makeService(tr,serviceBase.lines,serviceBase.network,serviceBase.transfers),q=p.quote;
 const success=cancel?proof.cancelReservation(q.id,q.planned):proof.reserveNext(q.id,q.stop,q.seats,q.due).ok;
 if(!success){fillReserveStops();$('reserve-evidence').textContent+=' 班次状态已改变，请重新确认。';return;}
 tr.transitService=proof.snapshot();
 if(!save(tr)){$('reserve-evidence').textContent=saveError||'保存失败，未修改留座。';return;}
 city=tr;serviceOps=proof;serviceOwner=city;refresh();reserveDialog.close();
 $('reserve-receipt').textContent=cancel?'已撤销，本班按通常座位开放。':'已为模拟第 '+Math.ceil(q.due)+' 秒的这一班保留 '+q.seats+' 座，其他班次不变。';
}
$('reserve-confirm').onclick=()=>applyReservation(false);
$('reserve-cancel').onclick=()=>applyReservation(true);
const serviceQuoteDialog=$('service-quote-dialog'),serviceFareNumber=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:1});
let serviceQuote=null;
function quoteServiceSettings(){
 if(!serviceOps||pending||batch||!checkCanSave())return null;
 const h=$('service-ops-headway'),f=$('service-ops-fare'),r=$('service-ops-transfer-rebate');if(!h.reportValidity()||!f.reportValidity()||!r.reportValidity())return null;
 const id=$('service-ops-line').value,prior=serviceOps.report();
 if(!prior.lines[id]?.valid){notify('先恢复线路连通，再试算可用运营方案。',true);return null;}
 const tr=structuredClone(city);
 tr.transitService=serviceOps.snapshot();const draft=makeService(tr,commuteMap.lines,effective||city.network);
 const result=draft.setLine(id,{vehicle:$('service-ops-vehicle').value,headway:+h.value,fare:+f.value,transferRebate:+r.value,span:$('service-ops-span').value,dwell:+$('service-ops-dwell').value});
 if(!result.ok){notify(result.reason,true);return null;}
 tr.transitService=draft.snapshot();
 return {owner:city,tr,prior,proposal:draft.report(),id};
}
function applyServiceSettings(q){
 if(!q||q.owner!==city||pending||batch||!checkCanSave()||!save(q.tr))return false;
 city=q.tr;refresh();notify('已保存线路运营设置，现有班次按原开门计划完成');return true;
}
function serviceQuoteLine(l){
 if(!l)return '未列入运营';
 return (l.valid?'营运':'暂停')+' · '+l.vehicleName+' · '+l.fleet+' 辆／组 · '+l.capacity+' 位／车 · 班距设定 '+l.designHeadway+' 秒、实际计划 '+(l.headway??'—')+' 秒 · 票价 ¥'+serviceFareNumber.format(l.currentFare)+' · 跨线换乘实付 ¥'+serviceFareNumber.format(Math.max(0,l.currentFare-l.transferRebate))+' · 配置养护 ¥'+format.format(l.monthly)+
  (l.canDwell?' · 中途额外开门 '+l.dwell+' 秒／站 · 双向周转 '+format.format(l.cycle)+' 秒':'')+
  (l.chargerFallback?' · '+busChargeReason(l.chargerFallback):l.vehicle==='electric'?' · 充电车场 '+Object.keys(l.chargedAt).join('、'):'')+
  (l.upcoming?.length?' · '+(S.SPANS[l.span]?.name||'全时段')+' · 各方向下班模拟秒 '+l.upcoming.map(q=>Number.isFinite(q.at)?format.format(q.at):'—').join('／')+(l.upcoming.some(q=>Number.isFinite(q.last))?' · 此段末班 '+l.upcoming.map(q=>Number.isFinite(q.last)?format.format(q.last):'—').join('／'):''):'');
}
function renderServiceQuote(q){
 const baseline=q.prior.lines,next=q.proposal.lines;
 const state=l=>l&&JSON.stringify([l.valid,l.fleet,l.capacity,l.vehicle,l.requested?.vehicle,l.designHeadway,l.headway,l.currentFare,l.transferRebate,l.monthly,l.span,l.dwell]);
 const ids=[...new Set([q.id,...Object.keys(baseline),...Object.keys(next)])].filter(id=>id===q.id||state(baseline[id])!==state(next[id]));
 const changed=ids.some(id=>state(baseline[id])!==state(next[id]));
 const out=$('service-quote-total'),old=q.prior.period.fleetExpense,newCost=q.proposal.period.fleetExpense;
 out.textContent='全城按配置的车队养护 ¥'+format.format(old)+' → ¥'+format.format(newCost)+'；另有 '+(ids.length-1)+' 条线路的方案一起变化。';
 $('service-quote-lines').replaceChildren(...ids.map(id=>{
  const item=document.createElement('li'),heading=document.createElement('strong'),before=document.createElement('p'),after=document.createElement('p');
  heading.textContent=id+(id===q.id?' · 当前编辑':' · 共用车队联动');before.textContent='现在：'+serviceQuoteLine(baseline[id]);after.textContent='方案：'+serviceQuoteLine(next[id]);
  item.append(heading,before,after);return item;
 }));
 $('service-quote-commit').disabled=!changed;$('service-quote-status').textContent=changed?'仅试算，未保存。':'没有配置变化。';
}
$('service-ops-apply').onclick=()=>{const q=quoteServiceSettings();if(q&&!applyServiceSettings(q))notify(saveError||'无法保存此运营方案。',true);};
$('service-quote-open').onclick=()=>{
 if(modalOpen())return;
 const q=quoteServiceSettings();if(!q)return;
 serviceQuote=q;renderServiceQuote(q);serviceQuoteDialog.showModal();$('service-quote-cancel').focus({preventScroll:true});
};
$('service-quote-cancel').onclick=()=>serviceQuoteDialog.close();
serviceQuoteDialog.addEventListener('close',()=>{serviceQuote=null;});
$('service-quote-commit').onclick=()=>{
 if(applyServiceSettings(serviceQuote))serviceQuoteDialog.close();
 else $('service-quote-status').textContent=saveError||'城市已变更，请重新试算。';
};
// Preserve live vehicle/passenger state on policy save; neither pending blueprints
// nor prior month receipts are touched until a valid draft is committed.
function busChargeReason(reason){
 return ({'no-return-range':'标准巴士代跑：去车场的合法往返未接通或超出续航。','not-enabled':'标准巴士代跑：范围内没有启用的充电车场。',full:'标准巴士代跑：可达车场的充电位已用完。'})[reason]||'';
}
const busChargeDialog=$('bus-charge-dialog');
let busChargeOwner=null;
function busChargeProof(){
 const id=$('bus-charge-site').value,enabled=$('bus-charge-mode').value==='1',before=serviceOps?.report();
 const s=before?.chargers.find(x=>x.id===id);
 const outcome=$('bus-charge-summary'),rows=$('bus-charge-proof');
 rows.replaceChildren();
 $('bus-charge-save').disabled=true;$('bus-charge-locate').disabled=!s;
 if(!busChargeOwner||!s||!serviceBase){outcome.textContent='暂无可评估的车场。';return null;}
 const trial=structuredClone(city);trial.transitService=serviceOps.snapshot();
 const proof=makeService(trial,serviceBase.lines,serviceBase.network,serviceBase.transfers),change=proof.setBusCharger(id,enabled);
 if(!change.ok){outcome.textContent=change.reason;return null;}
 const after=proof.report(),target=after.chargers.find(x=>x.id===id);
 const status=x=>x.enabled?'启用':x.installed?'已安装、暂停':'未安装';
 outcome.textContent=status(s)+' → '+status(target)+'；当前充电占用 '+s.used+' → '+target.used+'／'+S.BUS_CHARGER.bays+'。一次性 ¥'+format.format(change.cost)+
  '；全城车队与充电养护 ¥'+format.format(before.period.fleetExpense)+' → ¥'+format.format(after.period.fleetExpense)+'／月。'+
  (s.connected?'':' 车场当前没有接通道路。')+(change.cost>trial.network.cash?' 市库余额不足。':'');
 const desc=l=>l.vehicleName+' '+l.fleet+' 辆／'+l.capacity+' 位，计划班距 '+(l.headway??'—')+' 秒';
 const listed=new Map(s.eligible.map(x=>[x.id,x.metres]));
 const ids=[...new Set([...listed.keys(),...Object.keys(after.lines).filter(k=>before.lines[k]?.vehicle!==after.lines[k].vehicle||before.lines[k]?.fleet!==after.lines[k].fleet)])];
 if(!ids.length){const li=document.createElement('li');li.textContent='暂没有符合首站往返与续航条件的现行线路。';rows.append(li);}
 for(const id of ids){
  const li=document.createElement('li'),old=before.lines[id],now=after.lines[id];
  li.textContent=id+(listed.has(id)?' · 完整环线与车场往返 '+format.format(listed.get(id))+' 米':' · 共用车队联动')+'：'+desc(old)+' → '+desc(now);rows.append(li);
 }
 $('bus-charge-save').disabled=change.unchanged||change.cost>trial.network.cash;
 return {id,enabled,s,trial,proof,change};
}
$('bus-charge-open').onclick=()=>{
 if(!serviceOps||!serviceBase||modalOpen()||hasUnconfirmedWork())return;
 const sel=$('bus-charge-site'),prior=sel.value,rows=serviceOps.chargerRows();if(!rows.length)return;
 sel.replaceChildren(...rows.map(s=>new Option(s.id+' · '+Math.round(s.x)+', '+Math.round(s.y)+(s.connected?'':' · 未接路'),s.id)));
 if(rows.some(x=>x.id===prior))sel.value=prior;
 busChargeOwner=city;chooseBusCharger();busChargeDialog.showModal();sel.focus({preventScroll:true});
};
function chooseBusCharger(){
 const s=serviceOps?.chargerRows().find(x=>x.id===$('bus-charge-site').value);
 $('bus-charge-mode').value=s?.enabled?'1':'0';$('bus-charge-feedback').textContent='';busChargeProof();
}
$('bus-charge-site').onchange=chooseBusCharger;
$('bus-charge-mode').onchange=()=>{$('bus-charge-feedback').textContent='';busChargeProof();};
$('bus-charge-close').onclick=()=>busChargeDialog.close();
busChargeDialog.addEventListener('close',()=>{busChargeOwner=null;});
$('bus-charge-locate').onclick=()=>{
 const s=serviceOps?.chargerRows().find(x=>x.id===$('bus-charge-site').value);if(s){busChargeDialog.close();serviceCameraPoint(s);}
};
$('bus-charge-save').onclick=()=>{
 const feedback=$('bus-charge-feedback');
 if(busChargeOwner!==city||hasUnconfirmedWork()){feedback.textContent='城市已变更，请重新试算。';return;}
 if(!checkCanSave()){feedback.textContent=saveError||'存档不可写。';return;}
 const q=busChargeProof();if(!q||q.change.unchanged||q.change.cost>q.trial.network.cash)return;
 q.trial.network.cash-=q.change.cost;q.trial.transitService=q.proof.snapshot();
 if(!save(q.trial)){feedback.textContent=saveError||'无法保存充电设置。';return;}
 city=q.trial;busChargeDialog.close();refresh();
 notify(q.enabled?'已启用公交充电车场。纯电车型由各线路另选。':'已暂停充电；受影响线路由标准巴士代跑。');
};
const localFareDialog=$('local-fare-dialog');
let localFareOwner=null;
function fareLimitLabel(amount){return amount?'¥'+serviceFareNumber.format(amount):'不封顶';}
function localFareProof(){
 const input=$('local-fare-value'),q=serviceOps?.localFareQuote(input.valueAsNumber);
 $('local-fare-save').disabled=!localFareOwner||!input.validity.valid||!q?.ok||q.unchanged;
 $('local-fare-summary').textContent=!q?.ok?q?.reason||'未读取到当前票制。':
  fareLimitLabel(q.before)+' → '+fareLimitLabel(q.after)+'。'+
  (q.existing?'当前已接单的 '+q.existing+' 人继续按各自原先的封顶规则。':'当前没有已接单乘客。')+
  ' 不立即动用资金；只在新乘客实际登车时影响票款，养护与班次不变。';
 return input.validity.valid?q:null;
}
$('local-fare-open').onclick=()=>{
 if(!serviceOps||!serviceBase||!commuteInputs||modalOpen()||hasUnconfirmedWork())return;
 localFareOwner=city;$('local-fare-value').value=serviceOps.localFareQuote(0).before;
 $('local-fare-feedback').textContent='';localFareProof();
 localFareDialog.showModal();$('local-fare-value').focus({preventScroll:true});
};
$('local-fare-close').onclick=()=>localFareDialog.close();
localFareDialog.addEventListener('close',()=>{localFareOwner=null;});
$('local-fare-value').oninput=()=>{$('local-fare-feedback').textContent='';localFareProof();};
$('local-fare-save').onclick=()=>{
 const feedback=$('local-fare-feedback');
 if(localFareOwner!==city||hasUnconfirmedWork()||!serviceBase||!commuteInputs){feedback.textContent='城市已变更，请关闭后重新试算。';return;}
 const q=localFareProof();if(!q?.ok||q.unchanged)return;
 if(!checkCanSave()){feedback.textContent=saveError||'存档不可写。';return;}
 const trial=structuredClone(city);trial.transitService=serviceOps.snapshot();
 const next=makeService(trial,serviceBase.lines,serviceBase.network,serviceBase.transfers);
 if(!next.setLocalFareLimit(q.after).ok)return;
 trial.transitService=next.snapshot();
 if(!save(trial)){feedback.textContent=saveError||'无法保存票制。';return;}
 city=trial;serviceOps=next;serviceOwner=city;
 commuteMap=CommuteNetwork.create({...commuteInputs,operatingLines:next.lines()});
 localFareDialog.close();renderServiceOps();
 notify(q.after?'已保存本地票价封顶：'+fareLimitLabel(q.after)+'／人。仅新接单生效。':'已关闭本地票价封顶。原有行程继续按原规则。');
};
const taxiFleetDialog=$('taxi-fleet-dialog');
let taxiFleetOwner=null;
function taxiFleetProof(){
 const input=$('taxi-fleet-size'),q=serviceOps?.taxiFleetQuote($('taxi-fleet-site').value,input.valueAsNumber);
 $('taxi-fleet-confirm').disabled=!input.validity.valid||!q?.ok||q.before.count===q.after.count||!taxiFleetOwner;
 $('taxi-fleet-locate').disabled=!$('taxi-fleet-site').value;
 $('taxi-fleet-preview').textContent=!q?.ok?q?.reason||'暂无可查看的车场。':
  (q.connected?'已接通道路。':'未接通地面道路；目前不能派车，但仍有配置养护。')+
  ' 在编 '+q.before.count+' → '+q.after.count+' 辆；空闲可派 '+q.before.idle+' → '+q.after.idle+' 辆；养护 ¥'+q.before.monthly+' → ¥'+q.after.monthly+'／月。'+
  (q.after.retiring?' 有 '+q.after.retiring+' 辆忙车会完成任务，回场后退出。':' 现有行程不中断。')+
  ' 这是当前容量，不是对未来等候时间的保证。';
 return q;
}
function taxiFleetSelect(){
 const q=serviceOps?.report().taxi.depots.find(p=>p.id===$('taxi-fleet-site').value);
 $('taxi-fleet-size').value=q?.configured??'';
 $('taxi-fleet-status').textContent='';taxiFleetProof();
}
$('taxi-fleet-open').onclick=()=>{
 if(!serviceOps||pending||batch||modalOpen())return;
 const rows=serviceOps.report().taxi.depots,select=$('taxi-fleet-site'),prior=select.value;
 if(!rows.length)return;
 select.replaceChildren(...rows.map(p=>new Option(p.id+' · '+Math.round(p.x)+', '+Math.round(p.y)+(p.connected?'':' · 断开'),p.id)));
 if(rows.some(p=>p.id===prior))select.value=prior;
 taxiFleetOwner=city;taxiFleetSelect();taxiFleetDialog.showModal();select.focus({preventScroll:true});
};
$('taxi-fleet-site').onchange=taxiFleetSelect;
$('taxi-fleet-size').oninput=()=>{$('taxi-fleet-status').textContent='';taxiFleetProof();};
$('taxi-fleet-close').onclick=()=>taxiFleetDialog.close();
taxiFleetDialog.addEventListener('close',()=>{taxiFleetOwner=null;});
$('taxi-fleet-locate').onclick=()=>{
 const site=serviceOps?.report().taxi.depots.find(p=>p.id===$('taxi-fleet-site').value);
 if(site){taxiFleetDialog.close();focusView(site.x,site.y,1.25);canvas.focus({preventScroll:true});}
};
$('taxi-fleet-confirm').onclick=()=>{
 const status=$('taxi-fleet-status');
 if(taxiFleetOwner!==city||pending||batch||!checkCanSave()){status.textContent=saveError||'城市已经变化，请重新打开。';return;}
 const q=taxiFleetProof();if(!q?.ok||q.before.count===q.after.count)return;
 const trial=structuredClone(city);trial.transitService=serviceOps.snapshot();
 const next=makeService(trial,commuteMap.lines,effective||city.network,commuteMap.transfers);
 if(!next.setTaxiFleet(q.id,q.after.count).ok){status.textContent='无法配置该车场。';return;}
 trial.transitService=next.snapshot();
 if(!save(trial)){status.textContent=saveError||'配置没有写入。';return;}
 city=trial;serviceOps=next;serviceOwner=city;taxiFleetDialog.close();refresh();
 $('service-taxi-message').textContent='已保存 '+q.id+' 的 '+q.after.count+' 辆配置；当前忙车继续运营。下次月结养护 ¥'+q.after.monthly+'。';
};
$('service-taxi-probe').onclick=()=>{
 if(!serviceOps||pending||batch)return;
 const from=city.civic.lots.find(l=>String(l.id)===$('service-taxi-from').value),to=city.civic.lots.find(l=>String(l.id)===$('service-taxi-to').value);
 const r=serviceOps.requestTaxi({id:'cab-'+Math.floor(serviceOps.now()*100)+'-'+(++serviceNumbers),from,to,at:serviceOps.now()});
 $('service-taxi-message').textContent=r.ok?(r.status==='dispatched'?'已发车接乘客。':'已加入等车队列。'):(r.reason||'没有可用的出租车线路');
 renderServiceOps();
};
function taxiAt(p){return (city.transitService?.taxiDepots||[]).find(s=>Math.abs(p.x-s.x)<=S.TAXI_DEPOT.w+4&&Math.abs(p.y-s.y)<=S.TAXI_DEPOT.h+4);}
function taxiShape(p){const w=S.TAXI_DEPOT.w,d=S.TAXI_DEPOT.h;return {kind:'service',closed:true,points:[{x:p.x-w,y:p.y-d},{x:p.x+w,y:p.y-d},{x:p.x+w,y:p.y+d},{x:p.x-w,y:p.y+d}]};}
function validBookedTrip(trip,lines){
 return !!trip?.legs?.length&&trip.legs.every(x=>{
  const l=lines.get(x.line),first=l?.stops.indexOf(x.from)??-1;
  return first>=0&&l.stops.indexOf(x.to)>first&&!l.noBoard?.includes(x.from);
 });
}
function seedServiceDemand(){
 if(!serviceOps||!commuteMap)return;
 const now=serviceOps.now(),emp=L.report(city.labor);
 const homes=new Map(city.civic.lots.map(l=>[String(l.id),l])),pending=new Map();
 const chosen=city.workMobility?.month===city.month;
 if(chosen){
  const valid=new Map(serviceOps.lines().map(x=>[x.id,x]));
  let n=0;
  for(const a of emp.assignments.slice(0,140)){
   if(!['transit','pr','bikeRail'].includes(a.mode)||![a.outbound,a.returnTrip].every(t=>validBookedTrip(t,valid)))continue;
   for(const trip of [a.outbound,a.returnTrip]){
    const at=now+Math.max(0,Math.min(740,trip.start+(a.shift==='early'?100:0)));
    const party=Math.min(4,a.count);if(!party)continue;
    serviceOps.submit({id:'mode-work-'+city.month+'-'+(++n),legs:trip.legs,party,at,walk:trip.walk,lastWalk:trip.lastWalk,maxFare:Math.max(5,a.fare||0),patience:265});
   }
  }
 }
 for(const a of chosen?[]:emp.assignments||[]){const k=JSON.stringify([a.home,a.work]);pending.set(k,(pending.get(k)||0)+a.count);}
 let i=0;
 for(const [k,count] of [...pending].sort((a,b)=>b[1]-a[1]).slice(0,32)){
  const [from,to]=JSON.parse(k).map(k=>homes.get(k));
  if(!from||!to||N.dist(from,to)<85)continue;
  const plan=commuteMap.plan({from,to,allowParking:false,prefer:'transit'});
  if(!plan?.ok||!plan.legs?.length)continue;
  for(let n=Math.min(12,Math.max(1,Math.round(count*.55)));n>0;n-=4){
   const party=Math.min(n,4),at=now+(i++%12)*3;
   serviceOps.submit({id:'work-'+city.month+'-'+i,legs:plan.legs,party,at,walk:plan.walk||0,lastWalk:plan.lastWalk||0,maxFare:Math.max(7,Math.min(18,10+Math.round(count/4))),patience:240});
  }
 }
 // Only genuine outside origin/destination samples enter booked regional fares.
 const regional=transitMetrics?.regionalJourneys||[],operated=serviceOps.lines(),remaining=new Map();
 for(const j of regional){
  const model=transitMetrics.lines[j.line];if(!model)continue;
  const from=model.mode+':'+j.from,to=model.mode+':'+j.to;
  const line=operated.find(l=>l.physicalId===j.line&&l.stops.indexOf(from)>=0&&l.stops.indexOf(to)>l.stops.indexOf(from));
  if(!line)continue;
  const left=remaining.get(line.id)??34,samples=Math.min(left,Math.round(j.count*.35));remaining.set(line.id,left-samples);
  for(let n=samples;n>0;n-=4){
   const party=Math.min(n,4),at=now+(i++%16)*4;
   serviceOps.submit({id:'region-'+city.month+'-'+i,legs:[{line:line.id,from,to}],party,at,patience:275});
  }
 }
}
function bookServicePeriod(){
 if(!serviceOps)return 0;
 const prices={rail:6,metro:4.5,tram:4,ferry:5},covered=Object.values(serviceOps.report().lines).filter(l=>l.mode!=='bus'||l.valid).map(l=>l.id);
 const phantom=covered.reduce((n,id)=>{const v=transitMetrics.lines[id];return n+(v&&prices[v.mode]?Math.round(v.passengers*prices[v.mode]):0);},0);
 const p=serviceOps.settle(),discount=Math.round(p.fleetExpense*(1-(techCosts().transitCost??1))),scale=(map.port+map.air)/2,oldBus=(city.finance.frequency==='frequent'?410:220)*city.network.buses.filter(b=>!b.broken&&covered.includes(b.id)).length,replaced=Math.round(phantom*scale)-oldBus;
 lastServiceMonth={...p,replaced,oldBus,discount,projectedFare:Math.round(phantom*scale),adjustment:Math.round(p.net-replaced)+discount,month:city.month};city.serviceLedger=lastServiceMonth;
 renderServicePressure();
 return lastServiceMonth.adjustment;
}
function careOpts(tr=city){return {network:tr===city?(effective||tr.network):tr.network,activeTravel:tr.activeTravel,water:N.water,land:onLand};}
function careBuildOpts(tr){return {...careOpts(tr),network:tr.network,occupied:[...tr.social.sites.map(s=>({...s,...R.TYPES[s.type]})),...tr.civic.lots,...tr.civic.services,
 ...tr.education.sites.map(s=>({...s,width:Q.TYPES[s.type].width,depth:Q.TYPES[s.type].depth})),
 ...tr.justice.sites.map(s=>({...s,width:J.TYPES[s.type].width,depth:J.TYPES[s.type].depth})),
 ...tr.parking.lots.map(s=>({...s,width:P.LOTS[s.type].w,depth:P.LOTS[s.type].h})),...tr.transit.stations]};}
function careShape(p,type){const q=K.TYPES[type],w=q.width/2,d=q.depth/2;
 return {kind:'service',closed:true,points:[{x:p.x-w,y:p.y-d},{x:p.x+w,y:p.y-d},{x:p.x+w,y:p.y+d},{x:p.x-w,y:p.y+d}]};}
function careAt(p){return city.care.sites.find(s=>{const q=K.TYPES[s.type];return q&&insideSite(p,s,q.width,q.depth,3);});}
function renderCare(){
 const v=careSnapshot=K.report(city.care,city,careOpts()),sites=v.sites||[],queue=v.referrals||[],patients=v.patients||[];
 $('care-status').textContent=queue.length+' 人等待转诊 · '+patients.length+' 人住院 · 运营 ¥'+format.format(v.maintenance||0)+'／月';
 $('care-results').textContent=v.month?'第 '+v.month+' 月 · 入院 '+(v.last?.admitted||0)+' 人 · 出院 '+(v.last?.discharged||0)+' 人 · 社区走访 '+(v.last?.outreach||0)+' 户':'推进月份后查看服务记录。';
 const s=$('care-sites');s.replaceChildren();
 for(const q of sites){
  const d=K.TYPES[q.type],row=document.createElement('div');row.className='school-entry';
  const title=document.createElement('span');title.textContent=(q.legacy?'原有':'')+d.name+' · '+(q.stockMax>0?(q.deployed||0)+'/'+(q.lastCapacity||q.capacity||0)+' 装备用量':(q.used||0)+'/'+(q.capacity||0))+(q.stockMax>0?' · 装备 '+q.stock+'/'+q.stockMax:'')+(q.connected?'':' · 未接通');
  const b=document.createElement('button');b.textContent='定位';b.onclick=()=>{focusView(q.x,q.y,1.3);selected={care:q.id};renderDetails();};row.append(title,b);
  if(!q.legacy){
   const f=document.createElement('input');f.type='number';f.required=true;f.min=0;f.max=100;f.step=1;f.value=q.funding;f.setAttribute('aria-label',d.name+' '+q.id+' 运营经费');
   const a=document.createElement('button');a.textContent='设置经费';a.disabled=!!(batch||pending);a.onclick=()=>{
    if(batch||pending||!f.reportValidity())return;const tr=structuredClone(city);if(!K.setFunding(tr.care,q.id,+f.value))return;
    if(!save(tr)){notify(saveError,true);return;}city=tr;refresh();notify('已更新经费；补给和出诊将受影响');
   };row.append(f,a);
  }
  s.append(row);
 }
 if(!s.children.length)s.textContent='可在「建设 → 消防与医疗」规划设施。';
 const list=$('care-queue');list.replaceChildren();
 for(const q of queue.slice(0,18)){
  const row=document.createElement('div'),t=document.createElement('span');row.className='civic-event';
  t.textContent=q.id+' · '+(K.REASONS?.[q.reason]||q.reason||'待分配病床');
  const b=document.createElement('button');b.textContent='定位';b.disabled=!Number.isFinite(q.x)||!Number.isFinite(q.y);
  b.onclick=()=>{focusView(q.x,q.y,1.3);};row.append(t,b);list.append(row);
 }
 if(!list.children.length)list.textContent='当前没有待转诊记录。';
 const logs=$('care-log');logs.replaceChildren();
 for(const row of (v.log||[]).slice(-10).reverse()){
  const li=document.createElement('li');li.textContent='第 '+row.month+' 月 · '+(K.ACTION_LABELS?.[row.action]||{referred:'转诊登记',response:'动用救援装备',restock:'补充装备',outreach:'社区走访',expired:'转诊归档',skipped:'未重复登记',referral:'转诊登记',admitted:'入院',discharged:'出院',unserved:'未接诊',served:'已走访',ready:'已补给'}[row.action]||row.action)+(row.reason?' · '+(K.REASONS?.[row.reason]||row.reason):'');logs.append(li);
 }
 if(!logs.children.length)logs.textContent='暂无服务记录。';
}
$('care-show').onclick=()=>{showObserve('layers');setLayer('care');};
const outreachDesc=r=>r.enrolled+'／'+r.eligible+' 户 · 使用 '+r.spent+'／'+r.slots+' 个名额 · 可达户平均生病风险分 '+(r.protectedRisk*100).toFixed(1)+'／100';
let outreachQuote=null;
function outreachOpts(){return {...careOpts(),metrics:R.riskMetrics(city.social,metrics,city)};}
function outreachPosition(point){
 $('outreach-dialog').close();setLayer('care');focusView(point.x,point.y,1.35);selected={lot:point.lotId};revealSelection();
}
function outreachList(target,items){
 target.replaceChildren();
 for(const v of items.slice(0,10)){
  const entry=document.createElement('div'),label=document.createElement('span'),btn=document.createElement('button');
  entry.className='school-entry';label.textContent=(v.action==='added'?'新覆盖：':v.action==='removed'?'不再覆盖：':'已走访：')+v.lotId+' · '+v.distance+' 米';
  btn.type='button';btn.textContent='定位';btn.setAttribute('aria-label','定位 '+v.lotId);btn.onclick=()=>outreachPosition(v);
  entry.append(label,btn);target.append(entry);
 }
 if(items.length>10){
  const more=document.createElement('p');more.className='help';more.textContent='另有 '+(items.length-10)+' 户未列出。';target.append(more);
 }
}
function resetOutreachQuote(){
 outreachQuote=null;$('outreach-apply').disabled=true;$('outreach-note').textContent='';$('outreach-quote').replaceChildren();
}
function drawOutreach(){
 const r=K.report(city.care);
 resetOutreachQuote();
 $('outreach-mode').value=r.outreachMode;
 $('outreach-status').textContent='当前策略：'+K.OUTREACH[r.outreachMode].name+'。';
 const list=$('outreach-history');list.replaceChildren();
 for(const row of (r.outreachHistory||[]).slice().reverse()){
  const item=document.createElement('li');
  item.textContent='第 '+row.month+' 月 · '+K.OUTREACH[row.mode].name+' · '+outreachDesc(row);
  list.append(item);
 }
 if(!list.children.length)list.textContent='暂无结算；旧存档不会补写走访策略记录。';
 outreachList($('outreach-visits'),r.assignments);
}
$('outreach-open').onclick=()=>{drawOutreach();$('outreach-dialog').showModal();};
$('outreach-close').onclick=()=>$('outreach-dialog').close();
$('outreach-mode').onchange=resetOutreachQuote;
$('outreach-preview').onclick=()=>{
 const mode=$('outreach-mode').value;
 resetOutreachQuote();
 const r=K.compareOutreach(city.care,city,mode,outreachOpts());if(!r)return;
 outreachQuote={mode,started:city.month};
 $('outreach-note').textContent='用现有路网、经费和条件静态对比。风险分不是人数或事件概率；本轮走访只影响下一期事件模拟。';
 const p=document.createElement('p');p.textContent='当前：'+outreachDesc(r.before);
 const q=document.createElement('p');q.textContent='所选：'+outreachDesc(r.after);
 const list=document.createElement('div');outreachList(list,r.changed);
 if(!r.changed.length){const message=document.createElement('p');message.textContent='预计覆盖名单相同。';list.append(message);}
 $('outreach-quote').append(p,q,list);
 if(!r.after.slots)$('outreach-note').textContent+=' 当前没有可步行接通且有预算的社区中心。';
 else if(mode==='intensive'&&r.after.eligible>0&&r.after.enrolled===0)$('outreach-note').textContent+=' 每个中心都不足两个名额，强化走访将无人获得预约。';
 $('outreach-apply').disabled=!!(batch||pending)||!r.after.slots||city.care.outreachMode===mode;
};
$('outreach-apply').onclick=()=>{
 const p=outreachQuote;
 if(batch||pending||!p||p.mode!==$('outreach-mode').value)return;
 if(p.started!==city.month){resetOutreachQuote();$('outreach-note').textContent='城市已推进月份，请重新比较。';return;}
 const next=structuredClone(city);if(!K.setOutreachMode(next.care,p.mode))return;
 if(!save(next)){$('outreach-note').textContent=saveError;return;}
 city=next;refresh();drawOutreach();$('outreach-note').textContent='已保存。既往走访名单不变；推进一月后才按新策略分配名额。';
};
function eventLot(e){
 const l=city.civic.lots.find(l=>l.id===(e.lotId??e.lot));
 return l??(Number.isFinite(e.x)&&Number.isFinite(e.y)?e:null);
}
const civicPlanService=$('civic-plan-service'),civicPlanRule=$('civic-plan-rule');
var civicPlanInput=null; // incident overlay may render during initial settings restore
function paintCivicPlanStatus(){
 if(civicPlanInput&&(civicPlanInput.city!==city||civicPlanInput.month!==city.month||civicPlanInput.network!==(effective||city.network)))clearCivicPlanPreview();
 const r=I.report(city.civicEvents),service=$('civic-plan-service').value;
 const next=r.rules[service],previous=r.lastRules?.[service];
 $('civic-plan-history').textContent=(previous?'第 '+r.month+' 月实际采用：'+I.RULES[previous]+'；':'无已记录的上月派遣规则；')+'下月已设：'+I.RULES[next]+'。';
 $('civic-plan-save').disabled=!!(batch||pending)||$('civic-plan-rule').value===next;
}
function clearCivicPlanPreview(){
 civicPlanInput=null;
 $('civic-plan-comparison').textContent='';$('civic-plan-cases').replaceChildren();
}
function resetCivicPlan(){
 civicPlanRule.value=I.report(city.civicEvents).rules[civicPlanService.value];
 clearCivicPlanPreview();paintCivicPlanStatus();
}
civicPlanService.onchange=resetCivicPlan;
civicPlanRule.onchange=()=>{clearCivicPlanPreview();paintCivicPlanStatus();};
$('civic-planning').addEventListener('toggle',()=>{if($('civic-planning').open)resetCivicPlan();});
$('civic-plan-preview').onclick=()=>{
 clearCivicPlanPreview();
 const comparison=I.compareRules(city.civicEvents,justiceEventCity(),civicPlanService.value,civicPlanRule.value,{network:effective||city.network,water:N.water});
 if(!comparison)return;
 civicPlanInput={city,month:city.month,network:effective||city.network};
 const summary=v=>'办结 '+v.resolved+'、超期 '+v.expired+'、响应中 '+v.responding+'、应急支出 ¥'+format.format(v.cost);
 $('civic-plan-comparison').textContent='第 '+comparison.month+' 月固定条件试算：'+I.RULES[comparison.current]+'（'+summary(comparison.original)+'） → '+I.RULES[comparison.rule]+'（'+summary(comparison.proposed)+'）。'+(comparison.changed.length?' '+comparison.changed.length+' 起案件的处理结果或派遣发生变化。':' 当前没有案件因所选方案改变。');
 const legacy={resolved:'办结',expired:'超期',responding:'响应中',escalated:'升级',waiting:'等待',cancelled:'撤销'};
 for(const q of comparison.changed){
  const row=document.createElement('div');row.className='civic-event';
  const describe=(action,provider,reason)=>(legacy[action]||'未处理')+(provider?' / 设施 '+provider:'')+(reason&&reason!=='resolved'?' / '+(I.REASONS[reason]||reason):'');
  const t=document.createElement('span');t.textContent=q.id+' · '+I.TYPES[q.type].name+' · '+describe(q.before,q.beforeProvider,q.beforeReason)+' → '+describe(q.after,q.afterProvider,q.afterReason);
  const b=document.createElement('button');b.type='button';b.textContent='定位';b.setAttribute('aria-label','定位 '+q.id);
  b.onclick=()=>{focusView(q.x,q.y,1.15);setLayer('incidents');};
  row.append(t,b);$('civic-plan-cases').append(row);
 }
};
$('civic-plan-save').onclick=()=>{
 if(batch||pending||$('civic-plan-save').disabled)return;
 const next=structuredClone(city);
 if(!I.setRule(next.civicEvents,civicPlanService.value,civicPlanRule.value))return;
 if(!save(next)){notify(saveError,true);return;}
 city=next;clearCivicPlanPreview();refresh();paintCivicPlanStatus();notify('已设置下月应急派遣规则');
};
function renderCivicEvents(){
 const report=I.report(city.civicEvents),items=report.active??city.civicEvents.active;
 civicEventLoss=report.cost||0;
 $('civic-count').textContent=items.length+' 起待处理'+(civicEventLoss?' · 本月应急支出 ¥'+format.format(civicEventLoss):'');
 const filter=$('civic-kind').value;
 const body=$('civic-event-list');body.replaceChildren();
 for(const e of items.filter(x=>filter==='all'||x.type===filter).slice(0,18)){
  const type=I.TYPES[e.type],row=document.createElement('div');row.className='civic-event';
  const info=document.createElement('span');info.textContent=(type?.name||e.type)+' · '+e.id+(e.priority?' · 优先':'')+(e.reason?' · '+(I.REASONS[e.reason]||e.reason):'');
  const where=document.createElement('button');where.textContent='定位';where.disabled=!eventLot(e);where.onclick=()=>{
   const q=eventLot(e);if(!q)return;focusView(q.x,q.y,1.15);setLayer('incidents');
  };
  const priority=document.createElement('button');priority.textContent=e.priority?'取消优先':'设优先';priority.disabled=!!(batch||pending);priority.onclick=()=>{
   if(batch||pending)return;
   const next=structuredClone(city);I.prioritize(next.civicEvents,e.id,!e.priority);
   if(!save(next)){notify(saveError,true);return;}
   city=next;refresh();notify('已调整下一轮派遣优先级');
  };
  row.append(info,where,priority);body.append(row);
 }
 if(!body.children.length)body.textContent='当前筛选没有待处理事件。';
 const log=$('civic-event-log');log.replaceChildren();
 for(const e of (report.log??city.civicEvents.log).filter(x=>filter==='all'||x.type===filter).slice(-8).reverse()){
  const li=document.createElement('li'),verbs={reported:'已报告',responding:'已派遣',waiting:'等待',escalated:'已升级',resolved:'已处理',expired:'未赶上',cancelled:'撤销'},desc=(verbs[e.action]||'已记录')+' · '+(I.REASONS[e.reason]||e.reason||'')+(e.cost?' · 支出 ¥'+format.format(e.cost):'')+(e.deaths?' · 死亡 '+e.deaths:'')+(e.displaced?' · 搬离 '+e.displaced:'');
  li.textContent='第 '+(e.month??city.month)+' 月 · '+(I.TYPES[e.type]?.name||e.type)+' · '+desc;log.append(li);
 }
 if(!log.children.length)log.textContent='暂无处理记录。';
 if(layer==='incidents'&&metrics.graph)eventRisk=I.forecast(city.civicEvents,justiceEventCity(),{network:effective||city.network,metrics:R.riskMetrics(city.social,K.riskMetrics(city.care,metrics,city),city),water:N.water});
 const u=report.facilities||[],damage=report.impact||{};
 $('civic-impact').textContent='本月处理 '+(report.resolved||0)+' · 未赶上 '+(report.expired||0)+' · 建筑受损 '+(damage.damage||0)+' · 搬离 '+(damage.displaced||0)+' · 死亡 '+(damage.deaths||0);
 $('civic-capacity').textContent=u.length?'应急服务用量 '+u.reduce((v,x)=>v+x.used,0)+' / '+u.reduce((v,x)=>v+x.capacity,0)+' · 已连通 '+u.filter(x=>x.connected).length+' 处':'推进月份后可查服务容量。';
 paintCivicPlanStatus();
 $('civic-drill').hidden=!sandbox;$('civic-practice').disabled=!sandbox||!!(batch||pending);
}
$('civic-show').onclick=()=>setLayer('incidents');$('civic-kind').onchange=()=>{renderCivicEvents();lastSignature='';};
$('civic-practice').onclick=()=>{
 if(!sandbox||pending||batch)return;
 const type=$('civic-drill-kind').value;
 const lot=city.civic.lots.find(l=>l.level>0&&(type!=='illness'&&type!=='death'||l.type==='residential'&&l.occupants>0));
 if(!lot)return notify('先让城市出现正在使用的地块，再做演练',true);
 const next=structuredClone(city);
 const evt=I.enqueue(next.civicEvents,{type,lot,month:city.month,severity:Number($('civic-drill-severity').value)||2});
 if(!evt)return notify('该地块已有同类事件或已达上限',true);
 if(!save(next)){notify(saveError,true);return;}
 city=next;refresh();setLayer('incidents');notify('练习事件已加入；推进一月查看实际响应');
};
function schoolGeometry(p,type){const q=Q.TYPES[type],w=q.width/2,d=q.depth/2;
 return {kind:'service',closed:true,points:[{x:p.x-w,y:p.y-d},{x:p.x+w,y:p.y-d},{x:p.x+w,y:p.y+d},{x:p.x-w,y:p.y+d}]};}
function schoolOpts(tr=city){return {land:onLand,water:N.water,network:tr.network,activeTravel:tr.activeTravel,
 occupied:[...tr.social.sites.map(s=>({...s,...R.TYPES[s.type]})),...tr.care.sites.map(s=>({...s,width:K.TYPES[s.type].width,depth:K.TYPES[s.type].depth})),...tr.justice.sites.map(s=>({...s,width:J.TYPES[s.type].width,depth:J.TYPES[s.type].depth})),...tr.civic.lots,...tr.civic.services.map(s=>({...s,width:21,depth:17})),
  ...tr.transit.stations.map(s=>{const d=T.FACILITIES[s.type];return {...s,width:d?.width||24,depth:d?.depth||21};}),
  ...tr.parking.lots.map(s=>({...s,width:P.LOTS[s.type].w,depth:P.LOTS[s.type].h}))]};}
function schoolAt(p){return city.education.sites.find(s=>{const q=Q.TYPES[s.type];return insideSite(p,s,q.width,q.depth,3);});}
function renderEducation(){
 const r=Q.report(city.education),v=r.students;
 $('education-status').textContent=(r.month?'第 '+r.month+' 月 · ':'尚未推进月份 · ')+v.enrolled+' 人在读 / '+v.demand+' 人有需求 · '+v.waiting+' 人候补';
 $('education-types').innerHTML=lines(Object.entries(Q.TYPES).map(([id,q])=>{
  const f=r.byType[id],why=Object.entries(f.waitingReasons).filter(([,n])=>n).map(([k,n])=>(Q.WAIT_REASONS[k]||k)+' '+n);
  return [q.name,f.enrolled+' / '+f.capacity+' 位 · 毕业 '+f.graduates+(why.length?' · '+why.join('、'):'')];
 }));
 $('education-monthly').textContent='新校月费 ¥'+format.format(Q.maintenance(city.education))+' · 旧小学仍计入原市政费用，不重复收费。';
 renderAdmissions(r);
 const list=$('education-sites');list.replaceChildren();
 for(const s of city.education.sites){
  const q=Q.TYPES[s.type],last=r.sites.find(x=>x.id===s.id),row=document.createElement('div');row.className='school-entry';
  const name=document.createElement('span');name.textContent=q.name+' · '+s.id+(last?' · '+last.enrolled+'/'+last.capacity+' 位':' · 尚未结算');
  const locate=document.createElement('button');locate.textContent='定位';locate.onclick=()=>{focusView(s.x,s.y,1.35);selected={school:s.id};renderDetails();};
  const budget=document.createElement('input');budget.type='number';budget.required=true;budget.min=0;budget.max=100;budget.step=5;budget.value=s.funding;budget.setAttribute('aria-label',q.name+' '+s.id+' 运营经费百分比');
  const apply=document.createElement('button');apply.textContent='设置经费';apply.disabled=!!(pending||batch);
  apply.onclick=()=>{if(pending||batch||!budget.reportValidity())return;const tr=structuredClone(city);Q.setFunding(tr.education,s.id,+budget.value);
   if(!save(tr)){notify(saveError,true);return;}city=tr;refresh();notify('运营经费已更新，下月重新分配学位');};
  row.append(name,locate,budget,apply);list.append(row);
 }
 if(!list.children.length)list.textContent='可在「建设 → 学校」新增学校。';
}
function renderAdmissions(report=Q.report(city.education),reset=false){
 const stage=admissionStage.value,mode=Q.admissionFor(city.education,stage),result=report.admissions?.[stage];
 if(reset||admissionMode.dataset.stage!==stage||admissionMode.dataset.policy!==mode){
  admissionMode.value=mode;admissionMode.dataset.stage=stage;admissionMode.dataset.policy=mode;
 }
 $('admission-help').textContent=(Q.ADMISSION[admissionMode.value]?.detail||'')+' 可达且能保留学位的续读生先预留，规则不新增学位，也不会让孩子穿过断开的通学路。';
 $('admission-apply').disabled=!!(pending||batch||saveConflict)||admissionMode.value===mode;
 $('admission-outcome').textContent=(result?'第 '+report.month+' 月按「'+Q.ADMISSION[result.mode].name+'」结算：续读 '+result.returning+' 人，新分配（含转校） '+result.assigned+' 人。':'当前存档尚无按规则记录的入学结算。')+' 下次结算规则：'+Q.ADMISSION[mode].name+'。';
 const previous=admissionBottleneck.value,live=new Set(city.civic.lots.filter(l=>l.type==='residential').map(l=>String(l.id)));
 const candidates=(result?.bottlenecks||[]).filter(v=>live.has(v.lotId));
 admissionBottleneck.replaceChildren(...candidates.map(v=>new Option(v.lotId+' · '+v.count+' 人仅因学位满而候补',v.lotId)));
 if(candidates.some(v=>v.lotId===previous))admissionBottleneck.value=previous;
 if(!candidates.length)admissionBottleneck.add(new Option('没有已记录且仍存在的住宅',''));
 admissionBottleneck.disabled=!candidates.length;$('admission-locate').disabled=!candidates.length;
}
admissionStage.onchange=()=>renderAdmissions(Q.report(city.education),true);
admissionMode.onchange=()=>renderAdmissions();
$('admission-apply').onclick=()=>{
 if(pending||batch||saveConflict)return;
 const next=structuredClone(city);
 if(!Q.setAdmission(next.education,admissionStage.value,admissionMode.value))return;
 if(!save(next)){notify(saveError,true);return;}
 city=next;refresh();renderAdmissions(Q.report(city.education),true);
 notify('入学规则已保存；推进一月才会按新规则分配。');
};
$('admission-locate').onclick=()=>{
 const lot=city.civic.lots.find(l=>String(l.id)===admissionBottleneck.value&&l.type==='residential');
 if(!lot)return;
 focusView(lot.x,lot.y,1.15);setLayer('schoolAccess');selected={lot:lot.id};revealSelection();
};
$('education-show').onclick=()=>{showObserve('layers');setLayer('schoolAccess');};
let districtEvidence=null;
function districtEvidenceOf(old,parts){
 const money=q=>q?.total?.net||0,of=(r,test)=>Object.values(r?.districts||{}).filter(test).reduce((n,q)=>n+(q.net||0),0);
 const [ind,park,academy]=parts;
 const descriptors=[
  ['industry',old,ind,q=>Object.hasOwn(X.TYPES,q.type),q=>Object.hasOwn(X.TYPES,q.type)],
  ['parks',ind,park,q=>park.districts?.[q.id]?.plannedPark===true,q=>q.plannedPark===true],
  ['campus',park,academy,q=>academy.districts?.[q.id]?.plannedCampus===true,q=>q.plannedCampus===true]
 ];
 return {baseline:money(old),merged:money(academy),layers:descriptors.map(([key,a,b,was,now])=>({key,replaced:of(a,was),net:of(b,now)}))};
}
function citySystemMonth(opening,settled,credit,paid){
 const l=L.report(city.labor),e=Q.report(city.education),p=CL.report(city.campus),t=transitMetrics?.total||{},sv={};
 for(const k of ['fire','police','clinic','park','waste','water','power']){
  const a=metrics.services?.[k],u=utilityMetrics?.types?.[k];
  if(u?.managed){sv[k]={reach:(u.reliableLots||0)/Math.max(1,metrics.totals.developedLots),sites:1,served:u.reliableLots||0,need:metrics.totals.developedLots,isActive:(u.reliableLots||0)>0};continue;}
  if(!a)continue;
  sv[k]={reach:a.coverage,funded:a.monthly,spent:a.monthly,sites:a.count,isActive:a.capacity>0};
 }
 const d=e.students,wasteRound=PW.report(city.publicWorks).waste;
 sv.utilities={funded:forecast.infra,spent:forecast.infra,isActive:forecast.infra>0};
 sv.school={sites:e.sites?.length,reach:d?.demand?d.enrolled/d.demand:null,funded:e.maintenance,spent:e.maintenance,need:d?.demand,served:d?.enrolled,isActive:!!e.sites?.some(x=>x.connected)};
 if(p.totals.campuses)sv.campus={reach:null,funded:p.totals.expense,spent:p.totals.expense,served:p.totals.enrolled,isActive:p.totals.staff>0};
 return SL.advance(city.systemLedger,city,{contextId:scenarioControl||systemContext,labor:l,market:W.report(city.market),cargo:H.report(city.cargo),balance:settled,credit,
  treasury:{opening,closing:city.network.cash,contractGrants:paid.reduce((a,b)=>a+(b.reward||0),0),otherDelta:0},
  transit:{passengers:t.passengers,validLines:t.validLines,inbound:t.inbound,outbound:t.outbound,reachedJobs:(city.workMobility.assigned.transit||0)+(city.workMobility.assigned.pr||0),buses:(effective||city.network).buses.filter(b=>!b.broken).length},
  traffic:{unserved:trafficStats.unserved,drivers:trafficStats.drivers,walkers:trafficStats.walkers,cross:trafficStats.cross},
  services:{...sv,waste:{...sv.waste,funded:forecast.works?.wasteSpend,spent:(forecast.works?.wasteSpend||0)+wasteRound.recycling.processing,need:wasteRound.generated,served:wasteRound.collected,reach:wasteRound.coverage}},booking:city.serviceLedger,districts:districtEvidence});
}
function tick(observeSettlement=null){
 if(pending||batch||saveConflict)return [];comparison=null;const opening=city.network.cash;CH.clear(constructionHistory,'已推进月份');strokeHistory=[];city.month++;applyIncident();
 const wasteCycle=PW.advance(city.publicWorks,city,publicWorksOptions());applyIncident();
 D.tick(city.districts,city.civic,{...districtOpts(),excludeStockTypes:Object.keys(X.TYPES)});
 const applied={month:city.month,byLot:Object.create(null)};
 C.tick(city.civic,activeRoads,{...civicOptions(),residentialAdjustment(lot,before,base,opts){
  return WB.migrationAdjustment(city.wellbeing,lot,before,base,{...opts,month:city.month});
 },onResidentialAdjustment(id,extra,before,base,actual){applied.byLot[id]={extra,before,base,actual};}});
 city.wellbeingApplied=applied;
 const events=I.advance(city.civicEvents,justiceEventCity(),{network:effective||city.network,metrics:R.riskMetrics(city.social,K.riskMetrics(city.care,metrics,city),city),water:N.water});
 civicEventLoss=Math.max(0,Number(events?.cost)||0);
 K.advance(city.care,city,{incidents:city.civicEvents,...outreachOpts()});
 const justiceMonth=J.advance(city.justice,city,{incidents:city.civicEvents,network:effective||city.network,water:N.water});
 justiceCaseCost=justiceMonth.last?.communityCost||0;
 const academic=city.campus.campuses.length?CL.prepare(city.campus,city,campusOptions()):null;
 Q.advance(city.education,city,{...campusOptions(),campus:academic});
 refresh(true,academic);
 city.regionalPassengerRecord=RegionalPassengers.record(transitMetrics,city.month);
 const serviceAdjustment=bookServicePeriod();seedServiceDemand();
 const settled=B.advance(city.balance,city,{...forecast.inputs,baseNet:forecast.baseNet+serviceAdjustment+(wasteCycle.noOp?0:wasteCycle.waste.recycling.net)-(city.housingAid.last?.month===city.month?city.housingAid.last.spend:0)-(city.market.last?.lease?.month===city.month?city.market.last.lease.cost:0)-(city.soil.history.at(-1)?.month===city.month?city.soil.history.at(-1).cost:0)-(city.careers.transitionHistory.at(-1)?.month===city.month?city.careers.transitionHistory.at(-1).cost:0),incidentCost:civicEventLoss+justiceCaseCost});
 const credit=V.advance(city.credit,city,{month:city.month,cash:city.network.cash,operatingNet:settled.net});
 const net=settled.net+(credit.cashDelta||0);city.network.cash+=net;city.finance.debt=V.report(city.credit).debt;
 const paid=Contracts.settle(city,contractInputs());citySystemMonth(opening,settled,credit,paid);city.history=(city.history||[]).concat({month:city.month,pop:metrics.totals?.population||0,net,bus:(trafficStats.busRiders||0)+(transitMetrics?.total?.passengers||0)}).slice(-18);
 if(observeSettlement)observeSettlement({tax:metrics.totals.income,busBase:forecast.bus,serviceAdjustment});
 if(city.roadWorkWindow?.until===city.month)city.roadWorkWindow=null;
 refresh();save();renderEditActions();return paid;
}
$('step').onclick=()=>{if(!checkCanSave())return;const paid=tick();notify(paid.length?paid.map(x=>x.title+' · 拨款 ¥'+format.format(x.reward)).join('；'):'月报已更新')};$('auto').onclick=()=>{if(!checkCanSave())return;playing=!playing;$('auto').setAttribute('aria-pressed',String(playing));$('auto').textContent=playing?'Ⅱ':'▶';$('auto').setAttribute('aria-label',playing?'暂停自动推进':'自动推进月份');};
function roadPoint(p,z){const snapping=opts.snap&&!snapHeld;const u={...p,y:p.y+(mode3d?0:.76*z),z};const gate=snapping&&z===0&&M.gates(mapId).find(q=>N.dist(u,q)<13/camera.zoom);if(gate)return {x:gate.x,y:gate.y,z:0,gate:true};return snapping?(N.snap(city.network,u,Math.max(5,13/camera.zoom),true)||u):u;}
function roadEndPoint(p){
 const end=roadPoint(p,opts.endZ),start=draft[0],steps={ortho:90,diag:45},step=steps[opts.roadBearing];
 // Alignment guides are secondary to a real junction: prioritize connection
 // if the player points at a gate or a same-height road node/segment.
 if(!start||!step||opts.shape!=='line'||snapHeld||end.node||end.edge||end.gate)return end;
 const length=N.dist(start,end),unit=step*Math.PI/180;
 const angle=Math.round(Math.atan2(end.y-start.y,end.x-start.x)/unit)*unit;
 return {...end,x:start.x+length*Math.cos(angle),y:start.y+length*Math.sin(angle),alignment:step};
}
function roadAnchor(p){return p.gate?'城市外部联络口':p.node?'现有路口':p.edge?'沿现有道路接入':'自由端点';}
function roadAngles(a,b,step){
 const text=bearing(a,b)+'向'+(step?' · '+step+'° 对齐':'');
 return opts.oneway||N.profiles[opts.profile]?.oneway?'单行朝'+text:'走向 '+text;
}

function activeProject(p){return mode3d?renderer3d.project(p):view.worldToScreen(p,camera);}
function atPoint(event){const p=screenPoint(event.clientX,event.clientY);return mode3d?renderer3d.raycast(p):view.screenToWorld(p,camera);}
function scenePreference(){
 try{localStorage.setItem('city.blueprint.scene.1',JSON.stringify({enabled:mode3d,map:mapId,camera:renderer3d?.camera||scenePrefs.camera}));}catch{}
}
const bands=RoadBands;
let roadBand='all',bandRoadCache=null,bandWorldCache=null,bandPick=null;
const lensActive=()=>roadBand!=='all';
function bandRoads(world,band=roadBand){
 if(!bandRoadCache||bandRoadCache.edges!==world.edges||bandRoadCache.band!==band)
  bandRoadCache={edges:world.edges,band,value:bands.result(world.edges,band)};
 return bandRoadCache.value;
}
function bandScene(world){
 if(!lensActive())return world;
 if(!bandWorldCache||bandWorldCache.world!==world||bandWorldCache.band!==roadBand){
  const cut=bandRoads(world);
  bandWorldCache={world,band:roadBand,cut,view:{...world,edges:cut.edges,buses:[],roadCut:roadBand}};
 }
 return bandWorldCache.view;
}
function paintBandStatus(){
 const out=$('road-band-status'),reset=$('road-band-reset'),label=$('road-band');
 label.value=roadBand;reset.hidden=!lensActive();out.hidden=!lensActive();
 if(!lensActive())return;
 const {count,length}=bandRoads(batch?.world.network||city.network);
 const state=roadBand==='tunnel'&&mode3d?' · 真实地下路面；网格是地表参考。':'。';
 const text=bands.levels[roadBand]+'：'+count+' 段道路可见，约 '+format.format(length)+' m'+state+' 当前只可查阅。切回全部继续施工。';
 if(out.textContent!==text)out.textContent=text;
}
function changeBand(value){
 roadBand=bands.normalize(value);bandPick=null;selected={};hover=null;lastSignature='';
 paintBandStatus();updatePreview();renderDetails();
}
function requireFullRoadView(){
 if(!lensActive())return true;
 notify('道路剖视仅供查阅。切回「全部道路」再继续施工；现有草稿未改动。',true);
 return false;
}
function pickBandRoad(screen){
 if(!lensActive())return false;
 // The screen location is independent of a terrain hit. A visible tunnel
 // can be picked even where a 3D ray does not touch the retained surface.
 const view=bandRoads(batch?.world.network||city.network);
 bandPick=bands.pick(view.edges,screen,activeProject,18);
 selected=bandPick?{edge:bandPick.id}:{};
 withBuildCity(renderDetails);lastSignature='';
 if(!bandPick)notify('未点到当前剖视的道路；其它高度的道路仍存在。',true);
 return true;
}
$('road-band').onchange=e=>changeBand(e.currentTarget.value);
$('road-band-reset').onclick=()=>{changeBand('all');$('road-band').focus({preventScroll:true});};
function scenicCamera(){return mapId==='basin'?{x:452,y:402,yaw:-.42,pitch:.94,distance:1030}:mapId==='alpine'?{x:315,y:354,yaw:-.21,pitch:.74,distance:685}:mapId==='hills'?{x:435,y:382,yaw:-.31,pitch:.79,distance:750}:{x:525,y:402,yaw:-.32,pitch:.83,distance:790};}
function setup3d(){
 if(renderer3d?.available)return true;
 if(renderer3d)return false;
 const c=$('map3d');c.hidden=false;
 try{
  renderer3d=new City3D(c,{width:1200,height:800,dprCap:activeDraw().dpr,maxAgents:activeDraw().actors,heightAt:(p,w)=>F.height(w?.terrain?.state||city.terrain,landSurface,p),waterAt:N.water,
   riverCenter:map.waterExtent?null:N.river,riverWidth:map.waterExtent?null:M.width,waterLevel:0,groundColors:map.color,onLoss:()=>switchScene(false,{persist:false,why:'三维图形暂时不可用，已返回平面；进度不受影响。'})});
 }catch(e){console.warn('3D unavailable',e);}
 if(!renderer3d?.available){c.hidden=true;return false;}
 renderer3d.reset(scenePrefs.map===mapId&&scenePrefs.camera?scenePrefs.camera:scenicCamera());return true;
}
function switchScene(next,{persist=true,why=''}={}){
 if(next&&!setup3d()){
  mode3d=false;$('scene-help').textContent='设备不支持 WebGL，已保留可施工的平面地图。';
  notify('三维图形不可用，平面模式仍可游玩。',true);return false;
 }
 if(!next&&mode3d&&renderer3d){camera={...camera,x:renderer3d.camera.x,y:renderer3d.camera.y};}
 mode3d=!!next;
 $('map3d').hidden=!mode3d;canvas.parentElement.classList.toggle('three-dimensional',mode3d);
 $('scene-2d').setAttribute('aria-pressed',String(!mode3d));$('scene-3d').setAttribute('aria-pressed',String(mode3d));$('scene-orient').hidden=!mode3d;
 $('scene-help').textContent=mode3d?'点击施工 · 拖动平移 · 右键旋转／俯仰 · 双指缩放与转向':'平面精确规划 · 可随时切换 3D';
 syncNavigation();paintLayerTools();
 if(mode3d){renderer3d.resize();sync3dZoom();}
 if(why)notify(why,true);
 paintBandStatus();hover=null;updatePreview();lastSignature='';
 if(persist)scenePreference();return true;
}
function focusView(x,y,z=1.3){
 camera={x,y,zoom:Math.max(camera.zoom,z)};
 if(mode3d){renderer3d.camera.x=x;renderer3d.camera.y=y;renderer3d.camera.distance=Math.min(renderer3d.camera.distance,650);sync3dZoom();}
}
const minimapAPI=TownOverview,minimapCanvas=$('overview-map');
const minimapContext=minimapCanvas.getContext('2d'),minimapBase=document.createElement('canvas');
minimapBase.width=minimapCanvas.width;minimapBase.height=minimapCanvas.height;
const minimapBaseContext=minimapBase.getContext('2d');
let minimapBackdrop=null,minimapFrameCache=null,minimapDrawKey='',minimapPaintAt=0,minimapPointer=null,minimapCursor=null,minimapDraft=false;
function minimapPolygon(ctx,points,close=false){
 if(!points?.length)return false;
 const sx=minimapCanvas.width/minimapAPI.width,sy=minimapCanvas.height/minimapAPI.height;
 ctx.beginPath();
 for(const [i,p] of points.entries())ctx[i?'lineTo':'moveTo'](p.x*sx,p.y*sy);
 if(close)ctx.closePath();
 return true;
}
function stageForOverview(){return pending?.trial||batch?.world||null;}
function rebaseOverview(source,trial){
 const sourceNet=source.network,trialNet=trial?.network||null,terrain=(trial||source).terrain;
 if(minimapBackdrop?.base===sourceNet&&minimapBackdrop.plan===trialNet&&minimapBackdrop.terrain===terrain)return;
 minimapBackdrop={base:sourceNet,plan:trialNet,terrain};
 const ctx=minimapBaseContext,w=minimapBase.width,h=minimapBase.height;
 ctx.fillStyle='#203640';ctx.fillRect(0,0,w,h);
 for(let v=0;v<h;v+=5)for(let u=0;u<w;u+=5){
  const p={x:(u+2.5)/w*minimapAPI.width,y:(v+2.5)/h*minimapAPI.height};
  if(N.water(p))ctx.fillStyle='#406b84';
  else{
   const z=N.clamp(F.height(terrain,landSurface,p),-35,125),light=Math.round(28+z*.14);
   ctx.fillStyle='hsl(147 16% '+light+'%)';
  }
  ctx.fillRect(u,v,5,5);
 }
 const rows=minimapAPI.roads(sourceNet,trialNet),line=(e,tint=null,dashed=false)=>{
  if(!minimapPolygon(ctx,e.pts))return;
  const z=e.pts.reduce((a,p)=>a+p.z,0)/Math.max(1,e.pts.length);
  ctx.strokeStyle=tint||(z>3?'#ffcc7b':z< -3?'#bdb4ee':'#d9ddce');ctx.lineWidth=e.kind==='highway'?1.35:1;
  ctx.setLineDash(dashed||z<-3?[3,2.5]:[]);ctx.stroke();
 };
 for(const e of rows.retained)line(e);
 for(const e of rows.removed)line(e,'#f39e87',true);
 for(const e of rows.changed)line(e,'#83f2c5');
 ctx.setLineDash([]);
}
function minimapSceneSize(){
 const r=canvas.getBoundingClientRect();return {width:r.width,height:r.height};
}
function minimapWrite(text){const n=$('overview-status');if(n.textContent!==text)n.textContent=text;}
function paintOverview(now=performance.now(),force=false){
 const panel=$('overview-panel');if(panel.hidden||!minimapContext||!minimapBaseContext)return;
 if(!force&&now<minimapPaintAt)return;
 minimapPaintAt=now+(mode3d?450:130);
 const stage=stageForOverview(),showStage=minimapDraft&&!!stage,which=mode3d?renderer3d.camera:camera,{width:w,height:h}=minimapSceneSize();
 const key=JSON.stringify([showStage,mode3d,which,w,h,minimapPointer?.a,minimapPointer?.b,minimapCursor]);
 const trial=showStage?stage:null;
 $('overview-plan').disabled=!stage;
 $('overview-plan').setAttribute('aria-pressed',String(showStage));
 $('overview-plan').textContent=showStage?'正在看蓝图':'对照当前蓝图';
 $('overview-layer').textContent=showStage?'蓝图：绿为新增或改建，红虚线为原路已移除。':'已建：浅色地面道路，橙色高架，紫色虚线地下。';
 if(!force&&key===minimapDrawKey&&minimapBackdrop?.base===city.network&&minimapBackdrop.plan===(trial?.network||null)&&minimapBackdrop.terrain===(trial||city).terrain)return;
 minimapDrawKey=key;
 rebaseOverview(city,trial);
 const ctx=minimapContext;ctx.drawImage(minimapBase,0,0);
 const frameKey=JSON.stringify([mode3d,which,w,h]),visibleTerrain=(batch?.world||city).terrain;
 if(minimapFrameCache?.key!==frameKey||minimapFrameCache?.terrain!==visibleTerrain){
  const frame=mode3d?minimapAPI.frame3(w,h,p=>renderer3d.raycast(p),p=>renderer3d.project(p)):minimapAPI.frame2(w,h,camera);
  minimapFrameCache={key:frameKey,terrain:visibleTerrain,frame};
 }
 if(minimapPolygon(ctx,minimapFrameCache.frame,true)){
  ctx.strokeStyle='#fff0b6';ctx.fillStyle='rgba(255,211,122,.23)';ctx.lineWidth=1.65;
  ctx.setLineDash(mode3d?[3,2]:[]);ctx.fill();ctx.stroke();ctx.setLineDash([]);
 }
 const pin=(p,color)=>{p=minimapAPI.point(p);if(!p)return;const x=p.x*minimapCanvas.width/minimapAPI.width,y=p.y*minimapCanvas.height/minimapAPI.height;
  ctx.strokeStyle=color;ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(x,y,4,0,Math.PI*2);ctx.moveTo(x-7,y);ctx.lineTo(x+7,y);ctx.moveTo(x,y-7);ctx.lineTo(x,y+7);ctx.stroke();};
 pin(which,'#fff0b6');if(minimapCursor)pin(minimapCursor,'#7af1eb');
 if(minimapPointer?.moved){
  const q=minimapAPI.capture(minimapPointer.a,minimapPointer.b);
  if(q&&minimapPolygon(ctx,q.points,true)){ctx.strokeStyle='#9ef7ec';ctx.lineWidth=1.35;ctx.setLineDash([4,3]);ctx.stroke();ctx.setLineDash([]);}
 }
 const xy=Math.round(which.x)+'，'+Math.round(which.y);
 const note='镜头  '+xy+' · '+(mode3d?'三维近似视域（虚线框）':'平面视域（实线框）')+(minimapFrameCache.frame.length?'':' · 当前无可描画的地表范围');
 if($('overview-camera').textContent!==note)$('overview-camera').textContent=note;
}
function minimapMove(to,box=null){
 const p=minimapAPI.point(to);if(!p)return;
 const d=minimapSceneSize();let complete=true;
 if(mode3d){
  if(box){
   const result=minimapAPI.view3(box,d.width,d.height,renderer3d.camera,(v,q)=>renderer3d.project(v,q));
   if(result){Object.assign(renderer3d.camera,result.camera);complete=result.complete;}
  }else Object.assign(renderer3d.camera,p);
  sync3dZoom();scenePreference();
 }else if(box){
  camera=minimapAPI.view2(box,d.width,d.height,camera)||camera;
  complete=box.width*camera.zoom<=d.width&&box.height*camera.zoom<=d.height;
 }else camera={...camera,...p};
 lastSignature='';hover=null;updatePreview();minimapCursor=p;
 minimapWrite((box?'已框选定位':'镜头已移动')+'：'+Math.round(p.x)+'，'+Math.round(p.y)+(complete?'。未取消绘制或改变存档。':mode3d?'。保留俯仰后仍有区域在画外，可抬高视角。':'。小窗口的最低缩放无法完全容纳此框。'));
 paintOverview(performance.now(),true);
}
function minimapPoint(event){
 const r=minimapCanvas.getBoundingClientRect();
 return minimapAPI.point({x:(event.clientX-r.left-minimapCanvas.clientLeft)/minimapCanvas.clientWidth*minimapAPI.width,
  y:(event.clientY-r.top-minimapCanvas.clientTop)/minimapCanvas.clientHeight*minimapAPI.height});
}
function showOverview(open){
 $('overview-panel').hidden=!open;$('overview-open').setAttribute('aria-expanded',String(open));
 minimapPointer=null;
 if(open){minimapCursor=null;minimapWrite('点选平移镜头，拖框则缩放。也可用方向键选点、Enter 前往。');paintOverview(performance.now(),true);minimapCanvas.focus({preventScroll:true});}
 else $('overview-open').focus({preventScroll:true});
}
$('overview-open').onclick=()=>showOverview($('overview-panel').hidden);
$('overview-close').onclick=()=>showOverview(false);
$('overview-plan').onclick=()=>{
 if(!stageForOverview())return;
 minimapDraft=!minimapDraft;paintOverview(performance.now(),true);
};
minimapCanvas.onpointerdown=e=>{
 if(e.button!==0||minimapPointer)return;
 const p=minimapPoint(e);if(!p)return;
 e.preventDefault();e.stopPropagation();minimapCanvas.focus({preventScroll:true});minimapCanvas.setPointerCapture(e.pointerId);
 minimapPointer={id:e.pointerId,x:e.clientX,y:e.clientY,a:p,b:p,moved:false};
};
minimapCanvas.onpointermove=e=>{
 if(!minimapPointer||minimapPointer.id!==e.pointerId)return;
 minimapPointer.b=minimapPoint(e)||minimapPointer.b;
 if(Math.hypot(e.clientX-minimapPointer.x,e.clientY-minimapPointer.y)>5)minimapPointer.moved=true;
 paintOverview(performance.now(),true);
};
minimapCanvas.onpointerup=e=>{
 if(minimapPointer?.id!==e.pointerId)return;
 e.preventDefault();e.stopPropagation();
 const s=minimapPointer;minimapPointer=null;
 const p=minimapPoint(e)||s.b;
 const box=s.moved?minimapAPI.capture(s.a,p):null;
 minimapMove(box?.center||p,box);
};
minimapCanvas.onpointercancel=e=>{if(minimapPointer?.id===e.pointerId){minimapPointer=null;paintOverview(performance.now(),true);}};
minimapCanvas.onkeydown=e=>{
 if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','Enter','Escape'].includes(e.key))return;
 e.preventDefault();e.stopPropagation();
 if(e.key==='Escape'){showOverview(false);return;}
 if(e.key==='Enter'){if(minimapCursor)minimapMove(minimapCursor);return;}
 const p=minimapCursor||minimapAPI.point(mode3d?renderer3d.camera:camera)||{x:600,y:400},d=e.shiftKey?100:25;
 minimapCursor=e.key==='Home'?{x:600,y:400}:minimapAPI.point({x:p.x+(e.key==='ArrowRight'?d:e.key==='ArrowLeft'?-d:0),y:p.y+(e.key==='ArrowDown'?d:e.key==='ArrowUp'?-d:0)});
 minimapWrite('目标 '+Math.round(minimapCursor.x)+'，'+Math.round(minimapCursor.y)+'。按 Enter 移动镜头。');
 paintOverview(performance.now(),true);
};
function sync3dZoom(){if(mode3d){camera.zoom=N.clamp(690/renderer3d.camera.distance,.53,3.2);}}
function orient(dx,dy){if(!mode3d)return;renderer3d.orbit(dx,dy);sync3dZoom();scenePreference();}
$('scene-2d').onclick=()=>switchScene(false);$('scene-3d').onclick=()=>switchScene(true);
$('scene-left').onclick=()=>orient(-35,0);$('scene-right').onclick=()=>orient(35,0);
$('scene-up').onclick=()=>orient(0,-23);$('scene-down').onclick=()=>orient(0,23);
$('scene-orbit').onclick=()=>{orbitTouch=!orbitTouch;if(orbitTouch)panMode=false;syncNavigation();hover=null;updatePreview();};
const CV=CityCameraViews,cameraViewKey=CV.slotKey(mapId,sandbox),cameraViewDialog=$('camera-dialog');
let previousCameraView=null,cameraViewPending=null;
const currentCameraView=()=>CV.view(mode3d?{...renderer3d.camera,mode:'3d'}:{...camera,mode:'2d'});
const readCameraMarks=()=>{try{return CV.slots(localStorage.getItem(cameraViewKey));}catch{return null;}};
function markDescription(v){
 if(!v)return '空位';
 const q=v.view||v;
 return (q.mode==='3d'?'三维':'平面')+' · '+Math.round(q.x)+'，'+Math.round(q.y)+(q.mode==='3d'?' · 镜头 '+Math.round(q.distance)+' m':' · 缩放 '+Math.round(q.zoom*100)+'%');
}
function renderCameraMarks(){
 const marks=readCameraMarks();
 $('camera-scope').textContent=map.name+' · '+(sandbox?'规划沙盒':'自由经营')+'；书签只存在此浏览器，不含市政进度。';
 $('camera-current').textContent='当前画面：'+markDescription(currentCameraView());
 $('camera-back').disabled=!previousCameraView;
 const rows=Array.from({length:CV.LIMIT},(_,i)=>{
  const li=document.createElement('li'),description=document.createElement('span'),actions=document.createElement('div');
  const entry=marks?.[i],id=String(i+1);
  description.textContent=id+' · '+(entry?entry.name+'（'+markDescription(entry)+'）':'空位');
  for(const action of ['go','save']){
   const button=document.createElement('button');button.type='button';button.dataset.cameraSlot=id;button.dataset.cameraAction=action;
   button.textContent=action==='go'?'前往':entry?'替换':'保存';
   button.setAttribute('aria-label',button.textContent+'书签 '+id+(action==='go'&&entry?' · '+entry.name:''));
   button.disabled=action==='go'?!entry:!marks||!currentCameraView();
   button.onclick=()=>action==='go'?goCameraMark(i):beginCameraMark(i);
   actions.append(button);
  }
  li.append(description,actions);return li;
 });
 $('camera-list').replaceChildren(...rows);
}
function applyCameraView(target){
 const current=currentCameraView();
 if(!target||!current)return false;
 if(target.mode==='3d'&&!mode3d&&!switchScene(true,{persist:false})){
  $('camera-status').textContent='当前设备无法打开三维；已保留原画面，仍可使用平面书签。';return false;
 }
 if(target.mode==='2d'){
  if(mode3d)switchScene(false,{persist:false});
  camera={x:target.x,y:target.y,zoom:target.zoom};
 }else{renderer3d.reset(target);sync3dZoom();}
 if(!CV.same(target,current))previousCameraView=current;
 scenePreference();hover=null;updatePreview();lastSignature='';
 cameraViewDialog.close();return true;
}
function goCameraMark(i){
 const entry=readCameraMarks()?.[i];
 if(entry)applyCameraView(entry.view);
 else{renderCameraMarks();$('camera-status').textContent='此书签已不可用，未切换画面。';}
}
function clearCameraMarkForm(){
 cameraViewPending=null;$('camera-save-form').hidden=true;
}
function beginCameraMark(i){
 const marks=readCameraMarks(),current=currentCameraView();
 if(!marks||!current){$('camera-status').textContent='浏览器未提供可用的书签存储。';return;}
 const entry=marks[i];
 cameraViewPending={i,current,entry};
 $('camera-name').value=entry?.name||'视角 '+(i+1);
 $('camera-verify').textContent=entry?'这会用打开时的画面替换书签 '+(i+1)+'。':'把打开时的画面保存到书签 '+(i+1)+'。';
 $('camera-status').textContent='';
 $('camera-save-form').hidden=false;$('camera-name').focus();$('camera-name').select();
}
function focusCameraMark(i,action='save'){$('camera-list').querySelector('[data-camera-slot="'+(i+1)+'"][data-camera-action="'+action+'"]')?.focus();}
$('camera-save-form').onsubmit=event=>{
 event.preventDefault();
 const pending=cameraViewPending,title=CV.name($('camera-name').value);
 if(!pending)return;
 if(!title){$('camera-status').textContent='请输入书签名称。';return;}
 const {i,current,entry}=pending,marks=readCameraMarks();
 if(!marks){$('camera-status').textContent='书签不可写，原书签未改动。';return;}
 if(!CV.same(entry,marks[i])){
  clearCameraMarkForm();renderCameraMarks();focusCameraMark(i);
  $('camera-status').textContent='此书签已在别处改动，请先核对再替换。';return;
 }
 marks[i]={name:title,view:current};
 try{localStorage.setItem(cameraViewKey,JSON.stringify(marks));}
 catch{$('camera-status').textContent='浏览器阻止了保存，原书签未改动。';return;}
 clearCameraMarkForm();renderCameraMarks();focusCameraMark(i,'go');
 $('camera-status').textContent='已保存“'+title+'”。';
};
$('camera-name-cancel').onclick=()=>{const i=cameraViewPending?.i;clearCameraMarkForm();if(i!=null)focusCameraMark(i);$('camera-status').textContent='已取消，原书签未改动。';};
$('camera-open').onclick=()=>{
 clearCameraMarkForm();renderCameraMarks();
 $('camera-status').textContent=readCameraMarks()?'':'浏览器中的书签无法读取，快速构图仍可用。';
 cameraViewDialog.showModal();
};
$('camera-close').onclick=()=>cameraViewDialog.close();
cameraViewDialog.addEventListener('close',()=>{clearCameraMarkForm();lastAuto=performance.now();$('camera-open').focus({preventScroll:true});});
$('camera-back').onclick=()=>{if(previousCameraView)applyCameraView(previousCameraView);};
for(const button of cameraViewDialog.querySelectorAll('[data-camera-angle]'))
 button.onclick=()=>applyCameraView(CV.orientation(button.dataset.cameraAngle,currentCameraView()));
window.addEventListener('storage',event=>{
 if(event.key===cameraViewKey&&cameraViewDialog.open&&!cameraViewPending)renderCameraMarks();
});
function groundRoad(p){const candidates=city.network.edges.filter(e=>e.kind==='road'&&e.pts.some(q=>Math.abs(q.z)<4)); let best=null;for(let e of candidates){const nn=N.snap({nodes:[],edges:[e]},{...p,z:0},20/camera.zoom,true);if(nn&&(!best||N.dist(p,nn)<N.dist(p,best)))best=nn;}return best;}
function junction(p,min=1){
 const degree=new Map();for(const e of city.network.edges){degree.set(e.a,(degree.get(e.a)||0)+1);degree.set(e.b,(degree.get(e.b)||0)+1);}
 let best=null,delta=20/camera.zoom;
 for(const n of city.network.nodes){if((degree.get(n.id)||0)<min)continue;const d=N.dist({x:n.x,y:n.y-(mode3d?0:.76*n.z)},p);if(d<=delta){best=n;delta=d;}}
 return best;
}
function edgeAt(p){
 let best=null,d=17/camera.zoom;
 for(let e of city.network.edges)for(let i=1;i<e.pts.length;i++){
  // Query at projected height so an overpass can be selected independently.
  let a=activeProject(e.pts[i-1]),b=activeProject(e.pts[i]),x=activeProject(p);if(!a||!b||!x)continue;
  const v=b.x-a.x,w=b.y-a.y,t=N.clamp(((x.x-a.x)*v+(x.y-a.y)*w)/(v*v+w*w||1),0,1);
  const dd=Math.hypot(a.x+t*v-x.x,a.y+t*w-x.y);
  if(dd<d*camera.zoom){d=dd/camera.zoom;best=e;}
 }return best;
}

function techCosts(){return city.progression.sandbox||city.progression.legacy?{}:G.effects(city.progression);}
function progressPoints(){return {points:(city.social.points||0)+(CL.report(city.campus).points||0)};}
function tileOptions(tr=city){return {cash:tr.network.cash,water:N.water,protected:p=>!!map.ridge&&map.ridge(p)>.67};}
function featureFor(kind,geometry={}){
 if(kind==='road'||kind==='upgrade'){
  const f=N.profiles[opts.profile],out=[];
  if(f.kind==='highway'||f.kind==='ramp')out.push('highway');
  else if(f.lanes>4)out.push('arterial');
  if(opts.bus)out.push('busLane');
  if(geometry.points?.some(p=>(p.z||0)>4))out.push('bridge');
  if(geometry.points?.some(p=>(p.z||0)<-4))out.push('tunnel');
  return out;
 }
 if(kind==='earth')return ['earthworks'];
 if(kind==='signal')return ['signals'];
 if(kind==='schoolBuild'&&['vocational','university'].includes(opts.schoolType))return [opts.schoolType];
 if(kind==='social'&&['research','elder','crematorium'].includes(opts.socialType))return [opts.socialType];
 if(kind==='careBuild'&&opts.careType==='hospital')return ['hospital'];
 if(kind==='industry'&&opts.industryKind!=='extractor')return [opts.industryKind==='storage'?'industryStorage':'industryProcessor'];
 if(kind==='district')return opts.districtType==='university'?['universityArea']:opts.districtType==='airportZone'?['airport']:['mine','oil'].includes(opts.districtType)?[opts.districtType]:[];
 if(kind==='track')return [opts.trackMode==='rail'?'sharedRail':opts.trackMode];
 if(kind==='line')return [{plane:'airport',cargoPlane:'cargoAirport',ship:'cargoPort',railCargo:'cargoRail',rail:'sharedRail'}[opts.transitMode]||opts.transitMode];
 if(kind==='station'){
  const mode=T.FACILITIES[opts.stationType].mode;
  return [({cargoPort:'cargoPort',cargoYard:'cargoYard',airport:'airport',cargoAirport:'cargoAirport',cargoRailTerminal:'cargoRail',trainStation:'sharedRail',railDepot:'sharedRail'})[opts.stationType]||(mode==='rail'?'sharedRail':mode)];
 }
 return [];
}
function checkBuildAccess(kind,g,tr){
 for(const feature of featureFor(kind,g)){
  const test=G.checkFeature(city.progression,feature);
  if(!test.ok)return test;
 }
 if(city.progression.sandbox||city.progression.legacy||['line','bus','land','research','erase','junction'].includes(kind))return {ok:true};
 if(g.kind==='erase'||kind==='parking'&&opts.parkingMode!=='build')return {ok:true};
 let shape;
 if(kind==='rezone')return {ok:true}; // Every changed parcel was checked against its exact footprint in the quote.
 if(kind==='earth')shape={kind:'polygon',points:g.points};
 else if(g.foundation)shape={kind:'polygon',points:g.foundation};
 else if(g.closed&&kind!=='frontage'&&g.points?.length>2)shape={kind:'polygon',points:g.points};
 else if(g.points?.length>1&&kind!=='frontage')shape={kind:'path',points:g.points,width:g.width||(['track','road','upgrade'].includes(kind)?8:2)};
 else if(g.points?.length===1)shape={x:g.points[0].x,y:g.points[0].y,width:1,depth:1};
 if(shape){const q=G.checkConstruction(city.progression,shape);if(!q.ok)return q;}
 if(kind==='frontage'){
  // The reference strip is not new construction. The quote only creates
  // individually owned parcels and does not acquire or change the street.
  const before=new Set(city.civic.lots.map(l=>l.id));
  for(const l of tr.civic.lots.filter(l=>!before.has(l.id))){
   const q=G.checkConstruction(city.progression,{kind:'polygon',points:lotFootprint(l)});if(!q.ok)return q;
  }
 }
 return {ok:true};
}
function tileRows(){return G.tiles(city.progression,landSurface,tileOptions());}
function progressMapTiles(){
 if(!city.progression)return [];
 const key=city.progression,ledger=key.revision??JSON.stringify(key.owned),cash=city.network.cash;
 if(progressLayerCache?.key===key&&progressLayerCache.ledger===ledger&&progressLayerCache.cash===cash&&progressLayerCache.selected===selectedTile)return progressLayerCache.tiles;
 const tiles=tileRows().map(t=>({...t,selected:t.id===selectedTile}));
 progressLayerCache={key,ledger,cash,selected:selectedTile,tiles};return tiles;
}
function chooseLand(id){
 if(pending||!id)return;
 const tr=structuredClone(city),q=G.planLand(tr.progression,landSurface,id,tileOptions(tr));
 if(!q.ok)return notify(q.reason,true);
 if(!G.applyLand(tr.progression,q,{cash:tr.network.cash}))return notify('购买报价已过期，请重选',true);
 tr.network.cash-=q.cost;
 const tile=tileRows().find(t=>t.id===id),b=tile?.bounds||tile?.box||tile;
 const x=b?.x0??b?.left??b?.x??0,y=b?.y0??b?.top??b?.y??0,w=b?.x1??b?.right??x+200,h=b?.y1??b?.bottom??y+200;
 beginPlan(tr,q,{kind:'land',closed:true,points:[{x,y},{x:w,y},{x:w,y:h},{x,y:h}]},'购买地块 '+id,'land','确认后的所有权永久保留');
}
function renderResearchGoal(){
 const choose=$('progress-goal'),route=G.researchRoute(city.progression,choose.value,progressPoints()),go=$('progress-next-research');
 const steps=$('progress-goal-steps'),status=$('progress-goal-status');steps.replaceChildren();go.hidden=true;go.onclick=null;
 if(!route){status.textContent='选择一种想解锁的建设能力；不会消耗科研点。';return;}
 if(route.done){status.textContent='该目标已经解锁，无需再花科研点。';return;}
 status.textContent='共需 '+route.total+' 点 · 现有 '+route.bank+' 点 · '+(route.shortfall?'还差 '+route.shortfall+' 点':'现有点数足够');
 for(const step of route.steps){
  const row=document.createElement('li');row.dataset.researchStep=step.id;
  row.textContent=G.TECH[step.id].name+' · '+step.cost+' 点（累计 '+step.cumulative+' 点'+(step.remaining?'，尚缺 '+step.remaining+' 点':'')+'）';
  steps.append(row);
 }
 const next=route.steps[0];
 go.hidden=!next;go.disabled=!route.next?.ok||!!(pending||batch);
 if(next){go.textContent='打开研发蓝图：'+G.TECH[next.id].name;go.onclick=()=>document.querySelector('[data-tech="'+next.id+'"]')?.click();}
}
$('progress-goal').onchange=renderResearchGoal;
function renderLandOptions(items){
 const box=$('land-option-list'),cash=$('land-keep');
 if(!$('land-options').open){box.replaceChildren();return;}
 if(!cash.validity.valid){box.replaceChildren();$('land-option-status').textContent='请输入有效的保留现金金额。';return;}
 const q=LandOptions.compare(items||tileRows(),city.network.cash,{kind:$('land-kind').value,sort:$('land-sort').value,reserve:cash.valueAsNumber,within:$('land-eligible').checked});
 $('land-option-status').textContent='市库 ¥'+format.format(city.network.cash)+' · '+q.eligible+' / '+q.total+' 块相邻地皮符合现金要求'+(q.rows.length?'':' · 没有符合当前筛选的地块');
 const label=v=>format.format(v),unit=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2});
 box.replaceChildren(...q.rows.map(v=>{
  const row=document.createElement('li'),heading=document.createElement('strong'),facts=document.createElement('small'),go=document.createElement('button');
  row.dataset.landOption=v.id;
  heading.textContent=v.name+' · '+(v.kind==='water'?'水域':'陆地')+' · ¥'+label(v.cost);
  facts.textContent='可用陆地 '+label(v.buildableArea)+' m² · '+(v.value===null?'无陆地单价':'¥'+unit.format(v.value)+' / m²')+
   ' · 水域 '+Math.round(v.waterRatio*100)+'% · 保护区 '+Math.round(v.protectedRatio*100)+'% · 陡坡 '+Math.round(v.steepRatio*100)+'%'+
   ' · '+(v.remaining<0?'还差 ¥'+label(-v.remaining):'购后剩余 ¥'+label(v.remaining)+(v.within?'':'（少于目标 ¥'+label(-v.room)+'）'));
  go.type='button';go.textContent='定位并选中';go.setAttribute('aria-label','定位并选中 '+v.name);
  go.onclick=()=>{
   selectedTile=v.id;$('progress-tiles').value=v.id;detailLand();lastSignature='';
   focusView((v.x0+v.x1)/2,(v.y0+v.y1)/2,1.1);
  };
  row.append(heading,facts,go);return row;
 }));
}
$('land-options').ontoggle=()=>renderLandOptions();
$('land-kind').onchange=$('land-sort').onchange=$('land-eligible').onchange=()=>renderLandOptions();
$('land-keep').oninput=()=>renderLandOptions();
function renderProgress(){
 const q=G.report(city.progression,progressPoints());
 $('progress-points').textContent='可用科研点 '+format.format(q.available??q.availablePoints??0)+(city.progression.sandbox?' · 沙盒：土地和施工全部开放':city.progression.legacy?' · 旧档施工权限保留':' · 经营模式：新工程须在自有地块');
 const land=$('progress-tiles'),prev=selectedTile,items=tileRows();
 land.replaceChildren(...items.map(t=>{
  const bought=t.owned||t.purchased;
  const tag=(bought?'自有':t.selectable?'可买 ¥'+format.format(t.cost||0):'未相邻');
  return new Option(t.id+' · '+tag,t.id);
 }));
 if(!prev||!items.some(t=>t.id===prev))selectedTile=items.find(t=>t.selectable)?.id||items[0]?.id;
 land.value=selectedTile||'';detailLand();renderLandOptions(items);
 const tech=$('progress-research');tech.replaceChildren();
 const status=q.research||{};const groups={};for(const [id,name] of Object.entries(G.BRANCHES)){const b=document.createElement('section'),h=document.createElement('h3');h.textContent=name;b.append(h);groups[id]=b;tech.append(b);}
 for(const [id,v] of Object.entries(G.TECH)){
  const row=document.createElement('div');row.className='tech-row';
  const text=document.createElement('div'),head=document.createElement('strong'),desc=document.createElement('p'),button=document.createElement('button');
  head.textContent=v.name||id;
  const c=G.planResearch(city.progression,id,progressPoints()),flags=status[id]||{};
  const done=flags.done||flags.unlocked||q.unlocked?.includes?.(id)||city.progression.researched?.includes?.(id);
  const unlocks=Object.entries(G.FEATURES).filter(([,k])=>k===id).map(([k])=>techLabels[k]||k).join('、');
  desc.className='help';desc.textContent=(v.description||v.detail||'')+(unlocks?' 解锁：'+unlocks:'')+(v.requires?.length?' · 前置：'+v.requires.map(p=>G.TECH[p].name).join('、'):'')+(!c.ok&&!done?' · '+c.reason:'');
  button.dataset.tech=id;button.textContent=done?'已研发':'研发 · '+(v.cost??c.cost??0)+' 点';button.disabled=!!(done||!c.ok||pending||batch);
  button.onclick=()=>{if(pending||batch)return;const tr=structuredClone(city),quote=G.planResearch(tr.progression,id,progressPoints());
   if(!quote.ok)return notify(quote.reason,true);
   if(!G.applyResearch(tr.progression,quote,progressPoints()))return notify('科研点或条件已变动，请重新确认',true);
   beginPlan(tr,quote,{kind:'research',points:[]},'研发 '+(v.name||id),'research','消耗 '+(quote.cost??v.cost??0)+' 科研点；不会重复扣除');
  };text.append(head,desc);row.append(text,button);(groups[v.branch]||tech).append(row);
 }
 const goal=$('progress-goal');
 if(!goal.options.length)goal.replaceChildren(new Option('选择目标科技',''),...Object.entries(G.TECH).map(([id,v])=>new Option(v.name,id)));
 $('progress-route').hidden=city.progression.sandbox||city.progression.legacy;
 renderResearchGoal();
 const list=$('progress-milestones'),proof=G.milestoneEvidence(city,city.month,{network:effective,civicMetrics:metrics});
 list.replaceChildren(...Object.entries(G.MILESTONES).map(([id,v])=>{
  const li=document.createElement('li'),head=document.createElement('strong'),facts=document.createElement('small'),earned=q.claimed.includes(id);
  li.dataset.milestone=id;
  const receipt=q.history?.find(x=>x.kind==='milestone'&&x.id===id);
  head.textContent=(earned?(receipt?'第 '+receipt.month+' 月已达成：':'已达成：'):'待达成：')+v.name+' · '+v.points+' 点';
  facts.className='help milestone-evidence';
  facts.textContent=earned?v.description:proof[id].tests.map(([label,got,goal])=>label+' '+(got===null?'本月尚无结算':format.format(Math.floor(got)))+' / '+goal).join(' · ')+(city.month<2?' · 第 2 月起结算':proof[id].ready?' · 当前满足，奖励以月结为准':'');
  li.append(head,facts);return li;
 }));
}
function detailLand(){
 const id=$('progress-tiles').value,b=G.planLand(city.progression,landSurface,id,tileOptions());
 $('progress-land-info').textContent=b.ok?'地块 '+id+' · ¥'+format.format(b.cost)+' · 购买需再次确认':b.reason||'选择地块';
 $('progress-land-buy').disabled=!b.ok||!!pending;
}
$('progress-show').onclick=()=>{showObserve('layers');setLayer('progress');};
$('progress-tiles').onchange=()=>{selectedTile=$('progress-tiles').value;detailLand();lastSignature='';};
$('progress-land-buy').onclick=()=>withBuildCity(()=>chooseLand($('progress-tiles').value));
function socialOptions(tr=city){
 const network=tr===city?(effective||tr.network):tr.network;
 return {network,activeTravel:tr.activeTravel,water:N.water,land:onLand};
}
function socialAt(p){return city.social.sites.find(s=>{const v=R.TYPES[s.type];return Math.abs(s.x-p.x)<=v.width/2+4&&Math.abs(s.y-p.y)<=v.depth/2+4;});}
function socialBuild(tr,p){
 const v=R.TYPES[opts.socialType],f=foundation(padShape(p,v.width,v.depth));
 if(!f.ok)return f;facilityClaim(tr,p,v.width+4,v.depth+4);
 const occupied=[...tr.civic.lots,...tr.civic.services,...tr.transit.stations,...tr.parking.lots.map(q=>({...q,width:P.LOTS[q.type].w,depth:P.LOTS[q.type].h})),
  ...tr.education.sites.map(q=>({...q,...Q.TYPES[q.type]})),...tr.justice.sites.map(q=>({...q,...J.TYPES[q.type]})),
  ...tr.care.sites.map(q=>({...q,...K.TYPES[q.type]})),...tr.industry.modules.map(q=>({...q,...X.MODULES[q.kind]})),...(tr.transitService.taxiDepots||[]).map(q=>({...q,width:S.TAXI_DEPOT.w*2,depth:S.TAXI_DEPOT.h*2}))];
 return R.plan(tr.social,tr,{...p,type:opts.socialType},{...socialOptions(tr),network:tr.network,occupied});
}
function renderSocial(){
 const q=socialReport||R.report(city.social);
 $('social-overview').textContent=(q.month?'第 '+q.month+' 月 · ':'')+'科研点 '+format.format(q.points||0)+' · 运转 ¥'+format.format(q.maintenance||0)+'/月';
 const sites=$('social-sites');sites.replaceChildren();
 for(const v of q.sites||[]){
  const k=R.TYPES[v.type],row=document.createElement('div');row.className='school-entry';
  const name=document.createElement('span');name.textContent=k.name+' · '+(v.used??v.occupied??0)+'／'+(v.capacity||0)+(v.connected?'':' · 未接通')+(v.type==='cemetery'?' · 月安葬 '+(v.processed||0)+'／'+(v.monthlyCapacity||0):v.type==='research'?' · 月科研 '+(v.points||0):'');
  const go=document.createElement('button');go.textContent='定位';go.onclick=()=>{focusView(v.x,v.y,1.35);selected={social:v.id};renderDetails();};
  const n=document.createElement('input');n.type='number';n.required=true;n.min=0;n.max=100;n.step=1;n.value=v.funding;n.setAttribute('aria-label',k.name+' '+v.id+' 经费');
  const b=document.createElement('button');b.textContent='设置经费';b.disabled=!!(pending||batch);b.onclick=()=>{
   if(pending||batch||!n.reportValidity())return;const tr=structuredClone(city);if(!R.setFunding(tr.social,v.id,+n.value))return;
   if(!save(tr))return notify(saveError,true);city=tr;refresh();notify('已保存，经费影响下期服务量');
  };row.append(name,go,n,b);sites.append(row);
 }
 if(!sites.children.length)sites.textContent='可从建设工具进入「市民照护与科研」。';
 const policy=$('social-policy');
 if(!policy.children.length)policy.replaceChildren(...Object.entries(R.POLICIES).map(([k,v])=>new Option(v.name||v.label||k,k)));
 policy.value=typeof q.policy==='string'?q.policy:city.social.policy||'balanced';
 $('social-help').textContent=R.POLICIES[policy.value]?.description||'';
 $('social-apply').disabled=!!(pending||batch);
 renderSocialData(q);
}
function renderSocialData(q){
 const m=q.last||q.totals||q.total||{};
 $('social-activity').innerHTML=lines([['等候安置',m.memorialWaiting??q.memorials?.reduce((s,v)=>s+v.people,0)??0],['本月安葬',m.buried||0],['本月火化',m.cremated||0],['家庭／养老候位',(m.familyWaiting||0)+'／'+(m.elderWaiting||0)],['当前照护占位',m.occupiedSlots||0],['本月科研',m.research||0]]);
 const detail=$('social-log');detail.replaceChildren();
 for(const v of (q.log||[]).slice(-10).reverse()){
  const li=document.createElement('li');li.textContent='第 '+v.month+' 月 · '+(R.ACTIONS?.[v.action]||{buried:'安葬',cremated:'火化',queued:'登记',admitted:'入住',discharged:'结束照护',research:'科研产出'}[v.action]||v.action||'记录')+(v.count?' · '+v.count:'');
  detail.append(li);
 }
 if(!detail.children.length)detail.textContent='暂无服务记录。';
}
$('social-show').onclick=()=>{showObserve('layers');setLayer('social');};
const familyCapName=n=>n?'每月最多 '+n+' 位照护者':'不联动';
let familyQuote=null;
function resetFamilyQuote(){
 familyQuote=null;$('family-quote').replaceChildren();$('family-note').textContent='';$('family-apply').disabled=true;
}
function familyRows(node,items,history=false){
 node.replaceChildren();const seen=new Set();
 for(const r of items){
  if(seen.has(r.lotId))continue;seen.add(r.lotId);
  const same=items.filter(v=>v.lotId===r.lotId);
  const row=document.createElement('div'),label=document.createElement('span'),where=document.createElement('button');
  row.className='school-entry';label.textContent=r.lotId+' · '+(history?'可用名额 '+same.reduce((sum,v)=>sum+v.supported,0)+' · 参与就业 '+same.reduce((sum,v)=>sum+v.activated,0):same.length+' 个可用名额');
  where.type='button';where.textContent='定位';where.setAttribute('aria-label','定位家庭 '+r.lotId);
  where.onclick=()=>{$('family-dialog').close();setLayer('social');focusView(r.x,r.y,1.35);selected={lot:r.lotId};revealSelection();};
  row.append(label,where);node.append(row);
 }
}
function renderFamily(){
 resetFamilyQuote();const state=city.social,cap=state.familyCap;
 $('family-cap').value=String(cap);
 $('family-status').textContent='当前政策：'+familyCapName(cap)+'。';
 const logs=$('family-history');logs.replaceChildren();
 for(const r of state.familyHistory.slice().reverse()){
  const li=document.createElement('li');li.textContent='第 '+r.month+' 月 · '+familyCapName(r.cap)+' · 名额 '+r.supported+'／'+r.ready+' · 实际参与 '+r.activated+' 人 · 超出原供给的已匹配 '+r.hired+' 人';logs.append(li);
 }
 if(!logs.children.length)logs.textContent='暂无结算记录。旧存档保持不联动。';
 familyRows($('family-details'),state.familyHistory.at(-1)?.details||[],true);
}
$('family-open').onclick=()=>{renderFamily();$('family-dialog').showModal();};
$('family-close').onclick=()=>$('family-dialog').close();
$('family-cap').onchange=resetFamilyQuote;
$('family-preview').onclick=()=>{
 const cap=+$('family-cap').value;resetFamilyQuote();
 const q=R.familyCompare(city.social,city,cap,socialOptions());if(!q)return;
 familyQuote={cap,month:city.month};$('family-apply').disabled=!!(batch||pending)||cap===city.social.familyCap;
 const lead=document.createElement('p'),rows=document.createElement('div');
 lead.textContent='第 '+q.proposed.month+' 月 · '+q.proposed.sites+' 处仍可往返的照护中心 · 候选 '+q.proposed.ready+' 个在用名额 · 当前 '+q.current.supported+' → 所选 '+q.proposed.supported+' 个';
 $('family-note').textContent='按现有照护、经费和路网估算，不预测新入托。真正获得匹配仍取决于成人供给、岗位、资格和通勤；不是新增岗位。';
 $('family-quote').append(lead,rows);familyRows(rows,q.proposed.details);
};
$('family-apply').onclick=()=>{
 const q=familyQuote;if(batch||pending||!q||q.cap!==+$('family-cap').value)return;
 if(q.month!==city.month){resetFamilyQuote();$('family-note').textContent='城市已推进月份，请重新比较。';return;}
 const next=structuredClone(city);if(!R.setFamilyCap(next.social,q.cap))return;
 if(!save(next)){$('family-note').textContent=saveError;return;}
 city=next;refresh();renderFamily();$('family-note').textContent='已保存，下次就业结算生效；既往在岗和照护记录不变。';
};
$('social-policy').onchange=()=>$('social-help').textContent=R.POLICIES[$('social-policy').value]?.description||'';
$('social-apply').onclick=()=>{
 if(pending||batch)return;const tr=structuredClone(city);
 if(!R.setPolicy(tr.social,$('social-policy').value))return;
 if(!save(tr))return notify(saveError,true);city=tr;refresh();notify('已保存安置策略，下月生效');
};
function industryOptions(tr=city){
 const net=tr===city?(effective||tr.network):tr.network,f=districtOpts(net);
 const usable=Object.values(transitMetrics?.lines||{}).filter(q=>q.valid&&q.freightCapacity>0);
 const ports=tr.transit.stations.filter(q=>['cargoYard','cargoPort','cargoAirport'].includes(q.type)&&usable.some(l=>l.points?.some(p=>p.id===q.id)));
 return {...f,gates:M.gates(mapId),network:net,transit:tr.transit,
  labor:L.report(tr.labor),economy:econ,land:onLand,ports,seaports:ports.filter(q=>q.type==='cargoPort')};
}
function soilAccess(){
 const n=effective||city.network;
 if((city.civic.budgets?.waste??100)<=0||(city.publicWorks.funding?.waste??100)<=0)return ()=>false;
 const sites=city.civic.services.filter(x=>x.type==='waste').slice(0,80);
 if(!sites.length)return ()=>false;
 const router=PW.wasteRouter(n,onLand),from=sites.map(p=>router.anchor(p,48)).filter(Boolean);
 return p=>{const to=router.anchor(p,45);return !!to&&from.some(a=>router.pair(a,to));};
}
let soilQuote=null,soilMarkerCache=null;
function soilMarkers(){
 if(soilMarkerCache?.cells===city.soil.cells)return soilMarkerCache.rows;
 const rows=SoilRecovery.ranked(city.soil);
 soilMarkerCache={cells:city.soil.cells,rows};return rows;
}
const soilSelect=$('soil-site'),soilBudget=$('soil-budget');
const soilKey=()=>JSON.stringify([city.month,city.network.cash,soilSelect.value,soilBudget.valueAsNumber]);
const SOIL_REASONS={paid:'实际治理',road:'没有可往返的环卫接入',cash:'实际可用预算不足',clean:'该处已无可治理残留'};
function clearSoilQuote(){
 soilQuote=null;$('soil-apply').disabled=true;$('soil-quote').replaceChildren();
}
function renderSoil(){
 const actual=SoilRecovery.ranked(city.soil),order=city.soil.plan,prev=soilSelect.value;
 const rows=actual.slice(0,120);
 soilSelect.replaceChildren(...rows.map(x=>new Option('坐标 '+x.x+'／'+x.y+' · 存量 '+wellNum(x.value),x.id)));
 const preferred=order?.id||prev;
 if(rows.some(x=>x.id===preferred))soilSelect.value=preferred;
 if(order)soilBudget.value=order.budget;
 soilSelect.disabled=!rows.length;$('soil-preview').disabled=!rows.length;$('soil-locate').disabled=!rows.length;
 $('soil-status').textContent=order?'已安排第 '+order.month+' 月治理；现在未拨款。':rows.length?'治理前可查区位、受影响住区与预计花费。':'尚无已形成的采矿或石油土壤残留。';
 $('soil-cancel').hidden=!order;clearSoilQuote();
 const h=$('soil-history');
 h.replaceChildren(...city.soil.history.slice(-8).reverse().map(r=>{
  const p=SoilRecovery.point(r.id),li=document.createElement('li');
  li.textContent='第 '+r.month+' 月 · '+p.x+'／'+p.y+' · '+SOIL_REASONS[r.reason]+' · 去除 '+wellNum(r.removed)+' · 残留 '+wellNum(r.after)+' · 实付 ¥'+r.cost;return li;
 }));
 if(!h.children.length)h.textContent='暂无治理结算。';
}
$('soil-open').onclick=()=>{renderSoil();$('soil-dialog').showModal();};
$('soil-close').onclick=()=>$('soil-dialog').close();
soilSelect.onchange=soilBudget.oninput=clearSoilQuote;
$('soil-locate').onclick=()=>{
 const p=SoilRecovery.point(soilSelect.value);if(!p)return;
 $('soil-dialog').close();if(mode3d)switchScene(false,{persist:false,why:'土壤存量以平面图层标示'});
 setLayer('soil');focusView(p.x,p.y,1.4);selected={soil:soilSelect.value};revealSelection();
};
$('soil-preview').onclick=()=>{
 if(!soilBudget.reportValidity())return;
 const id=soilSelect.value,q=SoilRecovery.forecast(city.soil,id,soilBudget.valueAsNumber,city.network.cash,soilAccess(),city.month+1);
 if(!q)return;
 const p=SoilRecovery.point(id),n=city.civic.lots.filter(x=>x.level>0&&x.type==='residential'&&x.occupants>0&&N.dist(x,p)<86).length;
 soilQuote=soilKey();$('soil-apply').disabled=!q.removed||!!(pending||batch||saveConflict);
 $('soil-status').textContent='只比较现有土壤的自然衰减与治理，暂不计未发生的新排放。执行时重新核对道路和可用市库。';
 $('soil-quote').innerHTML=lines([
  ['只自然衰减／再治理后',wellNum(q.from)+' → '+wellNum(q.after)],['可治理数量与费用',wellNum(q.removed)+' · ¥'+wellNum(q.cost)],
  ['影响范围内已入住住宅地块',wellNum(n)],['当前可执行性',q.removed?'环卫道路实际可往返':SOIL_REASONS[q.reason]]
 ]);
};
function saveSoilPlan(cancel){
 if(pending||batch||!checkCanSave()||!cancel&&soilQuote!==soilKey())return;
 const tr=structuredClone(city);
 if(!SoilRecovery.configure(tr.soil,soilSelect.value,cancel?0:soilBudget.valueAsNumber,city.month+1)||!save(tr)){
  $('soil-status').textContent=saveError||'治理计划未保存。';return;
 }
 city=tr;refresh();renderSoil();
 if(cancel)$('soil-status').textContent='已取消下一期安排；历史不变。';
}
$('soil-apply').onclick=()=>saveSoilPlan(false);
$('soil-cancel').onclick=()=>saveSoilPlan(true);
function industryZone(p,tr=city){
 return tr.districts.districts.find(q=>X.TYPES[q.type]&&D.inPolygon(p,q.points));
}
function industryAt(p){
 return city.industry.modules.find(q=>{const s=X.MODULES[q.kind];return Math.abs(q.x-p.x)<=s.width/2+2&&Math.abs(q.y-p.y)<=s.depth/2+2;});
}
function industryName(q){
 const t=X.TYPES[q.type];return q.kind==='storage'?t.name+'仓储中心':t[q.kind]||X.MODULES[q.kind].name;
}
function industryBuild(tr,p){
 const q=X.MODULES[opts.industryKind],zone=industryZone(p,tr);
 if(!zone)return {ok:false,reason:'请在农业、牧业、渔业、林业、采矿或石油区内施工'};
 facilityClaim(tr,p,q.width+4,q.depth+4);
 const price=techCosts().industryCost??1,opt={...industryOptions(tr),cash:tr.network.cash/price,network:tr.network,occupied:[
 ...tr.social.sites.map(s=>({...s,...R.TYPES[s.type]})),...tr.civic.lots,...tr.civic.services,...tr.education.sites.map(p=>({...p,...Q.TYPES[p.type]})),...tr.justice.sites.map(p=>({...p,...J.TYPES[p.type]})),...tr.care.sites.map(p=>({...p,...K.TYPES[p.type]})),
 ...tr.parking.lots.map(p=>({...p,width:P.LOTS[p.type].w,depth:P.LOTS[p.type].h})),
 ...tr.transit.stations,...(tr.transitService.taxiDepots||[]).map(p=>({...p,width:S.TAXI_DEPOT.w*2,depth:S.TAXI_DEPOT.h*2}))]};
 const f=foundation(padShape(p,q.width,q.depth));if(!f.ok)return f;
 const quote=X.plan(tr.industry,tr,{...p,districtId:zone.id,kind:opts.industryKind},opt);return quote.ok?{...quote,cost:Math.round(quote.cost*price)}:quote;
}
function productCount(m){
 return Object.entries(m||{}).filter(([,n])=>n>0).map(([k,n])=>(E.PRODUCTS[k]?.name||k)+' '+format.format(n)).join(' · ')||'空';
}
function renderIndustry(){
 const rr=industryReport||X.report(city.industry),t=rr.total||rr.totals||{};
 $('industry-health').textContent=rr.month?'第 '+rr.month+' 月 · '+(t.staff||0)+' 人在岗 · 采集 '+(t.production||0)+' · 加工 '+(t.processed||0)+' · 已交付 '+(t.shipped||0):'推进一个月后查看真实出货结算。';
 $('industry-market').textContent='本期入市：'+productCount(rr.local)+' · 市库净收入 ¥'+format.format(t.net||0)+'（运维已扣）';
 const list=$('industry-zones'),old=list.value,zones=city.districts.districts.filter(q=>X.TYPES[q.type]);
 if([...list.options].map(q=>q.value).join()!==zones.map(q=>q.id).join()){
  list.replaceChildren(...zones.map(q=>new Option(q.id+' · '+X.TYPES[q.type].name,q.id)));if(zones.some(q=>q.id===old))list.value=old;
 }
 industryDetail();
}
function industryDetail(){
 const v=$('industry-zones').value,d=(industryReport||{}).districts?.[v],m=city.industry.modules.filter(q=>q.districtId===v),policy=$('industry-policy');
 if(!policy.children.length)policy.replaceChildren(...Object.entries(X.POLICIES).map(([id,q])=>new Option(q.name,id)));
 policy.value=city.industry.policies?.[v]||'balanced';
 $('industry-policy-apply').disabled=!v||!!(pending||batch);
 $('industry-policy-help').textContent=X.POLICIES[policy.value]?.description||'';
 $('industry-row').innerHTML=d?lines([['储量',d.maxStock?format.format(d.stock)+'／'+format.format(d.maxStock):'不受固定储量限制'],['岗位',d.staff+'／'+d.jobs],['原料采集',productCount(d.extractedByGood)],['加工产物',productCount(d.processedByGood)],['仓储与缓冲',productCount(d.buffer)],['交付到市场',productCount(d.shippedByGood)],['状态',clean(X.REASONS[d.reason]||d.reason||'运营中')]]):'在「特别分区」先规划产业区。';
 renderIndustryReserve(v,m);
 const box=$('industry-modules');box.replaceChildren();
 const last=city.industry.last,receipt=new Map((last?.modules||[]).map(q=>[q.id,q]));
 const facts=m.map(q=>({q,info:IndustryView.inspect(q,industryReport?.readiness?.[q.id],receipt.get(q.id),last?.month,X.MODULES[q.kind]?.capacity)}));
 const blocked=facts.filter(v=>v.info.blocked).length,only=$('industry-filter');only.disabled=!m.length;
 $('industry-chain-open').disabled=!m.length;
 $('industry-bottlenecks').textContent=m.length?'待处理 '+blocked+' / '+m.length+' · 现况检查和上次结算分开显示。':'这个产业区尚无设施。';
 for(const {q,info} of facts){
  if(only.checked&&!info.blocked)continue;
  const row=document.createElement('div'),label=document.createElement('b'),btn=document.createElement('button'),current=document.createElement('small'),detail=document.createElement('small'),inv=document.createElement('small');
  row.className='industry-site-diagnostic';row.dataset.facility=q.id;row.dataset.issue=info.reason||'';
  label.textContent=industryName(q);btn.type='button';btn.textContent='定位';btn.setAttribute('aria-label','定位 '+industryName(q));
  btn.onclick=()=>{focusView(q.x,q.y,1.4);selected={industry:q.id};renderDetails();};
  current.textContent=info.now.length?'当前硬条件：'+info.now.map(k=>X.REASONS[k]).join('；'):industryReport?.readiness?.[q.id]?'当前道路、供给与适用的港口检查通过。':'当前接入情况未确认。';
  detail.textContent=info.last?'第 '+info.historyMonth+' 月结算：'+(X.REASONS[info.last]||'暂无状态'):'此设施尚未结算，不把预检查当作生产结果。';
  inv.textContent='在库 '+format.format(info.stock)+(info.capacity===null?'':'／'+format.format(info.capacity))+' · '+productCount(q.buffer);
  row.append(label,btn,current,detail,inv);
  if(info.action){const tip=document.createElement('p');tip.className='help';tip.textContent='建议：'+info.action;row.append(tip);}
  box.append(row);
 }
 if(!m.length)box.textContent='可从建设工具进入「产业设施」。已有特别区的边界与储量会保留。';
 else if(only.checked&&!blocked)box.textContent='当前没有已确认的设施问题。';
}
const reserveKey=()=>JSON.stringify([city.month,$('industry-zones').value,reserveFloor.valueAsNumber]);
function paintIndustryReserveApply(){
 const area=$('industry-zones').value,old=city.industry.reserves?.[area]||0;
 reserveApply.disabled=!reserveProof||reserveProof!==reserveKey()||old===reserveFloor.valueAsNumber||!!(pending||batch||saveConflict);
}
function renderIndustryReserve(area,modules){
 const old=city.industry.reserves?.[area]||0,stores=modules.filter(m=>m.kind==='storage');
 reserveFloor.value=old;reserveFloor.disabled=!stores.length;
 reserveProof=null;$('industry-reserve-comparison').replaceChildren();
 $('industry-reserve-preview').disabled=!stores.length;paintIndustryReserveApply();
 $('industry-reserve-status').textContent=stores.length?'当前每仓保留 '+old+' 单位；同区加工仍可调取。':'先在本区建设仓库。';
 const last=city.industry.last?.districts?.[area],y=last?.reserve;
 const past=(city.industry.reserveHistory||[]).filter(r=>r.districtId===area).slice(-5).reverse();
 $('industry-reserve-actual').innerHTML=y?lines([
  ['第 '+city.industry.lastMonth+' 月规则',y.floor+' 单位／仓'],
  ['期末留存／未卖',''+y.held+'／'+y.withheld],['仓库已供给加工',y.fed+' 单位'],
  ...past.filter(r=>r.month!==city.industry.lastMonth).map(r=>['第 '+r.month+' 月留存记录',r.held+' 留库 · '+r.withheld+' 未卖 · '+r.fed+' 供加工'])
 ]):'尚无已结算的仓库记录。';
}
reserveFloor.oninput=()=>{
 reserveProof=null;$('industry-reserve-comparison').replaceChildren();paintIndustryReserveApply();
 $('industry-reserve-status').textContent='正在试用留存数，当前产业设置未变。';
};
$('industry-reserve-preview').onclick=()=>{
 if(!reserveFloor.reportValidity())return;
 const area=$('industry-zones').value,q=X.previewReserve(city.industry,city,area,reserveFloor.valueAsNumber,industryOptions());
 if(!q){$('industry-reserve-status').textContent='此处没有可用仓库比较。';return;}
 reserveProof=reserveKey();paintIndustryReserveApply();
 $('industry-reserve-status').textContent=q.observed?'复用第 '+q.baseline+' 月工作人员及当前道路、设施，从第 '+q.start+' 月试算两轮。第二轮假设本区所有采集站停电，其他条件不变；不改实际供电、存档或月份。':'没有同月已结算劳动力记录，不能估算产量；可以先设下期留存。';
 if(!q.observed){$('industry-reserve-comparison').textContent='每仓上限：'+q.from+' → '+q.floor;return;}
 const pair=(phase,key)=>wellNum(q.current[phase][key])+' → '+wellNum(q.proposed[phase][key]);
 $('industry-reserve-comparison').innerHTML=lines([
  ['每仓留存上限',q.from+' → '+q.floor],
  ['平常：原料出货／市库净额',pair('normal','rawShipped')+' ／ ¥'+pair('normal','net')],
  ['平常：期末留存／未卖',pair('normal','held')+' ／ '+pair('normal','withheld')],
  ['采集停电：加工产量／仓库供料',pair('interrupted','output')+' ／ '+pair('interrupted','fed')],
  ['采集停电：市库净额', '¥'+pair('interrupted','net')]
 ]);
};
reserveApply.onclick=()=>{
 if(pending||batch||!reserveProof||reserveProof!==reserveKey()||!checkCanSave())return;
 const tr=structuredClone(city),area=$('industry-zones').value;
 if(!X.setReserve(tr.industry,area,reserveFloor.valueAsNumber)||!save(tr)){
  $('industry-reserve-status').textContent=saveError||'未保存留存。';return;
 }
 city=tr;refresh();renderIndustryReserve(area,city.industry.modules.filter(q=>q.districtId===area));
 $('industry-reserve-status').textContent='已保存下一期留存；没搬库存、没扣款、没推进月份。';
};
function fillIndustryChain(items){
 const sel=$('industry-chain-site'),old=sel.value;
 sel.replaceChildren(...items.map(q=>new Option(industryName(q)+' · '+q.id,q.id)));
 if(items.some(q=>q.id===old))sel.value=old;
 renderIndustryChain(true);
}
let chainView=null;
function chainRows(el,rows,describe){
 el.replaceChildren(...rows.map(r=>{
  const box=document.createElement('div'),label=document.createElement('b'),desc=document.createElement('small'),loc=document.createElement('button');
  box.className='industry-chain-row';box.dataset.id=r.id;
  const data=describe(r);label.textContent=data[0];desc.textContent=data[1]+' · 往返中较长一程 '+format.format(r.distance)+' 米';
  loc.type='button';loc.textContent='定位';loc.setAttribute('aria-label','定位 '+data[0]);
  loc.onclick=()=>{$('industry-chain-dialog').close();focusView(r.x,r.y,1.35);const m=city.industry.modules.find(q=>q.id===r.id);if(m){selected={industry:m.id};renderDetails();}};
  box.append(label,loc,desc);return box;
 }));
}
function renderIndustryChain(rebuild=false){
 const sel=$('industry-chain-site'),item=city.industry.modules.find(q=>q.id===sel.value);
 if(rebuild)chainView=item&&X.traceChain(city.industry,city,item.id,industryOptions());
 const v=chainView,products=$('industry-chain-product'),names=k=>E.PRODUCTS[k]?.name||k;
 $('industry-chain-status').textContent=!v?'当前设施不在可评估的产业区内。':(v.connected?'已接地面道路。':'设施尚未接地面道路。')+'按当前已确认路网查往返，不承诺下月发运。';
 const old=products.value,keys=Object.keys(v?.outlets||{});
 if([...products.options].map(x=>x.value).join()!==keys.join()){products.replaceChildren(...keys.map(k=>new Option(names(k),k)));if(keys.includes(old))products.value=old;}
 products.disabled=!keys.length;
 const r=v?.recipe;
 $('industry-chain-recipe').innerHTML=(!r?'':lines([
  ['设施作用',v.kind==='processor'?r.ratio+' 单位 '+clean(names(r.raw))+' → 1 单位 '+clean(names(r.product)):v.kind==='extractor'?'采集 '+clean(names(r.raw)):'储存 '+clean(names(r.raw))+' 与 '+clean(names(r.product))+'，不增加产量'],
  ['该设施当前原料库存',format.format(r.inInventory)],
  ...(v.resource.capacity===null?[]:[['区内剩余'+(v.resource.rule==='renewable'?'可再生':'有限')+'资源',format.format(v.resource.stock)+'／'+format.format(v.resource.capacity)]])
 ]));
 $('industry-chain-inputs').hidden=v?.kind!=='processor';
 const feed=v?.feeds;
 $('industry-chain-input-note').textContent=!feed?'':feed.connected?'可达 '+feed.connected+'／'+feed.total+' 个区内采集或仓储设施。余额为此刻，生产与运力另结算。':feed.total?'本区其他设施存在，但没有合规的双向送货路线。':'还没有建区内采集或仓储设施。';
 chainRows($('industry-chain-input-list'),feed?.rows||[],r=>[industryName({...r,type:v.type})+' · '+r.id,'可见原料库存 '+format.format(r.stock)]);
 const target=v?.outlets[products.value];
 $('industry-chain-output-note').textContent=!target?'没有适用的交付产品。':target.connected?'可达 '+target.connected+'／'+target.total+' 个候选收货点；列出最近 '+target.rows.length+' 个。剩余容量会与其他货物共享。':target.total?'有候选收货点，但没有合规的双向送货路线。':'当前没有接入路网且接受该产品的客户、货站或出口。';
 chainRows($('industry-chain-output-list'),target?.rows||[],r=>[({client:'本地客户',cargo:'货运枢纽',gate:'对外接点'}[r.key]||'收货点')+' · '+r.label,'结算前收货额度 '+format.format(r.capacity)]);
}
$('industry-chain-open').onclick=()=>{
 if(modalOpen())return;const area=$('industry-zones').value,items=city.industry.modules.filter(q=>q.districtId===area);if(!items.length)return;
 fillIndustryChain(items);$('industry-chain-dialog').showModal();
};
$('industry-chain-close').onclick=()=>$('industry-chain-dialog').close();
$('industry-chain-site').onchange=()=>renderIndustryChain(true);
$('industry-chain-product').onchange=()=>renderIndustryChain();
$('industry-filter').onchange=industryDetail;
$('industry-show').onclick=()=>{showObserve('layers');setLayer('industry');};
$('industry-zones').onchange=industryDetail;
$('industry-policy').onchange=()=>$('industry-policy-help').textContent=X.POLICIES[$('industry-policy').value]?.description||'';
$('industry-policy-apply').onclick=()=>{
 if(pending||batch)return;
 if($('industry-policy').value==='intensive'){const v=G.checkFeature(city.progression,'industryIntensive');if(!v.ok)return notify(v.reason,true);}
 const tr=structuredClone(city);if(!X.setPolicy(tr.industry,$('industry-zones').value,$('industry-policy').value))return;
 if(!save(tr))return notify(saveError,true);city=tr;refresh();notify('已保存采集政策，推进月份后生效');
};
function terrainRoad(pts,profile,width,grade){
 if(!terrainActive())return {ok:true};
 return F.checkRoad(city.terrain,landSurface,pts,{profile,width,grade,water:N.water,protected:p=>!!map.ridge&&map.ridge(p)>.67});
}
function foundation(shape){
 if(!terrainActive())return {ok:true};
 return F.checkBuilding(city.terrain,landSurface,shape,{water:N.water,protected:p=>!!map.ridge&&map.ridge(p)>.67});
}
function padShape(p,w,d){return BP.corners(p,w,d);}
function earthOptions(){
 const data=city;
 const roads=[...data.network.edges.map(e=>({...e,width:N.crossSection(e).width})),...data.transit.tracks.filter(t=>t.mode!=='metro').map(t=>({...t,width:9})),...data.activeTravel.links.map(t=>({...t,width:A.TYPES[t.type].width}))];
 const buildings=[...data.civic.lots.filter(l=>l.level>0),...data.civic.services.map(q=>({...q,width:24,depth:22})),...data.education.sites.map(q=>({...q,...Q.TYPES[q.type]})),...data.justice.sites.map(q=>({...q,...J.TYPES[q.type]})),...data.care.sites.map(q=>({...q,...K.TYPES[q.type]})),...data.industry.modules.map(q=>({...q,...X.MODULES[q.kind]})),...data.social.sites.map(q=>({...q,...R.TYPES[q.type]})),...data.parking.lots.map(q=>({...q,width:P.LOTS[q.type].w,depth:P.LOTS[q.type].h})),...data.transit.stations.map(q=>({...q,width:Math.max(20,(T.FACILITIES[q.type]?.radius||11)*2),depth:Math.max(20,(T.FACILITIES[q.type]?.radius||11)*2)})),...(data.transitService.taxiDepots||[]).map(q=>({...q,width:S.TAXI_DEPOT.w*2,depth:S.TAXI_DEPOT.h*2}))];
 return {cash:data.network.cash,roads,buildings,water:N.water,protected:p=>!!map.ridge&&map.ridge(p)>.67};
}
function earthPrice(q){return Math.round(q.cost*(techCosts().earthworkCost??1));}
function earthPlan(p){return F.plan(city.terrain,landSurface,{...p,tool:opts.earthMode,radius:opts.earthRadius,amount:opts.earthMode==='smooth'?opts.earthSmooth:opts.earthAmount,target:opts.earthTarget},{...earthOptions(),cash:city.network.cash/(techCosts().earthworkCost??1)});}
function earthShape(p){return {kind:'earth',closed:true,points:Array.from({length:32},(_,i)=>{const a=i*Math.PI/16;return {x:p.x+Math.cos(a)*opts.earthRadius,y:p.y+Math.sin(a)*opts.earthRadius};})};}
function earthSummary(q){return '挖方 '+format.format(q.cut||0)+' m³ · 填方 '+format.format(q.fill||0)+' m³'+(q.partial?' · 保留受保护部分':'');}
function renderEarthInfo(){
 const t=city.terrain.statistics;
 $('earth-stats').textContent=t.operations+' 项完成 · 累计土方 '+format.format(t.cut+t.fill)+' m³ · 已付 ¥'+format.format(t.cost);
}
$('earth-show').onclick=()=>{showObserve('layers');setLayer('earth');};
function zoneBox(a,b){return [a,{x:b.x,y:a.y},b,{x:a.x,y:b.y}];}
// A short-lived input quote reuses one qualifying road projection and the
// title checks for this exact city snapshot, including detached batch worlds.
let rezoningWorld=null,rezoningEligible=null;
function eligibilityForRezoning(tr){
 if(rezoningWorld===tr)return rezoningEligible;
 const matchAnchor=Z.anchorMatcher(tr.network,{radius:3,isLand:onLand}),memo=new Map();
 rezoningWorld=tr;
 rezoningEligible=lot=>{
  if(!memo.has(lot.id)){
   const free=tr.progression.sandbox||tr.progression.legacy;
   const roadside=!!lot.frontageAnchor&&matchAnchor(lot.frontageAnchor);
   const permit=free||G.checkConstruction(tr.progression,{kind:'polygon',points:lotFootprint(lot)}).ok;
   memo.set(lot.id,roadside?(permit?true:'title'):false);
  }
  return memo.get(lot.id);
 };
 return rezoningEligible;
}
function rezoningData(a,b){return {a,b,type:opts.zone,density:+opts.density};}
function rezoningReadout(q){
 const s=q.skipped;
 return !s?'':q.lots.length+' 块可改（用途 '+q.uses+'，仅密度 '+(q.lots.length-q.uses)+'）'+
 '/ 保留 '+(s.developed+s.unchanged+s.unavailable+s.title)+' 块（已开发或占用 '+s.developed+'，非有效临街 '+s.unavailable+'，未取得地权 '+s.title+'，已相同 '+s.unchanged+'）';
}
function rezoningQuote(a,b){
 const q=C.quoteRezoning(city.civic,rezoningData(a,b),eligibilityForRezoning(city));
 const affordable=q.ok&&city.network.cash>=q.cost;
 return {...q,ok:affordable,reason:q.ok&&!affordable?'市库不足 · 需要 ¥'+format.format(q.cost):q.reason,
  geometry:{kind:'frontage',closed:true,valid:affordable,points:zoneBox(a,b),parcels:q.lots?.map(lotFootprint)||[],
   impactMarks:q.protectedLots?.slice(0,90).map(l=>({x:l.x,y:l.y}))||[]}};
}
function finishRezoning(a,b){
 const q=rezoningQuote(a,b),readout=rezoningReadout(q);
 if(!q.ok){updatePreview();return notify([q.reason,readout,'已保留起点'].filter(Boolean).join(' · '),true);}
 const trial=structuredClone(city);
 const applied=C.applyRezoning(trial.civic,rezoningData(a,b),eligibilityForRezoning(city));
 if(!applied.ok)return notify(applied.reason,true);
 trial.network.cash-=applied.cost;
 return beginPlan(trial,applied,q.geometry,'改划为 '+labels[opts.zone]+' · '+(['','低密','中密','高密'][+opts.density]),'rezone',readout+' · 原地块边界不变');
}
function frontagePlan(points){
 return opts.frontageMode==='region'?Z.region(city.network,zoneBox(points[0],points[1]),{isLand:onLand}):Z.route(city.network,points,{isLand:onLand});
}
function frontagePoint(p){
 return opts.frontageMode==='region'?p:Z.snap(city.network,p,{radius:Math.max(12,24/camera.zoom),isLand:onLand});
}
function frontageShape(anchors,match){
 const box=opts.frontageMode==='region',waypoints=opts.frontageMode==='waypoints';
 return {kind:'frontage',points:box?zoneBox(anchors[0],anchors[1]):match.points?.length?match.points:anchors,
  closed:box,valid:match.ok,strips:match.segments?.map(seg=>seg.points)||[],marks:waypoints?anchors:[]};
}
function frontageQuote(anchors,match){
 const geometry=frontageShape(anchors,match);
 if(!match.ok)return {ok:false,reason:match.reason,geometry};
 // Run the same parcel generator for preview and confirmation. Only a detached
 // civic snapshot is modified; hovered or invalid proposals cannot consume IDs.
 const civic=structuredClone(city.civic),evidence=FrontageReview.evidence(),zoneOpts=zoningOptions(evidence),roads=C.network(roadsAt()),lots=[];
 let cost=0;
 for(const points of match.runs){
  const row=C.zoneFrontage(civic,{type:opts.zone,points,depth:opts.depth,side:opts.side,density:+opts.density},roads,zoneOpts);
  if(row.ok){lots.push(...row.lots);cost+=row.cost;}
 }
 geometry.parcels=lots.map(lotFootprint);geometry.impactMarks=evidence.marks;
 const reason=!lots.length?'这些街道旁没有可划的空地，请换位置或调整纵深':city.network.cash<cost?'市库不足 · 需要 ¥'+format.format(cost):'';
 geometry.valid=!reason;
 return {ok:!reason,reason,geometry,civic,cost,lots:lots.length,skips:evidence.summary()};
}
function finishFrontage(anchors){
 if(anchors.length<2)return notify('请至少选择两个位置',true);
 const q=frontageQuote(anchors,frontagePlan(anchors));
 if(!q.ok){
  preview=q.geometry;$('build-guide').textContent=[q.reason,q.skips].filter(Boolean).join(' · ');$('build-guide').classList.add('bad');$('build-guide').hidden=false;
  return notify(q.reason+'；已保留之前选中的位置',true);
 }
 const trial=structuredClone(city);
 trial.civic=q.civic;trial.network.cash-=q.cost;
 beginPlan(trial,q,q.geometry,toolNames.frontage,'frontage',[q.lots+' 个规划地块',q.skips].filter(Boolean).join(' · '));
}
function lotFootprint(q){
 const w=(q.width||14)/2,d=(q.depth||12)/2,c=Math.cos(q.angle||0),s=Math.sin(q.angle||0);
 return [[-w,-d],[w,-d],[w,d],[-w,d]].map(([x,y])=>({x:q.x+x*c-y*s,y:q.y+x*s+y*c}));
}
function constructionLots(tr,{point=null,width=0,depth=0,points=null,clearance=0,ground=true}){
 if(!point&&!points)return;
 const doomed=new Set();
 if(point){
  for(const l of tr.civic.lots){
   if(Number.isFinite(point.angle)){if(BP.overlaps({...point,width,depth},{...l,width:l.width||14,depth:l.depth||12}))doomed.add(l.id);continue;}
   const [u,v]=[Math.cos(l.angle||0),Math.sin(l.angle||0)],w=(l.width||14)/2,d=(l.depth||12)/2;
   const dx=l.x-point.x,dy=l.y-point.y,a=width/2,b=depth/2;
   if(Math.abs(dx)>a+w*Math.abs(u)+d*Math.abs(v)||Math.abs(dy)>b+w*Math.abs(v)+d*Math.abs(u))continue;
   if(Math.abs(dx*u+dy*v)<=w+a*Math.abs(u)+b*Math.abs(v)&&Math.abs(-dx*v+dy*u)<=d+a*Math.abs(v)+b*Math.abs(u))doomed.add(l.id);
  }
 }else for(const id of Z.conflicts(tr.civic.lots,points,{clearance,grade:ground?4.7:100}).ids)doomed.add(id);
 if(!doomed.size)return;
 tr.civic.lots=tr.civic.lots.filter(l=>!doomed.has(l.id));
 const surviving=new Set(tr.civic.lots.map(l=>l.zoneId));tr.civic.zones=tr.civic.zones.filter(z=>surviving.has(z.id));
}
function cleanFrontage(tr,removedRoad){
 const near=p=>removedRoad.pts.slice(1).some((b,i)=>{
  const a=removedRoad.pts[i],dx=b.x-a.x,dy=b.y-a.y,t=N.clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
  return Math.hypot(a.x+dx*t-p.x,a.y+dy*t-p.y)<3;
 });
 const lots=tr.civic.lots.filter(l=>!l.frontageAnchor||!near(l.frontageAnchor)||Z.snap(tr.network,l.frontageAnchor,{radius:3,isLand:onLand}));
 if(lots.length===tr.civic.lots.length)return;
 tr.civic.lots=lots;const keep=new Set(lots.map(l=>l.zoneId));tr.civic.zones=tr.civic.zones.filter(z=>keep.has(z.id));
}
function facilityClaim(tr,p,w,d){constructionLots(tr,{point:p,width:w,depth:d});}
function permanentSiteFootprints(tr,except=null,fullService=false){
 return [
  ...tr.civic.services.filter(s=>s.id!==except).map(s=>({...s,width:fullService?25:23,depth:fullService?25:21})),
  ...tr.education.sites.map(s=>({...s,...Q.TYPES[s.type]})),
  ...tr.justice.sites.map(s=>({...s,...J.TYPES[s.type]})),
  ...tr.care.sites.map(s=>({...s,...K.TYPES[s.type]})),...tr.industry.modules.map(s=>({...s,...X.MODULES[s.kind]})),...tr.social.sites.map(s=>({...s,...R.TYPES[s.type]})),
  ...tr.transit.stations.map(s=>({...s,width:Math.max(20,(T.FACILITIES[s.type]?.radius||11)*2),depth:Math.max(20,(T.FACILITIES[s.type]?.radius||11)*2)})),
  ...(tr.transitService?.taxiDepots||[]).map(s=>({...s,width:S.TAXI_DEPOT.w*2,depth:S.TAXI_DEPOT.h*2})),
  ...tr.parking.lots.map(s=>({...s,width:P.LOTS[s.type]?.w,depth:P.LOTS[s.type]?.h})),
  ...tr.grid.sites.map(s=>({...s,...GR.TYPES[s.kind]})),
  ...campusAssets(tr).map(s=>({...s,...CL.ASSETS[s.type]})),
  ...tr.parks.parks.flatMap(v=>v.assets.map(s=>({...s,...PL.ASSETS[s.type]})))
 ];
}
function constructionCorridors(tr){
 return [
  ...tr.network.edges.map(e=>({points:e.pts,width:N.crossSection(e).width})),
  ...tr.transit.tracks.filter(e=>e.mode!=='metro').map(e=>({points:e.points,width:9})),
  ...tr.activeTravel.links.map(e=>({points:e.points,width:A.TYPES[e.type]?.width})),
  ...tr.parks.parks.flatMap(v=>v.paths.map(e=>({points:e.points,width:PL.PATHS[e.type]?.width})))
 ];
}
function zoningOptions(evidence,tr=city){
 const occupied=[
  ...tr.civic.lots.map(l=>({...l,width:l.width||14,depth:l.depth||12,existingLot:true})),...permanentSiteFootprints(tr)
 ], lanes=constructionCorridors(tr);
 const free=tr.progression.sandbox||tr.progression.legacy,owned=new Set(tr.progression.owned);
 const permit=(shape,anchor)=>free||(
  owned.has(G.tileAt(tr.progression,anchor))&&G.checkConstruction(tr.progression,{kind:'polygon',points:shape}).ok);
 return {requireFrontage:true,isBuildable:onLand,skipCandidate:evidence.record,
  checkFrontageParcel:FrontageReview.classify(occupied,lanes,{land:onLand,permit,foundation:pts=>foundation(pts).ok})};
}
let buildingRoads=null;
let placeSnap=true,placeTurn=0;
function placementType(){
 if(tool==='service'){const d=C.SERVICES[opts.service];if(d)return {...d,width:25,depth:25};}
 if(tool==='schoolBuild')return Q.TYPES[opts.schoolType];
 if(tool==='justiceBuild')return J.TYPES[opts.justiceType];
 if(tool==='careBuild')return K.TYPES[opts.careType];
 if(tool==='parking'&&opts.parkingMode==='build'){const a=P.LOTS[opts.parkingType];if(a)return {...a,width:a.w,depth:a.h};}
 return null;
}
function placementOptions(){
 let bar=$('placement-tools');
 if(!bar){
  bar=document.createElement('div');bar.id='placement-tools';bar.className='row';bar.setAttribute('aria-label','设施放置');
  bar.innerHTML='<button type="button" id="placement-snap" aria-pressed="true">临街吸附</button><button type="button" id="placement-rotate" aria-keyshortcuts="R Shift+R" title="R 顺时针；Shift + R 逆时针">旋转 90°</button><button type="button" id="placement-align">默认朝向</button>';
  $('options').before(bar);
  $('placement-snap').onclick=()=>{placeSnap=!placeSnap;placementOptions();updatePreview();};
  $('placement-rotate').onclick=()=>rotatePlacement(1);
  $('placement-align').onclick=()=>{placeTurn=0;placementOptions();updatePreview();};
 }
 bar.hidden=!placementType()||!!pending;
 $('placement-snap').setAttribute('aria-pressed',String(placeSnap));
 $('placement-snap').textContent=placeSnap?'临街吸附：开':'临街吸附：关';
 $('placement-rotate').textContent='↻ 旋转 90°'+(placeTurn?' · '+placeTurn*90+'°':'');
 $('placement-align').disabled=placeTurn===0;
 let rotate=$('plan-rotate-site');
 if(!rotate){
  rotate=document.createElement('button');rotate.id='plan-rotate-site';rotate.type='button';
  rotate.textContent='↻ 旋转设施';rotate.onclick=()=>rotatePlacement(1);
  $('plan-cancel').before(rotate);
 }
 rotate.hidden=!pending?.geometry?.placementInput; // review still never charges
}
function rotatePlacement(delta){
 if(!placementType()||!requireFullRoadView())return;
 const input=pending?.geometry?.placementInput;
 if(pending&&!input)return;
 const previous=placeTurn;placeTurn=BP.turn(placeTurn+delta);
 if(input){
  // Keep the player's valid quote if the rotated footprint cannot be placed.
  const rotated=withBuildCity(()=>placementQuote(input));
  if(!rotated.ok){placeTurn=previous;return notify('未旋转：'+rotated.reason+'；原蓝图已保留',true);}
  endPlan(false);hover=input;pointerAction(input);
 }else updatePreview();
 placementOptions();
}
function facilityAccess(){
 const edges=city.network.edges;
 if(!buildingRoads||buildingRoads.edges!==edges){
  buildingRoads={edges,segments:BP.compile(edges,e=>N.crossSection(e).width,e=>Z.isFrontage(e,{isLand:onLand}))};
 }
 return buildingRoads.segments;
}
let placementCheck=null;
function validatePlacementSite(p,spec,geometry){
 if(placementCheck?.world!==city){
  // The batch editor supplies its own detached world, and commits produce a new world.
  placementCheck={world:city,check:FrontageReview.classify(permanentSiteFootprints(city,null,true),constructionCorridors(city),{land:onLand})};
 }
 const bad=placementCheck.check({...p,width:spec.width,depth:spec.depth},geometry.points,p);
 if(bad==='land')return '整个设施都要位于可用陆地上';
 if(bad==='site')return '设施占地与已有建筑或设施重叠';
 if(bad==='road')return tool==='service'?'设施占地与路面重叠，或占用轨道或步道':'设施占地不能压住道路、轨道或步道';
 const permit=checkBuildAccess(tool,geometry,city);if(!permit.ok)return permit.reason;
 const terrain=foundation(geometry.points);if(!terrain.ok)return terrain.reason;
 return '';
}
function placementQuote(raw){
 const spec=placementType();
 const options={rotation:placeTurn,snap:placeSnap};
 const best=BP.at(raw,spec.width,spec.depth,facilityAccess(),options);
 const check=hit=>{
  const p=hit.point,points=padShape(p,spec.width,spec.depth),front=BP.entrance(p,spec.depth);
  const geometry={kind:'service',points,foundation:points,closed:true,valid:false,placementInput:{x:raw.x,y:raw.y,z:raw.z??0},
   front:[p,front],paths:hit.anchor?[{points:[p,hit.anchor],purpose:'service-access'}]:[]};
  const bad=reason=>({ok:false,reason,geometry});
  const conflict=validatePlacementSite(p,spec,geometry);if(conflict)return bad(conflict);
  let quote,title,info,trial,impact='';
  if(tool==='service'){
   quote=servicePlacementQuote(p);if(!quote.ok)return bad(quote.reason);
   // The civic quote has authoritative connection and displacement evidence.
   if(!geometry.paths.length)geometry.paths=quote.geometry.paths;
   title=quote.name;info=quote.info;impact=quote.impact;
   trial=()=>{const tr=structuredClone(city);tr.civic=quote.civic;tr.network.cash-=quote.cost;return tr;};
  }else if(tool==='parking'){
   quote=parkingCandidate(p);if(!quote.ok)return bad(quote.reason);
   if(city.network.cash<spec.cost)return bad('市库不足 · 需要 ¥'+format.format(spec.cost));
   quote.cost=spec.cost;title=spec.label;
   const fee=P.validFee(opts.parkingFee);
   info=spec.slots+' 位'+(spec.entry?' · 入口间隔 '+spec.entry+' 模拟秒':'')+' · 每月养护 ¥'+spec.monthly+' · 收费 ¥'+fee+'／次';
   geometry.kind='parking';geometry.parkNode=quote.access.node;
   trial=()=>{const tr=structuredClone(city);facilityClaim(tr,p,spec.width,spec.depth);
    tr.parking.lots.push({id:'P'+tr.parking.next++,type:opts.parkingType,x:p.x,y:p.y,angle:p.angle,fee});
    tr.network.cash-=quote.cost;return tr;};
  }else{
   const tr={...city,civic:{...city.civic}};
   if(tool==='schoolBuild'){
    facilityClaim(tr,p,spec.width+4,spec.depth+4);
    quote=Q.plan(tr.education,tr,{...p,type:opts.schoolType,funding:opts.schoolFunding},schoolOpts(tr));
    trial=()=>{const out=structuredClone(tr);out.education.sites.push(quote.site);out.education.next++;out.network.cash-=quote.cost;return out;};
   }else if(tool==='careBuild'){
    facilityClaim(tr,p,spec.width+4,spec.depth+4);
    quote=K.plan(tr.care,tr,{...p,type:opts.careType},careBuildOpts(tr));
    trial=()=>{const out=structuredClone(tr);if(!K.add(out.care,quote))return null;out.network.cash-=quote.cost;return out;};
   }else{
    facilityClaim(tr,p,spec.width+3,spec.depth+3);
    quote=justiceCandidate(tr,p);
    trial=()=>{const out=structuredClone(tr);if(!J.add(out.justice,quote))return null;out.network.cash-=quote.cost;return out;};
   }
   if(!quote.ok)return bad(quote.reason);
   title=spec.name;info=(tool==='schoolBuild'?quote.capacity+' 个学位 · ':'')+'养护 ¥'+format.format(quote.monthly)+'／月';
  }
  geometry.valid=true;
  return {ok:true,cost:quote.cost,title,geometry,trial,impact,info:(hit.snapped?'已临街吸附':'自由落点')+' · '+info};
 };
 const chosen=check(best);
 if(chosen.ok||!best.snapped)return chosen;
 // A nearby street must not prevent precision placement at an otherwise
 // valid unshifted position. Never silently move to its opposite side.
 const original=check(BP.at(raw,spec.width,spec.depth,[],{...options,snap:false}));
 return original.ok?original:chosen;
}
let publicSiteRoads=null;
function servicePlacementQuote(p){
 const def=C.SERVICES[opts.service],name=serviceNames[opts.service]||def?.name||'公共服务';
 const loc={x:p.x,y:p.y,z:0,...BP.field(p.angle)},foot=padShape(loc,25,25);
 const geometry={kind:'service',points:foot,closed:true,foundation:foot,valid:false,paths:[]};
 const bad=reason=>({ok:false,reason,geometry});
 if(!def)return bad('没有可建设的公共服务类型');
 if(!foot.every(onLand))return bad('整个设施都要位于陆地上');
 if(campusLand(loc,12.5)||justiceLand(loc,12.5)||careLand(loc,12.5)||socialLand(loc,12.5)||parkedLand(loc,12.5))
  return bad('设施占地与现有公共设施冲突');
 const f=foundation(foot);if(!f.ok)return bad(f.reason);
 if(!publicSiteRoads||publicSiteRoads.edges!==city.network.edges){
  const edges=city.network.edges;
  const graph=C.network(roadsAt()),corridors=edges.map(e=>({
   edge:e,width:N.crossSection(e).width,
   left:Math.min(...e.pts.map(x=>x.x)),right:Math.max(...e.pts.map(x=>x.x)),
   top:Math.min(...e.pts.map(x=>x.y)),bottom:Math.max(...e.pts.map(x=>x.y))
  }));publicSiteRoads={edges,graph,corridors};
 }
 const access=C.projectRoad(publicSiteRoads.graph,loc);
 if(!access||access.distance>C.DEFAULTS.serviceAccess)return bad('设施需要距离普通可接入道路 46 米内，不能接入高速或隧道');
 const a={...loc,id:'candidate',width:25,depth:25};
 if(publicSiteRoads.corridors.some(c=>{
  const margin=c.width/2+13;
  return p.x>=c.left-margin&&p.x<=c.right+margin&&p.y>=c.top-margin&&p.y<=c.bottom+margin&&
   Z.conflicts([a],c.edge.pts,{clearance:c.width/2,grade:4.7}).count;
 }))return bad('设施占地与路面重叠；请沿道路向外移动');
 geometry.paths=[{points:[loc,access],purpose:'service-access'}];
 const civic=structuredClone(city.civic),snap={civic},ids=new Set(civic.lots.map(x=>x.id));
 facilityClaim(snap,p,25,25);
 const permit=checkBuildAccess('service',geometry,city);if(!permit.ok)return bad(permit.reason);
 const r=C.addService(civic,{type:opts.service,...loc},publicSiteRoads.graph,roadOpts);if(!r.ok)return bad(r.reason);
 if(city.network.cash<r.cost)return bad('市库不足 · 需要 ¥'+format.format(r.cost));
 // The detached trial calculates real displacement and shouldn't affect stored city.
 for(const lot of civic.lots)ids.delete(lot.id);
 const developed=city.civic.lots.filter(l=>ids.has(l.id)&&l.level>0).length;
 const pct=city.civic.budgets?.[opts.service]??100,monthly=def.monthly*pct/100;
 const info='临街 '+Math.round(access.distance)+' m · 养护 ¥'+format.format(monthly)+' / 月（'+pct+'% 预算）';
 const impact=ids.size?' · 涉及 '+ids.size+' 块分区'+(developed?'（'+developed+' 栋已开发）':''):'';
 geometry.valid=true;
 return {...r,geometry,civic,name,info,impact};
}
// Relocation moves a plain civic facility, not a different system's linked
// school, utility or transit station. Preserve the original facility ID.
let movingSiteCache=null;
function startServiceMove(id){
 if(pending||modalOpen())return;
 withBuildCity(()=>{
  const q=city.civic.services.find(x=>x.id===id);
  if(!q||!CivicRelocation.supports(q.type))return;
  clearBuildSelection();movingService=id;movingSiteCache=null;tool='serviceMove';selected={service:id};
  setLayer(q.type);showTools();updatePreview();renderDetails();canvas.focus({preventScroll:true});
  notify('点选新址。拖动只移地图；审核之前不会扣款。');
 });
}
function leaveServiceMove(){
 if(tool!=='serviceMove'||pending)return;
 const id=movingService;movingService=null;movingSiteCache=null;tool='inspect';
 hover=null;selected=id?{service:id}:{};showTools();updatePreview();renderDetails();canvas.focus({preventScroll:true});
}
function serviceMoveQuote(p,full=false){
 const id=movingService,old=city.civic.services.find(q=>q.id===id),type=old?.type,entryDef=C.SERVICES[type];
 const loc={x:p.x,y:p.y,z:0,...BP.field(old?.angle)},foot=padShape(loc,25,25),geometry={kind:'service',points:foot,closed:true,valid:false,serviceMove:id,foundation:foot,marks:old?[old,loc]:[loc],paths:[]};
 const bad=reason=>({ok:false,reason,geometry});
 if(!old||!entryDef||!CivicRelocation.supports(type))return bad('找不到可以迁移的原设施');
 const price=CivicRelocation.price(entryDef.cost,old,loc);
 if(!price)return bad('该位置与原址相同，至少移动 2 米');
 const cache=movingSiteCache;
 if(!cache||cache.world!==city||cache.id!==id||cache.effective!==effective){
  const roads=effective||operatingNetwork(city.network,new Set([
   ...(incident.otherClosures??incident.closed??[]),...(city.roadWorkWindow?[city.roadWorkWindow.edge]:[])
  ]));
  const liveEdges=new Map(roads.edges.map(e=>[e.id,e]));
  const approve=FrontageReview.classify(permanentSiteFootprints(city,id,true),constructionCorridors(city),{land:onLand});
  movingSiteCache={world:city,id,effective,liveEdges,graph:C.network(N.mapRoads(roads)),approve};
 }
 const {graph,approve,liveEdges}=movingSiteCache,shape={...loc,width:25,depth:25};
 const obstruction=approve(shape,foot,loc);
 if(obstruction==='land')return bad('新址的整个占地须在陆地');
 if(obstruction==='site')return bad('新址与已建设施占地重叠');
 if(obstruction==='road')return bad('新址会占用道路、轨道或地面步道');
 const f=foundation(foot);if(!f.ok)return bad(f.reason);
 const permit=checkBuildAccess('service',geometry,city);if(!permit.ok)return bad(permit.reason);
 const access=C.projectRoad(graph,loc),edge=liveEdges.get(access?.roadId);
 if(!access||access.distance>C.DEFAULTS.serviceAccess||!Z.isFrontage(edge,{isLand:onLand}))
  return bad('新址须接通 46 米内可通行的普通地面道路；高架和临时封闭道路不算');
 geometry.paths=[{points:[old,loc],purpose:'service-move'},{points:[loc,access],purpose:'service-access'}];
 const occupied=city.civic.lots.filter(l=>FrontageReview.touches(shape,{...l,width:l.width||14,depth:l.depth||12}));
 if(occupied.some(l=>l.level>0||l.occupants>0))return bad('新址会占用已发展建筑；请选择未开发空地');
 if(city.network.cash<price.cost)return bad('市库不足 · 需要 ¥'+format.format(price.cost));
 const pct=city.civic.budgets?.[type]??100,monthly=entryDef.monthly*pct/100;
 const name=entryDef.name,priceText='搬运 ¥'+format.format(price.handling)+'＋距离 ¥'+format.format(price.travel)+'（直线 '+format.format(price.distance)+' 米）；新建同类 ¥'+format.format(price.rebuild);
 const info=priceText+' · 原设施编号和 '+pct+'% 预算不变 · 养护 ¥'+format.format(monthly)+'／月';
 geometry.valid=true;geometry.parcels=occupied.map(lotFootprint);
 if(!full)return {ok:true,name,geometry,cost:price.cost,info};
 const moved=CivicRelocation.move(city.civic,id,loc);if(!moved)return bad('原设施编号重复或不再存在，迁移已停止');
 const changed=new Set(occupied.map(l=>l.id));
 if(changed.size){
  moved.lots=moved.lots.filter(l=>!changed.has(l.id));
  const used=new Set(moved.lots.map(l=>l.zoneId)),affected=new Set(occupied.map(l=>l.zoneId));
  moved.zones=moved.zones.filter(z=>!affected.has(z.id)||used.has(z.id));
 }
 const options=civicOptions(),comparison=CivicRelocation.compare(moved.lots,type,
  C.evaluate(city.civic,graph,options),C.evaluate(moved,graph,options));
 const {total,from,to,gains,losses,plus,minus}=comparison;
 geometry.impactMarks=minus;geometry.gainMarks=plus;
 const cutoff=gains>plus.length||losses>minus.length?'（地图仅标前 48 处／类）':'';
 const effects=total?'同一路网已开发地块直达覆盖 '+from+' → '+to+'／'+total+' · 新增覆盖 '+gains+'，失去覆盖 '+losses+
   '（达到 35% 记入；图上绿标新增、红标失去）'+cutoff:'当前没有可核对的已开发地块';
 return {ok:true,name,geometry,cost:price.cost,civic:moved,info:info+' · '+effects+'；这是普通市政设施的当前覆盖，不是下月预测。'};
}
function roadSectionOverlay(row,point){
 return {kind:'road-section',points:point?[point]:[],marks:point?[point]:[],width:2.4,
  ...(row?.ok?{paths:[{points:row.head,purpose:'section-before'},{points:row.tail,purpose:'section-after'}]}:{}),valid:!!row?.ok};
}
function roadSectionQuote(){
 const data=draft[0];if(!data)return null;
 const e=city.network.edges.find(q=>q.id===data.edge);
 if(!e)return {ok:false,reason:'此道路已改变；请重新点选。'};
 if(city.roadWorkWindow?.edge===e.id||incident.closed?.includes(e.id))return {ok:false,edge:e,reason:'此路正在关闭；等它恢复通行再分段。'};
 return N.quoteSection(city.network,e.id,data.meters);
}
function roadSectionPaint(){
 const status=$('road-section-summary'),distance=$('road-section-distance');
 if(!status||!distance)return null;
 const data=draft[0],q=roadSectionQuote();
 distance.disabled=!data||!!pending;
 $('road-section-review').disabled=!q?.ok||!!pending;
 $('road-section-reset').disabled=!data||!!pending;
 const current=q?.edge,length=current?N.length(current.pts):null;
 if(Number.isFinite(length))distance.max=Math.max(N.streetSectionMin,Math.floor((length-N.streetSectionMin)*10)/10);
 else distance.removeAttribute('max');
 if(distance!==document.activeElement)distance.value=data?data.meters.toFixed(1):'';
 const text=!q?'点道路选分段点；之后可按距原起点的沿路里程微调。':q.ok?
  q.edge.id+' · 起点侧 '+q.meters.toFixed(1)+' m · 终点侧 '+(q.len-q.meters).toFixed(1)+' m · ¥0 · 不会增加路侧停车位':q.reason;
 if(status.textContent!==text)status.textContent=text;
 status.classList.toggle('bad',!!q&&!q.ok);
 return q;
}
function roadSectionPick(p){
 const e=edgeAt(p);
 if(!e)return notify('请点选已有普通地面道路。',true);
 if(!N.streetSection(e))return notify('只可分段普通地面道路，不会在高架、隧道、高速或匝道上落点。',true);
 const at=N.sectionDistance(e,activeProject(p),activeProject);
 if(!at)return notify('无法读取已选道路的位置。',true);
 chooseRoadSection(e,at.distance);
}
function chooseRoadSection(e,arc){
 const meters=Math.round(arc*10)/10,q=N.quoteSection(city.network,e.id,meters);
 const sample=N.sample(e.pts,meters/e.len);
 draft=[{x:q.point?.x??sample.x,y:q.point?.y??sample.y,z:q.point?.z??sample.z,edge:e.id,meters}];strokeHistory=[];
 updatePreview();hintDraft();renderEditActions();
}
function roadSectionSet(v){
 if(pending||!draft.length||!Number.isFinite(v))return;
 const d=draft[0],e=city.network.edges.find(q=>q.id===d.edge);if(!e)return;
 const s=N.sample(e.pts,v/e.len);if(!s)return;
 draft=[{...d,x:s.x,y:s.y,z:s.z,meters:v}];strokeHistory=[];updatePreview();
}
function roadSectionReview(){
 if(pending||!requireFullRoadView())return;
 const q=roadSectionQuote();
 if(!q?.ok)return notify(q?.reason||'请先选分段点',true);
 const trial=structuredClone(city),result=N.sectionStreet(trial.network,q.edge.id,q.meters);
 if(!result.ok)return notify(result.reason,true);
 const reachable=city.network.buses.filter(x=>!x.broken),lost=reachable.filter(x=>trial.network.buses.find(b=>b.id===x.id)?.broken);
 if(lost.length)return notify('分段将暂停 '+lost.map(x=>x.id).join('、')+'；没有更改道路。',true);
 PW.applyRoadEdit(trial.publicWorks,trial.network,{splits:result.splits});
 const note='可独立改造或维修 '+result.ids.join('、')+' · '+q.meters.toFixed(1)+' + '+(q.len-q.meters).toFixed(1)+' m · 不重铺路面；保留路况、养护顺序、原路口规则及在运营的公交线路';
 beginPlan(trial,result,{...roadSectionOverlay(q,q.point),sectionDraft:draft.slice()},'分段现有地面道路','roadSection',note);
}
function roadUpgradeQuote(edge){
 const q=N.quoteUpgrade(city.network,edge.id,opts);
 const geometry={kind:'upgrade',points:q.flip?[...edge.pts].reverse():edge.pts,
  width:q.width||N.crossSection(edge).width,arrow:!!q.profile?.oneway,valid:q.ok};
 if(!q.ok)return {...q,geometry};
 const access=checkBuildAccess('upgrade',geometry,city);
 if(!access.ok)return {...q,...access,geometry:{...geometry,valid:false}};
 if(q.width>q.oldWidth){
  const geo=terrainRoad(edge.pts,q.profile,q.width);
  if(!geo.ok)return {...q,...geo,geometry:{...geometry,valid:false}};
  // The already paved envelope is assumed safe. Only newly touched
  // structures veto widening, including parking, grid and all schools.
  const permanent=earthOptions().buildings.filter(x=>!x.zoneId).concat(
   city.grid.sites.map(x=>({...x,...GR.TYPES[x.kind]})),
   campusAssets().map(x=>({...x,...CL.ASSETS[x.kind||x.type]})));
  const unique=permanent.map((x,i)=>({...x,id:'facility'+i}));
  const blocked=Z.wideningContacts(unique,edge.pts,q.oldWidth,q.width);
  if(blocked.length)return {...q,ok:false,reason:'加宽会占用 '+blocked.length+' 处已建设施；请选较窄断面或先迁移设施',geometry:{...geometry,valid:false}};
 }
 const lots=Z.wideningContacts(city.civic.lots,edge.pts,q.oldWidth,q.width);
 const after={...edge,...q.profile};
 const flow=x=>x.oneway?'单行':'双向';
 const directions=flow(edge)!==flow(after)?' · '+flow(edge)+' → '+flow(after):q.flip?' · 反转单行方向':'';
 const busCount=N.crossSection(after).busOffsets.length,beforeBus=N.crossSection(edge).busOffsets.length;
 const bus=busCount!==beforeBus?' · 公交专用 '+beforeBus+' → '+busCount+' 条':'';
 const profile=edge.lanes+' → '+after.lanes+' 车道 · '+edge.speed+' → '+after.speed+' km/h';
 const info=profile+directions+bus+' · '+(q.width===q.oldWidth?'宽度不变':q.oldWidth.toFixed(1)+' → '+q.width.toFixed(1)+' m');
 return {...q,geometry,lots,info};
}
function upgradeRoad(edge){
 const quote=roadUpgradeQuote(edge);
 if(!quote.ok){preview=quote.geometry;return notify(quote.reason,true);}
 const trial=structuredClone(city),upgraded=N.upgrade(trial.network,edge.id,opts);
 if(!upgraded.ok)return notify(upgraded.reason,true);
 PW.applyRoadEdit(trial.publicWorks,trial.network,{retained:[edge]});
 if(quote.lots.length){
  const remove=new Set(quote.lots.map(x=>x.id));
  trial.civic.lots=trial.civic.lots.filter(l=>!remove.has(l.id));
  const surviving=new Set(trial.civic.lots.map(l=>l.zoneId));
  trial.civic.zones=trial.civic.zones.filter(z=>surviving.has(z.id));
 }
 beginPlan(trial,upgraded,quote.geometry,quote.flip?'反转单行方向':'道路改造','upgrade',
   quote.info+' · 保留既有路况与养护优先级'+(quote.flip?' · 无效转向规则将移除':''));
}
function splitPathFollowing(a,b){let e=city.network.edges.find(x=>x.id===a.edge&&x.id===b.edge);if(!e)return [a,b];let sign=a.pos<=b.pos?1:-1;if(sign>0)return [a,...e.pts.slice(Math.floor(a.pos)+1,Math.ceil(b.pos)),b];return [a,...e.pts.slice(Math.floor(b.pos)+1,Math.ceil(a.pos)).reverse(),b]}
function legalPolygon(poly){
 if(poly.some(q=>!onLand(q)))return false;
 const min=Math.max(0,Math.floor(Math.min(...poly.map(q=>q.y))/10)*10),max=Math.max(...poly.map(q=>q.y));
 // Reject any polygon touching sampled river at its boundary or interior.
 for(let j=0;j<poly.length;j++){let a=poly[j],b=poly[(j+1)%poly.length],k=Math.ceil(N.dist(a,b)/5);for(let i=1;i<k;i++)if(!onLand(N.mix({...a,z:0},{...b,z:0},i/k)))return false;}
 for(let y=min;y<=max;y+=10)if(inPoly({x:N.river(y),y},poly))return false;
 return true;
}
function inPoly(p,list){let hit=false;for(let i=0,j=list.length-1;i<list.length;j=i++){let a=list[i],b=list[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)hit=!hit}return hit}
const BATCH_LIMIT=24;
let draftGesture=null;
const continuousPlan=p=>p&&!['finance','land','research','balance'].includes(p.kind);
const roadStrokeOpen=()=>tool==='road'&&(!pending&&(draft.length>0||!!batch?.roadChain)||pending?.kind==='road'&&!!pending.nextRoadStart);
function endRoadStroke(){
 if(!roadStrokeOpen())return false;
 if(pending&&!adoptPending(false))return false;
 draftGesture=null;draft=[];strokeHistory=[];hover=null;
 if(batch)batch.roadChain=null;
 hintDraft();updatePreview();renderBatch();renderEditActions();
 notify('已结束当前画线；草图清单保留，未施工');
 return true;
}
$('edit-finish-road').onclick=()=>{if(endRoadStroke())canvas.focus({preventScroll:true});};
function queueDraftItem(item){
 if(!batch||batch.items.length>=BATCH_LIMIT)return false;
 const {trial,before,...entry}=item;
 const prev=batch.roadChain;
 batch.redos=[];batch.items.push({...entry,prior:batch.world});batch.world=trial;batch.located=null;
 const origin=entry.geometry.points?.[0],tail=entry.nextRoadStart;
 batch.roadChain=entry.kind==='road'&&origin&&tail?
  {origin:prev&&N.dist(prev.tail,origin)<2?prev.origin:origin,tail}:null;
 clearBatchQuestion();syncBatchGhosts();clearBuildSelection();$('batch-discard').textContent='退出／放弃';
 queueMicrotask(updateBatchScene);
 return true;
}
function adoptPending(paint=true){
 const p=pending;
 if(!continuousPlan(p)||batch||!checkCanSave())return false;
 pending=null;batch=variantAPI.newPlan(city,sceneWorld);
 $('plan-review').hidden=true;$('plan-continue-road').hidden=true;
 queueDraftItem(p);
 if(paint)updateBatchScene();
 return true;
}
function finishDraftAtOrigin(p){
 const hasRoad=pending?.kind==='road'||batch?.roadChain;
 const chain=hasRoad?(batch?.roadChain?.origin||pending?.geometry?.points?.[0]):null;
 const supports=tool==='road'||['bus','line','district','frontage'].includes(tool)
  ||utilityWaypoints()||tool==='parkLife'&&opts.parkMode==='path';
 const origin=supports&&(chain||draft[0]);
 // A two-point tool can still select an endpoint near its start. Only
 // capture taps inside its visible start marker, not an arbitrary double tap.
 const radius=Math.max(4,Math.min(12,10/camera.zoom));
 if(!origin||!Number.isFinite(origin.x)||N.dist(p,origin)>radius){draftGesture=null;return false;}
 const now=performance.now();
 if(!draftGesture||draftGesture.tool!==tool||N.dist(draftGesture.origin,origin)>1||now-draftGesture.at>520){
  draftGesture={tool,origin,at:now};
  notify('再点一次起点，结束这一笔（不会施工）');
  return true;
 }
 draftGesture=null;
 if(roadStrokeOpen()&&!usingSwitchback())return endRoadStroke();
 if(pending?.kind==='road'&&!adoptPending(false))return true;
 if(!chain&&draft.length>=(tool==='district'?3:2)&&
  (['bus','line','district'].includes(tool)||usingSwitchback()||utilityWaypoints()
   ||tool==='frontage'&&opts.frontageMode==='waypoints'||tool==='parkLife'&&opts.parkMode==='path')){
  finish();
  if(draft.length&&!pending)renderEditActions();
 }else{
  draft=[];strokeHistory=[];hover=null;if(batch)batch.roadChain=null;
  hintDraft();updatePreview();renderEditActions();notify('已结束这一笔；已加入的草图还在，未施工');
 }
 return true;
}
function withBuildCity(fn){
 if(!batch||buildDepth)return fn();
 const live=city,net=effective;buildDepth++;
 city=batch.world;effective=null;
 try{return fn();}finally{city=live;effective=net;buildDepth--;}
}
function clearBuildSelection(){crossingFocus=null;crossingPair=null;driveProbe={ids:[],direction:'there'};strokeHistory=[];activeResult=null;activeProbe=null;bikeProof=null;accessProof=null;draft=[];hover=null;selected={};turnNode=null;turnEnter=null;turnPreview=null;}
const variantAPI=BlueprintAlternatives;
let batchVariants=null,variantDecision=null;
function captureVariantDrawing(){
 return {tool,opts:{...opts},draft,strokeHistory,selected,layer,pinnedRoadUpgrade,movingService,turnNode,turnEnter,turnPreview,
  driveProbe,surveyPoints,activeResult,activeProbe,bikeProof,bikeDirection,accessProof,accessChoice,crossingFocus,crossingPair};
}
function restoreVariantDrawing(d){
 // Share the current camera so differences stay in the same view. The
 // drawing/tool state, however, belongs to the selected proposal only.
 clearBuildSelection();pinnedRoadUpgrade=null;movingService=null;surveyPoints=[];crossingFocus=null;crossingPair=null;
 if(d){
  ({tool,draft,strokeHistory,selected,pinnedRoadUpgrade,movingService,turnNode,turnEnter,turnPreview,
    driveProbe,surveyPoints,activeResult,activeProbe,bikeProof,bikeDirection,accessProof,accessChoice,crossingFocus,crossingPair}=d);
  opts={...d.opts};setLayer(d.layer);
 }else if(tool==='serviceMove')tool='inspect';
}
function variantWork(key){
 if(!batchVariants)return {items:0,redo:0,points:0};
 const r=batchVariants[key];
 return variantAPI.work(r.plan,key===batchVariants.active?{draft}:r.drawing);
}
function variantWorkLabel(key){
 const a=variantWork(key);
 return variantAPI.name(key)+'：'+a.items+' 项'+(a.points?'／绘制 '+a.points+' 点':'')+(a.redo?'／可重做 '+a.redo+' 项':'');
}
function allowedVariantChange(){
 return batch&&!pending&&!modalOpen();
}
function createAlternative(copy){
 if(!allowedVariantChange()||batchVariants)return;
 if(copy&&!variantAPI.hasWork(batch,{draft}))return;
 clearBatchQuestion();
 const aDrawing=captureVariantDrawing(),bDrawing=copy?structuredClone(aDrawing):null;
 batchVariants={active:'A',A:{plan:batch,drawing:aDrawing},B:{plan:variantAPI.fork(batch,city,sceneWorld,copy),drawing:bDrawing}};
 $('batch-compare').open=true;
 selectVariant('B');
}
function selectVariant(key){
 if(!allowedVariantChange()||!batchVariants||!['A','B'].includes(key)||key===batchVariants.active)return;
 clearBatchQuestion();
 batchVariants[batchVariants.active].drawing=captureVariantDrawing();
 const chosen=batchVariants[key];
 batchVariants.active=key;batch=chosen.plan;
 restoreVariantDrawing(chosen.drawing);
 $('batch-discard').textContent='退出／放弃';syncBatchGhosts();updateBatchScene();renderDetails();
 notify('当前编辑 '+variantAPI.name(key)+'；另一方案仍保留');$('batch-variant-'+key.toLowerCase()).focus({preventScroll:true});
}
function renderBatchVariants(){
 const start=$('batch-compare-start'),tabs=$('batch-variant-tabs'),comparison=$('batch-compare');
 start.hidden=!batch||!!batchVariants;tabs.hidden=comparison.hidden=!batchVariants;
 $('batch-copy-b').disabled=!batch||!variantAPI.hasWork(batch,{draft});
 if(!batchVariants)return;
 const rows=['A','B'].map(key=>{
  const v=batchVariants[key],active=batchVariants.active===key,q=variantAPI.summary(city,v.plan);
  const btn=$('batch-variant-'+key.toLowerCase());btn.setAttribute('aria-pressed',String(active));btn.textContent=variantWorkLabel(key);
  if(v.plan.impactWorld!==v.plan.world){
   v.plan.impactWorld=v.plan.world;
   v.plan.impact=v.plan.items.some(x=>x.transportChange)?transitImpact(city,v.plan.world):[];
  }
  const row=document.createElement('div'),head=document.createElement('strong'),detail=document.createElement('small');
  head.textContent=variantAPI.name(key)+(active?' · 当前':'');
  const delta=q.roadDelta>0?'+'+q.roadDelta:String(q.roadDelta);
  const impacts=v.plan.impact||[],paused=impacts.filter(x=>x.change==='paused').length;
  detail.textContent='费用 ¥'+format.format(q.spent)+' · 余额 ¥'+format.format(q.balance)+'；道路净变化 '+delta+' m；腾出 '+q.vacant+' 块空地、'+q.built+' 块已开发地；线路结构变化 '+impacts.length+' 条'+(paused?'（'+paused+' 条停运）':'');
  row.append(head,detail);return row;
 });
 $('batch-compare-rows').replaceChildren(...rows);
}
function hasAlternateWork(){
 if(!batchVariants)return false;
 const key=variantAPI.other(batchVariants.active),v=batchVariants[key];
 return variantAPI.hasWork(v.plan,v.drawing);
}
function hasBatchWork(){
 return !!batch&&(variantAPI.hasWork(batch,{draft})||hasAlternateWork());
}
function requestBatchCommit(){
 if(!batch?.items.length||modalOpen()||!requireFullRoadView())return;
 if(draft.length){notify('还有未完成的绘制，先完成或按 Esc 收起这笔',true);return;}
 if(!hasAlternateWork())return commitBatch();
 const key=batchVariants.active,other=variantAPI.other(key),q=variantAPI.summary(city,batch);
 variantDecision={key,plan:batch,world:batch.world};
 $('batch-switch-commit-text').textContent='仅施工 '+variantAPI.name(key)+' 的 '+q.items+' 项、费用 ¥'+format.format(q.spent)+'。成功后会放弃未施工的 '+variantWorkLabel(other)+'；失败会保留两份方案。';
 $('batch-switch-commit-error').textContent='';$('batch-switch-commit-apply').textContent='仅施工 '+variantAPI.name(key);
 $('batch-switch-commit').showModal();$('batch-switch-commit-cancel').focus();
}
function commitBatch(){
 if(!batch?.items.length||draft.length||!requireFullRoadView())return false;
 const p=batch,before=city;
 if(!saveConstruction(p.world)){notify(saveError,true);return false;}
 batch=null;batchVariants=null;city=p.world;clearBuildSelection();renderBatch();refresh();
 addConstructionStep(before,city,{label:'批量施工 '+p.items.length+' 项',kind:'batch',kinds:p.items.map(x=>x.kind)});
 showTools();updatePreview();notify('已一次施工 '+p.items.length+' 项 · 本月生效');
 return true;
}
$('batch-blank-b').onclick=()=>createAlternative(false);
$('batch-copy-b').onclick=()=>createAlternative(true);
$('batch-variant-a').onclick=()=>selectVariant('A');
$('batch-variant-b').onclick=()=>selectVariant('B');
$('batch-switch-commit-cancel').onclick=()=>$('batch-switch-commit').close();
$('batch-switch-commit').addEventListener('close',()=>{
 variantDecision=null;
 if(batch)$('batch-commit').focus({preventScroll:true});else canvas.focus({preventScroll:true});
});
$('batch-switch-commit-apply').onclick=()=>{
 const d=variantDecision;
 if(!d||batchVariants?.active!==d.key||batch!==d.plan||batch.world!==d.world){
  $('batch-switch-commit-error').textContent='施工方案已变化，请返回并重新确认。';return;
 }
 if(commitBatch())$('batch-switch-commit').close();
 else $('batch-switch-commit-error').textContent=saveError||'无法施工，两份方案已保留。';
};
function batchProjectionPoints(items){
 const coords=items.flatMap(({geometry:g})=>[
  ...(g.points||[]),...(g.strips||[]).flat(),...(g.parcels||[]).flat(),...(g.paths||[]).flatMap(x=>x.points||x)
 ]).filter(x=>x&&Number.isFinite(x.x)&&Number.isFinite(x.y));
 return coords.slice(0,24000);
}
function fitBatchGeometry(items){
 const p=batchProjectionPoints(items);
 if(!p.length)return false;
 const xs=p.map(x=>x.x),ys=p.map(x=>x.y),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
 const x=(x0+x1)/2,y=(y0+y1)/2;
 if(mode3d){
  renderer3d.camera.x=x;renderer3d.camera.y=y;
  renderer3d.camera.distance=N.clamp(305+Math.max(x1-x0,y1-y0)*1.6,305,1900);sync3dZoom();scenePreference();
 }else{
  const r=canvas.getBoundingClientRect(),zoom=N.clamp(Math.min(r.width/(x1-x0+90),r.height*.60/(y1-y0+90)),.26,2);
  camera={x,y:y+r.height*.12/zoom,zoom};
 }
 lastSignature='';return true;
}
function batchSelect(index){
 if(!batch)return;
 batch.located=Number.isInteger(index)?index:null;
 const items=batch.located===null?batch.items:[batch.items[index]].filter(Boolean);
 if(!fitBatchGeometry(items))return notify('这些蓝图项没有地图位置',true);
 syncBatchGhosts();
 for(const el of $('batch-items').querySelectorAll('[data-locate]'))el.setAttribute('aria-pressed',String(+el.dataset.locate===batch.located));
 if(batch.located===null)notify('地图已适合整批蓝图');else notify('已定位 '+(index+1)+' · '+batch.items[index].title);
}
function syncBatchGhosts(){
 if(!batch)return;
 batch.ghosts=batch.items.map((v,i)=>i===batch.located?{...v.geometry,highlighted:true}:v.geometry);
 lastSignature='';
}
function clearBatchQuestion({focus=false}={}){
 const previous=batch?.rollbackFrom;if(batch)batch.rollbackFrom=null;
 $('batch-rollback').hidden=true;$('batch-operations').inert=false;
 if(focus&&Number.isInteger(previous))$('batch-items').querySelector('[data-rollback="'+previous+'"]')?.focus({preventScroll:true});
}
function requestBatchRollback(index){
 if(!requireFullRoadView())return;
 if(!batch||!batch.items[index])return;
 if(draft.length)return notify('还有未完成的绘制，先完成或撤回这一笔',true);
 batch.rollbackFrom=index;
 const n=batch.items.length-index,code=index+1;
 $('batch-rollback-text').textContent='从第 '+code+' 项起撤回 '+n+' 项？后续工程可能依赖它，因此会一起撤回；随后可按原顺序重做。';
 $('batch-rollback').hidden=false;$('batch-operations').inert=true;
 $('batch-rollback-cancel').focus({preventScroll:true});
}
function rollbackBatchFrom(index){
 if(!requireFullRoadView())return false;
 if(!batch||!batch.items[index])return false;
 if(draft.length){notify('还有未完成的绘制，先完成或撤回这一笔',true);return false;}
 const count=batch.items.length-index;
 batch.roadChain=null;draftGesture=null;
 const first=batch.items[index];
 while(batch.items.length>index){
  const last=batch.items.pop();batch.redos.push({entry:last,after:batch.world});batch.world=last.prior;
 }
 batch.located=null;clearBatchQuestion();syncBatchGhosts();
 clearBuildSelection();$('batch-discard').textContent='退出／放弃';updateBatchScene();
 notify(count===1?'已撤回：'+first.title:'已撤回 '+count+' 项，可以按原顺序重做');
 return true;
}
const batchMobileLayout=matchMedia('(max-width: 570px)');
function syncBatchDock(){
 const panel=$('batch-review'),dock=$('mobile-batch-dock');
 if(batchMobileLayout.matches){if(panel.parentElement!==dock)dock.append(panel);}
 else if(panel.parentElement===dock)$('plan-review').before(panel);
 dock.hidden=!batchMobileLayout.matches||!batch;
 if(dock.hidden)dock.dataset.expanded='false';
 const expanded=dock.dataset.expanded==='true';
 $('mobile-batch-toggle').setAttribute('aria-expanded',String(expanded));
 $('mobile-batch-toggle').querySelector('b').textContent=expanded?'收起':'查看／确认';
}
$('mobile-batch-toggle').onclick=()=>{
 const dock=$('mobile-batch-dock');
 dock.dataset.expanded=String(dock.dataset.expanded!=='true');
 syncBatchDock();
};
batchMobileLayout.addEventListener('change',syncBatchDock);
function transitImpact(before,after){
 if(!(before.network.buses.length+after.network.buses.length+before.transit.lines.length+after.transit.lines.length))return [];
 return TransitImpact.compare(before,after,world=>transitOpts(world.network));
}
function paintTransitImpact(id,rows){
 const out=$(id);out.hidden=!rows.length;
 out.querySelector('ul').replaceChildren(...rows.slice(0,8).map(q=>{
  const li=document.createElement('li');li.dataset.change=q.change;li.textContent=TransitImpact.describe(q);return li;
 }));
 if(rows.length>8){const more=document.createElement('li');more.textContent='另有 '+(rows.length-8)+' 条线路变化';out.querySelector('ul').append(more);}
}
function renderBatch(){
 const enabled=!!batch;
 syncBatchDock();
 $('batch-toggle').setAttribute('aria-pressed',String(enabled));
 $('batch-toggle').textContent='草图清单';
 $('batch-review').hidden=!enabled;
 for(const id of ['step','auto','budget','economy','files','menu-files'])$(id).disabled=enabled;
 if(!enabled){paintTransitImpact('batch-transit-impact',[]);clearBatchQuestion();$('batch-discard').textContent='退出／放弃';renderBatchVariants();return;}
 if(batch.impactWorld!==batch.world){
  batch.impactWorld=batch.world;batch.impact= batch.items.some(x=>x.transportChange)?transitImpact(city,batch.world):[];
 }
 paintTransitImpact('batch-transit-impact',batch.impact||[]);
 const cost=city.network.cash-batch.world.network.cash,redo=batch.redos.length;
 $('mobile-batch-status').textContent=batch.items.length+' 项 · ¥'+format.format(cost);
 $('batch-total').textContent=batch.items.length+' 项待施工 · 费用 ¥'+format.format(cost)+' · 预计市库 ¥'+format.format(batch.world.network.cash);
 $('batch-detail-summary').textContent=batch.items.length?'施工清单 · '+batch.items.length+' 项':'施工清单 · 尚未添加工程';
 $('batch-review-note').textContent='未施工、未扣款、月份暂停'+(batch.roadChain&&tool==='road'?' · 点下一处续画，或选「结束画线」':'')+(redo?' · 可重做 '+redo+' 项':'');
 $('batch-fit').disabled=!batchProjectionPoints(batch.items).length;
 $('batch-items').replaceChildren(...batch.items.map((p,i)=>{
  const li=document.createElement('li'),text=document.createElement('div'),title=document.createElement('b'),detail=document.createElement('small'),actions=document.createElement('span');
  title.textContent=(i+1)+'. '+p.title;detail.textContent='¥'+format.format(p.cash)+(p.info?' · '+p.info:'')+(p.impact?.length?' · '+TransitImpact.describe(p.impact[0])+(p.impact.length>1?'（共 '+p.impact.length+' 条）':''):'');text.append(title,detail);
  const locate=document.createElement('button');locate.type='button';locate.dataset.locate=i;locate.textContent='定位';locate.setAttribute('aria-label','定位第 '+(i+1)+' 项 '+p.title);locate.setAttribute('aria-pressed',String(i===batch.located));locate.disabled=!batchProjectionPoints([p]).length;locate.onclick=()=>batchSelect(i);
  const cut=document.createElement('button');cut.type='button';cut.dataset.rollback=i;cut.textContent='从此撤回';cut.setAttribute('aria-label','从第 '+(i+1)+' 项起撤回');cut.onclick=()=>requestBatchRollback(i);
  actions.append(locate,cut);li.append(text,actions);return li;
 }));
 for(const id of ['batch-undo','batch-commit'])$(id).disabled=!batch.items.length;
 $('batch-redo').disabled=!redo;renderBatchVariants();
}
const EDIT_REASONS={changed:'当前城市相关数据已改变',contextMismatch:'不能跨地图或游戏模式操作',month:'不能撤销过去月份',cash:'现金已变化',stale:'历史已更新',empty:'没有可操作的记录',conflict:'施工数据已改变'};
function strokeUndo(redo){
 if(redo){
  const item=strokeHistory.pop();if(!item||item.tool!==tool)return false;
  draft.push(item.value);
 }else{
  if(!draft.length)return false;
  strokeHistory.push({tool,value:draft.pop()});
 }
 hintDraft();updatePreview();renderEditActions();return true;
}
function redrawEdit(){
 showTools();updatePreview();hintDraft();renderEditActions();
}
function renderEditActions(){
 const h=CH.report(constructionHistory),u=$('edit-undo'),v=$('edit-redo'),status=$('edit-label');
 $('edit-finish-road').hidden=!roadStrokeOpen()||usingSwitchback();
 if(batchVariants){const key=batchVariants.active;$('batch-variant-'+key.toLowerCase()).textContent=variantWorkLabel(key);}
 else if(batch)$('batch-copy-b').disabled=!variantAPI.hasWork(batch,{draft});
 if(!u||!v||!status)return;
 u.disabled=!pending&&!draft.length&&!(batch?.items.length)&&!h.undo;
 v.disabled=!!pending||!(strokeHistory.length||batch?.redos?.length||!batch&&!draft.length&&h.redo);
 u.textContent=pending?'取消蓝图':draft.length?'撤回一点':batch?.items.length?'撤回蓝图项':'撤销';
 v.textContent=strokeHistory.length?'重做一点':batch?.redos?.length?'重做蓝图项':'重做';
 status.textContent=pending?'待审核，不会自动施工':draft.length?'画图中 · '+draft.length+' 点':batch?'批量蓝图 · '+batch.items.length+' 项':h.undoTop?.label?'本月：'+h.undoTop.label:h.redoTop?.label?'可重做：'+h.redoTop.label:'本月施工可撤销';
}
function saveConstruction(trial){
 editSaving=true;
 try{return save(trial);}finally{editSaving=false;}
}
function addConstructionStep(before,after,spec){
 if(!CH.record(constructionHistory,before,after,{...spec,month:after.month,contextId:systemContext}).ok)CH.clear(constructionHistory,'不可逆或范围过大');
 renderEditActions();
}
function reapplyBatchDraft(){
 if(!requireFullRoadView())return false;
 if(!batch?.redos?.length||draft.length)return false;
 const item=batch.redos.pop();batch.items.push(item.entry);batch.world=item.after;batch.located=null;clearBatchQuestion();syncBatchGhosts();
 clearBuildSelection();updateBatchScene();notify('已重做：'+item.entry.title);return true;
}
function applyConstruction(direction){
 if(!requireFullRoadView())return;
 const redo=direction==='redo';
 if(pending){if(!redo)endPlan(false);return;}
 if(strokeUndo(redo)){draftGesture=null;return;}
 if(batch){if(redo)reapplyBatchDraft();else $('batch-undo').click();return;}
 const plan=CH.quote(constructionHistory,direction,city,{contextId:systemContext});
 if(!plan.ok){notify(EDIT_REASONS[plan.reason]||'没有可用施工历史，或当前城市已变化',true);renderEditActions();return;}
 const result=CH.apply(constructionHistory,plan,city);
 if(!result.ok)return notify(EDIT_REASONS[result.reason]||'施工状态已变化，未应用',true);
 if(!saveConstruction(result.world))return notify(saveError,true);
 CH.commit(constructionHistory,plan,result.world);
 city=result.world;clearBuildSelection();refresh();redrawEdit();
 notify((redo?'已重做 · ':'已撤销 · ')+plan.label);
}
$('edit-undo').onclick=()=>applyConstruction('undo');
$('edit-redo').onclick=()=>applyConstruction('redo');
function updateBatchScene(){if(batch)batch.scene=withBuildCity(showWorld);renderBatch();showTools();updatePreview();if(layer==='progress')withBuildCity(renderProgress);}
function discardBatch(){
 batch=null;batchVariants=null;clearBuildSelection();renderBatch();showTools();updatePreview();
 notify('已退出批量蓝图，未扣款');
}
$('batch-toggle').onclick=()=>{
 if(pending){if(adoptPending())$('batch-review').scrollIntoView({block:'nearest'});return;}
 if(batch){$('batch-review').scrollIntoView({block:'nearest'});return;}
 if(!checkCanSave())return;
 if(serviceOps&&serviceOwner===city)city.transitService=serviceOps.snapshot();
 batch=variantAPI.newPlan(city,sceneWorld);renderBatch();showTools();updatePreview();
 notify('批量蓝图已打开。继续画路、摆设施，最后一次施工。');
};
$('batch-undo').onclick=()=>{if(batch?.items.length)rollbackBatchFrom(batch.items.length-1);};
$('batch-redo').onclick=()=>{if(draft.length)return notify('还有未完成的绘制，先完成或撤回这一笔',true);reapplyBatchDraft();};
$('batch-fit').onclick=()=>batchSelect(null);
$('batch-rollback-cancel').onclick=()=>clearBatchQuestion({focus:true});
$('batch-rollback-apply').onclick=()=>{
 const index=batch?.rollbackFrom;if(!Number.isInteger(index))return;
 if(rollbackBatchFrom(index))$('batch-redo').focus({preventScroll:true});
};
$('batch-discard').onclick=()=>{
 if(!batch)return;
 const confirm=batchVariants?'确认放弃两份方案':'确认放弃整批';
 if(hasBatchWork()&&$('batch-discard').textContent!==confirm){$('batch-discard').textContent=confirm;return;}
 discardBatch();
};
$('batch-commit').onclick=requestBatchCommit;
window.addEventListener('beforeunload',e=>{if(hasBatchWork()){e.preventDefault();e.returnValue='';}});
function beginPlan(trial,r,geometry,title,kind,info=''){
 if(!requireFullRoadView())return;
 // Direct report actions are not additional map placements. Never replace a
 // quoted draft with a stale live-world report action.
 if(pending){notify('已有待确认草图；回到地图可继续画，或先确认／撤回',true);return;}
 if(!r?.ok)return notify(r?.reason||'无法生成蓝图',true);
 if(city.roadWorkWindow&&kind!=='worksRepair'&&!RoadWorkWindow.normalize(city.roadWorkWindow,trial.network,trial.month))return notify('此路段正在封闭大修；须先在「道路养护与环卫」开放，再改动或拆除。',true);
 if(!['land','research','finance'].includes(kind)&&geometry.kind!=='erase'){const gate=checkBuildAccess(kind,geometry,trial);if(!gate.ok)return notify(gate.reason,true);}
 if(geometry.foundation){
  const f=foundation(geometry.foundation);if(!f.ok)return notify(f.reason,true);
 }
 const activeIds=new Set(trial.civic.lots.map(l=>l.id)),released=city.civic.lots.filter(l=>!activeIds.has(l.id));
 if(released.length){
  const built=released.filter(l=>l.level>0).length;
  if(kind==='road'){
   geometry={...geometry,demolitionFootprints:released.map(l=>({points:lotFootprint(l),built:l.level>0})),
    impactMarks:[...(geometry.impactMarks||[]),...released.filter(l=>l.level>0).map(({x,y})=>({x,y}))]};
  }
  info+=(info?' · ':'')+'腾出 '+released.length+' 块已划地块'+(built?'（将拆除 '+built+' 栋已开发建筑）':'（尚未开发）');
 }
 const transportChange=['road','roadSection','upgrade','erase','junction','track','station','line','bus'].includes(kind);
 const impact=transportChange?transitImpact(city,trial):[];
 const cash=city.network.cash-trial.network.cash;
 if(!batch&&kind!=='taxiDepot'&&serviceOps&&serviceOwner===city)trial.transitService=serviceOps.snapshot();
 const lastRoad=kind==='road'&&r.ids?.length?trial.network.edges.find(e=>e.id===r.ids.at(-1)):null;
 const nextRoadStart=lastRoad&&trial.network.nodes.find(n=>n.id===lastRoad.b);
 const p={trial,geometry:{...geometry,valid:true},title,kind,cash,info,transportChange,impact,nextRoadStart};
 if(batch){
  if(!queueDraftItem(p))return notify('一批最多 '+BATCH_LIMIT+' 项，请先确认或撤回',true);
  return notify('已加入草图 · '+title+(nextRoadStart?'；可从终点继续画，双击起点结束':''));
 }
 pending={...p,before:trafficBefore()};
 $('plan-continue-road').hidden=!nextRoadStart;
 $('plan-title').textContent='待确认 · '+title;
 $('plan-apply').textContent=kind==='finance'?'确认交易':'确认建设';
 $('plan-cost').textContent=(kind==='finance'?'市库变动 '+moneyBadge(-cash):'施工费用 ¥'+format.format(Math.max(0,cash)))+' · 预计余额 ¥'+format.format(trial.network.cash)+(info?' · '+info:'');
 paintTransitImpact('plan-transit-impact',impact);
 $('plan-review').hidden=false; $('build-guide').hidden=true;
 $('plan-flow-estimate').hidden=!geometry.signalNode&&!geometry.parkNode;
 $('plan-flow-estimate').disabled=false;$('plan-flow-result').hidden=true;$('plan-flow-result').textContent='';
 for(const id of ['step','auto','budget','economy','files'])$(id).disabled=true;
 for(const el of document.querySelectorAll(continuousPlan(pending)?'#actions button':'#tools button,#options input,#options select,#options button,#actions button'))el.disabled=true;
 notify('');placementOptions();updatePreview();renderEditActions();$('plan-apply').focus({preventScroll:true});
}
function endPlan(apply){
 if(!pending||apply&&!requireFullRoadView())return;const p=pending,prev=city;
 if(apply&&!saveConstruction(p.trial)){notify(saveError,true);return;}
 pending=null;strokeHistory=[];
 $('plan-review').hidden=true;
 for(const id of ['step','auto','budget','economy','files'])$(id).disabled=false;
 for(const el of document.querySelectorAll('#tools button'))el.disabled=false;
 if(apply){city=p.trial;draft=[];hover=null;selected={};refresh();if(['road','roadSection','bus','upgrade','erase','junction','active'].includes(p.kind))comparePlan(p.before);
  addConstructionStep(prev,city,{label:p.title,kind:p.kind});notify('已确认 · '+p.title);}

 else {draft=p.geometry.sectionDraft||p.geometry.switchbackDraft||p.geometry.utilityDraft||[];hover=null;notify('蓝图已取消，未扣款'+(draft.length?p.geometry.sectionDraft?' · 已保留分段点':' · 已保留可继续修改的线路拐点':''));}
 if(apply&&p.geometry.serviceMove){
  const id=p.geometry.serviceMove;movingService=null;movingSiteCache=null;tool='inspect';selected={service:id};
 }
 $('plan-continue-road').hidden=true;
 showTools();updatePreview();hintDraft();if(p.geometry.serviceMove)renderDetails();canvas.focus({preventScroll:true});
}
$('plan-apply').onclick=()=>endPlan(true);
$('plan-continue-road').onclick=()=>{if(adoptPending())notify('从终点继续画；整批确认前不施工');};
$('plan-cancel').onclick=()=>endPlan(false);
$('plan-flow-estimate').onclick=async()=>{
 const plan=pending,j=plan?.geometry.signalNode||plan?.geometry.parkNode;
 if(!j)return;
 const out=$('plan-flow-result'),btn=$('plan-flow-estimate'),net=effective||city.network;
 const descriptors=trips.filter(t=>t.kind!=='walker');
 const outbound=N.approaches(net,j).flatMap(e=>e.a===j?[[e.id,0]]:e.oneway?[]:[[e.id,1]]);
 const sig=city.signals,options={seed:17,maxVehicles:180,signal:true,profileMode:'high'};
 btn.disabled=true;out.hidden=false;
 out.textContent='正在用相同需求试跑。不会扣款或改写城市。';
 try{
  const scenarios=[Traffic.create(net,descriptors,{...options,signals:sig,parking:P.build(net,city.parking)}),
   Traffic.create(net,descriptors,{...options,signals:plan.trial.signals,parking:P.build(net,plan.trial.parking)})];
  let start=[],last=[],maxExit=[0,0],maxSpill=[0,0];
  for(let t=0;t<120;t+=2){
   if(pending!==plan)return;
   for(let i=0;i<2;i++)scenarios[i].step(2);
   if(t===28)start=scenarios.map(s=>s.stats());
   if(t>=30&&(t%6===0||t===118)){
    last=scenarios.map(s=>s.stats());
    last.forEach((s,i)=>{
     const q=outbound.reduce((a,[id,dir])=>a+(s.directions?.[id]?.[dir]?.queued||0),0);
     maxExit[i]=Math.max(maxExit[i],q);maxSpill[i]=Math.max(maxSpill[i],s.spillback);
    });
   }
   if(t%8===0)await new Promise(r=>setTimeout(r,0));
  }
  if(pending!==plan)return;
  const metrics=last.map((q,i)=>({
   offered:q.offered-start[i].offered,
   finished:q.completed-start[i].completed,
   wait:Math.round(q.waitSeconds+q.pendingSeconds-start[i].waitSeconds-start[i].pendingSeconds)
  }));
  const pair=(a,b)=>a+' → '+b;
  const summary='同城高峰试跑（预热 30 秒，观测 90 秒）：需求 '+pair(metrics[0].offered,metrics[1].offered)+'，完成 '+pair(metrics[0].finished,metrics[1].finished)+'，全城等候 '+pair(metrics[0].wait,metrics[1].wait)+' 车·秒；该路口下游最大队列 '+pair(maxExit[0],maxExit[1])+' 辆，回堵入口峰值 '+pair(maxSpill[0],maxSpill[1])+'。';
  const parking=last.every(s=>s.parking)?' 停车等候 '+pair(...last.map((q,i)=>Math.round(q.parking.wait-start[i].parking.wait)))+' 车·秒，成功停车 '+pair(...last.map((q,i)=>q.parking.served-start[i].parking.served))+' 辆。':'';
  const priority=plan.geometry.priorityPreview?(()=>{
   const delta=k=>pair(...last.map((q,i)=>Math.round((q.busPriority?.[j]?.[k]||0)-(start[i].busPriority?.[j]?.[k]||0))));
   return ' 路口 '+j+'：公交信号等候 '+delta('wait')+' 车·秒；额外绿灯 '+delta('grants')+' 次，延长窗口实际通过公交 '+delta('buses')+' 辆、其他车辆 '+delta('others')+' 辆。样本为零不代表不会触发。';
  })():'';
  out.textContent=summary+parking+priority+(metrics[1].offered===0?' 没有可抽样的出行。':maxExit[1]>maxExit[0]?' 注意：下游队列变长。':'');
 }catch(err){if(pending===plan)out.textContent='未能完成试跑；蓝图没有改动。';console.warn(err);}
 finally{if(pending===plan)btn.disabled=false;}
};

function finish(){if(!requireFullRoadView())return;return withBuildCity(()=>finishWork());}
function finishWork(){
 if(pending)return;
 if(usingSwitchback())return switchbackReview();
 if(tool==='parkLife'){
  const q=parkBuild(null,draft);if(!q.ok)return notify(q.reason,true);
  return beginPlan(q.tr,q,q.geometry,q.title,'parkLife',Math.round(q.length||0)+' 米 · 可与另一段步道相接');
 }
 if(tool==='frontage')return finishFrontage(draft);
 if(utilityWaypoints())return reviewUtility(draft,true);
 let r,geometry={points:[...draft],kind:tool};const trial=structuredClone(city);

 if(tool==='line'){
  r=T.addLine(trial.transit,{mode:opts.transitMode,stops:draft.map(x=>x.id)},transitOpts());
  if(r.ok)geometry.points=r.path;
 }else if(tool==='district'){
  r=D.add(trial.districts,{type:opts.districtType,points:draft},districtOpts());
  geometry.closed=true;
 }else if(tool==='bus'){
  const splits=[],stops=draft.map(p=>p.id??N.splitAt(trial.network,p,splits));
  if(stops.includes(null))return notify('有站点不在可用道路上',true);
  r=N.bus(trial.network,stops);
  if(r.ok){r.roadSplits=splits.length;if(splits.length)PW.applyRoadEdit(trial.publicWorks,trial.network,{splits});const bus=trial.network.buses.at(-1);geometry.points=bus.path.flatMap(v=>{const pts=trial.network.edges.find(e=>e.id===v.edge).pts;return v.reverse?[...pts].reverse():pts;});}
 }
 if(!r?.ok)return notify(r?.reason||'操作未完成',true);
 if(trial.network.cash<(r.cost||0))return notify('市库不足 · 需要 ¥'+format.format(r.cost),true);
 trial.network.cash-=r.cost||0;
 beginPlan(trial,r,geometry,tool==='district'?D.TYPES[opts.districtType].name:toolNames[tool],tool,tool==='bus'||tool==='line'?'开通后计运营费'+(r.roadSplits?' · 设站分段保留既有路况与养护优先级':''):tool==='district'?'产出受地段和交通影响':(r.lots?.length||0)+' 个规划地块');
}
const crossingTexts={
 junction:'真实共用道路节点；能否转向另看道路方向与路口规则。',
 separate:'立体分离；平面有交会，但不会因此接通。',
 tight:'没有共用节点，局部垂直间距低于现代施工门槛。旧存档不会被改动。',
 overlap:'同高度附近叠线、没有共同路口；属于遗留或未接通几何。',
 unlinked:'看起来同层交会，但没有共用路口。不能把它当成可通行连接。'
};
let crossingFocus=null,crossingPair=null,crossingRead=null;
function crossingText(v){const n=Math.abs(v)<.05?0:v;return (n>0?'+':'')+n.toFixed(1)+' m';}
function crossingData(){
 if(!crossingFocus)return null;
 const network=city.network;
 if(!crossingRead||crossingRead.network!==network||crossingRead.focus!==crossingFocus){
  const report=CrossingReview.scan(network,crossingFocus,crossingFocus.radius);
  crossingRead={network,focus:crossingFocus,report};
 }
 return crossingRead.report;
}
function paintCrossingSection(row,ground){
 const svg=$('crossing-section-svg');
 const NS='http://www.w3.org/2000/svg';svg.replaceChildren();
 const add=(name,attrs,text)=>{
  const n=document.createElementNS(NS,name);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);
  if(text)n.textContent=text;svg.append(n);
 };
 const levels=[row.lower.p.z,row.upper.p.z,ground],lo=Math.min(...levels)-5,hi=Math.max(...levels)+5;
 const h=z=>100-(z-lo)/(hi-lo)*80;
 add('title',{},'交会标高。上 '+crossingText(levels[1])+'，下 '+crossingText(levels[0])+'，地表 '+crossingText(ground));
 add('line',{x1:16,x2:270,y1:h(ground),y2:h(ground),stroke:'#82969e','stroke-dasharray':'5 4'});
 const m=(z,fill,start,end)=>add('line',{x1:start,x2:end,y1:h(z),y2:h(z),stroke:fill,'stroke-width':4,'stroke-linecap':'round'});
 m(levels[0],'#80c8fb',36,138);m(levels[1],'#f0c56d',136,242);
 add('text',{x:38,y:h(levels[0])-7,fill:'#bce8ff','font-size':11},'1 · '+crossingText(levels[0]));
 add('text',{x:144,y:h(levels[1])-7,fill:'#ffe1a0','font-size':11},'2 · '+crossingText(levels[1]));
 add('text',{x:18,y:116,fill:'#d5e1de','font-size':10},'标高以游戏模型为准 · 虚线为地表');
}
function showCrossingData(){
 const select=$('crossing-pair'),read=$('crossing-readout'),chart=$('crossing-section-svg'),status=$('crossing-status');
 if(!select)return null;
 const set=crossingData(),pairs=set?.pairs||[];
 // Preserve the selected pair across map redraws instead of rebuilding the
 // select during every pointer movement.
 if(select.crossingReport!==set){
  select.replaceChildren(...pairs.map(v=>new Option(v.lower.edge.id+'／'+v.upper.edge.id+' · '+(v.kind==='stack'?'叠线':'交会')+' · '+Math.round(v.point.x)+', '+Math.round(v.point.y),v.id)));
  select.crossingReport=set;
 }
 if(pairs.length&&pairs.some(v=>v.id===crossingPair))select.value=crossingPair;
 const row=pairs.find(v=>v.id===select.value)||pairs[0];
 crossingPair=row?.id||null;
 select.disabled=!row;$('crossing-locate').disabled=!row;$('crossing-reset').disabled=!crossingFocus;chart.toggleAttribute('hidden',!row);
 if(!row){
  status.textContent=crossingFocus?(set?.limited?'搜索受密集道路上限限制。请放大后点选更近的位置。':'附近没有普通、高架或地下道路的平面交会，请点地表投影位置。'):'点地图上相交的位置。这个工具不会施工、扣款或改变道路连接。';
  read.textContent='';return null;
 }
 const ground=F.height(city.terrain,landSurface,row.point),edge=v=>N.profiles[v.edge.profile]?.name||'道路';
 status.textContent='发现 '+pairs.length+' 组交会'+(set.limited?'（密集区域只列最近部分）':'')+(batch?' · 正在查看当前批量蓝图':'')+'。';
 read.textContent=(row.kind==='stack'?'叠线位置':'平面交会')+' · 1 '+edge(row.lower)+' '+row.lower.edge.id+' '+crossingText(row.lower.p.z)+'；2 '+edge(row.upper)+' '+row.upper.edge.id+' '+crossingText(row.upper.p.z)+
  '。地表 '+crossingText(ground)+'；路面垂直间距 '+row.gap.toFixed(1)+' m'+(row.kind==='stack'&&row.minGap+.05<row.gap?'（此处相邻叠线段最低 '+row.minGap.toFixed(1)+' m）':'')+'。'+crossingTexts[row.status]+(row.node?'节点 '+row.node+'。':'')+' 施工分层阈值 '+N.crossingRules.stack+' m；这里不是扣除桥板后的行车净空。';
 const tag=[row.id,ground,row.gap,row.lower.p.z,row.upper.p.z].join('/');
 if(chart.crossingTag!==tag){chart.crossingTag=tag;paintCrossingSection(row,ground);}
 return row;
}
function trafficBefore(){return {cross:trafficStats.cross,unserved:trafficStats.unserved,drivers:trafficStats.drivers,bus:trafficStats.busRiders,broken:(effective||city.network).buses.filter(b=>b.broken).length};}
function comparePlan(before){const after=trafficBefore();comparison='路网改动前 → 后：未通达 '+before.unserved+' → '+after.unserved+'，开车 '+before.drivers+' → '+after.drivers+'，乘公交 '+before.bus+' → '+after.bus+(before.broken!==after.broken?'，暂停线路 '+before.broken+' → '+after.broken:'')+'。';stats();}
const roadSwitch=RoadSwitchbacks;
let switchPointIndex=0,switchQuoteCache=null;
const usingSwitchback=()=>tool==='road'&&opts.shape==='switchback';
function switchPoint(p){return roadPoint(p,draft.length?opts.endZ:opts.startZ);}
function switchbackAdd(p){
 const q=switchPoint(p);
 if(draft.length>=roadSwitch.max)return notify('已达 '+roadSwitch.max+' 个落点。审核线路，或先撤回一点。',true);
 if(draft.length&&N.dist(draft.at(-1),q)<roadSwitch.minLeg)return notify('相邻点至少 '+roadSwitch.minLeg+' 米；原草稿仍保留。',true);
 draft.push(q);strokeHistory=[];switchPointIndex=draft.length-1;updatePreview();hintDraft();renderEditActions();
}
function switchbackReview(){
 if(!usingSwitchback()||pending||!requireFullRoadView())return;
 if(draft.length<2){notify('先点出起点和折返点。',true);return;}
 completeRoad(draft.at(-1));
}
function writeText(el,text){if(el.textContent!==text)el.textContent=text;}
function switchInfo(report){
 if(!report)return '';
 const f=v=>(v*100).toFixed(1)+'%';
 return '路线 '+Math.round(report.total)+' m · 最陡 '+f(report.peak)+'（上限 '+f(report.limit)+'） · 净升降 '+(report.elevation>=0?'+':'')+report.elevation.toFixed(1)+' m';
}
function paintSwitchback(){
 const node=$('switchback-node'),height=$('switchback-height'),apply=$('switchback-height-apply'),finish=$('switchback-review'),undo=$('switchback-undo');
 if(!node)return null;
 const q=draft.length>1?roadDraft(draft.at(-1)):null;
 const content=draft.map(p=>[p.x,p.y,p.z]).join('/');
 if(node.switchPoints!==content){
  node.switchPoints=content;
  node.replaceChildren(...draft.map((p,i)=>new Option('点 '+(i+1)+' · '+p.z.toFixed(1)+' m',String(i))));
  switchPointIndex=Math.min(switchPointIndex,Math.max(0,draft.length-1));
  if(draft[switchPointIndex]){node.value=String(switchPointIndex);height.value=draft[switchPointIndex].z;}
 }
 node.disabled=height.disabled=apply.disabled=!draft.length||!!pending;
 finish.disabled=draft.length<2||!!pending;undo.disabled=!draft.length||!!pending;
 const summary=$('switchback-summary'),planned=draft.length+'／'+roadSwitch.max+' 点';
 writeText(summary,[planned,switchInfo(q?.proof),q?(q.r.ok?'费用 ¥'+format.format(q.r.cost):q.r.reason+(Number.isFinite(q.r.cost)?' · 需 ¥'+format.format(q.r.cost):'')):'点地图加拐点；每次可以选择该点的标高。'].filter(Boolean).join(' · '));
 summary.classList.toggle('bad',!!q&&!q.r.ok);
 const leg=$('switchback-legs');
 if(leg.switchProof!==q?.proof){
  leg.switchProof=q?.proof;
  leg.replaceChildren(...(q?.proof?.legs||[]).map(x=>{
   const row=document.createElement('li');row.dataset.steep=String(x.above);
   row.textContent='点 '+x.index+'→'+(x.index+1)+' · '+Math.round(x.length)+' m · 高差 '+(x.rise>=0?'+':'')+x.rise.toFixed(1)+' m · 最陡 '+(x.peak*100).toFixed(1)+'%';
   return row;
  }));
 }
 return q;
}
let roadFault=null;
const roadFaultOptions=()=>[opts.profile,opts.shape,opts.startZ,opts.endZ,opts.snap,opts.roadBearing,opts.bus,opts.oneway].join('|');
function roadDraft(end){
 const [first,control]=draft;
 const guide=opts.shape==='curve'&&control?control:null;
 if(!usingSwitchback())return quoteRoadPoints(N.plan(first,end,guide),first,end,guide);
 const key=JSON.stringify([draft.map(p=>[p.x,p.y,p.z,p.node,p.edge,p.pos]),opts.profile,opts.oneway,opts.bus,city.network.cash]);
 if(switchQuoteCache?.world===city&&switchQuoteCache.terrain===city.terrain&&switchQuoteCache.key===key)return switchQuoteCache.quote;
 const plan=roadSwitch.plan(draft);let quote;
 if(!plan.ok)quote={r:plan,geometry:{kind:'road',points:draft.slice(),marks:draft.slice(),valid:false}};
 else{
  const profile=N.profiles[opts.profile],limit=terrainActive()?(profile.kind==='highway'?.08:profile.kind==='ramp'?.14:.12):.23;
  const proof=roadSwitch.profile(plan.legs,p=>terrainActive()?F.height(city.terrain,landSurface,p):0,limit);
  quote=quoteRoadPoints(plan.points,first,end,null);quote.proof=proof;quote.geometry.marks=draft.slice();
  quote.geometry.switchbackDraft=draft.slice();
  if(!quote.r.ok&&!quote.geometry.impactMarks.length&&proof.peak>limit+.002)quote.geometry.impactMarks=[proof.worst];
 }
 switchQuoteCache={world:city,terrain:city.terrain,key,quote};return quote;
}
function quoteRoadPoints(points,first,end,guide){
 const half=N.crossSection(N.profiles[opts.profile]).width*.5;
 const hit=points.some(p=>Math.abs(p.z||0)<2.5&&(parkedLand(p,half)||campusLand(p,half)||justiceLand(p,half)||careLand(p,half)||taxiAt(p)||industryAt(p)||socialAt(p)));
 const permit=checkBuildAccess('road',{kind:'road',points,width:half*2},city);
 const geo=permit.ok?terrainRoad(points,N.profiles[opts.profile],half*2):permit;
 const lockedSet=new Set(permit.locked||[]);
 const lockedTiles=lockedSet.size?progressMapTiles().filter(t=>lockedSet.has(t.id)).map(({id,x0,y0,x1,y1})=>({id,bounds:{x0,y0,x1,y1}})):[];
 const r=hit?{ok:false,reason:'道路与已建设施冲突，请改线；分区本身不会阻挡'}:!geo.ok?geo:N.check(city.network,points,opts,[first,end]);
 const hits=new Map((r.hits||[]).filter(h=>N.dist(h.p,first)>2&&N.dist(h.p,end)>2).map(h=>[Math.round(h.p.x)+':'+Math.round(h.p.y),h.p]));
 const split=new Map((r.overpasses||[]).map(h=>[Math.round(h.p.x)+':'+Math.round(h.p.y),h]));
 return {r,geometry:{points,lockedTiles,slope:geo.grade,overpasses:[...split.values()],impactMarks:r.obstruction?[r.obstruction.p]:[],kind:'road',control:guide,snapped:!!(end.node||end.edge||end.gate),arrow:!!(opts.oneway||N.profiles[opts.profile]?.oneway),junctions:[...hits.values()],width:N.crossSection(N.profiles[opts.profile]).width,valid:r.ok}};
}
function roadPackageFor(trial,geometry,option,zone,roadCost){
 const reject=reason=>({ok:false,reason:'施工包未生成：'+reason+'。可改线，或切回「只修路」；未扣款。'});
 if(!Object.hasOwn(C.ZONES,zone))return reject('用地类型无效');
 if((N.profiles[opts.profile]?.kind||'road')!=='road'||geometry.points.some(p=>Math.abs(p.z||0)>.65||N.water(p)))return reject('只支持陆地上的普通地面道路');
 const evidence=FrontageReview.evidence(),roadset=N.mapRoads(trial.network);
 const layout=C.zoneFrontage(trial.civic,{type:zone,points:geometry.points,depth:40,side:'both',density:2},roadset,zoningOptions(evidence,trial));
 if(!layout.ok||!layout.lots.length)return reject('没有合规的临街空地');
 if(trial.network.cash<layout.cost)return reject('沿街分区资金不足');
 trial.network.cash-=layout.cost;
 const lines=[];
 if(option==='full'){
  const permit=checkBuildAccess('utility',{kind:'line',points:geometry.points,width:2},trial);
  if(!permit.ok)return reject(permit.reason);
  const before=utilityScenario(city).results;
  for(const type of ['water','power']){
   const q=U.add(trial.utilities,{type,points:geometry.points,budget:trial.network.cash});
   if(!q.ok)return reject(U.TYPES[type].caption+'：'+q.reason.replace(/[。.]$/,''));
   trial.network.cash-=q.cost;
   lines.push({points:q.points,cost:q.cost,purpose:'package-'+type,id:q.id,type});
  }
  const after=utilityScenario(trial).results;
  if(layout.lots.some(l=>['water','power'].some(type=>(after.lots[l.id]?.[type]||0)<.25)))return reject('新增地块未全部接通有效水电，请把新路接到有供给的既有干线');
  const legacy=C.evaluate(city.civic,N.mapRoads(city.network));
  for(const lot of trial.civic.lots){
   if(!legacy.lots[lot.id])continue;
   for(const type of ['water','power']){
    const baseline=U.isManaged(city.utilities,type)?before.lots[lot.id]?.[type]:legacy.lots[lot.id][type];
    if((baseline||0)>=.25&&(after.lots[lot.id]?.[type]||0)<.25)return reject('施工后会使既有地块失去稳定水电，请分开规划');
   }
  }
 }
 geometry.parcels=layout.lots.map(lotFootprint);
 geometry.paths=[...(geometry.paths||[]),...lines];
 const utilityCost=lines.reduce((n,l)=>n+l.cost,0);
 const money=n=>'¥'+format.format(n);
 return {ok:true,detail:'道路 '+money(roadCost)+' · '+layout.lots.length+' 块'+labels[zone]+' '+money(layout.cost)+(lines.length?' · 水电 '+money(utilityCost)+'，新增地块均达供水供电门槛':'')};
}
function completeRoad(end){
 const {r,geometry:quotedGeometry,proof}=roadDraft(end),geometry={...quotedGeometry};
 if(!r.ok){
  if(usingSwitchback()){updatePreview();return notify(r.reason+'；草稿仍保留',true);}
  roadFault=r.obstruction||geometry.lockedTiles?.length?{start:draft[0],control:draft[1],network:city.network,options:roadFaultOptions(),geometry,reason:r.reason}:null;
  updatePreview();return notify(r.reason,true);
 }
 roadFault=null;
 const trial=structuredClone(city);
 const result=N.add(trial.network,geometry.points,opts,[draft[0],end]);
 if(result.ok){
  PW.applyRoadEdit(trial.publicWorks,trial.network,{fresh:result.ids,splits:result.splits});
  constructionLots(trial,{points:geometry.points,clearance:geometry.width/2+.25});
 }
 let packageLine='';
 if(result.ok&&opts.roadPackage!=='off'){
  const group=roadPackageFor(trial,geometry,opts.roadPackage,opts.roadPackageZone,city.network.cash-trial.network.cash);
  if(!group.ok)return notify(group.reason,true);
  packageLine=group.detail;
 }
 const grade=geometry.points.at(-1).z-geometry.points[0].z;
 const info=Math.round(N.length(geometry.points))+' m'+(geometry.slope?' · 地形纵坡 '+Math.round(geometry.slope*100)+'%':'')+(Math.abs(grade)>.5?' · 高差 '+(grade>0?'+':'')+Math.round(grade)+' m':'')+(geometry.junctions.length?' · 接入 '+geometry.junctions.length+' 处路口':'')+(geometry.overpasses.length?' · '+geometry.overpasses.length+' 处立体交叉（不接通）':'');
 const connections=roadAnchor(draft[0])+' → '+roadAnchor(end);
 const angle=proof?draft.length+' 个控制点 · '+switchInfo(proof):roadAngles(draft[0],end,end.alignment);

 const surface=result.ids?.length?' · '+result.ids.length+' 段新铺路面 100 分，常规养护'+(result.splits.length?' · '+result.splits.length+' 处既有路段分段保留路况与养护优先级':''):'';
 beginPlan(trial,result,geometry,(packageLine?'道路配套施工包 · ':proof?'铺设多点山路 · ':'铺设 ')+N.profiles[opts.profile].name,'road',info+' · '+connections+' · '+angle+surface+(packageLine?' · '+packageLine:''));
}
function nearestAt(list,p,r=18){return list.filter(s=>Number.isFinite(s.x)&&N.dist(s,p)<r/camera.zoom).sort((a,b)=>N.dist(a,p)-N.dist(b,p))[0];}
function nearestPolyline(list,p,r=16){
 let best=null,d=r/camera.zoom;
 for(const l of list)for(let k=1;k<l.points.length;k++){const a=l.points[k-1],b=l.points[k],dx=b.x-a.x,dy=b.y-a.y,t=N.clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1),q=Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);if(q<d){d=q;best=l;}}
 return best;
}
function trackPoint(p){
 const candidates=city.transit.tracks.filter(t=>t.mode===opts.trackMode).flatMap(t=>[t.points[0],t.points.at(-1)]).concat(city.transit.stations.filter(s=>T.FACILITIES[s.type]?.mode===opts.trackMode),T.gates(transitOpts()).filter(g=>g.mode===opts.trackMode));
 const q=nearestAt(candidates,p,20);
 return {x:q?.x??p.x,y:q?.y??p.y,z:opts.trackMode==='metro'?-12:(!draft.length?opts.trackStart:opts.trackEnd)};
}
function parkingHit(p){
 return city.parking.lots.find(l=>{
  const v=P.LOTS[l.type];return insideSite(p,l,v.w,v.h,5/camera.zoom);
 });
}
function parkingCandidate(p){
 const occupied=[...city.civic.services,...city.transit.stations,...city.education.sites,...city.justice.sites,...city.care.sites,...city.social.sites.map(q=>({...q,w:R.TYPES[q.type].width,h:R.TYPES[q.type].depth})),...(city.transitService.taxiDepots||[])];
 return P.validate(city.parking,city.network,p,opts.parkingType,onLand,occupied);
}
function parkingOutline(p,spec){return padShape(p,spec.w,spec.h);}
function parkingAllocationText(a){
 return a.shared?a.spots+' 位共用':'普通 '+a.ordinary+' 位 · 换乘专用 '+a.transfer+' 位';
}
function parkingReserveQuote(lot){
 const share=opts.parkingShare==='shared'?null:P.reservedShare(Number(opts.parkingShare));
 const before=P.allocations(lot),after=P.allocations({...lot,transferShare:share});
 const recent=city.workMobility.lots.find(x=>x.id===lot.id);
 return {share,before,after,history:recent?'最近月结：'+recent.commuters+' 人，换乘同时占 '+recent.peak+' 位。':city.workMobility.month?'最近月结没有换乘者使用此场。':'尚无此场的通勤结算。'};
}
function parkingPlan(p,tr){
 const fee=P.validFee(opts.parkingFee);
 if(opts.parkingMode==='reserve'){
  const lot=parkingHit(p);if(!lot)return {reason:'请选择公共停车场或车库。路侧位不设换乘专用。'};
  const next=tr.parking.lots.find(x=>x.id===lot.id),spec=P.LOTS[lot.type],q=parkingReserveQuote(lot);
  if(P.reservedShare(lot.transferShare)===q.share)return {reason:'这处停车设施已经采用这个分配。'};
  if(q.share===null)delete next.transferShare;else next.transferShare=q.share;
  return {r:{ok:true,cost:0},g:{points:parkingOutline(lot,spec),closed:true,parkNode:P.access(city.network,lot)?.node},
   title:'调整停车位用途',more:spec.label+' '+lot.id+'：'+parkingAllocationText(q.before)+' → '+parkingAllocationText(q.after)+'。'+q.history+' 仅用于后续车辆及下月结算，不另收费或改变已结算人数。'};
 }
 if(opts.parkingMode==='price'){
  const lot=parkingHit(p);
  if(!lot)return {reason:'请选择地图上的停车场或车库（路侧位不收费）'};
  const l=tr.parking.lots.find(x=>x.id===lot.id),spec=P.LOTS[l.type];
  if(l.fee===fee)return {reason:'这处设施已按相同费率收费'};
  l.fee=fee;
  return {r:{ok:true,cost:0},g:{points:parkingOutline(l,spec),closed:true,parkNode:P.access(city.network,l)?.node},
   title:'调整停车收费',more:spec.label+' · ¥'+lot.fee+' → ¥'+fee+'／次'};
 }
 return {reason:'请选择停车设施的收费或用途。'};
}
const UTILITY_WAYPOINT_LIMIT=12;
function utilityWaypoints(){return tool==='utility'&&opts.utilityShape==='waypoints';}
function utilityPoint(p){
 const raw={x:p.x,y:p.y,z:0};
 return opts.utilitySnap&&!snapHeld?{...raw,...U.snapLine(city.utilities,opts.utilityType,raw,Math.max(4,15/camera.zoom))}:raw;
}
function utilityDraft(points){
 const type=opts.utilityType,def=U.TYPES[type];
 const q=U.quote(city.utilities,{type,points,budget:city.network.cash});
 const geometry={points:q.points||points,kind:'line',valid:q.ok};
 if(!q.ok)return {...q,geometry};
 const permit=checkBuildAccess('utility',geometry,city);
 if(!permit.ok)return {...q,...permit,geometry:{...geometry,valid:false}};
 const ties=U.placementTies(city.utilities,type,q.points);
 geometry.marks=ties.marks;geometry.snapped=!!points.at(-1)?.lineId;
 const contact=ties.count?'连接 '+ties.count+' 条同类线路':'未接同类线路 · 独立支线';
 const special=ties.other?' · 与 '+ties.other+' 条异类线路相交（不互通）':'';
 const start=!U.isManaged(city.utilities,type)?' · 确认将启用独立'+def.name:'';
 const info=Math.round(q.length)+' 米 · '+contact+special+start;
 return {...q,geometry,info};
}
function reviewUtility(points,waypoints=false){
 const q=utilityDraft(points);
 if(!q.ok)return notify(q.reason,true);
 const trial=structuredClone(city),r=U.add(trial.utilities,{type:opts.utilityType,points:q.geometry.points,budget:trial.network.cash});
 if(!r.ok)return notify(r.reason,true);
 trial.network.cash-=r.cost;
 if(waypoints&&!batch)q.geometry.utilityDraft=points.slice();
 return beginPlan(trial,r,q.geometry,opts.utilityType==='water'?'铺设供水管':'铺设电网','utility',q.info);
}
function reviewUtilityRemoval(line){
 const trial=structuredClone(city),managed=U.isManaged(city.utilities,line.type);
 if(!U.remove(trial.utilities,line.id))return notify('线路不再存在，请重新选取。',true);
 if(!managed)U.setManaged(trial.utilities,line.type,false);
 const before=utilityScenario(city).results,after=utilityScenario(trial).results;
 const impact=U.decommissionImpact(city.civic,before,after);
 const info=['无退款','现有供给 → 拆线试算（本月条件，不结算）'];
 for(const [t,row] of Object.entries(impact.byType)){
  if(t!==line.type&&!row.changed)continue;
  const name=t==='water'?'供水':'供电';
  info.push(name+'稳定地块 '+row.reliableBefore+' → '+row.reliableAfter+'，新增不足 '+row.lost.length+' 宗，实际供给 '+wellNum(row.unitsBefore)+' → '+wellNum(row.unitsAfter));
 }
 if(!managed)info.push('仍按旧版兼容供给，不会因拆线启用实体管网');
 info.push('实体线路月养护 ¥'+format.format(before.maintenance)+' → ¥'+format.format(after.maintenance));
 const marks=impact.marks.slice(0,90);
 if(marks.length)info.push('图中标出 '+marks.length+' 宗'+(impact.marks.length>marks.length?'（部分）':'')+'新增供给不足地块');
 return beginPlan(trial,{ok:true},{points:line.points,kind:'erase',impactMarks:marks},'拆除 '+U.TYPES[line.type].caption+' '+line.id,'utility',info.join(' · '));
}
function addInfraPlan(p){
 if(tool==='utility'){
  const point=utilityPoint(p);
  if(utilityWaypoints()){
   if(!G.tileAt(city.progression,point))return notify('请选择地图内的线路位置。',true);
   if(draft.length>=UTILITY_WAYPOINT_LIMIT)return notify('达到 12 个拐点的上限。请审核这条线路或撤回最后一点。',true);
   if(draft.length&&N.dist(draft.at(-1),point)<1)return notify('相邻落点至少相距 1 米。',true);
   draft.push(point);
   return;
  }
  if(!draft.length){draft=[point];return;}
  return reviewUtility([draft[0],point]);
 }
 if(tool==='line')return joinStop(nearestAt(T.stopOptions(city.transit,opts.transitMode,transitOpts()),p,25));
 if(tool==='district'){if(draft.length>=48)return notify('特别区最多 48 个角',true);draft.push(p);return;}
 const tr=structuredClone(city);let r,g,title,more='';
 if(tool==='parking'){const spec=parkingPlan(p,tr);if(!spec.r)return notify(spec.reason,true);({r,g,title,more}=spec);}
 else if(tool==='station'){const f=T.FACILITIES[opts.stationType];r=T.addStation(tr.transit,{type:opts.stationType,...p},transitOpts());if(r.ok)facilityClaim(tr,p,Math.max(18,(f.radius||10)*2),Math.max(18,(f.radius||10)*2));g={points:[p],kind:'service',...(!f.wet&&!(f.mode==='ferry'||f.mode==='ship')?{foundation:padShape(p,Math.max(18,(f.radius||10)*2),Math.max(18,(f.radius||10)*2))}:{})};title=f.name;const access=transitRoadProof(p,f.radius,tr.network);
 more='养护 ¥'+format.format(f.monthly)+'/月 · '+(access.ok?'接驳普通道路 '+access.edge+'，陆路约 '+format.format(access.distance)+' 米':'可先规划站房；开通前需补接驳：'+access.reason);}
 else if(tool==='signal'){
  const j=junction(p,2);if(!j)return notify('请点道路交叉口',true);
  const was=micro.signals().find(x=>x.node===j.id);
  if(opts.signalAction==='timing'){
   tr.signals[j.id]={enabled:true,ew:opts.signalEW/100,cycle:opts.signalCycle,offset:opts.signalOffset,...(was?.priority?{priority:true}:{})};
   r={ok:true,cost:was?360:900};
   title='设置路口信号配时';
   more='东西向时间配额 '+(was?Math.round(was.ew*100)+'% → ':'')+opts.signalEW+'% · 周期 '+opts.signalCycle+' 秒 · 相位 '+opts.signalOffset+' 秒';
  }else if(opts.signalAction==='busPriority'){
   const enabled=opts.signalPriority==='on';
   if(!was)return notify('请先在此路口安装交通信号。',true);
   if(was.priority===enabled)return notify(enabled?'此路口已启用公交优先。':'此路口没有启用公交优先。',true);
   tr.signals[j.id]={enabled:true,ew:was.ew,cycle:Math.max(12,was.cycle),offset:was.offset,...(enabled?{priority:true}:{})};
   r={ok:true,cost:enabled?180:0};
   title=enabled?'启用公交绿灯优先':'关闭公交绿灯优先';
   more='保留原配时和全红缓冲；优先只延长同方向已有绿灯，不直接放行红灯。'+(enabled?'一次最多 2.4 秒，下游已满不触发。':'关闭不退款。');
  }else{tr.signals[j.id]=!was;r={ok:true,cost:was?0:900};title=was?'撤除交通信号':'安装交通信号';}
  g={points:[j],kind:'service',signalNode:j.id,priorityPreview:opts.signalAction==='busPriority'};
 }
 else if(tool==='track'){const q=trackPoint(p);
  if(!draft.length){draft=[q];return;}
  const points=[draft[0],q];g={points,kind:'road'};
  const f=terrainRoad(points,{kind:'road'},8,opts.trackMode==='tram'?.10:.065);if(!f.ok)return notify(f.reason,true);
  r=T.addTrack(tr.transit,{mode:opts.trackMode,points},transitOpts());if(r.ok)constructionLots(tr,{points,clearance:4.5});title=T.MODES[opts.trackMode].name+'轨道';
 }
 if(!r?.ok)return notify(r?.reason||'无法建设',true);if(tr.network.cash<(r.cost||0))return notify('市库不足 · 需要 ¥'+format.format(r.cost),true);
 tr.network.cash-=r.cost||0;beginPlan(tr,r,g,title,tool,more);
}
let activeResult=null,activeProbe=null,activeTrips=[],accessProof=null,accessChoice='stepFree',bikeProof=null,bikeDirection='there',bookedBikes=[];
function activeOpts(){return {water:N.water,land:onLand,isLand:onLand,isBuildable:onLand,width:1200,height:800};}
function activePoint(p){
 const mode=['bike','bikeCommute'].includes(opts.activeAction)||opts.activeAction==='build'&&opts.activeType==='bike'?'bike':'walk';
 const radius=opts.activeAction==='stepFree'?Math.min(6,12/camera.zoom):12/camera.zoom;
 return A.snap(city.activeTravel,city.network,{...p,z:0},{mode,radius,ground:true})||{...p,z:0};
}
function bikeRemovalEvidence(link,target){
 if(link.type!=='bike'||!bookedBikes.length)return '慢行路线可能中断';
 const using=bookedBikes.filter(q=>[q.trip.there,q.trip.back].some(d=>d.path.segments.some(s=>s.type==='bike'&&s.id===link.id)));
 if(!using.length)return '当前已验证的骑行通勤没有经过此设施；未来岗位可能变化。';
 const after=A.build(target,effective||operatingNetwork(city.network,new Set(incident.closed||[])));
 const losing=using.filter(q=>!A.assessBike(after,q.from,q.to,{water:N.water,maxSeconds:250}).ok).reduce((n,q)=>n+q.people,0);
 const used=using.reduce((n,q)=>n+q.people,0);
 return '当前月已核对 '+used+' 人骑行经过 · 拆除后 '+losing+' 人不再具备合格骑行往返。不会改写本月岗位，其他交通选择以下月结算为准。';
}
function bikeProofText(q){
 if(!q.path)return q.reason==='tooFar'?'超过核对范围':'无连续可骑线路';
 return Math.round(q.path.meters)+' 米 · '+Math.round(q.path.seconds)+' 模拟秒 · 专用 '+Math.round(q.protectedM)+' 米'+(q.ok?'':q.reason==='tooFar'?'（超出通勤范围）':'（专用段不足）');
}
function showBikeProof(){
 const note=$('bike-proof');if(!note)return;
 const proof=bikeProof;
 for(const direction of ['there','back'])$('bike-'+direction).disabled=!proof?.[direction]?.path;
 note.textContent=!proof?'在地图点两处住宅或工作地附近。按当前连通情况评估，不会施工、扣款或分配岗位。':
  '去程：'+bikeProofText(proof.there)+'；返程：'+bikeProofText(proof.back)+'。'+(proof.ok?'两程均符合骑行通勤条件。':'暂不符合真实岗位的骑行条件。')+
  ' 每程最多 720 米／250 模拟秒，至少 30 米且 20% 为专用自行车道。';
}
function accessLegText(route){
 return route?Math.round(route.meters)+' 米 · '+Math.round(route.seconds)+' 模拟秒 · 最大纵坡 '+(Number.isFinite(route.maxGrade)?(route.maxGrade*100).toFixed(1)+'%':'垂直接入'):'无连续路线';
}
function showAccessProof(){
 const el=$('access-proof');if(!el)return;
 for(const key of ['ordinary','stepFree']){
  const button=$('active-'+key);button.disabled=!accessProof?.[key];
  button.setAttribute('aria-pressed',String(!!accessProof&&accessChoice===key&&!!accessProof[key]));
 }
 if(!accessProof){el.textContent='点选两个慢行入口。按建成路网核对：排除楼梯、纵坡超过 1:12 的路段及接入坡，并且不会跨水跳接。';return;}
 const q=accessProof,barrier=q.ordinary?.barrier;
 el.textContent='常规：'+accessLegText(q.ordinary)+'；无台阶：'+accessLegText(q.stepFree)+'。'+
  (barrier?'常规路线首先遇到'+(barrier.reason==='stairs'?'楼梯':'过陡路段')+(barrier.id?' '+barrier.id:'（入口接入）')+'。':'')+
  (q.stepFree?' 只核对模拟中的路面与坡度；不保证实际无障碍规范。':' 无台阶模式不会沿普通线路强行通过。');
}
function setAccessProbe(key){
 const route=accessProof?.[key];if(!route)return;
 accessChoice=key;activeResult=route;
 activeProbe={...route,mode:'walk',start:clock};
 showAccessProof();updatePreview();
}
function activeClick(p){
 const q=activePoint(p);
 if(!draft.length){draft=[opts.activeAction==='bikeCommute'?{...p,z:0}:q];activeResult=null;bikeProof=null;accessProof=null;activeProbe=null;showBikeProof();showAccessProof();notify('慢行起点已定');return;}
 const mode=opts.activeAction;
 if(mode!=='build'){
  const graph=A.build(city.activeTravel,effective||city.network);
  if(mode==='stepFree'){
   accessProof=A.compareWalking(graph,draft[0],q,{water:N.water,radius:20});draft=[];
   accessChoice='stepFree';showAccessProof();if(accessProof.stepFree)setAccessProbe('stepFree');
   else notify('这两点没有连续无台阶路线，可查看常规路线的阻挡。',true);
   return;
  }
  if(mode==='bikeCommute'){
   bikeProof=A.assessBike(graph,draft[0],{...p,z:0},{water:N.water});bikeDirection='there';draft=[];
   showBikeProof();return;
  }
  activeResult=A.route(graph,draft[0],q,mode);
  draft=[];
  activeProbe=activeResult?{...activeResult,mode,start:clock}:null;
  if(activeResult)notify((mode==='walk'?'步行 ':'骑行 ')+Math.round(activeResult.meters)+' 米 · '+Math.round(activeResult.seconds)+' 模拟秒'+(activeResult.usesDedicated?' · 经专用设施':' · 共用道路'));
  else notify('两点之间没有连续可达的慢行路线',true);
  return;
 }
 const trial=structuredClone(city),r=A.add(trial.activeTravel,trial.network,{type:opts.activeType,points:[draft[0],q],height:opts.activeHeight,approach:opts.activeApproach,snap:false},activeOpts());
 if(!r.ok)return notify(r.reason,true);
 if(r.cost>trial.network.cash)return notify('市库不足 · 需要 ¥'+format.format(r.cost),true);
 trial.network.cash-=r.cost;
 beginPlan(trial,r,{points:r.link.points,kind:'active',width:A.TYPES[r.link.type].width},'建设 '+(r.link.approach==='stepFree'?'无台阶长坡桥':A.TYPES[r.link.type].name),'active',Math.round(r.link.length)+' 米 · 仅慢行'+(r.link.approach==='stepFree'?' · 最大纵坡 1:12；两端接至地面':''));
}
// Independent survey: elevations come from current edited terrain, and crossed
// titles use the same geometry evaluator as construction, not a grid guess.
let surveyRead=null;
function surveyData(){
 const [a,b]=surveyPoints;if(!a)return null;
 const {terrain,progression}=city;
 if(!surveyRead||surveyRead.a!==a||surveyRead.b!==b||surveyRead.terrain!==terrain||surveyRead.progression!==progression||surveyRead.batch!==!!batch)
  surveyRead={a,b,terrain,progression,batch:!!batch,data:calculateSurvey(a,b)};
 return surveyRead.data;
}
function calculateSurvey(a,b){
 const pointInfo=p=>{
  const tile=G.tileAt(city.progression,p),owned=city.progression.owned.includes(tile),ground=F.height(city.terrain,landSurface,p);
  const title=city.progression.sandbox?'沙盒不限制地权':owned?'已拥有':'未购买';
  const groundType=N.water(p)?'水域':map.ridge?.(p)>.67?'保护山脊':'陆地';
  return {ground,title,tile,groundType,slope:F.slope(city.terrain,landSurface,p)};
 };
 const fmt=(n,d=1)=>n.toFixed(d),pct=n=>fmt(n*100)+'%';
 const at=pointInfo(a), describe=v=>fmt(v.ground)+' 米海拔 · 地表坡度 '+pct(v.slope)+' · '+v.groundType+' · '+v.tile+' '+v.title;
 if(!b)return {text:'起点：'+describe(at)+(batch?' · 当前为蓝图地形和地权。':''),marks:[a]};
 const end=pointInfo(b),dist=N.dist(a,b),steps=Math.ceil(dist/3);
 let peak=-1,steep=null,previous={...a,height:at.ground},wet=0;
 for(let i=1;i<=steps;i++){
  const f=i/steps,x=a.x+(b.x-a.x)*f,y=a.y+(b.y-a.y)*f,h=F.height(city.terrain,landSurface,{x,y});
  const mid={x:(x+previous.x)/2,y:(y+previous.y)/2},grade=Math.abs(h-previous.height)/(dist/steps);
  if(N.water(mid))wet+=dist/steps;
  if(grade>peak){peak=grade;steep=mid;}
  previous={x,y,height:h};
 }
 const permit=G.checkConstruction(city.progression,{kind:'path',points:[a,b]});
 const rise=end.ground-at.ground,sign=rise>0?'+':'';
 const titles=permit.locked?.length?' · 未购地皮：'+permit.locked.join('、'):city.progression.sandbox?' · 沙盒不限制地权':' · 沿线地权已购';
 const note='；这是地形直线测量，不是道路设计或施工许可。'+(batch?' 当前为蓝图地形和地权。':'');
 return {text:'起点：'+describe(at)+'；终点：'+describe(end)+'；直线 '+fmt(dist)+' 米 · 净高差 '+sign+fmt(rise)+' 米 · 平均纵坡 '+pct(Math.abs(rise)/dist)+' · 最大采样纵坡 '+pct(peak)+(wet>=1?' · 约 '+Math.round(wet)+' 米水域':'')+titles+note,steep,marks:[a,b]};
}
function surveyPreview(label){
 const data=surveyData(),out=$('survey-report');
 const text=data?.text||'选择一个点看地表，选择第二个点测量整条线。';
 if(out&&out.textContent!==text)out.textContent=text;
 $('survey-reset').disabled=!data;$('survey-locate').disabled=!data?.steep;
 label(surveyPoints.length===1?'已测起点 · 请选择第二点':'地形测量 · 不施工');
 return data?{kind:'survey',points:data.marks,marks:data.marks,impactMarks:data.steep?[data.steep]:[],width:2}:null;
}
function pointerAction(p){
 if(finishDraftAtOrigin(p))return;
 if(pending&&(!continuousPlan(pending)||!adoptPending(false)))return;
 strokeHistory=[];
 const v=withBuildCity(()=>{
  if(tool==='road'&&!draft.length&&batch?.roadChain?.tail){
   const tail=batch.roadChain.tail;
   opts.startZ=tail.z;draft=[{...tail,node:tail.id}];
  }
  return pointerActionWork(p);
 });
 renderEditActions();return v;
}
function pointerActionWork(p){
 if(pending)return;
 if(tool==='crossing'){
  crossingFocus={x:p.x,y:p.y,radius:N.clamp(24/camera.zoom,14,74)};crossingPair=null;
  updatePreview();return;
 }
 if(tool==='survey'){
  if(!G.tileAt(city.progression,p))return notify('请选择地图内的点',true);
  if(surveyPoints.length===1&&N.dist(surveyPoints[0],p)<1)return notify('第二点距起点应至少一米',true);
  if(surveyPoints.length>=2)surveyPoints=[];
  surveyPoints.push({x:p.x,y:p.y,z:0});updatePreview();return;
 }
 if(tool==='driveReview'){
  const n=junction(p,1);
  if(!n)return notify('请点选真实路口或道路端点，不是道路中段',true);
  if(driveProbe.ids.length===1&&n.id===driveProbe.ids[0])return notify('起终点不能是同一个路口',true);
  if(driveProbe.ids.length>=2)driveProbe={ids:[],direction:'there'};
  driveProbe.ids.push(n.id);updatePreview();return;
 }
 if(tool==='landTitle'){
  const tile=G.tileAt(city.progression,p);selectedTile=typeof tile==='string'?tile:tile?.id;
  if(!selectedTile)return notify('请选择地图上的土地',true);
  renderProgress();lastSignature='';return;
 }
 if(tool==='gridLife'){placeGrid(p);updatePreview();hintDraft();return;}
 if(tool==='campusLife'){campusStart(p);updatePreview();hintDraft();return;}
 if(tool==='parkLife'){placeParkItem(p);updatePreview();hintDraft();return;}
 if(tool==='roadSection')return roadSectionPick(p);
 if(tool==='active'){activeClick(p);updatePreview();hintDraft();return;}
 if(tool==='junction'){const j=junction(p,2);if(!j)return notify('请选择有两段或以上道路的路口',true);turnNode=j.id;turnEnter=null;selected={junction:j.id};renderTurnEditor();return;}
 if(['utility','track','station','line','district','signal','parking'].includes(tool)&&!placementType()){addInfraPlan(p);updatePreview();hintDraft();return;}
 if(tool==='road'){if(usingSwitchback())return switchbackAdd(p);if(!draft.length){draft=[roadPoint(p,opts.startZ)];notify('已定起点；拖动地图不会落点');}else if(opts.shape==='curve'&&draft.length===1){draft.push(p);notify('已定控制点，点击终点');}else completeRoad(roadEndPoint(p));}
 else if(tool==='frontage'){
  if(opts.frontageMode==='rezone'){
   if(draft.length){finishRezoning(draft[0],p);return;}
   draft.push(p);updatePreview();hintDraft();return notify('已选一角，请点另一角，预览可改划的临街地块');
  }
  const q=frontagePoint(p);
  if(!q)return notify('请选择普通道路的地面路段；未改变已选位置',true);
  if(opts.frontageMode==='waypoints'){
   if(draft.length>=12)return notify('最多选 12 个位置，请先审核这段',true);
   if(draft.length===1&&N.dist(draft[0],q)<2)return notify('请选不同于起点的位置',true);
   if(draft.length&&N.dist(draft.at(-1),q)<2)return notify('已选过这个位置，请选择下一条街道',true);
   if(draft.length){const match=frontagePlan([...draft,q]);if(!match.ok)return notify(match.reason+'；未添加这个位置',true);}
   draft.push(q);updatePreview();hintDraft();
   return notify(draft.length===1?'已选起点；继续点选要经过的街道':'已选 '+draft.length+' 个位置；可继续点选或完成',false);
  }
  if(draft.length)return finishFrontage([draft[0],q]);
  draft.push(q);updatePreview();hintDraft();
  return notify(opts.frontageMode==='region'?'已选一角，请点击另一角':'已选起点，请点击目标道路的位置');
 }
 else if(tool==='bus'){let q=junction(p);if(q&&!city.network.edges.some(e=>e.kind==='road'&&(e.a===q.id||e.b===q.id)))q=null;q=q||groundRoad(p);
 if(!q)return notify('请点普通道路上的站点位置',true);if(draft.some(v=>N.dist(v,q)<8))return notify('这个站点已在当前线路中',true);draft.push(q);notify('已添加第 '+draft.length+' 站');}
 else if(tool==='social'){
  const tr=structuredClone(city),q=socialBuild(tr,p),k=R.TYPES[opts.socialType];
  if(!q.ok)return notify(q.reason,true);
  if(tr.network.cash<q.cost)return notify('市库不足',true);
  if(!R.add(tr.social,q))return notify('未能加入施工蓝图',true);
  tr.network.cash-=q.cost;const f=padShape(p,k.width,k.depth);
  beginPlan(tr,q,{kind:'service',points:f,closed:true,foundation:f},'建设 '+k.name,'social','运转 ¥'+format.format(k.monthly)+'／月');
 }
 else if(tool==='industry'){
  const tr=structuredClone(city),q=industryBuild(tr,p),sp=X.MODULES[opts.industryKind];
  if(!q.ok)return notify(q.reason,true);
  if(!X.add(tr.industry,q))return notify('未能加入施工蓝图',true);
  tr.network.cash-=q.cost;
  const f=padShape(p,sp.width,sp.depth);
  beginPlan(tr,q,{kind:'service',points:f,foundation:f,closed:true},'建造 '+industryName(q.module),'industry','采集／加工／出货均受实际运力限制');
 }
 else if(tool==='earth'){
  const q=earthPlan(p);if(!q.ok)return notify(q.reason,true);
  const tr=structuredClone(city);if(!F.apply(tr.terrain,q))return notify('地形已变，请重新报价',true);
  const price=earthPrice(q);tr.network.cash-=price;tr.terrain.statistics.cost-=q.cost-price;beginPlan(tr,q,earthShape(p),F.TOOLS[opts.earthMode].name,'earth',earthSummary(q));
 }
 else if(tool==='taxiDepot'){
  const tr=structuredClone(city);if(!batch&&serviceOps&&serviceOwner===city)tr.transitService=serviceOps.snapshot();
  if(tr.network.cash<S.TAXI_DEPOT.cost)return notify('市库不足',true);
  if(parkedLand(p,11)||campusLand(p,10)||justiceLand(p,10)||careLand(p,10))return notify('设施占地重叠',true);
  const draft=makeService(tr,commuteMap?.lines||[],tr.network),res=draft.addTaxiDepot(p);
  if(!res.ok)return notify(res.reason,true);
  tr.network.cash-=res.cost;facilityClaim(tr,p,S.TAXI_DEPOT.w*2,S.TAXI_DEPOT.h*2);tr.transitService=draft.snapshot();
  beginPlan(tr,res,{...taxiShape(p),foundation:taxiShape(p).points},'建造出租车场','taxiDepot',S.TAXI_DEPOT.cars+' 辆车 · ¥'+S.TAXI_DEPOT.monthly+'／月');
 }
 else if(placementType()){
  const q=placementQuote(p);
  if(!q.ok){preview=q.geometry;const guide=$('build-guide');guide.textContent=q.reason;guide.classList.add('bad');guide.hidden=false;return notify(q.reason,true);}
  const trial=q.trial();if(!trial)return notify('未能加入施工蓝图',true);
  beginPlan(trial,q,q.geometry,'建设 '+q.title,tool,q.info);
 }
 else if(tool==='serviceMove'){
  const q=serviceMoveQuote(p,true);
  if(!q.ok){preview=q.geometry;const guide=$('build-guide');guide.textContent=q.reason;guide.classList.add('bad');guide.hidden=false;return notify(q.reason,true);}
  const trial=structuredClone(city);trial.civic=structuredClone(q.civic);trial.network.cash-=q.cost;
  const size=batch?.items.length;
  beginPlan(trial,q,q.geometry,'迁移 '+q.name,'service',q.info);
  if(batch&&batch.items.length>size)leaveServiceMove();
 }
 else if(tool==='inspect'){
  const power=layer==='gridLife'&&gridAt(p);if(power){selected={grid:power.id};revealSelection();return;}
  const building=layer==='campuses'&&campusAt(p);if(building){selected={campus:building.id};revealSelection();return;}
  const park=layer==='parks'&&parkHit(p);if(park){selected={park:park.id};revealSelection();return;}
  const v=socialAt(p);if(v){selected={social:v.id};revealSelection();return;}
  const module=industryAt(p);if(module){selected={industry:module.id};revealSelection();return;}
  const h=careAt(p);if(h){selected={care:h.id};revealSelection();return;}
  const j=justiceAt(p);if(j){selected={justice:j.id};revealSelection();return;}
  const school=schoolAt(p);if(school){selected={school:school.id};revealSelection();return;}
  if(layer==='active'){
   const link=nearestPolyline(city.activeTravel.links,p,15);
   if(link){selected={active:link.id};revealSelection();return;}
  }
  const lotPark=parkingHit(p);
  if(lotPark){selected={parking:lotPark.id};revealSelection();return;}
  if(layer==='parking'){
   const s=Object.values((liveQueues||micro?.stats())?.parking?.sites||{}).filter(x=>x.type==='curb');
   const curb=nearestAt(s,p,11);
   if(curb){selected={parking:curb.id};revealSelection();return;}
  }
  const du=city.districts.districts.find(q=>inPoly(p,q.points)),f0=nearestAt(city.transit.stations,p),u0=['water','power'].includes(layer)?nearestPolyline(city.utilities.lines.filter(l=>l.type===layer),p):null;
  const lot=city.civic.lots.filter(l=>l.level>0).sort((a,b)=>N.dist(a,p)-N.dist(b,p))[0];
  if(['traffic','parking'].includes(layer)){
   const road=edgeAt(p);if(road){selected={edge:road.id};revealSelection();return;}
  }
  const f=nearestAt(city.civic.services,p,15);
  // A click inside an ordinary facility may inspect it, even when a
  // surrounding special district would otherwise consume the click.
  if(!f0&&!u0&&f&&CivicRelocation.supports(f.type)&&Math.abs(f.x-p.x)<=12.5&&Math.abs(f.y-p.y)<=12.5){selected={service:f.id};revealSelection();return;}
  if(f0||u0||du||lot&&N.dist(lot,p)<8/camera.zoom){selected=f0?{station:f0.id}:u0?{utility:u0.id}:du?{district:du.id}:{lot:lot.id};revealSelection();return;}
  const z=city.civic.zones.find(z=>inPoly(p,z.polygon||z.poly||[])),e=edgeAt(p);
  selected=f?{service:f.id}:e?{edge:e.id}:z?{zone:z.id}:{};revealSelection();}
 else if(tool==='erase'||tool==='upgrade'){
   if(tool==='erase'){
    const v=layer==='social'&&socialAt(p);
    if(v){const tr=structuredClone(city),k=R.TYPES[v.type];if(!R.remove(tr.social,v.id))return notify('设施仍在使用，暂不能拆除',true);
     beginPlan(tr,{ok:true},{kind:'erase',points:padShape(v,k.width,k.depth),closed:true},'拆除 '+k.name,'social','无退款');return;}
    const module=layer==='industry'&&industryAt(p);
    if(module){
     const tr=structuredClone(city),sp=X.MODULES[module.kind];if(!X.remove(tr.industry,module.id))return notify('库存尚未清空，不能拆除',true);
     beginPlan(tr,{ok:true},{kind:'erase',points:padShape(module,sp.width,sp.depth),closed:true},'拆除 '+industryName(module),'industry','无退款');return;
    }
    const x=layer==='serviceOps'&&taxiAt(p);
    if(x){const tr=structuredClone(city);if(!batch&&serviceOps&&serviceOwner===city)tr.transitService=serviceOps.snapshot();const draft=makeService(tr,commuteMap?.lines||[],tr.network);
     const removed=draft.removeTaxiDepot(x.id);if(!removed.ok)return notify(removed.reason,true);
     tr.transitService=draft.snapshot();beginPlan(tr,{ok:true},taxiShape(x),'拆除出租车场','taxiDepot','无退款');return;}
    const utilities=layer==='gridLife'&&gridAt(p);
    if(utilities){
     const tr=structuredClone(city),d=GR.TYPES[utilities.kind];GR.remove(tr.grid,utilities.id);
     return beginPlan(tr,{ok:true},{kind:'erase',points:padShape(utilities,d.width,d.depth),closed:true},'拆除 '+d.name,'erase','库存随拆除结束；留意网络供给');
    }
    const wing=layer==='campuses'&&campusAt(p);
    if(wing){const tr=structuredClone(city),d=CL.ASSETS[wing.type];CL.remove(tr.campus,wing.id);
     return beginPlan(tr,{ok:true},{kind:'erase',points:padShape(wing,d.width,d.depth),closed:true},'拆除 '+d.name,'erase','无退款；下月重新评估学位与科研');}
    const feature=layer==='parks'&&parkHit(p);
    if(feature){
     const tr=structuredClone(city);PL.remove(tr.parks,feature.id);
     return beginPlan(tr,{ok:true},{kind:'erase',points:feature.points||parkFoot(feature,feature.type),closed:!feature.points},'拆除 '+(PL.ASSETS[feature.type]?.name||PL.PATHS[feature.type]?.name),'erase','无退款；可能切断游客通路');
    }
    const h=layer==='care'&&careAt(p);
    if(h){const tr=structuredClone(city);if(!K.remove(tr.care,h.id))return notify('此医院还有住院患者，暂不能拆除',true);
     beginPlan(tr,{ok:true},careShape(h,h.type),'拆除 '+K.TYPES[h.type].name,'careBuild','无退款');return;}
    const j=layer==='justice'&&justiceAt(p);
    if(j){const tr=structuredClone(city);if(!J.remove(tr.justice,j.id))return notify('此设施还有待安置人员，暂不能拆除',true);
     beginPlan(tr,{ok:true},justiceShape(j,j.type),'拆除 '+J.TYPES[j.type].name,'justiceBuild','无退款；城市下月更新可用处理能力');return;}
    const s=['campuses','schoolAccess'].includes(layer)&&schoolAt(p);
    if(s){const tr=structuredClone(city),campus=tr.campus.campuses.find(q=>q.siteId===s.id);if(campus&&!CL.release(tr.campus,campus.districtId))return notify('主楼仍有院系和设施，请先在校园图层拆除配套',true);Q.remove(tr.education,s.id);beginPlan(tr,{ok:true},schoolGeometry(s,s.type),'拆除 '+Q.TYPES[s.type].name,'schoolBuild','无退款；下月重新分配原在读学生');return;}
    const active=layer==='active'&&nearestPolyline(city.activeTravel.links,p,16);
    if(active){
     const tr=structuredClone(city);A.remove(tr.activeTravel,active.id);
     beginPlan(tr,{ok:true},{points:active.points,kind:'erase'},'拆除 '+A.TYPES[active.type].name,'erase',bikeRemovalEvidence(active,tr.activeTravel));return;
    }
    const parking=['traffic','parking'].includes(layer)&&parkingHit(p);
    if(parking){
     const t=structuredClone(city);t.parking.lots=t.parking.lots.filter(l=>l.id!==parking.id);const spec=P.LOTS[parking.type];
     beginPlan(t,{ok:true},{points:parkingOutline(parking,spec),closed:true,kind:'erase',parkNode:P.access(city.network,parking)?.node},'拆除'+spec.label,'erase','不返还造价，取消停车容量和月养护');return;
    }
    const u=['water','power'].includes(layer)&&nearestPolyline(city.utilities.lines.filter(l=>l.type===layer),p),d=layer==='districts'&&city.districts.districts.find(q=>inPoly(p,q.points)),st=layer==='routes'&&(nearestAt(city.transit.stations,p)||nearestPolyline(city.transit.tracks,p));
    if(u)return reviewUtilityRemoval(u);
    if(d||st){if(d&&city.industry.modules.some(q=>q.districtId===d.id))return notify('先清空并拆除区内产业设施',true);const tr=structuredClone(city);if(d&&tr.campus.campuses.some(q=>q.districtId===d.id)&&!CL.release(tr.campus,d.id))return notify('大学区仍有校内配套，先拆除配套再取消边界',true);if(d&&tr.parks.parks.some(q=>q.districtId===d.id)&&!PL.release(tr.parks,d.id))return notify('此公园尚有道路或设施，请在公园图层拆除后再撤销边界',true);let r=st?T.remove(tr.transit,st.id):{ok:D.remove(tr.districts,d.id).ok};const hit=d||st;beginPlan(tr,r,{points:hit.points||[hit],closed:!!d,kind:'erase'},'拆除 '+(d?'特别区':'枢纽／轨道'),'erase');return;}
   }
   const e=edgeAt(p);if(!e)return notify('未选中道路；请在相关图层上拆除设施',true);
   if(tool==='upgrade')return upgradeRoad(e);
   const trial=structuredClone(city);
   N.remove(trial.network,e.id);
   PW.applyRoadEdit(trial.publicWorks,trial.network,{retired:[e.id]});
   cleanFrontage(trial,e);
   const impact=DemolitionImpact.assess(city,trial,{closed:incident.closed||[]});
   const count=impact.buses.length,readout=[
    count?'道路公交将暂停 '+count+' 条（'+impact.buses.slice(0,4).join('、')+(count>4?' 等':'')+'）':'无新增公交暂停',
    '新失去临街：'+impact.lots+' 栋建筑'+(impact.residents?'（'+impact.residents+' 名住户）':'')+'、'+impact.services+' 处基础服务',
    impact.parking?'停车场失去道路入口 '+impact.parking+' 处':'无停车场新失去入口',
    '无退款；独立水电不拆除'];
   beginPlan(trial,{ok:true},{points:e.pts,kind:'erase',impactMarks:impact.marks},'拆除道路','erase',readout.join(' · '));
 }
 updatePreview();hintDraft();
}
function laborBuildingInfo(l){
 const state=L.report(city.labor),w=state.byWork?.[l.id],h=state.byHome?.[l.id];
 if(h)return [['已计入劳动人口',h.workers],['本月求职',h.unemployed],...Object.entries(h.waitingReasons||{}).filter(([k,n])=>n>0&&Object.hasOwn(L.REASONS,k)).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([k,n])=>[L.REASONS[k],format.format(n)+' 人']),['本月工资','¥'+format.format(h.payroll)]];
 if(!w)return [];
 return Object.entries(L.ROLES).filter(([k])=>w.slots?.[k]).map(([k,r])=>[r.name,w.filled[k]+' / '+w.slots[k]+' 位 · ¥'+format.format(w.wage[k])+'／人']);
}
function startRoadInspectionAction(id,action){
 if(pending||draft.length)return notify('请先完成或撤回正在绘制的方案',true);
 const edge=city.network.edges.find(e=>e.id===id);
 if(!edge)return notify('路段已变化，请重新查阅',true);
 finder.value='';updateToolFinder();
 if(action==='section'){
  $('tools').querySelector('[data-tool="roadSection"]').click();
  chooseRoadSection(edge,edge.len/2);$('road-section-distance').focus({preventScroll:true});
 }else if(action==='upgrade'){
  opts.profile=Object.hasOwn(N.profiles,edge.profile)?edge.profile:'r2';opts.oneway=!!edge.oneway;opts.bus=!!edge.bus;opts.flip=false;
  $('tools').querySelector('[data-tool="upgrade"]').click();
  pinnedRoadUpgrade=edge.id;selected={edge:edge.id};showTools();updatePreview();
  $('upgrade-pinned')?.focus({preventScroll:true});notify('已按这一路段现状填入；调好参数再审核');
 }else{
  $('tools').querySelector('[data-tool="driveReview"]').click();
  driveProbe={ids:[edge.a,edge.b],direction:'there'};updatePreview();
  $('drive-there').focus({preventScroll:true});notify('已试路：这里允许绕行，结果不保证只走查阅的路段');
 }
}
const growthLabels={road:'缺少临街道路',water:'供水不足',power:'供电不足',ground:'地基不合格',cap:'已经达到规划密度',age:'运营月龄未达到',quality:'地块适宜度不够',occupancy:'当前人口或企业占用不足',ready:'未发现硬性门槛'};
const growthHelp={road:'复查是否有可用的地面临街道路；附近有高架不等同于接入。',water:'检查是否有真实接入及可用水量。',power:'检查电网接入和上游供电。',ground:'核对海拔坡度，查看是否需要整地。',cap:'已到当前规划允许的最高建筑级别；无需为升密重复建设服务。',age:'继续运营至规定月龄；不需要抢先花钱。',quality:'查阅当前服务和周边影响；提高经费并不一定能解决断开的路线。',occupancy:'先看是否有足够市场需求以及进住条件，达到门槛才会升密。',ready:'基本门槛已满足，实际成长仍在月结发生。'};
let growthLots=[];
function renderLotGrowthList(preferred=null){
 const zone=$('lot-growth-zone').value,filter=$('lot-growth-filter').value,options=civicOptions();
 const all=city.civic.lots.filter(l=>zone==='all'||l.type===zone).map(l=>({l,g:C.growthGates(city.civic,l,metrics.lots[l.id],options)})).filter(v=>v.g);
 growthLots=all.filter(x=>filter==='all'||(filter==='ready'?x.g.ready:x.g.gates.includes(filter))).sort((a,b)=>b.g.gates.length-a.g.gates.length||(a.l.id<b.l.id?-1:1));
 const list=$('lot-growth-lot'),old=preferred||list.value,rows=growthLots.slice(0,80);
 // An inspector-linked plot may be outside the normal display cap.
 if(old&&!rows.some(v=>v.l.id===old)){const linked=growthLots.find(v=>v.l.id===old);if(linked)rows.unshift(linked);}
 list.replaceChildren(...rows.map(({l,g})=>new Option((labels[l.type]||'地块')+' '+l.id+' · '+growthLabels[g.gates[0]||'ready'],l.id)));
 if(rows.some(x=>x.l.id===old))list.value=old;
 list.disabled=!rows.length;
 $('lot-growth-note').textContent='筛选命中 '+growthLots.length+'／'+all.length+' 处地块，当前可选 '+rows.length+' 处。'+(all.length?'':'先规划实际沿街用地。');
 renderLotGrowthDetails();
}
function renderLotGrowthDetails(){
 const row=growthLots.find(x=>x.l.id===$('lot-growth-lot').value),info=$('lot-growth-info');
 $('lot-growth-locate').disabled=!row;
 $('lot-growth-action-note').textContent=row?(row.g.gates.map(k=>growthHelp[k]).join(' ')||growthHelp.ready):'';
 if(!row){info.textContent='没有与筛选条件匹配的地块。';return;}
 const {l,g}=row,fmt=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:2}),num=v=>Number.isFinite(v)?fmt.format(v):'无记录',show=k=>clean(growthLabels[k]||k);
 info.innerHTML=lines([
  ['当前／规划最高建筑级别',g.level+'／'+g.max],['接下来',g.next!==null&&g.next<=g.max?'发展至 '+g.next+' 级':'没有更高规划级别'],
  ['运营月龄／最低要求',num(g.age)+'／'+(g.neededAge===null?'不适用':g.neededAge)],
  ['适宜度／升级阈值',num(g.score)+'／'+(g.quality??'不适用')],['当前占用／必须超过',num(g.current)+'／'+(g.occupancy===null?'不适用':num(g.occupancy))],
  ['当前条件下的占用目标',num(g.target)],['当前需要检查',g.gates.length?g.gates.map(show).join('；'):show('ready')]
 ]);
}
function openLotGrowth(preferred=null){
 if(modalOpen()||pending||batch)return;
 const z=$('lot-growth-zone'),f=$('lot-growth-filter');
 if(z.options.length===1)for(const [id,q] of Object.entries(C.ZONES))z.add(new Option(q.name,id));
 if(!f.options.length)f.replaceChildren(new Option('全部条件','all'),...Object.entries(growthLabels).map(([k,name])=>new Option(name,k)));
 if(preferred){z.value='all';f.value='all';}
 renderLotGrowthList(preferred);$('lot-growth-dialog').showModal();
}
$('lot-growth-open').onclick=()=>openLotGrowth();
$('lot-growth-close').onclick=()=>$('lot-growth-dialog').close();
$('lot-growth-zone').onchange=()=>renderLotGrowthList();
$('lot-growth-filter').onchange=()=>renderLotGrowthList();
$('lot-growth-lot').onchange=renderLotGrowthDetails;
$('lot-growth-locate').onclick=()=>{
 const v=growthLots.find(x=>x.l.id===$('lot-growth-lot').value);if(!v)return;
 const layer={road:'land',power:'power',water:'water',ground:'earth'}[v.g.gates[0]]||'land';
 $('lot-growth-dialog').close();setLayer(layer);focusView(v.l.x,v.l.y,1.4);selected={lot:v.l.id};revealSelection();
};
function renderDetails(){
 const n=city.network,e=n.edges.find(e=>e.id===selected.edge),z=city.civic.zones.find(z=>z.id===selected.zone),f=city.civic.services.find(s=>s.id===selected.service);
 const txt=$('details');
 if(lensActive()){
  if(!e||!bandPick){txt.textContent='道路剖视：点选当前可见道路；其余设施和道路不会被选中。';return;}
  const fixed=z=>(z>0?'+':'')+z.toFixed(1)+' m';
  txt.innerHTML=lines([['剖视道路',clean(e.id)],['当前层',bands.levels[roadBand]],['点选标高',fixed(bandPick.point.z)],['原道路全长',format.format(e.len)+' m'],['备注','未选中的高度仍参与施工检查']]);
  const reset=document.createElement('button');reset.type='button';reset.textContent='恢复全部道路';reset.onclick=()=>changeBand('all');txt.append(reset);return;
 }
 if(selected.grid){
  const a=city.grid.sites.find(v=>v.id===selected.grid),d=a&&GR.TYPES[a.kind],b=gridPlan?.byAsset?.[a?.id],r=GR.report(city.grid).byAsset[a?.id];
  if(d){txt.innerHTML=lines([['水电设施',d.name],['当前接入',b?.connected?'已接通':'未接通'],['经费',a.funding+'%'],['实际本月供出',wellNum(r?.used)],['已存量',wellNum(GR.report(city.grid).storage[a.id])]]);return;}
 }
 if(selected.campus){
  const q=campusAssets().find(x=>x.id===selected.campus);
  if(q){const d=CL.ASSETS[q.type];txt.innerHTML=lines([['大学配套',d.name],['额定容量',d.capacity||0],['额定教职或运营席位',d.jobs||0],['编号',clean(q.id)]]);return;}
 }
 if(selected.park){
  const q=city.parks.parks.flatMap(q=>[...q.assets,...q.paths]).find(q=>q.id===selected.park);
  if(q){const t=PL.ASSETS[q.type]||PL.PATHS[q.type];txt.innerHTML=lines([['公园设施',t.name],['编号',clean(q.id)],['容量',t.capacity||0],...(q.points?[['步道长度',wellNum(q.length)+' 米']]:[]),...(q.type==='gate'?[['入口',q.open?'开放':'关闭']]:[])]);return;}
 }
 if(selected.social){
  const v=(socialReport?.sites||[]).find(q=>q.id===selected.social);
  if(v){txt.innerHTML=lines([['设施',R.TYPES[v.type].name],['经费',v.funding+'%'],['使用／容量',(v.used??v.occupied??0)+'／'+(v.capacity||0)],['状态',clean(R.REASONS[v.reason]||(v.connected?'已连通':'未接通'))]]);return;}
 }
 if(selected.industry){
  const m=city.industry.modules.find(x=>x.id===selected.industry),q=industryReport?.modules?.find(x=>x.id===selected.industry);
  if(m){txt.innerHTML=lines([['产业设施',industryName(m)],['岗位',(q?.staff||0)+'／'+(q?.jobs||0)],['库存',productCount(m.buffer)],['发货',q?.shipped||0],['状态',clean(X.REASONS[q?.reason]||'推进月份后结算')]]);return;}
 }
 if(selected.care){
  const q=(K.report(city.care,city,careOpts()).sites||[]).find(s=>s.id===selected.care);
  if(q){txt.innerHTML=lines([['设施',K.TYPES[q.type].name],['经费',q.funding+'%'],['已用／容量',(q.stockMax>0?q.deployed||0:q.used||0)+' / '+(q.stockMax>0?q.lastCapacity||q.capacity||0:q.capacity||0)],...(q.stockMax>0?[['下月可用队伍',q.capacity],['补给',q.stock+' / '+q.stockMax]]:[]),['道路接驳',q.connected?'已接通':'未接通']]);return;}
 }
 if(selected.justice){
  const q=(J.report(city.justice,city,{network:effective||city.network,water:N.water}).sites||[]).find(s=>s.id===selected.justice);
  if(q){txt.innerHTML=lines([['设施',J.TYPES[q.type].name],['经费',q.funding+'%'],['可用处理量',q.capacity],['已占用／已使用',q.used],['道路接驳',q.connected?'已接通':'未接通']]);return;}
 }
 if(selected.school){
  const q=city.education.sites.find(s=>s.id===selected.school),r=Q.report(city.education).sites.find(s=>s.id===selected.school);
  if(q){txt.innerHTML=lines([['学校',Q.TYPES[q.type].name],['当前运营经费',q.funding+'%'],['上月学位',r?r.enrolled+' / '+r.capacity:'未结算'],['上月接驳',r?(r.connected?'已通':'未通'):'未结算']]);return;}
 }
 if(selected.active){const a=city.activeTravel.links.find(x=>x.id===selected.active);if(a){txt.innerHTML=lines([['设施',A.TYPES[a.type].name],['长度',Math.round(a.length)+' 米'],['用途',A.TYPES[a.type].modes.includes('bike')?'骑行':'步行']]);return;}}
 if(selected.parking){
  const lot=city.parking.lots.find(x=>x.id===selected.parking),site=(liveQueues||micro?.stats())?.parking?.sites?.[selected.parking];
  if(lot||site){
   const spec=lot&&P.LOTS[lot.type];
   txt.innerHTML=lines([['停车设施',spec?.label||'道路路侧位'],['车辆占用',site?site.occupied+' / '+site.capacity+' 位':'未接通'],
    ['现场收费','¥'+(lot?.fee||0)+'／次'],...(lot?[['泊位用途',parkingAllocationText(P.allocations(lot))]]:[]),
    ...(site&&!site.shared?[['当前分项占用','普通 '+site.ordinaryOccupied+' / '+site.ordinaryCapacity+' · 换乘 '+site.transferOccupied+' / '+site.transferCapacity]]:[]),['月养护','¥'+(spec?.monthly||0)],['本轮已停',site?.visits||0]]);
   return;
  }
 }
 if(selected.station){const s=city.transit.stations.find(x=>x.id===selected.station),f=T.FACILITIES[s?.type];if(f){
  const access=transitRoadProof(s,f.radius),listed=city.transit.lines.filter(l=>l.stops.includes(s.id)),operable=listed.filter(l=>transitMetrics.lines[l.id]?.valid).length;
  txt.innerHTML=lines([['枢纽',f.name+' '+clean(s.id)],['养护','¥'+f.monthly],['道路接驳',access.ok?'已接驳 · '+clean(access.edge)+' · 约 '+format.format(access.distance)+' 米':access.reason],['可用／经过线路',operable+' / '+listed.length]]);
  return;
 }}
 if(selected.utility){const u=utilityMetrics.lines[selected.utility];if(u){txt.innerHTML=lines([['线路',u.type==='water'?'水管':'电线'],['已连接源',u.connected?'是':'否'],['强度',Math.round((u.strength||0)*100)+'%'],['长度',Math.round(u.length)+' m']]);return;}}
 if(selected.district){const d=districtMetrics.districts[selected.district];if(d){txt.innerHTML=lines([['特别区',D.TYPES[d.type]?.name||'特别区'],['适宜度',Math.round(d.suitability*100)+'%'],['岗位',d.jobs],['产出',d.production],['净收入','¥'+format.format(d.net)],['状态',clean(d.reason)]]);return;}}
 if(selected.lot){const l=city.civic.lots.find(l=>l.id===selected.lot);if(l){const sec=E.sector(l),v=econ.lots[l.id],m=metrics.lots[l.id];txt.innerHTML=lines([['业态',sec.name],['容量',m?.capacity||0],['岗位',v?.jobs||0],['在岗',L.report(city.labor).byWork?.[l.id]?.employees??v?.employees??0],['人口',v?.population||0],...(l.type==='residential'&&L.report(city.labor).byHome?.[l.id]?[['就业',L.report(city.labor).byHome[l.id].employed+' 人']]:[]),...(l.type==='residential'&&Q.report(city.education).byLot[l.id]?[['通学',Q.report(city.education).byLot[l.id].enrolled+' 人上学 · '+Q.report(city.education).byLot[l.id].waiting+' 人候补']]:[]),['产出',Object.entries(v?.output||{}).map(([k,n])=>(E.PRODUCTS[k]?.name||k)+' '+format.format(n)).join('／')||'—'],...laborBuildingInfo(l),...careerBuildingInfo(l),...wellbeingBuildingInfo(l),['发展',m?.reason||'—']]);const b=document.createElement('button');b.type='button';b.id='selected-lot-growth';b.textContent='排查该地块成长门槛';b.onclick=()=>openLotGrowth(l.id);txt.append(b);return;}}
 if(e){
  const works=PW.report(city.publicWorks),condition=works.assets[e.id]?.condition??100;
  const heights=e.pts.map(p=>p.z),flow=liveQueues||micro?.stats(),q=flow?.directions?.[e.id]||[];
  const direction=(a,b)=>{
   const da=n.nodes.find(q=>q.id===a),db=n.nodes.find(q=>q.id===b);
   return da&&db?'向'+bearing(da,db):'—';
  };
  const parkingAt=id=>{
   const sites=Object.values(flow?.parking?.sites||{}).filter(x=>x.node===id);
   return [sites.reduce((n,s)=>n+s.occupied,0),sites.reduce((n,s)=>n+s.capacity,0)];
  };
  const detail=q.flatMap((v,i)=>{
   if(i&&e.oneway)return [];
   const name=i?direction(e.b,e.a):direction(e.a,e.b);
   const why=Object.entries(v.causes).sort((a,b)=>b[1]-a[1]).filter(x=>x[1]>0);
   return [[name+'排队',v.queued+' 辆 · '+Math.round(v.tail)+' m'],
    ...(['traffic','parking'].includes(layer)?[[name+'终点停车',parkingAt(i?e.a:e.b).join(' / ')+' 位']]:[]),
    ...(v.spill?[[name+'瓶颈','队尾已堵到入口']]:[]),
    ...(why.length?[[name+'主要原因',v.blockedBy?'下游 '+clean(v.blockedBy)+' 无入口空间':Traffic.causeNames[v.causes.parking?'parking':why[0][0]]]]:[])];
  });
  const section=N.crossSection(e),liveRoad=effective?.edges.find(x=>x.id===e.id);
  txt.innerHTML=lines([['道路',N.profiles[e.profile]?.name||'道路'],['长度',Math.round(e.len)+' m'],
   ['高程',Math.round(Math.min(...heights))+' → '+Math.round(Math.max(...heights))+' m'],['方向',e.oneway?'单行':'双向'],['分向车道',section.forward+' 条'+direction(e.a,e.b)+(section.reverse?' · '+section.reverse+' 条'+direction(e.b,e.a):' · 单行')],['公交专用',section.busOffsets.length+' 条'],
   ['道路限速',wellNum(e.speed)+' km/h'+(liveRoad&&liveRoad.speed!==e.speed?' · 道路状态修正 '+wellNum(liveRoad.speed)+' km/h':'')],
   ['断面宽度',wellNum(section.width)+' m'],
   ['通行',incident.roadwork===e.id?'养护临时封闭，次月结算后开放':(incident.closed||[]).includes(e.id)?'汛期临时封闭':'开放'],['道路状态',wellNum(condition)+' / 100'],['在路车辆',(flow?.edgeOccupancy[e.id]||0)+' 辆'],...detail,
   ['通勤分配',Math.round(load[e.id]||0)+' 人／月'],...Object.entries(edgeFlows[e.id]||{}).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([k,v])=>[k,v+' 人'])]);
  if(tool==='inspect'&&!batch){
   const actions=document.createElement('div');actions.className='row road-inspection-actions';
   for(const [mode,name] of [['upgrade','从这一路段开始改造'],['drive','试路：这段的两个端点'],...(N.streetSection(e)&&e.len>=2*N.streetSectionMin?[['section','在这一路段设置分段点']]:[])]){
    const btn=document.createElement('button');btn.type='button';btn.textContent=name;btn.onclick=()=>startRoadInspectionAction(e.id,mode);actions.append(btn);
   }
   txt.append(actions);
  }
  return;
 }
 if(z){let lots=city.civic.lots.filter(l=>l.zoneId===z.id),list=[['用途',labels[z.type]||'分区'],['地块',lots.length],['已开发',lots.filter(l=>l.level>0).length],['最高等级',Math.max(0,...lots.map(l=>l.level))]];for(let k of serviceKeys().slice(0,7)){let m=lots.length?lots.reduce((s,l)=>s+(metrics.lots?.[l.id]?.[k]||0),0)/lots.length:0;list.push([serviceNames[k]||k,Math.round(m*100)+'%']);}txt.innerHTML=lines(list);return;}
 if(f){txt.innerHTML=lines([['设施',serviceNames[f.type]||'公共服务'],['编号',clean(f.id)],['预算',(city.civic.budgets?.[f.type]??100)+'%'],['作用',C.SERVICES[f.type]?.effect||'提供道路可达范围内的城市服务']]);
  if(tool==='inspect'&&CivicRelocation.supports(f.type)){
   const b=document.createElement('button');b.type='button';b.id='inspect-service-move';b.textContent='迁移此设施…';b.onclick=()=>startServiceMove(f.id);txt.append(b);
  }
  return;
 }
 txt.textContent='选择查阅并点击道路、建筑或设施。';
}
let driveResultCache=null;
function driveResult(){
 const n=effective||city.network,ids=driveProbe.ids;
 if(ids.length!==2)return null;
 if(driveResultCache?.net===n&&driveResultCache.ids===ids)return driveResultCache.out;
 const out=DriveReview.compare(city.network,n,...ids);
 driveResultCache={net:n,ids,out};return out;
}
function driveOverlay(label){
 const ids=driveProbe.ids,route=driveResult(),ui=$('drive-result');
 if(!ui)return null;
 const describe=(r,reason)=>r?Math.round(r.metres)+' m · 约 '+Math.round(r.seconds)+' 秒':reason;
 const text=route?.ok?'去程：'+describe(route.there,route.thereReason)+'；返程：'+describe(route.back,route.backReason)+'。时长按路况限速估算，不计红灯与排队。'+(batch?' 当前为批量蓝图路网。':''):route?.reason||(ids.length?'已选起点；点另一个路口检查往返。':'请选择起点。');
 if(ui.textContent!==text)ui.textContent=text;
 for(const [id,direction] of [['drive-there','there'],['drive-back','back']]){
  $(id).disabled=!route?.[direction];$(id).setAttribute('aria-pressed',String(driveProbe.direction===direction&&!!route?.[direction]));
 }
 $('drive-reset').disabled=!ids.length;
 const anchors=ids.map(id=>city.network.nodes.find(x=>x.id===id)).filter(Boolean);
 const r=route?.[driveProbe.direction];
 if(r){label((driveProbe.direction==='there'?'去程':'返程')+' · '+describe(r)+' · '+r.steps+' 段路');return {kind:'driveReview',points:r.points,width:4,arrow:true,marks:anchors};}
 if(route){label(route?.ok?'所选方向不通：'+(driveProbe.direction==='there'?route.thereReason:route.backReason):route.reason,true);return {kind:'driveReview',points:anchors.slice(0,1),marks:anchors,valid:false};}
 label(ids.length?'选择终点路口':'选择起点路口');return anchors.length?{kind:'driveReview',points:anchors,marks:anchors}:null;
}
let preview=null,frontageHoverTimer=0;
function updatePreview(){
 clearTimeout(frontageHoverTimer);
 return withBuildCity(()=>{
  if(tool!=='road'||draft.length||!batch?.roadChain?.tail||!hover)return updatePreviewWork();
  const previous=draft,tail=batch.roadChain.tail;
  draft=[{...tail,node:tail.id}];
  try{return updatePreviewWork();}finally{draft=previous;}
 });
}
function updatePreviewWork(){
 const guide=$('build-guide');
 const label=(message='',bad=false)=>{if(guide.textContent!==message)guide.textContent=message;guide.classList.toggle('bad',bad);guide.hidden=!message;};
 if(lensActive()){label();return;}
 if(pending){label();preview=pending.geometry;return;}
 // A touch tap has no hover. Keep its measured failure on the current
 // draft until the start/control point, options or underlying road map change.
 if(!hover&&tool==='road'&&roadFault&&roadFault.start===draft[0]&&roadFault.control===draft[1]&&
   roadFault.network===city.network&&roadFault.options===roadFaultOptions()){
  preview=roadFault.geometry;label(roadFault.reason,true);return;
 }
 if(tool==='roadSection'){
  const q=roadSectionPaint(),data=draft[0];
  preview=data?roadSectionOverlay(q,q?.point||data):null;
  label(q?q.ok?'蓝色：起点侧 · 金色：终点侧 · 审核前不改路':q.reason:'点地图上的普通地面道路',!!q&&!q.ok);
  return;
 }
 if(tool==='crossing'){
  const row=showCrossingData();
  label(row?'交会测量 · '+row.gap.toFixed(1)+' m · 不施工':'点选交会的地表位置');
  preview=row?{kind:'street-crossing',points:[row.lower.p,row.upper.p],marks:[row.lower.p,row.upper.p],strips:[row.lower.strip,row.upper.strip]}:null;
  return;
 }
 if(tool==='survey'){preview=surveyPreview(label);return;}
 if(tool==='driveReview'){preview=driveOverlay(label);return;}
 if(tool==='active'){
  if(bikeProof&&opts.activeAction==='bikeCommute'){
   const leg=bikeProof[bikeDirection];
   preview=leg.path?{points:leg.path.points,kind:'active',valid:leg.ok}:null;
   label((bikeDirection==='there'?'去程：':'返程：')+bikeProofText(leg),!leg.ok);return;
  }
  if(activeResult){preview={points:activeResult.points,kind:'active',valid:true,...(opts.activeAction==='stepFree'&&activeResult.barrier?{marks:[activeResult.barrier.point]}:{})};
   label(opts.activeAction==='stepFree'?(accessChoice==='stepFree'?'无台阶：':'常规：')+accessLegText(activeResult):Math.round(activeResult.meters)+' 米 · '+Math.round(activeResult.seconds)+' 模拟秒');return;}
  if(hover){
   const q=activePoint(hover);
   if(!draft.length){preview={points:[q],kind:'active'};label('点选慢行起点');return;}
   if(opts.activeAction==='build'){
    const r=A.plan(city.activeTravel,city.network,{type:opts.activeType,points:[draft[0],q],height:opts.activeHeight,approach:opts.activeApproach,snap:false},activeOpts());
    preview={points:r.link?.points||[draft[0],q],kind:'active',width:A.TYPES[opts.activeType].width,valid:r.ok};
    label(r.ok?Math.round(r.link.length)+' 米 · ¥'+format.format(r.cost):r.reason,!r.ok);return;
   }
   preview={points:[draft[0],q],kind:'active'};label('点选终点，系统检查是否可达');return;
  }
 }
 if(tool==='gridLife'&&hover){const d=GR.TYPES[opts.gridAsset],f=padShape(hover,d.width,d.depth),ok=f.every(onLand);
  preview={kind:'service',points:f,closed:true,valid:ok};label(ok?d.name+' · ¥'+format.format(d.cost):'设施需要整块可用陆地',!ok);return;}
 if(tool==='campusLife'&&hover){
  const d=CL.ASSETS[opts.campusAsset],z=campusZones().find(q=>q.id===opts.campusDistrict),f=padShape(hover,d.width,d.depth),ok=!!z&&f.every(p=>onLand(p)&&D.inPolygon(p,z.points));
  preview={kind:'service',points:f,closed:true,valid:ok};label(ok?d.name+' · ¥'+format.format(d.cost):'选择院内可建设地面',!ok);return;
 }
 if(tool==='parkLife'){
  if(!opts.parkDistrict){preview=null;label('请先到公园管理启用一处公园区。');return;}
  if(opts.parkMode==='path'&&draft.length){const points=hover?[...draft,{x:hover.x,y:hover.y,z:0}]:draft;preview={kind:'active',points,width:PL.PATHS[opts.parkPath].width};label('选了 '+draft.length+' 点 · 点击完成公园步道审核');return;}
  if(hover&&opts.parkMode==='asset'){const d=PL.ASSETS[opts.parkAsset],z=parkZones().find(q=>q.id===opts.parkDistrict),ok=!!z&&onLand(hover)&&D.inPolygon(hover,z.points);
   preview={kind:'service',points:parkFoot(hover,opts.parkAsset),closed:true,valid:ok};label(ok?d.name+' · ¥'+format.format(d.cost):'选择当前公园区内的陆地',!ok);return;}
 }
 if(tool==='junction'){label();preview=turnPreview;return;}
 if(tool==='parking'&&hover&&opts.parkingMode==='reserve'){
  const lot=parkingHit(hover);if(!lot){preview=null;label('指向要安排用途的停车场／车库');return;}
  const q=parkingReserveQuote(lot);
  preview={points:parkingOutline(lot,P.LOTS[lot.type]),closed:true,valid:true,kind:'parking'};
  label(parkingAllocationText(q.before)+' → '+parkingAllocationText(q.after));return;
 }
 if(tool==='upgrade'&&hover){
  const road=edgeAt(hover);
  if(!road){preview=null;label('指向要改造的现有道路');return;}
  const q=roadUpgradeQuote(road);preview=q.geometry;
  if(!q.ok){label(q.reason,true);return;}
  const occupied=q.lots.filter(x=>x.developed).length;
  label('¥'+format.format(q.cost)+' · '+q.info+(q.lots.length?' · 涉及 '+q.lots.length+' 块地'+(occupied?' / '+occupied+' 栋已开发':''):' · 无新增征地'));return;
 }
 if(usingSwitchback()){
  const q=paintSwitchback(),spot=hover?switchPoint(hover):null;
  if(q){
   const guide=spot&&draft.length<roadSwitch.max&&N.dist(draft.at(-1),spot)>=roadSwitch.minLeg;
   preview={...q.geometry,...(guide?{paths:[{points:[draft.at(-1),spot],purpose:'switchback-next'}]}:{})};
  }else preview=draft.length||spot?{kind:'road',points:draft.length?draft:[spot],marks:draft}:null;
  label(q?(q.r.ok?switchInfo(q.proof):q.r.reason):'多点山路：点地图加点，完成后审核',!!q&&!q.r.ok);
  return;
 }
 if(tool==='road'&&hover){
  const end=draft.length?roadEndPoint(hover):roadPoint(hover,opts.startZ);
  const anchor=roadAnchor(end);
  if(!draft.length){preview={points:[end],kind:'road',snapped:!!(end.node||end.edge||end.gate)};const land=city.progression;
   const tile=G.tileAt(land,end),status=land.sandbox||land.legacy?'':tile?' · '+tile+(land.owned.includes(tile)?' 已拥有':' 未购买'):'';
   label('选起点 · '+anchor+' · '+Math.round(end.z)+' m'+status);return;}
  if(opts.shape==='curve'&&draft.length===1){
   preview={points:[draft[0],hover],kind:'line'};label('点击放置控制点，再选终点');return;
  }
  const {r,geometry}=roadDraft(end);preview=geometry;
  label(r.ok?[Math.round(N.length(geometry.points))+' m','¥'+format.format(r.cost),anchor,roadAngles(draft[0],end,end.alignment),geometry.junctions.length?geometry.junctions.length+' 处路口':'',geometry.overpasses.length?geometry.overpasses.length+' 处立体交叉（不接通）':''].filter(Boolean).join(' · '):r.reason,!r.ok);return;
 }
 if(tool==='utility'){
  const q=hover&&utilityPoint(hover);
  if(utilityWaypoints()){
   const extension=q&&draft.length<UTILITY_WAYPOINT_LIMIT&&(!draft.length||N.dist(draft.at(-1),q)>=1);
   const points=extension?[...draft,q]:draft;
   if(points.length<2){preview=points.length?{points,kind:'line',snapped:!!points[0].lineId}:null;label(draft.length?'起点已选 · 点下一处':'点选线路起点');return;}
   const plan=utilityDraft(points);preview=plan.geometry;
   label(plan.ok?(extension?'若落此点：':'已落点：')+'¥'+format.format(plan.cost)+' · '+plan.info:plan.reason,!plan.ok);return;
  }
  if(!q||!draft.length){
   const at=q||draft[0];
   preview=at?{points:[at],kind:'line',snapped:!!at.lineId}:null;
   label(draft.length?'已选起点，点击终点':q?.lineId?'吸附同类线路 · '+q.lineId:q?'点击选起点':'');
   return;
  }
  const plan=utilityDraft([draft[0],q]);preview=plan.geometry;
  label(plan.ok?'¥'+format.format(plan.cost)+' · '+plan.info:plan.reason,!plan.ok);return;
 }
 if(tool==='frontage'){
  if(opts.frontageMode==='rezone'){
   if(!draft.length||!hover){preview=(hover||draft[0])?{kind:'frontage',points:[hover||draft[0]]}:null;label(draft.length?'点另一角审核 · 已选起点':'点选改划范围的一角');return;}
   const origin=draft[0],end=hover;
   const geometry={kind:'frontage',points:zoneBox(origin,end),closed:true};preview=geometry;label('选取已有地块；点另一角审核');
   const current=city,month=city.month,cash=city.network.cash;
   frontageHoverTimer=setTimeout(()=>withBuildCity(()=>{
    if(tool!=='frontage'||opts.frontageMode!=='rezone'||pending||preview!==geometry||city!==current||city.month!==month||city.network.cash!==cash)return;
    const q=rezoningQuote(origin,end);preview=q.geometry;
    label([q.ok?'¥'+format.format(q.cost):q.reason,rezoningReadout(q)].filter(Boolean).join(' · '),!q.ok);
   }),100);
   return;
  }
  const point=hover?frontagePoint(hover):null,waypoints=opts.frontageMode==='waypoints';
  if(!draft.length){preview=point?{points:[point],kind:'frontage'}:null;label(hover&&!point?'请选择普通道路的地面路段':point?'点选沿街起点':'',!!hover&&!point);return;}
  const useHover=point&&(!waypoints||draft.length<12&&N.dist(point,draft.at(-1))>=2);
  const anchors=useHover?[...draft,point]:[...draft];
  if(anchors.length<2){preview={points:draft,kind:'frontage',marks:waypoints?draft:[]};label(hover&&!point?'请选择普通道路的地面路段':'已保留起点 · 请选择下一点',!!hover&&!point);return;}
  const match=frontagePlan(anchors),geometry=frontageShape(anchors,match);preview=geometry;
  if(!match.ok){label(match.reason,true);return;}
  const lengthText=match.segments.length+' 段街道 · '+Math.round(match.length)+' m';
  label(lengthText);
  const current=city,month=city.month,worldCash=city.network.cash;
  frontageHoverTimer=setTimeout(()=>withBuildCity(()=>{
   if(tool!=='frontage'||pending||preview!==geometry||city!==current||city.month!==month||city.network.cash!==worldCash)return;
   const quote=frontageQuote(anchors,match);preview=quote.geometry;
   label([quote.ok?lengthText+' · '+quote.lots+' 块 · ¥'+format.format(quote.cost):quote.reason,quote.skips].filter(Boolean).join(' · '),!quote.ok);
  }),120);
  return;
 }
 if(draft.length){
  let pts=[...draft];if(hover&&['polygon','frontage','utility','track','district'].includes(tool))pts.push(tool==='track'?trackPoint(hover):tool==='frontage'?groundRoad(hover)||hover:hover);
  preview={points:pts,valid:true,kind:tool==='track'?'road':tool,closed:['polygon','district'].includes(tool)&&pts.length>2};label();return;
 }
 if(tool==='social'&&hover){
  const tr={...city,civic:{...city.civic,lots:city.civic.lots}},q=socialBuild(tr,hover),k=R.TYPES[opts.socialType];
  preview={kind:'service',points:padShape(hover,k.width,k.depth),closed:true,valid:q.ok};
  label(q.ok?k.name+' · ¥'+format.format(q.cost):q.reason,!q.ok);return;
 }
 if(tool==='industry'&&hover){
  const tr={...city,civic:{...city.civic,lots:city.civic.lots}},q=industryBuild(tr,hover),s=X.MODULES[opts.industryKind];
  preview={kind:'service',points:padShape(hover,s.width,s.depth),closed:true,valid:q.ok};
  label(q.ok?industryName(q.module)+' · ¥'+format.format(q.cost):q.reason,!q.ok);return;
 }
 if(tool==='earth'&&hover){
  const q=earthPlan(hover);preview={...earthShape(hover),valid:q.ok};
  label(q.ok?'¥'+format.format(earthPrice(q))+' · '+earthSummary(q)+' · 当前 '+Math.round(F.height(city.terrain,landSurface,hover))+' m':q.reason,!q.ok);return;
 }
 if(tool==='taxiDepot'&&hover){preview={...taxiShape(hover),valid:onLand(hover)&&hasRoad(hover,S.TAXI_DEPOT.access,city.network)};label('出租车场 · ¥'+format.format(S.TAXI_DEPOT.cost));return;}
 if(placementType()&&hover){
  const q=placementQuote(hover);preview=q.geometry;
  label(q.ok?q.title+' · ¥'+format.format(q.cost)+' · '+q.info+q.impact:q.reason,!q.ok);return;
 }
 if(tool==='serviceMove'&&hover){
  const q=serviceMoveQuote(hover);preview=q.geometry;
  label(q.ok?'迁移 '+q.name+' · ¥'+format.format(q.cost)+' · 点选查看准确覆盖差异':q.reason,!q.ok);return;
 }
 preview=null;label();
}
let terrainViewCache=null;
function terrainScene(){
 if(!terrainActive())return null;
 if(terrainViewCache?.state===city.terrain)return terrainViewCache;
 const heights=[],spacing=14;
 for(let y=spacing/2;y<800;y+=spacing)for(let x=spacing/2;x<1200;x+=spacing){
  const p={x,y};if(N.water(p))continue;
  const h=F.height(city.terrain,landSurface,p),g=F.gradient(city.terrain,landSurface,p);
  if(Math.abs(h)>.1||Math.abs(g.dx??g.x??0)>.018)heights.push({x,y,h,shade:g.dx??g.x??0});
 }
 return terrainViewCache={state:city.terrain,heights,spacing,contours:F.contours(city.terrain,landSurface,{spacing:14,interval:5}).filter(q=>!N.water(q.a)&&!N.water(q.b))};
}
function showWorld(){
 const n=city.network,by=new Map(),parcels=new Map();
 for(const q of city.civic.lots){if(!parcels.has(q.zoneId))parcels.set(q.zoneId,[]);parcels.get(q.zoneId).push({...q,footprint:lotFootprint(q)});}
 for(let l of city.civic.lots){if(!by.has(l.zoneId))by.set(l.zoneId,[]);if(l.level>0)by.get(l.zoneId).push({...l,w:l.width,d:l.depth});}
 return {...n,gridSites:city.grid.sites,publicWorks:PW.report(city.publicWorks),campus:campusAssets(),parks:city.parks.parks,terrain:terrainScene(),activeTravel:city.activeTravel.links,parking:city.parking.lots.map(s=>({...s,width:P.LOTS[s.type].w,depth:P.LOTS[s.type].h})),buses:(effective||n).buses,utilities:city.utilities.lines,transit:city.transit,transitGates:T.gates(transitOpts()),roadGates:M.gates(mapId),districts:city.districts.districts,zones:city.civic.zones.map(z=>({...z,poly:z.polygon||z.poly||[],parcels:parcels.get(z.id)||[],buildings:by.get(z.id)||[]})),services:[...city.civic.services.map(s=>({...s,radius:130})),...city.education.sites.map(s=>({...s,width:Q.TYPES[s.type].width,depth:Q.TYPES[s.type].depth,type:'edu-'+s.type,radius:0})),...city.justice.sites.map(s=>({...s,width:J.TYPES[s.type].width,depth:J.TYPES[s.type].depth,type:'jst-'+s.type,radius:0})),...city.care.sites.map(s=>({...s,width:K.TYPES[s.type].width,depth:K.TYPES[s.type].depth,type:'csr-'+s.type,radius:0})),...city.industry.modules.map(s=>({...s,type:'ina-'+s.kind,radius:0})),...city.social.sites.map(s=>({...s,type:'soc-'+s.type,radius:0})),...(city.transitService?.taxiDepots||[]).map(s=>({...s,type:'taxi-depot',radius:0}))]};
}
canvas.addEventListener('contextmenu',e=>e.preventDefault());
const fingers=new Map();let touchGesture=null;
const mobilePanelOpen=()=>!!document.body.dataset.mobilePanel;
function screenPoint(x,y){const r=canvas.getBoundingClientRect();return {x:x-r.left,y:y-r.top};}
const TAP_SLOP=7;
function touchCenter(){
 const a=[...fingers.values()],first=a[0],second=a[1]||first;
 return {x:(first.x+second.x)/2,y:(first.y+second.y)/2,d:Math.hypot(first.x-second.x,first.y-second.y),angle:Math.atan2(second.y-first.y,second.x-first.x)};
}
function beginTouch(moved=false){
 if(moved||fingers.size>1)draftGesture=null;
 const c=touchCenter();
 touchGesture={...c,last:c,zoom:camera.zoom,world:view.screenToWorld(screenPoint(c.x,c.y),camera),moved:moved||fingers.size>1||panMode||panHeld||mapFocus||mobilePanelOpen()||(mode3d&&orbitTouch)};
}
canvas.addEventListener('pointerdown',e=>{
 if(drag||e.pointerType!=='touch'&&fingers.size)return;
 if(e.pointerType==='touch'){
  if(fingers.size>=2){
   // Ignore extra contacts rather than letting a third finger reset a pinch.
   if(touchGesture)touchGesture.moved=true;
   return;
  }
  fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId);
  beginTouch();if(touchGesture.moved){hover=null;updatePreview();}return;
 }
 if(e.button<0||e.button>2)return;
 const moved=e.button!==0||e.shiftKey||e.altKey||panHeld||panMode||mapFocus||mobilePanelOpen();
 drag={id:e.pointerId,world:atPoint(e),x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,moved,orbit:(e.button===2||e.altKey)&&!e.shiftKey&&!panHeld&&!panMode};
 canvas.setPointerCapture(e.pointerId);
 if(moved){canvas.style.cursor='grabbing';hover=null;updatePreview();}

});
canvas.addEventListener('pointermove',e=>{
 if(fingers.has(e.pointerId)){
  fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  const c=touchCenter(),g=touchGesture;
  if(g.moved||Math.hypot(c.x-g.x,c.y-g.y)>TAP_SLOP){
   g.moved=true;draftGesture=null;hover=null;updatePreview();
   if(mode3d){
    const b=g.last;
    if(fingers.size>1&&c.d>=10&&b.d>=10){
     renderer3d.pan(c.x-b.x,c.y-b.y);
     renderer3d.zoom(c.d/b.d,screenPoint(c.x,c.y));
     const d=Math.atan2(Math.sin(c.angle-b.angle),Math.cos(c.angle-b.angle));
     renderer3d.orbit(d*140,0);
    }else if(orbitTouch&&!panMode)renderer3d.orbit(c.x-b.x,c.y-b.y);
    else renderer3d.pan(c.x-b.x,c.y-b.y);
    g.last=c;sync3dZoom();return;
   }
   if(c.d>0&&g.d>0)camera.zoom=N.clamp(g.zoom*c.d/g.d,.26,3.2);
   const here=view.screenToWorld(screenPoint(c.x,c.y),camera);
   camera.x+=g.world.x-here.x;camera.y+=g.world.y-here.y;
  }return;
 }
 if(e.pointerType==='touch')return;
 if(drag&&drag.id===e.pointerId){
  if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<=5)return;
  drag.moved=true;draftGesture=null;canvas.style.cursor='grabbing';hover=null;
  if(mode3d){
   const dx=e.clientX-drag.lastX,dy=e.clientY-drag.lastY;
   if(drag.orbit)renderer3d.orbit(dx,dy);else renderer3d.pan(dx,dy);
   drag.lastX=e.clientX;drag.lastY=e.clientY;sync3dZoom();
  }else{const p=atPoint(e);camera.x+=drag.world.x-p.x;camera.y+=drag.world.y-p.y;}
  updatePreview();
 }else{hover=atPoint(e);updatePreview();}
});
canvas.addEventListener('pointerleave',()=>{hover=null;updatePreview();});
function onCanvas(e){const b=canvas.getBoundingClientRect();return e.clientX>=b.left&&e.clientX<b.right&&e.clientY>=b.top&&e.clientY<b.bottom;}
function releasePointer(e,cancelled=false){
 if(cancelled)draftGesture=null;
 if(fingers.has(e.pointerId)){
  const g=touchGesture;
  const tap=!cancelled&&fingers.size===1&&g&&!g.moved
   &&Math.hypot(e.clientX-g.x,e.clientY-g.y)<=TAP_SLOP&&!panMode&&!panHeld&&!mapFocus&&!mobilePanelOpen()&&!(mode3d&&orbitTouch)&&onCanvas(e);
  fingers.delete(e.pointerId);
  if(fingers.size)beginTouch(true);else touchGesture=null;
  if(tap){canvas.focus({preventScroll:true});if(mapFocus)return;if(!pickBandRoad(screenPoint(e.clientX,e.clientY))){const hit=atPoint(e);if(hit)pointerAction(hit);}}else if(mode3d)scenePreference();
 }else if(drag?.id===e.pointerId){
  const d=drag;drag=null;panCursor();
  if(!cancelled&&!d.moved&&!panMode&&!panHeld&&!mapFocus&&!mobilePanelOpen()&&onCanvas(e)&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<=5){
   canvas.focus({preventScroll:true});if(!pickBandRoad(screenPoint(e.clientX,e.clientY))){hover=atPoint(e);if(hover)pointerAction(hover);}
  }else {if(mode3d)scenePreference();updatePreview();}
 }
}
canvas.addEventListener('pointerup',e=>releasePointer(e));canvas.addEventListener('pointercancel',e=>releasePointer(e,true));
canvas.addEventListener('lostpointercapture',e=>{if(fingers.has(e.pointerId)||drag?.id===e.pointerId)releasePointer(e,true);});
function zoom(z,p){if(mode3d){renderer3d.zoom(z,p);sync3dZoom();scenePreference();}else camera.zoom=N.clamp(camera.zoom*z,.26,3.2);}
canvas.addEventListener('wheel',e=>{
 e.preventDefault();draftGesture=null;
 const units=e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1;
 const scale=Math.exp(-N.clamp(e.deltaY*units,-240,240)*.0015);
 if(mode3d){zoom(scale,screenPoint(e.clientX,e.clientY));return;}
 const a=atPoint(e);zoom(scale);const b=atPoint(e);
 camera.x+=a.x-b.x;camera.y+=a.y-b.y;updatePreview();
},{passive:false});
function panCursor(){canvas.style.cursor=(panMode||panHeld||mapFocus)?'grab':'';canvas.classList.toggle('temporary-pan',panHeld);}
function syncNavigation(){
 $('pan').setAttribute('aria-pressed',String(panMode));
 $('scene-orbit').setAttribute('aria-pressed',String(mode3d&&orbitTouch));
 const name=mapFocus?'地图专注':panHeld?'临时平移':panMode?'平移锁定':mode3d&&orbitTouch?'触屏转向':'点击选点／施工';
 $('navigation-state').textContent=name+' · '+(mapFocus||panHeld||panMode?'移动不会加入蓝图。':mode3d&&orbitTouch?'单指点按不施工；拖动调整角度。':'拖动不加点；短按才选点。');
 $('pan').textContent=panMode?'移动中':'移动';
 $('pan').setAttribute('aria-label',panMode?'移动模式，按下返回施工':'切换到移动模式');
 panCursor();
}
$('pan').onclick=()=>{panMode=!panMode;if(panMode)orbitTouch=false;syncNavigation();hover=null;updatePreview();};
function toggleMapFocus(){
 mapFocus=!mapFocus;
 document.body.classList.toggle('map-focus-mode',mapFocus);
 $('map-focus').setAttribute('aria-pressed',String(mapFocus));
 $('map-focus').setAttribute('aria-label',mapFocus?'退出专注':'地图专注');
 $('map-focus-label').textContent=mapFocus?'退出专注':'专注';
 $('map-focus').title=mapFocus?'退出地图专注（M 或 Esc）':'地图专注（M）';
 drag=null;hover=null;panHeld=false;syncNavigation();
 view.resize();if(mode3d)renderer3d.resize();
 lastSignature='';updatePreview();
 if(mapFocus){setMobilePanel('',false);$('map-region').scrollIntoView({block:'start',behavior:'instant'});$('map-focus').focus({preventScroll:true});}
}
$('map-focus').onclick=toggleMapFocus;
syncNavigation();
$('view-fit').onclick=()=>{
 if(mode3d){const opt=scenicCamera();renderer3d.reset({...opt,x:600,y:400,distance:Math.max(opt.distance,1560)});sync3dZoom();scenePreference();}
 else camera={x:600,y:400,zoom:N.clamp(Math.min((view.width-35)/1200,(view.height-26)/800),.26,1.5)};
 updatePreview();
};
$('zoom-in').onclick=()=>zoom(1.25);$('zoom-out').onclick=()=>zoom(.8);$('home').onclick=()=>{camera={x:600,y:400,zoom:1};if(mode3d){renderer3d.reset(scenicCamera());sync3dZoom();scenePreference();}};
let menuChild='',menuDestination=null;
const pauseDialog=$('pause-dialog'),settingsDialog=$('game-settings');
const lobbyURL=location.protocol==='file:'&&location.pathname.includes('试玩.html')?'https://www.weili.space/game/city/':'../index.html';
function modalOpen(){return !!document.querySelector('dialog[open]');}
function clearLeave(){
 menuDestination=null;
 for(const id of ['menu-leave-confirm','menu-leave-blocked','menu-leave-final'])$(id).hidden=true;
 $('menu-leave-recovery-choices').hidden=false;
}
function leaveDraftSummary(){
 return [
  batchVariants&&hasBatchWork()?['A','B'].map(variantWorkLabel).join('、'):batch?.items.length?'批量蓝图 '+batch.items.length+' 项':'',
  pending?'等待确认的施工蓝图 1 项':!batchVariants&&draft.length?'还在绘制 '+draft.length+' 个点':''
 ].filter(Boolean).join('、');
}
function openMenu(){
 if(modalOpen())return;
 clearLeave();$('menu-status').textContent='';$('pause-location').textContent=map.name+' · '+(sandbox?'规划沙盒':'经营模式')+' · 第 '+city.month+' 月';
 pauseDialog.showModal();$('resume-game').focus({preventScroll:true});
}
$('hall').onclick=openMenu;
$('resume-game').onclick=()=>{pauseDialog.close();canvas.focus({preventScroll:true});};
pauseDialog.addEventListener('close',()=>{clearLeave();lastAuto=performance.now();});
$('menu-save').onclick=()=>{$('menu-status').textContent=save()?'当前进度已保存。':saveError;};
function requestLeave(url){
 clearLeave();menuDestination=url;$('menu-status').textContent='';
 const draftText=leaveDraftSummary();
 if(draftText){
  $('menu-leave-draft-detail').textContent='未提交：'+draftText+'。如果存档成功，仅保留已施工部分；未提交内容将放弃。';
  $('menu-leave-confirm').hidden=false;$('menu-leave-cancel').focus();return;
 }
 leaveGame(url);
}
function leaveGame(url){
 if(!save()){
  $('menu-leave-confirm').hidden=true;
  $('menu-leave-blocked').hidden=false;
  $('menu-leave-error').textContent=saveError+' 仍在当前城市。';
  $('menu-leave-raw').hidden=recoveryRaw===null;
  $('menu-leave-blocked-title').focus();return;
 }
 batch=null;batchVariants=null;location.assign(url);
}
$('menu-lobby').onclick=()=>requestLeave(lobbyURL);
$('menu-website').onclick=()=>requestLeave('https://www.weili.space/');
function stayInMenu(){
 const source=menuDestination===lobbyURL?'menu-lobby':'menu-website';
 clearLeave();$('menu-status').textContent='';$(source).focus();
}
$('menu-leave-cancel').onclick=stayInMenu;
$('menu-leave-stay').onclick=stayInMenu;
$('menu-leave-apply').onclick=()=>{const target=menuDestination;if(target)leaveGame(target);};
$('menu-leave-backup').onclick=()=>downloadCityBackup('menu-status');
$('menu-leave-raw').onclick=downloadRawBackup;
$('menu-leave-discard').onclick=()=>{
 $('menu-leave-recovery-choices').hidden=true;$('menu-leave-final').hidden=false;
 const draftText=leaveDraftSummary(),destination=menuDestination===lobbyURL?'游戏主菜单':'网站首页';
 $('menu-leave-consequence').textContent='将返回'+destination+'，不会覆盖已有存档；离开后本页未保存的进度将丢失。'+(draftText?'也会放弃：'+draftText+'。':'');
 $('menu-leave-back').focus();
};
$('menu-leave-back').onclick=()=>{
 $('menu-leave-final').hidden=true;$('menu-leave-recovery-choices').hidden=false;$('menu-leave-discard').focus();
};
$('menu-leave-confirm-discard').onclick=()=>{
 if(menuDestination&&!$('menu-leave-final').hidden)location.assign(menuDestination);
};
function switchMenuChild(id){menuChild=id;pauseDialog.close();$(id).showModal();}
$('menu-files').onclick=()=>switchMenuChild('file-dialog');
const defaultMotion=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches;
function renderSettingsValues(){
 const motion=typeof prefs.motion==='boolean'?prefs.motion:defaultMotion(),preset=Object.hasOwn(drawProfiles,prefs.picture)?prefs.picture:'normal';
 if(animate!==motion)lastSignature='';
 animate=motion;
 $('motion-in-game').checked=animate;$('graphics-profile').value=preset;
 for(const b of $('graphics-preset-buttons').children)b.setAttribute('aria-pressed',String(b.dataset.pictureChoice===preset));
 if(preset!==picture)setPicture(preset);else renderGraphicsStatus();
 const menu=$('default-layer');
 menu.querySelector('[data-preserved]')?.remove();
 const saved=CityPreferences.overlayInfo(prefs);
 if(saved&&!Object.hasOwn(layers,saved.value)){
  const option=new Option('已保存的图层在此版本不可用（开局显示实景）',saved.value,true,true);
  option.disabled=true;option.dataset.preserved='true';menu.append(option);
 }
 menu.value=saved?.value??'none';
}
$('menu-settings').onclick=()=>{
 try{prefs=CityPreferences.latest(localStorage);}catch{}
 $('default-layer').innerHTML=$('layer').innerHTML;
 renderSettingsValues();$('settings-status').textContent='';
 switchMenuChild('game-settings');
};
window.addEventListener('storage',e=>{
 if(settingsDialog.open&&(e.key===prefKey||e.key===null)){
  try{prefs=CityPreferences.latest(localStorage);renderSettingsValues();}catch{}
 }
});
function renderAdaptiveHint(){
 const el=$('adaptive-map-status'),q=activeDraw(),on=picture==='adaptive';
 el.hidden=!on;
 if(on)el.textContent='自动画质：'+q.name+' · '+q.dpr+'× 上限 · 优先保留公共交通和路线标记';
}
function renderGraphicsStatus(){
 const q=activeDraw(),dpr=mode3d?renderer3d.dpr:view.dpr;
 const evidence=picture==='adaptive'?graphicsPacer.stats(adaptiveDraw):null;
 const clue=evidence?(evidence.samples?' · 最近绘图 P75 '+evidence.work.toFixed(1)+' ms（不含模拟）':' · 等待有效绘图样本'):'';
 $('graphics-status').textContent='当前 '+(mode3d?'3D':'平面')+' '+dpr+'× 像素密度 · '+(animate?'动画上限 '+q.fps+' 帧／秒 · 最多选择 '+q.actors+' 个活动对象绘制':'不绘制车辆和行人动画')+'。'+
  (evidence?'自动画质：'+q.name+clue+'。':'')+'平移、蓝图预览即时重绘；车流、容量、市库和存档不变。';
 renderAdaptiveHint();
}
function applyDrawingBudget(redraw=true){
 const q=activeDraw();view.dprCap=q.dpr;
 if(redraw)view.resize();
 if(renderer3d){renderer3d.opt.dprCap=q.dpr;renderer3d.opt.maxAgents=q.actors;if(redraw&&mode3d)renderer3d.resize();}
 lastSignature='';
}
function setPicture(next){
 if(!Object.hasOwn(drawProfiles,next))return;
 picture=next;if(next==='adaptive')adaptiveDraw=graphicsPacer.create(performance.now());
 applyDrawingBudget();renderGraphicsStatus();
}
document.addEventListener('visibilitychange',()=>{if(picture==='adaptive')graphicsPacer.enter(adaptiveDraw,performance.now());});
function saveGameSettings(changes){
 try{
  prefs=CityPreferences.update(localStorage,changes);renderSettingsValues();$('settings-status').textContent='设置已保存。';
 }catch{
  prefs={...prefs,...changes};renderSettingsValues();
  $('settings-status').textContent='设置只在本次游戏生效；原设置未被覆盖。';
 }
}
$('motion-in-game').onchange=()=>saveGameSettings({motion:$('motion-in-game').checked});
$('graphics-profile').onchange=()=>saveGameSettings({picture:$('graphics-profile').value});
$('graphics-preset-buttons').onclick=e=>{
 const b=e.target.closest('[data-picture-choice]');
 if(b)saveGameSettings({picture:b.dataset.pictureChoice});
};
$('default-layer').onchange=()=>{
 const item=$('default-layer').selectedOptions[0];
 if(item&&!item.disabled)saveGameSettings({overlay:item.value,overlayLabel:{id:item.value,title:item.textContent}});
};
$('graphics-reset').onclick=()=>saveGameSettings({picture:'normal',motion:defaultMotion()});
$('settings-back').onclick=()=>settingsDialog.close();
$('map-focus-from-settings').onclick=()=>{
 menuChild='';settingsDialog.close();
 if(!mapFocus)toggleMapFocus();
 else $('map-focus').focus({preventScroll:true});
};
for(const id of ['file-dialog','game-settings'])$(id).addEventListener('close',()=>{lastAuto=performance.now();if(menuChild===id){menuChild='';openMenu();}});
document.addEventListener('keydown',e=>{
 // Scrolling or typing in a panel cannot move the map or finish a drawing.
 // Escape still closes the topmost drawer or dialog through the normal path.
 if(e.key!=='Escape'&&e.target.closest('#construction-region,#reports-region,#batch-review'))return;
 const writing=e.target.matches('input,select,textarea,[contenteditable=true]');
 if(!mapFocus&&!writing&&!modalOpen()&&(e.metaKey||e.ctrlKey)&&['z','y'].includes(e.key.toLowerCase())){e.preventDefault();applyConstruction(e.shiftKey||e.key.toLowerCase()==='y'?'redo':'undo');return;}
 if(!writing&&!modalOpen()&&!e.target.closest('button,a,summary')&&e.code==='Space'){e.preventDefault();panHeld=true;syncNavigation();hover=null;updatePreview();return;}
 if(!writing&&!modalOpen()&&!e.metaKey&&!e.ctrlKey&&e.code==='KeyX'){e.preventDefault();snapHeld=true;updatePreview();return;}
 if(e.key==='Escape'){
  if(!modalOpen()&&document.body.dataset.mobilePanel){e.preventDefault();setMobilePanel('');return;}
  if(!modalOpen()&&mapFocus){e.preventDefault();toggleMapFocus();return;}
  if(!modalOpen()&&lensActive()){changeBand('all');e.preventDefault();return;}
  if(!modalOpen()&&!pending&&tool==='crossing'&&crossingFocus){crossingFocus=null;crossingPair=null;updatePreview();e.preventDefault();return;}
  if(!modalOpen()&&!pending&&tool==='survey'&&surveyPoints.length){surveyPoints=[];updatePreview();e.preventDefault();return;}
  if(!modalOpen()&&!pending&&tool==='driveReview'&&driveProbe.ids.length){driveProbe={ids:[],direction:'there'};updatePreview();e.preventDefault();return;}
  if(pauseDialog.open){e.preventDefault();if(!$('menu-leave-final').hidden)$('menu-leave-back').click();else if(menuDestination)stayInMenu();else $('resume-game').click();return;}
  if(modalOpen())return; // Browser closes the foreground dialog only.
  e.preventDefault();
  if(pending){endPlan(false);return;}
  if(!draft.length&&batch?.roadChain&&endRoadStroke())return;
  if(tool==='serviceMove'){leaveServiceMove();return;}
  if(turnNode&&tool==='junction'){turnNode=null;turnEnter=null;turnPreview=null;selected={};renderTurnEditor();updatePreview();return;}
  if(draft.length){draft=[];strokeHistory=[];selected={};hintDraft();updatePreview();renderDetails();renderEditActions();return;}
  openMenu();return;
 }
 if(modalOpen()||writing||e.metaKey||e.ctrlKey||e.altKey)return;
 // Focused controls retain native repeat/selection. Map shortcuts are also
 // available from the page background, without breaking menus or search.
 const interactive=e.target.closest('button,a,summary');
 if(!e.repeat&&e.code==='KeyV'&&!interactive&&!mapFocus){e.preventDefault();$('pan').click();return;}
 if(!e.repeat&&e.code==='KeyM'&&(!interactive||e.target===$('map-focus'))){e.preventDefault();toggleMapFocus();return;}
 if(!mapFocus&&!interactive&&e.code==='KeyR'&&placementType()&&(!pending||pending.geometry.placementInput)){e.preventDefault();if(!e.repeat)rotatePlacement(e.shiftKey?-1:1);return;}
 if(!interactive&&mode3d&&['q','e','r','f'].includes(e.key.toLowerCase())){
  e.preventDefault();const k=e.key.toLowerCase();orient(k==='q'?-34:k==='e'?34:0,k==='r'?-22:k==='f'?22:0);return;
 }
 if(!interactive&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','+','=','-','−','Home'].includes(e.key)){
  e.preventDefault();hover=null;
  if(e.key==='Home')$('view-fit').click();
  else if(!e.key.startsWith('Arrow'))zoom(['+','='].includes(e.key)?1.25:.8);
  else {
   const dx=e.key==='ArrowRight'?25:e.key==='ArrowLeft'?-25:0,dy=e.key==='ArrowDown'?25:e.key==='ArrowUp'?-25:0;
   if(mode3d){renderer3d.pan(-dx,-dy);scenePreference();}
   else {camera.x+=dx/camera.zoom;camera.y+=dy/camera.zoom;}
  }
  updatePreview();return;
 }
 if(!mapFocus&&!interactive&&e.key==='Enter'&&roadStrokeOpen()&&!usingSwitchback()){e.preventDefault();endRoadStroke();return;}
 if(!mapFocus&&!pending&&!interactive&&e.key==='Enter'&&(['bus','polygon','frontage','district','line'].includes(tool)||utilityWaypoints()||usingSwitchback()||tool==='parkLife'&&opts.parkMode==='path')){e.preventDefault();finish();}
});
document.addEventListener('keyup',e=>{if(e.code==='Space'){panHeld=false;syncNavigation();updatePreview();}if(e.code==='KeyX'){snapHeld=false;updatePreview();}});
window.addEventListener('blur',()=>{panHeld=false;snapHeld=false;hover=null;syncNavigation();updatePreview();});
function balanceInputs(){
 const t=metrics.totals||{},f=forecast,existing=metrics.services||{};
 const services=existing;
 const coverage=type=>{
  const counts=utilityMetrics?.types?.[type];
  if(counts?.managed)return (counts.reliableLots||0)/Math.max(1,t.developedLots||0);
  return services?.[type]?.coverage||0;
 };
 const labor=L.report(city.labor).totals,staff=industryReport?.total?.staff||0,scientists=Object.values(socialReport?.researchByHome||{}).reduce((a,v)=>a+(typeof v==='number'?v:Number(v.vocational||0)+Number(v.university||0)),0);
 return {mapGrant:map.grant,baseGrant:grant,baseNet:f.baseNet,cash:city.network.cash,population:t.population||0,employed:(labor?.employed||0)+staff+scientists,
  roadMetres:Math.round(city.network.edges.reduce((x,e)=>x+e.len,0)),ownedTiles:city.progression.owned.length,starterTiles:G.START[mapId]?.length??5,debt:city.finance.debt,
  serviceCoverage:Object.fromEntries(['water','power','fire','clinic'].map(k=>[k,coverage(k)])),
  expenses:{road:f.road,bus:f.bus,infra:f.infra,parking:f.parking,walking:f.walking,social:f.social,care:f.care,justice:f.justice,school:f.school,
   basicServices:['water','power','fire','clinic'].reduce((n,k)=>n+(services?.[k]?.monthly||0),f.infra+(K.basicMaintenance?.(city.care)||0)),civic:t.expense||0,interest:f.interest,principal:f.principal,
   advanced:Math.max(0,-f.transit)+Math.max(0,-f.district),transit:Math.max(0,-f.transit)}};
}
function moneyBadge(n){return (n<0?'−':'')+'¥'+format.format(Math.abs(n||0));}
function showBudgetSignal(){
 const q=forecast?.balance,b=$('cash-runway');if(!q)return;
 const f=forecast.finance,run=forecast.net<0?Math.floor(Math.max(0,city.network.cash)/Math.max(1,-forecast.net)):q.runway;
 const severity=(f.overdue>0||f.severity==='critical'||run!==null&&run<2)?'critical':(q.severity!=='stable'||run!==null&&run<6)?'watch':'stable';
 const state=severity==='critical'?'紧张':severity==='watch'?'留意':'稳定';
 b.hidden=severity==='stable';b.dataset.severity=severity;
 b.textContent=f.overdue>0?'预计部分债务逾期':run===null?'财政 '+state:'现金约撑 '+run+' 月';b.title=[...(q.reasons||[]).map(k=>B.REASONS[k]),...(f.reasons||[]).map(k=>V.REASONS[k])].filter(Boolean).join('；');
}
function showDifficulty(){
 const now=city.balance.mode,q=forecast.balance,p=B.MODES[now],v=$('balance-choice'),old=v.value;
 const can=!pending&&!batch&&now!=='sandbox'&&(now==='classic'?!city.balance.switched:city.balance.settlements===0);
 $('balance-choice-wrap').hidden=!can;v.value=can&&['standard','challenge'].includes(old)?old:now==='challenge'?'challenge':'standard';
 $('balance-mode').textContent=(now==='classic'?'旧档规则':p.name)+(can?' · 可在确认后选择难度':' · 当前存档');
 $('balance-mode-detail').textContent=p.description;
 const net=forecast.net,run=net<0?'含偿债按当前收支可撑 '+Math.floor(Math.max(0,city.network.cash)/Math.max(1,-net))+' 月':q.runway===null?'当前无月度现金缺口':'本月可用资金已耗尽';
 $('balance-runway').textContent=run+'。'+(q.reasons||[]).map(k=>B.REASONS[k]).filter(Boolean).join('；');
 $('balance-decomposition').innerHTML=lines(q.isNeutral?[['原有营运补助',moneyBadge(q.baseGrant)],['新增调整','¥0']]:[
  ['开城扶持',moneyBadge(q.starter)],['基础服务配套',moneyBadge(q.serviceMatch)],['超前道路',moneyBadge(-q.breakdown.roads)],
  ['用地维护',moneyBadge(-q.breakdown.land)],['高开支设施配套压力',moneyBadge(-q.breakdown.optional)],
  ['可用扶持余额',moneyBadge(q.remainingAid)],['相对旧规则净调整',moneyBadge(q.adjustment)]]);
 const last=B.report(city.balance).last;$('balance-last').textContent=last?'第 '+last.month+' 月实际结余 '+moneyBadge(last.net)+'（经营，未扣偿债）':'推进一月后显示实际收支。';
}
$('balance-mode-change').onclick=()=>{
 if(pending||batch||!checkCanSave())return;
 const tr=structuredClone(city),name=$('balance-choice').value;
 if(name===tr.balance.mode||!B.setMode(tr.balance,name,{confirm:true}))return notify('当前存档不再允许切换此难度',true);
 $('budget-dialog').close();beginPlan(tr,{ok:true},{kind:'balance',points:[]},'采用 '+B.MODES[name].name,'balance','确认后本城使用该规则，不能靠切换重启扶持');
};
$('cash-runway').onclick=()=>{$('budget').click();};
function clearServiceBudgetQuote(note=''){
 $('service-budget-status').textContent=note;$('service-budget-figures').replaceChildren();$('service-budget-affected').replaceChildren();
}
function fillServiceBudgetQuote(){
 const list=$('service-budget-type');
 if(!list.options.length)list.replaceChildren(...serviceKeys().filter(k=>Object.hasOwn(C.SERVICES,k)).map(k=>new Option(serviceNames[k]||k,k)));
 if(!list.options.length)return;
 $('service-budget-percent').value=city.civic.budgets[list.value]??100;
 clearServiceBudgetQuote('这里是只读对照，不修改市政经费。');
}
function showServiceBudgetQuote(){
 const list=$('service-budget-type'),type=list.value,field=$('service-budget-percent');
 clearServiceBudgetQuote();
 if(!field.checkValidity()){clearServiceBudgetQuote('请输入 0–150 的整数。');return;}
 const q=ServiceBudgetView.quote(city.civic,activeRoads,civicOptions(),metrics,type,field.valueAsNumber);
 if(!q){clearServiceBudgetQuote('该服务不适用此试算。');return;}
 if(q.special){clearServiceBudgetQuote('环卫经费由道路养护与环卫系统按实际负荷结算；此处不对它做静态估值。');return;}
 const managed=['water','power'].includes(type)&&U.isManaged(city.utilities,type);
 $('service-budget-status').textContent=q.currentPercent+'% → '+q.wanted+'% · 只试算，不扣款。'+(managed?'本城启用了实体管网，试算不会改变实体网络覆盖。':'增加预算不能打通断开的道路。');
 const f=(a,b)=>a+' → '+b;
 $('service-budget-figures').innerHTML=lines([
  ['设施每月支出',f(moneyBadge(q.before.cost),moneyBadge(q.after.cost))],['有效设施',f(q.before.active,q.after.active)],
  ['覆盖达标／评估建筑',f(q.coveredBefore,q.coveredAfter)+'／'+q.eligible],
  ['已达标住宅中的居民',f(q.residentsBefore,q.residentsAfter)+' 人']
 ]);
 const locs=$('service-budget-affected'),tip=document.createElement('p');
 tip.className='help';tip.textContent=q.changed?'跨过覆盖线的建筑 '+q.changed+' 处；列出 '+q.rows.length+' 处，可定位。':'没有已开发建筑跨过覆盖线。';
 locs.append(tip);
 for(const r of q.rows){
  const n=document.createElement('div'),label=document.createElement('span'),b=document.createElement('button');
  n.className='service-budget-site';n.dataset.lot=r.id;label.textContent=(labels[r.zone]||'地块')+' '+r.id+' · '+f(Math.round(r.before*100)+'%',Math.round(r.after*100)+'%')+(r.pop?' · '+r.pop+' 人':'');
  b.type='button';b.textContent='定位';b.setAttribute('aria-label','定位 '+r.id);
  b.onclick=()=>{$('budget-dialog').close();setLayer(type);focusView(r.x,r.y,1.35);selected={lot:r.id};revealSelection();};
  n.append(label,b);locs.append(n);
 }
}
$('service-budget-type').onchange=fillServiceBudgetQuote;
$('service-budget-percent').oninput=()=>clearServiceBudgetQuote('输入已变化，点击「对照目前经费」重新计算。');
$('service-budget-quote').onclick=showServiceBudgetQuote;
const runway=CityBudgetRunway,runwayFields=['horizon','tax','bus','fire'];
let runwayJob=null,runwayResult=null,runwayBranchStarted=false;
function resetBudgetRunway(){
 const f=city.finance,fire=city.civic.budgets.fire??100;
 $('budget-runway-tax').value=f.tax;$('budget-runway-bus').value=f.frequency;$('budget-runway-fire').value=fire;
 $('budget-runway-baseline').textContent='现行：税率 '+f.tax+'% · 基础公交'+(f.frequency==='frequent'?'加密':'常规')+' · 常规消防经费 '+fire+'%。'+(pending||batch||draft.length?'未确认的绘制和施工蓝图不计入。':'');
 clearBudgetRunway('设置方案后点击「开始推演」。');
}
function clearBudgetRunway(note){
 runwayResult=null;$('budget-runway-result').hidden=true;$('budget-runway-status').textContent=note;
}
function budgetRunwayRow(cells){
 const tr=document.createElement('tr');for(const [i,v] of cells.entries()){
  const c=document.createElement(i?'td':'th');if(!i)c.scope='row';c.textContent=v;tr.append(c);
 }
 return tr;
}
function showBudgetRunway(res){
 runwayResult=res;
 const no=(x,label)=>x===null?'期间未见'+label:'最早在第 '+x+' 月观察到'+label;
 $('budget-runway-cards').replaceChildren(...[['维持现行',res.base],['试行方案',res.trial]].map(([title,q])=>{
  const section=document.createElement('section'),name=document.createElement('h4'),risk=document.createElement('p'),services=document.createElement('p');
  name.textContent=title+' · 期末 '+moneyBadge(q.closing);
  risk.textContent=no(q.firstNegative,'期末现金为负')+'；'+no(q.firstOverdue,'债务逾期')+'。';
  services.textContent=no(q.firstRisk,'基础服务缺口')+(q.peakRisk?'（最多同时影响 '+format.format(q.peakRisk)+' 人）':'')+'。';
  section.append(name,risk,services);return section;
 }));
 const months=$('budget-runway-months');
 months.replaceChildren(...res.base.rows.map((v,i)=>{
  const q=res.trial.rows[i],d=q.closing-v.closing,row=budgetRunwayRow(['第 '+v.month+' 月',moneyBadge(v.closing),moneyBadge(q.closing),(d>0?'+':'')+moneyBadge(d)]);
  row.dataset.runwayRisk=String(v.closing<0||q.closing<0||v.overdue>0||q.overdue>0);return row;
 }));
 const selector=$('budget-runway-month');
 selector.replaceChildren(...res.base.rows.map((r,i)=>new Option('第 '+r.month+' 月',String(i))));
 $('budget-runway-result').hidden=false;showBudgetRunwayMonth();
 const d=res.endingDelta;
 $('budget-runway-status').textContent='以第 '+(res.base.rows[0].month-1)+' 月城市为起点，两份副本均已结算 '+res.request.horizon+' 月。方案期末相差 '+(d>0?'+':'')+moneyBadge(d)+'。当前城市没有变更。';
}
function showBudgetRunwayMonth(){
 if(!runwayResult)return;
 const i=+$('budget-runway-month').value,a=runwayResult.base.rows[i],b=runwayResult.trial.rows[i];
 if(!a||!b)return;
 const number=n=>format.format(n)+' 人',percent=n=>n===null?'无同月记录':wellNum(n*100)+'%',cash=n=>n===null?'无同月记录':moneyBadge(n);
 $('budget-runway-breakdown').replaceChildren(...[
  ['期初市库','opening',cash],['结算经营净额','operating',cash],['其中经营扶持与配套','aid',cash],
  ['其中应急与转介支出','incidents',cash],['其中直接市税','tax',cash],['公交基础支出（替换前）','busBase',cash],
  ['客运实况入账调整','serviceAdjustment',cash],['实付债务','debtPaid',cash],['尚未足额偿还','overdue',cash],['一次性合约拨款','grant',cash],
  ['其他现金变动','other',cash],['期末市库','closing',cash],['受任一基础服务缺口影响','atRisk',number],['其中缺水','waterRisk',number],
  ['其中缺电','powerRisk',number],['其中无道路','noRoad',number],['已入住居民','residents',number],
  ['常规消防覆盖','fireCoverage',percent],['常规消防月支出','fireExpense',cash]
 ].map(([label,k,fmt])=>budgetRunwayRow([label,fmt(a[k]),fmt(b[k])])));
}
function startBudgetRunway(){
 if(runwayJob||!$('budget-dialog').open)return;
 const q=runway.assumptions({horizon:+$('budget-runway-horizon').value,tax:$('budget-runway-tax').valueAsNumber,
  frequency:$('budget-runway-bus').value,fire:$('budget-runway-fire').valueAsNumber});
 if(!q){for(const k of ['tax','fire'])if(!$('budget-runway-'+k).reportValidity())break;return;}
 const nonce=globalThis.crypto?.randomUUID?.()||String(Date.now())+'-'+Math.random();
 const src=new URL(location.href);src.searchParams.set('ledger-runner','1');src.searchParams.delete('view');src.searchParams.delete('menu');src.hash='';
 const frozen=structuredClone(city);
 if(serviceOps&&serviceOwner===city)frozen.transitService=serviceOps.snapshot();
 const branches=['base','trial'].map(kind=>{
  const frame=document.createElement('iframe');frame.setAttribute('sandbox','allow-scripts');frame.title=kind==='base'?'现行政策只读推演':'方案政策只读推演';frame.hidden=true;
  return {kind,frame,progress:0,rows:null};
 });
 const setRunning=on=>{
  $('budget-runway-run').disabled=on;$('budget-runway-cancel').hidden=!on;
  for(const k of runwayFields)$('budget-runway-'+k).disabled=on;
 };
 const progress=()=>{
  $('budget-runway-status').textContent='正在结算两份城市副本：现行 '+branches[0].progress+' / '+q.horizon+' 月，方案 '+branches[1].progress+' / '+q.horizon+' 月。';
 };
 const finish=(note='',result=null,focus=false)=>{
  if(!runwayJob)return;
  window.removeEventListener('message',receive);clearTimeout(timer);
  for(const t of branches)t.frame.remove();
  runwayJob=null;setRunning(false);
  if(result)showBudgetRunway(result);else clearBudgetRunway(note);
  if(focus&&$('budget-dialog').open)$('budget-runway-run').focus({preventScroll:true});
 };
 const receive=e=>{
  const v=e.data,t=branches.find(b=>b.frame.contentWindow===e.source);
  if(!t||v?.nonce!==nonce)return;
  if(v.type==='city-runway-progress'&&Number.isSafeInteger(v.months)&&v.months>=t.progress&&v.months<=q.horizon){t.progress=v.months;progress();}
  if(v.type!=='city-runway-result'||t.rows)return;
  if(!Array.isArray(v.rows)){finish('这座城市未能完成推演；当前进度和存档没有变。');return;}
  t.rows=v.rows;
  if(!branches.every(b=>b.rows))return;
  const result=runway.compare(branches[0].rows,branches[1].rows,q);
  finish(result?'':'未能核对两份副本的逐月现金，未显示结果。当前城市没有变更。',result,true);
 };
 const timer=setTimeout(()=>finish('城市副本未在限定时间内完成，可以先试 3 个月。当前城市没有变更。',null,true),45000);
 runwayJob={cancel:focus=>finish('已取消；政策、月份和存档没有变更。',null,focus)};
 window.addEventListener('message',receive);clearBudgetRunway('正在建立两份城市副本……');setRunning(true);$('budget-runway-cancel').focus({preventScroll:true});
 for(const t of branches){
  t.frame.addEventListener('load',()=>t.frame.contentWindow?.postMessage({type:'city-runway-study',nonce,world:frozen,request:q,trial:t.kind==='trial'},'*'),{once:true});
  t.frame.src=src.href;document.body.append(t.frame);
 }
}
async function serveBudgetRunway(e){
 const data=e.data;
 if(!scenarioRunner||e.source!==parent||data?.type!=='city-runway-study'||typeof data.nonce!=='string'||runwayBranchStarted)return;
 runwayBranchStarted=true;
 const send=(type,rest)=>parent.postMessage({type,nonce:data.nonce,...rest},'*');
 try{
  const q=runway.assumptions(data.request);
  if(!q||typeof data.trial!=='boolean')throw Error('invalid study');
  const trial=stateStore.restore(data.world);
  scenarioControl='runway-'+data.nonce;trial.systemLedger=SL.create(scenarioControl);
  if(data.trial){
   trial.finance.tax=q.tax;trial.finance.frequency=q.frequency;
   if(!C.setBudget(trial.civic,'fire',q.fire))throw Error('invalid funding');
  }
  if(!changeCity(trial))throw Error('cannot initialize');
  const rows=[];
  for(let i=0;i<q.horizon;i++){
   await new Promise(resolve=>setTimeout(resolve,0));
   let row=null;
   tick(drivers=>{
    row=runway.settlement(SL.report(city.systemLedger).last,B.report(city.balance).last,runway.householdRisk(city.civic.lots,metrics.lots),drivers);
   });
   if(!row)throw Error('unreconciled cash');
   rows.push(row);send('city-runway-progress',{months:i+1});
  }
  send('city-runway-result',{rows});
 }catch{send('city-runway-result',{rows:null});}
}
window.addEventListener('message',serveBudgetRunway);
$('budget-runway-run').onclick=startBudgetRunway;$('budget-runway-cancel').onclick=()=>runwayJob?.cancel(true);
$('budget-runway-month').onchange=showBudgetRunwayMonth;
for(const key of runwayFields)$('budget-runway-'+key).addEventListener('input',()=>clearBudgetRunway('假设已更改，请重新推演。'));
$('budget-dialog').addEventListener('close',()=>runwayJob?.cancel(false));
function budgetInfo(){
 showDifficulty();
 fillServiceBudgetQuote();
 if($('capital-outlook').open)renderCapitalOutlook();
 const f=city.finance,t=metrics.totals||{};$('tax').value=f.tax;$('frequency').value=f.frequency;budgetPolicyQuote();resetBudgetRunway();
 const q=BudgetView.forecast(forecast,t,grant,city.network.cash,city.month);
 const shown=items=>lines(items.map(({label,amount})=>[label,amount===null?'无记录':moneyBadge(amount)]));
 if(q){
  $('budget-period').textContent='按当前运营估算第 '+q.month+' 月；不含尚未结算的合约拨款和应急开销，不会提前改动市库。';
  $('budget-kpis').innerHTML=[['经营净额',q.operatingNet],['预计现金变动',q.net],['预计期末市库',q.remaining]].map(([label,v])=>'<div><span>'+label+'</span><strong data-negative="'+(v<0)+'">'+moneyBadge(v)+'</strong></div>').join('');
  const d=q.debt;$('budget-credit-note').textContent='借款余额 '+moneyBadge(V.report(city.credit).debt)+' · 下月到期 '+moneyBadge(d.due)+' · 预计实付 '+moneyBadge(d.paid)+(d.owed?' · 预计未付 '+moneyBadge(d.owed):'')+(d.reserve?' · 准备金 '+moneyBadge(d.reserve)+' 不自动偿债':'');
  $('budget-expense-rank').textContent=q.expenseRank.length?'最大运营开支：'+q.expenseRank.map(r=>r.label+' '+moneyBadge(r.amount)).join('；'):'当前没有可排名的运营开支。';
  const fiscal=forecast.laborTax,memos=Number.isFinite(fiscal?.payrollTax)?[{label:'其中就业工资税（已含在就业财政净调整中）',amount:fiscal.payrollTax}]:[];
  $('budget-info').innerHTML=shown([...q.operating,...memos,{label:'经营净额',amount:q.operatingNet},{label:'预计实付本金',amount:-d.principal},{label:'预计实付利息',amount:-d.interest},{label:'月结预测',amount:q.net}]);
  $('budget-equation').textContent=q.reconciled?'预测已对账：经营净额减预计实付债务等于市库现金变动。':'细项未能与预测总额完全对账，请以总额为准。';
 }else{
  $('budget-period').textContent='当前没有可用的预测。';for(const key of ['budget-kpis','budget-credit-note','budget-expense-rank','budget-info','budget-equation'])$(key).replaceChildren();
 }
 const a=BudgetView.actual(SL.report(city.systemLedger).last);
 $('budget-actual-wrap').hidden=!a;
 $('budget-actual-status').textContent=a?'第 '+a.month+' 月实际账目 · '+({passed:'期初与期末市库已对账',failed:'发现差额，请查看明细',missing:'这期记录不足以对账'}[a.status]):'推进一个月后显示实际账目；旧档未记录的月份不会显示为零。';
 const emergency=I.report(city.civicEvents),referral=city.justice.last,actualRows=[];
 for(const r of a?.rows||[]){
  actualRows.push(r);
  if(r.id==='incidentCost'&&emergency.month===a.month&&referral?.month===a.month&&Number.isFinite(referral.communityCost)&&r.amount===-emergency.cost-referral.communityCost){
   actualRows.push({label:'其中本月应急支出（已计入）',amount:-emergency.cost},{label:'其中当月社区转介（已计入）',amount:-referral.communityCost});
  }
 }
 $('budget-actual').innerHTML=shown(actualRows);
}
function renderCapitalOutlook(){
 const out=$('capital-outlay'),monthly=$('capital-monthly'),result=$('capital-result'),rows=$('capital-rows'),table=$('capital-table');
 rows.replaceChildren();table.hidden=true;
 if(!out.checkValidity()||!monthly.checkValidity()){result.textContent='请输入 0 至 50,000,000 的整数金额。';return;}
 const view=DevelopmentView.plan(city.credit,{cash:city.network.cash,month:city.month,operating:forecast.operatingNet},
  {amount:out.valueAsNumber,monthly:monthly.valueAsNumber,horizon:+$('capital-horizon').value});
 if(!view.ok){
  result.textContent=view.reason==='upfront'?'当前可动用 '+moneyBadge(view.available)+'，一次性支出尚差 '+moneyBadge(view.shortage)+'。准备金 '+moneyBadge(view.reserve)+' 不自动划转。':'当前数据不能进行有效试算。';return;
 }
 const issue=q=>[q.firstNegative?'第 '+q.firstNegative+' 月现金转负':'所选期间现金未转负',q.firstUnpaid?'第 '+q.firstUnpaid+' 月首笔未足额偿还':'所选期间债务均足额支付'].join('，');
 result.textContent='首项支出后可用 '+moneyBadge(view.afterUpfront)+'，保护准备金 '+moneyBadge(view.reserve)+' 不自动划转。不建设：'+issue(view.base)+'；建设后：'+issue(view.withProject)+'。只读试算，不会新建工程或改动市库。';
 table.hidden=false;rows.replaceChildren(...view.withProject.rows.map((r,i)=>{
  const tr=document.createElement('tr'),before=view.base.rows[i];
  tr.dataset.month=String(r.month);tr.dataset.warning=String(r.closing<0||r.paid<r.due);
  for(const [j,v] of ['第 '+r.month+' 月',moneyBadge(before.closing),moneyBadge(r.closing),moneyBadge(r.due)+'／'+moneyBadge(r.paid)].entries()){
   const cell=document.createElement(j?'td':'th');if(!j)cell.scope='row';cell.textContent=v;tr.append(cell);
  }
  return tr;
 }));
}
$('capital-compare').onclick=renderCapitalOutlook;
for(const k of ['capital-outlay','capital-monthly','capital-horizon'])$(k).addEventListener('input',()=>{
 $('capital-table').hidden=true;$('capital-result').textContent='输入已有变动，重新点击「试算」再查看结果。';
});
function budgetPolicyQuote(){
 const current=city.finance,nextTax=$('tax').valueAsNumber,nextFreq=$('frequency').value,el=$('budget-policy-quote');
 if(!Number.isInteger(nextTax)||nextTax<5||nextTax>16||!['frequent','normal'].includes(nextFreq)){el.textContent='请输入 5–16 的整数税率。';return null;}
 if(pending||batch){el.textContent='先确认或取消当前施工蓝图，再改政策。';return null;}
 const dirty=nextTax!==current.tax||nextFreq!==current.frequency;
 if(!dirty){el.textContent='修改设置可看静态税收与基础公交支出的变化；未点击应用前不生效。';return {nextTax,nextFreq,dirty};}
 const setting={...current,tax:nextTax,economy:city.economy};
 const direct=C.quoteDirectTax(city.civic,metrics.lots,{tax:nextTax,sectorFor:lot=>E.modifiers(lot,setting,econ)});
 const currentTax=metrics.totals?.income;
 const buses=city.network.buses.filter(b=>!b.broken).length,counts={normal:220,frequent:410};
 const busDelta=(counts[nextFreq]-counts[current.frequency])*buses;
 const sign=v=>(v>0?'+':'')+moneyBadge(v);
 el.textContent=(Number.isFinite(direct)&&Number.isFinite(currentTax)?'现有税基税收 '+sign(direct-currentTax)+' · ':'暂无可用税基 · ')
  +'基础公交支出 '+sign(busDelta)+'（'+buses+' 条连通线路）。不含人口、市场和实际客流变化；这不是完整月结。';
 return {nextTax,nextFreq,dirty};
}
$('tax').oninput=budgetPolicyQuote;$('frequency').onchange=budgetPolicyQuote;
$('budget').onclick=()=>{$('budget-policy-status').textContent='';budgetInfo();$('budget-dialog').showModal();};
$('tax-apply').onclick=()=>{
 if(!$('tax').reportValidity())return;
 const q=budgetPolicyQuote(),note=$('budget-policy-status');
 if(!q)return;if(!q.dirty){note.textContent='政策未变化，没有覆盖存档。';return;}
 if(!checkCanSave()){note.textContent=saveError||'当前存档无法写入。';return;}
 const tr=structuredClone(city);tr.finance.tax=q.nextTax;tr.finance.frequency=q.nextFreq;
 if(!save(tr)){note.textContent=saveError||'未应用政策；存档没有变化。';return;}
 city=tr;CH.clear(constructionHistory,'已修改财政政策');refresh();renderEditActions();budgetInfo();note.textContent='政策已保存；详细行为变化在后续月结体现。';
};

$('budget-close').onclick=()=>$('budget-dialog').close();
function financeInputs(tr=city){return {cash:tr.network.cash,month:tr.month,operatingNet:forecast.operatingNet,population:metrics.totals?.population||0};}
function percentBps(v){return (Number.isFinite(v)?v/100:0).toFixed(2)+'%';}
function financeBegin(title,quote,commit,summary){
 if(pending||batch||!checkCanSave())return;
 const tr=structuredClone(city),input=financeInputs(tr),q=quote(tr.credit,input);
 if(!q.ok){$('finance-quote-feedback').textContent=q.reason;return;}
 const x=commit(tr.credit,q,input);
 if(!x.ok||!Number.isFinite(x.cashDelta)){$('finance-quote-feedback').textContent=x.reason||'报价已变动，请重新报价';return;}
 tr.network.cash+=x.cashDelta;tr.finance.debt=V.report(tr.credit).debt;
 $('finance-dialog').close();
 beginPlan(tr,q,{kind:'finance',points:[]},title, 'finance',summary(q));
}
function showFinance(){
 const q=V.report(city.credit),d=forecast.finance,
  includes=[['可动用现金',moneyBadge(city.network.cash)],['保护准备金',moneyBadge(q.reserve)],['未偿本金',moneyBadge(q.debt)],['已逾期',moneyBadge(q.overdue)],
   ['下月应偿本金',moneyBadge(d.principalDue)],['下月应偿利息',moneyBadge(d.interestDue)],['按当前现金可实际付',moneyBadge(d.paid)]];
 $('finance-current').innerHTML=lines(includes);
 const last=q.last;$('finance-last').textContent=last?'第 '+last.month+' 月：实付 '+moneyBadge(last.paid)+'，到期 '+moneyBadge(last.due)+'，未付 '+moneyBadge(last.overdue)+(last.reserveDrawn?'，准备金承担 '+moneyBadge(last.reserveDrawn):''):'尚无已结算的偿付记录。';
 const loans=$('finance-loans');loans.replaceChildren();
 for(const v of q.loans){
  const li=document.createElement('li');li.textContent=v.id+' · '+v.name+' · 余额 '+moneyBadge(v.balance)+' · '+percentBps(v.rateBps)+'/月 · 第 '+v.nextDue+' 月到期'+(v.overdueMonths?' · 已拖欠 '+v.overdueMonths+' 月':'');loans.append(li);
 }
 if(!loans.children.length)loans.textContent='当前没有借款。';
 const choose=$('finance-repay-id'),prev=choose.value;choose.replaceChildren(...q.loans.map(v=>new Option(v.id+' · '+v.name,v.id)));
 if(q.loans.some(v=>v.id===prev))choose.value=prev;
 $('finance-repay').disabled=!choose.value||!!(batch||pending);
 const p=$('finance-product');if(!p.options.length)p.replaceChildren(...Object.entries(V.PRODUCTS).map(([k,v])=>new Option(v.name,k)));
 const q1=V.PRODUCTS[p.value];$('finance-loan-value').min=q1.min;$('finance-loan-value').max=q1.max;
 if(!Number.isFinite(+$('finance-loan-value').value)||+$('finance-loan-value').value<q1.min||+$('finance-loan-value').value>q1.max)$('finance-loan-value').value=q1.min;
 financeQuotePreview();renderDebtBackstop(q);
}
function renderFinanceScenario(amount,id,input){
 const outer=$('finance-scenario');if(!outer.open)return;
 const options=$('loan-compare-options'),note=$('loan-compare-note'),next=$('loan-next-note'),figures=$('loan-next-figures'),schedule=$('loan-schedule'),rows=$('loan-schedule-rows');
 options.replaceChildren();figures.replaceChildren();rows.replaceChildren();schedule.hidden=true;
 if(!Number.isSafeInteger(amount)||amount<=0){
  note.textContent='请输入正整数本金，才能用同一金额对比。';next.textContent='当前没有可比较的报价。';return;
 }
 const view=FinanceScenario.compare(city.credit,amount,input),selected=view.options.find(x=>x.id===id);
 note.textContent='同为 '+moneyBadge(amount)+' 本金，按现在的市库和营运结余报价。只读对比不会签约或写入存档。';
 options.replaceChildren(...view.options.map(v=>{
  const box=document.createElement('div'),title=document.createElement('strong'),text=document.createElement('p');
  box.className='loan-option';box.dataset.product=v.id;box.dataset.qualified=String(v.ok);box.dataset.selected=String(v.id===id);
  title.textContent=v.name+(v.id===id?' · 当前选择':'');
  text.textContent=v.ok?'到账 '+moneyBadge(v.quote.proceeds)+' · 首期 '+moneyBadge(v.first.due)+' · '+v.plan.steps.length+' 期 · 按期融资成本 '+moneyBadge(v.plan.cost):'不可用：'+v.reason;
  box.append(title,text);
  if(v.ok&&v.id!==id){
   const button=document.createElement('button');button.type='button';button.textContent='使用此报价';button.setAttribute('aria-label','选择 '+v.name);
   button.onclick=()=>{const p=$('finance-product');p.value=v.id;showFinance();p.focus();};box.append(button);
  }
  return box;
 }));
 if(!selected?.ok){next.textContent='所选产品没有可签约报价，无法对比现金与还款。';return;}
 next.textContent='按第 '+view.month+' 月营运结余不变估算，含已有借款。保护准备金不自动拨出（已明确授权的下一期兜底除外）；未含尚未发生的合约和临时开销。';
 const baseline=view.current,newLoan=selected.next;
 const summary=[['不借：下月应付／预计实付',moneyBadge(baseline.due)+'／'+moneyBadge(baseline.paid)],
  ['借后：下月应付／预计实付',moneyBadge(newLoan.due)+'／'+moneyBadge(newLoan.paid)],
  ['不借／借后：下月期末市库',moneyBadge(baseline.projectedCash)+'／'+moneyBadge(newLoan.projectedCash)],
  ...(newLoan.overdue>0?[['借后预计未付',moneyBadge(newLoan.overdue)]]:[])];
 figures.innerHTML=lines(summary);
 schedule.hidden=false;
 const plan=selected.plan;
 $('loan-schedule-note').textContent='只列新借款，按期足额付款时预计 '+moneyBadge(plan.totalInterest)+' 利息，加 '+moneyBadge(selected.quote.fee)+' 签约费；含本金合计 '+moneyBadge(plan.totalPaid)+'。不含逾期和提前还款。';
 rows.replaceChildren(...plan.steps.map(r=>{
  const tr=document.createElement('tr');
  for(const [i,v] of [r.month,r.principal,r.interest,r.paid,r.remaining].entries()){
   const cell=document.createElement(i?'td':'th');if(!i)cell.scope='row';cell.textContent=i?moneyBadge(v):'第 '+v+' 月';tr.append(cell);
  }
  return tr;
 }));
}
function financeQuotePreview(){
 const f=$('finance-loan-value'),id=$('finance-product').value,d=V.PRODUCTS[id],input=financeInputs(),q=V.quoteLoan(city.credit,id,f.valueAsNumber,input);
 $('finance-loan-hint').textContent=d.description+' '+(q.ok?'预计 '+q.term+' 月，月利率 '+percentBps(q.rateBps)+'；签约费用 '+moneyBadge(q.fee)+'，到账 '+moneyBadge(q.proceeds):q.reason);
 $('finance-borrow').disabled=!q.ok||!!(pending||batch);
 renderFinanceScenario(f.valueAsNumber,id,input);
}
const backstopCap=$('debt-backstop-cap'),backstopFloor=$('debt-backstop-floor'),backstopApply=$('debt-backstop-apply');
let backstopDraft=null;
function resetBackstopDraft(){
 backstopDraft=null;backstopApply.disabled=true;$('debt-backstop-quote').replaceChildren();
}
function renderDebtBackstop(q=V.report(city.credit)){
 const order=q.backstop;
 backstopCap.value=order?.cap||0;backstopFloor.value=order?.floor||0;resetBackstopDraft();
 $('debt-backstop-status').textContent=order?'第 '+order.month+' 月已授权，至多 '+moneyBadge(order.cap)+'；保护 '+moneyBadge(order.floor)+'。当前没有拨款。':'没有排定调用。';
 const history=$('debt-backstop-history');
 history.replaceChildren(...q.history.filter(r=>r.backstopApplied).slice(-6).reverse().map(r=>{
  const li=document.createElement('li');li.textContent='第 '+r.month+' 月 · 实际调用 '+moneyBadge(r.reserveDrawn)+' · 支付 '+moneyBadge(r.amount)+' · 月末逾期 '+moneyBadge(r.overdue);return li;
 }));
 if(!history.children.length)history.textContent='暂无授权结算。';
}
backstopCap.oninput=backstopFloor.oninput=()=>{
 resetBackstopDraft();$('debt-backstop-status').textContent='输入仅为草稿，不会动用准备金。';
};
$('debt-backstop-preview').onclick=()=>{
 if(!backstopCap.reportValidity()||!backstopFloor.reportValidity())return;
 const q=V.quoteBackstop(city.credit,city,backstopCap.valueAsNumber,backstopFloor.valueAsNumber,financeInputs());
 if(!q.ok){$('debt-backstop-status').textContent=q.reason;return;}
 backstopDraft=q;
 const old=city.credit.backstop,arrow=get=>moneyBadge(get(q.existing))+' → '+moneyBadge(get(q.proposed));
 backstopApply.disabled=!!(pending||batch||saveConflict)||(q.cap===0?!old:old?.cap===q.cap&&old?.floor===q.floor&&old?.month===q.month);
 $('debt-backstop-status').textContent='按现在的可用现金和预计经营净额试算第 '+q.month+' 月。实际只填补当时的新制债务，当前未拨款。';
 $('debt-backstop-quote').innerHTML=lines([
  ['实际偿付预计',arrow(v=>v.paid)],['拟调用准备金',arrow(v=>v.reserveDrawn)],['月末准备金',arrow(v=>v.reserve)],
  ['月末逾期',arrow(v=>v.overdue)],['月末可用市库',arrow(v=>v.projectedCash)]
 ]);
};
backstopApply.onclick=()=>{
 if(!backstopDraft||pending||batch||!checkCanSave())return;
 const tr=structuredClone(city),r=V.applyBackstop(tr.credit,backstopDraft,tr,financeInputs());
 if(!r.ok||!r.changed||!save(tr)){
  $('debt-backstop-status').textContent=r.reason||saveError||'授权未变化。';return;
 }
 city=tr;refresh();showFinance();
 $('debt-backstop-status').textContent=tr.credit.backstop?'已保存下一期授权；现在没有拨款或扣款。':'已取消下一期授权；旧账未改。';
};
function openFinance(){
 if(pending||batch)return notify('请先处理当前蓝图',true);
 $('budget-dialog').close();$('finance-quote-feedback').textContent='';showFinance();$('finance-dialog').showModal();
}
$('budget-finance').onclick=openFinance;
$('finance-close').onclick=()=>{$('finance-dialog').close();budgetInfo();$('budget-dialog').showModal();};
$('finance-product').onchange=showFinance;$('finance-loan-value').oninput=financeQuotePreview;
$('finance-scenario').addEventListener('toggle',()=>{if($('finance-scenario').open&&$('finance-dialog').open)financeQuotePreview();});
$('finance-borrow').onclick=()=>{const id=$('finance-product').value,z=$('finance-loan-value');if(!z.reportValidity())return;
 financeBegin('签订 '+V.PRODUCTS[id].name,(s,o)=>V.quoteLoan(s,id,+z.value,o),V.applyLoan,
  q=>'本金 '+moneyBadge(q.amount)+' · '+q.term+' 月 · 月利率 '+percentBps(q.rateBps)+' · 费用 '+moneyBadge(q.fee)+' · 第 '+q.firstDue+' 月起还款');};
$('finance-repay').onclick=()=>{
 const id=$('finance-repay-id').value,n=$('finance-repay-amount'),full=$('finance-repay-full').checked;
 if(!full&&!n.reportValidity())return;
 financeBegin('提前还款 '+id,(s,o)=>V.quoteRepay(s,id,full?'full':+n.value,o),V.applyRepay,
  q=>'本次本金 '+moneyBadge(q.principal)+' · 利息 '+moneyBadge(q.interest)+' · 手续费 '+moneyBadge(q.fee));
};
$('finance-deposit').onclick=()=>queueReserve('deposit');$('finance-withdraw').onclick=()=>queueReserve('withdraw');
function queueReserve(action){
 const n=$('finance-reserve-value');if(!n.reportValidity())return;
 financeBegin(action==='deposit'?'划入保护准备金':'取回保护准备金',(s,o)=>V.quoteReserve(s,action,+n.value,o),V.applyReserve,
  q=>'同额在市库和准备金之间划转；不增加资金或利息。');
}
const marketNumber=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:1}),marketFmt=x=>marketNumber.format(Number.isFinite(x)?x:0);
let marketReturn=false,marketCargoTarget="",cargoReturnMarket=null,marketPolicyDraft=null;
const cargoMove={ordered:'订购',committed:'进入待发仓',departed:'发运',unloaded:'卸货到城',delivered:'外部交付',rerouted:'改线',expired:'订单过期'};
const cargoRuleDirection=$('cargo-rule-direction'),cargoRuleValue=$('cargo-rule-value');
function renderCargoRule(){
 const r=H.report(city.cargo),direction=cargoRuleDirection.value,next=r.routeRules[direction],saved=r.last?.routeRules?.[direction],rule=cargoRuleValue.value;
 $('cargo-rule-history').textContent=(saved?'第 '+r.last.month+' 月已用：'+H.ROUTE_RULES[saved]+'；':'无已记录的上月线路规则；')+'下月已设：'+H.ROUTE_RULES[next]+'。';
 $('cargo-rule-apply').disabled=!!(pending||batch)||next===rule;
 const k=$('cargo-product').value,product=E.PRODUCTS[k];
 if(!product)return;
 const original=H.routeQuote(cargoGateways,direction,k,next),proposed=H.routeQuote(cargoGateways,direction,k,rule);
 const dest=$('cargo-rule-routes');dest.replaceChildren();
 if(!proposed?.length){
  $('cargo-rule-quote').textContent=product.name+(proposed?'当前没有运营且能发运此商品的线路。':'不能按此方向交易。');return;
 }
 const name=g=>cargoGateways.find(q=>q.id===g.id)?.name||g.id,first=g=>g?name(g)+'（'+g.travel+' 月、¥'+g.fee.toFixed(2)+' / 单位）':'无运营线路';
 $('cargo-rule-quote').textContent=product.name+' · 当前首选 '+first(original?.[0])+' → 所选方案 '+first(proposed[0])+'。按实际剩余额度装运，不是订单或到货保证。';
 for(const [i,g] of proposed.slice(0,6).entries()){
  const row=document.createElement('div');row.textContent=(i+1)+'. '+name(g)+' · '+g.travel+' 月 · ¥'+g.fee.toFixed(2)+' / 单位 · 方向额定 / 端站上限中的较小值 '+marketFmt(g.capacity);
  dest.append(row);
 }
 if(proposed.length>6)dest.append(document.createTextNode('另有 '+(proposed.length-6)+' 条运营线路，排序仍纳入模拟。'));
}
function resetCargoRule(){
 cargoRuleValue.value=H.report(city.cargo).routeRules[cargoRuleDirection.value];
 renderCargoRule();
}
cargoRuleDirection.onchange=resetCargoRule;
cargoRuleValue.onchange=renderCargoRule;
$('cargo-rule-apply').onclick=()=>{
 if(pending||batch||$('cargo-rule-apply').disabled)return;
 const next=structuredClone(city);
 if(!H.setRouteRule(next.cargo,cargoRuleDirection.value,cargoRuleValue.value))return;
 if(!save(next)){notify(saveError,true);return;}
 city=next;refresh();renderCargoRule();notify('已设定下一次货运结算的线路规则');
};
function renderCargo(){
 const r=H.report(city.cargo),q=r.last,t=q?.totals||{},f=marketFmt;
 $('cargo-period').textContent=q?'第 '+q.month+' 月已结算 · 未发出的进口请求不是库存，已发运出口不是收入。':'尚未结算。推进月份后，外贸缺口会生成订单。';
 $('cargo-overview').innerHTML=lines([['进口到城／已用',f(t.arrivedImports)+' / '+f(t.usedImports)],['出口待发入仓／对外交付',f(t.committedExports)+' / '+f(t.paidExports)],['排队／在途／受阻',f(t.queued)+' / '+f(t.inFlight)+' / '+f(t.blocked)],['进口到货仓',f(t.inbound)],['口岸已用／月吞吐',f(t.used)+' / '+f(t.capacity)],['运输费用（企业）','¥'+f(q?.fees)],['已结算出口货值（企业）','¥'+f(q?.exportValue)]]);
 const gatewayRows=$('cargo-gateways');gatewayRows.replaceChildren();
 for(const g of cargoGateways){
  const prior=q?.gateways?.find(x=>x.id===g.id),box=document.createElement('div'),label=document.createElement('b'),desc=document.createElement('small'),loc=document.createElement('button');
  box.className='cargo-gate';label.textContent=g.name+' · '+H.MODES[g.mode].name+(g.connected?'':' · 未运营');loc.type='button';loc.textContent='定位';loc.onclick=()=>{cargoReturnMarket=null;$('cargo-dialog').close();focusView(g.x,g.y);};
  desc.textContent=g.connected?'月进口 '+f(g.importCapacity)+' / 出口 '+f(g.exportCapacity)+'，共用上限 '+f(Math.min(g.terminalCapacity,Math.max(g.importCapacity,g.exportCapacity)))+' · 在途约 '+g.travel+' 月'+(prior?' · 已结算用量 '+f(prior.used):''):(g.reason||'检查本地道路和对外线路');
  box.append(label,loc,desc);gatewayRows.append(box);
 }
 const product=$('cargo-product');if(!product.options.length)product.replaceChildren(...H.GOODS.map(k=>new Option(E.PRODUCTS[k].name,k)));
 const k=product.value,orders=r.orders.filter(v=>v.product===k),ships=r.shipments.filter(v=>v.product===k);
 const sum=(a,d)=>a.filter(x=>x.direction===d).reduce((n,v)=>n+v.quantity,0);
 $('cargo-commodity').innerHTML=lines([['待发进口请求',f(sum(orders,'import'))],['仓内待发出口',f(r.escrow[k])],['进口仓有货',f(r.inbound[k])],['本月到城／对外交付',f(q?.arrivedImports[k])+' / '+f(q?.paidExports[k])],['本月无可用运输',f(q?.unroutable[k])]]);
 const items=$('cargo-shipments');items.replaceChildren();
 for(const v of ships.slice(0,24)){
  const li=document.createElement('li'),gate=cargoGateways.find(g=>g.id===v.gateway);
  li.textContent=(v.direction==='import'?'进口':'出口')+' '+f(v.quantity)+' · '+H.MODES[v.mode].name+' · '+(gate?.name||v.gateway)+' · '+(v.status==='moving'?'剩 '+v.remaining+' 月':'待恢复或卸载');items.append(li);
 }
 if(!items.children.length)items.textContent='当前无此商品的在途批次。';
 const events=$('cargo-events');events.replaceChildren();
 for(const v of r.history.slice(-18).reverse()){
  const li=document.createElement('li');li.textContent='第 '+v.month+' 月 · '+cargoMove[v.action]+' '+E.PRODUCTS[v.product].name+' '+f(v.quantity)+(v.mode?' · '+H.MODES[v.mode].name:'');events.append(li);
 }
 renderCargoRule();
}
function openCargo(product){
 resetCargoRule();renderCargo();if(product&&H.GOODS.includes(product)){$('cargo-product').value=product;renderCargo();}
 $('cargo-close').textContent=cargoReturnMarket?'返回市场':'关闭';$('cargo-dialog').showModal();
}
$('cargo-open').onclick=()=>openCargo();
$('cargo-product').onchange=renderCargo;
$('cargo-close').onclick=()=>$('cargo-dialog').close();
$('cargo-dialog').addEventListener('close',()=>{
 const back=cargoReturnMarket;cargoReturnMarket=null;
 if(back){$('market-product').value=back.product;openMarket(back.industry,true);}
});
function openMarket(fromIndustry=false,fromCargo=false,product=null){
 if(modalOpen()&&!fromIndustry&&!fromCargo)return;
 marketReturn=fromIndustry;
 if(fromIndustry&&$('economy-dialog').open){
  marketPolicyDraft={key:$('sector-policy').value,stance:$('stance').value,tax:$('sector-tax').value};
  $('economy-dialog').close();
 }
 const list=$('market-product');
 if(!list.children.length)list.replaceChildren(...Object.values(E.PRODUCTS).map(q=>new Option(q.name,q.id)));
 if(product&&Object.hasOwn(E.PRODUCTS,product))list.value=product;
 renderMarket();showMarketLease();$('market-dialog').showModal();
}
const marketLeaseGood=$('market-lease-good'),marketLeaseUnits=$('market-lease-units'),marketLeaseApply=$('market-lease-apply');
marketLeaseGood.replaceChildren(...W.STORABLE.map(k=>new Option(E.PRODUCTS[k].name,k)));
let leaseProof=null;
const leaseKey=()=>JSON.stringify([city.month,city.network.cash,marketLeaseGood.value,marketLeaseUnits.valueAsNumber]);
function clearMarketLease(){
 leaseProof=null;marketLeaseApply.disabled=true;$('market-lease-quote').replaceChildren();
}
function showMarketLease(){
 const v=W.report(city.market),q=v.scheduledLease;
 marketLeaseGood.value=q?.good||'materials';marketLeaseUnits.value=q?.units||0;clearMarketLease();
 $('market-lease-status').textContent=q?'第 '+q.month+' 月已计划保管 '+E.PRODUCTS[q.good].name+'，最多 '+q.units+' 单位。尚未扣款。':'没有排定租仓。';
 const history=$('market-lease-history');
 history.replaceChildren(...v.leaseHistory.slice(-6).reverse().map(r=>{
  const li=document.createElement('li');
  li.textContent='第 '+r.month+' 月 · '+E.PRODUCTS[r.good].name+' · 实收存 '+marketFmt(r.used)+'／计划 '+r.units+' · 实付 ¥'+marketFmt(r.cost)+(r.eligible<r.units?' · 当时仓库上限或市库不足':'');
  return li;
 }));
 if(!history.children.length)history.textContent='暂无已结算租仓。';
}
marketLeaseGood.onchange=marketLeaseUnits.oninput=()=>{
 clearMarketLease();$('market-lease-status').textContent='试用参数未保存，不会扣款。';
};
$('market-lease-preview').onclick=()=>{
 if(!marketLeaseUnits.reportValidity())return;
 const name=marketLeaseGood.value,n=marketLeaseUnits.valueAsNumber,q=W.compareLease(city.market,city,name,n,{labor:L.report(city.labor)}),prev=city.market.lease;
 if(!q)return;
 leaseProof=leaseKey();marketLeaseApply.disabled=!!(pending||batch||saveConflict)||(n===0?!prev:prev?.good===name&&prev?.units===n);
 $('market-lease-status').textContent=q.observed?'按第 '+q.baseline+' 月已结算供求、当前库存与市库比较，不重跑未来城市；需求变化会改变实付。':'暂无完整市场数据；只显示租费上限，可先排下期。';
 const pair=f=>f(q.before)+' → '+f(q.after);
 $('market-lease-quote').innerHTML=lines([
  ['每实际多存一单位费率','¥'+q.rate],
  ...(q.observed?[
   ['所选商品月末库存／溢出',pair(x=>marketFmt(x.closing)+'／'+marketFmt(x.overflow))],
   ['全市预计租费',pair(x=>'¥'+marketFmt(x.cost))],
   ['所选商品可用仓位',pair(x=>marketFmt(x.capacity))]
  ]:[]),
  ['当前试用的最高费用','¥'+(n*q.rate)]
 ]);
};
marketLeaseApply.onclick=()=>{
 if(pending||batch||!leaseProof||leaseProof!==leaseKey()||!checkCanSave())return;
 const tr=structuredClone(city),n=marketLeaseUnits.valueAsNumber;
 if(!W.setLease(tr.market,tr,marketLeaseGood.value,n)||!save(tr)){
  $('market-lease-status').textContent=saveError||'无法保存租仓计划。';return;
 }
 city=tr;refresh();showMarketLease();$('market-lease-status').textContent=n?'已排定下月一次；没有预付。':'已取消下一期；不改历史付款。';
};
function renderMarketTrend(ledger,key){
 const note=$('market-trend-note'),table=$('market-trend-table'),rows=$('market-trend-rows');
 rows.replaceChildren();table.hidden=true;
 const report=MarketView.trend(ledger,key),q=ledger.products?.[key];
 if(!report.latest){note.textContent='尚未结算此商品，没有历史数字可比较。';return;}
 const cur=report.latest,prior=report.prior,change=prior?'与第 '+prior.month+' 月所记录的单价相比：'+(cur.price>=prior.price?'+':'')+(cur.price-prior.price).toFixed(2)+' 元。':'尚无更早的该商品记录。旧档月份不补零。';
 const advice=report.repeated?(cur.imports>0?'近三个月反复缺货，可以到外贸货运核对是否有已到货、在途或受阻。':'近三个月反复缺货，先核对实际本地供给与运输能力。'):'缺口只反映已结算数据，不预测下月。';
 note.textContent='近三个月有 '+report.usable+' 期可用记录，其中 '+report.shortageCount+' 期有缺口。'+change+' '+advice;
 table.hidden=false;
 rows.replaceChildren(...report.rows.map(v=>{
  const tr=document.createElement('tr');tr.dataset.month=String(v.month);tr.dataset.shortage=String(!v.unavailable&&v.shortage>0);
  const heading=document.createElement('th');heading.scope='row';heading.textContent='第 '+v.month+' 月';tr.append(heading);
  if(v.unavailable){const td=document.createElement('td');td.colSpan=4;td.textContent='无此商品历史记录';tr.append(td);return tr;}
  for(const [i,value] of [v.price,v.demand,v.shortage,v.imports].entries()){
   const td=document.createElement('td');td.textContent=i===0?'¥'+value.toFixed(2)+'／'+q.unit:marketFmt(value)+' '+q.unit;tr.append(td);
  }
  return tr;
 }));
}
function renderMarket(){
 const key=$('market-product').value,ledger=W.report(city.market),q=ledger.products?.[key],h=ledger.households||{},period=ledger.month;
 renderMarketTrend(ledger,key);
 const shortlist=MarketView.priority(ledger),priority=$('market-pressure-items');
 $('market-pressure-note').textContent=!period?'先推进一个月，结算后才会发布缺口榜。':shortlist.length?'按未满足需求比例排序；不同类别的计量单位不会混作一个总量。':'这期没有已结算的商品或服务缺口。';
 priority.replaceChildren(...shortlist.map(v=>{
  const b=document.createElement('button'),n=document.createElement('strong'),detail=document.createElement('small');
  b.type='button';b.dataset.product=v.id;b.setAttribute('aria-pressed',String(v.id===key));n.textContent=v.name;
  detail.textContent=marketFmt(100*v.ratio)+'% 未满足 · '+marketFmt(v.shortage)+' '+v.unit;b.append(n,detail);
  b.onclick=event=>{const keyboard=event.detail===0;$('market-product').value=v.id;renderMarket();if(keyboard)priority.querySelector('[aria-pressed=true]')?.focus();};
  return b;
 }));
 const split=period?MarketView.allocation(q):{ok:false,reason:'unsettled'};
 const chart=$('market-allocation-bar'),cells=$('market-allocation-values');chart.replaceChildren();cells.replaceChildren();
 $('market-cargo').hidden=!(period&&q&&H.GOODS.includes(key));
 $('market-allocation-note').textContent=split.ok?'已满足 '+marketFmt(100*split.fulfilledRatio)+'% · 本地供给、库存、进口与未满足需求互不重复。':
  ({unsettled:'尚未结算，还没有实际供给来源。',none:'这期没有此商品或服务的需求。',missing:'结算记录缺少来源分项。',mismatch:'来源分项未能和需求对账，不绘制比例。'}[split.reason]);
 if(split.ok){
  chart.replaceChildren(...split.bars.filter(v=>v.ratio>0).map(v=>{const s=document.createElement('span');s.dataset.kind=v.id;s.style.flexGrow=String(v.ratio);return s;}));
  cells.innerHTML=lines(split.bars.map(v=>[v.label,marketFmt(v.amount)+' '+clean(q.unit)+' · '+marketFmt(100*v.ratio)+'%']));
 }
 $('market-overview').textContent=period?'第 '+period+' 月 · 已结算市场数据':'推进一个月后查看价格和库存。';
 const spending=h.spending??h.spent??h.retailSpend??h.basketCost??0,coverage=h.affordability??h.affordabilityIndex??h.purchasingPower??0;
 $('market-households').innerHTML=lines([['住户工资总额','¥'+marketFmt(h.payroll??h.totalPayroll??0)],['家庭购物支出','¥'+marketFmt(spending)],['人均工资','¥'+marketFmt(h.payrollPerResident)],['购买力指数',marketFmt(coverage)]]);
 if(!period||!q){$('market-tape').textContent='暂无此产品的结算';$('market-goods').replaceChildren();$('market-history').replaceChildren();return;}
 const hist=$('market-history');hist.replaceChildren(...(ledger.history||[]).slice(-6).reverse().map(v=>{
  const li=document.createElement('li');li.textContent='第 '+v.month+' 月：购买力 '+marketFmt(v.affordability)+' · 家庭支出 ¥'+marketFmt(v.spending);return li;
 }));
 const p=q.price,change=q.previousPrice?(p-q.previousPrice)/q.previousPrice:0;
 $('market-tape').textContent=q.name+' · ¥'+marketFmt(p)+'／'+q.unit+' · '+(ledger.elapsed>1?'较上次结算 ':'环比 ')+(change>=0?'+':'')+marketFmt(100*change)+'%';
 $('market-goods').innerHTML=lines([
  ['本期新供给',marketFmt(q.fresh)+' '+q.unit],['其中本地特别产业',marketFmt(q.industryFresh)+' '+q.unit],['已入市进口／新入待发仓',marketFmt(q.imports)+'／'+marketFmt(q.exports)],
  ['企业／家庭需求',marketFmt(q.firmDemand)+'／'+marketFmt(q.householdDemand)],['未满足需求',marketFmt(q.shortage)+' '+q.unit],
  ...(q.storable?[['月初库存',marketFmt(q.opening)],['月度损耗',marketFmt(q.spoiled)],['从库存补充',marketFmt(q.reserveUsed)],
    ['新增入库',marketFmt(q.stored)],['月末库存／容量',marketFmt(q.closing)+'／'+marketFmt(q.capacity)],['无法入库的余货',marketFmt(q.overflow)]]:
    [['储存规则','属于服务，无法存到下月']])]);
}
$('market-open').onclick=()=>openMarket();$('economy-market').onclick=()=>openMarket(true);
$('market-close').onclick=()=>$('market-dialog').close();$('market-product').onchange=renderMarket;
$('market-cargo').onclick=()=>{
 const key=$('market-product').value;if(!H.GOODS.includes(key)||!W.report(city.market).month)return;
 marketCargoTarget=key;$('market-dialog').close();
};
$('market-dialog').addEventListener('close',()=>{
 if(marketCargoTarget){const product=marketCargoTarget;marketCargoTarget='';cargoReturnMarket={product,industry:marketReturn};marketReturn=false;openCargo(product);return;}
 if(marketReturn){
  marketReturn=false;const draft=marketPolicyDraft;marketPolicyDraft=null;
  if(draft)$('sector-policy').value=draft.key;
  policyView();if(draft){$('stance').value=draft.stance;$('sector-tax').value=draft.tax;renderSectorQuote();}
  $('economy-dialog').showModal();
 }
});
function renderSectorQuote(){
 const field=$('sector-tax'),tax=field.value===''?null:field.valueAsNumber,el=$('sector-policy-quote');
 const q=SectorView.policyQuote($('sector-policy').value,city.finance,city.economy,{tax,stance:$('stance').value});
 if(!q){el.textContent='税率留空按市税与政策调整计算，或填写 0–20 的整数。';return;}
 const label=a=>a.taxRate+'%'+(a.customTax===null?'（由市税与政策决定）':'（独立行业税率）');
 const vary=x=>'×'+x.toFixed(2);
 el.textContent='行业有效税率 '+label(q.current)+' → '+label(q.next)+'；招商系数 '+vary(q.current.demandFactor)+' → '+vary(q.next.demandFactor)
  +'，产出系数 '+vary(q.current.outputFactor)+' → '+vary(q.next.outputFactor)+'。仅为规则系数，实际供需与用工需月结。';
}
function renderSectorDetails(key){
 const q=SectorView.inspect(key,city,econ,L.report(city.labor)),facts=$('sector-current'),acts=$('sector-receipt'),sites=$('sector-workplaces'),goods=$('sector-goods-links');
 sites.replaceChildren();goods.replaceChildren();
 if(!q){facts.replaceChildren();acts.replaceChildren();return;}
 const r=q.residential,v=q.current,a=q.receipt,m=moneyBadge,f=marketFmt;
 $('sector-current-note').textContent=q.definition.description||'当前城市运营快照，非已结算账目。';
 facts.innerHTML=v?lines([['现有地块／已开发',f(v.lots)+'／'+f(v.buildings)],r?['当前人口／住户',f(v.population)+'／'+f(v.households)]:['当前岗位容量',f(v.jobs)]]):'暂无当前快照。';
 $('sector-receipt-note').textContent=!q.month?'推进一月后才有真实用工账目。':a?'第 '+q.month+' 月结算。'+(q.former?' 其中 '+q.former+' 处当时的企业已不在图上。':''):'最近结算未记录该行业的用工。';
 acts.innerHTML=a?lines([
  [r?'居民已就业／劳动人口':'已雇用／岗位',f(a.employees)+'／'+f(a.jobs)],['实发工资（不是市库收入）',m(a.payroll)],
  [r?'本月求职':'未填补的岗位',f(a.vacancies)],...(!r&&Number.isFinite(a.tax)?[['本行业已计入企业税',m(a.tax)]]:[])
 ]):'';
 for(const x of q.rows){
  const box=document.createElement('div'),title=document.createElement('b'),text=document.createElement('small'),btn=document.createElement('button');
  box.className='sector-workplace';box.dataset.lot=x.id;title.textContent=(r?'住区 ':'企业 ')+x.id;
  text.textContent=f(x.employed)+'／'+f(x.amount)+' 人 · '+f(x.open)+(r?' 人求职':' 个空缺')+' · 实发 '+m(x.payroll);
  btn.type='button';btn.textContent='定位';btn.setAttribute('aria-label','定位 '+title.textContent);
  btn.onclick=()=>{$('economy-dialog').close();setLayer('labor');focusView(x.x,x.y,1.35);selected={lot:x.id};revealSelection();};
  box.append(title,btn,text);sites.append(box);
 }
 if(!q.rows.length)sites.textContent='当前没有可定位的已结算建筑。';
 else if(q.total>q.rows.length){const note=document.createElement('p');note.className='help';note.textContent='按空缺或求职人数显示前 '+q.rows.length+'／'+q.total+' 处。';sites.append(note);}
 for(const g of q.products){
  const b=document.createElement('button');b.type='button';b.dataset.product=g.id;b.textContent=g.role+' · '+g.name;
  b.onclick=()=>openMarket(true,false,g.id);goods.append(b);
 }
 if(!q.products.length)goods.textContent=r?'住宅消费计入家庭市场，不按企业配方生产。':'该行业没有可展示的商品配方。';
}
function policyView(){
 const name=$('sector-policy').value,p=city.economy.policies?.[name];$('stance').value=p?.stance||'neutral';$('sector-tax').value=p?.tax??'';
 const table=Object.entries(econ.products||{}).map(([id,v])=>'<tr><td>'+clean(E.PRODUCTS[id]?.name||id)+'</td><td>'+format.format(v.output??v.production??0)+'</td><td>'+format.format(v.demand||0)+'</td><td>'+format.format(v.shortage??v.unmet??0)+'</td></tr>').join('');
 $('product-table').innerHTML='<table><tr><th>产品</th><th>产出</th><th>需求</th><th>缺口</th></tr>'+table+'</table>';
 renderSectorDetails(name);renderSectorQuote();
}
$('sector-policy').innerHTML=Object.entries(E.SECTORS).map(([id,k])=>'<option value="'+id+'">'+clean(k.name)+'</option>').join('');
$('sector-policy').onchange=()=>{$('sector-status').textContent='';policyView();};
$('stance').onchange=renderSectorQuote;$('sector-tax').oninput=renderSectorQuote;
$('sector-apply').onclick=()=>{
 const n=$('sector-tax'),note=$('sector-status'),key=$('sector-policy').value,stance=$('stance').value;
 if(!n.reportValidity())return;
 if(pending||batch){note.textContent='先确认或取消施工蓝图。';return;}
 const tax=n.value===''?null:n.valueAsNumber,old=city.economy.policies?.[key];
 if(tax!==null&&(!Number.isInteger(tax)||tax<0||tax>20)){note.textContent='请填写 0–20 的整数，或留空使用市税。';return;}
 if((old?.stance||'neutral')===stance&&(old?.tax??null)===tax){note.textContent='政策未变化，没有覆盖存档。';return;}
 if(!checkCanSave()){note.textContent=saveError||'当前存档无法写入。';return;}
 const tr=structuredClone(city);
 if(!E.setPolicy(tr.economy,key,{stance,tax})){note.textContent='无法应用此产业政策。';return;}
 if(!save(tr)){note.textContent=saveError||'未应用政策；存档没有变化。';return;}
 city=tr;CH.clear(constructionHistory,'已修改产业政策');refresh();renderEditActions();policyView();note.textContent='产业政策已保存；后续结算才会反映用工和产量变化。';
};
$('economy').onclick=()=>{$('sector-status').textContent='';policyView();$('economy-dialog').showModal()};$('economy-close').onclick=()=>$('economy-dialog').close();
$('files').onclick=()=>$('file-dialog').showModal();$('close').onclick=()=>$('file-dialog').close();$('save-warning-open').onclick=()=>{if(!modalOpen())$('file-dialog').showModal();};
function confirmAction(label,fn){
 if(hasUnconfirmedWork()){$('file-status').textContent='请先完成或取消未确认的绘制和蓝图，再替换城市。';return;}
 if(recoveryRaw!==null)label='原存档将被替换。请先导出原始存档。'+label;
 if($('file-status').textContent!==label){$('file-status').textContent=label;return}
 if(!checkCanSave(true)||!fn()){$('file-status').textContent=saveError;return;}
 $('file-status').textContent='操作已完成。';$('file-dialog').close();
}
$('blank').onclick=()=>confirmAction('再点「清空重建」确认。请先导出要保留的城市。',()=>{const s=stateStore.make();s.network.cash=sandbox?2600000:Math.max(105000,map.cash-15000);s.utilities=U.create({legacy:false});return changeCity(s)});$('starter').onclick=()=>confirmAction('再点「载入示例城」确认。请先导出当前进度。',()=>changeCity(starter()));
function updateRawExport(){
 $('export-raw').hidden=recoveryRaw===null;
 $('raw-explain').hidden=recoveryRaw===null;
}
const saves=CitySaveSlots,fileDialog=$('file-dialog'),saveMode=sandbox?'sandbox':'career';
$('file-slot').textContent=saves.slotName(M,mapId,saveMode);
// Export only the committed city, overlaid with the exact live dispatch state owned by it.
// A backup must not apply the staged blueprint, settle a month, or require working localStorage.
function captureCityBackupRaw(){
 const live=serviceOps&&serviceOwner===city?serviceOps.snapshot():null;
 return JSON.stringify(live?{...city,transitService:live}:city);
}
function downloadCityBackup(status){
 try{
  const bytes=saves.download(captureCityBackupRaw(),saves.downloadName(mapId,saveMode,city.month));
  $(status).textContent=saves.downloadNote(bytes);
 }catch{$(status).textContent='无法生成当前城市的备份，现有存档未变更。';}
}
function downloadRawBackup(){if(recoveryRaw!==null)saves.download(recoveryRaw,'city-blueprint-'+mapId+'-'+saveMode+'-recovery.txt','application/octet-stream');}
$('export').onclick=()=>downloadCityBackup('file-status');
$('export-raw').onclick=downloadRawBackup;
let importSeq=0,importCandidate=null;
function clearImport(resetStatus=true){
 importSeq++;importCandidate=null;$('import-preview').hidden=true;$('import-target-wrap').hidden=true;
 $('import-target').removeAttribute('href');
 if(resetStatus)$('file-status').textContent='';
}
function saveDescription(s){return '第 '+s.month+' 月 · '+s.network.edges.length+' 段道路 · 市库 ¥'+format.format(s.network.cash);}
function hasUnconfirmedWork(){return Boolean(pending||batch||draft.length);}
const checkpoints=CitySaveCheckpoints.create(mapId,sandbox), checkpointNames={A:'A · 施工前',B:'B · 结算前'};
const checkpointBoard=$('checkpoint-board'),checkpointStatus=$('checkpoint-status');
let checkpointReview=null,checkpointDelete=null;
function checkpointDescription(a){
 return '第 '+a.month+' 月 · '+a.roads+' 段道路 · '+a.lots+' 个地块 · 市库 ¥'+format.format(a.cash);
}
function checkpointDifference(a){
 const signed=n=>(n>0?'+':'')+format.format(n);
 return signed(a.month)+' 月 · '+signed(a.roads)+' 段道路 · '+signed(a.lots)+' 个地块 · 市库 '+signed(a.cash)+' 元';
}
function clearCheckpoint(reset=true){
 if(checkpointDelete){
  const id=checkpointDelete.id, b=$('checkpoint-list').querySelector('[data-checkpoint="'+id+'"] [data-checkpoint-action="remove"]');
  if(b){b.textContent='移除此点';b.setAttribute('aria-label','移除此点 '+checkpointNames[id]);}
 }
 checkpointReview=null;checkpointDelete=null;$('checkpoint-preview').hidden=true;
 if(reset)checkpointStatus.textContent='';
}
function renderCheckpoints(focusId=null,action=null){
 const list=$('checkpoint-list'), title=(id)=>checkpointNames[id];
 list.replaceChildren(...Object.keys(checkpointNames).map(id=>{
  const item=checkpoints.get(id),row=document.createElement('li'),head=document.createElement('strong'),note=document.createElement('p'),actions=document.createElement('div');
  head.textContent=title(id);note.className='help';actions.className='dialog-actions';row.dataset.checkpoint=id;
  note.textContent=item?checkpointDescription(item.summary)+' · '+new Date(item.at).toLocaleTimeString('zh-CN'):'尚未保存';
  function btn(key,label,handler){
   const b=document.createElement('button');b.type='button';b.dataset.checkpointAction=key;b.textContent=label;b.setAttribute('aria-label',label+' '+title(id));b.onclick=handler;return b;
  }
  if(!item)actions.append(btn('capture','记录当前进度',()=>takeCheckpoint(id)));
  else actions.append(btn('preview','比较恢复点',()=>previewCheckpoint(id)),btn('remove',checkpointDelete===item?'确认移除此点':'移除此点',()=>deleteCheckpoint(id,item)));
  row.append(head,note,actions);return row;
 }));
 if(focusId&&action)list.querySelector('[data-checkpoint="'+focusId+'"] [data-checkpoint-action="'+action+'"]')?.focus({preventScroll:true});
}
function takeCheckpoint(id){
 clearCheckpoint();clearImport();
 if(scenarioRunner||buildDepth||recoveryRaw!==null||!checkCanSave()){
  checkpointStatus.textContent=saveError||'当前进度还不是可保存的本机城市。请保留原始备份后再试。';return;
 }
 try{
  const capture=checkpoints.capture(id,captureCityBackupRaw());
  if(!capture.ok){checkpointStatus.textContent=capture.reason==='size'?'恢复点合计超过 8 MiB。可导出 JSON，仍保留现有恢复点。':'未能记录此恢复点，原存档与现有恢复点未变更。';return;}
  checkpointStatus.textContent='已记录 '+checkpointNames[id]+'。未写入本机城市，也未确认施工蓝图。';renderCheckpoints(id,'preview');
 }catch{checkpointStatus.textContent='未能记录当前进度，原存档未变更。';}
}
function previewCheckpoint(id){
 clearCheckpoint();clearImport();
 if(scenarioRunner||buildDepth||hasUnconfirmedWork()){
  checkpointStatus.textContent='仍有未确认的绘制或蓝图。先完成或取消，再恢复；不会丢弃草稿。';return;
 }
 const item=checkpoints.get(id);
 if(!item)return;
 try{
  const raw=JSON.parse(item.raw);
  if((raw.mapId||'river')!==mapId||Boolean(raw.sandbox)!==sandbox)throw new Error();
  const candidate=stateStore.restore(raw),before=CitySaveCheckpoints.summarize(city),after=CitySaveCheckpoints.summarize(candidate);
  if(!before||!after)throw new Error();
  checkpointReview={item,candidate,base:city};
  $('checkpoint-current').textContent=checkpointDescription(before);
  $('checkpoint-incoming').textContent=checkpointDescription(after);
  $('checkpoint-delta').textContent=checkpointDifference(CitySaveCheckpoints.delta(before,after));
  $('checkpoint-preview').hidden=false;checkpointStatus.textContent='只查看差异，未替换存档。';$('checkpoint-cancel').focus({preventScroll:true});
 }catch{checkpointStatus.textContent='恢复点无法读取或不属于这一格。当前存档未变更。';}
}
function deleteCheckpoint(id,item){
 if(checkpointDelete!==item){
  clearCheckpoint();checkpointDelete=item;
  checkpointStatus.textContent='再次点「确认移除此点」只移除此标签页的恢复点，不改城市。';renderCheckpoints(id,'remove');return;
 }
 if(checkpoints.remove(id,item)){
  clearCheckpoint();checkpointStatus.textContent='已移除恢复点，存档未变更。';renderCheckpoints(id,'capture');
 }
}
$('checkpoint-cancel').onclick=()=>{
 const id=checkpointReview?.item.id;clearCheckpoint();checkpointStatus.textContent='已取消恢复，存档未变更。';renderCheckpoints(id,'preview');
};
$('checkpoint-commit').onclick=()=>{
 const review=checkpointReview;
 if(!review)return;
 if(scenarioRunner||buildDepth||hasUnconfirmedWork()){
  checkpointStatus.textContent='还有未确认的绘制或蓝图。未替换存档。';return;
 }
 if(review.base!==city||checkpoints.get(review.item.id)!==review.item){
  clearCheckpoint();checkpointStatus.textContent='预览后进度或恢复点已变更，请重新比较。未替换存档。';return;
 }
 try{
  if(!changeCity(review.candidate)){checkpointStatus.textContent=saveError||'无法恢复，现有存档未变更。';return;}
  clearCheckpoint();checkpointStatus.textContent='已恢复并写入原存档格，没有推进月份。此恢复点仍在。';renderCheckpoints(review.item.id,'preview');
 }catch{checkpointStatus.textContent='恢复后发生画面更新问题。请重新打开这一格核对。';}
};
checkpointBoard.addEventListener('toggle',()=>{if(!checkpointBoard.open){clearCheckpoint();renderCheckpoints();}});
renderCheckpoints();
fileDialog.addEventListener('close',()=>{clearImport();clearCheckpoint();renderCheckpoints();});
for(const id of ['starter','blank'])$(id).addEventListener('click',()=>{if(importCandidate||!$('import-target-wrap').hidden)clearImport();clearCheckpoint();renderCheckpoints();},true);
$('import').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 clearCheckpoint();renderCheckpoints();clearImport();const seq=importSeq;
 try{
  if(!saves.canPreview(file.size))throw Error(saves.fileLimitNote(file.size)+' 原存档未改动。');
  if(hasUnconfirmedWork())throw Error('还有未确认的绘制或蓝图。请先完成或取消后再导入。');
  $('file-status').textContent='正在读取备份…';
  const source=await file.text();
  if(seq!==importSeq||!fileDialog.open)return;
  const raw=JSON.parse(source);
  if(raw?.version===1&&M.valid(raw.mapId||'river')&&((raw.mapId||'river')!==mapId||Boolean(raw.sandbox)!==sandbox)){
   const targetMap=raw.mapId||'river',targetMode=raw.sandbox?'sandbox':'career';
   $('file-status').textContent='文件属于 '+saves.slotName(M,targetMap,targetMode)+'，当前城市没有变更。';
   const a=$('import-target');const destination=new URL(location.href);destination.search=new URLSearchParams({map:targetMap,mode:targetMode,menu:'saves'});destination.hash='';a.href=destination.href;a.target='_blank';a.rel='noopener';a.textContent='在新标签打开目标存档管理';
   $('import-target-wrap').hidden=false;return;
  }
  const next=stateStore.restore(raw);importCandidate=next;
  $('import-current').textContent=recoveryRaw===null?saveDescription(city):'原存档无法读取，可先导出原始数据';
  $('import-incoming').textContent=saveDescription(next);
  $('import-hint').textContent='仅替换「'+saves.slotName(M,mapId,saveMode)+'」这一格。'+(recoveryRaw===null?'需要保留现在的城市，请先导出。':'建议先选择「导出原始存档」保留恢复机会。');
  $('file-status').textContent='备份已读取（'+saves.byteLabel(file.size)+'），尚未修改任何存档。浏览器是否有足够空间将在确认时检查。';$('import-preview').hidden=false;$('import-cancel').focus({preventScroll:true});
 }catch(x){if(seq===importSeq&&fileDialog.open)$('file-status').textContent='导入失败：'+(x instanceof SyntaxError?'文件不是有效的 JSON。':x.message);}
};
$('import-cancel').onclick=()=>{clearImport();$('file-status').textContent='已取消，存档未变更。';$('import').focus({preventScroll:true});};
$('import-commit').onclick=()=>{
 if(!importCandidate)return;
 if(hasUnconfirmedWork()){$('file-status').textContent='请先完成或取消未确认的绘制和蓝图。';return;}
 try{
  if(!changeCity(importCandidate)){$('file-status').textContent='未替换存档：'+(saveError||'无法更换存档。')+' 备份仍可预览。';return;}
  clearImport();$('file-status').textContent='已载入并保存。';$('close').focus({preventScroll:true});
 }catch{$('file-status').textContent='读取后的游戏运行出错。请保留备份文件，重新打开这座城市后核对。';}
};
let nextStats=0,liveQueues=null;let lastFrame=0,lastSignature='',lastWorld=null,lastPreview=null,lastSelection=null,animate=typeof prefs.motion==='boolean'?prefs.motion:!matchMedia('(prefers-reduced-motion: reduce)').matches;
FlowUI.attach();renderAdaptiveHint();
function scene(now){
 if(!previous)previous=now;const modal=modalOpen(),rawGap=now-previous,elapsed=Math.min(75,rawGap);
 if(!modal&&!pending&&!batch){flowClock+=elapsed;micro?.step(elapsed/1000);commuteTick();if(animate)clock+=elapsed;}
 previous=now;
 if(!modal&&!pending&&!batch&&playing&&now-lastAuto>3100&&checkCanSave()){lastAuto=now;const paid=tick();if(paid.length)notify('市政委托完成 · 拨款 ¥'+format.format(paid.reduce((s,p)=>s+p.reward,0)));}else if(!playing||pending||batch||modal)lastAuto=now;
 const resized2d=view.resize(),resized3d=mode3d&&renderer3d.resize();paintOverview(now);const sig=[mode3d,...(mode3d?Object.values(renderer3d.camera):[camera.x,camera.y,camera.zoom]),layer,tool,view.width,view.height].join('|');
 const visualWorld=bandScene(batch?.scene||sceneWorld);
 if(lensActive()&&(!bandWorldCache||bandWorldCache.statusScene!==visualWorld)){paintBandStatus();if(bandWorldCache)bandWorldCache.statusScene=visualWorld;}
 const changed=resized2d||resized3d||sig!==lastSignature||lastWorld!==visualWorld||lastPreview!==preview||lastSelection!==selected;
 const diagnostics=!modal&&(['traffic','parking','transit','serviceOps'].includes(layer)||Boolean(selected.edge||selected.parking)||!liveQueues)&&now>=nextStats;
 if(diagnostics){liveQueues=micro?.stats();nextStats=now+350;renderFlow(liveQueues);renderCommute();renderServiceOps();if(selected.edge||selected.parking){if(lensActive())withBuildCity(renderDetails);else renderDetails();}}
 const quality=activeDraw(),automatic=picture==='adaptive';
 const animateNow=!modal&&!document.hidden&&animate&&(automatic?graphicsPacer.due(adaptiveDraw,now,quality.fps,changed||diagnostics):now-lastFrame>=1000/quality.fps);
 if(!changed&&!diagnostics&&!animateNow){window.requestAnimationFrame(scene);return;}
 const renderStarted=automatic?performance.now():0;
 lastFrame=now;lastSignature=sig;lastWorld=visualWorld;lastPreview=preview;lastSelection=selected;
 const allActors=lensActive()?[]:getAgents(clock),cap=quality.actors;
 // Limit only rendered actors. Preserve the active route probe and keep transit
 // recognizable in light presets; the full movement simulation remains unchanged.
 const essential=a=>a.priority||['bus','tram','rail','metro','ferry','ship','plane','air','taxi'].includes(a.kind||a.mode);
 const actors=(picture==='eco'||automatic)&&allActors.length>cap
  ?[...allActors.filter(essential),...allActors.filter(a=>!essential(a))].slice(0,cap)
  :allActors.slice(0,cap);
 const draw={camera:mode3d?renderer3d.camera:camera,overlay:roadBand==='tunnel'?'elevation':layer,roadCut:roadBand,soil:layer==='soil'?soilMarkers():null,wellbeing:layer==='wellbeing'?wellbeingMarkers():null,socialData:layer==='social'?socialReport:null,serviceStopMarks:layer==='serviceOps'?serviceStopMarks:[],progressTiles:layer==='progress'?withBuildCity(progressMapTiles):null,civicFilter:$('civic-kind').value,civicEvents:city.civicEvents?.active,justice:layer==='justice'?justiceSnapshot:null,care:layer==='care'?careSnapshot:null,labor:layer==='labor'?L.report(city.labor):null,education:layer==='schoolAccess'?Q.report(city.education):null,eventRisk,preview:lensActive()?null:preview,selected,batchGhosts:lensActive()?null:batch?.ghosts,agents:lensActive()?[]:actors,metrics:{...metrics,edgeTraffic,coverageGrid,closed:incident.closed||[],utilityMetrics,transitMetrics,districtMetrics,queue:liveQueues,signals:micro?.signals()},tool};
 if(mode3d){
  try{renderer3d.render(visualWorld,draw,clock);}catch(e){console.warn('3D frame failed',e);switchScene(false,{persist:false,why:'三维图形遇到问题，已回到平面。'});}
 }else view.render(visualWorld,draw,clock);
 if(automatic&&!modal&&!document.hidden&&(animate||changed)&&graphicsPacer.observe(adaptiveDraw,{at:now,gap:rawGap,work:performance.now()-renderStarted})){
  applyDrawingBudget(false);renderAdaptiveHint();
 }
 window.requestAnimationFrame(scene);
}
const TOOL_ALIASES={roadSection:'路段 划开 切分 分段 局部维修 局部改造 里程',crossing:'路面剖面 立体交叉 高架 隧道 净空 标高 路口 叠线',survey:'地形测量 海拔 坡度 产权 地权 剖面 距离',
 driveReview:'道路路线 驾车 路径 汽车 导航 出行 去程 返程',
 road:'建路 高速 高架 隧道 桥梁 车道 road',upgrade:'车道 扩宽 升级 高速 upgrade',junction:'转向 立交 单行',signal:'红绿灯 配时',
 parking:'泊位 车库 地下 换乘 P+R',active:'天桥 人行道 自行车 步行',bus:'巴士 公交线路',station:'车站 车库 港口 机场 轮渡',track:'铁路 轨道 电车 地铁',
 line:'公交铁路航线 客运 货运 轮渡 铁路 地铁',frontage:'沿路 分区 住宅 商业 办公 工业',earth:'地形 土方 坡度',landTitle:'买地 地皮 领地',
 district:'特殊产业区 大学区 公园区 机场区 农业 矿区',industry:'仓库 加工 榨油 采集 林业',parkLife:'游乐场 花园 运动场 步道',
 service:'水电 公园 图书馆 环卫',schoolBuild:'小学 中学 职业 学位 大学',campusLife:'大学 宿舍 实验室 院系',justiceBuild:'警察 法院 监狱',
 careBuild:'消防 医院 诊所 社区',social:'养老 科研 墓地 婴幼儿',utility:'线路 水管 电线',gridLife:'发电 储备 电池 水库 太阳能 风电 泵站 净水',
 inspect:'查看 选择',erase:'移除 删除'
};
const catalogBuckets={
 service:['公共服务','service',civicTypes(),'市政服务 临街 绿地 垃圾 供水 供电'],
 school:['学校与校园','schoolType',Q.TYPES,'学位 教育 入学 通学 培训'],
 campus:['学校与校园','campusAsset',CL.ASSETS,'大学 研究 学位 校园'],
 care:['消防与医疗','careType',K.TYPES,'救护 消防 诊疗 医疗 应急'],
 justice:['司法与照护','justiceType',J.TYPES,'法院 治理 公安 市政'],
 social:['司法与照护','socialType',R.TYPES,'家庭 社区 照护 社会服务 养老'],
 grid:['水电设施','gridAsset',GR.TYPES,'供水 供电 储能 污水 发电 管线'],
 station:['交通与停车','stationType',T.FACILITIES,'道路接驳 公共交通 枢纽'],
 parking:['交通与停车','parkingType',P.LOTS,'泊位 换乘 停车 P R'],
 park:['公园设施','parkAsset',PL.ASSETS,'步行 游憩 休闲 公园 门票']
};
const catalogTools={service:'service',school:'schoolBuild',campus:'campusLife',care:'careBuild',justice:'justiceBuild',social:'social',grid:'gridLife',station:'station',parking:'parking',park:'parkLife'};
const catalogHelp={
 primary:'小学 入学 义务教育',university:'高等教育 学位 科研',vocational:'职业培训 技能',fire:'消防 消防队 车辆 救火',hospital:'住院 转诊 急救',
 clinic:'医疗 门诊 急诊',metroDepot:'地铁 车辆段 地铁车库',metroStation:'地铁 车站 地铁站',railDepot:'铁路 车辆段 列车',cargoYard:'铁路 集散 仓储',
 park:'公园 绿地 休闲 游憩',water:'供水 水厂',power:'电站 供电',solar:'光伏 发电 清洁能源',storage:'储能 备用',cemetery:'安葬 墓地',
 gate:'入口 出入口 游客',small:'小型 地面 路外 停车场'
};
const catalogDialog=$('build-catalog');
function catalogRows(){
 const list=Object.entries(catalogBuckets).flatMap(([group,[category,field,defs,aliases]])=>
  Object.entries(defs).filter(([id,d])=>Number.isFinite(d.cost)&&(group!=='service'||serviceKeys().includes(id))).map(([id,d])=>{
   const tool=catalogTools[group],name=d.name||d.label||id;
   const old=opts[field];opts[field]=id;
   let locked;
   try{locked=featureFor(tool).map(k=>G.checkFeature(city.progression,k)).find(q=>!q.ok)?.reason;}
   finally{opts[field]=old;}
   if(!locked&&group==='campus'&&!city.campus.campuses.length)locked='先建设并启用大学区';
   if(!locked&&group==='park'&&!parkZones().some(z=>city.parks.parks.some(q=>q.districtId===z.id)))locked='先规划并启用公园区';
   const status=locked?'condition':d.cost>city.network.cash?'cash':'ready';
   const note=locked||(status==='cash'?'按基础造价还差 ¥'+format.format(d.cost-city.network.cash):'可开始选址 · 尚未核对具体位置');
   return {category,group,field,tool,id,name,status,note,cost:d.cost,monthly:Number.isFinite(d.monthly)?d.monthly:null,
    terms:[name,id,category,aliases,catalogHelp[id]||'',d.mode||'',d.effect||''].join(' ').toLowerCase()};
  }));
 return list.sort((a,b)=>a.cost-b.cost||a.name.localeCompare(b.name,'zh-CN'));
}
function paintCatalog(){
 const q=$('build-catalog-search').value.trim().toLowerCase().split(/\s+/).filter(Boolean),type=$('build-catalog-type').value,filter=$('build-catalog-state').value;
 const rows=withBuildCity(catalogRows).filter(x=>(type==='all'||x.category===type)&&(filter==='all'||x.status===filter)&&q.every(t=>x.terms.includes(t)));
 $('build-catalog-total').textContent=(rows.length?rows.length+' 项 · 按基础造价排序':'没有符合条件的建筑，试试放宽搜索或筛选')+(batch?' · 使用批量蓝图的剩余资金':'');
 $('build-catalog-results').replaceChildren(...rows.map(row=>{
  const li=document.createElement('li'),title=document.createElement('b'),meta=document.createElement('small'),status=document.createElement('p'),button=document.createElement('button');
  li.dataset.catalogState=row.status;const mark=document.createElement('span');mark.className='city-catalog-illustration';mark.innerHTML=CityBuildPalette.icon(row.field,row.id);title.append(mark,document.createTextNode(row.name));
  meta.textContent=row.category+' · 基础造价 ¥'+format.format(row.cost)+(row.monthly===null?'':' · 基础月费 ¥'+format.format(row.monthly));
  status.textContent=row.note;button.type='button';button.textContent='在地图选址';button.disabled=row.status!=='ready';
  button.setAttribute('aria-label','在地图选址：'+row.name);button.onclick=()=>takeCatalogAsset(row);
  li.append(title,meta,status,button);return li;
 }));
}
function takeCatalogAsset(row){
 if(pending||draft.length)return;
 catalogDialog.close();finder.value='';updateToolFinder();
 // Populate the same live construction selector as manually using the rail.
 if(row.group==='park')opts.parkMode='asset';
 if(row.group==='parking')opts.parkingMode='build';
 opts[row.field]=row.id;
 $('tools').querySelector('[data-tool="'+row.tool+'"]')?.click();
 if(row.tool==='service')setLayer(row.id);
 showTools();updatePreview();canvas.focus({preventScroll:true});canvas.scrollIntoView({block:'nearest'});
 notify('已选择 '+row.name+'，点击地图核对施工位置');
}
$('build-catalog-type').replaceChildren(new Option('全部类别','all'),...[...new Set(Object.values(catalogBuckets).map(o=>o[0]))].map(x=>new Option(x,x)));
CityBuildPalette.makeField($('build-catalog-type'));CityBuildPalette.makeField($('build-catalog-state'));
$('build-catalog-open').onclick=()=>{
 if(pending||draft.length)return notify('请先完成或撤回正在绘制的方案',true);
 paintCatalog();catalogDialog.showModal();$('build-catalog-search').focus();
};
$('build-catalog-close').onclick=()=>catalogDialog.close();
for(const id of ['build-catalog-search','build-catalog-type','build-catalog-state'])$(id).addEventListener(id.endsWith('search')?'input':'change',paintCatalog);
const monthly=MonthReview,monthDialog=$('month-review-dialog');
let monthChoice={to:0,from:0},monthHandoff=null,monthCamera=null;
const actualMonthReport=()=>SL.report(city.systemLedger);
function monthDescription(metric,value,delta=false){
 if(!Number.isFinite(value))return '未记录';
 const prefix=delta&&value>0?'+':'';
 if(metric.unit==='rate')return prefix+wellNum(value*100)+(delta?' 个百分点':'%');
 if(metric.unit==='money')return prefix+moneyBadge(value);
 return prefix+wellNum(value)+(metric.unit==='people'?' 人':' 单位');
}
const monthDoors={
 market:{label:'城市市场结算',id:'market-dialog',month:()=>W.report(city.market).month,open:()=>openMarket(),focus:'market-overview'},
 cargo:{label:'外贸货运结算',id:'cargo-dialog',month:()=>H.report(city.cargo).last?.month,open:()=>openCargo(),focus:'cargo-period'},
 budget:{label:'市政财政实际账目',id:'budget-dialog',month:()=>BudgetView.actual(actualMonthReport().last)?.month,open:()=>{budgetInfo();$('budget-dialog').showModal();},focus:'budget-actual-status'}
};
function openMonthSource(kind,to){
 const action=monthDoors[kind];
 if(!action||!monthDialog.open||!monthly.exact(action.month(),to)){
  $('month-review-note').textContent='详细记录的月份已变化；本页的历史汇总仍可查阅。';return;
 }
 monthHandoff=action.id;monthDialog.close();action.open();
 const dest=$(action.id),target=$(action.focus);
 if(kind==='budget')$('budget-actual-wrap').querySelector('details').open=true;
 if(dest.open){
  dest.querySelector('[data-month-return]').hidden=false;
  target.tabIndex=-1;target.focus({preventScroll:true});target.scrollIntoView({block:'nearest'});
 }else{monthHandoff=null;showMonthReview();}
}
function returnToMonthReview(){
 if(monthCamera){
  const {view:old,selection,formerLayer,world}=monthCamera;monthCamera=null;
  $('month-map-return').hidden=true;
  if(world===city&&!pending&&!draft.length&&!batch){
   if(old.mode!==(mode3d?'3d':'2d'))switchScene(old.mode==='3d',{persist:false});
   if(old.mode==='3d'&&mode3d){renderer3d.reset(old);sync3dZoom();}
   else if(old.mode==='2d'&&!mode3d)camera={x:old.x,y:old.y,zoom:old.zoom};
   setLayer(formerLayer);selected=selection;renderDetails();lastSignature='';updatePreview();
  }
 }
 if(!modalOpen())showMonthReview();
}
function locateMonthLabor(to){
 if(pending||draft.length||batch||lensActive()){$('month-review-note').textContent='当前有施工草图、审核或剖视；不会移动地图。';return;}
 const row=monthly.laborSite(L.report(city.labor),city.civic.lots,to),site=row&&city.civic.lots.find(l=>l.id===row.id);
 if(!site){$('month-review-note').textContent='已结算住区已不存在或月份变化；没有移动地图。';return;}
 monthCamera={view:currentCameraView(),selection:selected,formerLayer:layer,world:city};
 monthDialog.close();setLayer('labor');focusView(site.x,site.y,1.35);selected={lot:site.id};revealSelection();updatePreview();
 $('month-map-return').hidden=false;$('month-map-return').focus({preventScroll:true});
 $('month-map-return').scrollIntoView({block:'nearest'});
 notify('第 '+to+' 月记录：住区 '+row.id+' 有 '+row.people+' 人因岗位不可达而求职受阻。地图是现况。');
}
function paintMonthReview(){
 const history=actualMonthReport(),saved=monthly.list(history,city.month),q=monthly.pair(history,city.month,monthChoice.to,monthChoice.from);
 const to=$('month-review-to'),from=$('month-review-from'),list=$('month-review-sections'),details=$('month-review-records');
 monthChoice={to:q.target||0,from:q.base||0};
 to.replaceChildren(...saved.map(x=>new Option('第 '+x.month+' 月已结算',String(x.month))));
 from.replaceChildren(...saved.filter(x=>x.month<q.target).map(x=>new Option('第 '+x.month+' 月已结算',String(x.month))));
 if(!q.base)from.replaceChildren(new Option('没有更早的记录',''));
 to.disabled=!q.target;from.disabled=!q.base;
 if(q.target)to.value=String(q.target);if(q.base)from.value=String(q.base);
 $('month-review-now').textContent='当前游戏：第 '+city.month+' 月 · 市库 '+moneyBadge(city.network.cash)+'（实时，不参与对比）';
 $('month-review-note').textContent=!q.target?'还没有保留的实际月结。旧档未记录的月份不会补成零。':
  '第 '+q.target+' 月已结算 · '+(q.base?'对比第 '+q.base+' 月'+(q.gap>1?'，间隔 '+q.gap+' 月，差值不是单月变化。':'。'):'只有该月可核对，没有基准月。');
 const oldOpen=new Set([...list.querySelectorAll('details[open]')].map(x=>x.dataset.monthGroup));
 const first=!list.children.length;
 list.replaceChildren(...q.groups.map(g=>{
  const d=document.createElement('details'),title=document.createElement('summary'),rows=document.createElement('ul');
  d.dataset.monthGroup=g.id;d.open=oldOpen.has(g.id)||first&&g.id==='labor';title.textContent=g.title;rows.className='month-change-rows';
  for(const x of g.rows){
   const li=document.createElement('li'),name=document.createElement('b');li.dataset.metric=x.key;name.textContent=x.label;li.append(name);
   for(const [k,label,value] of [['from','基准',x.before],['to','已结算',x.after],['delta','差值',x.delta]]){
    const cell=document.createElement('span');cell.dataset.part=k;cell.textContent=label+'：'+(k==='delta'&&x.delta===null?'不比较':monthDescription(x,value,k==='delta'));li.append(cell);
   }
   rows.append(li);
  }
  d.append(title,rows);return d;
 }));
 const flags=$('month-review-flags'),fmt=keys=>keys?.map(k=>SL.REASONS[k]||k).join('；')||'无';
 flags.textContent=q.changes?'新增：'+fmt(q.changes.new)+'。仍记录：'+fmt(q.changes.continuing)+'。本次不再记录：'+fmt(q.changes.gone)+'。未再记录不等于证明解决。':
  q.flags?'所选月记录：'+fmt(q.flags)+'。没有可用的原因对照。':'没有可核对的原因记录。';
 details.replaceChildren();
 for(const [key,action] of Object.entries(monthDoors))if(monthly.exact(action.month(),q.target)){
  const b=document.createElement('button');b.type='button';b.dataset.monthSource=key;b.textContent='打开第 '+q.target+' 月'+action.label;b.onclick=()=>openMonthSource(key,q.target);details.append(b);
 }
 const row=monthly.laborSite(L.report(city.labor),city.civic.lots,q.target);
 if(row){const b=document.createElement('button');b.type='button';b.id='month-locate-labor';b.textContent='定位仍存在的受影响住区 '+row.id;b.disabled=!!(pending||draft.length||batch||lensActive());
  b.title=b.disabled?'先完成草图、审核或退出剖视':'地图显示现况；标出上方月份确有记录的仍存住区';b.onclick=()=>locateMonthLabor(q.target);details.append(b);}
 $('month-review-source-note').textContent=!q.target?'不会补造记录，也不会重算。':details.children.length?
  '只打开月份一致的账目；详细面板的其他内容及地图仍显示现况。':
  '更早月份只保留这里的汇总，不拿最新的详细账替代。';
}
function showMonthReview(latest=false){
 if(latest)monthChoice={to:0,from:0};
 paintMonthReview();if(!monthDialog.open)monthDialog.showModal();$('month-review-to').focus({preventScroll:true});
}
$('month-review-open').onclick=()=>showMonthReview(true);
$('system-month-review').onclick=()=>{$('systems-dialog').close();showMonthReview(true);};
$('month-review-close').onclick=()=>monthDialog.close();
$('month-review-to').onchange=e=>{monthChoice={to:Number(e.currentTarget.value),from:0};paintMonthReview();};
$('month-review-from').onchange=e=>{monthChoice.from=Number(e.currentTarget.value);paintMonthReview();};
$('month-map-return').onclick=returnToMonthReview;
for(const a of Object.values(monthDoors)){
 const target=$(a.id),back=target.querySelector('[data-month-return]');
 back.onclick=()=>{monthHandoff=null;back.hidden=true;target.close();if(!modalOpen())showMonthReview();};
 target.addEventListener('close',()=>{if(monthHandoff===a.id){monthHandoff=null;back.hidden=true;}});
}

const finder=$('tool-search');
const buildGroups=[...$('tools').querySelectorAll('.tool-group')];let buildCategory=0;
const categoryButtons=buildGroups.map((group,i)=>{
 const b=document.createElement('button');b.type='button';b.innerHTML=CityBuildPalette.icon('category',group.dataset.buildIcon);
 const name=document.createElement('span');name.textContent=group.dataset.buildName;b.append(name);
 b.title=group.querySelector('h3').textContent;b.setAttribute('aria-label',b.title);
 group.id='build-group-'+i;b.setAttribute('aria-controls',group.id);
 b.onclick=()=>{buildCategory=i;finder.value='';updateToolFinder();};$('build-categories').append(b);return b;
});

const pinPanel=$('build-pins'),pinEditor=$('build-pins-editor'),pinRow=$('build-pin-list');
const pinN=(min,max)=>({min,max}),pinKeys=Object.keys;
const pinSpecs={
 road:{profile:pinKeys(N.profiles),oneway:'bool',bus:'bool',shape:['line','curve','switchback'],roadBearing:['free','diag','ortho'],startZ:pinN(-70,70),endZ:pinN(-70,70),snap:'bool'},
 frontage:{zone:pinKeys(labels),density:['1','2','3'],depth:pinN(18,72),side:['both','left','right'],frontageMode:['route','waypoints','region','rezone']},
 track:{trackMode:pinKeys(T.MODES).filter(k=>T.MODES[k].track),trackStart:pinN(0,50),trackEnd:pinN(0,50)},
 utility:{utilityType:['water','power'],utilityShape:['straight','waypoints'],utilitySnap:'bool'},
 parking:{parkingMode:['build'],parkingType:pinKeys(P.LOTS),parkingFee:pinN(0,12)},
 active:{activeAction:['build'],activeType:pinKeys(A.TYPES),activeApproach:['stairs','ramp'],activeHeight:pinN(6,24)},
 station:{stationType:pinKeys(T.FACILITIES)},service:{service:pinKeys(civicTypes())},gridLife:{gridAsset:pinKeys(GR.TYPES)},
 district:{districtType:pinKeys(D.TYPES)},industry:{industryKind:pinKeys(X.MODULES)},schoolBuild:{schoolType:pinKeys(Q.TYPES),schoolFunding:pinN(0,100)},
 careBuild:{careType:pinKeys(K.TYPES)},justiceBuild:{justiceType:pinKeys(J.TYPES)},social:{socialType:pinKeys(R.TYPES)},
 earth:{earthMode:pinKeys(F.TOOLS),earthRadius:pinN(16,96),earthTarget:pinN(-30,160),earthAmount:pinN(1,26),earthSmooth:pinN(1,100)}
};
const pinTools=BuildPins.api(pinSpecs);
let quickPins=[],pinReadError=false;
const pinLabels={
 road:['profile',N.profiles],frontage:['zone',labels],track:['trackMode',T.MODES],utility:['utilityType',{water:'供水管网',power:'输配电网'}],
 parking:['parkingType',P.LOTS],active:['activeType',A.TYPES],station:['stationType',T.FACILITIES],service:['service',serviceNames],
 gridLife:['gridAsset',GR.TYPES],district:['districtType',D.TYPES],industry:['industryKind',X.MODULES],schoolBuild:['schoolType',Q.TYPES],
 careBuild:['careType',K.TYPES],justiceBuild:['justiceType',J.TYPES],social:['socialType',R.TYPES],earth:['earthMode',F.TOOLS]
};
function readBuildPins(){
 try{quickPins=pinTools.read(localStorage);pinReadError=false;}catch{pinReadError=true;}
}
function pinSummary(p){
 const [field,names]=pinLabels[p.tool],data=p.options,v=names[data[field]],name=typeof v==='string'?v:v?.name||v?.label||data[field];
 const tail=p.tool==='road'?[{line:'直线',curve:'曲线',switchback:'多点道路'}[data.shape],data.oneway?'单行':'双向',
  data.bus?'公交车道':'',data.startZ||data.endZ?data.startZ+'→'+data.endZ+' m':'']:
  p.tool==='frontage'?[{1:'低密',2:'中密',3:'高密'}[data.density],data.frontageMode==='rezone'?'改划':data.depth+' m']:
  p.tool==='utility'?[data.utilityShape==='waypoints'?'多点':'直线']:p.tool==='parking'?[data.parkingFee?'¥'+data.parkingFee+'／次':'免费停车']:[];
 return [name,...tail].filter(Boolean).join(' · ');
}
function pinLock(p){
 if(p.tool==='service'&&!serviceKeys().includes(p.options.service))return '此城市不提供这个设施种类。';
 const old=opts;opts={...opts,...p.options};
 try{
  const points=p.tool==='road'?[{z:p.options.startZ},{z:p.options.endZ}]:[];
  return featureFor(p.tool,{points}).map(k=>G.checkFeature(city.progression,k)).find(q=>!q.ok)?.reason||'';
 }finally{opts=old;}
}
function pinNotice(message,bad=false,editor=false){
 const el=$(editor?'build-pin-editor-status':'build-pin-status');
 el.textContent=message;el.classList.toggle('bad',bad);
}
const pinErrors={unsupported:'请选择一种可固定的建设规格；查看、拆除或运营调整不会保存。',duplicate:'这个规格已经在快捷栏里。',full:'快捷栏最多 6 项；先移除一项。',missing:'该快捷方式已变化，请重新选择。',boundary:'已到快捷栏边缘。',changed:'另一页面改动了这项，已经刷新快捷栏；请重新选择。'};
function changeBuildPin(op,editor=false){
 let row;
 try{row=pinTools.write(localStorage,op);readBuildPins();}
 catch{pinReadError=true;pinNotice('快捷设置暂时无法保存，没有覆盖原记录。',true,editor);return null;}
 paintQuickBuild();if(editor)paintBuildPinEditor();
 if(!row.ok){pinNotice(pinErrors[row.reason]||'没有更改快捷栏。',true,editor);return null;}
 return row;
}
function safeActivatePin(id){
 readBuildPins();const p=quickPins.find(x=>x.id===id);
 if(!p)return pinNotice(pinErrors.missing,true);
 if(pending)return pinNotice('这笔蓝图正在审核。确认或取消后再切换，原蓝图未动。',true);
 const same=tool===p.tool&&pinTools.capture(tool,opts)&&pinTools.signature(pinTools.capture(tool,opts))===pinTools.signature(p);
 if(draft.length&&!same)return pinNotice('先完成或撤回当前绘制。原草图没有丢失。',true);
 if(!requireFullRoadView())return pinNotice('先退出道路分层查看，再选择建设工具。',true);
 const locked=withBuildCity(()=>pinLock(p));
 if(locked)return pinNotice('当前不可用：'+locked,true);
 if(!same){
  finder.value='';updateToolFinder();opts={...opts,...p.options};
  $('tools').querySelector('[data-tool="'+p.tool+'"]')?.click();
  if(p.tool==='utility')setLayer(p.options.utilityType);
  if(p.tool==='service')setLayer(p.options.service);
  showTools();updatePreview();
 }
 const text='已选择 '+pinSummary(p)+(draft.length?' · 保留草图':' · 请点地图核对位置');
 pinNotice(text);notify(text);canvas.focus({preventScroll:true});canvas.scrollIntoView({block:'nearest'});
}
function paintQuickBuild(){
 if(scenarioRunner)return;
 const current=pinTools.capture(tool,opts),save=$('build-pin-current');
 save.disabled=!current||pinReadError;save.title=current?'只保存当前建设工具及其选项':'只有建设规格可固定';
 $('build-pin-edit').disabled=!quickPins.length||pinReadError;
 $('build-pin-counter').textContent=quickPins.length?' · '+quickPins.length+'／'+BuildPins.limit:'';
 pinRow.replaceChildren(...quickPins.map((p,i)=>{
  const b=document.createElement('button'),a=document.createElement('strong'),sub=document.createElement('small'),shortcut=document.createElement('kbd');
  const tag=pinSummary(p),locked=withBuildCity(()=>pinLock(p));
  b.type='button';b.dataset.pinId=p.id;b.dataset.locked=String(!!locked);b.dataset.slot=String(i+1);
  a.textContent=p.name||tag;sub.textContent=locked?'未满足建设条件':p.name?tag:(toolNames[p.tool]||p.tool);
  b.title=locked||tag;b.setAttribute('aria-label',String(i+1)+'：'+a.textContent+(locked?'，'+locked:''));
  shortcut.textContent=i+1;shortcut.setAttribute('aria-hidden','true');b.append(shortcut,a,sub);
  b.onclick=()=>safeActivatePin(p.id);return b;
 }));
}
function paintBuildPinEditor(focusId){
 const list=$('build-pin-editor-list');
 list.replaceChildren(...quickPins.map((p,i)=>{
  const item=document.createElement('li'),label=document.createElement('label'),input=document.createElement('input'),bar=document.createElement('div');
  item.dataset.editPin=p.id;label.textContent=pinSummary(p);input.maxLength=32;input.value=p.name;input.placeholder='自定义名称（可留空）';label.append(input);bar.className='row';
  const act=(text,kind,extra,disabled=false)=>{
   const b=document.createElement('button');b.type='button';b.dataset.pinAction=kind;b.textContent=text;b.disabled=disabled;
   b.onclick=()=>{const prevIndex=quickPins.findIndex(v=>v.id===p.id),row=changeBuildPin({action:kind,id:p.id,expect:{template:pinTools.signature(p),name:p.name},...extra()},true);if(!row)return;
    pinNotice(kind==='remove'?'已移除快捷项。':kind==='move'?'已调整快捷顺序。':'已保存名称。',false,true);
    const next=row.pins.find(x=>x.id===p.id)||row.pins[Math.min(prevIndex,row.pins.length-1)];
    list.querySelector('[data-edit-pin="'+next?.id+'"] input')?.focus({preventScroll:true});
   };return b;
  };
  bar.append(act('保存名称','rename',()=>({name:input.value})),act('上移','move',()=>({direction:-1}),i===0),
   act('下移','move',()=>({direction:1}),i===quickPins.length-1),act('移除','remove',()=>({})));
  input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();bar.firstElementChild.click();}};
  item.append(label,bar);return item;
 }));
 if(focusId)list.querySelector('[data-edit-pin="'+focusId+'"] input')?.focus({preventScroll:true});
}
if(!scenarioRunner){
 readBuildPins();if(quickPins.length){pinPanel.open=true;$('construction-extras').open=true;}
 if(pinReadError)pinNotice('无法读取本浏览器的快捷栏；没有覆盖原记录。',true);
 $('build-pin-current').onclick=()=>{
  const p=pinTools.capture(tool,opts);if(!p)return pinNotice(pinErrors.unsupported,true);
  const row=changeBuildPin({action:'add',...p});
  if(row){pinNotice('已固定 '+pinSummary(p)+'。只保存规格，不会施工。');pinRow.querySelector('[data-pin-id="'+row.id+'"]')?.focus({preventScroll:true});}
 };
 $('build-pin-edit').onclick=()=>{readBuildPins();paintBuildPinEditor();pinNotice('',false,true);pinEditor.showModal();$('build-pin-editor-list').querySelector('input')?.focus();};
 $('build-pin-editor-close').onclick=()=>pinEditor.close();
 pinEditor.addEventListener('close',()=>{paintQuickBuild();($('build-pin-edit').disabled?$('build-pin-current'):$('build-pin-edit')).focus({preventScroll:true});});
 pinPanel.addEventListener('keydown',e=>{
  if(!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&/^[1-6]$/.test(e.key)&&!e.target.matches('input,textarea,select')){
   const b=pinRow.querySelector('[data-slot="'+e.key+'"]');if(b){e.preventDefault();b.click();}
  }
 });
 window.addEventListener('storage',e=>{if(e.key===BuildPins.key||e.key===null){readBuildPins();paintQuickBuild();}});
}

function updateToolFinder(){
 const tokens=finder.value.trim().toLowerCase().split(/\s+/).filter(Boolean);let found=0;
 for(const [i,g] of buildGroups.entries()){
  categoryButtons[i].setAttribute('aria-pressed',String(!tokens.length&&i===buildCategory));
  let matches=0;
  for(const b of g.querySelectorAll('[data-tool]')){
   const k=b.dataset.tool,name=(b.textContent+' '+(TOOL_ALIASES[k]||k)).toLowerCase();
   b.hidden=!tokens.every(x=>name.includes(x));if(!b.hidden)matches++;
  }
  g.hidden=tokens.length?matches===0:i!==buildCategory;found+=matches;
 }
 $('tool-search-count').hidden=!tokens.length;
 $('tool-search-count').textContent=found?'找到 '+found+' 项，可选择建造工具':'没有找到工具，试试「道路」「分区」或「电网」。';
}
finder.addEventListener('input',updateToolFinder);
finder.addEventListener('keydown',e=>{
 if(e.key==='Escape'){e.stopPropagation();if(finder.value){finder.value='';updateToolFinder();}else if(mobilePanelOpen())setMobilePanel('');else canvas.focus({preventScroll:true});}
 if(e.key==='Enter'){const hits=[...$('tools').querySelectorAll('[data-tool]:not([hidden])')];if(hits.length===1){e.preventDefault();hits[0].click();hits[0].focus({preventScroll:true});}}
});
document.addEventListener('keydown',e=>{
 if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!modalOpen()&&!e.target.matches('input,textarea,select,[contenteditable=true]')){
  e.preventDefault();if(batchMobileLayout.matches&&!mapFocus)setMobilePanel('build',false);finder.focus();finder.select();
 }
});
function setMobilePanel(request,focus=true){
 const panel=batchMobileLayout.matches&&!mapFocus?request:'';
 if(panel)document.body.dataset.mobilePanel=panel;else delete document.body.dataset.mobilePanel;
 $('dock-map').setAttribute('aria-pressed',String(!panel));
 for(const [key,id] of [['build','construction-region'],['data','reports-region']]){
  $('dock-'+key).setAttribute('aria-expanded',String(panel===key));
  $(id).inert=batchMobileLayout.matches&&panel!==key;
 }
 if(focus&&batchMobileLayout.matches)(panel?$(panel==='build'?'construction-region':'reports-region'):canvas).focus({preventScroll:true});
}
for(const b of document.querySelectorAll('[data-observe]'))b.onclick=()=>showObserve(b.dataset.observe,true);
$('observe-inspect-tool').onclick=()=>{
 const button=$('tools').querySelector('[data-tool="inspect"]');
 if(button)button.click();
 if(batchMobileLayout.matches)setMobilePanel('');else canvas.focus({preventScroll:true});
};
$('dock-map').onclick=()=>setMobilePanel('');
for(const key of ['build','data'])$('dock-'+key).onclick=()=>setMobilePanel(document.body.dataset.mobilePanel===key?'':key);
batchMobileLayout.addEventListener('change',()=>setMobilePanel('',false));
setMobilePanel('',false);updateToolFinder();
for(const dlg of document.querySelectorAll('dialog')){
 const heading=dlg.querySelector('h2');
 if(heading&&!dlg.hasAttribute('aria-labelledby')&&!dlg.hasAttribute('aria-label')){heading.id ||=dlg.id+'-title';dlg.setAttribute('aria-labelledby',heading.id);}
}
showTools();refresh();if(!scenarioRunner&&(scenePrefs.enabled||parameters.get('view')==='3d'))switchScene(true,{persist:false});updateRawExport();if(recoveryRaw!==null)reportSaveProblem(recoveryHint);if(!scenarioRunner)window.requestAnimationFrame(scene);
 if(new URLSearchParams(location.search).get('menu')==='saves')$('file-dialog').showModal();
window.Blueprint={graphics:()=>({preset:picture,...(picture==='adaptive'?graphicsPacer.stats(adaptiveDraw):activeDraw()),pixels:mode3d?renderer3d.dpr:view.dpr}),serviceLineActivity:id=>serviceOps?.lineActivity(id),operationsCheck:operationsChecklist,editHistory:()=>CH.report(constructionHistory),drawing:()=>({tool,draft:draft.length,draftPoints:draft.map(p=>({x:p.x,y:p.y,z:p.z})),batch:batch?.items.length||0}),grid:()=>GR.report(city.grid),gridPlan:()=>gridPlan,publicNetwork:()=>({edges:(effective||city.network).edges.map(e=>({id:e.id,speed:e.speed,capacity:N.capacity(e)}))}),publicWorks:()=>PW.report(city.publicWorks),mobility:()=>structuredClone(city.workMobility),systems:()=>SL.report(city.systemLedger),lastStudy:()=>structuredClone(lastStudy),campus:()=>CL.report(city.campus),parks:()=>PL.report(city.parks),parkForecast:()=>parksView,careers:()=>CR.report(city.careers),careerProduction:()=>structuredClone(city.careerProduction),wellbeing:()=>WB.report(city.wellbeing),wellbeingApplied:()=>structuredClone(city.wellbeingApplied),cargo:()=>H.report(city.cargo),cargoGateways:()=>structuredClone(cargoGateways),credit:()=>V.report(city.credit),market:()=>W.report(city.market),balance:()=>B.report(city.balance),sceneStats:()=>renderer3d?.stats(),sceneMode:()=>mode3d?'3d':'2d',sceneCamera:()=>mode3d?{...renderer3d.camera}:{...camera},sceneProject:activeProject,sceneRaycast:p=>mode3d?renderer3d.raycast(p):view.screenToWorld(p,camera),progress:()=>G.report(city.progression,progressPoints()),social:()=>socialReport,industry:()=>industryReport,terrain:()=>({revision:city.terrain.revision,statistics:city.terrain.statistics}),ground:(x,y)=>F.height(city.terrain,landSurface,{x,y}),serviceOps:()=>serviceOps?.report(),labor:()=>L.report(city.labor),care:()=>K.report(city.care,city,careOpts()),justice:()=>J.report(city.justice,city,{network:effective||city.network,water:N.water}),education:()=>Q.report(city.education),events:()=>I.report(city.civicEvents),active:()=>activeResult,commute:()=>commuteModel?.stats(),batch:()=>batch&&({count:batch.items.length,cash:batch.world.network.cash}),preview:()=>preview,world:()=>city, metrics:()=>metrics,traffic:()=>trafficStats,view,camera:()=>({...camera}),setLayer,save,plan:()=>pending&&{title:pending.title,cost:pending.cash},forecast:()=>({...forecast}),incident:()=>incident,trafficSim:()=>micro?.stats(),map:()=>mapId,utility:()=>utilityMetrics,transit:()=>transitMetrics,districts:()=>districtMetrics,economy:()=>econ,agents:()=>getAgents(clock),coverage:()=>coverageGrid};
if(parameters.get('qa')==='runway')window.Blueprint.lastRunway=()=>structuredClone(runwayResult);
if(parameters.get('qa')==='commute'){
 window.Blueprint.commuteFastForward=advanceCommuteObservation;
 window.Blueprint.commuteLatest=()=>commuteLast.at(-1);
}
})();
