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
  await w.ST.chat.createFromOpening(w.KENSHI_OPENINGS.find(o => o.id === 'wanderer'), { name: '城镇测试', gender: '男', race: '绿原之子', age: 24 });

  // 1. New game bootstraps the current mapped town automatically.
  const TD = w.KenshiTownDynamics;
  let state = w.ST.varMgr.getState();
  assert.ok(state['城镇动态'] && state['城镇动态']['版本'] === 2, 'new game gets a persistent town-dynamics state (schema v2)');
  let view = TD.summary(state);
  assert.ok(view.generated && view.bar && view.bar.members.some(m => m.roleId === 'drifter') && view.bar.members.some(m => m.roleId === 'bar_bounty_hunter'), 'new game auto-generates the Hub Drifter bar squad');
  assert.ok(view.merchants.length === 1 && view.merchants[0].roleId === 'bartender' && view.guards.length >= 2 && view.residents.length >= 1, 'new game auto-generates the Hub bartender (wiki service buildings), guards and residents');

  // 2. Location page renders the town panel with generated squad and manual refresh entry.
  w.switchView('location');
  let text = d.getElementById('locationContent').textContent.replace(/\s+/g, ' ');
  assert.ok(text.includes('本地城镇动态 · 自动生成') && text.includes('漂流者酒吧小队') && text.includes('酒吧赏金猎人'), 'location page shows generated town roster and bar squad');
  assert.ok(text.includes('推进本地酒馆动态') && text.includes('本地生成'), 'location page exposes the local refresh control and provenance');
  const oldBarId = view.bar.id;
  await w.ST.ui.syncTown();
  view = TD.summary(w.ST.varMgr.getState());
  assert.notStrictEqual(view.bar.id, oldBarId, 'manual town refresh replaces the current bar squad');
  assert.ok(view.bar.shoppingCount >= 1, 'the refreshed bar squad runs its own NPC shopping cycle');
  const dayBarId = view.bar.id;
  let nextDay = clone(w.ST.varMgr.getState());
  nextDay['角色信息']['时间'] = '4676年07月13日 16:00';
  w.ST.varMgr.setState(nextDay, true);
  view = TD.summary(w.ST.varMgr.getState());
  assert.notStrictEqual(view.bar.id, dayBarId, 'normal state updates advance the bar squad automatically when the game day rolls over');
  assert.deepStrictEqual(errs, [], 'no runtime errors before bounty UI');

  // 3. Move to a UC town; a downed wanted target is listed and can be handed in from the panel.
  let uc = clone(w.ST.varMgr.getState());
  uc['角色信息']['位置'] = '大沙漠 - 恒城';
  w.ST.varMgr.setState(uc, true);
  view = TD.summary(w.ST.varMgr.getState());
  assert.ok(view.isUnitedCities && view.generated, 'moving to Heng automatically generates its local town population');
  let targetState = clone(w.ST.varMgr.getState());
  targetState['人际关系'].push({ '姓名': '悬赏测试靶', '关系类型': '中立', '派系': '联合城', '位置': '恒城', '健康': 42, '饱食': 250, '性别': '男', '悬赏': { '派系': '联合城', '金额': 3000, '状态': 'active', '来源': 'template-bounty' }, '战斗状态': { '状态': '昏迷' } });
  w.ST.varMgr.setState(targetState, true);
  w.switchView('location');
  text = d.getElementById('locationContent').textContent.replace(/\s+/g, ' ');
  assert.ok(text.includes('联合城悬赏') && text.includes('移交 悬赏测试靶') && text.includes('+3000 开币'), 'UC town panel lists a claim button with full live-bounty payout');
  const catsBefore = w.ST.varMgr.getState()['生命状态']['开币'];
  const index = w.ST.varMgr.getState()['人际关系'].findIndex(r => r['姓名'] === '悬赏测试靶');
  await w.ST.ui.claimBounty(index);
  const claimed = w.ST.varMgr.getState();
  assert.strictEqual(claimed['生命状态']['开币'], catsBefore + 3000, 'bounty hand-in credits the full live payout');
  assert.strictEqual(claimed['人际关系'][index]['悬赏']['状态'], 'claimed');
  assert.strictEqual(claimed['人际关系'][index]['关系类型'], '已移交');
  const afterText = d.getElementById('locationContent').textContent.replace(/\s+/g, ' ');
  assert.ok(!afterText.includes('移交 悬赏测试靶'), 'claimed target disappears from the claim list after rerender');
  assert.deepStrictEqual(errs, [], 'no uncaught UI errors');
  dom.window.close();
  console.log('TOWN DYNAMICS UI TESTS PASSED! - new game/load bootstrap auto-generates Hub shops and Drifter bar squad, location panel refreshes them, and UC bounty targets are listed and paid locally');
})().catch(err => { console.error(err); process.exit(1); });
