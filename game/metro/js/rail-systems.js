'use strict';
// One data table for optional urban rail systems. These are game balance values,
// not real engineering specifications, procurement prices or railway timetables.
(function (CM) {
  const R = CM.RailSystems = {}, h = CM.U.h;
  const data = [
    { id: 'metro', name: '地铁', speed: 80, speeds: [40, 60, 80, 100, 120], from: 1900, cap: 310, cars: 8, track: 1, station: 1, ops: 1, accel: .9, dwell: 30, radius: 250, desc: '高密度城市骨干，兼容现有地铁列车。' },
    { id: 'light', name: '轻轨', speed: 60, speeds: [40, 60, 80], from: 1900, cap: 180, cars: 4, track: .65, station: .7, ops: .78, accel: 1, dwell: 25, radius: 100, desc: '较低建设费与中等运量，适合外围支线和接驳。' },
    { id: 'tram', name: '有轨电车', speed: 40, speeds: [30, 40, 60], from: 1900, cap: 100, cars: 3, track: .32, station: .42, ops: .6, accel: .75, dwell: 20, radius: 35, desc: '低成本、小编组与灵活弯道，适合短距离接驳。' },
    { id: 'commuter', name: '通勤铁路', speed: 120, speeds: [80, 100, 120, 160], from: 1900, cap: 280, cars: 8, track: 1.05, station: 1.1, ops: 1.05, accel: .65, dwell: 40, radius: 600, desc: '长站距、大编组，可使用双层通勤列车。' },
    { id: 'regional', name: '市域快线', speed: 160, speeds: [100, 120, 160, 200], from: 1990, cap: 260, cars: 8, track: 1.35, station: 1.2, ops: 1.15, accel: .75, dwell: 35, radius: 1000, desc: '连接新城与邻近城市，速度与运量兼顾。' },
    { id: 'highspeed', name: '高速特色线', speed: 250, speeds: [160, 200, 250, 300], from: 1964, cap: 110, cars: 8, track: 2.4, station: 1.55, ops: 1.5, accel: .55, dwell: 55, radius: 1800, desc: '可选的新干线风格线路；长站距更能发挥速度。' },
    { id: 'maglev', name: '磁悬浮', speed: 300, speeds: [160, 250, 300, 430], from: 2002, cap: 120, cars: 6, track: 3.1, station: 1.7, ops: 1.65, accel: 1.05, dwell: 35, radius: 2000, desc: '专用导轨与专属车辆，适合机场和远距直达。' },
  ];
  R.SYSTEMS = Object.freeze(data.map(function (s) { return Object.freeze(Object.assign({}, s, { speeds: Object.freeze(s.speeds) })); }));
  const byId = new Map(R.SYSTEMS.map(function (s) { return [s.id, s]; }));
  R.valid = function (id) { return byId.has(id); };
  R.id = function (line) { return line && byId.has(line.railSystem) ? line.railSystem : 'metro'; };
  R.get = function (line) { return byId.get(typeof line === 'string' ? line : R.id(line)) || byId.get('metro'); };
  R.speed = function (line) { return line && line.speed || R.get(line).speed; };
  R.grades = function (line) {
    const s = R.get(line); if (s.id === 'metro') return CM.CFG.metro.speedGrades;
    return s.speeds.map(function (v) { const k = v / s.speed; return { kmh: v, minR: Math.round(s.radius * k * k), warnR: Math.round(s.radius * k * k * 1.5), ops: s.ops * (1 + (k - 1) * .35), track: Math.max(0, (k - 1) * .6) }; });
  };
  R.grade = function (line) { const v = R.speed(line), a = R.grades(line); return a.find(function (x) { return x.kmh === v; }) || a.find(function (x) { return x.kmh === R.get(line).speed; }) || a[0]; };
  // Shared by line conversion and new-line controls. A valid profile speed can
  // still require a model that has not entered service in the current year.
  R.pickSpeed = function (mapId, year, system, preferred) {
    const profile = R.get(system);
    if (year < profile.from) return null;
    const available = R.grades({ railSystem: profile.id }).map(function (x) { return x.kmh; }).filter(function (v) { return !CM.Fleet || CM.Fleet.speedOpen(mapId, year, v, profile.id).ok; });
    if (available.indexOf(preferred) >= 0) return preferred;
    if (available.indexOf(profile.speed) >= 0) return profile.speed;
    const lower = available.filter(function (v) { return v <= profile.speed; });
    return lower.length ? lower[lower.length - 1] : available.length ? available[0] : null;
  };
  R.modelFits = function (model, system) { return (model.systems || ['metro']).indexOf(typeof system === 'string' ? system : R.id(system)) >= 0; };
  R.profile = function (line) {
    const official = CM.Metro.sysOf(line);
    if (!official) return R.get(line);
    const perType = v => typeof v === 'object' && v !== null ? null : (v ?? 1);
    return { id: official.id, name: official.name || (official.id === 'metro' ? '地铁' : official.id),
      desc: official.tip || '采用本地图的轨道制式与车型。', cars: CM.Metro.maxLineCars(line),
      cap: official.carCap || CM.CFG.metro.carCap, track: perType(official.track), station: perType(official.station), ops: official.stationOps ?? 1 };
  };
  R.summary = function (line, compact) {
    const s = R.profile(line), grade = CM.Metro.speedGrade(line);
    const value = (label, text) => h('div', null, h('small', null, label), h('b', null, text));
    return h('section', { class: 'rail-profile' + (compact ? ' compact' : ''), 'data-system': s.id },
      h('div', { class: 'rail-heading' }, h('b', null, s.name), h('span', null, s.desc)),
      h('div', { class: 'rail-values' }, value('设计限速', grade.kmh + ' km/h'), value('最小曲线', CM.Metro.minRadius(line) + ' m'),
        value('制式编组上限', s.cars + ' 节'), value('参考每节定员', s.cap + ' 人')),
      compact ? null : h('p', { class: 'note' }, (s.track == null ? '轨道造价按建设方式' : '轨道造价 ×' + s.track.toFixed(2)) + ' · ' + (s.station == null ? '车站造价按建设方式' : '车站造价 ×' + s.station.toFixed(2)) +
        ' · 基础运营系数 ×' + s.ops.toFixed(2) + '。实际编组还受沿线站台与车型限制。'));
  };
  function comparison(current, choices) {
    const M = CM.Metro;
    const table = h('table', { class: 'tbl rail-compare' }, h('tr', null,
      ...['制式', '当前选用速度', '每节定员', '编组上限', '默认转弯半径', '轨道造价'].map(k => h('th', null, k))));
    for (const choice of choices) {
      const line = choice.sys ? {sys:choice.sys, speed:choice.speed} : {railSystem:choice.id, speed:choice.speed};
      const s = R.profile(line);
      table.appendChild(h('tr', { class: choice.value === current ? 'current' : '' },
        h('th', {scope:'row'}, s.name), h('td', null, choice.available ? choice.speed + ' km/h' : '未开放'), h('td', null, s.cap + ' 人'),
        h('td', null, s.cars + ' 节'), h('td', null, choice.available ? M.minRadius(line) + ' m' : '—'), h('td', null, s.track == null ? '按建设方式' : '×' + s.track.toFixed(2))));
    }
    return h('details', { class: 'rail-compare-wrap' }, h('summary', null, '比较各轨道制式'), h('div', { class: 'tbl-wrap' }, table));
  }
  R.choices = function (mapId, y, preferred) {
    const M = CM.Metro, official = M.sysList();
    const equivalent = { lrt:'light', rapid:'regional' };
    const choices = official.map(s => {
      const speeds = M.lineSpeedGrades({sys: s.id}).map(v => v.kmh).filter(v => !CM.Fleet || CM.Fleet.speedOpen(mapId, y, v, s.id).ok);
      const target = preferred, speed = speeds.includes(target) ? target : speeds.includes(80) ? 80 : speeds[0];
      return {value:'map:' + s.id, name:s.name || (s.id === 'metro' ? '地铁' : s.id), available:M.sysOpen(s.id,y) && speed != null, speed, sys:s.id};
    }).concat(R.SYSTEMS.filter(s => !official.some(x => x.id === s.id || equivalent[x.id] === s.id)).map(s => ({value:s.id,name:s.name,speed:R.pickSpeed(mapId,y,s.id,preferred),id:s.id})));
    choices.forEach(x => { if (x.available == null) x.available = x.speed != null; });
    return choices;
  };
  R.choiceOf = line => CM.Metro.sysId(line) ? 'map:' + CM.Metro.sysId(line) : R.id(line);
  R.control = function (ui, lid) {
    const g = ui.g(), net = g.draft ? g.draft.net : g.net, line = net.lines[lid], mapId = CM.Fleet ? CM.Fleet.cityId(g) : g.mapId;
    const M = CM.Metro, base = CM.CFG.systems?.def, choices = R.choices(mapId, g.clock.y, M.lineKmh(line));
    const selected = R.choiceOf(line);
    const select = h('select', { class: 'mc-q', 'aria-label': '轨道制式', onchange: function () {
      const target = choices.find(x => x.value === select.value);
      if (!target?.available) return;
      const result = g.edit(function (n) {
        const L = n.lines[lid]; if (!L) return { error: '线路不存在' };
        delete L.sys;
        delete L.railSystem;
        if (target.sys && target.sys !== base) L.sys = target.sys;
        if (!target.sys && target.id !== 'metro') L.railSystem = target.id;
        const defaultSpeed = target.sys ? 80 : R.get(target.id).speed;
        if (target.speed === defaultSpeed) delete L.speed; else L.speed = target.speed;
      });
      if (result.error) ui.toast(result.error, 'bad');
      else { ui.markUnsaved(); ui.scheduleAutosave(); ui.toast('制式调整已加入草案；确认时收取改造费，不兼容列车将退回车辆段', 'info'); ui.rerenderPage(); }
    } }, choices.map(s => h('option', { value: s.value, selected: s.value === selected ? true : null, disabled: s.available ? null : true }, s.name + (s.available ? '' : ' · 尚未开放或缺少车型'))));
    return h('div', { class: 'fo-speed' }, h('div', { class: 'fo-speed-h' }, h('b', { class: 'grow' }, '轨道制式'), select),
      comparison(selected, choices),
      h('div', { class: 'tiny muted' }, '参数为游戏估算。制式与提速改造均须确认草案；不兼容列车退回车辆段，不会被出售。'));
  };
})(window.CM);
