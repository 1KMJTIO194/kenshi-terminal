/* =================================================================================
   KenshiThievery — local thief/stealth interactions for location NPCs.

   Data basis (user-provided E:\kenshi数据\偷窃技能.txt + kenshi.zone/wiki checks):
   - 潜行/开锁/偷窃/暗杀 are the four Thievery-group skills; race XP multipliers are
     stored in KenshiSkills.RACE_XP.
   - Lockpicking chance is the documented formula:
       90 / 2^((lockLevel - skill) / 10) percent, max 90%, no attempt below 5%.
   - Assassination chance uses the documented 50% at equal effective defense:
       delta = assassin - targetDefense
       B = delta >= 0 ? 30 : 15
       chance = clamp((delta + B) / (2B), 0, 1)
     targetDefense = max(toughness, assassination). Per the supplied Toughness
     rules, only the target's higher of Toughness and Assassination is used.
   - Thievery sale success = 20 + 0.42 * thievery % (pure helper sellChance).
   - No numeric formula is public for per-item pickpocketing or stealth detection.
     Those two probabilities are therefore explicit local prototype rules below,
     using effective 潜行/偷窃 vs target 感知, backpack stealth mult, limb mods and
     the wiki-listed stealth-bonus armor. They are not claimed as extracted data.
   - All action XP uses the same schema-v3 fixed 100-point bar and quadratic decay
     as combat through KenshiProgression.applyEventXp; event coefficients follow
     the kenshi.zone table (lock success/fail 1.2/0.24, theft .6/2.4,
     assassination 1.5/4.5).
   ================================================================================= */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./kenshi-skills.js'), require('./kenshi-combat-data.js'), require('./kenshi-backpacks.js'), require('./kenshi-limbs.js'), require('./kenshi-progression.js'), require('./kenshi-nutrition.js'), require('./kenshi-injury.js'));
  else root.KenshiThievery = factory(root.KenshiSkills, root.KenshiCombatData, root.KenshiBackpacks, root.KenshiLimbs, root.KenshiProgression, root.KenshiNutrition, root.KenshiInjury);
})(typeof self !== 'undefined' ? self : this, function(Skills, Data, Backpacks, Limbs, Progression, Nutrition, Injury) {
  'use strict';
  if (!Skills || !Data || !Progression) throw new Error('KenshiThievery requires Skills, CombatData and Progression');
  var VERSION = 'thievery-prototype-0.1';
  var ARMOR_SLOTS = Data.ARMOR_SLOTS || ['头盔', '铠甲', '裤子', '衬衫', '鞋子'];
  // Positive armor stealth modifiers listed in the supplied reference / wiki:
  // ninja rags +30%, assassin rags / black rag shirt / dark leather shirt / dustcoat / ninja pants +10%.
  // The snapshot has no generic heavy-armor stealth column, so no invented penalty is applied.
  var ARMOR_STEALTH_BONUS = { 'ninja-rags': 0.30, 'assassins-rags': 0.10, 'black-rag-shirt': 0.10, 'dark-leather-shirt': 0.10, 'dustcoat': 0.10, 'ninja-pants': 0.10 };
  var TUNING = {
    stealthBase: 0.60, stealthPerPoint: 0.02,
    theftBase: 0.55, theftPerPoint: 0.025,
    alertedStealthPenalty: 0.20, alertedTheftPenalty: 0.20, unconsciousTheftBonus: 0.25,
    minChance: 0.05, maxChance: 0.95,
    theftSuccessCoeff: 0.6, theftFailCoeff: 2.4,
    stealthSuccessCoeff: 0.6, stealthFailCoeff: 1.5,
    assassinationSuccessCoeff: 1.5, assassinationFailCoeff: 4.5,
    lockpickSuccessCoeff: 1.2, lockpickFailCoeff: 0.24,
    failFavorLoss: 20
  };
  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function num(v, f) { var n = Number(v); return Number.isFinite(n) ? n : f; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function round4(v) { return Math.round(v * 10000) / 10000; }
  function continuousSkill(entry) { return num(entry && entry.value, 0) + num(entry && entry.xp, 0) / 100; }
  function skillEntry(state, name) { return Skills.findSkill(state || {}, name); }
  function baseSkill(state, name) { var e = skillEntry(state, name); return e ? continuousSkill(e) : 0; }

  /** Effective skill after fitted-limb percentage modifiers (same rule as combat). */
  function effectiveSkill(state, name) {
    var base = baseSkill(state, name), mod = Limbs ? (Limbs.modifierTotals(state)[name] || 0) : 0;
    var value = base * (1 + mod / 100);
    if (Nutrition) value *= Nutrition.penaltyFactor(name, Nutrition.hungerOf(state));
    if (Injury) value *= Injury.adjustmentFactor(name, state, Nutrition ? Nutrition.hungerOf(state) : 250);
    return clamp(round4(value), 0, 100);
  }
  function armorStealthBonus(a) { return a && ARMOR_STEALTH_BONUS[a.slug] ? ARMOR_STEALTH_BONUS[a.slug] : 0; }
  /** Effective 潜行 = continuous skill × (1 + limb% + positive armor bonuses) × backpack stealth mult. */
  function effectiveStealth(state) {
    var base = baseSkill(state, '潜行');
    var limbMod = Limbs ? (Limbs.modifierTotals(state)['潜行'] || 0) : 0;
    var armorBonus = 0, equipped = [];
    var armor = state && state['装备状态'] && state['装备状态']['护甲'];
    if (armor) ARMOR_SLOTS.forEach(function(slot) {
      var name = armor[slot]; if (!name || /^无/.test(name)) return;
      var rec = Data.getArmor(name); if (!rec) return;
      var bonus = armorStealthBonus(rec); if (bonus) { armorBonus += bonus; equipped.push(rec.slug); }
    });
    var pack = Backpacks ? Backpacks.equipped(state) : null;
    var packMult = pack ? num(pack.stealthMultiplier, 1) : 1;
    var hunger = Nutrition ? Nutrition.hungerOf(state) : 250;
    var hungerFactor = Nutrition ? Nutrition.penaltyFactor('潜行', hunger) : 1;
    var injuryFactor = Injury ? Injury.adjustmentFactor('潜行', state, hunger) : 1;
    return clamp(round4(base * (1 + limbMod / 100 + armorBonus) * packMult * hungerFactor * injuryFactor), 0, 100);
  }
  function stealthProfile(state) {
    var armor = state && state['装备状态'] && state['装备状态']['护甲'] || {};
    var bonuses = [];
    ARMOR_SLOTS.forEach(function(slot) {
      var rec = Data.getArmor(armor[slot]); var b = armorStealthBonus(rec);
      if (b) bonuses.push({ slot: slot, name: rec.slug, bonus: b });
    });
    var pack = Backpacks ? Backpacks.equipped(state) : null;
    var hunger = Nutrition ? Nutrition.hungerOf(state) : 250;
    return { base: baseSkill(state, '潜行'), effective: effectiveStealth(state), armorBonuses: bonuses,
      backpack: pack ? pack.name : null, backpackMultiplier: pack ? num(pack.stealthMultiplier, 1) : 1,
      limbModifier: Limbs ? (Limbs.modifierTotals(state)['潜行'] || 0) : 0,
      hunger: hunger, hungerFactor: Nutrition ? Nutrition.penaltyFactor('潜行', hunger) : 1, injuryFactor: Injury ? Injury.adjustmentFactor('潜行', state, hunger) : 1 };
  }
  function targetPerception(profile, hunger) {
    var raw = num(profile && profile.attributes && profile.attributes['感知'], 1);
    if (Nutrition && hunger !== undefined && hunger !== null && hunger !== '') raw *= Nutrition.penaltyFactor('感知', Number(hunger));
    return round4(raw);
  }
  function targetStatus(relation) { return relation && relation['潜行交互'] ? String(relation['潜行交互']['状态'] || '正常') : '正常'; }

  /** Local prototype: stealth check used as the approach half of pickpocketing. */
  function stealthChance(state, profile, relation) {
    var status = targetStatus(relation);
    if (status === '昏迷') return { chance: 1, effectiveStealth: effectiveStealth(state), targetPerception: targetPerception(profile), status: status };
    var eff = effectiveStealth(state), perception = targetPerception(profile, relation && relation['饱食']);
    var chance = TUNING.stealthBase + (eff - perception) * TUNING.stealthPerPoint;
    if (status === '警觉') chance -= TUNING.alertedStealthPenalty;
    return { chance: round4(clamp(chance, TUNING.minChance, TUNING.maxChance)), effectiveStealth: eff, targetPerception: perception, status: status };
  }
  /** Local prototype: primary thievery success before the stealth approach multiplier. */
  function theftChance(state, profile, relation) {
    var status = targetStatus(relation), eff = effectiveSkill(state, '偷窃'), perception = targetPerception(profile, relation && relation['饱食']);
    var chance = TUNING.theftBase + (eff - perception) * TUNING.theftPerPoint;
    if (status === '警觉') chance -= TUNING.alertedTheftPenalty;
    if (status === '昏迷') chance += TUNING.unconsciousTheftBonus;
    return { chance: round4(clamp(chance, TUNING.minChance, TUNING.maxChance)), effectiveThievery: eff, targetPerception: perception, status: status };
  }
  function pickpocketChance(state, profile, relation) {
    var s = stealthChance(state, profile, relation), t = theftChance(state, profile, relation);
    var total = s.status === '昏迷' ? t.chance : s.chance * t.chance;
    return { chance: round4(clamp(total, TUNING.minChance, TUNING.maxChance)), stealth: s, thievery: t };
  }
  function saleChance(state) { return clamp(20 + 0.42 * effectiveSkill(state, '偷窃'), 0, 100); }

  /** Documented lockpicking formula. Returns percent chance in 0..90 and the 5% attempt gate. */
  function lockpickChance(lockLevel, skill) {
    var lv = Math.max(0, num(lockLevel, 0)), sk = Math.max(0, num(skill, 0));
    var chance = 90 / Math.pow(2, (lv - sk) / 10);
    chance = Math.min(90, chance);
    return { percent: Math.round(chance * 1000) / 1000, chance: chance / 100, canAttempt: chance >= 5 };
  }
  function lockpickInfo(state, lockLevel) {
    var skill = effectiveSkill(state, '开锁');
    var info = lockpickChance(lockLevel, skill);
    info.skill = skill; info.lockLevel = Number(lockLevel) || 0;
    return info;
  }
  /** Local rule: roll a lock attempt and award the data-mined event XP (success 1.2 / failure .24). */
  function attemptLockpick(inputState, lockLevel, options) {
    options = options || {};
    var state = clone(inputState || {});
    var info = lockpickInfo(state, lockLevel);
    if (!info.canAttempt) return { ok: false, code: 'too-low', message: '开锁成功率低于 5%，角色不会尝试。', info: info, state: state };
    var roll = options.roll !== undefined ? Number(options.roll) : Math.random();
    var success = roll < info.chance;
    var result = Progression.applyEventXp(state, '开锁', success ? TUNING.lockpickSuccessCoeff : TUNING.lockpickFailCoeff);
    return { ok: true, success: success, roll: roll, chance: info.chance, skill: info.skill, lockLevel: info.lockLevel, state: result.state, awards: result.awards, levelUps: result.levelUps,
      message: success ? '开锁成功（成功率 ' + Math.round(info.chance * 10000) / 100 + '%）。' : '开锁失败（成功率 ' + Math.round(info.chance * 10000) / 100 + '%），开锁技能仍获得失败经验。' };
  }

  function targetDefense(profile, hunger) {
    var a = profile && profile.attributes || {}, s = profile && profile.skills || {};
    function adjusted(name, raw) { return (Nutrition && hunger !== undefined && hunger !== null && hunger !== '') ? raw * Nutrition.penaltyFactor(name, Number(hunger)) : raw; }
    return Math.max(adjusted('韧性', num(a['韧性'], 1)), adjusted('暗杀', num(s['暗杀'], 1)));
  }
  /** Assassination formula: target defense is the higher of target toughness and assassination. */
  function assassinationChance(state, profile, relation) {
    var skill = effectiveSkill(state, '暗杀'), defense = targetDefense(profile, relation && relation['饱食']), delta = skill - defense;
    var B = delta >= 0 ? 30 : 15;
    var chance = clamp((delta + B) / (2 * B), 0, 1);
    if (targetStatus(relation) === '警觉') chance *= 0.5;
    return { chance: round4(chance), skill: skill, targetDefense: round4(defense), delta: round4(delta) };
  }

  function parseInventoryItem(item) {
    if (typeof item === 'string') { var p = item.lastIndexOf(':'); if (p > 0) return { name: item.slice(0, p), qty: Number(item.slice(p + 1)) || 1 }; return { name: item, qty: 1 }; }
    if (item && typeof item === 'object') { var k = Object.keys(item)[0]; return { name: item.name || k || '物品', qty: Number(item.qty || item[k] || 1) || 1 }; }
    return null;
  }
  function addInventoryItem(list, name) {
    if (!Array.isArray(list)) return false;
    for (var i = 0; i < list.length; i++) { var p = parseInventoryItem(list[i]); if (p && p.name === name) { list[i] = name + ':' + (p.qty + 1); return true; } }
    if (list.length >= 20) return false;
    list.push(name + ':1'); return true;
  }
  function ensureInteraction(rel) {
    if (!rel['潜行交互'] || typeof rel['潜行交互'] !== 'object') rel['潜行交互'] = { '状态': '正常' };
    var h = rel['潜行交互']; if (!h['状态']) h['状态'] = '正常';
    return h;
  }
  function bump(rel, field, n) { var h = ensureInteraction(rel); h[field] = Math.max(0, Math.floor(num(h[field], 0) + (n === undefined ? 1 : n))); return h; }
  function favorLoss(rel, amount) { rel['好感度'] = Math.max(-100, Math.min(100, num(rel['好感度'], 0) - amount)); }
  /** All stealable worn/carried gear (armor pieces then weapon). */
  function availableStealItems(profile) {
    var items = [];
    if (!profile) return items;
    (profile.armors || []).forEach(function(name) { var rec = Data.getArmor(name); if (rec) items.push({ kind: 'armor', name: name, slot: rec.equipSlot || '' }); });
    if (profile.weapon && profile.weapon !== '赤手空拳' && profile.weapon !== '无武器' && !/^无/.test(profile.weapon)) items.push({ kind: 'weapon', name: profile.weapon, slot: '武器' });
    return items;
  }
  function removeFromProfile(profile, picked) {
    if (picked.kind === 'weapon') { profile.weapon = '赤手空拳'; return; }
    profile.armors = (profile.armors || []).filter(function(x) { return x !== picked.name; });
  }
  /**
   * Directly mutate a cloned state: attempt to steal one piece of a relationship's
   * profile equipment. `options.roll` injects a deterministic [0,1) roll; default Math.random.
   * On success the item is removed from the NPC profile and added to 物品栏; on detection
   * favor drops, the target becomes 警觉 and no item is transferred.
   */
  function stealFromNpc(inputState, index, options) {
    options = options || {};
    var state = clone(inputState || {});
    var rels = state['人际关系'];
    var rel = Array.isArray(rels) ? rels[index] : null;
    if (!rel || typeof rel !== 'object') return { ok: false, code: 'no-npc', message: '当前位置找不到这名人物。' };
    var profile = rel['战斗档案'];
    if (!profile || typeof profile !== 'object') return { ok: false, code: 'no-profile', message: '这名人物没有可用的战斗档案。' };
    var items = availableStealItems(profile);
    if (!items.length) return { ok: false, code: 'nothing', message: rel['姓名'] + ' 身上已经没有可偷的装备了。', state: state };
    var info = pickpocketChance(state, profile, rel);
    var idx = options.itemIndex !== undefined ? Number(options.itemIndex) : Math.floor((options.itemRoll !== undefined ? Number(options.itemRoll) : Math.random()) * items.length);
    idx = Math.max(0, Math.min(items.length - 1, idx));
    var picked = items[idx];
    var inv = Array.isArray(state['物品栏']) ? state['物品栏'].slice() : [];
    if (inv.length >= 20 && !inv.some(function(x) { var p = parseInventoryItem(x); return p && p.name === picked.name; })) return { ok: false, code: 'full', message: '行囊已满，无法放入偷到的物品。', state: state };
    var roll = options.roll !== undefined ? Number(options.roll) : Math.random();
    var success = roll < info.chance;
    var h = ensureInteraction(rel);
    h['最近行动'] = '偷窃'; h['最近结果'] = success ? '成功' : '失败';
    bump(rel, '偷窃尝试');
    var awardName = '偷窃', awardCoeff = success ? TUNING.theftSuccessCoeff : TUNING.theftFailCoeff;
    if (!success) {
      bump(rel, '偷窃失败'); h['状态'] = '警觉'; favorLoss(rel, TUNING.failFavorLoss);
    } else {
      bump(rel, '偷窃成功');
      removeFromProfile(profile, picked);
      rel['战斗档案'] = profile;
      addInventoryItem(inv, picked.name); state['物品栏'] = inv;
      var marks = state['赃物标记'] && typeof state['赃物标记'] === 'object' && !Array.isArray(state['赃物标记']) ? state['赃物标记'] : {};
      marks[picked.name] = Math.max(0, Math.floor(num(marks[picked.name], 0))) + 1;
      state['赃物标记'] = marks;
    }
    // Both outcomes train the same two skills: bare data-mined event coefficient applied under v3 decay.
    var st1 = Progression.applyEventXp(state, awardName, awardCoeff);
    var st2 = Progression.applyEventXp(st1.state, '潜行', success ? TUNING.stealthSuccessCoeff : TUNING.stealthFailCoeff);
    var combinedAwards = [];
    st1.awards.concat(st2.awards).forEach(function(a) { var f = combinedAwards.filter(function(x) { return x.skill === a.skill; })[0]; if (f) f.amount = Math.round((f.amount + a.amount) * 1e6) / 1e6; else combinedAwards.push({ skill: a.skill, amount: a.amount }); });
    return { ok: true, success: success, roll: roll, chance: info.chance, info: info, item: picked, target: rel['姓名'], state: st2.state, awards: combinedAwards, levelUps: st1.levelUps.concat(st2.levelUps),
      message: success ? '偷窃成功：从' + rel['姓名'] + '身上摸走了「' + picked.name + '」，已放入行囊。' : '偷窃失败：被' + rel['姓名'] + '发现，好感 -' + TUNING.failFavorLoss + '，对方进入警觉。' };
  }

  /** Local duration simulation (not a documented numeric table): base30 minutes + 4 per skill point above target toughness. */
  function unconsciousMinutes(state, profile) {
    var skill = effectiveSkill(state, '暗杀'), toughness = num(profile && profile.attributes && profile.attributes['韧性'], 1);
    return Math.max(15, Math.min(480, Math.round(30 + (skill - toughness) * 4)));
  }
  /**
   * Directly mutate a cloned state: stealth knockout. Success marks 潜行交互.状态=昏迷 and
   * stores 昏迷剩余分钟; failure lowers favor and marks 警觉. Both outcomes award 暗杀 XP.
   */
  function assassinateNpc(inputState, index, options) {
    options = options || {};
    var state = clone(inputState || {});
    var rel = state['人际关系'] && state['人际关系'][index];
    if (!rel || typeof rel !== 'object') return { ok: false, code: 'no-npc', message: '当前位置找不到这名人物。' };
    var profile = rel['战斗档案'];
    if (!profile || typeof profile !== 'object') return { ok: false, code: 'no-profile', message: '这名人物没有可用的战斗档案。' };
    var h = ensureInteraction(rel);
    if (h['状态'] === '昏迷') return { ok: false, code: 'unconscious', message: rel['姓名'] + ' 已经昏迷，无需再次暗杀。', state: state };
    var info = assassinationChance(state, profile, rel);
    var roll = options.roll !== undefined ? Number(options.roll) : Math.random();
    var success = roll < info.chance;
    h['最近行动'] = '暗杀'; h['最近结果'] = success ? '成功' : '失败';
    bump(rel, '暗杀尝试'); bump(rel, success ? '暗杀成功' : '暗杀失败');
    if (success) {
      h['状态'] = '昏迷'; h['昏迷剩余分钟'] = unconsciousMinutes(state, profile); delete h['警觉原因'];
    } else {
      h['状态'] = '警觉'; delete h['昏迷剩余分钟']; favorLoss(rel, TUNING.failFavorLoss);
    }
    var award = Progression.applyEventXp(state, '暗杀', success ? TUNING.assassinationSuccessCoeff : TUNING.assassinationFailCoeff, {});
    return { ok: true, success: success, roll: roll, chance: info.chance, info: info, target: rel['姓名'], state: award.state, awards: award.awards, levelUps: award.levelUps,
      message: success ? '暗杀成功：' + rel['姓名'] + ' 陷入昏迷，预计 ' + h['昏迷剩余分钟'] + ' 分钟后醒来。' : '暗杀失败：' + rel['姓名'] + ' 被惊动，好感 -' + TUNING.failFavorLoss + '，进入警觉。' };
  }

  return { VERSION: VERSION, TUNING: TUNING, ARMOR_SLOTS: ARMOR_SLOTS.slice(), ARMOR_STEALTH_BONUS: clone(ARMOR_STEALTH_BONUS),
    baseSkill: baseSkill, effectiveSkill: effectiveSkill, effectiveStealth: effectiveStealth, stealthProfile: stealthProfile,
    targetPerception: targetPerception, targetDefense: targetDefense, stealthChance: stealthChance, theftChance: theftChance, pickpocketChance: pickpocketChance, saleChance: saleChance,
    lockpickChance: lockpickChance, lockpickInfo: lockpickInfo, attemptLockpick: attemptLockpick, assassinationChance: assassinationChance, availableStealItems: availableStealItems,
    stealFromNpc: stealFromNpc, assassinateNpc: assassinateNpc };
});
