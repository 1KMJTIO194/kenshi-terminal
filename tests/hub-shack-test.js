const assert = require('assert');
const path = require('path');
const H = require(path.join(__dirname, '..', 'js', 'kenshi-hub-services.js'));
const clone = x => JSON.parse(JSON.stringify(x));
function base(race) {
  return { '角色信息': { '种族': race || '绿原之子', '位置': '边境之地 - 枢纽城', '时间': '2026年12月28日 13:00' }, '生命状态': { '开币': 300 }, '属性与技能': { '基础属性': { '韧性': { value: 50 } } }, '身体部位状态': { '左臂': { value: 50, max: 100, wounds: { cut: 50, blunt: 0, untyped: 0, treated: 25, stun: 0, splint: 0 } } }, '物品栏': [] };
}
const before = clone(base());
assert.ok(H.availableBuildings(base()).includes('小棚屋'), 'Hub offers the small shack');
assert.ok(!H.availableBuildings(base()).includes('小型住宅'), 'Hub no longer offers the generic small residence');
assert.strictEqual(H.enter(base(), '小型住宅').reason, 'location');
let other = base(); other['角色信息']['位置'] = '大沙漠 - 巴克镇';
assert.ok(!H.availableBuildings(other).includes('小棚屋'), 'small shack is Hub-only');
assert.strictEqual(H.enter(other, '小棚屋').ok, false);
assert.strictEqual(H.enter(other, '小棚屋').reason, 'location');
assert.ok(H.availableBuildings(other).includes('酒吧') && H.availableBuildings(other).includes('综合商店') && H.availableBuildings(other).includes('防具商店'), 'Bark wiki-derived service buildings are enterable');
assert.strictEqual(H.sleepShackBed(base()).reason, 'not-shack', 'must enter the shack before using its bed');
let shack = H.enter(base(), '小棚屋');
assert.ok(shack.ok);
assert.strictEqual(shack.state['场景状态']['当前建筑'], '小棚屋');
let slept = H.sleepShackBed(shack.state);
assert.ok(slept.ok, slept.message);
assert.strictEqual(slept.state['角色信息']['时间'], '2026年12月28日 14:00');
assert.ok(slept.state['身体部位状态']['左臂'].value > 50, 'shack bed restores treated cut at the x8 rate');
assert.strictEqual(slept.state['生命状态']['开币'], 300, 'shack bed is free');
assert.strictEqual(slept.state['场景状态']['住宿'], undefined, 'free shack bed needs no bar lease');
assert.strictEqual(H.sleepShackBed(H.enter(base('骨人'), '小棚屋').state).reason, 'skeleton-bed');

// Hub black-market bar: Ninja Trader ally (reputation >=75) uses rented beds for free.
let ally = base(); ally['生命状态']['开币'] = 0; ally['任务与声望'] = { '阵营声望': { '忍者商人': { value: 75, desc: '结盟' } } };
let allyBar = H.enter(ally, '酒吧').state;
let rentFree = H.rentBed(allyBar, '床');
assert.ok(rentFree.ok, rentFree.message);
assert.strictEqual(rentFree.state['生命状态']['开币'], 0);
assert.strictEqual(rentFree.state['场景状态']['住宿']['已付'], 0);
assert.strictEqual(rentFree.state['场景状态']['住宿']['免费'], true);
assert.ok(rentFree.message.includes('免费'));
assert.ok(H.sleepOneHour(rentFree.state).message.includes('免费'));
let notAlly = base(); notAlly['生命状态']['开币'] = 0; notAlly['任务与声望'] = { '阵营声望': { '忍者商人': { value: 74, desc: '友善' } } };
assert.strictEqual(H.rentBed(H.enter(notAlly, '酒吧').state, '床').reason, 'cats', 'below 75 is not allied');
let nonHubAlly = clone(ally); nonHubAlly['生命状态']['开币'] = 300; nonHubAlly['角色信息']['位置'] = '大沙漠 - 巴克镇';
let nonHubRent = H.rentBed(H.enter(nonHubAlly, '酒吧').state, '床');
assert.ok(nonHubRent.ok);
assert.strictEqual(nonHubRent.state['生命状态']['开币'], 250, 'only the Hub bar owner alliance is modelled');
assert.strictEqual(nonHubRent.state['场景状态']['住宿']['免费'], false);
assert.deepStrictEqual(base(), before, 'inputs are immutable');
console.log('HUB SMALL SHACK / ALLIED FREE BED TESTS PASSED! - Hub-only free x8 shack bed; Ninja Trader alliance >=75 waives Hub bar bed fees; non-Hub and below-threshold remain paid');
