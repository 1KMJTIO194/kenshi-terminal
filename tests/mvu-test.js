const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const KenshiYAML = require(path.join(root, 'js', 'kenshi-yaml.js'));
const MVU = require(path.join(root, 'js', 'kenshi-mvu.js'));

// Load kenshi-data.js in a sandboxed context
const dataSrc = fs.readFileSync(path.join(root, 'js', 'kenshi-data.js'), 'utf8');
const ctx = { window: {}, globalThis: {} };
vm.runInNewContext(dataSrc, ctx);
const { KENSHI_INITVAR_YAML, KENSHI_OPENINGS, KENSHI_LOREBOOK_ENTRIES, KENSHI_PLAYABLE_RACES, KENSHI_OPENING_RACE_RULES } = ctx.window;

// 1. Test YAML parsing of [initvar] + $__META_EXTENSIBLE__$ stripping
const initData = KenshiYAML.parse(KENSHI_INITVAR_YAML + '\n  - "$__META_EXTENSIBLE__$"');
assert.strictEqual(initData['角色信息']['时间'], '4676年07月12日 16:00');
assert.strictEqual(initData['生命状态']['开币'], 100);
assert.deepStrictEqual(initData['身体部位状态']['左臂'], { value: 100, max: 100, status: '正常' });
assert.deepStrictEqual(initData['物品栏'], ['标准急救包:1']);
assert.strictEqual(Object.keys(initData['任务与声望']['阵营声望']).length, 0, 'base character has no pre-existing faction relations');
assert.strictEqual(initData['属性与技能']['潜行技能']['潜行'].xp, 30);

const metaCleaned = KenshiYAML.parse('功法:\n  - "$__META_EXTENSIBLE__$"\n  - 铁布衫\n$__META_EXTENSIBLE__$: true');
assert.deepStrictEqual(metaCleaned, { '功法': ['铁布衫'] });

// 2. Test _.set (2-arg & 3-arg + mismatch warning)
const updateBlock = `
<update_analysis>
Traveled 5.5h, fought bandits, looted items, met bartender, helped hive caravan.
</update_analysis>
_.set('角色信息.时间', '4676年07月12日 16:00', '4676年07月12日 21:30'); // 5.5h
_.set('角色信息.位置', '边境之地 - 枢纽城'); // 2-arg set
_.set('身体部位状态.左腿.value', 999, 70); // intentional oldVal mismatch
_.set('身体部位状态.左腿.status', '正常', '受伤');
_.add('生命状态.开币', 250);
_.add('生命状态.开币', -50);
_.assign('物品栏', '风干肉:3');
_.assign('当前状态效果', '轻度失血：持续流血');
_.assign('人际关系', {"姓名":"酒保","关系类型":"陌生人","好感度":10,"描述":"枢纽城酒馆的老板"});
_.assign('人际关系', {'姓名':'哔噗','关系类型':'队友','好感度':50,'描述':'想成为最强剑士'});
_.add('人际关系[1].好感度', 15);
_.set('人际关系[0].关系类型', '熟人');
_.assign('任务与声望.阵营声望', '联合城', {'value': 20, 'desc': '中立'});
_.assign('功法与能力.内功列表', {'名称':'废土吐纳术','品级':'凡品','熟练度':10});
_.add('功法与能力.内功列表[0].熟练度', 25);
`;

const r1 = MVU.applyUpdate(initData, updateBlock);
assert.strictEqual(r1.failed.length, 0, 'Expected 0 failed commands, got: ' + r1.errors.join('; '));
assert.strictEqual(r1.applied.length, 15);
assert.strictEqual(r1.warnings.length, 1, 'Expected 1 oldVal mismatch warning');
assert.strictEqual(r1.data['角色信息']['时间'], '4676年07月12日 21:30');
assert.strictEqual(r1.data['角色信息']['位置'], '边境之地 - 枢纽城');
assert.strictEqual(r1.data['身体部位状态']['左腿'].value, 70);
assert.strictEqual(r1.data['身体部位状态']['左腿'].status, '受伤');
assert.strictEqual(r1.data['生命状态']['开币'], 300);
assert.deepStrictEqual(r1.data['物品栏'], ['标准急救包:1', '风干肉:3']);
assert.strictEqual(r1.data['人际关系'][0]['关系类型'], '熟人');
assert.strictEqual(r1.data['人际关系'][1]['好感度'], 65);
assert.deepStrictEqual(r1.data['任务与声望']['阵营声望']['联合城'], { value: 20, desc: '中立' });
assert.strictEqual(r1.data['功法与能力']['内功列表'][0]['熟练度'], 35);

// 3. Test _.remove (array index, array value, object key) & error reporting
const remBlock = `
_.remove('物品栏', 0);
_.remove('当前状态效果', '轻度失血：持续流血');
_.remove('任务与声望.阵营声望', '联合城');
_.remove('物品栏', 99); // should fail gracefully
_.add('角色信息.姓名', 5); // should fail gracefully
`;
const r2 = MVU.applyUpdate(r1.data, remBlock);
assert.strictEqual(r2.applied.length, 3);
assert.strictEqual(r2.failed.length, 2);
assert.strictEqual(r2.errors.length, 2);
assert.deepStrictEqual(r2.data['物品栏'], ['风干肉:3']);
assert.deepStrictEqual(r2.data['当前状态效果'], []);
assert.strictEqual(r2.data['任务与声望']['阵营声望']['联合城'], undefined);

// 4. Test 13 openings (12 official + 1 custom challenge) & overrides consistency
assert.strictEqual(KENSHI_OPENINGS.length, 13, 'Must include 12 official openings plus the custom SSS challenge');
const wanderer = KENSHI_OPENINGS.find(o => o.id === 'wanderer');
assert.strictEqual(wanderer.overrides['生命状态.开币'], 1000);
assert.strictEqual(wanderer.overrides['装备状态.武器.主武器'], '铁棒 - 制造者未知');
assert.strictEqual(wanderer.overrides['装备状态.护甲.下半身'], '破烂缠腰布');
assert.deepStrictEqual(Array.from(wanderer.overrides['物品栏']), []);
assert.strictEqual(wanderer.overrides._allStats1, true);

const rockBottom = KENSHI_OPENINGS.find(o => o.id === 'rock_bottom');
assert.strictEqual(rockBottom.overrides['身体部位状态.左臂'].status, '残废');
assert.strictEqual(rockBottom.overrides['生命状态.开币'], 0);

const mortalGod = KENSHI_OPENINGS.find(o => o.id === 'mortal_god');
assert.strictEqual(mortalGod.overrides['生命状态.开币'], -100000);
assert.strictEqual(mortalGod.overrides._allStats1, true);

assert.strictEqual(KENSHI_PLAYABLE_RACES.length, 7, '7 playable races');
assert.deepStrictEqual(Array.from(KENSHI_OPENING_RACE_RULES.holy_citizen), ['绿原之子', '焦土之子']);
assert.ok(!KENSHI_OPENING_RACE_RULES.slave.includes('骨人'));
assert.strictEqual(KENSHI_OPENING_RACE_RULES.hiver_exile.length, 3);

// 5. Test lorebook sanity
assert.ok(KENSHI_LOREBOOK_ENTRIES.length >= 20);
assert.ok(KENSHI_LOREBOOK_ENTRIES.some(e => e.isHeavyRef && !e.enabled));

console.log('ALL TESTS PASSED!');
console.log(' - YAML initvar + $__META_EXTENSIBLE__$ cleanup: OK');
console.log(' - MVU _.set (2/3 arg), _.assign (array/object/bracket), _.add, _.remove: OK');
console.log(' - Error/warning reporting on invalid commands: OK');
console.log(' - 13 Openings with variable overrides (12 official + 1 custom): OK');
console.log(' - Token-budget friendly lorebook entries (' + KENSHI_LOREBOOK_ENTRIES.length + '): OK');
