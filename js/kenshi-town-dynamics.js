/* KenshiTownDynamics — local, persistent settlement simulation (prototype).
   Scope: generated town residents/guards/shopkeepers, daily bar squads,
   squad-funded NPC shopping against real merchant stock, and United Cities bounties.
   v0.102 (schema v2): reads KenshiTownTaxonomy (town subcategory, building-bound resident
   vs town-bound bar squads) and binds every generated squad to a building or the whole town;
   still a local prototype, not an exact FCS world simulation.
   v0.104 (P0-1 A/B/C on the same schema v2, additive fields): Shinobi Thieves tower residents
   (threshold: entering a Thieves' Tower; bound to building thieves-tower), an extra town-bound
   「忍者小偷酒吧小队」 in major towns controlled by the 6 recorded controller factions, and
   每日每区域 35% 概率 wilderness 流浪刺客 squads (bindingType wilderness, target = region).
   v0.108 (floor/furniture binding, additive fields): every tower resident is bound to a floor and
   a furniture item/spot using the LOCAL PROTOTYPE placement table in KenshiShinobiThieves
   (TOWER_PLACEMENT); old saves without floor fields are back-filled in place (no new NPCs).
   v0.112 (Cannibals faction, user-confirmed scope): places controlled by 食人族 use
   KenshiCannibals (faction profile sets no generic buildings); 食人族之都 is generated as a
   cannibal stronghold with the LOCAL PROTOTYPE roster from KenshiCannibals.TOWN_ROSTERS
   (食人族大巫×1 fixed, 食人族领袖×4, 食人族×6, 干瘦食人族×4) instead of a bartender /
   shopkeeper / guards / residents / bar squad. Other cannibal places (食人族之村, 第一村庄,
   疑惧实验室) are only generated when explicitly listed in options.explicitPlaces. Wild
   cannibal squads, kidnapping/cages/cooking pits and 大力士罐头人 event are NOT implemented.
   v0.118 (major town service buildings, user-confirmed scope): for the 27 major towns the
   shopkeepers are derived from the wiki-derived service buildings in KenshiTownProfiles
   (one merchant per shopkeeper category per town, bound to the first building of that
   category, LOCAL PROTOTYPE); the old fixed bartender + general merchant pair is only used
   for places without a town profile (e.g. 叛军基地 / 中继站 / explicitly enabled minors).
   Guards 2-4 and residents 1-3 are unchanged (the reference gives no population counts).
   v0.120: the 食人族之都 stronghold summary now passes through the read-only landmarks from
   KenshiCannibals.capitalLandmarks (食人族大巫的小屋 / 俘虏日记 clue); no building, loot or
   item is generated.
   v0.122 (Western Hive village, user-confirmed scope): 蜂巢族之村 (all 8 places) auto-generate
   with local-prototype residents (hive trader ×1, hive robotics merchant ×1, 7~11 workers,
   9 soldier roommates); hive shop / robotics shop / hive factory are enterable; the factory
   has takeable public stock (55±20%, 24h refresh); the robotics shop uses wiki stock in
   KenshiMerchants; Spider Factory stays data-only and is never generated.
   Source anchors:
   - User worldbook 分类:城镇: broad town definition, building-bound resident squads,
     roaming bar squads bound to the whole town, per-town coverage (not captured yet).
   - User worldbook: Bar Bounty Hunter spawns in bar squads at Rebel Base, Hub,
     Relay Station; Drifter may carry a 4% United Cities bounty (2,000-4,000 Cats).
   - mattresspad/kenshi-wiki @ 83abc179: NPC Shopping Behavior (Drifter 200-2000
     Cats, First Aid/Food/Misc/Narcotics/Splint Kits, shared squad funds; residents
     do not receive new funds).
   - kenshi.zone/zh-TW/drifter: a Drifter bar squad is one captain plus two or three
     Drifters. This module maps that to a local 3-4 member roster.
   These are local prototypes, not an exact FCS world simulation. */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./kenshi-world-data.js'), require('./kenshi-combat-npc.js'), require('./kenshi-merchants.js'), require('./kenshi-npc-roles.js'), require('./kenshi-town-taxonomy.js'), require('./kenshi-town-profiles.js'), require('./kenshi-shinobi-thieves.js'), require('./kenshi-cannibals.js'), require('./kenshi-hive-data.js'));
  else root.KenshiTownDynamics = factory(root.KenshiWorldData, root.KenshiCombatNpc, root.KenshiMerchants, root.KenshiNpcRoles, root.KenshiTownTaxonomy, root.KenshiTownProfiles, root.KenshiShinobiThieves, root.KenshiCannibals, root.KenshiHiveData);
})(typeof self !== 'undefined' ? self : this, function(World, Npc, Merchants, Roles, Taxonomy, Profiles, Shinobi, Cannibals, HiveData) {
  'use strict';
  var VERSION = 'town-dynamics-0.9';
  var SCHEMA_VERSION = 2;
  var STATE_KEY = '城镇动态';
  var SPECIAL_BAR_TOWNS = ['枢纽城', '叛军基地', '中继站'];
  var TRADE_NINJA_TOWNS = ['枢纽城', '叛军基地'];
  var TRADE_NINJA = '忍者商人';
  var DRIFTER_FACTION = '漂流者';
  var UC_FACTION = '联合城';
  var DRIFTER_RULE = { funds: [200, 2000], categories: ['firstaid', 'food', 'misc', 'narcotics', 'splint'] };
  var RESIDENT_RULE = { funds: [100, 500], categories: ['food', 'narcotics'] };
  var SHOPPER_RULES = {
    drifter: DRIFTER_RULE,
    bar_bounty_hunter: DRIFTER_RULE,
    tavern_patron: RESIDENT_RULE,
    resident: RESIDENT_RULE
  };
  // v2 binding model: resident squads bind to a building, bar squads bind to the whole town.
  // Registry buildings come from KenshiTownProfiles.BUILDINGS; logical buildings are local labels
  // for shops/posts the building registry does not model yet (they are not enterable).
  var LOGICAL_BUILDINGS = {
    'general-store': { id: 'general-store', name: '杂货店', note: '本地原型逻辑建筑：杂货店主所在店铺；TownProfiles.BUILDINGS 尚未建模，无法进入。' },
    'town-guard': { id: 'town-guard', name: '城镇守备', note: '本地原型逻辑建筑：警卫小队的守备/哨位；TownProfiles.BUILDINGS 尚未建模，无法进入。' }
  };
  var RESIDENT_SQUAD_RULES = {
    bartender: { kind: 'merchant', squadKey: 'bartender', label: '酒保', suffix: '酒保小队', bindingType: 'building', bindingTarget: 'bar', bindingBuilding: 'bar', bindingLabel: '酒吧' },
    general_merchant: { kind: 'merchant', squadKey: 'general', label: '杂货店主', suffix: '杂货店小队', bindingType: 'building', bindingTarget: 'general-store', bindingBuilding: null, bindingLabel: '杂货店' },
    // v0.118: shopkeepers for the wiki-derived service buildings (one per category per town).
    weapons_merchant: { kind: 'merchant', squadKey: 'weapons', label: '武器商人', suffix: '武器店小队', bindingType: 'building', bindingTarget: 'weapon-shop', bindingBuilding: 'weapon-shop', bindingLabel: '武器商店' },
    armor_merchant: { kind: 'merchant', squadKey: 'armor', label: '护甲商人', suffix: '防具店小队', bindingType: 'building', bindingTarget: 'armour-shop', bindingBuilding: 'armour-shop', bindingLabel: '防具商店' },
    clothing_merchant: { kind: 'merchant', squadKey: 'clothing', label: '衣物商人', suffix: '服装店小队', bindingType: 'building', bindingTarget: 'clothing-shop', bindingBuilding: 'clothing-shop', bindingLabel: '服装商店' },
    travel_merchant: { kind: 'merchant', squadKey: 'travel', label: '旅行用品商人', suffix: '旅行用品店小队', bindingType: 'building', bindingTarget: 'travel-shop', bindingBuilding: 'travel-shop', bindingLabel: '旅行用品店' },
    tech_merchant: { kind: 'merchant', squadKey: 'tech', label: '科技机械商人', suffix: '科技商店小队', bindingType: 'building', bindingTarget: 'mechanical-shop', bindingBuilding: 'mechanical-shop', bindingLabel: '机械商店' },
    food_merchant: { kind: 'merchant', squadKey: 'food', label: '食品农牧商人', suffix: '食品店小队', bindingType: 'building', bindingTarget: 'farm-shop', bindingBuilding: 'farm-shop', bindingLabel: '农场商店' },
    black_market_merchant: { kind: 'merchant', squadKey: 'black_market', label: '黑市商人', suffix: '黑市小队', bindingType: 'building', bindingTarget: 'fish-drug-shop', bindingBuilding: 'fish-drug-shop', bindingLabel: '鱼与毒品贩子' },
    // v0.122: Western Hive village roles.
    hive_trader: { kind: 'merchant', squadKey: 'hive_trader', label: '蜂巢族交易员', suffix: '蜂巢族商店小队', bindingType: 'building', bindingTarget: 'hive-shop', bindingBuilding: 'hive-shop', bindingLabel: '蜂巢族商店' },
    hive_robotics_merchant: { kind: 'merchant', squadKey: 'hive_robotics', label: '蜂巢机器商人', suffix: '机器人商店小队', bindingType: 'building', bindingTarget: 'hive-robotics-shop', bindingBuilding: 'hive-robotics-shop', bindingLabel: '机器人商店' },
    hive_worker: { kind: 'resident', squadKey: 'hive_worker', label: '工蜂', suffix: '工蜂小队', bindingType: 'building', bindingTarget: 'hive-factory', bindingBuilding: 'hive-factory', bindingLabel: '蜂巢族工厂' },
    hive_soldier: { kind: 'guard', squadKey: 'hive_soldier', label: '兵蜂', suffix: '兵蜂小队', bindingType: 'building', bindingTarget: 'hive-factory', bindingBuilding: 'hive-factory', bindingLabel: '蜂巢族工厂' },
    guard: { kind: 'guard', squadKey: 'static', label: '守卫', suffix: '警卫小队', bindingType: 'building', bindingTarget: 'town-guard', bindingBuilding: null, bindingLabel: '城镇守备' },
    resident: { kind: 'resident', squadKey: 'static', label: '居民', suffix: '居民小队', bindingType: 'building', bindingTarget: 'small-residence', bindingBuilding: 'small-residence', bindingLabel: '小型住宅' }
  };
  // v0.118: shopkeeper text for wiki-derived service buildings. The old bartender/general
  // fallback descriptions are kept when no town profile exists.
  var MERCHANT_TEXT = {
    bartender: { relationType: '酒保', favor: 10, describe: function(place) { return place.name.zh + '酒馆的本地酒保；吧台与酒水交易由程序结算。'; }, thought: '擦着杯子，留意进出酒馆的陌生人。' },
    general_merchant: { relationType: '店主', favor: 5, describe: function(place) { return place.name.zh + '杂货店铺的本地店主；货物由本地商店库存程序提供。'; }, thought: '清点着货架，盘算今天的进项。' },
    weapons_merchant: { relationType: '武器商人', favor: 5, describe: function(place, role) { return place.name.zh + role.buildingName + '的本地武器商人；武器与弩具交易由程序结算。'; }, thought: '擦拭着货架上的兵器，打量着来客的佩刀。' },
    armor_merchant: { relationType: '护甲商人', favor: 5, describe: function(place, role) { return place.name.zh + role.buildingName + '的本地护甲商人；护甲与头盔交易由程序结算。'; }, thought: '把一副护甲摆正，等着识货的买家。' },
    clothing_merchant: { relationType: '衣物商人', favor: 5, describe: function(place, role) { return place.name.zh + role.buildingName + '的本地衣物商人；服装与鞋帽交易由程序结算。'; }, thought: '整理着布料与鞋靴，留意客人身上的行头。' },
    travel_merchant: { relationType: '旅行用品商人', favor: 5, describe: function(place, role) { return place.name.zh + role.buildingName + '的本地旅行用品商人；急救包与旅行补给交易由程序结算。'; }, thought: '清点着绳索与急救包，盘算下一批商队何时到。' },
    tech_merchant: { relationType: '科技机械商人', favor: 5, describe: function(place, role) { return place.name.zh + role.buildingName + '的本地科技机械商人；零件、义肢与工具交易由程序结算。'; }, thought: '摆弄着拆开的机械零件，头也不抬。' },
    food_merchant: { relationType: '食品农牧商人', favor: 5, describe: function(place, role) { return place.name.zh + role.buildingName + '的本地食品商人；干肉、米饭与酒类交易由程序结算。'; }, thought: '守着粮袋与烤炉，闻着空气里的烟火味。' },
    black_market_merchant: { relationType: '黑市商人', favor: -5, describe: function(place, role) { return place.name.zh + role.buildingName + '的本地黑市商人；鱼与违禁品交易由程序结算，也收购赃物。'; }, thought: '压低声音，眼角扫着巷口有没有巡逻队。' },
    hive_trader: { relationType: '蜂巢族交易员', favor: 0, describe: function(place, role) { return place.name.zh + (role && role.buildingName ? role.buildingName : '蜂巢族商店') + '的本地蜂巢族交易员；资料未给库存清单，本地沿用综合商店库存原型。'; }, thought: '整理着货架上的货物，留意进店的陌生人。' },
    hive_robotics_merchant: { relationType: '蜂巢机器商人', favor: 0, describe: function(place, role) { return place.name.zh + (role && role.buildingName ? role.buildingName : '机器人商店') + '的本地蜂巢机器商人；义肢与正宗骨架修理工具包交易由程序结算（Wiki 库存规则）。'; }, thought: '检查着义肢关节，头也不抬。' }
  };
  // v0.104 (P0-1 A/B/C): Shinobi Thieves identities and local prototype generation rules.
  // Data source: js/kenshi-shinobi-thieves.js (TOWER.residents / WILD_REGIONS / BAR_SQUAD_CONTROLLERS).
  var THIEVES_FACTION = '忍者小偷';
  var TOWER_BUILDING_ID = 'thieves-tower';
  var TOWER_SQUAD_KIND = 'tower';
  var THIEVES_BAR_KIND = 'thieves-bar';
  var WILD_SQUAD_KIND = 'wild';
  var WILD_CHANCE = 0.35; // user-confirmed local prototype: once per region per game day
  var WILD_SIZE = [2, 3]; // local prototype: the reference gives no member count for 流浪刺客
  var TOWER_ROLE_IDS = { '小偷头头': 'thieves_leader', '小偷': 'thief', '忍者警卫': 'ninja_guard', '忍者商人': 'shinobi_trader', '整形外科医生行会': 'surgeon_guild' };
  var THIEVES_BAR_ROLE_IDS = { '小偷': 'thief', '小偷销赃犯': 'fence', '忍者': 'ninja' };
  var WILD_ROLE_IDS = { '流浪刺客': 'wandering_assassin' };
  // v0.112: Cannibals (食人族) stronghold — user-confirmed: 食人族之都 becomes a cannibal
  // stronghold instead of a generic major town; other cannibal places stay data-only unless
  // explicitly enabled. Roster, stats and gear come from js/kenshi-cannibals.js.
  var CANNIBAL_FACTION = '食人族';
  var CANNIBAL_STRONGHOLD_PLACE = '食人族之都';
  var CANNIBAL_SQUAD_KIND = 'cannibal';
  // v0.122: Western Hive village (蜂巢族之村, 8 places) — user-confirmed: adds generation and
  // all three enterable buildings (hive shop / robotics shop / hive factory).
  var HIVE_FACTION = '西部蜂巢族';
  var HIVE_VILLAGE_PLACE = '蜂巢族之村';
  var HIVE_FACTORY_BUILDING_ID = 'hive-factory';
  var TOWER_RESIDENT_TEXT = {
    '小偷头头': { description: '盗贼塔的小偷头头，负责办理入会；不歧视种族、性别或技能。', thought: '打量着塔门进来的陌生人，盘算对方值不值得拉拢。' },
    '小偷': { description: '盗贼塔里听候差遣的小偷。', thought: '靠着墙，目光扫过门口。' },
    '忍者警卫': { description: '盗贼塔的忍者警卫，把守塔内楼层。', thought: '站在阴影里，留意每一层楼梯的动静。' },
    '忍者商人': { description: '盗贼塔的忍者商人；收购违禁品与赃物，也出售塔内库存。', thought: '清点着货箱，盘算今天的进项。' },
    '整形外科医生行会': { description: '盗贼塔的行会整形师（Guild Plastic Surgeon），为忍者小偷会员免费整形、改变性别与改名。', thought: '整理着面具与工具，等着需要改头换面的会员。' }
  };
  var THIEVES_BAR_TEXT = {
    '小偷': { description: '酒馆里的忍者小偷成员（小偷），在人群里留意下手的目标。', thought: '和酒馆里的人交换着眼色。' },
    '小偷销赃犯': { description: '在酒馆里替忍者小偷销赃的惯犯；本地原型仅作酒馆常客，不提供通用商店。', thought: '压低声音，和生面孔保持距离。' },
    '忍者': { description: '酒馆里的忍者小偷成员（忍者），安静地坐在角落。', thought: '端着酒碗，视线不离门口。' }
  };
  var WILD_TEXT = { '流浪刺客': { description: '荒野中游荡的流浪刺客（忍者小偷成员；本地概率遭遇原型）。', thought: '潜伏在暗处，观察路过的旅人。' } };
  // Generation scope: only major towns (place.type === 2, provisional taxonomy mapping) and the
  // three explicitly listed special places auto-generate town NPCs. minor-outpost / nest places
  // generate only when explicitly enabled through options (allowSubcategories / explicitPlaces).
  var GENERATION_POLICY = {
    autoSubcategories: ['major-town'],
    explicitPlaces: SPECIAL_BAR_TOWNS.slice(),
    allowExtraSubcategories: [],
    note: '默认只为主要城镇（暂定映射 place.type===2）、8 座蜂巢族之村（v0.122）与显式地点（枢纽城/叛军基地/中继站）自动生成；远部蜂巢族之村、次要前哨/巢穴仅在 options.allowSubcategories 或 options.explicitPlaces 显式开启时生成（本地规则）。'
  };
  var EPITHETS = ['灰耳', '沙眼', '独眼', '断角', '铁颚', '红砂', '薄壳', '锈钟', '长影', '枯灯', '七指', '白疤', '灰帽', '铁牙', '弯角', '黑砂'];
  var NAME_BANKS = {
    '绿原之子': ['阿兰', '贝德', '科林', '达尔', '伊万', '芬恩', '加文', '哈伦', '伊莎', '乔拉', '凯拉', '莉娜', '马洛', '诺拉'],
    '焦土之子': ['阿沙', '布兰', '赛拉', '杜恩', '埃拉', '法林', '格雷', '哈娜', '伊姆', '贾斯'],
    '沙克族': ['拉格', '乌鲁', '克鲁', '卡兹', '莎克', '布尔', '塔克', '格鲁', '穆拉', '索克'],
    '蜂巢族王子': ['卡伊', '缇克', '希克', '莫尔'],
    '蜂巢族兵蜂': ['喀', '里克', '萨恩', '图克'],
    '蜂巢族工蜂': ['缇', '莫', '乌', '吉'],
    '骨人': ['MK-7', '旧哨-12', '灰钟-3', '残灯-9', '铁经-4', '锈骨-8'],
    // v0.112: local-prototype cannibal given names (the reference lists no personal names).
    '食人族': ['阿砾', '布洛', '嘎尔', '杜姆', '卡恩', '莫格', '图坎', '萨鲁'],
    '食人族斯卡夫': ['小嘎', '瘦布', '细莫', '弯背', '黄涂']
  };
  var RACE_WEIGHTS = {
    '圣国': [['绿原之子', 80], ['焦土之子', 20]],
    '沙克王国': [['沙克族', 80], ['绿原之子', 20]],
    '联合城': [['绿原之子', 35], ['焦土之子', 28], ['沙克族', 18], ['蜂巢族王子', 5], ['蜂巢族兵蜂', 5], ['蜂巢族工蜂', 5], ['骨人', 4]],
    '默认': [['绿原之子', 38], ['焦土之子', 22], ['沙克族', 15], ['蜂巢族王子', 5], ['蜂巢族兵蜂', 8], ['蜂巢族工蜂', 7], ['骨人', 5]]
  };
  function clean(v) { return String(v === undefined || v === null ? '' : v).trim(); }
  function num(v, f) { var n = Number(v); return Number.isFinite(n) ? n : f; }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function round2(v) { return Math.round(v * 100) / 100; }
  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function hash(text) { var h = 2166136261, s = String(text || ''); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rngFor(seed) {
    var state = (Number(seed) >>> 0) || 1;
    function next() { state = (state + 0x6D2B79F5) | 0; var t = state; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
    return { next: next, pick: function(arr) { return arr[Math.floor(next() * arr.length) % arr.length]; }, int: function(a, b) { return a + Math.floor(next() * (b - a + 1)); }, range: function(pair) { return this.int(Number(pair[0]), Number(pair[1])); } };
  }
  function weightedPick(rng, weights) {
    var total = weights.reduce(function(sum, x) { return sum + x[1]; }, 0), roll = rng.next() * total;
    for (var i = 0; i < weights.length; i++) { roll -= weights[i][1]; if (roll <= 0) return weights[i][0]; }
    return weights[weights.length - 1][0];
  }
  function gameMinutes(state) {
    var m = String(state && state['角色信息'] && state['角色信息']['时间'] || '').match(/(\d+)\s*年\s*(\d+)\s*月\s*(\d+)\s*日\s*(\d+)\s*[:：]\s*(\d+)/);
    return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5])) / 60000 : null;
  }
  function dayCycle(state) { var minutes = gameMinutes(state); return minutes === null ? null : Math.floor(minutes / 1440); }
  function currentPlace(state) {
    if (!World || !World.findPlaceForLocation) return null;
    var resolved = World.findPlaceForLocation(state && state['角色信息'] && state['角色信息']['位置']);
    return resolved && resolved.place || null;
  }
  function findPlaceById(id) {
    var places = World && Array.isArray(World.PLACES) ? World.PLACES : [];
    for (var i = 0; i < places.length; i++) if (places[i] && places[i].id === id) return places[i];
    return null;
  }
  function taxonomyOf(place) {
    if (!place || !Taxonomy || typeof Taxonomy.classify !== 'function') return null;
    try { return Taxonomy.classify(place); } catch (e) { return null; }
  }
  function bindingLabel(target, fallback) {
    if (Profiles && typeof Profiles.building === 'function') {
      var resolved = Profiles.building(target);
      if (resolved && resolved.name) return resolved.name;
    }
    if (Profiles && Profiles.BUILDINGS && Profiles.BUILDINGS[target] && Profiles.BUILDINGS[target].name) return Profiles.BUILDINGS[target].name;
    if (LOGICAL_BUILDINGS[target]) return LOGICAL_BUILDINGS[target].name;
    return fallback || target || '';
  }
  function townClassification(place) {
    var tax = taxonomyOf(place);
    if (!tax || !tax.subcategory) return null;
    return {
      '子分类': tax.subcategory.id, '标签': tax.subcategory.label,
      '暂定': tax.provisional === true, '来源': 'KenshiTownTaxonomy',
      '分类说明': tax.classificationSource || ''
    };
  }
  function classificationView(place, townRec) {
    var c = townRec && townRec['分类'] || townClassification(place);
    if (!c) return null;
    return { subcategory: c['子分类'], label: c['标签'], provisional: c['暂定'] === true, source: c['来源'] || '' };
  }
  function bindingTypeLabel(type) {
    if (type === 'building') return '建筑';
    if (type === 'town') return '城镇整体';
    if (type === 'wilderness') return '野外/区域';
    return type || '';
  }
  function residentSquadId(placeOrId, roleId) {
    var rule = RESIDENT_SQUAD_RULES[roleId];
    if (!rule) return '';
    var pid = typeof placeOrId === 'string' ? placeOrId : (placeOrId && placeOrId.id || '');
    return rule.kind + ':' + pid + ':' + rule.squadKey;
  }
  function placeStub(placeId, townRec, fallbackName) {
    var found = findPlaceById(placeId);
    if (found) return found;
    return { id: placeId, name: { zh: fallbackName || (townRec && townRec['名称']) || placeId, en: '' }, faction: { zh: (townRec && townRec['控制派系']) || '未知', en: '' } };
  }
  function generationOptions(options) {
    options = options || {};
    var auto = GENERATION_POLICY.autoSubcategories.slice().concat(GENERATION_POLICY.allowExtraSubcategories || []);
    if (Array.isArray(options.allowSubcategories)) auto = auto.concat(options.allowSubcategories);
    var explicit = GENERATION_POLICY.explicitPlaces.slice();
    if (Array.isArray(options.explicitPlaces)) explicit = explicit.concat(options.explicitPlaces);
    return { auto: auto, explicit: explicit };
  }
  function isCannibalPlace(place) {
    return !!(Cannibals && Cannibals.isCannibalPlace && Cannibals.isCannibalPlace(place));
  }
  function isCannibalStronghold(place) {
    return isCannibalPlace(place) && place && place.name && place.name.zh === CANNIBAL_STRONGHOLD_PLACE;
  }
  function isHiveVillage(place) {
    if (!place) return false;
    if (HiveData && typeof HiveData.isHiveVillagePlace === 'function') return HiveData.isHiveVillagePlace(place);
    return !!(place.name && place.name.zh === HIVE_VILLAGE_PLACE);
  }
  function isSpiderFactory(place) {
    return !!(place && place.name && place.name.zh === '蜘蛛工厂');
  }
  function isSupportedTown(place, options) {
    if (!place) return false;
    // v0.122: Spider Factory (旧机器) is user-confirmed data-only: never auto-generated, even via explicitPlaces.
    if (isSpiderFactory(place)) return false;
    var cfg = generationOptions(options);
    if (cfg.explicit.indexOf(place.name && place.name.zh) !== -1) return true;
    // v0.112: cannibal places never fall into the generic major-town / minor-outpost rules.
    // Only 食人族之都 auto-generates (as a cannibal stronghold); other cannibal places are
    // generated only when explicitly named in options.explicitPlaces (handled above).
    if (isCannibalPlace(place)) return isCannibalStronghold(place);
    // v0.122: all 8 Western Hive villages (蜂巢族之村) auto-generate; 远部蜂巢族之村 stays data-only.
    if (isHiveVillage(place)) return true;
    var tax = taxonomyOf(place);
    var sub = tax && tax.subcategory ? tax.subcategory.id : (place.type === 2 ? 'major-town' : '');
    return !!sub && cfg.auto.indexOf(sub) !== -1;
  }
  function isUnitedCitiesPlace(place) {
    var f = place && place.faction || {};
    return /联合城|United\s+Cities/i.test(String(f.zh || '') + ' ' + String(f.en || ''));
  }
  function isTradeNinjaTown(place) { return !!(place && TRADE_NINJA_TOWNS.indexOf(place.name.zh) !== -1); }
  function sameTownRelation(rel, place) { return !!(rel && place && String(rel['位置'] || rel['location'] || '').indexOf(place.name.zh) !== -1); }
  function roleIdOf(rel) { try { var role = Roles && Roles.getRole(rel); return role ? role.id : ''; } catch (e) { return ''; } }
  function roleLabelOf(id) { var t = Roles && Roles.getType(id); return t ? t.label : id; }
  function isAnimal(rel) { return !!(Npc && Npc.isAnimalRelation && Npc.isAnimalRelation(rel)); }
  function ensureDynamic(state) {
    var dyn = state[STATE_KEY];
    if (!dyn || typeof dyn !== 'object') dyn = state[STATE_KEY] = {};
    if (!dyn['城镇'] || typeof dyn['城镇'] !== 'object') dyn['城镇'] = {};
    if (!dyn['小队'] || typeof dyn['小队'] !== 'object') dyn['小队'] = {};
    if (!Array.isArray(dyn['最近事件'])) dyn['最近事件'] = [];
    if (!Array.isArray(dyn['悬赏记录'])) dyn['悬赏记录'] = [];
    migrateDynamic(state, dyn);
    return dyn;
  }
  function setRelationBinding(meta, type, target, label) {
    meta['绑定类型'] = type; meta['绑定对象'] = target || ''; meta['绑定对象名称'] = label || '';
  }
  function applyBarSquadBinding(squad) {
    if (!squad || squad['绑定类型']) return squad;
    squad['绑定类型'] = 'town';
    squad['绑定对象'] = squad['城镇'] || '';
    squad['绑定对象名称'] = squad['城镇名'] || squad['城镇'] || '';
    squad['绑定建筑'] = null;
    squad['漫游'] = true;
    squad['随城镇刷新'] = true;
    squad['区域卸载保留'] = true;
    squad['刷新语义'] = '每日刷新原型';
    return squad;
  }
  function applyResidentSquadBinding(squad, place, roleId, bindingOverride) {
    var rule = RESIDENT_SQUAD_RULES[roleId];
    if (!squad || !rule) return squad;
    var target = bindingOverride && bindingOverride.target ? bindingOverride.target : rule.bindingTarget;
    var building = bindingOverride && bindingOverride.building !== undefined ? bindingOverride.building : rule.bindingBuilding;
    squad['绑定类型'] = rule.bindingType;
    squad['绑定对象'] = target;
    squad['绑定对象名称'] = bindingOverride && bindingOverride.label ? bindingOverride.label : bindingLabel(target, rule.bindingLabel);
    squad['绑定建筑'] = building;
    squad['漫游'] = false;
    squad['随城镇刷新'] = false;
    squad['区域卸载保留'] = true;
    return squad;
  }
  // Split a v1 mixed 'town:<id>:static' squad (bartender/general merchant were never squad
  // records; guards and residents shared one squad) into building-bound squads by member role.
  // Existing relations are re-archived, never regenerated; residents keep the remaining funds.
  function splitLegacyTownSquad(state, dyn, squad) {
    var placeId = squad['城镇'] || '';
    var townRec = dyn['城镇'][placeId] || null;
    var place = placeStub(placeId, townRec, squad['城镇名']);
    var legacyId = squad['编号'];
    var relations = Array.isArray(state['人际关系']) ? state['人际关系'] : [];
    var members = relations.filter(function(r) { return r && r['本地生成'] && r['本地生成']['小队'] === legacyId; });
    var groups = { bartender: [], general_merchant: [], guard: [], resident: [] };
    var leftover = 0;
    members.forEach(function(r) {
      var role = r['本地生成']['角色'] || roleIdOf(r);
      if (groups[role]) groups[role].push(r); else leftover += 1;
    });
    var madeIds = [];
    ['bartender', 'general_merchant', 'guard', 'resident'].forEach(function(roleId) {
      var group = groups[roleId];
      if (!group.length) return;
      var rule = RESIDENT_SQUAD_RULES[roleId];
      var newId = residentSquadId(place, roleId);
      var rec = dyn['小队'][newId];
      var isShopper = roleId === 'resident';
      var faction = group[0]['派系'] || squad['派系'] || (place.faction && place.faction.zh) || '未知';
      if (!rec || typeof rec !== 'object') {
        rec = dyn['小队'][newId] = {
          '编号': newId, '种类': rule.kind, '名称': place.name.zh + rule.suffix, '城镇': placeId, '城镇名': place.name.zh,
          '派系': faction, '成员': [], '成员名称': [],
          '资金': isShopper ? num(squad['资金'], 0) : 0,
          '初始资金': isShopper ? num(squad['初始资金'], num(squad['资金'], 0)) : 0,
          '上次购物周期': isShopper ? (squad['上次购物周期'] === undefined ? null : squad['上次购物周期']) : null,
          '购物次数': isShopper ? Math.max(0, Math.floor(num(squad['购物次数'], 0))) : 0,
          '购物记录': isShopper && Array.isArray(squad['购物记录']) ? clone(squad['购物记录']) : [],
          '创建周期': squad['创建周期'] === undefined ? null : squad['创建周期'],
          '迁移来源': legacyId
        };
        applyResidentSquadBinding(rec, place, roleId);
      }
      group.forEach(function(r) {
        var meta = r['本地生成'];
        if (rec['成员'].indexOf(meta['编号']) === -1) {
          rec['成员'].push(meta['编号']);
          rec['成员名称'] = Array.isArray(rec['成员名称']) ? rec['成员名称'] : [];
          rec['成员名称'].push(r['姓名'] || '');
        }
        meta['小队'] = newId;
        meta['种类'] = rule.kind;
        setRelationBinding(meta, rule.bindingType, rule.bindingTarget, bindingLabel(rule.bindingTarget, rule.bindingLabel));
      });
      madeIds.push(newId);
    });
    if (leftover > 0) {
      squad['迁移备注'] = '旧版混合小队：含未识别角色的成员，保留原样待核对。';
    } else {
      delete dyn['小队'][legacyId];
    }
    if (townRec && Array.isArray(townRec['常驻小队'])) {
      var list = townRec['常驻小队'].filter(function(id) { return id !== legacyId || leftover > 0; });
      madeIds.forEach(function(id) { if (list.indexOf(id) === -1) list.push(id); });
      townRec['常驻小队'] = list;
    }
  }
  // Ensure a building-bound squad exists for a resident-role relation (v1 bartender/general
  // merchant relations pointed at merchant:* squad ids that had no squad record).
  function ensureResidentSquadForRelation(dyn, r) {
    var meta = r['本地生成'];
    var roleId = meta['角色'] || roleIdOf(r);
    var rule = RESIDENT_SQUAD_RULES[roleId];
    if (!rule) return;
    var placeId = meta['城镇'] || '';
    var townRec = dyn['城镇'][placeId] || null;
    var place = placeStub(placeId, townRec, meta['城镇名']);
    var id = typeof meta['小队'] === 'string' && /^(merchant|guard|resident):/.test(meta['小队']) ? meta['小队'] : residentSquadId(place, roleId);
    // v0.118: wiki-derived merchants may be bound to a numbered building instance (e.g. bar#1).
    var override = null;
    if (meta['绑定对象'] && meta['绑定对象'] !== rule.bindingTarget) {
      var known = Profiles && typeof Profiles.building === 'function' ? !!Profiles.building(meta['绑定对象']) : false;
      if (!known && Profiles && Profiles.BUILDINGS && Profiles.BUILDINGS[meta['绑定对象']]) known = true;
      override = { target: meta['绑定对象'], label: meta['绑定对象名称'] || bindingLabel(meta['绑定对象'], rule.bindingLabel), building: known ? meta['绑定对象'] : rule.bindingBuilding };
    }
    var binding = roleBinding(roleId, override);
    var rec = dyn['小队'][id];
    if (!rec || typeof rec !== 'object') {
      var faction = r['派系'] || (place.faction && place.faction.zh) || '未知';
      rec = dyn['小队'][id] = {
        '编号': id, '种类': rule.kind, '名称': place.name.zh + rule.suffix, '城镇': placeId,
        '城镇名': place.name.zh || meta['城镇名'] || placeId, '派系': faction,
        '成员': [], '成员名称': [], '资金': 0, '初始资金': 0, '上次购物周期': null, '购物次数': 0, '购物记录': [],
        '创建周期': meta['周期'] === undefined ? null : meta['周期'], '迁移来源': 'v1-relation'
      };
      applyResidentSquadBinding(rec, place, roleId, override);
    }
    if (!rec['绑定类型']) applyResidentSquadBinding(rec, place, roleId, override);
    rec['成员'] = Array.isArray(rec['成员']) ? rec['成员'] : [];
    rec['成员名称'] = Array.isArray(rec['成员名称']) ? rec['成员名称'] : [];
    if (meta['编号'] && rec['成员'].indexOf(meta['编号']) === -1) {
      rec['成员'].push(meta['编号']);
      rec['成员名称'].push(r['姓名'] || '');
    }
    meta['小队'] = id;
    meta['种类'] = rule.kind;
    setRelationBinding(meta, binding.type, binding.target, binding.label);
    if (townRec) {
      if (!Array.isArray(townRec['常驻小队'])) townRec['常驻小队'] = [];
      if (townRec['常驻小队'].indexOf(id) === -1) townRec['常驻小队'].push(id);
    }
  }
  function migrateDynamic(state, dyn) {
    var current = Math.max(0, Math.ceil(num(dyn['版本'], 1)));
    if (current >= SCHEMA_VERSION) { dyn['版本'] = SCHEMA_VERSION; return dyn; }
    // 1) Town records: taxonomy classification and coverage placeholder (not captured).
    Object.keys(dyn['城镇']).forEach(function(id) {
      var rec = dyn['城镇'][id];
      if (!rec || typeof rec !== 'object') return;
      var place = placeStub(id, rec);
      if (rec['分类'] === undefined) rec['分类'] = townClassification(place);
      if (rec['覆盖'] === undefined) rec['覆盖'] = null;
      if (rec['覆盖状态'] === undefined) rec['覆盖状态'] = 'not-captured';
      rec['模型版本'] = SCHEMA_VERSION;
    });
    // 2) Existing bar squads gain town-wide binding; legacy mixed 'town' squads are split.
    Object.keys(dyn['小队']).forEach(function(sid) {
      var sq = dyn['小队'][sid];
      if (sq && typeof sq === 'object' && !sq['绑定类型'] && sq['种类'] === 'bar') applyBarSquadBinding(sq);
    });
    Object.keys(dyn['小队']).forEach(function(sid) {
      var sq = dyn['小队'][sid];
      if (sq && typeof sq === 'object' && !sq['绑定类型'] && sq['种类'] === 'town') splitLegacyTownSquad(state, dyn, sq);
    });
    // 3) Relations: guarantee resident-role relations have a building-bound squad + binding fields.
    var relations = Array.isArray(state['人际关系']) ? state['人际关系'] : [];
    relations.forEach(function(r) {
      var meta = r && r['本地生成'];
      if (!meta || typeof meta !== 'object') return;
      if (RESIDENT_SQUAD_RULES[meta['角色'] || roleIdOf(r)]) { ensureResidentSquadForRelation(dyn, r); return; }
      if (meta['绑定类型']) return;
      var sq = meta['小队'] && dyn['小队'][meta['小队']];
      if (sq && sq['绑定类型']) { setRelationBinding(meta, sq['绑定类型'], sq['绑定对象'], sq['绑定对象名称'] || ''); return; }
      if (meta['种类'] === 'bar') setRelationBinding(meta, 'town', meta['城镇'] || '', meta['城镇名'] || '');
    });
    dyn['版本'] = SCHEMA_VERSION;
    return dyn;
  }
  function addEvent(dyn, text) {
    if (!text) return;
    if (!Array.isArray(dyn['最近事件'])) dyn['最近事件'] = [];
    dyn['最近事件'].push(String(text));
    if (dyn['最近事件'].length > 40) dyn['最近事件'] = dyn['最近事件'].slice(-40);
  }
  // Create (or refresh) a building-bound resident squad record for generated town NPCs.
  function putResidentSquad(dyn, place, roleId, members, cycle, faction, funds, initialFunds, bindingOverride) {
    var rule = RESIDENT_SQUAD_RULES[roleId];
    var id = residentSquadId(place, roleId);
    var start = num(funds, 0), initial = initialFunds === undefined ? start : num(initialFunds, start);
    var rec = {
      '编号': id, '种类': rule.kind, '名称': place.name.zh + rule.suffix, '城镇': place.id, '城镇名': place.name.zh,
      '派系': faction || (place.faction && place.faction.zh) || '未知',
      '成员': members.map(function(m) { return m['本地生成']['编号']; }),
      '成员名称': members.map(function(m) { return m['姓名']; }),
      '资金': start, '初始资金': initial, '上次购物周期': null, '购物次数': 0, '购物记录': [], '创建周期': cycle
    };
    applyResidentSquadBinding(rec, place, roleId, bindingOverride);
    dyn['小队'][id] = rec;
    return rec;
  }
  function roleBinding(roleId, bindingOverride) {
    var rule = RESIDENT_SQUAD_RULES[roleId];
    var target = bindingOverride && bindingOverride.target ? bindingOverride.target : rule.bindingTarget;
    var building = bindingOverride && bindingOverride.building !== undefined ? bindingOverride.building : rule.bindingBuilding;
    return { type: rule.bindingType, target: target, label: bindingOverride && bindingOverride.label ? bindingOverride.label : bindingLabel(target, rule.bindingLabel), building: building };
  }
  function templateFor(roleId) {
    var list = Npc && Npc.NPC_TEMPLATES || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === roleId) return list[i];
    return null;
  }
  function raceForRole(roleId, place, rng) {
    var template = templateFor(roleId);
    if (template && Array.isArray(template.races) && template.races.length) return rng.pick(template.races);
    if (template && template.race) return template.race;
    var faction = place && place.faction && place.faction.zh || '';
    var key = Object.keys(RACE_WEIGHTS).filter(function(k) { return k !== '默认' && faction.indexOf(k) !== -1; })[0];
    return weightedPick(rng, RACE_WEIGHTS[key || '默认']);
  }
  function generatedName(race, rng, used) {
    var given = NAME_BANKS[race] || NAME_BANKS['绿原之子'];
    var base = race === '骨人' ? rng.pick(given) : rng.pick(EPITHETS) + '·' + rng.pick(given);
    var name = base, suffix = 2;
    while (used[name]) { name = base + '-' + suffix; suffix += 1; }
    used[name] = true;
    return name;
  }
  function fixedGeneratedName(fixed, used) {
    var base = clean(fixed), name = base, suffix = 2;
    while (used[name]) { name = base + '-' + suffix; suffix += 1; }
    used[name] = true;
    return name;
  }
  function inventoryFromMap(map) {
    return Object.keys(map || {}).map(function(name) { var qty = Math.max(0, Math.floor(num(map[name], 0))); return qty > 0 ? name + ':' + qty : ''; }).filter(Boolean);
  }
  function inventoryMap(list) {
    var out = {};
    (Array.isArray(list) ? list : []).forEach(function(item) {
      var parsed = Merchants && Merchants.parseInventoryItem ? Merchants.parseInventoryItem(item) : null;
      if (parsed && parsed.qty > 0) out[parsed.name] = (out[parsed.name] || 0) + parsed.qty;
    });
    return out;
  }
  function addInventoryItem(list, name, qty) {
    qty = Math.max(1, Math.floor(num(qty, 1)));
    for (var i = 0; i < list.length; i++) {
      var parsed = Merchants.parseInventoryItem(list[i]);
      if (parsed && parsed.name === name) { list[i] = name + ':' + (parsed.qty + qty); return true; }
    }
    list.push(name + ':' + qty); return true;
  }

  function buildBaseRelation(state, place, spec, ctx) {
    var template = templateFor(spec.roleId);
    var race = spec.race || raceForRole(spec.roleId, place, ctx.rng);
    var name = spec.fixedName ? fixedGeneratedName(spec.fixedName, ctx.used) : generatedName(race, ctx.rng, ctx.used);
    var rel = {
      '姓名': name, '关系类型': spec.relationType || '酒客', '好感度': spec.favor === undefined ? 0 : spec.favor,
      '描述': spec.description || ('本地城镇生成的' + roleLabelOf(spec.roleId) + '。'),
      '位置': spec.location || place.name.zh, '健康': 100, '饱食': 250,
      '想法': spec.thought || '观察着来往的旅人与酒客。',
      '来源': spec.source || '本地城镇生成'
    };
    rel['派系'] = spec.faction || (place.faction && place.faction.zh) || '未知';
    rel['类型'] = spec.roleId;
    rel['种族'] = race;
    if (spec.floor !== undefined && spec.floor !== null) {
      rel['楼层'] = spec.floorLabel || ('第' + spec.floor + '层');
      if (spec.furnitureName) rel['家具'] = spec.furnitureName;
    }
    if (template) rel['NPC原型'] = spec.roleId;
    if (template) rel['物品栏'] = inventoryFromMap(template.inventory || {});
    else {
      rel['性别'] = spec.gender === '男' || spec.gender === '女' ? spec.gender : (ctx.rng.next() < 0.5 ? '女' : '男');
      rel['物品栏'] = Array.isArray(spec.inventory) ? spec.inventory.slice() : [];
    }
    rel['本地生成'] = {
      '编号': 'gen:' + place.id + ':' + ctx.kind + ':' + ctx.cycle + ':' + ctx.ordinal + ':' + ctx.index,
      '城镇': place.id, '城镇名': place.name.zh, '小队': ctx.squadId || '', '种类': ctx.kind,
      '角色': spec.roleId, '周期': ctx.cycle, '可刷新': ctx.refreshable === true,
      '绑定类型': ctx.binding ? ctx.binding.type : '', '绑定对象': ctx.binding ? ctx.binding.target : '',
      '绑定对象名称': ctx.binding ? ctx.binding.label : ''
    };
    if (spec.floor !== undefined && spec.floor !== null) {
      rel['本地生成']['楼层'] = spec.floor;
      rel['本地生成']['楼层名称'] = spec.floorLabel || ('第' + spec.floor + '层');
      rel['本地生成']['家具'] = spec.furnitureId || null;
      rel['本地生成']['家具名称'] = spec.furnitureName || '';
      rel['本地生成']['站位'] = spec.spot || '';
      rel['本地生成']['楼层分配'] = '本地原型';
    }
    ctx.index += 1;
    return rel;
  }
  function existingRoleAtTown(state, place, roleId) {
    return (state['人际关系'] || []).some(function(r) { return r && sameTownRelation(r, place) && roleIdOf(r) === roleId; });
  }
  function townContext(rng, used) { return { rng: rng, used: used, index: 0 }; }
  function appendRelation(state, rel, ctx) {
    if (!ctx.squadId) ctx.squadId = '';
    var copy = Object.assign({}, ctx, { index: ctx.index });
    var built = buildBaseRelation(state, ctx.place, rel, copy);
    ctx.index = copy.index;
    state['人际关系'].push(built);
    return built;
  }
  function collectUsedNames(state) {
    var used = {};
    (state['人际关系'] || []).forEach(function(r) { if (r && r['姓名']) used[String(r['姓名'])] = true; });
    return used;
  }

  // v0.112: Cannibals stronghold (食人族之都 and any explicitly enabled cannibal place).
  // Roster comes from KenshiCannibals.townRoster (LOCAL PROTOTYPE counts: the reference gives
  // 食人族大巫 at 食人族之都 and 肉大人 at 第一村庄 but no per-town resident numbers). No
  // bartender, shopkeeper, guard, resident or bar squad is generated for cannibal places.
  function generateCannibalStronghold(state, place, cycle, dyn, events, rng, used, townRec) {
    var roster = Cannibals && typeof Cannibals.townRoster === 'function' ? Cannibals.townRoster(place.name.zh) : [];
    var members = [], created = [];
    var squadId = CANNIBAL_SQUAD_KIND + ':' + place.id + ':static';
    var ctx = { rng: rng, used: used, cycle: cycle, ordinal: 'static', kind: CANNIBAL_SQUAD_KIND, squadId: squadId, refreshable: false, place: place, index: 0, binding: { type: 'town', target: place.id, label: place.name.zh } };
    roster.forEach(function(spec) {
      var role = Cannibals.ROLES && Cannibals.ROLES[spec.roleId];
      if (!role) return;
      var count = Math.max(1, Math.floor(num(spec.count, 1)));
      var made = 0;
      for (var i = 0; i < count; i++) {
        var rel = appendRelation(state, {
          roleId: spec.roleId, relationType: role.label, favor: -100, faction: CANNIBAL_FACTION,
          race: role.race, gender: role.gender || '', fixedName: spec.fixedName && i === 0 ? spec.fixedName : '',
          description: '食人族据点生成的' + role.label + '（本地原型编制，资料未给逐城人数）。' + role.description,
          thought: role.thought, inventory: inventoryFromMap(role.inventory || {}), source: '本地食人族据点生成'
        }, ctx);
        members.push(rel); made += 1;
      }
      if (made) created.push(role.label + '×' + made);
    });
    if (!members.length) return false;
    dyn['小队'][squadId] = {
      '编号': squadId, '种类': CANNIBAL_SQUAD_KIND, '名称': place.name.zh + '食人族据点', '城镇': place.id, '城镇名': place.name.zh,
      '派系': CANNIBAL_FACTION,
      '成员': members.map(function(m) { return m['本地生成']['编号']; }),
      '成员名称': members.map(function(m) { return m['姓名']; }),
      '资金': 0, '初始资金': 0, '上次购物周期': null, '购物次数': 0, '购物记录': [], '创建周期': cycle,
      '绑定类型': 'town', '绑定对象': place.id, '绑定对象名称': place.name.zh, '绑定建筑': null,
      '漫游': false, '随城镇刷新': false, '区域卸载保留': true,
      '本地原型': true, '刷新语义': '常驻据点，不每日刷新（本地原型）'
    };
    townRec['常驻小队'].push(squadId);
    townRec['食人族据点'] = {
      '编号': squadId, '本地原型': true,
      '编制': roster.map(function(spec) { var role = Cannibals.ROLES[spec.roleId]; return { roleId: spec.roleId, label: role ? role.label : spec.roleId, count: spec.count, basis: spec.basis || '' }; })
    };
    addEvent(dyn, place.name.zh + '：生成食人族据点驻留成员（本地原型编制）' + created.join('、') + '。');
    return true;
  }

  // ---- v0.122: Western Hive village (蜂巢族之村) --------------------------------------------
  // User-confirmed scope: generate the village, open all three buildings (hive shop / robotics
  // shop / hive factory), hook all stock lists. Data comes from KenshiHiveData.
  function hiveFactoryDef() { return HiveData && HiveData.HIVE_FACTORY ? HiveData.HIVE_FACTORY : null; }
  function buildHiveFactoryStock(place, salt, now) {
    var def = hiveFactoryDef();
    if (!def || !Array.isArray(def.items) || !def.items.length) return { '库存': {}, '生成规则': 'hive-factory-wiki-v1', '已刷新': now, '下次刷新': now === null || now === undefined ? null : now + 1440 };
    var rng = rngFor(hash('hive-factory|' + place.id + '|' + String(salt || 'init')));
    var base = num(def.stockCount && def.stockCount.base, 55);
    var total = Math.max(0, Math.round(base * (0.8 + 0.4 * rng.next())));
    var stock = {}, offset = rng.int(0, def.items.length - 1);
    for (var i = 0; i < total; i++) {
      var name = def.items[(offset + i) % def.items.length];
      stock[name] = (stock[name] || 0) + 1;
    }
    return {
      '库存': stock, '库存基数': base, '刷新间隔小时': num(def.refreshHours, 24),
      '生成规则': 'hive-factory-wiki-v1', '已刷新': now === undefined ? null : now,
      '下次刷新': now === null || now === undefined ? null : now + num(def.refreshHours, 24) * 60,
      '刷新次数': 0, '分配说明': def.stockNote,
      '护甲清单': Array.isArray(def.armors) ? def.armors.slice() : [],
      '护甲说明': def.armorQualityNote || ''
    };
  }
  function ensureHiveFactoryStock(state, place, townRec, dyn, events) {
    var def = hiveFactoryDef();
    if (!def) return false;
    if (!townRec['建筑库存'] || typeof townRec['建筑库存'] !== 'object') townRec['建筑库存'] = {};
    var now = gameMinutes(state);
    var store = townRec['建筑库存'][HIVE_FACTORY_BUILDING_ID];
    if (!store || typeof store !== 'object') {
      townRec['建筑库存'][HIVE_FACTORY_BUILDING_ID] = buildHiveFactoryStock(place, 'init', now);
      return true;
    }
    if (now === null || store['下次刷新'] === null || store['下次刷新'] === undefined) return false;
    if (now < Number(store['下次刷新'])) return false;
    var count = Math.max(0, Math.floor(num(store['刷新次数'], 0))) + 1;
    var next = buildHiveFactoryStock(place, 'cycle|' + now + '|' + count, now);
    next['刷新次数'] = count;
    townRec['建筑库存'][HIVE_FACTORY_BUILDING_ID] = next;
    var total = Object.keys(next['库存'] || {}).reduce(function(s, k) { return s + Math.floor(num(next['库存'][k], 0)); }, 0);
    addEvent(dyn, place.name.zh + '：蜂巢族工厂库存已按24小时周期刷新（' + total + ' 件）。');
    return true;
  }
  function generateHiveVillage(state, place, cycle, dyn, events, rng, used, townRec) {
    var factory = hiveFactoryDef() || {};
    var workerRange = factory.residents && factory.residents.workers || { min: 7, max: 11 };
    var soldierCount = Math.max(0, Math.floor(num(factory.residents && factory.residents.roommates && factory.residents.roommates.count, 9)));
    var created = [];
    function hiveCtx(kind, squadId, binding) {
      return { rng: rng, used: used, cycle: cycle, ordinal: 'static', kind: kind, squadId: squadId, refreshable: false, place: place, index: 0, binding: binding };
    }
    var shopRoles = Profiles && typeof Profiles.shopRolesForTown === 'function' ? Profiles.shopRolesForTown(place.name.zh) : null;
    if (!shopRoles || !shopRoles.length) {
      shopRoles = [
        { roleId: 'hive_trader', buildingId: 'hive-shop', buildingName: '蜂巢族商店' },
        { roleId: 'hive_robotics_merchant', buildingId: 'hive-robotics-shop', buildingName: '机器人商店' }
      ];
    }
    shopRoles.forEach(function(roleSpec) {
      var roleId = roleSpec.roleId, text = MERCHANT_TEXT[roleId], rule = RESIDENT_SQUAD_RULES[roleId];
      if (!text || !rule || existingRoleAtTown(state, place, roleId)) return;
      var bindingOverride = { target: roleSpec.buildingId, label: roleSpec.buildingName, building: roleSpec.buildingId };
      var binding = roleBinding(roleId, bindingOverride);
      var squadId = residentSquadId(place, roleId);
      var rel = appendRelation(state, {
        roleId: roleId, relationType: text.relationType, favor: text.favor, faction: HIVE_FACTION,
        race: '蜂巢族王子', description: text.describe(place, roleSpec), thought: text.thought
      }, hiveCtx('merchant', squadId, binding));
      putResidentSquad(dyn, place, roleId, [rel], cycle, HIVE_FACTION, 0, undefined, bindingOverride);
      townRec['常驻小队'].push(squadId);
      created.push(roleLabelOf(roleId));
    });
    var workerCount = rng.int(num(workerRange.min, 7), num(workerRange.max, 11));
    var workerSquadId = residentSquadId(place, 'hive_worker');
    var workers = [];
    for (var wi = 0; wi < workerCount; wi++) {
      workers.push(appendRelation(state, {
        roleId: 'hive_worker', relationType: '工蜂', favor: 0, faction: HIVE_FACTION, race: '蜂巢族工蜂',
        description: place.name.zh + '蜂巢族工厂的工蜂，平时负责制作类的工艺劳动。', thought: '低头忙着手中的活计。'
      }, hiveCtx('resident', workerSquadId, roleBinding('hive_worker'))));
    }
    putResidentSquad(dyn, place, 'hive_worker', workers, cycle, HIVE_FACTION, 0);
    townRec['常驻小队'].push(workerSquadId);
    var soldierSquadId = residentSquadId(place, 'hive_soldier');
    var soldiers = [];
    for (var si = 0; si < soldierCount; si++) {
      soldiers.push(appendRelation(state, {
        roleId: 'hive_soldier', relationType: '兵蜂', favor: 0, faction: HIVE_FACTION, race: '蜂巢族兵蜂',
        description: place.name.zh + '蜂巢族工厂的兵蜂室友，负责守卫蜂巢和保护同伴。', thought: '握着长柄刀，警惕地巡视四周。'
      }, hiveCtx('guard', soldierSquadId, roleBinding('hive_soldier'))));
    }
    putResidentSquad(dyn, place, 'hive_soldier', soldiers, cycle, HIVE_FACTION, 0);
    townRec['常驻小队'].push(soldierSquadId);
    townRec['蜂巢之村'] = {
      '本地原型': true,
      '工蜂': { count: workerCount, range: [num(workerRange.min, 7), num(workerRange.max, 11)], basis: 'reference: hive factory 7~11 名工蜂' },
      '兵蜂': { count: soldierCount, basis: 'reference: 9 名兵蜂室友' },
      '交易员': '蜂巢族交易员×1（蜂巢族商店）',
      '机器商人': '蜂巢机器商人×1（机器人商店）'
    };
    ensureHiveFactoryStock(state, place, townRec, dyn, events);
    addEvent(dyn, place.name.zh + '：生成蜂巢族之村驻留成员（本地原型补充）' + created.concat(['工蜂×' + workerCount, '兵蜂×' + soldierCount]).join('、') + '。');
    return true;
  }
  /** Read-only view of the current hive village's factory stock and resident counts. */
  function hiveFactoryView(state) {
    var place = currentPlace(state);
    var dyn = state && state[STATE_KEY] || {};
    var townRec = place && dyn['城镇'] && dyn['城镇'][place.id] || null;
    var store = townRec && townRec['建筑库存'] && townRec['建筑库存'][HIVE_FACTORY_BUILDING_ID];
    if (!place || !isHiveVillage(place) || !store) return { ok: false, reason: 'no-hive-factory' };
    var stockMap = store['库存'] && typeof store['库存'] === 'object' ? store['库存'] : {};
    var order = hiveFactoryDef() && Array.isArray(hiveFactoryDef().items) ? hiveFactoryDef().items : [];
    var names = order.filter(function(n) { return Math.floor(num(stockMap[n], 0)) > 0; })
      .concat(Object.keys(stockMap).filter(function(n) { return order.indexOf(n) === -1 && Math.floor(num(stockMap[n], 0)) > 0; }));
    var stock = names.map(function(name) { return { name: name, qty: Math.floor(num(stockMap[name], 0)) }; });
    var total = stock.reduce(function(s, r) { return s + r.qty; }, 0);
    var rels = Array.isArray(state['人际关系']) ? state['人际关系'] : [];
    var members = rels.filter(function(r) { return r && r['本地生成'] && r['本地生成']['城镇'] === place.id && (r['本地生成']['角色'] === 'hive_worker' || r['本地生成']['角色'] === 'hive_soldier'); });
    var def = hiveFactoryDef() || {};
    return {
      ok: true, buildingId: HIVE_FACTORY_BUILDING_ID, name: def.name || '蜂巢族工厂',
      stock: stock, total: total, baseCount: num(store['库存基数'], num(def.stockCount && def.stockCount.base, 55)),
      nextRefresh: store['下次刷新'] === undefined ? null : store['下次刷新'], refreshHours: num(store['刷新间隔小时'], 24),
      refreshCount: Math.max(0, Math.floor(num(store['刷新次数'], 0))),
      ruleNote: store['分配说明'] || def.stockNote || '',
      armors: Array.isArray(store['护甲清单']) ? store['护甲清单'] : (def.armors || []),
      armorNote: store['护甲说明'] || def.armorQualityNote || '',
      workerCount: members.filter(function(r) { return r['本地生成']['角色'] === 'hive_worker'; }).length,
      soldierCount: members.filter(function(r) { return r['本地生成']['角色'] === 'hive_soldier'; }).length
    };
  }
  /** Take items from the current hive village's factory stock into the player's inventory. */
  function takeHiveFactoryItem(inputState, name, qty) {
    var out = clone(inputState || {});
    name = clean(name);
    qty = Math.max(1, Math.floor(num(qty, 1)));
    if (!name) return { ok: false, reason: 'item', message: '未指定要拿取的物品。' };
    var place = currentPlace(out);
    if (!place || !isHiveVillage(place)) return { ok: false, reason: 'not-hive-village', message: '当前不在蜂巢族之村。' };
    var dyn = ensureDynamic(out);
    var townRec = dyn['城镇'][place.id];
    var store = townRec && townRec['建筑库存'] && townRec['建筑库存'][HIVE_FACTORY_BUILDING_ID];
    if (!store || !store['库存'] || Math.floor(num(store['库存'][name], 0)) < qty) return { ok: false, reason: 'stock', message: '工厂库存里没有这么多「' + name + '」。' };
    var inv = out['物品栏'] = Array.isArray(out['物品栏']) ? out['物品栏'] : [];
    var existingIndex = -1;
    for (var i = 0; i < inv.length; i++) {
      var parsed = Merchants && Merchants.parseInventoryItem ? Merchants.parseInventoryItem(inv[i]) : null;
      if (parsed && parsed.name === name) { existingIndex = i; break; }
    }
    if (existingIndex < 0 && inv.length >= 20) return { ok: false, reason: 'full', message: '行囊已满（最多20种物品），无法再拿取新的物品。' };
    if (existingIndex >= 0) {
      var cur = Merchants.parseInventoryItem(inv[existingIndex]);
      inv[existingIndex] = name + ':' + (cur.qty + qty);
    } else {
      inv.push(name + ':' + qty);
    }
    store['库存'][name] = Math.floor(num(store['库存'][name], 0)) - qty;
    if (store['库存'][name] <= 0) delete store['库存'][name];
    addEvent(dyn, place.name.zh + '：从蜂巢族工厂拿取 ' + name + ' ×' + qty + '。');
    return { ok: true, state: out, item: name, qty: qty, message: '从蜂巢族工厂拿取 ' + name + ' ×' + qty + '。' };
  }

  function generateBaseTown(state, place, cycle, dyn, events) {
    var relations = state['人际关系'] = Array.isArray(state['人际关系']) ? state['人际关系'] : [];
    var rng = rngFor(hash('town|' + place.id + '|' + place.name.zh));
    var used = collectUsedNames(state);
    var townRec = {
      '名称': place.name.zh, '控制派系': place.faction && place.faction.zh || '未知', '首次生成周期': cycle,
      '最近周期': cycle, '常驻小队': [], '酒吧小队': null, '酒吧周期': null, '酒吧代次': 0, '本地生成': true,
      '分类': townClassification(place), '覆盖': null, '覆盖状态': 'not-captured', '模型版本': SCHEMA_VERSION
    };
    dyn['城镇'][place.id] = townRec;
    // v0.112: cannibal-controlled places use the cannibal stronghold roster only.
    if (isCannibalPlace(place)) return generateCannibalStronghold(state, place, cycle, dyn, events, rng, used, townRec);
    // v0.122: Western Hive villages generate their own trader/merchant/workers/soldiers.
    if (isHiveVillage(place)) return generateHiveVillage(state, place, cycle, dyn, events, rng, used, townRec);
    var created = [];
    var baseCtx = { rng: rng, used: used, cycle: cycle, ordinal: 'static', kind: 'merchant', squadId: '', refreshable: false, place: place, index: 0, binding: null };
    function nextBaseCtx(kind, squadId, ordinal, binding) {
      baseCtx.kind = kind; baseCtx.squadId = squadId || ''; baseCtx.ordinal = ordinal; baseCtx.place = place; baseCtx.binding = binding || null;
      return baseCtx;
    }
    // v0.118: shopkeepers come from the town's service buildings (KenshiTownProfiles), one
    // merchant per shopkeeper category, bound to the first building of that category. Places
    // without a town profile keep the old bartender + general merchant pair.
    var shopRoles = Profiles && typeof Profiles.shopRolesForTown === 'function' ? Profiles.shopRolesForTown(place.name.zh) : null;
    var merchantSpecs = shopRoles === null
      ? [{ roleId: 'bartender' }, { roleId: 'general_merchant' }]
      : shopRoles;
    merchantSpecs.forEach(function(roleSpec) {
      var roleId = roleSpec.roleId, text = MERCHANT_TEXT[roleId], rule = RESIDENT_SQUAD_RULES[roleId];
      if (!text || !rule || existingRoleAtTown(state, place, roleId)) return;
      var bindingOverride = roleSpec.buildingId ? { target: roleSpec.buildingId, label: roleSpec.buildingName, building: roleSpec.buildingId } : null;
      var binding = roleBinding(roleId, bindingOverride);
      var faction = roleId === 'bartender' && isTradeNinjaTown(place) ? TRADE_NINJA : (place.faction && place.faction.zh) || '未知';
      var shopSquadId = residentSquadId(place, roleId);
      var shopRel = appendRelation(state, {
        roleId: roleId, relationType: text.relationType, favor: text.favor, faction: faction,
        description: text.describe(place, roleSpec), thought: text.thought
      }, nextBaseCtx('merchant', shopSquadId, 'static', binding));
      putResidentSquad(dyn, place, roleId, [shopRel], cycle, faction, 0, undefined, bindingOverride);
      townRec['常驻小队'].push(shopSquadId);
      created.push(roleLabelOf(roleId));
    });
    // Guards form their own building-bound squad (logical post 'town-guard'); they do not shop.
    // Residents form a separate building-bound squad (small-residence) and are the shoppers.
    var localFaction = place.faction && place.faction.zh || '未知';
    var guardFaction = isTradeNinjaTown(place) ? TRADE_NINJA : localFaction;
    var guardCount = rng.int(2, 4), residentCount = rng.int(1, 3);
    var guardSquadId = residentSquadId(place, 'guard');
    var guardMembers = [];
    for (var gi = 0; gi < guardCount; gi++) {
      guardMembers.push(appendRelation(state, {
        roleId: 'guard', relationType: '守卫', favor: 5, faction: guardFaction,
        description: place.name.zh + '的本地守卫（' + (guardFaction === TRADE_NINJA ? '忍者商人警卫' : guardFaction) + '）。',
        thought: '守住街口，警惕麻烦。'
      }, nextBaseCtx('guard', guardSquadId, 'static', roleBinding('guard'))));
    }
    putResidentSquad(dyn, place, 'guard', guardMembers, cycle, guardFaction, 0);
    townRec['常驻小队'].push(guardSquadId);
    var residentSquadIdValue = residentSquadId(place, 'resident');
    var residentMembers = [], residentFunds = 0;
    for (var ri = 0; ri < residentCount; ri++) {
      residentMembers.push(appendRelation(state, {
        roleId: 'resident', relationType: '居民', favor: 0, faction: localFaction,
        description: place.name.zh + '的本地居民；按本地生活物资类别采购。',
        thought: '今天还得去店铺补些吃的。'
      }, nextBaseCtx('resident', residentSquadIdValue, 'static', roleBinding('resident'))));
      var residentRule = SHOPPER_RULES.resident;
      residentFunds += rng.range(residentRule.funds);
    }
    putResidentSquad(dyn, place, 'resident', residentMembers, cycle, localFaction, residentFunds);
    townRec['常驻小队'].push(residentSquadIdValue);
    if (created.length || guardMembers.length || residentMembers.length) addEvent(dyn, place.name.zh + '：生成' + created.concat(['守卫×' + guardMembers.length, '居民×' + residentMembers.length]).join('、') + '。');
    return residentMembers.length + guardMembers.length + created.length > 0;
  }

  function barRelationPreserved(rel) {
    if (!rel) return false;
    if (rel['已移交']) return false;
    if (/同伴|队友|伙伴/.test(String(rel['关系类型'] || ''))) return true;
    if (rel['本地生成'] && rel['本地生成']['可刷新'] === false) return true;
    return isIncapacitated(rel);
  }
  function refreshBarSquad(state, place, cycle, force, dyn, events) {
    var townRec = dyn['城镇'][place.id];
    var relations = state['人际关系'] = Array.isArray(state['人际关系']) ? state['人际关系'] : [];
    var previous = townRec['酒吧小队'];
    if (previous) {
      state['人际关系'] = relations = relations.filter(function(r) {
        var meta = r && r['本地生成'];
        if (!meta || meta['城镇'] !== place.id || meta['种类'] !== 'bar' || meta['小队'] !== previous) return true;
        return barRelationPreserved(r);
      });
      delete dyn['小队'][previous];
    }
    var ordinal = Math.max(0, Math.floor(num(townRec['酒吧代次'], 0))) + 1;
    var squadId = 'bar:' + place.id + ':' + cycle + ':' + ordinal;
    var rng = rngFor(hash('bar-squad|' + place.id + '|' + cycle + '|' + ordinal + (force ? '|force' : '')));
    var used = collectUsedNames(state);
    var special = SPECIAL_BAR_TOWNS.indexOf(place.name.zh) !== -1;
    var total = rng.int(3, 4), members = [];
    var localFaction = place.faction && place.faction.zh || '未知';
    var squadFaction = special ? DRIFTER_FACTION : localFaction;
    var specs = [{ roleId: 'drifter', relationType: '酒客', description: '本地酒馆小队的队长。', leader: true }];
    if (special) {
      specs.push({ roleId: 'bar_bounty_hunter', relationType: '酒客', description: '漂流者酒吧小队中的酒吧赏金猎人。', bountyHunter: true });
      while (specs.length < total) specs.push({ roleId: 'drifter', relationType: '酒客', description: '漂流者酒吧小队的成员。' });
    } else {
      while (specs.length < total) specs.push({ roleId: 'tavern_patron', relationType: '酒客', description: '本地酒馆里的酒客。' });
    }
    var ctx = { rng: rng, used: used, cycle: cycle, ordinal: ordinal, kind: 'bar', squadId: squadId, refreshable: true, place: place, index: 0, binding: { type: 'town', target: place.id, label: place.name.zh } };
    var funds = 0;
    specs.forEach(function(spec) {
      var rel = appendRelation(state, Object.assign({}, spec, { faction: squadFaction, favor: 0, thought: '和酒馆里的人交换着眼色。' }), ctx);
      var roleId = spec.roleId, rule = SHOPPER_RULES[roleId];
      if (rule) funds += rng.range(rule.funds);
      members.push({ id: rel['本地生成']['编号'], name: rel['姓名'], roleId: roleId, leader: !!spec.leader });
    });
    dyn['小队'][squadId] = {
      '编号': squadId, '种类': 'bar', '名称': special ? '漂流者酒吧小队' : place.name.zh + '酒馆客人',
      '城镇': place.id, '城镇名': place.name.zh, '派系': squadFaction, '成员': members.map(function(m) { return m.id; }),
      '成员名称': members.map(function(m) { return m.name; }), '资金': funds, '初始资金': funds,
      '上次购物周期': null, '购物次数': 0, '购物记录': [], '创建周期': cycle, '刷新代次': ordinal
    };
    applyBarSquadBinding(dyn['小队'][squadId]);
    townRec['酒吧小队'] = squadId;
    townRec['酒吧周期'] = cycle;
    townRec['酒吧代次'] = ordinal;
    townRec['最近周期'] = cycle;
    addEvent(dyn, place.name.zh + '：酒馆小队刷新（' + members.map(function(m) { return m.name + '·' + roleLabelOf(m.roleId); }).join('、') + '）。');
    return true;
  }

  // ---- v0.104: Shinobi Thieves (A) tower residents / (B) thieves bar squad / (C) wild assassins ----
  function shinobiData() { return Shinobi && typeof Shinobi === 'object' ? Shinobi : null; }
  function thievesRacePick(rng) {
    var data = shinobiData();
    var list = data && Array.isArray(data.RACE_WEIGHTS) ? data.RACE_WEIGHTS : [];
    var weights = list.map(function(r) { return [clean(r && r.race), num(r && r.weight, 0)]; }).filter(function(x) { return x[0] && x[1] > 0; });
    if (!weights.length) return weightedPick(rng, RACE_WEIGHTS['默认']);
    return weightedPick(rng, weights);
  }
  function applyThievesSquadBinding(squad, type, target, targetName, building) {
    squad['绑定类型'] = type;
    squad['绑定对象'] = target || '';
    squad['绑定对象名称'] = targetName || target || '';
    squad['绑定建筑'] = building === undefined ? null : building;
    squad['漫游'] = type !== 'building';
    squad['随城镇刷新'] = type === 'town';
    squad['区域卸载保留'] = true;
    if (type === 'town') squad['刷新语义'] = '每日刷新原型';
    if (type === 'wilderness') squad['刷新语义'] = '每日概率刷新原型（35%）';
    return squad;
  }
  function currentTowerBuilding(state) {
    if (!Profiles || typeof Profiles.resolve !== 'function') return null;
    var room = clean(state && state['场景状态'] && state['场景状态']['当前建筑']);
    if (!room) return null;
    var resolved = null;
    try { resolved = Profiles.resolve(state); } catch (e) { return null; }
    var found = null;
    (resolved && resolved.buildings || []).forEach(function(b) { if (b && b.name === room && b.kind === 'thieves-guild') found = b; });
    return found;
  }
  function towerResidentList(state, placeId) {
    var dyn = state && state[STATE_KEY] || {};
    var townRec = dyn['城镇'] && dyn['城镇'][placeId];
    var squadId = townRec && townRec['塔内小队'];
    if (!squadId) return [];
    var rels = Array.isArray(state['人际关系']) ? state['人际关系'] : [];
    return rels.filter(function(r) { return r && r['本地生成'] && r['本地生成']['小队'] === squadId; }).map(function(r) {
      var meta = r['本地生成'];
      var roleId = meta['角色'] || roleIdOf(r);
      var floor = meta['楼层'] === undefined || meta['楼层'] === null ? null : Number(meta['楼层']);
      return {
        name: r['姓名'], roleId: roleId, roleLabel: roleLabelOf(roleId), relationType: r['关系类型'] || '', description: r['描述'] || '', position: r['位置'] || '',
        floor: Number.isFinite(floor) ? floor : null, floorLabel: meta['楼层名称'] || r['楼层'] || '',
        furniture: meta['家具'] || null, furnitureName: meta['家具名称'] || r['家具'] || '',
        spot: meta['站位'] || '', placementLocalPrototype: meta['楼层分配'] === '本地原型'
      };
    });
  }
  // v0.108: floor/furniture binding helpers. Placement comes from KenshiShinobiThieves.TOWER_PLACEMENT
  // (local prototype rules, explicitly not original data).
  function towerFloorData(data) { return data && data.TOWER && Array.isArray(data.TOWER.floors) ? data.TOWER.floors : []; }
  function towerFloorLabel(data, level) {
    var floors = towerFloorData(data);
    for (var i = 0; i < floors.length; i++) if (Number(floors[i].level) === Number(level)) return floors[i].label || ('第' + level + '层');
    return '第' + level + '层';
  }
  function towerPlacementFor(data, roleId, ordinal) {
    var table = data && data.TOWER_PLACEMENT && data.TOWER_PLACEMENT.localPrototype && data.TOWER_PLACEMENT.residents ? data.TOWER_PLACEMENT : null;
    if (!table) return null;
    var rule = table.residents[roleId];
    if (!rule) return null;
    var pick = Array.isArray(rule) ? rule[Math.max(0, ordinal) % rule.length] : rule;
    if (!pick) return null;
    var floor = Number(pick.floor);
    return {
      floor: floor, floorLabel: towerFloorLabel(data, floor),
      furnitureId: pick.furnitureId || null, furnitureName: pick.furnitureName || '',
      spot: pick.spot || ''
    };
  }
  function applyPlacementToRelation(rel, placement) {
    if (!rel || !placement || !rel['本地生成'] || typeof rel['本地生成'] !== 'object') return false;
    var meta = rel['本地生成'], changed = false;
    if (meta['楼层'] !== placement.floor) { meta['楼层'] = placement.floor; changed = true; }
    if (meta['楼层名称'] !== placement.floorLabel) { meta['楼层名称'] = placement.floorLabel; changed = true; }
    if (meta['家具'] === undefined || (meta['家具'] || null) !== (placement.furnitureId || null)) { meta['家具'] = placement.furnitureId || null; changed = true; }
    if (meta['家具名称'] !== placement.furnitureName) { meta['家具名称'] = placement.furnitureName; changed = true; }
    if (meta['站位'] !== placement.spot) { meta['站位'] = placement.spot; changed = true; }
    if (meta['楼层分配'] !== '本地原型') { meta['楼层分配'] = '本地原型'; changed = true; }
    if (rel['楼层'] !== placement.floorLabel) { rel['楼层'] = placement.floorLabel; changed = true; }
    if (placement.furnitureName) { if (rel['家具'] !== placement.furnitureName) { rel['家具'] = placement.furnitureName; changed = true; } }
    else if (rel['家具'] !== undefined) { delete rel['家具']; changed = true; }
    return changed;
  }
  function towerFloorDistribution(state, squadId) {
    var out = {};
    (Array.isArray(state['人际关系']) ? state['人际关系'] : []).forEach(function(r) {
      if (!r || !r['本地生成'] || r['本地生成']['小队'] !== squadId) return;
      var floor = r['本地生成']['楼层'];
      if (floor === undefined || floor === null) return;
      var key = String(floor);
      if (!out[key]) out[key] = [];
      out[key].push(r['本地生成']['编号']);
    });
    return out;
  }
  function backfillTowerFloorPlacement(state, data, squadId) {
    var ordinals = {}, changed = false;
    (Array.isArray(state['人际关系']) ? state['人际关系'] : []).forEach(function(r) {
      if (!r || !r['本地生成'] || r['本地生成']['小队'] !== squadId) return;
      var meta = r['本地生成'];
      var roleId = meta['角色'] || roleIdOf(r);
      var ord = ordinals[roleId] || 0;
      ordinals[roleId] = ord + 1;
      var placement = towerPlacementFor(data, roleId, ord);
      if (placement && applyPlacementToRelation(r, placement)) changed = true;
    });
    return changed;
  }
  function towerResidentSpecs(data, rng) {
    var tower = data && data.TOWER && data.TOWER.residents && data.TOWER.residents.tower || [];
    var specs = [], roleOrdinals = {};
    tower.forEach(function(entry) {
      var roleName = clean(entry && entry.role);
      var roleId = TOWER_ROLE_IDS[roleName];
      if (!roleId) return;
      var n = 0;
      if (typeof entry.count === 'number') n = entry.count;
      else if (entry.count && typeof entry.count === 'object') n = rng.int(num(entry.count.min, 0), num(entry.count.max, 0));
      var inventory = roleId === 'surgeon_guild' && data.SURGEON && data.SURGEON.inventory ? inventoryFromMap(data.SURGEON.inventory) : [];
      for (var i = 0; i < n; i++) {
        var text = TOWER_RESIDENT_TEXT[roleName] || {};
        var ordinal = roleOrdinals[roleId] || 0;
        roleOrdinals[roleId] = ordinal + 1;
        var placement = towerPlacementFor(data, roleId, ordinal);
        specs.push(Object.assign({
          roleId: roleId, relationType: roleName, leader: !!entry.leader, favor: 0,
          description: text.description || ('盗贼塔里的' + roleName + '。'), thought: text.thought || '',
          race: thievesRacePick(rng), inventory: inventory.slice()
        }, placement || {}));
      }
    });
    return specs;
  }
  /** (A) Spawn the tower's resident NPCs the first time the player is inside a Thieves' Tower.
   *  Idempotent; bindingType 'building' / target+建筑 'thieves-tower'. Pure (input is cloned).
   *  v0.108: binds each resident to a floor + furniture/spot (local prototype), and back-fills
   *  old saves that already have tower residents but no floor fields (no new NPCs). */
  function ensureTowerResidents(inputState) {
    var out = clone(inputState || {});
    var place = currentPlace(out);
    var building = currentTowerBuilding(out);
    var data = shinobiData();
    if (!building || !place || !data || typeof data.isTowerTown !== 'function' || !data.isTowerTown(place.name.zh)) {
      return { ok: false, reason: 'not-tower', changed: false, created: false, state: out, members: [] };
    }
    var cycle = dayCycle(out);
    if (cycle === null) return { ok: false, reason: 'invalid-time', changed: false, created: false, state: out, members: [] };
    var dyn = ensureDynamic(out);
    var townRec = dyn['城镇'][place.id];
    if (!townRec) {
      if (!isSupportedTown(place)) return { ok: false, reason: 'not-supported-town', changed: false, created: false, state: out, members: [] };
      generateBaseTown(out, place, cycle, dyn, []);
      townRec = dyn['城镇'][place.id];
    }
    var squadId = 'tower:' + place.id + ':static';
    var existingNames = towerResidentList(out, place.id);
    if (existingNames.length && dyn['小队'][squadId]) {
      townRec['塔内小队'] = squadId;
      if (!Array.isArray(townRec['常驻小队'])) townRec['常驻小队'] = [];
      if (townRec['常驻小队'].indexOf(squadId) === -1) townRec['常驻小队'].push(squadId);
      var existingSquad = dyn['小队'][squadId];
      var floorChanged = backfillTowerFloorPlacement(out, data, squadId);
      var dist = towerFloorDistribution(out, squadId);
      if (JSON.stringify(existingSquad['楼层分布'] || null) !== JSON.stringify(dist)) { existingSquad['楼层分布'] = dist; floorChanged = true; }
      if (floorChanged) addEvent(dyn, place.name.zh + '：盗贼塔常驻小队已补齐楼层/家具绑定（本地原型，不新增人物）。');
      return { ok: true, changed: floorChanged, created: false, floorBackfilled: floorChanged, state: out, squadId: squadId, members: towerResidentList(out, place.id), towerName: building.name };
    }
    var rng = rngFor(hash('tower-residents|' + place.id));
    var used = collectUsedNames(out);
    var towerName = building.name || '盗贼塔';
    var specs = towerResidentSpecs(data, rng);
    var ctx = { rng: rng, used: used, cycle: cycle, ordinal: 'static', kind: TOWER_SQUAD_KIND, squadId: squadId, refreshable: false, place: place, index: 0, binding: { type: 'building', target: TOWER_BUILDING_ID, label: towerName } };
    var members = specs.map(function(spec) {
      var rel = appendRelation(out, Object.assign({ faction: THIEVES_FACTION, favor: 0, source: '盗贼塔生成', location: place.name.zh + ' · ' + towerName }, spec), ctx);
      return { id: rel['本地生成']['编号'], name: rel['姓名'], roleId: spec.roleId, roleLabel: roleLabelOf(spec.roleId), leader: !!spec.leader, floor: spec.floor === undefined ? null : spec.floor };
    });
    var rec = {
      '编号': squadId, '种类': TOWER_SQUAD_KIND, '名称': place.name.zh + '盗贼塔常驻小队', '城镇': place.id, '城镇名': place.name.zh,
      '派系': THIEVES_FACTION, '成员': members.map(function(m) { return m.id; }), '成员名称': members.map(function(m) { return m.name; }),
      '资金': 0, '初始资金': 0, '上次购物周期': null, '购物次数': 0, '购物记录': [], '创建周期': cycle,
      '楼层分布': towerFloorDistribution(out, squadId)
    };
    applyThievesSquadBinding(rec, 'building', TOWER_BUILDING_ID, towerName, TOWER_BUILDING_ID);
    dyn['小队'][squadId] = rec;
    townRec['塔内小队'] = squadId;
    if (!Array.isArray(townRec['常驻小队'])) townRec['常驻小队'] = [];
    if (townRec['常驻小队'].indexOf(squadId) === -1) townRec['常驻小队'].push(squadId);
    addEvent(dyn, place.name.zh + '：盗贼塔常驻小队生成（' + members.map(function(m) { return m.roleLabel + '·' + m.name; }).join('、') + '）。');
    if (Npc && Npc.ensureRelationProfiles) out = Npc.ensureRelationProfiles(out);
    return { ok: true, changed: true, created: true, state: out, squadId: squadId, members: towerResidentList(out, place.id), towerName: towerName };
  }
  function towerResidentsView(state) {
    var place = currentPlace(state);
    if (!place) return { ok: false, members: [] };
    var dyn = state && state[STATE_KEY] || {};
    var townRec = dyn['城镇'] && dyn['城镇'][place.id] || null;
    var squadId = townRec && townRec['塔内小队'];
    var sq = squadId && dyn['小队'] && dyn['小队'][squadId];
    if (!sq) return { ok: false, members: [] };
    return { ok: true, id: squadId, name: sq['名称'], towerName: sq['绑定对象名称'] || '盗贼塔', binding: squadBindingView(sq), members: towerResidentList(state, place.id) };
  }
  function thievesBarEligible(place) {
    var data = shinobiData();
    if (!place || !data || typeof data.isBarSquadController !== 'function') return false;
    var faction = clean(place.faction && place.faction.zh);
    return !!faction && data.isBarSquadController(faction);
  }
  /** (B) Extra town-bound 「忍者小偷酒吧小队」 in towns whose controlling faction is one of the
   *  6 recorded controller factions. Coexists with the default bar squad; daily refresh prototype. */
  function ensureThievesBarSquad(state, place, cycle, force, dyn, events) {
    if (!thievesBarEligible(place)) return false;
    var townRec = dyn['城镇'] && dyn['城镇'][place.id];
    if (!townRec) return false;
    var previous = townRec['帮派酒吧小队'];
    var need = force === true || !previous || num(townRec['帮派酒吧周期'], -Infinity) < cycle;
    if (!need) return false;
    var data = shinobiData();
    var roleNames = data && data.TOWER && data.TOWER.residents && data.TOWER.residents.bar || [];
    var relations = state['人际关系'] = Array.isArray(state['人际关系']) ? state['人际关系'] : [];
    if (previous) {
      state['人际关系'] = relations = relations.filter(function(r) {
        var meta = r && r['本地生成'];
        if (!meta || meta['城镇'] !== place.id || meta['种类'] !== THIEVES_BAR_KIND || meta['小队'] !== previous) return true;
        return barRelationPreserved(r);
      });
      delete dyn['小队'][previous];
    }
    var ordinal = Math.max(0, Math.floor(num(townRec['帮派酒吧代次'], 0))) + 1;
    var squadId = 'thieves-bar:' + place.id + ':' + cycle + ':' + ordinal;
    var rng = rngFor(hash('thieves-bar|' + place.id + '|' + cycle + '|' + ordinal + (force === true ? '|force' : '')));
    var used = collectUsedNames(state);
    var specs = [];
    roleNames.forEach(function(roleName) {
      var name = clean(roleName);
      var roleId = THIEVES_BAR_ROLE_IDS[name];
      if (!roleId) return;
      var text = THIEVES_BAR_TEXT[name] || {};
      specs.push({ roleName: name, roleId: roleId, relationType: name, description: text.description || (place.name.zh + '酒馆里的' + name + '。'), thought: text.thought || '和酒馆里的人交换着眼色。' });
    });
    if (!specs.length) return false;
    // Local prototype composition: one of each recorded bar role (小偷 / 小偷销赃犯 / 忍者) + 0–1 extra 小偷.
    if (rng.int(0, 1) === 1) {
      var extra = specs[0];
      specs.push({ roleName: extra.roleName, roleId: extra.roleId, relationType: extra.relationType, description: extra.description, thought: extra.thought });
    }
    specs.forEach(function(spec) { spec.race = thievesRacePick(rng); });
    var ctx = { rng: rng, used: used, cycle: cycle, ordinal: ordinal, kind: THIEVES_BAR_KIND, squadId: squadId, refreshable: true, place: place, index: 0, binding: { type: 'town', target: place.id, label: place.name.zh } };
    var members = specs.map(function(spec) {
      var rel = appendRelation(state, Object.assign({ faction: THIEVES_FACTION, favor: 0, source: '本地城镇生成' }, spec), ctx);
      return { id: rel['本地生成']['编号'], name: rel['姓名'], roleId: spec.roleId };
    });
    var squad = {
      '编号': squadId, '种类': THIEVES_BAR_KIND, '名称': place.name.zh + '忍者小偷酒吧小队',
      '城镇': place.id, '城镇名': place.name.zh, '派系': THIEVES_FACTION,
      '成员': members.map(function(m) { return m.id; }), '成员名称': members.map(function(m) { return m.name; }),
      '资金': 0, '初始资金': 0, '上次购物周期': null, '购物次数': 0, '购物记录': [], '创建周期': cycle, '刷新代次': ordinal
    };
    applyThievesSquadBinding(squad, 'town', place.id, place.name.zh, null);
    dyn['小队'][squadId] = squad;
    townRec['帮派酒吧小队'] = squadId;
    townRec['帮派酒吧周期'] = cycle;
    townRec['帮派酒吧代次'] = ordinal;
    townRec['最近周期'] = cycle;
    var text = place.name.zh + '：忍者小偷酒吧小队刷新（' + members.map(function(m) { return m.name + '·' + roleLabelOf(m.roleId); }).join('、') + '）。';
    addEvent(dyn, text);
    if (Array.isArray(events)) events.push(text);
    return true;
  }
  /** (C) Daily per-region 35% roll for 流浪刺客 at non-town places inside the 7 recorded wild regions.
   *  One roll per region per game day (idempotent); a hit spawns 2–3 members bound to the region. */
  function syncWilderness(inputState, options) {
    options = options || {};
    var next = clone(inputState || {});
    var data = shinobiData();
    if (!data || typeof data.isWildRegion !== 'function' || !World || typeof World.findPlaceForLocation !== 'function') {
      return { ok: false, reason: 'no-data', changed: false, state: next, members: [] };
    }
    var located = World.findPlaceForLocation(next['角色信息'] && next['角色信息']['位置']);
    var region = located && located.region || null;
    var place = located && located.place || null;
    var regionName = region && region.name && region.name.zh || '';
    if (!region || !data.isWildRegion(regionName)) return { ok: true, reason: 'not-wild-region', changed: false, state: next, region: regionName, members: [] };
    if (!place || isSupportedTown(place)) return { ok: true, reason: 'not-wild-place', changed: false, state: next, region: regionName, members: [] };
    var cycle = dayCycle(next);
    if (cycle === null) return { ok: false, reason: 'invalid-time', changed: false, state: next, region: regionName, members: [] };
    var dyn = ensureDynamic(next);
    if (!dyn['野外'] || typeof dyn['野外'] !== 'object') dyn['野外'] = {};
    var rec = dyn['野外'][region.id];
    if (rec && rec['周期'] === cycle && options.force !== true) {
      return { ok: true, reason: 'already-rolled', changed: false, hit: rec['命中'] === true, spawned: false, state: next, region: regionName, regionId: region.id, cycle: cycle, squadId: rec['小队'] || null, members: [] };
    }
    var previous = rec && rec['小队'] || null;
    if (previous) {
      var relations = next['人际关系'] = Array.isArray(next['人际关系']) ? next['人际关系'] : [];
      next['人际关系'] = relations.filter(function(r) {
        var meta = r && r['本地生成'];
        if (!meta || meta['种类'] !== WILD_SQUAD_KIND || meta['小队'] !== previous) return true;
        return barRelationPreserved(r);
      });
      delete dyn['小队'][previous];
    }
    var ordinal = Math.max(0, Math.floor(num(rec && rec['代次'], 0))) + 1;
    var rng = rngFor(hash('wild|' + region.id + '|' + cycle + '|' + (options.force === true ? 'force' : 'normal')));
    var hit = rng.next() < WILD_CHANCE;
    var squadId = null, members = [];
    if (hit) {
      var wildNames = data.TOWER && data.TOWER.residents && data.TOWER.residents.wild || [];
      var roleName = clean(wildNames[0]) || '流浪刺客';
      var roleId = WILD_ROLE_IDS[roleName] || 'wandering_assassin';
      var count = rng.int(WILD_SIZE[0], WILD_SIZE[1]);
      squadId = 'wild:' + region.id + ':' + cycle + ':' + ordinal;
      var used = collectUsedNames(next);
      var wildText = WILD_TEXT[roleName] || {};
      var ctx = { rng: rng, used: used, cycle: cycle, ordinal: ordinal, kind: WILD_SQUAD_KIND, squadId: squadId, refreshable: true, place: place, index: 0, binding: { type: 'wilderness', target: regionName, label: regionName } };
      for (var i = 0; i < count; i++) {
        var rel = appendRelation(next, { roleId: roleId, relationType: roleName, favor: 0, faction: THIEVES_FACTION, source: '本地野外生成', description: wildText.description || (regionName + '荒野中游荡的' + roleName + '。'), thought: wildText.thought || '', race: thievesRacePick(rng) }, ctx);
        members.push({ id: rel['本地生成']['编号'], name: rel['姓名'], roleId: roleId, roleLabel: roleLabelOf(roleId) });
      }
      var squad = {
        '编号': squadId, '种类': WILD_SQUAD_KIND, '名称': regionName + '流浪刺客', '城镇': '', '城镇名': regionName,
        '区域': regionName, '区域id': region.id, '派系': THIEVES_FACTION,
        '成员': members.map(function(m) { return m.id; }), '成员名称': members.map(function(m) { return m.name; }),
        '资金': 0, '初始资金': 0, '上次购物周期': null, '购物次数': 0, '购物记录': [], '创建周期': cycle, '刷新代次': ordinal
      };
      applyThievesSquadBinding(squad, 'wilderness', regionName, regionName, null);
      dyn['小队'][squadId] = squad;
      addEvent(dyn, regionName + '：野外遭遇' + roleName + '小队×' + count + '（每日35%概率本地原型，绑定区域）。');
      if (Npc && Npc.ensureRelationProfiles) next = Npc.ensureRelationProfiles(next);
    }
    dyn = ensureDynamic(next);
    if (!dyn['野外'] || typeof dyn['野外'] !== 'object') dyn['野外'] = {};
    dyn['野外'][region.id] = { '区域': regionName, '区域id': region.id, '周期': cycle, '代次': ordinal, '命中': hit, '小队': squadId };
    return { ok: true, reason: hit ? 'spawned' : 'miss', changed: true, hit: hit, spawned: hit, state: next, region: regionName, regionId: region.id, cycle: cycle, squadId: squadId, memberNames: members.map(function(m) { return m.name; }), members: members };
  }

  var ITEM_CATEGORIES = [
    ['splint', /夹板/],
    ['firstaid', /急救包/],
    ['narcotics', /清酒|朗姆酒|大麻|格洛格酒/],
    ['food', /干肉|米饭|面包|食物|口粮|饭|肉干/],
    ['misc', /钢锯|布料|铁板|建筑材料|绳索|奢侈品/]
  ];
  function itemCategory(name) {
    for (var i = 0; i < ITEM_CATEGORIES.length; i++) if (ITEM_CATEGORIES[i][1].test(String(name || ''))) return ITEM_CATEGORIES[i][0];
    return '';
  }
  function merchantEntries(state, place) {
    var entries = [];
    (state['人际关系'] || []).forEach(function(rel, index) {
      if (!rel || isAnimal(rel) || !sameTownRelation(rel, place) || !Merchants || !Merchants.identifyMerchant(rel)) return;
      entries.push({ index: index, name: rel['姓名'] });
    });
    return entries;
  }
  function ensureTownMerchantProfiles(state, place) {
    var out = clone(state), entries = merchantEntries(out, place);
    entries.forEach(function(entry) {
      var ensured = Merchants.ensureMerchantProfile(out, entry.index);
      if (ensured && ensured.ok) out = ensured.state;
      // v0.122: wiki-stocked merchants (Hive robotics shop) restock on their 24h cycle.
      if (Merchants.refreshMerchant) {
        var refreshed = Merchants.refreshMerchant(out, entry.index);
        if (refreshed && refreshed.ok && refreshed.state) out = refreshed.state;
      }
    });
    return out;
  }
  function addProfileInventory(rel, name, qty) {
    if (!rel['战斗档案'] || typeof rel['战斗档案'] !== 'object') return;
    rel['战斗档案'].inventory = inventoryMap(rel['物品栏']);
  }
  function simulateShopping(input, place, cycle, options) {
    options = options || {};
    var out = ensureTownMerchantProfiles(input, place);
    var dyn = out[STATE_KEY];
    var merchants = [];
    (out['人际关系'] || []).forEach(function(rel, index) {
      if (!rel || isAnimal(rel) || !sameTownRelation(rel, place) || !Merchants.identifyMerchant(rel)) return;
      if (rel['交易档案'] && rel['交易档案']['库存']) merchants.push({ index: index, name: rel['姓名'] });
    });
    var events = [], processed = 0;
    if (!merchants.length || !dyn) return { state: out, events: events, processed: processed };
    var squadIds = Object.keys(dyn['小队'] || {}).filter(function(id) {
      var squad = dyn['小队'][id];
      return squad && squad['城镇'] === place.id && (squad['种类'] === 'bar' || squad['种类'] === 'resident' || squad['种类'] === 'town');
    });
    squadIds.forEach(function(squadId) {
      var squad = dyn['小队'][squadId];
      if (!options.force && num(squad['上次购物周期'], -Infinity) >= cycle) return;
      var members = (out['人际关系'] || []).filter(function(r) { return r && r['本地生成'] && r['本地生成']['小队'] === squadId; });
      var purchases = [];
      members.forEach(function(member) {
        var roleId = roleIdOf(member), rule = SHOPPER_RULES[roleId];
        if (!rule || isIncapacitated(member)) return;
        var funds = num(squad['资金'], 0);
        if (funds <= 0) return;
        var eligible = [];
        merchants.forEach(function(merchant) {
          var mRel = out['人际关系'][merchant.index], profile = mRel && mRel['交易档案'];
          if (!profile || !profile['库存']) return;
          Object.keys(profile['库存']).forEach(function(name) {
            if (Math.floor(num(profile['库存'][name], 0)) <= 0) return;
            var category = itemCategory(name);
            if (!category || rule.categories.indexOf(category) === -1) return;
            var eco = Merchants.itemEconomics(out, name);
            if (!eco || eco.buyPrice === null || eco.buyPrice > funds) return;
            eligible.push({ merchantIndex: merchant.index, merchantName: merchant.name, name: name, price: eco.buyPrice });
          });
        });
        if (!eligible.length) return;
        eligible.sort(function(a, b) { return a.name.localeCompare(b.name, 'zh-CN') || a.merchantIndex - b.merchantIndex; });
        var memberSeed = hash(place.id + '|' + cycle + '|' + squadId + '|' + member['本地生成']['编号']);
        var choice = eligible[hash(String(memberSeed) + '|pick') % eligible.length];
        var shopRel = out['人际关系'][choice.merchantIndex], shopProfile = shopRel && shopRel['交易档案'];
        if (!shopProfile || Math.floor(num(shopProfile['库存'][choice.name], 0)) <= 0) return;
        shopProfile['库存'][choice.name] = Math.floor(num(shopProfile['库存'][choice.name], 0)) - 1;
        shopProfile['开币'] = round2(num(shopProfile['开币'], 0) + choice.price);
        squad['资金'] = round2(funds - choice.price);
        member['物品栏'] = Array.isArray(member['物品栏']) ? member['物品栏'] : [];
        addInventoryItem(member['物品栏'], choice.name, 1);
        addProfileInventory(member, choice.name, 1);
        purchases.push({ '周期': cycle, '成员': member['姓名'], '商人': choice.merchantName, '物品': choice.name, '数量': 1, '价格': choice.price });
      });
      squad['上次购物周期'] = cycle;
      squad['购物次数'] = Math.max(0, Math.floor(num(squad['购物次数'], 0))) + 1;
      squad['购物记录'] = (Array.isArray(squad['购物记录']) ? squad['购物记录'] : []).concat(purchases).slice(-12);
      processed += purchases.length;
      if (purchases.length) {
        var text = place.name.zh + ' · ' + squad['名称'] + '采购：' + purchases.map(function(p) { return p['成员'] + '在' + p['商人'] + '买入' + p['物品'] + '（' + p['价格'] + '开币）'; }).join('、') + '。剩余队伍资金 ' + squad['资金'] + ' 开币。';
        addEvent(dyn, text);
        events.push(text);
      }
    });
    return { state: out, events: events, processed: processed };
  }

  /** Core synchronization used by game bootstrap, load, travel, AI time/location updates and UI. */
  function syncCurrentTown(inputState, options) {
    options = options || {};
    var next = clone(inputState || {});
    var dyn = ensureDynamic(next);
    var place = currentPlace(next), events = [], changed = false;
    if (!place || !isSupportedTown(place, options)) return { ok: true, state: next, events: events, changed: false, reason: 'not-supported-town', placeName: place ? place.name.zh : '' };
    var cycle = dayCycle(next);
    if (cycle === null) return { ok: false, state: next, events: events, changed: false, reason: 'invalid-time' };
    var townRec = dyn['城镇'][place.id];
    if (!townRec) {
      if (generateBaseTown(next, place, cycle, dyn, events)) changed = true;
      townRec = dyn['城镇'][place.id];
    }
    // v0.112: cannibal places never get a bar squad, a thieves-bar squad or generic town NPCs.
    // v0.122: Western Hive villages have no bar either (hive shop / robotics shop / factory only).
    var cannibalPlace = isCannibalPlace(place);
    var hiveVillage = isHiveVillage(place);
    var needBar = !cannibalPlace && !hiveVillage && (options.force === true || !townRec['酒吧小队'] || num(townRec['酒吧周期'], -Infinity) < cycle);
    if (needBar) {
      if (refreshBarSquad(next, place, cycle, options.force === true, dyn, events)) changed = true;
    }
    if (!cannibalPlace && !hiveVillage && ensureThievesBarSquad(next, place, cycle, options.force === true, dyn, events)) changed = true;
    if (hiveVillage && ensureHiveFactoryStock(next, place, townRec, dyn, events)) changed = true;
    var shopping = simulateShopping(next, place, cycle, { force: options.force === true });
    next = shopping.state;
    if (shopping.events.length) events = events.concat(shopping.events);
    if (currentTowerBuilding(next)) {
      var towerRes = ensureTowerResidents(next);
      if (towerRes && towerRes.ok && towerRes.state) { next = towerRes.state; if (towerRes.created) changed = true; }
    }
    if (changed || options.force === true) {
      if (Npc && Npc.ensureRelationProfiles) next = Npc.ensureRelationProfiles(next);
    }
    dyn = ensureDynamic(next);
    if (!dyn['城镇'][place.id]) { /* keep shape valid */ }
    return { ok: true, state: next, events: events, changed: changed || shopping.processed > 0 || options.force === true, placeName: place.name.zh, cycle: cycle };
  }
  function bootstrap(inputState, options) { return syncCurrentTown(inputState, options || {}); }
  function runNpcShopping(inputState, options) {
    options = options || {};
    var next = clone(inputState || {});
    ensureDynamic(next);
    var place = currentPlace(next);
    if (!place || !isSupportedTown(place, options)) return { ok: false, reason: 'not-supported-town', state: next, events: [] };
    var cycle = dayCycle(next);
    if (cycle === null) return { ok: false, reason: 'invalid-time', state: next, events: [] };
    var res = simulateShopping(next, place, cycle, { force: options.force === true });
    return { ok: true, state: res.state, events: res.events, processed: res.processed };
  }

  // ---- Bounties ----
  function isCompanionRelation(rel) { return !!(rel && /同伴|队友|伙伴/.test(String(rel['关系类型'] || ''))); }
  function isIncapacitated(rel) {
    if (!rel) return false;
    var health = Number(rel['健康']), battle = String(rel['战斗状态'] && rel['战斗状态']['状态'] || '');
    var stealth = String(rel['潜行交互'] && rel['潜行交互']['状态'] || '');
    if (Number.isFinite(health) && health <= 0) return true;
    return /昏迷|死亡/.test(battle) || stealth === '昏迷';
  }
  function bountyInfo(rel) {
    var b = rel && rel['悬赏'];
    if (!b || typeof b !== 'object') return null;
    return { faction: String(b['派系'] || ''), amount: Math.max(0, Math.round(num(b['金额'], 0))), status: String(b['状态'] || 'active'), raw: b };
  }
  function claimableBounties(state) {
    var place = currentPlace(state);
    if (!place || !isUnitedCitiesPlace(place)) return [];
    var out = [];
    (state['人际关系'] || []).forEach(function(rel, index) {
      if (!rel || isAnimal(rel) || isCompanionRelation(rel)) return;
      var b = bountyInfo(rel);
      if (!b || b.status !== 'active' || b.faction !== UC_FACTION || !isIncapacitated(rel)) return;
      var dead = Number(rel['健康']) <= 0 || /死亡/.test(String(rel['战斗状态'] && rel['战斗状态']['状态'] || ''));
      out.push({ index: index, name: rel['姓名'], amount: b.amount, payout: dead ? Math.floor(b.amount / 2) : b.amount, dead: dead });
    });
    return out;
  }
  function claimBounty(inputState, index, options) {
    options = options || {};
    var next = clone(inputState || {});
    var place = currentPlace(next);
    if (!place || !isUnitedCitiesPlace(place)) return { ok: false, reason: 'not-united-cities', message: '只能在联合城控制的城镇移交联合城悬赏目标。', state: next };
    var rel = Array.isArray(next['人际关系']) ? next['人际关系'][index] : null;
    if (!rel || typeof rel !== 'object') return { ok: false, reason: 'no-npc', message: '找不到这名悬赏目标。', state: next };
    if (isCompanionRelation(rel)) return { ok: false, reason: 'companion', message: '不能把当前同伴当赏金犯移交。', state: next };
    var b = bountyInfo(rel);
    if (!b || b.status !== 'active' || b.faction !== UC_FACTION || b.amount <= 0) return { ok: false, reason: 'no-bounty', message: '这名人物没有有效的未领取联合城悬赏。', state: next };
    if (!isIncapacitated(rel)) return { ok: false, reason: 'not-downed', message: '只有已昏迷或死亡的目标才能移交。', state: next };
    var dead = Number(rel['健康']) <= 0 || /死亡/.test(String(rel['战斗状态'] && rel['战斗状态']['状态'] || ''));
    var payout = dead ? Math.floor(b.amount / 2) : b.amount;
    next['生命状态'] = next['生命状态'] && typeof next['生命状态'] === 'object' ? next['生命状态'] : {};
    next['生命状态']['开币'] = round2(num(next['生命状态']['开币'], 0) + payout);
    var bounty = rel['悬赏'];
    bounty['状态'] = 'claimed'; bounty['领取金额'] = payout; bounty['领取方式'] = dead ? '尸体移交（半额）' : '活捉移交（全额）';
    bounty['领取地点'] = place.name.zh; bounty['领取时间'] = next['角色信息'] && next['角色信息']['时间'] || '';
    if (rel['战斗档案'] && rel['战斗档案'].bounty) {
      rel['战斗档案'].bounty['状态'] = 'claimed'; rel['战斗档案'].bounty['领取金额'] = payout;
    }
    var previousPosition = rel['位置'] || '';
    rel['已移交'] = true; rel['移交地点'] = place.name.zh; rel['原位置'] = previousPosition;
    rel['位置'] = UC_FACTION + ' - 已移交'; rel['关系类型'] = '已移交';
    if (rel['本地生成']) rel['本地生成']['可刷新'] = false;
    var dyn = ensureDynamic(next);
    dyn['悬赏记录'].push({ '姓名': rel['姓名'], '原派系': rel['派系'] || '', '悬赏': b.amount, '实得': payout, '方式': dead ? '尸体半额' : '活捉全额', '地点': place.name.zh, '时间': next['角色信息'] && next['角色信息']['时间'] || '' });
    if (dyn['悬赏记录'].length > 30) dyn['悬赏记录'] = dyn['悬赏记录'].slice(-30);
    addEvent(dyn, '联合城悬赏：在' + place.name.zh + '移交' + rel['姓名'] + '，获得 ' + payout + ' 开币（' + (dead ? '尸体半额' : '活捉全额') + '）。');
    return { ok: true, state: next, index: index, name: rel['姓名'], faction: UC_FACTION, amount: b.amount, payout: payout, dead: dead, location: place.name.zh, message: '在' + place.name.zh + '移交' + rel['姓名'] + '，获得 ' + payout + ' 开币（' + (dead ? '尸体半额' : '活捉全额') + '）。' };
  }

  function squadBindingView(sq) {
    if (!sq || typeof sq !== 'object') return null;
    return {
      type: sq['绑定类型'] || '', typeLabel: bindingTypeLabel(sq['绑定类型']),
      target: sq['绑定对象'] || '', targetName: sq['绑定对象名称'] || '',
      building: sq['绑定建筑'] === undefined ? null : sq['绑定建筑'],
      roaming: sq['漫游'] === true, refreshWithTown: sq['随城镇刷新'] === true,
      persistsWhenRegionUnloaded: sq['区域卸载保留'] === true,
      refreshNote: sq['刷新语义'] || ''
    };
  }

  function summary(state, options) {
    var place = currentPlace(state);
    if (!place || !isSupportedTown(place, options)) return { ok: false, reason: 'not-supported-town', placeName: place ? place.name.zh : '', supported: false, claimables: [], classification: place ? classificationView(place, null) : null };
    var dyn = state && state[STATE_KEY] || {};
    var townRec = dyn['城镇'] && dyn['城镇'][place.id] || null;
    var rels = Array.isArray(state && state['人际关系']) ? state['人际关系'] : [];
    var generated = rels.filter(function(r) { return r && r['本地生成'] && r['本地生成']['城镇'] === place.id; });
    function member(r) { var roleId = roleIdOf(r) || r['类型'] || ''; return { name: r['姓名'], roleId: roleId, roleLabel: roleLabelOf(roleId) }; }
    var merchants = rels.filter(function(r) { return r && !isAnimal(r) && sameTownRelation(r, place) && Merchants && Merchants.identifyMerchant(r); }).map(member);
    var guards = generated.filter(function(r) { return r['本地生成']['角色'] === 'guard'; }).map(member);
    var residents = generated.filter(function(r) { return r['本地生成']['角色'] === 'resident'; }).map(member);
    var residentSquads = [];
    if (townRec && Array.isArray(townRec['常驻小队']) && dyn['小队']) {
      townRec['常驻小队'].forEach(function(sid) {
        var sq = dyn['小队'][sid];
        if (!sq || sq['种类'] === CANNIBAL_SQUAD_KIND) return;
        var sqMembers = rels.filter(function(r) { return r && r['本地生成'] && r['本地生成']['小队'] === sid; }).map(member);
        residentSquads.push({
          id: sid, name: sq['名称'], kind: sq['种类'], faction: sq['派系'],
          funds: num(sq['资金'], 0), initialFunds: num(sq['初始资金'], 0),
          shoppingCount: num(sq['购物次数'], 0), lastShoppingCycle: sq['上次购物周期'] === undefined ? null : sq['上次购物周期'],
          binding: squadBindingView(sq), members: sqMembers,
          migrationNote: sq['迁移备注'] || ''
        });
      });
    }
    var bar = null;
    if (townRec && townRec['酒吧小队'] && dyn['小队'] && dyn['小队'][townRec['酒吧小队']]) {
      var squad = dyn['小队'][townRec['酒吧小队']];
      var squadMembers = rels.filter(function(r) { return r && r['本地生成'] && r['本地生成']['小队'] === townRec['酒吧小队']; }).map(member);
      bar = { id: squad['编号'], name: squad['名称'], faction: squad['派系'], funds: num(squad['资金'], 0), initialFunds: num(squad['初始资金'], 0), members: squadMembers, lastShoppingCycle: squad['上次购物周期'], shoppingCount: num(squad['购物次数'], 0), purchases: Array.isArray(squad['购物记录']) ? squad['购物记录'].slice(-4) : [], binding: squadBindingView(squad) };
    }
    var thievesBar = null;
    if (townRec && townRec['帮派酒吧小队'] && dyn['小队'] && dyn['小队'][townRec['帮派酒吧小队']]) {
      var thSquad = dyn['小队'][townRec['帮派酒吧小队']];
      var thMembers = rels.filter(function(r) { return r && r['本地生成'] && r['本地生成']['小队'] === townRec['帮派酒吧小队']; }).map(member);
      thievesBar = { id: thSquad['编号'], name: thSquad['名称'], faction: thSquad['派系'], members: thMembers, cycle: townRec['帮派酒吧周期'], binding: squadBindingView(thSquad) };
    }
    var cannibalStronghold = null;
    if (townRec && townRec['食人族据点'] && dyn['小队'] && dyn['小队'][townRec['食人族据点']['编号']]) {
      var caSquad = dyn['小队'][townRec['食人族据点']['编号']];
      var caMembers = rels.filter(function(r) { return r && r['本地生成'] && r['本地生成']['小队'] === townRec['食人族据点']['编号']; }).map(member);
      cannibalStronghold = {
        ok: true, localPrototype: true, squadId: townRec['食人族据点']['编号'], name: caSquad['名称'], faction: caSquad['派系'],
        roster: Array.isArray(townRec['食人族据点']['编制']) ? clone(townRec['食人族据点']['编制']) : [],
        members: caMembers, binding: squadBindingView(caSquad),
        landmarks: Cannibals && typeof Cannibals.capitalLandmarks === 'function' ? Cannibals.capitalLandmarks(place.name.zh) : [],
        note: '食人族之都为敌对派系据点：不生成通用酒保、杂货店主、守卫、居民与酒馆小队；驻留成员为本地原型编制（资料未给逐城人数）。'
      };
    }
    return {
      ok: true, supported: true, generated: !!townRec, placeId: place.id, townName: place.name.zh, cycle: dayCycle(state),
      classification: classificationView(place, townRec),
      coverage: townRec ? (townRec['覆盖'] === undefined ? null : townRec['覆盖']) : null,
      coverageStatus: townRec && townRec['覆盖状态'] ? townRec['覆盖状态'] : 'not-captured',
      controlFaction: place.faction && place.faction.zh || '未知', isUnitedCities: isUnitedCitiesPlace(place),
      isCannibalPlace: isCannibalPlace(place), cannibalStronghold: cannibalStronghold,
      isHiveVillage: isHiveVillage(place),
      thievesBarEligible: thievesBarEligible(place),
      merchants: merchants, guards: guards, residents: residents, residentSquads: residentSquads, bar: bar, thievesBar: thievesBar,
      towerResidents: townRec && townRec['塔内小队'] ? { ok: true, squadId: townRec['塔内小队'], members: towerResidentList(state, place.id) } : null,
      events: Array.isArray(dyn['最近事件']) ? dyn['最近事件'].slice(-8) : [],
      claimables: claimableBounties(state)
    };
  }

  return {
    VERSION: VERSION, SCHEMA_VERSION: SCHEMA_VERSION, STATE_KEY: STATE_KEY, SPECIAL_BAR_TOWNS: SPECIAL_BAR_TOWNS.slice(),
    SHOPPER_RULES: clone(SHOPPER_RULES), GENERATION_POLICY: clone(GENERATION_POLICY), LOGICAL_BUILDINGS: clone(LOGICAL_BUILDINGS),
    RESIDENT_SQUAD_RULES: clone(RESIDENT_SQUAD_RULES),
    TOWER_BUILDING_ID: TOWER_BUILDING_ID, TOWER_SQUAD_KIND: TOWER_SQUAD_KIND, THIEVES_BAR_KIND: THIEVES_BAR_KIND, WILD_SQUAD_KIND: WILD_SQUAD_KIND,
    WILD_CHANCE: WILD_CHANCE, WILD_SIZE: WILD_SIZE.slice(),
    CANNIBAL_FACTION: CANNIBAL_FACTION, CANNIBAL_STRONGHOLD_PLACE: CANNIBAL_STRONGHOLD_PLACE, CANNIBAL_SQUAD_KIND: CANNIBAL_SQUAD_KIND,
    HIVE_FACTION: HIVE_FACTION, HIVE_VILLAGE_PLACE: HIVE_VILLAGE_PLACE, HIVE_FACTORY_BUILDING_ID: HIVE_FACTORY_BUILDING_ID,
    isCannibalPlace: isCannibalPlace, isCannibalStronghold: isCannibalStronghold, isHiveVillage: isHiveVillage, isSpiderFactory: isSpiderFactory,
    hiveFactoryView: hiveFactoryView, takeHiveFactoryItem: takeHiveFactoryItem,
    isSupportedTown: isSupportedTown, isUnitedCitiesPlace: isUnitedCitiesPlace, currentPlace: currentPlace, dayCycle: dayCycle, itemCategory: itemCategory,
    thievesBarEligible: thievesBarEligible, ensureTowerResidents: ensureTowerResidents, towerResidents: towerResidentsView, syncWilderness: syncWilderness,
    classificationOf: function(place) { return classificationView(place, null); },
    bootstrap: bootstrap, syncCurrentTown: syncCurrentTown, runNpcShopping: runNpcShopping, summary: summary,
    claimableBounties: claimableBounties, claimBounty: claimBounty, isIncapacitated: isIncapacitated
  };
});
