const assert = require('assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const C = require(path.join(root, 'js', 'kenshi-combat.js'));
const N = require(path.join(root, 'js', 'kenshi-combat-npc.js'));
const P = require(path.join(root, 'js', 'kenshi-npc-progression.js'));
const S = require(path.join(root, 'js', 'kenshi-skills.js'));
const D = require(path.join(root, 'js', 'kenshi-combat-data.js'));
const clone = x => JSON.parse(JSON.stringify(x));

assert.strictEqual(P.VERSION, 'npc-progression-0.1');
const base = N.generate({ seed: 4242, tier: 1 });
const trainedProfile = clone(base);
Object.keys(trainedProfile.skills).forEach(k => { trainedProfile.skills[k] = Math.round((1 + (Number(k.length) % 5)) * 10) / 10; });
trainedProfile.attributes['力量'] = 12.5; trainedProfile.attributes['敏捷'] = 14.25; trainedProfile.attributes['韧性'] = 9.5;
const roundTrip = P.trainingStateToProfile(trainedProfile, P.profileToTrainingState(trainedProfile));
assert.deepStrictEqual(roundTrip.attributes, trainedProfile.attributes, 'numeric attributes round-trip through training state');
assert.deepStrictEqual(roundTrip.skills, trainedProfile.skills, 'numeric skill values round-trip through training state');

function profileOf(seed, race) {
  const p = N.generate({ seed, tier: 1 });
  if (race) p.race = race;
  p.generated = false; p.generatedBy = 'relation-profile'; p.relationIndex = 0; p.id = 'npc-train-' + seed; p.title = '敌对';
  return p;
}
function opponentProfile(seed) { return profileOf(seed); }
function fakeBattle(profile, logs, extras = {}) {
  return Object.assign({
    enemyDef: clone(profile), enemy: C.unitFromEnemy(profile), player: C.unitFromEnemy(opponentProfile(999)),
    allyDef: null, ally: null, log: logs, status: 'active', lethal: false
  }, extras);
}
function trainingLogs(enemyRounds, playerRounds) {
  const logs = [];
  for (let i = 0; i < enemyRounds; i++) logs.push({ kind: 'attack', actor: 'enemy', defender: 'player', hit: true, blocked: false, damage: 8 });
  for (let i = 0; i < playerRounds; i++) {
    logs.push({ kind: 'attack', actor: 'player', defender: 'enemy', hit: i % 3 === 0, blocked: i % 3 !== 0, damage: i % 3 === 0 ? 8 : 0 });
    if (i % 4 === 0) logs.push({ kind: 'attack', actor: 'enemy', defender: 'player', hit: true, blocked: false, damage: 8 });
  }
  return logs;
}

// 1. Real growth for a non-player humanoid: enemy profile, stored relation and battle unit all derive from the same rules.
const enemyProfile = profileOf(4242);
const originalEnemy = clone(enemyProfile);
const state = { '角色信息': { '姓名': '训练者', '种族': '绿原之子' }, '人际关系': [{ '姓名': enemyProfile.name, '关系类型': '敌对', '战斗档案': clone(enemyProfile) }] };
const battle = fakeBattle(enemyProfile, trainingLogs(12, 18));
const result = P.applyBattleXP(state, battle);
assert.ok(result.ok && result.enemyDef, 'enemy growth returns an updated enemy definition');
assert.deepStrictEqual(battle.enemyDef, originalEnemy, 'input battle is not mutated');
const firstAttack = profileOf(4242).skills['近战攻击'];
assert.ok(result.enemyDef.skills['近战攻击'] > firstAttack, 'enemy melee attack grows from its own landed attacks');
assert.ok(result.enemyDef.attributes['力量'] > originalEnemy.attributes['力量'], 'strength grows from fighting');
assert.ok(result.enemyDef.skills['近战防御'] >= 1 && result.enemyDef.skills['近战防御'] <= 100);
assert.ok(result.summary.includes('对手') && result.summary.includes('近战攻击') || result.summary.includes('近战防御'), 'growth summary lists learned skills');
assert.ok(result.results.length === 1 && result.results[0].side === 'enemy' && result.results[0].awards.length > 0);
assert.ok(result.results[0].levelUps.length > 0, 'low-level NPCs cross integer skill levels after sustained combat');
assert.deepStrictEqual(state['人际关系'][0]['战斗档案'], clone(enemyProfile), 'input state is not mutated');
assert.deepStrictEqual(result.state['人际关系'][0]['战斗档案'], result.enemyDef, 'the relationship stores the trained profile');
assert.strictEqual(result.state['人际关系'][0]['战斗档案'].relationIndex, 0);
assert.ok(N.validate(result.enemyDef).ok, 'trained NPC still passes the normal NPC validator');

// 2. Race XP multiplier is actually applied (Shek +20% Melee Attack here).
const green = profileOf(555, '绿原之子'), shek = profileOf(555, '沙克族');
const greenResult = P.applyBattleXP({ '人际关系': [{ '姓名': green.name, '战斗档案': clone(green) }] }, fakeBattle(green, trainingLogs(12, 18)));
const shekResult = P.applyBattleXP({ '人际关系': [{ '姓名': shek.name, '战斗档案': clone(shek) }] }, fakeBattle(shek, trainingLogs(12, 18)));
const greenGain = greenResult.enemyDef.skills['近战攻击'] - green.skills['近战攻击'];
const shekGain = shekResult.enemyDef.skills['近战攻击'] - shek.skills['近战攻击'];
assert.ok(greenGain > 0 && shekGain > 0);
assert.ok(Math.abs(shekGain / greenGain - 1.2) < 0.03, 'Shek receives the documented 1.2x melee-attack XP multiplier: ' + shekGain + ' vs ' + greenGain);

// 3. The same formulas are used for an ally, and its relationship profile is updated too.
const allyProfile = profileOf(777, '绿原之子');
allyProfile.relationIndex = 0;
const allyState = { '人际关系': [{ '姓名': allyProfile.name, '关系类型': '同伴', '战斗档案': clone(allyProfile) }] };
const allyLogs = trainingLogs(0, 0).concat(Array.from({ length: 14 }, (_, i) => ({ kind: 'attack', actor: 'ally', defender: 'enemy', hit: true, blocked: false, damage: 9 })));
const allyBattle = fakeBattle(profileOf(999), allyLogs, { allyDef: clone(allyProfile), ally: C.unitFromAllyDef(allyProfile) });
const allyResult = P.applyBattleXP(allyState, allyBattle, { sides: ['ally'] });
assert.ok(allyResult.allyDef && allyResult.allyDef.skills['近战攻击'] > allyProfile.skills['近战攻击'], 'ally grows from its attacks');
assert.strictEqual(allyResult.enemyDef, null, 'enemy growth can be excluded with sides');
assert.deepStrictEqual(allyResult.state['人际关系'][0]['战斗档案'], allyResult.allyDef, 'ally relation profile is written back');

// 4. Dead NPCs and animals never receive XP.
const deadBattle = fakeBattle(enemyProfile, trainingLogs(2, 2), { lethal: true, lethalTarget: 'enemy' });
deadBattle.enemy.dead = true;
const deadResult = P.applyBattleXP(state, deadBattle);
assert.strictEqual(deadResult.results.length, 0, 'dead enemy receives no combat growth');
const animalProfile = clone(enemyProfile); animalProfile.animal = true; animalProfile.limbHp = [100, 100, 100, 100, 100, 100, 100];
const animalBattle = fakeBattle(animalProfile, trainingLogs(2, 2));
animalBattle.enemy.animal = true;
assert.strictEqual(P.applyBattleXP(state, animalBattle).results.length, 0, 'animals are not given humanoid combat XP');

// 5. The app calls NPC progression after player XP and includes the result in the final report.
const app = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');
for (const token of ["window.KenshiNpcProgression.applyBattleXP(newState, battle)", "battle.enemyDef = npcXpResult.enemyDef", "battle.allyDef = npcXpResult.allyDef", "【NPC成长】"]) assert.ok(app.includes(token), 'app NPC progression wiring missing: ' + token);
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
assert.ok(html.indexOf('js/kenshi-progression.js') < html.indexOf('js/kenshi-npc-progression.js') && html.indexOf('js/kenshi-npc-progression.js') < html.indexOf('js/app.js'));

console.log('NPC COMBAT PROGRESSION TESTS PASSED! - enemy/ally XP reuse the player formula, race multipliers apply, active profiles and battle definitions are updated, and dead NPCs/animals are excluded');
