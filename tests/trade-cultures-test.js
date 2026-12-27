const assert = require('assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const T = require(path.join(root, 'js', 'kenshi-trade-cultures.js'));
const app = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'css', 'style.css'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const clone = x => JSON.parse(JSON.stringify(x));
const stateAt = loc => ({ '角色信息': { '位置': loc }, '物品栏': ['大麻制剂:2'], '生命状态': { '开币': 100 } });
const names = c => [c.label];
const p = (ctx, item) => T.priceFor(ctx, item);
const c = (ctx, item) => T.contrabandFor(ctx, item);

// 1. Source roster: all 11 cultures and the main file's faction/town users are present.
assert.strictEqual(T.VERSION, 'trade-cultures-0.1-advisory');
assert.strictEqual(Object.keys(T.CULTURES).length, 11);
assert.ok(T.SOURCE.file.lines === 249 && T.SOURCE.file.path.endsWith('贸易文化和物品价格.txt'));
assert.strictEqual(T.resolveContext({}).matchedPlace, false);
assert.strictEqual(T.resolveContext('火星基地不存在').matchedPlace, false);
assert.strictEqual(T.buildPromptContext(stateAt('火星基地不存在')), '', 'unmatched locations do not get guessed trade culture context');
assert.strictEqual(T.formatPercent(1200), '1200%（×12）'); assert.strictEqual(T.formatPercent(350), '350%（×3.5）'); assert.strictEqual(T.formatMultiplier(125), '×1.25');
assert.ok(T.CULTURES.empire.factionUsers.join('|') === '联合城|商人行会|帝国平民');
assert.ok(T.CULTURES.sheks || T.CULTURES.shek.factionUsers.join('|') === '沙克王国');
assert.ok(Object.keys(T.CULTURES).every(id => T.CULTURES[id].id === id && T.CULTURES[id].label));

// 2. Faction-only culture: 恒城 (United Cities / Empire) — 大麻制剂 1200%, contraband, base 144 -> 1728.
let ctx = T.resolveContext(stateAt('恒城'));
assert.strictEqual(ctx.matchedPlace, true); assert.strictEqual(ctx.townName, '恒城'); assert.strictEqual(ctx.ownerFaction, '联合城');
assert.strictEqual(ctx.townCulture, null); assert.strictEqual(ctx.factionCulture.id, 'empire');
assert.ok(p(ctx, '大麻制剂').percent === 1200 && p(ctx, '大麻制剂').layer === 'faction');
assert.strictEqual(p(ctx, '血色朗姆酒').percent, 400); assert.strictEqual(p(ctx, '大麻').percent, 400); assert.strictEqual(p(ctx, '清酒').percent, 150);
assert.strictEqual(c(ctx, '大麻制剂').listed, true); assert.strictEqual(c(ctx, '血色朗姆酒').listed, true); assert.strictEqual(c(ctx, '大麻').listed, true); assert.strictEqual(c(ctx, '清酒').listed, false);
assert.strictEqual(p(ctx, '铁板').percent, null, 'unlisted goods are not automatically given a modifier');
assert.strictEqual(p(ctx, '不存在的货品').status, 'not-listed');
assert.strictEqual(T.quote(ctx, '大麻制剂', stateAt('恒城')).adjustedValue, 1728);
assert.strictEqual(T.quote(ctx, '大麻制剂', stateAt('恒城')).baseValue, 144);
assert.ok(T.quote(ctx, '大麻制剂', stateAt('恒城')).readOnly);
const before = stateAt('恒城'); const snap = clone(before); T.quote(T.resolveContext(before), '大麻制剂', before); assert.deepStrictEqual(before, snap, 'read-only advisory never mutates state/cats/inventory');

// 3. Town + faction: 科隆斯城 town=Empire Southwest, owner=United Cities (Empire). Town price wins same item; faction fills other items and supplies contraband.
ctx = T.resolveContext(stateAt('钩子海滨 - 科隆斯城'));
assert.strictEqual(ctx.townName, '科隆斯城'); assert.strictEqual(ctx.ownerFaction, '联合城');
assert.strictEqual(ctx.townCulture.id, 'empireSouthwest'); assert.strictEqual(ctx.factionCulture.id, 'empire');
assert.strictEqual(p(ctx, '大麻制剂').percent, 500); assert.strictEqual(p(ctx, '大麻制剂').layer, 'town');
assert.strictEqual(p(ctx, '大麻').percent, 300); assert.strictEqual(p(ctx, '大麻').layer, 'town');
assert.strictEqual(p(ctx, '血色朗姆酒').percent, 400); assert.strictEqual(p(ctx, '血色朗姆酒').layer, 'faction', 'unlisted-in-town item falls back to faction price');
assert.strictEqual(p(ctx, '清酒').percent, 150); assert.strictEqual(c(ctx, '大麻制剂').listed, true, 'southwest town still uses Empire contraband');
assert.strictEqual(c(ctx, '血色朗姆酒').listed, true); assert.strictEqual(c(ctx, '大麻').listed, true);
assert.strictEqual(T.quote(ctx, '大麻制剂', stateAt('钩子海滨 - 科隆斯城')).adjustedValue, 720);
const priced = T.effectivePrices(ctx); assert.strictEqual(priced['大麻制剂'].percent, 500); assert.strictEqual(priced['血色朗姆酒'].percent, 400); assert.strictEqual(priced['大麻'].percent, 300);

// 4. Same town culture but different owner: 洼地泻湖镇 (Tech Hunters / Empire Lawless) => 5x hashish legally.
ctx = T.resolveContext(stateAt('洼地泻湖镇'));
assert.strictEqual(ctx.townCulture.id, 'empireSouthwest'); assert.strictEqual(ctx.factionCulture.id, 'empireLawless');
assert.strictEqual(p(ctx, '大麻制剂').percent, 500); assert.strictEqual(c(ctx, '大麻制剂').listed, false); assert.strictEqual(c(ctx, '大麻制剂').status, 'not-listed'); assert.strictEqual(T.contrabandHint(ctx).status, 'reported-none'); assert.deepStrictEqual(T.contrabandHint(ctx).items, []);
assert.strictEqual(p(ctx, '血色朗姆酒').percent, null, 'lawless owner has no listed price fallback'); assert.strictEqual(p(ctx, '大麻').percent, 300); assert.strictEqual(T.quote(ctx, '大麻制剂', stateAt('洼地泻湖镇')).adjustedValue, 720);
assert.strictEqual(T.contrabandFor(ctx, '大麻').listed, false);

// 5. Town culture only modifies prices: 螃蟹镇 (Southeast) has no price list / no faction culture => inert, no fake modifiers or contraband.
ctx = T.resolveContext(stateAt('螃蟹镇'));
assert.strictEqual(ctx.townCulture.id, 'southeast'); assert.strictEqual(ctx.factionCulture, null); assert.strictEqual(ctx.townCulture.priceStatus, 'reported-none');
assert.strictEqual(Object.keys(T.effectivePrices(ctx)).length, 0); assert.strictEqual(p(ctx, '大麻制剂').percent, null); assert.strictEqual(T.contrabandHint(ctx).status, 'no-culture');
let txt = T.buildPromptContext(stateAt('螃蟹镇')); assert.ok(txt.includes('城镇价格文化：东南方') && txt.includes('已收录的价格倍率：无可用条目') && txt.includes('控制派系规则文化：未列入已知贸易文化')); assert.ok(!txt.includes('大麻制剂：500%'));

// 6. Occupation override: anti-slavers take 商人刃 -> town's Empire 1200% price remains, faction lawless ends hashish contraband.
ctx = T.resolveContext(stateAt('恒 - 商人刃'), { ownerFaction: '反蓄奴者', ownerOverridden: true });
assert.strictEqual(ctx.townCulture.id, 'empire'); assert.strictEqual(ctx.factionCulture.id, 'empireLawless');
assert.strictEqual(p(ctx, '大麻制剂').percent, 1200); assert.strictEqual(p(ctx, '大麻制剂').layer, 'town'); assert.strictEqual(c(ctx, '大麻制剂').listed, false); assert.strictEqual(c(ctx, '大麻制剂').status, 'not-listed'); assert.ok(ctx.warnings.some(w => w.includes('剧情覆盖')));
// Without override the merchant guild's own town history gives Empire price and Empire law.
ctx = T.resolveContext(stateAt('恒 - 商人刃')); assert.strictEqual(ctx.townCulture.id, 'empire'); assert.strictEqual(ctx.factionCulture.id, 'empire'); assert.strictEqual(c(ctx, '大麻制剂').listed, true);

// 7. Unknown vs verified-none vs ambiguity must not be collapsed.
ctx = T.resolveContext(stateAt('异教镇'));
assert.strictEqual(ctx.townCulture, null); assert.strictEqual(ctx.townCandidates.length, 2); assert.ok(ctx.townCandidates.map(x => x.id).includes('empireSouthwest') && ctx.townCandidates.map(x => x.id).includes('southeast')); assert.ok(ctx.warnings.some(w => w.includes('多个价格文化'))); assert.strictEqual(p(ctx, '大麻制剂').percent, null);
ctx = T.resolveContext(stateAt('旧控制塔')); assert.strictEqual(ctx.townCulture.id, 'skeleton'); assert.strictEqual(ctx.townCulture.priceStatus, 'unknown'); assert.strictEqual(T.contrabandHint(ctx).status, 'reported-none', 'restrictions from scavenger faction (lawless), not from town-only skeleton culture');
txt = T.buildPromptContext(stateAt('旧控制塔')); assert.ok(txt.includes('已收录的价格倍率：无可用条目（价格资料未知）') && txt.includes('控制派系规则文化：没有法律的帝国'));
ctx = T.resolveContext('x', { townName: '无此城', ownerFaction: '古代遗迹' }); assert.strictEqual(ctx.factionCulture.id, 'ashlands'); assert.strictEqual(ctx.priceStatus, 'unknown'); assert.strictEqual(c(ctx, '大麻制剂').status, 'unknown');
// 8. No trade culture: Hub/Mongrel are not assigned; prompt says standard/no known and invents nothing.
for (const loc of ['边境之地 - 枢纽城', '雾岛 - 蒙格勒']) { ctx = T.resolveContext(stateAt(loc)); assert.strictEqual(ctx.townCulture, null); assert.strictEqual(ctx.factionCulture, null); assert.strictEqual(ctx.priceStatus, 'no-culture'); assert.strictEqual(p(ctx, '大麻制剂').percent, null); assert.strictEqual(T.contrabandHint(ctx).status, 'no-culture'); }
txt = T.buildPromptContext(stateAt('边境之地 - 枢纽城')); assert.ok(txt.includes('未列入已知贸易文化') && txt.includes('仍未接入本地规则的项目'));

// 9. AI prompt context has read-only boundary and concrete known values/unknown caveats.
txt = T.buildPromptContext(stateAt('钩子海滨 - 科隆斯城'));
for (const need of ['# 本地行情 · 贸易文化（只读提示，不是交易结算）', '城镇价格文化：西南覆盖的帝国', '控制派系规则文化：帝国', '大麻制剂：500%（×5，来自城镇文化）', '大麻：300%（×3，来自城镇文化）', '血色朗姆酒：400%（×4，来自派系文化）', '违禁品（按控制派系文化）：大麻制剂、血色朗姆酒、大麻', '你只负责叙事', '仍未接入本地规则的项目', '不要编造缺失的官方倍率或违禁清单']) assert.ok(txt.includes(need), 'prompt missing: ' + need);
assert.ok(txt.length < 2800, 'trade context stays compact: ' + txt.length);

// 10. UI/static contract: advisory in location page, AI prompt injection, read-only note, no button that executes a sale.
for (const token of ['window.KenshiTradeCultures', 'function renderTradeAdvisory', '当地行情 · 贸易文化', '只读提示 · 不结算', '本卡不会直接扣开币、改物品栏或改存档', 'trade-price-chip', 'trade-contra-chip', 'var tradeAdvisoryHtml = renderTradeAdvisory(s)', 'KenshiTradeCultures.buildPromptContext(stat)', 'worldContext.meta.tradeCulture = true']) assert.ok(app.includes(token), 'app integration missing: ' + token);
assert.ok(css.includes('.trade-advisory') && css.includes('.trade-price-chip') && css.includes('.trade-contra-chip'));
assert.ok(html.indexOf('js/kenshi-world-data.js') < html.indexOf('js/kenshi-trade-cultures.js') && html.indexOf('js/kenshi-item-meta.js') < html.indexOf('js/kenshi-trade-cultures.js') && html.indexOf('js/kenshi-trade-cultures.js') < html.indexOf('js/app.js'));
assert.ok(!app.includes('executeTrade') && !app.includes('tradeCultures.execute'), 'this phase has no trade execution handler');
console.log('READ-ONLY TRADE CULTURE ADVISORY TESTS PASSED!');
console.log(' - 11 cultures roster; 恒城 Empire 1200% hashish contraband; 科隆斯城 town 500% price + Empire ban; 洼地泻湖镇 500% legal via Tech Hunters; 商人刃 occupation keeps 1200% but removes ban; unknown/ambiguous/no-culture preserved');
console.log(' - price quote 144→1728/720 read-only, no state mutation; prompt limits and UI card wired; this advisory module stays read-only while real buying/selling is handled by KenshiMerchants');
