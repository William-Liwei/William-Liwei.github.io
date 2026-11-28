/* Read-only station trip comparison on the same active local network as commute observations. */
(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.StationTrip=api;})(globalThis,function(){
 'use strict';
 const num=Number.isFinite;
 const identity=l=>l.physicalId||l.busId||l.metroId||l.id;
 function create({lines=[],stops={},transfers=[]}={}){
  const local=id=>Object.hasOwn(stops,id)&&stops[id]?.accessible;
  const boarded=new Map(),walks=new Map(),platforms=new Set();
  function add(map,id,value){if(!map.has(id))map.set(id,[]);map.get(id).push(value);}
  for(const l of lines){
   if(!l?.id||!Array.isArray(l.stops)||!Array.isArray(l.ride)||l.ride.length!==l.stops.length-1||
      !num(l.headway)||l.headway<=0||l.ride.some(v=>!num(v)||v<=0))continue;
   for(const [at,id] of l.stops.entries())if(local(id)){
    platforms.add(id);
    if(l.stops.slice(at+1).some(local))add(boarded,id,{l,at});
   }
  }
  for(const w of transfers)if(local(w.from)&&local(w.to)&&w.from!==w.to&&num(w.seconds)&&w.seconds>=0)add(walks,w.from,w);
  function compare(from,to){
   // State dominance needs the last physical service (cannot count an immediate
   // reboard as a transfer). Maximum two changes bounds cyclic searches.
   const counts=3,byCount=Array.from({length:counts},()=>new Map()),best=Array(counts).fill(null);
   if(from===to||!platforms.has(from)||!platforms.has(to))return null;
   const makeKey=(id,l)=>JSON.stringify([id,l]);
   let current=[{stop:from,physical:null,total:0,fare:0,legs:[]}];
   for(let count=0;count<counts&&current.length;count++){
    const next=byCount[count];let fastest=null;
    for(const p of current){
     const permitted=[{to:p.stop,seconds:0,metres:0},...(count?walks.get(p.stop)||[]:[])];
     for(const path of permitted){
      for(const {l,at} of boarded.get(path.to)||[]){
       const physical=identity(l);if(p.physical===physical)continue;
       const wait=l.headway/2,fare=num(l.fare)?Math.max(0,l.fare):0;
       let travel=0;
       for(let j=at+1;j<l.stops.length;j++){
        travel+=l.ride[j-1];
        const arrive=l.stops[j];if(arrive===from||!local(arrive))continue;
        const total=p.total+path.seconds+wait+travel;
        const key=makeKey(arrive,physical),prev=next.get(key),cost=p.fare+fare;
        if(prev&&(prev.total<total||(prev.total===total&&prev.fare<=cost)))continue;
        const legs=[...p.legs,{line:l.id,physical,mode:l.mode,from:path.to,to:arrive,wait,travel,walk:path.seconds,metres:path.metres||0,fare}];
        const state={stop:arrive,physical,total,fare:cost,legs};next.set(key,state);
        if(arrive===to&&(!fastest||total<fastest.total||(total===fastest.total&&cost<fastest.fare)))fastest=state;
       }
      }
     }
    }
    best[count]=fastest;current=[...next.values()].filter(s=>s.stop!==to);
   }
   const fastest=best.filter(Boolean).sort((a,b)=>a.total-b.total||a.legs.length-b.legs.length||a.fare-b.fare)[0]||null;
   return {direct:best[0],fastest};
  }
  return {platforms:[...platforms],compare};
 }
 return {create};
});
