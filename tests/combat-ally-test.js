const assert = require('assert');
const path = require('path');
const root = path.join(__dirname, '..');
const C = require(path.join(root, 'js', 'kenshi-combat.js'));
const D = require(path.join(root, 'js', 'kenshi-combat-data.js'));
const N = require(path.join(root, 'js', 'kenshi-combat-npc.js'));
const clone = x => JSON.parse(JSON.stringify(x));

const ATTRS = ['力量', '敏捷', '韧性', '感知', '智力', '魅力'];
function makeState() {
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
    '属性与技能': { '基础属性': attrs, '战斗技能': combat, '生存与劳动技能': survival }, '物品栏': [], '当前状态效果': [],
    '人际关系': [
      { '姓名': '老兵', '关系类型': '同伴', '好感度': 60, '描述': '主要战斗能力约 20～25 的老兵，剑法老练。', '位置': '边境之地 - 驿站' },
      { '姓名': '小骨犬', '关系类型': '宠物', '好感度': 75, '描述': '刚出生的骨犬，跟着你。' },
      { '姓名': '驮牛', '关系类型': '伙伴', '好感度': 60, '描述': '装备公牛背包的忠实驮兽，随行搬运货物。' },
      { '姓名': '酒保', '关系类型': '熟人', '好感度': 20, '描述': '酒馆老板，消息灵通。' },
      { '姓名': '年轻队友', '关系类型': '队友', '好感度': 40, '描述': '刚刚加入队伍的新人。' }
    ]
  };
}

// 1. Relationship -> eligible humanoid companions only.
const state = makeState();
const candidates = N.companionCandidates(state);
assert.deepStrictEqual(candidates.map(c => c.name), ['老兵', '年轻队友']);
assert.deepStrictEqual(candidates.map(c => c.index), [0, 4]);
assert.strictEqual(N.companionCandidates({ '人际关系': [] }).length, 0);
const oldSoldierDef = N.companionFromRelation(state['人际关系'][0], { relationIndex: 0, playerRace: '绿原之子' });
assert.strictEqual(oldSoldierDef.generatedBy, 'companion');
assert.strictEqual(oldSoldierDef.name, '老兵');
assert.strictEqual(oldSoldierDef.title, '助战 · 同伴');
assert.strictEqual(oldSoldierDef.relationIndex, 0);
assert.strictEqual(oldSoldierDef.race, '绿原之子');
assert.strictEqual(N.validate(oldSoldierDef).ok, true);
assert.ok(D.getWeapon(oldSoldierDef.weapon).missing === false);
assert.ok(oldSoldierDef.armors.every(a => D.hasArmor(a)));
assert.deepStrictEqual(N.companionFromRelation(state['人际关系'][0], { relationIndex: 0, playerRace: '绿原之子' }), oldSoldierDef);
const newbieDef = N.companionFromRelation(state['人际关系'][4], { relationIndex: 4, playerRace: '绿原之子' });
assert.strictEqual(newbieDef.name, '年轻队友');
assert.strictEqual(N.validate(newbieDef).ok, true);

// 2. Optional ally unit in the existing 1v1 battle structure (no-ally path remains null).
const plain = C.createBattle(state, 'hungry_bandit', { seed: 7919 });
assert.strictEqual(plain.ally, null);
const b1 = C.createBattle(state, 'hungry_bandit', { seed: 7919, allyDef: oldSoldierDef });
const b2 = C.createBattle(state, 'hungry_bandit', { seed: 7919, allyDef: oldSoldierDef });
assert.strictEqual(JSON.stringify(b1), JSON.stringify(b2));
assert.strictEqual(b1.ally.id, 'ally'); assert.strictEqual(b1.ally.team, 'player');
assert.strictEqual(b1.ally.name, '老兵'); assert.strictEqual(b1.ally.relationIndex, 0);
assert.deepStrictEqual(b1.allyDef, oldSoldierDef);
assert.strictEqual(b1.player.id, 'player'); assert.strictEqual(b1.enemy.id, 'enemy');
assert.ok(JSON.stringify(b1).includes('助战同伴：老兵'));
let afterOne = C.playerAction(b1, 'attack', '躯干');
assert.ok(afterOne.log.some(e => e.actor === 'ally'), 'ally should get an automatic action after the player');
assert.strictEqual(afterOne.roundsPlayed, 1);
assert.strictEqual(b1.roundsPlayed, 0, 'team battle action remains pure');

// The enemy should sometimes choose the companion as target, not always the player.
let attackedAlly = 0;
for (let seed = 1; seed <= 80; seed++) {
  let b = C.createBattle(state, 'hungry_bandit', { seed: seed * 7919 + 3, allyDef: oldSoldierDef });
  for (let i = 0; i < 2 && b.status === 'active'; i++) b = C.playerAction(b, 'guard', 'random');
  if (b.log.some(e => e.actor === 'enemy' && e.text.includes('老兵'))) attackedAlly++;
}
assert.ok(attackedAlly > 5 && attackedAlly < 80, 'enemy target selection should vary between player and ally: ' + attackedAlly);

// 3. A fallen ally is removed from the fight but does not end the battle.
let allyDownBattle = null;
for (let seed = 1; seed <= 80 && !allyDownBattle; seed++) {
  let b = C.createBattle(state, 'hungry_bandit', { seed: seed * 31 + 7, allyDef: oldSoldierDef });
  D.LIMB_ORDER.forEach(p => { b.ally.limbs[p].value = 1; b.enemy.limbs[p].max = 1000; b.enemy.limbs[p].value = 1000; });
  for (let i = 0; i < 15 && b.status === 'active' && !b.ally.defeated; i++) b = C.playerAction(b, 'guard', 'random');
  if (b.ally.defeated) allyDownBattle = b;
}
assert.ok(allyDownBattle, 'a highly fragile ally should eventually fall in the sample');
assert.strictEqual(allyDownBattle.status, 'active', 'ally falling must not end the battle');
assert.ok(allyDownBattle.log.some(e => e.kind === 'ally-down' && e.text.includes('老兵倒下')));
let afterAllyDown = C.playerAction(allyDownBattle, 'attack', '躯干');
assert.ok(!afterAllyDown.log.slice(allyDownBattle.log.length).some(e => e.actor === 'ally'), 'defeated ally no longer acts');

// 4. End a team fight, then write back player injuries + optional companion combat state.
let victory = null, victorySeed = null;
for (let seed = 1; seed <= 80 && !victory; seed++) {
  let b = C.createBattle(state, 'hungry_bandit', { seed: seed * 7919, allyDef: oldSoldierDef });
  let n = 0;
  while (b.status === 'active' && n < 60) { b = C.playerAction(b, 'attack', '躯干'); n++; }
  if (b.status === 'victory') { victory = b; victorySeed = seed; }
}
assert.ok(victory, 'team fight should reach a victory in sampled seeds');
assert.ok(victory.log.some(e => e.actor === 'ally'));
const before = clone(state);
const next = C.applyOutcomeToState(state, victory);
assert.deepStrictEqual(state, before, 'applyOutcomeToState must not mutate input state or relationships');
const allyState = next['人际关系'][0]['战斗状态'];
assert.ok(allyState && typeof allyState === 'object');
assert.ok(allyState['健康值'].endsWith('%') && allyState['状态'] && allyState['最近试炼'] === '胜利');
assert.ok(typeof allyState['部位'] === 'string' && allyState['部位'].includes('头部'));
assert.strictEqual(before['人际关系'][0]['战斗状态'], undefined);
assert.strictEqual(next['人际关系'][1]['战斗状态'], undefined);
const report = C.formatReport(victory);
assert.ok(report.includes('助战同伴：老兵') && report.includes('同伴状态：老兵') && report.includes('结果：胜利'));

// 5. Two strong allies improve the starter matchup versus the entry opponent (sanity, deterministic seeds).
function winRate(allyDef, n) {
  let wins = 0;
  for (let seed = 1; seed <= n; seed++) {
    let b = allyDef ? C.createBattle(state, 'hungry_bandit', { seed: seed * 7919, allyDef }) : C.createBattle(state, 'hungry_bandit', { seed: seed * 7919 });
    let k = 0; while (b.status === 'active' && k < 80) { b = C.playerAction(b, 'attack', '躯干'); k++; }
    if (b.status === 'victory') wins++;
  }
  return wins / n;
}
const solo = winRate(null, 100), withAlly = winRate(oldSoldierDef, 100);
assert.ok(solo >= 0.8, '1v1 baseline still strong versus entry opponent: ' + solo);
assert.ok(withAlly >= solo, 'a companion should not make the entry fight worse: solo ' + solo + ' team ' + withAlly);

console.log('COMBAT TEAM / COMPANION TESTS PASSED!');
console.log(' - relationship filtering (human companion only, no pets/pack beasts) + deterministic companion def: OK');
console.log(' - optional 2v1 engine: ally automatic action, enemy can target ally, fallen ally, victory: OK');
console.log(' - companion combat state writeback + battle report + team win-rate sanity (solo ' + Math.round(solo * 100) + '% → team ' + Math.round(withAlly * 100) + '%): OK');
