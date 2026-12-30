const assert = require('assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const C = require(path.join(root, 'js', 'kenshi-combat.js'));
const B = require(path.join(root, 'js', 'kenshi-bleeding.js'));
const D = require(path.join(root, 'js', 'kenshi-combat-data.js'));
const clone = x => JSON.parse(JSON.stringify(x));
const close = (a, b, eps = 1e-6, msg = '') => assert.ok(Math.abs(a - b) <= eps, (msg || 'close') + ': ' + a + ' vs ' + b);
const PARTS = D.LIMB_ORDER.slice();

function makeState(opts = {}) {
  const weapon = opts.weapon || 'katana--catun-no-1';
  const race = opts.race || '绿原之子';
  const limbs = {};
  PARTS.forEach((part, i) => { limbs[part] = { value: D.RACES[race].limbHp[i], max: D.RACES[race].limbHp[i], status: '正常' }; });
  function attr(name, fallback) { return { value: opts[name] === undefined ? fallback : opts[name], xp: 0 }; }
  const attrs = { '力量': attr('力量', 50), '敏捷': attr('敏捷', 50), '韧性': attr('韧性', 50), '感知': attr('感知', 50), '智力': attr('智力', 1), '魅力': attr('魅力', 1) };
  function skill(name, fallback) { return { value: opts[name] === undefined ? fallback : opts[name], xp: 0 }; }
  return {
    '角色信息': { '姓名': '测试者', '种族': race, '性别': '男', '年龄': 24, '位置': '边境之地 - 枢纽城', '时间': '4676年07月12日 16:00', '天气': '晴朗' },
    '生命状态': { '健康值': '100.0/100.0', '饱食度': '250.0/250.0', '疲劳度': '0.0/100.0', '身体状态': '正常', '负重状态': '5.5/35.0 kg', '开币': 100 },
    '身体部位状态': limbs,
    '装备状态': { '武器': { '主武器': weapon, '当前使用': weapon }, '护甲': { '头盔': '无', '铠甲': '无', '裤子': '无', '衬衫': '无', '鞋子': '无' } },
    '属性与技能': {
      '基础属性': attrs,
      '战斗技能': { '近战攻击': skill('近战攻击', 50), '近战防御': skill('近战防御', 50), '闪避': skill('闪避', 50), '武术': skill('武术', 50) },
      '运动技能': { '奔跑': skill('奔跑', 10) },
      '武器技能': { '武士刀': skill('武士刀', 50) }
    },
    '当前状态效果': [], '物品栏': [], '人际关系': []
  };
}
function dummyEnemy(overrides = {}) {
  return Object.assign({
    id: 'test-dummy', name: '测试木人', title: '测试木人', race: '绿原之子', threat: 1,
    weapon: 'katana--catun-no-1', armors: [],
    attributes: { '力量': 100, '韧性': 1, '敏捷': 50, '感知': 1, '智力': 1, '魅力': 1 },
    skills: { '近战攻击': 100, '近战防御': 1, '躲闪': 1, '武术': 1, '武士刀': 100, '奔跑': 1 },
    ai: { aim: 'random', heavyChance: 0 }
  }, overrides);
}
function inflate(unit) {
  PARTS.forEach(part => { unit.limbs[part].max = 10000; unit.limbs[part].value = 10000; unit.limbs[part].status = '正常'; });
}
function build(state, enemy, seed = 123) {
  const battle = C.createBattleWithEnemyDef(state, enemy, { seed });
  inflate(battle.player);
  inflate(battle.enemy);
  battle.player.stagger.threshold = C.staggerThreshold(battle.player.attributes['韧性']);
  battle.enemy.stagger.threshold = C.staggerThreshold(battle.enemy.attributes['韧性']);
  return battle;
}

// 1. Weapon bleed multipliers are parsed from the published records and feed real wounds.
assert.strictEqual(C.weaponBleedMultiplier(D.getWeapon('katana--catun-no-1')), 1.2);
assert.strictEqual(C.weaponBleedMultiplier(D.getWeapon('iron-club--rusted-junk')), 0.3);
assert.strictEqual(C.weaponBleedMultiplier(D.getWeapon('spiked-club--rusted-junk')), 2);
assert.strictEqual(C.weaponBleedMultiplier(D.getWeapon('赤手空拳')), 1, 'unarmed keeps the old neutral bleed factor');

let attackerState = makeState({ weapon: 'katana--catun-no-1', '力量': 100, '近战攻击': 100, '武士刀': 100 });
let attackerBattle = build(attackerState, dummyEnemy());
let cutWound = null;
for (let i = 0; i < 40; i++) {
  attackerBattle = C.playerAction(attackerBattle, 'attack', '躯干');
  const part = PARTS.find(p => Number(attackerBattle.enemy.limbs[p].wounds.bleedFactor) > 0);
  if (part) { cutWound = { part, wounds: clone(attackerBattle.enemy.limbs[part].wounds) }; break; }
  if (attackerBattle.status !== 'active') break;
}
assert.ok(cutWound, 'a katana hit produces a bleeding wound');
assert.strictEqual(cutWound.wounds.bleedFactor, 1.2, 'katana writes its 1.20x bleed factor into the wound');
close(cutWound.wounds.bleed, cutWound.wounds.cut * 0.001 * 1.2, 0.0002, 'initial bleed rate = untreated cut * 0.001 * weapon factor');
assert.ok(cutWound.wounds.bleed > cutWound.wounds.cut * 0.001, '1.20x katana bleeds faster than the old default rate');

// A hit against the player survives applyOutcomeToState and a full reload.
let victimState = makeState({ weapon: '赤手空拳', '力量': 1, '近战攻击': 1, '武士刀': 1, '近战防御': 1, '闪避': 1, '韧性': 100 });
let victimBattle = build(victimState, dummyEnemy());
let victimHit = null;
for (let i = 0; i < 40; i++) {
  victimBattle = C.playerAction(victimBattle, 'attack', '躯干');
  const part = PARTS.find(p => Number(victimBattle.player.limbs[p].wounds.bleedFactor) > 0);
  if (part) { victimHit = { part, unitWounds: clone(victimBattle.player.limbs[part].wounds) }; break; }
  if (victimBattle.status !== 'active') break;
}
assert.ok(victimHit, 'the katana-armed opponent lands a bleeding hit on the player');
const saved = C.applyOutcomeToState(victimState, victimBattle);
const savedWounds = saved['身体部位状态'][victimHit.part].wounds;
assert.strictEqual(savedWounds.bleedFactor, 1.2, 'bleed factor persists through battle writeback');
close(savedWounds.bleed, savedWounds.cut * 0.001 * 1.2, 0.0002, 'bleed rate persists through battle writeback');
assert.deepStrictEqual(C.ensureWoundState(saved), saved, 'optional bleed fields survive normalization idempotently');
const reloaded = C.unitFromState(saved);
assert.strictEqual(reloaded.limbs[victimHit.part].wounds.bleedFactor, 1.2, 'unit reload keeps the weapon bleed factor');
close(reloaded.limbs[victimHit.part].wounds.bleed, savedWounds.bleed, 1e-9, 'unit reload keeps current bleeding rate');

// 2. Stagger threshold = Toughness * 0.52; a hit at the threshold skips the target's next action.
close(C.staggerThreshold(50), 26); close(C.staggerThreshold(100), 52); close(C.staggerThreshold(0), 0);
const strong = makeState({ weapon: 'katana--catun-no-1', '力量': 100, '韧性': 100, '近战攻击': 100, '武士刀': 100, '近战防御': 1 });
let staggerBattle = build(strong, dummyEnemy());
const triggerRoundsByDefender = { enemy: [], player: [] };
for (let i = 0; i < 12 && staggerBattle.status === 'active'; i++) {
  staggerBattle = C.playerAction(staggerBattle, 'attack', '躯干');
  staggerBattle.log.forEach(entry => {
    if (entry.kind === 'stagger' && entry.text.includes('失衡：单次最终伤害') && !triggerRoundsByDefender[entry.defender].includes(entry.round)) {
      triggerRoundsByDefender[entry.defender].push(entry.round);
      assert.strictEqual(entry.threshold, entry.defender === 'enemy' ? 0.52 : 52, 'log reports the defender-specific threshold');
      assert.ok(entry.damage >= entry.threshold, 'only final damage reaching the threshold triggers stagger');
    }
  });
}
assert.ok(triggerRoundsByDefender.enemy.length >= 2, 'enemy is staggered by qualifying player hits');
assert.ok(staggerBattle.log.some(e => e.unit === 'enemy' && e.kind === 'stagger' && e.text.includes('失去本次行动')), 'staggered enemy loses its action');
for (const id of ['enemy', 'player']) {
  const rounds = triggerRoundsByDefender[id];
  for (let i = 1; i < rounds.length; i++) assert.ok(rounds[i] - rounds[i - 1] >= 3, id + ' re-stagger cooldown skips the following two rounds: ' + rounds.join(','));
}

// Pending stagger skips the player's own action but still lets ally/enemy act.
let skipBattle = build(strong, dummyEnemy());
C.resetStagger(skipBattle.player); skipBattle.player.stagger.skipActions = 1;
let beforeLog = skipBattle.log.length;
skipBattle = C.playerAction(skipBattle, 'attack', '躯干');
let newLogs = skipBattle.log.slice(beforeLog);
assert.ok(newLogs.some(e => e.unit === 'player' && e.kind === 'stagger' && e.text.includes('失去本次行动')), 'staggered player consumes the lost action');
assert.ok(!newLogs.some(e => e.actor === 'player' && (e.kind === 'attack' || e.kind === 'power')), 'staggered player does not attack');
assert.strictEqual(skipBattle.player.stagger.skipActions, 0);

let enemySkipBattle = build(strong, dummyEnemy());
C.resetStagger(enemySkipBattle.enemy); enemySkipBattle.enemy.stagger.skipActions = 1;
beforeLog = enemySkipBattle.log.length;
enemySkipBattle = C.playerAction(enemySkipBattle, 'attack', '躯干');
newLogs = enemySkipBattle.log.slice(beforeLog);
assert.ok(newLogs.some(e => e.unit === 'enemy' && e.kind === 'stagger' && e.text.includes('失去本次行动')), 'enemy consumes its pending stagger');
assert.ok(!newLogs.some(e => e.actor === 'enemy' && (e.kind === 'attack' || e.kind === 'power')), 'staggered enemy does not attack');

// The local stagger rule is humanoid-only so animal natural-weapon turns stay intact.
let animalBattle = C.createBattleWithEnemyDef(strong, dummyEnemy({
  animal: true, race: '骨犬', weapon: '赤手空拳', limbHp: PARTS.map(() => 10000), animalWeapon: '狗型武器',
  attributes: { '力量': 1, '韧性': 1, '敏捷': 1, '感知': 1, '智力': 1, '魅力': 1 },
  skills: { '近战攻击': 1, '近战防御': 1, '躲闪': 1, '武术': 1, '奔跑': 1 }, ai: { aim: 'random', heavyChance: 0 }
}), { seed: 123 });
inflate(animalBattle.player); inflate(animalBattle.enemy);
let animalHit = false;
for (let i = 0; i < 20 && animalBattle.status === 'active' && !animalHit; i++) {
  animalBattle = C.playerAction(animalBattle, 'attack', '躯干');
  animalHit = animalBattle.log.some(e => e.actor === 'player' && e.hit);
}
assert.ok(animalHit, 'player lands a hit on the animal test target');
assert.strictEqual(animalBattle.enemy.stagger.triggers, 0, 'animals are exempt from the local humanoid stagger rule');

// 3. Blood volume: <=0 coma, <= -max death, recovery only when no untreated bleeding remains.
assert.strictEqual(B.bloodStatusOf(0.01, 100), '正常');
assert.strictEqual(B.bloodStatusOf(0, 100), '失血昏迷');
assert.strictEqual(B.bloodStatusOf(-0.01, 100), '失血昏迷');
assert.strictEqual(B.bloodStatusOf(-99.99, 100), '失血昏迷');
assert.strictEqual(B.bloodStatusOf(-100, 100), '失血死亡');
function bloodState(cur, cut, treated = 0, value = 100) {
  return {
    '角色信息': { '种族': '绿原之子', '时间': '4676年01月01日 12:00' },
    '生命状态': { '身体状态': '受伤', '血容量': cur.toFixed(2) + '/100.0' },
    '身体部位状态': { '左臂': { value, max: 100, status: '受伤', wounds: { cut, blunt: 0, untyped: 0, treated, stun: 0, splint: 0, bleed: cut > treated ? cut * 0.001 : 0, bleedFactor: 1 } } },
    '当前状态效果': [], '物品栏': []
  };
}
let comaState = B.tick(bloodState(5, 100), 100);
assert.strictEqual(comaState['生命状态']['失血状态'], '失血昏迷');
assert.strictEqual(comaState['身体部位状态']['左臂'].value < 100, true);
assert.ok(comaState['生命状态']['身体状态'].includes('失血昏迷'));
assert.ok(comaState['当前状态效果'].some(x => x.startsWith('失血昏迷：')));
assert.ok(parseFloat(comaState['生命状态']['血容量']) < 0, 'blood volume is retained below zero, not clamped to zero');
const recoveredState = clone(comaState);
recoveredState['身体部位状态']['左臂'].wounds.treated = recoveredState['身体部位状态']['左臂'].wounds.cut;
recoveredState['身体部位状态']['左臂'].wounds.bleed = 0;
const awake = B.tick(recoveredState, 2000);
assert.strictEqual(awake['生命状态']['失血状态'], undefined, 'blood-loss coma clears after blood volume rises above zero');
assert.ok(parseFloat(awake['生命状态']['血容量']) > 0);
assert.ok(!awake['生命状态']['身体状态'].includes('失血昏迷') && !awake['当前状态效果'].some(x => x.startsWith('失血昏迷：')));
const deadState = B.tick(bloodState(50, 1000), 300);
assert.strictEqual(deadState['生命状态']['失血状态'], '失血死亡');
assert.strictEqual(deadState['生命状态']['血容量'], '-100.00/100.0');
assert.ok(deadState['生命状态']['身体状态'].includes('失血死亡') && deadState['当前状态效果'].some(x => x.startsWith('失血死亡：')));
assert.deepStrictEqual(B.tick(deadState, 1000), deadState, 'blood-loss death is permanent until explicitly revived by another system');
const untreated = B.tick(bloodState(50, 100), 100);
assert.ok(parseFloat(untreated['生命状态']['血容量']) < 50, 'untreated bleeding prevents recovery');
const bone = bloodState(50, 100); bone['角色信息']['种族'] = '骨人';
assert.deepStrictEqual(B.tick(bone, 100), bone, 'skeletons never bleed or recover blood volume');
let blockedState = makeState();
blockedState['生命状态']['血容量'] = '-5.00/100.0';
blockedState['生命状态']['失血状态'] = '失血昏迷';
assert.throws(() => C.createBattleWithEnemyDef(blockedState, dummyEnemy(), { seed: 1 }), /失血昏迷/, 'blood-loss coma blocks entering the trial battle');

const app = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');
assert.ok(app.includes('battle-stagger-line') && app.includes('失衡阈值') && app.includes('当前失衡：下一次行动将被跳过'), 'battle unit cards disclose the local stagger rule');
assert.ok(app.includes('失血昏迷') && app.includes('失血状态'), 'health panel displays the blood-loss coma/death marker');
console.log('COMBAT MECHANICS EXPANSION TESTS PASSED! - weapon bleed factors persist through wounds/reload, stagger skips actions with a 2-round immunity, and blood volume has coma/death/recovery rules');
