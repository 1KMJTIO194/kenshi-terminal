/* =================================================================================
   KenshiBackpacks — backpack equipment catalog from the user-supplied table.
   Fields mirror the table: space, capacity, minStack, stack, weight, value,
   weightReduction, meleePenalty (applies to both melee attack and melee defence),
   combatSpeed, stealthMultiplier, dodgeMultiplier. Two rows marked in-game unspawned
   are kept with prototype:true for completeness/reference.
   ================================================================================= */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KenshiBackpacks = factory();
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';
  var VERSION = 'backpacks-0.1-user-table';
  var SOURCE = { userTable: '用户提供的背包属性表（2026-12-26）: 背包/占用空间/背包空间/最小可堆叠数/堆叠系数/重量/价值/负重清除/近战攻击·防御/战斗速度/潜行/躲闪' };
  var ITEMS = [
    { name: '小型小偷背包', space: '4x4', capacity: '8x8', minStack: 1, stack: '1x', weight: 1, value: 3000, weightReduction: 0.60, meleePenalty: 0, combatSpeed: 1.00, stealthMultiplier: 1.00, dodgeMultiplier: 1.00 },
    { name: '小偷背包', space: '4x5', capacity: '14x10', minStack: 1, stack: '1x', weight: 2, value: 5000, weightReduction: 0.60, meleePenalty: -2, combatSpeed: 1.00, stealthMultiplier: 1.00, dodgeMultiplier: 1.00 },
    { name: '小型背包', space: '4x4', capacity: '8x8', minStack: 1, stack: '1x', weight: 1, value: 1000, weightReduction: 0.50, meleePenalty: -2, combatSpeed: 0.95, stealthMultiplier: 0.85, dodgeMultiplier: 0.85 },
    { name: '中型背包', space: '4x5', capacity: '14x10', minStack: 1, stack: '1x', weight: 4, value: 1500, weightReduction: 0.50, meleePenalty: -5, combatSpeed: 0.90, stealthMultiplier: 0.50, dodgeMultiplier: 0.50 },
    { name: '拾荒者的篮子', space: '4x5', capacity: '14x10', minStack: 1, stack: '1x', weight: 1, value: 250, weightReduction: 0.30, meleePenalty: -5, combatSpeed: 0.90, stealthMultiplier: 0.50, dodgeMultiplier: 0.50 },
    { name: '巨型背包', space: '4x5', capacity: '20x12', minStack: 1, stack: '1x', weight: 8, value: 3000, weightReduction: 0.50, meleePenalty: -10, combatSpeed: 0.80, stealthMultiplier: 0.25, dodgeMultiplier: 0.25 },
    { name: '商人的木质背包', space: '4x5', capacity: '8x8', minStack: 3, stack: '3x', weight: 4, value: 800, weightReduction: 0.50, meleePenalty: -5, combatSpeed: 0.90, stealthMultiplier: 0.40, dodgeMultiplier: 0.40 },
    { name: '木质背包', space: '4x5', capacity: '8x8', minStack: 3, stack: '3x', weight: 4, value: 800, weightReduction: 0.50, meleePenalty: -5, combatSpeed: 0.90, stealthMultiplier: 0.50, dodgeMultiplier: 0.50 },
    { name: '公牛背包', space: '4x5', capacity: '20x20', minStack: 1, stack: '5x', weight: 6, value: 2000, weightReduction: 0.90, meleePenalty: -4, combatSpeed: 0.80, stealthMultiplier: 1.00, dodgeMultiplier: 1.00 },
    { name: '加鲁兽背包', space: '4x5', capacity: '20x20', minStack: 1, stack: '6x', weight: 6, value: 2000, weightReduction: 0.90, meleePenalty: -4, combatSpeed: 0.80, stealthMultiplier: 1.00, dodgeMultiplier: 1.00 },
    { name: '店主货物包', space: '4x5', capacity: '20x20', minStack: 1, stack: '1x', weight: 100, value: 5000, weightReduction: 0, meleePenalty: -10, combatSpeed: 0.50, stealthMultiplier: 0.00, dodgeMultiplier: 0.00 },
    { name: '巨型商人背包', space: '4x5', capacity: '14x10', minStack: 2, stack: '3x', weight: 8, value: 4500, weightReduction: 0.50, meleePenalty: -10, combatSpeed: 0.80, stealthMultiplier: 0.20, dodgeMultiplier: 0.20 },
    { name: '店主背包（游戏中不生成）', space: '4x5', capacity: '20x20', minStack: 1, stack: '1x', weight: 50, value: 5000, weightReduction: 0, meleePenalty: -10, combatSpeed: 0.50, stealthMultiplier: 0.00, dodgeMultiplier: 0.00, prototype: true },
    { name: '中型商人背包（游戏中不生成）', space: '4x5', capacity: '8x8', minStack: 2, stack: '3x', weight: 4, value: 2500, weightReduction: 0.50, meleePenalty: -5, combatSpeed: 0.90, stealthMultiplier: 0.50, dodgeMultiplier: 0.50, prototype: true }
  ];
  function normalizeKey(v) { return String(v === undefined || v === null ? '' : v).replace(/\s+/g, '').replace(/\(/g, '（').replace(/\)/g, '）').toLowerCase(); }
  var BY_NAME = {};
  ITEMS.forEach(function(item) { BY_NAME[item.name] = item; BY_NAME[normalizeKey(item.name)] = item; });
  function get(name) { if (!name) return null; return BY_NAME[String(name).trim()] || BY_NAME[normalizeKey(name)] || null; }
  function equipped(state) { return get(state && state['装备状态'] && state['装备状态']['背包']); }
  function bonusTexts(item) {
    if (!item) return [];
    return [
      '负重清除 ' + Math.round(item.weightReduction * 100) + '%',
      '近战攻击/防御 ' + (item.meleePenalty >= 0 ? '+' : '') + item.meleePenalty,
      '战斗速度 ×' + item.combatSpeed.toFixed(2),
      '潜行 ×' + item.stealthMultiplier.toFixed(2),
      '躲闪 ×' + item.dodgeMultiplier.toFixed(2)
    ];
  }
  return { VERSION: VERSION, SOURCE: JSON.parse(JSON.stringify(SOURCE)), ITEMS: JSON.parse(JSON.stringify(ITEMS)), CATALOG: JSON.parse(JSON.stringify(ITEMS)), get: get, equipped: equipped, bonusTexts: bonusTexts };
});
