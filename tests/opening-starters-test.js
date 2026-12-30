const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('D:/角色卡生成器/node_modules/jsdom');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const clone = x => JSON.parse(JSON.stringify(x));

(async () => {
  const vc = new VirtualConsole(); const errs = [];
  vc.on('jsdomError', e => { if (!/IndexedDB|scrollTo/.test(e.message)) errs.push(e.message); });
  vc.on('error', (...a) => errs.push(a.join(' ')));
  const dom = new JSDOM(html.replace(/<script src="[^"]+"><\/script>\s*/g, ''), { url: 'http://localhost/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc });
  const w = dom.window, d = w.document;
  for (const m of html.matchAll(/<script src="([^"]+)"><\/script>/g)) w.eval(fs.readFileSync(path.join(root, m[1]), 'utf8'));
  await new Promise(r => setTimeout(r, 900));
  w.scrollTo = () => {};
  const openings = w.KENSHI_OPENINGS, D = w.KenshiCombatData;
  const byId = id => openings.find(o => o.id === id);
  const profile = (id, i = 0) => clone(byId(id).startProfiles[i]);
  const ALL_RACES = ['绿原之子', '焦土之子', '沙克族', '蜂巢族王子', '蜂巢族兵蜂', '蜂巢族工蜂', '骨人'];

  // 1. Complete structured data for all seven supplied starter characters and the skilled companion.
  assert.deepStrictEqual(Object.keys(byId('holy_sword').startProfiles[0]).length > 0, true);
  const expected = {
    holy_sword: ['Vagabond', '流浪者（浪人）'],
    son_of_captain: ['Citizen', '市民（长官之子）'],
    empire_citizen: ['UC start', '市民（帝国市民）'],
    holy_citizen: ['Holy Citizen start', '圣民（开局角色）'],
    guy_with_dog: ['start- Homeless', '无家可归者']
  };
  for (const [openingId, [english, title]] of Object.entries(expected)) {
    const p = profile(openingId);
    assert.strictEqual(p.englishName, english); assert.strictEqual(p.title, title); assert.strictEqual(p.type, 'OT_ADVENTURER');
    assert.ok(p.englishName && p.weapon && Array.isArray(p.races) && p.races.length);
  }
  const adventurer = profile('cannibal_hunter', 0), skilled = profile('cannibal_hunter', 1);
  assert.strictEqual(adventurer.englishName, 'Adventurer'); assert.strictEqual(adventurer.randomName, true);
  assert.strictEqual(skilled.englishName, 'Adventurer with skill'); assert.strictEqual(skilled.randomName, true);
  assert.deepStrictEqual(skilled.inventory, { '标准急救包': 1, '夹板包': 1 });
  assert.deepStrictEqual(adventurer.inventory, { '标准急救包': 1 });
  assert.strictEqual(adventurer.manufacturer, '古人'); assert.strictEqual(adventurer.weapon, '九环刀');
  assert.deepStrictEqual(adventurer.races, ALL_RACES);
  assert.deepStrictEqual(adventurer.gearPools.头盔, ['草帽', '藤帽', '装甲兜帽', '羊毛帽子', '帽子', '长头巾', '裹头巾', '忍者面具', '头巾', '偏置护额头巾', '护额头巾', '铁斗笠', '三角帽', '方形护目镜']);
  assert.ok(adventurer.gearPools.铠甲.includes('刺客的破布') && adventurer.gearPools.铠甲.includes('雇佣兵皮革盔甲'));
  assert.ok(adventurer.gearPools.裤子.includes('工装裤') && adventurer.gearPools.裤子.includes('忍者裤'));
  assert.ok(adventurer.gearPools.鞋子.includes('装有金属片的长靴'));
  const vagabond = profile('holy_sword');
  assert.deepStrictEqual(vagabond.inventory, { '标准急救包': 1 });
  assert.deepStrictEqual(vagabond.bounties, { '圣国': 20000, '联合城': 20000 });
  assert.strictEqual(vagabond.manufacturer, '刃行者'); assert.strictEqual(vagabond.weapon, '野太刀');
  assert.strictEqual(vagabond.randomName, false);
  assert.deepStrictEqual(vagabond.gearPools, { '衬衫': ['黑色布衬衫'], '铠甲': ['忍者破布'], '裤子': ['忍者裤'] });
  const citizen = profile('son_of_captain');
  assert.deepStrictEqual(citizen.inventory, { '标准急救包': 1, '米饭': 1 });
  assert.strictEqual(citizen.manufacturer, '开顿废品大师');
  assert.deepStrictEqual(citizen.gearPools, { '衬衫': ['皮革衬衫'], '裤子': ['武士布裤'], '鞋子': ['流浪汉的靴子'] });
  const uc = profile('empire_citizen');
  assert.strictEqual(uc.randomName, true); assert.strictEqual(uc.personalityRandom, true);
  assert.strictEqual(uc.manufacturer, '未知'); assert.deepStrictEqual(uc.inventory, {});
  assert.deepStrictEqual(uc.gearPools, { '铠甲': ['破布衬衫'], '裤子': ['紧身短裤（破布）'], '鞋子': ['木质凉鞋'] });
  const holy = profile('holy_citizen');
  assert.deepStrictEqual(holy.races, ['绿原之子', '焦土之子']); assert.strictEqual(holy.randomName, true);
  assert.deepStrictEqual(holy.inventory, { '《圣火》': 1 });
  assert.deepStrictEqual(holy.gearPools, { '衬衫': ['布衬衫'], '裤子': ['结实的麻布'], '鞋子': ['流浪汉的靴子'] });
  const homeless = profile('guy_with_dog');
  assert.strictEqual(homeless.randomName, true); assert.strictEqual(homeless.weapon, '铁棍');
  assert.deepStrictEqual(homeless.gearPools, { '裤子': ['破烂缠腰布'] });
  assert.deepStrictEqual(homeless.inventory, { '基础急救包': 1 });
  for (const id of ['cannibal_hunter', 'holy_sword', 'son_of_captain', 'empire_citizen', 'holy_citizen', 'guy_with_dog']) {
    const p = profile(id); if (p.armorQuality) { assert.strictEqual(p.armorQuality.base, '赝品'); assert.strictEqual(p.armorQuality.upgrade, '标准'); assert.strictEqual(p.armorQuality.upgradeChance, 0.05); }
  }
  assert.deepStrictEqual(Array.from(byId('cannibal_hunter').initialCharacters), ['冒险家', '老练的冒险家']);
  assert.deepStrictEqual(Array.from(byId('holy_sword').initialCharacters), ['流浪者（浪人）']);
  assert.deepStrictEqual(Array.from(byId('son_of_captain').initialCharacters), ['市民（长官之子）']);
  assert.deepStrictEqual(Array.from(byId('empire_citizen').initialCharacters), ['市民（帝国市民）']);
  assert.deepStrictEqual(Array.from(byId('holy_citizen').initialCharacters), ['圣民（开局角色）']);
  assert.deepStrictEqual(Array.from(byId('guy_with_dog').initialCharacters), ['无家可归者', '小骨犬']);

  // 2. New games roll from the mapped local subset; ungraded clothing remains, graded pieces start at Shoddy.
  const originalRandom = w.Math.random;
  function allowedIds(p, slot) {
    const ids = new Set();
    for (const name of p.gearPools[slot]) {
      const rec = D.getArmor(name); if (!rec) continue;
      let target = rec;
      if (p.armorQuality && rec.gradeIndex !== null && rec.gradeIndex !== undefined) target = D.getArmor(name + ' · ' + p.armorQuality.base);
      if (target && !target.missing) ids.add(target.id);
    }
    return ids;
  }
  for (const id of ['cannibal_hunter', 'holy_sword', 'son_of_captain', 'empire_citizen', 'holy_citizen', 'guy_with_dog']) {
    const op = byId(id), p = profile(id);
    w.Math.random = () => 0.5; // no 5% upgrade
    const state = w.ST.varMgr.buildInitialForOpening(op, { name: '测试者', gender: '男', race: '绿原之子', age: 24 });
    for (const slot of Object.keys(p.gearPools)) {
      const rec = D.getArmor(state['装备状态']['护甲'][slot]);
      assert.ok(rec && allowedIds(p, slot).has(rec.id), id + ' ' + slot + ' chosen from supplied local pool, got ' + state['装备状态']['护甲'][slot]);
      if (rec.gradeIndex !== null && rec.gradeIndex !== undefined && p.armorQuality) assert.strictEqual(rec.grade, 'Shoddy', id + ' ' + slot + ' starts Shoddy');
    }
  }
  for (const [id, slots, inv] of [
    ['holy_sword', ['铠甲'], ['标准急救包:1']],
    ['son_of_captain', ['衬衫', '裤子', '鞋子'], ['米饭:1', '标准急救包:1']],
    ['empire_citizen', ['铠甲'], []],
    ['holy_citizen', ['鞋子'], ['《圣火》:1']],
    ['guy_with_dog', ['裤子'], ['基础急救包:1']],
    ['cannibal_hunter', ['头盔', '铠甲', '衬衫'], ['标准急救包:2', '夹板包:1']]
  ]) {
    w.Math.random = () => 0.01; // guaranteed <5% upgrade
    const state = w.ST.varMgr.buildInitialForOpening(byId(id), { name: '测试者', gender: '男', race: '绿原之子', age: 24 });
    for (const slot of slots) {
      const rec = D.getArmor(state['装备状态']['护甲'][slot]);
      assert.ok(rec, id + ' upgraded armor exists');
      if (rec.gradeIndex !== null && rec.gradeIndex !== undefined) assert.strictEqual(rec.grade, 'Standard', id + ' ' + slot + ' upgrades to Standard on 1% roll');
    }
    assert.deepStrictEqual(Array.from(state['物品栏']).sort(), inv.slice().sort(), id + ' inventory matches starter data');
  }
  w.Math.random = originalRandom;

  // The second cannibal-hunter starter keeps a role identity but receives a random name and race.
  w.Math.random = () => 0.5;
  const hunterState = w.ST.varMgr.buildInitialForOpening(byId('cannibal_hunter'), { name: '测试者', gender: '男', race: '绿原之子', age: 24 });
  const companion = hunterState['人际关系'][0];
  assert.ok(skilled.races.includes(companion['种族']), 'skilled companion race comes from supplied race pool');
  assert.ok(companion['姓名'] && companion['姓名'] !== '老练的冒险家', 'skilled companion gets a random default name');
  assert.strictEqual(companion['身份'], '老练的冒险家');
  assert.ok(companion['装备状态'] && companion['装备状态']['武器'] && companion['装备状态']['护甲'], 'opening companion receives actual equipment fields');
  assert.ok(skilled.races.includes(companion['种族']));
  const companionArmor = companion['装备状态']['护甲'];
  for (const slot of Object.keys(skilled.gearPools)) {
    const rec = D.getArmor(companionArmor[slot]);
    assert.ok(rec && allowedIds(skilled, slot).has(rec.id), 'companion armor comes from its supplied local pool: ' + slot + ' → ' + companionArmor[slot]);
    if (rec.grade === 'Shoddy' || rec.grade === 'Standard') assert.strictEqual(rec.grade, 'Shoddy', '0.5 roll keeps companion graded armor at Shoddy');
  }
  const companionWeapon = D.getWeapon(companion['装备状态']['武器']['主武器']);
  assert.ok(companionWeapon && companionWeapon.missing === false && companionWeapon.slug === 'ringed-sabre' && w.KenshiLocale.manufacturerLabel(companionWeapon.manufacturer) === '古人', 'companion weapon is a real Ancient ringed sabre record');
  assert.deepStrictEqual(Array.from(companion['物品栏']).sort(), ['夹板包:1', '标准急救包:1'].sort());
  const ensuredHunter = w.KenshiCombatNpc.ensureRelationProfiles(hunterState);
  const companionProfile = ensuredHunter['人际关系'][0]['战斗档案'];
  assert.strictEqual(companionProfile.race, companion['种族'], 'template/heuristic profile uses the relationship race selected at opening');
  assert.strictEqual(D.getWeapon(companionProfile.weapon).id, companionWeapon.id, 'opening equipment feeds the stored combat profile');
  assert.deepStrictEqual(Array.from(companionProfile.armors).sort(), Object.values(companionArmor).sort(), 'opening armor feeds the stored combat profile');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(companionProfile.inventory)), { '标准急救包': 1, '夹板包': 1 }, 'opening items are persisted on the profile');
  const companionAsAlly = w.KenshiCombatNpc.companionFromRelation(companion, { relationIndex: 0, playerRace: '绿原之子' });
  assert.strictEqual(companionAsAlly.race, companion['种族'], 'player race must not overwrite an explicit companion race');
  assert.strictEqual(D.getWeapon(companionAsAlly.weapon).id, companionWeapon.id);
  // Every graded companion piece also gets its own 5% Shoddy -> Standard roll.
  w.Math.random = () => 0.01;
  const upgradedCompanion = w.ST.varMgr.buildInitialForOpening(byId('cannibal_hunter'), { name: '测试者', gender: '男', race: '绿原之子', age: 24 })['人际关系'][0];
  for (const [slot, name] of Object.entries(upgradedCompanion['装备状态']['护甲'])) {
    const rec = D.getArmor(name);
    assert.ok(rec && rec.grade !== 'Shoddy', 'companion upgrade roll leaves no Shoddy graded piece: ' + slot + ' → ' + name);
  }
  assert.ok(Object.values(upgradedCompanion['装备状态']['护甲']).some(name => D.getArmor(name).grade === 'Standard'), 'companion has upgraded graded armor at 1% roll');
  w.Math.random = originalRandom;

  // 3. Random-default-name openings prefill an unmodified name field; fixed-name starts leave it empty.
  w.ST.ui.openCharacterCreation();
  w.ST.ui.selectCreationOpening('empire_citizen');
  w.ST.ui.goCreationProfile();
  const generatedName = d.getElementById('creationName').value.trim();
  assert.ok(generatedName.length > 0, 'randomly-named UC start gets a default random name');
  w.ST.ui.openCharacterCreation();
  w.ST.ui.selectCreationOpening('holy_sword');
  w.ST.ui.goCreationProfile();
  assert.strictEqual(d.getElementById('creationName').value.trim(), '', 'Vagabond is not marked randomName in supplied data');
  assert.deepStrictEqual(errs, [], 'no uncaught UI errors');
  dom.window.close();
  console.log('OPENING STARTER PROFILE TESTS PASSED! - seven supplied start characters modeled, gear pools mapped to local snapshot, Shoddy/5% Standard rolls wired, inventories and random default names verified');
})().catch(err => { console.error(err); process.exit(1); });
