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
  const leftArm = box('左臂');
  assert.strictEqual(leftArm.querySelector('.cut-seg'), null, 'cut segments are no longer drawn inside the status health bar');
  assert.strictEqual(leftArm.querySelectorAll('.limb-track > *').length, 2, 'the health bar contains only the current-health fill and value overlay');
  assert.strictEqual(parseFloat(leftArm.querySelector('.limb-fill').style.width), 60);
  assert.ok(!leftArm.querySelector('.limb-fill').classList.contains('mechanical-race'), 'organic health bars use the fixed green fill');
  const leftWounds = leftArm.querySelector('.limb-wounds');
  assert.ok(leftWounds.textContent.includes('切 40.00（未包扎 20.00 / 已包扎 20.00）'), 'status text splits cut damage into untreated and treated amounts');
  assert.ok(leftWounds.querySelector('.wound-untreated').textContent.includes('未包扎 20.00'), 'untreated cut amount is red text');
  assert.ok(leftWounds.querySelector('.wound-treated').textContent.includes('已包扎 20.00'), 'treated cut amount is yellow text');
  assert.ok(!d.querySelector('#statusContent .bar-fill.hp').classList.contains('mechanical-race'), 'organic overall health bar stays green');
  const rightArm = box('右臂');
  assert.strictEqual(rightArm.querySelector('.cut-seg'), null);
  assert.strictEqual(parseFloat(rightArm.querySelector('.limb-fill').style.width), 70);
  assert.ok(rightArm.querySelector('.limb-wounds').textContent.includes('切 30.00（未包扎 30.00 / 已包扎 0.00）'));
  assert.ok(rightArm.querySelector('.limb-track').getAttribute('title').includes('未包扎切割伤 30'));
  const rightLeg = box('右腿');
  assert.strictEqual(rightLeg.querySelector('.limb-warn').textContent, '<', 'missing >20 shows the < symbol');
  assert.ok(rightLeg.querySelector('.limb-warn').getAttribute('title').includes('缺失超过20点'));
  const mechanicalLeg = box('左腿');
  assert.strictEqual(mechanicalLeg.querySelector('.limb-warn'), null, 'prosthetic limbs show no wound symbol');
  assert.strictEqual(mechanicalLeg.querySelector('.cut-seg'), null);
  assert.ok(mechanicalLeg.querySelector('.limb-wounds .wound-untreated').textContent.includes('未包扎 50.00'), 'prosthetic limb still reports untreated cut as red text');
  const legend = d.querySelector('#statusContent .limb-legend').textContent.replace(/\s+/g, ' ');
  assert.ok(legend.includes('当前生命（有机角色绿色；机械族/骨人蓝色）') && legend.includes('未包扎切割伤（红字）') && legend.includes('已包扎切割伤（黄字）') && legend.includes('各部位伤口数值见下方文字行') && legend.includes('符号：< 缺失超过20点') && legend.includes('机械肢体不显示伤口符号'));

  // Battle cards use the same text ledger, with the health bar showing only the fixed green/blue current-health fill.
  w.switchView('battle');
  const battleLeftArm = [...d.querySelectorAll('#battleContent .battle-unit.player .battle-limb')].find(b => b.querySelector('.bl-name').textContent === '左臂');
  assert.ok(battleLeftArm, 'battle limb row exists');
  assert.strictEqual(battleLeftArm.querySelector('.cut-seg'), null, 'cut segments are no longer drawn inside the battle health bar');
  assert.strictEqual(parseFloat(battleLeftArm.querySelector('.bl-fill').style.width), 60, 'battle health fill shows only current health');
  assert.ok(!battleLeftArm.classList.contains('mechanical-race'), 'organic battle limb bars use the fixed green fill');
  const battleLeftWounds = battleLeftArm.querySelector('.bl-wounds');
  assert.ok(battleLeftWounds, 'battle cards show wound numbers as text');
  assert.ok(battleLeftWounds.textContent.includes('切 40.00（未包扎 20.00 / 已包扎 20.00）'), 'battle text shows total cut damage with untreated and treated amounts');
  assert.ok(battleLeftWounds.querySelector('.wound-untreated') && battleLeftWounds.querySelector('.wound-treated'), 'battle cut amounts keep red untreated and yellow treated text');
  assert.ok(!battleLeftWounds.textContent.includes('钝 0.00') && !battleLeftWounds.textContent.includes('晕眩 0.00'), 'battle wound text omits zero-value entries');
  const healthyBattleHead = [...d.querySelectorAll('#battleContent .battle-unit.player .battle-limb')].find(b => b.querySelector('.bl-name').textContent === '头部');
  assert.strictEqual(healthyBattleHead.querySelector('.bl-wounds'), null, 'healthy battle limbs do not add an empty wound text row');
  assert.ok(!d.querySelector('#battleContent .battle-health-fill').classList.contains('mechanical-race'), 'organic battle overall health bar stays green');

  // Abdominal scenario: the health bar stays 4% green, while wound amounts remain readable as text without any colored segments or extra bars.
  s = clone(w.ST.varMgr.getState());
  for (const p of w.KenshiCombat.PARTS) { s['身体部位状态'][p].value = 100; s['身体部位状态'][p].wounds = { cut: 0, blunt: 0, untyped: 0, treated: 0, stun: 0, splint: 0 }; }
  s['身体部位状态']['腹部'] = { value: 4, max: 100, status: '重伤', wounds: { cut: 90.0235, blunt: 5.2775, untyped: 0.699, treated: 2.6275, stun: 0, splint: 0 } };
  w.ST.varMgr.setState(s, true);
  w.switchView('status');
  const abdomen = [...d.querySelectorAll('#statusContent .limb-box')].find(b => b.querySelector('.limb-name').textContent.includes('腹部'));
  assert.strictEqual(parseFloat(abdomen.querySelector('.limb-fill').style.width), 4, '4/100 health renders as 4% current health');
  assert.strictEqual(abdomen.querySelector('.cut-seg'), null, 'no cut segments overlay the abdominal health bar');
  assert.ok(!abdomen.querySelector('.limb-fill').classList.contains('mechanical-race'));
  assert.strictEqual(abdomen.querySelector('.untreated-cut-row'), null, 'no isolated red strip is added');
  const abdomenWounds = abdomen.querySelector('.limb-wounds');
  assert.ok(abdomenWounds.textContent.includes('切 90.02（未包扎 87.39 / 已包扎 2.63）') && abdomenWounds.textContent.includes('钝 5.28') && abdomenWounds.textContent.includes('旧伤未分类 0.70'), 'status text shows cut breakdown, blunt and untyped amounts');
  assert.ok(abdomenWounds.querySelector('.wound-untreated').textContent.includes('未包扎 87.39') && abdomenWounds.querySelector('.wound-treated').textContent.includes('已包扎 2.63'));
  assert.strictEqual(abdomen.querySelector('.limb-warn').textContent, '<', 'the < warning still reflects >20 missing after counting bandaged amount');
  w.switchView('battle');
  const abdomenBattle = [...d.querySelectorAll('#battleContent .battle-unit.player .battle-limb')].find(b => b.querySelector('.bl-name').textContent === '腹部');
  assert.strictEqual(parseFloat(abdomenBattle.querySelector('.bl-fill').style.width), 4, 'battle health fill stays at 4% for 4/100 health');
  assert.strictEqual(abdomenBattle.querySelector('.cut-seg'), null, 'no cut segments in the battle card');
  const abdomenBattleWounds = abdomenBattle.querySelector('.bl-wounds');
  assert.ok(abdomenBattleWounds && abdomenBattleWounds.textContent.includes('切 90.02（未包扎 87.39 / 已包扎 2.63）') && abdomenBattleWounds.textContent.includes('钝 5.28') && abdomenBattleWounds.textContent.includes('旧伤未分类 0.70'), 'battle text shows the same cut breakdown plus non-zero blunt and untyped damage');
  assert.ok(!abdomenBattleWounds.textContent.includes('晕眩') && !abdomenBattleWounds.textContent.includes('夹板'), 'battle text omits zero stun and splint entries');

  // Non-zero stun and splint are shown when present on a battle limb.
  s = clone(w.ST.varMgr.getState());
  s['身体部位状态']['右腿'] = { value: 79, max: 100, status: '受伤', wounds: { cut: 21, blunt: 0, untyped: 0, treated: 0, stun: 1.25, splint: 0.4 } };
  w.ST.varMgr.setState(s, true);
  w.switchView('battle');
  const rightLegBattle = [...d.querySelectorAll('#battleContent .battle-unit.player .battle-limb')].find(b => b.querySelector('.bl-name').textContent === '右腿');
  assert.ok(rightLegBattle.querySelector('.bl-wounds').textContent.includes('切 21.00（未包扎 21.00 / 已包扎 0.00）') && rightLegBattle.querySelector('.bl-wounds').textContent.includes('晕眩 1.25') && rightLegBattle.querySelector('.bl-wounds').textContent.includes('夹板 0.40'), 'battle wound text includes non-zero cut, stun and splint values');
  assert.strictEqual(rightLegBattle.querySelector('.cut-seg'), null);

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

  // Race colour: mechanical races (skeletons) use blue health fills; wound text stays present and the bars contain no injury colour.
  s = clone(w.ST.varMgr.getState());
  s['角色信息']['种族'] = '骨人';
  w.ST.varMgr.setState(s, true);
  w.switchView('status');
  const skeletonFills = [...d.querySelectorAll('#statusContent .limb-fill')];
  assert.strictEqual(skeletonFills.length, 7);
  assert.ok(skeletonFills.every(f => f.classList.contains('mechanical-race')), 'all skeleton limb health fills use blue');
  assert.ok(d.querySelector('#statusContent .bar-fill.hp').classList.contains('mechanical-race'), 'skeleton overall health bar also uses blue');
  w.switchView('battle');
  const skeletonBattle = d.querySelector('#battleContent .battle-unit.player');
  assert.ok(skeletonBattle && skeletonBattle.querySelector('.battle-health-fill.mechanical-race'), 'skeleton battle overall health bar uses blue');
  const skeletonLimbs = [...skeletonBattle.querySelectorAll('.battle-limb')];
  assert.ok(skeletonLimbs.length === 7 && skeletonLimbs.every(b => b.classList.contains('mechanical-race') && b.querySelector('.bl-fill')), 'skeleton battle limb health fills use blue');
  const skeletonAbdomen = skeletonLimbs.find(b => b.querySelector('.bl-name').textContent === '腹部');
  assert.ok(skeletonAbdomen.querySelector('.cut-seg') === null, 'skeleton battle limb bars contain no injury colour segments');
  assert.ok(skeletonAbdomen.querySelector('.bl-wounds .wound-untreated'), 'skeleton limb still reports untreated cut as red text');

  // The health bars must be fixed-colour only; colored cut text remains outside the bars.
  const css = fs.readFileSync(path.join(root, 'css', 'style.css'), 'utf8');
  const app = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');
  assert.ok(css.includes('.limb-fill { height: 100%; background: var(--green);') && css.includes('.limb-fill.mechanical-race { background: var(--blue); }'));
  assert.ok(css.includes('.bar-fill.hp.mechanical-race') && css.includes('.battle-health-fill.mechanical-race') && !css.includes('.battle-unit.enemy .battle-health-fill'), 'mechanical health fills use blue and enemy organic health is no longer red');
  assert.ok(!css.includes('.battle-limb.hurt .bl-fill') && !css.includes('.battle-limb.critical .bl-fill'), 'battle limb health fills do not change with health tier');
  assert.ok(css.includes('.bl-wounds { grid-column: 1 / -1; grid-row: 3;') && css.includes('.limb-wounds { font-size: 0.62rem;') && css.includes('.wound-untreated { color: var(--red); }') && css.includes('.wound-treated { color: var(--yellow); }'), 'wound text rows use red untreated and yellow treated text outside the bars');
  assert.ok(!css.includes('.cut-seg') && !css.includes('.wound-track') && !css.includes('.untreated-cut-row') && !css.includes('.bl-bleed'), 'no injury segment, separate injury bar or isolated red strip remains');
  assert.ok(app.includes('woundLedgerHtml') && !app.includes('cutDamageBarHtml') && !app.includes('untreatedCutBarHtml') && !app.includes('injuryBreakdownBarHtml') && !app.includes('cut-seg'), 'health bars no longer render injury segments; wound display is text-only');
  assert.deepStrictEqual(errs, [], 'no uncaught UI errors');
  dom.window.close();
  console.log('LIMB HEALTH UI TESTS PASSED! - health bars contain only current health in fixed green (organic) or blue (skeletons); cut damage is shown as red untreated / yellow treated text in status and battle cards, with no injury segments or extra bars');
})().catch(err => { console.error(err); process.exit(1); });
