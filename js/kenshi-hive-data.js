/* =================================================================================
   KenshiHiveData — reference data archive for the Western Hive village (蜂巢族之村),
   the Hive Factory / Robotics Shop / Spider Factory pages (v0.122).

   Source: user-provided Kenshi Chinese wiki pages (2027-01-01):
     蜂巢族之村（Hive Village）、工厂（Factory，含 hive factory 与 spider factory）、
     机器人商店（Robotics Shop，西部蜂巢族）、蜘蛛工厂（Spider Factory，旧机器）.
   This module is DATA ONLY (plus read-only helpers). Village generation, shop stock
   allocation and UI live in KenshiTownDynamics / KenshiMerchants / KenshiTownProfiles /
   KenshiHubServices. Where the source gives no per-item weight, count or quality rule,
   the local rule is labelled LOCAL PROTOTYPE and must not be presented as original data.

   Source facts kept verbatim in spirit:
     · 蜂巢族之村 is a Western Hive town; 8 in total: 5 in 虚荣谷 (Vain), 3 in 渣滓 (Dreg).
       虚荣谷 has 喙嘴兽 and 喙嘴猩猩; chased players may enter villages for protection.
     · Village residents/buildings: 蜂巢族、蜂巢族交易员、工厂、机器人商店 (existing
       worldbook also lists 蜂巢族住房×2; kept as reference-only housing).
     · Hive Factory (hive factory): 7~11 工蜂 + 9 兵蜂 roommates; stock 55 (±20%),
       24h refresh, cash = total stock value / 4 (3000..25000), stock list weights
       hive 20 / house junk trash 140 / basic mats 140 / Hi tech junk 10; armors with
       quality depending on faction; beds are not rented out (allied players may use free).
     · Robotics Shop (hive trader robotics): 蜂巢机器商人 + 兵蜂; prosthetics quality
       [模本]~[专家], mostly [标准]; cash 25000 fixed; stock 60 (±20%), 24h refresh;
       weights robot limbs cheapest 100 / economy repair kit 10; skeleton repair bed
       200 (4x), free for allied players; also appears in 远部蜂巢族之村.
     · Spider Factory (spider factory, 旧机器): 蜘蛛工头 (leader), 10 安全蜘蛛, 5 铁之蜘蛛
       (animal data multiplier 0.9~1.0); stock 35 (±20%), 24h refresh, same cash rule;
       weights ancient lab 100 / Hi tech junk 100; once-only 古代科学书×4, 工程研究×2;
       treasure 人工智能核心×3. Data-only (no generation) by user decision.
   ================================================================================= */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KenshiHiveData = factory();
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';
  var VERSION = 'hive-data-0.1';
  var SOURCE = {
    name: 'Kenshi Wiki (user-provided Chinese pages, 2027-01-01)',
    pages: ['蜂巢族之村（Hive Village）', '工厂（Factory）', '机器人商店（Robotics Shop）', '蜘蛛工厂（Spider Factory）'],
    note: '用户提供的 Wiki 页面原文录入；资料未给逐项权重、单件数量与护甲品级规则之处明确标注为本地原型或未生成。'
  };

  function clone(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }

  var VILLAGES = {
    name: '蜂巢族之村',
    englishName: 'Hive Village',
    faction: '西部蜂巢族',
    factionEnglish: 'Western Hive',
    count: 8,
    regions: [
      { name: '虚荣谷', englishName: 'Vain', count: 5, placeIds: ['40631-Newwworld.mod#43-Newwworld-INGAME', '40631-Newwworld.mod#44-Newwworld-INGAME', '40631-Newwworld.mod#45-Newwworld-INGAME', '40631-Newwworld.mod#46-Newwworld-INGAME', '40631-Newwworld.mod#63-Newwworld-INGAME'] },
      { name: '渣滓', englishName: 'Dreg', count: 3, placeIds: ['40631-Newwworld.mod#182-rebirth-INGAME', '40631-Newwworld.mod#183-rebirth-INGAME', '40631-Newwworld.mod#64-Newwworld-INGAME'] }
    ],
    animals: ['喙嘴兽', '喙嘴猩猩'],
    refugeNote: '虚荣谷经常有喙嘴兽和喙嘴猩猩出没，被这些动物追赶的玩家可以进入村庄寻求保护。',
    residents: ['蜂巢族', '蜂巢族交易员', '蜂巢族工厂居民', '蜂巢机器商人'],
    buildings: [
      { id: 'hive-shop', name: '蜂巢族商店', count: 1, operator: '蜂巢族交易员', enterable: true },
      { id: 'hive-robotics-shop', name: '机器人商店', count: 1, operator: '蜂巢机器商人', enterable: true },
      { id: 'hive-factory', name: '蜂巢族工厂', count: 1, operator: '工蜂 / 兵蜂', enterable: true },
      { id: 'hive-residence', name: '蜂巢族住房', count: 2, enterable: false, note: '仅作资料记录（不在本轮三项开放建筑内）。' }
    ],
    note: '世界地图快照中共 8 座蜂巢族之村：虚荣谷 5 座、渣滓 3 座（与 Wiki 页面一致）。远部蜂巢族之村为另一地点（机器人商店页面提及亦会出现在那里），本轮未纳入自动生成。'
  };

  // ---- Hive Factory (hive factory, 西部蜂巢族) --------------------------------------
  // Stock list item names exactly as listed by the user. '按' is kept verbatim (source list
  // contains it as-is; ItemMeta has a record for it) with a note flag.
  var HIVE_FACTORY = {
    id: 'hive-factory',
    name: '蜂巢族工厂',
    englishName: 'Factory',
    fcsSquad: 'hive factory',
    faction: '西部蜂巢族',
    buildingClass: 'BD_TREASURE',
    open: '公共',
    bedNote: '床位不对外出租，与此居民小队所属派系结盟的玩家可以免费使用。',
    residents: {
      workers: { label: '工蜂', englishName: 'Worker Drone', roleId: 'hive_worker', min: 7, max: 11 },
      roommates: { label: '兵蜂', englishName: 'Soldier Drone', roleId: 'hive_soldier', count: 9 }
    },
    cashRule: { type: 'stock-value-quarter', min: 3000, max: 25000, note: '队伍资金为队伍库存中所有物品价值（若价值会变动，则使用平均价格）之和的 1/4（下限 3000，上限 25000）。' },
    stockCount: { base: 55, spread: 0.2, note: '55（±20%）' },
    refreshHours: 24,
    stockLists: [
      { id: 'hive', weight: 20 },
      { id: 'house junk trash', weight: 140 },
      { id: 'basic mats', weight: 140 },
      { id: 'Hi tech junk', weight: 10 }
    ],
    items: [
      '中央处理器单体', '书', '动力核心', '动物皮毛', '医疗补给', '发动机', '发电机核心', '嚼棒', '大鱼', '大麻', '大麻制剂',
      '奢侈品', '娃娃', '工具', '布料', '建筑材料', '弩的部件', '弩箭【常规】', '弩箭【牙签】', '按', '损坏的书', '春之钢',
      '木碗', '机器人组件', '杯子', '标准急救包', '格洛格酒', '正宗的骨架修理工具包', '水', '水稻', '水罐', '灯笼', '燃料',
      '珍珠杯', '珍珠瓮', '珍珠瓶', '电气元件', '皮革', '盔甲用金属板', '睡袋', '空的格洛格酒罐', '细鱼', '肉原料', '钢条',
      '钢锯', '铁原料', '铁板', '铜', '铜合金板', '铰链', '链甲薄片', '陶瓷碗', '面包', '饭碗', '骨人修理包', '鱼干', '麦秸',
      '麦秸面粉', '齿轮'
    ],
    itemNotes: { '按': '资料库存清单原文照录（可能为原页面讹字/截断），本地未擅自改写。' },
    armors: ['生锈的蜂巢衬衫', '皮革蜂巢背心', '蜂巢锁链衬衫', '装有金属片的流浪汉的皮裤', '黑色锁链蜂巢衬衫'],
    armorQualityNote: '护甲品质：取决于派系（资料未给具体品级，本地工厂库存未生成护甲条目，仅记录清单）。',
    stockNote: '资料只给库存清单总权重（hive 20 / house junk trash 140 / basic mats 140 / Hi tech junk 10）与物品名单，未给逐项权重与单件数量；本地原型按 55（±20%）总件数在物品名单中等概率确定性分配。'
  };

  // ---- Robotics Shop (hive trader robotics, 西部蜂巢族) -----------------------------
  var ROBOTICS_SHOP = {
    id: 'hive-robotics-shop',
    name: '机器人商店',
    englishName: 'Robotics Shop',
    fcsSquad: 'hive trader robotics',
    faction: '西部蜂巢族',
    buildingClass: 'BD_NONE',
    open: '公共',
    appearsIn: ['蜂巢族之村', '远部蜂巢族之村'],
    seeAlso: '机器人技术车间',
    residents: { merchant: { label: '蜂巢机器商人', roleId: 'hive_robotics_merchant' }, roommate: { label: '兵蜂', roleId: 'hive_soldier', count: null, note: '资料列出兵蜂室友但未给数量，本地未额外生成。' } },
    cash: 25000,
    cashNote: '商人现金数固定 25000。',
    stockCount: { base: 60, spread: 0.2, note: '60（±20%）' },
    refreshHours: 24,
    quality: { min: '模本', max: '专家', typical: '标准', note: '假肢品质 [模本]~[专家]，多为 [标准]。' },
    stockLists: [
      { id: 'robot limbs cheapest', weight: 100 },
      { id: 'economy repair kit', weight: 10 }
    ],
    items: [
      { name: '正宗的骨架修理工具包', stockList: 'economy repair kit' },
      { name: '经济型之腿（右）', stockList: 'robot limbs cheapest' },
      { name: '经济型之腿（左）', stockList: 'robot limbs cheapest' },
      { name: '经济型之臂（右）', stockList: 'robot limbs cheapest' },
      { name: '经济型之臂（左）', stockList: 'robot limbs cheapest' }
    ],
    bed: { type: '骨人修理床', price: 200, multiplier: 4, race: 'skeleton', allianceFreeFaction: '西部蜂巢族', note: '200（骨人修理床 4 倍），与此居民小队所属派系结盟的玩家可以免费使用。' }
  };

  // ---- Spider Factory (spider factory, 旧机器) — data only ----------------------------
  var SPIDER_FACTORY = {
    id: 'spider-factory',
    placeName: '蜘蛛工厂',
    name: '蜘蛛工厂',
    englishName: 'Spider Factory',
    region: '禁岛',
    fcsSquad: 'spider factory',
    faction: '旧机器',
    buildingClass: 'BD_TREASURE',
    open: '公共',
    residents: [{ role: '蜘蛛工头', leader: true }],
    animals: [
      { name: '安全蜘蛛', count: 10, dataMultiplier: '0.9~1.0' },
      { name: '铁之蜘蛛', count: 5, dataMultiplier: '0.9~1.0' }
    ],
    animalNote: '以下动物的数据乘数为 0.9~1.0。',
    cashRule: { type: 'stock-value-quarter', min: 3000, max: 25000, note: '队伍资金为队伍库存中所有物品价值（若价值会变动，则使用平均价格）之和的 1/4（下限 3000，上限 25000）。' },
    stockCount: { base: 35, spread: 0.2, note: '35（±20%）' },
    refreshHours: 24,
    stockLists: [
      { id: 'ancient lab', weight: 100 },
      { id: 'Hi tech junk', weight: 100 }
    ],
    items: [
      '中央处理器单体', '书', '动力核心', '医疗补给', '发动机', '发电机核心', '古代科学书', '工具', '弩的部件', '按', '损坏的书',
      '春之钢', '机器人组件', '燃料', '电气元件', '盔甲用金属板', '钢条', '钢锯', '铁板', '铜合金板', '铰链', '骨人修理包',
      '骨人肌肉', '高级夹板套件', '高级急救包', '齿轮'
    ],
    specialItems: [
      { name: '古代科学书', quality: '科研道具', count: 4, once: true },
      { name: '工程研究', quality: '科研道具', count: 2, once: true }
    ],
    treasure: [
      { name: '人工智能核心', quality: '科研道具', count: 3 }
    ],
    note: '仅资料记录（用户指定不生成据点/敌人/库存）：蜘蛛工头与安全蜘蛛/铁之蜘蛛的战斗数据资料未给；特殊物品仅生成一次：古代科学书×4、工程研究×2；宝物：人工智能核心×3。'
  };

  var HIVE_SHOP = {
    id: 'hive-shop',
    name: '蜂巢族商店',
    operator: '蜂巢族交易员',
    englishName: 'Hive Trader',
    note: '蜂巢族交易员在蜂巢族之村或远部蜂巢族之村经营的商店；本次页面未给商店库存清单，本地商店库存沿用既有综合商店本地原型。',
    inventoryProvided: false
  };

  function isHiveVillagePlace(place) {
    if (!place) return false;
    var name = place.name && (place.name.zh || place.name.en || place.name) || '';
    var faction = place.faction && (place.faction.zh || place.faction.en || place.faction) || '';
    return name === '蜂巢族之村' || (name === 'Hive Village' && /西部蜂巢族|Western Hive/i.test(String(faction)));
  }

  function townReference(name) {
    if (name !== '蜂巢族之村' && name !== 'Hive Village') return null;
    return clone({
      name: '蜂巢族之村',
      englishName: 'Hive Village',
      faction: '西部蜂巢族',
      factionEnglish: 'Western Hive',
      region: '虚荣谷 / 渣滓',
      regionEnglish: 'Vain / Dreg',
      description: '西部蜂巢族的城镇，共 8 座：虚荣谷 5 座、渣滓 3 座。虚荣谷经常有喙嘴兽和喙嘴猩猩出没，被这些动物追赶的玩家可以进入村庄寻求保护。居民与建筑：蜂巢族、蜂巢族交易员、蜂巢族工厂、机器人商店；另有蜂巢族住房×2。',
      buildings: VILLAGES.buildings.map(function(b) { return { name: b.name, count: b.count, note: b.enterable ? '' : '资料记录（未开放进入）' }; }),
      source: SOURCE.pages.join(' / ')
    });
  }
  function spiderFactoryReference() { return clone(SPIDER_FACTORY); }
  function factoryStockSeedText() { return 'hive-factory'; }

  return {
    VERSION: VERSION,
    SOURCE: clone(SOURCE),
    VILLAGES: clone(VILLAGES),
    HIVE_FACTORY: clone(HIVE_FACTORY),
    ROBOTICS_SHOP: clone(ROBOTICS_SHOP),
    SPIDER_FACTORY: clone(SPIDER_FACTORY),
    HIVE_SHOP: clone(HIVE_SHOP),
    isHiveVillagePlace: isHiveVillagePlace,
    townReference: townReference,
    spiderFactoryReference: spiderFactoryReference,
    factoryStockSeedText: factoryStockSeedText
  };
});
