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
  await w.ST.chat.createFromOpening(w.KENSHI_OPENINGS.find(o => o.id === 'wanderer'), { name: '护甲测试', gender: '男', race: '绿原之子', age: 24 });

  const D = w.KenshiCombatData;
  const rags = D.getArmor('assassins-rags--prototype');
  const crab = D.getArmor('crab-armour--prototype');
  const ragsName = w.KenshiLocale.armorName(rags), crabName = w.KenshiLocale.armorName(crab);
  const state = clone(w.ST.varMgr.getState());
  state['装备状态']['护甲']['铠甲'] = crabName;
  w.ST.varMgr.setState(state, true);

  w.ST.ui.showEquipmentDetails(crabName);
  let detail = d.getElementById('stEquipmentDetail').textContent.replace(/\s+/g, ' ');
  assert.ok(detail.includes('材质') && detail.includes('金属板'), 'armor detail shows source material: ' + detail.slice(0, 500));
  assert.ok(detail.includes('拳头保护') && detail.includes('90%（反伤系数 ×0.1）'), 'armor detail shows 90% fist protection for Crab Armour');
  assert.ok(detail.includes('不是普通攻击减伤'), 'armor detail explains fist protection is recoil-only');

  w.ST.ui.showEquipmentDetails(ragsName);
  detail = d.getElementById('stEquipmentDetail').textContent.replace(/\s+/g, ' ');
  assert.ok(detail.includes('100%（反伤系数 ×0）'), 'armor detail shows 100% fist protection for Assassin\'s Rags');

  w.switchView('battle');
  const battleText = d.getElementById('battleContent').textContent.replace(/\s+/g, ' ');
  assert.ok(battleText.includes('拳头保护 90%'), 'battle unit card shows current equipment fist protection: ' + battleText.slice(0, 600));
  assert.ok(w.KenshiCombat.fistInjuryMultiplierFor(w.KenshiCombat.unitFromState(w.ST.varMgr.getState())) === 0.1, 'equipped armor feeds the combat unit multiplier');
  assert.deepStrictEqual(errs, [], 'no uncaught UI errors');
  dom.window.close();
  console.log('FIST PROTECTION UI TESTS PASSED! - armor details show material/fist protection, battle card shows equipped protection, and combat unit reads 0.1x multiplier');
})().catch(err => { console.error(err); process.exit(1); });
