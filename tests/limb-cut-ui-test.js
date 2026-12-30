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
  assert.ok(!leftArm.querySelector('.limb-fill').classList.contains('mechanical-race'), 'organic health bars use the fixed green fill');
  assert.ok(!d.querySelector('#statusContent .bar-fill.hp').classList.contains('mechanical-race'), 'organic overall health bar stays green');
  const legend = d.querySelector('#statusContent .limb-legend').textContent.replace(/\s+/g, ' ');
  assert.ok(legend.includes('当前生命（有机角色绿色；机械族/骨人蓝色）') && legend.includes('未包扎切割伤（红）') && legend.includes('已包扎切割伤（黄）') && legend.includes('符号：< 缺失超过20点') && legend.includes('机械肢体不显示伤口符号'));

  // The battle unit cards reuse the same red/yellow segments.
  w.switchView('battle');
  const battleLeftArm = [...d.querySelectorAll('#battleContent .battle-unit.player .battle-limb')].find(b => b.querySelector('.bl-name').textContent === '左臂');
  assert.ok(battleLeftArm && battleLeftArm.querySelector('.cut-treated') && battleLeftArm.querySelector('.cut-untreated'), 'battle limb bar shows treated yellow and untreated red');
  assert.strictEqual(parseFloat(battleLeftArm.querySelector('.cut-treated').style.width), 20);
  assert.strictEqual(parseFloat(battleLeftArm.querySelector('.cut-untreated').style.width), 20);
  assert.ok(!battleLeftArm.classList.contains('mechanical-race'), 'organic battle limb bars use the fixed green fill');

  // Rollback regression: the abdominal scenario again overlays red untreated and yellow treated cut inside the same bar.
  s = clone(w.ST.varMgr.getState());
  for (const p of w.KenshiCombat.PARTS) { s['身体部位状态'][p].value = 100; s['身体部位状态'][p].wounds = { cut: 0, blunt: 0, untyped: 0, treated: 0, stun: 0, splint: 0 }; }
  s['身体部位状态']['腹部'] = { value: 4, max: 100, status: '重伤', wounds: { cut: 90.0235, blunt: 5.2775, untyped: 0.699, treated: 2.6275, stun: 0, splint: 0 } };
  w.ST.varMgr.setState(s, true);
  w.switchView('status');
  const abdomen = [...d.querySelectorAll('#statusContent .limb-box')].find(b => b.querySelector('.limb-name').textContent.includes('腹部'));
  assert.strictEqual(parseFloat(abdomen.querySelector('.limb-fill').style.width), 4, '4/100 health fills the green health bar to 4%');
  assert.ok(abdomen.querySelector('.limb-fill').classList.contains('limb-fill') && !abdomen.querySelector('.limb-fill').classList.contains('mechanical-race'));
  assert.strictEqual(abdomen.querySelector('.untreated-cut-row'), null, 'the separate v0.90 red strip is gone');
  assert.strictEqual(abdomen.querySelector('.wound-track'), null, 'the separate injury-composition bar is gone');
  assert.strictEqual(abdomen.querySelector('.bl-wounds'), null);
  const abdomenTreated = abdomen.querySelector('.limb-track .cut-seg.cut-treated');
  const abdomenUntreated = abdomen.querySelector('.limb-track .cut-seg.cut-untreated');
  assert.ok(abdomenTreated && abdomenUntreated, 'abdominal cut damage is drawn inside the health bar again');
  assert.strictEqual(parseFloat(abdomenTreated.style.left), 4);
  assert.strictEqual(parseFloat(abdomenTreated.style.width), 2.63);
  assert.strictEqual(parseFloat(abdomenUntreated.style.left), 6.63);
  assert.strictEqual(parseFloat(abdomenUntreated.style.width), 87.39);
  assert.ok(abdomenUntreated.getAttribute('title').includes('未包扎切割伤 87.39'));
  assert.ok(abdomen.querySelector('.limb-wounds').textContent.includes('切 90.02') && abdomen.querySelector('.limb-wounds').textContent.includes('已包扎 2.63') && abdomen.querySelector('.limb-wounds').textContent.includes('旧伤未分类 0.7'), 'original wound ledger text row is restored');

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

  // Race colour: mechanical races (skeletons) use blue for the overall and per-limb health fills, while cut segments stay red/yellow.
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
  assert.ok(skeletonAbdomen.querySelector('.cut-untreated'), 'skeleton limb still shows red untreated-cut overlay alongside the blue health fill');

  // The restored UI must not contain any of the v0.86-v0.90 split bars, pure-text battle rows or isolated red strip.
  const css = fs.readFileSync(path.join(root, 'css', 'style.css'), 'utf8');
  const app = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');
  assert.ok(css.includes('.limb-fill { height: 100%; background: var(--green);') && css.includes('.limb-fill.mechanical-race { background: var(--blue); }'));
  assert.ok(css.includes('.bar-fill.hp.mechanical-race') && css.includes('.battle-health-fill.mechanical-race') && !css.includes('.battle-unit.enemy .battle-health-fill'), 'mechanical health fills use blue and enemy organic health is no longer red');
  assert.ok(!css.includes('.battle-limb.hurt .bl-fill') && !css.includes('.battle-limb.critical .bl-fill'), 'battle limb health fills no longer change with health tier');
  assert.ok(css.includes('.cut-seg.cut-treated { background: var(--yellow); }') && css.includes('.cut-seg.cut-untreated { background: var(--red); }'), 'the original red/yellow cut segment styles are restored');
  assert.ok(!css.includes('.wound-track') && !css.includes('.untreated-cut-row') && !css.includes('.bl-wounds') && !css.includes('.bl-bleed'), 'v0.86-v0.90 extra bars and rows are removed');
  assert.ok(!app.includes('woundLedgerText') && !app.includes('untreatedCutBarHtml') && !app.includes('injuryBreakdownBarHtml'), 'v0.86-v0.90 wound display helpers are removed');
  assert.deepStrictEqual(errs, [], 'no uncaught UI errors');
  dom.window.close();
  console.log('LIMB CUT BAR UI TESTS PASSED! - restored v0.85 in-bar red/yellow cut segments, wound text, warning symbols and battle cards; current-health fills are fixed green (organic) or blue (skeletons)');
})().catch(err => { console.error(err); process.exit(1); });
