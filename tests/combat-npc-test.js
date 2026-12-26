const assert = require('assert');
const path = require('path');
const root = path.join(__dirname, '..');
const C = require(path.join(root, 'js', 'kenshi-combat.js'));
const D = require(path.join(root, 'js', 'kenshi-combat-data.js'));
const N = require(path.join(root, 'js', 'kenshi-combat-npc.js'));
const clone = x => JSON.parse(JSON.stringify(x));

const ATTRS = ['力量', '敏捷', '韧性', '感知', '智力', '魅力'];
function makeWanderer() {
  const attrs = {}, combat = {}, survival = {};
  ATTRS.forEach(n => { attrs[n] = { value: 1, xp: 0 }; });
  ['近战攻击', '近战防御', '闪避', '武术'].forEach(n => { combat[n] = { value: 1, xp: 0 }; });
  ['奔跑', '急救'].forEach(n => { survival[n] = { value: 1, xp: 0 }; });
  const limbs = {};
  D.LIMB_ORDER.forEach((p, i) => { limbs[p] = { value: D.RACES['绿原之子'].limbHp[i], max: D.RACES['绿原之子'].limbHp[i], status: '正常' }; });
  const armor = { '头部': '无', '上半身': '无', '下半身': '破烂缠腰布', '鞋子': '无', '腰部': '无', '内衣': '无', '内裤': '无' };
  return {
    '角色信息': { '姓名': '测试者', '种族': '绿原之子' }, '生命状态': { '健康值': '100.0/100.0' },
    '身体部位状态': limbs, '装备状态': { '武器': { '主武器': '铁棒 - 制造者未知', '副武器': '无装备', '当前使用': '铁棒 - 制造者未知' }, '护甲': armor },
    '属性与技能': { '基础属性': attrs, '战斗技能': combat, '生存与劳动技能': survival }, '物品栏': [], '当前状态效果': []
  };
}
function simulate(state, def, seed, policy) {
  let b = C.createBattleWithEnemyDef(state, def, { seed });
  let n = 0;
  while (b.status === 'active' && n < 150) { const [action, aim] = policy(b); b = C.playerAction(b, action, aim); n++; }
  assert.ok(n < 150, 'generated battle should terminate');
  return b;
}

// Generator breadth, determinism, and data validation.
assert.ok(N.VERSION && N.ARCHETYPES.length === 5);
assert.deepStrictEqual(Array.from(new Set(N.ARCHETYPES.map(a => a.tier))).sort(), [1, 2, 3]);
assert.strictEqual(N.normalizeSeed('abc'), N.normalizeSeed('abc'));
assert.notStrictEqual(N.normalizeSeed('abc'), N.normalizeSeed('abd'));
const seenArchetypes = new Set(), seenNames = new Set(), seenWeapons = new Set(), seenArmorSets = new Set();
for (let seed = 1; seed <= 240; seed++) {
  for (const tier of [1, 2, 3]) {
    const a = N.generate({ seed: seed * 7919, tier });
    const b = N.generate({ seed: seed * 7919, tier });
    assert.strictEqual(JSON.stringify(a), JSON.stringify(b), 'same seed/tier must be deterministic');
    assert.ok(a.generated && a.generatorVersion === N.VERSION && a.threat === tier);
    assert.ok(N.validate(a).ok, 'generated definition must validate: ' + N.validate(a).errors.join(';'));
    assert.strictEqual(D.getWeapon(a.weapon).missing, false);
    a.armors.forEach(n => assert.ok(D.hasArmor(n), 'armor resolves: ' + n));
    assert.ok(a.weapon.includes('·'), 'weapon uses canonical online name');
    seenArchetypes.add(a.archetypeId); seenNames.add(a.name); seenWeapons.add(a.weapon); seenArmorSets.add(a.armors.join('|'));
  }
}
assert.strictEqual(seenArchetypes.size, 5, 'all five local archetypes appear');
assert.ok(seenNames.size >= 15 && seenWeapons.size >= 8 && seenArmorSets.size >= 8, 'generation offers meaningful variety');
assert.strictEqual(N.generate({ seed: 1, tier: 1 }).threat, 1);
assert.strictEqual(N.generate({ seed: 1, tier: 2 }).threat, 2);
assert.strictEqual(N.generate({ seed: 1, tier: 3 }).threat, 3);

// Validator rejects data that would silently become unarmed / invalid state.
const good = N.generate({ seed: 12345, tier: 2 });
function broken(patch) { const d = clone(good); Object.assign(d, patch); return N.validate(d); }
assert.strictEqual(broken({ race: '不存在的种族' }).ok, false);
assert.strictEqual(broken({ weapon: '不存在武器' }).ok, false);
assert.strictEqual(broken({ armors: ['不存在护甲'] }).ok, false);
assert.strictEqual(broken({ threat: 9 }).ok, false);
assert.strictEqual(N.validate(null).ok, false);
assert.strictEqual(N.validate(good).ok, true);

// Engine integration: generated definition -> serializable battle with snapshot -> end -> state writeback.
const state = makeWanderer();
const generated = N.generate({ seed: 12345, tier: 1 });
const b1 = C.createBattleWithEnemyDef(state, generated, { seed: 31337 });
const b2 = C.createBattleWithEnemyDef(state, generated, { seed: 31337 });
assert.strictEqual(JSON.stringify(b1), JSON.stringify(b2), 'generated battle is deterministic for same fight seed');
assert.strictEqual(b1.enemyId, generated.id);
assert.strictEqual(b1.enemy.name, generated.name);
assert.deepStrictEqual(b1.enemyDef, generated);
assert.strictEqual(b1.enemy.weaponName, generated.weapon);
assert.strictEqual(b1.enemy.limbs['躯干'].max, D.RACES[generated.race].limbHp[1]);
assert.doesNotThrow(() => JSON.parse(JSON.stringify(b1)));
const end = simulate(state, generated, 7919, () => ['attack', '躯干']);
assert.ok(end.status === 'victory' || end.status === 'defeat' || end.status === 'fled');
assert.ok(Array.isArray(end.log) && end.log.length > 0);
const after = C.applyOutcomeToState(state, end);
assert.ok(after['生命状态']['健康值'] && after['身体部位状态']);

// Rough generated-difficulty sanity using deterministic seeds: tier 1 is friendly; higher tiers need tactics.
const defaultState = makeWanderer();
const torso = () => ['attack', '躯干'];
const guardPower = b => b.round % 2 === 1 ? ['guard', 'random'] : ['power', '躯干'];
function sample(tier, policy, count) {
  let wins = 0, rounds = 0;
  for (let seed = 1; seed <= count; seed++) {
    const def = N.generate({ seed: seed * 7919, tier });
    const battle = simulate(defaultState, def, seed * 31, policy);
    if (battle.status === 'victory') wins++;
    rounds += battle.roundsPlayed;
  }
  return { wins, count, rate: wins / count, avgRounds: rounds / count };
}
const t1 = sample(1, torso, 80), t2 = sample(2, guardPower, 80), t3 = sample(3, guardPower, 80);
assert.ok(t1.rate >= 0.6, 'tier-1 generated opponents should be beginner-friendly: ' + JSON.stringify(t1));
assert.ok(t2.rate >= 0.2 && t2.rate > 0, 'tier-2 generated opponents should need tactics but be beatable: ' + JSON.stringify(t2));
assert.ok(t3.rate >= 0.1, 'tier-3 generated opponents should be hard but possible: ' + JSON.stringify(t3));
assert.ok(t2.avgRounds > 0 && t3.avgRounds > 0);

console.log('COMBAT NPC GENERATOR TESTS PASSED!');
console.log(' - 5 archetypes x 3 tiers x 240 seeds: deterministic, validated, varied gear: OK');
console.log(' - validator rejects bad race/weapon/armor/threat; generated battle snapshot roundtrip: OK');
console.log(' - generated difficulty sampled: tier1 ' + Math.round(t1.rate * 100) + '%, tier2 guardPower ' + Math.round(t2.rate * 100) + '%, tier3 guardPower ' + Math.round(t3.rate * 100) + '%: OK');
