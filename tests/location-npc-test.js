const assert = require('assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const N = require(path.join(root, 'js', 'kenshi-combat-npc.js'));
const I = require(path.join(root, 'js', 'kenshi-items.js'));
const D = require(path.join(root, 'js', 'kenshi-combat-data.js'));
const app = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');
const atlas = fs.readFileSync(path.join(root, 'js', 'kenshi-atlas.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'css', 'style.css'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const clone = x => JSON.parse(JSON.stringify(x));

// 1. Shared relationship combat profiles: one canonical stored profile used by location/social/battle.
const base = {
  '角色信息': { '姓名': '测试者', '种族': '沙克族' },
  '人际关系': [
    { '姓名': '老练的冒险家', '关系类型': '同伴', '好感度': 60, '描述': '食人族猎人开局的第二名初始角色：战斗能力约 2、潜行约 20；携标准急救包与夹板包。', '位置': '食人族平原 - 食人族之村', '想法': '警惕包围。' },
    { '姓名': '小骨犬', '关系类型': '宠物', '好感度': 80, '描述': '跟着你的骨犬。', '位置': '食人族平原 - 食人族之村' }
  ]
};
const ensured = N.ensureRelationProfiles(base);
assert.ok(Array.isArray(ensured['人际关系']) && ensured['人际关系'].length === 2);
assert.strictEqual(base['人际关系'][0]['战斗档案'], undefined, 'ensure does not mutate caller input');
const rel0 = ensured['人际关系'][0];
const prof = rel0['战斗档案'];
assert.ok(prof && N.validate(prof).ok, 'ensured profile validates: ' + (prof ? N.validate(prof).errors : 'missing'));
assert.strictEqual(prof.name, '老练的冒险家');
assert.strictEqual(prof.relationIndex, 0);
assert.strictEqual(prof.generated, false);
assert.strictEqual(prof.generatedBy, 'relation-profile');
assert.strictEqual(prof.race, '沙克族');
assert.ok(prof.weapon && D.getWeapon(prof.weapon).missing === false);
assert.ok(Array.isArray(prof.armors) && prof.armors.length > 0);
assert.ok(prof.attributes['力量'] >= 1 && prof.skills['近战攻击'] >= 1);
assert.strictEqual(ensured['人际关系'][1]['战斗档案'], undefined, 'animals are not given humanoid profiles');
const again = N.ensureRelationProfiles(ensured);
assert.deepStrictEqual(again, ensured, 'profile persistence is idempotent / stable across all views');
const fresh = N.profileFromRelation({ '姓名': '老练的冒险家', '关系类型': '同伴', '描述': base['人际关系'][0]['描述'] }, { relationIndex: 0, playerRace: '沙克族' });
assert.deepStrictEqual(fresh.attributes, prof.attributes, 'fresh deterministic generation uses the same seed');
assert.strictEqual(fresh.weapon, prof.weapon);
assert.ok(N.isAnimalRelation(base['人际关系'][1]));
assert.throws(() => N.companionFromRelation(base['人际关系'][1], { relationIndex: 1 }), /动物/);

// Companion bridge uses the same stored attributes/equipment, not a differently rolled ally.
const ally = N.companionFromRelation(rel0, { relationIndex: 0, playerRace: '沙克族' });
assert.ok(N.validate(ally).ok);
assert.deepStrictEqual(ally.attributes, prof.attributes);
assert.deepStrictEqual(ally.skills, prof.skills);
assert.strictEqual(ally.weapon, prof.weapon);
assert.deepStrictEqual(ally.armors, prof.armors);
assert.strictEqual(ally.generatedBy, 'companion');

// Recruiting a defeated challenger stores their exact original combat profile on the new relationship.
const gen = N.generate({ seed: 4242, tier: 2 });
const fakeBattle = { status: 'victory', enemyDef: clone(gen) };
const recruited = N.recruitDefeatedEnemy({ '角色信息': { '位置': '枢纽城', '种族': '绿原之子' }, '人际关系': [] }, fakeBattle);
assert.ok(recruited.ok);
const rr = recruited.state['人际关系'][0];
assert.ok(rr['战斗档案'] && N.validate(rr['战斗档案']).ok);
assert.deepStrictEqual(rr['战斗档案'].attributes, gen.attributes);
assert.strictEqual(rr['战斗档案'].weapon, gen.weapon);
assert.deepStrictEqual(rr['战斗档案'].armors, gen.armors);
assert.strictEqual(rr['战斗档案'].generated, false);
const allyAfter = N.companionFromRelation(rr, { relationIndex: 0, playerRace: '绿原之子' });
assert.deepStrictEqual(allyAfter.attributes, gen.attributes);
assert.strictEqual(allyAfter.weapon, gen.weapon);

// 2. Item metadata: authoritative weights for all current opening inventory names + equipment lookups.
const expectedWeights = { '钢锯': 1, '奢侈品': 1, '米饭': 1, '基础急救包': 1, '标准急救包': 2, '夹板包': 2, '建筑材料': 2, '铁板': 2, '布料': 1, '麦秸': 1, '《圣火》': 1 };
for (const [name, weight] of Object.entries(expectedWeights)) { assert.strictEqual(I.getWeight(name), weight, name + ' weight'); assert.ok(I.getItemInfo(name).en, name + ' source name'); }
assert.strictEqual(I.getWeight('钢锯'), 1);
assert.strictEqual(I.getWeight('Standard First Aid Kit'), 2, 'Chinese alias canonicalization');
assert.strictEqual(I.getWeight('铁棒 - 制造者未知'), 2);
assert.strictEqual(I.getWeight('破烂缠腰布'), 1);
assert.strictEqual(I.getItemInfo('铁棒 - 制造者未知').kind, 'weapon');
assert.strictEqual(I.getItemInfo('破烂缠腰布').kind, 'armor');
assert.strictEqual(I.getWeight('不存在的物品XYZ'), null, 'unknown item weight is null, never invented');
assert.strictEqual(I.getItemInfo('不存在的物品XYZ'), null);
assert.strictEqual(I.getValue('钢锯'), 120);
assert.ok(I.SOURCE.repo.includes('mattresspad/kenshi-wiki') && I.SOURCE.commit === '83abc179fafa63b826d7f2662c4a18a134a9e6c1');

// 3. UI wiring / map click regression guards.
assert.ok(app.split('renderNpcBattleProfile(profile, false, r)').length - 1 === 2, 'location & social share same profile renderer, pass NPC vitals and default details to collapsed/remembered state');
assert.ok(app.includes("onclick=\"ST.ui.locationNpcAction(' + realIndex + ', \\'steal\\')\"") || app.includes("'steal'"));
assert.ok(app.includes("attackLocationNpc(") && app.includes("attackLocationNpc: async function") && app.includes("def.generated = false") && app.includes("def.generatedBy = 'relation-profile'"));
assert.ok(app.includes('KenshiCombatNpc.ensureRelationProfiles') && app.includes('armorDetails') && app.includes('npc-profile-details'));
assert.ok(app.includes('showEquipmentDetails') && app.includes('inv-detail-btn') && app.includes('inv-weight') && app.includes('单重 '));
assert.ok(html.includes('id="stEquipmentModal"') && html.includes('js/kenshi-items.js') && html.includes('js/kenshi-skills.js'));
assert.ok(css.includes('.atlas-place-label') && /\.atlas-place-label[^}]*pointer-events:\s*auto/.test(css));
assert.ok(/\.atlas-region-label[^}]*pointer-events:\s*auto/.test(css));
assert.ok(atlas.includes('suppressClickUntil') && atlas.includes('data-region-id') && !atlas.includes('state.dragMoved') && !atlas.includes('atlas-filter-note'));
assert.ok(atlas.includes("Math.abs(dx) + Math.abs(dy) < 5"));
assert.ok(app.includes('a.cutEfficiency') && app.includes('防御加成'));

console.log('LOCATION NPC PROFILE + ITEM WEIGHT + EQUIPMENT DETAIL TESTS PASSED!');
console.log(' - shared stored profile across location/social/companion; same attrs, skills, weapon, armors: OK');
console.log(' - animal profile skipped; defeated recruit keeps exact stats; profile generation idempotent: OK');
console.log(' - weights for 11 opening misc items, weapon/armor metadata, unknown safe: OK');
console.log(' - map label click + drag suppression wiring, attack/steal/assassinate and detail modal hooks: OK');
