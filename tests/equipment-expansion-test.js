const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const root = path.join(__dirname, '..');
const D = require(path.join(root, 'js', 'kenshi-combat-data.js'));
const L = require(path.join(root, 'js', 'kenshi-locale.js'));
const Items = require(path.join(root, 'js', 'kenshi-items.js'));
const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, a + ' vs ' + b);

// 1. Same pinned source, expanded armor catalog; melee weapon data unchanged.
assert.strictEqual(D.VERSION, 'combat-prototype-0.5-cannibal-skav-race');
assert.strictEqual(D.SOURCE.commit, '83abc179fafa63b826d7f2662c4a18a134a9e6c1');
assert.strictEqual(D.SOURCE.armorPages, 128);
assert.strictEqual(D.SOURCE.expandedArmorPages, 81);
assert.strictEqual(D.SOURCE.armorRecords, 613);
assert.strictEqual(Object.keys(D.ARMORS).length, 613);
assert.strictEqual(new Set(Object.values(D.ARMORS).map(a => a.slug)).size, 130);
assert.strictEqual(Object.keys(D.WEAPONS).length, 480, 'melee weapon count stays unchanged');
assert.strictEqual(Object.keys(D.RANGED_WEAPONS).length, 42);
assert.strictEqual(new Set(Object.values(D.RANGED_WEAPONS).map(a => a.slug)).size, 7);
assert.strictEqual(Object.keys(D.AMMUNITION).length, 4);
assert.ok(D.SOURCE.crossbowPages === 7 && D.SOURCE.rangedRecords === 42 && D.SOURCE.ammunitionRecords === 4);
// Existing old records were not replaced or re-derived.
assert.strictEqual(D.getArmor('armoured-hood--standard').value, 1693);
assert.strictEqual(D.getArmor('crab-armour--masterwork').value, 26019);
assert.strictEqual(D.getWeapon('铁棒 - 制造者未知').id, 'iron-club--rusted-junk');

// Every new armor page contributes real records from its own source revision.
const oldSlugs = new Set(['armoured-face-plates','armoured-hood','armoured-rag-skirt','armoured-rags','assassins-rags','black-cloth-shirt','black-rag-shirt','blackened-chain-hive-shirt','blackened-chain-shirt','cargopants-padded','cargopants-reinforced','chain-shirt','cloth-shirt','conscript-leather-armour','crab-armour','crab-helmet','crab-trousers','dark-leather-shirt','drifters-boots','drifters-leather-jacket','drifters-leather-pants','dustcoat','dyed-rag-shirt','dyed-robes','dyed-trousers','hack-stopper-pants','halfpants-ragged','hiver-chain-shirt','holy-servant-rags','leather-hive-vest','leather-shirt','leather-turtleneck','leather-vest','mercenary-leather-armour','monk-robe','ninja-pants','ninja-rags','plate-jacket','plated-drifters-leather-pants','rag-loincloth','rag-shirt','samurai-armour','samurai-clothpants','samurai-helmet','stout-hessian','traders-leathers','traders-wooden-backpack','wooden-backpack','wooden-sandals']);
const newRecords = Object.values(D.ARMORS).filter(a => !oldSlugs.has(a.slug));
assert.strictEqual(newRecords.length, 369);
assert.strictEqual(new Set(newRecords.map(a => a.slug)).size, 81);
for (const a of Object.values(D.ARMORS)) {
  assert.ok(a.source === 'online-wiki' && a.revision && a.sourceFile && a.sourceTitle, 'provenance '+a.id);
  if (a.kind === 'accessory') assert.strictEqual(a.equipSlot, '', 'backpack/accessory has no armor slot '+a.id);
  else assert.ok(D.ARMOR_SLOTS.includes(a.equipSlot), 'valid slot '+a.id);
  assert.ok(a.armorClass === a.kind);
  assert.ok(a.resist && Number.isFinite(a.resist.cut) && Number.isFinite(a.resist.blunt));
  assert.ok(Number.isFinite(a.fistInjuryMult) && a.fistInjuryMult >= 0 && a.fistInjuryMult <= 1);
  if (a.grade !== '—') assert.ok(Number.isFinite(a.value) && a.value > 0 && Number.isFinite(a.weight) && a.weight >= 0);
}
for (const a of newRecords) assert.ok(Object.keys(L.ARMOR_BY_SLUG).includes(a.slug) || a.slug === 'human-skin', 'localized new slug '+a.slug);
for (const slug of Object.keys(L.ARMOR_BY_SLUG)) assert.ok(Object.values(D.ARMORS).some(a => a.slug === slug), 'locale entry maps to armor slug '+slug);
assert.strictEqual(Object.keys(L.ARMOR_BY_SLUG).length, 130);

// 2. Numeric spot checks against parsed source tables (standard grades use decimal fractions, currency integer).
const plate = D.getArmor('雇佣兵板甲 · 标准');
assert.strictEqual(plate.id, 'mercenary-plate--standard');
assert.strictEqual(plate.kind, 'heavy'); assert.strictEqual(plate.equipSlot, '铠甲'); assert.strictEqual(plate.material, 'Plate');
assert.strictEqual(plate.value, 6061); assert.strictEqual(plate.weight, 20);
near(plate.resist.cut, 0.32); near(plate.resist.blunt, 0.21); near(plate.cutEfficiency, 0.8); near(plate.coverage['躯干'], 1); near(plate.coverage['腹部'], 0.7); near(plate.coverage['右臂'], 0.9);
assert.strictEqual(plate.fistInjuryMult, 0.5); assert.strictEqual(plate.fistProtection, 0.5);
const boots = D.getArmor('武士靴 · 模本');
assert.strictEqual(boots.equipSlot, '鞋子'); assert.strictEqual(boots.kind, 'heavy'); assert.strictEqual(boots.value, 89); assert.strictEqual(boots.weight, 4);
near(boots.resist.cut, 0.1375); near(boots.resist.blunt, 0.0325); near(boots.cutEfficiency, 1); near(boots.coverage['左腿'], 0.4); near(boots.coverage['右腿'], 0.4);
const hats = D.getArmor('三角帽');
assert.strictEqual(hats.id, 'tricorn-hat--prototype', 'ungraded base name resolves to lowest available grade first');
assert.strictEqual(hats.equipSlot, '头盔'); assert.strictEqual(hats.kind, 'light'); assert.strictEqual(hats.value, 24);
const straw = D.getArmor('草帽');
assert.strictEqual(straw.id, 'straw-hat'); assert.strictEqual(straw.equipSlot, '头盔'); assert.strictEqual(straw.kind, 'clothing'); assert.strictEqual(straw.value, 50); assert.strictEqual(straw.weight, 1);
const bindings = D.getArmor('武术家绑带');
assert.strictEqual(bindings.id, 'martial-artist-bindings'); assert.strictEqual(bindings.equipSlot, '衬衫'); assert.strictEqual(bindings.kind, 'clothing'); assert.strictEqual(bindings.value, 100);
assert.strictEqual(bindings.fistInjuryMult, 0.3); assert.strictEqual(bindings.fistProtection, 0.7);
const pants = D.getArmor('工装裤');
assert.strictEqual(pants.id, 'cargopants'); assert.strictEqual(pants.equipSlot, '裤子'); assert.strictEqual(pants.value, 100); near(pants.weight, 0.4);
const longcoatH = D.getArmor('大衣 · 高'), longcoatS = D.getArmor('大衣 · 标准');
assert.strictEqual(longcoatH.equipSlot, '铠甲'); near(longcoatH.coverage['右臂'], 0.9, 1e-12); near(longcoatH.coverage['左臂'], 0.9, 1e-12);
near(longcoatS.coverage['右臂'], 1, 1e-12); near(longcoatH.coverage['右腿'], 0.6, 1e-12);
const camo = D.getArmor('沼泽忍者破布');
assert.strictEqual(camo.id, 'swamp-ninja-rags--shoddy', 'special five-column/4-grade page starts at Shoddy');
assert.strictEqual(D.getArmor('沼泽忍者破布 · 标准'), null);
assert.ok(D.getArmor('沼泽忍者破布 · 高') && D.getArmor('沼泽忍者破布 · 杰作'));

// 3. Chinese lookup, official item metadata, and slot inference work through existing consumers.
for (const slug of Object.keys(L.ARMOR_BY_SLUG)) {
  const any = Object.values(D.ARMORS).find(a => a.slug === slug);
  const zh = L.armorName(any);
  const found = D.getArmor(zh);
  assert.ok(found && found.slug === slug, 'localized armor round-trip '+zh);
}
const item = Items.getItemInfo('雇佣兵板甲 · 标准');
assert.ok(item && item.kind === 'armor' && item.displayName === '雇佣兵板甲 · 标准' && item.value === 6061 && item.weight === 20);
const strawItem = Items.getItemInfo('草帽');
assert.ok(strawItem && strawItem.kind === 'armor' && strawItem.value === 50 && strawItem.displayName === '草帽');
assert.ok(D.armorSlotOf('装有金属片的长靴') === '鞋子' && D.armorSlotOf('武术家绑带') === '衬衫');

// 4. Opening starter pools now resolve fully to local armor records of the correct slot.
const W = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'js', 'kenshi-data.js'), 'utf8'), W);
let checkedGear = 0;
for (const op of W.window.KENSHI_OPENINGS) for (const p of op.startProfiles || []) for (const [slot, names] of Object.entries(p.gearPools || {})) for (const name of names) {
  const rec = D.getArmor(name); assert.ok(rec && rec.equipSlot === slot, p.id + ' gear resolves '+slot+': '+name); checkedGear++;
}
assert.ok(checkedGear >= 75, 'all starter pools checked: '+checkedGear);
assert.strictEqual(D.getArmor('雇佣兵板甲').grade, 'Prototype');

// 5. Ranged reference catalog: parsed range stats, grades and ammo, kept outside melee combat.
assert.strictEqual(D.getWeapon('废品弩').missing, true, 'crossbows never enter the melee weapon table');
const junk = D.getRangedWeapon('废品弩');
assert.strictEqual(junk.id, 'junkbow--prototype'); assert.strictEqual(junk.category, 'ranged'); assert.strictEqual(junk.requiredSkill, 90);
near(junk.damageMin, 11.425); near(junk.damageMax, 22.46); near(junk.accuracyDeviation, 11.7); near(junk.reloadMin, 2.95); near(junk.reloadMax, 3.95);
near(junk.range, 30.5); near(junk.velocity, 81.65); near(junk.bleedMultiplier, 0.5); assert.strictEqual(junk.value, 513); assert.strictEqual(junk.weight, 2);
assert.ok(junk.ammunition.includes('Toothpicks') && junk.revision === '84670');
const ranger = D.getRangedWeapon('射弩 · 标准');
assert.strictEqual(ranger.id, 'ranger--standard'); near(ranger.damageMin, 28.8); near(ranger.damageMax, 43.2); near(ranger.reloadMin, 2.6); near(ranger.reloadMax, 4.3); assert.strictEqual(ranger.requiredSkill, 60); assert.strictEqual(ranger.value, 4460);
const eagle = D.getRangedWeapon('鹰之十字弩 · 杰作');
assert.strictEqual(eagle.id, 'eagles-cross--masterwork'); near(eagle.damageMin, 76.85); near(eagle.damageMax, 127.35); near(eagle.range, 188); assert.strictEqual(eagle.value, 30928); assert.strictEqual(eagle.weight, 9);
assert.strictEqual(D.getRangedWeapon('旧世界弩Mk1 · 高').slug, 'oldworld-bow-mki');
assert.ok(D.getRangedWeapon('牙签弩') && D.getRangedWeapon('弹簧弩') && D.getRangedWeapon('旧世界弩（Mk1、Mk2） · 赝品'));
assert.strictEqual(L.crossbowName(junk), '废品弩 · 模本'); assert.strictEqual(L.crossbowName(eagle), '鹰之十字弩 · 杰作');
const toothpicks = D.getAmmunition('弩矢【牙签】');
assert.ok(toothpicks && toothpicks.charges === 40 && toothpicks.cost === 243 && toothpicks.usedWith.includes('Junkbow') && toothpicks.usedWith.includes('Tooth Pick'));
assert.strictEqual(D.getAmmunition('弩矢（标准）').charges, 30); assert.strictEqual(D.getAmmunition('弩矢【重型】').charges, 20); assert.strictEqual(D.getAmmunition('弩矢【长程】').charges, 10);
for (const a of Object.values(D.RANGED_WEAPONS)) assert.ok(a.source === 'online-wiki' && a.revision && a.value > 0 && a.damageMin > 0 && a.damageMax >= a.damageMin && a.range > 0);

console.log('EQUIPMENT EXPANSION TESTS PASSED! - 81 new armor/clothing pages, 369 new records, 42 crossbows and 4 ammo records parsed from pinned wiki; source stats, grade order, localization, item lookup and opening pools verified');
