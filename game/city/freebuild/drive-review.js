/* Read-only car routing: directed edges, turn bans, closures, and route geometry. */
(function(root,factory){const api=factory(typeof module==='object'?require('./network.js'):root.Network);if(typeof module==='object')module.exports=api;else root.DriveReview=api;})(globalThis,function(N){
'use strict';
function getRoute(start, end, graph, by){
 const tree=N.pathsFrom(graph,start),path=tree.route(end);
 if(!Array.isArray(path)||!path.length)return null;
 const points=[];let metres=0;
 for(const stop of path){
  const e=by.get(stop.edge);if(!e)return null;metres+=e.len;
  const pts=stop.reverse?[...e.pts].reverse():e.pts;
  points.push(...(points.length?pts.slice(1):pts));
 }
 return {metres,seconds:tree.distances[end]*3.6,steps:path.length,points};
}
function compare(built, live, start, end){
 if(!start||!end||start===end)return {ok:false,reason:'请选择两个不同的路口或道路端点'};
 if(!built?.nodes.some(n=>n.id===start)||!built?.nodes.some(n=>n.id===end))return {ok:false,reason:'所选路口已经改变，请重新选择'};
 const network=live||built,dir=N.graph(network,'car'),by=new Map(network.edges.map(e=>[e.id,e]));
 const there=getRoute(start,end,dir,by),back=getRoute(end,start,dir,by);
 function why(a,b){
  if(network!==built&&network.edges.length!==built.edges.length&&N.path(N.graph(built,'car'),a,b)?.length)return '临时封路阻断';
  if(N.path(N.graph({...network,turns:[]},'car'),a,b)?.length)return '转向规则阻断';
  const freely={...network,turns:[],edges:network.edges.map(e=>({...e,oneway:false}))};
  if(N.path(N.graph(freely,'car'),a,b)?.length)return '单行或转向规则阻断';
  return '路网未连通';
 }
 return {ok:true,there,back,thereReason:there?'':why(start,end),backReason:back?'':why(end,start)};
}
return {compare};
});
