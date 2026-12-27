const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const root = path.join(__dirname, '..');
const N = require(path.join(root, 'js', 'kenshi-nutrition.js'));
const C = require(path.join(root, 'js', 'kenshi-combat.js'));
const D = require(path.join(root, 'js', 'kenshi-combat-data.js'));
const Npc = require(path.join(root, 'js', 'kenshi-combat-npc.js'));
const Skills = require(path.join(root, 'js', 'kenshi-skills.js'));
const T = require(path.join(root, 'js', 'kenshi-thievery.js'));
const Injury = require(path.join(root, 'js', 'kenshi-injury.js'));
const YAML = require(path.join(root, 'js', 'kenshi-yaml.js'));
const W = { window: {}, globalThis: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'js', 'kenshi-data.js'), 'utf8'), W);
const clone = x => JSON.parse(JSON.stringify(x));
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, (msg || '') + ' expected ' + b + ', got ' + a);
function fresh() {
  const s = Skills.migrateState(YAML.parse(W.window.KENSHI_INITVAR_YAML));
  s['角色信息']['时间'] = '4676年07月12日 16:00';
  s['角色信息']['种族'] = '绿原之子';
  return N.ensureState(s);
}
function setHunger(s, h) { s['生命状态']['饱食度'] = h + '/250.0'; return s; }

// Thresholds and published formula outcomes.
assert.deepStrictEqual(N.THRESHOLDS, { malnutrition: 200, starving: 100, death: 0 });
assert.strictEqual(N.penaltyFactor('力量', 250), 1);
assert.strictEqual(N.penaltyFactor('力量', 200), 1);
assert.strictEqual(N.penaltyFactor('力量', 100), 0.1);
assert.strictEqual(N.penaltyFactor('力量', 150), 0.55);
assert.strictEqual(N.penaltyFactor('力量', 199), 0.991);
near(N.penaltyFactor('敏捷', 100), 0.82);
near(N.penaltyFactor('游泳', 100), 0.505);
near(N.penaltyFactor('劳动', 100), 0.625);
near(N.penaltyFactor('战地医生', 100), 0.70);
near(N.penaltyFactor('感知', 100), 0.732);
near(N.penaltyFactor('偷窃', 100), 0.8125);
near(N.penaltyFactor('奔跑', 100), 0.85);
near(N.penaltyFactor('近战攻击', 100), 0.925);
near(N.penaltyFactor('武术', 100), 0.925);
near(N.penaltyFactor('近战防御', 100), 0.95);
near(N.penaltyFactor('潜行', 100), 0.98);
assert.strictEqual(N.penaltyFactor('暗杀', 100), 1, 'assassination is unaffected by hunger');
assert.strictEqual(N.penaltyFactor('韧性', 100), 1);
assert.strictEqual(N.penaltyFactor('躲闪', 100), 1);
assert.strictEqual(N.penaltyFactor('任意未列出技能', 50), 1);
assert.strictEqual(N.statusOf(250).key, 'normal');
assert.strictEqual(N.statusOf(200).label, '正常');
assert.strictEqual(N.statusOf(199.9).label, '营养不良');
assert.strictEqual(N.statusOf(100).label, '营养不良');
assert.strictEqual(N.statusOf(99.9).label, '严重营养不良');
assert.strictEqual(N.statusOf(0).label, '饿死');
assert.strictEqual(N.statusOf(0).dead, true);

// Fainting threshold from the reference: 90 - 0.75×Toughness.
assert.strictEqual(N.blackoutThreshold(0), 90);
assert.strictEqual(N.blackoutThreshold(25), 71.25);
assert.strictEqual(N.blackoutThreshold(50), 52.5);
assert.strictEqual(N.blackoutThreshold(75), 33.75);
assert.strictEqual(N.blackoutThreshold(100), 15);
assert.strictEqual(N.blackoutChance(90, 0, 60), 0, 'no risk at/above threshold');
assert.ok(N.blackoutChance(89.9, 0, 60) > 0);
assert.strictEqual(N.blackoutChance(20, 100, 60), 0, 'high toughness survives until much lower hunger');
const chance80 = N.blackoutChance(80, 0, 30), chance40 = N.blackoutChance(40, 0, 30), chance20 = N.blackoutChance(20, 0, 30);
assert.ok(chance80 > 0 && chance40 > chance80 && chance20 > chance40, 'for fixed elapsed time, lower hunger increases fainting chance');
assert.ok(N.blackoutIntervalMinutes(10, 0) < N.blackoutIntervalMinutes(80, 0), 'check interval tightens as hunger falls');

// Time passage adjudicates periodic hunger blackout; feeding back above threshold clears the token/effect.
let a = fresh(); setHunger(a, '20.0'); a = N.ensureState(a);
let b = clone(a); b['角色信息']['时间'] = '4676年07月12日 16:10';
const ev = N.applyTimePassage(a, b, { roll: 0 });
assert.strictEqual(ev.minutes, 10);
assert.ok(ev.chance > 0 && ev.fainted === true);
assert.ok(b['生命状态']['身体状态'].includes('饥饿晕倒'));
assert.strictEqual(b['生命状态']['营养状态'], '严重营养不良');
assert.strictEqual(b['生命状态']['饥饿晕倒次数'], 1);
assert.ok(b['当前状态效果'].some(x => x.startsWith('饥饿晕厥：')));
let b2 = clone(b); b2['角色信息']['时间'] = '4676年07月12日 16:20';
const ev2 = N.applyTimePassage(b, b2, { roll: 0 });
assert.strictEqual(ev2.fainted, true, 'a later time interval can trigger another hunger blackout after the prior episode ends');
assert.strictEqual(b2['生命状态']['饥饿晕倒次数'], 2);
let b3 = clone(b2); b3['角色信息']['时间'] = '4676年07月12日 16:30';
const ev3 = N.applyTimePassage(b2, b3, { roll: 0.999999 });
assert.strictEqual(ev3.fainted, false, 'an episode can end without another blackout at the same hunger');
assert.ok(!b3['生命状态']['身体状态'].includes('饥饿晕倒'));
let c = clone(b3); setHunger(c, '180.0'); c = N.ensureState(c); N.clearBlackoutOnRecovery(c);
assert.ok(!c['生命状态']['身体状态'].includes('饥饿晕倒'));
assert.ok(!c['当前状态效果'].some(x => x.startsWith('饥饿晕厥：')));
assert.strictEqual(c['生命状态']['营养状态'], '营养不良');
const noAdvance = N.applyTimePassage(a, clone(a), { roll: 0 });
assert.strictEqual(noAdvance.fainted, false, 'same game time cannot trigger a new blackout');

// 0 hunger marks starvation death locally; feeding later must not resurrect a recorded starvation death.
let dead = fresh(); setHunger(dead, '0.0'); dead = N.ensureState(dead);
assert.strictEqual(dead['生命状态']['营养状态'], '饿死');
assert.ok(dead['生命状态']['身体状态'].includes('饿死') && dead['生命状态']['饿死'] === true);
assert.strictEqual(dead['生命状态']['健康值'], '0.0/100.0');
assert.ok(dead['当前状态效果'].some(x => x.startsWith('饿死：')));
let fed = clone(dead); setHunger(fed, '250.0'); fed = N.ensureState(fed);
assert.strictEqual(fed['生命状态']['营养状态'], '饿死');
assert.throws(() => C.createBattleWithEnemyDef(dead, D.getEnemy('hungry_bandit'), { seed: 1 }), /饥饿死亡/, 'starvation death blocks entering battle');
const bone = fresh(); bone['角色信息']['种族'] = '骨人'; setHunger(bone, '0.0'); N.ensureState(bone);
assert.strictEqual(bone['生命状态']['营养状态'], '无需进食');
assert.deepStrictEqual(N.factorMap(250), {});

// Combat now consumes the hunger-adjusted attribute/skill values while hunger >= 200 is neutral.
const full = fresh();
const hungry100 = setHunger(clone(full), '100.0');
const fullU = C.unitFromState(full), hungryU = C.unitFromState(hungry100);
near(hungryU.attributes['力量'], fullU.attributes['力量'] * 0.1);
near(hungryU.attributes['敏捷'], fullU.attributes['敏捷'] * 0.82);
near(hungryU.attributes['感知'], fullU.attributes['感知'] * 0.732);
assert.strictEqual(hungryU.attributes['韧性'], fullU.attributes['韧性']);
near(hungryU.skills['近战攻击'], fullU.skills['近战攻击'] * 0.925);
near(hungryU.skills['近战防御'], fullU.skills['近战防御'] * 0.95);
near(hungryU.skills['奔跑'], fullU.skills['奔跑'] * 0.85);
assert.strictEqual(hungryU.skills['闪避'], fullU.skills['闪避']);
const midway = C.unitFromState(setHunger(clone(full), '150.0'));
near(midway.attributes['力量'], fullU.attributes['力量'] * 0.55);
assert.ok(midway.attributes['力量'] > hungryU.attributes['力量'] && midway.attributes['力量'] < fullU.attributes['力量']);

// Thievery uses the same published penalties for 潜行/开锁/偷窃 (暗杀 unaffected).
let thiefFull = clone(full); Skills.findSkill(thiefFull, '偷窃').value = 10; Skills.findSkill(thiefFull, '偷窃').xp = 0; Skills.findSkill(thiefFull, '潜行').value = 10; Skills.findSkill(thiefFull, '潜行').xp = 0;
let thiefHungry = clone(thiefFull); setHunger(thiefHungry, '100.0');
near(T.effectiveSkill(thiefHungry, '偷窃'), T.effectiveSkill(thiefFull, '偷窃') * 0.8125);
near(T.effectiveSkill(thiefHungry, '潜行'), T.effectiveSkill(thiefFull, '潜行') * 0.98);
assert.strictEqual(T.effectiveSkill(thiefHungry, '暗杀'), T.effectiveSkill(thiefFull, '暗杀'));

// NPC vitals: default health100/hunger250, old relations upgraded, explicit values kept; hungry enemies fight weaker.
let rel = { '姓名': '饥饿的测试者', '关系类型': '陌生人', '好感度': 0, '描述': '瘦得厉害，已经很久没吃饭了。' };
let prof = Npc.generate({ seed: 42, tier: 1 });
let ns = { '角色信息': { '种族': '绿原之子' }, '人际关系': [{ ...rel, '健康': 55, '饱食': 100, '战斗档案': clone(prof) }] };
ns = Npc.ensureRelationProfiles(ns);
assert.strictEqual(ns['人际关系'][0]['健康'], 55);
assert.strictEqual(ns['人际关系'][0]['饱食'], 100);
const attached = Npc.profileFromRelation(ns['人际关系'][0], { relationIndex: 0 });
assert.strictEqual(attached.health, 55);
assert.strictEqual(attached.hunger, 100);
let old = { '角色信息': { '种族': '绿原之子' }, '人际关系': [clone(rel)] };
old = Npc.ensureRelationProfiles(old);
assert.strictEqual(old['人际关系'][0]['健康'], 100);
assert.strictEqual(old['人际关系'][0]['饱食'], 250);
assert.ok(old['人际关系'][0]['战斗档案'].skills['潜行'] >= 1);
let weakNPC = clone(attached); weakNPC.hunger = undefined;
let normalDef = Npc.generate({ seed: 42, tier: 1 });
const hungryEnemyUnit = C.unitFromEnemy(attached), fullEnemyUnit = C.unitFromEnemy(normalDef);
near(hungryEnemyUnit.attributes['力量'], fullEnemyUnit.attributes['力量'] * 0.1);
// The 55%-health NPC is also injured on every part, so its melee-attack multiplier is the
// combined hunger×limb value (0.7681), not hunger alone (0.925). See issue #46 / v0.18.
assert.ok(Math.abs(hungryEnemyUnit.skills['近战攻击'] - fullEnemyUnit.skills['近战攻击'] * Injury.factor('近战攻击', hungryEnemyUnit, 100)) < 0.0001, 'injured hungry enemy melee attack uses combined hunger×limb factor');
assert.ok(hungryEnemyUnit.skills['近战攻击'] < fullEnemyUnit.skills['近战攻击'] * 0.925, 'injured enemy is weaker than a healthy hungry enemy');
near(hungryEnemyUnit.limbs['头部'].value, fullEnemyUnit.limbs['头部'].max * 0.55, 'NPC health percent scales initial limb endurance');
let starved = { '角色信息': { '种族': '绿原之子' }, '人际关系': [{ ...clone(rel), '饱食': 0 }] };
starved = Npc.ensureRelationProfiles(starved);
assert.strictEqual(starved['人际关系'][0]['健康'], 0);
assert.strictEqual(starved['人际关系'][0]['饱食'], 0);
console.log('NUTRITION / NPC VITALS TESTS PASSED!');
console.log(' - official a/floor hunger penalty curve for all mapped stats; thresholds 200/100/0; faint threshold + increasing risk: OK');
console.log(' - combat + thievery effective values consume penalties; NPC health/hunger defaults, persisted overrides and enemy scaling: OK');
