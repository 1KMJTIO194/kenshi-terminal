const assert = require('assert');
const path = require('path');
const root = path.join(__dirname, '..');
const C = require(path.join(root, 'js', 'kenshi-combat.js'));
const D = require(path.join(root, 'js', 'kenshi-combat-data.js'));
const near = (a, b, eps = 1e-12) => assert.ok(Math.abs(a - b) < eps, a + ' != ' + b);

function unit(weapon, skills, attrs) {
  return { weaponName: weapon, skills: Object.assign({ '近战攻击': 1, '近战防御': 1, '闪避': 1, '武术': 1 }, skills || {}), attributes: Object.assign({ '力量': 100, '敏捷': 10 }, attrs || {}) };
}
function chance(player, enemy, opts) { return C.hitChanceFor({ player, enemy }, 'player', 'enemy', opts || { aim: 'random' }); }
const club = '铁棒 - 制造者未知';
assert.strictEqual(C.isUnarmedUnit({ weaponName: '赤手空拳' }), true);
assert.strictEqual(C.isUnarmedUnit({ weaponName: club }), false);

// Armed attacker -> unarmed target: target uses DODGE only; its melee defense value is irrelevant.
const armed = unit(club, { '近战攻击': 20, '近战防御': 1, '闪避': 1, '武术': 1 });
const bare = unit('赤手空拳', { '闪避': 10, '近战防御': 1, '武术': 1 });
const bareHighDef = JSON.parse(JSON.stringify(bare)); bareHighDef.skills['近战防御'] = 99;
const dodge10 = chance(armed, bare), sameWithHighDefense = chance(armed, bareHighDef);
near(dodge10, sameWithHighDefense);
const bareGoodDodge = JSON.parse(JSON.stringify(bare)); bareGoodDodge.skills['闪避'] = 30;
const dodge30 = chance(armed, bareGoodDodge);
assert.ok(dodge30 < dodge10, 'higher dodge must lower hit chance against an unarmed target');
const bareDodgeDetail = C.hitChanceDetails({ player: armed, enemy: bare }, 'player', 'enemy', { aim: 'random' });
const goodDodgeDetail = C.hitChanceDetails({ player: armed, enemy: bareGoodDodge }, 'player', 'enemy', { aim: 'random' });
const dodgeSkillDrop = (20 - 10) * 0.015 + (30 - 20) * 0.012;
near(goodDodgeDetail.blockChance - bareDodgeDetail.blockChance, dodgeSkillDrop, 1e-10);
near(dodge10 - dodge30, dodgeSkillDrop + (bareDodgeDetail.speedHitModifier - goodDodgeDetail.speedHitModifier), 1e-12);
assert.ok(goodDodgeDetail.speedHitModifier < bareDodgeDetail.speedHitModifier, 'the dodge skill difference also changes defense tempo, reflected separately in final hit');
assert.ok(!(dodge30 === dodge10));

// Armed defender: target uses MELEE DEFENSE only; its dodge value is irrelevant.
const guardTarget = unit(club, { '近战防御': 20, '闪避': 1, '近战攻击': 1, '武术': 1 });
const guardTargetDodge99 = JSON.parse(JSON.stringify(guardTarget)); guardTargetDodge99.skills['闪避'] = 99;
near(chance(armed, guardTarget), chance(armed, guardTargetDodge99), 1e-15);
const weakDefense = unit(club, { '近战防御': 10, '闪避': 99, '近战攻击': 1, '武术': 1 });
const strongDefense = unit(club, { '近战防御': 30, '闪避': 1, '近战攻击': 1, '武术': 1 });
assert.ok(chance(armed, strongDefense) < chance(armed, guardTarget));
assert.ok(chance(armed, weakDefense) > chance(armed, guardTarget));

// Unarmed attacker rolls MARTIAL ARTS, not melee attack; armed target defends with melee defense.
const martial = unit('赤手空拳', { '武术': 20, '近战攻击': 1, '近战防御': 1, '闪避': 1 });
const martialHighMelee = JSON.parse(JSON.stringify(martial)); martialHighMelee.skills['近战攻击'] = 100;
const defenderArmed = unit(club, { '近战防御': 20, '闪避': 1, '近战攻击': 1, '武术': 1 });
near(chance(martial, defenderArmed), chance(martialHighMelee, defenderArmed), 1e-15);
assert.ok(chance(martial, defenderArmed) > chance(unit('赤手空拳', { '武术': 10 }), defenderArmed));
// Unarmed attacker vs unarmed defender: attacker 武术 vs defender 躲闪.
const bareDefense = unit('赤手空拳', { '闪避': 10, '近战防御': 99 });
const unarmedVsUnarmed = chance(martial, bareDefense);
const bareDefenseHighDodge = JSON.parse(JSON.stringify(bareDefense)); bareDefenseHighDodge.skills['闪避'] = 30;
assert.ok(chance(martial, bareDefenseHighDodge) < unarmedVsUnarmed);

// Level slopes: defender higher gives +1.2% block (hit -0.012), lower gives -1.5% block (hit +0.015).
const equal = chance(unit('赤手空拳'), unit('赤手空拳'));
// Official/source baseline: equal skill = 70% block => only 30% hit.
near(equal, 1 - C.TUNING.defenseBaseBlock);
near(equal, 0.30);
assert.ok(chance(unit('赤手空拳', { '武术': 50 }), unit(club, { '近战防御': 1 })) === C.TUNING.maxBlockChance);
const clampedLow = chance(unit('赤手空拳', { '武术': 1 }), unit(club, { '近战防御': 100 }));
assert.ok(clampedLow >= C.TUNING.minBlockChance && clampedLow <= C.TUNING.minBlockChance + 0.004 + 1e-12, 'extreme skill gap is clamped to the 5% hit floor before small weapon modifiers');
const lowAim = chance(armed, guardTarget, { aim: '躯干' });
assert.ok(lowAim < chance(armed, guardTarget));
const detail = C.hitChanceDetails({ player: armed, enemy: guardTarget }, 'player', 'enemy', { aim: 'random' });
assert.strictEqual(detail.attackSkill, '近战攻击');
assert.strictEqual(detail.defenseSkill, '近战防御');
assert.strictEqual(detail.defenderUnarmed, false, 'armed defender must not be routed to dodge');
const bareDetail = C.hitChanceDetails({ player: armed, enemy: bare }, 'player', 'enemy', { aim: 'random' });
assert.strictEqual(bareDetail.defenseSkill, '躲闪');
assert.strictEqual(bareDetail.attackSkill, '近战攻击');

// Source-level contract: correct skill routing and final docs/tuning exist.
const src = require('fs').readFileSync(path.join(root, 'js', 'kenshi-combat.js'), 'utf8');
assert.ok(src.includes("var attackSkillName = animalAttacker ? '近战攻击' : (attackerUnarmed ? '武术' : '近战攻击');") && src.includes("var defenderDodges = defenderUnarmed && !animalDefender;") && src.includes("var defenderBlocks = !animalDefender;") && src.includes('blockChance = animalDefender ? 0 : clamp(blockChance'));
assert.ok(src.includes('defenseBaseBlock: 0.70') && src.includes('defenseAdvantagePerLevel: 0.012') && src.includes('defenseDisadvantagePerLevel: 0.015'));
assert.ok(!src.includes('guardChance') && !src.includes('guarding') && !src.includes('counterReady'), 'defense stance/counter action is removed');
console.log('HIT / DEFENSE SKILL ROUTING TESTS PASSED!');
console.log(' - armed attacker: vs unarmed uses 躲闪 only, vs armed uses 近战防御 only (other skill ignored): OK');
console.log(' - equal skills: 70% block / 30% hit baseline; level slopes and clamps: OK');
