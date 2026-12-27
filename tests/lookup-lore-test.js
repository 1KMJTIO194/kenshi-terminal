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
for (const id of ['nodachi--edge-type-1', 'nodachi--edge-type-2', 'nodachi--edge-type-3', 'katana--catun-no-1', 'katana--catun-no-2', 'katana--catun-no-3']) {
  const w = D.getWeapon(id);
  assert.strictEqual(w.missing, false);
  assert.strictEqual(w.id, id);
}
assert.ok(app.includes('OPENING_WEAPON_ROLLS') && app.includes("nodachi--edge-type-1") && app.includes("katana--catun-no-1"), 'official equal-odds weapon-quality rolls are wired into new-game construction');

// Bundled full rolebook: complete narrative/setting corpus from the supplied rolecard, not the old 22-line summary.
const RB = W.window.KENSHI_LOREBOOK_ROLEBOOK;
assert.strictEqual(RB.length, 176);
assert.strictEqual(RB.filter(e => e.enabled).length, 152);
assert.strictEqual(RB.filter(e => e.isHeavyRef).length, 2);
assert.strictEqual(W.window.KENSHI_LOREBOOK_ROLEBOOK_VERSION, 'rolebook-full-v2-177-recursion');
assert.strictEqual(RB.filter(e => e.excludeRecursion).length, 147, 'rolecard exclude_recursion flags preserved');
assert.strictEqual(RB.filter(e => e.preventRecursion).length, 155, 'rolecard prevent_recursion flags preserved');
assert.strictEqual(RB.filter(e => e.delayUntilRecursion).length, 0);
assert.strictEqual(RB.find(e => e.comment === '物品-假肢').excludeRecursion, true);
assert.strictEqual(RB.find(e => e.comment === 'kenshi武器和装备的数据').preventRecursion, true);
assert.strictEqual(RB.find(e => e.comment === '种族数据').excludeRecursion, false);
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
assert.ok(app.includes("boolFlag('excludeRecursion', 'exclude_recursion')") && app.includes("boolFlag('preventRecursion', 'prevent_recursion')") && app.includes("boolFlag('delayUntilRecursion', 'delay_until_recursion')"), 'worldbook importer reads both normalized and ST extension recursion fields');
assert.ok(app.includes('if (re.excludeRecursion) continue;') && app.includes('if (tryAdd(e) && !e.preventRecursion) extraText') && app.includes('!keywordHits[ki].entry.preventRecursion') && app.includes('!e.delayUntilRecursion && activatedByKeywords'), 'lore matcher honors exclude/prevent/delay recursion flags');
assert.ok(app.includes('excludeRecursion: !!e.excludeRecursion') && app.includes('exclude_recursion: !!e.excludeRecursion'), 'worldbook export includes recursion flags');
assert.ok(app.includes('updateLoreEntrySetting') && app.includes('rememberLoreDetailState') && app.includes('lore-settings-toggles') && app.includes('不可递归（不会被其他条目激活）') && app.includes('阻止进一步递归'), 'lorebook expanded settings can persist recursion flags');
assert.ok(!app.includes('lore-recursion-line') && !app.includes('lore-flag-chip'), 'collapsed row stays clean: recursion flags live only in expanded settings');
assert.ok(app.includes('needsBundledRefresh') && app.includes('contentVersion !== rolebookVersion'), 'saved bundled lorebook refreshes from v1 entries to v2 recursion-aware bundle');
assert.ok(app.includes('loreBudget: 12000'));
assert.ok(fs.readFileSync(path.join(root, 'js', 'kenshi-presets.js'), 'utf8').includes('loreBudget: 12000'));
const rules = W.window.KENSHI_MVU_RULES;
assert.ok(rules.includes('允许溢出（例如 −103）') && rules.includes('严格低于 −max') && rules.includes('恰好 −max 尚未死'), 'MVU prompt teaches strict below -max overflow thresholds');
assert.ok(rules.includes('≤ −(10 + 0.75×角色韧性)') && rules.includes('−10/−28.75/−47.5/−66.25/−85'), 'MVU prompt contains toughness-based collapse thresholds');
assert.ok(rules.includes('只有四肢部位的 value 严格低于 −max') && rules.includes('普通0、恰好−max、负值但未低于−max的天然肢体不能装'), 'MVU prompt uses strict prosthetic eligibility');
assert.ok(!rules.includes('≤0残废') && !rules.includes('归零进入濒死/昏迷') && !rules.includes('value=0（肢体缺失/残废）时'), 'old zero-HP/disabled instructions are gone from the prompt');
console.log('WEAPON LOOKUP + FULL ROLEBOOK TESTS PASSED!');
console.log(' - dash/whitespace/legacy quality aliases resolve to canonical weapon records; unknown names still fail honestly');
console.log(' - 176-entry full rolebook bundled and wired as default (152 enabled + heavy/disabled reference), prompt budget raised after one-time migration');
