'use strict';
(()=>{
const $=id=>document.getElementById(id), pref='city.blueprint.settings.1';
function get(key){try{return JSON.parse(localStorage.getItem(key))||null}catch{return null}}
function show(){const allowed=['play','saves','settings','updates'], k=location.hash.slice(1), page=allowed.includes(k)?k:'play';document.querySelectorAll('[data-page]').forEach(el=>el.hidden=el.dataset.page!==page);document.querySelectorAll('#nav a').forEach(el=>{if(el.hash==='#'+page)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');});if(page==='saves')renderSaveSlots();}
const M=CityMaps,V=CitySaveSlots,storage={getItem:k=>localStorage.getItem(k)};let id='river';try{id=localStorage.getItem('city.blueprint.map.1')||'river'}catch{};if(!M.valid(id))id='river';let sandbox=get('city.blueprint.settings.1')?.mode==='sandbox';try{sandbox=localStorage.getItem('city.blueprint.mode.1')==='sandbox'}catch{}
let difficulty='standard';try{if(localStorage.getItem('city.blueprint.difficulty.1')==='challenge')difficulty='challenge';}catch{}$('start-difficulty').value=difficulty;
$('start-difficulty').onchange=()=>{difficulty=$('start-difficulty').value;try{localStorage.setItem('city.blueprint.difficulty.1',difficulty)}catch{}update();};
function update(){const m=M.defs[id],mode=sandbox?'sandbox':'career',info=V.read(storage,M,id,mode);$('mode-career').setAttribute('aria-pressed',String(!sandbox));$('mode-sandbox').setAttribute('aria-pressed',String(sandbox));$('map-title').textContent=m.name;$('map-tag').textContent='自由建设 · '+m.tag;$('map-desc').textContent=m.description;
 const saved=info.status==='present',recovery=info.status==='unreadable';
 $('play-button').href=cityURL(id,mode,info)+(recovery?'&menu=saves':'');$('difficulty-wrap').hidden=sandbox||info.status!=='empty';$('play-button').textContent=saved?'继续建城':recovery?'恢复存档':'开始建城';
 $('map-cards').replaceChildren(...Object.values(M.defs).map((z,i)=>{const art=document.createElement('article'),btn=document.createElement('button');btn.textContent=z.name;btn.setAttribute('aria-pressed',String(z.id===id));btn.onclick=()=>{id=z.id;try{localStorage.setItem('city.blueprint.map.1',id)}catch{}update();};const para=document.createElement('p');const st=V.read(storage,M,z.id,sandbox?'sandbox':'career').status;para.textContent=z.tag+' · '+({present:'有存档',empty:'新城',unreadable:'需修复',unavailable:'存储不可用'}[st]);art.append(btn,para);return art;}));
}
function savePrefs(){try{localStorage.setItem(pref,JSON.stringify({motion:$('motion').checked,overlay:$('overlay').value}));$('settings-status').textContent='设置已保存，下次进入游戏时生效。';}catch{$('settings-status').textContent='浏览器未开放本地存储。';}}
const settings=get(pref)||{};$('motion').checked=(typeof settings.motion==='boolean'?settings.motion:!matchMedia('(prefers-reduced-motion: reduce)').matches);
if([...$('overlay').options].some(o=>o.value===settings.overlay))$('overlay').value=settings.overlay;
$('motion').onchange=savePrefs;$('overlay').onchange=savePrefs;
const number=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:0});
function cityURL(map,mode,info){return 'freebuild/index.html?map='+map+'&mode='+mode+(info.status==='empty'&&mode==='career'?'&difficulty='+difficulty:'');}
function renderSaveSlots(){
 const wrap=$('save-slots'),focused=document.activeElement?.dataset?.action;let count=0,unreadable=0,unavailable=0;
 const cards=Object.values(M.defs).map(m=>{
  const section=document.createElement('article'),heading=document.createElement('h3'),grid=document.createElement('div');
  section.className='save-map';heading.textContent=m.name;grid.className='save-grid';
  for(const mode of V.modes){
   const info=V.read(storage,M,m.id,mode),slot=V.slotName(M,m.id,mode),item=document.createElement('div'),title=document.createElement('strong'),details=document.createElement('p'),actions=document.createElement('div');
   item.className='save-card';item.dataset.status=info.status;item.dataset.slot=m.id+'-'+mode;title.textContent=V.modeLabel(mode);actions.className='save-actions';
   if(info.status==='present'){count++;details.textContent='第 '+info.month+' 月 · '+info.roads+' 段道路 · 市库 ¥'+number.format(info.cash);}
   else if(info.status==='unreadable'){unreadable++;details.textContent='存档可能损坏或不匹配，原数据仍然保留。';}
   else if(info.status==='unavailable'){unavailable++;details.textContent='无法访问本机存储。';}
   else details.textContent='暂无进度，可新建或导入 JSON。';
   function link(text,url,key){
    const a=document.createElement('a');a.textContent=text;a.href=url;a.className='button';a.dataset.action=item.dataset.slot+'-'+key;a.setAttribute('aria-label',slot+' · '+text);actions.append(a);
   }
   if(info.status==='present')link('继续',cityURL(m.id,mode,info),'resume');
   link('管理',cityURL(m.id,mode,info)+'&menu=saves','manage');
   if(info.status==='present'||info.status==='unreadable'){
    const dl=document.createElement('button');dl.type='button';dl.textContent=info.status==='present'?'导出':'导出原始数据';dl.dataset.action=item.dataset.slot+'-export';dl.setAttribute('aria-label',slot+' · '+dl.textContent);
    dl.onclick=()=>{
     try{
      const actual=localStorage.getItem(info.key),latest=V.read(storage,M,m.id,mode);
      if(actual===null||latest.status!==info.status){renderSaveSlots();return;}
      V.download(actual,latest.status==='present'?V.downloadName(m.id,mode,latest.month):'city-blueprint-'+m.id+'-'+mode+'-recovery.txt',latest.status==='present'?'application/json':'application/octet-stream');
     }catch{$('save-summary').textContent='浏览器无法读取此格的本机进度。';}
    };
    actions.append(dl);
   }
   item.append(title,details,actions);grid.append(item);
  }
  section.append(heading,grid);return section;
 });
 $('save-summary').textContent=count+' / '+(Object.keys(M.defs).length*2)+' 格有进度'+(unreadable?' · '+unreadable+' 格需修复':'')+(unavailable?' · 浏览器未开放本机存储':'')+'。';
 wrap.replaceChildren(...cards);if(focused)for(const control of wrap.querySelectorAll('[data-action]'))if(control.dataset.action===focused){control.focus({preventScroll:true});break;}
}
window.addEventListener('storage',e=>{if((e.key===null||e.key.startsWith('city.blueprint.freebuild.1'))&&location.hash==='#saves')renderSaveSlots();});
for(const k of ['career','sandbox'])$('mode-'+k).onclick=()=>{sandbox=k==='sandbox';try{localStorage.setItem('city.blueprint.mode.1',k)}catch{}update();};window.addEventListener('hashchange',show);window.addEventListener('pageshow',()=>{update();if(location.hash==='#saves')renderSaveSlots();});show();update();
})();
