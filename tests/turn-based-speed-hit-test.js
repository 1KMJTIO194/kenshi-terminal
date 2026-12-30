const assert = require('assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const C = require(path.join(root, 'js', 'kenshi-combat.js'));
const D = require(path.join(root, 'js', 'kenshi-combat-data.js'));
const close = (actual, expected, eps = 1e-12) => assert.ok(Math.abs(actual - expected) < eps, actual + ' != ' + expected);

const neutralWeapon = {
  id: 'benchmark-katana', slug: 'katana', name: '测试刀', baseType: 'Katana', cut: 0.5, blunt: 0,
  weight: 2, strengthRequired: 0, attackBonus: 0, defenceBonus: 0, armorPenetration: 0, bleed: '1.00x'
};
const heavyWeapon = {
  id: 'benchmark-axe', slug: 'fragment-axe', name: '测试重斧', baseType: 'Fragment Axe', cut: 0.3, blunt: 1.8,
  weight: 32, strengthRequired: 64, attackBonus: 0, defenceBonus: 0, armorPenetration: 0, bleed: '1.00x'
};
function unit(opts) {
  opts = opts || {};
  const weapon = opts.weapon || neutralWeapon;
  const attack = opts.attack === undefined ? 50 : opts.attack;
  const defense = opts.defense === undefined ? 50 : opts.defense;
  return {
    id: opts.id || 'unit', team: opts.team || 'player', name: opts.name || '测试者', animal: opts.animal === true,
    weaponName: weapon.name, weaponRecord: JSON.parse(JSON.stringify(weapon)),
    attributes: { '力量': opts.strength === undefined ? 100 : opts.strength, '敏捷': opts.dex === undefined ? 50 : opts.dex, '韧性': 50 },
    skills: {
      '近战攻击': attack, '近战防御': defense, '闪避': opts.dodge === undefined ? defense : opts.dodge,
      '武术': opts.martial === undefined ? attack : opts.martial, '武器技能': attack
    },
    combatSpeedMultiplier: opts.gear === undefined ? 1 : opts.gear
  };
}
function battle(attacker, defender, round) {
  return { player: attacker, enemy: defender, round: round === undefined ? 0 : round };
}
function details(attacker, defender, opts, round) {
  return C.hitChanceDetails(battle(attacker, defender, round), 'player', 'enemy', Object.assign({ aim: 'random' }, opts || {}));
}

// Same Dexterity, relevant attack/defense skill and gear: tempos cancel; there is no absolute speed buff.
const evenAttacker = unit({}), evenDefender = unit({});
const even = details(evenAttacker, evenDefender);
close(even.attackTempo, 1); close(even.defenseTempo, 1);
assert.strictEqual(even.speedHitModifier, 0);
close(even.chance, 0.30);

// Attack tempo and defense tempo move final hit in opposite directions.
const fastAttacker = details(unit({ dex: 80 }), unit({}));
close(fastAttacker.attackTempo, 1.18); close(fastAttacker.defenseTempo, 1.00);
close(fastAttacker.tempoEdge, 0.18); close(fastAttacker.speedHitModifier, 0.018);
close(fastAttacker.chance, 0.318);
const fastDefender = details(unit({}), unit({ dex: 80 }));
close(fastDefender.attackTempo, 1.00); close(fastDefender.defenseTempo, 1.18);
close(fastDefender.tempoEdge, -0.18); close(fastDefender.speedHitModifier, -0.018);
close(fastDefender.chance, 0.282);
assert.ok(fastDefender.chance < 0.30 && fastAttacker.chance > 0.30, 'defender speed lowers incoming hit and attacker speed raises it');

// Equipment speed is relative: the wearer's own tempo changes, with symmetric +-3pp at top stats.
const topA = unit({ dex: 100, attack: 100, defense: 100 }), topD = unit({ dex: 100, attack: 100, defense: 100 });
const slowAttacker = details(unit({ dex: 100, attack: 100, defense: 100, gear: 0.8 }), topD);
close(slowAttacker.attackTempo, 1.2); close(slowAttacker.defenseTempo, 1.5); close(slowAttacker.speedHitModifier, -0.03);
close(slowAttacker.chance, 0.27);
const slowDefender = details(topA, unit({ dex: 100, attack: 100, defense: 100, gear: 0.8 }));
close(slowDefender.attackTempo, 1.5); close(slowDefender.defenseTempo, 1.2); close(slowDefender.speedHitModifier, 0.03);
close(slowDefender.chance, 0.33);

// The local modifier is capped at +-8 percentage points, and the final hit still uses the existing 5..95 limits.
const cappedUp = details(unit({ dex: 100, attack: 100, defense: 100, gear: 1.1 }), unit({ dex: 0, attack: 0, defense: 0, gear: 0.5 }));
assert.strictEqual(cappedUp.speedHitModifier, 0.08);
const cappedDown = details(unit({ dex: 0, attack: 0, defense: 0, gear: 0.5 }), unit({ dex: 100, attack: 100, defense: 100, gear: 1.1 }));
assert.strictEqual(cappedDown.speedHitModifier, -0.08);
const highBase = details(unit({ attack: 100, defense: 1 }), unit({ attack: 1, defense: 0 }), { aim: 'random' });
assert.ok(highBase.chance <= C.TUNING.maxBlockChance);

// Strength shortfall only enters the common speed base. The old per-point direct hit subtraction is gone.
const heavyReady = unit({ dex: 100, attack: 100, defense: 100, strength: 64, weapon: heavyWeapon });
const heavy46 = unit({ dex: 100, attack: 100, defense: 100, strength: 46, weapon: heavyWeapon });
const heavy20 = unit({ dex: 100, attack: 100, defense: 100, strength: 20, weapon: heavyWeapon });
const guard = unit({ dex: 100, attack: 100, defense: 100 });
const readyHit = details(heavyReady, guard), short18 = details(heavy46, guard), short44 = details(heavy20, guard);
close(readyHit.speedHitModifier, 0, 1e-9); close(readyHit.chance, 0.30);
close(short18.attackTempo, 0.7895); close(short18.defenseTempo, 1.5);
close(short18.tempoEdge, -0.7105); close(short18.speedHitModifier, -0.071);
close(short18.chance, 0.229);
close(short44.speedHitModifier, -0.071);
close(short44.chance, short18.chance);
assert.ok(short18.chance > 0.30 - 18 * 0.005 - 0.071 + 0.001, 'missing 18 Strength must not subtract the old 9pp direct penalty in addition to speed');
assert.ok(short44.chance > 0.20, 'the strength speed penalty saturates after 18 missing points instead of growing without limit');

// Tempo uses currently effective skills and the action-specific route: unarmed attack -> Martial Arts, unarmed defense -> Dodge.
const unarmed = unit({ id: 'unarmed', attack: 1, martial: 20, defense: 99, dodge: 10, weapon: D.getWeapon('赤手空拳') });
const profile = C.speedTempoProfile(unarmed);
assert.ok(profile.applies);
assert.strictEqual(profile.attack.skillName, '武术'); assert.strictEqual(profile.attack.skillValue, 20);
assert.strictEqual(profile.defense.skillName, '闪避'); assert.strictEqual(profile.defense.skillValue, 10, 'armed melee defense 99 must not leak into unarmed defense tempo');
assert.strictEqual(profile.attack.requiredStrength, 0);

// A target already locked by full-turn stagger cannot defend; the local speed correction is not applied against it.
const slow = unit({ dex: 0, attack: 0, defense: 0 }), fast = unit({ dex: 100, attack: 100, defense: 100 });
const normal = C.speedHitDetails(battle(slow, fast, 3), 'player', 'enemy');
assert.ok(normal.applies && normal.modifier < 0);
fast.stagger = { skipRound: 3, skipActions: 0 };
const staggered = C.speedHitDetails(battle(slow, fast, 3), 'player', 'enemy');
assert.strictEqual(staggered.applies, false); assert.strictEqual(staggered.reason, 'staggered'); assert.strictEqual(staggered.modifier, 0);
close(details(slow, fast, {}, 3).speedHitModifier, 0);

// Animals are outside this humanoid turn-based tempo rule.
const animal = unit({ animal: true, dex: 100, attack: 100, defense: 100 });
const animalSpeed = C.speedHitDetails(battle(unit({}), animal), 'player', 'enemy');
assert.strictEqual(animalSpeed.applies, false); assert.strictEqual(animalSpeed.reason, 'animal'); assert.strictEqual(animalSpeed.modifier, 0);
assert.strictEqual(C.speedTempoProfile(animal).applies, false);

// Source/UI contract: the removed direct hit line stays gone and the three surfaces expose the same rule.
const combatSrc = fs.readFileSync(path.join(root, 'js', 'kenshi-combat.js'), 'utf8');
const appSrc = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');
assert.ok(!combatSrc.includes("num(weapon.strengthRequired, 0) - num(attacker.attributes['力量'], 1)) * 0.005"), 'legacy strength-to-hit direct penalty is removed');
assert.ok(combatSrc.includes('speedHitPerTempo: 0.10') && combatSrc.includes('maxSpeedHitModifier: 0.08'));
assert.ok(appSrc.includes('battle-tempo-line') && appSrc.includes('命中速度修正') && appSrc.includes('护甲速度与自动负重尚未接入'), 'battle UI exposes tempo values and the current data boundary');
assert.ok(combatSrc.includes('命中速度修正：攻击节奏与防御节奏') && combatSrc.includes('需求力量不足不再直接扣命中'), 'battle report explains the local adaptation');

console.log('TURN-BASED SPEED -> HIT TESTS PASSED! - normalized tempo difference, +-8pp cap, strength only through speed base, animal/stagger exclusions, and UI/report contracts');
