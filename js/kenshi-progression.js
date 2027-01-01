/* =================================================================================
   KenshiProgression v0.2 — event-driven combat XP from a resolved local battle.

   Research basis (retrieved 2026-12-27):
   - kenshi.zone/zh-CN/skills-stats (Chinese data-mined guide, edited 2026-12-24)
     B = global XP multiplier 3 × 0.25 × 0.1 = 0.075 (default settings, damage ×1.0).
     XP per action = B × event coefficient × stronger-opponent factor × race
                     × damage multiplier × ((101 − current level) / 101)^2.
     Hit: attack 1, weapon skill 1, dexterity = non-blunt ratio (unarmed 1).
     Blocked: attack 0.5, weapon skill 0.4, dexterity 0.5 × ratio.
     Hit while defending armed: melee defence 2.0; unarmed trains Dodge instead.
     Successful block: melee defence 0.25, weapon skill 0.1.
     Toughness when hit: 1.33 × damage-vs-toughness tier (the older supplied
     threshold rule: +10 → ×2, +50 → ×6, otherwise ×0.1).
     Strength is independent of opponent strength: B × 0.55 × (0.1 + (combat
     weight − strength) / 20), clamped 0.1..1.1. Full on own hit/blocked/miss;
     own block ×0.4; struck ×0.1; unarmed uses (1 − load freedom).
   - Schema 3 represents the official single continuous skill number as
     value + xp/100. A whole level is always 100 progress points; the slowdown
     comes ONLY from ((101 − current continuous skill)/101)^2 applied per gain.
     xpScale=100 simply expresses the level-unit formula in percentage points:
     with B=0.075 a coefficient-1, equal-skill hit at level 0 is 7.5 points.
     This reproduces the supplied table: 148 hits to Lv10, 1,320 to Lv50,
     11,018 to Lv90 (our rounded simulation: 148 / 1,320 / 11,016).
   - The guide's coefficients are data-mined community findings, not an official
     balance statement. Unknown interactions are not invented.
   - v0.128: continuous/time-based XP follows the guide's separate time formula
     gain = 0.02 × dt × 0.75 × rate × race × decay, where 0.02 is in LEVEL
     units; the local schema stores one level as 100 percentage points, so
     the raw value must also be multiplied by xpScale (100). The original clock
     runs 1200/11 real seconds per game hour at 1x (one game minute = 20/11
     dt-seconds), so at level 1 a full-speed unencumbered runner gains about
     2.0% of a level per game minute. Athletics rate = encumbrance freedom ×
     0.5 × (1.5 above 80% of run speed); local map arrival is fixed as
     full-speed sprint in app.js and still multiplied by encumbrance freedom.
   ================================================================================= */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./kenshi-skills.js'), require('./kenshi-combat-data.js'));
  else root.KenshiProgression = factory(root.KenshiSkills, root.KenshiCombatData);
})(typeof self !== 'undefined' ? self : this, function(Skills, Data) {
  'use strict';
  if (!Skills || !Data) throw new Error('KenshiProgression requires KenshiSkills and KenshiCombatData');

  var VERSION = 'progression-source-0.5';
  var TUNING = {
    xpBase: 0.075,
    xpScale: 100, // xp stores percentage points of one level (skill value = value + xp/100)
    timeXpConstant: 0.02,
    timeXpGainMultiplier: 0.75, // global exp gain multiplier 3 × 0.25
    gameDtSecondsPerMinute: 20 / 11, // 1200/11 real seconds per game hour at 1x
    athleticsBaseRate: 0.5,
    athleticsFullSpeedMultiplier: 1.5, // local arrival always counts as full-speed sprint
    damageMultiplier: 1.0,
    maxSingleGainBeforeDecay: 20,
    strengthMultiplier: 0.55,
    strengthBlockFactor: 0.4,
    strengthStruckFactor: 0.1,
    toughnessBase: 1.33,
    meleeDefenseBlocked: 0.25,
    meleeDefenseHitTaken: 2.0,
    dodgeSuccess: 0.4,
    dodgeHitTaken: 2.0,
    weaponSkillBlocked: 0.1,
    dexterityBlocked: 0.5
  };
  function num(v, f) { var n = Number(v); return Number.isFinite(n) ? n : f; }
  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function round6(v) { return Math.round(v * 1000000) / 1000000; }
  /** The authoritative continuous skill number used by the decay formula. */
  function currentSkillValue(entry) { return num(entry && entry.value, 1) + num(entry && entry.xp, 0) / TUNING.xpScale; }

  /** (101 − level)^2 / 101^2 — the researched per-action diminishing return. */
  function levelMultiplier(level) { var remain = 101 - num(level, 1); return Math.max(0, remain / 101) * Math.max(0, remain / 101); }

  /**
   * Stronger Opponent Logic from the data-mined guide:
   * own higher: 1 − gap/25; own lower: 1 + gap/10; clamp 0.1..6.
   * (Equivalent to the older +0.1x per level below / −0.04x per level above table.)
   */
  function relativeFactor(own, opp) {
    own = num(own, 1); opp = num(opp, 1);
    if (own > opp) return Math.max(0.1, 1 - (own - opp) / 25);
    if (own < opp) return Math.min(6, 1 + (opp - own) / 10);
    return 1;
  }

  function parseWeightState(text) {
    var m = String(text || '').match(/([0-9]+(?:\.[0-9]+)?)\s*\/\s*([0-9]+(?:\.[0-9]+)?)/);
    if (!m) return { current: 0, max: 0, rate: 0, freedom: 1 };
    var cur = Number(m[1]), max = Number(m[2]);
    var rate = max > 0 ? clamp(cur / max, 0, 1) : 0;
    // Encumbrance freedom from the guide: (limit − 0.05×carried)/(0.95×carried), clamp 0..1.
    var freedom = cur > 0 ? clamp((max - 0.05 * cur) / (0.95 * cur), 0, 1) : 1;
    return { current: cur, max: max, rate: rate, freedom: freedom };
  }
  function parseLoadRate(text) { return parseWeightState(text).rate; }
  function parseLoadFreedom(text) { return parseWeightState(text).freedom; }
  function asUnitSkill(battle, which, name) { var u = which === 'enemy' ? battle.enemy : battle.player; return u && u.skills ? num(u.skills[name], 1) : 1; }
  function isUnarmed(unit, weapon) { return !weapon || weapon.id === 'unarmed' || !weapon.slug || unit.weaponName === '赤手空拳'; }
  function strengthCoefficient(unit, weapon, unarmed, loadFreedom) {
    if (unarmed) return clamp(1 - num(loadFreedom, 1), 0, 1);
    var strength = num(unit.attributes && unit.attributes['力量'], 1);
    var combatWeight = Math.max(num(weapon.blunt, 0) * 40, num(weapon.weight, 0));
    return clamp(0.1 + (combatWeight - strength) / 20, 0.1, 1.1);
  }

  /** Add XP after the researched race, level and global-scale multipliers. Mutates cloned state only. */
  function addXp(nextState, skillName, rawAmount, race, totals, levelUps) {
    if (!(rawAmount > 0)) return;
    var entry = Skills.findSkill(nextState, skillName);
    if (!entry) return;
    if (num(entry.value, 1) >= 100) { entry.value = 100; entry.xp = 0; return; }
    var raceMult = Skills.getRaceXpMultiplier(race, skillName);
    var beforeDecay = rawAmount * raceMult * TUNING.damageMultiplier;
    // Guide: entire gain is dropped if the raw gain exceeds 20 level-units BEFORE
    // the level multiplier. Our xp is in percentage points, so 20 units = 2000 points.
    if (beforeDecay > TUNING.maxSingleGainBeforeDecay * TUNING.xpScale) return;
    var level = currentSkillValue(entry);
    var actual = round6(beforeDecay * levelMultiplier(level));
    if (!(actual > 0)) return;
    entry.xp = Math.max(0, num(entry.xp, 0));
    entry.xp = round6(entry.xp + actual);
    var req = Skills.requiredXP(entry.value);
    while (entry.value < 100 && entry.xp >= req) {
      entry.xp = round6(entry.xp - req); entry.value += 1;
      levelUps.push({ skill: skillName, from: entry.value - 1, to: entry.value });
      req = Skills.requiredXP(entry.value);
    }
    if (entry.value >= 100) { entry.value = 100; entry.xp = 0; }
    totals[skillName] = round6((totals[skillName] || 0) + actual);
  }

  /**
   * Apply XP for the player's performance in a resolved battle.
   * Pure with respect to inputState and battle. Returns {ok,state,awards,levelUps,summary}.
   * All failed attacks in this prototype's binary avoid/block resolution use the guide's
   * "blocked" row; there is no separate whiff animation/event in the local engine.
   */
  function applyBattleXP(inputState, battle) {
    if (!battle || !battle.player || !Array.isArray(battle.log)) return { ok: false, error: '缺少已结算的战斗记录' };
    var next = Skills.migrateState(inputState || {});
    var race = (next['角色信息'] && next['角色信息']['种族']) || battle.player.race || '';
    var totals = {}, levelUps = [];
    var player = battle.player, enemy = battle.enemy;
    var weapon = player.weaponRecord || Data.getWeapon(player.weaponName);
    var unarmed = isUnarmed(player, weapon);
    var toughnessLevel = num(player.attributes && player.attributes['韧性'], 1);
    var load = parseWeightState(next['生命状态'] && next['生命状态']['负重状态']);
    var strengthCoeff = strengthCoefficient(player, weapon, unarmed, load.freedom);
    var weaponSkillName = unarmed ? '' : (weapon.weaponSkill || Skills.weaponSkillForSlug(weapon.slug));
    var weaponSkillValue = unarmed ? 0 : asUnitSkill(battle, 'player', '武器技能');
    var enemyWeapon = enemy ? (enemy.weaponRecord || Data.getWeapon(enemy.weaponName)) : null;
    var enemyUnarmed = enemy ? isUnarmed(enemy, enemyWeapon) : false;
    var enemyOffense = enemyUnarmed ? asUnitSkill(battle, 'enemy', '武术') : asUnitSkill(battle, 'enemy', '近战攻击');
    // Original rule: animals never dodge; Martial Arts XP vs an animal compares against
    // its Melee Defence. Humanoid unarmed opponents still use their Martial Arts skill.
    var enemyDefense = enemy && enemy.animal === true ? asUnitSkill(battle, 'enemy', '近战防御') : (enemyUnarmed ? asUnitSkill(battle, 'enemy', '武术') : asUnitSkill(battle, 'enemy', '近战防御'));
    var playerDefense = unarmed ? asUnitSkill(battle, 'player', '闪避') : asUnitSkill(battle, 'player', '近战防御');
    var playerAttack = unarmed ? asUnitSkill(battle, 'player', '武术') : asUnitSkill(battle, 'player', '近战攻击');
    var cut = num(weapon.cut, 0), pierce = num(weapon.pierce, 0), blunt = num(weapon.blunt, 0);
    var cutRatio = unarmed ? 1 : ((cut + pierce) / Math.max(0.000001, cut + blunt + pierce));
    var B = TUNING.xpBase * TUNING.xpScale;

    battle.log.forEach(function(entry) {
      if (!entry || (entry.kind !== 'attack' && entry.kind !== 'power')) return;
      if (entry.actor === 'player') {
        var hit = !!entry.hit;
        var solOffense = relativeFactor(playerAttack, enemyDefense);
        // Offensive skill: 1 × B on a hit, 0.5 × B on a failed/blocked swing.
        addXp(next, unarmed ? '武术' : '近战攻击', B * (hit ? 1 : 0.5) * solOffense, race, totals, levelUps);
        if (!unarmed && weaponSkillName) {
          // Weapon-category skill is chosen by the equipped weapon type (武士刀/军刀/砍刀/重型武器/钝器/长柄刀).
          var solWeapon = relativeFactor(weaponSkillValue, enemyDefense);
          addXp(next, weaponSkillName, B * (hit ? 1 : 0.4) * solWeapon, race, totals, levelUps);
        }
        // Dexterity: hit uses non-blunt ratio; blocked = 0.5 × ratio; unarmed ratio = 1.
        if (hit || entry.blocked) addXp(next, '敏捷', B * (hit ? 1 : TUNING.dexterityBlocked) * cutRatio * solOffense, race, totals, levelUps);
        // Strength is independent of SOL: full for own hit or failed swing.
        addXp(next, '力量', B * TUNING.strengthMultiplier * strengthCoeff, race, totals, levelUps);
      } else if (entry.actor === 'enemy' && entry.defender === 'player') {
        // Defensive skill: successful evade/block trains small; being struck trains 2×B.
        var solDefense = relativeFactor(playerDefense, enemyOffense);
        if (unarmed) {
          if (entry.hit) addXp(next, '躲闪', B * TUNING.dodgeHitTaken * solDefense, race, totals, levelUps);
          else addXp(next, '躲闪', B * TUNING.dodgeSuccess * load.freedom * solDefense, race, totals, levelUps);
        } else if (entry.hit) {
          addXp(next, '近战防御', B * TUNING.meleeDefenseHitTaken * solDefense, race, totals, levelUps);
        } else {
          addXp(next, '近战防御', B * TUNING.meleeDefenseBlocked * solDefense, race, totals, levelUps);
          if (weaponSkillName) addXp(next, weaponSkillName, B * TUNING.weaponSkillBlocked * relativeFactor(weaponSkillValue, enemyOffense), race, totals, levelUps);
        }
        // Strength: struck ×0.1, successfully armed block ×0.4; no SOL.
        if (entry.hit) addXp(next, '力量', B * TUNING.strengthMultiplier * strengthCoeff * TUNING.strengthStruckFactor, race, totals, levelUps);
        else if (!unarmed) addXp(next, '力量', B * TUNING.strengthMultiplier * strengthCoeff * TUNING.strengthBlockFactor, race, totals, levelUps);
        // Toughness: only real damage, multiplied by the damage-vs-toughness tier and SOL.
        var damage = num(entry.damage, 0);
        if (entry.hit && damage > 0) {
          var diff = damage - toughnessLevel;
          var tFactor = diff >= 50 ? 6 : (diff >= 10 ? 2 : 0.1);
          addXp(next, '韧性', B * TUNING.toughnessBase * tFactor * relativeFactor(toughnessLevel, enemyOffense), race, totals, levelUps);
        }
      }
    });

    var awards = Object.keys(totals).map(function(skill) { return { skill: skill, amount: totals[skill] }; }).sort(function(a, b) { return b.amount - a.amount || a.skill.localeCompare(b.skill, 'zh-CN'); });
    var fmt = function(v) { return v >= 0.1 ? v.toFixed(2) : v.toFixed(3); };
    var summary = awards.length ? awards.map(function(a) { return a.skill + ' +' + fmt(a.amount); }).join('、') : '无技能经验';
    if (levelUps.length) summary += '；升级：' + levelUps.map(function(u) { return u.skill + ' ' + u.from + '→' + u.to; }).join('、');
    return { ok: true, state: next, awards: awards, levelUps: levelUps, summary: summary };
  }

  /**
   * Apply one non-combat event using the same schema-v3 100-point bar and
   * ((101 − continuous skill)/101)^2 decay. `coefficient` is the data-mined
   * event multiplier relative to B (e.g. lockpick success 1.2, failure 0.24;
   * assassination success 1.5, failure 4.5); raw value is B × coefficient.
   */
  function applyEventXp(inputState, skillName, coefficient, options) {
    options = options || {};
    var next = Skills.migrateState(inputState || {});
    var race = (next['角色信息'] && next['角色信息']['种族']) || options.race || '';
    var totals = {}, levelUps = [];
    var coeff = num(coefficient, 0) * num(options.multiplier, 1);
    var B = TUNING.xpBase * TUNING.xpScale;
    addXp(next, skillName, B * coeff, race, totals, levelUps);
    var awards = Object.keys(totals).map(function(skill) { return { skill: skill, amount: totals[skill] }; });
    return { ok: true, state: next, awards: awards, levelUps: levelUps };
  }

  /**
   * Apply continuous/time-based XP in whole game-minute steps. Per minute:
   *   raw = 0.02 × (20/11) × 0.75 × xpScale × rate × race × decay
   * The 0.02 constant is in level units; xpScale=100 converts it to the local
   * 100-points-per-level bar. At level 1, full-speed unencumbered running
   * gains about 2.0 percentage points (2%) per game minute.
   * Level decay is recalculated after every minute, so long journeys that level
   * up mid-way use the lower decay for later minutes. `rate` is the original
   * per-skill rate (for Athletics: freedom × 0.5 × 1.5 at full speed).
   */
  function applyTimedXp(inputState, skillName, minutes, rate, options) {
    options = options || {};
    var next = Skills.migrateState(inputState || {});
    var race = (next['角色信息'] && next['角色信息']['种族']) || options.race || '';
    var totals = {}, levelUps = [];
    var totalMinutes = Math.max(0, num(minutes, 0));
    var rawPerMinute = TUNING.timeXpConstant * TUNING.gameDtSecondsPerMinute *
      TUNING.timeXpGainMultiplier * TUNING.xpScale * num(rate, 0) * num(options.multiplier, 1);
    if (rawPerMinute > 0 && totalMinutes > 0) {
      var whole = Math.floor(totalMinutes + 1e-9);
      for (var i = 0; i < whole; i++) addXp(next, skillName, rawPerMinute, race, totals, levelUps);
      var fraction = totalMinutes - whole;
      if (fraction > 1e-9) addXp(next, skillName, rawPerMinute * fraction, race, totals, levelUps);
    }
    var awards = Object.keys(totals).map(function(skill) { return { skill: skill, amount: totals[skill] }; });
    return { ok: true, state: next, awards: awards, levelUps: levelUps };
  }

  return { VERSION: VERSION, TUNING: TUNING, levelMultiplier: levelMultiplier, relativeFactor: relativeFactor,
    currentSkillValue: currentSkillValue, parseLoadRate: parseLoadRate, parseLoadFreedom: parseLoadFreedom, strengthCoefficient: strengthCoefficient, applyBattleXP: applyBattleXP, applyEventXp: applyEventXp, applyTimedXp: applyTimedXp };
});
