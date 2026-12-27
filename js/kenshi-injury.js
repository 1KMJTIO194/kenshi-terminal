/* =================================================================================
   KenshiInjury — effective attribute/skill penalties from current part health.

   Numeric source: MeitouClient docs/game/character-stats.md (commit ce485d0),
   "Effective stats: injuries and hunger", plus the in-game verification report
   https://github.com/VlcekM/MeitouClient/issues/46 (Kenshi 1.0.65/1.0.68).
     H = lerp(h0, 1, clamp(hunger-1, 0, 1))
     L = lerp(l0, 1, limbFractionAggregate)
     effective factor = clamp(lerp(f0, 1, H * L), 0, 1)
   The stored stat is never changed; these are read-time multipliers only.
   This project approximates hunger on its 0..250 bar as clamp((hunger-100)/100,0,1),
   matching KenshiNutrition's published table. Pain p0/stun extras are not modelled.
   ================================================================================= */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KenshiInjury = factory();
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';
  var VERSION = 'injury-stats-0.1';
  var SOURCE = {
    doc: 'https://github.com/VlcekM/MeitouClient/blob/ce485d04ac66a1e2f9db2e9252047319ae388dba/docs/game/character-stats.md',
    verification: 'https://github.com/VlcekM/MeitouClient/issues/46',
    gameVersion: 'Kenshi 1.0.68 reference / 1.0.65 in-game checks'
  };
  // aggregate: A = best arm fraction, T = lowest torso (躯干/腹部) fraction, Hd = head fraction.
  // armTorso=A×T; arms=A; head=Hd; armHead=A×Hd.
  // h0/l0/f0 come from the effective-stat table; only structurally verified groups are listed.
  var RULES = {
    '力量': { aggregate: 'armTorso', h0: 0, l0: 0.75, f0: 0.10 },
    '敏捷': { aggregate: 'armTorso', h0: 0.70, l0: 0, f0: 0.40 },
    '感知': { aggregate: 'head', h0: 0.60, l0: 0.50, f0: 0.33 },
    '近战攻击': { aggregate: 'armTorso', h0: 0.75, l0: 0, f0: 0.70 },
    '近战防御': { aggregate: 'armHead', h0: 0.75, l0: 0, f0: 0.80 },
    '武术': { aggregate: 'armTorso', h0: 0.75, l0: 0, f0: 0.70 },
    '科学': { aggregate: 'head', h0: 0.60, l0: 0.40, f0: 0.25 },
    '机器人学': { aggregate: 'head', h0: 0.60, l0: 0.40, f0: 0.25 },
    '烹饪': { aggregate: 'head', h0: 0.60, l0: 0.40, f0: 0.25 },
    '战地医生': { aggregate: 'head', h0: 0.60, l0: 0.40, f0: 0.25 },
    '炮塔': { aggregate: 'head', h0: 0.60, l0: 0.40, f0: 0.25 },
    '十字弩': { aggregate: 'head', h0: 0.60, l0: 0.40, f0: 0.25 },
    '偷窃': { aggregate: 'arms', h0: 0.75, l0: 0.40, f0: 0.25 },
    '开锁': { aggregate: 'arms', h0: 0.75, l0: 0.40, f0: 0.25 },
    '潜行': { aggregate: 'arms', h0: 0.90, l0: 0.90, f0: 0.80 },
    '游泳': { aggregate: 'armTorso', h0: 0.50, l0: 0, f0: 0.01 },
    '劳动': { aggregate: 'armTorso', h0: 0.50, l0: 0, f0: 0.25 },
    '工程师': { aggregate: 'armTorso', h0: 0.50, l0: 0, f0: 0.25 },
    '武器工匠': { aggregate: 'armTorso', h0: 0.50, l0: 0, f0: 0.25 },
    '盔甲工匠': { aggregate: 'armTorso', h0: 0.50, l0: 0, f0: 0.25 },
    '十字弩工匠': { aggregate: 'armTorso', h0: 0.50, l0: 0, f0: 0.25 },
    '耕作': { aggregate: 'armTorso', h0: 0.50, l0: 0, f0: 0.25 }
  };
  function num(v, fallback) { var n = Number(v); return Number.isFinite(n) ? n : fallback; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function round4(v) { return Math.round(v * 10000) / 10000; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  function limbsOf(source) { return source && (source.limbs || source['身体部位状态']) || null; }
  /** Raw current health fractions, negative values are deliberately not clamped (per game function). */
  function fractions(source) {
    var limbs = limbsOf(source);
    function frac(part) {
      var p = limbs && limbs[part];
      if (!p) return 1;
      var max = num(p.max, 100), value = num(p.value, max);
      return max > 0 ? value / max : 1;
    }
    return { head: frac('头部'), bestArm: Math.max(frac('左臂'), frac('右臂')), torso: Math.min(frac('躯干'), frac('腹部')), leftArm: frac('左臂'), rightArm: frac('右臂'), chest: frac('躯干'), stomach: frac('腹部') };
  }
  function aggregate(kind, frac) {
    if (kind === 'head') return frac.head;
    if (kind === 'arms') return frac.bestArm;
    if (kind === 'armHead') return frac.bestArm * frac.head;
    return frac.bestArm * frac.torso; // armTorso
  }
  function hungerOf(source, hungerOverride) {
    if (hungerOverride !== undefined && hungerOverride !== null && Number.isFinite(Number(hungerOverride))) return Number(hungerOverride);
    if (source && typeof source === 'object' && source['生命状态']) {
      var raw = source['生命状态']['饱食度'];
      if (typeof raw === 'string') raw = raw.split('/')[0];
      if (Number.isFinite(Number(raw))) return Number(raw);
    }
    if (source && typeof source === 'object' && source.hunger !== undefined && Number.isFinite(Number(source.hunger))) return Number(source.hunger);
    return 250;
  }
  function hasRule(name) { return Object.prototype.hasOwnProperty.call(RULES, name); }
  function hungerOnlyFactor(name, sourceOrHunger) {
    var rule = RULES[name]; if (!rule) return 1;
    var hunger = typeof sourceOrHunger === 'number' ? sourceOrHunger : hungerOf(sourceOrHunger);
    var t = clamp((hunger - 100) / 100, 0, 1);
    var H = lerp(rule.h0, 1, t);
    return clamp(lerp(rule.f0, 1, H), 0, 1);
  }
  /** Full official-style factor including current injuries AND hunger. */
  function factor(name, source, hungerOverride) {
    var rule = RULES[name]; if (!rule) return 1;
    var frac = fractions(source);
    var limb = aggregate(rule.aggregate, frac);
    var L = lerp(rule.l0, 1, limb);
    var hunger = hungerOf(source, hungerOverride);
    var t = clamp((hunger - 100) / 100, 0, 1);
    var H = lerp(rule.h0, 1, t);
    return clamp(lerp(rule.f0, 1, H * L), 0, 1);
  }
  /** Ratio of the full factor to the same hunger with no injuries (1 for unaffected stats). */
  function adjustmentFactor(name, source, hungerOverride) {
    if (!RULES[name]) return 1;
    var noInjury = hungerOnlyFactor(name, hungerOverride !== undefined ? hungerOverride : hungerOf(source));
    if (!(noInjury > 0)) return 1;
    return factor(name, source, hungerOverride) / noInjury;
  }
  function factorMap(source, hungerOverride) {
    var out = {};
    Object.keys(RULES).forEach(function(name) { out[name] = round4(factor(name, source, hungerOverride)); });
    return out;
  }
  function adjustmentMap(source, hungerOverride) {
    var out = {};
    Object.keys(RULES).forEach(function(name) { var f = adjustmentFactor(name, source, hungerOverride); if (Math.abs(f - 1) > 0.00005) out[name] = round4(f); });
    return out;
  }
  return { VERSION: VERSION, SOURCE: SOURCE, RULES: RULES, hasRule: hasRule, fractions: fractions, factor: factor, hungerOnlyFactor: hungerOnlyFactor, adjustmentFactor: adjustmentFactor, factorMap: factorMap, adjustmentMap: adjustmentMap, hungerOf: hungerOf };
});
