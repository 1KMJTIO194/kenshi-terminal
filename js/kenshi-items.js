/* =================================================================================
   KenshiItems — read-only item metadata for inventory cards and equipment dialogs.
   Weapon/armor values come live from KenshiCombatData (online wiki snapshot).
   Misc item weights/values below were read from mattresspad/kenshi-wiki at commit
   83abc179fafa63b826d7f2662c4a18a134a9e6c1. Items without an authoritative lookup
   return null weight (the UI shows "weight unknown" rather than inventing a number).
   ================================================================================= */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./kenshi-combat-data.js'), require('./kenshi-limbs.js'), require('./kenshi-backpacks.js'), require('./kenshi-locale.js'));
  else root.KenshiItems = factory(root.KenshiCombatData, root.KenshiLimbs, root.KenshiBackpacks, root.KenshiLocale);
})(typeof self !== 'undefined' ? self : this, function(Data, Limbs, Backpacks, Locale) {
  'use strict';
  if (!Data) throw new Error('KenshiItems requires KenshiCombatData');
  var SOURCE = {
    repo: 'https://github.com/mattresspad/kenshi-wiki',
    commit: '83abc179fafa63b826d7f2662c4a18a134a9e6c1',
    note: 'Misc item weights/values from item pages hacksaw/luxury-goods/gohan/medical-items/building-materials/iron-plates/fabrics/wheatstraw/the-holy-flame. Weapons/armor from KenshiCombatData. Backpacks from the user-provided backpack property table via KenshiBackpacks.'
  };
  var ITEMS = {
    '钢锯': { en: 'Hacksaw', weight: 1, value: 120, size: '4x2', kind: 'tool', desc: '拆解金属、加工材料的废土工具。' },
    '奢侈品': { en: 'Luxury Goods', weight: 1, value: 400, size: '2x3', kind: 'trade', desc: '联合城一带流通的贵重贸易品。' },
    '米饭': { en: 'Gohan', weight: 1, value: 150, size: '3x3', kind: 'food', desc: '煮熟的米饭，废土旅人的口粮。' },
    '标准急救包': { en: 'Standard First Aid Kit', weight: 2, value: 500, size: '2x2', kind: 'medical', desc: '标准急救包，用于处理外伤。' },
    '基础急救包': { en: 'Basic First Aid Kit', weight: 1, value: 200, size: '1x2', kind: 'medical', desc: '入门级急救包，处理简单外伤。' },
    '夹板包': { en: 'Splint Kit', weight: 2, value: 600, size: '2x2', kind: 'medical', desc: '固定骨折肢体的夹板套件。' },
    '高级急救包': { en: 'Advanced First Aid Kit', weight: 2, value: 265, kind: 'medical', desc: '高质量急救箱，战地医生技能越高，包扎效果越好。', uses: '10/10' },
    '高级夹板包': { en: 'Advanced Splint Kit', weight: 3, value: 311, kind: 'medical', desc: '高级夹板包，用于临时恢复受伤肢体的部分功能。', uses: '10/10' },
    '正宗骨人修理包': { en: 'Authentic Skeleton Repair Kit', weight: 3, value: 1865, kind: 'medical', desc: '西部蜂巢族高级骨人实验室设计的正宗修理包，用于修理骨人与机械假肢。', uses: '10/10' },
    '正宗的骨架修理工具包': { en: 'Authentic Skeleton Repair Kit', weight: 3, value: 1865, kind: 'medical', desc: '正宗骨人修理包的写法别名，用于修理骨人与机械假肢。', uses: '10/10' },
    '骨人修理包': { en: 'Skeleton Repair Kit', weight: 3, value: 4341, kind: 'medical', desc: '修理骨人与机械假肢的修理包。', uses: '50/50' },
    '建筑材料': { en: 'Building Materials', weight: 2, kind: 'material', desc: '建造与升级建筑所需的材料。' },
    '铁板': { en: 'Iron Plates', weight: 2, value: 250, size: '3x4', kind: 'material', desc: '用于武器与建筑制造的铁板。' },
    '布料': { en: 'Fabrics', weight: 1, value: 300, size: '2x3', kind: 'material', desc: '缝制衣物、护甲和医疗用品的基础布料。' },
    '麦秸': { en: 'Wheatstraw', weight: 1, value: 40, size: '5x5', kind: 'material', desc: '可用于烹饪、酿造和部分建筑制造的作物。' },
    '《圣火》': { en: 'The Holy Flame', weight: 1, value: 150, size: '3x3', kind: 'book', desc: '圣国公民依法须持有的一本圣书。' }
  };
  function clean(name) { return String(name === undefined || name === null ? '' : name).trim(); }
  function lookupRaw(name) {
    var n = clean(name);
    if (!n) return null;
    var limb = Limbs && Limbs.get(n);
    if (limb) return { kind: 'limb', name: limb.name, displayName: limb.name, raw: n, weight: Number(limb.weight) || 0, value: limb.price, record: limb };
    var pack = Backpacks && Backpacks.get(n);
    if (pack) return { kind: 'backpack', name: pack.name, displayName: pack.name, raw: n, weight: Number(pack.weight) || 0, value: pack.value, record: pack };
    var a = Data.getArmor(n);
    if (a) return { kind: 'armor', name: a.name || n, displayName: Locale && Locale.armorName ? Locale.armorName(a) : (a.name || n), raw: n, weight: Number(a.weight) || 0, value: Number(a.value) || null, record: a };
    var w = Data.getWeapon(n);
    if (w && !w.missing && w.id !== 'unarmed') return { kind: 'weapon', name: w.name || n, displayName: Locale && Locale.weaponName ? Locale.weaponName(w) : (w.name || n), raw: n, weight: Number(w.weight) || 0, value: Number(w.value) || null, record: w };
    var cn = n;
    if (!ITEMS[cn]) { var found = Object.keys(ITEMS).filter(function(k) { return ITEMS[k].en && ITEMS[k].en.toLowerCase() === n.toLowerCase(); })[0]; if (found) cn = found; }
    if (ITEMS[cn]) return Object.assign({ kind: ITEMS[cn].kind || 'item', name: cn, displayName: cn, raw: n, weight: ITEMS[cn].weight === undefined ? null : ITEMS[cn].weight, value: ITEMS[cn].value === undefined ? null : ITEMS[cn].value }, ITEMS[cn]);
    return null;
  }
  function getItemInfo(name) { return lookupRaw(name); }
  function getWeight(name) { var i = lookupRaw(name); return i ? i.weight : null; }
  function getValue(name) { var i = lookupRaw(name); return i ? i.value : null; }
  function isEquipment(name) { var i = lookupRaw(name); return !!(i && (i.kind === 'weapon' || i.kind === 'armor' || i.kind === 'limb' || i.kind === 'backpack')); }
  return { VERSION: 'items-0.1', SOURCE: SOURCE, ITEMS: JSON.parse(JSON.stringify(ITEMS)), getItemInfo: getItemInfo, getWeight: getWeight, getValue: getValue, isEquipment: isEquipment };
});
