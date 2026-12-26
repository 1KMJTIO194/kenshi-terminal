/* =================================================================================
   KenshiLimbs — robot-limb catalog, state slots and effective-modifier helpers.
   Names/stats follow the user-provided wiki list and mattresspad/kenshi-wiki
   robot-limbs.md at commit 83abc179fafa63b826d7f2662c4a18a134a9e6c1 (revision 95418).
   The table values are Masterwork-grade. Unarmed Damage Bonus is recorded but not
   applied: the wiki notes it does nothing in v1.0.68.
   ================================================================================= */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KenshiLimbs = factory();
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';
  var VERSION = 'robot-limbs-0.1';
  var SLOTS = ['左臂', '右臂', '左腿', '右腿'];
  var SOURCE = { repo: 'https://github.com/mattresspad/kenshi-wiki', commit: '83abc179fafa63b826d7f2662c4a18a134a9e6c1', revision: '95418', note: 'Robot Limbs table; all listed stats are Masterwork grade. Unarmed Damage Bonus is non-functional in v1.0.68.' };
  var CATALOG = [
    { name: '经济型之臂（左）', en: 'Economy Arm (left)', slot: '左臂', hp: 95, price: 3207, bonuses: { '十字弩': -11.5, '开锁': -52.5, '偷窃': -52.5, '敏捷': -20.7, '游泳': -25 } },
    { name: '骨人之臂（左）', en: 'Skeleton Arm (left)', slot: '左臂', hp: 170, price: 16586, bonuses: { '开锁': -10.75, '偷窃': -10.75, '敏捷': 25, '游泳': -25 }, unarmedBonus: 3 },
    { name: 'KLR系列臂（左）', en: 'KLR Series Arm (left)', slot: '左臂', hp: 245, price: 32075, bonuses: { '开锁': -8.75, '偷窃': -8.75, '力量': 10, '敏捷': 10, '游泳': -25 }, unarmedBonus: 4 },
    { name: '工业起重臂（左）', en: 'Industrial Lifter Arm (left)', slot: '左臂', hp: 195, price: 25660, bonuses: { '开锁': -12, '偷窃': -12, '力量': 23.75, '游泳': -25 }, unarmedBonus: 3 },
    { name: '稳固之臂（左）', en: 'Steady Arm (left)', slot: '左臂', hp: 145, price: 25660, bonuses: { '十字弩': 25, '敏捷': 20, '游泳': -25 }, craftable: false },
    { name: '经济型之臂（右）', en: 'Economy Arm (right)', slot: '右臂', hp: 95, price: 3207, bonuses: { '十字弩': -11.5, '开锁': -52.5, '偷窃': -52.5, '敏捷': -20.7, '游泳': -25 } },
    { name: '骨人之臂（右）', en: 'Skeleton Arm (right)', slot: '右臂', hp: 170, price: 18391, bonuses: { '开锁': -10.75, '偷窃': -10.75, '敏捷': 25, '游泳': -25 }, unarmedBonus: 3 },
    { name: 'KLR系列臂（右）', en: 'KLR Series Arm (right)', slot: '右臂', hp: 245, price: 32075, bonuses: { '开锁': -8.75, '偷窃': -8.75, '力量': 10, '敏捷': 10, '游泳': -25 }, unarmedBonus: 4 },
    { name: '工业起重臂（右）', en: 'Industrial Lifter Arm (right)', slot: '右臂', hp: 195, price: 25660, bonuses: { '开锁': -12, '偷窃': -12, '力量': 23.75, '游泳': -25 }, unarmedBonus: 3 },
    { name: '小偷之臂（右）', en: "Thief's Arm (right)", slot: '右臂', hp: 145, price: 25660, bonuses: { '开锁': 25, '偷窃': 25, '敏捷': 20, '游泳': -16 }, craftable: false },
    { name: '经济型之腿（左）', en: 'Economy Leg (left)', slot: '左腿', hp: 95, price: 4561, bonuses: { '潜行': -14, '奔跑': -14, '游泳': -50 } },
    { name: '骨人之腿（左）', en: 'Skeleton Leg (left)', slot: '左腿', hp: 170, price: 18293, bonuses: { '潜行': -42, '奔跑': 10, '游泳': -25 } },
    { name: 'KLR系列腿（左）', en: 'KLR Series Leg (left)', slot: '左腿', hp: 290, price: 27367, bonuses: { '潜行': -52, '游泳': -50 } },
    { name: '潜行之腿（左）', en: 'Stealth Leg (left)', slot: '左腿', hp: 170, price: 18440, bonuses: { '潜行': 25, '奔跑': 4, '游泳': -25 } },
    { name: '侦查员之腿（左）', en: 'Scout Leg (left)', slot: '左腿', hp: 145, price: 18440, bonuses: { '潜行': -8, '奔跑': 38, '游泳': -1 } },
    { name: '经济型之腿（右）', en: 'Economy Leg (right)', slot: '右腿', hp: 95, price: 4561, bonuses: { '潜行': -14, '奔跑': -14, '游泳': -50 } },
    { name: '骨人之腿（右）', en: 'Skeleton Leg (right)', slot: '右腿', hp: 170, price: 18293, bonuses: { '潜行': -42, '奔跑': 10, '游泳': -25 } },
    { name: 'KLR系列腿（右）', en: 'KLR Series Leg (right)', slot: '右腿', hp: 290, price: 27367, bonuses: { '潜行': -52, '游泳': -50 } },
    { name: '潜行之腿（右）', en: 'Stealth Leg (right)', slot: '右腿', hp: 170, price: 18440, bonuses: { '潜行': 25, '奔跑': 4, '游泳': -25 } },
    { name: '侦查员之腿（右）', en: 'Scout Leg (right)', slot: '右腿', hp: 145, price: 18440, bonuses: { '潜行': -8, '奔跑': 38, '游泳': -1 } }
  ];
  var BY_NAME = {};
  CATALOG.forEach(function(item) { BY_NAME[item.name] = item; BY_NAME[item.en] = item; });
  function normalizeKey(v) { return String(v === undefined || v === null ? '' : v).replace(/\s+/g, '').replace(/\(/g, '（').replace(/\)/g, '）').toLowerCase(); }
  var BY_NORMALIZED = {};
  Object.keys(BY_NAME).forEach(function(k) { BY_NORMALIZED[normalizeKey(k)] = BY_NAME[k]; });
  function get(name) { if (!name) return null; return BY_NAME[String(name).trim()] || BY_NORMALIZED[normalizeKey(name)] || null; }
  function ensure(state) {
    if (!state || typeof state !== 'object') return state;
    if (!state['装备状态'] || typeof state['装备状态'] !== 'object') state['装备状态'] = {};
    if (!state['装备状态']['机械假肢'] || typeof state['装备状态']['机械假肢'] !== 'object') state['装备状态']['机械假肢'] = {};
    var installed = state['装备状态']['机械假肢'];
    SLOTS.forEach(function(slot) { if (installed[slot] !== null && installed[slot] !== undefined && typeof installed[slot] !== 'string') installed[slot] = ''; else if (installed[slot] === undefined || installed[slot] === null) installed[slot] = ''; });
    return state;
  }
  function installedMap(state) { var m = state && state['装备状态'] && state['装备状态']['机械假肢']; return m && typeof m === 'object' ? m : {}; }
  function modifierTotals(state) {
    var totals = {}, m = installedMap(state);
    SLOTS.forEach(function(slot) {
      var item = get(m[slot]); if (!item) return;
      Object.keys(item.bonuses || {}).forEach(function(k) { totals[k] = Math.round(((totals[k] || 0) + item.bonuses[k]) * 100) / 100; });
    });
    return totals;
  }
  function bonusList(item) { if (!item) return []; var b = item.bonuses || {}; return Object.keys(b).map(function(k) { return { name: k, percent: b[k] }; }); }
  function formatMods(item) { return bonusList(item).map(function(x) { return x.name + ' ' + (x.percent >= 0 ? '+' : '') + x.percent + '%'; }).join(' · ') + (item.unarmedBonus ? ' · 徒手伤害 +' + item.unarmedBonus + '（Wiki注：1.0.68无效）' : ''); }

  return { VERSION: VERSION, SLOTS: SLOTS.slice(), SOURCE: JSON.parse(JSON.stringify(SOURCE)), CATALOG: JSON.parse(JSON.stringify(CATALOG)), get: get, ensure: ensure, installedMap: installedMap, modifierTotals: modifierTotals, bonusList: bonusList, formatMods: formatMods };
});
