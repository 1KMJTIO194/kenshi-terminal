const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const B = require(path.join(root, 'js', 'kenshi-backpacks.js'));
const I = require(path.join(root, 'js', 'kenshi-items.js'));
const S = require(path.join(root, 'js', 'kenshi-skills.js'));
const L = require(path.join(root, 'js', 'kenshi-limbs.js'));
const C = require(path.join(root, 'js', 'kenshi-combat.js'));
const YAML = require(path.join(root, 'js', 'kenshi-yaml.js'));
const app = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

// Full 14-row user-supplied table, including the two rows flagged as not generated in game.
assert.strictEqual(B.VERSION, 'backpacks-0.1-user-table');
assert.strictEqual(B.ITEMS.length, 14);
assert.strictEqual(B.CATALOG.length, 14);
assert.deepStrictEqual(B.ITEMS.filter(x => x.prototype).map(x => x.name), ['店主背包（游戏中不生成）', '中型商人背包（游戏中不生成）']);
assert.strictEqual(B.get('店主背包(游戏中不生成)').name, '店主背包（游戏中不生成）');
assert.strictEqual(B.get('不存在背包'), null);
const p = n => B.get(n);
assert.deepStrictEqual(
  [p('小型小偷背包').space, p('小型小偷背包').capacity, p('小型小偷背包').minStack, p('小型小偷背包').stack, p('小型小偷背包').weight, p('小型小偷背包').value, p('小型小偷背包').weightReduction, p('小型小偷背包').meleePenalty, p('小型小偷背包').combatSpeed, p('小型小偷背包').stealthMultiplier, p('小型小偷背包').dodgeMultiplier],
  ['4x4', '8x8', 1, '1x', 1, 3000, 0.6, 0, 1, 1, 1]);
assert.strictEqual(p('小偷背包').weight, 2);
assert.strictEqual(p('小偷背包').value, 5000);
assert.strictEqual(p('小偷背包').meleePenalty, -2);
assert.strictEqual(p('小偷背包').weightReduction, 0.6);
assert.strictEqual(p('小型背包').combatSpeed, 0.95);
assert.strictEqual(p('小型背包').stealthMultiplier, 0.85);
assert.strictEqual(p('小型背包').dodgeMultiplier, 0.85);
assert.strictEqual(p('中型背包').capacity, '14x10');
assert.strictEqual(p('中型背包').weight, 4);
assert.strictEqual(p('中型背包').value, 1500);
assert.strictEqual(p('中型背包').stealthMultiplier, 0.5);
assert.strictEqual(p('拾荒者的篮子').space, '4x5');
assert.strictEqual(p('拾荒者的篮子').value, 250);
assert.strictEqual(p('拾荒者的篮子').weightReduction, 0.3);
assert.strictEqual(p('巨型背包').capacity, '20x12');
assert.strictEqual(p('巨型背包').weight, 8);
assert.strictEqual(p('巨型背包').meleePenalty, -10);
assert.strictEqual(p('巨型背包').combatSpeed, 0.8);
assert.strictEqual(p('巨型背包').stealthMultiplier, 0.25);
assert.strictEqual(p('商人的木质背包').minStack, 3);
assert.strictEqual(p('商人的木质背包').stack, '3x');
assert.strictEqual(p('商人的木质背包').stealthMultiplier, 0.4);
assert.strictEqual(p('木质背包').stealthMultiplier, 0.5);
assert.strictEqual(p('公牛背包').capacity, '20x20');
assert.strictEqual(p('公牛背包').stack, '5x');
assert.strictEqual(p('公牛背包').weightReduction, 0.9);
assert.strictEqual(p('公牛背包').combatSpeed, 0.8);
assert.strictEqual(p('加鲁兽背包').stack, '6x');
assert.strictEqual(p('店主货物包').weight, 100);
assert.strictEqual(p('店主货物包').weightReduction, 0);
assert.strictEqual(p('店主货物包').combatSpeed, 0.5);
assert.strictEqual(p('店主货物包').stealthMultiplier, 0);
assert.strictEqual(p('店主货物包').dodgeMultiplier, 0);
assert.strictEqual(p('巨型商人背包').minStack, 2);
assert.strictEqual(p('巨型商人背包').stack, '3x');
assert.strictEqual(p('巨型商人背包').value, 4500);
assert.strictEqual(p('巨型商人背包').stealthMultiplier, 0.2);
assert.strictEqual(p('店主背包（游戏中不生成）').weight, 50);
assert.strictEqual(p('中型商人背包（游戏中不生成）').value, 2500);
assert.ok(B.bonusTexts(p('巨型背包')).includes('负重清除 50%') && B.bonusTexts(p('巨型背包')).includes('近战攻击/防御 -10') && B.bonusTexts(p('巨型背包')).includes('躲闪 ×0.25'));

// Item metadata and recognition cover non-"背包" names too (e.g. the basket).
assert.strictEqual(I.getItemInfo('拾荒者的篮子').kind, 'backpack');
assert.strictEqual(I.getItemInfo('拾荒者的篮子').weight, 1);
assert.strictEqual(I.getItemInfo('拾荒者的篮子').value, 250);
assert.strictEqual(I.isEquipment('拾荒者的篮子'), true);
assert.strictEqual(I.getItemInfo('商人的木质背包').record.stack, '3x');
assert.strictEqual(I.getItemInfo('店主背包（游戏中不生成）').record.prototype, true);
assert.strictEqual(I.getItemInfo('普通钢锯'), null); // unknown stays unknown

// Backpack combat effects: flat 近战攻击/防御 penalty, dodge multiplier, combatSpeed exposed for future use.
const ctx = { window: {}, globalThis: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'js', 'kenshi-data.js'), 'utf8'), ctx);
const state = L.ensure(S.migrateState(YAML.parse(ctx.window.KENSHI_INITVAR_YAML)));
state['属性与技能']['战斗技能']['近战攻击'] = { value: 10, xp: 0 };
state['属性与技能']['战斗技能']['近战防御'] = { value: 10, xp: 0 };
state['属性与技能']['战斗技能']['躲闪'] = { value: 20, xp: 0 };
function withPack(name) { const s = JSON.parse(JSON.stringify(state)); s['装备状态']['背包'] = name; return s; }
const baseUnit = C.unitFromState(withPack('无'));
assert.strictEqual(baseUnit.skills['近战攻击'], 10); assert.strictEqual(baseUnit.skills['近战防御'], 10); assert.strictEqual(baseUnit.skills['闪避'], 20);
let u = C.unitFromState(withPack('中型背包'));
assert.strictEqual(u.skills['近战攻击'], 5); assert.strictEqual(u.skills['近战防御'], 5); assert.strictEqual(u.skills['闪避'], 10);
assert.strictEqual(u.combatSpeedMultiplier, 0.9); assert.strictEqual(u.backpackName, '中型背包');
u = C.unitFromState(withPack('巨型背包'));
assert.strictEqual(u.skills['近战攻击'], 0); assert.strictEqual(u.skills['近战防御'], 0); assert.strictEqual(u.skills['闪避'], 5);
assert.strictEqual(u.combatSpeedMultiplier, 0.8);
u = C.unitFromState(withPack('店主货物包'));
assert.strictEqual(u.skills['闪避'], 0); assert.strictEqual(u.combatSpeedMultiplier, 0.5); assert.strictEqual(u.skills['近战攻击'], 0);
u = C.unitFromState(withPack('小型小偷背包'));
assert.strictEqual(u.skills['近战攻击'], 10); assert.strictEqual(u.skills['近战防御'], 10); assert.strictEqual(u.skills['闪避'], 20); assert.strictEqual(u.combatSpeedMultiplier, 1);
// Backpack duty is applied after limb modifiers.
const limbState = withPack('中型背包'); limbState['装备状态']['机械假肢']['右腿'] = '侦查员之腿（右）'; // athletics ×1.4, not dodge; check backpack still multiplies dodge
u = C.unitFromState(limbState);
assert.strictEqual(u.skills['闪避'], 10);

// Static wiring: dependency order, UI detail, catalog and attributes summary.
assert.ok(html.indexOf('js/kenshi-limbs.js') < html.indexOf('js/kenshi-backpacks.js') && html.indexOf('js/kenshi-backpacks.js') < html.indexOf('js/kenshi-combat.js') && html.indexOf('js/kenshi-backpacks.js') < html.indexOf('js/kenshi-items.js'));
assert.ok(app.includes('function renderBackpackEffectSummary') && app.includes('renderBackpackEffectSummary(s)') && app.includes('Backpacks.equipped(s)'));
assert.ok(app.includes("info.kind === 'backpack'") && app.includes('最小可堆叠数') && app.includes('负重清除') && app.includes('战斗速度') && app.includes('背包空间'));
assert.ok(app.includes('KenshiBackpacks.bonusTexts(pack)') && app.includes('ST.ui.unequipBackpack()'));
const combatSrc = fs.readFileSync(path.join(root, 'js', 'kenshi-combat.js'), 'utf8');
assert.ok(combatSrc.includes("skills['近战攻击'] + num(pack.meleePenalty") && combatSrc.includes("skills['闪避'] * num(pack.dodgeMultiplier") && combatSrc.includes('combatSpeedMultiplier: pack ? num(pack.combatSpeed, 1) : 1'));

console.log('BACKPACK CATALOG + EFFECTS TESTS PASSED!');
console.log(' - 14 table rows incl. 2 unspawned prototypes; space/capacity/stack/weight/value/reduction/penalties/speed/stealth/dodge: OK');
console.log(' - item metadata recognizes basket and backpack; flat attack/defense penalty + dodge multiplier in combat unit: OK');
console.log(' - UI detail/attributes summary/wiring static contract: OK');
