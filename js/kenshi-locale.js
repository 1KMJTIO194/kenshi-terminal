/* =================================================================================
   KenshiLocale — Chinese display names for canonical English equipment records.
   Names come from kenshi.zone/zh-CN/items-by-type (official Chinese game localization
   lookup, retrieved 2026-12-27). Internal ids/slugs stay English for data compatibility.
   ================================================================================= */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KenshiLocale = factory();
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';
  var SOURCE = { name: 'kenshi.zone / zh-CN item index (official Chinese localization names)', url: 'https://kenshi.zone/zh-CN/items-by-type', retrieved: '2026-12-27' };
  var WEAPON_BY_SLUG = {
  "combat-cleaver": "战斗砍刀",
  "desert-sabre": "沙漠军刀",
  "falling-sun": "落日",
  "flesh-cleaver": "血肉砍刀",
  "foreign-sabre": "异域军刀",
  "fragment-axe": "分段斧",
  "guardless-katana": "无锷武士刀",
  "heavy-jitte": "重型十手",
  "heavy-polearm": "重型长柄刀",
  "holed-sabre": "开孔军刀",
  "horse-chopper": "斩马军刀",
  "iron-club": "铁棒",
  "iron-stick": "铁棍",
  "jitte": "十手",
  "katana": "武士刀",
  "long-cleaver": "长砍刀",
  "longsword": "长剑",
  "mercenary-club": "雇佣兵棍棒",
  "moon-cleaver": "月亮砍刀",
  "naginata-katana": "长柄武士刀",
  "naginata": "长刀",
  "ninja-blade": "忍者之刃",
  "nodachi": "野太刀",
  "paladins-cross": "圣骑士十字剑",
  "plank": "平板剑",
  "polearm": "长柄刀",
  "ringed-sabre": "九环刀",
  "short-cleaver": "环首直刃刀",
  "spiked-club": "钉头棒",
  "staff": "杖",
  "topper": "长卷刀",
  "wakizashi": "胁差"
};
  var ARMOR_BY_SLUG = {
  "rag-loincloth": "破烂缠腰布",
  "rag-shirt": "破布衬衫",
  "dyed-rag-shirt": "染色破布衬衫",
  "black-rag-shirt": "黑色破布衬衫",
  "holy-servant-rags": "圣国仆人破布",
  "cloth-shirt": "布衬衫",
  "leather-shirt": "皮革衬衫",
  "dark-leather-shirt": "深色皮革衬衫",
  "leather-vest": "皮革背心",
  "traders-leathers": "商人的皮革",
  "leather-turtleneck": "皮革圆翻领衬衫",
  "armoured-rags": "装甲布",
  "dyed-robes": "染色长袍",
  "samurai-armour": "武士盔甲",
  "assassins-rags": "刺客的破布",
  "dustcoat": "防尘外衣",
  "monk-robe": "僧袍与僧人裤",
  "samurai-clothpants": "武士布裤",
  "armoured-rag-skirt": "装甲裙",
  "hack-stopper-pants": "防攻击裤",
  "cargopants-padded": "工装裤【有填充的】",
  "cargopants-reinforced": "工装裤【加强版】",
  "chain-shirt": "锁链衬衫",
  "blackened-chain-shirt": "黑色锁链衬衫",
  "blackened-chain-hive-shirt": "黑色锁链蜂巢衬衫",
  "hiver-chain-shirt": "蜂巢锁链衬衫",
  "leather-hive-vest": "皮革蜂巢背心",
  "ninja-rags": "忍者破布",
  "black-cloth-shirt": "黑色布衬衫",
  "ninja-pants": "忍者裤",
  "dyed-trousers": "染色裤",
  "halfpants-ragged": "紧身短裤（破布）",
  "stout-hessian": "结实的麻布",
  "drifters-boots": "流浪汉的靴子",
  "wooden-sandals": "木质凉鞋",
  "wooden-backpack": "木质背包",
  "traders-wooden-backpack": "商人的木质背包",
  "samurai-helmet": "武士头盔",
  "armoured-hood": "装甲兜帽",
  "armoured-face-plates": "装甲面甲",
  "mercenary-leather-armour": "雇佣兵皮革盔甲",
  "conscript-leather-armour": "征兵皮革盔甲",
  "plated-drifters-leather-pants": "装有金属片的流浪汉的皮裤",
  "drifters-leather-pants": "流浪汉的皮裤",
  "drifters-leather-jacket": "流浪汉的皮夹克",
  "plate-jacket": "金属夹克",
  "crab-armour": "蟹型盔甲",
  "crab-helmet": "蟹型头盔",
  "crab-trousers": "蟹型裤"
};
  var WEAPON_GRADES = {
  "Rusted Junk": "生锈的垃圾",
  "Rusting Blade": "生锈的兵刃",
  "Mid-Grade Salvage": "中级救助",
  "Old Refitted Blade": "旧改装刀",
  "Refitted Blade": "改装刀",
  "Catun No.1": "开顿废品大师1",
  "Catun No.2": "开顿废品大师2",
  "Catun No.3": "开顿废品大师3",
  "Mk I": "骨人铁匠一型",
  "Mk II": "骨人铁匠二型",
  "Mk III": "骨人铁匠三型",
  "Edge Type 1": "刃行者 1 型",
  "Edge Type 2": "刃行者 2 型",
  "Edge Type 3": "刃行者 3 型",
  "Meitou": "铭刃"
};
  var MANUFACTURERS = {
  "Unknown": "未知",
  "Ancient": "古人",
  "Catun Scrapmaster": "开顿废品大师",
  "Skeleton Smiths": "骨人铁匠",
  "Edgewalkers": "刃行者",
  "Cross": "克罗斯"
};
  var ARMOR_GRADES = {
  "Prototype": "模本",
  "Shoddy": "赝品",
  "Standard": "标准",
  "High": "高",
  "Specialist": "专家",
  "Masterwork": "杰作"
};
  function weaponBaseName(w) { if (!w) return '赤手空拳'; return WEAPON_BY_SLUG[w.slug] || w.baseType || w.name || '武器'; }
  function weaponGradeLabel(g) { return WEAPON_GRADES[g] || g || ''; }
  function manufacturerLabel(m) { return MANUFACTURERS[m] || m || '未知'; }
  function weaponName(w) { if (!w || w.id === 'unarmed' || !w.slug) return (w && (w.name || w.title)) || '赤手空拳'; var g = weaponGradeLabel(w.grade || w.quality); return weaponBaseName(w) + (g ? ' · ' + g : ''); }
  function armorBaseName(a) { if (!a) return ''; return ARMOR_BY_SLUG[a.slug] || a.title || a.name || '护甲'; }
  function armorGradeLabel(g) { return ARMOR_GRADES[g] || ''; }
  function armorName(a) { if (!a) return ''; var base = armorBaseName(a); var g = (a.grade && a.grade !== '—') ? armorGradeLabel(a.grade) : ''; return base + (g ? ' · ' + g : ''); }
  function armorKindLabel(kind) { return ({ clothing: '衣物', light: '轻甲', medium: '中甲', heavy: '重甲', accessory: '配件' })[kind] || kind || '—'; }
  function weaponCategoryLabel(category) { return ({ melee: '近战', ranged: '远程' })[category] || category || '近战'; }
  return { VERSION: 'locale-0.1', SOURCE: SOURCE, WEAPON_BY_SLUG: WEAPON_BY_SLUG, ARMOR_BY_SLUG: ARMOR_BY_SLUG, WEAPON_GRADES: WEAPON_GRADES, MANUFACTURERS: MANUFACTURERS, ARMOR_GRADES: ARMOR_GRADES,
    weaponBaseName: weaponBaseName, weaponGradeLabel: weaponGradeLabel, manufacturerLabel: manufacturerLabel, weaponName: weaponName,
    armorBaseName: armorBaseName, armorGradeLabel: armorGradeLabel, armorName: armorName, armorKindLabel: armorKindLabel, weaponCategoryLabel: weaponCategoryLabel };
});

