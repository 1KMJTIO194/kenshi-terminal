/* =================================================================================
   KenshiSkills — official-style granular skill schema v2 + legacy migration.
   Based on the user-provided E:\kenshi数据\kenshi角色数据.txt (2026-12-26).
   Old saves with 4 aggregate groups are migrated losslessly-ish to granular groups;
   original aggregate names 闪避/远程攻击/急救/科技知识/综合劳动 become aliases.
   ================================================================================= */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KenshiSkills = factory();
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';
  var VERSION = 'skills-schema-3';
  var XP_PER_LEVEL = 100;
  var GROUPS = [
    { key: '基础属性', label: '基础属性', skills: ['力量', '敏捷', '韧性', '感知', '智力', '魅力'] },
    { key: '战斗技能', label: '战斗技能', skills: ['近战攻击', '近战防御', '躲闪', '武术'] },
    { key: '武器技能', label: '武器技能', skills: ['武士刀', '军刀', '砍刀', '重型武器', '钝器', '长柄刀'] },
    { key: '远程技能', label: '远程技能', skills: ['炮塔', '十字弩', '精准射击'] },
    { key: '潜行技能', label: '潜行与偷窃技能', skills: ['潜行', '开锁', '偷窃', '暗杀'] },
    { key: '运动技能', label: '运动技能', skills: ['奔跑', '游泳'] },
    { key: '科学技能', label: '科学技能', skills: ['战地医生', '工程师', '机器人学', '科学'] },
    { key: '贸易技能', label: '贸易与加工技能', skills: ['武器工匠', '盔甲工匠', '十字弩工匠', '劳动', '耕作', '烹饪'] }
  ];
  var ALL_SKILLS = [];
  GROUPS.forEach(function(g) { g.skills.forEach(function(s) { ALL_SKILLS.push(s); }); });
  var ALIASES = { '闪避': '躲闪', '远程攻击': '十字弩', '急救': '战地医生', '科技知识': '科学', '综合劳动': '劳动' };

  var WEAPON_SKILL_BY_SLUG = {
    'guardless-katana': '武士刀', 'katana': '武士刀', 'ninja-blade': '武士刀', 'nodachi': '武士刀', 'topper': '武士刀', 'wakizashi': '武士刀',
    'desert-sabre': '军刀', 'foreign-sabre': '军刀', 'holed-sabre': '军刀', 'horse-chopper': '军刀', 'longsword': '军刀', 'ringed-sabre': '军刀',
    'combat-cleaver': '砍刀', 'flesh-cleaver': '砍刀', 'long-cleaver': '砍刀', 'moon-cleaver': '砍刀', 'paladins-cross': '砍刀', 'short-cleaver': '砍刀',
    'falling-sun': '重型武器', 'fragment-axe': '重型武器', 'plank': '重型武器',
    // 武器技能.txt also lists these unique heavy weapons; map them for future/snapshot imports.
    'exile-plank': '重型武器', 'bull-horn-axe': '重型武器',
    'heavy-jitte': '钝器', 'iron-club': '钝器', 'iron-stick': '钝器', 'jitte': '钝器', 'mercenary-club': '钝器', 'spiked-club': '钝器',
    'heavy-polearm': '长柄刀', 'naginata-katana': '长柄刀', 'naginata': '长柄刀', 'polearm': '长柄刀', 'staff': '长柄刀'
  };
  function weaponSkillForSlug(slug) { return WEAPON_SKILL_BY_SLUG[slug] || null; }

  // Race experience multipliers from the provided file. Missing entries default to 1.0.
  var RACE_XP = {
    '力量': { '绿原之子': 1, '焦土之子': 0.9, '沙克族': 1.1, '蜂巢族王子': 0.8, '蜂巢族工蜂': 0.8, '蜂巢族兵蜂': 1, '骨人': 1 },
    '敏捷': { '绿原之子': 1, '焦土之子': 1.1, '沙克族': 0.8, '蜂巢族王子': 1.2, '蜂巢族工蜂': 1.2, '蜂巢族兵蜂': 1, '骨人': 1 },
    '韧性': { '绿原之子': 1, '焦土之子': 1, '沙克族': 1.2, '蜂巢族王子': 1.2, '蜂巢族工蜂': 1.2, '蜂巢族兵蜂': 1.2, '骨人': 1 },
    '感知': { '绿原之子': 1, '焦土之子': 1, '沙克族': 1, '蜂巢族王子': 1.2, '蜂巢族工蜂': 1, '蜂巢族兵蜂': 0.8, '骨人': 1 },
    '近战攻击': { '绿原之子': 1, '焦土之子': 1, '沙克族': 1.2, '蜂巢族王子': 1, '蜂巢族工蜂': 1, '蜂巢族兵蜂': 1.2, '骨人': 1 },
    '躲闪': { '绿原之子': 1, '焦土之子': 1.2, '沙克族': 0.8, '蜂巢族王子': 1, '蜂巢族工蜂': 1, '蜂巢族兵蜂': 1, '骨人': 0.8 },
    '武术': { '绿原之子': 1, '焦土之子': 1, '沙克族': 1, '蜂巢族王子': 1, '蜂巢族工蜂': 1, '蜂巢族兵蜂': 1, '骨人': 1 },
    // Thievery skills — user-provided 偷窃技能.txt race multiplier tables.
    '潜行': { '绿原之子': 1, '焦土之子': 1.2, '沙克族': 0.8, '蜂巢族王子': 1.2, '蜂巢族工蜂': 1.2, '蜂巢族兵蜂': 1, '骨人': 0.8 },
    '开锁': { '绿原之子': 1, '焦土之子': 1, '沙克族': 1, '蜂巢族王子': 1.2, '蜂巢族工蜂': 1, '蜂巢族兵蜂': 1, '骨人': 1 },
    '偷窃': { '绿原之子': 1, '焦土之子': 1, '沙克族': 0.8, '蜂巢族王子': 1.2, '蜂巢族工蜂': 1.2, '蜂巢族兵蜂': 1, '骨人': 0.8 },
    '暗杀': { '绿原之子': 1, '焦土之子': 1, '沙克族': 1, '蜂巢族王子': 1, '蜂巢族工蜂': 1, '蜂巢族兵蜂': 1, '骨人': 1 },
    // Athletics race multipliers from kenshi.zone (1.0.68 data): Scorchlander,
    // Hive Prince and Hive Worker +20%; Shek −20%; Greenlander/Soldier/Skeleton 1.
    '奔跑': { '绿原之子': 1, '焦土之子': 1.2, '沙克族': 0.8, '蜂巢族王子': 1.2, '蜂巢族工蜂': 1.2, '蜂巢族兵蜂': 1, '骨人': 1 }
  };
  function getRaceXpMultiplier(race, skill) { return RACE_XP[skill] && RACE_XP[skill][race] !== undefined ? RACE_XP[skill][race] : 1; }

  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function makeEntry(v, fallback) { if (v && typeof v === 'object' && Number.isFinite(Number(v.value))) return { value: Number(v.value), xp: Number.isFinite(Number(v.xp)) ? Math.max(0, Number(v.xp)) : 0 }; return fallback ? { value: fallback.value, xp: fallback.xp } : { value: 1, xp: 0 }; }
  function round6(v) { return Math.round(v * 1000000) / 1000000; }
  function legacyRequiredXP(level) { var lv = Number(level) || 1; return lv <= 0 ? 100 : 100 * Math.pow(1.1, lv - 1); }
  /**
   * Keep xp between 0 and 100 points. 100 points = one whole skill level;
   * the displayed continuous skill number is value + xp/100.
   */
  function normalizeProgress(entry) {
    var e = makeEntry(entry);
    if (e.value < 0) e.value = 0;
    if (e.value >= 100) { e.value = 100; e.xp = 0; return e; }
    while (e.value < 100 && e.xp >= XP_PER_LEVEL) { e.xp = round6(e.xp - XP_PER_LEVEL); e.value += 1; }
    if (e.value >= 100) { e.value = 100; e.xp = 0; }
    e.xp = round6(e.xp);
    return e;
  }
  /** Old schema2 stored xp against 100×1.1^(level−1); preserve the level-progress fraction. */
  function legacyPointsToProgress(entry) {
    var e = makeEntry(entry);
    var fraction = e.value >= 100 ? 0 : e.xp / legacyRequiredXP(e.value);
    return normalizeProgress({ value: e.value, xp: fraction * XP_PER_LEVEL });
  }
  function upgradeV2(old) {
    var upgraded = { schemaVersion: 3 };
    GROUPS.forEach(function(g) {
      upgraded[g.key] = {};
      var src = old && old[g.key] && typeof old[g.key] === 'object' ? old[g.key] : {};
      g.skills.forEach(function(n) { upgraded[g.key][n] = legacyPointsToProgress(src[n]); });
    });
    return upgraded;
  }
  function groupFrom(old, groupKey, names) {
    var src = old && old[groupKey] && typeof old[groupKey] === 'object' ? old[groupKey] : {};
    var out = {};
    names.forEach(function(n) { out[n] = makeEntry(src[n]); });
    return out;
  }

  /** Idempotent migration; never mutates the input. Unknown extra legacy groups are not preserved. */
  function migrateState(input) {
    var state = clone(input || {});
    var old = state['属性与技能'];
    if (!old || typeof old !== 'object') return state;
    if (old.schemaVersion === 3) {
      // Repair missing fields while preserving v3 level-unit points (0..100).
      var repaired = { schemaVersion: 3 };
      GROUPS.forEach(function(g) { repaired[g.key] = {}; var existing = old[g.key] && typeof old[g.key] === 'object' ? old[g.key] : {}; g.skills.forEach(function(n) { repaired[g.key][n] = normalizeProgress(existing[n]); }); });
      state['属性与技能'] = repaired; return state;
    }
    if (old.schemaVersion === 2) { state['属性与技能'] = upgradeV2(old); return state; }
    var v2 = { schemaVersion: 2 };
    var basicsOld = old['基础属性'] || {};
    v2['基础属性'] = {};
    GROUPS[0].skills.forEach(function(n) { v2['基础属性'][n] = makeEntry(basicsOld[n]); });

    var combatOld = old['战斗技能'] || {};
    var rangedLegacy = combatOld['远程攻击'] || {};
    v2['战斗技能'] = {};
    ['近战攻击', '近战防御', '武术'].forEach(function(n) { v2['战斗技能'][n] = makeEntry(combatOld[n]); });
    v2['战斗技能']['躲闪'] = makeEntry(combatOld['躲闪'] || combatOld['闪避'] || makeEntry(combatOld['闪避']));
    // Weapons: use existing granular block if present, otherwise start at 1/0.
    v2['武器技能'] = groupFrom(old, '武器技能', GROUPS[2].skills);
    // Legacy aggregate 远程攻击 is copied to all three granular ranged skills for compatibility.
    v2['远程技能'] = {};
    GROUPS[3].skills.forEach(function(n) { v2['远程技能'][n] = makeEntry((old['远程技能'] && old['远程技能'][n]) || rangedLegacy); });
    v2['潜行技能'] = groupFrom(old, '潜行技能', GROUPS[4].skills);
    var survivalOld = old['生存与劳动技能'] || {};
    var athleticsOld = old['运动技能'] || {};
    v2['运动技能'] = {};
    v2['运动技能']['奔跑'] = makeEntry(athleticsOld['奔跑'] || survivalOld['奔跑']);
    v2['运动技能']['游泳'] = makeEntry(athleticsOld['游泳'] || survivalOld['游泳']);
    var scienceOld = old['科学技能'] || {};
    v2['科学技能'] = {};
    v2['科学技能']['战地医生'] = makeEntry(scienceOld['战地医生'] || survivalOld['急救']);
    v2['科学技能']['工程师'] = makeEntry(scienceOld['工程师']);
    v2['科学技能']['机器人学'] = makeEntry(scienceOld['机器人学']);
    v2['科学技能']['科学'] = makeEntry(scienceOld['科学'] || survivalOld['科技知识']);
    var tradeOld = old['贸易技能'] || {};
    v2['贸易技能'] = {};
    v2['贸易技能']['武器工匠'] = makeEntry(tradeOld['武器工匠']);
    v2['贸易技能']['盔甲工匠'] = makeEntry(tradeOld['盔甲工匠']);
    v2['贸易技能']['十字弩工匠'] = makeEntry(tradeOld['十字弩工匠']);
    v2['贸易技能']['劳动'] = makeEntry(tradeOld['劳动'] || survivalOld['综合劳动']);
    v2['贸易技能']['耕作'] = makeEntry(tradeOld['耕作']);
    v2['贸易技能']['烹饪'] = makeEntry(tradeOld['烹饪']);
    state['属性与技能'] = upgradeV2(v2);
    return state;
  }

  function findSkill(state, name) {
    var stats = state && state['属性与技能']; if (!stats) return null;
    var target = ALIASES[name] || name;
    for (var i = 0; i < GROUPS.length; i++) { var g = stats[GROUPS[i].key]; if (g && g[target] && typeof g[target] === 'object') return g[target]; }
    return null;
  }
  // A whole level is 100 progress points at every level. The slowing comes from
  // ((101−continuous skill)/101)^2 applied when XP is earned, not from a rising threshold.
  function requiredXP() { return XP_PER_LEVEL; }
  function cumulativeAmount(level) { var s = Math.max(0, Math.min(100, Number(level) || 0)); return 101 * s / (101 - s); }

  return { VERSION: VERSION, GROUPS: clone(GROUPS), ALL_SKILLS: ALL_SKILLS.slice(), ALIASES: clone(ALIASES), RACE_XP: clone(RACE_XP),
    WEAPON_SKILL_BY_SLUG: clone(WEAPON_SKILL_BY_SLUG), weaponSkillForSlug: weaponSkillForSlug, getRaceXpMultiplier: getRaceXpMultiplier,
    XP_PER_LEVEL: XP_PER_LEVEL, legacyRequiredXP: legacyRequiredXP, cumulativeAmount: cumulativeAmount,
    migrateState: migrateState, findSkill: findSkill, requiredXP: requiredXP };
});
