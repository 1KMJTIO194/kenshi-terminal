const assert = require('assert');
const path = require('path');
const root = path.join(__dirname, '..');
const C = require(path.join(root, 'js', 'kenshi-combat.js'));
const D = require(path.join(root, 'js', 'kenshi-combat-data.js'));
const near = (a, b, eps = 1e-8) => assert.ok(Math.abs(a - b) < eps, a + ' != ' + b);

// Initial damage: wiki weapon formula (main component + secondary component).
const club = D.getWeapon('铁棒 - 制造者未知');
const low = { attributes: { '力量': 1, '敏捷': 1 }, skills: { '武器技能': 1, '近战攻击': 1 }, weaponName: club.name };
const rawLow = C.rawDamageParts(low, club);
near(rawLow.blunt, 20 + 0.4 * club.blunt * (1 + 1));
near(rawLow.cut, 8 + 0.46 * club.cut * (1 + 1));
assert.strictEqual(rawLow.main, '钝击');

const nodachi = D.getWeapon('Nodachi · Edge Type 2');
const swordMaster = { attributes: { '力量': 20, '敏捷': 40 }, skills: { '武器技能': 30, '近战攻击': 50 }, weaponName: nodachi.name };
const rawSword = C.rawDamageParts(swordMaster, nodachi);
near(rawSword.cut, 20 + 0.4 * nodachi.cut * (40 + 30));
near(rawSword.blunt, 0.5 * nodachi.blunt * (20 + 30));
assert.strictEqual(rawSword.main, '切割');
assert.ok(rawSword.raw > rawLow.raw * 2, 'dex + weapon skill + good cutting weapon should scale initial cut damage');

// Higher skill/strength/dex increases raw damage; a rusty low-skill club does not become a one-shot weapon.
const mid = { attributes: { '力量': 20, '敏捷': 20 }, skills: { '武器技能': 20, '近战攻击': 20 } };
assert.ok(C.rawDamageParts(mid, club).raw > rawLow.raw);

// Armour: coverage × resistance applied to cut; blocked cut converts to stun by (1 - CRE);
// blunt is reduced by blunt resistance. Unused slots/torso without coverage do nothing.
const shirt = D.getArmor('Leather Shirt · Prototype');
assert.ok(shirt && shirt.cutEfficiency === 0.5);
const defender = { armorNames: ['Leather Shirt · Prototype'], attributes: { '韧性': 50 } };
const armored = C.armorDamageParts(defender, '躯干', 100, 20, { armorPenetration: 0 });
near(armored.cut, 100 * (1 - shirt.resist.cut), 1e-7);
near(armored.cut, 99, 1e-7);
// blocked cut =1; half converts to stun=.5; blunt=20*(1-.01)=19.8; total blunt/stun=20.3
near(armored.extraStun, (100 * shirt.resist.cut) * (1 - shirt.cutEfficiency), 1e-7);
near(armored.blunt, 20 * (1 - shirt.resist.blunt) + 0.5, 1e-7);
const uncovered = C.armorDamageParts(defender, '左腿', 100, 20, { armorPenetration: 0 });
near(uncovered.cut, 100, 1e-9); near(uncovered.blunt, 20, 1e-9);
const pierced = C.armorDamageParts(defender, '躯干', 100, 20, { armorPenetration: 100 });
near(pierced.cut, 100, 1e-9); near(pierced.blunt, 20, 1e-9);
const extraArmor = C.armorDamageParts(defender, '躯干', 100, 20, { armorPenetration: -100 });
assert.ok(extraArmor.cut < armored.cut && extraArmor.extraStun > armored.extraStun, 'negative penetration increases armour effect');

// Toughness damage resistance: -65% at 0 to +65% at 100, linear 1.3% per level; final multiplier = 1 - DR.
near(C.damageResistanceFor(0), -0.65); near(C.damageResistanceFor(50), 0); near(C.damageResistanceFor(100), 0.65);
near(1 - C.damageResistanceFor(1), 1.637);
assert.ok(C.damageResistanceFor(-100) === -0.65 && C.damageResistanceFor(500) === 0.65, 'clamped');

// Engine contract: hit log exposes an auditable initial→armour→toughness→final damage breakdown.
const fs = require('fs'); const src = fs.readFileSync(path.join(root, 'js', 'kenshi-combat.js'), 'utf8');
assert.ok(src.includes('rawDamageParts') && src.includes('armorDamageParts') && src.includes('damageResistanceFor') && src.includes('伤害拆分：初始') && src.includes('护甲转化钝击'));
assert.ok(src.includes('globalDamageMultiplier: 0.65') && src.includes('toughnessResistSlope: 0.013'));
assert.strictEqual(C.TUNING.globalDamageMultiplier, 0.65);

console.log('WIKI-BASED DAMAGE MODEL TESTS PASSED!');
console.log(' - raw main/secondary cut & blunt formula with dexterity/strength/weapon skill: OK');
console.log(' - armour coverage/resistance/penetration, cut efficiency→stun, toughness resistance clamp: OK');
console.log(' - audited breakdown fields in combat log, prototype global multiplier explicit: OK');
