/* =================================================================================
   KenshiProgression — deterministic, event-driven skill XP from a resolved battle.
   Uses the official strength XP formula + race multipliers from kenshi-skills.js.
   The source excerpt does not provide absolute coefficients for most skills; the
   *_BASE values below are explicitly prototype estimates, not claimed official ones.
   The LLM must not double-award XP for events already written by this module.
   ================================================================================= */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./kenshi-skills.js'), require('./kenshi-combat-data.js'));
  else root.KenshiProgression = factory(root.KenshiSkills, root.KenshiCombatData);
})(typeof self !== 'undefined' ? self : this, function(Skills, Data) {
  'use strict';
  if (!Skills || !Data) throw new Error('KenshiProgression requires KenshiSkills and KenshiCombatData');
  // Prototype tuning for absolute base amounts not given in the supplied source excerpt.
  // Strength attack/block coefficients ARE from the provided file (0.055 / 0.022).
  var TUNING = {
    meleeAttackPerAttempt: 0.30,
    meleeDefensePerIncoming: 0.22,
    dodgePerIncoming: 0.25,
    weaponSkillPerAttack: 0.22,
    martialArtsPerAttack: 0.34,
    dexterityWeaponBase: 0.28,
    dexterityUnarmed: 0.32,
    toughnessBasePerHit: 0.24
  };
  function num(v, f) { var n = Number(v); return Number.isFinite(n) ? n : f; }
  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function round4(v) { return Math.round(v * 10000) / 10000; }
  function relativeFactor(own, opp) { own = num(own, 1); opp = num(opp, 1); if (own > opp) return Math.max(0.1, 1 - (own - opp) * 0.04); if (own < opp) return Math.min(6, 1 + (opp - own) * 0.10); return 1; }
  function parseLoadRate(text) { var m = String(text || '').match(/([0-9]+(?:\.[0-9]+)?)\s*\/\s*([0-9]+(?:\.[0-9]+)?)/); if (!m) return 0; var max = Number(m[2]); return max > 0 ? clamp(Number(m[1]) / max, 0, 1) : 0; }
  function asUnitSkill(battle, which, name) { var u = which === 'enemy' ? battle.enemy : battle.player; return u && u.skills ? num(u.skills[name], 1) : 1; }
  function isUnarmed(unit, weapon) { return !weapon || weapon.id === 'unarmed' || !weapon.slug || unit.weaponName === '赤手空拳'; }

  /** Add XP to one skill entry, iterating level-ups. Mutates only the cloned state passed in. */
  function addXp(nextState, skillName, amount, race, totals, levelUps) {
    if (!(amount > 0)) return;
    var entry = Skills.findSkill(nextState, skillName);
    if (!entry) return;
    var mult = Skills.getRaceXpMultiplier(race, skillName);
    var actual = amount * mult;
    if (!(actual > 0)) return;
    entry.value = num(entry.value, 1); entry.xp = Math.max(0, num(entry.xp, 0));
    entry.xp = round4(entry.xp + actual);
    var req = Skills.requiredXP(entry.value);
    while (entry.value < 100 && entry.xp >= req) {
      entry.xp = round4(entry.xp - req); entry.value += 1;
      levelUps.push({ skill: skillName, from: entry.value - 1, to: entry.value });
      req = Skills.requiredXP(entry.value);
    }
    if (entry.value >= 100) { entry.value = 100; entry.xp = 0; }
    totals[skillName] = round4((totals[skillName] || 0) + actual);
  }

  /**
   * Apply XP for the player's performance in a resolved battle.
   * Pure with respect to inputState and battle. Returns {ok,state,awards,levelUps,summary}.
   */
  function applyBattleXP(inputState, battle) {
    if (!battle || !battle.player || !Array.isArray(battle.log)) return { ok: false, error: '缺少已结算的战斗记录' };
    var next = Skills.migrateState(inputState || {});
    var race = (next['角色信息'] && next['角色信息']['种族']) || battle.player.race || '';
    var totals = {}, levelUps = [];
    var player = battle.player, enemy = battle.enemy;
    var weapon = Data.getWeapon(player.weaponName);
    var unarmed = isUnarmed(player, weapon);
    var strengthLevel = num(player.attributes && player.attributes['力量'], 1);
    var toughnessLevel = num(player.attributes && player.attributes['韧性'], 1);
    var req = num(weapon.strengthRequired, 0);
    var strengthCoeff = unarmed ? 0 : clamp(0.1 + (req - strengthLevel) / 20, 0.1, 1.1);
    var cutShare = num(weapon.cut, 0) / Math.max(0.0001, num(weapon.damage, 0));
    var enemyWeapon = enemy ? Data.getWeapon(enemy.weaponName) : null;
    var enemyUnarmed = enemy ? isUnarmed(enemy, enemyWeapon) : false;
    var enemyOffense = enemyUnarmed ? asUnitSkill(battle, 'enemy', '武术') : asUnitSkill(battle, 'enemy', '近战攻击');
    var enemyDefense = enemyUnarmed ? asUnitSkill(battle, 'enemy', '武术') : asUnitSkill(battle, 'enemy', '近战防御');
    var playerDefense = unarmed ? asUnitSkill(battle, 'player', '闪避') : asUnitSkill(battle, 'player', '近战防御');
    var playerAttack = unarmed ? asUnitSkill(battle, 'player', '武术') : asUnitSkill(battle, 'player', '近战攻击');
    var loadRate = parseLoadRate(next['生命状态'] && next['生命状态']['负重状态']);

    battle.log.forEach(function(entry) {
      if (!entry || (entry.kind !== 'attack' && entry.kind !== 'power')) return;
      if (entry.actor === 'player') {
        // Every actual attack attempt trains the attack skill; easier repeated fights train slower via relativeFactor.
        if (unarmed) {
          addXp(next, '武术', TUNING.martialArtsPerAttack * relativeFactor(playerAttack, enemyDefense), race, totals, levelUps);
          addXp(next, '敏捷', TUNING.dexterityUnarmed, race, totals, levelUps);
          addXp(next, '力量', 0.055 * loadRate, race, totals, levelUps); // official unarmed-strength coefficient × load ratio
        } else {
          addXp(next, '近战攻击', TUNING.meleeAttackPerAttempt * relativeFactor(playerAttack, enemyDefense), race, totals, levelUps);
          var wSkill = Skills.weaponSkillForSlug(weapon.slug);
          if (wSkill) addXp(next, wSkill, TUNING.weaponSkillPerAttack * relativeFactor(playerAttack, enemyDefense), race, totals, levelUps);
          addXp(next, '敏捷', TUNING.dexterityWeaponBase * (0.15 + 0.85 * cutShare), race, totals, levelUps);
          addXp(next, '力量', 0.055 * strengthCoeff, race, totals, levelUps); // official weapon-attack strength formula (one target)
        }
      } else if (entry.actor === 'enemy' && entry.defender === 'player') {
        // Incoming attacks: defensive skill learns from every attempt; weapon users also risk/learn strength when they stop the blow.
        addXp(next, unarmed ? '躲闪' : '近战防御', (unarmed ? TUNING.dodgePerIncoming : TUNING.meleeDefensePerIncoming) * relativeFactor(playerDefense, enemyOffense), race, totals, levelUps);
        if (!entry.hit && !unarmed) addXp(next, '力量', 0.022 * strengthCoeff, race, totals, levelUps); // official "block" strength coefficient
        var damage = num(entry.damage, 0);
        if (entry.hit && damage > 0) {
          var diff = damage - toughnessLevel;
          var tFactor = diff >= 50 ? 6 : (diff >= 10 ? 2 : 0.1);
          addXp(next, '韧性', TUNING.toughnessBasePerHit * tFactor, race, totals, levelUps);
        }
      }
    });

    var awards = Object.keys(totals).map(function(skill) { return { skill: skill, amount: totals[skill] }; }).sort(function(a, b) { return b.amount - a.amount || a.skill.localeCompare(b.skill, 'zh-CN'); });
    var summary = awards.length ? awards.map(function(a) { return a.skill + ' +' + a.amount.toFixed(2); }).join('、') : '无技能经验';
    if (levelUps.length) summary += '；升级：' + levelUps.map(function(u) { return u.skill + ' ' + u.from + '→' + u.to; }).join('、');
    return { ok: true, state: next, awards: awards, levelUps: levelUps, summary: summary };
  }

  return { VERSION: 'progression-prototype-0.1', TUNING: TUNING, relativeFactor: relativeFactor, applyBattleXP: applyBattleXP, parseLoadRate: parseLoadRate };
});
