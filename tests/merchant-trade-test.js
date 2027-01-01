const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const M = require(path.join(root, 'js', 'kenshi-merchants.js'));
const T = require(path.join(root, 'js', 'kenshi-trade-cultures.js'));
const C = require(path.join(root, 'js', 'kenshi-combat-data.js'));
const I = require(path.join(root, 'js', 'kenshi-item-meta.js'));
const app = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'css', 'style.css'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const clone = x => JSON.parse(JSON.stringify(x));

// 1. Role recognition from names/relationship descriptions and optional structured 商人类型.
assert.strictEqual(M.identifyMerchant({ '姓名': '酒保 哈娜', '描述': '在酒吧擦杯子' }).type, 'bar');
assert.strictEqual(M.identifyMerchant({ '姓名': '阿曼', '关系类型': '店主', '描述': '杂货铺的老板' }).type, 'general');
assert.strictEqual(M.identifyMerchant({ '姓名': '普通村民', '关系类型': '居民', '描述': '扛着锄头的农民' }), null);
assert.strictEqual(M.identifyMerchant(null), null);
const roles = [['武器商人','weapons'],['铁匠 老巴','weapons'],['防具店主','armor'],['裁缝阿莲','clothing'],['医疗商人','medical'],['药店店主','medical'],['旅行用品商人','travel'],['科技商人','tech'],['机器人商店售货员','tech'],['食品商人','food'],['面包店老板','food'],['黑市商人','shinobi'],['忍者商人','shinobi'],['军火商','general']];
for (const [desc, type] of roles) assert.strictEqual(M.identifyMerchant({ '姓名': '测试人物', '描述': desc }).type, type, desc);
assert.strictEqual(M.identifyMerchant({ '姓名': '无名', '描述': '流浪者', '商人类型': 'weapons' }).type, 'weapons', 'explicit type overrides generic description');
assert.strictEqual(M.identifyMerchant({ '姓名': '无名', '描述': '流浪者', '商人类型': '酒保' }).type, 'bar');
assert.strictEqual(M.identifyMerchant({ '姓名': '无名', '描述': '流浪者', '战斗档案': { title: '店主' } }).type, 'general');
assert.strictEqual(M.identifyMerchant({ '姓名': '无名', '描述': '流浪者', '职业': '商人' }).type, 'general');
assert.strictEqual(M.identifyMerchant({ '姓名': '角落里的销赃贩子', '描述': '通常是为忍者做事的销赃贩子，收购来路不明的货物。' }).type, 'shinobi', 'v0.22 bar worldbook alias：销赃贩子 recognized as black-market merchant');
assert.strictEqual(M.identifyMerchant({ '姓名': '戴护目镜的整容医生', '描述': '整容医生能提供重塑外貌的服务。' }), null, 'a cosmetic surgeon is a narrative-only service, not a medical-goods shop');
assert.strictEqual(Object.keys(M.PROFILES).length, 11);

// 2. Deterministic persistent merchant profile: initialized once, stock & cash come from program, not AI.
function stateAt(loc, rel) {
  return { '角色信息': { '位置': loc }, '生命状态': { '开币': 2000 }, '物品栏': ['干肉:2', '大麻制剂:2'], '人际关系': [rel] };
}
const barRel = { '姓名': '酒保 哈娜', '关系类型': '居民', '描述': '在酒吧擦杯子的酒保', '位置': '恒城', '健康': 100, '饱食': 250 };
let s = stateAt('恒城', clone(barRel));
let ens = M.ensureMerchantProfile(s, 0);
assert.strictEqual(ens.ok, true); assert.strictEqual(ens.created, true); assert.strictEqual(ens.type, 'bar');
let p = ens.state['人际关系'][0]['交易档案'];
assert.ok(p && p['版本'] === 1 && p['类型'] === 'bar' && p['开币'] >= 2500 && p['开币'] <= 9000 && p['开币'] % 10 === 0);
assert.deepStrictEqual(p['库存'], { '干肉': 5, '米饭': 3, '清酒': 4, '仙人掌朗姆酒': 1, '基础急救包': 3, '标准急救包': 1 });
assert.strictEqual(s['人际关系'][0]['交易档案'], undefined, 'ensure returns a fresh state and does not mutate input');
const again = M.ensureMerchantProfile(ens.state, 0); assert.strictEqual(again.created, false); assert.deepStrictEqual(again.state['人际关系'][0]['交易档案'], p);
assert.strictEqual(M.ensureMerchantProfile(stateAt('恒城', { '姓名': '村民', '描述': '普通农民' }), 0).ok, false);
let view = M.tradeView(ens.state, 0);
assert.ok(view.ok && view.type === 'bar' && view.typeLabel === '酒吧' && view.name === '酒保 哈娜'); assert.strictEqual(view.cash, p['开币']); assert.strictEqual(view.playerCats, 2000);
const rowBy = (rows, n) => rows.find(x => x.name === n);
assert.strictEqual(rowBy(view.stock, '干肉').price, 78, 'dried meat sourced bar average base 78, no Imperial multiplier for it');
assert.strictEqual(rowBy(view.stock, '清酒').price, 642, 'sake base 428 × Empire 150%');
assert.strictEqual(rowBy(view.stock, '清酒').cultureListed, true); assert.strictEqual(rowBy(view.stock, '干肉').cultureListed, false);
assert.strictEqual(rowBy(view.stock, '基础急救包').price, 200); assert.strictEqual(rowBy(view.stock, '标准急救包').price, 500);

// 3. Buy is atomic: cats decrease, inventory & stock adjust, merchant cash increases; failures write nothing.
const beforeBuy = clone(ens.state); const seq = JSON.stringify(beforeBuy);
let res = M.buy(ens.state, 0, '干肉', 2);
assert.strictEqual(res.ok, true); assert.strictEqual(res.qty, 2); assert.strictEqual(res.unitPrice, 78); assert.strictEqual(res.total, 156);
assert.strictEqual(JSON.stringify(ens.state), seq, 'buy must not mutate input state');
assert.strictEqual(res.state['生命状态']['开币'], 1844); assert.ok(res.state['物品栏'].includes('干肉:4')); assert.strictEqual(res.state['人际关系'][0]['交易档案']['库存']['干肉'], 3); assert.strictEqual(res.state['人际关系'][0]['交易档案']['开币'], p['开币'] + 156);
view = M.tradeView(res.state, 0); assert.strictEqual(rowBy(view.stock, '干肉').qty, 3); assert.strictEqual(view.playerCats, 1844); assert.strictEqual(view.cash, p['开币'] + 156);
res = M.sell(res.state, 0, '干肉', 1);
assert.strictEqual(res.ok, true); assert.strictEqual(res.unitPrice, 39, 'ordinary food resells at 50% of culture-adjusted value'); assert.strictEqual(res.total, 39);
assert.strictEqual(res.state['生命状态']['开币'], 1883); assert.ok(res.state['物品栏'].includes('干肉:3')); assert.strictEqual(res.state['人际关系'][0]['交易档案']['库存']['干肉'], 4); assert.strictEqual(res.state['人际关系'][0]['交易档案']['开币'], p['开币'] + 156 - 39);
const okState = res.state;
assert.strictEqual(M.buy(okState, 0, '干肉', 0).code, 'bad-qty'); assert.strictEqual(M.buy(okState, 0, '干肉', 1.5).code, 'bad-qty'); assert.strictEqual(M.buy(okState, 0, '干肉', -2).code, 'bad-qty');
let fail = M.buy(okState, 0, '干肉', 99); assert.strictEqual(fail.ok, false); assert.strictEqual(fail.code, 'stock'); assert.strictEqual(fail.state['生命状态']['开币'], okState['生命状态']['开币']);
let poor = clone(okState); poor['生命状态']['开币'] = 10; fail = M.buy(poor, 0, '干肉', 1); assert.strictEqual(fail.code, 'poor'); assert.ok(fail.state['物品栏'].includes('干肉:3'));
let full = clone(okState); full['物品栏'] = Array.from({ length: 20 }, (_, i) => '占位物品' + i + ':1'); fail = M.buy(full, 0, '干肉', 1); assert.strictEqual(fail.code, 'full'); assert.strictEqual(fail.state['生命状态']['开币'], okState['生命状态']['开币']);
// Existing stack can still be bought into a full bag (buying 干肉 on top of stack would have been allowed; stock/goods tested with new item unavailable)
let cashLow = clone(okState); cashLow['人际关系'][0]['交易档案']['开币'] = 10; fail = M.sell(cashLow, 0, '干肉', 1); assert.strictEqual(fail.code, 'merchant-cash'); assert.ok(fail.state['物品栏'].includes('干肉:3')); assert.strictEqual(fail.state['生命状态']['开币'], okState['生命状态']['开币']);
fail = M.sell(okState, 0, '不存在的物品', 1); assert.strictEqual(fail.code, 'inventory'); fail = M.sell(okState, 0, '干肉', 999); assert.strictEqual(fail.code, 'inventory');

// 4. Contraband enforcement uses FACTION culture and merchant type, not generic legal/illegal guesses.
// 恒城 = Empire: ordinary bar refuses Hashish; item stays in inventory.
fail = M.sell(okState, 0, '大麻制剂', 1); assert.strictEqual(fail.ok, false); assert.strictEqual(fail.code, 'contraband'); assert.ok(fail.state['物品栏'].some(x => x.startsWith('大麻制剂:')));
// 钩子海滨 - 科隆斯城 = Empire SW town price 500%, faction Empire law still contraband.
let col = stateAt('钩子海滨 - 科隆斯城', { '姓名': '酒保 哈娜', '描述': '酒保', '位置': '钩子海滨 - 科隆斯城', '健康': 100, '饱食': 250 }); col['生命状态']['开币'] = 0; col = M.ensureMerchantProfile(col, 0).state;
let colEco = M.itemEconomics(col, '大麻制剂'); assert.strictEqual(colEco.percent, 500); assert.strictEqual(colEco.buyPrice, 720); assert.strictEqual(colEco.sellPrice, 720); assert.strictEqual(M.sell(col, 0, '大麻制剂', 1).code, 'contraband');
// 洼地泻湖镇 = Empire SW town price, Tech Hunters lawless -> legal sale at 5x.
let flats = stateAt('洼地泻湖镇', { '姓名': '酒保 哈娜', '描述': '酒保', '位置': '洼地泻湖镇', '健康': 100, '饱食': 250 }); flats['生命状态']['开币'] = 0; flats = M.ensureMerchantProfile(flats, 0).state;
res = M.sell(flats, 0, '大麻制剂', 2); assert.strictEqual(res.ok, true, res.message); assert.strictEqual(res.unitPrice, 720); assert.strictEqual(res.total, 1440); assert.strictEqual(res.state['生命状态']['开币'], 1440); assert.ok(!res.state['物品栏'].some(x => x.startsWith('大麻制剂'))); assert.strictEqual(res.state['人际关系'][0]['交易档案']['库存']['大麻制剂'], 2);
assert.strictEqual(M.itemEconomics(stateAt('恒城', clone(barRel)), '大麻').sellPrice, 76, 'Hemp is a full-price trade good:19×4=76');
// Ninja / black-market merchant may buy contraband at Empire price; his stock contains them and he sells at buy price.
let shinobi = stateAt('恒城', { '姓名': '忍者商人', '描述': '小偷塔的黑市商人', '位置': '恒城', '健康': 100, '饱食': 250 }); shinobi = M.ensureMerchantProfile(shinobi, 0).state; assert.strictEqual(shinobi['人际关系'][0]['交易档案']['类型'], 'shinobi'); assert.ok(shinobi['人际关系'][0]['交易档案']['库存']['大麻制剂'] >= 1);
let sv = M.tradeView(shinobi, 0); assert.strictEqual(rowBy(sv.stock, '大麻制剂').price, 1728, 'black market stock still uses local 1200% price');
res = M.sell(shinobi, 0, '大麻制剂', 1); assert.strictEqual(res.ok, true, res.message); assert.strictEqual(res.unitPrice, 1728); assert.strictEqual(res.state['生命状态']['开币'], 3728);

// 5. Resale classes: trade goods full, ordinary half, gear quarter; independent item metadata values unchanged except sourced bar goods.
let st = stateAt('恒城', clone(barRel)); const econ = n => M.itemEconomics(st, n);
assert.strictEqual(econ('清酒').saleClass, 'trade'); assert.strictEqual(econ('清酒').resaleRatio, 1); assert.strictEqual(econ('清酒').sellPrice, econ('清酒').buyPrice);
assert.strictEqual(econ('奢侈品').saleClass, 'trade'); assert.strictEqual(econ('奢侈品').resaleRatio, 1);
assert.strictEqual(econ('干肉').saleClass, 'ordinary'); assert.strictEqual(econ('干肉').resaleRatio, 0.5); assert.strictEqual(econ('干肉').sellPrice, 39);
assert.strictEqual(econ('基础急救包').saleClass, 'ordinary'); assert.strictEqual(econ('基础急救包').sellPrice, 100);
assert.strictEqual(econ('铁棍 · 生锈的垃圾').saleClass, 'gear'); assert.strictEqual(C.getWeapon('铁棍 · 生锈的垃圾').value, 90); assert.strictEqual(econ('铁棍 · 生锈的垃圾').sellPrice, 22, 'weapons sell for quarter (floor 22.5)');
assert.strictEqual(econ('轻皮甲 · 赝品').saleClass, 'gear'); assert.strictEqual(econ('粗布衣').saleClass, 'gear');
assert.strictEqual(econ('木制普通盾').sellPrice > 0, true, 'unknown non-equipment falls back to item metadata and ordinary half rate');
assert.ok(st['生命状态']['开币'] === 2000 && st['物品栏'].join('|') === '干肉:2|大麻制剂:2', 'economic calculations are read-only');
assert.strictEqual(I.resolve({}, '干肉').value, 78); assert.strictEqual(I.resolve({}, '清酒').value, 428); assert.strictEqual(I.resolve({}, '大麻制剂').value, 144); assert.strictEqual(I.resolve({}, '大麻').value, 19);
assert.strictEqual(I.resolve({}, '大麻制剂').weight, 1, 'hashish weight matches worldbook 物品-大麻制剂: 1 kg'); assert.strictEqual(I.resolve({}, '大麻').weight, 2, 'hemp weight matches worldbook 物品-大麻: 2 kg');
assert.strictEqual(M.buy(st, 0, '清酒', 1).unitPrice, 642); assert.strictEqual(M.sell(st, 0, '清酒', 1).code, 'inventory');
// Stock addition for item sold by player that was not originally on the bar shelves.
let grain = stateAt('恒城', clone(barRel)); grain['物品栏'] = ['钢锯:1']; grain = M.ensureMerchantProfile(grain, 0).state;
assert.strictEqual(M.tradeView(grain, 0).inventory[0].unitOffer, 60); res = M.sell(grain, 0, '钢锯', 1); assert.strictEqual(res.ok, true); assert.strictEqual(res.state['人际关系'][0]['交易档案']['库存']['钢锯'], 1); assert.strictEqual(M.tradeView(res.state, 0).stock.find(x => x.name === '钢锯').price, 120);

// 6. UI / persistence / AI boundary contract.
for (const s of ['KenshiMerchants.identifyMerchant(r)', 'ST.ui.openTrade(', '交易 · ', 'openTrade: async function', 'tradeBuy: async function', 'tradeSell: async function', 'commitMerchantTradeResult(result)', 'syncLastAssistantSnapshot(result.state)', 'stTradeModal', 'stTradeDetail', '商店库存 · 买入', '你的行囊 · 卖出', '本地程序结算', '不经过AI']) assert.ok(app.includes(s), 'app merchant UI wiring missing: '+s);
for (const s of ['id="stTradeModal"', 'id="stTradeTitle"', 'id="stTradeDetail"', 'js/kenshi-merchants.js']) assert.ok(html.includes(s), 'index merchant UI missing: '+s);
assert.ok(html.indexOf('js/kenshi-trade-cultures.js') < html.indexOf('js/kenshi-merchants.js') && html.indexOf('js/kenshi-merchants.js') < html.indexOf('js/app.js'));
assert.ok(css.includes('.trade-modal-box') && css.includes('.trade-row') && css.includes('.trade-section') && css.includes('.merchant-badge'));
assert.ok(!app.includes('fetch("http') && !M.VERSION.includes('ai'), 'merchant pricing does not call an API / AI');
const ctx = { window: {}, globalThis: {} }; vm.runInNewContext(fs.readFileSync(path.join(root, 'js', 'kenshi-data.js'), 'utf8'), ctx);
const rules = ctx.window.KENSHI_MVU_RULES;
assert.ok(rules.includes('商人类型') && rules.includes('交易档案') && rules.includes('绝不能改写、删除、清空或伪造') && rules.includes('"类型"') && rules.includes('bartender') && rules.includes('black_market_merchant') && rules.includes('酒客、居民、守卫、旅人'), 'MVU prompt ties trade to merchant occupational NPC types and marks trade profile local/off-limits');
assert.ok(M.buy.toString().indexOf('AI') === -1 && String(M.buy).includes('ensureMerchantProfile'), 'trade math is pure local');
console.log('MERCHANT TRADE PROTOTYPE TESTS PASSED!');
console.log(' - role detection bar/general/weapons/armor/clothing/medical/travel/tech/food/shinobi; explicit type/title fallback; non-merchant rejected');
console.log(' - deterministic stock/cash persisted; buy/sell atomic cats/inventory/stock/cash updates; unit prices & 100/50/25 resale; contraband rejected by town but bought by Ninja; failure paths safe');
console.log(' - modal buttons, save/writeback wiring and AI no-trade contract verified');
