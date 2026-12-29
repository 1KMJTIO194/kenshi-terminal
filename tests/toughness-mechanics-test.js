const assert = require('assert');
const path = require('path');
const root = path.join(__dirname, '..');
const M = require(path.join(root, 'js', 'kenshi-medical.js'));
const C = require(path.join(root, 'js', 'kenshi-combat.js'));
const MVU = require(path.join(root, 'js', 'kenshi-mvu.js'));
const T = require(path.join(root, 'js', 'kenshi-thievery.js'));
const clone = x => JSON.parse(JSON.stringify(x));
const close = (a, b, eps = 1e-9, msg = '') => assert.ok(Math.abs(a - b) <= eps, (msg || 'close') + ': ' + a + ' vs ' + b);

function state(toughness, opts) {
  opts = opts || {};
  return {
    '角色信息': { '种族': '绿原之子', '时间': '2026年12月28日 13:00' },
    '属性与技能': { '基础属性': { '韧性': { value: toughness } }, '科学技能': { '战地医生': { value: 0 } } },
    '装备状态': { '机械假肢': opts.prosthetic ? { '左臂': 'KLR系列臂' } : {} },
    '生命状态': { '身体状态': '受伤' },
    '身体部位状态': { '左臂': { value: opts.value === undefined ? 50 : opts.value, max: 100, status: opts.status || '受伤', wounds: { cut: opts.cut === undefined ? 50 : opts.cut, blunt: 0, untyped: 0, treated: opts.treated || 0, stun: 0, splint: 0 } } },
    '物品栏': []
  };
}
function advance(s, minutes) {
  const n = clone(s);
  n['角色信息']['时间'] = M.formatTimeMinutes(M.parseTimeMinutes(n['角色信息']['时间']) + minutes);
  return M.applyTimePassage(s, n);
}

// 1. Supplied exact derived values: DR capped at ±65%, KO line floor -85, wound D no clamp.
close(C.damageResistanceFor(0), -0.65); close(C.damageResistanceFor(25), -0.325); close(C.damageResistanceFor(50), 0);
close(C.damageResistanceFor(75), 0.325); close(C.damageResistanceFor(100), 0.65);
assert.strictEqual(C.damageResistanceFor(150), 0.65, 'damage resistance remains capped at +65%');
close(C.vitalCollapseThreshold(0), -10); close(C.vitalCollapseThreshold(40), -40); close(C.vitalCollapseThreshold(60), -55);
close(C.vitalCollapseThreshold(100), -85); assert.strictEqual(C.vitalCollapseThreshold(140), -85, 'KO point floor is -85');
close(M.woundDegenerationSpeed(0), 1.7, 1e-12); close(M.woundDegenerationSpeed(100), 0.03, 1e-12);
close(M.woundDegenerationSpeed(102), -0.0034, 1e-12); close(M.woundDegenerationSpeed(150), -0.805, 1e-12);
assert.ok(M.woundDegenerationSpeed(101) > 0 && M.woundDegenerationSpeed(102) < 0, 'negative wound degeneration starts above 101 toughness');

// 2. Martial Arts damage already uses 0.8*Toughness in its base formula.
const martial = t => C.rawMartialDamageParts({ race: '绿原之子', skills: { '武术': 35 }, attributes: { '力量': 20, '韧性': t } }, { race: '绿原之子' });
const m20 = martial(20), m80 = martial(80);
assert.ok(m80.raw > m20.raw && m80.cut > m20.cut && m80.blunt > m20.blunt, 'toughness increases martial arts damage');
close(m80.raw - m20.raw, (0.25 + 0.0075 * 35) * 0.8 * 60, 1e-9);

// 3. KO point in MVU limb parsing: toughness 0 must not fall back to 50.
for (const part of ['头部', '躯干', '腹部']) {
  assert.strictEqual(C.getLimbStatus(-9.99, 100, part, 0), '重伤');
  assert.strictEqual(C.getLimbStatus(-10, 100, part, 0), '昏迷');
  assert.strictEqual(MVU.getLimbStatus(-9.99, 100, part, 0), '重伤', 'MVU toughness 0 keeps conscious above -10');
  assert.strictEqual(MVU.getLimbStatus(-10, 100, part, 0), '昏迷', 'MVU toughness 0 collapses at -10');
  assert.strictEqual(MVU.getLimbStatus(-47.5, 100, part, undefined), '昏迷', 'missing toughness still defaults to 50');
  assert.strictEqual(MVU.getLimbStatus(-84.99, 100, part, 100), '重伤');
  assert.strictEqual(MVU.getLimbStatus(-85, 100, part, 100), '昏迷');
  assert.strictEqual(MVU.getLimbStatus(-85, 100, part, 150), '昏迷', 'KO line is capped at -85');
  assert.strictEqual(MVU.getLimbStatus(-84.99, 100, part, 150), '重伤');
}

// 4. Negative wound degeneration self-heals untreated cut and missing HP, with hard limits.
const high = state(150, { value: 50, cut: 50 });
const beforeHigh = clone(high);
const healed = advance(high, 1);
const hl = healed['身体部位状态']['左臂'];
close(hl.value, 50.0078, 1e-9, 'toughness 150 heals self-inflicted wound HP');
close(hl.wounds.cut, 49.9922, 1e-9, 'negative D reduces untreated cut');
assert.strictEqual(hl.wounds.treated, 0);
assert.deepStrictEqual(high, beforeHigh, 'input state is not mutated');
let record = healed['医疗记录'].slice(-1)[0];
assert.strictEqual(record['操作'], '伤口自愈');
assert.strictEqual(record['恶化损失'], 0);
assert.ok(record['自愈恢复'] > 0);

const tiny = advance(state(102, { value: 50, cut: 50 }), 60);
assert.ok(tiny['身体部位状态']['左臂'].value > 50 && tiny['身体部位状态']['左臂'].wounds.cut < 50, 'toughness 102 already has negative D');
assert.ok(tiny['身体部位状态']['左臂'].value < 50.01, 'negative degeneration is tiny just above the zero crossing');
const stillHurts = advance(state(101, { value: 50, cut: 50 }), 60);
assert.ok(stillHurts['身体部位状态']['左臂'].value < 50 && stillHurts['身体部位状态']['左臂'].wounds.cut > 50, 'toughness 101 still has positive degeneration');
assert.ok(stillHurts['医疗记录'].slice(-1)[0]['恶化损失'] > 0);

const capped = advance(state(150, { value: 10, cut: 20 }), 5000);
const cl = capped['身体部位状态']['左臂'];
close(cl.value, 30, 1e-9, 'self-healing cannot consume more than untreated cut');
assert.strictEqual(cl.wounds.cut, 0);
assert.strictEqual(cl.status, '受伤');
const cappedRecord = capped['医疗记录'].slice(-1)[0];
assert.strictEqual(cappedRecord['自愈恢复'], 20);

const disabled = advance(state(150, { value: 0, cut: 100, status: '残废' }), 200);
assert.strictEqual(disabled['身体部位状态']['左臂'].status, '重伤', 'positive HP restores the derived limb status');

// Mechanical parts and already-dead/amputated parts never use organic negative degeneration.
const mech = advance(state(150, { value: 50, cut: 50, prosthetic: true }), 60);
assert.strictEqual(mech['身体部位状态']['左臂'].value, 50);
assert.strictEqual(mech['身体部位状态']['左臂'].wounds.cut, 50);
const deadPart = advance(state(150, { value: -100.5, cut: 200 }), 60);
assert.strictEqual(deadPart['身体部位状态']['左臂'].value, -100.5);
assert.strictEqual(deadPart['身体部位状态']['左臂'].wounds.cut, 200);

// 5. Assassination target defense: only the higher of target toughness and assassination is used.
assert.strictEqual(T.targetDefense({ attributes: { '韧性': 10 }, skills: { '暗杀': 2, '偷窃': 20, '潜行': 100, '近战防御': 20 } }), 10);
assert.strictEqual(T.targetDefense({ attributes: { '韧性': 3 }, skills: { '暗杀': 25, '偷窃': 1, '潜行': 100, '近战防御': 1 } }), 25);
assert.strictEqual(T.targetDefense({ attributes: { '韧性': 4 }, skills: { '暗杀': 2, '偷窃': 100, '潜行': 100, '近战防御': 100 } }), 4, 'unrelated target skills do not change assassination defense');
const lowT = T.assassinationChance({ '属性与技能': {}, '生命状态': { '饱食度': '250/250' } }, { attributes: { '韧性': 5 }, skills: { '暗杀': 5 } }, null);
const highT = T.assassinationChance({ '属性与技能': {}, '生命状态': { '饱食度': '250/250' } }, { attributes: { '韧性': 35 }, skills: { '暗杀': 5 } }, null);
assert.ok(highT.chance < lowT.chance, 'higher target toughness lowers assassination chance');

console.log('TOUGHNESS MECHANICS TESTS PASSED! - DR/KO/wound formulas, negative degeneration self-heal and caps, toughness 0 KO parsing, martial damage and assassination defense');
