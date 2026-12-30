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
  assert.strictEqual(leftArm.querySelector('.wound-track'), null, 'the separate injury-composition bar is removed');
  assert.strictEqual(leftArm.querySelector('.cut-seg'), null, 'no colored injury segments remain');
  assert.strictEqual(parseFloat(leftArm.querySelector('.limb-fill').style.width), 60, 'the main health bar contains only current health');
  assert.ok(!leftArm.querySelector('.limb-fill').classList.contains('mechanical-race'), 'organic health bars use the fixed green fill');
  assert.ok(!d.querySelector('#statusContent .bar-fill.hp').classList.contains('mechanical-race'), 'organic overall health bar stays green');
  const leftArmRed = leftArm.querySelector('.untreated-cut-row');
  assert.ok(leftArmRed, 'status page shows the isolated red untreated-cut strip');
  assert.strictEqual(leftArmRed.querySelector('.untreated-cut-label').textContent, '未包扎切伤');
  assert.strictEqual(leftArmRed.querySelector('.untreated-cut-value').textContent, '20.00');
  assert.strictEqual(parseFloat(leftArmRed.querySelector('.untreated-cut-fill').style.width), 20, 'red strip width equals untreated cut as a share of max HP');
  assert.ok(leftArmRed.getAttribute('title').includes('未包扎切割伤 20.00') && leftArmRed.getAttribute('title').includes('不是当前生命'));
  assert.strictEqual(leftArm.querySelector('.limb-track .untreated-cut-row'), null, 'red strip is separate from the current-health bar');
  assert.strictEqual(box('头部').querySelector('.untreated-cut-row'), null, 'limbs without untreated cut have no red strip');
  const leftArmWounds = leftArm.querySelector('.limb-wounds').textContent;
  assert.ok(leftArmWounds.includes('切 40.00（未包扎 20.00 / 已包扎 20.00）'), 'status wound text explicitly splits cut damage into untreated and treated');
  assert.ok(leftArmWounds.includes('包扎'), 'bandage button remains next to the wound text');
  const rightArm = box('右臂');
  assert.strictEqual(rightArm.querySelector('.wound-track'), null);
  assert.strictEqual(parseFloat(rightArm.querySelector('.limb-fill').style.width), 70);
  assert.strictEqual(parseFloat(rightArm.querySelector('.untreated-cut-fill').style.width), 30, 'red strip shows untreated cut independently of current health');
  assert.ok(rightArm.querySelector('.limb-track').getAttribute('title').includes('未包扎切割伤 30'));
  const rightLeg = box('右腿');
  assert.strictEqual(rightLeg.querySelector('.limb-warn').textContent, '<', 'missing >20 shows the < symbol');
  assert.ok(rightLeg.querySelector('.limb-warn').getAttribute('title').includes('缺失超过20点'));
  const mechanicalLeg = box('左腿');
  assert.strictEqual(mechanicalLeg.querySelector('.limb-warn'), null, 'prosthetic limbs show no wound symbol');
  assert.ok(mechanicalLeg.querySelector('.limb-wounds').textContent.includes('切 50'), 'prosthetic limb still reports cut numbers in text');
  assert.strictEqual(mechanicalLeg.querySelector('.wound-track'), null);
  assert.strictEqual(parseFloat(mechanicalLeg.querySelector('.untreated-cut-fill').style.width), 50, 'prosthetic limbs keep their red untreated-cut strip');
  const legend = d.querySelector('#statusContent .limb-legend').textContent.replace(/\s+/g, ' ');
  assert.ok(legend.includes('当前生命（有机角色绿色；机械族/骨人蓝色）') && legend.includes('各部位的切、钝、已包扎、晕眩、夹板数值仍显示在下方文字行') && legend.includes('符号：< 缺失超过20点') && legend.includes('机械肢体不显示伤口符号'));
  assert.ok(!legend.includes('下方细条') && !legend.includes('伤势构成'), 'removed bar is no longer described by the legend');

  // Battle cards also show only the health bar; the former injury-composition strip is gone.
  w.switchView('battle');
  const battleLeftArm = [...d.querySelectorAll('#battleContent .battle-unit.player .battle-limb')].find(b => b.querySelector('.bl-name').textContent === '左臂');
  assert.ok(battleLeftArm, 'battle limb row exists');
  assert.strictEqual(battleLeftArm.querySelector('.wound-track'), null, 'battle cards have no injury-composition bar');
  assert.strictEqual(battleLeftArm.querySelector('.cut-seg'), null, 'battle cards have no cut segments');
  assert.ok(!battleLeftArm.classList.contains('mechanical-race'), 'organic battle limb bar uses the fixed green fill');
  assert.strictEqual(parseFloat(battleLeftArm.querySelector('.bl-fill').style.width), 60, 'battle health fill shows only current health');
  const battleLeftRed = battleLeftArm.querySelector('.bl-bleed.untreated-cut-row');
  assert.ok(battleLeftRed, 'battle cards show the red untreated-cut strip');
  assert.strictEqual(parseFloat(battleLeftRed.querySelector('.untreated-cut-fill').style.width), 20);
  assert.strictEqual(battleLeftRed.querySelector('.untreated-cut-value').textContent, '20.00');
  const battleWounds = battleLeftArm.querySelector('.bl-wounds');
  assert.ok(battleWounds, 'battle limb row restores visible wound numbers as text');
  assert.ok(battleWounds.textContent.includes('切 40.00（未包扎 20.00 / 已包扎 20.00）'), 'battle text shows total cut damage with untreated and treated amounts');
  assert.ok(!battleWounds.textContent.includes('钝 0.00') && !battleWounds.textContent.includes('晕眩 0.00'), 'battle wound text omits zero-value entries');
  const healthyBattleHead = [...d.querySelectorAll('#battleContent .battle-unit.player .battle-limb')].find(b => b.querySelector('.bl-name').textContent === '头部');
  assert.strictEqual(healthyBattleHead.querySelector('.bl-wounds'), null, 'healthy limbs do not add an empty wound text row');
  assert.strictEqual(healthyBattleHead.querySelector('.untreated-cut-row'), null, 'healthy battle limbs have no red strip');

  // Regression for the abdominal bar: 4/100 health with a large untreated cut must not make the health bar look full.
  s = clone(w.ST.varMgr.getState());
  for (const p of w.KenshiCombat.PARTS) { s['身体部位状态'][p].value = 100; s['身体部位状态'][p].wounds = { cut: 0, blunt: 0, untyped: 0, treated: 0, stun: 0, splint: 0 }; }
  s['身体部位状态']['腹部'] = { value: 4, max: 100, status: '重伤', wounds: { cut: 90.0235, blunt: 5.2775, untyped: 0.699, treated: 2.6275, stun: 0, splint: 0 } };
  w.ST.varMgr.setState(s, true);
  w.switchView('status');
  const abdomen = [...d.querySelectorAll('#statusContent .limb-box')].find(b => b.querySelector('.limb-name').textContent.includes('腹部'));
  assert.strictEqual(parseFloat(abdomen.querySelector('.limb-fill').style.width), 4, '4/100 health renders as 4% current health, not 94%');
  assert.strictEqual(abdomen.querySelector('.wound-track'), null, 'no injury-composition bar remains');
  assert.strictEqual(abdomen.querySelector('.cut-seg'), null, 'no colored injury segments remain');
  const abdomenRed = abdomen.querySelector('.untreated-cut-row');
  assert.ok(abdomenRed, 'abdomen shows the isolated red untreated-cut strip');
  assert.strictEqual(parseFloat(abdomenRed.querySelector('.untreated-cut-fill').style.width), 87.39, 'red strip shows untreated cut proportion, not current health or total cut');
  assert.strictEqual(abdomenRed.querySelector('.untreated-cut-value').textContent, '87.39');
  assert.ok(abdomenRed.getAttribute('title').includes('占最大生命 87.39%') && abdomenRed.getAttribute('title').includes('不是当前生命'));
  assert.ok(abdomen.querySelector('.limb-wounds').textContent.includes('切 90.02（未包扎 87.39 / 已包扎 2.63）') && abdomen.querySelector('.limb-wounds').textContent.includes('钝 5.28') && abdomen.querySelector('.limb-wounds').textContent.includes('旧伤未分类 0.70'), 'wound ledger text still gives cut, blunt, treated and untyped amounts');
  assert.ok(!abdomen.querySelector('.limb-track').getAttribute('title').includes('000000'), 'tooltip formatting no longer leaks long float tails');
  assert.ok(abdomen.querySelector('.limb-track').getAttribute('title').includes('钝伤 5.28') && abdomen.querySelector('.limb-track').getAttribute('title').includes('旧伤未分类 0.70'));
  assert.strictEqual(abdomen.querySelector('.limb-warn').textContent, '<', 'the < warning still reflects >20 missing after counting bandaged amount');
  w.switchView('battle');
  const abdomenBattle = [...d.querySelectorAll('#battleContent .battle-unit.player .battle-limb')].find(b => b.querySelector('.bl-name').textContent === '腹部');
  assert.strictEqual(parseFloat(abdomenBattle.querySelector('.bl-fill').style.width), 4, 'battle health fill stays at 4% for 4/100 health');
  const abdomenBattleRed = abdomenBattle.querySelector('.bl-bleed.untreated-cut-row');
  assert.ok(abdomenBattleRed && parseFloat(abdomenBattleRed.querySelector('.untreated-cut-fill').style.width) === 87.39, 'battle red strip matches the untreated cut proportion without enlarging the health fill');
  const abdomenBattleWounds = abdomenBattle.querySelector('.bl-wounds');
  assert.ok(abdomenBattleWounds, 'damaged abdomen shows wound text on the battle card');
  assert.ok(abdomenBattleWounds.textContent.includes('切 90.02（未包扎 87.39 / 已包扎 2.63）') && abdomenBattleWounds.textContent.includes('钝 5.28') && abdomenBattleWounds.textContent.includes('旧伤未分类 0.70'), 'battle text shows the same cut breakdown plus non-zero blunt and untyped damage');
  assert.ok(!abdomenBattleWounds.textContent.includes('晕眩') && !abdomenBattleWounds.textContent.includes('夹板'), 'battle text omits zero stun and splint entries');

  // Non-zero stun and splint are shown when present on a battle limb.
  s = clone(w.ST.varMgr.getState());
  s['身体部位状态']['右腿'] = { value: 79, max: 100, status: '受伤', wounds: { cut: 21, blunt: 0, untyped: 0, treated: 0, stun: 1.25, splint: 0.4 } };
  w.ST.varMgr.setState(s, true);
  w.switchView('battle');
  const rightLegBattle = [...d.querySelectorAll('#battleContent .battle-unit.player .battle-limb')].find(b => b.querySelector('.bl-name').textContent === '右腿');
  assert.ok(rightLegBattle.querySelector('.bl-wounds') && rightLegBattle.querySelector('.bl-wounds').textContent.includes('切 21.00（未包扎 21.00 / 已包扎 0.00）') && rightLegBattle.querySelector('.bl-wounds').textContent.includes('晕眩 1.25') && rightLegBattle.querySelector('.bl-wounds').textContent.includes('夹板 0.40'), 'battle wound text includes non-zero cut, stun and splint values');
  assert.strictEqual(parseFloat(rightLegBattle.querySelector('.untreated-cut-fill').style.width), 21, 'battle red strip also uses untreated cut share');

  // A fully treated cut has no untreated damage and therefore no red strip.
  s = clone(w.ST.varMgr.getState());
  s['身体部位状态']['右腿'].wounds = { cut: 21, blunt: 0, untyped: 0, treated: 21, stun: 0, splint: 0 };
  w.ST.varMgr.setState(s, true);
  w.switchView('status');
  const treatedLeg = [...d.querySelectorAll('#statusContent .limb-box')].find(b => b.querySelector('.limb-name').textContent.includes('右腿'));
  assert.strictEqual(treatedLeg.querySelector('.untreated-cut-row'), null, 'fully treated cut has no red strip');
  assert.ok(treatedLeg.querySelector('.limb-wounds').textContent.includes('切 21.00（未包扎 0.00 / 已包扎 21.00）'), 'treated cut remains readable in the wound text');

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
  const severeHeadRed = severBox('头部').querySelector('.untreated-cut-row');
  assert.ok(severeHeadRed && parseFloat(severeHeadRed.querySelector('.untreated-cut-fill').style.width) === 100, 'red strip is capped at a full bar when untreated cut exceeds max health');
  assert.ok(severeHeadRed.getAttribute('title').includes('占最大生命 105.00%') && severeHeadRed.getAttribute('title').includes('红条按满格显示'));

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
  const skeletonAbdomen = skeletonLimbs.find(b => b.querySelector('.bl-name').textContent === '腹部');
  assert.ok(skeletonAbdomen.querySelector('.bl-bleed .untreated-cut-fill'), 'skeleton battle row still shows the red untreated-cut strip alongside the blue health fill');

  // Colour must be fixed by race, not by remaining-health tier or enemy side.
  const css = fs.readFileSync(path.join(root, 'css', 'style.css'), 'utf8');
  const app = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');
  assert.ok(css.includes('.limb-fill { height: 100%; background: var(--green);') && css.includes('.limb-fill.mechanical-race { background: var(--blue); }'));
  assert.ok(css.includes('.bl-wounds { grid-column: 1 / -1; font-size: .6rem;') && css.includes('.limb-wounds { font-size: 0.62rem;') && app.includes('woundLedgerText'), 'wound text rows are styled on both the status page and battle cards');
  assert.ok(css.includes('.untreated-cut-fill { height: 100%; background: var(--red); }') && css.includes('.bl-bleed { grid-column: 1 / -1;') && css.includes('.bl-bleed + .bl-wounds { grid-row: 4; }') && app.includes('untreatedCutBarHtml'), 'the isolated red untreated-cut strip is styled on both the status page and battle cards');
  assert.ok(css.includes('.battle-health-fill.mechanical-race') && !css.includes('.battle-unit.enemy .battle-health-fill'), 'enemy organic health is no longer a red override');
  assert.ok(!css.includes('.battle-limb.hurt .bl-fill') && !css.includes('.battle-limb.critical .bl-fill'), 'battle limb fills do not change with health tier');
  assert.ok(!css.includes('.wound-track') && !css.includes('.cut-seg') && !css.includes('swatch-untreated-cut') && !css.includes('swatch-treated-cut') && !css.includes('swatch-blunt') && !css.includes('swatch-untyped') && !css.includes('swatch-other'), 'obsolete injury-composition bar styles and swatches are removed');
  assert.ok(!app.includes('wound-track') && !app.includes('cut-seg') && !app.includes('injuryBreakdownBarHtml'), 'the injury-composition bar is removed from status and battle rendering');
  assert.deepStrictEqual(errs, [], 'no uncaught UI errors');
  dom.window.close();
  console.log('LIMB HEALTH UI TESTS PASSED! - fixed-colour current-health bars (organic green, mechanical races blue) stay separate from the red untreated-cut strip; status and battle cards show cut damage text, warning symbols and bandaging');
})().catch(err => { console.error(err); process.exit(1); });
