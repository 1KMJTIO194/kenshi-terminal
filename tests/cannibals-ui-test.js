// v0.112: real-DOM UI check for the Cannibals stronghold (食人族之都) — no generic town services,
// local-prototype cannibal roster in the town-dynamics panel, no enterable buildings and the
// multi-faction bounty text on the NPC card.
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
  Object.assign(w.ST.idb, { open: async () => {}, get: async (s, id) => stores[s] && stores[s].has(id) ? clone(stores[s].get(id)) : null, put: async (s, r) => { if (!stores[s]) stores[s] = new Map(); stores[s].set(r.id, clone(r)); return r; }, del: async (s, id) => { if (stores[s]) stores[s].delete(id); }, getAll: async s => stores[s] ? [...stores[s].values()].map(clone) : [], clear: async s => { if (stores[s]) stores[s].clear(); } });
  w.confirm = () => true; w.scrollTo = () => {};
  w.ST.loreEngine.loadDefault();
  await w.ST.chat.createFromOpening(w.KENSHI_OPENINGS.find(o => o.id === 'wanderer'), { name: '食人族测试', gender: '男', race: '绿原之子', age: 24 });

  // 1. Travel to the cannibal capital: the state hook auto-generates only the cannibal stronghold.
  let s = clone(w.ST.varMgr.getState());
  s['角色信息']['位置'] = '食人族平原 - 食人族之都';
  s['角色信息']['时间'] = '4676年07月12日 10:00';
  s['生命状态']['开币'] = 500;
  w.ST.varMgr.setState(s, true);
  const cur = w.ST.varMgr.getState();
  const rels = cur['人际关系'].filter(r => r['本地生成'] && r['本地生成']['城镇'] === '50522-rebirth.mod');
  const count = id => rels.filter(r => r['类型'] === id).length;
  assert.strictEqual(rels.length, 15, 'entering 食人族之都 generates the 15-member local-prototype roster');
  assert.ok(rels.every(r => r['本地生成']['种类'] === 'cannibal'), 'all generated relations belong to the cannibal stronghold squad');
  assert.strictEqual(count('cannibal_grand_wizard'), 1);
  assert.strictEqual(count('cannibal_chief'), 4);
  assert.strictEqual(count('cannibal'), 6);
  assert.strictEqual(count('scrawny_cannibal'), 4);
  for (const id of ['bartender', 'general_merchant', 'guard', 'resident', 'drifter', 'tavern_patron']) assert.strictEqual(count(id), 0, 'no generic town role: ' + id);
  assert.strictEqual(cur['城镇动态']['城镇']['50522-rebirth.mod']['酒吧小队'], null);
  assert.ok(rels.every(r => r['战斗档案'] && r['战斗档案'].profileSource === 'user-cannibal-data'), 'every stronghold member has a user-data combat profile');

  // 2. Location page: town panel lists the roster and explains the absence of generic services.
  w.switchView('location');
  const text = () => d.getElementById('locationContent').textContent.replace(/\s+/g, ' ');
  let t = text();
  assert.ok(t.includes('本地城镇动态 · 自动生成'), 'town dynamics panel still renders for the cannibal capital');
  assert.ok(t.includes('食人族据点驻留成员（本地原型编制，资料未给逐城人数）'), 'panel labels the roster as a local prototype');
  assert.ok(t.includes('百科资料地点：食人族大巫的小屋（可找到：俘虏日记）') && t.includes('仅作资料记录，不开放为可进入建筑，也未接入物品拾取或日志系统'), 'panel shows the read-only 食人族大巫的小屋 / 俘虏日记 clue');
  assert.ok(t.includes('食人族大巫（食人族大巫）') && t.includes('食人族领袖') && t.includes('干瘦食人族'), 'panel lists generated cannibal members with their role labels');
  assert.ok(t.includes('不生成酒保、杂货店主、守卫、居民与酒馆小队'), 'panel explains that generic town services are not generated');
  assert.ok(t.includes('食人族据点 15 人'), 'stat line includes the cannibal stronghold headcount');
  assert.ok(t.includes('酒馆小队 未生成'), 'stat line shows no bar squad');
  assert.ok(!t.includes('酒馆小队刷新'), 'no bar squad refresh/hint lines for the cannibal capital');
  assert.ok(t.includes('该地点没有开放的本地建筑'), 'cannibal capital has no enterable generic buildings');
  assert.ok(t.includes('食人族派系档案（食人族之都等食人族控制地点不开放通用酒吧/商店/小型住宅建筑）'), 'building panel shows the cannibal faction notes');
  const enterButtons = Array.from(d.querySelectorAll('#locationContent button')).map(b => b.textContent.trim()).filter(x => /^进入/.test(x));
  assert.deepStrictEqual(enterButtons, [], 'no bar / tower / residence enter buttons in the cannibal capital');

  // 3. NPC card shows the grand wizard and the multi-faction bounty text.
  assert.ok(t.includes('食人族大巫') && t.includes('40000 开币（有效；活捉全额 / 尸体半额）') && t.includes('通缉派系：圣国、沙克王国、联合城'), 'NPC card shows the 40,000 bounty with all wanted factions');
  assert.ok(t.includes('食人族') && t.includes('干瘦食人族'), 'cannibal role labels appear on the people tab');

  // 4. Moving to a cannibal village does not auto-generate generic or cannibal NPCs.
  let v = clone(w.ST.varMgr.getState());
  v['角色信息']['位置'] = '食人族平原 - 食人族之村';
  v['人际关系'] = [];
  w.ST.varMgr.setState(v, true);
  const village = w.ST.varMgr.getState();
  assert.strictEqual(village['人际关系'].length, 0, '食人族之村 is data-only and does not auto-generate by default');
  w.switchView('location');
  t = text();
  assert.ok(t.includes('食人族之村') && t.includes('该地点没有开放的本地建筑'), 'cannibal village has no enterable buildings or generated town panel');

  assert.deepStrictEqual(errs, [], 'no uncaught UI errors');
  dom.window.close();
  console.log('CANNIBALS UI TESTS PASSED! - 食人族之都 auto-generates the 15-member local-prototype stronghold (no bartender/bar/generic buildings), shows the read-only 食人族大巫的小屋 / 俘虏日记 landmark clue, the town panel + NPC cards show role labels and multi-faction bounties, and 食人族之村 stays data-only');
})().catch(e => { console.error(e); process.exit(1); });
