const assert = require('assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const D = require(path.join(root, 'js', 'kenshi-combat-data.js'));
const L = require(path.join(root, 'js', 'kenshi-locale.js'));
const N = require(path.join(root, 'js', 'kenshi-combat-npc.js'));
const C = require(path.join(root, 'js', 'kenshi-combat.js'));
const P = require(path.join(root, 'js', 'kenshi-progression.js'));
const app = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

// Localization coverage: every online weapon/armor variant has a Chinese display name.
assert.strictEqual(Object.keys(D.WEAPONS).length, 480);
assert.strictEqual(Object.keys(D.ARMORS).length, 613);
let leaked = [];
for (const w of Object.values(D.WEAPONS)) {
  const zh = L.weaponName(w);
  if (/[A-Za-z]/.test(zh)) leaked.push(zh);
  assert.strictEqual(D.getWeapon(zh).id, w.id, 'localized weapon display name must resolve: ' + zh);
}
for (const a of Object.values(D.ARMORS)) {
  const zh = L.armorName(a);
  if (/[A-Za-z]/.test(zh)) leaked.push(zh);
  assert.strictEqual(D.getArmor(zh).id, a.id, 'localized armor display name must resolve: ' + zh);
}
assert.deepStrictEqual(leaked, []);
assert.strictEqual(L.weaponName(D.getWeapon('铁棒 - 制造者未知')), '铁棒 · 生锈的垃圾');
assert.strictEqual(L.weaponName(D.getWeapon('Nodachi · Edge Type 2')), '野太刀 · 刃行者 2 型');
assert.strictEqual(L.armorName(D.getArmor('Samurai Armour · High')), '武士盔甲 · 高');
assert.strictEqual(L.weaponCategoryLabel('melee'), '近战');
assert.strictEqual(L.armorKindLabel('heavy'), '重甲');
assert.strictEqual(D.getWeapon('铁棒 - 制造者未知').name, 'Iron Club · Rusted Junk', 'canonical raw name stays stable for existing saves');
assert.strictEqual(D.getArmor('粗布衣').name, 'Rag Shirt · Standard', 'legacy Chinese alias still resolves to canonical record');
assert.ok(html.indexOf('js/kenshi-locale.js') < html.indexOf('js/kenshi-combat-data.js'), 'locale global loads before combat data');
assert.ok(app.includes('function zhWeapon(') && app.includes('function zhArmor(') && app.includes('function zhEquipment('));
assert.ok(app.includes("displayName: itemInfo") === false && app.includes('itemInfo.displayName ? itemInfo.displayName : it.name'));

// Generated NPCs speak Chinese in UI and still serialize/resolve to real records.
for (let seed = 1; seed <= 20; seed++) {
  const g = N.generate({ seed: seed * 7919, tier: (seed % 3) + 1 });
  assert.ok(!/[A-Za-z]/.test(g.weapon + g.armors.join('') + g.description), 'generated NPC text should not leak English gear names: ' + g.description);
  assert.strictEqual(D.getWeapon(g.weapon).missing, false);
  g.armors.forEach(a => assert.ok(D.getArmor(a)));
  assert.strictEqual('guardChance' in g.ai, false);
  assert.deepStrictEqual(Object.keys(g.ai).sort(), ['aim', 'heavyChance']);
}

// Official 70% block baseline, skill routes, and removal of defense stance contract.
assert.strictEqual(C.TUNING.defenseBaseBlock, 0.70);
assert.strictEqual(C.TUNING.defenseAdvantagePerLevel, 0.012);
assert.strictEqual(C.TUNING.defenseDisadvantagePerLevel, 0.015);
assert.strictEqual(C.TUNING.guardHitPenalty, undefined);
assert.ok(!app.includes('防守蓄势') && !app.includes('防御姿态') && !app.includes('反击蓄势'));
assert.ok(!JSON.stringify(D.ENEMIES).includes('guardChance'));
assert.ok(!fs.readFileSync(path.join(root, 'js', 'kenshi-combat-npc.js'), 'utf8').includes('guardChance'));
assert.ok(app.includes('本次命中判定') && app.includes('目标持械，只能用近战防御格挡，不会用躲闪') && app.includes('当前武器技能：'));

// Researched XP ratios (level uses entry's real value before gain).
const B = P.TUNING.xpBase * P.TUNING.xpScale;
const near = (a, b, eps = 1e-12) => assert.ok(Math.abs(a - b) < eps, a + ' != ' + b);
assert.strictEqual(B, 7.5);
near(P.levelMultiplier(10) / P.levelMultiplier(90), Math.pow(91 / 11, 2), 1e-9);
near(P.levelMultiplier(10), Math.pow(91 / 101, 2));
near(P.levelMultiplier(90), Math.pow(11 / 101, 2));
assert.ok(P.levelMultiplier(10) > 68 * P.levelMultiplier(90));
// Same-relative-strength landed attack at equal skill: lv10 ~6.0884 points, lv90 ~0.088962 points (before race).
near(B * 1 * P.levelMultiplier(10), 6.088373688854034, 1e-12);
near(B * 1 * P.levelMultiplier(90), 0.08896186648367808, 1e-12);
// Underdog case: lv10 vs lv90 gets SOL6; lv90 vs lv10 gets SOL0.1.
assert.strictEqual(P.relativeFactor(10, 90), 6);
assert.strictEqual(P.relativeFactor(90, 10), 0.1);
assert.ok((B * 6 * P.levelMultiplier(10)) / (B * 0.1 * P.levelMultiplier(90)) > 4100);
// Damage/block event coefficients from the guide: landed weapon skill1, blocked0.4, dex blocked0.5×ratio.
assert.strictEqual(P.TUNING.weaponSkillBlocked, 0.1);
assert.strictEqual(P.TUNING.dexterityBlocked, 0.5);
assert.strictEqual(P.TUNING.toughnessBase, 1.33);
assert.strictEqual(P.TUNING.strengthMultiplier, 0.55);
assert.ok(P.TUNING.xpScale === 100, 'xp is percentage points of one fixed 100-point level');

console.log('COMBAT V2 / LOCALIZATION / XP RATIO TESTS PASSED!');
console.log(' - 480 melee weapons + 613 armor/clothing names that are localized round-trip to records; generated NPC gear localized: OK');
console.log(' - 70% equal-skill block baseline, 1.2%/1.5% slopes, defense route and guard removal contract: OK');
console.log(' - level10/level90 decay ratio 68.44×; lv10 beating lv90 vs reverse direction ~4106×: OK');
