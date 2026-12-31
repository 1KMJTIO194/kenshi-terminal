/* =================================================================================
   KenshiTownTaxonomy — reference model for the wiki's broad “城镇” category,
   its three subcategories, resident vs roaming squads, and town coverage.

   Source: user-provided Kenshi Chinese wiki text for 分类:城镇.
   The subcategory mapping from the interactive-map type is a provisional local rule
   (place.type 0 = 巢穴, 2 = 主要城镇, other known types = 次要前哨); it does not claim
   to be a per-town wiki classification. No generation or refresh logic is changed.
   ================================================================================= */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./kenshi-world-data.js'));
  else root.KenshiTownTaxonomy = factory(root.KenshiWorldData);
})(typeof self !== 'undefined' ? self : this, function(World) {
  'use strict';
  var VERSION = 'town-taxonomy-0.1';
  function clone(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }

  var TOWN_DEFINITION = {
    page: '分类:城镇',
    label: '城镇',
    definition: 'Kenshi 中所有的遗迹、巢穴、村庄、哨站等都属于城镇。城镇包含建筑和对应的城镇居民，受到城镇覆盖的影响。',
    includes: ['遗迹', '巢穴', '村庄', '哨站', '其他同类地点'],
    residentSquads: '绑定了建筑的小队称为城镇居民；商店小队、居民小队、警卫小队、派系领袖及护卫小队等多以城镇居民形式存在。',
    barSquads: '未绑定建筑、在城镇各处（主要是酒吧）漫游的小队称为漫游小队或酒吧小队。酒吧老板及护卫所在的小队绑定对应建筑，属于城镇居民，而非漫游小队。',
    coverage: '城镇的各城镇覆盖状态可以在该城镇的页面内找到。',
    subcategoryLabels: ['巢穴', '次要前哨', '主要城镇']
  };

  var TOWN_SUBCATEGORIES = [
    { id: 'major-town', label: '主要城镇', description: '城镇分类子分类之一；本地地图数据以 place.type === 2 暂映射到此类。', provisionalType: 2 },
    { id: 'minor-outpost', label: '次要前哨', description: '除主要城镇与巢穴外的已知地点在本框架中暂归此类；属于本地暂定规则，待逐城镇资料覆盖。', provisionalTypes: [1, 3, 4, 5, 6, 7, 9] },
    { id: 'nest', label: '巢穴', description: '城镇分类子分类之一；本地地图数据以 place.type === 0 暂映射到此类。', provisionalType: 0 }
  ];
  var SUBCATEGORY_BY_ID = {};
  TOWN_SUBCATEGORIES.forEach(function(s) { SUBCATEGORY_BY_ID[s.id] = s; });
  var TOWN_SUBCATEGORY_ORDER = ['major-town', 'minor-outpost', 'nest'];
  // Provisional bridge from the interactive-map type code to the wiki's broad town subcategory.
  var PROVISIONAL_TYPE_SUBCATEGORY = {
    0: 'nest', 1: 'minor-outpost', 2: 'major-town', 3: 'minor-outpost', 4: 'minor-outpost',
    5: 'minor-outpost', 6: 'minor-outpost', 7: 'minor-outpost', 9: 'minor-outpost'
  };

  var SQUAD_TYPES = {
    resident: {
      id: 'resident',
      label: '城镇居民',
      bindingType: 'building',
      bindingLabel: '建筑',
      buildingBound: true,
      townBound: true,
      roaming: false,
      examples: ['商店小队', '居民小队', '警卫小队', '派系领袖及护卫小队', '酒吧老板及护卫'],
      note: '绑定了建筑的小队称为城镇居民；酒吧老板及护卫所在小队绑定对应建筑，也属于城镇居民，而不是漫游小队。'
    },
    bar: {
      id: 'bar',
      label: '酒吧小队（漫游小队）',
      bindingType: 'town',
      bindingLabel: '城镇整体',
      buildingBound: false,
      townBound: true,
      roaming: true,
      refreshWithTown: true,
      persistsWhenRegionUnloaded: true,
      examples: ['酒吧小队', '城镇漫游小队'],
      note: '未绑定建筑，在城镇各处（主要是酒吧）漫游；绑定城镇整体，随城镇刷新而刷新，不会因为区域不再加载而消失。'
    },
    wild: {
      id: 'wild',
      label: '野外小队',
      bindingType: 'wilderness',
      bindingLabel: '野外/区域',
      buildingBound: false,
      townBound: false,
      examples: ['野外小队'],
      note: '与酒吧小队不同：酒吧小队绑定城镇整体；野外小队不属于城镇漫游小队。'
    }
  };

  var COVERAGE_MODEL = {
    id: 'town-coverage',
    label: '城镇覆盖',
    perTown: true,
    dataStatus: 'not-captured',
    source: '各城镇页面内的城镇覆盖状态',
    affects: ['建筑', '城镇居民'],
    note: '当前世界地图快照与城镇档案尚未收录各城镇的覆盖状态；此对象只描述结构，不伪造具体覆盖值。'
  };

  function subcategory(id) { return SUBCATEGORY_BY_ID[id] ? clone(SUBCATEGORY_BY_ID[id]) : null; }
  function classify(place) {
    if (!place || typeof place !== 'object') return null;
    var type = Number(place.type);
    var subId = PROVISIONAL_TYPE_SUBCATEGORY[type];
    if (!subId) return null;
    var mapCategory = null;
    try { if (World && World.categoryOfType) mapCategory = World.categoryOfType(type); } catch (e) { mapCategory = null; }
    return {
      town: true,
      categoryLabel: '城镇',
      subcategory: subcategory(subId),
      mapCategory: mapCategory ? clone(mapCategory) : null,
      provisional: true,
      classificationSource: 'local map-type heuristic; per-town wiki classification not captured yet',
      coverage: clone(COVERAGE_MODEL),
      placeId: place.id || null,
      placeName: place.name && place.name.zh ? place.name.zh : null
    };
  }
  function withTaxonomy(place) {
    var out = clone(place);
    out.taxonomy = classify(place);
    return out;
  }
  function allPlaces() {
    var places = World && Array.isArray(World.PLACES) ? World.PLACES : [];
    return places.map(withTaxonomy);
  }
  function countBySubcategory() {
    var counts = { 'major-town': 0, 'minor-outpost': 0, 'nest': 0 };
    allPlaces().forEach(function(p) { if (p.taxonomy && counts[p.taxonomy.subcategory.id] !== undefined) counts[p.taxonomy.subcategory.id]++; });
    return counts;
  }

  return {
    VERSION: VERSION,
    TOWN_DEFINITION: clone(TOWN_DEFINITION),
    TOWN_SUBCATEGORIES: clone(TOWN_SUBCATEGORIES),
    TOWN_SUBCATEGORY_ORDER: TOWN_SUBCATEGORY_ORDER.slice(),
    PROVISIONAL_TYPE_SUBCATEGORY: clone(PROVISIONAL_TYPE_SUBCATEGORY),
    SQUAD_TYPES: clone(SQUAD_TYPES),
    COVERAGE_MODEL: clone(COVERAGE_MODEL),
    subcategory: subcategory,
    classify: classify,
    withTaxonomy: withTaxonomy,
    allPlaces: allPlaces,
    countBySubcategory: countBySubcategory
  };
});
