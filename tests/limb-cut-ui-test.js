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
  for (const m of html.matchAll(/<script src="([^"]+)"><\/script>/g)) w.eval(fs.readFileSync(path.join(root, m[1]), 'utf8'));
  await new Promise(r => setTimeout(r, 900));
  const stores = {};
  Object.assign(w.ST.idb, {
    open: async () => {}, get: async (s, id) => stores[s] && stores[s].has(id) ? clone(stores[s].get(id)) : null,
    put: async (s, r) => { if (!stores[s]) stores[s] = new Map(); stores[s].set(r.id, clone(r)); return r; },
    del: async (s, id) => { if (stores[s]) stores[s].delete(id); }, getAll: async s => stores[s] ? [...stores[s].values()].map(clone) : [],
    clear: async s => { if (stores[s]) stores[s].clear(); }
  });
  w.confirm = () => true; w.scrollTo = () => {}; w.ST.loreEngine.loadDefault();
  await w.ST.chat.createFromOpening(w.KENSHI_OPENINGS.find(o => o.id === 'wanderer'), { name: '血条测试', gender: '男', race: '绿原之子', age: 24 });
  function partState(part, value, cut, treated) {
    return { value, max: 100, status: value < 0 ? '残废' : '受伤', wounds: { cut, blunt: 0, untyped: 0, treated: treated || 0, stun: 0, splint: 0 } };
  }
  let s = clone(w.ST.varMgr.getState());
  s['属性与技能']['基础属性']['韧性'].value = 10;
  s['装备状态']['机械假肢'] = {};
  for (const p of w.KenshiCombat.PARTS) { s['身体部位状态'][p].value = 100; s['身体部位状态'][p].wounds = { cut: 0, blunt: 0, untyped: 0, treated: 0, stun: 0, splint: 0 }; }
  s['身体部位状态']['左臂'] = partState('左臂', 60, 40, 20);
  s['身体部位状态']['右臂'] = partState('右臂', 70, 30, 0);
  s['身体部位状态']['右腿'] = partState('右腿', 79, 21, 0);
  s['身体部位状态']['左腿'] = partState('左腿', 50, 50, 0);
  s['装备状态']['机械假肢']['左腿'] = 'KLR系列腿';
  w.ST.varMgr.setState(s, true);
  w.switchView('status');
  const boxes = [...d.querySelectorAll('#statusContent .limb-box')];
  assert.strictEqual(boxes.length, 7, 'seven status limb bars');
  const box = name => boxes.find(b => b.querySelector('.limb-name').textContent.includes(name));
  const seg = (b, cls) => b.querySelector('.cut-seg.' + cls);
  const leftArm = box('左臂');
  assert.strictEqual(parseFloat(seg(leftArm, 'cut-treated').style.left), 60);
  assert.strictEqual(parseFloat(seg(leftArm, 'cut-treated').style.width), 20);
  assert.strictEqual(parseFloat(seg(leftArm, 'cut-untreated').style.left), 80);
  assert.strictEqual(parseFloat(seg(leftArm, 'cut-untreated').style.width), 20);
  assert.ok(leftArm.querySelector('.cut-untreated').getAttribute('title').includes('未包扎切割伤 20.00'));
  const rightArm = box('右臂');
  assert.strictEqual(seg(rightArm, 'cut-treated'), null, 'untreated-only cut has no yellow segment');
  assert.strictEqual(parseFloat(seg(rightArm, 'cut-untreated').style.left), 70);
  assert.strictEqual(parseFloat(seg(rightArm, 'cut-untreated').style.width), 30);
  assert.ok(rightArm.querySelector('.limb-track').getAttribute('title').includes('未包扎切割伤 30'));
  const rightLeg = box('右腿');
  assert.strictEqual(rightLeg.querySelector('.limb-warn').textContent, '<', 'missing >20 shows the < symbol');
  assert.ok(rightLeg.querySelector('.limb-warn').getAttribute('title').includes('缺失超过20点'));
  const mechanicalLeg = box('左腿');
  assert.strictEqual(mechanicalLeg.querySelector('.limb-warn'), null, 'prosthetic limbs show no wound symbol');
  assert.ok(seg(mechanicalLeg, 'cut-untreated'), 'prosthetic limb still shows untreated cut in red');
  const legend = d.querySelector('#statusContent .limb-legend').textContent.replace(/\s+/g, ' ');
  assert.ok(legend.includes('未包扎切割伤（红）') && legend.includes('已包扎切割伤（黄）') && legend.includes('符号：< 缺失超过20点') && legend.includes('机械肢体不显示伤口符号'));

  // The battle unit cards reuse the same red/yellow segments.
  w.switchView('battle');
  const battleLeftArm = [...d.querySelectorAll('#battleContent .battle-unit.player .battle-limb')].find(b => b.querySelector('.bl-name').textContent === '左臂');
  assert.ok(battleLeftArm && battleLeftArm.querySelector('.cut-treated') && battleLeftArm.querySelector('.cut-untreated'), 'battle limb bar shows treated yellow and untreated red');
  assert.strictEqual(parseFloat(battleLeftArm.querySelector('.cut-treated').style.width), 20);
  assert.strictEqual(parseFloat(battleLeftArm.querySelector('.cut-untreated').style.width), 20);

  // Severe wound symbols from the health panel table.
  s = clone(w.ST.varMgr.getState());
  for (const p of w.KenshiCombat.PARTS) s['身体部位状态'][p].value = 100;
  s['生命状态']['身体状态'] = '受伤';
  s['身体部位状态']['头部'] = partState('头部', -5, 105, 0);
  s['身体部位状态']['躯干'] = partState('躯干', -20, 120, 0);
  s['身体部位状态']['腹部'] = partState('腹部', -100, 200, 0);
  w.ST.varMgr.setState(s, true);
  w.switchView('status');
  const severe = [...d.querySelectorAll('#statusContent .limb-box')];
  const severBox = name => severe.find(b => b.querySelector('.limb-name').textContent.includes(name));
  assert.strictEqual(severBox('头部').querySelector('.limb-warn').textContent, '<<');
  assert.strictEqual(severBox('躯干').querySelector('.limb-warn').textContent, '<<!!');
  assert.strictEqual(severBox('腹部').querySelector('.limb-warn').textContent, '!!!');
  assert.ok(severBox('躯干').querySelector('.limb-warn').getAttribute('title').includes('击倒点'));
  assert.deepStrictEqual(errs, [], 'no uncaught UI errors');
  dom.window.close();
  console.log('LIMB CUT BAR UI TESTS PASSED! - red untreated / yellow treated segments, legend, < / << / <<!! / !!! symbols, prosthetic exclusion, and battle limb bars');
})().catch(err => { console.error(err); process.exit(1); });
