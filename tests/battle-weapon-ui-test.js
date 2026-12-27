const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const root = path.join(__dirname, '..');
const C = require(path.join(root, 'js', 'kenshi-combat.js'));
const D = require(path.join(root, 'js', 'kenshi-combat-data.js'));
const Skills = require(path.join(root, 'js', 'kenshi-skills.js'));
const WM = require(path.join(root, 'js', 'kenshi-weapon-moves.js'));
const YAML = require(path.join(root, 'js', 'kenshi-yaml.js'));
const W = { window: {}, globalThis: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'js', 'kenshi-data.js'), 'utf8'), W);
const app = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'css', 'style.css'), 'utf8');
const clone = x => JSON.parse(JSON.stringify(x));
function setSkill(s, name, value) { const e = Skills.findSkill(s, name); assert.ok(e, 'skill exists: ' + name); e.value = value; e.xp = 0; }

// Match the reported battle state: 绿原之子 with 九环刀·改装刀, overall combat stats 5/5/1 and 军刀 1.
function reportedState() {
  let s = Skills.migrateState(YAML.parse(W.window.KENSHI_INITVAR_YAML));
  s['角色信息']['种族'] = '绿原之子';
  for (const a of ['力量', '敏捷', '韧性', '感知', '智力', '魅力']) setSkill(s, a, 1);
  for (const k of ['近战攻击', '近战防御', '闪避', '武术']) setSkill(s, k, k === '近战攻击' || k === '近战防御' ? 5 : 1);
  setSkill(s, '军刀', 1); setSkill(s, '奔跑', 1); setSkill(s, '游泳', 1);
  s['装备状态']['武器']['主武器'] = '九环刀 · 改装刀';
  s['装备状态']['武器']['当前使用'] = '九环刀 · 改装刀';
  s['生命状态']['饱食度'] = '250.0/250.0'; s['生命状态']['营养状态'] = '正常';
  return s;
}
const s = reportedState(), unit = C.unitFromState(s), w = D.getWeapon('九环刀 · 改装刀');
assert.strictEqual(unit.weaponName, '九环刀 · 改装刀');
assert.strictEqual(unit.weaponSkillName, '军刀', 'Ringed Sabre is correctly routed to the Sabre/军刀 skill');
assert.strictEqual(unit.skills['武器技能'], 1);
assert.strictEqual(unit.skills['近战攻击'], 5);
assert.strictEqual(unit.skills['近战防御'], 5);
assert.strictEqual(unit.skills['闪避'], 1);
assert.strictEqual(D.getWeapon('九环刀 · 改装刀').id, 'ringed-sabre--refitted-blade');
assert.strictEqual(D.getWeapon('九环刀 · 改装刀').damage, 0.908);
assert.strictEqual(D.getWeapon('九环刀 · 改装刀').attackBonus, -2);

// Weapon skill is really read by damage, while the accuracy roll stays on 近战攻击 exactly as the UI says.
const raw1 = C.rawDamageParts(unit, w).raw;
let s2 = clone(s); setSkill(s2, '军刀', 0); const unit0 = C.unitFromState(s2); const raw0 = C.rawDamageParts(unit0, w).raw;
assert.ok(raw1 > raw0, 'higher 军刀 skill increases raw damage: ' + raw1 + ' > ' + raw0);
let sHigh = clone(s); setSkill(sHigh, '军刀', 100); const uHigh = C.unitFromState(sHigh);
const b1 = C.createBattle(s, 'hungry_bandit', { seed: 940246 }), bHigh = C.createBattle(sHigh, 'hungry_bandit', { seed: 940246 });
const hit1 = C.hitChanceDetails(b1, 'player', 'enemy', { aim: 'random' });
const hitHigh = C.hitChanceDetails(bHigh, 'player', 'enemy', { aim: 'random' });
assert.strictEqual(hit1.attackSkill, '近战攻击'); assert.strictEqual(hit1.attackValue, 5);
assert.ok(Math.abs(hit1.chance - hitHigh.chance) < 1e-12, 'only accuracy 近战攻击 drives hit chance; 军刀 controls damage, not accuracy');
let hitBattle = b1, hitLogged = null;
for (let i = 0; i < 20 && hitBattle.status === 'active' && !hitLogged; i++) {
  hitBattle = C.playerAction(hitBattle, 'attack', 'random');
  hitLogged = hitBattle.log.filter(e => e.actor === 'player' && e.hit && e.text.includes('本次伤害使用武器技能：军刀 1')).slice(-1)[0] || null;
}
assert.ok(hitLogged, 'actual hit log reports which weapon skill was used for damage');
const conciseReport = C.formatReport(hitBattle);
assert.ok(conciseReport.includes('战斗经过：（经历了一场战斗）') && !conciseReport.includes('本次伤害使用武器技能：'), 'story report is concise; detailed weapon-skill line stays in battle.log');
assert.ok(conciseReport.includes('我方 · ') && conciseReport.includes('敌方 · ') && conciseReport.includes('重要部位昏迷线：我方 '), 'concise report keeps both sides post-battle status and thresholds');
// A different weapon switches the active skill name/value immediately (same state, weapon slot changed).
let katana = clone(s); katana['装备状态']['武器']['主武器'] = '武士刀 · 开顿废品大师2'; katana['装备状态']['武器']['当前使用'] = '武士刀 · 开顿废品大师2'; setSkill(katana, '武士刀', 7);
const ku = C.unitFromState(katana);
assert.strictEqual(ku.weaponSkillName, '武士刀'); assert.strictEqual(ku.skills['武器技能'], 7);

// Source-file reference: categories, official move names and requirements as transcribed from 武器技能.txt.
assert.ok(WM.SOURCE.file.endsWith('武器技能.txt') && WM.SOURCE.lines === 359);
assert.deepStrictEqual(WM.moveNames('武士刀'), ['左砍', '向下二连斩', '重下劈']);
assert.deepStrictEqual(WM.moveNames('军刀'), ['左砍', '重下劈']);
assert.deepStrictEqual(WM.moveNames('砍刀'), ['重挥', '重下劈']);
assert.deepStrictEqual(WM.moveNames('重型武器'), ['重挥', '重下劈']);
assert.deepStrictEqual(WM.moveNames('钝器'), ['重挥', '重下劈']);
assert.deepStrictEqual(WM.moveNames('长柄刀'), ['左砍', '重挥', '重下劈']);
assert.deepStrictEqual(WM.labels('军刀'), { basic: '左砍', heavy: '重下劈' });
assert.deepStrictEqual(WM.labels('钝器'), { basic: '重挥', heavy: '重下劈' });
assert.deepStrictEqual(WM.forSkill('长柄刀').weapons, ['长柄刀', '长刀', '长柄武士刀', '杖', '重型长柄刀']);
for (const sk of Object.keys(WM.BY_SKILL)) for (const mv of WM.forSkill(sk).moves) {
  assert.strictEqual(mv.requiredSkill, '-100~999'); assert.strictEqual(mv.maxWeight, 999); assert.strictEqual(mv.probability, 1);
}
assert.deepStrictEqual(WM.forSkill('武士刀').moves.find(x => x.name === '向下二连斩').damage, [80, 60]);
for (const [slug, skill] of [['ringed-sabre','军刀'],['longsword','军刀'],['short-cleaver','砍刀'],['guardless-katana','武士刀'],['falling-sun','重型武器'],['fragment-axe','重型武器'],['plank','重型武器'],['jitte','钝器'],['heavy-polearm','长柄刀'],['staff','长柄刀'],['exile-plank','重型武器'],['bull-horn-axe','重型武器']]) assert.strictEqual(Skills.weaponSkillForSlug(slug), skill, slug);
assert.strictEqual(D.getWeapon('月刃刀 · 改装刀').id, 'moon-cleaver--refitted-blade');
assert.strictEqual(D.getWeapon('月亮砍刀 - 改装刀').id, 'moon-cleaver--refitted-blade', 'old localized name remains an alias');
assert.strictEqual(D.getWeapon('圣骑士十字 · 改装刀').id, 'paladins-cross--refitted-blade');
assert.strictEqual(D.getWeapon('圣骑士十字剑 - 改装刀').id, 'paladins-cross--refitted-blade', 'old localized name remains an alias');
assert.strictEqual(D.getWeapon('九环刀 · 改装刀').slug, 'ringed-sabre');
assert.strictEqual(D.getWeapon('环首直刃刀 · 改装刀').slug, 'short-cleaver');

// UI labels use official move names from the source file, with weapon skill in the sublabel/tooltip.
for (const fragment of ["var actionSkillName = b.player.weaponSkillName || '武术';", 'window.KenshiWeaponMoves.forSkill(actionSkillName)', 'martialMoves.map(function(m, mi)', "weaponMoveRef.moves.map(function(m, mi)", "onclick=\"ST.ui.combatAction(\\'move:' + escJsStr(m.name)", '官方倍率 ', '段独立命中', '每段命中 ', '每个招式都是独立按钮', '多段招式的每一段分别判定命中、护甲、伤害与XP', '射程加成/最多目标数在1v1原型中不结算', '官方武术招式「', '低扫踢不会命中头部', 'AI出招概率乘数', '只显示当前可用的已启用招式', '当前武术等级、负重占用或可用肢体没有符合', '当前武器伤害技能', '当前武术伤害技能', '命中率则按上面的近战攻击判定', 'battle-move-list']) {
  assert.ok(app.includes(fragment), 'UI wiring missing: ' + fragment);
}
assert.ok(app.includes('武器技能 ') && app.includes(' 计入伤害/XP'), 'attack buttons visibly include the active weapon skill name/value');
assert.ok(app.includes("var actionTip = '当前武器技能：' + actionSkillText") && app.includes('var martialMoves = (!weaponMoveRef') && !app.includes('legacyTip') && !app.includes('本地重击原型'), 'armed move buttons and Martial Arts buttons replace the legacy unarmed fallback');
assert.ok(css.includes('.battle-weapon-route'), 'weapon route explanation style exists');
// Fix old zero-HP UI assumptions: below-max disabled only; exact -100 remains aimable/targetable.
assert.ok(app.includes("var tone = C.isPartDisabled(unit, part) ? 'broken'"), 'battle limb card uses strict disabled rule');
assert.ok(app.includes("disabled = k !== 'random' && (!b.enemy.limbs[k] || C.isPartDisabled(b.enemy, k))"), 'aim buttons no longer mark usable negative limbs as destroyed');
assert.ok(!app.includes('limb.value <= 0 ? \'broken\''));
// Regression: localized inventory names use " · " (not only the older " - "). Secondary-hand
// classification must resolve the canonical base name, not treat "铁棒 · 生锈的兵刃" as one unknown base.
assert.ok(app.includes('L && L.weaponBaseName ? L.weaponBaseName(rec)') && app.includes("raw.split(' - ')[0].split(' · ')[0].trim()"), 'weapon base names accept both localized dot and legacy dash separators');
assert.ok(app.includes('function getWeaponCatalogMeta()') && app.includes("raw.indexOf('均为副手单手') !== -1"));
console.log('BATTLE WEAPON-SKILL UI / ACTION-LABEL TESTS PASSED!');
console.log(' - reported 九环刀·改装刀 case: weapon category=军刀, value=1 used in raw damage/log; accuracy uses 近战攻击5; other-weapon switch verified');
console.log(' - v0.34: all armed move buttons use official names/coefficients; katana 3 moves, polearm 3 moves; 向下二连斩 displays 2段独立命中; range/max-targets remain explicitly 1v1-only metadata');
console.log(' - official names 月刃刀/圣骑士十字 localized with old names kept as aliases; two listed unique heavy slugs mapped; negative-HP aim-button stale logic fixed');
