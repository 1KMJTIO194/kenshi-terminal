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
  w.confirm = () => true; w.scrollTo = () => {};
  w.ST.loreEngine.loadDefault();
  await w.ST.chat.createFromOpening(w.KENSHI_OPENINGS.find(o => o.id === 'wanderer'), { name: '成长测试', gender: '男', race: '绿原之子', age: 24 });

  // Pick the auto-generated Bar Bounty Hunter at the Hub and strengthen it enough that the starter loses nonlethally.
  let state = clone(w.ST.varMgr.getState());
  const index = state['人际关系'].findIndex(r => r['类型'] === 'bar_bounty_hunter');
  assert.ok(index >= 0, 'new game auto-generation created a Bar Bounty Hunter to fight');
  const rel = state['人际关系'][index], beforeProfile = clone(rel['战斗档案']);
  assert.ok(beforeProfile && beforeProfile.skills, 'generated bar bounty hunter already has a combat profile');
  const boosted = clone(beforeProfile);
  boosted.attributes['力量'] = 35; boosted.attributes['敏捷'] = 35; boosted.attributes['韧性'] = 40; boosted.attributes['感知'] = 25;
  ['近战攻击', '近战防御', '武术', '躲闪'].forEach(k => { boosted.skills[k] = 35; });
  Object.keys(boosted.skills).forEach(k => { if (boosted.skills[k] > 35) boosted.skills[k] = 35; });
  rel['战斗档案'] = boosted;
  w.ST.varMgr.setState(state, true);

  await w.ST.ui.attackLocationNpc(index);
  assert.ok(d.getElementById('battleContent').textContent.includes('ROUND 1'), 'location NPC battle starts in the real UI');
  for (let i = 0; i < 120 && !d.getElementById('battleContent').textContent.includes('TRIAL COMPLETE'); i++) {
    await w.ST.ui.combatAction('attack');
  }
  const battleText = d.getElementById('battleContent').textContent.replace(/\s+/g, ' ');
  assert.ok(battleText.includes('TRIAL COMPLETE'), 'battle reaches a finalized result');
  assert.ok(battleText.includes('NPC成长：') && /对手 .*?(近战攻击|近战防御|韧性|近战防御|武术)/.test(battleText), 'battle result visibly reports NPC growth: ' + battleText.slice(-350));

  const after = w.ST.varMgr.getState();
  const afterRel = after['人际关系'][index];
  assert.ok(afterRel && afterRel['战斗档案'], 'NPC battle relationship keeps its profile');
  assert.ok(afterRel['战斗档案'].skills['近战攻击'] > beforeProfile.skills['近战攻击'] || afterRel['战斗档案'].skills['近战防御'] > beforeProfile.skills['近战防御'], 'surviving opponent skills increase and are written to the relationship');
  assert.ok(w.KenshiCombatNpc.validate(afterRel['战斗档案']).ok, 'trained NPC remains schema-valid');
  assert.deepStrictEqual(errs, [], 'no uncaught UI errors');
  dom.window.close();
  console.log('NPC GROWTH UI TESTS PASSED! - a real generated bar NPC fights through the local battle UI, the finalized result reports NPC XP, and the surviving opponent profile is stronger in the relationship');
})().catch(err => { console.error(err); process.exit(1); });
