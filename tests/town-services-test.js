// v0.118: wiki-derived service buildings, generated shopkeepers and town dynamics for the 27 major towns.
const assert = require('assert');
const path = require('path');
const root = path.join(__dirname, '..');
const TD = require(path.join(root, 'js', 'kenshi-town-data.js'));
const TP = require(path.join(root, 'js', 'kenshi-town-profiles.js'));
const H = require(path.join(root, 'js', 'kenshi-hub-services.js'));
const T = require(path.join(root, 'js', 'kenshi-town-dynamics.js'));
const M = require(path.join(root, 'js', 'kenshi-merchants.js'));
const W = require(path.join(root, 'js', 'kenshi-world-data.js'));
const clone = x => JSON.parse(JSON.stringify(x));

function baseState(location, time) {
  return {
    '角色信息': { '姓名': '测试者', '种族': '绿原之子', '性别': '男', '位置': location, '时间': time || '4676年07月12日 16:00' },
    '生命状态': { '开币': 100000, '健康值': '100.0/100.0', '饱食度': '250.0/250.0', '疲劳度': '0.0/100.0', '身体状态': '正常', '负重状态': '5.0/35.0 kg', '血容量': '100.0/100.0', '营养状态': '正常' },
    '装备状态': { '武器': { '主武器': '铁棍 · 生锈的垃圾', '当前使用': '铁棍 · 生锈的垃圾' }, '护甲': { '头盔': '无', '铠甲': '无', '裤子': '无', '衬衫': '无', '鞋子': '无' } },
    '物品栏': [], '人际关系': [], '当前状态效果': []
  };
}
const names = ctx => ctx.buildings.map(b => b.name);
const ids = ctx => ctx.buildings.map(b => b.id);

// ---- 1. Module versions & building templates ---------------------------------------------------
assert.strictEqual(TP.VERSION, 'town-profiles-0.5');
assert.strictEqual(H.VERSION, 'hub-services-0.5');
assert.strictEqual(T.VERSION, 'town-dynamics-0.9');
assert.strictEqual(TD.VERSION, 'town-data-0.1', 'the wiki archive stays a read-only reference');

const shopTemplates = {
  'general-shop': ['综合商店', 'general', 'general_merchant'],
  'weapon-shop': ['武器商店', 'weapons', 'weapons_merchant'],
  'ranger-shop': ['游侠商店', 'weapons', 'weapons_merchant'],
  'armour-shop': ['防具商店', 'armor', 'armor_merchant'],
  'clothing-shop': ['服装商店', 'clothing', 'clothing_merchant'],
  'headgear-shop': ['头部装备商店', 'clothing', 'clothing_merchant'],
  'boot-shop': ['靴子商店', 'clothing', 'clothing_merchant'],
  'mechanical-shop': ['机械商店', 'tech', 'tech_merchant'],
  'robotics-shop': ['机器人商店', 'tech', 'tech_merchant'],
  'robotics-workshop': ['机器人工作坊', 'tech', 'tech_merchant'],
  'tech-workshop': ['科技工坊', 'tech', 'tech_merchant'],
  'tech-hunter-shop': ['科技猎人商店', 'tech', 'tech_merchant'],
  'travel-shop': ['旅行用品店', 'travel', 'travel_merchant'],
  'farm-shop': ['农场商店', 'food', 'food_merchant'],
  'bakery': ['面包房', 'food', 'food_merchant'],
  'fish-drug-shop': ['鱼与毒品贩子', 'shinobi', 'black_market_merchant']
};
for (const id of Object.keys(shopTemplates)) {
  const [name, shopType, roleId] = shopTemplates[id];
  const b = TP.BUILDINGS[id];
  assert.ok(b, 'shop template exists: ' + id);
  assert.strictEqual(b.kind, 'shop', id + ' kind');
  assert.strictEqual(b.name, name, id + ' name');
  assert.strictEqual(b.shopType, shopType, id + ' shopType');
  assert.strictEqual(b.roleId, roleId, id + ' roleId');
  assert.ok(b.description && b.description.length > 8, id + ' description');
}
assert.strictEqual(TP.BUILDINGS['bar'].roleId, 'bartender');
assert.strictEqual(TP.BUILDINGS['thieves-tower'].roleId, undefined);
assert.strictEqual(TP.BUILDINGS['small-shack'].roleId, undefined);

// Instance ids expand counts; names are numbered only when a category has more than one building.
const bar2 = TP.building('bar#2');
assert.strictEqual(bar2.name, '酒吧2');
assert.strictEqual(bar2.id, 'bar#2');
assert.strictEqual(bar2.baseId, 'bar');
assert.strictEqual(bar2.kind, 'bar');
assert.strictEqual(bar2.instanceIndex, 2);
assert.strictEqual(TP.building('bar').name, '酒吧');
assert.strictEqual(TP.building('nope'), null);
assert.strictEqual(TP.buildingByName('酒吧2').id, 'bar#2');
assert.strictEqual(TP.buildingByName('酒吧').kind, 'bar');
assert.strictEqual(TP.buildingByName('武器商店1').baseId, 'weapon-shop');
assert.strictEqual(TP.buildingByName('不存在'), null);

// Wiki map covers the documented service shop types only.
for (const [key, target] of [['bar', 'bar'], ['empire bar', 'bar'], ['black market bar', 'bar'], ['blackshifter casino bar', 'bar'], ['adventurer bar/waystation', 'bar'], ['thieves guild', 'thieves-tower'], ['shinobi thieves watchtower', 'thieves-tower'], ['small shack (residential)', 'small-shack'], ['empire general shop', 'general-shop'], ['empire weapon shop', 'weapon-shop'], ['shark smithy', 'weapon-shop'], ['catun scrapmasters', 'weapon-shop'], ['adventurer ranger shop', 'ranger-shop'], ['empire armour shop', 'armour-shop'], ['mongrel clothes shop', 'clothing-shop'], ['sho-battai headgear shop', 'headgear-shop'], ['boot shop', 'boot-shop'], ['adventurer mechanical shop', 'mechanical-shop'], ['robotics shop', 'robotics-shop'], ['mongrel tech workshop', 'tech-workshop'], ['tech hunter shop', 'tech-hunter-shop'], ['travel gear', 'travel-shop'], ['travel and repairs shop', 'travel-shop'], ['empire bakery', 'bakery'], ['fish and drugs seller', 'fish-drug-shop']]) {
  assert.strictEqual(TP.WIKI_BUILDING_MAP[key], target, 'wiki map: ' + key);
}
for (const nonService of ['police station', 'power station', 'noble house', 'barracks', 'armory', 'slave shop', 'slave markets', 'temple', 'throne', 'general storage', 'hydroponics', 'hive throne', 'corpse furnace']) {
  assert.strictEqual(TP.WIKI_BUILDING_MAP[nonService], undefined, 'non-service wiki building stays reference-only: ' + nonService);
}

// ---- 2. Derived service buildings for all 27 towns ---------------------------------------------
assert.deepStrictEqual(names(TP.resolve(baseState('斯坦沙漠 - 阿德马克'))), ['防具商店', '酒吧1', '酒吧2', '综合商店', '盗贼塔', '旅行用品店', '武器商店']);
assert.deepStrictEqual(names(TP.resolve(baseState('大沙漠 - 恒城'))), ['酒吧1', '酒吧2', '服装商店', '农场商店', '综合商店', '机械商店', '机器人工作坊', '盗贼塔', '武器商店']);
assert.deepStrictEqual(names(TP.resolve(baseState('大沙漠 - 巴克镇'))), ['防具商店', '酒吧', '农场商店', '综合商店', '机械商店', '游侠商店']);
assert.deepStrictEqual(names(TP.resolve(baseState('大沙漠 - 斯昆镇'))), ['防具商店', '酒吧1', '酒吧2', '综合商店', '旅行用品店', '武器商店']);
assert.deepStrictEqual(names(TP.resolve(baseState('布山 - 蒙格勒'))), ['防具商店', '酒吧1', '酒吧2', '酒吧3', '靴子商店', '服装商店', '综合商店', '游侠商店', '机器人工作坊', '盗贼塔', '科技工坊', '武器商店']);
assert.deepStrictEqual(names(TP.resolve(baseState('沼泽 - 鲨鱼村'))), ['酒吧', '综合商店', '旅行用品店', '武器商店', '机械商店', '鱼与毒品贩子']);
assert.deepStrictEqual(names(TP.resolve(baseState('隐匿森林 - 世界尽头'))), ['防具商店', '酒吧1', '酒吧2', '酒吧3', '酒吧4', '头部装备商店', '机械商店', '游侠商店', '旅行用品店', '武器商店']);
assert.deepStrictEqual(names(TP.resolve(baseState('鱼形人之岛 - 鱼岛'))), []);
assert.deepStrictEqual(names(TP.resolve(baseState('沼泽 - 漂泊终地'))), ['防具商店', '酒吧', '综合商店1', '综合商店2', '机械商店', '游侠商店', '小棚屋1', '小棚屋2', '小棚屋3', '小棚屋4']);
assert.deepStrictEqual(names(TP.resolve(baseState('枢纽城'))), ['酒吧', '盗贼塔', '小棚屋']);
assert.deepStrictEqual(names(TP.resolve(baseState('食人族平原 - 食人族之都'))), []);
assert.deepStrictEqual(names(TP.resolve(baseState('灰烬之地 - 卡特龙流亡者'))), []);
assert.deepStrictEqual(names(TP.resolve(baseState('皇家山谷 - 南部蜂巢族'))), [], '南部蜂巢族 wiki buildings are all non-service and stay reference-only');

// Every town's derived building ids are unique and resolvable; mapped count matches the wiki list.
for (const townName of TD.names()) {
  const ref = TD.byName(townName);
  const derived = TP.deriveTownBuildings(ref);
  assert.strictEqual(new Set(derived.ids).size, derived.ids.length, townName + ' building ids unique');
  for (const id of derived.ids) assert.ok(TP.building(id), townName + ' building id resolvable: ' + id);
  const expectedMapped = ref.buildings.reduce((sum, b) => {
    const target = TP.WIKI_BUILDING_MAP[String(b.nameEn).toLowerCase()];
    return sum + (target ? b.count : 0);
  }, 0);
  assert.strictEqual(derived.ids.length, expectedMapped, townName + ' mapped building count');
  assert.strictEqual(derived.roles.length, new Set(derived.roles.map(r => r.roleId)).size, townName + ' one role per shopkeeper category');
  const ctx = TP.resolve(baseState(townName));
  assert.deepStrictEqual(ids(ctx), derived.ids, townName + ' resolve uses derived ids');
  for (const role of ctx.shopRoles) {
    assert.ok(role.buildingId && role.buildingName, townName + ' role binding set: ' + role.roleId);
    const def = ctx.buildings.find(b => b.id === role.buildingId);
    assert.ok(def && def.roleId === role.roleId, townName + ' role bound to a matching building: ' + role.roleId);
  }
}

// ---- 3. TownProfiles shop roles & HubServices --------------------------------------------------
const heng = TP.resolve(baseState('大沙漠 - 恒城'));
assert.strictEqual(heng.townConfigured, true);
assert.deepStrictEqual(heng.shopRoles.map(r => [r.roleId, r.buildingId, r.buildingName]), [
  ['bartender', 'bar#1', '酒吧1'],
  ['clothing_merchant', 'clothing-shop', '服装商店'],
  ['food_merchant', 'farm-shop', '农场商店'],
  ['general_merchant', 'general-shop', '综合商店'],
  ['tech_merchant', 'mechanical-shop', '机械商店'],
  ['weapons_merchant', 'weapon-shop', '武器商店']
]);
const mongrel = TP.resolve(baseState('布山 - 蒙格勒'));
assert.deepStrictEqual(mongrel.shopRoles.map(r => [r.roleId, r.buildingId, r.buildingName]), [
  ['armor_merchant', 'armour-shop', '防具商店'],
  ['bartender', 'bar#1', '酒吧1'],
  ['clothing_merchant', 'boot-shop', '靴子商店'],
  ['general_merchant', 'general-shop', '综合商店'],
  ['weapons_merchant', 'ranger-shop', '游侠商店'],
  ['tech_merchant', 'robotics-workshop', '机器人工作坊']
]);
const shark = TP.resolve(baseState('沼泽 - 鲨鱼村'));
assert.deepStrictEqual(shark.shopRoles.map(r => [r.roleId, r.shopType, r.buildingName]), [
  ['bartender', 'bar', '酒吧'],
  ['general_merchant', 'general', '综合商店'],
  ['travel_merchant', 'travel', '旅行用品店'],
  ['weapons_merchant', 'weapons', '武器商店'],
  ['tech_merchant', 'tech', '机械商店'],
  ['black_market_merchant', 'shinobi', '鱼与毒品贩子']
]);
assert.strictEqual(TP.shopRolesForTown('中继站'), null, 'places without a town profile fall back to the legacy shopkeeper pair');

// HubServices enter/leave drives numbered building names.
const barkState = baseState('大沙漠 - 巴克镇');
assert.deepStrictEqual(H.availableBuildings(barkState), ['防具商店', '酒吧', '农场商店', '综合商店', '机械商店', '游侠商店']);
const enteredRanger = H.enter(barkState, '游侠商店');
assert.ok(enteredRanger.ok, enteredRanger.message);
assert.strictEqual(enteredRanger.state['场景状态']['当前建筑'], '游侠商店');
assert.ok(H.enter(barkState, '武器商店').ok === false, 'Bark has no generic 武器商店 (only 游侠商店)');
assert.strictEqual(H.enter(barkState, '武器商店').reason, 'location');
assert.strictEqual(H.enter(barkState, '小型住宅').reason, 'location');
assert.strictEqual(H.enter(barkState, '不存在的建筑').reason, 'building');
const hengState = baseState('大沙漠 - 恒城');
assert.strictEqual(H.enter(hengState, '酒吧').reason, 'location', 'numbered bars are 酒吧1/酒吧2, not 酒吧');
assert.ok(H.enter(hengState, '酒吧1').ok && H.enter(hengState, '酒吧2').ok, 'both numbered bars are enterable');
assert.ok(H.enter(hengState, '机器人工作坊').ok && H.enter(hengState, '综合商店').ok && H.enter(hengState, '盗贼塔').ok);

// ---- 4. TownDynamics: shopkeepers derived from wiki buildings per town --------------------------
const hengSync = T.syncCurrentTown(baseState('大沙漠 - 恒城'));
const hs = hengSync.state, hView = T.summary(hs);
assert.strictEqual(hView.generated, true);
assert.deepStrictEqual(Array.from(hView.merchants.map(m => m.roleId)).sort(), ['bartender', 'clothing_merchant', 'food_merchant', 'general_merchant', 'tech_merchant', 'weapons_merchant']);
const hRels = hs['人际关系'];
const hpid = hView.placeId;
const merchantRel = roleId => hRels.find(r => r['本地生成'] && r['本地生成']['角色'] === roleId);
for (const [roleId, target, targetName] of [
  ['bartender', 'bar#1', '酒吧1'],
  ['clothing_merchant', 'clothing-shop', '服装商店'],
  ['food_merchant', 'farm-shop', '农场商店'],
  ['general_merchant', 'general-shop', '综合商店'],
  ['tech_merchant', 'mechanical-shop', '机械商店'],
  ['weapons_merchant', 'weapon-shop', '武器商店']
]) {
  const r = merchantRel(roleId);
  assert.ok(r, 'Heng merchant generated: ' + roleId);
  assert.strictEqual(r['类型'], roleId);
  assert.strictEqual(r['本地生成']['种类'], 'merchant');
  assert.strictEqual(r['本地生成']['绑定类型'], 'building');
  assert.strictEqual(r['本地生成']['绑定对象'], target, roleId + ' relation binding target');
  assert.strictEqual(r['本地生成']['绑定对象名称'], targetName, roleId + ' relation binding label');
  assert.ok(M.identifyMerchant(r), roleId + ' is a tradeable merchant');
  const squad = hs['城镇动态']['小队']['merchant:' + hpid + ':' + (roleId === 'bartender' ? 'bartender' : roleId === 'general_merchant' ? 'general' : roleId.replace('_merchant', ''))];
  if (squad) {
    assert.strictEqual(squad['绑定对象'], target);
    assert.strictEqual(squad['绑定对象名称'], targetName);
    assert.strictEqual(squad['绑定建筑'], target);
  } else {
    assert.ok(hView.residentSquads.some(q => q.members.some(m => m.name === r['姓名']) && q.binding.target === target && q.binding.targetName === targetName), roleId + ' squad bound to ' + target);
  }
}
assert.strictEqual(hView.guards.length >= 2 && hView.guards.length <= 4, true);
assert.strictEqual(hView.residents.length >= 1 && hView.residents.length <= 3, true);
assert.ok(hView.residentSquads.every(q => q.binding && q.binding.type === 'building'));
assert.strictEqual(T.syncCurrentTown(hs).changed, false, 'second sync after wiki-derived shopkeepers is a no-op');

// One shopkeeper per category: 蒙格勒 has 2 tech buildings and 2+ clothing buildings but one merchant each.
const monSync = T.syncCurrentTown(baseState('布山 - 蒙格勒'));
const monRels = monSync.state['人际关系'];
const monTech = monRels.filter(r => r['本地生成'] && r['本地生成']['角色'] === 'tech_merchant');
assert.strictEqual(monTech.length, 1, 'one tech merchant for 机器人工作坊 + 科技工坊');
assert.strictEqual(monTech[0]['本地生成']['绑定对象'], 'robotics-workshop');
assert.strictEqual(monTech[0]['本地生成']['绑定对象名称'], '机器人工作坊');
const monCloth = monRels.filter(r => r['本地生成'] && r['本地生成']['角色'] === 'clothing_merchant');
assert.strictEqual(monCloth.length, 1, 'one clothing merchant for 靴子商店 + 服装商店');
assert.strictEqual(monCloth[0]['本地生成']['绑定对象'], 'boot-shop');
assert.strictEqual(monCloth[0]['本地生成']['绑定对象名称'], '靴子商店');
const monWeapons = monRels.find(r => r['本地生成'] && r['本地生成']['角色'] === 'weapons_merchant');
assert.strictEqual(monWeapons['本地生成']['绑定对象'], 'ranger-shop', 'first weapons-category building in wiki order is 游侠商店');
assert.strictEqual(monWeapons['本地生成']['绑定对象名称'], '游侠商店');

// 鲨鱼村: black-market fish/drug stall uses the shinobi merchant type; 酒保 is a single bartender.
const sharkSync = T.syncCurrentTown(baseState('沼泽 - 鲨鱼村'));
const sharkRels = sharkSync.state['人际关系'];
const sharkBlack = sharkRels.find(r => r['本地生成'] && r['本地生成']['角色'] === 'black_market_merchant');
assert.ok(sharkBlack, 'Shark generates a black-market merchant for 鱼与毒品贩子');
assert.strictEqual(sharkBlack['本地生成']['绑定对象'], 'fish-drug-shop');
assert.strictEqual(sharkBlack['本地生成']['绑定对象名称'], '鱼与毒品贩子');
assert.strictEqual(M.identifyMerchant(sharkBlack).type, 'shinobi');
assert.strictEqual(sharkRels.filter(r => r['本地生成'] && r['本地生成']['角色'] === 'bartender').length, 1);

// 阿德马克: two bars, one bartender bound to 酒吧1.
const admak = T.syncCurrentTown(baseState('斯坦沙漠 - 阿德马克')).state;
const admakBartenders = admak['人际关系'].filter(r => r['本地生成'] && r['本地生成']['角色'] === 'bartender');
assert.strictEqual(admakBartenders.length, 1);
assert.strictEqual(admakBartenders[0]['本地生成']['绑定对象'], 'bar#1');
assert.strictEqual(admakBartenders[0]['本地生成']['绑定对象名称'], '酒吧1');
assert.ok(H.enter(admak, '酒吧2').ok, 'the second bar is still enterable');

// Hostile ruin: wiki lists no service buildings, so no merchants; guards/residents keep the generic rule.
const fish = T.syncCurrentTown(baseState('鱼形人之岛 - 鱼岛')).state;
const fishView = T.summary(fish);
assert.strictEqual(fishView.generated, true);
assert.deepStrictEqual(Array.from(fishView.merchants), []);
assert.ok(fish['人际关系'].filter(r => r['本地生成']['种类'] === 'merchant').length === 0, 'fish isle has no shopkeepers (no service buildings in the wiki list)');
assert.ok(fish['人际关系'].every(r => ['guard', 'resident', 'bar'].indexOf(r['本地生成']['种类']) !== -1), 'fish isle keeps only guards, residents and the town-bound bar squad');

// Legacy fallback: 中继站 has no town profile -> old bartender + general merchant pair and old bindings.
const relay = T.syncCurrentTown(baseState('边境之地 - 中继站')).state;
const relayView = T.summary(relay);
assert.deepStrictEqual(Array.from(relayView.merchants.map(m => m.roleId)).sort(), ['bartender', 'general_merchant']);
const relayGeneral = relay['人际关系'].find(r => r['本地生成'] && r['本地生成']['角色'] === 'general_merchant');
assert.strictEqual(relayGeneral['本地生成']['绑定对象'], 'general-store');
assert.strictEqual(relayGeneral['本地生成']['绑定对象名称'], '杂货店');
const relaySquad = relay['城镇动态']['小队']['merchant:' + relayView.placeId + ':general'];
assert.strictEqual(relaySquad['绑定建筑'], null, 'legacy general-store logical building stays non-enterable');

// ---- 5. New merchants really trade (stock, cash, purchase) -------------------------------------
const fresh = T.syncCurrentTown(baseState('大沙漠 - 恒城')).state;
const weaponsIndex = fresh['人际关系'].findIndex(r => r['本地生成'] && r['本地生成']['角色'] === 'weapons_merchant');
const weaponsView = M.tradeView(fresh, weaponsIndex);
assert.strictEqual(weaponsView.ok, true, weaponsView.message || 'weapons merchant trade view');
assert.strictEqual(weaponsView.type, 'weapons');
assert.strictEqual(weaponsView.typeLabel, '武器店');
assert.ok(weaponsView.stock.length > 0, 'weapons merchant has stock');
const firstRow = weaponsView.stock[0];
const catsBefore = fresh['生命状态']['开币'];
const bought = M.buy(fresh, weaponsIndex, firstRow.name, 1);
assert.ok(bought.ok, bought.message);
assert.strictEqual(bought.state['生命状态']['开币'], catsBefore - firstRow.price);
assert.ok(bought.state['人际关系'][weaponsIndex]['交易档案']['库存'][firstRow.name] === firstRow.qty - 1);

const armorIndex = fresh['人际关系'].findIndex(r => r['本地生成'] && r['本地生成']['角色'] === 'armor_merchant');
assert.ok(armorIndex === -1, 'Heng has no armour shop/merchant');
const sharkFresh = T.syncCurrentTown(baseState('沼泽 - 鲨鱼村')).state;
const blackIndex = sharkFresh['人际关系'].findIndex(r => r['本地生成'] && r['本地生成']['角色'] === 'black_market_merchant');
const blackView = M.tradeView(sharkFresh, blackIndex);
assert.strictEqual(blackView.ok, true);
assert.strictEqual(blackView.type, 'shinobi');
assert.ok(blackView.stock.some(row => row.name === '大麻制剂' || row.name === '大麻'), 'black market stall stocks drugs');

// ---- 6. Every major town generation sanity (idempotent, valid NPC profiles) --------------------
for (const townName of TD.names()) {
  if (['食人族之都', '卡特龙流亡者', '鱼岛', '南部蜂巢族'].includes(townName)) continue;
  const found = W.PLACES.find(p => p.type === 2 && p.name.zh === townName);
  const region = W.getRegion(found.regionId);
  const loc = (region && region.name && region.name.zh ? region.name.zh : townName) + ' - ' + townName;
  const first = T.syncCurrentTown(baseState(loc));
  assert.ok(first.ok && first.changed, townName + ' sync changes state');
  const view = T.summary(first.state);
  const ctx = TP.resolve(first.state);
  assert.deepStrictEqual(Array.from(view.merchants.map(m => m.roleId)).sort(), ctx.shopRoles.map(r => r.roleId).sort(), townName + ' generated merchants equal shop roles');
  assert.strictEqual(T.syncCurrentTown(first.state).changed, false, townName + ' second sync is a no-op');
  for (const id of ctx.shopRoles.map(r => r.roleId)) {
    const r = first.state['人际关系'].find(x => x['本地生成'] && x['本地生成']['角色'] === id);
    assert.ok(r && M.identifyMerchant(r), townName + ' has tradeable merchant: ' + id);
  }
}

console.log('TOWN SERVICES TESTS PASSED! - wiki-derived service buildings for all 27 major towns (numbered counts, reference-only non-service buildings), shopkeeper roles and bindings, one merchant per category, legacy fallback for non-profile places, hostile ruin no-merchant rule, and real trading through new merchants');
