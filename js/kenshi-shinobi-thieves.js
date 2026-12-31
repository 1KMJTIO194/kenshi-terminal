/* =================================================================================
   KenshiShinobiThieves — reference data archive for the Shinobi Thieves / Thieves Guild.

   Source: user-provided Shinobi Thieves and Thieves (Thieves Guild) reference text,
   plus the user-provided Guild Plastic Surgeon data (v0.106) and the v0.108 floor/furniture
   binding data (structured furniture per floor + local-prototype floor placement).
   This module is DATA ONLY. Membership/tower services live in KenshiThievesGuild, tower
   residents/bar squads/wild squads in KenshiTownDynamics, and the surgeon combat profile
   in KenshiCombatNpc. ================================================================================= */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KenshiShinobiThieves = factory();
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';
  var VERSION = 'shinobi-thieves-data-0.3';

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
  // v0.108: structured furniture for each reference floor. Counts that the reference states
  // exactly (1/2/2/3) are kept as reference values; vague reference wording ("几张桌子和凳子",
  // "许多露营床") is given a LOCAL PROTOTYPE count and flagged with countBasis / countNote.
  var TOWER_FLOORS = [
    { level: 1, label: '第一层', features: ['几张桌子和凳子'],
      furniture: [
        { id: 'table', name: '桌子', kind: 'table', count: 2, countBasis: 'local-prototype', countNote: '资料只说“几张桌子和凳子”，未给具体数量；本地原型取桌子×2' },
        { id: 'stool', name: '凳子', kind: 'stool', count: 4, countBasis: 'local-prototype', countNote: '资料只说“几张桌子和凳子”，未给具体数量；本地原型取凳子×4' }
      ] },
    { level: 2, label: '第二层', features: ['暗杀人形模型 ×1', '训练模型 ×2', '锁匠训练盒 ×2'],
      furniture: [
        { id: 'assassination-dummy', name: '暗杀人形模型', kind: 'training', count: 1, skill: '暗杀', countBasis: 'reference' },
        { id: 'training-dummy', name: '训练模型', kind: 'training', count: 2, skill: '近战攻击', countBasis: 'reference' },
        { id: 'lockpick-box', name: '锁匠训练盒', kind: 'training', count: 2, skill: '开锁', countBasis: 'reference' }
      ] },
    { level: 3, label: '第三层', features: ['床 ×3'],
      furniture: [
        { id: 'bed', name: '床', kind: 'bed', count: 3, countBasis: 'reference' }
      ] },
    { level: 4, label: '顶楼', features: ['许多露营床'],
      furniture: [
        { id: 'camp-bed', name: '露营床', kind: 'camp-bed', count: 6, countBasis: 'local-prototype', countNote: '资料只说“许多露营床”，未给具体数量；本地原型取露营床×6' }
      ] }
  ];
  // v0.108 LOCAL PROTOTYPE placement: the reference lists floors/facilities only. It never says
  // which floor each tower resident stays on, nor how many people sit at which table/bed.
  // User confirmed (2026-12-31): local fixed placement by duty + floor switching in the panel.
  // Everything in TOWER_PLACEMENT is a local rule, NOT original-game data.
  var TOWER_PLACEMENT = {
    localPrototype: true,
    note: '资料只给楼层与设施，未给驻塔NPC的楼层分布；以下按职责固定分配为本地原型。',
    serviceFloors: { membership: 1, shop: 1, training: 2, bed: 3, campBed: 4, surgery: 2 },
    stairsSpot: '楼梯口',
    residents: {
      thieves_leader: { floor: 1, furnitureId: 'table', furnitureName: '桌子', spot: '桌旁' },
      shinobi_trader: { floor: 1, furnitureId: 'table', furnitureName: '桌子', spot: '桌旁' },
      surgeon_guild: { floor: 2, furnitureId: null, furnitureName: '训练区旁', spot: '训练区旁' },
      thief: [
        { floor: 1, furnitureId: 'stool', furnitureName: '凳子', spot: '凳子上' },
        { floor: 1, furnitureId: 'table', furnitureName: '桌子', spot: '桌旁' },
        { floor: 3, furnitureId: 'bed', furnitureName: '床', spot: '床边' },
        { floor: 4, furnitureId: 'camp-bed', furnitureName: '露营床', spot: '露营床边' }
      ],
      ninja_guard: [
        { floor: 1, furnitureId: null, furnitureName: '楼梯口', spot: '第一层楼梯口' },
        { floor: 2, furnitureId: null, furnitureName: '楼梯口', spot: '第二层楼梯口' },
        { floor: 3, furnitureId: null, furnitureName: '楼梯口', spot: '第三层楼梯口' },
        { floor: 4, furnitureId: null, furnitureName: '楼梯口', spot: '顶楼楼梯口' }
      ]
    }
  };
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

  // Guild Plastic Surgeon (行会整形师), user-provided v0.106 data.
  // Skill names are mapped to this engine's schema: 灵巧性 -> 敏捷, 知觉 -> 感知, 撬锁 -> 开锁.
  // The reference does not list 智力/魅力; the combat-profile builder keeps the existing local
  // template fallback of 3 for those two attributes. Fractional levels (1.2) clamp to the
  // integer 1..100 schema. "1±3" is read as base 1 with ±3 clamped to a minimum of 1 -> [1,4].
  var SURGEON = {
    id: 'guild-plastic-surgeon',
    role: '整形外科医生行会',
    title: '行会整形师',
    englishName: 'Guild Plastic Surgeon',
    faction: '忍者小偷',
    fcsType: 'OT_ADVENTURER',
    location: '盗贼塔',
    races: ['绿原之子', '焦土之子', '蜂巢族王子', '蜂巢族工蜂', '蜂巢族兵蜂'],
    femaleChance: 0.5,
    attributes: {
      '力量': [17, 23],
      '韧性': [17, 23],
      '敏捷': [47, 53],
      '感知': [1, 4]
    },
    attributeNotes: {
      '敏捷': '资料原文「灵巧性」',
      '感知': '资料原文「知觉」',
      '智力': '资料未给，本地沿用模板回退值 3',
      '魅力': '资料未给，本地沿用模板回退值 3'
    },
    skills: {
      '近战攻击': [12, 18], '近战防御': [37, 43], '躲闪': [1, 4], '武术': [1, 4],
      '武士刀': [17, 23], '军刀': [1, 4], '砍刀': [1, 4], '重型武器': [1, 4], '钝器': [1, 4], '长柄刀': [1, 4],
      '炮塔': [1, 4], '十字弩': [1, 4], '精准射击': [1, 4],
      '潜行': [57, 63], '开锁': [1, 4], '偷窃': [57, 63], '暗杀': [1, 1],
      '奔跑': [67, 73], '游泳': [1, 4],
      '战地医生': [12, 18], '工程师': [1, 4], '机器人学': [1, 4], '科学': [1, 1],
      '武器工匠': [1, 4], '盔甲工匠': [1, 4], '十字弩工匠': [1, 1], '劳动': [1, 1], '耕作': [1, 1], '烹饪': [1, 1]
    },
    equipment: {
      weaponMaker: '古人',
      weaponBase: '忍者之刃',
      weaponIds: ['ninja-blade--mid-grade-salvage', 'ninja-blade--old-refitted-blade', 'ninja-blade--refitted-blade'],
      armorQuality: { base: 'shoddy', upgrade: 'standard', upgradeChance: 0.15 },
      head: 'ninja-mask',
      shirts: ['martial-artist-bindings', 'turtleneck'],
      armor: ['ninja-gi'],
      pants: ['ninja-pants']
    },
    inventory: { '基础急救包': 1 },
    service: {
      free: true,
      scope: ['外貌', '性别'],
      also: ['改名'],
      localPrototype: '免费，不推进时间；只改外貌、性别与姓名，不改种族、年龄与属性。'
    }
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
    SURGEON: clone(SURGEON),
    TOWER_PLACEMENT: clone(TOWER_PLACEMENT),
    isTowerTown: isTowerTown,
    isBarSquadController: isBarSquadController,
    isWildRegion: isWildRegion,
    towerForTown: towerForTown,
    factionProfile: factionProfile
  };
});
