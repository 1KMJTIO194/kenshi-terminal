const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const T = require(path.join(root, 'js', 'kenshi-npc-templates.js'));
const N = require(path.join(root, 'js', 'kenshi-combat-npc.js'));
const D = require(path.join(root, 'js', 'kenshi-combat-data.js'));
const S = require(path.join(root, 'js', 'kenshi-skills.js'));
const W = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'js', 'kenshi-data.js'), 'utf8'), W);
const app = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');
const npcSrc = fs.readFileSync(path.join(root, 'js', 'kenshi-combat-npc.js'), 'utf8');
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'css', 'style.css'), 'utf8');
const clone = x => JSON.parse(JSON.stringify(x));
const BASE_ATTRS = ['力量', '敏捷', '韧性', '感知', '智力', '魅力'];
const detailSkills = S.ALL_SKILLS.filter(k => BASE_ATTRS.indexOf(k) === -1);

assert.strictEqual(T.VERSION, 'npc-templates-0.2-worldbook-expanded');
assert.strictEqual(T.COMMIT, '83abc179fafa63b826d7f2662c4a18a134a9e6c1');
assert.strictEqual(T.TEMPLATES.length, 10);
assert.deepStrictEqual(T.allIds().sort(), ['cannibal_hunter','cannibal_hunter_captain','droneguard','dust_bandit','empire_recruit','hungry_bandit','hungry_bandit_leader','slave_hunter','drifter','bar_bounty_hunter'].sort());
assert.strictEqual(N.NPC_TEMPLATES, T.TEMPLATES, 'CombatNpc exposes the same registry');
assert.ok(T.listForPrompt().includes('cannibal_hunter=食人族猎手') && T.listForPrompt().includes('droneguard=Droneguard 兵蜂守卫') && T.listForPrompt().includes('drifter=漂流者') && T.listForPrompt().includes('bar_bounty_hunter=酒吧赏金猎人'));

// Source ranges and local gear IDs are present and valid. These are community-wiki ranges,
// not invented numbers; unsupported gear must be explicitly listed rather than silently faked.
assert.deepStrictEqual(T.getTemplate('cannibal_hunter').attributes['力量'], [39, 51]);
assert.deepStrictEqual(T.getTemplate('cannibal_hunter').attributes['敏捷'], [44, 56]);
assert.deepStrictEqual(T.getTemplate('cannibal_hunter_captain').attributes['力量'], [54, 66]);
assert.deepStrictEqual(T.getTemplate('hungry_bandit').attributes['力量'], [3, 7]);
assert.deepStrictEqual(T.getTemplate('dust_bandit').attributes['力量'], [12, 18]);
assert.deepStrictEqual(T.getTemplate('droneguard').skills['近战攻击'], [44.4, 51.6]);
assert.strictEqual(T.getTemplate('empire_recruit').threat, 1);
assert.strictEqual(T.getTemplate('cannibal_hunter').threat, 3);
for (const t of T.TEMPLATES) {
  if (t.source.kind === 'local-worldbook') {
    assert.ok(t.source.page.includes('#entry-') && t.source.title && t.source.version, 'local worldbook provenance '+t.id);
  } else {
    assert.ok(t.source.page.includes(T.COMMIT) && t.source.page.endsWith('/' + t.id.replace(/_/g, '-') + '.md') || t.source.page.includes('cannibal-hunter'), 'pinned wiki source '+t.id);
    assert.ok(t.source.revision && t.source.title, 'source title/revision '+t.id);
  }
  assert.deepStrictEqual(t.derivedAttributes, ['智力', '魅力']);
  assert.strictEqual(Object.keys(t.attributes).length, 4, 'wiki primary attrs: 4 '+t.id);
  assert.strictEqual(Object.keys(t.skills).length, 29, 'all non-attribute skill ranges present '+t.id);
  for (const [k, range] of Object.entries(t.attributes)) assert.ok(Array.isArray(range) && range.length === 2 && range[0] <= range[1], t.id+' attr range '+k);
  for (const [k, range] of Object.entries(t.skills)) assert.ok(Array.isArray(range) && range.length === 2 && range[0] <= range[1], t.id+' skill range '+k);
  assert.ok(t.gear.weapons.length && t.gear.weapons.every(id => D.getWeapon(id) && !D.getWeapon(id).missing), 'valid local weapon ids '+t.id);
  assert.ok(t.gear.armor.length && t.gear.armor.every(g => g.length && g.every(id => !!D.getArmor(id))), 'valid local armor ids '+t.id);
  assert.ok(Array.isArray(t.unmappedWikiGear));
  assert.ok(t.gradeAssumption);
}
assert.ok(T.getTemplate('cannibal_hunter').unmappedWikiGear.some(x => x.includes('Tagelmust')));
assert.ok(T.getTemplate('hungry_bandit').gradeAssumption.includes('low-tier'));
assert.ok(T.getTemplate('droneguard').mappedVariants && T.getTemplate('droneguard').mappedVariants.length === 2);

// Conservative matching: explicit id/label only, otherwise name/role keyword, NEVER narrative description.
assert.strictEqual(T.resolve({ 姓名: '食人族猎人哨兵', 描述: '食人族猎手的哨兵' }).template.id, 'cannibal_hunter');
assert.strictEqual(T.resolve({ 姓名: '食人族猎手队长', 描述: '' }).template.id, 'cannibal_hunter_captain', 'longer captain alias beats shorter base alias');
assert.strictEqual(T.resolve({ 姓名: '饥饿土匪头头', 描述: '' }).template.id, 'hungry_bandit_leader');
assert.strictEqual(T.resolve({ 姓名: '饥饿土匪', 描述: '' }).template.id, 'hungry_bandit');
assert.strictEqual(T.resolve({ 姓名: '老练的冒险家', 关系类型: '同伴', 描述: '食人族猎人开局的第二名初始角色，使用猎刀。' }).template, null, 'description-only mention does not cause false classification');
assert.strictEqual(T.resolve({ 姓名: '某人', 关系类型: '店主', NPC原型: 'dust_bandit' }).via, 'explicit');
assert.strictEqual(T.resolve({ 姓名: '某人', 描述: 'x', NPC原型: 'dragon_god' }).via, 'invalid-explicit');

// Keyword path creates a validated template profile with matching race/range and local gear names.
const cases = [
  [{ 姓名: '食人族猎人哨兵', 关系类型: '中立', 描述: '食人族猎人派系的哨点守卫。' }, 'cannibal_hunter', '绿原之子'],
  [{ 姓名: '食人族猎手队长', 关系类型: '敌对', 描述: '' }, 'cannibal_hunter_captain', '绿原之子'],
  [{ 姓名: '饥饿土匪', 关系类型: '敌对', 描述: '' }, 'hungry_bandit', '绿原之子'],
  [{ 姓名: '饥饿土匪头目', 关系类型: '敌对', 描述: '' }, 'hungry_bandit_leader', '绿原之子'],
  [{ 姓名: '帝国新兵', 关系类型: '中立', 描述: '' }, 'empire_recruit', '绿原之子'],
  [{ 姓名: '沙尘土匪', 关系类型: '敌对', 描述: '' }, 'dust_bandit', '绿原之子'],
  [{ 姓名: '奴隶猎人', 关系类型: '敌对', 描述: '' }, 'slave_hunter', '绿原之子'],
  [{ 姓名: '兵蜂守卫', 关系类型: '敌对', 描述: '' }, 'droneguard', '蜂巢族兵蜂'],
];
for (const [rel, id, race] of cases) {
  const tmpl = T.getTemplate(id); const p = N.profileFromRelation(rel, { relationIndex: 0, playerRace: '沙克族' });
  assert.strictEqual(p.profileSource, 'wiki-archetype-template', id); assert.strictEqual(p.templateId, id); assert.strictEqual(p.templateVersion, T.VERSION);
  assert.strictEqual(p.race, race, id+' uses template race, not fallback player race'); assert.strictEqual(p.threat, tmpl.threat); assert.strictEqual(p.profileVersion, 2);
  assert.ok(N.validate(p).ok, id+' validates: '+JSON.stringify(N.validate(p).errors));
  assert.strictEqual(p.attributes['智力'], 3); assert.strictEqual(p.attributes['魅力'], 3);
  for (const k of ['力量','敏捷','韧性','感知']) assert.ok(p.attributes[k] >= Math.max(1, Math.floor(tmpl.attributes[k][0])) && p.attributes[k] <= Math.min(100, Math.ceil(tmpl.attributes[k][1])), id+' '+k+' within wiki range');
  const pickedWeapon = D.getWeapon(p.weapon);
  assert.ok(pickedWeapon && !pickedWeapon.missing && tmpl.gear.weapons.includes(pickedWeapon.id), id+' weapon from allowed template list: '+p.weapon+' → '+pickedWeapon.id);
  const allowedArmorIds = [].concat(...tmpl.gear.armor);
  const pickedArmorIds = p.armors.map(n => { const a = D.getArmor(n); return a && a.id; });
  assert.ok(p.armors.length === tmpl.gear.armor.length && pickedArmorIds.every(aid => allowedArmorIds.includes(aid)), id+' armor from allowed template list');
  assert.strictEqual(new Set(p.armors.map(n => D.getArmor(n).equipSlot)).size, p.armors.length, id+' armor slots unique');
}
const rel = { 姓名: '阿甲', 关系类型: '中立', 描述: 'x', NPC原型: 'cannibal_hunter' };
const p1 = N.profileFromRelation(rel, { relationIndex: 0 }); const p2 = N.profileFromRelation(rel, { relationIndex: 0 });
assert.deepStrictEqual(p1, p2, 'template roll is deterministic per relation content'); assert.strictEqual(p1.generated, false); assert.strictEqual(p1.generatedBy, 'relation-profile');
// Invalid explicit id falls back and is visibly marked, never silently assigned a template.
const invalid = N.profileFromRelation({ 姓名: '普通旅人', NPC原型: 'dragon_god' }, { relationIndex: 0, playerRace: '绿原之子' });
assert.strictEqual(invalid.profileSource, 'local-estimated'); assert.strictEqual(invalid.templateId, undefined); assert.ok(invalid.templateWarning && invalid.templateWarning.includes('NPC原型'));
assert.ok(N.validate(invalid).ok);
// Old/inexact name still uses explicit legacy marker; vague description does not auto-match.
const generic = N.profileFromRelation({ 姓名: '老练的冒险家', 关系类型: '同伴', 描述: '食人族猎人开局角色，使用猎刀。' }, { relationIndex: 0, playerRace: '沙克族' });
assert.strictEqual(generic.profileSource, 'local-estimated'); assert.strictEqual(generic.templateId, undefined); assert.strictEqual(generic.race, '沙克族');

// Across many seeds all template rolls stay valid and inside the published ranges (clamped to 1..100).
for (const t of T.TEMPLATES) for (let s = 1; s <= 25; s++) {
  const p = N.profileFromRelation({ 姓名: '测试'+s, 关系类型: '中立', NPC原型: t.id }, { relationIndex: 0, seed: s * 7919 });
  assert.ok(N.validate(p).ok, t.id+' seed '+s+' valid'); assert.ok(p.attributes['力量'] >= Math.max(1, t.attributes['力量'][0]) && p.attributes['力量'] <= Math.min(100, t.attributes['力量'][1]));
  assert.ok(p.skills['近战攻击'] >= 1 && p.skills['近战攻击'] <= 100); assert.ok(t.gear.weapons.includes(D.getWeapon(p.weapon).id));
}

// MVP migration policy: existing valid profiles keep values/equipment and only gain a source tag.
const old = N.generate({ seed: 4242, tier: 2 }); old.generated = false; old.generatedBy = 'relation-profile'; delete old.profileSource;
const oldRel = { 姓名: '食人族猎人哨兵', 关系类型: '中立', 描述: '旧存档里的错误档案', 位置: '边境之地 - 枢纽城', 健康: 81, 饱食: 160, 战斗档案: clone(old) };
const ensuredOld = N.ensureRelationProfiles({ 角色信息: { 种族: '绿原之子' }, 人际关系: [oldRel] });
const kept = ensuredOld['人际关系'][0]['战斗档案'];
assert.strictEqual(kept.profileSource, 'legacy-relation-heuristic', 'old profile is tagged legacy, not silently rebuilt even if name matches a template');
assert.strictEqual(kept.templateId, undefined); assert.deepStrictEqual(kept.attributes, old.attributes); assert.deepStrictEqual(kept.skills, old.skills); assert.strictEqual(kept.weapon, old.weapon); assert.deepStrictEqual(kept.armors, old.armors); assert.strictEqual(ensuredOld['人际关系'][0]['健康'], 81); assert.strictEqual(ensuredOld['人际关系'][0]['饱食'], 160);
const keptAgain = N.ensureRelationProfiles(ensuredOld); assert.deepStrictEqual(keptAgain, ensuredOld, 'legacy tagging is idempotent and does not reroll');
const oldView = N.profileFromRelation(oldRel, { relationIndex: 0 }); assert.strictEqual(oldView.profileSource, 'legacy-relation-heuristic'); assert.strictEqual(oldView.weapon, old.weapon); assert.strictEqual(oldView.health, 81); assert.strictEqual(oldView.hunger, 160);
// A brand-new relation in the same state does get the template; old and new coexist.
const mixed = clone(ensuredOld); mixed['人际关系'].push({ 姓名: '新的饥饿土匪', 关系类型: '敌对', 描述: '刚遇到的路匪', 位置: '枢纽城', 健康: 100, 饱食: 250 });
const mixed2 = N.ensureRelationProfiles(mixed); assert.strictEqual(mixed2['人际关系'][0]['战斗档案'].profileSource, 'legacy-relation-heuristic'); assert.strictEqual(mixed2['人际关系'][1]['战斗档案'].profileSource, 'wiki-archetype-template'); assert.strictEqual(mixed2['人际关系'][1]['战斗档案'].templateId, 'hungry_bandit');
// Recruited simulation opponent keeps its original profile provenance.
const gi = N.generate({ seed: 777, tier: 2 }); const rec = N.recruitDefeatedEnemy({ 角色信息: { 位置: '枢纽城', 种族: '绿原之子' }, 人际关系: [] }, { status: 'victory', enemyDef: gi });
const recEns = N.ensureRelationProfiles(rec.state); assert.strictEqual(recEns['人际关系'][0]['战斗档案'].profileSource, 'trial-recruited'); assert.deepStrictEqual(recEns['人际关系'][0]['战斗档案'].attributes, gi.attributes);

// Prompt/UI wiring: whitelist, optional field, provenance labels, source in prompt summary.
assert.ok(W.window.KENSHI_MVU_RULES.includes('"派系":"<所属势力或群体>"') && W.window.KENSHI_MVU_RULES.includes('"类型":"<英文id>"') && W.window.KENSHI_MVU_RULES.includes('旧字段 NPC原型 仅作兼容') && W.window.KENSHI_MVU_RULES.includes('不提前写具体数值、武器名或护甲品级'));
for (const token of ["profileSource: 'wiki-archetype-template'", "profileSource = 'local-estimated'", "profile.profileSource = 'legacy-relation-heuristic'", 'function profileFromTemplate(', 'function classifyProfileSource(']) assert.ok(npcSrc.includes(token), 'npc template wiring missing: '+token);
for (const token of ['window.KenshiNpcRoles.listForPrompt()', '# NPC 身份字段：派系 + 类型（新增人形必须填写）', 'function npcProfileOrigin(profile)', '设定模板 · ', '旧版本地推定', '本地推定', 'npc-profile-source', '；档案来源：']) assert.ok(app.includes(token), 'app template wiring missing: '+token);
assert.ok(css.includes('.npc-profile-source') && css.includes('.npc-profile-provenance'));
assert.ok(index.indexOf('js/kenshi-npc-templates.js') < index.indexOf('js/kenshi-combat-npc.js') && index.indexOf('js/kenshi-npc-templates.js') < index.indexOf('js/app.js') && index.indexOf('js/kenshi-npc-roles.js') < index.indexOf('js/kenshi-merchants.js') && index.indexOf('js/kenshi-npc-roles.js') < index.indexOf('js/kenshi-combat-npc.js'));
assert.ok(!app.includes('Templates.resolve(relation)') && N.ensureRelationProfiles, 'registry resolution lives in NPC module (sanity)');
console.log('NPC TEMPLATE MATCHING MVP TESTS PASSED!');
console.log(' - 10 templates: 8 wiki-sourced plus Drifter and Bar Bounty Hunter from the user-supplied detailed worldbook');
console.log(' - explicit NPC原型 + conservative name/role fallback; AI never authors stats/gear; missing local gear variants disclosed');
console.log(' - deterministic ranged rolls valid; old profiles only legacy-tagged and never rerolled; new template profiles coexist; provenance visible in UI/prompt');
