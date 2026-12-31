const assert = require('assert');
const path = require('path');
const root = path.join(__dirname, '..');
const T = require(path.join(root, 'js', 'kenshi-town-taxonomy.js'));
const W = require(path.join(root, 'js', 'kenshi-world-data.js'));
const TP = require(path.join(root, 'js', 'kenshi-town-profiles.js'));

assert.strictEqual(T.TOWN_DEFINITION.label, '城镇');
assert.ok(T.TOWN_DEFINITION.definition.includes('所有的遗迹、巢穴、村庄、哨站等都属于城镇'));
assert.ok(T.TOWN_DEFINITION.definition.includes('受到城镇覆盖的影响'));
assert.deepStrictEqual(T.TOWN_DEFINITION.subcategoryLabels, ['巢穴', '次要前哨', '主要城镇']);
assert.deepStrictEqual(T.TOWN_SUBCATEGORIES.map(s => s.id), ['major-town', 'minor-outpost', 'nest']);
assert.deepStrictEqual(T.TOWN_SUBCATEGORIES.map(s => s.label), ['主要城镇', '次要前哨', '巢穴']);
assert.strictEqual(T.subcategory('major-town').label, '主要城镇');
assert.strictEqual(T.subcategory('missing'), null);

assert.strictEqual(T.PROVISIONAL_TYPE_SUBCATEGORY[2], 'major-town');
assert.strictEqual(T.PROVISIONAL_TYPE_SUBCATEGORY[0], 'nest');
for (const type of [1, 3, 4, 5, 6, 7, 9]) assert.strictEqual(T.PROVISIONAL_TYPE_SUBCATEGORY[type], 'minor-outpost');

const resident = T.SQUAD_TYPES.resident;
assert.strictEqual(resident.label, '城镇居民');
assert.strictEqual(resident.bindingType, 'building');
assert.strictEqual(resident.buildingBound, true);
assert.strictEqual(resident.roaming, false);
assert.ok(resident.examples.includes('商店小队') && resident.examples.includes('居民小队') && resident.examples.includes('警卫小队') && resident.examples.includes('派系领袖及护卫小队') && resident.examples.includes('酒吧老板及护卫'));
assert.ok(resident.note.includes('酒吧老板及护卫') && resident.note.includes('属于城镇居民'));

const bar = T.SQUAD_TYPES.bar;
assert.strictEqual(bar.label, '酒吧小队（漫游小队）');
assert.strictEqual(bar.bindingType, 'town');
assert.strictEqual(bar.bindingLabel, '城镇整体');
assert.strictEqual(bar.buildingBound, false);
assert.strictEqual(bar.townBound, true);
assert.strictEqual(bar.roaming, true);
assert.strictEqual(bar.refreshWithTown, true);
assert.strictEqual(bar.persistsWhenRegionUnloaded, true);
assert.ok(!bar.examples.includes('酒吧老板及护卫'), 'bar owners are resident squads, not roaming bar squads');
assert.ok(bar.note.includes('随城镇刷新而刷新') && bar.note.includes('不会因为区域不再加载而消失'));

const wild = T.SQUAD_TYPES.wild;
assert.strictEqual(wild.label, '野外小队');
assert.strictEqual(wild.bindingType, 'wilderness');
assert.strictEqual(wild.buildingBound, false);
assert.strictEqual(wild.townBound, false);
assert.ok(wild.note.includes('不属于城镇漫游小队'));

assert.strictEqual(T.COVERAGE_MODEL.label, '城镇覆盖');
assert.strictEqual(T.COVERAGE_MODEL.perTown, true);
assert.strictEqual(T.COVERAGE_MODEL.dataStatus, 'not-captured');
assert.ok(T.COVERAGE_MODEL.affects.includes('建筑') && T.COVERAGE_MODEL.affects.includes('城镇居民'));
assert.ok(T.COVERAGE_MODEL.note.includes('不伪造具体覆盖值'));

const hubPlace = W.findPlaceForLocation('枢纽城').place;
const hub = T.classify(hubPlace);
assert.strictEqual(hub.town, true);
assert.strictEqual(hub.categoryLabel, '城镇');
assert.strictEqual(hub.subcategory.id, 'major-town');
assert.strictEqual(hub.subcategory.label, '主要城镇');
assert.strictEqual(hub.mapCategory.key, 'town');
assert.strictEqual(hub.provisional, true);
assert.strictEqual(hub.coverage.dataStatus, 'not-captured');
assert.strictEqual(hub.placeName, '枢纽城');

const ruin = T.classify(W.findPlaceForLocation('废弃的城镇').place);
assert.strictEqual(ruin.town, true);
assert.strictEqual(ruin.subcategory.id, 'minor-outpost');
assert.strictEqual(ruin.mapCategory.key, 'ruin');
const village = T.classify(W.findPlaceForLocation('食人族之村').place);
assert.strictEqual(village.subcategory.id, 'minor-outpost');
assert.strictEqual(village.mapCategory.key, 'village');
const poi = T.classify(W.findPlaceForLocation('砂之王塔').place);
assert.strictEqual(poi.subcategory.id, 'minor-outpost');
assert.strictEqual(poi.mapCategory.key, 'poi');
const syntheticNest = T.classify({ id: 'test-nest', type: 0, name: { zh: '测试巢穴' } });
assert.strictEqual(syntheticNest.town, true);
assert.strictEqual(syntheticNest.subcategory.id, 'nest');
assert.strictEqual(T.classify({ type: 8 }), null);
assert.strictEqual(T.classify(null), null);

const places = T.allPlaces();
assert.strictEqual(places.length, W.PLACES.length);
assert.ok(places.every(p => p.taxonomy && p.taxonomy.town === true && p.id));
const counts = T.countBySubcategory();
assert.deepStrictEqual(counts, { 'major-town': 27, 'minor-outpost': W.PLACES.length - 27, 'nest': 0 });
assert.strictEqual(counts['major-town'] + counts['minor-outpost'] + counts.nest, W.PLACES.length);

const isolated = T.classify(hubPlace);
isolated.coverage.dataStatus = 'changed';
isolated.subcategory.label = '被改';
assert.strictEqual(T.classify(hubPlace).coverage.dataStatus, 'not-captured');
assert.strictEqual(T.classify(hubPlace).subcategory.label, '主要城镇');
assert.strictEqual(T.COVERAGE_MODEL.dataStatus, 'not-captured');

const hubCtx = TP.resolve('枢纽城');
assert.ok(hubCtx.settlement, 'TownProfiles exposes the settlement taxonomy');
assert.strictEqual(hubCtx.settlement.subcategory.id, 'major-town');
assert.strictEqual(hubCtx.settlement.mapCategory.label, '城镇');
assert.strictEqual(hubCtx.settlement.coverage.dataStatus, 'not-captured');
const ruinCtx = TP.resolve('废弃的城镇');
assert.strictEqual(ruinCtx.settlement.subcategory.id, 'minor-outpost');
assert.strictEqual(ruinCtx.settlement.mapCategory.label, '遗迹');
assert.strictEqual(TP.resolve('边境之地').settlement, null, 'region-only locations have no town classification');

console.log('TOWN TAXONOMY TESTS PASSED! - broad town definition, three wiki subcategories with provisional map-type mapping, resident/building-bound vs roaming/town-bound squad models, coverage placeholder, and TownProfiles settlement exposure');
