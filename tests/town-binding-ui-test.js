const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('D:/角色卡生成器/node_modules/jsdom');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const clone = x => JSON.parse(JSON.stringify(x));

(async () => {
  const vc = new VirtualConsole(); const errs = [];
  vc.on('jsdomError', e => { if (!/IndexedDB|scrollTo/.test(e.message)) errs.push(e.message); });
  vc.on('error', (...a) => errs.push(a.join(' ')));
  const dom = new JSDOM(html.replace(/<script src="[^"]+"><\/script>\s*/g, ''), { url: 'http://localhost/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc });
  const w = dom.window, d = w.document;
  for (const m of html.matchAll(/<script src="([^"]+)"><\/script>/g)) w.eval(fs.readFileSync(path.join(root, m[1]), 'utf8'));
  await new Promise(r => setTimeout(r, 900));
  const stores = {};
  Object.assign(w.ST.idb, {
    open: async () => {},
    get: async (s, id) => stores[s] && stores[s].has(id) ? clone(stores[s].get(id)) : null,
    put: async (s, r) => { if (!stores[s]) stores[s] = new Map(); stores[s].set(r.id, clone(r)); return r; },
    del: async (s, id) => { if (stores[s]) stores[s].delete(id); },
    getAll: async s => stores[s] ? [...stores[s].values()].map(clone) : [],
    clear: async s => { if (stores[s]) stores[s].clear(); }
  });
  w.confirm = () => true;
  w.scrollTo = () => {};
  w.ST.loreEngine.loadDefault();
  await w.ST.chat.createFromOpening(w.KENSHI_OPENINGS.find(o => o.id === 'wanderer'), { name: '绑定测试', gender: '男', race: '绿原之子', age: 24 });

  // 1. New game at Hub: schema v2 with taxonomy, coverage placeholder, and four building-bound resident squads.
  const TD = w.KenshiTownDynamics;
  const state = w.ST.varMgr.getState();
  const view = TD.summary(state);
  assert.strictEqual(state['城镇动态']['版本'], 2, 'new game uses town-dynamics schema v2');
  const townRec = state['城镇动态']['城镇'][view.placeId];
  assert.strictEqual(townRec['分类']['子分类'], 'major-town');
  assert.strictEqual(townRec['覆盖状态'], 'not-captured');
  assert.strictEqual(townRec['常驻小队'].length, 3, 'Hub has three building-bound resident squads (wiki list: bar, thief tower, shack)');
  assert.ok(townRec['常驻小队'].every(id => state['城镇动态']['小队'][id]['绑定类型'] === 'building'));
  assert.strictEqual(view.bar.binding.type, 'town');
  assert.strictEqual(view.bar.binding.targetName, '枢纽城');

  // 2. Location page shows the classification, coverage status, resident squad bindings and bar binding.
  w.switchView('location');
  let text = d.getElementById('locationContent').textContent.replace(/\s+/g, ' ');
  assert.ok(text.includes('城镇分类：主要城镇（按地图类型暂定映射）'), 'location panel shows town classification');
  assert.ok(text.includes('城镇覆盖：未采集'), 'location panel shows that per-town coverage is not captured');
  assert.ok(text.includes('城镇居民小队（绑定建筑）'), 'location panel lists building-bound resident squads');
  assert.ok(text.includes('酒保小队 → 酒吧'), 'bartender squad bound to 酒吧');
  assert.ok(text.includes('警卫小队 → 城镇守备（逻辑建筑）'), 'guard squad bound to logical 城镇守备');
  assert.ok(text.includes('居民小队 → 小型住宅'), 'resident squad bound to 小型住宅');
  assert.ok(!text.includes('杂货店小队 →'), 'Hub has no general shop squad (wiki list has no general shop)');
  assert.ok(text.includes('酒馆小队「漂流者酒吧小队」（绑定城镇整体：枢纽城 · 每日刷新原型）'), 'bar squad labelled as town-bound daily-refresh prototype');
  assert.ok(!text.includes('绑定建筑：未登记') && !text.includes('→ 未登记'), 'no squad shows an unregistered binding');
  assert.ok(!text.includes('小偷酒吧小队「'), 'Hub (non-controller faction) shows no thieves bar squad');

  // 3. Manual refresh keeps binding fields on the new bar squad and on all resident squads.
  const oldBarId = view.bar.id;
  await w.ST.ui.syncTown();
  const afterSync = w.ST.varMgr.getState();
  const viewAfter = TD.summary(afterSync);
  assert.strictEqual(afterSync['城镇动态']['版本'], 2);
  assert.notStrictEqual(viewAfter.bar.id, oldBarId, 'manual refresh replaces the bar squad');
  assert.strictEqual(viewAfter.bar.binding.type, 'town');
  assert.strictEqual(afterSync['城镇动态']['小队'][viewAfter.bar.id]['绑定对象'], viewAfter.placeId);
  assert.strictEqual(viewAfter.residentSquads.length, 3);
  assert.ok(viewAfter.residentSquads.every(q => q.binding.type === 'building' && q.members.length > 0));
  text = d.getElementById('locationContent').textContent.replace(/\s+/g, ' ');
  assert.ok(text.includes('绑定城镇整体：枢纽城 · 每日刷新原型'), 'panel still shows town binding after refresh');

  // 4. Move to another tower town (Heng): its own squads are generated with bindings and rendered.
  const heng = clone(afterSync);
  heng['角色信息']['位置'] = '大沙漠 - 恒城';
  w.ST.varMgr.setState(heng, true);
  w.switchView('location');
  text = d.getElementById('locationContent').textContent.replace(/\s+/g, ' ');
  const hengView = TD.summary(w.ST.varMgr.getState());
  assert.strictEqual(hengView.townName, '恒城');
  assert.strictEqual(hengView.residentSquads.length, 8, 'Heng: 6 wiki shopkeepers + guards + residents');
  assert.ok(text.includes('城镇分类：主要城镇（按地图类型暂定映射）'));
  assert.ok(text.includes('恒城酒保小队 → 酒吧1'), 'Heng bartender squad is bound to the first of the two bars');
  assert.ok(text.includes('恒城杂货店小队 → 综合商店'), 'Heng general shop squad is bound to the wiki general shop');
  assert.ok(text.includes('恒城武器店小队 → 武器商店') && text.includes('恒城服装店小队 → 服装商店') && text.includes('恒城食品店小队 → 农场商店') && text.includes('恒城科技商店小队 → 机械商店'), 'Heng wiki-derived shopkeeper squads are bound to their buildings');
  assert.ok(text.includes('恒城警卫小队 → 城镇守备（逻辑建筑）'), 'Heng guard squad rendered with binding');
  assert.ok(text.includes('恒城居民小队 → 小型住宅'), 'Heng resident squad rendered with binding');
  assert.ok(text.includes('酒馆小队「恒城酒馆客人」（绑定城镇整体：恒城 · 每日刷新原型）'), 'non-special bar squad is town-bound');
  assert.ok(hengView.thievesBar && hengView.thievesBarEligible, 'Heng (United Cities) gets the coexisting thieves bar squad');
  assert.ok(text.includes('小偷酒吧小队「恒城忍者小偷酒吧小队」（绑定城镇整体：恒城 · 每日刷新原型）'), 'Heng panel shows the coexisting thieves bar squad');
  assert.deepStrictEqual(errs, [], 'no runtime errors');
  dom.window.close();
  console.log('TOWN BINDING UI TESTS PASSED! - schema v2 panel shows classification/coverage, per-building resident squad bindings, town-bound bar squads across refresh and other towns');
})().catch(err => { console.error(err); process.exit(1); });
