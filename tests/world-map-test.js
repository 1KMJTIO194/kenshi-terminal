const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const W = require(path.join(root, 'js', 'kenshi-world-data.js'));
const Atlas = require(path.join(root, 'js', 'kenshi-atlas.js'));
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');

// Pinned online snapshot metadata and inventory.
assert.strictEqual(W.VERSION, 'world-data-0.1-online-map');
assert.strictEqual(W.PLACES.length, 261);
assert.strictEqual(W.REGIONS.length, 70);
assert.strictEqual(W.SOURCE.commit, '8c6eedb6955dca665a1063ba53b6e991823db58c');
assert.ok(W.SOURCE.repo.includes('RockChinQ/kenshi-map') && /MIT/.test(W.SOURCE.license) && /Lo-Fi Games/.test(W.SOURCE.license));
assert.strictEqual(W.SOURCE.gameVersion, '1.0.65');
assert.strictEqual(W.SOURCE.generated, '2026-11-10');
assert.strictEqual(W.PLACES.filter(p => p.type === 2).length, 27);
assert.strictEqual(W.PLACES.filter(p => p.category === 'ruin').length, 111);
assert.strictEqual(W.PLACES.filter(p => p.category === 'village').length, 47);
assert.strictEqual(W.categoryOfType(2).key, 'town');
assert.strictEqual(W.categoryOfType(4).key, 'ruin');

// Coordinate and polygon integrity (what the SVG renderer depends on).
for (const p of W.PLACES) {
  assert.ok(Number.isFinite(p.x) && Number.isFinite(p.z), p.id + ' coordinates must be finite');
  assert.ok(p.x >= -147456 && p.x <= 147456 && p.z >= -147456 && p.z <= 147456, p.id + ' coordinates in map extent');
  assert.ok(p.name.zh && p.name.en && p.category, p.id + ' name/category required');
  assert.ok(p.regionId === null || W.getRegion(p.regionId), p.id + ' region must exist');
}
let coordCount = 0;
for (const r of W.REGIONS) {
  assert.ok(r.name.zh && r.name.en && r.polygons.length > 0);
  const d = Atlas.regionPathD(r);
  assert.ok(d.startsWith('M') && d.endsWith('Z') && d.length > 20, r.id + ' region path');
  for (const poly of r.polygons) for (const ring of poly) { assert.ok(Array.isArray(ring) && ring.length >= 3); for (const pt of ring) { assert.ok(Array.isArray(pt) && Number.isFinite(pt[0]) && Number.isFinite(pt[1])); coordCount++; } }
}
assert.ok(coordCount > 1000, 'region polygons should contain many coordinate pairs');

// Resolution of actual MVU location strings from the openings.
const ctx = { window: {}, globalThis: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'js', 'kenshi-data.js'), 'utf8'), ctx);
const openings = ctx.window.KENSHI_OPENINGS;
const locations = Array.from(new Set(openings.map(o => o.overrides && o.overrides['角色信息.位置']).filter(Boolean)));
const resolved = locations.map(loc => W.findPlaceForLocation(loc));
assert.ok(resolved.every(r => r.region || r.place), 'every opening location must resolve at least to a region');
assert.ok(resolved.filter(r => r.confidence === 'place+region').length >= 9, 'most opening locations should resolve to a definite place+region');
assert.strictEqual(resolved.find(r => r.raw === '边境之地 - 枢纽城').place.name.zh, '枢纽城');
assert.strictEqual(resolved.find(r => r.raw === '恒 - 商人刃').region.name.zh, '恒城');
assert.strictEqual(resolved.find(r => r.raw === '大沙漠 - 小巴泰镇以东').place.name.zh, '小巴泰镇');
assert.strictEqual(resolved.find(r => r.raw === '边境之地 - 驿站').place.name.zh, '中继站');
assert.strictEqual(resolved.find(r => r.raw === '边境之地 - 荒野').confidence, 'region-only');

// Queries used for future scene packets.
const hub = W.findPlaceForLocation('边境之地 - 枢纽城');
assert.strictEqual(hub.region.name.en, 'Border Zone');
const near = W.nearbyPlaces(hub.place, { limit: 4 });
assert.ok(near.length === 4 && near.every(n => n.place.id !== hub.place.id && n.distance > 0 && n.direction));
assert.ok(near.every((n, i) => i === 0 || near[i - 1].distance <= n.distance), 'nearby sorted by straight-line distance');
assert.ok(W.regionFactions(hub.region.id).some(f => f.zh === '圣国'), 'region factions include Holy Nation');
const facts = W.sceneFacts('边境之地 - 枢纽城');
assert.strictEqual(facts.place.name.zh, '枢纽城');
assert.ok(facts.nearby.length === 4 && facts.factions.length >= 5);
assert.deepStrictEqual(W.sceneFacts('未知之地').nearby, []);
assert.deepStrictEqual(W.search('不存在的地名XYZ', 5), []);
assert.strictEqual(W.search('坏牙', 5)[0].place.name.zh, '坏牙镇');
assert.strictEqual(W.search('The Hub', 5)[0].place.name.zh, '枢纽城');
assert.strictEqual(W.getPlace(hub.place.id).name.zh, '枢纽城');
assert.strictEqual(W.placesInRegion(hub.region.id).length, W.PLACES.filter(p => p.regionId === hub.region.id).length);
assert.ok(W.directionOf(0, -1) === '北' && W.directionOf(1, 0) === '东' && W.directionOf(0, 1) === '南' && W.directionOf(-1, 0) === '西');

// UI split contract: location page is separate from atlas map.
const locNav = html.indexOf('data-view="location"'), mapNav = html.indexOf('data-view="map"');
assert.ok(locNav > 0 && mapNav > locNav && html.includes('id="view-location"') && html.includes('id="locationContent"'));
assert.ok(html.indexOf('</nav>', locNav) > locNav);
assert.ok(html.includes('id="view-map"') && html.includes('id="mapContent"'));
assert.ok(html.indexOf('js/kenshi-world-data.js') < html.indexOf('js/kenshi-atlas.js') && html.indexOf('js/kenshi-atlas.js') < html.indexOf('js/app.js'));
assert.ok(app.includes('function renderLocation()') && app.includes("getElementById('locationContent')") && app.includes('function renderMap()') && app.includes('KenshiAtlas.mount'));
assert.ok(app.includes('locationNpcAction') && app.includes('worldTravel') && app.includes('renderLocation();'));
assert.ok(app.includes('atlasGo') === false, 'travel action goes through fillAction, not direct teleport');

console.log('WORLD MAP / LOCATION DATA TESTS PASSED!');
console.log(' - pinned online snapshot: 261 places, 70 polygon regions, metadata/license, coordinates valid: OK');
console.log(' - opening location resolver: ' + resolved.filter(r => r.confidence === 'place+region').length + '/' + locations.length + ' place+region, 1 region-only, 0 unmatched: OK');
console.log(' - nearby distances/directions, region factions, search and sceneFacts queries: OK');
console.log(' - separate current-location page with interactive NPC buttons + SVG atlas page contract: OK');
