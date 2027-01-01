const assert = require('assert');
const path = require('path');
const root = path.join(__dirname, '..');
const TP = require(path.join(root, 'js', 'kenshi-town-profiles.js'));
const H = require(path.join(root, 'js', 'kenshi-hub-services.js'));
const clone = x => JSON.parse(JSON.stringify(x));

function base(location, patch) {
  return Object.assign({
    '角色信息': { '种族': '绿原之子', '位置': location, '时间': '2026年12月28日 13:00' },
    '生命状态': { '开币': 300 },
    '属性与技能': { '基础属性': { '韧性': { value: 50 } } },
    '身体部位状态': { '左臂': { value: 50, max: 100, wounds: { cut: 50, blunt: 0, untyped: 0, treated: 25, stun: 0, splint: 0 } } },
    '物品栏': []
  }, patch || {});
}

// 1. Hub: the existing special behaviour is migrated into a town profile plus a bar-owner faction policy.
let ctx = TP.resolve(base('边境之地 - 枢纽城'));
assert.strictEqual(ctx.place.name.zh, '枢纽城');
assert.strictEqual(ctx.townName, '枢纽城');
assert.strictEqual(ctx.factionName, '圣国逃犯');
assert.ok(ctx.settlement && ctx.settlement.town, 'TownProfiles exposes the broad town classification');
assert.strictEqual(ctx.settlement.subcategory.id, 'major-town');
assert.strictEqual(ctx.settlement.mapCategory.label, '城镇');
assert.strictEqual(ctx.settlement.coverage.dataStatus, 'not-captured');
assert.deepStrictEqual(ctx.buildings.map(b => b.name), ['酒吧', '盗贼塔', '小棚屋']);
assert.deepStrictEqual(ctx.buildings.map(b => b.kind), ['bar', 'thieves-guild', 'shack']);
assert.ok(!ctx.buildings.some(b => b.id === 'small-residence'), 'Hub no longer offers the generic small residence');
assert.strictEqual(H.enter(base('边境之地 - 枢纽城'), '小型住宅').reason, 'location', 'Hub service refuses the removed small residence as a known building unavailable here');
assert.strictEqual(ctx.townConfigured, true);
assert.strictEqual(ctx.factionConfigured, false);
assert.strictEqual(ctx.barOwnerFaction, '忍者商人');
assert.strictEqual(ctx.profile.services.bar.ownerFaction, '忍者商人');
assert.deepStrictEqual(ctx.profile.services.bar.freeBedAlliance, { faction: '忍者商人', reputation: 75 });
assert.deepStrictEqual(ctx.profile.services.bar.beds.map(b => b.type), ['露营床', '床', '骨人修理床']);
assert.deepStrictEqual(ctx.layers.map(l => l.type), ['default', 'town', 'bar-owner-faction']);
assert.ok(ctx.profile.notes.includes('不开放小型住宅'), 'Hub notes describe the removal');
assert.ok(TP.FACTIONS['忍者小偷'], 'the Shinobi Thieves faction profile is available');
assert.strictEqual(TP.FACTIONS['忍者小偷'].membershipFee, 10000);
assert.strictEqual(TP.buildingByName('盗贼塔').kind, 'thieves-guild');
for (const town of ['阿德马克', '科隆斯城', '开顿城', '赫夫特城', '恒城', '蒙格勒', '枢纽城', '小巴泰镇']) {
  const towerCtx = TP.resolve(base(town));
  assert.ok(towerCtx.buildings.some(b => b.id === 'thieves-tower'), town + ' is a tower town');
}

// 2. A tower town gets its own wiki-derived profile; places outside the 27 major towns use the shared defaults.
ctx = TP.resolve(base('赫夫特城'));
assert.strictEqual(ctx.townName, '赫夫特城');
assert.strictEqual(ctx.factionName, '联合城');
assert.deepStrictEqual(ctx.buildings.map(b => b.name), ['面包房', '酒吧1', '酒吧2', '服装商店', '农场商店', '综合商店', '机械商店', '游侠商店', '机器人工作坊', '盗贼塔', '旅行用品店']);
assert.deepStrictEqual(ctx.buildings.map(b => b.kind), ['shop', 'bar', 'bar', 'shop', 'shop', 'shop', 'shop', 'shop', 'shop', 'thieves-guild', 'shop']);
assert.strictEqual(ctx.townConfigured, true);
assert.strictEqual(ctx.factionConfigured, false);
assert.strictEqual(ctx.profile.services.bar.freeBedAlliance, null);
assert.ok(!ctx.buildings.some(b => b.kind === 'shack'));
assert.ok(ctx.profile.notes.includes('存在盗贼塔'));
assert.deepStrictEqual(ctx.shopRoles.map(r => r.roleId), ['food_merchant', 'bartender', 'clothing_merchant', 'general_merchant', 'tech_merchant', 'weapons_merchant', 'travel_merchant']);
ctx = TP.resolve(base('巴克镇'));
assert.strictEqual(ctx.townName, '巴克镇');
assert.strictEqual(ctx.factionName, '联合城');
assert.deepStrictEqual(ctx.buildings.map(b => b.name), ['防具商店', '酒吧', '农场商店', '综合商店', '机械商店', '游侠商店']);
assert.strictEqual(ctx.townConfigured, true);
assert.ok(ctx.profile.notes.includes('Kenshi Wiki') && ctx.profile.notes.includes('服务型建筑'));
// 3. A region without a matched place keeps the generic fallback (the UI also hides the panel there).
ctx = TP.resolve(base('边境之地'));
assert.strictEqual(ctx.place, null);
assert.strictEqual(ctx.townName, '');
assert.strictEqual(ctx.factionName, '');
assert.strictEqual(ctx.settlement, null);
assert.deepStrictEqual(ctx.buildings.map(b => b.name), ['酒吧', '小型住宅']);
assert.deepStrictEqual(ctx.layers.map(l => l.type), ['default']);
assert.ok(!H.availableBuildings(base('边境之地')).includes('小棚屋'));
assert.ok(!H.availableBuildings(base('边境之地')).includes('盗贼塔'));

// 4. Faction data can override the default, even without any town profile (explicit factionName on a region-only location).
ctx = TP.resolve(base('边境之地'), {
  factionName: '联合城',
  factionProfile: {
    buildings: ['bar'],
    services: { bar: { beds: [{ type: '派系床', price: 10, multiplier: 5, race: 'organic' }] } }
  }
});
assert.deepStrictEqual(ctx.buildings.map(b => b.name), ['酒吧']);
assert.deepStrictEqual(ctx.profile.services.bar.beds.map(b => b.type), ['派系床']);
assert.ok(ctx.layers.some(l => l.type === 'faction' && l.id === '联合城'));
assert.strictEqual(ctx.factionConfigured, false, 'configured flags reflect built-in data, not inline test overrides');
// Bark's wiki-derived town layer replaces the faction layer's building list (arrays replace).
ctx = TP.resolve(base('巴克镇'), { factionProfile: { buildings: ['bar'] } });
assert.strictEqual(ctx.buildings.length, 6, 'town wiki buildings override the inline faction building list');

// 5. Town data overrides faction data; arrays are replaced, not concatenated.
const both = TP.resolve(base('巴克镇'), {
  factionProfile: {
    buildings: ['bar', 'small-shack'],
    services: { bar: { beds: [{ type: '派系床', price: 10, multiplier: 5, race: 'organic' }] } }
  },
  townProfile: {
    buildings: ['bar'],
    services: { bar: { beds: [{ type: '城镇床', price: 2, multiplier: 6, race: 'organic' }] } }
  }
});
assert.deepStrictEqual(both.buildings.map(b => b.name), ['酒吧']);
assert.deepStrictEqual(both.profile.services.bar.beds.map(b => b.type), ['城镇床']);
assert.deepStrictEqual(both.layers.map(l => l.type), ['default', 'faction', 'town']);

// 6. Invalid/duplicate building ids are ignored with warnings instead of breaking the panel.
const invalid = TP.resolve(base('巴克镇'), {
  townProfile: { buildings: ['bar', 'bar', 'missing-building', 'small-shack'] }
});
assert.deepStrictEqual(invalid.buildings.map(b => b.name), ['酒吧', '小棚屋']);
assert.strictEqual(invalid.warnings.length, 2);
assert.ok(invalid.warnings.some(w => w.includes('未知建筑')) && invalid.warnings.some(w => w.includes('重复建筑')));

// 7. Resolutions are isolated copies; state and module data are never modified.
const hubState = base('枢纽城');
const hubBefore = clone(hubState);
const first = TP.resolve(hubState);
first.profile.services.bar.beds[0].price = 999;
first.buildings[0].name = '被改';
const second = TP.resolve(hubState);
assert.strictEqual(second.profile.services.bar.beds[0].price, 25);
assert.strictEqual(second.buildings[0].name, '酒吧');
assert.deepStrictEqual(hubState, hubBefore);
assert.strictEqual(TP.buildingByName('酒吧').kind, 'bar');
assert.strictEqual(TP.buildingByName('小棚屋').kind, 'shack');
assert.strictEqual(TP.buildingByName('不存在'), null);

// 8. HubServices now consumes profile data: custom building lists, bed prices/multipliers and shack services work.
const customTown = {
  buildings: ['bar'],
  services: { bar: { beds: [{ type: '城镇特供床', price: 7, multiplier: 3, race: 'organic' }] } }
};
const custom = { townProfile: customTown };
const cityState = base('赫夫特城');
assert.deepStrictEqual(H.availableBuildings(cityState, custom), ['酒吧']);
assert.strictEqual(H.enter(cityState, '小棚屋', custom).reason, 'location');
const entered = H.enter(cityState, '酒吧', custom);
assert.ok(entered.ok);
const rented = H.rentBed(entered.state, '城镇特供床', custom);
assert.ok(rented.ok, rented.message);
assert.strictEqual(rented.state['生命状态']['开币'], 293);
assert.strictEqual(rented.state['场景状态']['住宿']['倍率'], 3);
assert.strictEqual(rented.state['场景状态']['住宿']['已付'], 7);
assert.strictEqual(rented.state['场景状态']['住宿']['机械床'], false);
assert.strictEqual(H.rentBed(entered.state, '床', custom).ok, false, 'beds from the default profile are replaced, not appended');

const skeletonOpts = { townProfile: { buildings: ['bar'], services: { bar: { beds: [
  { type: '城镇特供床', price: 7, multiplier: 3, race: 'organic' },
  { type: '城镇修复舱', price: 12, multiplier: 8, race: 'skeleton' }
] } } } };
const skeletonState = base('赫夫特城');
skeletonState['角色信息']['种族'] = '骨人';
const skeletonBar = H.enter(skeletonState, '酒吧', skeletonOpts);
assert.ok(skeletonBar.ok);
assert.strictEqual(H.rentBed(skeletonBar.state, '城镇特供床', skeletonOpts).reason, 'skeleton-bed', 'a profile bed still enforces its race field');
const skeletonRent = H.rentBed(skeletonBar.state, '城镇修复舱', skeletonOpts);
assert.ok(skeletonRent.ok, skeletonRent.message);
assert.strictEqual(skeletonRent.state['场景状态']['住宿']['机械床'], true, 'custom skeleton beds are marked as mechanical beds from profile data');

const shackOpts = { townProfile: { buildings: ['small-shack'], services: { shack: { freeBedMultiplier: 5 } } } };
const shackState = base('赫夫特城', { '场景状态': { '当前建筑': '小棚屋' } });
const slept = H.sleepShackBed(shackState, shackOpts);
assert.ok(slept.ok, slept.message);
assert.strictEqual(slept.state['角色信息']['时间'], '2026年12月28日 14:00');
assert.ok(slept.state['身体部位状态']['左臂'].value > 50);
assert.ok(slept.message.includes('×5'));

// 9. Built-in bar-owner faction policy still grants Hub allies free beds only through the profile pipeline.
const hubAlly = base('边境之地 - 枢纽城', {
  '生命状态': { '开币': 0 },
  '任务与声望': { '阵营声望': { '忍者商人': { value: 75 } } }
});
const hubBar = H.enter(hubAlly, '酒吧');
assert.ok(hubBar.ok);
const hubFree = H.rentBed(hubBar.state, '床');
assert.ok(hubFree.ok, hubFree.message);
assert.strictEqual(hubFree.state['生命状态']['开币'], 0);
assert.strictEqual(hubFree.state['场景状态']['住宿']['免费'], true);

// 10. v0.124: no generic bar/residence for unconfigured data-only places; only 叛军基地 (bar only) and 中继站 keep generic buildings.
assert.deepStrictEqual(TP.GENERIC_FALLBACK_PLACES, { '叛军基地': ['bar'], '中继站': ['bar', 'small-residence'] });
for (const loc of ['隐匿森林 - 侦查岗', '食人族平原 - 侦查岗', '虚荣谷 - 古代实验室']) {
  const ctx = TP.resolve(base(loc));
  assert.ok(ctx.place, loc + ' resolves to a world place');
  assert.deepStrictEqual(ctx.buildings.map(b => b.name), [], loc + ' is data-only without generic buildings');
  assert.ok(ctx.profile.notes.includes('该地点暂无本地建筑资料') && ctx.profile.notes.includes('不开放通用酒吧/商店/小型住宅'), loc + ' notes explain why there are no buildings');
  assert.deepStrictEqual(ctx.layers.map(l => l.type), ['data-only'], loc + ' marks the data-only layer');
  assert.strictEqual(H.enter(base(loc), '酒吧').ok, false, loc + ' cannot enter a generic bar');
  assert.strictEqual(H.enter(base(loc), '小型住宅').ok, false, loc + ' cannot enter a generic small residence');
  const oldBar = base(loc, { '场景状态': { '当前建筑': '酒吧' } });
  const rent = H.rentBed(oldBar, '露营床');
  assert.strictEqual(rent.ok, false, loc + ' cannot rent a default bed from a stale 当前建筑');
  assert.strictEqual(rent.reason, 'not-bar');
}
const rebel = TP.resolve(base('边境之地 - 叛军基地'));
assert.deepStrictEqual(rebel.buildings.map(b => b.name), ['酒吧'], '叛军基地 keeps one bar only');
assert.ok(H.enter(base('边境之地 - 叛军基地'), '酒吧').ok, '叛军基地 bar is enterable');
assert.strictEqual(H.enter(base('边境之地 - 叛军基地'), '小型住宅').ok, false, '叛军基地 has no small residence');
const relay = TP.resolve(base('边境之地 - 中继站'));
assert.deepStrictEqual(relay.buildings.map(b => b.name), ['酒吧', '小型住宅'], '中继站 keeps the generic bar + small residence pair');
assert.ok(H.enter(base('边境之地 - 中继站'), '酒吧').ok && H.enter(base('边境之地 - 中继站'), '小型住宅').ok);
// Unmatched region-only resolution keeps the legacy default because no building panel is rendered without a place.
const regionOnly = TP.resolve(base('边境之地'));
assert.strictEqual(regionOnly.place, null);
assert.deepStrictEqual(regionOnly.buildings.map(b => b.name), ['酒吧', '小型住宅']);
// Configured profiles (27 towns, hub, hive village) are untouched.
assert.deepStrictEqual(TP.resolve(base('大沙漠 - 巴克镇')).buildings.map(b => b.name), ['防具商店', '酒吧', '农场商店', '综合商店', '机械商店', '游侠商店']);
assert.deepStrictEqual(TP.resolve(base('虚荣谷 - 蜂巢族之村')).buildings.map(b => b.name), ['蜂巢族商店', '机器人商店', '蜂巢族工厂']);

console.log('TOWN PROFILE FRAMEWORK TESTS PASSED! - Hub town/bar-owner layers, generic fallback (v0.124 data-only places, 叛军基地 single bar, 中继站 pair), faction and town override precedence, array replacement, invalid-id handling, clone isolation, and profile-driven buildings/beds/shack services');
