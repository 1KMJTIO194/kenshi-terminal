const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const I = require(path.join(root, 'js', 'kenshi-injury.js'));
const C = require(path.join(root, 'js', 'kenshi-combat.js'));
const D = require(path.join(root, 'js', 'kenshi-combat-data.js'));
const Skills = require(path.join(root, 'js', 'kenshi-skills.js'));
const T = require(path.join(root, 'js', 'kenshi-thievery.js'));
const app = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');
const combatSrc = fs.readFileSync(path.join(root, 'js', 'kenshi-combat.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'css', 'style.css'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const close = (a, b, eps = 0.0005, msg) => assert.ok(Math.abs(a - b) <= eps, (msg || '') + ' expected ' + b + ', got ' + a);

// 1. The multiplier table follows MeitouClient issue #46's measured states.
function healthState(values, hunger = 250) {
  const limbs = {};
  for (const p of D.LIMB_ORDER) limbs[p] = { value: values && values[p] !== undefined ? values[p] : 100, max: 100, status: '正常' };
  const state = { '身体部位状态': limbs, '生命状态': { '饱食度': hunger + '.0/250.0' } };
  return state;
}
const healthy = healthState({});
for (const n of ['力量', '敏捷', '感知', '近战攻击', '近战防御', '武术', '科学', '偷窃', '游泳']) close(I.factor(n, healthy), 1, 1e-12, 'healthy ' + n);
assert.deepStrictEqual(Object.keys(I.adjustmentMap(healthy)), []);
for (const n of ['韧性', '闪避', '奔跑', '暗杀', '智力', '魅力', '军刀', '武士刀', '重型武器', '钝器', '长柄刀', '砍刀']) assert.strictEqual(I.factor(n, healthState({ '躯干': 0, '左臂': 0, '右臂': 0, '头部': 0 })), 1, 'no official injury penalty row for ' + n);
let s = healthState({ '躯干': 50 });
close(I.factor('力量', s), 0.8875); close(I.factor('敏捷', s), 0.70); close(I.factor('近战攻击', s), 0.85); close(I.factor('武术', s), 0.85); close(I.factor('游泳', s), 0.505); close(I.factor('感知', s), 1); close(I.factor('近战防御', s), 1); close(I.factor('韧性', s), 1);
s = healthState({ '左臂': 50, '右臂': 50 });
close(I.factor('力量', s), 0.8875); close(I.factor('敏捷', s), 0.70); close(I.factor('偷窃', s), 0.775); close(I.factor('开锁', s), 0.775); close(I.factor('近战防御', s), 0.90); close(I.factor('科学', s), 1);
s = healthState({ '头部': 75, '左臂': 50, '右臂': 50, '躯干': 50, '腹部': 50 });
for (const [name, expected] of [['力量', 0.83125], ['敏捷', 0.55], ['近战攻击', 0.775], ['近战防御', 0.875], ['武术', 0.775], ['科学', 0.8875], ['战地医生', 0.8875], ['炮塔', 0.8875], ['十字弩', 0.8875], ['偷窃', 0.775], ['开锁', 0.775], ['游泳', 0.2575], ['感知', 0.91625]]) close(I.factor(name, s), expected, 0.00005, 'all-parts state ' + name);
assert.ok(Math.abs(I.factor('感知', s) - 0.9163) < 0.0001, 'measured perception 0.9163');
close(I.factor('力量', healthState({ '躯干': 50 }, 100)), 0.10); close(I.factor('敏捷', healthState({ '躯干': 50 }, 100)), 0.61); close(I.factor('近战攻击', healthState({ '躯干': 50 }, 100)), 0.8125);
// The better arm is used; the lower of chest/stomach is the torso aggregate; negative HP can push below the floor to clamp 0.
close(I.factor('近战攻击', healthState({ '左臂': 20, '右臂': 80 })), 0.7 + 0.3 * 0.8);
close(I.factor('近战攻击', healthState({ '躯干': 100, '腹部': 80 })), 0.7 + 0.3 * 0.8);
// The game's lerp is intentionally unclamped: negative torso HP with usable arms drives dexterity to the 0 floor.
const crushed = healthState({ '躯干': -100 });
assert.strictEqual(I.factor('敏捷', crushed), 0);
close(I.factor('力量', crushed), 0.55); // STR's l0=.75 keeps some limb term even at −1 torso
assert.deepStrictEqual(I.fractions(s), { head: .75, bestArm: .5, torso: .5, leftArm: .5, rightArm: .5, chest: .5, stomach: .5 });
close(I.adjustmentFactor('敏捷', healthState({ '躯干': 50 }, 100)), 0.61 / 0.82);
assert.ok(I.factor('力量', healthState({ '躯干': 90 }, 250)) < 1 && I.factor('力量', healthState({ '躯干': 90 }, 250)) > 0.95, 'even relatively light wounds reduce stats');

// 2. Local combat consumes injury-reduced effective attributes/skills and refreshes them live after each hit.
const ATTRS = ['力量', '敏捷', '韧性', '感知', '智力', '魅力'];
function makeState(torso = 100, hunger = 250) {
  const limbs = {}; D.LIMB_ORDER.forEach((p, i) => { limbs[p] = { value: p === '躯干' ? torso : 100, max: 100, status: '正常' }; });
  const attrs = {}, combat = {}, survival = {};
  ATTRS.forEach(n => { attrs[n] = { value: 20, xp: 0 }; });
  ['近战攻击', '近战防御', '躲闪', '武术'].forEach(n => { combat[n] = { value: 20, xp: 0 }; });
  ['奔跑', '游泳'].forEach(n => { survival[n] = { value: 20, xp: 0 }; });
  let state = {
    '角色信息': { '姓名': '伤势测试者', '种族': '绿原之子', '性别': '男', '年龄': 24, '位置': '边境之地 - 枢纽城', '时间': '4676年07月12日 16:00', '天气': '晴朗' },
    '生命状态': { '健康值': '100.0/100.0', '饱食度': hunger + '.0/250.0', '疲劳度': '0.0/100.0', '身体状态': '正常', '负重状态': '5.5/35.0 kg', '开币': 1000 },
    '身体部位状态': limbs, '装备状态': { '武器': { '主武器': '铁棒 · 生锈的垃圾', '副武器': '无装备', '当前使用': '铁棒 · 生锈的垃圾' }, '护甲': { '头盔': '无', '铠甲': '无', '裤子': '无', '衬衫': '无', '鞋子': '无' } },
    '属性与技能': { '基础属性': attrs, '战斗技能': combat, '生存与劳动技能': survival }, '当前状态效果': [], '任务与声望': { '当前任务': '无进行中任务', '阵营声望': {} }, '物品栏': [], '人际关系': []
  };
  return Skills.migrateState(state);
}
const healthyState = makeState(100); const healthyUnit = C.unitFromState(healthyState);
assert.strictEqual(healthyUnit.attributes['力量'], 20); assert.strictEqual(healthyUnit.attributes['敏捷'], 20); assert.strictEqual(healthyUnit.skills['近战攻击'], 20);
const woundedState = makeState(50); const woundedUnit = C.unitFromState(woundedState);
close(woundedUnit.attributes['力量'], 20 * 0.8875); close(woundedUnit.attributes['敏捷'], 20 * 0.70); close(woundedUnit.skills['近战攻击'], 20 * 0.85); close(woundedUnit.skills['近战防御'], 20); close(woundedUnit.skills['闪避'], 20); close(woundedUnit.attributes['韧性'], 20); close(woundedUnit.attributes['感知'], 20);
assert.strictEqual(woundedState['属性与技能']['基础属性']['力量'].value, 20, 'underlying stored attributes are never modified by effective injury penalties');
assert.strictEqual(woundedState['身体部位状态']['躯干'].value, 50);
close(woundedUnit.preInjuryAttributes['力量'], 20); assert.ok(woundedUnit.attributes['力量'] < woundedUnit.preInjuryAttributes['力量']);
const woundedHundredHunger = C.unitFromState(makeState(50, 100));
close(woundedHundredHunger.attributes['力量'], 20 * 0.10); close(woundedHundredHunger.attributes['敏捷'], 20 * 0.61); close(woundedHundredHunger.skills['近战攻击'], 20 * 0.8125);
// Exercise the real turn engine: after a torso hit the enemy's effective dexterity and melee-attack skill drop immediately.
const battleBase = C.createBattle(healthyState, 'hungry_bandit', { seed: 2 });
let afterHit = null, prevEnemy = null;
for (let seed = 1; seed <= 40; seed++) {
  const b = C.createBattle(healthyState, 'hungry_bandit', { seed });
  const nb = C.playerAction(b, 'attack', '躯干');
  if (nb && nb.enemy && nb.enemy.limbs['躯干'].value < 100) { afterHit = nb; prevEnemy = b.enemy; break; }
}
assert.ok(afterHit, 'found a deterministic player torso hit'); assert.ok(afterHit.enemy.attributes['敏捷'] < prevEnemy.attributes['敏捷']); assert.ok(afterHit.enemy.skills['近战攻击'] < prevEnemy.skills['近战攻击']); assert.ok(afterHit.enemy.skills['近战防御'] >= prevEnemy.skills['近战防御'], 'near defence is not reduced by torso injuries');
const before = combatSrc.indexOf('function hitChanceDetails'); const after = combatSrc.indexOf('function previewHitChance');
for (const req of ['prepareInjuryStats(playerUnit', 'prepareInjuryStats(enemyUnit', 'syncInjuryStats(defender)', 'function syncInjuryStats(unit)', 'Injury.adjustmentFactor(n, unit, hunger)']) assert.ok(combatSrc.includes(req), 'combat injury wiring missing: ' + req);

// 3. Thievery effective values consume the same official injury penalties.
const full = makeState(100), arms = makeState(100);
Skills.findSkill(full, '偷窃').value = 10; Skills.findSkill(full, '偷窃').xp = 0; Skills.findSkill(full, '开锁').value = 10; Skills.findSkill(full, '开锁').xp = 0; Skills.findSkill(full, '潜行').value = 10; Skills.findSkill(full, '潜行').xp = 0;
for (const n of ['偷窃', '开锁', '潜行']) { Skills.findSkill(arms, n).value = 10; Skills.findSkill(arms, n).xp = 0; }
for (const p of ['左臂', '右臂']) arms['身体部位状态'][p].value = 50;
close(T.effectiveSkill(arms, '偷窃'), 10 * 0.775, 1e-3); close(T.effectiveSkill(arms, '开锁'), 10 * 0.775, 1e-3); close(T.effectiveStealth(arms), 10 * 0.99, 1e-3); assert.ok(T.stealthProfile(arms).injuryFactor < 1);
assert.strictEqual(T.effectiveSkill(arms, '暗杀'), T.effectiveSkill(full, '暗杀'), 'assassination has no injury penalty row');
assert.ok(html.indexOf('js/kenshi-nutrition.js') < html.indexOf('js/kenshi-injury.js') && html.indexOf('js/kenshi-injury.js') < html.indexOf('js/kenshi-combat.js'));

// 4. UI/source contract: injury summary and live battle stat penalty line.
for (const token of ['renderInjurySummary(s)', '伤势对属性的影响', '因伤额外 -', 'battle-injury-line', '当前伤势减益（已计入上方有效属性/技能）', 'I.adjustmentMap(s)', 'I.factor(name, s)']) assert.ok(app.includes(token), 'injury UI missing: ' + token);
assert.ok(css.includes('.battle-injury-line') && css.includes('.injury-summary .limb-mod-list'));
assert.ok(combatSrc.includes("'Kenshi 1.0.68 reference / 1.0.65 in-game checks'") || I.SOURCE.gameVersion.includes('1.0.68'));
console.log('INJURY-DERIVED EFFECTIVE STAT TESTS PASSED!');
console.log(' - verified formula against measured cases: torso .5 → STR .8875 / DEX .70 / melee .85; arms .5 → thievery .775 / defence .90; head+arms+torso → perception .9163 / defence .875 / science .8875; hunger composites match .8125/.61');
console.log(' - combat player/enemy effective stats drop live after a torso hit; stored base stats untouched; thievery uses same penalties; effective-stat injury card wired');
