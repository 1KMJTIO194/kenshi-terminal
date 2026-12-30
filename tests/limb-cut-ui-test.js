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
  assert.strictEqual(leftArm.querySelectorAll('.limb-track .cut-seg').length, 0, 'injury segments are no longer drawn inside the health bar');
  assert.strictEqual(parseFloat(leftArm.querySelector('.limb-fill').style.width), 60, 'the main health bar contains only current health');
  assert.ok(!leftArm.querySelector('.limb-fill').classList.contains('mechanical-race'), 'organic health bars use the fixed green fill');
  assert.ok(!d.querySelector('#statusContent .bar-fill.hp').classList.contains('mechanical-race'), 'organic overall health bar stays green');
  assert.strictEqual(parseFloat(seg(leftArm, 'cut-treated').style.left), 0);
  assert.strictEqual(parseFloat(seg(leftArm, 'cut-treated').style.width), 20);
  assert.strictEqual(parseFloat(seg(leftArm, 'cut-untreated').style.left), 20);
  assert.strictEqual(parseFloat(seg(leftArm, 'cut-untreated').style.width), 20);
  assert.ok(leftArm.querySelector('.cut-untreated').getAttribute('title').includes('未包扎切割伤（红色') && leftArm.querySelector('.cut-untreated').getAttribute('title').includes('20.00'));
  const rightArm = box('右臂');
  assert.strictEqual(seg(rightArm, 'cut-treated'), null, 'untreated-only cut has no yellow segment');
  assert.strictEqual(parseFloat(rightArm.querySelector('.limb-fill').style.width), 70);
  assert.strictEqual(parseFloat(seg(rightArm, 'cut-untreated').style.left), 0);
  assert.strictEqual(parseFloat(seg(rightArm, 'cut-untreated').style.width), 30);
  assert.ok(rightArm.querySelector('.limb-track').getAttribute('title').includes('未包扎切割伤 30'));
  const rightLeg = box('右腿');
  assert.strictEqual(rightLeg.querySelector('.limb-warn').textContent, '<', 'missing >20 shows the < symbol');
  assert.ok(rightLeg.querySelector('.limb-warn').getAttribute('title').includes('缺失超过20点'));
  const mechanicalLeg = box('左腿');
  assert.strictEqual(mechanicalLeg.querySelector('.limb-warn'), null, 'prosthetic limbs show no wound symbol');
  assert.ok(seg(mechanicalLeg, 'cut-untreated'), 'prosthetic limb still shows untreated cut in red');
  const legend = d.querySelector('#statusContent .limb-legend').textContent.replace(/\s+/g, ' ');
  assert.ok(legend.includes('上方粗条：当前生命') && legend.includes('下方细条：伤势构成') && legend.includes('不是当前生命') && legend.includes('未包扎切割伤（红）') && legend.includes('已包扎切割伤（黄）') && legend.includes('钝伤（橙褐）') && legend.includes('旧伤未分类（灰）') && legend.includes('符号：< 缺失超过20点') && legend.includes('机械肢体不显示伤口符号'));

  // The battle unit cards reuse the same red/yellow segments.
  w.switchView('battle');
  const battleLeftArm = [...d.querySelectorAll('#battleContent .battle-unit.player .battle-limb')].find(b => b.querySelector('.bl-name').textContent === '左臂');
  assert.ok(battleLeftArm && battleLeftArm.querySelector('.cut-treated') && battleLeftArm.querySelector('.cut-untreated'), 'battle limb bar shows treated yellow and untreated red');
  assert.ok(!battleLeftArm.classList.contains('mechanical-race'), 'organic battle limb bar uses the fixed green fill');
  assert.strictEqual(parseFloat(battleLeftArm.querySelector('.bl-fill').style.width), 60, 'battle health fill shows only current health');
  assert.strictEqual(parseFloat(battleLeftArm.querySelector('.cut-treated').style.left), 0);
  assert.strictEqual(parseFloat(battleLeftArm.querySelector('.cut-treated').style.width), 20);
  assert.strictEqual(parseFloat(battleLeftArm.querySelector('.cut-untreated').style.left), 20);
  assert.strictEqual(parseFloat(battleLeftArm.querySelector('.cut-untreated').style.width), 20);

  // Regression for the abdominal bar: 4/100 health with a large untreated cut must not make the health bar look full.
  s = clone(w.ST.varMgr.getState());
  for (const p of w.KenshiCombat.PARTS) { s['身体部位状态'][p].value = 100; s['身体部位状态'][p].wounds = { cut: 0, blunt: 0, untyped: 0, treated: 0, stun: 0, splint: 0 }; }
  s['身体部位状态']['腹部'] = { value: 4, max: 100, status: '重伤', wounds: { cut: 90.0235, blunt: 5.2775, untyped: 0.699, treated: 2.6275, stun: 0, splint: 0 } };
  w.ST.varMgr.setState(s, true);
  w.switchView('status');
  const abdomen = [...d.querySelectorAll('#statusContent .limb-box')].find(b => b.querySelector('.limb-name').textContent.includes('腹部'));
  assert.strictEqual(parseFloat(abdomen.querySelector('.limb-fill').style.width), 4, '4/100 health renders as 4% current health, not 94%');
  assert.strictEqual(abdomen.querySelectorAll('.limb-track .cut-seg').length, 0);
  assert.ok(abdomen.querySelector('.wound-track'), 'injuries live in a separate injury-composition bar');
  const abdomenSeg = cls => abdomen.querySelector('.wound-track .' + cls);
  assert.strictEqual(parseFloat(abdomenSeg('cut-treated').style.left), 0);
  assert.strictEqual(parseFloat(abdomenSeg('cut-treated').style.width), 2.63);
  assert.strictEqual(parseFloat(abdomenSeg('cut-untreated').style.left), 2.63);
  assert.strictEqual(parseFloat(abdomenSeg('cut-untreated').style.width), 87.39);
  assert.strictEqual(parseFloat(abdomenSeg('injury-blunt').style.left), 90.02);
  assert.strictEqual(parseFloat(abdomenSeg('injury-blunt').style.width), 5.28);
  assert.strictEqual(parseFloat(abdomenSeg('injury-untyped').style.left), 95.3);
  assert.strictEqual(parseFloat(abdomenSeg('injury-untyped').style.width), 0.7);
  assert.ok(abdomen.querySelector('.wound-track').getAttribute('title').includes('不是当前生命'));
  assert.ok(!abdomen.querySelector('.limb-track').getAttribute('title').includes('000000'), 'tooltip formatting no longer leaks long float tails');
  assert.ok(abdomen.querySelector('.limb-track').getAttribute('title').includes('钝伤 5.28') && abdomen.querySelector('.limb-track').getAttribute('title').includes('旧伤未分类 0.70'));
  assert.strictEqual(abdomen.querySelector('.limb-warn').textContent, '<', 'the < warning still reflects >20 missing after counting bandaged amount');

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

  // Race colour: mechanical races (skeletons) use blue for both overall and per-limb current health.
  s = clone(w.ST.varMgr.getState());
  s['角色信息']['种族'] = '骨人';
  w.ST.varMgr.setState(s, true);
  w.switchView('status');
  const skeletonFills = [...d.querySelectorAll('#statusContent .limb-fill')];
  assert.strictEqual(skeletonFills.length, 7);
  assert.ok(skeletonFills.every(f => f.classList.contains('mechanical-race')), 'all skeleton limb bars use blue');
  assert.ok(d.querySelector('#statusContent .bar-fill.hp').classList.contains('mechanical-race'), 'skeleton overall health bar also uses blue');
  w.switchView('battle');
  const skeletonBattle = d.querySelector('#battleContent .battle-unit.player');
  assert.ok(skeletonBattle && skeletonBattle.querySelector('.battle-health-fill.mechanical-race'), 'skeleton battle overall health bar uses blue');
  const skeletonLimbs = [...skeletonBattle.querySelectorAll('.battle-limb')];
  assert.ok(skeletonLimbs.length === 7 && skeletonLimbs.every(b => b.classList.contains('mechanical-race') && b.querySelector('.bl-fill')), 'skeleton battle limb fills use blue');

  // Colour must be fixed by race, not by remaining-health tier or enemy side.
  const css = fs.readFileSync(path.join(root, 'css', 'style.css'), 'utf8');
  assert.ok(css.includes('.limb-fill { height: 100%; background: var(--green);') && css.includes('.limb-fill.mechanical-race { background: var(--blue); }'));
  assert.ok(css.includes('.battle-health-fill.mechanical-race') && !css.includes('.battle-unit.enemy .battle-health-fill'), 'enemy organic health is no longer a red override');
  assert.ok(!css.includes('.battle-limb.hurt .bl-fill') && !css.includes('.battle-limb.critical .bl-fill'), 'battle limb fills do not change with health tier');
  assert.deepStrictEqual(errs, [], 'no uncaught UI errors');
  dom.window.close();
  console.log('LIMB CUT BAR UI TESTS PASSED! - health bars show only current health in fixed green (mechanical races blue); a separate injury bar shows treated/untreated cut, blunt and untyped damage');
})().catch(err => { console.error(err); process.exit(1); });
