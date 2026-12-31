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
   Local enterable buildings and services are otherwise unchanged.
   ================================================================================= */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./kenshi-world-data.js'), require('./kenshi-shinobi-thieves.js'), require('./kenshi-town-taxonomy.js'), require('./kenshi-cannibals.js'), require('./kenshi-town-data.js'));
  else root.KenshiTownProfiles = factory(root.KenshiWorldData, root.KenshiShinobiThieves, root.KenshiTownTaxonomy, root.KenshiCannibals, root.KenshiTownData);
})(typeof self !== 'undefined' ? self : this, function(World, Shinobi, Taxonomy, Cannibals, TownData) {
  'use strict';
  var VERSION = 'town-profiles-0.3';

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
    bar: { id: 'bar', name: '酒吧', kind: 'bar', description: '可进入酒吧租用床位；具体床位与价格由当前城镇/派系资料决定。' },
    'thieves-tower': { id: 'thieves-tower', name: '盗贼塔', kind: 'thieves-guild', description: '忍者小偷据点盗贼塔；会员入会、会员免费床、本地简化训练设施与忍者商人商店（v0.100），进入时生成塔内常驻 NPC 并绑定建筑（v0.104）；会员可在此与行会整形师对话，免费整形、改变性别与改名（v0.106，改造范围仅外貌与性别，另可改名）。塔内共4层并新增楼层切换：第一层桌凳（入会与忍者商人商店）、第二层训练设施与行会整形师、第三层床×3、顶楼露营床（v0.108；楼层家具数量模糊处与驻塔人物楼层/家具分配为本地原型，切换楼层不推进时间）。地点页人物列表只显示当前楼层的塔内人物并标注楼层/家具，塔外或其他楼层不能与驻塔人物交谈、偷窃、暗杀或攻击（v0.110，本地原型）。' },
    'small-residence': { id: 'small-residence', name: '小型住宅', kind: 'generic', description: '通用建筑；当前仅提供进入与离开。' },
    'small-shack': { id: 'small-shack', name: '小棚屋', kind: 'shack', description: '含普通床；只有当前城镇资料开放该建筑时才能进入。' }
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
    }
  };
  // The user-provided Shinobi Thieves reference lists exactly eight towns with a Thieves Guild tower.
  // Other places keep the generic bar / small-residence buildings and no thieves tower.
  if (Shinobi && Array.isArray(Shinobi.TOWER_TOWNS)) {
    Shinobi.TOWER_TOWNS.forEach(function(townName) {
      if (TOWNS[townName]) return;
      TOWNS[townName] = {
        buildings: ['bar', 'thieves-tower', 'small-residence'],
        notes: townName + '专属资料：存在盗贼塔；塔内会员、设施、库存与居民资料见 KenshiShinobiThieves。'
      };
    });
  }

  function building(id) { return BUILDINGS[id] ? clone(BUILDINGS[id]) : null; }
  function buildingByName(name) {
    var target = clean(name);
    var ids = Object.keys(BUILDINGS);
    for (var i = 0; i < ids.length; i++) if (clean(BUILDINGS[ids[i]].name) === target) return clone(BUILDINGS[ids[i]]);
    return null;
  }
  function buildingsOf(profile) {
    var ids = profile && Array.isArray(profile.buildings) ? profile.buildings : [];
    return ids.map(building).filter(Boolean);
  }
  /** v0.116: read-only wiki town reference data (KenshiTownData); null when the place is not one of the 27 major towns. */
  function townReference(name) {
    var key = clean(name);
    if (!key || !TownData || typeof TownData.byName !== 'function') return null;
    return TownData.byName(key);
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

    if (!Array.isArray(profile.buildings)) {
      warnings.push('buildings 必须是数组，已使用空建筑列表。');
      profile.buildings = [];
    }
    var valid = [], seen = {};
    profile.buildings.forEach(function(id) {
      if (!BUILDINGS[id]) { warnings.push('未知建筑 id：' + id + '（已忽略）'); return; }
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
      layers: layers,
      warnings: warnings
    };
  }

  return {
    VERSION: VERSION,
    BUILDINGS: clone(BUILDINGS),
    DEFAULT_PROFILE: clone(DEFAULT_PROFILE),
    FACTIONS: clone(FACTIONS),
    TOWNS: clone(TOWNS),
    merge: merge,
    building: building,
    buildingByName: buildingByName,
    buildingsOf: buildingsOf,
    townReference: townReference,
    resolve: resolve
  };
});
