/* KenshiTownDynamics — local, persistent settlement simulation (prototype).
   Scope: generated town residents/guards/shopkeepers, daily bar squads,
   squad-funded NPC shopping against real merchant stock, and United Cities bounties.
   v0.102 (schema v2): reads KenshiTownTaxonomy (town subcategory, building-bound resident
   vs town-bound bar squads) and binds every generated squad to a building or the whole town;
   still a local prototype, not an exact FCS world simulation.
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
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./kenshi-world-data.js'), require('./kenshi-combat-npc.js'), require('./kenshi-merchants.js'), require('./kenshi-npc-roles.js'), require('./kenshi-town-taxonomy.js'), require('./kenshi-town-profiles.js'));
  else root.KenshiTownDynamics = factory(root.KenshiWorldData, root.KenshiCombatNpc, root.KenshiMerchants, root.KenshiNpcRoles, root.KenshiTownTaxonomy, root.KenshiTownProfiles);
})(typeof self !== 'undefined' ? self : this, function(World, Npc, Merchants, Roles, Taxonomy, Profiles) {
  'use strict';
  var VERSION = 'town-dynamics-0.2';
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
    guard: { kind: 'guard', squadKey: 'static', label: '守卫', suffix: '警卫小队', bindingType: 'building', bindingTarget: 'town-guard', bindingBuilding: null, bindingLabel: '城镇守备' },
    resident: { kind: 'resident', squadKey: 'static', label: '居民', suffix: '居民小队', bindingType: 'building', bindingTarget: 'small-residence', bindingBuilding: 'small-residence', bindingLabel: '小型住宅' }
  };
  // Generation scope: only major towns (place.type === 2, provisional taxonomy mapping) and the
  // three explicitly listed special places auto-generate town NPCs. minor-outpost / nest places
  // generate only when explicitly enabled through options (allowSubcategories / explicitPlaces).
  var GENERATION_POLICY = {
    autoSubcategories: ['major-town'],
    explicitPlaces: SPECIAL_BAR_TOWNS.slice(),
    allowExtraSubcategories: [],
    note: '默认只为主要城镇（暂定映射 place.type===2）与显式地点（枢纽城/叛军基地/中继站）自动生成；次要前哨/巢穴仅在 options.allowSubcategories 或 options.explicitPlaces 显式开启时生成（本地规则）。'
  };
  var EPITHETS = ['灰耳', '沙眼', '独眼', '断角', '铁颚', '红砂', '薄壳', '锈钟', '长影', '枯灯', '七指', '白疤', '灰帽', '铁牙', '弯角', '黑砂'];
  var NAME_BANKS = {
    '绿原之子': ['阿兰', '贝德', '科林', '达尔', '伊万', '芬恩', '加文', '哈伦', '伊莎', '乔拉', '凯拉', '莉娜', '马洛', '诺拉'],
    '焦土之子': ['阿沙', '布兰', '赛拉', '杜恩', '埃拉', '法林', '格雷', '哈娜', '伊姆', '贾斯'],
    '沙克族': ['拉格', '乌鲁', '克鲁', '卡兹', '莎克', '布尔', '塔克', '格鲁', '穆拉', '索克'],
    '蜂巢族王子': ['卡伊', '缇克', '希克', '莫尔'],
    '蜂巢族兵蜂': ['喀', '里克', '萨恩', '图克'],
    '蜂巢族工蜂': ['缇', '莫', '乌', '吉'],
    '骨人': ['MK-7', '旧哨-12', '灰钟-3', '残灯-9', '铁经-4', '锈骨-8']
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
  function isSupportedTown(place, options) {
    if (!place) return false;
    var cfg = generationOptions(options);
    if (cfg.explicit.indexOf(place.name && place.name.zh) !== -1) return true;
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
  function applyResidentSquadBinding(squad, place, roleId) {
    var rule = RESIDENT_SQUAD_RULES[roleId];
    if (!squad || !rule) return squad;
    squad['绑定类型'] = rule.bindingType;
    squad['绑定对象'] = rule.bindingTarget;
    squad['绑定对象名称'] = bindingLabel(rule.bindingTarget, rule.bindingLabel);
    squad['绑定建筑'] = rule.bindingBuilding;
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
    var rec = dyn['小队'][id];
    if (!rec || typeof rec !== 'object') {
      var faction = r['派系'] || (place.faction && place.faction.zh) || '未知';
      rec = dyn['小队'][id] = {
        '编号': id, '种类': rule.kind, '名称': place.name.zh + rule.suffix, '城镇': placeId,
        '城镇名': place.name.zh || meta['城镇名'] || placeId, '派系': faction,
        '成员': [], '成员名称': [], '资金': 0, '初始资金': 0, '上次购物周期': null, '购物次数': 0, '购物记录': [],
        '创建周期': meta['周期'] === undefined ? null : meta['周期'], '迁移来源': 'v1-relation'
      };
      applyResidentSquadBinding(rec, place, roleId);
    }
    if (!rec['绑定类型']) applyResidentSquadBinding(rec, place, roleId);
    rec['成员'] = Array.isArray(rec['成员']) ? rec['成员'] : [];
    rec['成员名称'] = Array.isArray(rec['成员名称']) ? rec['成员名称'] : [];
    if (meta['编号'] && rec['成员'].indexOf(meta['编号']) === -1) {
      rec['成员'].push(meta['编号']);
      rec['成员名称'].push(r['姓名'] || '');
    }
    meta['小队'] = id;
    meta['种类'] = rule.kind;
    setRelationBinding(meta, rule.bindingType, rule.bindingTarget, bindingLabel(rule.bindingTarget, rule.bindingLabel));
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
  function putResidentSquad(dyn, place, roleId, members, cycle, faction, funds, initialFunds) {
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
    applyResidentSquadBinding(rec, place, roleId);
    dyn['小队'][id] = rec;
    return rec;
  }
  function roleBinding(roleId) {
    var rule = RESIDENT_SQUAD_RULES[roleId];
    return { type: rule.bindingType, target: rule.bindingTarget, label: bindingLabel(rule.bindingTarget, rule.bindingLabel) };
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
    var race = raceForRole(spec.roleId, place, ctx.rng);
    var name = generatedName(race, ctx.rng, ctx.used);
    var rel = {
      '姓名': name, '关系类型': spec.relationType || '酒客', '好感度': spec.favor === undefined ? 0 : spec.favor,
      '描述': spec.description || ('本地城镇生成的' + roleLabelOf(spec.roleId) + '。'),
      '位置': place.name.zh, '健康': 100, '饱食': 250,
      '想法': spec.thought || '观察着来往的旅人与酒客。',
      '来源': '本地城镇生成'
    };
    rel['派系'] = spec.faction || (place.faction && place.faction.zh) || '未知';
    rel['类型'] = spec.roleId;
    rel['种族'] = race;
    if (template) rel['NPC原型'] = spec.roleId;
    if (template) rel['物品栏'] = inventoryFromMap(template.inventory || {});
    else {
      rel['性别'] = ctx.rng.next() < 0.5 ? '女' : '男';
      rel['物品栏'] = Array.isArray(spec.inventory) ? spec.inventory.slice() : [];
    }
    rel['本地生成'] = {
      '编号': 'gen:' + place.id + ':' + ctx.kind + ':' + ctx.cycle + ':' + ctx.ordinal + ':' + ctx.index,
      '城镇': place.id, '城镇名': place.name.zh, '小队': ctx.squadId || '', '种类': ctx.kind,
      '角色': spec.roleId, '周期': ctx.cycle, '可刷新': ctx.refreshable === true,
      '绑定类型': ctx.binding ? ctx.binding.type : '', '绑定对象': ctx.binding ? ctx.binding.target : '',
      '绑定对象名称': ctx.binding ? ctx.binding.label : ''
    };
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
    var created = [];
    var baseCtx = { rng: rng, used: used, cycle: cycle, ordinal: 'static', kind: 'merchant', squadId: '', refreshable: false, place: place, index: 0, binding: null };
    function nextBaseCtx(kind, squadId, ordinal, binding) {
      baseCtx.kind = kind; baseCtx.squadId = squadId || ''; baseCtx.ordinal = ordinal; baseCtx.place = place; baseCtx.binding = binding || null;
      return baseCtx;
    }
    // Shopkeepers: avoid duplicating roles which already exist in the current settlement.
    // Each shopkeeper type forms its own building-bound resident squad.
    var bartenderFaction = isTradeNinjaTown(place) ? TRADE_NINJA : (place.faction && place.faction.zh) || '未知';
    if (!existingRoleAtTown(state, place, 'bartender')) {
      var bartenderSquad = residentSquadId(place, 'bartender');
      var bartenderRel = appendRelation(state, {
        roleId: 'bartender', relationType: '酒保', favor: 10, faction: bartenderFaction,
        description: place.name.zh + '酒馆的本地酒保；吧台与酒水交易由程序结算。',
        thought: '擦着杯子，留意进出酒馆的陌生人。'
      }, nextBaseCtx('merchant', bartenderSquad, 'static', roleBinding('bartender')));
      putResidentSquad(dyn, place, 'bartender', [bartenderRel], cycle, bartenderFaction, 0);
      townRec['常驻小队'].push(bartenderSquad);
      created.push('酒保');
    }
    if (!existingRoleAtTown(state, place, 'general_merchant')) {
      var generalFaction = place.faction && place.faction.zh || '未知';
      var generalSquad = residentSquadId(place, 'general_merchant');
      var generalRel = appendRelation(state, {
        roleId: 'general_merchant', relationType: '店主', favor: 5, faction: generalFaction,
        description: place.name.zh + '杂货店铺的本地店主；货物由本地商店库存程序提供。',
        thought: '清点着货架，盘算今天的进项。'
      }, nextBaseCtx('merchant', generalSquad, 'static', roleBinding('general_merchant')));
      putResidentSquad(dyn, place, 'general_merchant', [generalRel], cycle, generalFaction, 0);
      townRec['常驻小队'].push(generalSquad);
      created.push('杂货店主');
    }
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
    var needBar = options.force === true || !townRec['酒吧小队'] || num(townRec['酒吧周期'], -Infinity) < cycle;
    if (needBar) {
      if (refreshBarSquad(next, place, cycle, options.force === true, dyn, events)) changed = true;
    }
    var shopping = simulateShopping(next, place, cycle, { force: options.force === true });
    next = shopping.state;
    if (shopping.events.length) events = events.concat(shopping.events);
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
        if (!sq) return;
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
    return {
      ok: true, supported: true, generated: !!townRec, placeId: place.id, townName: place.name.zh, cycle: dayCycle(state),
      classification: classificationView(place, townRec),
      coverage: townRec ? (townRec['覆盖'] === undefined ? null : townRec['覆盖']) : null,
      coverageStatus: townRec && townRec['覆盖状态'] ? townRec['覆盖状态'] : 'not-captured',
      controlFaction: place.faction && place.faction.zh || '未知', isUnitedCities: isUnitedCitiesPlace(place),
      merchants: merchants, guards: guards, residents: residents, residentSquads: residentSquads, bar: bar,
      events: Array.isArray(dyn['最近事件']) ? dyn['最近事件'].slice(-8) : [],
      claimables: claimableBounties(state)
    };
  }

  return {
    VERSION: VERSION, SCHEMA_VERSION: SCHEMA_VERSION, STATE_KEY: STATE_KEY, SPECIAL_BAR_TOWNS: SPECIAL_BAR_TOWNS.slice(),
    SHOPPER_RULES: clone(SHOPPER_RULES), GENERATION_POLICY: clone(GENERATION_POLICY), LOGICAL_BUILDINGS: clone(LOGICAL_BUILDINGS),
    RESIDENT_SQUAD_RULES: clone(RESIDENT_SQUAD_RULES),
    isSupportedTown: isSupportedTown, isUnitedCitiesPlace: isUnitedCitiesPlace, currentPlace: currentPlace, dayCycle: dayCycle, itemCategory: itemCategory,
    classificationOf: function(place) { return classificationView(place, null); },
    bootstrap: bootstrap, syncCurrentTown: syncCurrentTown, runNpcShopping: runNpcShopping, summary: summary,
    claimableBounties: claimableBounties, claimBounty: claimBounty, isIncapacitated: isIncapacitated
  };
});
