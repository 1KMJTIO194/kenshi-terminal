const assert = require('assert');
const path = require('path');
const root = path.join(__dirname, '..');
const C = require(path.join(root, 'js', 'kenshi-combat.js'));
const D = require(path.join(root, 'js', 'kenshi-combat-data.js'));
const clone = x => JSON.parse(JSON.stringify(x));
const ATTRS = ['力量', '敏捷', '韧性', '感知', '智力', '魅力'];

function unit(values, toughness) {
  const limbs = {};
  D.LIMB_ORDER.forEach(p => { limbs[p] = { value: values[p] !== undefined ? values[p] : 100, max: 100, status: '正常' }; });
  return { attributes: { '韧性': toughness === undefined ? 50 : toughness }, limbs };
}
function highState() {
  const attrs = {}, combat = {}, survival = {}, limbs = {};
  ATTRS.forEach(n => attrs[n] = { value: 80, xp: 0 });
  ['近战攻击', '近战防御', '闪避', '武术'].forEach(n => combat[n] = { value: 80, xp: 0 });
  ['奔跑', '急救'].forEach(n => survival[n] = { value: 1, xp: 0 });
  D.LIMB_ORDER.forEach((p, i) => limbs[p] = { value: D.RACES['绿原之子'].limbHp[i], max: D.RACES['绿原之子'].limbHp[i], status: '正常' });
  return {
    '角色信息': { '姓名': '负血测试者', '种族': '绿原之子' },
    '生命状态': { '健康值': '100.0/100.0', '饱食度': '250.0/250.0', '疲劳度': '0.0/100.0', '身体状态': '正常' },
    '身体部位状态': limbs,
    '装备状态': { '武器': { '主武器': '野太刀 - 刃行者', '副武器': '无装备', '当前使用': '野太刀 - 刃行者' }, '护甲': { '头盔': '无', '铠甲': '无', '裤子': '无', '衬衫': '无', '鞋子': '无' } },
    '属性与技能': { '基础属性': attrs, '战斗技能': combat, '生存与劳动技能': survival },
    '当前状态效果': [], '物品栏': [], '人际关系': []
  };
}

// Toughness-based collapse thresholds from the supplied guide:
// toughness 0 → -10, 25 → -28.75, 50 → -47.5, 75 → -66.25, 100 → -85.
assert.strictEqual(C.vitalCollapseThreshold(0), -10);
assert.strictEqual(C.vitalCollapseThreshold(25), -28.75);
assert.strictEqual(C.vitalCollapseThreshold(50), -47.5);
assert.strictEqual(C.vitalCollapseThreshold(75), -66.25);
assert.strictEqual(C.vitalCollapseThreshold(100), -85);
for (const part of ['头部', '躯干', '腹部']) {
  assert.strictEqual(C.getLimbStatus(-9, 100, part, 0), '重伤');
  assert.strictEqual(C.getLimbStatus(-10, 100, part, 0), '昏迷');
  assert.strictEqual(C.getLimbStatus(-99, 100, part, 100), '昏迷');
  assert.strictEqual(C.getLimbStatus(-100, 100, part, 100), '死亡');
  assert.notStrictEqual(C.getLimbStatus(-100, 100, part, 50), '残废', 'vital parts never become disabled limbs; reaching -max is death');
}
assert.strictEqual(C.getLimbStatus(-47, 100, '头部', 50), '重伤');
assert.strictEqual(C.getLimbStatus(-48, 100, '头部', 50), '昏迷');
assert.strictEqual(C.getLimbStatus(-84, 100, '腹部', 100), '重伤');
assert.strictEqual(C.getLimbStatus(-85, 100, '腹部', 100), '昏迷');
for (const limb of ['左臂', '右臂', '左腿', '右腿']) {
  assert.strictEqual(C.getLimbStatus(-50, 100, limb, 100), '重伤', limb + ' still works above -max even when negative');
  assert.strictEqual(C.getLimbStatus(-99, 100, limb, 100), '重伤');
  assert.strictEqual(C.getLimbStatus(-100, 100, limb, 100), '残废');
}
// Negative values are reflected in aggregate health instead of being clamped at zero.
const damaged = unit({ '左臂': -50 });
assert.ok(Math.abs(C.healthPercent(damaged) - ((6 * 100 - 50) / 700) * 100) < 1e-9);
assert.strictEqual(C.isDead(damaged), false);
assert.strictEqual(C.isDefeated(damaged), false);
const collapsed = unit({ '躯干': -30 }, 1);
assert.strictEqual(C.isDefeated(collapsed), true);
assert.strictEqual(C.isDead(collapsed), false);
const vitalDestroyed = unit({ '躯干': -100 }, 100);
assert.strictEqual(C.isDead(vitalDestroyed), true);
assert.strictEqual(C.isDefeated(vitalDestroyed), true);
const allLimbsGone = unit({ '左臂': -100, '右臂': -100, '左腿': -100, '右腿': -100 }, 100);
assert.strictEqual(C.isDead(allLimbsGone), false);
assert.strictEqual(C.isDefeated(allLimbsGone), true, 'all four disabled limbs leave the character unable to act, without death');
assert.strictEqual(C.isDefeated(unit({ '左臂': -100 }, 100)), false);

// Actual engine: a single hit can drive a vital part to -max, immediately marking death and clamping only at -max.
let b = C.createBattle(highState(), 'hungry_bandit', { seed: 1 });
b.enemy.limbs['躯干'].value = 20; b.enemy.limbs['躯干'].status = '受伤';
b = C.playerAction(b, 'attack', '躯干');
assert.strictEqual(b.status, 'victory');
assert.strictEqual(b.lethal, true);
assert.strictEqual(b.lethalTarget, 'enemy');
assert.strictEqual(b.enemy.limbs['躯干'].value, -100);
assert.strictEqual(b.enemy.limbs['躯干'].status, '死亡');
assert.ok(b.log.some(x => x.kind === 'death' && x.text.includes('当场死亡')));
assert.ok(C.formatReport(b).includes('当场死亡'));
assert.strictEqual(C.isDead(b.enemy), true);

// Hitting a limb to -max disables that limb only; the battle continues and the character is not dead.
let lb = C.createBattle(highState(), 'hungry_bandit', { seed: 1 });
lb.enemy.limbs['左臂'].value = 20; lb.enemy.limbs['左臂'].status = '受伤';
lb = C.playerAction(lb, 'attack', '左臂');
assert.strictEqual(lb.enemy.limbs['左臂'].value, -100);
assert.strictEqual(lb.enemy.limbs['左臂'].status, '残废');
assert.strictEqual(C.isPartDisabled(lb.enemy, '左臂'), true);
assert.strictEqual(C.isDead(lb.enemy), false);
assert.strictEqual(C.isDefeated(lb.enemy), false);
assert.strictEqual(lb.status, 'active');

// Player outcome writeback for lethal damage: keep -max value, report death rather than treating it as ordinary unconsciousness.
const lethal = clone(lb); lethal.status = 'defeat'; lethal.turn = 'ended'; lethal.lethal = true; lethal.lethalTarget = 'player';
lethal.player.limbs['躯干'].value = -100; lethal.player.limbs['躯干'].status = '死亡'; lethal.player.defeated = true;
const deadState = C.applyOutcomeToState(highState(), lethal);
assert.strictEqual(deadState['身体部位状态']['躯干'].value, -100);
assert.strictEqual(deadState['身体部位状态']['躯干'].status, '死亡');
assert.ok(deadState['生命状态']['身体状态'].includes('死亡'));
assert.ok(deadState['当前状态效果'].some(x => x.startsWith('战死：')));
assert.ok(!deadState['当前状态效果'].some(x => x.startsWith('战败昏迷：')));
console.log('NEGATIVE HP / TOUGHNESS COLLAPSE / DEATH-AND-DISABILITY TESTS PASSED!');
console.log(' - vital parts: -max = death, toughness threshold = unconscious; never disabled');
console.log(' - limbs: negative HP retained, only -max disables; actual seeded hit, outcome writeback and lethal flag verified');
