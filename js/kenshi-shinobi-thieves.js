/* =================================================================================
   KenshiShinobiThieves — reference data archive for the Shinobi Thieves / Thieves Guild.

   Source: user-provided Shinobi Thieves and Thieves (Thieves Guild) reference text.
   This module is DATA ONLY. Membership, training facilities, merchant pricing, tower
   NPCs and bar squads are not wired into any local mechanic by this file yet.
   ================================================================================= */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KenshiShinobiThieves = factory();
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';
  var VERSION = 'shinobi-thieves-data-0.1';

  function clone(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }
  function clean(v) { return String(v === undefined || v === null ? '' : v).replace(/\s+/g, ' ').trim(); }

  var TOWER_TOWNS = ['阿德马克', '科隆斯城', '开顿城', '赫夫特城', '恒城', '蒙格勒', '枢纽城', '小巴泰镇'];
  var BAR_SQUAD_CONTROLLERS = ['死猫村', '帝国平民', '沙克王国', '科技猎手', '圣国', '联合城'];
  var WILD_REGIONS = ['边境之地', '恒城', '飞掠沙漠', '蜘蛛平原', '大沙漠', '钩子海滨', '沼泽地'];
  var RACE_WEIGHTS = [
    { race: '绿原之子', weight: 90 },
    { race: '焦土之子', weight: 200 },
    { race: '蜂巢族王子', weight: 30 },
    { race: '蜂巢族兵蜂', weight: 5 },
    { race: '蜂巢族工蜂', weight: 30 }
  ];
  var RELATIONS = { default: 0, specific: { '反蓄奴者': 50, '漂流者': 100 } };
  var MEMBERSHIP = {
    fee: 10000,
    joinedBy: '小偷头头',
    location: '盗贼塔外/入口',
    noDiscrimination: true,
    requiresAlliance: true,
    benefits: [
      '自由使用盗贼塔内的床',
      '自由使用暗杀人形模型',
      '自由使用锁匠训练盒',
      '自由使用训练模型',
      '接受忍者商人的服务',
      '接受整形外科医生行会的服务'
    ],
    restriction: '未与忍者小偷结盟时不能使用训练设施和床，也不能获取服务。'
  };
  var TOWER_RESIDENTS = {
    tower: [
      { role: '小偷头头', count: 1, leader: true },
      { role: '小偷', count: { min: 3, max: 5 } },
      { role: '忍者警卫', count: { min: 2, max: 3 } },
      { role: '忍者商人', count: 1 },
      { role: '整形外科医生行会', count: 1 }
    ],
    bar: ['小偷', '小偷销赃犯', '忍者'],
    wild: ['流浪刺客']
  };
  var TOWER_STOCK = {
    weaponMakers: ['古人', '开顿废品大师', '骨人铁匠'],
    weapons: ['忍者之刃', '无锷武士刀', '武士刀', '胁差', '野太刀'],
    armorQuality: '取决于派系',
    armors: [
      '刺客的破布', '忍者破布', '忍者面具', '沼泽忍者面具', '流浪汉的皮裤', '流浪汉的靴子',
      '深色皮革衬衫', '生锈的链甲', '生锈的锁链衬衫', '装甲兜帽', '装甲布（彩色）',
      '雇佣兵皮革盔甲', '雾面罩', '黑色布衬衫', '黑色破布衬衫', '黑色金属夹克',
      '黑色链甲', '黑色锁链蜂巢衬衫', '黑色锁链衬衫'
    ],
    backpacks: ['小偷背包', '小型小偷背包'],
    generationTables: [
      { list: 'shinobi gear', chancePercent: 100 },
      { list: 'shinobi thief guild special items', chancePercent: 50 }
    ]
  };
  var TOWER_FLOORS = [
    { level: 1, label: '第一层', features: ['几张桌子和凳子'] },
    { level: 2, label: '第二层', features: ['暗杀人形模型 ×1', '训练模型 ×2', '锁匠训练盒 ×2'] },
    { level: 3, label: '第三层', features: ['床 ×3'] },
    { level: 4, label: '顶楼', features: ['许多露营床'] }
  ];
  var TOWER = {
    id: 'thieves-tower',
    name: '盗贼塔',
    englishName: 'Thieves',
    fcsSquad: 'Thieves Guild',
    category: 'BD_HQ',
    public: true,
    buildingType: '望楼',
    bed: {
      publicRent: false,
      alliedFree: true,
      rule: '床位不对外出租，与此居民小队所属派系结盟的玩家可以免费使用。'
    },
    trade: {
      priceMultiplier: 0.5,
      sellsAtBasePercent: 50,
      buysAtBasePercent: 50,
      openAllDay: true,
      restockHours: 12,
      buysStolenGoods: true,
      buysContraband: true,
      cash: { formula: 'floor(stockTotalValue / 4)', valueBasis: '队伍库存中所有物品的价值；若价值会变动则使用平均价格', min: 3000, max: 25000 },
      stockCount: { base: 15, variancePercent: 20 }
    },
    floors: TOWER_FLOORS,
    residents: TOWER_RESIDENTS,
    stock: TOWER_STOCK,
    services: {
      training: ['暗杀人形模型', '训练模型', '锁匠训练盒'],
      beds: ['床', '露营床'],
      merchants: ['忍者商人'],
      surgeons: ['整形外科医生行会']
    }
  };
  var FACTION = {
    id: 'shinobi-thieves',
    name: '忍者小偷',
    englishName: 'Shinobi Thieves',
    aliases: ['Shinobi Thieves', 'Thieves'],
    description: 'Kenshi 大陆中的销赃者和走私者，在许多城市中建立了盗贼塔，也可能出现在各个城镇的酒吧中。',
    towerTowns: TOWER_TOWNS,
    barSquadControllers: BAR_SQUAD_CONTROLLERS,
    wildRegions: WILD_REGIONS,
    raceWeights: RACE_WEIGHTS,
    relations: RELATIONS,
    membership: MEMBERSHIP,
    trade: {
      priceMultiplier: 0.5,
      sellsAtBasePercent: 50,
      buysAtBasePercent: 50,
      buysStolenGoods: true,
      buysContraband: true
    },
    quote: '这里是个安全的地方，你可以休息养伤。我们有特殊的训练设备，你还可以出售你偷来的东西，你也可以低价买进一些很难找到的特殊装备。'
  };

  function isTowerTown(name) { return TOWER_TOWNS.indexOf(clean(name)) !== -1; }
  function isBarSquadController(name) { return BAR_SQUAD_CONTROLLERS.indexOf(clean(name)) !== -1; }
  function isWildRegion(name) { return WILD_REGIONS.indexOf(clean(name)) !== -1; }
  function towerForTown(name) {
    if (!isTowerTown(name)) return null;
    return { townName: clean(name), tower: clone(TOWER), faction: clone(FACTION) };
  }
  function factionProfile() {
    return {
      id: FACTION.id,
      label: FACTION.name,
      englishName: FACTION.englishName,
      aliases: FACTION.aliases.slice(),
      raceWeights: clone(FACTION.raceWeights),
      relations: clone(FACTION.relations),
      membershipFee: FACTION.membership.fee,
      trade: clone(FACTION.trade),
      quote: FACTION.quote,
      notes: '忍者小偷派系档案；盗贼塔会员、设施、库存与居民资料见 KenshiShinobiThieves。'
    };
  }

  return {
    VERSION: VERSION,
    FACTION: clone(FACTION),
    TOWER: clone(TOWER),
    TOWER_TOWNS: TOWER_TOWNS.slice(),
    BAR_SQUAD_CONTROLLERS: BAR_SQUAD_CONTROLLERS.slice(),
    WILD_REGIONS: WILD_REGIONS.slice(),
    RACE_WEIGHTS: clone(RACE_WEIGHTS),
    RELATIONS: clone(RELATIONS),
    MEMBERSHIP: clone(MEMBERSHIP),
    isTowerTown: isTowerTown,
    isBarSquadController: isBarSquadController,
    isWildRegion: isWildRegion,
    towerForTown: towerForTown,
    factionProfile: factionProfile
  };
});
