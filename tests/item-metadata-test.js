const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const I = require(path.join(root, 'js', 'kenshi-items.js'));
const M = require(path.join(root, 'js', 'kenshi-item-meta.js'));
const C = require(path.join(root, 'js', 'kenshi-combat.js'));
const D = require(path.join(root, 'js', 'kenshi-combat-data.js'));
const P = require(path.join(root, 'js', 'kenshi-progression.js'));
const Skills = require(path.join(root, 'js', 'kenshi-skills.js'));
const dataCtx = { window: {}, globalThis: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'js', 'kenshi-data.js'), 'utf8'), dataCtx);
const rules = dataCtx.window.KENSHI_MVU_RULES;
const init = dataCtx.window.KENSHI_INITVAR_YAML;
const app = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');
const combatSrc = fs.readFileSync(path.join(root, 'js', 'kenshi-combat.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'css', 'style.css'), 'utf8');

// 1. New state section + prompt contract. Official lookup is untouched; the new metadata layer handles unknowns.
assert.ok(init.includes('物品资料: {}') && rules.includes('- 物品资料：object'));
for (const s of ['类别', '单重', '基础价值', '描述', '武器技能', '基础类型', '品级', '制造商', '伤害基值', '切割', '钝击', '穿刺', '攻击加成', '防御加成', '穿甲效果', '出血倍率', '需求力量', '副手可用']) assert.ok(rules.includes(s), 'AI prompt names metadata field: ' + s);
assert.ok(rules.includes("_.assign('物品资料'") && rules.includes('总重=单重×物品栏数量') && rules.includes('总值=基础价值×数量') && rules.includes('不要另写总重/总值字段'));
assert.ok(html.includes('js/kenshi-items.js') && html.indexOf('js/kenshi-item-meta.js') > html.indexOf('js/kenshi-items.js') && html.indexOf('js/kenshi-item-meta.js') < html.indexOf('js/app.js'));
assert.ok(app.includes('window.KenshiItemMeta.ensureState') && app.includes('base = window.KenshiItemMeta.ensureState(base)'));

// 2. The four items from the report resolve without 'weight unknown' even before AI writes metadata.
const itemNames = ['干肉', '绳索', '磨尖的骨刀', '残破的能量棒'];
for (const n of itemNames) {
  const r = M.resolve({}, n);
  assert.ok(r && r.generated && r.weight > 0 && Number.isFinite(r.value) && r.value >= 0, n + ' has estimated weight/value');
  assert.strictEqual(r.source, 'curated');
  assert.strictEqual(r.sourceLabel, '本地示例估值');
}
assert.strictEqual(M.resolve({}, '干肉').kind, 'food');
assert.strictEqual(M.resolve({}, '绳索').kind, 'tool');
const knife = M.resolve({}, '磨尖的骨刀');
assert.strictEqual(knife.kind, 'weapon');
assert.strictEqual(knife.record.weaponSkill, '砍刀');
assert.strictEqual(knife.record.attackBonus, -1);
assert.strictEqual(knife.record.offhandAllowed, true);
assert.strictEqual(M.resolve({}, '残破的能量棒').kind, 'food', '残破的能量棒 is food, not a weapon just because its name contains 棒');
assert.strictEqual(M.weaponRecord({}, '残破的能量棒'), null);
assert.strictEqual(M.totalWeight({}, '干肉', 2), 0.4);
assert.strictEqual(M.totalValue({}, '干肉', 2), 156, 'v0.21 bar research: dried meat average base 78 Cats');
assert.strictEqual(M.totalWeight({}, '绳索', 1), 0.5);
assert.strictEqual(M.totalValue({}, '磨尖的骨刀', 1), 100);
// Unknown names are estimated deterministically, requiring no external lookup and no randomness.
const unknownA = M.resolve({}, '某人的破旧饭盒'), unknownB = M.resolve({}, '某人的破旧饭盒');
assert.ok(unknownA.weight > 0 && unknownA.value >= 0 && unknownA.source === 'estimated');
assert.strictEqual(unknownA.weight, unknownB.weight); assert.strictEqual(unknownA.value, unknownB.value);
assert.ok(I.getItemInfo('某人的破旧饭盒') === null, 'authoritative lookup still refuses unknown items');
// Official data still takes precedence; missing official value (建筑材料) gets a labelled estimate only.
const building = M.resolve({ '物品资料': { '建筑材料': { '单重': 999, '基础价值': 999 } } }, '建筑材料');
assert.strictEqual(building.source, 'official'); assert.strictEqual(building.weight, 2); assert.ok(building.value > 0); assert.ok(building.estimatedFields.includes('value'));
const ironStick = M.resolve({ '物品资料': { '铁棍 · 生锈的垃圾': { '单重': 999, '基础价值': 1 } } }, '铁棍 · 生锈的垃圾');
assert.strictEqual(ironStick.source, 'official'); assert.strictEqual(ironStick.weight, 2); assert.strictEqual(ironStick.value, 90); assert.strictEqual(M.weaponRecord({}, '铁棍 · 生锈的垃圾'), null);

// 3. AI-written metadata overrides fallback values and accepts kg / 开币 / percent strings plus signed modifiers.
const aiState = { '物品资料': {
  '干肉': { '类别': '食物', '单重': '0.35 kg', '基础价值': '20 开币', '描述': '烟熏肉条' },
  '磨尖的骨刀': { '类别': '武器', '武器技能': '军刀', '基础类型': '骨制军刀', '品级': '精良', '制造商': '流浪铁匠', '伤害基值': 0.25, '切割': 0.2, '钝击': 0.05, '穿刺': 0, '攻击加成': 2, '防御加成': -1, '穿甲效果': '+10%', '出血倍率': '1.20x', '需求力量': 4, '单重': 1.5, '基础价值': 180, '描述': '重新磨利的骨刃', '副手可用': true }
} };
const dry = M.resolve(aiState, '干肉');
assert.strictEqual(dry.source, 'ai-generated'); assert.strictEqual(dry.weight, 0.35); assert.strictEqual(dry.value, 20); assert.strictEqual(dry.desc, '烟熏肉条');
assert.strictEqual(M.totalWeight(aiState, '干肉', 2), 0.7); assert.strictEqual(M.totalValue(aiState, '干肉', 2), 40);
const aiKnife = M.resolve(aiState, '磨尖的骨刀');
assert.strictEqual(aiKnife.source, 'ai-generated'); assert.strictEqual(aiKnife.weight, 1.5); assert.strictEqual(aiKnife.value, 180);
assert.strictEqual(aiKnife.record.weaponSkill, '军刀'); assert.strictEqual(aiKnife.record.armorPenetration, 10); assert.strictEqual(aiKnife.record.attackBonus, 2); assert.strictEqual(aiKnife.record.defenceBonus, -1); assert.strictEqual(aiKnife.record.bleed, '1.20x'); assert.strictEqual(aiKnife.record.damage, 0.25);
const derived = M.normalizeRecord({ '类别': '武器', '切割': 0.1, '钝击': 0.05, '穿刺': 0.02 }, '无伤害基值的自制刀');
assert.strictEqual(derived.damage, 0.17, 'damage base derives from cut+blunt+pierce when omitted');
const mods = M.weaponModifiers(aiKnife.record);
assert.strictEqual(mods.find(x => x.label === '攻击加成').tone, 'buff'); assert.strictEqual(mods.find(x => x.label === '防御加成').tone, 'nerf'); assert.strictEqual(mods.find(x => x.label === '穿甲效果').value, '+10%'); assert.strictEqual(mods.find(x => x.label === '出血倍率').tone, 'buff');
const officialMods = M.weaponModifiers(D.getWeapon('铁棍 · 生锈的垃圾'));
assert.strictEqual(officialMods.find(x => x.label === '攻击加成').value, '-3'); assert.strictEqual(officialMods.find(x => x.label === '攻击加成').tone, 'nerf'); assert.strictEqual(officialMods.find(x => x.label === '出血倍率').tone, 'nerf');
assert.strictEqual(M.weaponModifiers(M.resolve({}, '磨尖的骨刀').record).find(x => x.label === '攻击加成').tone, 'nerf');
const armorMods = M.armorModifiers(D.getArmor('轻皮甲 · 赝品'));
assert.ok(armorMods.find(x => x.label === '切割抵抗').tone === 'buff' && armorMods.find(x => x.label === '切割抵抗').value === '+7%');
assert.ok(M.ensureState({}).物品资料 && typeof M.ensureState({}).物品资料 === 'object' && !Array.isArray(M.ensureState({}).物品资料));
const kept = { '物品资料': { 'x': { '单重': 1 } } }; assert.strictEqual(M.ensureState(kept).物品资料.x.单重, 1);

// 4. Generated weapon uses its own record in the local combat engine and trains the declared weapon skill.
const ATTRS = ['力量', '敏捷', '韧性', '感知', '智力', '魅力'];
function makeState(weapon, meta) {
  const attrs = {}, combat = {}, survival = {};
  ATTRS.forEach(n => { attrs[n] = { value: 10, xp: 0 }; });
  ['近战攻击', '近战防御', '闪避', '武术'].forEach(n => { combat[n] = { value: 5, xp: 0 }; });
  ['奔跑', '急救'].forEach(n => { survival[n] = { value: 1, xp: 0 }; });
  const limbs = {}; D.LIMB_ORDER.forEach((p, i) => { limbs[p] = { value: D.RACES['绿原之子'].limbHp[i], max: D.RACES['绿原之子'].limbHp[i], status: '正常' }; });
  let state = {
    '角色信息': { '姓名': '测试者', '种族': '绿原之子', '性别': '男', '年龄': 24, '位置': '边境之地 - 枢纽城', '时间': '4676年07月12日 16:00', '天气': '晴朗' },
    '生命状态': { '健康值': '100.0/100.0', '饱食度': '250.0/250.0', '疲劳度': '0.0/100.0', '身体状态': '正常', '负重状态': '5.5/35.0 kg', '开币': 1000 },
    '身体部位状态': limbs, '装备状态': { '武器': { '主武器': weapon, '副武器': '无装备', '当前使用': weapon }, '护甲': { '头盔': '无', '铠甲': '无', '裤子': '无', '衬衫': '无', '鞋子': '无' } },
    '属性与技能': { '基础属性': attrs, '战斗技能': combat, '生存与劳动技能': survival }, '当前状态效果': [], '任务与声望': { '当前任务': '无进行中任务', '阵营声望': {} }, '物品栏': [], '人际关系': []
  };
  state = Skills.migrateState(state);
  state['属性与技能']['武器技能']['军刀'] = { value: 7, xp: 0 };
  state['属性与技能']['基础属性']['力量'].value = 12;
  if (meta) state['物品资料'] = meta;
  return state;
}
const genState = makeState('磨尖的骨刀', aiState['物品资料']);
const unit = C.unitFromState(genState);
assert.strictEqual(unit.weaponRecord.generated, true); assert.strictEqual(unit.weaponRecord.weaponSkill, '军刀'); assert.strictEqual(unit.weaponSkillName, '军刀'); assert.strictEqual(unit.skills['武器技能'], 7); assert.strictEqual(C.isUnarmedUnit(unit), false);
assert.strictEqual(C.weaponRecordOf(unit), unit.weaponRecord);
const raw = C.rawDamageParts(unit, unit.weaponRecord);
assert.ok(Math.abs(raw.cut - (20 + 0.4 * 0.2 * (10 + 7))) < 1e-9 && Math.abs(raw.blunt - 0.5 * 0.05 * (12 + 7)) < 1e-9, 'generated cut/blunt stats feed the weapon damage formula');
const unarmedState = makeState('赤手空拳'); const unarmed = C.unitFromState(unarmedState);
assert.strictEqual(C.isUnarmedUnit(unarmed), true);
const other = C.unitFromState(makeState('铁棍 · 生锈的垃圾'));
const baseHit = C.hitChanceDetails({ player: unit, enemy: other }, 'player', 'enemy', {}).chance;
const buffedMeta = JSON.parse(JSON.stringify(aiState['物品资料'])); buffedMeta['磨尖的骨刀']['攻击加成'] = 7;
const buffed = C.unitFromState(makeState('磨尖的骨刀', buffedMeta));
const buffedHit = C.hitChanceDetails({ player: buffed, enemy: other }, 'player', 'enemy', {}).chance;
assert.ok(Math.abs((buffedHit - baseHit) - 5 * C.TUNING.hitWeaponBonus) < 1e-12, 'generated weapon attack bonus changes hit chance');
const fakeBattle = { player: unit, enemy: other, log: [{ actor: 'player', kind: 'attack', hit: true, damage: 16 }] };
const xp = P.applyBattleXP(genState, fakeBattle);
assert.ok(xp.ok && xp.awards.some(x => x.skill === '军刀' && x.amount > 0), 'generated weapon grants XP to its declared weapon skill');
assert.ok(!xp.awards.some(x => x.skill === '武术'), 'declared weapon is not treated as unarmed for XP');
const noMetaState = makeState('磨尖的骨刀'); const noMetaUnit = C.unitFromState(noMetaState);
assert.strictEqual(noMetaUnit.weaponRecord.source, 'curated'); assert.strictEqual(C.isUnarmedUnit(noMetaUnit), false, 'old save without 物品资料 still plays using labelled local fallback weapon stats');

// 5. UI contract: resolved totals, generated detail modal, source labels, visible gain/penalty tags.
for (const s of ['KenshiItemMeta.totalWeight', 'KenshiItemMeta.totalValue', '单价 ', '总值 ', '物品资料', '数值增益 / 减益', 'equip-modifiers', 'generatedWeapon']) assert.ok(app.includes(s), 'UI wiring missing: ' + s);
assert.ok(css.includes('.equip-mod-tag.buff') && css.includes('.equip-mod-tag.nerf') && css.includes('.equip-mod-tag.neutral'));
assert.ok(app.includes('var detailHtml = itemInfo && (itemInfo.generated ||') && app.includes('event.stopPropagation();ST.ui.showEquipmentDetails'));
assert.ok(app.includes("if (generated && generated.generated) return generated.kind === 'weapon'") && app.includes('return !!(generated.record && generated.record.offhandAllowed)'), 'generated metadata kind controls equipment buttons');
assert.ok(combatSrc.includes('weaponRecord: playerWeapon') && combatSrc.includes('weaponRecord: enemyWeaponRecord'), 'combat units carry their generated record');
assert.ok(combatSrc.includes('weaponRecordOf(attacker)') && combatSrc.includes('weaponRecordOf(defender)'), 'hit/damage/log read generated weapon records');
assert.ok(fs.readFileSync(path.join(root, 'js', 'kenshi-progression.js'), 'utf8').includes('weapon.weaponSkill || Skills.weaponSkillForSlug(weapon.slug)'));
console.log('ITEM METADATA / GENERATED WEAPON TESTS PASSED!');
console.log(' - 物品资料 prompt+state section; four unknown examples resolved to labelled weights/values; official DB still wins');
console.log(' - AI metadata overrides with units/negative modifiers, derives totals; weapon record feeds damage/hit chance/XP; generated food is not equipable');
console.log(' - UI inventory unit+total value, detailed generated weapon modal and colored buff/nerf tags wired');
