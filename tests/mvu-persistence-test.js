const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const M = require(path.join(root, 'js', 'kenshi-mvu.js'));
const S = require(path.join(root, 'js', 'kenshi-skills.js'));
const L = require(path.join(root, 'js', 'kenshi-limbs.js'));
const YAML = require(path.join(root, 'js', 'kenshi-yaml.js'));
const app = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');

// Reproduce the two visible update blocks from the user's report against a migrated v2 state.
const ctx = { window: {}, globalThis: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'js', 'kenshi-data.js'), 'utf8'), ctx);
let s = S.migrateState(YAML.parse(ctx.window.KENSHI_INITVAR_YAML));
L.ensure(s);
s['角色信息']['时间'] = '4676年07月12日 16:55';
s['生命状态']['饱食度'] = '245.0/250.0';
s['生命状态']['疲劳度'] = '13.0/100.0';
s['生命状态']['负重状态'] = '10.0/35.0 kg';
s['属性与技能']['运动技能']['奔跑'].xp = 37;
s['属性与技能']['潜行技能']['潜行'].xp = 0;
const u1 = `_.set('角色信息.时间', '4676年07月12日 16:55', '4676年07月12日 17:10'); // 15 min
_.set('生命状态.饱食度', '245.0/250.0', '243.0/250.0'); // 活动消耗
_.set('生命状态.疲劳度', '13.0/100.0', '17.0/100.0'); // 战斗与奔跑
_.set('生命状态.负重状态', '10.0/35.0 kg', '13.0/35.0 kg'); // 增加铁棍
_.assign('物品栏', '铁棒 - 生锈的垃圾:1'); // 从灰牙手中取得
_.set('属性与技能.运动技能.奔跑.xp', 37, 40); // 奔跑实战练习`;
const r1 = M.applyUpdate(s, u1, { mutate: false });
assert.strictEqual(r1.applied.length, 6); assert.strictEqual(r1.failed.length, 0); assert.strictEqual(r1.errors.length, 0);
const s1 = S.migrateState(r1.data);
assert.strictEqual(s1['角色信息']['时间'], '4676年07月12日 17:10');
assert.strictEqual(s1['生命状态']['饱食度'], '243.0/250.0');
assert.strictEqual(s1['生命状态']['疲劳度'], '17.0/100.0');
assert.strictEqual(s1['生命状态']['负重状态'], '13.0/35.0 kg');
assert.ok(s1['物品栏'].includes('铁棒 - 生锈的垃圾:1'));
assert.strictEqual(s1['属性与技能']['运动技能']['奔跑'].xp, 40);
const u2 = `_.set('角色信息.时间','4676年07月12日 17:10','4676年07月12日 17:35'); // 追逃与转移耗时
_.set('生命状态.饱食度','243.0/250.0','241.0/250.0'); // 时间流逝
_.set('生命状态.疲劳度','17.0/100.0','22.0/100.0'); // 奔跑与紧张
_.assign('物品栏','铁棍 - 生锈的垃圾:1'); // 拿走灰牙的铁棍
_.set('属性与技能.潜行技能.潜行.xp',0,12); // 贴沟藏身
_.set('属性与技能.运动技能.奔跑.xp',40,58); // 奔跑锻炼
_.set('当前状态效果',["被追击：干瘦食人族在尸体旁察觉气味，正转向洼沟","左臂伤口已凝固，暂不再失血","战斗伤势：左臂受伤、右腿受伤"]); // 状态更新`;
const r2 = M.applyUpdate(s1, u2, { mutate: false });
assert.strictEqual(r2.applied.length, 7); assert.strictEqual(r2.failed.length, 0); assert.strictEqual(r2.errors.length, 0);
const s2 = S.migrateState(r2.data);
assert.strictEqual(s2['角色信息']['时间'], '4676年07月12日 17:35');
assert.strictEqual(s2['生命状态']['饱食度'], '241.0/250.0');
assert.strictEqual(s2['生命状态']['疲劳度'], '22.0/100.0');
assert.strictEqual(s2['属性与技能']['潜行技能']['潜行'].xp, 12);
assert.strictEqual(s2['属性与技能']['运动技能']['奔跑'].xp, 58);
assert.strictEqual(s2['当前状态效果'].length, 3);
assert.ok(s2['物品栏'].some(x => x.startsWith('铁棍 - 生锈的垃圾:')));
assert.strictEqual(s2['物品栏'].filter(x => /^铁[棒棍] - 生锈的垃圾/.test(x)).length, 2, 'two different spelling entries are both preserved by engine (data alias dedupe is not part of MVU set)');
// The state migration passes (skills v2, limbs, profiles) must not roll XP or values back.
assert.strictEqual(S.migrateState(s2)['属性与技能']['运动技能']['奔跑'].xp, 58);

// Recovery/scroll source contracts.
assert.ok(app.includes('if (!updateCommandCount)') && app.includes('系统校验（不是玩家剧情输入）'));
assert.ok(app.includes('aiMsg.mvuRepaired = true') && app.includes('aiMsg.mvuMissing = true') && app.includes('MVU 补全 ') && app.includes('MVU 未更新'));
assert.ok(app.includes('function pageScrollTop()') && app.includes('function scrollPageToBottom()') && app.includes('wasNearBottom') && app.includes("if (viewName === 'story') renderStory('bottom')"));
assert.ok(app.includes('previousScrollTop'));
console.log('MVU PERSISTENCE / RECOVERY / SCROLL SOURCE TESTS PASSED!');
console.log(' - exact 6-command + 7-command blocks from report apply; v2 migration keeps time/hunger/fatigue/xp/effects: OK');
console.log(' - missing-update repair prompt, badges, and scroll-to-bottom/preserve contracts present: OK');
