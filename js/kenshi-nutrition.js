/* =================================================================================
   KenshiNutrition — hunger-derived penalties, fainting risk and starvation.

   Primary numeric reference: kenshi.zone/en/hunger-food (Hunger and Food,
   data/formulas section; retrieved 2026-12-27) and the user-provided
   保持健康 guide. Thresholds used by this app's existing 250-point player bar:
   >= 200 normal; < 200 营养不良; < 100 worst malnutrition/starving; 0 hunger = death.

   Stat penalty formula from the reference:
     t = clamp((hunger - 100) / 100, 0, 1)
     m = a + (1 - a) * t
     remaining factor = b + (1 - b) * m
   where a/b are the "hunger factor / floor" columns of the published table.
   At hunger 200 t=1 => factor 1; below 100 t=0 => b+(1-b)*a ("what's left").

   Fatigue/hunger tick is narrative/time driven in this app. The module does not
   secretly drain 饱食度; it derives the status from current hunger and can adjudicate
   fainting when the narrative advances 角色信息.时间. Fainting threshold uses the
   published 100 - (10 + 75*toughness/100) = 90 - 0.75*toughness (0→90,100→15).
   For our local discrete-time adjudication, the blackout check interval tightens
   from 40 minutes near the threshold to 10 minutes near hunger 0 (user: more
   frequent as hunger falls); probability over elapsed minutes is
   1 - (1 - 1/interval)^minutes. This interval/roll rule is a local implementation
   choice, not an official published probability.
   ================================================================================= */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KenshiNutrition = factory();
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';
  var VERSION = 'nutrition-prototype-0.1';
  var THRESHOLDS = { malnutrition: 200, starving: 100, death: 0 };
  // name: [a (hunger factor), b (floor)] from kenshi.zone Hunger and Food § Stat penalties.
  var PENALTIES = {
    '力量': [0, 0.10], '敏捷': [0.70, 0.40], '感知': [0.60, 0.33],
    '近战攻击': [0.75, 0.70], '武术': [0.75, 0.70], '近战防御': [0.75, 0.80],
    '潜行': [0.90, 0.80], '暗杀': [1, 0.50],
    '偷窃': [0.75, 0.25], '开锁': [0.75, 0.25],
    '奔跑': [0.70, 0.50], '游泳': [0.50, 0.01],
    '科学': [0.60, 0.25], '机器人学': [0.60, 0.25], '烹饪': [0.60, 0.25], '战地医生': [0.60, 0.25],
    '炮塔': [0.60, 0.25], '十字弩': [0.60, 0.25], '精准射击': [0.60, 0.25],
    '劳动': [0.50, 0.25], '工程师': [0.50, 0.25], '武器工匠': [0.50, 0.25], '盔甲工匠': [0.50, 0.25], '十字弩工匠': [0.50, 0.25], '耕作': [0.50, 0.25]
  };
  var BLACKOUT_TOKEN = '饥饿晕倒';
  var BLACKOUT_EFFECT_PREFIX = '饥饿晕厥：';
  function num(v, fallback) { var n = Number(v); return Number.isFinite(n) ? n : fallback; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function round4(v) { return Math.round(v * 10000) / 10000; }
  function parseFraction(value, fallback) {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    var p = String(value === undefined || value === null ? '' : value).split('/');
    var cur = parseFloat(p[0]);
    if (!Number.isFinite(cur)) return fallback === undefined ? 250 : fallback;
    return cur;
  }
  function hungerOf(state) {
    if (typeof state === 'number') return num(state, 250);
    var v = state && state['生命状态'] && state['生命状态']['饱食度'];
    return parseFraction(v, 250);
  }
  function toughnessOf(state) {
    var a = state && state['属性与技能'] && state['属性与技能']['基础属性'] && state['属性与技能']['基础属性']['韧性'];
    if (typeof state === 'number' || state === null || state === undefined) return num(state, 1);
    return Math.max(0, num(a && a.value, 1));
  }
  /** Exact piecewise published multiplier for one attribute/skill name. */
  function penaltyFactor(name, hunger) {
    var ab = PENALTIES[name];
    if (!ab) return 1;
    var h = num(hunger, 250);
    if (h >= THRESHOLDS.malnutrition) return 1;
    var t = clamp((h - 100) / 100, 0, 1);
    var m = ab[0] + (1 - ab[0]) * t;
    return round4(ab[1] + (1 - ab[1]) * m);
  }
  function factorMap(hunger) {
    var out = {};
    Object.keys(PENALTIES).forEach(function(name) { var f = penaltyFactor(name, hunger); if (f !== 1) out[name] = f; });
    return out;
  }
  function statusOf(hunger) {
    var h = num(hunger, 250);
    if (h <= 0) return { key: 'dead', label: '饿死', malnourished: true, starving: true, dead: true };
    if (h < 100) return { key: 'starving', label: '严重营养不良', malnourished: true, starving: true, dead: false };
    if (h < 200) return { key: 'malnourished', label: '营养不良', malnourished: true, starving: false, dead: false };
    return { key: 'normal', label: '正常', malnourished: false, starving: false, dead: false };
  }
  /** Toughness-based hunger blackout threshold: 0→90, 25→71.25, 50→52.5, 100→15. */
  function blackoutThreshold(toughness) { return 90 - 0.75 * clamp(num(toughness, 1), 0, 100); }
  /** Local discrete-time check interval: shrinks from 40 min at threshold to 10 min near hunger 0. */
  function blackoutIntervalMinutes(hunger, toughness) {
    var h = num(hunger, 250), threshold = blackoutThreshold(toughness);
    if (h <= 0 || h >= threshold) return Infinity;
    var severity = clamp((threshold - h) / threshold, 0, 1);
    return 40 - 30 * severity;
  }
  function blackoutChance(hunger, toughness, minutes) {
    var h = num(hunger, 250), mins = Math.max(0, num(minutes, 0));
    var interval = blackoutIntervalMinutes(h, toughness);
    if (!Number.isFinite(interval) || mins <= 0) return 0;
    return round4(1 - Math.pow(1 - 1 / interval, mins));
  }
  function parseTimeMinutes(text) {
    var m = String(text || '').match(/(\d+)\s*年\s*(\d+)\s*月\s*(\d+)\s*日\s*(\d+)\s*[:：]\s*(\d+)/);
    if (!m) return null;
    return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5])) / 60000;
  }
  function addBodyToken(state, token) {
    var vit = state['生命状态'];
    var parts = String(vit['身体状态'] || '').split(/\s*[\/、，,]\s*/).map(function(x) { return x.trim(); }).filter(Boolean);
    if (parts.indexOf(token) === -1) parts.push(token);
    vit['身体状态'] = parts.join('/');
  }
  function removeBodyToken(state, token) {
    var vit = state['生命状态']; if (typeof vit['身体状态'] !== 'string') return;
    var parts = vit['身体状态'].split(/\s*[\/、，,]\s*/).map(function(x) { return x.trim(); }).filter(function(x) { return x && x !== token; });
    vit['身体状态'] = parts.length ? parts.join('/') : '正常';
  }
  /** Derived status only. Never revives an existing starvation death. */
  function ensureState(state) {
    if (!state || typeof state !== 'object') return state;
    if (!state['生命状态'] || typeof state['生命状态'] !== 'object') state['生命状态'] = {};
    var vit = state['生命状态'];
    var isSkeleton = state['角色信息'] && state['角色信息']['种族'] === '骨人';
    if (isSkeleton) { vit['营养状态'] = '无需进食'; return state; }
    if (vit['营养状态'] === '饿死') return state;
    var status = statusOf(hungerOf(state));
    vit['营养状态'] = status.label;
    if (status.dead) {
      vit['饿死'] = true;
      vit['营养状态'] = '饿死';
      addBodyToken(state, '饿死');
      vit['健康值'] = '0.0/100.0';
      if (!Array.isArray(state['当前状态效果'])) state['当前状态效果'] = [];
      if (!state['当前状态效果'].some(function(x) { return String(x).indexOf('饿死：') === 0; })) state['当前状态效果'].push('饿死：饥饿值归零，已无法靠进食救回');
    }
    return state;
  }
  /**
   * Adjudicate hunger/time after a non-silent MVU state update. Narrative still owns
   * how hunger points are spent (we do not double-drain them); elapsed game time only
   * decides whether a severely starved character passes out. Returns an event report.
   */
  function applyTimePassage(previous, next, options) {
    options = options || {};
    if (!next || !next['生命状态']) return { minutes: 0 };
    var vit = next['生命状态'];
    var h = hungerOf(next), toughness = toughnessOf(next);
    var ptime = parseTimeMinutes(previous && previous['角色信息'] && previous['角色信息']['时间']);
    var ntime = parseTimeMinutes(next['角色信息'] && next['角色信息']['时间']);
    var minutes = ptime !== null && ntime !== null ? ntime - ptime : 0;
    if (minutes < 0) minutes = 0;
    var threshold = blackoutThreshold(toughness);
    var result = { minutes: minutes, hunger: h, toughness: toughness, threshold: round4(threshold), malnourished: statusOf(h).malnourished, starving: statusOf(h).starving, dead: statusOf(h).dead, fainted: false, chance: 0 };
    if (vit['营养状态'] === '饿死' || statusOf(h).dead) { result.dead = true; return result; }
    // A new interval of narrative time lets the previous hunger-blackout episode end.
    // If still under the threshold it is rolled again below, so recurring episodes are possible.
    if (minutes > 0 && vit['身体状态'] && String(vit['身体状态']).indexOf(BLACKOUT_TOKEN) !== -1) {
      removeBodyToken(next, BLACKOUT_TOKEN);
      if (Array.isArray(next['当前状态效果'])) next['当前状态效果'] = next['当前状态效果'].filter(function(x) { return String(x).indexOf(BLACKOUT_EFFECT_PREFIX) !== 0; });
    }
    if (h >= threshold || minutes <= 0) return result;
    var chance = blackoutChance(h, toughness, minutes);
    var roll = options.roll !== undefined ? Number(options.roll) : Math.random();
    result.chance = chance; result.roll = roll;
    if (roll < chance) {
      result.fainted = true;
      addBodyToken(next, BLACKOUT_TOKEN);
      vit['营养状态'] = '严重营养不良';
      vit['饥饿晕倒次数'] = Math.max(0, Math.floor(num(vit['饥饿晕倒次数'], 0))) + 1;
      if (!Array.isArray(next['当前状态效果'])) next['当前状态效果'] = [];
      if (!next['当前状态效果'].some(function(x) { return String(x).indexOf(BLACKOUT_EFFECT_PREFIX) === 0; })) next['当前状态效果'].push('饥饿晕厥：因饥饿暂时昏倒，进食恢复到晕倒阈值以上后解除（本次检定 ' + Math.round(chance * 100) + '%）');
    }
    return result;
  }
  /** Clear the local hunger-blackout marker once food lifts hunger back to the threshold. */
  function clearBlackoutOnRecovery(state) {
    if (!state || !state['生命状态']) return state;
    var vit = state['生命状态']; if (vit['营养状态'] === '饿死') return state;
    if (hungerOf(state) >= blackoutThreshold(toughnessOf(state))) {
      removeBodyToken(state, BLACKOUT_TOKEN);
      if (Array.isArray(state['当前状态效果'])) state['当前状态效果'] = state['当前状态效果'].filter(function(x) { return String(x).indexOf(BLACKOUT_EFFECT_PREFIX) !== 0; });
    }
    return state;
  }
  /** Apply published hunger multipliers to a copy of a stats map (values already injury-adjusted). */
  function applyToValues(values, hunger) {
    var out = {};
    Object.keys(values || {}).forEach(function(k) { out[k] = round4(num(values[k], 0) * penaltyFactor(k, hunger)); });
    return out;
  }
  return { VERSION: VERSION, THRESHOLDS: THRESHOLDS, PENALTIES: PENALTIES, BLACKOUT_TOKEN: BLACKOUT_TOKEN,
    parseFraction: parseFraction, hungerOf: hungerOf, toughnessOf: toughnessOf, penaltyFactor: penaltyFactor, factorMap: factorMap, statusOf: statusOf,
    blackoutThreshold: blackoutThreshold, blackoutIntervalMinutes: blackoutIntervalMinutes, blackoutChance: blackoutChance, parseTimeMinutes: parseTimeMinutes,
    ensureState: ensureState, applyTimePassage: applyTimePassage, clearBlackoutOnRecovery: clearBlackoutOnRecovery, applyToValues: applyToValues };
});
