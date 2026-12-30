const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const root = path.join(__dirname, '..');
const S = require(path.join(root, 'js', 'kenshi-skills.js'));
const D = require(path.join(root, 'js', 'kenshi-combat-data.js'));
const N = require(path.join(root, 'js', 'kenshi-combat-npc.js'));
const T = require(path.join(root, 'js', 'kenshi-thievery.js'));
const P = require(path.join(root, 'js', 'kenshi-progression.js'));
const YAML = require(path.join(root, 'js', 'kenshi-yaml.js'));
const ctx = { window: {}, globalThis: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'js', 'kenshi-data.js'), 'utf8'), ctx);
const clone = x => JSON.parse(JSON.stringify(x));
function fresh() {
  const s = S.migrateState(YAML.parse(ctx.window.KENSHI_INITVAR_YAML));
  s['角色信息']['种族'] = '绿原之子';
  s['人际关系'] = [{ '姓名': '沙眼·木棘', '关系类型': '陌生人', '好感度': 0, '描述': '拾荒学徒，背着破布包。', '位置': s['角色信息']['位置'] }];
  return N.ensureRelationProfiles(s);
}
function setSkill(s, name, v, xp) { const e = S.findSkill(s, name); e.value = v; e.xp = xp || 0; return e; }

// 1. Armor metadata follows the official slot/class taxonomy.
assert.deepStrictEqual(Array.from(D.ARMOR_SLOTS), ['头盔', '铠甲', '裤子', '衬衫', '鞋子']);
assert.deepStrictEqual(Array.from(D.ARMOR_CLASSES), ['clothing', 'light', 'medium', 'heavy']);
const equipCounts = {};
for (const a of Object.values(D.ARMORS)) {
  if (a.kind === 'accessory') { assert.strictEqual(a.equipSlot, ''); continue; }
  assert.ok(D.ARMOR_SLOTS.includes(a.equipSlot), a.id + ' has official equip slot');
  assert.strictEqual(a.armorClass, a.kind);
  equipCounts[a.equipSlot] = (equipCounts[a.equipSlot] || 0) + 1;
}
assert.deepStrictEqual(equipCounts, { '头盔': 205, '铠甲': 189, '裤子': 95, '衬衫': 90, '鞋子': 32 });
assert.strictEqual(D.getArmor('皮革背心 · 赝品').equipSlot, '衬衫', 'Leather Vest is the Shirt slot even though its name says vest');
assert.strictEqual(D.getArmor('皮革衬衫 · 赝品').equipSlot, '衬衫');
assert.strictEqual(D.getArmor('破布衬衫 · 标准').equipSlot, '铠甲', 'Rag Shirt is Body Armour clothing');
assert.strictEqual(D.getArmor('忍者破布 · 赝品').equipSlot, '铠甲');
assert.strictEqual(D.getArmor('木质凉鞋').equipSlot, '鞋子');
assert.strictEqual(D.getArmor('装甲兜帽 · 赝品').equipSlot, '头盔');
const tradersLeathers = D.getArmor('商人的皮革 · 赝品');
assert.strictEqual(tradersLeathers.equipSlot, '铠甲');
assert.strictEqual(tradersLeathers.kind, 'light');
assert.strictEqual(tradersLeathers.value, 834);
assert.strictEqual(tradersLeathers.weight, 3.875);
assert.strictEqual(tradersLeathers.revision, '95087');
assert.strictEqual(tradersLeathers.coverage['右臂'], 0.5);
assert.strictEqual(D.getArmor('商人的皮革 · 标准').resist.cut, 0.17);
assert.strictEqual(D.getArmor('商人的皮革 · 杰作').value, 16256);
assert.strictEqual(D.armorSlotOf('忍者裤'), '裤子');
assert.strictEqual(D.armorSlotOf('木质背包'), '', 'backpacks are not armor');
for (const kind of ['clothing', 'light', 'medium', 'heavy']) assert.ok(Object.values(D.ARMORS).some(a => a.kind === kind));
// Raw init state and corrected opening overrides already use the five official keys only.
const initText = ctx.window.KENSHI_INITVAR_YAML;
assert.ok(initText.includes('护甲:\n    头盔: "无"\n    铠甲: "无"\n    裤子: "无"\n    衬衫: "无"\n    鞋子: "无"'));
const OPENING_SLOTS = ['头盔', '铠甲', '裤子', '衬衫', '鞋子'];
const requiredOpeningSlots = {
  trader: ['铠甲', '裤子', '鞋子'],
  cannibal_hunter: ['头盔', '铠甲', '裤子', '衬衫', '鞋子'],
  holy_sword: ['铠甲', '裤子', '衬衫'],
  son_of_captain: ['裤子', '衬衫', '鞋子'],
  empire_citizen: ['铠甲', '裤子', '鞋子'],
  holy_citizen: ['裤子', '衬衫', '鞋子'],
  slave: ['铠甲', '裤子'],
  wanderer: ['裤子'], guy_with_dog: ['裤子']
};
for (const id of Object.keys(requiredOpeningSlots)) {
  const o = ctx.window.KENSHI_OPENINGS.find(x => x.id === id);
  const keys = Object.keys(o.overrides).filter(k => k.startsWith('装备状态.护甲.')).map(k => k.split('.')[2]);
  for (const slot of requiredOpeningSlots[id]) assert.ok(keys.includes(slot), id + ' has ' + slot);
  for (const slot of keys) {
    assert.ok(OPENING_SLOTS.includes(slot), id + ' has no obsolete armor key ' + slot);
    const a = D.getArmor(o.overrides['装备状态.护甲.' + slot]);
    assert.ok(a, id + ' armor resolves: ' + o.overrides['装备状态.护甲.' + slot]);
    assert.strictEqual(a.equipSlot, slot, id + ' ' + slot + ' item belongs in that slot');
  }
}
assert.ok(ctx.window.KENSHI_OPENINGS.find(x => x.id === 'trader').overrides['装备状态.背包'] === '商人的木质背包');
assert.ok(ctx.window.KENSHI_OPENINGS.find(x => x.id === 'trader').overrides['装备状态.护甲.腰部'] === undefined);
assert.ok(ctx.window.KENSHI_MVU_RULES.includes('头盔、铠甲、裤子、衬衫、鞋子') && !ctx.window.KENSHI_MVU_RULES.includes('护甲槽位（头部、上半身'));
assert.ok(ctx.window.KENSHI_MVU_RULES.includes('本地潜行交互'));

// 2. NPC profiles now have all 29 non-attribute skills; legacy partial saved profiles are upgraded in place.
const s0 = fresh();
const rel0 = s0['人际关系'][0], prof0 = rel0['战斗档案'];
assert.strictEqual(prof0.profileVersion, 2);
assert.strictEqual(Object.keys(prof0.skills).length, 29);
assert.deepStrictEqual(Object.keys(prof0.skills).sort(), S.ALL_SKILLS.filter(n => ['力量', '敏捷', '韧性', '感知', '智力', '魅力'].indexOf(n) === -1).sort());
assert.ok(N.validate(prof0).ok);
assert.ok(!('闪避' in prof0.skills) && '躲闪' in prof0.skills && '急救' in prof0.skills === false && '战地医生' in prof0.skills);
for (const a of prof0.armors) assert.ok(D.getArmor(a).equipSlot);
const oldProfile = clone(prof0);
delete oldProfile.profileVersion;
oldProfile.skills = { '近战攻击': 4, '近战防御': 2, '闪避': 3, '武术': 1, '奔跑': 5, '急救': 1 };
assert.strictEqual(N.validate(oldProfile).ok, false, 'strict validator flags incomplete old skills');
const legacyState = { '角色信息': { '种族': '绿原之子' }, '人际关系': [{ '姓名': '旧档案测试者', '关系类型': '陌生人', '描述': '旧存档人物', '战斗档案': oldProfile }] };
const upgraded = N.ensureRelationProfiles(legacyState)['人际关系'][0]['战斗档案'];
assert.strictEqual(Object.keys(upgraded.skills).length, 29);
assert.strictEqual(upgraded.skills['近战攻击'], 4);
assert.strictEqual(upgraded.skills['躲闪'], 3, 'old 闪避 value migrates to schema skill 躲闪');
assert.strictEqual(upgraded.skills['战地医生'], 1, 'old 急救 value migrates to schema skill 战地医生');
assert.ok(N.validate(upgraded).ok && upgraded.profileVersion === 2);

// 3. Race multipliers for all four thief skills from 偷窃技能.txt.
assert.strictEqual(S.getRaceXpMultiplier('焦土之子', '潜行'), 1.2);
assert.strictEqual(S.getRaceXpMultiplier('沙克族', '潜行'), 0.8);
assert.strictEqual(S.getRaceXpMultiplier('蜂巢族王子', '开锁'), 1.2);
assert.strictEqual(S.getRaceXpMultiplier('蜂巢族工蜂', '偷窃'), 1.2);
assert.strictEqual(S.getRaceXpMultiplier('骨人', '暗杀'), 1);

// 4. Formula contracts.
assert.deepStrictEqual(T.lockpickChance(40, 10), { percent: 11.25, chance: 0.1125, canAttempt: true });
const gate = T.lockpickChance(100, 58.301);
assert.ok(gate.canAttempt && Math.abs(gate.percent - 5) < 0.01);
assert.strictEqual(T.lockpickChance(100, 58).canAttempt, false);
assert.strictEqual(T.lockpickChance(1, 100).percent, 90);
const chanceState = clone(s0); setSkill(chanceState, '偷窃', 10, 0); setSkill(chanceState, '开锁', 10, 0); setSkill(chanceState, '暗杀', 10, 0);
assert.ok(Math.abs(T.saleChance(chanceState) - 24.2) < 1e-9, 'sell stolen goods: 20 + 0.42×偷窃%');
assert.strictEqual(T.lockpickInfo(chanceState, 40).percent, 11.25);
assert.ok(Math.abs(T.lockpickInfo(chanceState, 50).percent - 5.625) < 1e-6, 'lock50 vs skill10 = 90/2^4 = 5.625%');
const defenseProfile = { attributes: { '韧性': 1 }, skills: { '暗杀': 1, '偷窃': 10, '潜行': 10, '近战防御': 10 } };
assert.strictEqual(T.targetDefense(defenseProfile), 1, 'target defense uses only toughness/assassination; stealth/thievery/melee defense are not inputs');
const stealthDecoy = { attributes: { '韧性': 4 }, skills: { '暗杀': 2, '偷窃': 2, '潜行': 100, '近战防御': 2 } };
assert.strictEqual(T.targetDefense(stealthDecoy), 4, 'high target stealth does not lower assassination chance');
const toughTarget = { attributes: { '韧性': 12 }, skills: { '暗杀': 3, '偷窃': 20, '近战防御': 20 } };
assert.strictEqual(T.targetDefense(toughTarget), 12, 'target toughness is used when it is the higher of the two skills');
const assassinTarget = { attributes: { '韧性': 3 }, skills: { '暗杀': 25, '偷窃': 1, '近战防御': 1 } };
assert.strictEqual(T.targetDefense(assassinTarget), 25, 'target assassination is used when it is the higher of the two skills');
const distractingSkills = { attributes: { '韧性': 4 }, skills: { '暗杀': 2, '偷窃': 100, '潜行': 100, '近战防御': 100 } };
assert.strictEqual(T.targetDefense(distractingSkills), 4, 'other target skills do not lower assassination chance');
const flatProfile = { attributes: { '韧性': 5 }, skills: { '暗杀': 4, '偷窃': 4, '潜行': 4, '近战防御': 4 } };
assert.strictEqual(T.targetDefense(flatProfile), 5);
let ac = T.assassinationChance(chanceState, flatProfile, null);
assert.ok(Math.abs(ac.chance - (10 - 5 + 30) / 60) < 1e-4, 'assassination delta+5 gives 58.33%');
let eq = clone(chanceState); setSkill(eq, '暗杀', 5, 0);
assert.strictEqual(T.assassinationChance(eq, flatProfile, null).chance, 0.5, 'equal effective assassination/defense gives 50%');
let low = clone(chanceState); setSkill(low, '暗杀', 0, 0);
assert.strictEqual(T.assassinationChance(low, flatProfile, null).chance, 0.3333, '5 below target defense gives (15−5)/30 = 33.33%');
const veryTough = { attributes: { '韧性': 20 }, skills: {} };
assert.strictEqual(T.assassinationChance(low, veryTough, null).chance, 0, 'more than 15 below target defense floors at 0%');
// Effective stealth uses continuous 潜行 × limb modifiers × positive armor stealth bonuses × backpack mult.
const stealthState = clone(s0); setSkill(stealthState, '潜行', 10, 0);
stealthState['装备状态']['护甲']['铠甲'] = '忍者破布 · 赝品';
stealthState['装备状态']['护甲']['裤子'] = '忍者裤';
stealthState['装备状态']['背包'] = '木质背包';
const sp = T.stealthProfile(stealthState);
assert.strictEqual(sp.base, 10);
assert.ok(Math.abs(sp.effective - 10 * (1 + 0.30 + 0.10) * 0.5) < 1e-9, 'Ninja Rags +30%, Ninja Pants +10%, wooden backpack 0.5× => effective 7');
assert.strictEqual(sp.armorBonuses.length, 2);
assert.strictEqual(sp.backpackMultiplier, 0.5);

// 5. Direct NPC pickpocket state mutation: success transfers gear + XP; failure detects + lowers favor.
const stealState = fresh();
const stealBefore = JSON.stringify(stealState);
const stealP = stealState['人际关系'][0]['战斗档案'];
const stealAllBefore = T.availableStealItems(stealP);
const stealChanceBefore = T.pickpocketChance(stealState, stealP, stealState['人际关系'][0]);
assert.ok(stealChanceBefore.chance > 0 && stealChanceBefore.stealth.chance > 0 && stealChanceBefore.thievery.chance > 0);
const stolen = T.stealFromNpc(stealState, 0, { roll: 0, itemIndex: 0 });
assert.ok(stolen.ok && stolen.success, stolen.message);
assert.strictEqual(JSON.stringify(stealState), stealBefore, 'stealFromNpc does not mutate its input');
assert.ok(stolen.state['物品栏'].some(x => x.startsWith(stolen.item.name + ':')), 'stolen item added to player inventory');
assert.strictEqual(T.availableStealItems(stolen.state['人际关系'][0]['战斗档案']).length, stealAllBefore.length - 1);
assert.ok(N.validate(stolen.state['人际关系'][0]['战斗档案']).ok);
assert.strictEqual(stolen.state['人际关系'][0]['潜行交互']['偷窃成功'], 1);
assert.strictEqual(stolen.state['人际关系'][0]['潜行交互']['状态'], '正常');
const stealAwards = Object.fromEntries(stolen.awards.map(a => [a.skill, a.amount]));
assert.ok(stealAwards['偷窃'] > 0 && stealAwards['潜行'] > 0, 'success trains thievery and stealth');
const failSteal = T.stealFromNpc(fresh(), 0, { roll: 1, itemIndex: 0 });
assert.ok(failSteal.ok && failSteal.success === false);
assert.strictEqual(failSteal.state['人际关系'][0]['好感度'], -20);
assert.strictEqual(failSteal.state['人际关系'][0]['潜行交互']['状态'], '警觉');
assert.strictEqual(failSteal.state['人际关系'][0]['潜行交互']['偷窃失败'], 1);
assert.deepStrictEqual(failSteal.state['人际关系'][0]['战斗档案'].armors, fresh()['人际关系'][0]['战斗档案'].armors, 'failure keeps the target’s gear');
assert.ok(failSteal.awards.find(a => a.skill === '偷窃').amount > stolen.awards.find(a => a.skill === '偷窃').amount, 'failed risky theft gives more XP than success');

// 6. Direct assassination mutation: success → 昏迷 duration/XP; failure → 警觉 + favor loss; second hit refuses.
const killState = fresh(); setSkill(killState, '暗杀', 10, 0);
const killInput = JSON.stringify(killState);
const kill = T.assassinateNpc(killState, 0, { roll: 0 });
assert.ok(kill.ok && kill.success, kill.message);
assert.strictEqual(JSON.stringify(killState), killInput);
assert.strictEqual(kill.state['人际关系'][0]['潜行交互']['状态'], '昏迷');
assert.ok(kill.state['人际关系'][0]['潜行交互']['昏迷剩余分钟'] >= 15);
assert.ok(kill.awards.find(a => a.skill === '暗杀').amount > 0);
const asleepChance = T.pickpocketChance(kill.state, kill.state['人际关系'][0]['战斗档案'], kill.state['人际关系'][0]);
assert.strictEqual(asleepChance.stealth.chance, 1, 'unconscious target cannot notice the approach');
assert.ok(asleepChance.chance > T.pickpocketChance(fresh(), fresh()['人际关系'][0]['战斗档案'], fresh()['人际关系'][0]).chance);
const again = T.assassinateNpc(kill.state, 0, { roll: 0 });
assert.strictEqual(again.ok, false); assert.strictEqual(again.code, 'unconscious');
const killFail = T.assassinateNpc(killState, 0, { roll: 1 });
assert.ok(killFail.ok && killFail.success === false);
assert.strictEqual(killFail.state['人际关系'][0]['潜行交互']['状态'], '警觉');
assert.strictEqual(killFail.state['人际关系'][0]['好感度'], -20);
assert.ok(killFail.awards.find(a => a.skill === '暗杀').amount > kill.awards.find(a => a.skill === '暗杀').amount);

// 7. Lockpicking roll mutates continuous 开锁 XP using schema v3 decay and event coefficients.
const lockState = clone(s0); setSkill(lockState, '开锁', 10, 0);
const lockWin = T.attemptLockpick(lockState, 40, { roll: 0 });
assert.ok(lockWin.ok && lockWin.success && lockWin.chance === 0.1125);
assert.ok(lockWin.awards[0].amount > 0);
assert.strictEqual(lockWin.state['属性与技能']['潜行技能']['开锁'].value, 10);
assert.ok(lockWin.state['属性与技能']['潜行技能']['开锁'].xp > 0);
const lockLose = T.attemptLockpick(lockState, 40, { roll: 0.99 });
assert.ok(lockLose.ok && lockLose.success === false);
assert.ok(lockLose.awards[0].amount > 0 && lockLose.awards[0].amount < lockWin.awards[0].amount);
const tooHard = T.attemptLockpick(lockState, 100, { roll: 0 });
assert.strictEqual(tooHard.ok, false); assert.strictEqual(tooHard.code, 'too-low');
// Generic event-XP entry point shares the exact same progress bar.
const ev = P.applyEventXp(lockState, '开锁', 1.2, {});
assert.strictEqual(ev.state['属性与技能']['潜行技能']['开锁'].xp, Math.round((ev.awards[0].amount) * 1e6) / 1e6);

console.log('THIEVERY / ARMOR SLOTS / NPC PROFILE TESTS PASSED!');
console.log(' - official five armor slots + four armor classes; corrected opening loadouts and prompt rules: OK');
console.log(' - NPC profiles: all 29 non-attribute skills, legacy profiles upgraded, thief race multipliers: OK');
console.log(' - exact lockpick/assassination/selling formulas; forced-roll direct steal/assassination/lockpick state+XP mutation: OK');
