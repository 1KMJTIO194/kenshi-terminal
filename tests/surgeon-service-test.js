const assert = require('assert');
const path = require('path');
const root = path.join(__dirname, '..');
const T = require(path.join(root, 'js', 'kenshi-town-dynamics.js'));
const TG = require(path.join(root, 'js', 'kenshi-thieves-guild.js'));
const N = require(path.join(root, 'js', 'kenshi-combat-npc.js'));
const R = require(path.join(root, 'js', 'kenshi-npc-roles.js'));
const Sh = require(path.join(root, 'js', 'kenshi-shinobi-thieves.js'));
const D = require(path.join(root, 'js', 'kenshi-combat-data.js'));
const L = require(path.join(root, 'js', 'kenshi-locale.js'));
const clone = x => JSON.parse(JSON.stringify(x));

function baseState(opts) {
  opts = opts || {};
  return {
    '角色信息': { '姓名': opts.name || '测试者', '种族': opts.race || '绿原之子', '性别': opts.gender || '男', '年龄': 25, '位置': opts.location || '大沙漠 - 恒城', '时间': opts.time || '4676年07月12日 16:00' },
    '角色详情': { '当前外貌': opts.looks === undefined ? '原本的样貌：短褐发，右眉有旧疤' : opts.looks },
    '生命状态': { '开币': opts.cats === undefined ? 15000 : opts.cats, '健康值': '100.0/100.0', '饱食度': '250.0/250.0', '疲劳度': '0.0/100.0', '身体状态': '正常', '负重状态': '5.0/35.0 kg' },
    '属性与技能': { '基础属性': { '力量': { value: 30, xp: 0 } } },
    '物品栏': ['干肉:2'],
    '人际关系': [],
    '场景状态': opts.building ? { '当前建筑': opts.building } : {}
  };
}
function inRange(v, range) { return Number.isInteger(v) && v >= range[0] && v <= range[1]; }

// 1. Data archive: Guild Plastic Surgeon (行会整形师) values come from the user-provided data.
assert.strictEqual(Sh.VERSION, 'shinobi-thieves-data-0.3');
const S = Sh.SURGEON;
assert.ok(S, 'SURGEON data is exported');
assert.strictEqual(S.englishName, 'Guild Plastic Surgeon');
assert.strictEqual(S.title, '行会整形师');
assert.strictEqual(S.fcsType, 'OT_ADVENTURER');
assert.strictEqual(S.faction, '忍者小偷');
assert.deepStrictEqual(Array.from(S.races).sort(), ['绿原之子', '蜂巢族兵蜂', '蜂巢族工蜂', '蜂巢族王子', '焦土之子'].sort());
assert.strictEqual(S.femaleChance, 0.5);
assert.deepStrictEqual(S.attributes['力量'], [17, 23]);
assert.deepStrictEqual(S.attributes['韧性'], [17, 23]);
assert.deepStrictEqual(S.attributes['敏捷'], [47, 53], '灵巧性 50±3 mapped to 敏捷');
assert.deepStrictEqual(S.attributes['感知'], [1, 4], '知觉 1±3 mapped to 感知, clamped to 1..4');
assert.deepStrictEqual(S.skills['近战攻击'], [12, 18]);
assert.deepStrictEqual(S.skills['近战防御'], [37, 43]);
assert.deepStrictEqual(S.skills['武士刀'], [17, 23]);
assert.deepStrictEqual(S.skills['潜行'], [57, 63]);
assert.deepStrictEqual(S.skills['开锁'], [1, 4], '撬锁 mapped to 开锁');
assert.deepStrictEqual(S.skills['偷窃'], [57, 63]);
assert.deepStrictEqual(S.skills['暗杀'], [1, 1]);
assert.deepStrictEqual(S.skills['奔跑'], [67, 73]);
assert.deepStrictEqual(S.skills['战地医生'], [12, 18]);
assert.deepStrictEqual(S.skills['科学'], [1, 1], '科学 1.2 clamps to integer 1');
assert.deepStrictEqual(S.skills['十字弩工匠'], [1, 1]);
assert.deepStrictEqual(S.skills['劳动'], [1, 1]);
assert.deepStrictEqual(S.skills['耕作'], [1, 1]);
assert.deepStrictEqual(S.skills['烹饪'], [1, 1]);
assert.strictEqual(S.equipment.weaponMaker, '古人');
assert.strictEqual(S.equipment.weaponBase, '忍者之刃');
assert.strictEqual(S.equipment.weaponIds.length, 3);
for (const id of S.equipment.weaponIds) {
  const w = D.getWeapon(id);
  assert.ok(w && w.slug === 'ninja-blade' && w.manufacturer === 'Ancient', id + ' is an Ancient-made Ninja Blade');
}
assert.deepStrictEqual(S.equipment.armorQuality, { base: 'shoddy', upgrade: 'standard', upgradeChance: 0.15 });
assert.strictEqual(S.equipment.head, 'ninja-mask');
assert.deepStrictEqual(S.equipment.shirts, ['martial-artist-bindings', 'turtleneck']);
assert.deepStrictEqual(S.equipment.armor, ['ninja-gi']);
assert.deepStrictEqual(S.equipment.pants, ['ninja-pants']);
assert.deepStrictEqual(S.inventory, { '基础急救包': 1 });
assert.strictEqual(S.service.free, true);
assert.deepStrictEqual(S.service.scope, ['外貌', '性别']);
assert.deepStrictEqual(S.service.also, ['改名']);
assert.strictEqual(R.getType('行会整形师').id, 'surgeon_guild');
assert.strictEqual(R.getType('Guild Plastic Surgeon').id, 'surgeon_guild');
assert.strictEqual(R.VERSION, 'npc-roles-0.5');
assert.strictEqual(R.getType('surgeon_guild').merchantType, undefined);

// 2. Tower generation gives the surgeon the canonical profile from SURGEON.
function towerState() { return T.syncCurrentTown(baseState({ building: '盗贼塔' })).state; }
const ts = towerState();
const surgeon = ts['人际关系'].find(r => r['类型'] === 'surgeon_guild');
assert.ok(surgeon, 'tower spawn still creates one 整形外科医生行会');
assert.strictEqual(surgeon['物品栏'].length, 1);
assert.ok(surgeon['物品栏'].includes('基础急救包:1'));
assert.ok(/行会整形师（Guild Plastic Surgeon）/.test(surgeon['描述']));
assert.strictEqual(surgeon['性别'] === '男' || surgeon['性别'] === '女', true, 'surgeon gender is 男/女');
assert.ok(S.races.includes(surgeon['种族']), 'surgeon race is one of the five recorded races');
assert.strictEqual(surgeon['交易档案'], undefined);
const p = surgeon['战斗档案'];
assert.ok(p && N.validate(p).ok, 'canonical surgeon profile is valid');
assert.strictEqual(p.profileSource, 'user-shinobi-surgeon');
assert.strictEqual(p.stationedTemplate, N.GUILD_SURGEON_TEMPLATE);
assert.strictEqual(p.templateTitle, '行会整形师');
assert.strictEqual(p.race, surgeon['种族']);
assert.strictEqual(p.gender, surgeon['性别']);
assert.strictEqual(p.threat, 2, 'local display threat classification');
['力量', '敏捷', '韧性', '感知'].forEach(k => assert.ok(inRange(p.attributes[k], S.attributes[k]), 'attribute ' + k + ' in recorded range: ' + p.attributes[k]));
assert.strictEqual(p.attributes['智力'], 3, 'unlisted 智力 uses the local fallback 3');
assert.strictEqual(p.attributes['魅力'], 3, 'unlisted 魅力 uses the local fallback 3');
for (const k of Object.keys(S.skills)) {
  assert.ok(inRange(p.skills[k], S.skills[k]), 'skill ' + k + ' in recorded range: ' + p.skills[k]);
}
assert.strictEqual(Object.keys(p.skills).length, 29, 'all non-base skills in the v3 schema are present');
assert.strictEqual(p.skills['暗杀'], 1);
assert.strictEqual(p.skills['科学'], 1);
assert.strictEqual(p.skills['十字弩工匠'], 1);
const ancientNinjaNames = S.equipment.weaponIds.map(id => L.weaponName(D.getWeapon(id)));
assert.ok(ancientNinjaNames.includes(p.weapon), 'weapon is an Ancient-made Ninja Blade grade: ' + p.weapon);
assert.strictEqual(p.armors.length, 5);
const nameOfArmor = id => L.armorName(D.getArmor(id));
assert.ok((p.armors[0] === nameOfArmor('ninja-mask--shoddy') || p.armors[0] === nameOfArmor('ninja-mask--standard')), 'Ninja Mask is 赝品 or 标准: ' + p.armors[0]);
assert.deepStrictEqual(p.armors.slice(1), ['martial-artist-bindings', 'turtleneck', 'ninja-gi', 'ninja-pants'].map(nameOfArmor));
assert.strictEqual(p.inventory['基础急救包'], 1);
assert.strictEqual(p.name, surgeon['姓名']);

// Deterministic and preserved across repeated ensure/sync calls.
const pJson = JSON.stringify(p);
assert.strictEqual(T.syncCurrentTown(ts).changed, false);
const ensured = N.ensureRelationProfiles(ts);
const surgeon2 = ensured['人际关系'].find(r => r['类型'] === 'surgeon_guild');
assert.strictEqual(JSON.stringify(surgeon2['战斗档案']), pJson, 'stored canonical surgeon profile is stable');
const rebuilt = N.profileFromGuildSurgeon({ '姓名': surgeon['姓名'], '类型': 'surgeon_guild', '关系类型': '整形外科医生行会', '种族': surgeon['种族'], '性别': surgeon['性别'] }, ts['人际关系'].indexOf(surgeon));
assert.strictEqual(JSON.stringify(rebuilt), pJson, 'rebuilding from the relation reproduces the canonical profile');

// Old saves: missing or generic stored surgeon profiles are rebuilt to the canonical template.
const missingProfile = clone(ts);
const mpRel = missingProfile['人际关系'].find(r => r['类型'] === 'surgeon_guild');
delete mpRel['战斗档案'];
const repaired = N.ensureRelationProfiles(missingProfile);
const repairedRel = repaired['人际关系'].find(r => r['类型'] === 'surgeon_guild');
assert.strictEqual(repairedRel['战斗档案'].stationedTemplate, N.GUILD_SURGEON_TEMPLATE);
assert.strictEqual(repairedRel['战斗档案'].profileSource, 'user-shinobi-surgeon');
assert.ok(N.validate(repairedRel['战斗档案']).ok);
const staleProfile = clone(ts);
const staleRel = staleProfile['人际关系'].find(r => r['类型'] === 'surgeon_guild');
staleRel['战斗档案'].stationedTemplate = 'legacy-generic';
const repairedStale = N.ensureRelationProfiles(staleProfile)['人际关系'].find(r => r['类型'] === 'surgeon_guild');
assert.strictEqual(repairedStale['战斗档案'].stationedTemplate, N.GUILD_SURGEON_TEMPLATE, 'non-surgeon stored profiles are replaced by the user-provided template');
assert.strictEqual(repairedStale['战斗档案'].profileSource, 'user-shinobi-surgeon');

// Distribution checks for the recorded 15% armor upgrade and 50% female chance (deterministic names).
let standardCount = 0, femaleCount = 0, seenRaces = {};
const statN = 400;
for (let i = 0; i < statN; i++) {
  const rel = { '姓名': '统计样本' + i, '类型': 'surgeon_guild', '关系类型': '整形外科医生行会' };
  const pr = N.profileFromGuildSurgeon(rel, 0);
  assert.ok(N.validate(pr).ok);
  assert.ok(S.races.includes(pr.race));
  seenRaces[pr.race] = true;
  assert.ok(ancientNinjaNames.includes(pr.weapon));
  assert.ok(inRange(pr.attributes['敏捷'], [47, 53]) && inRange(pr.skills['奔跑'], [67, 73]));
  if (pr.armors[0] === nameOfArmor('ninja-mask--standard')) standardCount++;
  if (pr.gender === '女') femaleCount++;
}
assert.ok(standardCount / statN > 0.08 && standardCount / statN < 0.23, 'armor upgrade to 标准 is about 15%: ' + (standardCount / statN).toFixed(3));
assert.ok(femaleCount / statN > 0.40 && femaleCount / statN < 0.60, 'female chance is about 50%: ' + (femaleCount / statN).toFixed(3));
assert.ok(Object.keys(seenRaces).length >= 4, 'all recorded surgeon races can be rolled when the relation has no explicit race: ' + Object.keys(seenRaces).join('/'));

// 3. Surgery service gating: must be inside the tower, allied (帮派会员.忍者小偷), and the surgeon must exist.
const joined = TG.join(ts);
assert.ok(joined.ok, joined.message);
const member = joined.state;
// v0.108: the surgeon stands on the second floor; talking to him requires being on that floor.
assert.strictEqual(TG.surgeryView(member).onFloor, false, 'floor 1 is not the surgeon floor');
assert.strictEqual(TG.surgeryView(member).ok, false, 'surgery needs the surgeon floor (second floor)');
assert.strictEqual(TG.reshape(member, { name: '未上二层' }).reason, 'floor', 'surgery on floor 1 is rejected by the floor gate');
const memberUp = TG.goFloor(member, 2).state;
assert.ok(TG.surgeryView(memberUp).ok, 'member on the second floor can use the surgeon');
assert.strictEqual(TG.surgeryView(memberUp).surgeon.name, surgeon['姓名']);
assert.strictEqual(TG.surgeryView(memberUp).current.gender, '男');
assert.strictEqual(TG.surgeryView(memberUp).current.looks, '原本的样貌：短褐发，右眉有旧疤');

const nonMember = clone(memberUp);
nonMember['任务与声望'] = { '当前任务': '无进行中任务', '阵营声望': {} };
assert.strictEqual(TG.reshape(nonMember, { name: '无权改名' }).reason, 'not-member');
assert.strictEqual(TG.surgeryView(nonMember).allied, false);
assert.strictEqual(TG.surgeryView(nonMember).ok, false);
const repOnly = clone(nonMember);
repOnly['任务与声望']['阵营声望'] = { '忍者小偷': { value: 100, desc: '崇敬' } };
assert.strictEqual(TG.reshape(repOnly, { name: '只有声望' }).reason, 'not-member', 'alliance is the 帮派会员.忍者小偷 membership recorded by join');

const outside = clone(memberUp);
delete outside['场景状态']['当前建筑'];
assert.strictEqual(TG.reshape(outside, { name: '塔外' }).reason, 'not-tower');
assert.strictEqual(TG.surgeryView(outside).inTower, false);
const wrongBuilding = clone(memberUp);
wrongBuilding['场景状态']['当前建筑'] = '酒吧';
assert.strictEqual(TG.reshape(wrongBuilding, { name: '酒吧' }).reason, 'not-tower');

const noSurgeon = clone(memberUp);
noSurgeon['人际关系'] = noSurgeon['人际关系'].filter(r => r['类型'] !== 'surgeon_guild');
assert.strictEqual(TG.reshape(noSurgeon, { name: '无医生' }).reason, 'no-surgeon');
assert.strictEqual(TG.surgeryView(noSurgeon).surgeon, null);

// 4. Free surgery + rename: only 姓名 / 性别 / 当前外貌 change; no Cats, no time, no race/age/attribute changes.
const beforeMember = clone(memberUp);
const result = TG.reshape(memberUp, { name: '灰烬·新名', gender: '女', looks: '深色短发，左眼下一道新疤' });
assert.deepStrictEqual(memberUp, beforeMember, 'reshape never mutates its input');
assert.ok(result.ok, result.message);
assert.strictEqual(result.free, true);
assert.deepStrictEqual(Array.from(result.changed), ['姓名', '性别', '外貌']);
const next = result.state;
assert.strictEqual(next['角色信息']['姓名'], '灰烬·新名');
assert.strictEqual(next['角色信息']['性别'], '女');
assert.strictEqual(next['角色详情']['当前外貌'], '深色短发，左眼下一道新疤');
assert.strictEqual(next['生命状态']['开币'], memberUp['生命状态']['开币'], 'surgery is free');
assert.strictEqual(next['角色信息']['时间'], memberUp['角色信息']['时间'], 'local prototype: no time advance');
assert.strictEqual(next['角色信息']['种族'], memberUp['角色信息']['种族'], 'race is never changed');
assert.strictEqual(next['角色信息']['年龄'], memberUp['角色信息']['年龄'], 'age is never changed');
assert.deepStrictEqual(next['属性与技能'], memberUp['属性与技能'], 'attributes/skills are never changed');
assert.strictEqual(JSON.stringify(next['人际关系']), JSON.stringify(memberUp['人际关系']), 'tower NPCs are untouched');
assert.ok(result.message.includes('免费') && result.message.includes('外貌与性别') && result.message.includes('不推进时间') && result.message.includes('不改变种族、年龄与属性'));
const afterView = TG.surgeryView(next);
assert.ok(afterView.ok && afterView.current.name === '灰烬·新名' && afterView.current.gender === '女' && afterView.current.looks === '深色短发，左眼下一道新疤');

// Partial changes and no-op / validation failures.
let r = TG.reshape(memberUp, { name: '只改姓名' });
assert.ok(r.ok && r.changed.join('/') === '姓名' && r.state['角色信息']['性别'] === '男' && r.state['角色详情']['当前外貌'] === memberUp['角色详情']['当前外貌']);
r = TG.reshape(memberUp, { gender: '女' });
assert.ok(r.ok && r.changed.join('/') === '性别' && r.state['角色信息']['姓名'] === '测试者');
r = TG.reshape(memberUp, { looks: '仅换外貌' });
assert.ok(r.ok && r.changed.join('/') === '外貌' && r.state['角色信息']['姓名'] === '测试者');
const noDetail = clone(memberUp); delete noDetail['角色详情'];
r = TG.reshape(noDetail, { looks: '第一次留下外貌' });
assert.ok(r.ok && r.changed.join('/') === '外貌' && r.state['角色详情']['当前外貌'] === '第一次留下外貌', 'missing 角色详情 is created lazily');
assert.strictEqual(TG.reshape(memberUp, {}).reason, 'no-change');
assert.strictEqual(TG.reshape(memberUp, { name: '测试者', gender: '男', looks: memberUp['角色详情']['当前外貌'] }).reason, 'no-change');
assert.strictEqual(TG.reshape(memberUp, { name: '   ' }).reason, 'name-empty');
assert.strictEqual(TG.reshape(memberUp, { name: '字'.repeat(25) }).reason, 'name-long');
assert.ok(TG.reshape(memberUp, { name: '字'.repeat(24) }).ok, '24-character names are accepted');
assert.strictEqual(TG.reshape(memberUp, { gender: '机械族' }).reason, 'gender');
assert.strictEqual(TG.reshape(memberUp, { looks: '貌'.repeat(201) }).reason, 'looks-long');
assert.ok(TG.reshape(memberUp, { looks: '貌'.repeat(200) }).ok, '200-character looks are accepted');
assert.strictEqual(TG.reshape(memberUp, { name: '有效改名', gender: '未知' }).ok, false, 'invalid gender rejects the whole request');
assert.strictEqual(memberUp['角色信息']['姓名'], '测试者', 'rejected requests never partially apply');

console.log('GUILD PLASTIC SURGEON TESTS PASSED! - user-provided stats/gear/race/gender data builds the canonical tower surgeon profile (Ancient Ninja Blade, 赝品/15% 标准 mask, 基础急救包×1); free surgery requires tower + 帮派会员.忍者小偷 membership, changes only 姓名/性别/当前外貌 with no Cats/time/race/age/attribute changes; validation and old-save profile repair work');
