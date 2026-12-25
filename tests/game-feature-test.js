const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');
const ctx = { window: {}, globalThis: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'js', 'kenshi-data.js'), 'utf8'), ctx);
const W = ctx.window;

// Title page entry point and menu order.
assert.ok(html.includes('id="startScreen"') && html.includes('<h1 class="start-title">kenshi大陆</h1>'));
const mainLabels = [...html.matchAll(/class="start-btn-label">([^<]+)</g)].map(m => m[1]);
assert.deepStrictEqual(mainLabels, ['开始游戏', '新的游戏', '读取存档', '设置']);
assert.ok(html.includes('id="creationScreen"') && html.includes('id="creationOpeningGrid"'));
assert.ok(!html.includes('id="stOpeningModal"'), 'old opening modal must be gone');
assert.ok(html.indexOf('id="startContinueBtn"') < html.indexOf('id="creationScreen"'));
assert.ok(html.includes('id="creationOpeningStep"') && html.includes('id="creationProfileStep"') && app.includes('creationNextBtn'));
assert.ok(html.includes('id="creationRaceCategories"') && html.includes('id="creationRaceBranches"') && html.includes('id="creationRaceInfo"'));
assert.ok(html.includes('<input type="hidden" id="creationRace"') && !html.includes('<select class="form-select" id="creationRace"'));
assert.ok(app.includes('goCreationProfile: function()') && app.includes('selectRaceCategory: function(catId)') && app.includes('selectRaceBranch: function(race)') && app.includes('renderRaceInfo: function()'));

// Map button directly after social nav; map page uses state; worldbook UI renamed and details shown.
const socialNav = html.indexOf('data-view="social"');
const mapNav = html.indexOf('data-view="map"');
assert.ok(socialNav > 0 && mapNav > socialNav && html.indexOf('</nav>', socialNav) > mapNav);
assert.ok(html.includes('id="view-map"') && html.includes('id="mapContent"'));
assert.ok(html.includes('onclick="ST.ui.importWorldbook()"') && html.includes('>导入世界书<'));
assert.ok(!html.includes('导入角色卡'));
assert.ok(app.includes('importWorldbookJson') && app.includes('secondaryKeys') && app.includes('selectiveLogic'));
assert.ok(app.includes('lore-content-preview') && app.includes('lore-key'));
assert.ok(html.includes('开币') && !html.includes('信用点'));

// Currency canonical rename in static data and prompt contract.
assert.ok(W.KENSHI_INITVAR_YAML.includes('开币: 100') && !W.KENSHI_INITVAR_YAML.includes('信用点'));
assert.ok(!JSON.stringify(W.KENSHI_OPENINGS).includes('信用点'));
assert.ok(!JSON.stringify(W.KENSHI_LOREBOOK_ENTRIES).includes('信用点'));
assert.ok(!W.KENSHI_MVU_RULES.includes('信用点') && W.KENSHI_MVU_RULES.includes('开币（Cats）'));
assert.ok(W.KENSHI_MVU_RULES.includes("'生命状态.开币'"));
assert.ok(W.KENSHI_OPENINGS.every(o => Object.keys(o.overrides).filter(k => k.includes('生命状态.')).every(k => k !== '生命状态.信用点')));

// Character creation race constraints + companion positions for map.
assert.strictEqual(W.KENSHI_PLAYABLE_RACES.length, 7);
assert.deepStrictEqual(Array.from(W.KENSHI_OPENING_RACE_RULES.holy_citizen), ['绿原之子', '焦土之子']);
assert.deepStrictEqual(Array.from(W.KENSHI_OPENING_RACE_RULES.slave), ['绿原之子', '焦土之子', '沙克族', '蜂巢族王子', '蜂巢族兵蜂', '蜂巢族工蜂']);
assert.ok(!W.KENSHI_OPENING_RACE_RULES.hiver_exile.includes('骨人'));
const trader = W.KENSHI_OPENINGS.find(o => o.id === 'trader');
const dog = W.KENSHI_OPENINGS.find(o => o.id === 'guy_with_dog');
assert.ok(Array.isArray(trader.overrides['人际关系']) && trader.overrides['人际关系'][0].位置);
assert.ok(dog.overrides['人际关系'][0].位置.includes('巴斯特'));
assert.ok(W.KENSHI_MVU_RULES.includes('地图页会显示') && W.KENSHI_MVU_RULES.includes('人际关系[*].位置'));

// Two-step creation: four coarse race categories, branches and rich race dossiers.
assert.deepStrictEqual(Array.from(W.KENSHI_RACE_CATEGORIES, c => c.name), ['人类', '沙克族', '蜂巢族', '骨人']);
assert.deepStrictEqual(Array.from(W.KENSHI_RACE_CATEGORIES[0].branches), ['绿原之子', '焦土之子']);
assert.deepStrictEqual(Array.from(W.KENSHI_RACE_CATEGORIES[2].branches), ['蜂巢族王子', '蜂巢族兵蜂', '蜂巢族工蜂']);
assert.strictEqual(W.KENSHI_RACE_CATEGORIES[1].branches.length, 1);
assert.strictEqual(W.KENSHI_RACE_CATEGORIES[3].branches.length, 1);
for (const r of W.KENSHI_CODEX.races) {
  assert.ok(r.value && r.category && r.detail && r.detail.length > 40, 'race dossier for ' + r.value);
  assert.ok(W.KENSHI_PLAYABLE_RACES.includes(r.value));
  assert.ok(r.limbHp !== undefined && r.hunger && r.heal && r.traits);
  assert.ok(r.limbHpSummary && r.limbHpParts && Object.keys(r.limbHpParts).length === 7, 'per-part HP table for ' + r.value);
}
const raceByName = value => W.KENSHI_CODEX.races.find(r => r.value === value);
assert.deepStrictEqual(Object.values(raceByName('蜂巢族兵蜂').limbHpParts), [200, 100, 100, 100, 100, 100, 100]);
assert.deepStrictEqual(Object.values(raceByName('蜂巢族工蜂').limbHpParts), [125, 75, 75, 75, 75, 75, 75]);
assert.strictEqual(raceByName('沙克族').limbHpParts['头部'], 125);
assert.strictEqual(raceByName('沙克族').heal, '0.8x');
assert.deepStrictEqual(Object.values(raceByName('骨人').limbHpParts), [200, 200, 200, 200, 200, 200, 200]);
const hives = W.KENSHI_CODEX.races.filter(r => r.category === '蜂巢族');
assert.strictEqual(hives.length, 3);
for (const r of hives) {
  assert.ok(r.traits.includes('肮脏生肉') && r.detail.includes('肮脏的生肉'), r.value + ' can eat raw and dirty raw meat');
  assert.ok(!r.detail.includes('信息素') && !r.detail.includes('费洛蒙'), r.value + ' has no pheromone-decay penalty');
}
assert.ok(W.KENSHI_MVU_RULES.includes('蜂巢族可吃生肉') && W.KENSHI_MVU_RULES.includes('肮脏的生肉') && W.KENSHI_MVU_RULES.includes('不要默认施加食物中毒'));
assert.ok(!W.KENSHI_MVU_RULES.includes('信息素') && !W.KENSHI_MVU_RULES.includes('费洛蒙'));
assert.ok(W.KENSHI_LOREBOOK_ENTRIES.find(e => e.id === 0).content.includes('可吃生肉甚至肮脏生肉'));
assert.ok(!W.KENSHI_OPENINGS.find(o => o.id === 'hiver_exile').greeting.match(/信息素|费洛蒙/));
const skeletonInfo = W.KENSHI_CODEX.races.find(r => r.value === '骨人');
assert.ok(skeletonInfo.traits.includes('不会饥饿或疲劳') && skeletonInfo.detail.includes('也不会累积疲劳'));
assert.ok(W.KENSHI_MVU_RULES.includes('仅非骨人会随时间下降') && W.KENSHI_MVU_RULES.includes('仅非骨人会随清醒活动增加'));
assert.ok(W.KENSHI_MVU_RULES.includes('骨人不受饥饿与疲劳影响') && W.KENSHI_MVU_RULES.includes('饱食度始终保持 "250.0/250.0"') && W.KENSHI_MVU_RULES.includes('疲劳度始终保持 "0.0/100.0"'));
assert.ok(W.KENSHI_LOREBOOK_ENTRIES.find(e => e.id === 0).content.includes('不饥饿也不会疲劳'));
assert.ok(app.includes('function normalizeSkeletonMetabolism(') && app.includes('normalizeSkeletonMetabolism(base)') && app.includes("character.race === '骨人'"));
assert.ok(app.includes('无需进食（骨人不会饥饿）') && app.includes('不会疲劳（骨人）'));

// Migration hooks exist for old saves/worldbooks.
assert.ok(app.includes("k === '信用点' ? '开币' : k"));
assert.ok(app.includes("value.replace(/信用点/g, '开币（Cats）')"));

// Opening data corrections checked against the supplied wiki text.
assert.ok(W.KENSHI_OPENINGS.every(o => o.overrides._allStats1 === true), 'every opening starts with all stats at 1');
assert.ok(W.KENSHI_OPENINGS.every(o => o.englishName && o.playStyle && Array.isArray(o.initialCharacters) && o.initialCharacters.length));
assert.ok(!W.KENSHI_INITVAR_YAML.includes('蜂巢族:'), 'base character does not inherit a stray Hive +30 relation');
assert.ok(W.KENSHI_MVU_RULES.includes('阵营声望初始为 {}') && !W.KENSHI_MVU_RULES.includes('初始蜂巢族 value30'));
const byId = id => W.KENSHI_OPENINGS.find(o => o.id === id);
assert.strictEqual(byId('wanderer').overrides['装备状态.武器.主武器'], '铁棒 - 制造者未知');
assert.deepStrictEqual(Array.from(byId('wanderer').overrides['物品栏']), []);
assert.ok(byId('holy_sword').overrides._allStats1 && byId('holy_sword').overrides['装备状态.武器.主武器'].includes('野太刀'));
const hunter = byId('cannibal_hunter');
assert.ok(hunter.overrides._allStats1 && hunter.overrides['装备状态.武器.主武器'] === '九环刀 - 古人制造');
assert.ok(!hunter.overrides['属性与技能.潜行技能.潜行'], 'the combat-5 starter does not also own the companion stealth-20');
assert.ok(hunter.overrides['人际关系'].some(r => r['姓名'] === '老练的冒险家'));
assert.ok(hunter.overrides['物品栏'].includes('标准急救包:2') && hunter.overrides['物品栏'].includes('夹板包:1'));
const slave = byId('slave');
assert.ok(slave.overrides['人际关系'].some(r => r['姓名'] === '另一名奴隶'));
assert.ok(!slave.overrides['任务与声望.阵营声望.圣国'], 'slave start has no listed faction relation');
const holyCitizen = byId('holy_citizen');
assert.ok(holyCitizen.overrides._allStats1 && holyCitizen.overrides['装备状态.武器.主武器'] === '铁棒 - 制造者未知');
assert.deepStrictEqual(Array.from(holyCitizen.overrides['物品栏']), ['《圣火》:1']);
assert.ok(byId('empire_citizen').overrides['装备状态.武器.主武器'] === '铁棒 - 制造者未知');
assert.ok(byId('guy_with_dog').overrides['装备状态.武器.主武器'] === '铁棍 - 制造者未知');
assert.ok(byId('guy_with_dog').overrides['人际关系'][0]['描述'].includes('状态乘数 0'));
assert.ok(byId('rock_bottom').overrides['生命状态.身体状态'].includes('左臂截肢'));
assert.deepStrictEqual(Object.keys(byId('son_of_captain').overrides).filter(k => k.startsWith('任务与声望.阵营声望.')).sort(), ['任务与声望.阵营声望.联合城', '任务与声望.阵营声望.圣国'].sort());

// Official Freedom Seekers is added as the 12th official start; the custom SSS challenge stays as a 13th.
assert.strictEqual(W.KENSHI_OPENINGS.length, 13);
const freedom = byId('freedom_seekers');
assert.ok(freedom && freedom.id === 'freedom_seekers' && freedom.title === '自由探索者' && freedom.englishName === 'The Freedom Seekers');
assert.ok(W.KENSHI_OPENINGS[11].id === 'freedom_seekers' && W.KENSHI_OPENINGS[12].id === 'mortal_god');
assert.strictEqual(freedom.overrides['生命状态.开币'], 4000);
assert.strictEqual(freedom.overrides._allStats1, true);
assert.ok(freedom.overrides['物品栏'].includes('建筑材料:20') && freedom.overrides['物品栏'].includes('铁板:20') && freedom.overrides['物品栏'].includes('麦秸:10'));
assert.strictEqual(freedom.overrides['人际关系'].length, 5);
const fsItems = freedom.overrides['人际关系'].map(r => r['姓名']);
assert.ok(fsItems.includes('老兵') && fsItems.includes('带蓝图的拓荒者'));
assert.ok(freedom.overrides['人际关系'].find(r => r['姓名'] === '老兵')['描述'].includes('20,000'));
assert.ok(freedom.initialTech.includes('freedom seekers') && freedom.initialTech.includes('_Low Start'));
assert.ok(freedom.techUnlocks.includes('风暴屋') && freedom.techUnlocks.includes('小麦农场 S'));
assert.ok(html.includes('12 条官方命运线 + 1 条特殊挑战，共 13 个开局'));
assert.ok(app.includes('function equipWeaponInState(') && app.includes('function unequipWeaponInState(') && app.includes('function equipArmorInState(') && app.includes('function unequipArmorInState('));
assert.ok(app.includes('equipWeaponFromInventory') && app.includes('unequipWeapon') && app.includes('equipArmorFromInventory') && app.includes('unequipArmor'));
assert.ok(app.includes('limbHpParts') && W.KENSHI_MVU_RULES.includes('蜂巢族兵蜂头部 200') && W.KENSHI_MVU_RULES.includes('玩家可以在「生存状态 / 属性与背包」界面直接卸下或装备'));
console.log('GAME FEATURE TESTS PASSED!');
console.log(' - title page four-entry menu and creation entry: OK');
console.log(' - two-page creation: opening detail first, standalone profile page second: OK');
console.log(' - 4 race categories → branches → detailed race dossier: OK');
console.log(' - character race catalogs + location-bearing NPC companions: OK');
console.log(' - 开币（Cats） canonical variable and legacy migration hooks: OK');
console.log(' - SillyTavern-style worldbook UI fields + import/export engine hooks: OK');
