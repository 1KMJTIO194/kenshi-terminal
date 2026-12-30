/* =================================================================================
   KenshiCombat — 1v1 turn-based prototype engine
   纯函数、可序列化、可复现随机。玩家操作在浏览器本地结算，不调用 AI。
   伤害公式是本项目的简化原型规则，不是原版 Kenshi 的精确公式。
   ================================================================================= */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./kenshi-combat-data.js'), require('./kenshi-skills.js'), require('./kenshi-limbs.js'), require('./kenshi-backpacks.js'), require('./kenshi-locale.js'), require('./kenshi-nutrition.js'), require('./kenshi-item-meta.js'), require('./kenshi-injury.js'), require('./kenshi-weapon-moves.js'));
  else root.KenshiCombat = factory(root.KenshiCombatData, root.KenshiSkills, root.KenshiLimbs, root.KenshiBackpacks, root.KenshiLocale, root.KenshiNutrition, root.KenshiItemMeta, root.KenshiInjury, root.KenshiWeaponMoves);
})(typeof self !== 'undefined' ? self : this, function(Data, Skills, Limbs, Backpacks, Locale, Nutrition, ItemMeta, Injury, WeaponMoves) {
  'use strict';
  if (!Data) throw new Error('KenshiCombat requires KenshiCombatData');

  var PART_ORDER = Data.LIMB_ORDER.slice();
  var VITAL_PARTS = ['头部', '躯干', '腹部'];
  var ATTRIBUTE_NAMES = ['力量', '敏捷', '韧性', '感知', '智力', '魅力'];
  var SKILL_NAMES = ['近战攻击', '近战防御', '闪避', '武术', '奔跑'];
  var AIM_PENALTY = { random: 0, '躯干': 0.06, '腹部': 0.12, '头部': 0.22, '左臂': 0.18, '右臂': 0.18, '左腿': 0.14, '右腿': 0.14 };

  // Prototype balance controls. Values are intentionally explicit so simulation tests can tune them.
  var TUNING = {
    defenseBaseBlock: 0.70, defenseAdvantagePerLevel: 0.012, defenseDisadvantagePerLevel: 0.015, maxBlockChance: 0.95, minBlockChance: 0.05,
    hitWeaponBonus: 0.009, hitDefenderWeaponBonus: 0.004, powerHitPenalty: 0.18,
    damageBase: 24, damageScale: 34, damageSkill: 0.40, damageStrength: 0.30, powerMultiplier: 1.6, damageVariance: 0.2,
    rawMainBase: 20, rawMainScale: 0.4, rawSecondaryCutBase: 8, rawSecondaryCutScale: 0.46, rawSecondaryBluntScale: 0.5,
    toughnessResistSlope: 0.013, globalDamageMultiplier: 0.65,
    staggerThresholdFactor: 0.52, staggerImmunityRounds: 2,
    staggerWeightFactor: 0.5, maxStaggerWeightBonus: 50,
    // Local turn-based adaptation: normalized tempo difference -> hit chance.
    // These are balance controls, not original Kenshi hit formulas.
    speedHitPerTempo: 0.10, maxSpeedHitModifier: 0.08, speedBaseReference: 0.95,
    defeatHealthPercent: 35
  };

  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function num(v, fallback) { var n = Number(v); return Number.isFinite(n) ? n : fallback; }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function round1(v) { return Math.round(v * 10) / 10; }
  function round2(v) { return Math.round(v * 100) / 100; }
  function round4(v) { return Math.round(v * 10000) / 10000; }
  function speedTempoText(value) { return (Math.round(num(value, 0) * 1000) / 1000).toFixed(3); }
  function speedPpText(value) {
    var pp = Math.round(num(value, 0) * 1000) / 10;
    if (Math.abs(pp) < 0.05) pp = 0;
    return (pp >= 0 ? '+' : '') + pp + ' 个百分点';
  }
  function partPct(limb) { var m = num(limb.max, 100); return m > 0 ? clamp(num(limb.value, 0) / m, 0, 1) : 0; }
  function vitalCollapseThreshold(toughness) { return -(10 + 0.75 * clamp(num(toughness, 50), 0, 100)); }
  /**
   * HP may overflow below -max. Crossing strictly below -max kills a vital part or disables a limb;
   * the negative value is retained (e.g. -103 stays -103, never clamped back to -max).
   * Vital parts drop unconscious at the toughness-based collapse threshold from the
   * supplied guide: toughness 0 => -10, 50 => -47.5, 100 => -85.
   * Natural missing limbs from character creation keep their explicit 残废 status at value 0.
   */
  function getLimbStatus(value, max, part, toughness) {
    var m = Math.max(1, num(max, 100));
    if (VITAL_PARTS.indexOf(part) !== -1) {
      if (value < -m) return '死亡';
      if (value <= vitalCollapseThreshold(toughness)) return '昏迷';
      if (value < 0) return '重伤';
    } else if (part) {
      if (value < -m) return '残废';
      if (value <= 0) return '重伤';
    } else {
      if (value < -m) return '残废';
      if (value <= 0) return '重伤';
    }
    var ratio = max > 0 ? value / max : 0;
    if (ratio >= 0.75) return '正常';
    if (ratio >= 0.25) return '受伤';
    return '重伤';
  }
  function getLimb(unit, part) { return unit.limbs[part]; }
  function isPartDisabled(unit, part) {
    var l = unit && unit.limbs && unit.limbs[part]; if (!l) return true;
    var m = Math.max(1, num(l.max, 100));
    if (num(l.value, 0) < -m) return true;
    return num(l.value, 0) <= 0 && (l.status === '残废' || l.status === '残疾');
  }
  function isDead(unit) {
    return !!(unit && unit.limbs && VITAL_PARTS.some(function(p) { var l = unit.limbs[p]; return !l || num(l.value, 0) < -Math.max(1, num(l.max, 100)); }));
  }
  function isDefeated(unit) {
    if (!unit || !unit.limbs) return true;
    if (isDead(unit)) return true;
    var toughness = unit.attributes && unit.attributes['韧性'];
    if (VITAL_PARTS.some(function(p) { return !unit.limbs[p] || unit.limbs[p].value <= vitalCollapseThreshold(toughness); })) return true;
    return ['左臂', '右臂', '左腿', '右腿'].every(function(p) { return isPartDisabled(unit, p); });
  }
  function freshWounds() { return { cut: 0, blunt: 0, untyped: 0, treated: 0, stun: 0, splint: 0 }; }
  function normalizeWounds(raw, lostFallback) {
    var w = freshWounds(); if (raw && typeof raw === 'object') {
      ['cut', 'blunt', 'untyped', 'treated', 'stun', 'splint'].forEach(function(k) { w[k] = Math.max(0, Math.round(num(raw[k], 0) * 100) / 100); });
      ['bleed', 'bleedFactor'].forEach(function(k) {
        if (raw[k] !== undefined && Number.isFinite(Number(raw[k]))) w[k] = Math.max(0, Math.round(Number(raw[k]) * 10000) / 10000);
      });
      w.treated = Math.min(w.treated, w.cut);
    }
    // Reconcile HP lost outside the typed ledger (legacy save or narrative edit) as untyped.
    var missing = Math.max(0, Math.round((num(lostFallback, 0) - (w.cut + w.blunt + w.untyped)) * 100) / 100);
    if (missing > 0) w.untyped = Math.round((w.untyped + missing) * 100) / 100;
    return w;
  }
  // v0.37 stage 1: preserve wound composition alongside existing effective HP. Streaming
  // bleed/deterioration/healing and bandage actions are not enabled yet; treated/stun/splint
  // are durable fields ready for that stage. Old saves without wounds keep unknown lost HP
  // as "untyped" instead of inventing cut/blunt.
  function ensureWoundState(state) {
    var next = clone(state || {}); if (!next['身体部位状态'] || typeof next['身体部位状态'] !== 'object') return next;
    PART_ORDER.forEach(function(part) { var l = next['身体部位状态'][part]; if (!l || typeof l !== 'object') return; var max = Math.max(1, num(l.max, 100)), value = num(l.value, max); l.wounds = normalizeWounds(l.wounds, Math.max(0, max - value)); });
    return next;
  }
  function recordWound(limb, result) {
    if (!limb || !result) return; if (!limb.wounds) limb.wounds = freshWounds();
    var total = Math.max(0, num(result.damage, 0)); if (!total) return;
    var cut = Math.max(0, num(result.armorCut, 0)), blunt = Math.max(0, num(result.armorBlunt, 0));
    if (cut + blunt <= 0) { limb.wounds.untyped = Math.round((limb.wounds.untyped + total) * 100) / 100; return; }
    var cutPart = total * cut / (cut + blunt);
    limb.wounds.cut = Math.round((limb.wounds.cut + cutPart) * 100) / 100;
    limb.wounds.blunt = Math.round((limb.wounds.blunt + total - cutPart) * 100) / 100;
    if (cutPart > 0) {
      // Bleeding is cut * 0.001 per second multiplied by the weapon's published bleed factor.
      // Persist both the current rate and the factor so a save/load round-trip keeps the weapon effect.
      var bleedFactor = result.bleedMultiplier === undefined ? 1 : clamp(num(result.bleedMultiplier, 1), 0, 10);
      limb.wounds.bleedFactor = round4(bleedFactor);
      limb.wounds.bleed = round4(Math.max(0, limb.wounds.cut - limb.wounds.treated) * 0.001 * bleedFactor);
    }
  }
  function freshLimb(value, max, part, toughness) { return { value: value, max: max, status: getLimbStatus(value, max, part, toughness), wounds: freshWounds() }; }

  /** Product of the combat-speed multipliers of every worn armour piece. Hats are forced to 1 by the source rule. */
  function armorCombatSpeedProduct(armorNames) {
    var product = 1;
    (armorNames || []).forEach(function(name) {
      var armor = Data.getArmor(name); if (!armor) return;
      if (armor.equipSlot === '头盔' || armor.slot === '头部') return;
      product *= Math.max(0, num(armor.combatSpeed, 1));
    });
    return round4(product);
  }

  /**
   * Local automatic encumbrance from carried weight:
   *   capacity = 1.2 * effective Strength + 15
   *   loadFactor = clamp((capacity - 0.05*weight) / (0.95*weight), 0, 1), or 1 at zero weight.
   * Original "encumbrance %" for move gates is 100 * (1 - loadFactor): zero while within
   * capacity, 50% at about 190% of capacity, and capped at 100% under extreme overload.
   * The formula comes from 1.0.68 reverse-engineering / in-game checks. Synthetic units without
   * carriedWeight keep their explicit loadFactor/loadPercent for backwards-compatible tests.
   */
  function encumbranceForUnit(unit) {
    if (!unit || unit.carriedWeight === null || unit.carriedWeight === undefined || !Number.isFinite(Number(unit.carriedWeight))) {
      var fallbackFactor = clamp(num(unit && unit.loadFactor, 1), 0, 1);
      return { computed: false, weight: null, capacity: null, loadPercent: num(unit && unit.loadPercent, (1 - fallbackFactor) * 100), encumbrancePercent: num(unit && unit.loadPercent, (1 - fallbackFactor) * 100), loadFactor: fallbackFactor };
    }
    var weight = Math.max(0, Number(unit.carriedWeight));
    var strength = Math.max(0.1, num(unit.attributes && unit.attributes['力量'], 0.1));
    var capacity = 1.2 * strength + 15;
    var loadPercent = capacity > 0 ? weight / capacity * 100 : 0;
    var loadFactor = weight <= 0 ? 1 : clamp((capacity - 0.05 * weight) / (0.95 * weight), 0, 1);
    var encumbrancePercent = (1 - loadFactor) * 100;
    return { computed: true, weight: round4(weight), capacity: round4(capacity), weightRatioPercent: round4(loadPercent), loadPercent: round4(encumbrancePercent), encumbrancePercent: round4(encumbrancePercent), loadFactor: round4(loadFactor) };
  }
  function syncComputedEncumbrance(unit) {
    if (!unit) return unit;
    var load = encumbranceForUnit(unit);
    if (!load.computed) return unit;
    unit.carriedWeight = load.weight; unit.carryCapacity = load.capacity;
    unit.loadPercent = load.encumbrancePercent; unit.encumbrancePercent = load.encumbrancePercent;
    unit.weightRatioPercent = load.weightRatioPercent; unit.loadFactor = load.loadFactor; unit.loadSource = 'computed';
    return unit;
  }

  function unitFromState(state) {
    if (!state || !state['角色信息'] || !state['身体部位状态']) throw new Error('当前没有可进入战斗的角色');
    var info = state['角色信息'];
    var race = Data.getRace(info['种族']) ? info['种族'] : '绿原之子';
    var raceDef = Data.getRace(race);
    var attrs = {}, skills = {};
    ATTRIBUTE_NAMES.forEach(function(n) {
      var g = state['属性与技能'] && state['属性与技能']['基础属性'] && state['属性与技能']['基础属性'][n];
      attrs[n] = num(g && g.value, 1);
    });
    var statSkills = state['属性与技能'] || {};
    SKILL_NAMES.forEach(function(n) {
      var source;
      if (n === '奔跑') source = (statSkills['运动技能'] && statSkills['运动技能'][n]) || (statSkills['生存与劳动技能'] && statSkills['生存与劳动技能'][n]);
      else if (n === '闪避') source = statSkills['战斗技能'] && (statSkills['战斗技能']['躲闪'] || statSkills['战斗技能']['闪避']);
      else source = statSkills['战斗技能'] && statSkills['战斗技能'][n];
      skills[n] = num(source && source.value, 1);
    });
    var limbs = {};
    PART_ORDER.forEach(function(part, i) {
      var src = state['身体部位状态'][part];
      var fallback = raceDef.limbHp[i];
      var max = Math.max(1, num(src && src.max, fallback));
      var value = Math.min(num(src && src.value, max), max);
      limbs[part] = freshLimb(value, max, part, attrs['韧性']);
      limbs[part].wounds = normalizeWounds(src && src.wounds, Math.max(0, max - value));
      // Character-creation missing limbs are stored as value 0 + status 残废; preserve that marker.
      if (value <= 0 && src && (src.status === '残废' || src.status === '残疾')) limbs[part].status = src.status;
    });
    var eq = state['装备状态'] || {};
    var wpn = eq['武器'] || {};
    var weaponName = wpn['当前使用'];
    if (!weaponName || /^无/.test(weaponName)) weaponName = wpn['主武器'];
    if (!weaponName || /^无/.test(weaponName)) weaponName = '赤手空拳';
    var playerWeapon = Data.getWeapon(weaponName);
    if (playerWeapon.missing && ItemMeta) {
      var generatedWeapon = ItemMeta.weaponRecord(state, weaponName);
      if (generatedWeapon) playerWeapon = generatedWeapon;
    }
    var playerWeaponSkill = playerWeapon && playerWeapon.weaponSkill;
    if (!playerWeaponSkill && Skills) playerWeaponSkill = Skills.weaponSkillForSlug(playerWeapon.slug);
    var playerWeaponEntry = playerWeaponSkill && statSkills['武器技能'] && statSkills['武器技能'][playerWeaponSkill];
    skills['武器技能'] = num(playerWeaponEntry && playerWeaponEntry.value, skills['近战攻击']);
    if (Limbs) {
      var limbMods = Limbs.modifierTotals(state);
      ['力量', '敏捷'].forEach(function(n) { if (limbMods[n]) attrs[n] = clamp(Math.round(attrs[n] * (1 + limbMods[n] / 100) * 100) / 100, 1, 100); });
      SKILL_NAMES.forEach(function(n) { if (limbMods[n]) skills[n] = clamp(Math.round(skills[n] * (1 + limbMods[n] / 100) * 100) / 100, 0, 100); });
    }
    var pack = Backpacks && Backpacks.equipped(state);
    if (pack) {
      // Table column "近战攻击/防御" is one flat penalty applied to both weapons skills.
      skills['近战攻击'] = clamp(skills['近战攻击'] + num(pack.meleePenalty, 0), 0, 100);
      skills['近战防御'] = clamp(skills['近战防御'] + num(pack.meleePenalty, 0), 0, 100);
      skills['闪避'] = clamp(Math.round(skills['闪避'] * num(pack.dodgeMultiplier, 1) * 100) / 100, 0, 100);
    }
    if (Nutrition) {
      // Published hunger multipliers apply on top of fitted-limb and backpack effects.
      var hungerFactors = Nutrition.factorMap(Nutrition.hungerOf(state));
      Object.keys(hungerFactors).forEach(function(n) {
        if (attrs[n] !== undefined) attrs[n] = Math.round(attrs[n] * hungerFactors[n] * 10000) / 10000;
        if (skills[n] !== undefined) skills[n] = Math.round(skills[n] * hungerFactors[n] * 10000) / 10000;
      });
    }
    var armors = [];
    var armorObj = eq['护甲'] || {};
    (Data.ARMOR_SLOTS || ['头盔', '铠甲', '裤子', '衬衫', '鞋子']).forEach(function(slot) {
      var n = armorObj[slot];
      if (n && !/^无/.test(n) && Data.hasArmor(n)) armors.push(n);
    });
    var loadInfo = ItemMeta && ItemMeta.carriedWeight ? ItemMeta.carriedWeight(state) : null;
    var armorSpeed = armorCombatSpeedProduct(armors);
    var playerUnit = {
      id: 'player', team: 'player', name: String(info['姓名'] || '流浪者'), race: race,
      weaponName: String(weaponName), weaponRecord: playerWeapon, weaponSkillName: playerWeaponSkill || '武术', armorNames: armors,
      attributes: attrs, skills: skills, limbs: limbs, defeated: false,
      combatSpeedMultiplier: pack ? num(pack.combatSpeed, 1) : 1, backpackName: pack ? pack.name : null,
      armorCombatSpeedMultiplier: armorSpeed, carriedWeight: loadInfo ? loadInfo.totalWeight : null, loadWeightBreakdown: loadInfo,
      prostheticLimbs: state['装备状态'] && state['装备状态']['机械假肢'] && typeof state['装备状态']['机械假肢'] === 'object' ? clone(state['装备状态']['机械假肢']) : {}
    };
    prepareInjuryStats(playerUnit, Nutrition ? Nutrition.hungerOf(state) : 250);
    syncComputedEncumbrance(playerUnit);
    resetStagger(playerUnit);
    return playerUnit;
  }

  function unitFromEnemy(def) {
    if (!def) throw new Error('找不到对手预设');
    var customLimbHp = def.animal === true && Array.isArray(def.limbHp) && def.limbHp.length === PART_ORDER.length && def.limbHp.every(function(x) { return Number.isFinite(Number(x)) && Number(x) > 0; });
    var raceDef = Data.getRace(def.race);
    if (!raceDef && !customLimbHp) throw new Error('对手种族没有战斗数据：' + def.race);
    var limbHp = customLimbHp ? def.limbHp.map(Number) : raceDef.limbHp;
    var attrs = {}, skills = {}, limbs = {};
    ATTRIBUTE_NAMES.forEach(function(n) { attrs[n] = num(def.attributes && def.attributes[n], 1); });
    SKILL_NAMES.forEach(function(n) {
      var src = def.skills || {};
      skills[n] = num(n === '闪避' ? (src['躲闪'] !== undefined ? src['躲闪'] : src['闪避']) : src[n], 1);
    });
    var enemyWeaponRecord = Data.getWeapon(def.weapon);
    var enemyWeaponSkill = enemyWeaponRecord && enemyWeaponRecord.slug && Skills ? Skills.weaponSkillForSlug(enemyWeaponRecord.slug) : '';
    skills['武器技能'] = num(def.skills && enemyWeaponSkill && def.skills[enemyWeaponSkill], num(def.skills && def.skills['武器技能'], skills['近战攻击']));
    var enemyHunger = def.hunger !== undefined ? def.hunger : 250;
    if (Nutrition) {
      var enemyHungerFactors = Nutrition.factorMap(enemyHunger);
      Object.keys(enemyHungerFactors).forEach(function(n) {
        if (attrs[n] !== undefined) attrs[n] = Math.round(attrs[n] * enemyHungerFactors[n] * 10000) / 10000;
        if (skills[n] !== undefined) skills[n] = Math.round(skills[n] * enemyHungerFactors[n] * 10000) / 10000;
      });
    }
    PART_ORDER.forEach(function(part, i) { limbs[part] = freshLimb(limbHp[i], limbHp[i], part, attrs['韧性']); });
    if (def.health !== undefined && def.health !== null && def.health !== '') {
      var healthRatio = clamp(num(def.health, 100) / 100, 0, 1);
      if (healthRatio < 1) PART_ORDER.forEach(function(part) {
        limbs[part].value = Math.round(limbs[part].max * healthRatio * 10) / 10;
        limbs[part].status = getLimbStatus(limbs[part].value, limbs[part].max, part, attrs['韧性']);
      });
    }
    // Persisted per-limb state wins over the legacy averaged health fallback above.
    if (def.limbStates && typeof def.limbStates === 'object') PART_ORDER.forEach(function(part) {
      var saved = def.limbStates[part]; if (!saved) return;
      var max = Math.max(1, num(saved.max, limbs[part].max)), value = num(saved.value, limbs[part].value);
      limbs[part].max = max; limbs[part].value = value; limbs[part].status = getLimbStatus(value, max, part, attrs['韧性']);
      if (saved.wounds) limbs[part].wounds = normalizeWounds(saved.wounds, Math.max(0, max - value));
    });
    var enemyLoadInfo = def.animal === true || !ItemMeta || !ItemMeta.loadoutWeight ? null : ItemMeta.loadoutWeight(def);
    var enemyArmorSpeed = def.animal === true ? 1 : armorCombatSpeedProduct(def.armors || []);
    var enemyUnit = {
      id: 'enemy', team: 'enemy', name: String(def.name || def.title || '对手'), race: def.race,
      title: def.title || def.name || '对手', threat: def.threat || 1, difficultyLabel: def.difficultyLabel || '',
      description: def.description || '', weaponName: String(def.weapon || '赤手空拳'), weaponSkillName: def.animal === true ? '近战攻击' : (enemyWeaponSkill || '武术'), armorNames: (def.armors || []).slice(),
      attributes: attrs, skills: skills, limbs: limbs, defeated: false, ai: clone(def.ai || {}), weaponRecord: enemyWeaponRecord,
      animal: def.animal === true, animalWeapon: def.animalWeapon || '', animalWeaponMaker: def.animalWeaponMaker || '', partLabels: def.partLabels && typeof def.partLabels === 'object' ? clone(def.partLabels) : null, loadPercent: num(def.loadPercent, 0),
      armorCombatSpeedMultiplier: enemyArmorSpeed, carriedWeight: enemyLoadInfo ? enemyLoadInfo.totalWeight : null, loadWeightBreakdown: enemyLoadInfo,
      prostheticLimbs: def.prostheticLimbs && typeof def.prostheticLimbs === 'object' ? clone(def.prostheticLimbs) : {}
    };
    prepareInjuryStats(enemyUnit, enemyHunger);
    syncComputedEncumbrance(enemyUnit);
    resetStagger(enemyUnit);
    return enemyUnit;
  }

  function unitFromAllyDef(def) {
    var u = unitFromEnemy(def);
    u.id = 'ally';
    u.team = 'player';
    u.relationIndex = (def && def.relationIndex !== undefined) ? def.relationIndex : null;
    return u;
  }

  function nextRandom(battle) {
    battle.rngState = (battle.rngState + 0x6D2B79F5) | 0;
    var t = battle.rngState;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function addLog(battle, actor, kind, text, meta) {
    var entry = { round: battle.round, actor: actor, kind: kind, text: text };
    if (meta) Object.keys(meta).forEach(function(k) { entry[k] = meta[k]; });
    battle.log.push(entry);
    return entry;
  }

  function createBattleWithEnemyDef(playerState, enemyDef, opts) {
    opts = opts || {};
    if (!enemyDef) throw new Error('缺少对手数据');
    var player = unitFromState(playerState);
    if (isDefeated(player)) throw new Error('你当前已经倒下了，无法进入试炼场');
    if (playerState['生命状态'] && (playerState['生命状态']['营养状态'] === '饿死' || playerState['生命状态']['饿死'] === true)) throw new Error('你已因饥饿死亡，无法进入试炼场');
    if (playerState['生命状态'] && (playerState['生命状态']['失血状态'] === '失血死亡' || playerState['生命状态']['失血状态'] === '失血昏迷')) throw new Error(playerState['生命状态']['失血状态'] + '，无法进入试炼场');
    var enemy = unitFromEnemy(enemyDef);
    var ally = opts.allyDef ? unitFromAllyDef(opts.allyDef) : null;
    var seed = num(opts.seed, (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0) >>> 0;
    var battle = {
      version: 1, id: 'active_battle', battleId: 'battle_' + seed.toString(36), sessionId: opts.sessionId || null,
      seed: seed, rngState: seed | 0, round: 1, roundsPlayed: 0, status: 'active', turn: 'player',
      enemyId: enemyDef.id || 'custom_enemy', enemyDef: clone(enemyDef), player: player, enemy: enemy, ally: ally, log: [], applied: false
    };
    if (ally) battle.allyDef = clone(opts.allyDef);
    addLog(battle, 'system', 'start', '试炼开始：' + player.name + ' 对阵 ' + enemy.title + '（' + enemy.race + '）。');
    if (ally) addLog(battle, 'system', 'start', '助战同伴：' + ally.name + '（' + ally.title + '）加入试炼。');
    return battle;
  }

  function createBattle(playerState, enemyId, opts) {
    var enemyDef = Data.getEnemy(enemyId);
    if (!enemyDef) throw new Error('未知的对手：' + enemyId);
    return createBattleWithEnemyDef(playerState, enemyDef, opts);
  }

  function isUnarmedUnit(unit) {
    var weapon = weaponRecordOf(unit);
    return !weapon || weapon.id === 'unarmed' || !weapon.slug || weapon.missing;
  }
  function weaponRecordOf(unit) {
    if (unit && unit.weaponRecord) return unit.weaponRecord;
    return Data.getWeapon(unit && unit.weaponName);
  }
  /** Published melee weapon bleed strings look like "1.20x"; unarmed/blank data keeps the old 1x rate. */
  function weaponBleedMultiplier(weapon) {
    if (!weapon || weapon.id === 'unarmed' || weapon.missing) return 1;
    var match = String(weapon.bleed === undefined || weapon.bleed === null ? '' : weapon.bleed).match(/(\d+(?:\.\d+)?)\s*x?/i);
    return match ? clamp(Number(match[1]), 0, 10) : 1;
  }
  /** Published threshold: Toughness * 0.52. The weapon-weight term below is a local addition. */
  function staggerThreshold(toughness) { return round4(Math.max(0, num(toughness, 1)) * TUNING.staggerThresholdFactor); }
  /** Local weapon-weight system: kg * 0.5 is added to the one-hit stagger check, capped at +50. */
  function weaponStaggerBonus(weapon) {
    if (!weapon || weapon.id === 'unarmed' || weapon.missing) return 0;
    return round4(clamp(Math.max(0, num(weapon.weight, 0)) * TUNING.staggerWeightFactor, 0, TUNING.maxStaggerWeightBonus));
  }
  function staggerAttackPower(attacker, result) {
    return round4(num(result && result.damage, 0) + weaponStaggerBonus(weaponRecordOf(attacker)));
  }
  function resetStagger(unit) {
    if (!unit) return null;
    if (!Number.isFinite(Number(unit.lastTurnRound))) unit.lastTurnRound = -1;
    unit.stagger = { threshold: staggerThreshold(unit.attributes && unit.attributes['韧性']), skipRound: -1, lastSkipRound: -1, immuneUntilRound: 0, triggers: 0 };
    return unit.stagger;
  }
  function ensureStagger(unit) {
    if (!unit) return null;
    if (!unit.stagger || typeof unit.stagger !== 'object') return resetStagger(unit);
    var st = unit.stagger;
    st.threshold = staggerThreshold(unit.attributes && unit.attributes['韧性']);
    st.skipRound = Math.floor(num(st.skipRound, -1));
    st.lastSkipRound = Math.floor(num(st.lastSkipRound, -1));
    st.immuneUntilRound = Math.max(0, Math.floor(num(st.immuneUntilRound, 0)));
    st.triggers = Math.max(0, Math.floor(num(st.triggers, 0)));
    if (!Number.isFinite(Number(unit.lastTurnRound))) unit.lastTurnRound = -1;
    return st;
  }
  /** True while a target is waiting to skip its next full turn. Legacy skipActions saves stay readable. */
  function isStaggerPending(unit, round) {
    var state = ensureStagger(unit);
    if (!state) return false;
    return state.skipRound >= num(round, 0) || num(state.skipActions, 0) > 0;
  }
  function syncInjuryStats(unit) {
    if (!Injury || !unit || !unit.preInjuryAttributes || !unit.preInjurySkills) return;
    var hunger = unit.hunger !== undefined ? unit.hunger : 250;
    Object.keys(unit.preInjuryAttributes).forEach(function(n) {
      var adj = Injury.adjustmentFactor(n, unit, hunger);
      unit.attributes[n] = Math.round(num(unit.preInjuryAttributes[n], 0) * adj * 10000) / 10000;
    });
    Object.keys(unit.preInjurySkills).forEach(function(n) {
      var adj = Injury.adjustmentFactor(n, unit, hunger);
      unit.skills[n] = Math.round(num(unit.preInjurySkills[n], 0) * adj * 10000) / 10000;
    });
  }
  function prepareInjuryStats(unit, hunger) {
    if (!Injury) return;
    unit.preInjuryAttributes = clone(unit.attributes);
    unit.preInjurySkills = clone(unit.skills);
    unit.hunger = num(hunger, 250);
    syncInjuryStats(unit);
  }

  /**
   * Local turn-based adaptation of original attack speed / block speed.
   * Inputs: Dexterity, the effective skill used by this action, weapon required Strength
   * (Martial Arts = 80% of effective Martial Arts when unarmed), worn armour + backpack
   * combat-speed multipliers, and automatically computed carried-weight encumbrance.
   */
  function speedTempoFor(unit, role) {
    var unarmed = isUnarmedUnit(unit);
    var skillName = role === 'attack' ? (unarmed ? '武术' : '近战攻击') : (unarmed ? '闪避' : '近战防御');
    var strength = Math.max(0, num(unit.attributes && unit.attributes['力量'], 1));
    var dexterity = clamp(num(unit.attributes && unit.attributes['敏捷'], 1), 0, 100);
    var skill = clamp(num(unit.skills && unit.skills[skillName], 1), 0, 100);
    var weapon = weaponRecordOf(unit);
    var requiredStrength = unarmed ? 0.8 * clamp(num(unit.skills && unit.skills['武术'], 1), 0, 100) : ((weapon && !weapon.missing) ? Math.max(0, num(weapon.strengthRequired, 0)) : 0);
    var strengthShortfall = Math.max(0, requiredStrength - strength);
    var strengthSpeedFactor = Math.min(1, 0.1 + clamp(strengthShortfall / 20, 0, 1));
    var encumbrance = encumbranceForUnit(unit);
    var loadFactor = encumbrance.loadFactor;
    var backpackSpeed = Math.max(0, num(unit.combatSpeedMultiplier, 1));
    var armorSpeed = Math.max(0, num(unit.armorCombatSpeedMultiplier, 1));
    var gearSpeed = backpackSpeed * armorSpeed;
    var speedBase = (0.5 + 0.5 * Math.min(loadFactor + 0.5, 1) * (1 - strengthSpeedFactor)) * gearSpeed;
    var normalizedSkill = clamp((0.6 * dexterity + 0.4 * skill) / 100, 0, 1);
    var tempo = round4((speedBase / TUNING.speedBaseReference) * (0.5 + normalizedSkill));
    return {
      applies: true, role: role, skillName: skillName, skillValue: skill, dexterity: dexterity, strength: strength,
      requiredStrength: requiredStrength, strengthShortfall: strengthShortfall, strengthSpeedFactor: round4(strengthSpeedFactor),
      requirementSource: unarmed ? 'martial-arts-80pct' : (requiredStrength > 0 ? 'weapon' : 'none'),
      loadFactor: loadFactor, loadPercent: encumbrance.loadPercent, encumbrancePercent: encumbrance.loadPercent,
      weightRatioPercent: encumbrance.computed ? encumbrance.weightRatioPercent : null,
      carriedWeight: encumbrance.weight, carryCapacity: encumbrance.capacity,
      backpackSpeedMultiplier: round4(backpackSpeed), armorSpeedMultiplier: round4(armorSpeed), gearSpeedMultiplier: round4(gearSpeed),
      speedBase: round4(speedBase), tempo: tempo
    };
  }
  function speedTempoProfile(unit) {
    if (!unit || unit.animal) return { applies: false, attack: null, defense: null };
    return { applies: true, attack: speedTempoFor(unit, 'attack'), defense: speedTempoFor(unit, 'defense') };
  }
  /** Return the tempo-derived hit modifier for one attack. Animals and unable defenders are excluded. */
  function speedHitDetails(battle, attackerId, defenderId) {
    var out = { applies: false, reason: '', attackTempo: 0, defenseTempo: 0, tempoEdge: 0, modifier: 0, attack: null, defense: null };
    var attacker = battle && battle[attackerId], defender = battle && battle[defenderId];
    if (!attacker || !defender) { out.reason = 'missing'; return out; }
    if (attacker.animal === true || defender.animal === true) { out.reason = 'animal'; return out; }
    var st = defender.stagger;
    if (st && (num(st.skipRound, -1) >= num(battle.round, 0) || num(st.skipActions, 0) > 0)) { out.reason = 'staggered'; return out; }
    var attack = speedTempoFor(attacker, 'attack');
    var defense = speedTempoFor(defender, 'defense');
    var edge = round4(attack.tempo - defense.tempo);
    out.applies = true;
    out.attack = attack; out.defense = defense;
    out.attackTempo = attack.tempo; out.defenseTempo = defense.tempo;
    out.tempoEdge = edge;
    out.modifier = round4(clamp(edge * TUNING.speedHitPerTempo, -TUNING.maxSpeedHitModifier, TUNING.maxSpeedHitModifier));
    return out;
  }

  // Kenshi skill notes (user file + kenshi.zone/zh-CN/combat):
  // - an armed defender blocks with 近战防御; an unarmed defender evades with 躲闪;
  // - an armed attacker uses 近战攻击; an unarmed attacker uses 武术;
  // - equal attack/defence skill gives 70% block chance. Defender higher: +1.2% block per level;
  //   defender lower: -1.5% block per level; block is clamped to 5%~95%.
  //   Strength shortfall is intentionally absent here: it now affects the local speed tempo only.
  // Weapon category skill (武士刀/军刀/…) controls damage, not the accuracy roll.
  function hitChanceDetails(battle, attackerId, defenderId, options) {
    options = options || {};
    var attacker = battle[attackerId], defender = battle[defenderId];
    if (!attacker || !defender) return { chance: 0, blockChance: 1, attackSkill: null, defenseSkill: null, attackValue: 0, defenseValue: 0, attackerUnarmed: false, defenderUnarmed: false, speedHitModifier: 0, tempoEdge: 0, attackTempo: 0, defenseTempo: 0 };
    var attackerUnarmed = isUnarmedUnit(attacker), defenderUnarmed = isUnarmedUnit(defender);
    var animalDefender = defender.animal === true, animalAttacker = attacker.animal === true;
    var defenderDodges = defenderUnarmed && !animalDefender;
    var defenderBlocks = !animalDefender;
    var attackSkillName = animalAttacker ? '近战攻击' : (attackerUnarmed ? '武术' : '近战攻击');
    var defenseSkillName = defenderBlocks ? (defenderDodges ? '闪避' : '近战防御') : null;
    var aSkill = num(attacker.skills[attackSkillName], 1), dSkill = defenderBlocks ? num(defender.skills[defenseSkillName], 1) : 0;
    var blockChance = animalDefender ? 0 : (dSkill >= aSkill
      ? TUNING.defenseBaseBlock + (dSkill - aSkill) * TUNING.defenseAdvantagePerLevel
      : TUNING.defenseBaseBlock - (aSkill - dSkill) * TUNING.defenseDisadvantagePerLevel);
    blockChance = animalDefender ? 0 : clamp(blockChance, TUNING.minBlockChance, TUNING.maxBlockChance);
    var chance = 1 - blockChance;
    var weapon = weaponRecordOf(attacker);
    var defenderWeapon = weaponRecordOf(defender);
    var aim = options.aim || 'random';
    chance += num(weapon.attackBonus, 0) * TUNING.hitWeaponBonus;
    chance -= num(defenderWeapon.defenceBonus, 0) * TUNING.hitDefenderWeaponBonus;
    chance -= AIM_PENALTY[aim] || 0;
    var speed = speedHitDetails(battle, attackerId, defenderId);
    chance += speed.modifier;
    if (options.power) chance -= TUNING.powerHitPenalty;
    return {
      chance: clamp(chance, TUNING.minBlockChance, TUNING.maxBlockChance), blockChance: blockChance,
      attackSkill: attackSkillName, defenseSkill: animalDefender ? '无防守' : (defenderDodges ? '躲闪' : '近战防御'),
      attackValue: aSkill, defenseValue: dSkill, attackerUnarmed: attackerUnarmed, defenderUnarmed: defenderUnarmed, defenderDodges: defenderDodges, defenderBlocks: defenderBlocks, animalAttacker: animalAttacker, animalDefender: animalDefender,
      attackSkillLabel: animalAttacker ? '近战攻击（天生武器）' : (attackerUnarmed ? '武术' : '近战攻击'), defenseSkillLabel: animalDefender ? '无（动物不闪避、不格挡）' : (defenderDodges ? '躲闪' : '近战防御'),
      speed: speed, speedHitModifier: speed.modifier, tempoEdge: speed.tempoEdge, attackTempo: speed.attackTempo, defenseTempo: speed.defenseTempo
    };
  }

  function hitChanceFor(battle, attackerId, defenderId, options) {
    return hitChanceDetails(battle, attackerId, defenderId, options).chance;
  }

  function previewHitChance(battle, aim, power) { return Math.round(hitChanceFor(battle, 'player', 'enemy', { aim: aim, power: power }) * 100); }

  function choosePart(battle, defender, aim, excludeParts) {
    var excluded = Array.isArray(excludeParts) ? excludeParts : [];
    if (aim && aim !== 'random' && defender.limbs[aim] && !isPartDisabled(defender, aim) && excluded.indexOf(aim) === -1) return aim;
    var race = Data.getRace(defender.race) || Data.RACES['绿原之子'];
    var weights = race.hitWeights;
    var total = 0;
    PART_ORDER.forEach(function(part) { if (!isPartDisabled(defender, part) && excluded.indexOf(part) === -1) total += Math.max(0, num(weights[part], 1)); });
    if (total <= 0) return PART_ORDER[0];
    var r = nextRandom(battle) * total;
    for (var i = 0; i < PART_ORDER.length; i++) {
      var part = PART_ORDER[i];
      if (isPartDisabled(defender, part) || excluded.indexOf(part) !== -1) continue;
      r -= Math.max(0, num(weights[part], 1));
      if (r <= 0) return part;
    }
    return PART_ORDER.filter(function(p) { return !isPartDisabled(defender, p); }).slice(-1)[0];
  }

  function weaponShares(weapon) {
    var cut = Math.max(0, num(weapon.cut, 0)), blunt = Math.max(0, num(weapon.blunt, 0)), pierce = Math.max(0, num(weapon.pierce, 0));
    var total = cut + blunt + pierce;
    if (total <= 0) return { cut: 0, blunt: 1, pierce: 0, total: 1 };
    return { cut: cut / total, blunt: blunt / total, pierce: pierce / total, total: total };
  }

  // Initial damage per the wiki weapon formula: one main component and one secondary component.
  //   main cut: 20 + 0.4*cut*(dexterity + weapon skill) ; main blunt: 20 + 0.4*blunt*(strength + weapon skill)
  //   secondary cut: 8 + 0.46*cut*(dexterity + weapon skill) ; secondary blunt: 0.5*blunt*(strength + weapon skill)
  function rawDamageParts(attacker, weapon) {
    var strength = num(attacker.attributes['力量'], 1), dexterity = num(attacker.attributes['敏捷'], 1);
    var weaponSkill = num(attacker.skills['武器技能'], num(attacker.skills['近战攻击'], 1));
    var cut = Math.max(0, num(weapon.cut, 0)), blunt = Math.max(0, num(weapon.blunt, 0));
    if (weapon.id === 'unarmed' || !weapon.slug || weapon.missing) {
      if (attacker.animal === true) {
        var natural = TUNING.damageBase + num(weapon.damage, 0.3) * TUNING.damageScale + num(attacker.skills['近战攻击'], 1) * TUNING.damageSkill + strength * TUNING.damageStrength;
        return { cut: 0, blunt: natural, raw: natural, main: '钝击（动物天生武器本地原型，不读武术）' };
      }
      // Martial arts uses distinct move coefficients; keep the prototype estimate for unarmed combat.
      var unarmed = TUNING.damageBase + num(weapon.damage, 0.3) * TUNING.damageScale + num(attacker.skills['武术'], 1) * TUNING.damageSkill + strength * TUNING.damageStrength;
      return { cut: 0, blunt: unarmed, raw: unarmed, main: '钝击（徒手原型）' };
    }
    var rawCut, rawBlunt, main;
    if (cut > blunt) {
      main = '切割';
      rawCut = TUNING.rawMainBase + TUNING.rawMainScale * cut * (dexterity + weaponSkill);
      rawBlunt = TUNING.rawSecondaryBluntScale * blunt * (strength + weaponSkill);
    } else {
      main = '钝击';
      rawBlunt = TUNING.rawMainBase + TUNING.rawMainScale * blunt * (strength + weaponSkill);
      rawCut = TUNING.rawSecondaryCutBase + TUNING.rawSecondaryCutScale * cut * (dexterity + weaponSkill);
    }
    return { cut: rawCut, blunt: rawBlunt, raw: rawCut + rawBlunt, main: main };
  }

  // Wiki: each armour layer reduces the remaining damage by (coverage × resistance, after armour penetration).
  // Coverage is a chance in-game; we use its expected-value form (mean-field) for a deterministic prototype.
  // Cut damage stopped by armour is partly converted to stun damage via (1 - Cut Resistance Efficiency).
  function armorDamageParts(defender, part, rawCut, rawBlunt, weapon) {
    var cut = Math.max(0, rawCut), blunt = Math.max(0, rawBlunt), extraStun = 0;
    var penetration = num(weapon && weapon.armorPenetration, 0);
    var penetrationFactor = 1 - penetration / 100;
    (defender.armorNames || []).forEach(function(name) {
      var armor = Data.getArmor(name); if (!armor) return;
      var coverage = clamp(num(armor.coverage && armor.coverage[part], 0), 0, 1);
      if (coverage <= 0) return;
      var resist = armor.resist || {};
      var cutResist = clamp(num(resist.cut, 0) * penetrationFactor, 0, 0.9);
      var bluntResist = clamp(num(resist.blunt, 0) * penetrationFactor, 0, 0.9);
      var blockedCut = cut * cutResist * coverage;
      cut -= blockedCut;
      var efficiency = armor.cutEfficiency === null || armor.cutEfficiency === undefined ? 1 : clamp(Number(armor.cutEfficiency) || 0, 0, 1);
      extraStun += blockedCut * (1 - efficiency);
      blunt *= 1 - bluntResist * coverage;
    });
    return { cut: cut, blunt: blunt + extraStun, extraStun: extraStun };
  }

  function damageResistanceFor(toughness) { return clamp(-0.65 + TUNING.toughnessResistSlope * num(toughness, 1), -0.65, 0.65); }

  /**
   * v0.36 official Martial Arts base damage from the user-provided source (武器技能.txt 317–325):
   *   base = (0.25 + 0.0075*martial) * (0.8*toughness + strength + 10)
   *   cut  = base * 3/500 * martial ; blunt = base - cut
   * Non-skeleton attackers only deal 60% vs a skeleton target; prosthetic limbs do not
   * change it. The later move damage percentage is applied by damageFor's damageScale.
   */
  function rawMartialDamageParts(attacker, defender) {
    var martial = Math.max(0, num(attacker.skills && attacker.skills['武术'], 1));
    var strength = num(attacker.attributes && attacker.attributes['力量'], 1);
    var toughness = num(attacker.attributes && attacker.attributes['韧性'], 1);
    var base = (0.25 + 0.0075 * martial) * (0.8 * toughness + strength + 10);
    var cut = martial >= 500 / 3 ? base : base * 3 / 500 * martial;
    cut = clamp(cut, 0, base); var blunt = Math.max(0, base - cut);
    var mechanicalPenalty = attacker.race !== '骨人' && defender && defender.race === '骨人' ? 0.6 : 1;
    return { cut: cut * mechanicalPenalty, blunt: blunt * mechanicalPenalty, raw: base * mechanicalPenalty, main: '武术（独立基础公式）', martial: true, baseBeforePenalty: base, mechanicalPenalty: mechanicalPenalty };
  }

  function damageFor(battle, attacker, defender, part, power, damageScale, martialMove) {
    var weapon = weaponRecordOf(attacker);
    var shares = weaponShares(weapon);
    var useOfficialMartial = !!(martialMove && attacker.animal !== true);
    var parts = useOfficialMartial ? rawMartialDamageParts(attacker, defender) : rawDamageParts(attacker, weapon);
    var multiplier = 1;
    if (power) multiplier *= TUNING.powerMultiplier;
    if (damageScale !== undefined && damageScale !== null && Number.isFinite(Number(damageScale))) multiplier *= Number(damageScale);
    multiplier *= (1 - TUNING.damageVariance / 2) + nextRandom(battle) * TUNING.damageVariance;
    var rawCut = parts.cut * multiplier, rawBlunt = parts.blunt * multiplier;
    var afterArmor = armorDamageParts(defender, part, rawCut, rawBlunt, weapon);
    var toughness = num(defender.attributes['韧性'], 1);
    var damageResistance = damageResistanceFor(toughness);
    var toughnessFactor = 1 - damageResistance;
    // Source: the FCS global damage multiplier does not affect Martial Arts. Its own
    // formula already includes strength/toughness/martial skill. Other local stages
    // (variance, armour, target toughness resistance) remain this prototype's pipeline.
    var globalMultiplier = useOfficialMartial ? 1 : TUNING.globalDamageMultiplier;
    var damage = (afterArmor.cut + afterArmor.blunt) * toughnessFactor * globalMultiplier;
    damage = Math.max(1, Math.round(damage));
    var bleedMultiplier = useOfficialMartial ? 1 : weaponBleedMultiplier(weapon);
    return {
      damage: damage, raw: rawCut + rawBlunt, rawCut: rawCut, rawBlunt: rawBlunt,
      armorCut: afterArmor.cut, armorBlunt: afterArmor.blunt, extraStun: afterArmor.extraStun,
      toughnessFactor: toughnessFactor, damageResistance: damageResistance, globalMultiplier: globalMultiplier,
      bleedMultiplier: round4(bleedMultiplier),
      mitigation: 1 - (afterArmor.cut + afterArmor.blunt) / Math.max(0.0001, rawCut + rawBlunt), shares: shares, weapon: weapon, main: parts.main
    };
  }

  /** Target material tier for martial-arts recoil from the supplied wiki rules:
   *  0 = none/cloth/leather, 1 = chain, 2 = metal plates / skeleton / struck robotic limb.
   *  Armor coverage must be positive on the struck part; the hardest covering layer wins. */
  function armorRecoilProfile(defender, part) {
    if (!defender) return { tier: 0, material: 'None', label: '无护甲 / 布料 / 皮革' };
    if (defender.race === '骨人') return { tier: 2, material: 'Metal Plates', label: '骨人躯体' };
    var installed = defender.prostheticLimbs || {};
    if (part && installed[part]) return { tier: 2, material: 'Metal Plates', label: '目标机械肢体' };
    var best = 0, bestMaterial = '';
    (defender.armorNames || []).forEach(function(name) {
      var armor = Data.getArmor(name); if (!armor) return;
      var coverage = clamp(num(armor.coverage && armor.coverage[part], 0), 0, 1); if (coverage <= 0) return;
      var material = String(armor.material || '');
      var tier = material === 'Plate' ? 2 : (material === 'Chain' ? 1 : 0);
      if (tier > best || (tier === best && !bestMaterial && material)) { best = tier; bestMaterial = material; }
    });
    if (best === 2) return { tier: 2, material: 'Metal Plates', label: '金属板' };
    if (best === 1) return { tier: 1, material: 'Chain', label: '锁链' };
    if (bestMaterial === 'Leather') return { tier: 0, material: 'Leather', label: '皮革' };
    if (bestMaterial === 'Cloth') return { tier: 0, material: 'Cloth', label: '布料' };
    return { tier: 0, material: bestMaterial || 'None', label: '无护甲 / 布料 / 皮革' };
  }
  /** Product of all worn armor 'Fist injury' multipliers (1 = no protection, 0 = full). */
  function fistInjuryMultiplierFor(unit) {
    var mult = 1;
    (unit && unit.armorNames || []).forEach(function(name) {
      var armor = Data.getArmor(name); if (!armor) return;
      var m = armor.fistInjuryMult;
      if (m === undefined || m === null || m === '') m = armor.fistProtection === undefined ? 1 : 1 - Number(armor.fistProtection);
      m = num(m, 1); if (Number.isFinite(m)) mult *= clamp(m, 0, 1);
    });
    return round4(mult);
  }
  /** Supplied official recoil table, scaled by (1 - 0.005*( Martial Arts + Toughness )):
   *  hit: cloth/leather 0 cut 1 stun, chain 1/1, metal plates/robots 2/2;
   *  dodged 0/1; blocked 5/1. Cut reduces the striking limb's HP, stun is temporary.
   *  Only armor 'Fist injury' scales this recoil; normal armor resistance does not. */
  function martialRecoilFor(attacker, defender, part, limbName, outcome) {
    var info = { applies: false, immune: false, immuneReason: '', limb: limbName || '', part: part || '', outcome: outcome || 'hit', targetMaterial: 'None', targetMaterialLabel: '', targetTier: 0, rawCut: 0, rawStun: 0, fistInjuryMult: 1, fistProtection: 0, scale: 0, cut: 0, stun: 0, total: 0 };
    if (!attacker || attacker.animal === true) { info.immune = true; info.immuneReason = '动物不使用武术招式'; return info; }
    if (attacker.race === '骨人') { info.immune = true; info.immuneReason = '骨人'; return info; }
    var installed = attacker.prostheticLimbs || {};
    if (limbName && installed[limbName]) { info.immune = true; info.immuneReason = '机械肢体'; return info; }
    info.applies = true;
    var mult = fistInjuryMultiplierFor(attacker); info.fistInjuryMult = mult; info.fistProtection = round4(1 - mult);
    var martial = Math.max(0, num(attacker.skills && attacker.skills['武术'], 1));
    var toughness = Math.max(0, num(attacker.attributes && attacker.attributes['韧性'], 1));
    var combined = martial + toughness; info.combined = round2(combined); info.scale = round4(Math.max(0, 1 - combined * 0.005));
    var material = armorRecoilProfile(defender, part); info.targetMaterial = material.material; info.targetMaterialLabel = material.label; info.targetTier = material.tier;
    var baseCut = 0, baseStun = 1; info.outcomeLabel = '命中';
    if (info.outcome === 'blocked') { baseCut = 5; baseStun = 1; info.outcomeLabel = '被格挡'; }
    else if (info.outcome === 'dodged' || info.outcome === 'miss') { baseCut = 0; baseStun = 1; info.outcomeLabel = '被闪避 / 未命中'; info.outcome = 'dodged'; }
    else if (material.tier === 2) { baseCut = 2; baseStun = 2; }
    else if (material.tier === 1) { baseCut = 1; baseStun = 1; }
    info.rawCut = round4(baseCut * info.scale); info.rawStun = round4(baseStun * info.scale);
    info.cut = round2(info.rawCut * mult); info.stun = round2(info.rawStun * mult); info.total = round2(info.cut + info.stun);
    return info;
  }
  function applyMartialRecoil(battle, attackerId, move, strikeIndex, targetId, part, outcome) {
    var attacker = battle[attackerId], defender = battle[targetId];
    if (!attacker || !defender || attacker.animal) return null;
    var limbs = Array.isArray(move.limbs) ? move.limbs : []; if (!limbs.length) return null;
    var limbName = limbs[Math.min(strikeIndex, limbs.length - 1)];
    var info = martialRecoilFor(attacker, defender, part, limbName, outcome); info.limb = limbName;
    if (!info.applies || info.immune || info.total <= 0) return info;
    var limb = attacker.limbs && attacker.limbs[limbName]; if (!limb) return info;
    var w = limb.wounds || (limb.wounds = freshWounds()); var before = limb.value;
    if (info.cut > 0) { limb.value = round4(num(limb.value, 0) - info.cut); w.cut = round2(num(w.cut, 0) + info.cut); }
    if (info.stun > 0) { w.stun = round2(num(w.stun, 0) + info.stun); }
    limb.status = getLimbStatus(limb.value, limb.max, limbName, attacker.attributes && attacker.attributes['韧性']);
    syncInjuryStats(attacker); info.before = before; info.after = limb.value;
    var actorLabel = attackerId === 'player' ? '你' : attacker.name;
    var damageParts = []; if (info.cut > 0) damageParts.push('切割 -' + info.cut); if (info.stun > 0) damageParts.push('晕眩 +' + info.stun);
    addLog(battle, attackerId, 'recoil', actorLabel + '徒手反伤：' + limbName + ' ' + damageParts.join('、') + '（' + info.outcomeLabel + '；目标' + info.targetMaterialLabel + '；拳头保护 ' + Math.round((1 - info.fistInjuryMult) * 100) + '%，反伤系数×' + info.fistInjuryMult + '）', { limb: limbName, part: part, targetId: targetId, cut: info.cut, stun: info.stun, outcome: info.outcome, fistInjuryMult: info.fistInjuryMult, total: info.total });
    if (isDefeated(attacker)) {
      attacker.defeated = true; if (isDead(attacker)) attacker.dead = true;
      if (attackerId === 'player') {
        battle.status = 'defeat'; battle.turn = 'ended'; battle.lethal = isDead(attacker); battle.lethalTarget = isDead(attacker) ? 'player' : '';
        addLog(battle, 'enemy', 'defeat', isDead(attacker) ? '你被徒手反伤击倒并跌破负生命上限，当场死亡。' : '你被徒手反伤击倒，眼前一黑。');
      } else if (attackerId === 'enemy') {
        battle.status = 'victory'; battle.turn = 'ended'; battle.lethal = isDead(attacker); battle.lethalTarget = isDead(attacker) ? 'enemy' : '';
        addLog(battle, 'player', 'victory', attacker.name + (isDead(attacker) ? '被徒手反伤击倒，当场死亡。你赢下了这场试炼。' : '因徒手反伤倒下。你赢下了这场试炼。'));
      } else if (attackerId === 'ally') addLog(battle, 'system', 'ally-down', attacker.name + '被徒手反伤击倒，无法继续助战。');
    }
    return info;
  }
  function displayPart(unit, part) { return (unit && unit.partLabels && unit.partLabels[part]) || part; }

  function logAttack(battle, actorId, defender, part, hit, chance, result, power, moveInfo) {
    var attacker = battle[actorId];
    var actorLabel = actorId === 'player' ? '你' : attacker.name;
    var animalAttacker = attacker.animal === true;
    var targetLabel = defender.id === 'player' ? '你的' + part : defender.name + '的' + displayPart(defender, part);
    var weapon = weaponRecordOf(attacker);
    var weaponLabel = animalAttacker ? (attacker.animalWeapon || '爪牙') : ((Locale && Locale.weaponName ? Locale.weaponName(weapon) : weapon.name) || attacker.weaponName);
    var attackSkillName = animalAttacker ? '近战攻击' : (isUnarmedUnit(attacker) ? '武术' : '近战攻击');
    var animalDefender = defender.animal === true;
    var defenderDodges = isUnarmedUnit(defender) && !animalDefender;
    var defenseSkillName = animalDefender ? '无防守' : (defenderDodges ? '躲闪' : '近战防御');
    var defenseSkillKey = defenderDodges ? '闪避' : '近战防御';
    var attackSkillValue = num(attacker.skills[attackSkillName], 1);
    var defenseSkillValue = animalDefender ? 0 : num(defender.skills[defenseSkillKey], 1);
    var skillRoute = attackSkillName + ' ' + (Math.round(attackSkillValue * 100) / 100) + ' 对 ' + defenseSkillName + ' ' + (Math.round(defenseSkillValue * 100) / 100);
    var speedInfo = speedHitDetails(battle, actorId, defender.id);
    var speedNote = speedInfo.applies
      ? '；速度修正 ' + speedPpText(speedInfo.modifier) + '（攻击节奏 ' + speedTempoText(speedInfo.attackTempo) + ' 对 防御节奏 ' + speedTempoText(speedInfo.defenseTempo) + '）'
      : (speedInfo.reason === 'staggered' ? '；目标失衡，不应用速度修正' : '');
    var moveMeta = moveInfo && moveInfo.name ? moveInfo : null;
    var moveLead = actorLabel + (moveMeta && !animalAttacker ? '使出「' + moveMeta.name + '」' + (moveMeta.strikeCount > 1 ? '第' + moveMeta.strikeIndex + '/' + moveMeta.strikeCount + '段' : '') + '，' : '');
    var extraMove = moveMeta ? { moveName: moveMeta.name, strikeIndex: moveMeta.strikeIndex, strikeCount: moveMeta.strikeCount, moveCoefficient: moveMeta.coefficient } : {};
    var verb = animalAttacker ? (power ? '猛扑重击' : '扑咬') : (power ? '蓄力重击' : '挥动');
    if (!hit) {
      var defenseWord = animalDefender ? '未命中（动物不会闪避或格挡；仅受瞄准、武器等攻击修正影响）' : (defenseSkillName === '躲闪' ? '被躲闪' : '被近战防御格挡');
      addLog(battle, actorId, power ? 'power' : 'attack', moveLead + verb + '「' + weaponLabel + '」攻向' + targetLabel + '：' + defenseWord + '（命中率 ' + Math.round(chance * 100) + '%；' + skillRoute + speedNote + '）。', Object.assign({ part: part, hit: false, blocked: true, chance: chance, attackSkill: attackSkillName, defenseSkill: defenseSkillName, attacker: actorId, defender: defender.id, speedHitModifier: speedInfo.modifier }, extraMove));
      return;
    }
    var before = result.before, after = result.after, status = result.afterStatus;
    var damageSkillName = animalAttacker ? '近战攻击（天生武器）' : (attacker.weaponSkillName || (isUnarmedUnit(attacker) ? '武术' : '武器技能'));
    var damageSkillValue = animalAttacker ? num(attacker.skills['近战攻击'], 1) : (isUnarmedUnit(attacker) ? num(attacker.skills['武术'], 1) : num(attacker.skills['武器技能'], num(attacker.skills['近战攻击'], 1)));
    var breakdown = '〔伤害拆分：初始 ' + round1(result.raw) + '（切割 ' + round1(result.rawCut) + ' + 钝击 ' + round1(result.rawBlunt) + '，主伤害 ' + result.main + '）→ 护甲后 切割 ' + round1(result.armorCut) + ' + 钝击 ' + round1(result.armorBlunt) + '（其中护甲转化钝击 ' + round1(result.extraStun) + '）→ 韧性 ×' + round1(result.toughnessFactor) + ' · 全局 ×' + result.globalMultiplier + ' → ' + result.damage + '〕 · 本次伤害使用武器技能：' + damageSkillName + ' ' + (Math.round(damageSkillValue * 100) / 100) + '（伤害计算读取该技能）';
    addLog(battle, actorId, power ? 'power' : 'attack', moveLead + verb + '「' + weaponLabel + '」攻向' + targetLabel + '：命中（命中率 ' + Math.round(chance * 100) + '%；' + skillRoute + speedNote + '），造成 ' + result.damage + ' 点伤害。' + displayPart(defender, part) + ' ' + Math.round(before) + ' → ' + Math.round(after) + '（' + status + '）。' + breakdown, Object.assign({ part: part, hit: true, blocked: false, chance: chance, attackSkill: attackSkillName, defenseSkill: defenseSkillName, damage: result.damage, raw: round1(result.raw), armorCut: round1(result.armorCut), armorBlunt: round1(result.armorBlunt), toughnessFactor: round1(result.toughnessFactor), attacker: actorId, defender: defender.id, speedHitModifier: speedInfo.modifier }, extraMove));
  }

  /**
   * Local turn-based stagger adaptation: the supplied threshold is Toughness * 0.52,
   * extended by the local weapon-weight term (kg * 0.5, capped at +50). A qualifying hit
   * locks the target's next full turn: its next activation is skipped in its entirety.
   * A 2-round immunity window prevents stun-locking; this is not a frame-accurate
   * reproduction of the original animation system.
   */
  function tryApplyStagger(battle, attackerId, defender, part, result) {
    if (!battle || !defender || defender.defeated || defender.animal === true || !result || isDefeated(defender)) return null;
    var state = ensureStagger(defender);
    if (!state || isStaggerPending(defender, battle.round) || battle.round <= state.immuneUntilRound) return null;
    var attacker = battle[attackerId];
    var weapon = weaponRecordOf(attacker);
    var weaponWeight = weapon && weapon.id !== 'unarmed' && !weapon.missing ? Math.max(0, num(weapon.weight, 0)) : 0;
    var weightBonus = weaponStaggerBonus(weapon);
    var power = round4(num(result.damage, 0) + weightBonus);
    if (power < state.threshold) return null;
    // The target loses the next turn in which it would act: if it already acted this
    // round (player/ally hit by the enemy), lock next round; otherwise lock this round.
    var nextSkipRound = defender.lastTurnRound === battle.round ? battle.round + 1 : battle.round;
    state.skipRound = nextSkipRound;
    state.triggers += 1;
    state.lastTriggerRound = battle.round;
    state.immuneUntilRound = battle.round + TUNING.staggerImmunityRounds;
    var attackerLabel = attackerId === 'player' ? '你' : (attacker && attacker.name ? attacker.name : '对手');
    var targetLabel = defender.id === 'player' ? '你' : defender.name;
    addLog(battle, 'system', 'stagger',
      attackerLabel + '的攻击令' + targetLabel + '失衡：失衡判定值 ' + power + '（单次最终伤害 ' + result.damage + ' + 武器重量 ' + round2(weaponWeight) + ' kg × ' + TUNING.staggerWeightFactor + ' = ' + weightBonus + '）≥ 失衡阈值 ' + state.threshold +
      '（韧性×0.52）。' + targetLabel + '将跳过下一个完整回合（整回合无法行动）；触发后 ' + TUNING.staggerImmunityRounds + ' 回合内不会再次失衡。',
      { part: part, attacker: attackerId, defender: defender.id, damage: result.damage, weaponWeight: round2(weaponWeight), weaponStaggerBonus: weightBonus, staggerPower: power, threshold: state.threshold, skipRound: nextSkipRound, triggers: state.triggers });
    return state;
  }
  /** Skip the unit's entire next turn (all actions that round); legacy skipActions saves remain readable. */
  function consumeStaggerAction(battle, unitId) {
    var unit = battle && battle[unitId];
    if (!unit) return false;
    var state = ensureStagger(unit);
    if (!state) return false;
    var round = num(battle.round, 0);
    var label = unitId === 'player' ? '你' : unit.name;
    if (state.skipRound >= round) {
      unit.lastTurnRound = round;
      if (state.lastSkipRound !== round) {
        state.lastSkipRound = round;
        addLog(battle, 'system', 'stagger', label + '处于失衡，跳过本回合（整回合无法行动）。', { unit: unitId, skipRound: state.skipRound, lastSkipRound: state.lastSkipRound, immuneUntilRound: state.immuneUntilRound });
      }
      return true;
    }
    // Compatibility with an active battle serialized before the round-lock change.
    if (num(state.skipActions, 0) > 0) {
      state.skipActions = Math.max(0, Math.floor(num(state.skipActions, 0) - 1));
      unit.lastTurnRound = round;
      addLog(battle, 'system', 'stagger', label + '处于失衡，跳过本回合（旧版失衡状态已按整回合处理）。', { unit: unitId, legacySkipActions: state.skipActions, immuneUntilRound: state.immuneUntilRound });
      return true;
    }
    return false;
  }

  function resolveAttack(battle, attackerId, aim, power, targetId) {
    var attacker = battle[attackerId];
    var defenderId = targetId || (attacker && attacker.team === 'player' ? 'enemy' : 'player');
    var defender = battle[defenderId];
    if (!attacker || !defender || attacker.defeated || defender.defeated) return;
    var aimPart = (aim && aim !== 'random') ? aim : 'random';
    if (aimPart !== 'random' && (!defender.limbs[aimPart] || isPartDisabled(defender, aimPart))) aimPart = 'random';
    var chance = hitChanceFor(battle, attackerId, defenderId, { aim: aimPart, power: !!power });
    var hit = nextRandom(battle) <= chance;
    var part = choosePart(battle, defender, aimPart);
    if (!hit) {
      logAttack(battle, attackerId, defender, part, false, chance, null, !!power);
      return;
    }
    var limb = defender.limbs[part];
    var before = limb.value;
    var result = damageFor(battle, attacker, defender, part, !!power);
    recordWound(limb, result); limb.value = before - result.damage;
    limb.status = getLimbStatus(limb.value, limb.max, part, defender.attributes && defender.attributes['韧性']);
    syncInjuryStats(defender);
    result.before = before; result.after = limb.value; result.afterStatus = limb.status;
    logAttack(battle, attackerId, defender, part, true, chance, result, !!power);
    if (!isDefeated(defender)) tryApplyStagger(battle, attackerId, defender, part, result);
    var reachedNegativeMax = before >= -Math.max(1, num(limb.max, 100)) && limb.value < -Math.max(1, num(limb.max, 100));
    if (reachedNegativeMax) {
      var who = defenderId === 'player' ? '你的' : defender.name + '的';
      if (VITAL_PARTS.indexOf(part) !== -1) addLog(battle, attackerId, 'death', who + displayPart(defender, part) + '跌至 ' + limb.value + '（跌破 −' + limb.max + '），当场死亡。', { part: part });
      else addLog(battle, attackerId, 'down', who + displayPart(defender, part) + '跌至 ' + limb.value + '（跌破 −' + limb.max + '），成为断肢并失去机能。', { part: part });
    }
    if (isDefeated(defender)) {
      defender.defeated = true;
      if (isDead(defender)) defender.dead = true;
      if (defenderId === 'enemy') {
        battle.status = 'victory';
        battle.turn = 'ended';
        battle.lethal = isDead(defender);
        battle.lethalTarget = isDead(defender) ? 'enemy' : '';
        addLog(battle, 'player', 'victory', defender.name + (isDead(defender) ? '当场死亡。你赢下了这场试炼。' : '倒下了。你赢下了这场试炼。'));
      } else if (defenderId === 'player') {
        battle.status = 'defeat';
        battle.turn = 'ended';
        battle.lethal = isDead(defender);
        battle.lethalTarget = isDead(defender) ? 'player' : '';
        addLog(battle, 'enemy', 'defeat', isDead(defender) ? '你的重要部位跌破负生命上限，当场死亡。' : '你眼前一黑，倒在了地上。');
      } else if (defenderId === 'ally') {
        addLog(battle, 'system', 'ally-down', defender.name + '倒下了，无法继续助战。');
      }
    }
  }

  /**
   * v0.34: explicitly selected armed move. Every listed damage entry is one independent
   * strike: own hit roll, own damage variance, armour/toughness pipeline, same chosen aim.
   * Coefficients are the transcribed source percentages (100 -> x1.00, [80,60] -> two
   * strikes x0.80 and x0.60). Legacy playerAction('attack'/'power') stays untouched.
   * 1v1 only: rangeBonus and maxTargets are preserved as reference metadata, not applied.
   */
  function resolveMoveAttack(battle, attackerId, move, targetId, aim) {
    var attacker = battle[attackerId];
    var defender = battle[targetId];
    if (!attacker || !defender || attacker.defeated || defender.defeated || battle.status !== 'active') return;
    var strikes = Array.isArray(move.damage) && move.damage.length ? move.damage : [100];
    for (var si = 0; si < strikes.length; si++) {
      if (attacker.defeated || defender.defeated || battle.status !== 'active') break;
      var aimPart = (aim && aim !== 'random') ? aim : 'random';
      if (aimPart !== 'random' && (!defender.limbs[aimPart] || isPartDisabled(defender, aimPart))) aimPart = 'random';
      if (move.noHead && aimPart === '头部') aimPart = 'random';
      var chance = hitChanceFor(battle, attackerId, targetId, { aim: aimPart, power: false });
      var hit = nextRandom(battle) <= chance;
      var part = choosePart(battle, defender, aimPart, move.noHead ? ['头部'] : null);
      if (move.martial === true) {
        var recoilOutcome = hit ? 'hit' : ((!defender.animal && !isUnarmedUnit(defender)) ? 'blocked' : 'dodged');
        applyMartialRecoil(battle, attackerId, move, si, targetId, part, recoilOutcome);
        if (attacker.defeated || battle.status !== 'active') break;
      }
      var coeff = Number(strikes[si]);
      if (!Number.isFinite(coeff) || coeff <= 0) throw new Error('招式伤害倍率无效：' + move.name);
      var meta = { name: move.name, strikeIndex: si + 1, strikeCount: strikes.length, coefficient: coeff };
      if (!hit) { logAttack(battle, attackerId, defender, part, false, chance, null, false, meta); continue; }
      var limb = defender.limbs[part], before = limb.value;
      var result = damageFor(battle, attacker, defender, part, false, coeff / 100, move.martial === true);
      recordWound(limb, result); limb.value = before - result.damage;
      limb.status = getLimbStatus(limb.value, limb.max, part, defender.attributes && defender.attributes['韧性']);
      syncInjuryStats(defender);
      result.before = before; result.after = limb.value; result.afterStatus = limb.status;
      logAttack(battle, attackerId, defender, part, true, chance, result, false, meta);
      if (!isDefeated(defender)) tryApplyStagger(battle, attackerId, defender, part, result);
      var reachedNegativeMax = before >= -Math.max(1, num(limb.max, 100)) && limb.value < -Math.max(1, num(limb.max, 100));
      if (reachedNegativeMax) {
        var who = defenderIdLabel(targetId, defender, attackerId);
        if (VITAL_PARTS.indexOf(part) !== -1) addLog(battle, attackerId, 'death', who + displayPart(defender, part) + '跌至 ' + limb.value + '（跌破 −' + limb.max + '），当场死亡。', { part: part, moveName: move.name, strikeIndex: si + 1 });
        else addLog(battle, attackerId, 'down', who + displayPart(defender, part) + '跌至 ' + limb.value + '（跌破 −' + limb.max + '），成为断肢并失去机能。', { part: part, moveName: move.name, strikeIndex: si + 1 });
      }
      if (isDefeated(defender)) {
        defender.defeated = true;
        if (isDead(defender)) defender.dead = true;
        if (targetId === 'enemy') {
          battle.status = 'victory'; battle.turn = 'ended'; battle.lethal = isDead(defender); battle.lethalTarget = isDead(defender) ? 'enemy' : '';
          addLog(battle, 'player', 'victory', defender.name + (isDead(defender) ? '当场死亡。你赢下了这场试炼。' : '倒下了。你赢下了这场试炼。'));
        } else if (targetId === 'player') {
          battle.status = 'defeat'; battle.turn = 'ended'; battle.lethal = isDead(defender); battle.lethalTarget = isDead(defender) ? 'player' : '';
          addLog(battle, 'enemy', 'defeat', isDead(defender) ? '你的重要部位跌破负生命上限，当场死亡。' : '你眼前一黑，倒在了地上。');
        } else if (targetId === 'ally') addLog(battle, 'system', 'ally-down', defender.name + '倒下了，无法继续助战。');
        break;
      }
    }
  }
  function defenderIdLabel(id, defender, attackerId) { return id === 'player' ? '你的' : defender.name + '的'; }

  function fleeChanceFor(battle) {
    var p = battle.player, e = battle.enemy;
    var chance = 0.5 + (num(p.skills['奔跑'], 1) - num(e.skills['奔跑'], 1)) * 0.02 + (num(p.attributes['敏捷'], 1) - num(e.attributes['敏捷'], 1)) * 0.012;
    return clamp(chance, 0.15, 0.9);
  }

  function attemptFlee(battle) {
    var chance = fleeChanceFor(battle);
    if (nextRandom(battle) <= chance) {
      battle.status = 'fled'; battle.turn = 'ended';
      addLog(battle, 'player', 'flee', '你抓住空隙脱离战斗：逃跑成功（成功率 ' + Math.round(chance * 100) + '%）。');
      return true;
    }
    addLog(battle, 'player', 'flee', '你试图脱离战斗：逃跑失败（成功率 ' + Math.round(chance * 100) + '%），露出了破绽。');
    return false;
  }

  /** Extra official moves beyond basic/heavy (katana downward double slash; polearm heavy swing). */
  function aiExtraMoves(unit) {
    if (!WeaponMoves || !unit || unit.animal) return [];
    var table = WeaponMoves.forSkill(unit.weaponSkillName || '武术');
    if (!table || table.moves.length <= 2) return [];
    return table.moves.filter(function(m) { return m.name !== table.basic && m.name !== table.heavy; });
  }
  function martialLimbUsable(unit, limbName) {
    var limb = unit && unit.limbs && unit.limbs[limbName];
    return !!(limb && num(limb.value, 0) >= 0 && limb.status !== '残废' && limb.status !== '残疾');
  }
  /**
   * v0.35: Martial Arts moves are level-gated and can be discarded at higher levels,
   * require every listed limb to have HP >=0 (missing/disabled limb unusable), and are
   * blocked above their table max encumbrance percentage. Animals do not use this table.
   */
  function martialMovesForUnit(unit) {
    if (!unit || unit.animal || !WeaponMoves || typeof WeaponMoves.allMartialMoves !== 'function' || !isUnarmedUnit(unit)) return [];
    var skill = num(unit.skills && unit.skills['武术'], 1), encumbrance = encumbranceForUnit(unit), load = encumbrance.computed ? encumbrance.loadPercent : num(unit.loadPercent, 0);
    return WeaponMoves.allMartialMoves().filter(function(m) {
      return m.enabled && skill >= num(m.minSkill, -1000) && skill <= num(m.maxSkill, 9999) && load <= num(m.maxWeight, 0) && m.limbs.every(function(l) { return martialLimbUsable(unit, l); });
    });
  }
  function enemyTurn(battle) {
    var e = battle.enemy, p = battle.player;
    if (!e || e.defeated || battle.status !== 'active') return;
    e.lastTurnRound = battle.round;
    if (consumeStaggerAction(battle, 'enemy')) return;
    var ai = e.ai || {};
    var aim = ai.aim || 'random';
    if (!e.animal) {
      var martialMoves = martialMovesForUnit(e);
      if (martialMoves.length) {
        var martialTarget = 'player';
        if (battle.ally && !battle.ally.defeated && nextRandom(battle) < 0.45) martialTarget = 'ally';
        var weightTotal = martialMoves.reduce(function(sum, m) { return sum + num(m.probability, 1); }, 0);
        var roll = nextRandom(battle) * weightTotal, chosen = martialMoves[0];
        for (var mi = 0; mi < martialMoves.length; mi++) { roll -= num(martialMoves[mi].probability, 1); if (roll <= 0) { chosen = martialMoves[mi]; break; } }
        resolveMoveAttack(battle, 'enemy', chosen, martialTarget, aim);
        return;
      }
    }
    var power = nextRandom(battle) < num(ai.heavyChance, 0);
    var targetId = 'player';
    if (battle.ally && !battle.ally.defeated && nextRandom(battle) < 0.45) targetId = 'ally';
    if (power) {
      var extras = aiExtraMoves(e);
      if (extras.length) {
        // Half of the old heavy-action triggers pick the category's additional official move;
        // the other half keeps the legacy heavy local balance (×powerMultiplier).
        var pick = Math.floor(nextRandom(battle) * (extras.length + 1));
        if (pick < extras.length) { resolveMoveAttack(battle, 'enemy', extras[pick], targetId, aim); return; }
      }
    }
    resolveAttack(battle, 'enemy', aim, power, targetId);
  }

  // A companion always follows the player's action. This first 2v1 prototype uses a
  // deliberately simple ally policy: one normal/heavy attack aimed mostly at the torso.
  function allyTurn(battle) {
    var a = battle.ally;
    if (!a || a.defeated || battle.status !== 'active') return;
    a.lastTurnRound = battle.round;
    if (consumeStaggerAction(battle, 'ally')) return;
    var ai = a.ai || {};
    var martialMoves = martialMovesForUnit(a);
    if (martialMoves.length) {
      var martialAim = nextRandom(battle) < 0.65 ? '躯干' : 'random';
      var weightTotal = martialMoves.reduce(function(sum, m) { return sum + num(m.probability, 1); }, 0);
      var roll = nextRandom(battle) * weightTotal, chosen = martialMoves[0];
      for (var mi = 0; mi < martialMoves.length; mi++) { roll -= num(martialMoves[mi].probability, 1); if (roll <= 0) { chosen = martialMoves[mi]; break; } }
      resolveMoveAttack(battle, 'ally', chosen, 'enemy', martialAim);
      return;
    }
    var power = nextRandom(battle) < num(ai.heavyChance, 0) * 0.5;
    var aim = nextRandom(battle) < 0.65 ? '躯干' : 'random';
    if (power) {
      var extras = aiExtraMoves(a);
      if (extras.length) {
        var pick = Math.floor(nextRandom(battle) * (extras.length + 1));
        if (pick < extras.length) { resolveMoveAttack(battle, 'ally', extras[pick], 'enemy', aim); return; }
      }
    }
    resolveAttack(battle, 'ally', aim, power, 'enemy');
  }

  function moveForExplicitAction(unit, action) {
    if (!unit || typeof action !== 'string' || action.indexOf('move:') !== 0 || !WeaponMoves) return null;
    var name = action.slice(5);
    var table = WeaponMoves.forSkill(unit.weaponSkillName || '武术');
    if (table) {
      for (var i = 0; i < table.moves.length; i++) if (table.moves[i].name === name) return clone(table.moves[i]);
      return null;
    }
    if (!unit.animal && isUnarmedUnit(unit)) {
      var martial = martialMovesForUnit(unit);
      for (var j = 0; j < martial.length; j++) if (martial[j].name === name) return clone(martial[j]);
    }
    return null;
  }

  function playerAction(inputBattle, action, aim) {
    if (!inputBattle || inputBattle.status !== 'active') return clone(inputBattle);
    var selectedMove = moveForExplicitAction(inputBattle.player, action);
    if (['attack', 'power', 'flee'].indexOf(action) === -1 && !selectedMove) return clone(inputBattle);
    var b = clone(inputBattle);
    b.roundsPlayed = num(b.roundsPlayed, 0) + 1;
    b.player.lastTurnRound = b.round;
    if (!consumeStaggerAction(b, 'player')) {
      if (selectedMove) {
        resolveMoveAttack(b, 'player', selectedMove, 'enemy', aim || 'random');
      } else if (action === 'attack' || action === 'power') {
        resolveAttack(b, 'player', aim || 'random', action === 'power');
      } else if (action === 'flee') {
        attemptFlee(b);
      }
    }
    if (b.status === 'active' && b.ally) allyTurn(b);
    if (b.status === 'active') {
      enemyTurn(b);
    }
    if (b.status === 'active') {
      b.round += 1;
      b.turn = 'player';
    } else {
      b.turn = 'ended';
    }
    return b;
  }

  function healthPercent(unit) {
    var sum = 0, total = 0;
    PART_ORDER.forEach(function(p) { var l = unit.limbs[p], m = Math.max(1, num(l.max, 100)); sum += Math.min(num(l.value, 0), m); total += m; });
    return total ? (sum / total) * 100 : 0;
  }

  function applyOutcomeToState(original, battle) {
    var state = clone(original || {});
    if (!battle || !battle.player) return state;
    if (!state['生命状态']) state['生命状态'] = {};
    if (!state['身体部位状态']) state['身体部位状态'] = {};
    var vit = state['生命状态'];
    var oldBody = String(vit['身体状态'] || '正常');
    var nonCombat = oldBody.split(/\s*[\/、]\s*/).filter(function(x) { return x && ['正常', '受伤', '重伤', '残废', '濒危', '昏迷'].indexOf(x) === -1; });
    PART_ORDER.forEach(function(part) {
      var src = battle.player.limbs[part];
      if (!src) return;
      var max = Math.max(1, num(src.max, 100));
      var value = Math.min(Math.round(num(src.value, max)), max);
      state['身体部位状态'][part] = { value: value, max: max, status: getLimbStatus(value, max, part, battle.player.attributes && battle.player.attributes['韧性']), wounds: normalizeWounds(src.wounds, Math.max(0, max - value)) };
    });
    var health = healthPercent(battle.player);
    vit['健康值'] = health.toFixed(1) + '/100.0';
    var worst = '';
    if (battle.status === 'defeat') worst = battle.lethal ? '死亡' : '濒危/昏迷';
    else {
      var statuses = PART_ORDER.map(function(p) { return battle.player.limbs[p].status; });
      if (statuses.indexOf('残废') !== -1) worst = '残废';
      else if (statuses.indexOf('重伤') !== -1) worst = '重伤';
      else if (statuses.indexOf('受伤') !== -1) worst = '受伤';
    }
    var bodyTokens = nonCombat.slice();
    if (worst) worst.split('/').forEach(function(x) { if (bodyTokens.indexOf(x) === -1) bodyTokens.push(x); });
    vit['身体状态'] = bodyTokens.length ? bodyTokens.join('/') : '正常';
    var effects = Array.isArray(state['当前状态效果']) ? state['当前状态效果'] : [];
    effects = effects.filter(function(x) { return !/^(战斗伤势|战败昏迷|战死)：/.test(String(x)); });
    var injured = PART_ORDER.filter(function(p) { return battle.player.limbs[p].status !== '正常'; }).map(function(p) { return p + battle.player.limbs[p].status; });
    if (injured.length) effects.push('战斗伤势：' + injured.join('、'));
    if (battle.status === 'defeat') effects.push(battle.lethal ? '战死：部位生命跌至负上限，当场死亡' : '战败昏迷：试炼失利，需要救治与休养');
    state['当前状态效果'] = effects;
    if (battle.ally && battle.allyDef && Number.isInteger(battle.allyDef.relationIndex) && Array.isArray(state['人际关系'])) {
      var rel = state['人际关系'][battle.allyDef.relationIndex];
      if (rel && typeof rel === 'object') {
        rel['健康'] = Math.max(0, Math.round(healthPercent(battle.ally) * 10) / 10);
        rel['战斗状态'] = {
          '健康值': healthPercent(battle.ally).toFixed(1) + '%',
          '状态': battle.ally.defeated ? '倒下' : '可行动',
          '最近试炼': resultLabel(battle.status),
          '部位': PART_ORDER.map(function(p) { var l = battle.ally.limbs[p]; return p + ' ' + Math.round(l.value) + '/' + l.max; }).join('；')
        };
      }
    }
    // v0.57: persist every enemy limb for humans and animals, not just the averaged health.
    if (battle.enemyDef && Number.isInteger(battle.enemyDef.relationIndex) && Array.isArray(state['人际关系'])) {
      var victim = state['人际关系'][battle.enemyDef.relationIndex];
      if (victim && typeof victim === 'object' && victim['姓名'] === battle.enemy.name) {
        var enemyPercent = Math.max(0, Math.round(healthPercent(battle.enemy) * 10) / 10), partStates = {};
        PART_ORDER.forEach(function(p) { var l = battle.enemy.limbs[p]; partStates[p] = { value: Math.round(num(l.value, 0) * 10) / 10, max: Math.max(1, num(l.max, 100)), status: l.status, wounds: normalizeWounds(l.wounds, Math.max(0, l.max - l.value)) }; });
        victim['健康'] = battle.enemy.defeated && battle.lethal ? 0 : enemyPercent;
        victim['战斗状态'] = { '健康值': enemyPercent.toFixed(1) + '%', '状态': battle.enemy.defeated ? (battle.lethal ? '死亡' : '昏迷') : '作战中', '最近试炼': resultLabel(battle.status), '部位': PART_ORDER.map(function(p) { var l = battle.enemy.limbs[p]; return displayPart(battle.enemy, p) + ' ' + Math.round(l.value) + '/' + l.max; }).join('；'), '部位生命': partStates };
        if (battle.enemyDef.animal !== true && victim['战斗档案'] && typeof victim['战斗档案'] === 'object') victim['战斗档案'].limbStates = partStates;
      }
    }
    return state;
  }

  function resultLabel(status) { return { victory: '胜利', defeat: '战败', fled: '成功撤离', active: '进行中' }[status] || status; }

  function formatReport(battle) {
    if (!battle) return '';
    var lines = ['【战斗记录 · 试炼场】', '对手：' + battle.enemy.name + '（' + battle.enemy.race + '）', '结果：' + resultLabel(battle.status) + (battle.lethal ? ' · 当场死亡' : '') + ' · 共 ' + battle.roundsPlayed + ' 回合', '', '战斗经过：（经历了一场战斗）'];
    if (battle.ally) lines.splice(2, 0, '助战同伴：' + battle.ally.name + '（' + battle.ally.title + '）');
    function afterline(unit) {
      return PART_ORDER.map(function(p) { var l = unit.limbs[p]; return displayPart(unit, p) + ' ' + Math.round(l.value) + '/' + l.max + (l.status === '正常' ? '' : '（' + l.status + '）'); }).join('；');
    }
    function thresholdOf(unit) { return Math.round(vitalCollapseThreshold(unit.attributes && unit.attributes['韧性']) * 100) / 100; }
    lines.push('', '战后状态：');
    lines.push('我方 · ' + battle.player.name + '：健康 ' + healthPercent(battle.player).toFixed(1) + '/100.0');
    lines.push(afterline(battle.player));
    lines.push('敌方 · ' + battle.enemy.name + '：健康 ' + healthPercent(battle.enemy).toFixed(1) + '/100.0');
    lines.push(afterline(battle.enemy));
    if (battle.ally) {
      lines.push('同伴状态：' + battle.ally.name + ' · 健康 ' + healthPercent(battle.ally).toFixed(1) + '/100.0');
      lines.push(afterline(battle.ally));
    }
    lines.push('重要部位昏迷线：我方 ' + thresholdOf(battle.player) + '；敌方 ' + thresholdOf(battle.enemy) + (battle.ally ? '；同伴 ' + thresholdOf(battle.ally) : '') + '（头部/躯干/腹部任何一处 ≤ 此值才昏迷；低于 −max 才死亡）');
    function staggerOf(unit) { return round2((unit.stagger && unit.stagger.threshold) || staggerThreshold(unit.attributes && unit.attributes['韧性'])); }
    lines.push('失衡阈值（韧性×0.52）：我方 ' + staggerOf(battle.player) + '；敌方 ' + staggerOf(battle.enemy) + (battle.ally ? '；同伴 ' + staggerOf(battle.ally) : '') + '（失衡判定=单次最终伤害+攻击方武器重量×' + TUNING.staggerWeightFactor + '，最高+' + TUNING.maxStaggerWeightBonus + '；达到阈值会跳过下一个完整回合；触发后 ' + TUNING.staggerImmunityRounds + ' 回合内免疫再次失衡）');
    lines.push('命中速度修正：攻击节奏与防御节奏按敏捷、当前有效攻防技能、武器/徒手需求力量、护甲与背包速度，以及按实际穿戴和携带物品自动计算的负重得到；节奏差×10个百分点，最高±8个百分点，加入命中后再限制到5%～95%。需求力量不足不直接扣命中；动物不参与。');
    return lines.join('\n');
  }

  return {
    VERSION: 'combat-prototype-0.1', PARTS: PART_ORDER.slice(), VITAL_PARTS: VITAL_PARTS.slice(),
    getLimbStatus: getLimbStatus, vitalCollapseThreshold: vitalCollapseThreshold, isPartDisabled: isPartDisabled, isDead: isDead, isDefeated: isDefeated, unitFromState: unitFromState, unitFromEnemy: unitFromEnemy, unitFromAllyDef: unitFromAllyDef, ensureWoundState: ensureWoundState,
    createBattle: createBattle, createBattleWithEnemyDef: createBattleWithEnemyDef, playerAction: playerAction, previewHitChance: previewHitChance, previewFleeChance: function(battle) { return Math.round(fleeChanceFor(battle) * 100); },
    applyOutcomeToState: applyOutcomeToState, formatReport: formatReport, resultLabel: resultLabel,
    healthPercent: healthPercent, TUNING: TUNING, AIM_PENALTY: AIM_PENALTY,
    rawDamageParts: rawDamageParts, rawMartialDamageParts: rawMartialDamageParts, armorDamageParts: armorDamageParts, damageResistanceFor: damageResistanceFor, weaponRecordOf: weaponRecordOf,
    weaponBleedMultiplier: weaponBleedMultiplier, staggerThreshold: staggerThreshold, weaponStaggerBonus: weaponStaggerBonus, staggerAttackPower: staggerAttackPower, resetStagger: resetStagger, ensureStagger: ensureStagger, isStaggerPending: isStaggerPending,
    speedTempoFor: speedTempoFor, speedTempoProfile: speedTempoProfile, speedHitDetails: speedHitDetails,
    encumbranceForUnit: encumbranceForUnit, armorCombatSpeedProduct: armorCombatSpeedProduct,
    hitChanceFor: hitChanceFor, hitChanceDetails: hitChanceDetails, isUnarmedUnit: isUnarmedUnit, martialMovesForUnit: martialMovesForUnit,
    armorRecoilProfile: armorRecoilProfile, fistInjuryMultiplierFor: fistInjuryMultiplierFor, martialRecoilFor: martialRecoilFor
  };
});
