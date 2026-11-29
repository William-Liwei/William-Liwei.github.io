/* North-up overview: map coordinates, exact 2D extent and bounded 3D sampling. */
(function(root,make){const x=make();if(typeof module==='object')module.exports=x;else root.TownOverview=x;})(globalThis,()=>{
'use strict';
const width=1200,height=800;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),finite=n=>Number.isFinite(n),valid=p=>p&&finite(p.x)&&finite(p.y);
function point(p){return valid(p)?{x:clamp(p.x,0,width),y:clamp(p.y,0,height)}:null;}
function capture(a,b){
 a=point(a);b=point(b);if(!a||!b)return null;
 const x0=Math.min(a.x,b.x),x1=Math.max(a.x,b.x),y0=Math.min(a.y,b.y),y1=Math.max(a.y,b.y);
 return {width:x1-x0,height:y1-y0,center:{x:(x0+x1)/2,y:(y0+y1)/2},points:[{x:x0,y:y0},{x:x1,y:y0},{x:x1,y:y1},{x:x0,y:y1}]};
}
function frame2(w,h,c){
 if(!valid(c)||!(c.zoom>0&&w>0&&h>0))return [];
 const dx=w/(c.zoom*2),dy=h/(c.zoom*2),box=capture({x:c.x-dx,y:c.y-dy},{x:c.x+dx,y:c.y+dy});
 return box.width>0&&box.height>0?box.points:[];
}
const turn=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
function hull(sample){
 const ps=sample.map(point).filter(Boolean).sort((a,b)=>a.x-b.x||a.y-b.y).filter((p,i,a)=>i===0||p.x!==a[i-1].x||p.y!==a[i-1].y);
 if(ps.length<3)return [];
 const chain=p=>{const h=[];for(const b of p){while(h.length>1&&turn(h.at(-2),h.at(-1),b)<=.01)h.pop();h.push(b);}return h;};
 const result=chain(ps).slice(0,-1).concat(chain(ps.slice().reverse()).slice(0,-1));
 return result.length>2?result:[];
}
function frame3(w,h,ray,project){
 if(!(w>0&&h>0))return [];
 const ps=[];
 for(let y=0;y<=4;y++)for(let x=0;x<=4;x++){
  const p=ray({x:w*x/4,y:h*y/4});if(valid(p))ps.push(p);
 }
 // Visible world-edge samples fill gaps when screen corners see only sky.
 for(let k=0;k<=8;k++)for(const p of [{x:k*width/8,y:0},{x:k*width/8,y:height},{x:0,y:k*height/8},{x:width,y:k*height/8}]){
  const q=project({...p,z:0});if(q?.visible)ps.push(p);
 }
 return hull(ps);
}
function view2(area,w,h,prior){
 if(!area||!(w>0&&h>0))return null;
 return {...prior,...area.center,zoom:clamp(Math.min(w/(area.width+42),h/(area.height+42)),.26,3.2)};
}
function view3(area,w,h,prior,project){
 if(!area||!(w>0&&h>0)||!valid(prior))return null;
 const {points,center}=area,checks=[...points,center];
 for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];checks.push({x:(a.x+b.x)/2,y:(a.y+b.y)/2});}
 const fits=distance=>checks.every(p=>{
  const q=project({...p,z:0},{...prior,...center,distance});
  return valid(q)&&q.x>=w*.08&&q.x<=w*.92&&q.y>=h*.08&&q.y<=h*.92;
 });
 let hi=3200,lo=45;
 if(!fits(hi))return {camera:{...prior,...center,distance:hi},complete:false};
 for(let i=0;i<12;i++){const mid=(lo+hi)/2;if(fits(mid))hi=mid;else lo=mid;}
 return {camera:{...prior,...center,distance:hi},complete:true};
}
function sameRoad(a,b){
 return a&&b&&a.profile===b.profile&&a.kind===b.kind&&a.lanes===b.lanes&&a.speed===b.speed&&a.oneway===b.oneway&&a.bus===b.bus&&a.pts.length===b.pts.length&&
  a.pts.every((p,i)=>p.x===b.pts[i].x&&p.y===b.pts[i].y&&p.z===b.pts[i].z);
}
function roads(base,trial){
 const prior=base?.edges||[],draft=trial?.edges;if(!draft)return {retained:prior,changed:[],removed:[]};
 const before=new Map(prior.map(e=>[e.id,e])),after=new Map(draft.map(e=>[e.id,e]));
 const retained=[],changed=[],removed=[];
 for(const e of draft)(sameRoad(before.get(e.id),e)?retained:changed).push(e);
 for(const e of prior)if(!after.has(e.id))removed.push(e);
 return {retained,changed,removed};
}
return {width,height,point,capture,frame2,frame3,view2,view3,roads,hull};
});
