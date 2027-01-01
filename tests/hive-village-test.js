// v0.122: Western Hive village (蜂巢族之村) — user-provided wiki data, generation,
// Hive Factory / Robotics Shop inventory, skeleton repair bed and Spider Factory read-only data.
const assert = require('assert');
const path = require('path');
const root = path.join(__dirname, '..');
const Hive = require(path.join(root, 'js', 'kenshi-hive-data.js'));
const WD = require(path.join(root, 'js', 'kenshi-world-data.js'));
const TP = require(path.join(root, 'js', 'kenshi-town-profiles.js'));
const TD = require(path.join(root, 'js', 'kenshi-town-dynamics.js'));
const HB = require(path.join(root, 'js', 'kenshi-hub-services.js'));
const M = require(path.join(root, 'js', 'kenshi-merchants.js'));
const R = require(path.join(root, 'js', 'kenshi-npc-roles.js'));
const ItemMeta = require(path.join(root, 'js', 'kenshi-item-meta.js'));
const clone = x => JSON.parse(JSON.stringify(x));

// ---- 1. Module versions & data archive ---------------------------------------------------------
assert.strictEqual(Hive.VERSION, 'hive-data-0.1');
assert.strictEqual(TP.VERSION, 'town-profiles-0.5');
assert.strictEqual(TD.VERSION, 'town-dynamics-0.9');
assert.strictEqual(HB.VERSION, 'hub-services-0.5');
assert.strictEqual(M.VERSION, 'merchants-prototype-0.3');
assert.strictEqual(R.VERSION, 'npc-roles-0.6');

// Villages: 8 total, 5 Vain + 3 Dreg, matching the world snapshot.
assert.strictEqual(Hive.VILLAGES.count, 8);
assert.deepStrictEqual(Hive.VILLAGES.regions.map(r => [r.name, r.englishName, r.count]), [['虚荣谷', 'Vain', 5], ['渣滓', 'Dreg', 3]]);
assert.deepStrictEqual(Hive.VILLAGES.animals, ['喙嘴兽', '喙嘴猩猩']);
assert.ok(Hive.VILLAGES.refugeNote.includes('被这些动物追赶的玩家可以进入村庄寻求保护'));
const worldVillages = WD.PLACES.filter(p => p.name.zh === '蜂巢族之村');
assert.strictEqual(worldVillages.length, 8, 'world snapshot has exactly 8 蜂巢族之村');
for (const region of Hive.VILLAGES.regions) {
  const regionObj = WD.REGIONS.find(r => r.name.zh === region.name);
  assert.ok(regionObj, 'region exists: ' + region.name);
  assert.strictEqual(worldVillages.filter(p => p.regionId === regionObj.id).length, region.count, region.name + ' village count');
  const ids = worldVillages.filter(p => p.regionId === regionObj.id).map(p => p.id).sort();
  assert.deepStrictEqual(region.placeIds.slice().sort(), ids, region.name + ' place ids');
}
for (const p of worldVillages) assert.strictEqual(p.faction.zh, '西部蜂巢族');
assert.strictEqual(Hive.isHiveVillagePlace(worldVillages[0]), true);
assert.strictEqual(Hive.isHiveVillagePlace(WD.PLACES.find(p => p.name.zh === '远部蜂巢族之村')), false, '远部蜂巢族之村 is a separate place and not auto-included');
assert.strictEqual(Hive.isHiveVillagePlace(WD.PLACES.find(p => p.name.zh === '蜘蛛工厂')), false);

// Hive Factory data.
const hf = Hive.HIVE_FACTORY;
assert.strictEqual(hf.englishName, 'Factory');
assert.strictEqual(hf.fcsSquad, 'hive factory');
assert.strictEqual(hf.faction, '西部蜂巢族');
assert.strictEqual(hf.buildingClass, 'BD_TREASURE');
assert.strictEqual(hf.open, '公共');
assert.deepStrictEqual([hf.residents.workers.min, hf.residents.workers.max], [7, 11]);
assert.strictEqual(hf.residents.workers.roleId, 'hive_worker');
assert.strictEqual(hf.residents.roommates.count, 9);
assert.strictEqual(hf.residents.roommates.roleId, 'hive_soldier');
assert.strictEqual(hf.stockCount.base, 55);
assert.strictEqual(hf.stockCount.spread, 0.2);
assert.strictEqual(hf.refreshHours, 24);
assert.deepStrictEqual(hf.stockLists.map(x => [x.id, x.weight]), [['hive', 20], ['house junk trash', 140], ['basic mats', 140], ['Hi tech junk', 10]]);
assert.ok(hf.cashRule.min === 3000 && hf.cashRule.max === 25000);
for (const name of ['中央处理器单体', '动力核心', '动物皮毛', '嚼棒', '大鱼', '大麻', '大麻制剂', '弩箭【常规】', '春之钢', '正宗的骨架修理工具包', '骨人修理包', '麦秸面粉', '齿轮', '按']) {
  assert.ok(hf.items.includes(name), 'hive factory item listed: ' + name);
  assert.notStrictEqual(ItemMeta.resolve(null, name).value, null, 'hive factory item has a base value: ' + name);
}
assert.ok(hf.itemNotes['按'].includes('原文照录'));
assert.deepStrictEqual(hf.armors, ['生锈的蜂巢衬衫', '皮革蜂巢背心', '蜂巢锁链衬衫', '装有金属片的流浪汉的皮裤', '黑色锁链蜂巢衬衫']);
assert.ok(hf.armorQualityNote.includes('取决于派系'));

// Robotics Shop data.
const rs = Hive.ROBOTICS_SHOP;
assert.strictEqual(rs.englishName, 'Robotics Shop');
assert.strictEqual(rs.fcsSquad, 'hive trader robotics');
assert.strictEqual(rs.faction, '西部蜂巢族');
assert.strictEqual(rs.buildingClass, 'BD_NONE');
assert.deepStrictEqual(rs.appearsIn, ['蜂巢族之村', '远部蜂巢族之村']);
assert.strictEqual(rs.cash, 25000);
assert.strictEqual(rs.stockCount.base, 60);
assert.strictEqual(rs.refreshHours, 24);
assert.deepStrictEqual([rs.quality.min, rs.quality.max, rs.quality.typical], ['模本', '专家', '标准']);
assert.deepStrictEqual(rs.stockLists.map(x => [x.id, x.weight]), [['robot limbs cheapest', 100], ['economy repair kit', 10]]);
assert.deepStrictEqual(rs.items.map(x => x.name), ['正宗的骨架修理工具包', '经济型之腿（右）', '经济型之腿（左）', '经济型之臂（右）', '经济型之臂（左）']);
assert.strictEqual(rs.bed.type, '骨人修理床');
assert.strictEqual(rs.bed.price, 200);
assert.strictEqual(rs.bed.multiplier, 4);
assert.strictEqual(rs.bed.race, 'skeleton');

// Spider Factory data (read-only).
const sf = Hive.SPIDER_FACTORY;
assert.strictEqual(sf.englishName, 'Spider Factory');
assert.strictEqual(sf.fcsSquad, 'spider factory');
assert.strictEqual(sf.faction, '旧机器');
assert.strictEqual(sf.buildingClass, 'BD_TREASURE');
assert.deepStrictEqual(sf.residents, [{ role: '蜘蛛工头', leader: true }]);
assert.deepStrictEqual(sf.animals.map(a => [a.name, a.count]), [['安全蜘蛛', 10], ['铁之蜘蛛', 5]]);
assert.deepStrictEqual(sf.specialItems.map(x => [x.name, x.count, x.once]), [['古代科学书', 4, true], ['工程研究', 2, true]]);
assert.deepStrictEqual(sf.treasure.map(x => [x.name, x.count]), [['人工智能核心', 3]]);
assert.strictEqual(sf.stockCount.base, 35);
assert.deepStrictEqual(sf.stockLists.map(x => [x.id, x.weight]), [['ancient lab', 100], ['Hi tech junk', 100]]);
assert.strictEqual(sf.refreshHours, 24);
assert.ok(sf.note.includes('仅资料记录'));

// ---- 2. TownProfiles: buildings, shop roles, faction profiles, reference ------------------------
const names = ctx => ctx.buildings.map(b => b.id);
function baseState(location, time) {
  return {
    '角色信息': { '姓名': '蜂巢测试', '种族': '绿原之子', '性别': '男', '位置': location, '时间': time || '4676年07月12日 16:00' },
    '生命状态': { '开币': 50000 },
    '物品栏': [], '人际关系': [], '场景状态': {}, '任务与声望': {}
  };
}
const hiveCtx = TP.resolve(baseState('虚荣谷 - 蜂巢族之村'));
assert.deepStrictEqual(names(hiveCtx), ['hive-shop', 'hive-robotics-shop', 'hive-factory'], 'hive village opens the three user-confirmed buildings');
assert.ok(!names(hiveCtx).includes('bar') && !names(hiveCtx).includes('small-residence') && !names(hiveCtx).includes('thieves-tower'));
assert.deepStrictEqual(hiveCtx.shopRoles.map(r => [r.roleId, r.buildingId, r.buildingName]), [
  ['hive_trader', 'hive-shop', '蜂巢族商店'],
  ['hive_robotics_merchant', 'hive-robotics-shop', '机器人商店']
]);
assert.strictEqual(hiveCtx.buildings[0].name, '蜂巢族商店');
assert.strictEqual(hiveCtx.buildings[1].name, '机器人商店');
assert.strictEqual(hiveCtx.buildings[2].name, '蜂巢族工厂');
assert.strictEqual(hiveCtx.buildings[2].kind, 'factory');
assert.strictEqual(hiveCtx.buildings[2].roleId, '');
assert.strictEqual(hiveCtx.factionConfigured, true);
assert.strictEqual(hiveCtx.townConfigured, true);
assert.ok(hiveCtx.townReference && hiveCtx.townReference.englishName === 'Hive Village');
assert.ok(hiveCtx.townReference.description.includes('虚荣谷 5 座、渣滓 3 座'));
assert.deepStrictEqual(hiveCtx.townReference.buildings.map(b => [b.name, b.count]), [['蜂巢族商店', 1], ['机器人商店', 1], ['蜂巢族工厂', 1], ['蜂巢族住房', 2]]);
assert.deepStrictEqual(hiveCtx.profile.services.bedRooms['hive-robotics-shop'].beds, [{ type: '骨人修理床', price: 200, multiplier: 4, race: 'skeleton' }]);
assert.deepStrictEqual(hiveCtx.profile.services.bedRooms['hive-robotics-shop'].freeBedAlliance, { faction: '西部蜂巢族', reputation: 75 });
assert.strictEqual(TP.building('hive-shop').kind, 'shop');
assert.strictEqual(TP.building('hive-robotics-shop').kind, 'shop');
assert.strictEqual(TP.building('hive-factory').kind, 'factory');
assert.strictEqual(TP.buildingByName('蜂巢族商店').id, 'hive-shop');
assert.strictEqual(TP.hiveReference('蜂巢族之村').englishName, 'Hive Village');
assert.strictEqual(TP.hiveReference('枢纽城'), null);
assert.strictEqual(TP.TOWNS['蜘蛛工厂'].buildings.length, 0);
assert.ok(TP.FACTIONS['旧机器'].notes.includes('不生成据点'));

// Major towns stay unchanged (spot check).
const heng = TP.resolve(baseState('大沙漠 - 恒城'));
assert.ok(heng.shopRoles.some(r => r.roleId === 'tech_merchant' && r.buildingId === 'mechanical-shop'));
assert.ok(!names(heng).includes('hive-shop'));
assert.strictEqual(TP.resolve(baseState('大沙漠 - 巴克镇')).townReference.englishName, 'Bark');

// ---- 3. NPC roles & merchant profiles -----------------------------------------------------------
for (const [alias, id] of [['蜂巢族交易员', 'hive_trader'], ['蜂巢机器商人', 'hive_robotics_merchant'], ['工蜂', 'hive_worker'], ['兵蜂', 'hive_soldier']]) {
  const t = R.getType(alias);
  assert.ok(t && t.id === id, 'role label resolves: ' + alias);
}
assert.strictEqual(R.TYPES.hive_trader.merchantType, 'general');
assert.strictEqual(R.TYPES.hive_robotics_merchant.merchantType, 'hive_robotics');
assert.strictEqual(R.TYPES.hive_worker.merchantType, undefined);
assert.strictEqual(R.TYPES.hive_soldier.merchantType, undefined);
assert.ok(M.PROFILES.hive_robotics);
assert.strictEqual(M.identifyMerchant({ '姓名': '蜂巢商', '类型': 'hive_trader', '派系': '西部蜂巢族' }).type, 'general');
assert.strictEqual(M.identifyMerchant({ '姓名': '机商', '类型': 'hive_robotics_merchant', '派系': '西部蜂巢族' }).type, 'hive_robotics');
assert.strictEqual(M.identifyMerchant({ '姓名': '工蜂', '类型': 'hive_worker', '派系': '西部蜂巢族' }), null);
assert.strictEqual(M.identifyMerchant({ '姓名': '兵蜂', '类型': 'hive_soldier', '派系': '西部蜂巢族' }), null);

// Robotics shop merchant: 60±20%, fixed 25000, 24h refresh, limb qualities [模本]~[专家] mostly 标准.
const robotState = { '角色信息': { '时间': '4676年07月12日 16:00' }, '生命状态': { '开币': 50000 }, '物品栏': [], '人际关系': [{ '姓名': '机商', '类型': 'hive_robotics_merchant', '派系': '西部蜂巢族', '位置': '虚荣谷 - 蜂巢族之村' }] };
const robotEns = M.ensureMerchantProfile(robotState, 0);
assert.strictEqual(robotEns.ok, true);
assert.strictEqual(robotEns.created, true);
assert.strictEqual(robotEns.type, 'hive_robotics');
let robotProfile = robotEns.state['人际关系'][0]['交易档案'];
assert.strictEqual(robotProfile['版本'], 2);
assert.strictEqual(robotProfile['生成规则'], 'hive-robotics-wiki-v2');
assert.strictEqual(robotProfile['开币'], 25000);
assert.strictEqual(robotProfile['刷新间隔小时'], 24);
const robotTotal = Object.values(robotProfile['库存']).reduce((s, n) => s + n, 0);
assert.ok(robotTotal >= 48 && robotTotal <= 72, 'robotics stock total 60±20%, got ' + robotTotal);
assert.ok(robotProfile['库存']['正宗的骨架修理工具包'] >= 1, 'economy repair kit present');
for (const name of Object.keys(robotProfile['库存'])) {
  if (name === '正宗的骨架修理工具包') continue;
  const m = /^经济型之(腿|臂)（(右|左)）·(模本|赝品|标准|高|专家)$/.exec(name);
  assert.ok(m, 'limb row carries a quality grade: ' + name);
  assert.ok(ItemMeta.resolve(null, name).value > 0, 'limb quality has a value: ' + name);
}
const robotAgain = M.ensureMerchantProfile(robotEns.state, 0);
assert.strictEqual(robotAgain.created, false);
assert.deepStrictEqual(robotAgain.state['人际关系'][0]['交易档案'], robotProfile, 'deterministic persisted profile');
const robotView = M.tradeView(robotEns.state, 0);
assert.strictEqual(robotView.ok, true);
assert.strictEqual(robotView.type, 'hive_robotics');
assert.strictEqual(robotView.typeLabel, '蜂巢机器人商店');
assert.strictEqual(robotView.cash, 25000);
assert.ok(robotView.stock.every(r => r.canBuy && r.price > 0), 'every robotics stock row is priced and affordable');
const kitRow = robotView.stock.find(r => r.name === '正宗的骨架修理工具包');
const kitQtyBefore = kitRow.qty;
const buy = M.buy(robotEns.state, 0, '正宗的骨架修理工具包', 1);
assert.strictEqual(buy.ok, true);
assert.strictEqual(buy.state['人际关系'][0]['交易档案']['库存']['正宗的骨架修理工具包'], kitQtyBefore - 1);
assert.strictEqual(buy.state['人际关系'][0]['交易档案']['开币'], 25000 + buy.total);
assert.ok(buy.state['物品栏'].some(x => String(x).startsWith('正宗的骨架修理工具包:')));
// 24h refresh for robotics shop (via refreshMerchant and TownDynamics).
const robotNextDay = clone(robotEns.state);
robotNextDay['角色信息']['时间'] = '4676年07月13日 17:00';
const robotRef = M.refreshMerchant(robotNextDay, 0);
assert.strictEqual(robotRef.ok, true);
assert.strictEqual(robotRef.refreshed, true);
assert.strictEqual(robotRef.state['人际关系'][0]['交易档案']['刷新次数'], 1);
assert.strictEqual(robotRef.state['人际关系'][0]['交易档案']['开币'], 25000);
assert.strictEqual(M.refreshMerchant(robotRef.state, 0).refreshed, false, 'does not refresh before the next 24h');
assert.strictEqual(M.refreshHubBar(robotEns.state, 0).reason, 'not-hub-bar', 'existing hub-bar API unchanged');

// Hive trader uses the existing general local-prototype stock.
const traderState = { '角色信息': { '时间': '4676年07月12日 16:00' }, '生命状态': { '开币': 50000 }, '物品栏': [], '人际关系': [{ '姓名': '蜂商', '类型': 'hive_trader', '派系': '西部蜂巢族', '位置': '虚荣谷 - 蜂巢族之村' }] };
const traderEns = M.ensureMerchantProfile(traderState, 0);
assert.strictEqual(traderEns.ok, true);
assert.strictEqual(traderEns.type, 'general');
assert.strictEqual(traderEns.state['人际关系'][0]['交易档案']['类型'], 'general');

// ---- 4. TownDynamics: hive village generation & factory stock -----------------------------------
const HUB_LOC = '虚荣谷 - 蜂巢族之村';
const stateAt = time => ({
  '角色信息': { '位置': HUB_LOC, '时间': time || '4676年07月12日 10:00', '种族': '绿原之子', '姓名': '测试者' },
  '生命状态': { '开币': 5000 }, '人际关系': [], '物品栏': [], '任务与声望': {}
});
const first = TD.syncCurrentTown(stateAt());
assert.strictEqual(first.ok, true);
assert.strictEqual(first.changed, true);
assert.strictEqual(first.placeName, '蜂巢族之村');
const s1 = first.state, rels1 = s1['人际关系'];
const byRole = id => rels1.filter(r => r['类型'] === id);
assert.strictEqual(byRole('hive_trader').length, 1);
assert.strictEqual(byRole('hive_robotics_merchant').length, 1);
assert.ok(byRole('hive_worker').length >= 7 && byRole('hive_worker').length <= 11, 'workers 7~11');
assert.strictEqual(byRole('hive_soldier').length, 9, '9 soldier-drone roommates');
assert.strictEqual(rels1.length, 2 + byRole('hive_worker').length + 9);
for (const generic of ['bartender', 'general_merchant', 'guard', 'resident', 'tavern_patron', 'drifter']) assert.strictEqual(byRole(generic).length, 0, 'no generic role: ' + generic);
assert.strictEqual(byRole('hive_trader')[0]['种族'], '蜂巢族王子');
assert.strictEqual(byRole('hive_robotics_merchant')[0]['种族'], '蜂巢族王子');
assert.ok(byRole('hive_worker').every(r => r['种族'] === '蜂巢族工蜂' && r['派系'] === '西部蜂巢族'));
assert.ok(byRole('hive_soldier').every(r => r['种族'] === '蜂巢族兵蜂' && r['派系'] === '西部蜂巢族'));
for (const r of rels1) {
  assert.strictEqual(r['位置'], '蜂巢族之村');
  assert.ok(r['本地生成'] && r['本地生成']['城镇'] === TD.currentPlace(s1).id);
  assert.strictEqual(r['本地生成']['角色'], r['类型']);
  assert.ok(r['本地生成']['绑定对象名称']);
}
assert.strictEqual(byRole('hive_trader')[0]['本地生成']['绑定对象'], 'hive-shop');
assert.strictEqual(byRole('hive_trader')[0]['本地生成']['绑定对象名称'], '蜂巢族商店');
assert.strictEqual(byRole('hive_robotics_merchant')[0]['本地生成']['绑定对象'], 'hive-robotics-shop');
assert.strictEqual(byRole('hive_robotics_merchant')[0]['本地生成']['绑定对象名称'], '机器人商店');
assert.ok(byRole('hive_worker').every(r => r['本地生成']['绑定对象'] === 'hive-factory' && r['本地生成']['绑定对象名称'] === '蜂巢族工厂'));
assert.ok(byRole('hive_soldier').every(r => r['本地生成']['绑定对象'] === 'hive-factory'));
const dyn1 = s1['城镇动态'];
const place1 = TD.currentPlace(s1);
const townRec1 = dyn1['城镇'][place1.id];
assert.strictEqual(townRec1['名称'], '蜂巢族之村');
assert.strictEqual(townRec1['酒吧小队'], null, 'no bar squad in hive villages');
assert.strictEqual(townRec1['帮派酒吧小队'], undefined);
assert.strictEqual(townRec1['蜂巢之村']['本地原型'], true);
assert.strictEqual(townRec1['蜂巢之村']['兵蜂']['count'], 9);
assert.strictEqual(townRec1['常驻小队'].length, 4);
const summary1 = TD.summary(s1);
assert.strictEqual(summary1.ok, true);
assert.strictEqual(summary1.isHiveVillage, true);
assert.strictEqual(summary1.bar, null);
assert.strictEqual(summary1.thievesBar, null);
assert.strictEqual(summary1.merchants.length, 2);
assert.strictEqual(summary1.guards.length, 0);
assert.strictEqual(summary1.residents.length, 0);
assert.strictEqual(summary1.residentSquads.length, 4);
// Hive factory stock: 44..66 items, all from the listed item names, 24h schedule.
const stock1 = townRec1['建筑库存']['hive-factory'];
assert.strictEqual(stock1['生成规则'], 'hive-factory-wiki-v1');
assert.strictEqual(stock1['库存基数'], 55);
assert.strictEqual(stock1['刷新间隔小时'], 24);
assert.strictEqual(stock1['刷新次数'], 0);
assert.strictEqual(stock1['下次刷新'] - stock1['已刷新'], 1440);
assert.deepStrictEqual(stock1['护甲清单'], hf.armors);
let stockTotal1 = 0;
for (const [name, qty] of Object.entries(stock1['库存'])) {
  assert.ok(hf.items.includes(name), 'factory stock only uses listed items: ' + name);
  assert.ok(Number.isInteger(qty) && qty > 0);
  stockTotal1 += qty;
}
assert.ok(stockTotal1 >= 44 && stockTotal1 <= 66, 'hive factory stock total 55±20%, got ' + stockTotal1);
const fv1 = TD.hiveFactoryView(s1);
assert.strictEqual(fv1.ok, true);
assert.strictEqual(fv1.total, stockTotal1);
assert.strictEqual(fv1.workerCount, byRole('hive_worker').length);
assert.strictEqual(fv1.soldierCount, 9);
assert.strictEqual(fv1.armors.length, 5);
assert.ok(fv1.ruleNote.includes('等概率'));
assert.ok(fv1.stock.every(r => stock1['库存'][r.name] === r.qty), 'factory view quantities match stored stock');
// Hive merchants got profiles during sync (general trader + wiki robotics merchant).
const traderRel1 = byRole('hive_trader')[0];
const robotRel1 = byRole('hive_robotics_merchant')[0];
assert.strictEqual(traderRel1['交易档案']['类型'], 'general');
assert.strictEqual(robotRel1['交易档案']['类型'], 'hive_robotics');
assert.strictEqual(robotRel1['交易档案']['开币'], 25000);
assert.ok(Object.keys(robotRel1['交易档案']['库存']).length >= 2);

// Idempotent re-sync (same day): no new relations, no refresh.
const again = TD.syncCurrentTown(s1);
assert.strictEqual(again.ok, true);
assert.strictEqual(again.changed, false);
assert.strictEqual(again.state['人际关系'].length, rels1.length);
assert.strictEqual(again.state['城镇动态']['城镇'][place1.id]['建筑库存']['hive-factory']['刷新次数'], 0);

// Taking factory items: stock decreases, player inventory increases; invalid/overdraw/full rejected.
const firstItem = fv1.stock[0];
const taken = TD.takeHiveFactoryItem(s1, firstItem.name, 1);
assert.strictEqual(taken.ok, true);
assert.ok(taken.state['物品栏'].some(x => String(x).startsWith(firstItem.name + ':1')), 'taken item enters player inventory');
assert.strictEqual(TD.hiveFactoryView(taken.state).total, stockTotal1 - 1);
assert.strictEqual(TD.takeHiveFactoryItem(s1, '不存在的物品', 1).ok, false);
assert.strictEqual(TD.takeHiveFactoryItem(s1, firstItem.name, firstItem.qty + 1).ok, false);
const fullState = clone(s1);
fullState['物品栏'] = Array.from({ length: 20 }, (_, i) => '占位' + i + ':1');
const fullTake = TD.takeHiveFactoryItem(fullState, firstItem.name, 1);
assert.strictEqual(fullTake.ok, false);
assert.strictEqual(fullTake.reason, 'full');
// Non-hive locations cannot take factory items.
const notHive = clone(s1); notHive['角色信息']['位置'] = '大沙漠 - 恒城';
assert.strictEqual(TD.takeHiveFactoryItem(notHive, firstItem.name, 1).ok, false);

// 24h refresh: factory stock and robotics merchant restock, relations unchanged.
const nextDay = clone(s1);
nextDay['角色信息']['时间'] = '4676年07月13日 11:00';
const refreshed = TD.syncCurrentTown(nextDay);
assert.strictEqual(refreshed.ok, true);
assert.strictEqual(refreshed.changed, true);
assert.strictEqual(refreshed.state['人际关系'].length, rels1.length, 'refresh adds no NPCs');
const stockNext = refreshed.state['城镇动态']['城镇'][place1.id]['建筑库存']['hive-factory'];
assert.strictEqual(stockNext['刷新次数'], 1);
assert.strictEqual(stockNext['下次刷新'] - stockNext['已刷新'], 1440);
assert.ok(stockNext['已刷新'] > stock1['已刷新']);
const robotNext = refreshed.state['人际关系'].find(r => r['类型'] === 'hive_robotics_merchant')['交易档案'];
assert.strictEqual(robotNext['刷新次数'], 1);
assert.strictEqual(robotNext['开币'], 25000);

// All 8 hive village place records are supported; each region's location text resolves to one
// village record and generates only that place's residents (no cross-town relations).
assert.ok(worldVillages.every(p => TD.isSupportedTown(p)), 'all 8 hive village place records are supported');
for (const region of Hive.VILLAGES.regions) {
  const loc = region.name + ' - 蜂巢族之村';
  const res = TD.syncCurrentTown({ '角色信息': { '位置': loc, '时间': '4676年07月12日 10:00', '种族': '绿原之子' }, '生命状态': { '开币': 5000 }, '人际关系': [], '物品栏': [] });
  assert.strictEqual(res.ok, true, loc + ' generates');
  assert.strictEqual(res.placeName, '蜂巢族之村');
  const ids = new Set(res.state['人际关系'].map(r => r['本地生成']['城镇']));
  assert.strictEqual(ids.size, 1, loc + ' only generates its own place id');
  assert.ok(region.placeIds.includes([...ids][0]), loc + ' resolves to a village in ' + region.name);
}

// ---- 5. HubServices: enter 3 buildings, skeleton repair bed, alliance free ---------------------
const hiveState = baseState('虚荣谷 - 蜂巢族之村');
for (const name of ['蜂巢族商店', '机器人商店', '蜂巢族工厂']) {
  const entered = HB.enter(hiveState, name);
  assert.strictEqual(entered.ok, true, 'can enter ' + name);
  assert.strictEqual(entered.state['场景状态']['当前建筑'], name);
}
assert.strictEqual(HB.enter(hiveState, '酒吧').ok, false);
const bone = baseState('虚荣谷 - 蜂巢族之村');
bone['角色信息']['种族'] = '骨人';
bone['生命状态']['开币'] = 500;
bone['场景状态']['当前建筑'] = '机器人商店';
const humanRent = HB.rentBed(baseState('虚荣谷 - 蜂巢族之村'), '骨人修理床');
assert.strictEqual(humanRent.ok, false);
assert.strictEqual(humanRent.reason, 'not-bar', 'must enter the room before renting');
const skeletonBed = HB.rentBed(bone, '骨人修理床');
assert.strictEqual(skeletonBed.ok, true, skeletonBed.message);
assert.strictEqual(skeletonBed.state['生命状态']['开币'], 300);
assert.strictEqual(skeletonBed.state['场景状态']['住宿']['倍率'], 4);
assert.strictEqual(skeletonBed.state['场景状态']['住宿']['机械床'], true);
const humanInShop = clone(bone); humanInShop['角色信息']['种族'] = '绿原之子';
assert.strictEqual(HB.rentBed(humanInShop, '骨人修理床').reason, 'meat-bed');
const allyBone = clone(bone);
allyBone['任务与声望'] = { '阵营声望': { '西部蜂巢族': { value: 80 } } };
const freeBed = HB.rentBed(allyBone, '骨人修理床');
assert.strictEqual(freeBed.ok, true);
assert.strictEqual(freeBed.state['生命状态']['开币'], 500, 'allied with Western Hive => free skeleton repair bed');
assert.strictEqual(freeBed.state['场景状态']['住宿']['免费'], true);
const notAlly = clone(bone);
notAlly['任务与声望'] = { '阵营声望': { '西部蜂巢族': { value: 74 } } };
assert.strictEqual(HB.rentBed(notAlly, '骨人修理床').state['生命状态']['开币'], 300, 'below the local 75 threshold is paid');
// Bar rent semantics unchanged.
const barState = baseState('边境之地 - 枢纽城');
barState['生命状态']['开币'] = 300;
const barEntered = HB.enter(barState, '酒吧').state;
assert.strictEqual(HB.rentBed(barEntered, '床').ok, true);
assert.strictEqual(HB.rentBed(barEntered, '骨人修理床').ok, false, 'non-skeleton cannot rent a skeleton bed');

// ---- 6. Spider Factory stays data-only --------------------------------------------------------
const spiderPlace = WD.PLACES.find(p => p.name.zh === '蜘蛛工厂');
assert.ok(spiderPlace && spiderPlace.faction.zh === '旧机器');
assert.strictEqual(TD.isSupportedTown(spiderPlace), false, 'Spider Factory is data-only (not auto-generated)');
assert.strictEqual(TD.isSupportedTown(spiderPlace, { explicitPlaces: ['蜘蛛工厂'] }), false, 'even explicitPlaces does not generate Spider Factory');
const spiderLoc = WD.getRegion(spiderPlace.regionId).name.zh + ' - 蜘蛛工厂';
const spiderState = TD.syncCurrentTown({ '角色信息': { '位置': spiderLoc, '时间': '4676年07月12日 10:00', '种族': '绿原之子' }, '生命状态': { '开币': 5000 }, '人际关系': [], '物品栏': [] });
assert.strictEqual(spiderState.ok, true);
assert.strictEqual(spiderState.changed, false, 'entering Spider Factory does not generate anything');
assert.strictEqual(spiderState.state['人际关系'].length, 0);
const spiderCtx = TP.resolve({ '角色信息': { '位置': spiderLoc } });
assert.deepStrictEqual(spiderCtx.buildings, [], 'Spider Factory exposes no enterable buildings');
assert.ok(spiderCtx.profile.notes.includes('仅作资料记录'));

console.log('HIVE VILLAGE TESTS PASSED! - hive-data-0.1 (8 villages: 5 Vain/3 Dreg; Hive Factory 55±20%, Robotics Shop 60±20% / cash 25000, Spider Factory read-only), hive village generation (trader, robotics merchant, 7~11 workers, 9 soldiers), all-buildings open, factory stock take/24h refresh, robotics stock trade/24h refresh, skeleton repair bed 200×4 with Western Hive alliance free, and Spider Factory staying data-only');
