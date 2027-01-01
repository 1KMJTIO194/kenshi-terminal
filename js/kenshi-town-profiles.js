/* =================================================================================
   KenshiTownProfiles — data-driven town and faction profiles.

   Precedence (later layers override earlier layers):
     1. shared default
     2. the faction controlling the place (place.faction.zh)
     3. the town itself (place.name.zh)
     4. bar-owner faction policy (only known after a town names services.bar.ownerFaction)

   Plain objects merge recursively; arrays in a higher layer replace the whole array.
   The framework currently drives building lists and local bar/shack services only.
   It is read-only: WorldData and save state are never modified.

   v0.116: attaches the read-only Kenshi Wiki major-town reference archive (KenshiTownData)
   to resolved contexts as `townReference` / `profile.reference` for the 27 major towns;
   three hostile ruins (卡特龙流亡者 / 鱼岛 / 南部蜂巢族) get explicit empty building lists.
   v0.118: turns the wiki building/shop lists into LOCAL SERVICE BUILDINGS for the 27 major
   towns (user-confirmed scope): bars, general/weapon/armour/clothing/headgear/boot shops,
   mechanical/robotics/tech workshops, travel shops, farm shops/bakeries, tech hunter shops,
   the fish-and-drugs stall and small shacks become enterable; police stations, power
   stations, barracks, noble houses, temples, thrones, storages, farms and ruins stay
   reference-only. Counts are expanded into separate buildings (酒吧×2 -> 酒吧1/酒吧2);
   non-service wiki buildings stay data. Each service building template carries the local
   merchant role (`roleId`) that trades there; shopkeepers are generated per role category
   (one per category per town) by KenshiTownDynamics.
   v0.122: Western Hive village (蜂巢族之村) profile from user-provided pages — hive shop
   (蜂巢族交易员), robotics shop (蜂巢机器商人, skeleton repair bed via services.bedRooms),
   hive factory (kind 'factory', stock handled by KenshiTownDynamics) and the read-only
   Hive reference; 旧机器 faction profile for the data-only Spider Factory.
   v0.124: the generic 酒吧 + 小型住宅 fallback is no longer universal. A matched place with
   neither town/faction profile buildings nor an entry in GENERIC_FALLBACK_PLACES becomes
   data-only (no buildings, no default bar/residence); 叛军基地 keeps a single bar (user
   confirmed) and 中继站 keeps the old bar + small residence pair. */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./kenshi-world-data.js'), require('./kenshi-shinobi-thieves.js'), require('./kenshi-town-taxonomy.js'), require('./kenshi-cannibals.js'), require('./kenshi-town-data.js'), require('./kenshi-hive-data.js'));
  else root.KenshiTownProfiles = factory(root.KenshiWorldData, root.KenshiShinobiThieves, root.KenshiTownTaxonomy, root.KenshiCannibals, root.KenshiTownData, root.KenshiHiveData);
})(typeof self !== 'undefined' ? self : this, function(World, Shinobi, Taxonomy, Cannibals, TownData, HiveData) {
  'use strict';
  var VERSION = 'town-profiles-0.6';

  function clean(v) { return String(v === undefined || v === null ? '' : v).replace(/\s+/g, ' ').trim(); }
  function clone(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }
  function isObject(v) { return !!(v && typeof v === 'object' && !Array.isArray(v)); }
  function merge(base, patch) {
    var out = isObject(base) ? clone(base) : {};
    if (!isObject(patch)) return out;
    Object.keys(patch).forEach(function(key) {
      var value = patch[key];
      if (value === undefined) return;
      if (isObject(value) && isObject(out[key])) out[key] = merge(out[key], value);
      else out[key] = clone(value);
    });
    return out;
  }

  // Building registry: profiles refer to buildings by id; UI and services use the resolved names.
  var BUILDINGS = {
    bar: { id: 'bar', name: '酒吧', kind: 'bar', shopType: 'bar', roleId: 'bartender', description: '可进入酒吧租用床位；具体床位与价格由当前城镇/派系资料决定。店主为本地生成的酒保（每城 1 名，本地原型）。' },
    'thieves-tower': { id: 'thieves-tower', name: '盗贼塔', kind: 'thieves-guild', description: '忍者小偷据点盗贼塔；会员入会、会员免费床、本地简化训练设施与忍者商人商店（v0.100），进入时生成塔内常驻 NPC 并绑定建筑（v0.104）；会员可在此与行会整形师对话，免费整形、改变性别与改名（v0.106，改造范围仅外貌与性别，另可改名）。塔内共4层并新增楼层切换：第一层桌凳（入会与忍者商人商店）、第二层训练设施与行会整形师、第三层床×3、顶楼露营床（v0.108；楼层家具数量模糊处与驻塔人物楼层/家具分配为本地原型，切换楼层不推进时间）。地点页人物列表只显示当前楼层的塔内人物并标注楼层/家具，塔外或其他楼层不能与驻塔人物交谈、偷窃、暗杀或攻击（v0.110，本地原型）。' },
    'small-residence': { id: 'small-residence', name: '小型住宅', kind: 'generic', description: '通用建筑；当前仅提供进入与离开。' },
    'small-shack': { id: 'small-shack', name: '小棚屋', kind: 'shack', description: '含普通床；只有当前城镇资料开放该建筑时才能进入。' },
    // v0.118: service buildings derived from the Kenshi Wiki building lists of the 27 major towns.
    // kind 'shop' buildings are enterable; their shopkeeper is generated from `roleId`
    // (one merchant per role category per town, local prototype).
    'general-shop': { id: 'general-shop', name: '综合商店', kind: 'shop', shopType: 'general', roleId: 'general_merchant', description: '综合商店：百科记录的日用品与工具店铺；本地由杂货店主按综合商店模板交易（库存为本地精简原型）。' },
    'weapon-shop': { id: 'weapon-shop', name: '武器商店', kind: 'shop', shopType: 'weapons', roleId: 'weapons_merchant', description: '武器商店（含百科中的铁匠铺/碎铁匠）：本地由武器商人交易，库存为本地精简武器原型。' },
    'ranger-shop': { id: 'ranger-shop', name: '游侠商店', kind: 'shop', shopType: 'weapons', roleId: 'weapons_merchant', description: '游侠商店（弩具店）：百科记录为出售十字弩与弩矢的武器商店；本地由武器商人按武器模板交易（本地适配）。' },
    'armour-shop': { id: 'armour-shop', name: '防具商店', kind: 'shop', shopType: 'armor', roleId: 'armor_merchant', description: '防具商店：本地由护甲商人交易，出售基础护甲与头盔（库存为本地精简原型）。' },
    'clothing-shop': { id: 'clothing-shop', name: '服装商店', kind: 'shop', shopType: 'clothing', roleId: 'clothing_merchant', description: '服装商店：本地由衣物商人交易，出售布料衣物。' },
    'headgear-shop': { id: 'headgear-shop', name: '头部装备商店', kind: 'shop', shopType: 'clothing', roleId: 'clothing_merchant', description: '头部装备商店：百科记录的帽子/头盔店；本地由衣物商人按衣物模板交易（本地适配）。' },
    'boot-shop': { id: 'boot-shop', name: '靴子商店', kind: 'shop', shopType: 'clothing', roleId: 'clothing_merchant', description: '靴子商店：百科记录的鞋靴店；本地由衣物商人按衣物模板交易（本地适配）。' },
    'mechanical-shop': { id: 'mechanical-shop', name: '机械商店', kind: 'shop', shopType: 'tech', roleId: 'tech_merchant', description: '机械商店：本地由科技机械商人交易，出售工具、零件与急救包。' },
    'robotics-shop': { id: 'robotics-shop', name: '机器人商店', kind: 'shop', shopType: 'tech', roleId: 'tech_merchant', description: '机器人商店：百科记录的义肢/机器人商店；本地由科技机械商人交易（本地适配）。' },
    'robotics-workshop': { id: 'robotics-workshop', name: '机器人工作坊', kind: 'shop', shopType: 'tech', roleId: 'tech_merchant', description: '机器人工作坊：百科记录的机器人/义肢工坊；本地由科技机械商人交易（本地适配）。' },
    'tech-workshop': { id: 'tech-workshop', name: '科技工坊', kind: 'shop', shopType: 'tech', roleId: 'tech_merchant', description: '科技工坊：百科记录的科技工坊；本地由科技机械商人交易（本地适配）。' },
    'tech-hunter-shop': { id: 'tech-hunter-shop', name: '科技猎人商店', kind: 'shop', shopType: 'tech', roleId: 'tech_merchant', description: '科技猎人商店：科技猎手经营的商店；本地由科技机械商人交易（本地适配）。' },
    'travel-shop': { id: 'travel-shop', name: '旅行用品店', kind: 'shop', shopType: 'travel', roleId: 'travel_merchant', description: '旅行用品店（含百科中的旅行与维修/旅行装备店）：本地由旅行用品商人交易，出售急救包、夹板、绳索与工具。' },
    'farm-shop': { id: 'farm-shop', name: '农场商店', kind: 'shop', shopType: 'food', roleId: 'food_merchant', description: '农场商店：本地由食品农牧商人交易，出售干肉、米饭、面包与酒类。' },
    'bakery': { id: 'bakery', name: '面包房', kind: 'shop', shopType: 'food', roleId: 'food_merchant', description: '面包房：本地由食品农牧商人交易，出售面包、米饭与干肉。' },
    'fish-drug-shop': { id: 'fish-drug-shop', name: '鱼与毒品贩子', kind: 'shop', shopType: 'shinobi', roleId: 'black_market_merchant', description: '鱼与毒品贩子：沼泽黑市摊位；本地由黑市商人交易，收违禁品与赃物、出售鱼与毒品（本地适配）。' },
    // v0.122: Western Hive village buildings (user-provided wiki pages).
    'hive-shop': { id: 'hive-shop', name: '蜂巢族商店', kind: 'shop', shopType: 'general', roleId: 'hive_trader', description: '蜂巢族交易员经营的蜂巢族商店；资料未给库存清单，本地沿用综合商店本地原型库存与交易规则（本地适配）。' },
    'hive-robotics-shop': { id: 'hive-robotics-shop', name: '机器人商店', kind: 'shop', shopType: 'hive_robotics', roleId: 'hive_robotics_merchant', description: '西部蜂巢族经营的机器人商店：出售义肢（[模本]~[专家]，多为[标准]）与正宗的骨架修理工具包，库存 60（±20%）、固定现金 25000、24 小时刷新；另提供骨人修理床租用（200/天，4 倍）。' },
    'hive-factory': { id: 'hive-factory', name: '蜂巢族工厂', kind: 'factory', roleId: '', description: '西部蜂巢族工厂（BD_TREASURE，公共）：7~11 名工蜂与 9 名兵蜂室友；库存 55（±20%）、24 小时刷新，现金按库存价值/4（3000~25000）。' }
  };
  var DEFAULT_BUILDINGS = ['bar', 'small-residence'];
  var DEFAULT_BEDS = [
    { type: '露营床', price: 25, multiplier: 4, race: 'organic' },
    { type: '床', price: 50, multiplier: 8, race: 'organic' },
    { type: '骨人修理床', price: 200, multiplier: 8, race: 'skeleton' }
  ];
  var DEFAULT_PROFILE = {
    buildings: DEFAULT_BUILDINGS,
    services: {
      bar: { ownerFaction: null, beds: DEFAULT_BEDS, freeBedAlliance: null },
      shack: { freeBedMultiplier: 8 }
    },
    notes: '当前城镇与派系尚未配置专属建筑资料，使用通用建筑与服务。'
  };
  // v0.124: only these matched places (no town/faction building profile of their own) keep
  // generic buildings. 叛军基地 has a single bar (user-confirmed); 中继站 keeps the default pair.
  // Every other place without profile buildings is data-only (no generic bar/residence).
  var GENERIC_FALLBACK_PLACES = {
    '叛军基地': ['bar'],
    '中继站': ['bar', 'small-residence']
  };

  // Faction profiles keyed by WorldData place faction names.
  // barAlliance is applied when a town profile sets services.bar.ownerFaction to this faction.
  var FACTIONS = {
    '忍者商人': {
      barAlliance: { reputation: 75 },
      notes: '忍者商人：与忍者商人结盟（声望≥75）时，其经营酒吧的床位免费。'
    }
  };
  if (Shinobi && typeof Shinobi.factionProfile === 'function') {
    FACTIONS[Shinobi.FACTION.name] = Shinobi.factionProfile();
  }
  // v0.112: Cannibals (食人族) faction profile from user-provided data (KenshiCannibals).
  // Hostile faction: no bar / shop / residence buildings; 食人族之都 is generated as a
  // cannibal stronghold by KenshiTownDynamics (local-prototype roster), other cannibal
  // places stay data-only unless explicitly enabled.
  if (Cannibals && typeof Cannibals.factionProfile === 'function') {
    FACTIONS[Cannibals.FACTION.name] = Cannibals.factionProfile();
  }
  // v0.122: Western Hive villages (蜂巢族之村, 8 places) and Old Machines (蜘蛛工厂 data only).
  FACTIONS['西部蜂巢族'] = {
    buildings: ['hive-shop', 'hive-robotics-shop', 'hive-factory'],
    services: {
      bedRooms: {
        'hive-robotics-shop': {
          beds: [{ type: '骨人修理床', price: 200, multiplier: 4, race: 'skeleton' }],
          freeBedAlliance: { faction: '西部蜂巢族', reputation: 75 }
        }
      }
    },
    notes: '西部蜂巢族资料（v0.122）：蜂巢族之村 8 座（虚荣谷 5、渣滓 3）开放蜂巢族商店、机器人商店与蜂巢族工厂；蜂巢族住房×2 仅资料。机器人商店由蜂巢机器商人经营，卖义肢（[模本]~[专家]，多为[标准]）与正宗的骨架修理工具包，现金 25000、库存 60（±20%）、24 小时刷新，骨人修理床 200/天×4（与西部蜂巢族结盟免费，结盟门槛沿用本地声望≥75 原型）。蜂巢族工厂由工蜂 7~11 名与兵蜂 9 名驻留，库存 55（±20%）、24 小时刷新、可取用。'
  };
  FACTIONS['旧机器'] = {
    buildings: [],
    notes: '旧机器派系（v0.122 资料）：蜘蛛工厂（禁岛）由蜘蛛工头领导，驻有 10 安全蜘蛛与 5 铁之蜘蛛；库存 35（±20%）、24 小时刷新，含仅生成一次的古代科学书×4、工程研究×2 与宝物人工智能核心×3。用户指定仅作资料记录，不生成据点、敌人或库存。'
  };

  // Town profiles keyed by WorldData place.name.zh. Town data overrides faction data.
  // The Hub entry below is the existing Hub-only behaviour migrated into data.
  var TOWNS = {
    '枢纽城': {
      buildings: ['bar', 'thieves-tower', 'small-shack'],
      services: { bar: { ownerFaction: '忍者商人' } },
      notes: '枢纽城专属资料：开放小棚屋、不开放小型住宅；酒吧由忍者商人经营；存在盗贼塔。'
    },
    // v0.116: hostile ruins from the wiki town data (no shops / bar / residence listed).
    '卡特龙流亡者': {
      buildings: [],
      notes: '卡特龙流亡者专属资料（v0.116 百科城镇资料）：灰烬之地深处的第二帝国流亡者据点，无本地可进入的商店/酒吧/住宅建筑。'
    },
    '鱼岛': {
      buildings: [],
      notes: '鱼岛专属资料（v0.116 百科城镇资料）：鱼形人占据的废墟，无本地可进入的商店/酒吧/住宅建筑。'
    },
    '南部蜂巢族': {
      buildings: [],
      notes: '南部蜂巢族专属资料（v0.116 百科城镇资料）：敌对蜂巢聚落（蜂巢王座与蜂巢公社屋），无本地可进入的商店/酒吧/住宅建筑。'
    },
    // v0.122: Western Hive villages (all 8 share the town name 蜂巢族之村).
    '蜂巢族之村': {
      buildings: ['hive-shop', 'hive-robotics-shop', 'hive-factory'],
      notes: '蜂巢族之村专属资料（v0.122）：开放蜂巢族商店（蜂巢族交易员）、机器人商店（蜂巢机器商人）与蜂巢族工厂（工蜂/兵蜂）；蜂巢族住房×2 仅资料记录。虚荣谷 5 座、渣滓 3 座共 8 座。'
    },
    '蜘蛛工厂': {
      buildings: [],
      notes: '蜘蛛工厂（旧机器，禁岛）：用户指定仅作资料记录，不开放建筑、不生成蜘蛛工头/安全蜘蛛/铁之蜘蛛或库存；详见 KenshiHiveData.SPIDER_FACTORY。'
    }
  };
  // v0.118: Kenshi Wiki building name (English, normalized) -> local service building template.
  // Unmapped wiki buildings (police stations, power stations, barracks, noble houses, temples,
  // thrones, storages, farms, ruins, slave shops, faction HQs, ...) stay reference-only.
  var WIKI_BUILDING_MAP = {
    // bars (酒吧; includes 黑市酒吧/赌场酒吧/冒险者酒吧/中继站酒吧)
    'bar': 'bar', 'empire bar': 'bar', 'mongrel bar': 'bar', 'tech hunter bar': 'bar',
    'flats lagoon bar': 'bar', 'bar of mourn': 'bar', 'adventurer bar/waystation': 'bar',
    'black market bar': 'bar', 'blackshifter casino bar': 'bar',
    // towers and shacks
    'thieves guild': 'thieves-tower', 'shinobi thieves watchtower': 'thieves-tower',
    'small shack': 'small-shack', 'small shack (residential)': 'small-shack',
    // general shops
    'general shop': 'general-shop', 'empire general shop': 'general-shop', 'holy general shop': 'general-shop',
    "drifter's last general shop": 'general-shop', 'swamp general shop': 'general-shop',
    // weapon shops (including smithies and crossbow/ranger shops)
    'weapon shop': 'weapon-shop', 'empire weapon shop': 'weapon-shop', 'small empire weapon shop': 'weapon-shop',
    'mongrel weapon shop': 'weapon-shop', 'ronin weapon shop': 'weapon-shop',
    'shark smithy': 'weapon-shop', 'catun scrapmasters': 'weapon-shop',
    'ranger shop': 'ranger-shop', 'adventurer ranger shop': 'ranger-shop', 'empire ranger shop': 'ranger-shop',
    // armour shops
    'armour shop': 'armour-shop', 'empire armour shop': 'armour-shop',
    'mongrel armor shop': 'armour-shop', 'ronin armor shop': 'armour-shop',
    // clothing / headgear / boots
    'clothing shop': 'clothing-shop', 'clothes shop': 'clothing-shop', 'mongrel clothes shop': 'clothing-shop',
    'headgear shop': 'headgear-shop', 'sho-battai headgear shop': 'headgear-shop',
    'boot shop': 'boot-shop',
    // mechanical / robotics / tech
    'mechanical shop': 'mechanical-shop', 'empire mechanical shop': 'mechanical-shop',
    'adventurer mechanical shop': 'mechanical-shop', 'shark mechanical shop': 'mechanical-shop',
    'robotics shop': 'robotics-shop', 'robotics workshop': 'robotics-workshop',
    'mongrel robotics workshop': 'robotics-workshop', 'mongrel tech workshop': 'tech-workshop',
    'tech hunter shop': 'tech-hunter-shop',
    // travel / food
    'travel gear': 'travel-shop', 'travel and repairs shop': 'travel-shop', 'shark travel shop': 'travel-shop',
    'farm shop': 'farm-shop', 'bakery': 'bakery', 'empire bakery': 'bakery',
    // black market stall
    'fish and drugs seller': 'fish-drug-shop'
  };
  function wikiKey(nameEn) { return clean(nameEn).toLowerCase(); }
  function mappedTemplateId(nameEn) {
    var key = wikiKey(nameEn);
    return Object.prototype.hasOwnProperty.call(WIKI_BUILDING_MAP, key) ? WIKI_BUILDING_MAP[key] : null;
  }
  var INSTANCE_ID_RE = /^([a-z0-9-]+)#(\d+)$/;
  function instanceName(baseName, index) { return baseName + String(index); }

  // Resolve one building id. `#n` instance ids (酒吧1 -> 'bar#1') expand a template into
  // numbered copies for wiki counts > 1; plain ids return the template itself.
  function building(id) {
    var key = clean(id);
    var m = INSTANCE_ID_RE.exec(key);
    if (m && BUILDINGS[m[1]]) {
      var base = BUILDINGS[m[1]];
      var def = clone(base);
      def.id = key;
      def.baseId = m[1];
      def.instanceIndex = Number(m[2]);
      def.name = instanceName(base.name, Number(m[2]));
      return def;
    }
    return BUILDINGS[key] ? clone(BUILDINGS[key]) : null;
  }
  function buildingByName(name) {
    var target = clean(name);
    var ids = Object.keys(BUILDINGS);
    for (var i = 0; i < ids.length; i++) if (clean(BUILDINGS[ids[i]].name) === target) return clone(BUILDINGS[ids[i]]);
    for (var j = 0; j < ids.length; j++) {
      var baseName = clean(BUILDINGS[ids[j]].name);
      if (baseName && target.indexOf(baseName) === 0) {
        var tail = target.slice(baseName.length);
        if (/^\d+$/.test(tail) && Number(tail) >= 1) return building(ids[j] + '#' + Number(tail));
      }
    }
    return null;
  }
  function buildingsOf(profile) {
    var ids = profile && Array.isArray(profile.buildings) ? profile.buildings : [];
    return ids.map(building).filter(Boolean);
  }
  /** Shopkeeper categories present in a list of building ids: one entry per roleId, bound to the first building of that category. */
  function rolesFromBuildingIds(ids) {
    var out = [], seen = {};
    (Array.isArray(ids) ? ids : []).forEach(function(id) {
      var def = building(id);
      if (!def || !def.roleId || seen[def.roleId]) return;
      seen[def.roleId] = true;
      out.push({
        roleId: def.roleId,
        shopType: def.shopType || '',
        buildingId: def.id,
        buildingName: def.name,
        baseId: def.baseId || def.id
      });
    });
    return out;
  }
  /** Derive local service buildings (ids expanded by wiki count) and shopkeeper roles from a wiki town reference. */
  function deriveTownBuildings(ref) {
    var entries = ref && Array.isArray(ref.buildings) ? ref.buildings : [];
    var totals = {}, mapped = 0, skippedNames = [];
    entries.forEach(function(e) {
      var t = mappedTemplateId(e && (e.nameEn || ''));
      if (!t || !BUILDINGS[t]) { if (e && e.nameEn) skippedNames.push(e.nameEn); return; }
      var c = Math.max(1, Math.floor(Number(e.count) || 1));
      totals[t] = (totals[t] || 0) + c;
      mapped += c;
    });
    var ids = [], counters = {}, seen = {};
    entries.forEach(function(e) {
      var t = mappedTemplateId(e && (e.nameEn || ''));
      if (!t || !BUILDINGS[t]) return;
      var c = Math.max(1, Math.floor(Number(e.count) || 1));
      for (var n = 1; n <= c; n++) {
        counters[t] = (counters[t] || 0) + 1;
        var id = totals[t] > 1 ? t + '#' + counters[t] : t;
        if (seen[id]) continue;
        seen[id] = true;
        ids.push(id);
      }
    });
    return { ids: ids, roles: rolesFromBuildingIds(ids), mappedCount: mapped, skippedNames: skippedNames };
  }
  function shopRolesForTown(name) {
    var key = clean(name);
    var town = key && TOWNS[key];
    if (!town) return null;
    var ids = Array.isArray(town.buildings) ? town.buildings : [];
    var valid = ids.filter(function(id) { return !!building(id); });
    return rolesFromBuildingIds(valid);
  }

  // v0.118: derive an explicit local profile for every major town covered by KenshiTownData.
  // Explicit TOWNS entries below (枢纽城 / hostile ruins) win; counts expand into numbered buildings.
  (function buildWikiTownProfiles() {
    if (!TownData || typeof TownData.names !== 'function') return;
    TownData.names().forEach(function(townName) {
      if (TOWNS[townName]) return;
      var derived = deriveTownBuildings(TownData.byName(townName));
      var ref = TownData.byName(townName);
      var notes = townName + '：可进入建筑按 Kenshi Wiki 建筑清单本地适配（v0.118）；只开放服务型建筑，百科中的非服务建筑仅作资料显示。';
      if (derived.ids.indexOf('thieves-tower') !== -1) notes += '存在盗贼塔；塔内会员、设施、库存与居民资料见 KenshiShinobiThieves。';
      if (!derived.ids.length && ref && FACTIONS[ref.faction] && FACTIONS[ref.faction].notes) notes = FACTIONS[ref.faction].notes;
      TOWNS[townName] = { buildings: derived.ids, derivedFromWiki: true, notes: notes };
    });
  })();
  // The user-provided Shinobi Thieves reference lists exactly eight towns with a Thieves Guild tower.
  // Derived wiki profiles already include the tower; append it only when a tower town's list lacks it.
  if (Shinobi && Array.isArray(Shinobi.TOWER_TOWNS)) {
    Shinobi.TOWER_TOWNS.forEach(function(townName) {
      if (!TOWNS[townName]) {
        TOWNS[townName] = {
          buildings: ['bar', 'thieves-tower', 'small-residence'],
          notes: townName + '专属资料：存在盗贼塔；塔内会员、设施、库存与居民资料见 KenshiShinobiThieves。'
        };
        return;
      }
      if (TOWNS[townName].buildings && TOWNS[townName].buildings.indexOf('thieves-tower') === -1) TOWNS[townName].buildings.push('thieves-tower');
    });
  }
  /** v0.116: read-only wiki town reference data (KenshiTownData); v0.122 also exposes the
   *  user-provided Hive Village reference for 蜂巢族之村 (not part of the 27 major towns). */
  function townReference(name) {
    var key = clean(name);
    if (!key) return null;
    if (TownData && typeof TownData.byName === 'function') {
      var major = TownData.byName(key);
      if (major) return major;
    }
    if (HiveData && typeof HiveData.townReference === 'function') {
      var hive = HiveData.townReference(key);
      if (hive) return hive;
    }
    return null;
  }
  function hiveReference(name) {
    var key = clean(name);
    return HiveData && typeof HiveData.townReference === 'function' ? HiveData.townReference(key) : null;
  }

  /**
   * Resolve the profile for a state object or location string.
   * options.townName / options.factionName override the world lookup for callers that need
   * story-level context. options.townProfile / options.factionProfile are inline data patches
   * used for explicit overrides and isolated tests; they never write back to the module data.
   */
  function resolve(stateOrLocation, options) {
    options = options || {};
    var rawLocation = typeof stateOrLocation === 'string' ? stateOrLocation : ((stateOrLocation && stateOrLocation['角色信息'] && stateOrLocation['角色信息']['位置']) || '');
    var found = { place: null, region: null };
    try {
      if (World && World.findPlaceForLocation && rawLocation) found = World.findPlaceForLocation(rawLocation) || found;
    } catch (e) { found = { place: null, region: null }; }
    var place = found.place || null;
    var settlement = place && Taxonomy && typeof Taxonomy.classify === 'function' ? Taxonomy.classify(place) : null;
    var townName = clean(options.townName || (place && place.name && place.name.zh) || '');
    var factionName = clean(options.factionName || (place && place.faction && place.faction.zh) || '');
    var warnings = [];
    var factionData = factionName && FACTIONS[factionName] ? clone(FACTIONS[factionName]) : null;
    var townData = townName && TOWNS[townName] ? clone(TOWNS[townName]) : null;
    var reference = townReference(townName);
    if (options.factionProfile) factionData = merge(factionData || {}, options.factionProfile);
    if (options.townProfile) townData = merge(townData || {}, options.townProfile);

    var profile = clone(DEFAULT_PROFILE);
    var layers = [{ type: 'default', id: 'default', label: '通用默认' }];
    if (factionData) {
      profile = merge(profile, factionData);
      layers.push({ type: 'faction', id: factionName, label: factionName });
    }
    if (townData) {
      profile = merge(profile, townData);
      layers.push({ type: 'town', id: townName, label: townName });
    }

    // The bar is often run by a faction other than the town's controlling faction.
    // A bar-owner faction profile can add its alliance policy; a town/faction layer may
    // override it by declaring services.bar.freeBedAlliance explicitly.
    var bar = profile.services && profile.services.bar;
    var ownerFaction = bar && bar.ownerFaction ? clean(bar.ownerFaction) : '';
    if (ownerFaction) {
      var ownerData = FACTIONS[ownerFaction] ? clone(FACTIONS[ownerFaction]) : null;
      if (ownerData && ownerData.barAlliance && !bar.freeBedAlliance) {
        var reputation = Number(ownerData.barAlliance.reputation);
        if (Number.isFinite(reputation)) {
          bar.freeBedAlliance = { faction: ownerFaction, reputation: reputation };
          layers.push({ type: 'bar-owner-faction', id: ownerFaction, label: ownerFaction });
        } else {
          warnings.push('酒吧所属派系「' + ownerFaction + '」的结盟声望门槛无效，未应用免费床位。');
        }
      }
    }

    // v0.124: generic fallback only for matched places that declare their own buildings or
    // are explicitly listed in GENERIC_FALLBACK_PLACES. Any other matched place is data-only.
    // (An unmatched region-only location keeps the legacy default so pre-existing callers and
    // tests still resolve; the UI does not render a building panel when place is null.)
    var hasProfileBuildings = !!((townData && Array.isArray(townData.buildings)) || (factionData && Array.isArray(factionData.buildings)));
    if (place && !hasProfileBuildings) {
      if (Object.prototype.hasOwnProperty.call(GENERIC_FALLBACK_PLACES, townName)) {
        profile.buildings = GENERIC_FALLBACK_PLACES[townName].slice();
      } else {
        profile.buildings = [];
        profile.notes = '该地点暂无本地建筑资料，不开放通用酒吧/商店/小型住宅（仅资料记录）。';
        layers = [{ type: 'data-only', id: 'data-only', label: '仅资料（无本地建筑）' }];
      }
    }

    if (!Array.isArray(profile.buildings)) {
      warnings.push('buildings 必须是数组，已使用空建筑列表。');
      profile.buildings = [];
    }
    var valid = [], seen = {};
    profile.buildings.forEach(function(id) {
      if (!building(id)) { warnings.push('未知建筑 id：' + id + '（已忽略）'); return; }
      if (seen[id]) { warnings.push('重复建筑 id：' + id + '（已去重）'); return; }
      seen[id] = true; valid.push(id);
    });
    profile.buildings = valid;
    if (reference) profile.reference = clone(reference);

    return {
      rawLocation: rawLocation,
      place: place ? clone(place) : null,
      settlement: settlement,
      region: found.region ? clone(found.region) : null,
      townName: townName,
      factionName: factionName,
      townLabel: townName || '未知地点',
      factionLabel: factionName || '未知派系',
      townConfigured: !!(townName && TOWNS[townName]),
      townReference: reference ? clone(reference) : null,
      townReferenceConfigured: !!reference,
      factionConfigured: !!(factionName && FACTIONS[factionName]),
      barOwnerFaction: ownerFaction || null,
      townProfile: townData ? clone(townData) : null,
      factionProfile: factionData ? clone(factionData) : null,
      profile: clone(profile),
      buildings: buildingsOf(profile),
      shopRoles: rolesFromBuildingIds(valid),
      layers: layers,
      warnings: warnings
    };
  }

  return {
    VERSION: VERSION,
    BUILDINGS: clone(BUILDINGS),
    DEFAULT_PROFILE: clone(DEFAULT_PROFILE),
    GENERIC_FALLBACK_PLACES: clone(GENERIC_FALLBACK_PLACES),
    FACTIONS: clone(FACTIONS),
    TOWNS: clone(TOWNS),
    WIKI_BUILDING_MAP: clone(WIKI_BUILDING_MAP),
    merge: merge,
    building: building,
    buildingByName: buildingByName,
    buildingsOf: buildingsOf,
    deriveTownBuildings: deriveTownBuildings,
    shopRolesForTown: shopRolesForTown,
    townReference: townReference,
    hiveReference: hiveReference,
    resolve: resolve
  };
});
