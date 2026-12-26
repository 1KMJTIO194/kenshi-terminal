const assert = require('assert');
const path = require('path');
const root = path.join(__dirname, '..');
const C = require(path.join(root, 'js', 'kenshi-combat.js'));
const D = require(path.join(root, 'js', 'kenshi-combat-data.js'));
const N = require(path.join(root, 'js', 'kenshi-combat-npc.js'));
const clone = x => JSON.parse(JSON.stringify(x));

const attrs = {}, combat = {}, survival = {}, limbs = {};
['力量', '敏捷', '韧性', '感知', '智力', '魅力'].forEach(n => { attrs[n] = { value: 1, xp: 0 }; });
['近战攻击', '近战防御', '闪避', '武术'].forEach(n => { combat[n] = { value: 1, xp: 0 }; });
['奔跑', '急救'].forEach(n => { survival[n] = { value: 1, xp: 0 }; });
D.LIMB_ORDER.forEach((p, i) => { limbs[p] = { value: D.RACES['绿原之子'].limbHp[i], max: D.RACES['绿原之子'].limbHp[i], status: '正常' }; });
const state = {
  '角色信息': { '姓名': '林七', '种族': '绿原之子', '位置': '边境之地 - 枢纽城' },
  '生命状态': { '健康值': '100.0/100.0' }, '身体部位状态': limbs, '当前状态效果': [], '人际关系': [],
  '装备状态': { '武器': { '主武器': '铁棒 - 制造者未知', '副武器': '无装备', '当前使用': '铁棒 - 制造者未知' }, '护甲': { '头部': '无', '上半身': '无', '下半身': '破烂缠腰布', '鞋子': '无', '腰部': '无', '内衣': '无', '内裤': '无' } },
  '属性与技能': { '基础属性': attrs, '战斗技能': combat, '生存与劳动技能': survival }
};

// Build real wins/losses with a locally generated challenger.
let win = null;
const def = N.generate({ seed: 12345, tier: 1 });
for (let seed = 1; seed <= 50 && !win; seed++) {
  let b = C.createBattleWithEnemyDef(state, def, { seed: seed * 7919 });
  let n = 0; while (b.status === 'active' && n < 60) { b = C.playerAction(b, 'attack', '躯干'); n++; }
  if (b.status === 'victory') win = b;
}
assert.ok(win, 'should find a deterministic victory against a generated challenger');
const lose = clone(win); lose.status = 'defeat';
const preset = C.createBattle(state, 'hungry_bandit', { seed: 1 });
const original = clone(state);

// Victory + generated opponent -> relationship entry, without mutating input.
const result = N.recruitDefeatedEnemy(state, win);
assert.strictEqual(result.ok, true);
assert.deepStrictEqual(state, original, 'recruitment must not mutate the original state');
assert.strictEqual(result.relationIndex, 0);
assert.strictEqual(result.relation['姓名'], def.name);
assert.strictEqual(result.relation['关系类型'], '同伴');
assert.strictEqual(result.relation['好感度'], 35);
assert.strictEqual(result.relation['位置'], '边境之地 - 枢纽城');
assert.strictEqual(result.relation['来源'], '试炼场招募');
assert.ok(result.relation['描述'].includes('试炼场') && result.relation['想法'].includes('跟着你'));
assert.strictEqual(result.state['人际关系'].length, 1);
assert.strictEqual(original['人际关系'].length, 0);
assert.strictEqual(result.state['人际关系'][0]['姓名'], def.name);

// Duplicate recruit, defeat, missing generated identity and preset opponents are refused.
assert.strictEqual(N.recruitDefeatedEnemy(result.state, win).ok, false, 'cannot recruit the same defeated challenger twice');
assert.strictEqual(N.recruitDefeatedEnemy(state, lose).ok, false, 'cannot recruit without victory');
assert.strictEqual(N.recruitDefeatedEnemy(state, preset).ok, false, 'fixed preset opponents are not recruitables');
const fake = clone(win); delete fake.enemyDef; assert.strictEqual(N.recruitDefeatedEnemy(state, fake).ok, false);
const partial = clone(result.state); partial['人际关系'][0]['来源'] = '普通叙事情节';
const another = clone(win); another.enemyDef = clone(def); another.enemyDef.name = def.name;
assert.strictEqual(N.recruitDefeatedEnemy(partial, another).ok, true, 'only recruit-tagged entries block duplicates');

// New recruit shows up as a selectable helper next time and maps to a valid ally definition.
const candidates = N.companionCandidates(result.state);
assert.strictEqual(candidates.length, 1);
assert.strictEqual(candidates[0].name, def.name);
assert.strictEqual(candidates[0].index, 0);
const allyDef = N.companionFromRelation(result.state['人际关系'][0], { relationIndex: 0, playerRace: '绿原之子' });
assert.strictEqual(allyDef.name, def.name);
assert.strictEqual(allyDef.generatedBy, 'companion');
assert.strictEqual(N.validate(allyDef).ok, true);
const teamBattle = C.createBattleWithEnemyDef(result.state, D.getEnemy('hungry_bandit'), { seed: 77, allyDef });
assert.strictEqual(teamBattle.ally.name, def.name);
assert.strictEqual(teamBattle.ally.team, 'player');

console.log('COMBAT CHARACTER INTERACTION TESTS PASSED!');
console.log(' - victory + generated opponent can be recruited into 人际关系 (companion, favor 35, location, flavor): OK');
console.log(' - duplicates / defeat / preset opponents refused; original state immutable: OK');
console.log(' - new recruit becomes an eligible, validated 2v1 helper: OK');
