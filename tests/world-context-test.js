const assert = require('assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const C = require(path.join(root, 'js', 'kenshi-world-context.js'));
const W = require(path.join(root, 'js', 'kenshi-world-data.js'));
const app = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

const hubState = { '角色信息': { '位置': '边境之地 - 枢纽城' } };
const normal = C.buildScenePacket(hubState, '酒保，再来一杯。');
assert.strictEqual(normal.meta.matched, true);
assert.strictEqual(normal.meta.regionId, W.findPlaceForLocation('边境之地 - 枢纽城').region.id);
assert.strictEqual(normal.meta.placeId, W.findPlaceForLocation('边境之地 - 枢纽城').place.id);
assert.ok(normal.meta.chars === normal.text.length && normal.meta.tokensEstimate === Math.ceil(normal.text.length / 1.5));
assert.ok(normal.meta.chars <= 1200, 'normal scene packet stays inside maxChars');
assert.ok(normal.text.includes('边境之地') && normal.text.includes('枢纽城') && normal.text.includes('圣国逃犯'));
assert.ok(normal.text.includes('该区域记录的派系') && normal.text.includes('邻近地点') && normal.text.includes('使用约束'));
assert.ok(!normal.text.includes('polygons') && !normal.text.includes('-50978.8') && !normal.text.includes('2932.5'), 'no raw coordinates/polygon arrays in prompt card');
assert.ok(!normal.text.includes('坏牙镇'));
assert.strictEqual(normal.meta.mentionedPlaceIds.length, 0);
assert.ok(normal.meta.nearbyCount <= 3);

const route = C.buildScenePacket(hubState, '我想去坏牙镇，路上有什么危险？');
assert.strictEqual(route.meta.relevant, true);
assert.strictEqual(route.meta.mentionedPlaceIds.length, 1);
assert.ok(route.meta.mentionedPlaceIds[0] === W.search('坏牙', 1)[0].place.id);
assert.ok(route.text.includes('玩家本轮提到的地点') && route.text.includes('坏牙镇') && route.text.includes('东北'));
assert.ok(route.meta.nearbyCount >= normal.meta.nearbyCount && route.meta.nearbyCount <= 5);
assert.ok(route.meta.chars <= 1200);

assert.strictEqual(C.buildScenePacket({ '角色信息': { '位置': '边境之地 - 荒野' } }, '看看周围').meta.matched, true);
assert.ok(C.buildScenePacket({ '角色信息': { '位置': '边境之地 - 荒野' } }, '').text.includes('边境之地'));
assert.strictEqual(C.buildScenePacket({ '角色信息': { '位置': '未知经纬XYZ' } }, '看看周围').meta.matched, false);
assert.strictEqual(C.buildScenePacket({}, '').text, '');
assert.strictEqual(C.buildScenePacket({ '角色信息': { '位置': '未知经纬XYZ' } }, '').text, '');

const many = C.buildScenePacket(hubState, '去坏牙镇', { maxChars: 200 });
assert.ok(many.text.length <= 200 && many.text.includes('场景资料已截断'));
assert.strictEqual(C.mentionedPlaces('我想去坏牙镇', null)[0].name.zh, '坏牙镇');
assert.strictEqual(C.mentionedPlaces('The Hub 附近', null)[0].name.zh, '枢纽城');

// Prompt wiring: scene packet is inserted before the compact state block; full atlas stays out.
assert.ok(html.indexOf('js/kenshi-world-context.js') < html.indexOf('js/app.js'));
assert.ok(app.includes('KenshiWorldContext.buildScenePacket') && app.includes('worldContextInserted') && app.includes('worldContext: worldContext ? worldContext.meta : null'));
assert.ok(app.includes("JSON.stringify(promptStat) + '\\n```'") && !app.includes('JSON.stringify(stat, null, 2)'));
assert.ok(app.includes('战斗档案摘要') && app.includes("delete r['战斗档案']"), 'prompt state uses compact NPC summary instead of full profiles');
assert.ok(app.includes("世界书命中 ' + assembled.matchedLore.entries.length + ' 条 (' + assembled.matchedLore.usedTokens + ' tok)' + (assembled.worldContext"));

console.log('WORLD CONTEXT / PROMPT PACKET TESTS PASSED!');
console.log(' - current region/place/factions/nearby packed in ' + normal.meta.chars + ' chars (~' + normal.meta.tokensEstimate + ' app-est tokens), no raw coords/polygons: OK');
console.log(' - mentioned-place routing adds destination relative direction, normal query remains short: OK');
console.log(' - missing location safe, maxChars truncation, prompt wiring and compact state JSON: OK');
