/* One deterministic playable starter, using the same public road/civic/rail simulation. */
(function(root,make){
 const names=['CityMaps','Network','Civic','Utilities','Transit','TransitAccess'];
 const file=['maps','network','civic','utilities','transit','transit-access'];
 const api=make(...(typeof module==='object'?file.map(x=>require('./'+x+'.js')):names.map(x=>root[x])));
 if(typeof module==='object')module.exports=api;else root.BasinStart=api;
})(globalThis,(M,N,C,U,T,TA)=>{
'use strict';
const p=(x,y,z=0)=>({x,y,z});
function populate(s,sandbox=false){
 const n=s.network,add=(a,b,profile='r2')=>{
  const result=N.add(n,N.plan(a,b),{profile});if(!result.ok)throw Error('镜湖预设道路：'+result.reason);
 };
 const west=M.gates('basin')[0];add(p(west.x,west.y),p(490,384),'r4');
 add(p(234,286),p(234,547));add(p(133,317),p(337,317));add(p(234,493),p(484,493));
 const roads=N.mapRoads(n),allowed={isBuildable:M.land};
 for(const [type,x,y] of [['water',257,435],['power',205,412],['fire',199,350],['police',258,352],['park',136,410]]){
  const result=C.addService(s.civic,{type,x,y},roads,allowed);if(!result.ok)throw Error('镜湖预设设施：'+result.reason);
 }
 for(const [type,x1,x2,y,density] of [['residential',68,205,384,2],['commercial',257,403,384,1],
  ['residential',140,217,317,1],['office',280,332,317,1],['industrial',262,411,493,1]]){
  C.zoneFrontage(s.civic,{type,points:[p(x1,y),p(x2,y)],density,depth:38,side:'both'},roads,allowed);
 }
 for(let i=0;i<11;i++)C.tick(s.civic,roads,allowed);
 U.bootstrap(s.utilities,s.civic,roads);
 const lookup=TA.create(n,M.land),roadAccess=(q,r)=>lookup(q,Math.min(112,Math.max(58,(Number(r)||16)*2.7))).ok;
 const t={width:1200,height:800,water:M.water,isBuildable:M.land,mapId:'basin',roadAccess};
 const gate=T.gates(t).find(g=>g.id==='@rail-west');
 const station=T.addStation(s.transit,{...p(300,297),type:'railStation'},t),
  depot=T.addStation(s.transit,{...p(150,295),type:'railDepot'},t),
  track=T.addTrack(s.transit,{mode:'rail',points:[p(gate.x+2,gate.y),p(353,gate.y)]},t);
 if(!station.ok||!depot.ok||!track.ok)throw Error('镜湖预设铁路未能建成');
 const line=T.addLine(s.transit,{mode:'rail',stops:[gate.id,station.id]},t);
 if(!line.ok)throw Error('镜湖预设外联：'+line.reason);
 s.network.cash=sandbox?2600000:M.defs.basin.cash;
 return s;
}
function passengerPermit(transit,line){
 // This is an existing local franchise, not permission to operate any
 // newly placed railway. Requiring the original platform is deliberate.
 if(line?.id!=='L4'||line.mode!=='rail'||line.stops?.length!==2||line.stops[0]!=='@rail-west'||line.stops[1]!=='S1')return false;
 return !!transit?.stations?.some(v=>v.id==='S1'&&v.type==='railStation'&&v.x===300&&v.y===297&&v.z===0);
}
return {populate,passengerPermit};
});
