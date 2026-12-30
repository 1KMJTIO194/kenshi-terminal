const assert = require('assert');
const path = require('path');
const root = path.join(__dirname, '..');
const T = require(path.join(root, 'js', 'kenshi-npc-templates.js'));
const N = require(path.join(root, 'js', 'kenshi-combat-npc.js'));
const D = require(path.join(root, 'js', 'kenshi-combat-data.js'));
const clone = x => JSON.parse(JSON.stringify(x));
const RACES = ['绿原之子', '焦土之子', '沙克族', '蜂巢族王子', '蜂巢族兵蜂', '蜂巢族工蜂', '骨人'];

assert.strictEqual(T.VERSION, 'npc-templates-0.2-worldbook-expanded');
assert.strictEqual(T.TEMPLATES.length, 10);
const drifter = T.getTemplate('drifter'), bounty = T.getTemplate('bar_bounty_hunter');
assert.ok(drifter && bounty, 'both new worldbook roles are registered templates');
assert.strictEqual(T.getTemplate('漂流者').id, 'drifter');
assert.strictEqual(T.getTemplate('酒吧赏金猎人').id, 'bar_bounty_hunter');
assert.strictEqual(T.resolve({ 姓名: '酒馆里沉默的漂流者', 关系类型: '中立' }).template.id, 'drifter');
assert.strictEqual(T.resolve({ 姓名: '酒馆赏金猎人·灰帽', 关系类型: '中立' }).template.id, 'bar_bounty_hunter');
assert.strictEqual(T.resolve({ 姓名: '普通旅人', 描述: '听说附近有漂流者和酒吧赏金猎人。' }).template, null, 'narrative description still cannot auto-classify');

// 2. FCS ranges from worldbook entries 1165/1166, without pretending P4 or ranged combat is local.
const R = (lo, hi) => [lo, hi];
assert.deepStrictEqual(JSON.parse(JSON.stringify(drifter.attributes)), { '力量': R(28, 68), '韧性': R(28, 68), '敏捷': R(28, 68), '感知': R(20, 60) });
assert.deepStrictEqual(JSON.parse(JSON.stringify(bounty.attributes)), { '力量': R(11, 19), '韧性': R(11, 19), '敏捷': R(11, 19), '感知': R(-3, 5) });
for (const [id, t, expected] of [
  ['drifter', drifter, { '近战攻击': R(28, 68), '躲闪': R(-15.2, 24.8), '炮塔': R(20, 60), '潜行': R(-19, 21), '暗杀': R(24, 24), '战地医生': R(28, 68), '科学': R(1, 1), '十字弩工匠': R(1, 1), '烹饪': R(1, 1) }],
  ['bar_bounty_hunter', bounty, { '近战攻击': R(11, 19), '躲闪': R(-2.5, 5.5), '炮塔': R(11, 19), '十字弩': R(-3, 5), '潜行': R(-3, 5), '暗杀': R(7.5, 7.5), '战地医生': R(11, 19), '科学': R(1.2, 1.2), '耕作': R(1.2, 1.2) }]
]) {
  assert.equal(Object.keys(t.skills).length, 29, id + ' has all 29 non-attribute skills');
  for (const [skill, range] of Object.entries(expected)) assert.deepStrictEqual(JSON.parse(JSON.stringify(t.skills[skill])), range, id + ' ' + skill);
  assert.deepStrictEqual(Array.from(t.races).sort(), RACES.slice().sort());
  assert.deepStrictEqual(Array.from(t.unsupportedRaces), ['P4单体']);
  assert.strictEqual(t.fcsType, 'OT_ADVENTURER');
  assert.ok(t.gear.armorQuality && t.gear.armorBase, id + ' declares base item pools and separate armor quality rolls');
  assert.strictEqual(t.gear.armor.length, 5, id + ' uses five armor slots');
  const allArmor = new Set([].concat(...t.gear.armor));
  for (const base of [].concat(...t.gear.armorBase)) {
    const rec = D.getArmor(base);
    assert.ok(rec, id + ' base item resolves: ' + base);
    if (rec.grade === '—') assert.ok(allArmor.has(base), id + ' ungraded base item is also a generated candidate: ' + base);
    else assert.strictEqual(rec.grade, 'Prototype', id + ' graded base pools start from the prototype record: ' + base);
  }
  assert.ok(t.inventory && Object.keys(t.inventory).length);
}
assert.strictEqual(drifter.threat, 3); assert.strictEqual(bounty.threat, 2);
assert.strictEqual(drifter.genderChanceFemale, 0.5); assert.strictEqual(bounty.genderChanceFemale, 0.65);
assert.deepStrictEqual(JSON.parse(JSON.stringify(drifter.inventory)), { '标准急救包': 1 });
assert.deepStrictEqual(JSON.parse(JSON.stringify(bounty.inventory)), { '标准急救包': 2 });
assert.ok(drifter.source.kind === 'local-worldbook' && drifter.source.entryId === 1165 && drifter.source.version === 'user-detailed-v13-npc-combat-templates');
assert.ok(bounty.source.kind === 'local-worldbook' && bounty.source.entryId === 1166 && bounty.source.version === 'user-detailed-v13-npc-combat-templates');
assert.ok(drifter.unmappedWikiGear.some(x => x.includes('Ranger')) && drifter.unmappedWikiGear.some(x => x.includes('Tooth Pick')));
assert.deepStrictEqual(JSON.parse(JSON.stringify(drifter.rangedGear)), [
  { name: 'Ranger', nameZh: '射弩', chance: 0.25 },
  { name: 'Toothpick', nameZh: '牙签弩', chance: 0.04 }
]);
assert.ok(drifter.localBoundaries.some(x => x.includes('P4单体')) && drifter.localBoundaries.some(x => x.includes('联合城悬赏')));

// 3. Weapon makers and armor quality policies match the supplied records.
assert.ok(drifter.gear.weapons.length === 3 && drifter.gear.weapons.every(id => D.getWeapon(id).manufacturer === 'Catun Scrapmaster'));
assert.ok(bounty.gear.weapons.length === 3 && bounty.gear.weapons.every(id => D.getWeapon(id).manufacturer === 'Ancient'));
assert.strictEqual(drifter.gear.armorQuality.base, 'standard'); assert.strictEqual(drifter.gear.armorQuality.upgrade, 'high'); assert.strictEqual(drifter.gear.armorQuality.upgradeChance, 0.08);
assert.strictEqual(bounty.gear.armorQuality.base, 'high'); assert.strictEqual(bounty.gear.armorQuality.upgrade, 'specialist'); assert.strictEqual(bounty.gear.armorQuality.upgradeChance, 0.05);
for (const t of [drifter, bounty]) {
  const baseGrade = t === drifter ? 'Standard' : 'High', upgradedGrade = t === drifter ? 'High' : 'Specialist';
  for (let slot = 0; slot < t.gear.armor.length; slot++) {
    for (const id of t.gear.armor[slot]) {
      const rec = D.getArmor(id);
      assert.ok(rec, 'valid armor ' + id);
      assert.ok(rec.equipSlot === D.getArmor(t.gear.armorBase[slot][0]).equipSlot, 'armor slot matches base pool ' + id);
      if (t.gear.armorBase[slot].includes(id)) assert.ok(rec.grade === '—' || rec.grade === 'Prototype', 'base pool holds ungraded or prototype records: ' + id);
      else assert.ok(rec.grade === baseGrade || rec.grade === upgradedGrade, 'quality pool only reaches the configured base/upgrade grades: ' + id);
    }
  }
}

// 4. Across many deterministic seeds the template stays inside all ranges and produces only local gear.
const stats = {};
for (const [id, t] of [['drifter', drifter], ['bar_bounty_hunter', bounty]]) {
  const races = {}, genders = {};
  let graded = 0, upgraded = 0, ungraded = 0, seedCount = 600;
  const allowedSlots = t.gear.armor.map(options => new Set(options));
  const targetGrade = t === drifter ? 'High' : 'Specialist';
  for (let seed = 1; seed <= seedCount; seed++) {
    const rel = { 姓名: '测试' + seed, 关系类型: '中立', NPC原型: id };
    const p = N.profileFromRelation(rel, { relationIndex: 0, seed: seed * 7919 });
    const check = N.validate(p);
    assert.ok(check.ok, id + ' seed ' + seed + ' validates: ' + check.errors.join(';'));
    assert.strictEqual(p.templateId, id); assert.strictEqual(p.templateVersion, T.VERSION); assert.strictEqual(p.profileSource, 'wiki-archetype-template');
    assert.strictEqual(p.threat, t.threat); assert.strictEqual(p.profileVersion, 2);
    const racesAllowed = Array.from(t.races);
    assert.ok(racesAllowed.includes(p.race) && p.race !== 'P4单体', 'supported random race only');
    races[p.race] = (races[p.race] || 0) + 1;
    assert.ok(p.gender === '男' || p.gender === '女'); genders[p.gender] = (genders[p.gender] || 0) + 1;
    assert.ok(t.gear.weapons.includes(D.getWeapon(p.weapon).id), 'only supported melee weapon records');
    assert.strictEqual(p.armors.length, 5, id + ' randomly assigns every armor slot');
    assert.strictEqual(new Set(p.armors.map(n => D.getArmor(n).equipSlot)).size, 5, id + ' has unique armor slots');
    p.armors.forEach((name, index) => {
      const rec = D.getArmor(name);
      assert.ok(rec && allowedSlots[index].has(rec.id), id + ' armor from correct slot pool: ' + name);
      if (rec.grade === '—') ungraded++;
      else {
        graded++;
        assert.ok(rec.grade === (t === drifter ? 'Standard' : 'High') || rec.grade === targetGrade, 'rolled quality stays in configured tiers: ' + name);
        if (rec.grade === targetGrade) upgraded++;
      }
    });
    assert.deepStrictEqual(JSON.parse(JSON.stringify(p.inventory)), JSON.parse(JSON.stringify(t.inventory)));
    for (const k of ['力量', '敏捷', '韧性', '感知']) {
      assert.ok(p.attributes[k] >= Math.max(1, Math.floor(t.attributes[k][0])) && p.attributes[k] <= Math.min(100, Math.ceil(t.attributes[k][1])), id + ' ' + k + ' inside the published range (clamped to engine 1..100)');
    }
  }
  for (const race of RACES) assert.ok(races[race] > 0, id + ' random race pool reaches ' + race);
  const female = genders['女'] / seedCount;
  const expected = id === 'drifter' ? 0.5 : 0.65;
  assert.ok(Math.abs(female - expected) < 0.07, id + ' deterministic gender distribution is near the supplied ' + expected + ' female chance');
  const upgradeRate = upgraded / Math.max(1, graded);
  const expectedUpgrade = id === 'drifter' ? 0.08 : 0.05;
  assert.ok(Math.abs(upgradeRate - expectedUpgrade) < 0.035, id + ' seeded per-graded-piece upgrade rate is near ' + expectedUpgrade + ', got ' + upgradeRate);
  stats[id] = { races, female, upgradeRate, graded, upgraded, ungraded };
}
const pA = N.profileFromRelation({ 姓名: '确定性测试', 关系类型: '中立', NPC原型: 'drifter' }, { relationIndex: 0, seed: 424242 });
const pB = N.profileFromRelation({ 姓名: '确定性测试', 关系类型: '中立', NPC原型: 'drifter' }, { relationIndex: 0, seed: 424242 });
assert.deepStrictEqual(pA, pB, 'new template rolls are deterministic for a given seed');

// 5. New-relation persistence: template gender/race reach the relationships, explicit gender is never overwritten.
const relation = { 姓名: '新来的赏金猎人', 关系类型: '中立', NPC原型: 'bar_bounty_hunter' };
const ensured = N.ensureRelationProfiles({ 角色信息: { 种族: '绿原之子' }, 人际关系: [relation] }).人际关系[0];
assert.ok(['男', '女'].includes(ensured['性别'])); assert.strictEqual(ensured['战斗档案'].gender, ensured['性别']);
assert.ok(RACES.includes(ensured['战斗档案'].race)); assert.strictEqual(ensured['战斗档案'].race, N.profileFromRelation(ensured, { relationIndex: 0 }).race, 'stored race is stable across views');
const explicit = N.profileFromRelation({ 姓名: '明确性别的赏金猎人', 关系类型: '中立', 性别: '女', NPC原型: 'bar_bounty_hunter' }, { relationIndex: 0, seed: 26 });
assert.strictEqual(explicit.gender, '女', 'an explicitly supplied gender wins over the template chance');

// 6. Explicit relationship race/equipment wins in the NPC/companion bridge (previously overwritten by player race).
const equippedRel = {
  姓名: '沙克伙伴', 关系类型: '同伴', 性别: '女', NPC原型: 'drifter', 种族: '沙克族',
  装备状态: { 武器: { 主武器: '九环刀 · 改装刀' }, 护甲: { 头盔: '草帽', 铠甲: '雇佣兵板甲 · 高', 裤子: '武士布裤 · 高', 衬衫: '皮革背心 · 高', 鞋子: '木质凉鞋' } },
  物品栏: ['标准急救包:2', '夹板包:1'], 健康: 83, 饱食: 170
};
const equippedProfile = N.profileFromRelation(equippedRel, { relationIndex: 0, playerRace: '绿原之子', seed: 19 });
assert.strictEqual(equippedProfile.race, '沙克族', 'relationship race is honored over player fallback');
assert.strictEqual(D.getWeapon(equippedProfile.weapon).slug, 'ringed-sabre');
assert.deepStrictEqual(Array.from(equippedProfile.armors).sort(), ['草帽', '雇佣兵板甲 · 高', '武士布裤 · 高', '皮革背心 · 高', '木质凉鞋'].sort());
assert.deepStrictEqual(JSON.parse(JSON.stringify(equippedProfile.inventory)), { '标准急救包': 2, '夹板包': 1 });
assert.strictEqual(equippedProfile.health, 83); assert.strictEqual(equippedProfile.hunger, 170);
const ally = N.companionFromRelation(equippedRel, { relationIndex: 0, playerRace: '绿原之子', seed: 19 });
assert.strictEqual(ally.race, '沙克族', 'ally conversion keeps the relationship race');
assert.strictEqual(D.getWeapon(ally.weapon).slug, 'ringed-sabre', 'ally conversion keeps carried equipment');
assert.ok(N.validate(ally).ok);

console.log('NPC / OPENING EXPANSION TESTS PASSED! - Drifter and Bar Bounty Hunter have worldbook-seeded stats, 7 supported local races, exact-grade armor pools, gender rolls, inventory, explicit boundaries, and relationship/ally persistence');
