// v0.112: Cannibals (食人族) faction data, combat profiles, town profile and stronghold roster.
// Source: user-provided Kenshi Chinese wiki pages (2027-01-01) + user answers:
//   Q1 data + role/race profiles; Q2 食人族之都 becomes a cannibal stronghold; Q3 full data
//   provided for 食人族领袖 / 大力士罐头人 / 肉大人 / 食人族大巫.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const C = require(path.join(root, 'js', 'kenshi-cannibals.js'));
const D = require(path.join(root, 'js', 'kenshi-combat-data.js'));
const L = require(path.join(root, 'js', 'kenshi-locale.js'));
const N = require(path.join(root, 'js', 'kenshi-combat-npc.js'));
const R = require(path.join(root, 'js', 'kenshi-npc-roles.js'));
const TP = require(path.join(root, 'js', 'kenshi-town-profiles.js'));
const T = require(path.join(root, 'js', 'kenshi-town-dynamics.js'));
const Combat = require(path.join(root, 'js', 'kenshi-combat.js'));
const WD = require(path.join(root, 'js', 'kenshi-world-data.js'));
const clone = x => JSON.parse(JSON.stringify(x));

// ---- 1. Data module -------------------------------------------------------------------------
assert.strictEqual(C.VERSION, 'cannibals-data-0.3');
assert.deepStrictEqual(C.GENERIC_ROLE_IDS, ['cannibal', 'scrawny_cannibal', 'cannibal_chief']);
assert.deepStrictEqual(C.SPECIAL_ROLE_IDS, ['mighty_canhead', 'meat_lord', 'cannibal_grand_wizard']);
assert.deepStrictEqual(Object.keys(C.ROLES).sort(), ['cannibal', 'cannibal_chief', 'cannibal_grand_wizard', 'meat_lord', 'mighty_canhead', 'scrawny_cannibal']);
assert.strictEqual(C.FACTION.name, '食人族');
assert.strictEqual(C.FACTION.englishName, 'Cannibals');
assert.strictEqual(C.factionProfile().buildings.length, 0, 'cannibal faction profile has no generic buildings');

// Faction relations: default -100, specific values, deprecated 警察.
assert.strictEqual(C.RELATIONS.default, -100);
assert.deepStrictEqual(C.RELATIONS.specific, { '反蓄奴者': -100, '警察': -100, '食人族猎手': -100, '死猫村': -100 });
assert.deepStrictEqual(C.RELATIONS.deprecated, ['警察']);
assert.strictEqual(C.BEHAVIOR.hostileToAll, true);
assert.strictEqual(C.BEHAVIOR.actuallyEatsInGame, false, 'reference: cannibals do not actually eat in game');
assert.strictEqual(C.BEHAVIOR.kidnapsUnconsciousEdible, true);
assert.strictEqual(C.BEHAVIOR.edibleExcludesSkeletons, true);
assert.strictEqual(C.BEHAVIOR.attacksSkeletons, true);
assert.strictEqual(C.BEHAVIOR.corpseDisposal, '烹饪坑');
assert.deepStrictEqual(C.REGIONS.factionRegions, ['食人族平原', '黑暗之指', '隐匿森林']);
assert.deepStrictEqual(C.REGIONS.cannibalWildRegions, ['巴斯特', '狂战士之国', '食人族平原', '黑暗之指', '隐匿森林', '北部海岸', '紫色沙漠']);
assert.deepStrictEqual(C.REGIONS.scrawnyWildRegions, ['食人族平原', '黑暗之指', '渣滓']);
assert.strictEqual((C.TOWNS.find(t => t.name === '食人族之都') || {}).notable[0], '食人族大巫');
const capTownRecRef = C.TOWNS.find(t => t.name === '食人族之都') || {};
assert.ok(capTownRecRef.note.includes('玩家可以在食人族大巫的小屋内找到俘虏日记'), 'capital note records the 俘虏日记 clue');
assert.deepStrictEqual(capTownRecRef.landmarks, ['食人族大巫的小屋']);
assert.strictEqual((C.TOWNS.find(t => t.name === '食人族之村') || {}).worldCount, 5);

// v0.120: 食人族之都 page line — 食人族大巫的小屋 / 俘虏日记 (read-only reference data).
assert.strictEqual(C.CAPITAL_LANDMARKS.length, 1);
const capHut = C.CAPITAL_LANDMARKS[0];
assert.strictEqual(capHut.name, '食人族大巫的小屋');
assert.strictEqual(capHut.place, '食人族之都');
assert.strictEqual(capHut.enterable, false, 'landmark stays read-only, not an enterable building');
assert.deepStrictEqual(capHut.items, ['俘虏日记']);
assert.strictEqual(C.SPECIAL_ITEMS['俘虏日记'].place, '食人族之都');
assert.strictEqual(C.SPECIAL_ITEMS['俘虏日记'].landmark, '食人族大巫的小屋');
assert.ok(C.SPECIAL_ITEMS['俘虏日记'].note.includes('未给数量、内容、可读文本或拾取规则'), 'item clue does not invent mechanics');
assert.deepStrictEqual(C.capitalLandmarks('食人族之都').map(l => l.name), ['食人族大巫的小屋']);
assert.deepStrictEqual(C.capitalLandmarks('枢纽城'), []);
assert.ok(C.ROLES.cannibal_grand_wizard.locationNote.includes('俘虏日记'), 'grand wizard location note mentions the diaries');
assert.ok(C.ROLES.cannibal_grand_wizard.notes.some(n => n.includes('俘虏日记')), 'grand wizard notes mention the diaries');

// Village buildings with reference counts (unstated counts stay null).
const vb = id => C.VILLAGE_BUILDINGS.find(b => b.id === id) || {};
assert.strictEqual(vb('hut').count, 3);
assert.strictEqual(vb('small-tent').count, 4);
assert.deepStrictEqual(vb('medium-tent').count, { min: 8, max: 10 });
assert.deepStrictEqual(vb('spike-cage').count, { min: 26, max: 30 });
for (const id of ['campfire', 'cooking-pit', 'butcher-table', 'cannibal-storage', 'makeshift-wall']) {
  assert.strictEqual(vb(id).count, null, id + ' has no reference count');
  assert.strictEqual(vb(id).countBasis, 'reference-unstated');
}
assert.ok(vb('makeshift-wall').note.includes('顶部有倒钩铁丝网') && vb('makeshift-wall').note.includes('不能行走，也不能放置炮塔'));

// Role stat ranges: "base±dev" -> [max(1, base-dev), base+dev], fractional fixed values kept.
assert.deepStrictEqual(C.ROLES.cannibal.attributes, { '力量': [12, 22], '韧性': [12, 22], '敏捷': [12, 22], '感知': [1, 6] });
assert.deepStrictEqual(C.ROLES.cannibal.skills['近战攻击'], [12, 22]);
assert.deepStrictEqual(C.ROLES.cannibal.skills['躲闪'], [1, 6.7]);
assert.deepStrictEqual(C.ROLES.cannibal.skills['暗杀'], [8.5, 8.5]);
assert.deepStrictEqual(C.ROLES.cannibal.skills['十字弩'], [1, 6]);
assert.deepStrictEqual(C.ROLES.cannibal.skills['科学'], [1, 1]);
assert.deepStrictEqual(C.ROLES.cannibal.skills['耕作'], [1, 1], 'reference 0.8 clamps to the integer schema value 1');
assert.deepStrictEqual(C.ROLES.cannibal.skills['烹饪'], [1, 1], 'reference 1.2 clamps to the integer schema value 1');
assert.strictEqual(C.ROLES.cannibal.femaleChance, 0.5);
assert.strictEqual(C.ROLES.cannibal.race, '食人族');
assert.strictEqual(C.ROLES.cannibal.equipment.weaponMaker, '古人');
assert.strictEqual(C.ROLES.cannibal.equipment.weaponBase, '血肉砍刀');
assert.deepStrictEqual(C.ROLES.cannibal.equipment.weaponIds, ['flesh-cleaver--mid-grade-salvage', 'flesh-cleaver--old-refitted-blade', 'flesh-cleaver--refitted-blade']);
assert.deepStrictEqual(C.ROLES.cannibal.inventory, { '基础急救包': 1 });

assert.deepStrictEqual(C.ROLES.scrawny_cannibal.attributes, { '力量': [6, 12], '韧性': [6, 12], '敏捷': [6, 12], '感知': [1, 4] });
assert.deepStrictEqual(C.ROLES.scrawny_cannibal.skills['暗杀'], [4.5, 4.5]);
assert.strictEqual(C.ROLES.scrawny_cannibal.race, '食人族斯卡夫');
assert.strictEqual(C.ROLES.scrawny_cannibal.equipment.weaponMaker, '未知');
assert.deepStrictEqual(C.ROLES.scrawny_cannibal.equipment.weaponIds, ['iron-stick--rusted-junk', 'iron-stick--rusting-blade']);

assert.deepStrictEqual(C.ROLES.cannibal_chief.attributes, { '力量': [34, 46], '韧性': [24, 36], '敏捷': [24, 36], '感知': [1, 7] });
assert.deepStrictEqual(C.ROLES.cannibal_chief.skills['暗杀'], [15, 15]);
assert.strictEqual(C.ROLES.cannibal_chief.gender, '男');
assert.strictEqual(C.ROLES.cannibal_chief.femaleChance, 0);
assert.deepStrictEqual(C.ROLES.cannibal_chief.bounty, { chance: 0.5, amount: 10000, factions: ['联合城', '圣国'], claimFaction: '联合城', note: C.ROLES.cannibal_chief.bounty.note });
assert.strictEqual(C.ROLES.cannibal_chief.spawn.towns, true);
assert.strictEqual(C.ROLES.cannibal_chief.spawn.wild, null);

assert.deepStrictEqual(C.ROLES.mighty_canhead.attributes, { '力量': [54, 66], '韧性': [24, 36], '敏捷': [24, 36], '感知': [1, 7] });
assert.deepStrictEqual(C.ROLES.mighty_canhead.skills['暗杀'], [15, 15]);
assert.strictEqual(C.ROLES.mighty_canhead.equipment.weaponBase, '月刃刀');
assert.deepStrictEqual(C.ROLES.mighty_canhead.equipment.armorQuality, { base: 'standard', upgrade: 'high', upgradeChance: 0.05 });
assert.deepStrictEqual(C.ROLES.mighty_canhead.equipment.armors, ['tin-can']);
assert.strictEqual(C.ROLES.mighty_canhead.bounty.amount, 20000);
assert.deepStrictEqual(C.ROLES.mighty_canhead.bounty.factions, ['圣国', '沙克王国', '联合城']);
assert.strictEqual(C.ROLES.mighty_canhead.spawn.event, '大力士罐头人（事件）');
assert.ok(C.ROLES.mighty_canhead.quotes[0].includes('大力罐头人！'));

assert.deepStrictEqual(C.ROLES.meat_lord.attributes, { '力量': [74, 86], '韧性': [34, 46], '敏捷': [34, 46], '感知': [1, 7] });
assert.deepStrictEqual(C.ROLES.meat_lord.skills['暗杀'], [20, 20]);
assert.strictEqual(C.ROLES.meat_lord.equipment.weaponBase, '长砍刀');
assert.strictEqual(C.ROLES.meat_lord.location, '黑暗之指 - 第一村庄');
assert.strictEqual(C.ROLES.meat_lord.bounty.amount, 30000);

assert.deepStrictEqual(C.ROLES.cannibal_grand_wizard.attributes, { '力量': [44, 56], '韧性': [44, 56], '敏捷': [44, 56], '感知': [1, 7] });
assert.deepStrictEqual(C.ROLES.cannibal_grand_wizard.skills['暗杀'], [25, 25]);
assert.strictEqual(C.ROLES.cannibal_grand_wizard.equipment.weaponBase, '月刃刀');
assert.deepStrictEqual(C.ROLES.cannibal_grand_wizard.equipment.armors, ['holy-chest-plate']);
assert.strictEqual(C.ROLES.cannibal_grand_wizard.location, '食人族之都');
assert.strictEqual(C.ROLES.cannibal_grand_wizard.bounty.amount, 40000);
assert.strictEqual(C.ROLES.cannibal_grand_wizard.spawn.place, '食人族之都');

// Every referenced weapon / armor id resolves in the local combat database.
for (const id of Object.keys(C.ROLES)) {
  const role = C.ROLES[id];
  assert.ok(D.RACES[role.race], id + ' race exists in KenshiCombatData: ' + role.race);
  role.equipment.weaponIds.forEach(wid => {
    const w = D.getWeapon(wid);
    assert.ok(w && !w.missing, id + ' weapon resolves: ' + wid);
  });
  (role.equipment.armors || []).forEach(aid => {
    const base = D.getArmor(aid);
    assert.ok(base, id + ' armor base resolves: ' + aid);
    const q = role.equipment.armorQuality;
    if (q) {
      assert.ok(D.getArmor(aid + '--' + q.base), id + ' armor base grade resolves: ' + aid + '--' + q.base);
      assert.ok(D.getArmor(aid + '--' + q.upgrade), id + ' armor upgrade grade resolves: ' + aid + '--' + q.upgrade);
    }
  });
}
assert.strictEqual(L.weaponName(D.getWeapon('flesh-cleaver--refitted-blade')), '血肉砍刀 · 改装刀');
assert.strictEqual(L.armorName(D.getArmor('holy-chest-plate--standard')), '神圣胸甲 · 标准');

// Stronghold roster table (local prototype) & clone safety.
assert.strictEqual(C.TOWN_ROSTERS.localPrototype, true);
const capitalRoster = C.townRoster('食人族之都');
assert.deepStrictEqual(capitalRoster.map(s => [s.roleId, s.count, s.fixedName || '']), [
  ['cannibal_grand_wizard', 1, '食人族大巫'], ['cannibal_chief', 4, ''], ['cannibal', 6, ''], ['scrawny_cannibal', 4, '']
]);
const firstVillageRoster = C.townRoster('第一村庄');
assert.deepStrictEqual(firstVillageRoster.map(s => [s.roleId, s.count, s.fixedName || '']), [
  ['meat_lord', 1, '肉大人'], ['cannibal_chief', 1, ''], ['cannibal', 4, ''], ['scrawny_cannibal', 2, '']
]);
assert.deepStrictEqual(C.townRoster('不存在的地点'), C.TOWN_ROSTERS.default);
const mutated = C.roleById('cannibal');
mutated.skills['暗杀'][0] = 99;
assert.strictEqual(C.roleById('cannibal').skills['暗杀'][0], 8.5, 'roleById returns clones');
assert.strictEqual(C.ROLES.cannibal.skills['暗杀'][0], 8.5, 'exported ROLES is a clone');
assert.strictEqual(C.isCannibalFaction('食人族'), true);
assert.strictEqual(C.isCannibalFaction('Cannibals'), true);
assert.strictEqual(C.isCannibalFaction('食人族猎手'), false);
assert.strictEqual(C.isCannibalPlace({ faction: { zh: '食人族' } }), true);
assert.strictEqual(C.isCannibalPlace({ faction: { zh: '食人族猎手' } }), false);
assert.strictEqual(C.templateIdFor('cannibal'), 'cannibal-role-cannibal-v1');

// 食人族斯卡夫 (Cannibal Skav) race page, v0.114: full standalone race data for 干瘦食人族.
const skavRace = C.RACES['食人族斯卡夫'];
assert.strictEqual(skavRace.englishName, 'Cannibal Skav');
assert.strictEqual(skavRace.exclusiveTo, '干瘦食人族');
assert.strictEqual(skavRace.playable, false);
assert.strictEqual(skavRace.specialRecruit, false);
assert.deepStrictEqual(Array.from(skavRace.limbHp), [100, 80, 80, 80, 80, 80, 80]);
assert.deepStrictEqual(skavRace.hitWeights, C.RACES['食人族'].hitWeights);
assert.deepStrictEqual(skavRace.bodyParts.map(b => [b.part, b.hp, b.hitWeight, b.cutLimb]), [
  ['头部', 100, 80, null],
  ['胸部', 80, 140, null],
  ['腹部', 80, 140, null],
  ['右臂', 80, 40, '食人族斯卡夫的右臂残肢'],
  ['左臂', 80, 80, '食人族斯卡夫的左臂残肢'],
  ['右腿', 80, 80, '食人族斯卡夫的右腿残肢'],
  ['左腿', 80, 80, '食人族斯卡夫的左腿残肢']
]);
assert.strictEqual(skavRace.speedMph.formula, '{[70 + (120 - 70) × 奔跑 / 100] × 2.237 / 10}');
assert.strictEqual(skavRace.speedMph.run0, 15.659);
assert.strictEqual(skavRace.speedMph.run100, 26.844);
assert.strictEqual(skavRace.hungerRate, '0.6x');
assert.strictEqual(skavRace.sightMultiplier, '1');
assert.strictEqual(skavRace.combatMoveSpeed, 1);
assert.deepStrictEqual(skavRace.health, { bloodMin: 75, bloodMax: 150, bleedRate: '1x', healRate: '1x' });
assert.deepStrictEqual(skavRace.weather.immune, ['酸']);
assert.deepStrictEqual(skavRace.weather.notImmune, ['燃烧', '沙尘暴', '毒气']);
assert.deepStrictEqual(skavRace.equipmentSlots, ['铠甲', '裤子', '头盔', '衬衫', '靴子']);
assert.strictEqual(skavRace.xp.bonuses[0].skill, '烹饪');
assert.strictEqual(skavRace.xp.bonuses[0].multiplier, 1.2);
assert.strictEqual(skavRace.xp.penalties[0].skill, '耕作');
assert.strictEqual(skavRace.detail, '与其他食人族相比，它们的身体要小得多。');
assert.ok(!('localPrototype' in skavRace) && !('bodyFrom' in skavRace), 'skav race has its own full data, no local-prototype fallback');

// ---- 2. Combat races (KenshiCombatData) -------------------------------------------------------
assert.strictEqual(D.VERSION, 'combat-prototype-0.5-cannibal-skav-race');
assert.deepStrictEqual(Array.from(D.RACES['食人族'].limbHp), [100, 100, 100, 100, 100, 100, 100]);
assert.deepStrictEqual(D.RACES['食人族'].hitWeights, { '头部': 80, '躯干': 140, '腹部': 140, '左臂': 80, '右臂': 40, '左腿': 80, '右腿': 80 });
assert.deepStrictEqual(Array.from(D.RACES['食人族斯卡夫'].limbHp), [100, 80, 80, 80, 80, 80, 80], 'Cannibal Skav: head 100 HP, other six parts 80 HP');
assert.deepStrictEqual(D.RACES['食人族斯卡夫'].weights, [80, 140, 140, 80, 40, 80, 80]);
assert.deepStrictEqual(D.RACES['食人族斯卡夫'].hitWeights, D.RACES['食人族'].hitWeights);
assert.ok(!('localPrototype' in D.RACES['食人族斯卡夫']) && !('bodyFrom' in D.RACES['食人族斯卡夫']), 'skav combat race no longer reuses the cannibal body as a local prototype');
assert.ok(D.SOURCE.cannibalRaces && D.SOURCE.cannibalRaces.added.includes('食人族') && D.SOURCE.cannibalRaces.skav.includes('头部 100'), 'race provenance recorded');
const dataWin = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'js', 'kenshi-data.js'), 'utf8'), dataWin);
assert.ok(!dataWin.window.KENSHI_PLAYABLE_RACES.includes('食人族') && !dataWin.window.KENSHI_PLAYABLE_RACES.includes('食人族斯卡夫'), 'cannibal races are not playable at character creation');
function makeSkavBattlePlayer() {
  const attrs = {}, combat = {}, survival = {};
  ['力量', '敏捷', '韧性', '感知', '智力', '魅力'].forEach(n => { attrs[n] = { value: 20, xp: 0 }; });
  ['近战攻击', '近战防御', '闪避', '武术'].forEach(n => { combat[n] = { value: 20, xp: 0 }; });
  ['奔跑', '急救'].forEach(n => { survival[n] = { value: 20, xp: 0 }; });
  const race = '绿原之子';
  const limbs = {};
  D.LIMB_ORDER.forEach((p, i) => { limbs[p] = { value: D.RACES[race].limbHp[i], max: D.RACES[race].limbHp[i], status: '正常' }; });
  return {
    '角色信息': { '姓名': '测试者', '种族': race, '性别': '男', '年龄': 24, '位置': '边境之地 - 枢纽城', '时间': '4676年07月12日 16:00', '天气': '晴朗' },
    '生命状态': { '健康值': '100.0/100.0', '饱食度': '250.0/250.0', '疲劳度': '0.0/100.0', '身体状态': '正常', '负重状态': '5.5/35.0 kg', '开币': 1000 },
    '身体部位状态': limbs,
    '装备状态': { '武器': { '主武器': '铁棒 - 制造者未知', '副武器': '无装备', '当前使用': '铁棒 - 制造者未知' }, '护甲': { '头盔': '无', '铠甲': '无', '裤子': '无', '衬衫': '无', '鞋子': '无' } },
    '属性与技能': { '基础属性': attrs, '战斗技能': combat, '生存与劳动技能': survival },
    '当前状态效果': [], '任务与声望': { '当前任务': '无进行中任务', '阵营声望': {} }, '物品栏': [], '人际关系': []
  };
}
const skavProfile = N.profileFromCannibal({ 姓名: '斯卡夫战斗样本', 关系类型: '干瘦食人族', 种族: '食人族斯卡夫', 性别: '男' }, 'scrawny_cannibal', 0);
const skavBattle = Combat.createBattleWithEnemyDef(makeSkavBattlePlayer(), skavProfile, { seed: 7 });
assert.strictEqual(skavBattle.enemy.race, '食人族斯卡夫');
assert.strictEqual(skavBattle.enemy.limbs['头部'].max, 100);
['躯干', '腹部', '左臂', '右臂', '左腿', '右腿'].forEach(p => assert.strictEqual(skavBattle.enemy.limbs[p].max, 80, 'skav limb max HP 80: ' + p));

// ---- 3. Roles layer (KenshiNpcRoles) ---------------------------------------------------------
assert.strictEqual(R.VERSION, 'npc-roles-0.6');
for (const id of Object.keys(C.ROLES)) {
  assert.ok(R.TYPES[id], 'cannibal role type registered: ' + id);
  assert.strictEqual(R.TYPES[id].category, 'combat');
  assert.strictEqual(R.TYPES[id].defaultFaction, '食人族');
  assert.strictEqual(R.TYPES[id].merchantType, undefined, 'cannibal roles are never merchants');
}
assert.strictEqual(R.inferRole({ 姓名: '某食人族', 关系类型: '食人族', 描述: '红色颜料的食人族战士' }).id, 'cannibal');
assert.strictEqual(R.inferRole({ 姓名: '干瘦食人族', 关系类型: '敌对', 描述: '黄绿色颜料的瘦小食人族' }).id, 'scrawny_cannibal');
assert.strictEqual(R.inferRole({ 姓名: '食人族领袖', 关系类型: '敌对', 描述: '食人族头目' }).id, 'cannibal_chief');
assert.strictEqual(R.inferRole({ 姓名: '食人族大巫', 关系类型: '敌对', 描述: '食人族头目' }).id, 'cannibal_grand_wizard');
assert.strictEqual(R.inferRole({ 姓名: '肉大人', 关系类型: '敌对', 描述: '食人族头目' }).id, 'meat_lord');
assert.strictEqual(R.inferRole({ 姓名: '大力士罐头人', 关系类型: '敌对', 描述: '食人族特殊角色' }).id, 'mighty_canhead');
assert.strictEqual(R.inferRole({ 姓名: '食人族猎手队长', 关系类型: '中立', 描述: '' }).id, 'cannibal_hunter_captain', '食人族猎手 remains the separate cannibal-hunter template');
assert.strictEqual(R.inferRole({ 姓名: '食人族猎人哨兵', 关系类型: '中立', 描述: '' }).id, 'cannibal_hunter');
assert.strictEqual(R.inferRole({ 姓名: '老练的冒险家', 描述: '食人族猎人开局的同伴' }).id, 'traveler');

// ---- 4. Combat profiles (KenshiCombatNpc) ----------------------------------------------------
const relFor = (id, name, extra) => Object.assign({ 姓名: name || C.ROLES[id].label, 关系类型: C.ROLES[id].label, 类型: id, 派系: '食人族', 种族: C.ROLES[id].race, 健康: 100, 饱食: 250, 位置: '食人族平原 - 食人族之都' }, extra || {});
for (const id of Object.keys(C.ROLES)) {
  const rel = relFor(id);
  const p1 = N.profileFromRelation(rel, { relationIndex: 0 });
  const p2 = N.profileFromRelation(clone(rel), { relationIndex: 1 });
  assert.strictEqual(N.validate(p1).ok, true, id + ' profile validates');
  assert.strictEqual(p1.profileSource, 'user-cannibal-data');
  assert.strictEqual(p1.stationedTemplate, C.templateIdFor(id));
  assert.strictEqual(p1.templateTitle, C.ROLES[id].label);
  assert.strictEqual(p1.race, C.ROLES[id].race);
  assert.strictEqual(p1.threat, C.ROLES[id].threat);
  assert.strictEqual(p1.attributes['智力'], 3);
  assert.strictEqual(p1.attributes['魅力'], 3);
  assert.deepStrictEqual(p1.inventory, { '基础急救包': 1 });
  assert.strictEqual(JSON.stringify(p1.attributes), JSON.stringify(p2.attributes), id + ' profile is deterministic');
  assert.strictEqual(p1.weapon, p2.weapon);
  assert.deepStrictEqual(p1.armors, p2.armors);
}

// 200 deterministic samples of the generic 食人族: ranges, fixed rounding, gender, gear.
let cannibalGender = { 男: 0, 女: 0 }, cannibalWeapons = {};
for (let i = 0; i < 200; i++) {
  const p = N.profileFromCannibal({ 姓名: '食人族样本' + i, 关系类型: '食人族', 种族: '食人族' }, 'cannibal', i);
  assert.ok(p.attributes['力量'] >= 12 && p.attributes['力量'] <= 22, '力量 within 17±5');
  assert.ok(p.attributes['韧性'] >= 12 && p.attributes['韧性'] <= 22);
  assert.ok(p.attributes['敏捷'] >= 12 && p.attributes['敏捷'] <= 22);
  assert.ok(p.attributes['感知'] >= 1 && p.attributes['感知'] <= 6);
  assert.ok(p.skills['近战攻击'] >= 12 && p.skills['近战攻击'] <= 22);
  assert.ok(p.skills['躲闪'] >= 1 && p.skills['躲闪'] <= 7);
  assert.strictEqual(p.skills['暗杀'], 9, '8.5 rounds to integer 9');
  assert.strictEqual(p.skills['科学'], 1);
  assert.strictEqual(p.skills['耕作'], 1);
  assert.strictEqual(p.skills['烹饪'], 1);
  assert.deepStrictEqual(p.armors, []);
  assert.ok(typeof p.weapon === 'string' && p.weapon.indexOf('血肉砍刀') === 0, 'weapon is a 血肉砍刀 ancient grade');
  assert.strictEqual(p.gender === '男' || p.gender === '女', true);
  assert.ok(!p.bounty, 'generic cannibal has no bounty');
  cannibalGender[p.gender] += 1;
  cannibalWeapons[p.weapon] = (cannibalWeapons[p.weapon] || 0) + 1;
}
assert.ok(cannibalGender['男'] > 50 && cannibalGender['女'] > 50, 'generic cannibal is about 50% female');
assert.strictEqual(Object.keys(cannibalWeapons).length, 3, 'all three Ancient 血肉砍刀 grades appear');

let scrawnyGender = { 男: 0, 女: 0 };
for (let i = 0; i < 100; i++) {
  const p = N.profileFromCannibal({ 姓名: '干瘦样本' + i, 关系类型: '干瘦食人族', 种族: '食人族斯卡夫' }, 'scrawny_cannibal', i);
  assert.strictEqual(p.race, '食人族斯卡夫');
  assert.ok(p.attributes['力量'] >= 6 && p.attributes['力量'] <= 12);
  assert.strictEqual(p.skills['暗杀'], 5, '4.5 rounds to integer 5');
  assert.ok(p.weapon.indexOf('铁棍') === 0, 'weapon is an 铁棍 low grade');
  scrawnyGender[p.gender] += 1;
}
assert.ok(scrawnyGender['男'] > 20 && scrawnyGender['女'] > 20, 'scrawny cannibal is about 50% female');

// 食人族领袖: 50% United Cities + Holy Nation bounty of 10,000; always male.
let chiefBounty = 0;
for (let i = 0; i < 400; i++) {
  const p = N.profileFromCannibal({ 姓名: '领袖样本' + i, 关系类型: '食人族领袖' }, 'cannibal_chief', i);
  assert.strictEqual(p.gender, '男');
  assert.ok(p.attributes['力量'] >= 34 && p.attributes['力量'] <= 46);
  assert.strictEqual(p.skills['暗杀'], 15);
  if (p.bounty) {
    chiefBounty += 1;
    assert.strictEqual(p.bounty['派系'], '联合城');
    assert.strictEqual(p.bounty['金额'], 10000);
    assert.strictEqual(p.bounty['状态'], 'active');
    assert.deepStrictEqual(p.bounty['通缉派系'], ['联合城', '圣国']);
  }
}
assert.ok(chiefBounty > 150 && chiefBounty < 250, '食人族领袖 bounty is ~50% (' + chiefBounty + '/400)');

// 大力士罐头人: 锡罐 [标准] with 5% [高], 月刃刀, 20,000 bounty; 食人族大巫: 神圣胸甲, 40,000 bounty; 肉大人: 长砍刀, 30,000.
let canheadHigh = 0, canheadStandard = 0;
for (let i = 0; i < 300; i++) {
  const p = N.profileFromCannibal({ 姓名: '罐头人样本' + i, 关系类型: '大力士罐头人' }, 'mighty_canhead', i);
  assert.strictEqual(p.gender, '男');
  assert.ok(p.weapon.indexOf('月刃刀') === 0);
  assert.strictEqual(p.armors.length, 1);
  if (p.armors[0] === '锡罐 · 高') canheadHigh += 1;
  else if (p.armors[0] === '锡罐 · 标准') canheadStandard += 1;
  else assert.fail('unexpected 大力士罐头人 armor: ' + p.armors[0]);
  assert.strictEqual(p.bounty['金额'], 20000);
  assert.deepStrictEqual(p.bounty['通缉派系'], ['圣国', '沙克王国', '联合城']);
}
assert.ok(canheadHigh > 0 && canheadHigh < 45, '锡罐 upgrades to 高 ~5% (' + canheadHigh + '/300)');
assert.ok(canheadStandard > 200, '锡罐 default grade is 标准');

for (let i = 0; i < 100; i++) {
  const gw = N.profileFromCannibal({ 姓名: '大巫样本' + i, 关系类型: '食人族大巫' }, 'cannibal_grand_wizard', i);
  assert.ok(gw.weapon.indexOf('月刃刀') === 0);
  assert.ok(gw.armors[0] === '神圣胸甲 · 标准' || gw.armors[0] === '神圣胸甲 · 高');
  assert.strictEqual(gw.bounty['金额'], 40000);
  assert.ok(gw.attributes['力量'] >= 44 && gw.attributes['力量'] <= 56);
  assert.strictEqual(gw.skills['暗杀'], 25);
  const ml = N.profileFromCannibal({ 姓名: '肉大人样本' + i, 关系类型: '肉大人' }, 'meat_lord', i);
  assert.ok(ml.weapon.indexOf('长砍刀') === 0);
  assert.deepStrictEqual(ml.armors, []);
  assert.strictEqual(ml.bounty['金额'], 30000);
  assert.ok(ml.attributes['力量'] >= 74 && ml.attributes['力量'] <= 86);
  assert.strictEqual(ml.skills['暗杀'], 20);
}

// ensureRelationProfiles: identity, race, stored profile, bounty propagation, idempotency.
const stateIn = {
  角色信息: { 种族: '绿原之子' },
  人际关系: [
    { 姓名: '食人族大巫', 关系类型: '食人族大巫', 派系: '食人族', 类型: 'cannibal_grand_wizard', 健康: 100, 饱食: 250, 位置: '食人族平原 - 食人族之都' },
    { 姓名: '干瘦食人族', 关系类型: '敌对', 描述: '黄绿色颜料的瘦小食人族，弓着背。', 健康: 100, 饱食: 250, 位置: '食人族平原' },
    { 姓名: '食人族猎人哨兵', 关系类型: '中立', 描述: '食人族猎手派系的哨兵。', 健康: 100, 饱食: 250, 位置: '食人族平原' }
  ]
};
const beforeInput = JSON.stringify(stateIn);
const ens = N.ensureRelationProfiles(stateIn);
assert.strictEqual(JSON.stringify(stateIn), beforeInput, 'ensureRelationProfiles does not mutate its input');
const wizRel = ens['人际关系'][0];
assert.strictEqual(wizRel['种族'], '食人族');
assert.strictEqual(wizRel['战斗档案'].profileSource, 'user-cannibal-data');
assert.strictEqual(wizRel['悬赏']['金额'], 40000);
assert.strictEqual(wizRel['悬赏']['派系'], '联合城');
const scrawnyRel = ens['人际关系'][1];
assert.strictEqual(scrawnyRel['类型'], 'scrawny_cannibal');
assert.strictEqual(scrawnyRel['派系'], '食人族');
assert.strictEqual(scrawnyRel['种族'], '食人族斯卡夫');
assert.strictEqual(scrawnyRel['战斗档案'].profileSource, 'user-cannibal-data');
const hunterRel = ens['人际关系'][2];
assert.strictEqual(hunterRel['类型'], 'cannibal_hunter', '食人族猎手 stays on the old hunter template');
assert.strictEqual(hunterRel['战斗档案'].templateId, 'cannibal_hunter');
assert.deepStrictEqual(N.ensureRelationProfiles(clone(ens)), ens, 'cannibal profile migration is idempotent');

assert.strictEqual(N.inferRelationRace({ 姓名: '某人', 描述: '红色颜料的食人族' }), '食人族');
assert.strictEqual(N.inferRelationRace({ 姓名: '某人', 描述: '干瘦食人族' }), '食人族斯卡夫');
assert.strictEqual(N.inferRelationRace({ 姓名: '食人族猎手队长', 描述: '食人族猎手' }, '沙克族'), '沙克族', '食人族猎手 text is not a cannibal race');

// ---- 5. Faction / town profile (KenshiTownProfiles) -------------------------------------------
assert.strictEqual(TP.VERSION, 'town-profiles-0.5');
assert.ok(TP.FACTIONS['食人族'], 'cannibal faction profile registered');
assert.deepStrictEqual(TP.FACTIONS['食人族'].buildings, []);
const capProfile = TP.resolve({ 角色信息: { 位置: '食人族平原 - 食人族之都' } });
assert.strictEqual(capProfile.factionConfigured, true);
assert.strictEqual(capProfile.townName, '食人族之都');
assert.deepStrictEqual(capProfile.buildings, [], 'cannibal capital has no generic bar / residence buildings');
assert.ok(capProfile.layers.some(l => l.type === 'faction' && l.id === '食人族'));
const hubProfile = TP.resolve({ 角色信息: { 位置: '边境之地 - 枢纽城' } });
assert.ok(hubProfile.buildings.some(b => b.id === 'bar') && hubProfile.buildings.some(b => b.id === 'thieves-tower'), 'non-cannibal town profiles are unchanged');

// ---- 6. Town dynamics: 食人族之都 stronghold (KenshiTownDynamics) ----------------------------
assert.strictEqual(T.VERSION, 'town-dynamics-0.9');
assert.strictEqual(T.isSupportedTown(T.currentPlace({ 角色信息: { 位置: '食人族平原 - 食人族之都' } })), true);
for (const loc of ['食人族平原 - 食人族之村', '黑暗之指 - 第一村庄', '洪泛地 - 疑惧实验室']) {
  const place = T.currentPlace({ 角色信息: { 位置: loc } });
  assert.ok(place, 'place resolves: ' + loc);
  assert.strictEqual(T.isSupportedTown(place), false, loc + ' is not auto-generated');
  assert.strictEqual(T.isSupportedTown(place, { allowSubcategories: ['minor-outpost', 'ruin'] }), false, loc + ' stays off under generic subcategory switches');
  assert.strictEqual(T.isSupportedTown(place, { explicitPlaces: [place.name.zh] }), true, loc + ' can be enabled explicitly');
}

const capState = () => ({
  角色信息: { 位置: '食人族平原 - 食人族之都', 时间: '4676年07月12日 10:00', 种族: '绿原之子' },
  生命状态: { 开币: 500 }, 人际关系: [], 物品栏: [], 任务与声望: {}
});
const capBase = capState();
const capRes = T.syncCurrentTown(capBase);
assert.strictEqual(capRes.ok, true);
assert.strictEqual(capRes.changed, true);
assert.strictEqual(capBase['人际关系'].length, 0, 'syncCurrentTown does not mutate its input');
const cap = capRes.state;
const capRels = cap['人际关系'];
assert.strictEqual(capRels.length, 15, '食人族之都 roster: 1 + 4 + 6 + 4');
const countType = id => capRels.filter(r => r['类型'] === id).length;
assert.strictEqual(countType('cannibal_grand_wizard'), 1);
assert.strictEqual(countType('cannibal_chief'), 4);
assert.strictEqual(countType('cannibal'), 6);
assert.strictEqual(countType('scrawny_cannibal'), 4);
for (const generic of ['bartender', 'general_merchant', 'guard', 'resident', 'tavern_patron', 'drifter']) {
  assert.strictEqual(countType(generic), 0, 'no generic town role generated in the cannibal capital: ' + generic);
}
assert.strictEqual(capRels.find(r => r['类型'] === 'cannibal_grand_wizard')['姓名'], '食人族大巫', '食人族大巫 keeps the fixed reference name');
assert.ok(!capRels.some(r => /食人族猎手/.test(r['姓名'])), 'no cannibal hunter is generated');
for (const r of capRels) {
  assert.strictEqual(r['派系'], '食人族');
  assert.strictEqual(r['好感度'], -100);
  assert.strictEqual(r['位置'], '食人族之都');
  assert.deepStrictEqual(r['物品栏'], ['基础急救包:1']);
  assert.strictEqual(r['本地生成']['城镇'], '50522-rebirth.mod');
  assert.strictEqual(r['本地生成']['种类'], 'cannibal');
  assert.strictEqual(r['本地生成']['角色'], r['类型']);
  assert.strictEqual(r['本地生成']['可刷新'], false);
  assert.ok(r['性别'] === '男' || r['性别'] === '女');
  assert.strictEqual(r['战斗档案'].profileSource, 'user-cannibal-data');
  assert.strictEqual(N.validate(r['战斗档案']).ok, true);
  if (r['类型'] === 'scrawny_cannibal') assert.strictEqual(r['种族'], '食人族斯卡夫');
  else assert.strictEqual(r['种族'], '食人族');
}
assert.strictEqual(capRels.find(r => r['类型'] === 'cannibal_grand_wizard')['悬赏']['金额'], 40000);
assert.strictEqual(capRels.filter(r => r['类型'] === 'cannibal_chief' && r['悬赏']).length > 0, true, 'at least one leader carries the 10,000 bounty');
const capDyn = cap['城镇动态'];
const capTownRec = capDyn['城镇']['50522-rebirth.mod'];
assert.strictEqual(capTownRec['酒吧小队'], null, 'no bar squad in the cannibal capital');
assert.strictEqual(capTownRec['帮派酒吧小队'], undefined, 'no thieves bar squad in the cannibal capital');
assert.strictEqual(capTownRec['食人族据点']['本地原型'], true);
assert.deepStrictEqual(capTownRec['食人族据点']['编制'].map(s => [s.roleId, s.count]), [
  ['cannibal_grand_wizard', 1], ['cannibal_chief', 4], ['cannibal', 6], ['scrawny_cannibal', 4]
]);
const capSquad = capDyn['小队'][capTownRec['食人族据点']['编号']];
assert.strictEqual(capSquad['种类'], 'cannibal');
assert.strictEqual(capSquad['派系'], '食人族');
assert.strictEqual(capSquad['成员'].length, 15);
assert.strictEqual(capSquad['绑定类型'], 'town');
assert.strictEqual(capSquad['资金'], 0);
assert.ok(capTownRec['常驻小队'].indexOf(capSquad['编号']) !== -1);

// Idempotent re-sync: no new relations, no bar refresh, no shopping.
const capAgain = T.syncCurrentTown(cap);
assert.strictEqual(capAgain.state['人际关系'].length, 15);
assert.strictEqual(capAgain.changed, false);
assert.strictEqual(capAgain.state['城镇动态']['城镇']['50522-rebirth.mod']['酒吧小队'], null);

const capSummary = T.summary(cap);
assert.strictEqual(capSummary.ok, true);
assert.strictEqual(capSummary.isCannibalPlace, true);
assert.strictEqual(capSummary.cannibalStronghold.members.length, 15);
assert.strictEqual(capSummary.cannibalStronghold.localPrototype, true);
assert.deepStrictEqual(capSummary.cannibalStronghold.landmarks.map(l => l.name), ['食人族大巫的小屋'], 'stronghold summary passes through the read-only landmark');
assert.deepStrictEqual(capSummary.cannibalStronghold.landmarks[0].items, ['俘虏日记']);
assert.strictEqual(capSummary.cannibalStronghold.landmarks[0].enterable, false);
assert.strictEqual(capSummary.merchants.length, 0);
assert.strictEqual(capSummary.guards.length, 0);
assert.strictEqual(capSummary.residents.length, 0);
assert.strictEqual(capSummary.residentSquads.length, 0, 'cannibal squad is reported separately, not as a building-bound resident squad');
assert.strictEqual(capSummary.bar, null);
assert.strictEqual(capSummary.thievesBar, null);

// Bounties: only United Cities towns can claim; the cannibal capital cannot.
const downed = clone(cap);
const wizIdx = downed['人际关系'].findIndex(r => r['类型'] === 'cannibal_grand_wizard');
downed['人际关系'][wizIdx]['健康'] = 0;
const claimAtCapital = T.claimBounty(downed, wizIdx);
assert.strictEqual(claimAtCapital.ok, false);
assert.strictEqual(claimAtCapital.reason, 'not-united-cities');
assert.strictEqual(T.claimableBounties(downed).length, 0);

// 第一村庄 is explicit-only but uses its own local-prototype roster (肉大人).
const villageState = { 角色信息: { 位置: '黑暗之指 - 第一村庄', 时间: '4676年07月12日 10:00' }, 生命状态: { 开币: 100 }, 人际关系: [], 物品栏: [], 任务与声望: {} };
const villageRes = T.syncCurrentTown(villageState, { explicitPlaces: ['第一村庄'] });
assert.strictEqual(villageRes.ok, true);
const vRels = villageRes.state['人际关系'];
assert.strictEqual(vRels.length, 8, '第一村庄 roster: 1 + 1 + 4 + 2');
const meat = vRels.filter(r => r['类型'] === 'meat_lord');
assert.strictEqual(meat.length, 1);
assert.strictEqual(meat[0]['姓名'], '肉大人');
assert.strictEqual(meat[0]['战斗档案'].bounty['金额'], 30000);
assert.strictEqual(villageRes.state['城镇动态']['城镇']['64912-rebirth.mod']['酒吧小队'], null);
assert.strictEqual(T.syncCurrentTown(villageState).state['人际关系'].length, 0, '第一村庄 is not generated without explicitPlaces');

// A normal major town still generates its generic residents and bar (no regression).
const hubState = { 角色信息: { 位置: '边境之地 - 枢纽城', 时间: '4676年07月12日 10:00' }, 生命状态: { 开币: 1000 }, 人际关系: [], 物品栏: [], 任务与声望: {} };
const hubRes = T.syncCurrentTown(hubState);
assert.strictEqual(hubRes.ok, true);
assert.ok(hubRes.state['人际关系'].some(r => r['类型'] === 'bartender'), 'Hub still generates its bartender');
const hubSummary = T.summary(hubRes.state);
assert.ok(hubSummary.generated && hubSummary.bar && hubSummary.bar.members.length > 0, 'Hub still generates its bar squad');
assert.strictEqual(hubSummary.isCannibalPlace, false);
assert.strictEqual(hubSummary.cannibalStronghold, null);

// World-consistency: the generated capital place and the data module's reference agree.
const capPlace = WD.findPlaceForLocation('食人族之都').place;
assert.strictEqual(C.isCannibalPlace(capPlace), true);
assert.strictEqual(capTownRec['名称'], '食人族之都');

console.log('CANNIBALS TESTS PASSED! - 食人族 faction/race/6 roles data, 2 combat races (食人族 100 HP body; 食人族斯卡夫 / Cannibal Skav standalone race: head 100 / others 80 HP, hunger 0.6x, acid immunity, speed formula), user-data combat profiles (ranges, 古人 weapon grades, 锡罐/神圣胸甲 5% upgrades, 50%/100% bounties), role inference vs 食人族猎手, no-building faction profile, the 食人族之都 stronghold roster (15 local-prototype members, no bar/generic NPCs, explicit-only other cannibal places), and the read-only 食人族大巫的小屋 / 俘虏日记 landmark clue');
