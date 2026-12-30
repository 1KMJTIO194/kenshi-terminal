const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('D:/角色卡生成器/node_modules/jsdom');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const clone = x => JSON.parse(JSON.stringify(x));

(async () => {
  const vc = new VirtualConsole();
  const errs = [];
  vc.on('jsdomError', e => { if (!/IndexedDB|scrollTo/.test(e.message)) errs.push(e.message); });
  vc.on('error', (...a) => errs.push(a.join(' ')));
  const dom = new JSDOM(html.replace(/<script src="[^"]+"><\/script>\s*/g, ''), { url: 'http://localhost/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc });
  const w = dom.window, d = w.document;
  const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
  for (const f of scripts) w.eval(fs.readFileSync(path.join(root, f), 'utf8'));
  await new Promise(r => setTimeout(r, 900));

  // In-memory IDB is enough for this real UI render.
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
  await w.ST.chat.createFromOpening(w.KENSHI_OPENINGS.find(o => o.id === 'wanderer'), { name: 'UI测试', gender: '男', race: '绿原之子', age: 24 });

  w.switchView('battle');
  let text = d.getElementById('battleContent').textContent.replace(/\s+/g, ' ');
  assert.ok(text.includes('你的角色') && text.includes('本地 NPC 生成器'), 'lobby keeps player card and generated-opponent panel: ' + text.slice(0, 300));
  assert.ok(!text.includes('选择试炼对手'), 'retired preset-opponent selector is not rendered');
  assert.ok(!d.querySelector('#battleContent .battle-enemy-grid, #battleContent .battle-enemy-card'), 'retired preset-opponent markup is absent');
  assert.ok(!w.ST.ui.startPrototypeBattle, 'retired preset-opponent handler is absent');

  // The remaining generated-opponent path still works in the real DOM.
  w.ST.ui.generateNpcCandidate(1, 424242);
  text = d.getElementById('battleContent').textContent.replace(/\s+/g, ' ');
  assert.ok(text.includes('挑战这名生成对手') && text.includes('入门新对手'), 'generated-opponent panel still renders challenge controls');
  const challenge = [...d.querySelectorAll('#battleContent button')].find(b => b.textContent.includes('挑战这名生成对手'));
  assert.ok(challenge, 'generated-opponent challenge button exists');
  await w.ST.ui.startGeneratedBattle();
  text = d.getElementById('battleContent').textContent.replace(/\s+/g, ' ');
  assert.ok(text.includes('ROUND 1') && text.includes('战斗进行中'), 'generated opponent still starts a battle: ' + text.slice(0, 300));
  assert.ok(text.includes('速度节奏') && text.includes('护甲速度 ×') && text.includes('负荷系数'), 'battle unit cards show tempo, armor speed and automatically computed load');
  assert.ok(text.includes('命中速度修正') && text.includes('按实际装备物品计算的自动负重'), 'battle preview shows the tempo-derived hit modifier and its active inputs');
  assert.deepStrictEqual(errs, [], 'no uncaught UI errors');
  dom.window.close();
  console.log('BATTLE LOBBY UI TESTS PASSED! - retired preset-opponent selector/handler removed from real DOM; generated-opponent controls and battle start still work');
})().catch(err => { console.error(err); process.exit(1); });
