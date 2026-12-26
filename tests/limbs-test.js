const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const L = require(path.join(root, 'js', 'kenshi-limbs.js'));
const I = require(path.join(root, 'js', 'kenshi-items.js'));
const S = require(path.join(root, 'js', 'kenshi-skills.js'));
const C = require(path.join(root, 'js', 'kenshi-combat.js'));
const YAML = require(path.join(root, 'js', 'kenshi-yaml.js'));
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'css', 'style.css'), 'utf8');

// Wiki robot-limbs catalog: 20 variants, both sides for every type except Steady/Thief arms.
assert.strictEqual(L.VERSION, 'robot-limbs-0.1');
assert.strictEqual(L.CATALOG.length, 20);
assert.deepStrictEqual(Array.from(L.SLOTS), ['左臂', '右臂', '左腿', '右腿']);
for (const slot of L.SLOTS) assert.strictEqual(L.CATALOG.filter(x => x.slot === slot).length, 5);
assert.strictEqual(L.CATALOG.filter(x => x.name.includes('稳固之臂')).length, 1);
assert.strictEqual(L.CATALOG.filter(x => x.name.includes('小偷之臂')).length, 1);
assert.strictEqual(L.get('经济型之臂（左）').hp, 95);
assert.strictEqual(L.get('经济型之臂(左)').name, '经济型之臂（左）');
assert.strictEqual(L.get('KLR Series Arm (left)').hp, 245);
assert.strictEqual(L.get('KLR系列臂（右）').bonuses['力量'], 10);
assert.strictEqual(L.get('工业起重臂（左）').bonuses['力量'], 23.75);
assert.strictEqual(L.get('小偷之臂（右）').bonuses['开锁'], 25);
assert.strictEqual(L.get('侦查员之腿（右）').bonuses['奔跑'], 38);
assert.strictEqual(L.get('潜行之腿（左）').bonuses['潜行'], 25);
assert.strictEqual(L.get('不存在假肢'), null);
assert.ok(L.SOURCE.commit === '83abc179fafa63b826d7f2662c4a18a134a9e6c1' && L.SOURCE.revision === '95418');
assert.strictEqual(I.getItemInfo('侦查员之腿（右）').kind, 'limb');
assert.strictEqual(I.getItemInfo('侦查员之腿（右）').value, 18440);
assert.strictEqual(I.getItemInfo('经济型之臂（左）').kind, 'limb');
assert.ok(L.formatMods(L.get('KLR系列臂（左）')).includes('力量 +10%'));
assert.ok(L.formatMods(L.get('稳固之臂（左）')).includes('十字弩 +25%'));
assert.ok(L.formatMods(L.get('骨人之臂（左）')).includes('徒手伤害 +3') && L.formatMods(L.get('骨人之臂（左）')).includes('无效'));

// ensure() adds the four-slot container and keeps existing values; modifiers stack from installed limbs.
const empty = L.ensure({ '装备状态': {} });
assert.deepStrictEqual(empty['装备状态']['机械假肢'], { '左臂': '', '右臂': '', '左腿': '', '右腿': '' });
assert.deepStrictEqual(L.modifierTotals(empty), {});
const installed = L.ensure({ '装备状态': {} });
installed['装备状态']['机械假肢'] = { '左臂': 'KLR系列臂（左）', '右臂': '小偷之臂（右）', '左腿': '侦查员之腿（左）', '右腿': '潜行之腿（右）' };
const mods = L.modifierTotals(installed);
assert.strictEqual(mods['力量'], 10);
assert.strictEqual(mods['敏捷'], 30);
assert.strictEqual(mods['开锁'], 16.25);
assert.strictEqual(mods['偷窃'], 16.25);
assert.strictEqual(mods['游泳'], -67);
assert.strictEqual(mods['潜行'], 17);
assert.strictEqual(mods['奔跑'], 42);
assert.strictEqual(mods['武术'], undefined, 'unarmedBonus is recorded but not a percent modifier');
assert.strictEqual(mods['近战攻击'], undefined);

// Real state from KENSHI init -> migrated schemas -> combat snapshot gets effective limb modifiers.
const ctx = { window: {}, globalThis: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'js', 'kenshi-data.js'), 'utf8'), ctx);
let state = S.migrateState(YAML.parse(ctx.window.KENSHI_INITVAR_YAML));
L.ensure(state);
state['属性与技能']['基础属性']['力量'] = { value: 10, xp: 0 };
state['属性与技能']['基础属性']['敏捷'] = { value: 10, xp: 0 };
state['属性与技能']['基础属性']['韧性'] = { value: 10, xp: 0 };
state['属性与技能']['运动技能']['奔跑'] = { value: 20, xp: 0 };
state['属性与技能']['战斗技能']['武术'] = { value: 20, xp: 0 };
const baseUnit = C.unitFromState(state);
assert.strictEqual(baseUnit.attributes['力量'], 10);
assert.strictEqual(baseUnit.attributes['敏捷'], 10);
assert.strictEqual(baseUnit.skills['奔跑'], 20);
state['装备状态']['机械假肢']['左臂'] = 'KLR系列臂（左）';
state['装备状态']['机械假肢']['右腿'] = '侦查员之腿（右）';
const limbUnit = C.unitFromState(state);
assert.strictEqual(limbUnit.attributes['力量'], 11);
assert.strictEqual(limbUnit.attributes['敏捷'], 11);
assert.strictEqual(limbUnit.skills['奔跑'], 27.6);
assert.strictEqual(limbUnit.skills['武术'], 20, 'unarmed damage bonus is not an attribute %; ignored per wiki v1.0.68 note');

// UI split contract: two navigation buttons, two view panels; backpack has sub-tabs and limbs button.
assert.ok(html.includes('data-view="attributes"') && html.includes('data-view="inventory"'));
assert.ok(!html.includes('data-view="skills"') && !html.includes('id="view-skills"'));
assert.ok(html.includes('id="view-attributes"') && html.includes('id="attributesContent"') && html.includes('id="view-inventory"') && html.includes('id="inventoryContent"'));
assert.ok(html.indexOf('data-view="attributes"') < html.indexOf('data-view="inventory"') && html.indexOf('data-view="inventory"') < html.indexOf('data-view="social"'));
assert.ok(html.indexOf('js/kenshi-combat-data.js') < html.indexOf('js/kenshi-limbs.js') && html.indexOf('js/kenshi-limbs.js') < html.indexOf('js/kenshi-combat.js'));
assert.ok(html.indexOf('js/kenshi-limbs.js') < html.indexOf('js/kenshi-items.js') && html.indexOf('js/kenshi-items.js') < html.indexOf('js/app.js'));
assert.ok(app.includes('function renderAttributes()') && app.includes('function renderInventory()') && !app.includes('function renderSkills()'));
assert.ok(app.includes("switchInventoryTab") && app.includes('switchInventoryTab(\\\'equipment\\\')') && app.includes('switchInventoryTab(\\\'backpack\\\')') && app.includes("switchInventoryTab(\\'limbs\\')"));
assert.ok(app.includes('function installLimbInState') && app.includes('function unequipLimbInState'));
assert.ok(app.includes("if (viewName === 'skills') viewName = 'inventory'") && app.includes("if (viewName === 'attributes') renderAttributes()") && app.includes("if (viewName === 'inventory') renderInventory()"));
assert.ok(app.includes('机械假肢 · 安装后不计入负重') && app.includes('四肢 · 机械假肢') && app.includes('装备槽位'));
assert.ok(css.includes('.inventory-subnav') && css.includes('.limb-card') && css.includes('.equip-slots-groups'));
assert.ok(ctx.window.KENSHI_MVU_RULES.includes('- 机械假肢：') && ctx.window.KENSHI_MVU_RULES.includes('「背包 → 四肢」'));

console.log('ROBOT LIMBS / ATTRIBUTES + BACKPACK SPLIT TESTS PASSED!');
console.log(' - 20 wiki limb variants, Chinese/English aliases, HP/price/stat modifiers: OK');
console.log(' - modifier stacking (KLR+Thief arms, Scout/Stealth legs) and combat effective attributes/skills: OK');
console.log(' - two nav views + backpack sub-tabs + limb/state/rules/UI wiring: OK');
