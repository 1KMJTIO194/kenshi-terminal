// v0.116: Kenshi Wiki major-town reference data (KenshiTownData) and TownProfiles integration.
// Source: kenshi.fandom.com Major Towns + individual town pages, fetched 2027-01-01.
const assert = require('assert');
const path = require('path');
const root = path.join(__dirname, '..');
const TD = require(path.join(root, 'js', 'kenshi-town-data.js'));
const TP = require(path.join(root, 'js', 'kenshi-town-profiles.js'));
const WD = require(path.join(root, 'js', 'kenshi-world-data.js'));
const clone = x => JSON.parse(JSON.stringify(x));

function base(location) {
  return {
    '角色信息': { '种族': '绿原之子', '位置': location, '时间': '4676年07月12日 10:00' },
    '生命状态': { '开币': 100 },
    '物品栏': []
  };
}
const town = name => TD.byName(name);
const bld = (name, nameEn) => {
  const t = town(name);
  assert.ok(t, 'town exists: ' + name);
  return t.buildings.find(b => b.nameEn === nameEn);
};

// ---- 1. Archive shape & alignment with WorldData major towns --------------------------------
assert.strictEqual(TD.VERSION, 'town-data-0.1');
assert.ok(TD.SOURCE && TD.SOURCE.wiki === 'Kenshi Wiki (Fandom)' && TD.SOURCE.fetchedAt === '2027-01-01');
assert.strictEqual(TD.names().length, 27);
const majors = WD.PLACES.filter(p => p.type === 2).map(p => p.name.zh).sort();
assert.deepStrictEqual(TD.names().slice().sort(), majors, 'town reference covers exactly the 27 major towns from WorldData');
for (const name of TD.names()) {
  const t = town(name);
  const place = WD.PLACES.find(p => p.type === 2 && p.name.zh === name);
  assert.ok(place, 'place exists in WorldData: ' + name);
  assert.strictEqual(t.name, name);
  assert.ok(t.englishName && t.englishName.length >= 3, name + ' has an English name');
  assert.strictEqual(t.faction, place.faction.zh, name + ' faction matches WorldData');
  assert.ok(t.factionEnglish && t.factionEnglish.length >= 3, name + ' has an English faction');
  assert.ok(t.region && t.region.length >= 2, name + ' has a Chinese region');
  assert.ok(t.regionEnglish && t.regionEnglish.length >= 3, name + ' has an English region');
  assert.ok(typeof t.description === 'string' && t.description.length >= 18, name + ' has a Chinese description');
  assert.ok(t.source.indexOf('https://kenshi.fandom.com/wiki/') === 0, name + ' records its wiki source');
  assert.ok(Array.isArray(t.buildings), name + ' buildings is an array');
  for (const b of t.buildings) {
    assert.ok(b.name && b.nameEn, name + ' building has zh/en names');
    assert.ok(Number.isInteger(b.count) && b.count >= 1, name + ' building count is a positive integer');
  }
}

// ---- 2. Spot-check the wiki "Buildings and Shops" lists -------------------------------------
assert.strictEqual(bld('阿德马克', 'Bar').count, 2);
assert.strictEqual(bld('阿德马克', 'Police Station').count, 3);
assert.ok(bld('阿德马克', 'Thieves Guild') && bld('阿德马克', 'Faction HQ') && bld('阿德马克', 'Armour Shop') && bld('阿德马克', 'Weapon Shop') && bld('阿德马克', 'General Shop') && bld('阿德马克', 'Travel Gear'));
assert.strictEqual(town('阿德马克').buildings.length, 8);
assert.strictEqual(town('斯昆镇').buildings.length, 6);
assert.ok(!town('斯昆镇').buildings.some(b => b.nameEn === 'Thieves Guild'), 'Squin has no Thieves Guild in the wiki list');
assert.strictEqual(bld('坏牙镇', 'Bar').count, 3);
assert.strictEqual(bld('坏牙镇', 'Barracks').count, 2);
assert.ok(bld('坏牙镇', 'Temple') && bld('坏牙镇', 'Armory') && bld('坏牙镇', 'Bakery') && bld('坏牙镇', 'Well III'));
assert.strictEqual(bld('水泡山丘', 'Bar').count, 3);
assert.strictEqual(bld('水泡山丘', 'Temple').count, 2);
assert.strictEqual(bld('水泡山丘', 'Barracks').count, 2);
assert.ok(bld('水泡山丘', 'Throne') && bld('水泡山丘', 'Boot Shop') && bld('水泡山丘', 'Headgear Shop') && bld('水泡山丘', 'Mechanical Shop'));
assert.ok(bld('赫夫特城', 'Thieves Guild') && bld('赫夫特城', 'Robotics Workshop') && bld('赫夫特城', "Tengu's Palace"));
assert.strictEqual(bld('赫夫特城', 'Armory (Heft Armory)').name, '军械库');
assert.strictEqual(bld('赫夫特城', 'Bar').count, 2);
assert.ok(bld('恒城', 'Thieves Guild') && bld('恒城', 'Robotics Workshop'));
assert.strictEqual(bld('恒城', 'Bar').count, 2);
assert.strictEqual(bld('世界尽头', 'Adventurer Bar/Waystation').count, 4);
assert.strictEqual(bld('世界尽头', 'Hydroponics').count, 2);
assert.ok(bld('世界尽头', 'Science HQ'));
assert.strictEqual(town('枢纽城').buildings.length, 3);
assert.ok(bld('枢纽城', 'Black Market Bar') && bld('枢纽城', 'Thieves Guild') && bld('枢纽城', 'Small Shack (Residential)'));
assert.ok(bld('黑色沙漠城', 'Robotics Shop') && bld('黑色沙漠城', 'Bar') && bld('黑色沙漠城', 'Armory') && bld('黑色沙漠城', 'Large Storage'));
assert.strictEqual(bld('黑色沙漠城', 'Metal Wallhouse (Skeleton Storage)').count, 7);
assert.ok(bld('南部蜂巢族', 'Hive Throne'));
assert.strictEqual(bld('南部蜂巢族', 'Hive Commune Hut').count, 5);
assert.ok(bld('鲨鱼村', 'Blackshifter Casino Bar') && bld('鲨鱼村', 'The Dancing Skeleton').unique === true);
assert.strictEqual(bld('鲨鱼村', 'Hemp Farm (L)').count, 6);
assert.strictEqual(bld('蒙格勒', 'Mongrel Bar').count, 3);
assert.strictEqual(bld('蒙格勒', 'Corpse Furnace').count, 8);
assert.strictEqual(bld('蒙格勒', 'Shinobi Thieves Watchtower').name, '盗贼塔');
assert.ok(bld('泉眼镇', 'Swamp Dome (Faction HQ Cages)').unique === true);
assert.strictEqual(bld('泉眼镇', 'Hydroponics').count, 2);
assert.strictEqual(bld('洼地泻湖镇', 'Flats Lagoon Bar').count, 2);
assert.strictEqual(bld('洼地泻湖镇', 'Battery Station').count, 2);
assert.strictEqual(bld('哀矿镇', 'Ore Processor').count, 5);
assert.strictEqual(bld('小巴泰镇', 'Sho-Battai Headgear Shop').name, '头部装备商店');
assert.ok(bld('小巴泰镇', 'Sho-Battai Headgear Shop') && bld('小巴泰镇', 'Thieves Guild') && bld('小巴泰镇', 'Slave Markets'));
for (const ruin of ['食人族之都', '卡特龙流亡者', '鱼岛']) {
  assert.deepStrictEqual(town(ruin).buildings, [], ruin + ' has no shops/buildings in the wiki list');
  assert.ok(town(ruin).buildingsNote && town(ruin).buildingsNote.length > 0, ruin + ' explains the empty building list');
}

// ---- 3. Read-only helpers & clone safety ------------------------------------------------------
assert.strictEqual(TD.byName('阿德马克').englishName, 'Admag');
assert.strictEqual(TD.byEnglishName('Admag').name, '阿德马克');
assert.strictEqual(TD.byEnglishName("drifter's last").name, '漂泊终地');
assert.strictEqual(TD.byName('不存在'), null);
assert.strictEqual(TD.byEnglishName('No Such Town'), null);
const mutated = TD.byName('阿德马克');
mutated.buildings[0].name = '被改';
mutated.description = '被改';
assert.strictEqual(TD.byName('阿德马克').buildings[0].name, '防具商店');
assert.ok(TD.byName('阿德马克').description !== '被改');
const mutatedExport = TD.TOWNS['阿德马克'];
mutatedExport.englishName = '被改';
assert.strictEqual(TD.byName('阿德马克').englishName, 'Admag');

// ---- 4. TownProfiles integration --------------------------------------------------------------
assert.strictEqual(TP.VERSION, 'town-profiles-0.6');
assert.strictEqual(TP.townReference('赫夫特城').englishName, 'Heft');
assert.strictEqual(TP.townReference('不存在'), null);
for (const name of TD.names()) {
  const ctx = TP.resolve(base(name));
  assert.strictEqual(ctx.townName, name, 'resolve finds town: ' + name);
  assert.ok(ctx.townReference, name + ' exposes wiki town reference');
  assert.strictEqual(ctx.townReference.englishName, town(name).englishName);
  assert.strictEqual(ctx.townReferenceConfigured, true);
  assert.deepStrictEqual(ctx.profile.reference, ctx.townReference, name + ' profile carries the reference clone');
  assert.strictEqual(ctx.townReference.buildings.length, town(name).buildings.length);
}

// Non-major places keep no reference; major towns get wiki-derived service buildings (v0.118).
const regionOnly = TP.resolve(base('边境之地'));
assert.strictEqual(regionOnly.townReference, null);
assert.strictEqual(regionOnly.townReferenceConfigured, false);
assert.strictEqual(regionOnly.profile.reference, undefined);
const bark = TP.resolve(base('巴克镇'));
assert.strictEqual(bark.townConfigured, true, 'Bark now has a wiki-derived local profile');
assert.deepStrictEqual(bark.buildings.map(b => b.name), ['防具商店', '酒吧', '农场商店', '综合商店', '机械商店', '游侠商店']);
assert.ok(bark.layers.some(l => l.type === 'town' && l.id === '巴克镇'));
assert.ok(bark.profile.notes.includes('Kenshi Wiki') && bark.profile.notes.includes('服务型建筑'));
assert.strictEqual(bark.townReference.englishName, 'Bark');
assert.strictEqual(bark.townReference.buildings.length, 9);
const heft = TP.resolve(base('赫夫特城'));
assert.strictEqual(heft.townConfigured, true);
assert.deepStrictEqual(heft.buildings.map(b => b.name), ['面包房', '酒吧1', '酒吧2', '服装商店', '农场商店', '综合商店', '机械商店', '游侠商店', '机器人工作坊', '盗贼塔', '旅行用品店']);
assert.ok(heft.profile.notes.includes('存在盗贼塔'));
for (const ruin of ['卡特龙流亡者', '鱼岛', '南部蜂巢族']) {
  const ctx = TP.resolve(base(ruin));
  assert.strictEqual(ctx.townConfigured, true, ruin + ' now has an explicit local profile');
  assert.deepStrictEqual(ctx.buildings, [], ruin + ' exposes no local enterable buildings');
  assert.ok(ctx.profile.notes.includes('无本地可进入'), ruin + ' notes explain the empty building list');
  assert.ok(ctx.townReference, ruin + ' still carries wiki reference data');
}
const cannibal = TP.resolve(base('食人族之都'));
assert.deepStrictEqual(cannibal.buildings, []);
assert.strictEqual(cannibal.townReference.englishName, 'Cannibal Capital');
assert.deepStrictEqual(cannibal.townReference.buildings, []);

// Inline town overrides keep the reference block and layer order unchanged.
const inline = TP.resolve(base('巴克镇'), { townProfile: { buildings: ['bar'] } });
assert.deepStrictEqual(inline.buildings.map(b => b.name), ['酒吧']);
assert.deepStrictEqual(inline.layers.map(l => l.type), ['default', 'town']);
assert.strictEqual(inline.townReference.englishName, 'Bark');
// Resolved reference clones are isolated from the module archive and from each other.
const first = TP.resolve(base('阿德马克'));
first.profile.reference.buildings[0].name = '被改';
first.townReference.description = '被改';
const second = TP.resolve(base('阿德马克'));
assert.strictEqual(second.townReference.buildings[0].name, '防具商店');
assert.ok(second.townReference.description !== '被改');

console.log('TOWN DATA TESTS PASSED! - 27 major towns from Kenshi Wiki (English names, factions, regions, descriptions, building/shop lists with counts, sources), clone-safe helpers, and TownProfiles townReference attachment (generic towns unchanged, hostile ruins empty, cannibal capital empty)');
