const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const root = path.join(__dirname, '..');
const D = require(path.join(root, 'js', 'kenshi-combat-data.js'));
const W = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'js', 'kenshi-data.js'), 'utf8'), W);
vm.runInNewContext(fs.readFileSync(path.join(root, 'js', 'kenshi-lorebook-rolebook.js'), 'utf8'), W);
const app = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

// AI-written weapon names with different separators / old quality wording / missing quality number must resolve.
const cases = {
  '铁棒 - 生锈的垃圾': 'iron-club--rusted-junk', '铁棒·生锈的垃圾': 'iron-club--rusted-junk',
  '铁棒 — 生锈的垃圾': 'iron-club--rusted-junk', '铁棒 - 制造者未知': 'iron-club--rusted-junk',
  '铁棒 - 生锈兵刃': 'iron-club--rusting-blade', '铁棒 - 未知': 'iron-club--rusted-junk',
  '野太刀 - 刃行者': 'nodachi--edge-type-2', '野太刀 - 刃行者2型': 'nodachi--edge-type-2',
  '野太刀 · 刃行者 2 型': 'nodachi--edge-type-2', '野太刀 · 骨人铁匠二型': 'nodachi--mk-ii',
  '铁棍-开顿城2': 'iron-stick--catun-no-2', '铁棍 - 开顿废品大师3': 'iron-stick--catun-no-3',
  '圣骑士十字 - 铭刃': 'paladins-cross--meitou', '九环刀 - 改装刀': 'ringed-sabre--refitted-blade',
  '短砍刀 - 改装刀': 'short-cleaver--refitted-blade', '铁棒 - 开顿废品大师': 'iron-club--catun-no-2'
};
for (const [name, id] of Object.entries(cases)) {
  const w = D.getWeapon(name);
  assert.strictEqual(w.missing, false, name + ' should resolve');
  assert.strictEqual(w.id, id, name + ' → ' + id + ', got ' + w.id);
  assert.strictEqual(w.quality, w.grade);
}
const baseOnly = D.getWeapon('铁棒');
assert.strictEqual(baseOnly.missing, false);
assert.strictEqual(baseOnly.fuzzyBaseOnly, true, 'base-only alias falls back to a real weapon record and flags the fuzzy match');
assert.strictEqual(D.getWeapon('完全不存在的武器').missing, true);
assert.strictEqual(D.getArmor('皮革背心 · 赝品').id, 'leather-vest--shoddy');
assert.strictEqual(D.getArmor('轻皮甲 - 赝品').id, 'leather-vest--shoddy');
assert.strictEqual(D.getArmor('武士盔甲—高').id, 'samurai-armour--high');
assert.strictEqual(D.getArmor('武士盔甲').fuzzyBaseOnly, true);
assert.strictEqual(D.getArmor('不存在的护甲'), null);

// Bundled full rolebook: complete narrative/setting corpus from the supplied rolecard, not the old 22-line summary.
const RB = W.window.KENSHI_LOREBOOK_ROLEBOOK;
assert.strictEqual(RB.length, 176);
assert.strictEqual(RB.filter(e => e.enabled).length, 152);
assert.strictEqual(RB.filter(e => e.isHeavyRef).length, 2);
assert.ok(RB.reduce((s, e) => s + e.content.length, 0) > 220000, 'full rolebook text is bundled');
const byName = c => RB.find(e => e.comment === c);
assert.ok(byName('势力格局-三大国家（圣国）').content.length > 3000, 'full faction detail, not a one-sentence summary');
assert.ok(byName('城市-枢纽城').content.length > 2000);
assert.ok(byName('角色 - 奴隶阿飞').content.length > 5000);
assert.ok(byName('废品屋角色').content.length > 5000);
assert.ok(byName('kenshi武器和装备的数据').isHeavyRef && !byName('kenshi武器和装备的数据').enabled, '73k equipment table is included as disabled heavy reference');
assert.strictEqual(byName('种族数据').constant, false, 'race detail is keyword-triggered so it does not starve the budget; concise race core stays always-on');
assert.ok(!RB.some(e => /^MVU变量/.test(e.comment)), 'outdated rolecard technical MVU docs are excluded in favour of current schema rules');
assert.ok(!JSON.stringify(RB).includes('信用点'));
assert.ok(RB.some(e => e.position === 'before_char') && RB.some(e => e.position === 'after_char'));
assert.ok(index.indexOf('js/kenshi-lorebook-rolebook.js') > index.indexOf('js/kenshi-data.js') && index.indexOf('js/kenshi-lorebook-rolebook.js') < index.indexOf('js/app.js'));
assert.ok(app.includes('core.concat(rolebook)') && app.includes('oldConciseDefault'));
assert.ok(app.includes('queryText') && app.includes('qHits * 10000'), 'keyword hits ranked by relevance to current player input');
assert.ok(app.includes('loreBudget: 12000'));
assert.ok(fs.readFileSync(path.join(root, 'js', 'kenshi-presets.js'), 'utf8').includes('loreBudget: 12000'));
console.log('WEAPON LOOKUP + FULL ROLEBOOK TESTS PASSED!');
console.log(' - dash/whitespace/legacy quality aliases resolve to canonical weapon records; unknown names still fail honestly');
console.log(' - 176-entry full rolebook bundled and wired as default (152 enabled + heavy/disabled reference), prompt budget raised after one-time migration');
