/* Direct construction and overlay choices. Native fields stay the legacy state/event contract. */
(function(root,factory){
 const api=factory();if(typeof module==='object')module.exports=api;else root.CityBuildPalette=api;
})(globalThis,function(){
'use strict';
// City-owned, lightweight 24x24 line drawings. Never interpret user strings as SVG.
const art={
 buildings:'<path d="M2 21h20M4 21V9h5v12m2 0V3h6v18m2 0V13h2v8M13 7h2m-2 4h2m-2 4h2"/>',
 house:'<path d="m2 11 10-8 10 8m-2-2v12H4V9m6 12v-6h4v6"/>',
 office:'<path d="M3 21h18M6 21V3h12v18M9 7h1m4 0h1m-6 4h1m4 0h1m-6 4h1m4 0h1"/>',
 shop:'<path d="M4 12v9h16v-9M4 5h16l2 6H2l2-6Zm5 7v3m6-3v3m-5 6v-5h4v5"/>',
 factory:'<path d="M3 21h18V9l-6 4V9l-6 4V4H5L3 21Zm4-4h2m3 0h2m3 0h2"/>',
 route:'<path d="M6 20C18 16 18 8 11 7L6 6m13 14h1"/><circle cx="6" cy="6" r="3"/><circle cx="5" cy="20" r="2"/><circle cx="19" cy="20" r="2"/>',
 road:'<path d="m3 22 5-20m8 0 5 20M12 3v4m0 3v4m0 3v4"/>',
 car:'<path d="m4 10 2-5h12l2 5 1 2v6H3v-6l1-2Zm0 0h16M6 14h2m8 0h2M5 18v3m14-3v3"/>',
 traffic:'<path d="M4 8h14m-4-4 4 4-4 4m6 4H6m4-4-4 4 4 4"/>',
 train:'<rect x="5" y="3" width="14" height="15" rx="3"/><path d="M5 11h14m-7-8v8m-3 7-3 4m9-4 3 4M8 14h1m6 0h1"/>',
 metro:'<path d="M3 21V11a9 9 0 0 1 18 0v10M7 20h10m-8-4-2 4m8-4 2 4"/><rect x="7" y="8" width="10" height="8" rx="2"/><path d="M8 11h8"/>',
 tram:'<rect x="5" y="7" width="14" height="12" rx="2"/><path d="m9 7-2-4h10l-2 4M5 13h14m-10 6-2 3m8-3 2 3"/>',
 bus:'<rect x="4" y="3" width="16" height="16" rx="3"/><path d="M4 12h16m-12 3h1m6 0h1M7 19v2m10-2v2M8 6h8"/>',
 ship:'<path d="M2 17 4 8h16l2 9-10 4L2 17Zm5-9V4h10v4m-5 3v9m-7-6 7-3 7 3"/>',
 plane:'<path d="m12 2 2 9 7 5v2l-7-2-1 4 3 2h-8l3-2-1-4-7 2v-2l7-5 2-9Z"/>',
 depot:'<path d="m2 10 10-6 10 6M3 21V9m18 12V9M6 21v-8h12v8M6 16h12m-12 3h12"/>',
 railYard:'<path d="M4 3v18M8 3v18m8-18v18m4-18v18M4 8h4m-4 7h4m8-7h4m-4 7h4M8 7l8 10"/>',
 parking:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M9 17V7h4a3 3 0 1 1 0 6H9"/>',
 bike:'<circle cx="6" cy="17" r="4"/><circle cx="18" cy="17" r="4"/><path d="m6 17 4-8 5 8H6m9 0 2-11h3M8 9h4"/>',
 walk:'<circle cx="12" cy="4" r="2"/><path d="m10 9 2-2 3 3 4 1m-6-2-2 5 4 2 1 5m-5-7-2 4-4 3m5-12-4 2"/>',
 bridge:'<path d="M2 17h20M5 17V8m14 9V8M5 9q7 11 14 0M2 12l3-3m14 0 3 3M9 14v3m6-3v3"/>',
 mountain:'<path d="m2 20 8-14 3 5 3-7 6 16H2ZM8 10l2 2 2-2m2 0 2 2 2-2"/>',
 earth:'<path d="m2 13 6-4 4 3 6-5 4 2m-20 8 6-4 4 3 6-5 4 2m-20 8 6-4 4 3 6-5 4 2"/>',
 map:'<path d="m2 6 6-3 8 3 6-3v15l-6 3-8-3-6 3V6Zm6-3v15m8-12v15"/>',
 zone:'<path d="M3 3h18v18H3zM3 11h18M11 3v18m10-5h-6"/>',
 tree:'<path d="M12 22v-6m-1 2H4l4-5H6l6-10 6 10h-2l4 5H11"/>',
 leaf:'<path d="M4 20 18 6M7 16C5 3 18 5 21 3c0 9-3 15-14 13Zm5-5 4 1"/>',
 water:'<path d="M12 2C9 7 5 11 5 15a7 7 0 0 0 14 0c0-4-4-8-7-13Zm-4 13a4 4 0 0 0 4 4"/>',
 power:'<path d="m14 2-9 12h6l-1 8 9-12h-6l1-8Z"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4M4 4l3 3m10 10 3 3m0-16-3 3M7 17l-3 3"/>',
 wind:'<circle cx="12" cy="9" r="2"/><path d="M12 11v11m-2-13L4 7l-2-4 8 4m4 1 4-6 4 1-8 7m-3 0-2 8-4 2 4-9"/>',
 battery:'<rect x="2" y="7" width="18" height="11" rx="2"/><path d="M20 10h2v5h-2m-14-3h2m6 0h3m-1-2v4"/>',
 pump:'<circle cx="10" cy="12" r="5"/><path d="M10 7V4h10v5m-5 3h5v5h-3M5 12H2m6 9h10m-7-9-2 2"/>',
 pipe:'<path d="M4 2v6a8 8 0 0 0 8 8h10m-12-14v6a2 2 0 0 0 2 2h10M2 3h10m9 5v10"/>',
 waste:'<path d="M3 7h18M9 7V4h6v3M5 7l1 14h12l1-14M10 10v7m4-7v7"/>',
 spark:'<path d="m12 2 2.3 7.7L22 12l-7.7 2.3L12 22l-2.3-7.7L2 12l7.7-2.3L12 2Z"/>',
 fire:'<path d="M13 2c-1 6 4 7 3 12 2-1 2-3 2-4 5 6 1 12-6 12-7 0-10-7-5-12 0 3 1 4 3 5-2-5 1-8 3-13Z"/>',
 health:'<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6V3Z"/>',
 clinic:'<path d="M5 22V5h14v17M3 22h18m-12-11h6m-3-3v6m-2 8v-5h4v5"/>',
 heart:'<path d="M12 20 4 12c-5-6 3-11 8-5 5-6 13-1 8 5l-8 8Z"/>',
 people:'<circle cx="8" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M2 20v-2a6 6 0 0 1 12 0v2m1-5a5 5 0 0 1 7 4v1"/>',
 shield:'<path d="m12 2 8 3v6c0 5-4 8-8 11-4-3-8-6-8-11V5l8-3Zm-3 10 2 2 4-5"/>',
 civic:'<path d="m2 8 10-6 10 6H2Zm2 13h16m-13-3V9m5 9V9m5 9V9"/>',
 justice:'<path d="M12 3v17m-5 1h10M4 8h16m-14 0-3 7h6L6 8Zm12 0-3 7h6l-3-7Z"/>',
 jail:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 3v18m6-18v18M4 12h16"/>',
 school:'<path d="M3 21h18M5 21V10l7-4 7 4v11M12 2v4m0-4h5v3h-5M8 14h2m4 0h2m-6 7v-4h4v4"/>',
 cap:'<path d="m2 9 10-5 10 5-10 5L2 9Zm4 3v5c3 3 9 3 12 0v-5m3-2v7"/>',
 book:'<path d="M12 6C9 3 5 4 2 4v15c4 0 7 0 10 2 3-2 6-2 10-2V4c-3 0-7-1-10 2Zm0 0v15"/>',
 lab:'<path d="M9 2h6m-5 0v8l-6 8c-1 2 0 4 2 4h12c2 0 3-2 2-4l-6-8V2m-6 13h8"/>',
 grave:'<path d="M6 21V8a6 6 0 0 1 12 0v13M3 21h18M10 9h4m-2-2v6"/>',
 farm:'<path d="M12 22v-7C5 15 3 11 3 6c7-1 10 3 9 9 0-7 4-11 9-11 0 7-3 11-9 11"/>',
 fish:'<path d="M3 12c5-6 10-6 15-2l4-4v12l-4-4c-5 4-10 4-15-2Zm6-1h1"/>',
 oil:'<path d="M6 21 12 2l6 19M5 21h14M8 15h8m-7-5h6M8 15l8-5m0 5-9 5"/>',
 cube:'<path d="m12 2 9 5v10l-9 5-9-5V7l9-5Zm-9 5 9 5 9-5m-9 5v10"/>',
 shovel:'<path d="m20 3-3 3m-1-3 4 4M18 5 9 14m2 2-5 5c-3 1-5-1-4-4l5-5 4 4Z"/>',
 bag:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3M3 13h18m-11 0v2h4v-2"/>',
 crosshair:'<circle cx="12" cy="12" r="7"/><path d="M12 2v6m0 8v6M2 12h6m8 0h6"/>',
 warning:'<path d="M12 3 22 21H2L12 3Zm0 6v5m0 3v1"/>',
 lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4m-4 4v3"/>',
 coin:'<circle cx="12" cy="12" r="9"/><path d="m8 7 4 6 4-6m-7 6h6m-6 3h6m-3-3v5"/>',
 bounds:'<path d="M8 3H3v5m13-5h5v5m0 8v5h-5m-8 0H3v-5m5-8h8v8H8z"/>',
 grid:'<path d="M3 3h7v7H3zm11 0h7v7h-7zm0 11h7v7h-7zM3 14h7v7H3z"/>',
 link:'<path d="M9 15 15 9m-7 8-2 2a4 4 0 0 1-5-5l4-4a4 4 0 0 1 5 0m4 4a4 4 0 0 0 5 0l4-4a4 4 0 0 0-5-5l-2 2"/>',
 waves:'<path d="M2 8q3-4 6 0t6 0t6 0m-18 5q3-4 6 0t6 0t6 0m-18 5q3-4 6 0t6 0t6 0"/>',
 play:'<path d="m9 4 11 8-11 8V4Z"/>'
};
const layerGlyph={
 none:'buildings',progress:'bounds',industry:'factory',earth:'earth',zones:'zone',districts:'grid',elevation:'mountain',resources:'leaf',
 serviceOps:'bus',traffic:'traffic',transit:'bus',routes:'train',parking:'parking',active:'bike',connections:'link',
 gridLife:'pump',water:'water',power:'power',sewage:'pipe',waste:'waste',soil:'earth',pollution:'factory',noise:'waves',
 works:'road',campuses:'cap',parks:'tree',wellbeing:'heart',social:'people',labor:'bag',care:'health',justice:'justice',
 schoolAccess:'school',incidents:'warning',services:'civic',fire:'fire',police:'shield',health:'health',education:'cap',
 clinic:'clinic',school:'school',park:'tree',library:'book',plaza:'zone',logistics:'cube'
};
const assets={
 railStation:'train',metroStation:'metro',tramStop:'tram',ferryTerminal:'ship',cargoPort:'ship',airport:'plane',cargoAirport:'plane',
 railDepot:'railYard',metroDepot:'depot',tramDepot:'tram',busDepot:'bus',shipyard:'depot',airHangar:'plane',cargoYard:'railYard',
 fire:'fire',clinic:'clinic',hospital:'health',community:'people',police:'shield',court:'justice',jail:'jail',hall:'civic',
 primary:'school',secondary:'book',vocational:'bag',university:'cap',small:'parking',large:'car',garage:'depot',underground:'metro',
 engineering:'factory',business:'bag',science:'lab',humanities:'book',dormitory:'house',lab:'lab',library:'book',studentCenter:'people',
 gate:'bounds',nature:'leaf',play:'play',sports:'bike',garden:'tree',picnic:'people',vendor:'shop',restroom:'water',park:'tree',
 farm:'farm',ranch:'farm',fishery:'fish',forestry:'tree',mine:'mountain',oil:'oil',extractor:'shovel',processor:'factory',storage:'cube',airportZone:'plane',
 cemetery:'grave',crematorium:'fire',research:'lab',family:'people',elder:'heart',
 solar:'sun',wind:'wind',backup:'power',battery:'battery',pump:'pump',reservoir:'water',filter:'pipe',treatment:'pipe',water:'water',power:'power',
 sidewalk:'walk',bike:'bike',bridge:'bridge',residential:'house',commercial:'shop',industrial:'factory',office:'office',
 rail:'train',metro:'metro',tram:'tram',ferry:'ship',air:'plane',cargoRail:'railYard',cargoShip:'ship',cargoAir:'plane',bus:'bus',
 services:'civic',health:'health',education:'cap',school:'school',waste:'waste',sewage:'pipe',plaza:'zone',logistics:'cube'
};
const config={
 profile:'road',shape:'route',roadBearing:'crosshair',frontageMode:'road',zone:'zone',density:'buildings',side:'road',activeType:'walk',activeAction:'bike',activeApproach:'bridge',
 parkingMode:'car',parkingType:'parking',gridAsset:'power',utilityType:'pipe',utilityShape:'route',stationType:'train',trackMode:'train',transitMode:'route',
 districtType:'zone',campusAsset:'cap',parkMode:'tree',parkAsset:'tree',parkPath:'walk',socialType:'people',industryKind:'factory',earthMode:'shovel',
 careType:'health',justiceType:'civic',schoolType:'school',service:'civic','build-catalog-type':'grid','build-catalog-state':'crosshair'
};
const variant={
 'build-catalog-type':{'全部类别':'grid','公共服务':'civic','学校与校园':'cap','消防与医疗':'health','司法与照护':'justice','水电设施':'power','交通与停车':'train','公园设施':'tree',all:'grid'},
 'build-catalog-state':{all:'grid',ready:'crosshair',cash:'coin',condition:'lock'},
 shape:{line:'road',curve:'route',switchback:'mountain'},
 frontageMode:{route:'road',waypoints:'route',region:'bounds',rezone:'zone'},
 density:{'1':'house','2':'office','3':'buildings'},
 side:{both:'road',left:'traffic',right:'traffic'},
 activeAction:{build:'bridge',walk:'walk',stepFree:'bridge',bike:'bike',bikeCommute:'route'},
 activeApproach:{stairs:'bridge',ramp:'mountain',stepFree:'walk'},
 parkingMode:{build:'parking',price:'coin',reserve:'lock'},
 parkMode:{asset:'tree',path:'walk'}
};
const category={
 '总览与规划':['规划','map'], '出行与对外连接':['交通','train'], '水电与环境':['环境','water'], '市政与生活':['市政','civic'], '其他服务':['其他','grid']
};
function iconName(field,key){
 const candidate=field==='layer'?layerGlyph[key]:field==='category'?key:variant[field]?.[key]||assets[key]||(field==='tool'&&Object.hasOwn(art,key)?key:config[field]);
 return Object.hasOwn(art,candidate)?candidate:'grid';
}
function icon(field,key){
 const name=iconName(field,key);
 return '<svg class="city-palette-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" data-glyph="'+name+'">'+art[name]+'</svg>';
}
function optionData(select){
 return Array.from(select.options).map(o=>({value:o.value,title:o.textContent.trim(),disabled:o.disabled||!!o.closest('optgroup')?.disabled,group:o.closest('optgroup')?.label||''}));
}
function preserveNative(select){
 select.classList.add('city-palette-native');
 select.tabIndex=-1;select.setAttribute('aria-hidden','true');
}
function button(field,item,role='radio'){
 const b=document.createElement('button'),label=document.createElement('span');
 b.type='button';b.className='city-palette-choice';b.dataset.paletteValue=item.value;
 if(role)b.setAttribute('role',role);
 b.innerHTML=icon(field,item.value);label.textContent=item.title;b.append(label);b.disabled=!!item.disabled;return b;
}
function entries(group){return Array.from(group.querySelectorAll('[role=radio]:not(:disabled)'));}
function arrows(group,onMove){
 group.addEventListener('keydown',e=>{
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
  const a=entries(group),i=a.indexOf(e.target);if(i<0||!a.length)return;
  e.preventDefault();e.stopPropagation();
  const step=e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:1,n=e.key==='Home'?0:e.key==='End'?a.length-1:(i+step+a.length)%a.length;
  onMove(a[n]);
 });
}
function sync(group,value){
 const buttons=Array.from(group.querySelectorAll('[role=radio]')),active=buttons.find(b=>b.dataset.paletteValue===value),stop=active&&!active.disabled?active:buttons.find(b=>!b.disabled);
 for(const b of buttons){b.setAttribute('aria-checked',String(b===active));b.tabIndex=b===stop?0:-1;}
}
function focusChoice(group,value){Array.from(group?.querySelectorAll('.city-palette-choice:not(:disabled)')||[]).find(b=>b.dataset.paletteValue===value)?.focus({preventScroll:true});}
function pick(select,value){
 if(select.disabled||select.value===value)return;
 select.value=value;select.dispatchEvent(new Event('change',{bubbles:true}));
}
function makeField(select){
 if(!select||!Object.hasOwn(config,select.id)||!select.options.length||select.classList.contains('city-palette-native'))return;
 const label=select.closest('label'),group=document.createElement('div'),heading=document.createElement('span');
 group.className='city-palette city-field-palette';group.dataset.cityPalette=select.id;group.setAttribute('role','radiogroup');
 const caption=Array.from(label?.childNodes||[]).filter(n=>n!==select).map(n=>n.textContent).join('').trim()||select.id;
 group.setAttribute('aria-label',caption);heading.className='city-field-heading';heading.textContent=caption;heading.setAttribute('aria-hidden','true');
 const choose=b=>{
  const field=select.id,value=b.dataset.paletteValue;
  pick(select,value);
  // Some legacy changes reconstruct #options immediately; return focus to the new real button.
  const live=document.querySelector('[data-city-palette="'+field+'"]');
  if(live)focusChoice(live,value);
 };
 for(const o of optionData(select)){
  const b=button(select.id,o);b.onclick=()=>choose(b);group.append(b);
 }
 arrows(group,choose);select.addEventListener('change',()=>sync(group,select.value));
 preserveNative(select);if(label){label.classList.add('city-palette-native');label.setAttribute('aria-hidden','true');}(label||select).after(heading,group);sync(group,select.value);
}
function decorateTools(container){
 for(const b of container.querySelectorAll('[data-tool]')){
  if(b.querySelector('svg'))continue;
  const k=b.dataset.tool,f=({roadSection:'road',upgrade:'road',junction:'traffic',signal:'traffic',driveReview:'car',station:'railStation',taxiDepot:'car',track:'rail',line:'rail',frontage:'zone',landTitle:'bounds',parkLife:'park',schoolBuild:'school',campusLife:'university',justiceBuild:'court',careBuild:'clinic',social:'family',utility:'pipe',gridLife:'power',inspect:'crosshair',survey:'mountain',crossing:'bridge',erase:'waste'})[k]||k;
  const label=document.createElement('span');label.textContent=b.textContent;
  b.innerHTML=icon('tool',f==='earth'?'shovel':f);b.append(label);
 }
}
function mountLayers(select, host, shortcuts){
 const fields=optionData(select),groups=[...new Set(fields.map(o=>o.group))],cat=document.createElement('div'),tiles=document.createElement('div');
 const current=document.createElement('p');current.className='city-palette-current';
 host.append(current,cat,tiles);cat.className='city-layer-categories city-palette';tiles.className='city-palette';
 cat.setAttribute('role','group');cat.setAttribute('aria-label','图层分类');
 tiles.setAttribute('role','radiogroup');
 const control=new Map();
 let browse=fields.find(i=>i.value===select.value)?.group??groups[0],last;
 function show(){
  for(const [k,b] of control)b.setAttribute('aria-pressed',String(k===browse));
  tiles.setAttribute('aria-label',browse||'地图图层');
  tiles.replaceChildren(...fields.filter(f=>f.group===browse).map(f=>{
   const b=button('layer',f);b.title=f.title;
   b.onclick=()=>{pick(select,f.value);focusChoice(tiles,f.value);};
   return b;
  }));
  sync(tiles,select.value);
 }
 for(const k of groups){
  const [label,key]=category[k]||[k||'其他','grid'];
  const b=button('category',{value:k,title:label},null);b.innerHTML=icon('category',key);const t=document.createElement('span');t.textContent=label;b.append(t);
  b.title=k;b.setAttribute('aria-label',k||'其他图层');
  b.onclick=()=>{browse=k;show();};control.set(k,b);cat.append(b);
 }
 arrows(tiles,b=>b.click());preserveNative(select);
 for(const b of shortcuts.querySelectorAll('[data-quick-layer]')){
  const t=document.createElement('span');t.textContent=b.textContent;b.innerHTML=icon('layer',b.dataset.quickLayer);b.append(t);
 }
 function paint(k){
  const f=fields.find(o=>o.value===k);if(!f)return;
  current.textContent='当前 · '+f.title;
  if(k!==last){last=k;browse=f.group;show();}else sync(tiles,k);
 }
 show();return {paint};
}
return {iconName,icon,makeField,decorateTools,mountLayers};
});
