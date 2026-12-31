const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const TG = require(path.join(root, 'js', 'kenshi-thieves-guild.js'));
const M = require(path.join(root, 'js', 'kenshi-merchants.js'));
const TH = require(path.join(root, 'js', 'kenshi-thievery.js'));
const S = require(path.join(root, 'js', 'kenshi-skills.js'));
const N = require(path.join(root, 'js', 'kenshi-combat-npc.js'));
const NE = require(path.join(root, 'js', 'kenshi-npc-roles.js'));
const YAML = require(path.join(root, 'js', 'kenshi-yaml.js'));
const ItemMeta = require(path.join(root, 'js', 'kenshi-item-meta.js'));
const VE = require(path.join(root, 'js', 'kenshi-vendor-economy.js'));
const clone = x => JSON.parse(JSON.stringify(x));
const ctx = { window: {}, globalThis: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'js', 'kenshi-data.js'), 'utf8'), ctx);

function baseState(opts) {
  opts = opts || {};
  return {
    '角色信息': { '姓名': '测试者', '种族': opts.race || '绿原之子', '性别': '男', '年龄': 25, '位置': opts.location || '边境之地 - 枢纽城', '时间': opts.time || '2026年12月28日 13:00', '天气': '晴' },
    '生命状态': { '健康值': '100.0/100.0', '开币': opts.cats === undefined ? 15000 : opts.cats, '饱食度': '250.0/250.0', '疲劳度': '0.0/100.0' },
    '身体部位状态': { '头部': { value: 100, max: 100, status: '正常', wounds: { cut: 0, blunt: 0, untyped: 0, treated: 0, stun: 0, splint: 0 } }, '左臂': { value: 50, max: 100, status: '受伤', wounds: { cut: 50, blunt: 0, untyped: 0, treated: 25, stun: 0, splint: 0 } } },
    '属性与技能': { '战斗技能': { '近战攻击': { value: 10, xp: 0 } }, '潜行技能': { '暗杀': { value: 10, xp: 0 }, '开锁': { value: 10, xp: 0 } } },
    '物品栏': opts.inventory ? opts.inventory.slice() : ['大麻制剂:2', '干肉:3'],
    '任务与声望': { '当前任务': '无进行中任务', '阵营声望': {} },
    '场景状态': opts.building === null ? {} : { '当前建筑': opts.building || '盗贼塔' }
  };
}

// 1. Data-driven options from the Shinobi Thieves archive.
assert.strictEqual(TG.membershipFee(), 10000);
assert.deepStrictEqual(TG.bedOptions(), [{ type: '床', multiplier: 8, free: true }, { type: '露营床', multiplier: 4, free: true }]);
assert.deepStrictEqual(TG.trainingOptions().map(t => [t.name, t.count, t.skill, t.hours, t.coefficient]), [
  ['暗杀人形模型', 1, '暗杀', 1, 0.5],
  ['训练模型', 2, '近战攻击', 1, 0.5],
  ['锁匠训练盒', 2, '开锁', 1, 0.5]
]);
assert.strictEqual(TG.SHOP_RULES.cashMax, 25000);
const pool = TG.towerPool();
assert.strictEqual(pool.length, 26);
assert.ok(pool.includes('忍者之刃') && pool.includes('黑色锁链衬衫') && pool.includes('小偷背包'));
assert.deepStrictEqual(TG.SHOP_RULES, { priceMultiplier: 0.5, restockHours: 12, stockBase: 15, stockVariancePercent: 20, cashMin: 3000, cashMax: 25000 });
assert.strictEqual(TG.isMember(baseState()), false, 'old saves without membership fields are not members');

// 2. Membership: tower-only, 10,000 Cats, idempotent, independent 帮派会员 field, reputation recorded.
let noTower = TG.join(baseState({ building: null }));
assert.strictEqual(noTower.ok, false); assert.strictEqual(noTower.reason, 'not-tower');
let wrongBuilding = TG.join(baseState({ building: '酒吧' }));
assert.strictEqual(wrongBuilding.ok, false); assert.strictEqual(wrongBuilding.reason, 'not-tower');
let wrongTown = TG.join(baseState({ location: '大沙漠 - 巴克镇', building: '盗贼塔' }));
assert.strictEqual(wrongTown.ok, false, 'a town without a tower cannot sell membership even if 当前建筑 is forced');
assert.strictEqual(wrongTown.reason, 'not-tower');
let poor = TG.join(baseState({ cats: 9999 }));
assert.strictEqual(poor.ok, false); assert.strictEqual(poor.reason, 'cats');
assert.ok(poor.message.includes('10000') && poor.message.includes('9999'));
assert.strictEqual(poor.state, undefined, 'failed join returns no replacement state');

let s = baseState({ cats: 15000 });
const beforeJoin = clone(s);
const joined = TG.join(s);
assert.strictEqual(joined.ok, true, joined.message);
assert.deepStrictEqual(s, beforeJoin, 'join does not mutate its input');
assert.strictEqual(joined.state['生命状态']['开币'], 5000);
assert.strictEqual(TG.isMember(joined.state), true);
const gm = joined.state['任务与声望']['帮派会员']['忍者小偷'];
assert.deepStrictEqual({ join: gm['加入'], paid: gm['已付'], by: gm['办理人'], place: gm['地点'], at: gm['入会时间'] }, { join: true, paid: 10000, by: '小偷头头', place: '枢纽城', at: '2026年12月28日 13:00' });
assert.deepStrictEqual(joined.state['任务与声望']['阵营声望']['忍者小偷'], { value: 100, desc: '崇敬' });
assert.ok(joined.message.includes('10000') && joined.message.includes('崇敬'));
const again = TG.join(joined.state);
assert.strictEqual(again.ok, false); assert.strictEqual(again.reason, 'already-member');
assert.strictEqual(again.state, undefined, 'repeat join never charges again');
assert.strictEqual(joined.state['生命状态']['开币'], 5000);

// 3. Member beds: free, 1h, local bed multipliers reused; non-member and skeletons refused.
let nonMemberSleep = TG.sleepInTower(baseState({ building: '盗贼塔' }), '床');
assert.strictEqual(nonMemberSleep.ok, false); assert.strictEqual(nonMemberSleep.reason, 'not-member');
let notInTower = TG.sleepInTower(baseState({ building: null, cats: 5000 }), '床');
assert.strictEqual(notInTower.ok, false); assert.strictEqual(notInTower.reason, 'not-tower');

const member = joined.state;
assert.strictEqual(TG.currentFloor(member), 1, 'a joined tower state without a stored floor defaults to floor 1');
assert.strictEqual(TG.sleepInTower(member, '床').reason, 'floor', 'beds are on the third floor (v0.108 floor binding)');
const memberAtBeds = TG.goFloor(member, 3).state;
const sleepBed = TG.sleepInTower(memberAtBeds, '床');
assert.strictEqual(sleepBed.ok, true, sleepBed.message);
assert.strictEqual(sleepBed.state['角色信息']['时间'], '2026年12月28日 14:00');
assert.strictEqual(sleepBed.state['生命状态']['开币'], 5000, 'tower bed is free for members');
assert.strictEqual(sleepBed.state['身体部位状态']['左臂'].value, 56, 'bed x8 heals 6 treated cut HP per hour');
assert.ok(sleepBed.message.includes('免费') && sleepBed.message.includes('×8'));
const memberAtTop = TG.goFloor(member, 4).state;
assert.strictEqual(TG.sleepInTower(memberAtBeds, '露营床').reason, 'floor', 'camp beds are on the top floor');
const sleepCamp = TG.sleepInTower(memberAtTop, '露营床');
assert.strictEqual(sleepCamp.ok, true, sleepCamp.message);
assert.strictEqual(sleepCamp.state['角色信息']['时间'], '2026年12月28日 14:00');
assert.strictEqual(sleepCamp.state['身体部位状态']['左臂'].value, 53, 'camp bed x4 heals 3 treated cut HP per hour');
assert.strictEqual(TG.sleepInTower(memberAtTop, '骨人修理床').reason, 'bed-type');
let skel = baseState({ race: '骨人', cats: 15000, location: '大沙漠 - 恒城' });
let skelJoin = TG.join(skel); assert.strictEqual(skelJoin.ok, true, skelJoin.message);
assert.strictEqual(skelJoin.state['生命状态']['开币'], 5000);
let skelAtBeds = TG.goFloor(skelJoin.state, 3).state;
let skelBed = TG.sleepInTower(skelAtBeds, '床');
assert.strictEqual(skelBed.ok, false); assert.strictEqual(skelBed.reason, 'skeleton-bed');

// 4. Training facilities: member-only, 1h local prototype, correct skill via v3 event XP, no side effects.
let nonMemberTrain = TG.trainFacility(baseState({ building: '盗贼塔' }), 'assassination-dummy');
assert.strictEqual(nonMemberTrain.ok, false); assert.strictEqual(nonMemberTrain.reason, 'not-member');
assert.strictEqual(TG.trainFacility(member, 'no-such-dummy').reason, 'facility');
assert.strictEqual(TG.trainFacility(member, 'assassination-dummy').reason, 'floor', 'training facilities are on the second floor');
const trainState = baseState({ cats: 5000 });
trainState['任务与声望']['帮派会员'] = { '忍者小偷': { '加入': true, '入会时间': '2026年12月28日 13:00', '已付': 10000 } };
const trainFloorState = TG.goFloor(trainState, 2).state;
const beforeTrain = clone(trainState);
const trained = TG.trainFacility(trainFloorState, 'assassination-dummy');
assert.strictEqual(trained.ok, true, trained.message);
assert.deepStrictEqual(trainState, beforeTrain, 'training does not mutate its input');
assert.strictEqual(trained.state['角色信息']['时间'], '2026年12月28日 14:00');
assert.strictEqual(trained.state.timeSettled, true, 'training marks the hour as already settled for setState');
assert.strictEqual(trained.state['生命状态']['开币'], 5000);
const assassination = S.findSkill(trained.state, '暗杀');
const melee = S.findSkill(trained.state, '近战攻击');
const lockpick = S.findSkill(trained.state, '开锁');
assert.ok(assassination.xp > 0 && Math.abs(assassination.xp - 3.0443) < 0.01, 'assassination dummy awards 0.5 coeff event XP under v3 decay: ' + assassination.xp);
assert.strictEqual(melee.xp, 0, 'training only raises its mapped skill');
assert.strictEqual(lockpick.xp, 0);
assert.strictEqual(trained.awards[0].skill, '暗杀');
assert.ok(trained.message.includes('本地简化训练规则') && trained.message.includes('暗杀'));
const trainByMelee = TG.trainFacility(trainFloorState, '训练模型');
assert.strictEqual(trainByMelee.ok, true);
assert.strictEqual(trainByMelee.awards[0].skill, '近战攻击');
const trainByLock = TG.trainFacility(trainFloorState, 'lockpick-box');
assert.strictEqual(trainByLock.ok, true);
assert.strictEqual(trainByLock.awards[0].skill, '开锁');

// 5. Tower shop: deterministic stock from the recorded pool, 15±20%, 12h restock, cash formula.
assert.strictEqual(TG.syncTower(baseState({ building: null })).ok, false);
const synced = TG.syncTower(member);
assert.strictEqual(synced.ok, true, synced.message);
assert.strictEqual(synced.created, true);
assert.strictEqual(synced.restocked, true);
assert.ok(synced.state['盗贼塔'] && synced.state['盗贼塔']['城镇']['枢纽城']['商店']);
const shop = synced.state['盗贼塔']['城镇']['枢纽城']['商店'];
const stockNames = Object.keys(shop['库存']);
const stockTotal = stockNames.reduce((sum, n) => sum + shop['库存'][n], 0);
assert.ok(stockTotal >= 12 && stockTotal <= 18, 'stock total is 15 ±20%, got ' + stockTotal);
assert.ok(stockNames.every(n => pool.includes(n)), 'stock only uses recorded TOWER.stock pool');
let stockValue = 0; stockNames.forEach(n => { stockValue += shop['库存'][n] * ItemMeta.resolve(synced.state, n).value; });
assert.strictEqual(shop['开币'], VE.stockValueCash(stockValue));
assert.ok(shop['开币'] >= 3000 && shop['开币'] <= 25000);
assert.strictEqual(shop['下次补货'] - shop['上次补货'], 12 * 60, 'next restock is 12 hours later');
assert.strictEqual(shop['刷新间隔小时'], 12);
assert.strictEqual(shop['价格倍率'], 0.5);
const syncedAgain = TG.syncTower(synced.state);
assert.strictEqual(syncedAgain.created, false); assert.strictEqual(syncedAgain.restocked, false);
assert.deepStrictEqual(syncedAgain.state['盗贼塔'], synced.state['盗贼塔'], 'no restock before 12h');

// 6. Shop view & trading at 50% of base value, member-only, contraband/stolen accepted.
const view = TG.shopView(synced.state);
assert.strictEqual(view.ok, true);
assert.strictEqual(view.name, '忍者商人');
assert.strictEqual(view.priceMultiplier, 0.5);
assert.strictEqual(view.cash, shop['开币']);
const assorted = view.offers.find(o => o.name === '大麻制剂');
assert.strictEqual(assorted.unitPrice, Math.floor(144 * 0.5), 'sell price = base value x50%');
assert.strictEqual(assorted.canSell, true);
const firstRow = view.stock.slice().sort((a, b) => a.price - b.price)[0];
assert.strictEqual(firstRow.price, Math.max(1, Math.round(ItemMeta.resolve(synced.state, firstRow.name).value * 0.5)), 'buy price = base value x50%');

let nonMemberBuy = TG.buyItem(baseState({ building: '盗贼塔' }), firstRow.name, 1);
assert.strictEqual(nonMemberBuy.ok, false); assert.strictEqual(nonMemberBuy.reason, 'not-member');
let nonMemberSell = TG.sellItem(baseState({ building: '盗贼塔' }), '大麻制剂', 1);
assert.strictEqual(nonMemberSell.ok, false); assert.strictEqual(nonMemberSell.reason, 'not-member');

const beforeBuy = JSON.stringify(synced.state);
const bought = TG.buyItem(synced.state, firstRow.name, 1);
assert.strictEqual(bought.ok, true, bought.message);
assert.strictEqual(JSON.stringify(synced.state), beforeBuy, 'buyItem does not mutate its input');
assert.strictEqual(bought.total, firstRow.price);
assert.strictEqual(bought.state['生命状态']['开币'], 5000 - firstRow.price);
assert.strictEqual(M.inventoryQty(bought.state['物品栏'], firstRow.name), 1);
const afterBuyShop = bought.state['盗贼塔']['城镇']['枢纽城']['商店'];
assert.strictEqual((afterBuyShop['库存'][firstRow.name] || 0), (shop['库存'][firstRow.name] || 0) - 1);
assert.strictEqual(afterBuyShop['开币'], shop['开币'] + firstRow.price);
assert.ok(bought.message.includes('50%'));

let poorBuy = TG.buyItem(synced.state, firstRow.name, 1); // cats 5000 enough; use separate poor state
const poorBuyState = clone(synced.state); poorBuyState['生命状态']['开币'] = 0;
let noCats = TG.buyItem(poorBuyState, firstRow.name, 1);
assert.strictEqual(noCats.ok, false); assert.strictEqual(noCats.reason, 'cats');
let tooMany = TG.buyItem(synced.state, firstRow.name, 99);
assert.strictEqual(tooMany.ok, false); assert.strictEqual(tooMany.reason, 'stock');

const beforeSell = JSON.stringify(synced.state);
const sold = TG.sellItem(synced.state, '大麻制剂', 1);
assert.strictEqual(sold.ok, true, sold.message);
assert.strictEqual(JSON.stringify(synced.state), beforeSell, 'sellItem does not mutate its input');
assert.strictEqual(sold.unitPrice, 72);
assert.strictEqual(sold.total, 72);
assert.strictEqual(sold.state['生命状态']['开币'], 5072);
assert.strictEqual(M.inventoryQty(sold.state['物品栏'], '大麻制剂'), 1);
const afterSellShop = sold.state['盗贼塔']['城镇']['枢纽城']['商店'];
assert.strictEqual(afterSellShop['开币'], shop['开币'] - 72);
assert.strictEqual(afterSellShop['库存']['大麻制剂'], 1, 'sold item is added to the merchant stock');
assert.ok(sold.message.includes('50%'));

// Contraband is bought at the tower (50% of base, not the local culture's 1200% price).
const heng = baseState({ location: '大沙漠 - 恒城', cats: 15000 });
assert.strictEqual(TG.isContraband(heng, '大麻制剂'), true);
const hengJoined = TG.join(heng); assert.strictEqual(hengJoined.ok, true, hengJoined.message);
const hengSynced = TG.syncTower(hengJoined.state);
const hengSell = TG.sellItem(hengSynced.state, '大麻制剂', 1);
assert.strictEqual(hengSell.ok, true, hengSell.message);
assert.strictEqual(hengSell.unitPrice, 72, 'tower pricing ignores the 1200% local culture multiplier');
assert.ok(hengSell.message.includes('违禁品照收'));
const hengView = TG.shopView(hengSynced.state);
assert.strictEqual(hengView.offers.find(o => o.name === '大麻制剂').contraband, true);

// Stolen goods: tower buys them and clears the 赃物标记 count.
const stolenState = clone(synced.state); stolenState['赃物标记'] = { '大麻制剂': 2 };
const stolenView = TG.shopView(stolenState);
assert.strictEqual(stolenView.offers.find(o => o.name === '大麻制剂').stolen, 2);
const fence1 = TG.sellItem(stolenState, '大麻制剂', 1);
assert.strictEqual(fence1.ok, true, fence1.message);
assert.strictEqual(fence1.state['赃物标记']['大麻制剂'], 1, 'selling one stolen unit clears one mark');
assert.ok(fence1.message.includes('赃物'));
const fence2 = TG.sellItem(fence1.state, '大麻制剂', 1);
assert.strictEqual(fence2.ok, true, fence2.message);
assert.strictEqual(fence2.state['赃物标记']['大麻制剂'], undefined, 'last stolen unit clears the mark key');

// Low merchant cash rejects a sale.
const cashless = clone(synced.state); cashless['盗贼塔']['城镇']['枢纽城']['商店']['开币'] = 1;
const cashFail = TG.sellItem(cashless, '大麻制剂', 1);
assert.strictEqual(cashFail.ok, false); assert.strictEqual(cashFail.reason, 'merchant-cash');

// 7. 12h restock: only after due; increments 次数 and regenerates the shelf.
const later = clone(synced.state); later['角色信息']['时间'] = '2026年12月29日 01:00';
const dueView = TG.shopView(later);
assert.strictEqual(dueView.restockDue, true);
const restocked = TG.syncTower(later);
assert.strictEqual(restocked.restocked, true);
const rs = restocked.state['盗贼塔']['城镇']['枢纽城']['商店'];
assert.strictEqual(rs['补货次数'], 1);
assert.strictEqual(rs['上次补货'] - shop['上次补货'], 720);
assert.strictEqual(rs['下次补货'] - rs['上次补货'], 720);
assert.notStrictEqual(JSON.stringify(rs['库存']), JSON.stringify(shop['库存']), 'restock regenerates stock');
const manual = TG.restockShop(synced.state);
assert.strictEqual(manual.ok, true); assert.strictEqual(manual.restocked, false, 'manual restock waits for the 12h timer');
const forced = TG.restockShop(synced.state, { force: true });
assert.strictEqual(forced.ok, true); assert.strictEqual(forced.restocked, true);

// 8. Stolen marking is produced by a successful local steal and refused by ordinary merchants.
function freshSteal() {
  const st = S.migrateState(YAML.parse(ctx.window.KENSHI_INITVAR_YAML));
  st['角色信息']['种族'] = '绿原之子';
  st['人际关系'] = [{ '姓名': '沙眼·木棘', '关系类型': '陌生人', '好感度': 0, '描述': '拾荒学徒，背着破布包。', '位置': st['角色信息']['位置'] }];
  return N.ensureRelationProfiles(st);
}
const stealBase = freshSteal();
const stealBefore = JSON.stringify(stealBase);
const stealRes = TH.stealFromNpc(stealBase, 0, { roll: 0, itemIndex: 0 });
assert.strictEqual(stealRes.ok, true); assert.strictEqual(stealRes.success, true, stealRes.message);
assert.strictEqual(JSON.stringify(stealBase), stealBefore, 'stealFromNpc still leaves its input untouched');
assert.strictEqual(stealRes.state['赃物标记'][stealRes.item.name], 1, 'successful steal marks the item as stolen');

function merchantState(rel, inventory, cats) {
  return { '角色信息': { '位置': '恒城' }, '生命状态': { '开币': cats === undefined ? 5000 : cats }, '物品栏': (inventory || ['干肉:2']).slice(), '人际关系': [rel] };
}
const barRel = { '姓名': '酒保 哈娜', '关系类型': '居民', '描述': '在酒吧擦杯子的酒保', '位置': '恒城', '健康': 100, '饱食': 250 };
let ordinary = merchantState(clone(barRel)); ordinary['赃物标记'] = { '干肉': 1 };
ordinary = M.ensureMerchantProfile(ordinary, 0).state;
const ordinaryView = M.tradeView(ordinary, 0);
const stolenRow = ordinaryView.inventory.find(r => r.name === '干肉');
assert.strictEqual(stolenRow.stolen, true); assert.strictEqual(stolenRow.blocked, true); assert.strictEqual(stolenRow.blockedReason, 'stolen'); assert.strictEqual(stolenRow.canSell, false);
const ordinarySell = M.sell(ordinary, 0, '干肉', 1);
assert.strictEqual(ordinarySell.ok, false); assert.strictEqual(ordinarySell.code, 'stolen');
assert.ok(ordinarySell.message.includes('赃物标记'));
const blackRel = { '姓名': '忍者商人', '描述': '小偷塔的黑市商人', '位置': '恒城', '健康': 100, '饱食': 250, '类型': 'black_market_merchant' };
let black = merchantState(clone(blackRel)); black['赃物标记'] = { '干肉': 1 };
black = M.ensureMerchantProfile(black, 0).state;
assert.strictEqual(M.tradeView(black, 0).inventory.find(r => r.name === '干肉').canSell, true, 'shinobi merchant accepts stolen goods');
const blackSell = M.sell(black, 0, '干肉', 1);
assert.strictEqual(blackSell.ok, true, blackSell.message);
assert.strictEqual(M.stolenQty(blackSell.state, '干肉'), 0, 'black market sale clears the stolen mark');

console.log('THIEVES GUILD TESTS PASSED! - membership (10,000 Cats, tower-only, idempotent), member free beds (x8/x4), local-prototype training (暗杀/近战攻击/开锁), 50% tower shop (15±20% stock, 12h restock, cash formula, contraband/stolen), and stolen marking with ordinary-merchant refusal');
