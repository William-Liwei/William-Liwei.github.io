'use strict';
(()=>{
const $=id=>document.getElementById(id), prefs=CityPreferences;
function readPrefs(){try{return prefs.read(localStorage)}catch{return {};}}
function show(){const allowed=['play','saves','settings','updates'], k=location.hash.slice(1), page=allowed.includes(k)?k:'play';document.querySelectorAll('[data-page]').forEach(el=>el.hidden=el.dataset.page!==page);document.querySelectorAll('#nav a').forEach(el=>{if(el.hash==='#'+page)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');});if(page==='saves'){renderSaveSlots();refreshBackup();}if(page==='settings')showPrefs(readPrefs());}
const M=CityMaps,V=CitySaveSlots,storage={getItem:k=>localStorage.getItem(k)};let id='river';try{id=localStorage.getItem('city.blueprint.map.1')||'river'}catch{};if(!M.valid(id))id='river';let sandbox=readPrefs().mode==='sandbox';try{sandbox=localStorage.getItem('city.blueprint.mode.1')==='sandbox'}catch{}
let difficulty='standard';try{if(localStorage.getItem('city.blueprint.difficulty.1')==='challenge')difficulty='challenge';}catch{}$('start-difficulty').value=difficulty;
$('start-difficulty').onchange=()=>{difficulty=$('start-difficulty').value;try{localStorage.setItem('city.blueprint.difficulty.1',difficulty)}catch{}update();};
function update(){const m=M.defs[id],mode=sandbox?'sandbox':'career',info=V.read(storage,M,id,mode);$('mode-career').setAttribute('aria-pressed',String(!sandbox));$('mode-sandbox').setAttribute('aria-pressed',String(sandbox));$('map-title').textContent=m.name;$('map-tag').textContent='自由建设 · '+m.tag;$('map-desc').textContent=m.description;
 const saved=info.status==='present',recovery=info.status==='unreadable';
 $('play-button').href=cityURL(id,mode,info)+(recovery?'&menu=saves':'');$('difficulty-wrap').hidden=sandbox||info.status!=='empty';$('play-button').textContent=saved?'继续建城':recovery?'恢复存档':'开始建城';
 $('map-cards').replaceChildren(...Object.values(M.defs).map((z,i)=>{const art=document.createElement('article'),btn=document.createElement('button');btn.textContent=z.name;btn.setAttribute('aria-pressed',String(z.id===id));btn.onclick=()=>{id=z.id;try{localStorage.setItem('city.blueprint.map.1',id)}catch{}update();};const para=document.createElement('p');const st=V.read(storage,M,z.id,sandbox?'sandbox':'career').status;para.textContent=z.tag+' · '+({present:'有存档',empty:'新城',unreadable:'需修复',unavailable:'存储不可用'}[st]);art.append(btn,para);return art;}));
}
function showPrefs(record){
 $('motion').checked=typeof record.motion==='boolean'?record.motion:!matchMedia('(prefers-reduced-motion: reduce)').matches;
 const menu=$('overlay'),help=$('overlay-preserved'),saved=prefs.overlayInfo(record);
 menu.querySelector('[data-preserved]')?.remove();help.hidden=true;help.textContent='';
 if(!saved){menu.value='none';return;}
 if([...menu.options].some(o=>o.value===saved.value)){menu.value=saved.value;return;}
 const title=saved.title||('图层代号 '+saved.value.slice(0,60));
 const option=new Option('当前保存：'+title,saved.value,true,true);
 option.disabled=true;option.dataset.preserved='true';menu.append(option);menu.value=saved.value;
 help.textContent='「'+title+'」不在大厅的快捷列表中。它会保留；可在游戏设置查看，或在此明确选择另一图层替换。';
 help.hidden=false;
}
function savePrefs(changes){
 try{showPrefs(prefs.update(localStorage,changes));$('settings-status').textContent='设置已保存，下次进入游戏时生效。';}
 catch{$('settings-status').textContent='本机设置无法保存；原设置未被覆盖。';}
}
$('motion').onchange=()=>savePrefs({motion:$('motion').checked});
$('overlay').onchange=()=>{
 const item=$('overlay').selectedOptions[0];
 if(item&&!item.disabled)savePrefs({overlay:item.value,overlayLabel:{id:item.value,title:item.textContent}});
};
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
      const bytes=V.download(actual,latest.status==='present'?V.downloadName(m.id,mode,latest.month):'city-blueprint-'+m.id+'-'+mode+'-recovery.txt',latest.status==='present'?'application/json':'application/octet-stream');
      $('save-summary').textContent=latest.status==='present'?V.downloadNote(bytes):'已请求下载此格原始数据（'+V.byteLabel(bytes)+'）；它不能按普通 JSON 导入。';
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
const L=CitySaveLibrary;
let backupRows=null,backupRequest=0;
const saveDescription=info=>info.status==='present'?'第 '+info.month+' 月 · '+info.roads+' 段道路 · 市库 ¥'+number.format(info.cash):
 ({empty:'空存档',unavailable:'读取不可用',unreadable:'原文无法识别为此格存档'})[info.status];
function refreshBackup(focus=false){
 const view=$('backup-review'),wrap=$('backup-rows');
 view.hidden=!backupRows;
 if(!backupRows){wrap.replaceChildren();return;}
 const data=L.compare(backupRows,storage,M,V), prior=wrap.contains(document.activeElement)?document.activeElement.closest('[data-slot]')?.dataset.slot:null;
 wrap.replaceChildren(...data.map(entry=>{
  const article=document.createElement('article'),h=document.createElement('h5'),desc=document.createElement('p'),btn=document.createElement('button');
  article.className='backup-row';article.dataset.slot=entry.id+'-'+entry.mode;
  h.textContent=V.slotName(M,entry.id,entry.mode);
  desc.textContent='备份：'+saveDescription(entry.incoming)+'；本机：'+saveDescription(entry.current)+'。'+
   ({same:'两份原文相同。',different:'与本机原文不同，不会覆盖。',empty:'本机该格为空。',unknown:'无法核对本机这格。'})[entry.relation];
  const bytes=V.byteSize(entry.raw), valid=entry.incoming.status==='present', oversize=valid&&!V.canPreview(bytes);
  btn.type='button';btn.textContent=valid?(oversize?'提取超限原文':'提取单格 JSON'):'提取原始数据';
  const slot=V.slotName(M,entry.id,entry.mode);
  btn.setAttribute('aria-label',slot+' '+btn.textContent);
  if(oversize)desc.textContent+=' '+V.fileLimitNote(bytes)+' 仍可提取原文备份。';
  btn.onclick=()=>{
   const downloaded=V.download(entry.raw,valid?V.downloadName(entry.id,entry.mode,entry.incoming.month):
    'city-blueprint-'+entry.id+'-'+entry.mode+'-recovery.txt',valid?'application/json':'application/octet-stream');
   $('backup-status').textContent=valid?V.downloadNote(downloaded):'已请求提取原始数据（'+V.byteLabel(downloaded)+'）；它不能按普通 JSON 导入。';
  };
  article.append(h,desc,btn);return article;
 }));
 if(focus)$('backup-review-title').focus();
 else if(prior)wrap.querySelector('[data-slot="'+prior+'"] button')?.focus({preventScroll:true});
}
$('backup-all').onclick=()=>{
 let result;
 try{result=L.snapshot(storage,M);}
 catch(e){$('backup-status').textContent=e.message;return;}
 const {backup,inaccessible}=result;
 if(!backup.records.length){$('backup-status').textContent=inaccessible?'本机存储不可读取；没有生成空备份。':'没有进度需要备份。';return;}
 V.download(JSON.stringify(backup),'city-blueprint-all-slots.json');
 $('backup-status').textContent='已导出 '+backup.records.length+' 格'+(inaccessible?'（另有 '+inaccessible+' 格读取失败）':'')+'。';
};
$('backup-file').onchange=async e=>{
 const file=e.target.files?.[0];e.target.value='';if(!file)return;
 const request=++backupRequest;backupRows=null;refreshBackup();
 try{
  if(file.size>L.maxFile)throw Error('整库文件 '+V.byteLabel(file.size)+'，超过整库核对上限 '+V.byteLabel(L.maxFile)+'；未变更任何存档。');
  const rows=L.parse(await file.text(),M);
  if(request!==backupRequest)return;
  backupRows=rows;$('backup-status').textContent='已核对 '+rows.length+' 格，未写入本机存档。';refreshBackup(true);
 }catch(err){if(request===backupRequest)$('backup-status').textContent=err.message||'无法读取备份文件。';}
};
$('backup-clear').onclick=()=>{backupRequest++;backupRows=null;refreshBackup();$('backup-status').textContent='已结束核对；本机存档没有改变。';$('backup-file').focus();};
window.addEventListener('storage',e=>{
 if((e.key===null||e.key===prefs.key)&&location.hash==='#settings')showPrefs(readPrefs());
 if((e.key===null||e.key.startsWith('city.blueprint.freebuild.1'))&&location.hash==='#saves'){renderSaveSlots();refreshBackup();}
});
for(const k of ['career','sandbox'])$('mode-'+k).onclick=()=>{sandbox=k==='sandbox';try{localStorage.setItem('city.blueprint.mode.1',k)}catch{}update();};window.addEventListener('hashchange',show);window.addEventListener('pageshow',()=>{update();if(location.hash==='#saves')renderSaveSlots();if(location.hash==='#settings')showPrefs(readPrefs());});show();update();
})();
