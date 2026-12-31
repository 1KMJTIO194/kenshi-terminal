const assert = require('assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const C = require(path.join(root, 'js', 'kenshi-combat.js'));
const D = require(path.join(root, 'js', 'kenshi-combat-data.js'));
const IM = require(path.join(root, 'js', 'kenshi-item-meta.js'));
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
    combatSpeedMultiplier: opts.gear === undefined ? 1 : opts.gear,
    armorCombatSpeedMultiplier: opts.armorGear === undefined ? 1 : opts.armorGear,
    carriedWeight: opts.carriedWeight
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
assert.strictEqual(profile.attack.requiredStrength, 16, 'unarmed Strength requirement is 80% of effective Martial Arts');
assert.strictEqual(profile.attack.requirementSource, 'martial-arts-80pct');
assert.strictEqual(profile.defense.requiredStrength, 16, 'unarmed defense tempo uses the same Martial Arts strength requirement');
const unarmedShort = C.speedTempoFor(unit({ attack: 1, martial: 50, strength: 20, weapon: D.getWeapon('赤手空拳') }), 'attack');
close(unarmedShort.requiredStrength, 40); close(unarmedShort.strengthShortfall, 20); close(unarmedShort.strengthSpeedFactor, 1); close(unarmedShort.speedBase, 0.5);

// Armor speed data, armor-product use, and backpack x armor multiplication.
assert.strictEqual(D.VERSION, 'combat-prototype-0.5-cannibal-skav-race');
const armorRecords = Object.values(D.ARMORS);
assert.strictEqual(armorRecords.length, 613);
assert.strictEqual(armorRecords.filter(a => typeof a.combatSpeed === 'number' && Number.isFinite(a.combatSpeed) && a.combatSpeed > 0).length, 613, 'every armor record exposes a numeric combatSpeed');
assert.strictEqual(armorRecords.filter(a => a.combatSpeed !== 1).length, 146);
assert.strictEqual(D.getArmor('samurai-armour--standard').combatSpeed, 0.88);
assert.strictEqual(D.getArmor('samurai-armour--masterwork').combatSpeed, 0.94);
assert.strictEqual(D.getArmor('crab-armour--masterwork').combatSpeed, 0.9453);
assert.strictEqual(D.getArmor('chain-shirt--standard').combatSpeed, 0.97);
assert.strictEqual(D.getArmor('assassins-rags').combatSpeed, 1.1);
assert.strictEqual(D.getArmor('wooden-sandals').combatSpeed, 1.05);
assert.ok(armorRecords.filter(a => a.equipSlot === '头盔').every(a => a.combatSpeed === 1), 'headgear never changes combat speed');
const armorBody = D.getArmor('samurai-armour--standard').name, armorShirt = D.getArmor('chain-shirt--standard').name, armorHat = D.getArmor('tin-can--masterwork').name;
close(C.armorCombatSpeedProduct([armorBody, armorShirt, armorHat]), 0.8536);
const armoredTempo = C.speedTempoProfile(unit({ dex: 100, attack: 100, defense: 100, armorGear: 0.8536 })).attack;
close(armoredTempo.armorSpeedMultiplier, 0.8536); close(armoredTempo.gearSpeedMultiplier, 0.8536); close(armoredTempo.tempo, 1.2804);
const bothGear = C.speedTempoProfile(unit({ dex: 100, attack: 100, defense: 100, gear: 0.8, armorGear: 0.8536 })).attack;
close(bothGear.backpackSpeedMultiplier, 0.8); close(bothGear.armorSpeedMultiplier, 0.8536); close(bothGear.gearSpeedMultiplier, 0.6829);

// Automatic carried weight and load factor.
const emptyEquipment = { '装备状态': { '武器': { '主武器': '无装备', '副武器': '无装备' }, '护甲': { '头盔': '无', '铠甲': '无', '裤子': '无', '衬衫': '无', '鞋子': '无' }, '背包': '无' }, '物品栏': [] };
assert.strictEqual(IM.carriedWeight(emptyEquipment).totalWeight, 0);
const packed = JSON.parse(JSON.stringify(emptyEquipment));
packed['装备状态']['背包'] = '木质背包';
const katana = D.getWeapon('katana--catun-no-1');
packed['物品栏'] = ['铁板:2', katana.name + ':1'];
const packedWeight = IM.carriedWeight(packed);
close(packedWeight.contentsRawWeight, 4 + katana.weight);
close(packedWeight.contentsEffectiveWeight, 2 + katana.weight * 0.25, 1e-9);
close(packedWeight.totalWeight, 4 + 2 + katana.weight * 0.25, 1e-9);
assert.strictEqual(packedWeight.weightReduction, 0.5);
const worn = JSON.parse(JSON.stringify(emptyEquipment));
worn['装备状态']['武器']['主武器'] = katana.name;
worn['装备状态']['护甲']['铠甲'] = armorBody;
worn['物品栏'] = ['铁板:2'];
const wornWeight = IM.carriedWeight(worn);
close(wornWeight.weaponsWeight, katana.weight); close(wornWeight.armorWeight, 20.25); close(wornWeight.totalWeight, katana.weight + 20.25 + 4, 1e-9);
assert.strictEqual(wornWeight.weightReduction, 0);

const zeroLoad = C.encumbranceForUnit({ carriedWeight: 0, attributes: { '力量': 20 } });
assert.strictEqual(zeroLoad.capacity, 39); assert.strictEqual(zeroLoad.loadFactor, 1); assert.strictEqual(zeroLoad.encumbrancePercent, 0);
const atCapacity = C.encumbranceForUnit({ carriedWeight: 39, attributes: { '力量': 20 } });
assert.strictEqual(atCapacity.loadFactor, 1); assert.strictEqual(atCapacity.encumbrancePercent, 0); assert.strictEqual(atCapacity.weightRatioPercent, 100);
const twice = C.encumbranceForUnit({ carriedWeight: 78, attributes: { '力量': 20 } });
close(twice.loadFactor, 0.4737, 1e-4); close(twice.encumbrancePercent, 52.6316, 1e-4); close(twice.weightRatioPercent, 200);
const extreme = C.encumbranceForUnit({ carriedWeight: 780, attributes: { '力量': 20 } });
assert.strictEqual(extreme.loadFactor, 0); assert.strictEqual(extreme.encumbrancePercent, 100);

// Full unit integration: real state weight, capacity, load factor, armor products, and derived states.
function loadState(inventory, armor) {
  const limbs = {};
  D.LIMB_ORDER.forEach((p, i) => { limbs[p] = { value: D.RACES['绿原之子'].limbHp[i], max: D.RACES['绿原之子'].limbHp[i], status: '正常' }; });
  function attr(v) { return { value: v, xp: 0 }; }
  const armorSlots = { '头盔': '无', '铠甲': '无', '裤子': '无', '衬衫': '无', '鞋子': '无' };
  Object.assign(armorSlots, armor || {});
  return {
    '角色信息': { '姓名': '负重测试', '种族': '绿原之子' }, '生命状态': { '健康值': '100.0/100.0', '饱食度': '250.0/250.0', '疲劳度': '0.0/100.0' },
    '身体部位状态': limbs,
    '装备状态': { '武器': { '主武器': '赤手空拳', '副武器': '无装备', '当前使用': '赤手空拳' }, '护甲': armorSlots, '背包': '无' },
    '属性与技能': { '基础属性': { '力量': attr(20), '敏捷': attr(50), '韧性': attr(50), '感知': attr(50), '智力': attr(1), '魅力': attr(1) }, '战斗技能': { '近战攻击': attr(50), '近战防御': attr(50), '闪避': attr(50), '武术': attr(5) }, '运动技能': { '奔跑': attr(10) }, '武器技能': {} },
    '物品栏': inventory || []
  };
}
const heavyUnit = C.unitFromState(loadState(['布料:78']));
close(heavyUnit.carriedWeight, 78); close(heavyUnit.carryCapacity, 39); close(heavyUnit.loadFactor, 0.4737, 1e-4); close(heavyUnit.loadPercent, 52.6316, 1e-4); close(heavyUnit.weightRatioPercent, 200);
assert.strictEqual(heavyUnit.loadSource, 'computed');
const heavyTempo = C.speedTempoProfile(heavyUnit).attack;
close(heavyTempo.loadFactor, 0.4737, 1e-4); close(heavyTempo.weightRatioPercent, 200);
assert.ok(heavyTempo.tempo < C.speedTempoProfile(C.unitFromState(loadState([]))).attack.tempo, 'computed load lowers the speed base');
const armoredUnit = C.unitFromState(loadState([], { '铠甲': armorBody, '衬衫': armorShirt, '头盔': armorHat }));
close(armoredUnit.armorCombatSpeedMultiplier, 0.8536);
assert.strictEqual(armoredUnit.carriedWeight, 20.25 + 6.75 + 6.25);
const enemyUnit = C.unitFromEnemy({
  id: 'loadout-test', name: '负载敌人', title: '测试', race: '绿原之子', weapon: katana.name, armors: [armorBody, armorShirt, armorHat], threat: 1,
  attributes: { '力量': 50, '敏捷': 50, '韧性': 50, '感知': 50, '智力': 1, '魅力': 1 },
  skills: { '近战攻击': 50, '近战防御': 50, '躲闪': 50, '武术': 50, '武器技能': 50 }, ai: {}
});
close(enemyUnit.armorCombatSpeedMultiplier, 0.8536);
close(enemyUnit.carriedWeight, katana.weight + 20.25 + 6.75 + 6.25, 1e-9);
assert.strictEqual(enemyUnit.carriedWeight > 0, true);
assert.strictEqual(enemyUnit.loadSource, 'computed');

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
assert.ok(appSrc.includes('battle-tempo-line') && appSrc.includes('护甲速度 ×') && appSrc.includes('自动负重'), 'battle UI exposes tempo, armor speed and automatic load');
assert.ok(combatSrc.includes('命中速度修正：攻击节奏与防御节奏') && combatSrc.includes('需求力量不足不直接扣命中') && combatSrc.includes('自动计算的负重'), 'battle report explains the local adaptation and its current inputs');

console.log('TURN-BASED SPEED -> HIT TESTS PASSED! - normalized tempo difference, armor/backpack gear products, automatic encumbrance, unarmed 80% Strength requirement, animal/stagger exclusions, and UI/report contracts');
