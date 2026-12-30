'use strict';
// 城市里程碑：只记录城市发展与地铁建设中最关键的节点（首条线路、首座换乘站、首次跨江、里程与客流跨越整数关口、
// 人口跨越关口、本地图的重大历史事件与地标落成）。记录随存档保存；旧存档按历史记录补记可推断的节点。
(function (CM) {
  const U = CM.U, CFG = CM.CFG, M = CM.Metro, D = CM.DATA;

  const CAT = {
    metro: { name: '地铁建设', color: '#1e6fd9' },
    ride: { name: '客流', color: '#0f9488' },
    city: { name: '城市发展', color: '#d97706' },
    history: { name: '历史事件', color: '#7c4dcc' },
  };
  const POP = [1e5, 2e5, 3e5, 5e5, 7e5, 1e6, 1.5e6, 2e6, 2.5e6, 3e6, 4e6, 5e6, 6e6, 7e6, 8e6, 9e6, 1e7, 1.2e7, 1.5e7, 2e7];
  const RIDE = [1e5, 3e5, 5e5, 1e6, 2e6, 3e6, 5e6, 8e6, 1e7];
  const KM = [10, 50, 100, 200, 300, 500, 800];
  const LINES = [5, 10, 15, 20];
  const SHARE = [0.1, 0.2, 0.3, 0.4, 0.5];
  const fmtN = function (v) { return v >= 1e8 ? U.fmtNum(v / 1e8, 1) + ' 亿' : (v >= 1e4 ? (v / 1e4 >= 100 ? Math.round(v / 1e4) : U.fmtNum(v / 1e4, v % 1e4 ? 1 : 0)) + ' 万' : String(Math.round(v))); };

  function state(g) { if (!g.milestones) g.milestones = { list: [], done: {} }; return g.milestones; }
  function assessment(g) {
    const P = CM.PlayerMetrics, scoped = !!(P && P.enabled(g));
    const d = scoped ? P.home(g) || {} : g.model.daily || {};
    return { scoped, d, tot: scoped ? d : g.city.totals(), ready: !scoped || !!(d.ready && d.hasPopulation), key: scoped ? d.scopeKey : null };
  }
  const sameScope = (r, a) => !a.scoped || r.metricScope === 'player' && !!a.key && r.scopeKey === a.key;
  function populationBase(g, a) {
    const st = state(g);
    if (!a.scoped) return st.pop0 || (st.pop0 = g.history.length ? g.history[0].pop : a.tot.pop);
    // Unlocking a district adds existing population, not organic city growth.
    // Keep earned records, but start growth comparisons at this scope's baseline.
    if (!st.playerPopScope || st.playerPopScope.key !== a.key) {
      const initial = !st.playerPopScope && (g.history || []).find(r => sameScope(r, a) && Number.isFinite(r.pop));
      st.playerPopScope = { key: a.key, pop: initial ? initial.pop : a.tot.pop };
    }
    return st.playerPopScope.pop;
  }
  function add(g, id, o, when) {
    if (typeof id !== 'string' || !id || id.length > 160 || ['__proto__', 'constructor', 'prototype'].includes(id) || !o || !Object.prototype.hasOwnProperty.call(CAT, o.cat) || typeof o.title !== 'string') return null;
    const st = state(g); if (st.done[id]) return null;
    st.done[id] = 1;
    const w = when || g.clock;
    const r = Object.assign({}, o, { id: id, y: w.y, m: w.m, d: w.d || 1 });
    st.list.push(r);
    st.list.sort(function (a, b) { return (a.y - b.y) || (a.m - b.m) || ((a.d || 1) - (b.d || 1)); });
    if (!when && g.emit) g.emit('milestone', r);
    return r;
  }

  // 同一系列一次跨过多个关口（如一次建成多条线路）：都记入城市纪事，只为最高的关口弹出庆祝
  function series(g, arr, ok, id, make) {
    const st = state(g), hit = arr.filter(function (k) { return ok(k) && !st.done[id + k]; });
    hit.forEach(function (k, i) { add(g, id + k, make(k), i < hit.length - 1 ? g.clock : undefined); });
  }
  // ---------- 网络状态 ----------
  const owned = function (asset) { return !!asset && (!asset.ownerId || asset.ownerId === 'player'); };
  // 首次跨越的水体（v3.1）：各区段实际跨过的有名水体中最长的一处（City.waterCrossings），跨水不到 30 m 的不算。
  // 无名水面（鱼塘、明渠、无名河段）不再按本城主要河流记「首次跨越」，等线路真正跨过有名水体时再记。按编译结果缓存
  const crossCache = new WeakMap();
  function crossing(g) {
    const C = g.compiled;
    if (!C || !C.segs || !g.city.waterCrossings) return { river: null, m: 0 };
    let r = crossCache.get(C);
    if (r) return r;
    r = { river: null, m: 0 };
    C.segs.forEach(function (cs) {
      if (!cs.g || !cs.seg || !owned(g.net.lines[cs.seg.line]) || !owned(cs.seg) || !(cs.g.waterM > 30)) return;
      for (const w of g.city.waterCrossings(cs.g.pts)) if (w.name && w.m > 30 && w.m > r.m) { r.river = w.name; r.m = w.m; }
    });
    crossCache.set(C, r);
    return r;
  }
  function netInfo(g) {
    const C = g.compiled, net = g.net, cr = crossing(g);
    return M.withSegIndex([net], function () {
    let km = 0;
    const crossM = cr.m, river = cr.river;
    if (C && C.segs) C.segs.forEach(function (cs) { if (cs.g && cs.seg && owned(net.lines[cs.seg.line]) && owned(cs.seg)) km += cs.g.lenM / 1000; });
    let lines = 0, loop = null, xfer = null, first = null;
    for (const lid of M.sortIds(Object.keys(net.lines))) {
      if (!owned(net.lines[lid])) continue;
      const tp = C && C.topo && C.topo.get(lid) || M.lineTopo(net, lid);
      if (!tp.stations || tp.stations.length < 2 || tp.topo === 'invalid' || tp.topo === 'empty') continue;
      lines++;
      if (!first) first = { L: net.lines[lid], tp: tp };
      if (tp.topo === 'loop' && !loop) loop = net.lines[lid];
    }
    for (const id in net.stations) if (!net.stations[id].v && owned(net.stations[id]) && M.stationLines(net, id).filter(lid => owned(net.lines[lid])).length >= 2) { xfer = net.stations[id]; break; }
    return { km: km, lines: lines, river: river, crossM: crossM, loop: loop, xfer: xfer, first: first };
    });
  }

  // Small published-network summary only: no geographic raster, OD scan or new
  // traffic solve. Stops and active frequencies distinguish service from track.
  const operatingCache = new WeakMap();
  function operatingInfo(g) {
    const m = g.model, C = g.compiled;
    if (!m || !C || !m.net || m.net.C !== C || m.dailyStale || m.settled === false || !m.trafficReady || !m.trafficReady() || m.hasReviewWork && m.hasReviewWork()) return null;
    const stamp = [g.netVersion, g.rev, g.fleet && g.fleet.ver, m.version, m.cycles, g.clock.y, g.clock.m].join('|'), cached = operatingCache.get(g);
    if (cached && cached.stamp === stamp) return cached.info;
    const stations = new Map(), lines = new Set(); let crossCity = null;
    const regional = g.mapId === 'sh' && CM.RegionalMetrics && CM.RegionalMetrics.enabled(g);
    for (let ri = 0; ri < C.routes.length; ri++) {
      const r = C.routes[ri], L = g.net.lines[r.lineId]; if (!owned(L) || r.stIds.length < 2) continue;
      const active = ['wd', 'we'].some(function (dt) { const data = m.resultsFor ? m.resultsFor(dt) : m.results && m.results[dt] || m.ctxs && m.ctxs[dt]; return data && data.per && data.per.some(P => P.freq && P.freq[ri] > 1e-7); });
      if (!active) continue;
      lines.add(r.lineId); const cities = new Set(), raw = M.sysId(L) || CM.RailSystems?.id(L) || 'metro', system = ({lrt:'light',rapid:'regional'})[raw] || raw;
      for (const sid of r.stIds) {
        const st = g.net.stations[sid]; if (!st) continue;
        if (regional) { const cell = g.city.cellAt(st.x, st.y), id = cell >= 0 ? CM.RegionalMetrics.cityOf(g, cell) : null; if (id && id !== 'other') cities.add(id); }
        if (!owned(st)) continue;
        let row = stations.get(sid); if (!row) { row = { id: sid, lines: new Set(), systems: new Set() }; stations.set(sid, row); }
        row.lines.add(r.lineId); row.systems.add(system);
      }
      if (cities.size >= 2 && !crossCity) crossCity = { line: r.lineId, cities: Array.from(cities) };
    }
    const info = { stations, lines: lines.size, crossCity }; operatingCache.set(g, { stamp, info }); return info;
  }
  function operatingMilestones(g) {
    const info = operatingInfo(g); if (!info) return;
    const hit = [], st = state(g), now = g.clock.y + (g.clock.m - 1) / 12;
    const candidate = function (id, value) { if (!st.done[id]) hit.push({ id, value }); };
    if (info.crossCity) {
      const x = info.crossCity, defs = CM.Operators && CM.Operators.DEFINITIONS || [], names = x.cities.map(id => { const d = defs.find(x => x.id === id); return d ? d.city : id; });
      candidate('first-intercity-service', { cat: 'metro', icon: 'route', big: true, title: '首次开行跨城线路', desc: '自营「' + g.net.lines[x.line].name + '」已运营，实际停靠站连接 ' + names.join('、') + '。' });
    }
    let hall = null, commerce = null, modes = null;
    for (const row of info.stations.values()) {
      const s = g.net.stations[row.id];
      if (!hall && M.hubLevel(s) >= 2 && row.lines.size >= 3) hall = s;
      if (!modes && row.systems.size >= 2 && ['tram', 'light'].some(id => row.systems.has(id)) && ['metro', 'commuter', 'regional', 'highspeed', 'maglev', 'mono'].some(id => row.systems.has(id))) modes = { station: s, count: row.systems.size };
      if (!commerce && (s.tod || 0) >= 4 && M.sizeAtLeast(s.size, 'L') && M.hubLevel(s) >= 1 && row.lines.size >= 2) {
        const k = g.compiled.sIndex.get(s.id), a = g.model.stDailyWk, b = g.model.stDailyWe;
        const flow = d => d && k !== undefined ? (d.inn[k] || 0) + (d.out[k] || 0) + (d.xfer[k] || 0) : 0;
        const age = s.built ? Math.max(0, now - s.built[0] - (s.built[1] - 1) / 12) : 0, x = U.clamp(age / (CFG.metroLed.years || 4), 0, 1), maturity = 1 - (1 - x) * (1 - x);
        if (maturity >= .75 && (flow(a) * 5 + flow(b) * 2) / 7 >= 60000) commerce = s;
      }
    }
    if (hall) candidate('first-super-hub', { cat: 'metro', icon: 'network', big: true, title: '首座超级换乘枢纽', desc: '「' + hall.name + '」已建成二级换乘大厅，并有至少三条自营线路实际停靠运营。' });
    if (modes) candidate('first-multimodal-service', { cat: 'metro', icon: 'train', title: '骨干与接驳协同运营', desc: '「' + modes.station.name + '」已连接自营骨干铁路与轻轨或有轨电车，乘客可以换乘不同制式。' });
    if (commerce) candidate('first-mature-tod', { cat: 'city', icon: 'building', big: true, title: '首个成熟枢纽商业中心', desc: '「' + commerce.name + '」的四级以上商业已具备成熟运营和日均六万人次客流支撑。' });
    // A developed legacy save can meet several conditions at once. Preserve the
    // real records but show one celebration, using the existing silent-date path.
    hit.forEach(function (x, i) { add(g, x.id, x.value, i < hit.length - 1 ? g.clock : undefined); });
  }

  // 建设确认后：地铁建设类里程碑
  function linked(g) {
    if (!state(g).done['first-intercity'] && CM.CityLink?.info() && CM.CityLink.connected(g))
      add(g,'first-intercity',{cat:'metro',icon:'route',title:'首次城际联通',desc:'本市线网已连接相邻城市'});
  }
  function onNetwork(g) {
    const n = netInfo(g);
    const C = g.compiled;
    if (!state(g).done['triple-xfer'] && C?.stationLines) {
      const hub = C.stations.find((_,i) => C.serviced[i] && M.xferLines(C,i).size >= 3);
      if (hub) add(g,'triple-xfer',{cat:'metro',icon:'network',title:'第一座三线换乘枢纽',desc:hub.name+'站可换乘至少三条运营线路'});
    }
    linked(g);
    if (n.first && !(g.mapInit && g.mapInit.metro)) {
      const tp = n.first.tp, a = g.net.stations[tp.stations[0]], b = g.net.stations[tp.stations[tp.stations.length - 1]];
      add(g, 'first-line', { cat: 'metro', icon: 'train', big: true, title: (D.city || '城市') + '第一条地铁开通', desc: n.first.L.name + (a && b ? ' ' + a.name + '—' + b.name : '') + '，' + tp.stations.length + ' 座车站' });
    }
    if (n.xfer) add(g, 'first-xfer', { cat: 'metro', icon: 'network', title: '第一座换乘站', desc: '「' + n.xfer.name + '」连接 ' + M.stationLines(g.net, n.xfer.id).filter(lid => owned(g.net.lines[lid])).map(function (l) { return g.net.lines[l].name; }).join('、') });
    if (n.river) add(g, 'first-cross', { cat: 'metro', icon: 'route', big: true, title: '地铁首次跨越' + n.river, desc: '跨水区段约 ' + U.fmtKm(n.crossM) + '，两岸由地铁直接相连' });
    if (n.loop) add(g, 'first-loop', { cat: 'metro', icon: 'route', title: '第一条环线建成', desc: n.loop.name + '首尾相接，形成环线' });
    series(g, KM, function (k) { return n.km >= k; }, 'km-', function (k) { return { cat: 'metro', icon: 'metro', big: k >= 100, title: '地铁总里程突破 ' + k + ' 公里', desc: '目前 ' + n.lines + ' 条线路，共 ' + U.fmtNum(n.km, 1) + ' km' }; });
    series(g, LINES, function (k) { return n.lines >= k; }, 'lines-', function (k) { return { cat: 'metro', icon: 'network', title: '地铁线路达到 ' + k + ' 条', desc: '网络总里程 ' + U.fmtNum(n.km, 0) + ' km' }; });
  }

  // 每月：城市与客流类里程碑
  function onMonth(g) {
    const a = assessment(g), d = a.d, tot = a.tot, st = state(g), pop0 = populationBase(g, a);
    linked(g);
    if (!st.done['first-airport'] && !g.model.dailyStale && !g.model.lagWe && g.model.trafficReady?.()) {
      const f = g.model.fn?.list?.find(f => f.t === 'air' && !f.ext && CM.Tasks.facShareOf(g.model,f,'avg')?.share > 0);
      if (f) add(g,'first-airport',{cat:'ride',icon:'train',title:'地铁接驳机场',desc:f.name+'迎来首批乘地铁到发的旅客'});
    }
    if (g.clock.m === 1 && !st.done['annual-surplus'] && g.econ?.mode === 'challenge') {
      const year = g.econ.ledger.slice(-12);
      if (year.length === 12 && year.every((r,i) => r.y === g.clock.y-1 && r.m === i+1 && r.ops > 0) &&
          year.reduce((v,r) => v + (r.fare||0) + (r.commerce||0) - (r.todCost||0) - r.ops, 0) > 0)
        add(g,'annual-surplus',{cat:'city',icon:'chart',title:'首次全年运营盈余',desc:(g.clock.y-1)+' 年票款与商业收入覆盖了全年运营和商业成本'});
    }
    const populationLabel = a.scoped ? '主城已开放范围常住人口约 ' : '地图范围内常住人口约 ';
    series(g, POP, function (k) { return k > pop0 * 1.04 && tot.pop >= k; }, 'pop-', function (k) { return { cat: 'city', icon: 'people', big: k >= 1e6 && k % 1e6 === 0 && k >= pop0 * 1.3, title: '城市人口突破 ' + fmtN(k), desc: populationLabel + U.fmtPeople(tot.pop) }; });
    // 开局既有地铁（如东京银座线）：开局时已达到的客流门槛不再记为里程碑
    if (a.ready && g.mapInit && g.mapInit.metro && st.ride0 == null) {
      st.ride0 = d.metro || 0; st.share0 = d.metroShare || 0;
      for (const k of RIDE) if (k <= st.ride0 * 1.1) st.done['ride-' + k] = 1;
      for (const k of SHARE) if (k <= st.share0 * 1.1) st.done['share-' + k] = 1;
    }
    if (a.ready && (a.scoped ? !!netInfo(g).first : g.compiled.stations.length)) {
      series(g, RIDE, function (k) { return (d.metro || 0) >= k; }, 'ride-', function (k) { return { cat: 'ride', icon: 'people', big: k >= 1e6, title: '地铁日客运量突破 ' + fmtN(k) + ' 人次', desc: '日均（周平均）' + U.fmtPeople(d.metro) + ' 人次，分担率 ' + U.fmtPct(d.metroShare || 0, 1) }; });
      series(g, SHARE, function (k) { return (d.metroShare || 0) >= k; }, 'share-', function (k) { return { cat: 'ride', icon: 'metro', title: '地铁分担率达到 ' + Math.round(k * 100) + '%', desc: '每 ' + Math.round(1 / k) + ' 次出行就有 1 次乘地铁' }; });
      if ((d.coverage || 0) >= 0.5) add(g, 'cover-50', { cat: 'ride', icon: 'station', title: '地铁覆盖过半人口', desc: U.fmtPct(d.coverage, 0) + ' 的居民步行 15 分钟可到达地铁站' });
    }
    operatingMilestones(g);
  }
  // 历史事件（本地图事件表中的重大事件）
  function onEvent(g, e, k) {
    if (!e || k === 0 || e.noMilestone) return;
    add(g, 'ev-' + (e.id || k), { cat: 'history', icon: 'flag', tag: e.tag, title: e.title, desc: e.desc || '' });
  }
  // 重大地标落成：高楼（≥ 300 m）与大型公共建筑
  const BIG = ['tvtower', 'expo', 'opera', 'stadium', 'rail', 'conference', 'lattice'];
  function onLandmarks(g, before) {
    D.landmarks.forEach(function (lm, k) {
      if (before[k] || !g.city.landmarkOn[k] || lm.year <= CFG.START.y) return;
      if (!((lm.h || 0) >= 300 || BIG.indexOf(lm.kind) >= 0 || lm.major)) return;
      // 已有同年历史事件提到该地标时不重复记录
      if ((D.events || []).some(function (e) { return e.y === lm.year && e.title.indexOf(lm.name) >= 0; })) return;
      add(g, 'lm-' + (lm.id || k), { cat: 'city', icon: 'building', title: lm.name + '落成', desc: lm.h ? '高约 ' + lm.h + ' m，成为城市新的地标。' : '新的城市地标出现在地图上，周边的出行也会随之增加。' });
    });
  }
  // 系统填海形成的新土地
  function onReclaim(g, r) { if (r.minor) return; add(g, 'reclaim-' + r.id, { cat: 'city', icon: 'map', big: !!r.big, title: '填海成陆：' + r.name, desc: r.desc || '' }); }
  // 开局：起点与（若有）接管的既有地铁
  function onStart(g) {
    add(g, 'start', { cat: 'history', icon: 'flag', title: (g.startYear || CFG.START.y) + ' 年 · ' + (D.city || '城市') + '，从这里开始', desc: g.startYear ? '自由建造：从 ' + g.startYear + ' 年开始，此前的城市发展按历史资料推演。' : ((D.events && D.events[0] && D.events[0].desc) || '') });
    if (g.mapInit && g.mapInit.metro) add(g, 'inherit', { cat: 'metro', icon: 'train', big: true, title: '接管既有地铁', desc: g.mapInit.metro });
  }
  // 历史发展阶段（v2.2）：阶段开始（背景为史实 / 估算）与上一阶段的总结（游戏模拟结果）；记在城市纪事，不弹出庆祝
  function onEra(g, era, rec, kind) {
    if (!era) return;
    if (kind === 'end') add(g, 'eraend-' + era.id, { cat: 'city', icon: 'chart', title: '阶段总结：' + era.name, desc: rec && rec.text ? rec.text : '', tag: '模拟' }, g.clock);
    else add(g, 'era-' + era.id, { cat: 'history', icon: 'calYear', big: true, title: '进入「' + era.name + '」', desc: era.summary || '', tag: era.tag || '史实' }, g.clock);
  }
  // 旧存档：按月度历史补记可推断的里程碑（日期取首次达到的月份），其余按当前状态补记
  function backfill(g) {
    if (g.milestones) return;
    const st = state(g), a = assessment(g), all = g.history || [], H = all.filter(r => sameScope(r, a)), n = netInfo(g);
    const t0 = all.length ? { y: all[0].y, m: all[0].m, d: 1 } : g.clock;
    add(g, 'start', { cat: 'history', icon: 'flag', title: (all.length ? all[0].y : CFG.START.y) + ' 年 · ' + (D.city || '城市') + '，从这里开始', desc: '' }, t0);
    const pop0 = populationBase(g, a);
    for (const r of H) {
      const w = { y: r.y, m: r.m, d: 1 };
      for (const k of POP) if (k > pop0 * 1.04 && r.pop >= k) add(g, 'pop-' + k, { cat: 'city', icon: 'people', title: '城市人口突破 ' + fmtN(k), desc: (a.scoped ? '主城已开放范围常住人口约 ' : '地图范围内常住人口约 ') + U.fmtPeople(r.pop) }, w);
      if (r.stations > 1 && n.first) add(g, 'first-line', { cat: 'metro', icon: 'train', big: true, title: (D.city || '城市') + '第一条地铁开通', desc: '' }, w);
      if (a.scoped && (r.ready === false || !n.first)) continue;
      for (const k of RIDE) if ((r.riders || 0) >= k) add(g, 'ride-' + k, { cat: 'ride', icon: 'people', title: '地铁日客运量突破 ' + fmtN(k) + ' 人次', desc: '' }, w);
      for (const k of SHARE) if ((r.share || 0) >= k) add(g, 'share-' + k, { cat: 'ride', icon: 'metro', title: '地铁分担率达到 ' + Math.round(k * 100) + '%', desc: '' }, w);
      if ((r.coverage || 0) >= 0.5) add(g, 'cover-50', { cat: 'ride', icon: 'station', title: '地铁覆盖过半人口', desc: '' }, w);
    }
    (D.events || []).forEach(function (e, k) {
      if (k === 0 || e.noMilestone || !g.firedEvents || !g.firedEvents[k]) return;
      add(g, 'ev-' + (e.id || k), { cat: 'history', icon: 'flag', tag: e.tag, title: e.title, desc: e.desc || '' }, { y: e.y, m: e.m, d: 1 });
    });
    // 网络类：无法推断日期的按读档时补记（不弹出提示）
    const now = { y: g.clock.y, m: g.clock.m, d: g.clock.d };
    if (n.xfer) add(g, 'first-xfer', { cat: 'metro', icon: 'network', title: '第一座换乘站', desc: '「' + n.xfer.name + '」（读档时补记）' }, now);
    if (n.river) add(g, 'first-cross', { cat: 'metro', icon: 'route', title: '地铁首次跨越' + n.river, desc: '（读档时补记）' }, now);
    if (n.loop) add(g, 'first-loop', { cat: 'metro', icon: 'route', title: '第一条环线建成', desc: n.loop.name + '（读档时补记）' }, now);
    for (const k of KM) if (n.km >= k) add(g, 'km-' + k, { cat: 'metro', icon: 'metro', title: '地铁总里程突破 ' + k + ' 公里', desc: '（读档时补记）' }, now);
  }
  // 下一个目标：给统计页的进度卡
  function next(g) {
    const a = assessment(g), d = a.d, tot = a.tot, n = netInfo(g), st = state(g), out = [];
    const nx = function (arr, v, pre) { for (const k of arr) if (!st.done[pre + k] && k > v) return k; return null; };
    const p = nx(POP, tot.pop, 'pop-'); if (p) out.push({ icon: 'people', label: '人口', cur: tot.pop, goal: p, text: U.fmtPeople(tot.pop) + ' / ' + fmtN(p), color: CAT.city.color });
    const k = nx(KM, n.km, 'km-'); if (k) out.push({ icon: 'metro', label: '地铁里程', cur: n.km, goal: k, text: U.fmtNum(n.km, 1) + ' / ' + k + ' km', color: CAT.metro.color });
    const r = nx(RIDE, d.metro || 0, 'ride-'); if (r && a.ready) out.push({ icon: 'train', label: '日客运量', cur: d.metro || 0, goal: r, text: U.fmtPeople(d.metro || 0) + ' / ' + fmtN(r), color: CAT.ride.color });
    const s = nx(SHARE, d.metroShare || 0, 'share-'); if (s && a.ready) out.push({ icon: 'chart', label: '分担率', cur: d.metroShare || 0, goal: s, text: U.fmtPct(d.metroShare || 0, 1) + ' / ' + Math.round(s * 100) + '%', color: CAT.ride.color });
    const service = operatingInfo(g);
    if (service && service.stations.size) {
      let hall = 0, connections = 0, tod = 0;
      for (const row of service.stations.values()) { const s = g.net.stations[row.id]; if (M.hubLevel(s) > hall || M.hubLevel(s) === hall && row.lines.size > connections) { hall = M.hubLevel(s); connections = row.lines.size; } tod = Math.max(tod, s.tod || 0); }
      if (!st.done['first-super-hub']) out.push({ icon: 'network', label: '超级换乘枢纽', cur: (Math.min(2, hall) / 2 + Math.min(3, connections) / 3) / 2, goal: 1, text: '大厅 ' + hall + '/2 级 · 自营运营线路 ' + connections + '/3 条', color: CAT.metro.color });
      if (!st.done['first-mature-tod']) out.push({ icon: 'building', label: '成熟枢纽商业中心', cur: Math.min(4, tod), goal: 4, text: '商业 ' + Math.min(4, tod) + '/4 级 · 成熟运营并达到日均六万人次', color: CAT.city.color });
    }
    return out;
  }

  CM.Milestones = { CAT: CAT, state: state, register: add, onNetwork: onNetwork, onMonth: onMonth, onEvent: onEvent, onLandmarks: onLandmarks, onReclaim: onReclaim, onStart: onStart, onEra: onEra, backfill: backfill, next: next, netInfo: netInfo };
})(window.CM);
