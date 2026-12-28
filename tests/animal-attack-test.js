const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {JSDOM, VirtualConsole} = require('D:/角色卡生成器/node_modules/jsdom');
const root = path.join(__dirname, '..');
const N = require(path.join(root, 'js', 'kenshi-combat-npc.js'));
const AC = require(path.join(root, 'js', 'kenshi-animal-combat.js'));
const C = require(path.join(root, 'js', 'kenshi-combat.js'));
const app = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const clone = x => JSON.parse(JSON.stringify(x));
const dog = {姓名:'骨犬',关系类型:'敌对野兽',好感度:-50,描述:'矿坡土窝边的骨犬群，三只正围着残骸啃食；另有一只个头最小的瘦弱幼犬被挤开。',位置:'枢纽城',健康:100,饱食:180,临时遭遇:true};
const pet = {姓名:'小骨犬',关系类型:'宠物',好感度:80,描述:'刚出生的骨犬，跟着你。',位置:'枢纽城',健康:100,饱食:250,性别:'雌性'};

// Hostile beasts are directly attackable locally; pets/friendly/neutral animals never are.
assert.strictEqual(N.isAnimalRelation(dog), true);
assert.strictEqual(N.isHostileAnimalRelation(dog), true, '敌对野兽 is attackable');
for (const type of ['野兽','野生','野生动物','敌对动物','敌对']) assert.strictEqual(N.isHostileAnimalRelation({姓名:'野兽',关系类型:type,好感度:-10}),true,'wild '+type);
for (const rel of [pet,{姓名:'战犬',关系类型:'同伴',好感度:60,描述:'骨犬'},{姓名:'友善的喙嘴兽',关系类型:'友善野兽',好感度:20,描述:'喙嘴兽'},{姓名:'中立野兽',关系类型:'野兽',好感度:5,描述:'骨犬'}]) assert.strictEqual(N.isHostileAnimalRelation(rel),false,'pet/friendly/neutral animal must not get attack: '+JSON.stringify(rel));
assert.strictEqual(N.isHostileAnimalRelation({姓名:'断牙',关系类型:'敌对',好感度:-50,描述:'饥饿土匪头目'}),false,'human uses humanoid battle, not animal adapter');

// Animal species profiles come from bundled worldbook animal stats (not invented generic humanoids).
assert.strictEqual(AC.SPECIES.length,19);
assert.strictEqual(AC.resolveSpecies(dog).id,'bone_dog');
assert.strictEqual(AC.resolveSpecies({姓名:'受伤的长颈鹿',描述:'远处还有一只喙嘴兽'}).id,'beak_thing');
assert.strictEqual(AC.resolveSpecies({姓名:'某只生物',描述:'一只巨型沼泽速龙正在靠近'}).id,'giant_swamp_raptor','longest alias beats shorter 沼泽迅猛龙-like names');
assert.strictEqual(AC.resolveSpecies({姓名:'从未见过的魔兽',描述:'没有数据'}).id,'unknown_beast');
assert.strictEqual(AC.resolveSpecies({姓名:'埋骨地狼',描述:'从骸骨荒原来的狼'}).id,'boneyard_wolf');
const dogDef = AC.buildEnemyDef(dog,{relationIndex:0});
assert.strictEqual(AC.validateEnemyDef(dogDef).ok,true);
assert.deepStrictEqual(dogDef.attributes,{力量:20,敏捷:20,韧性:20,感知:20,智力:1,魅力:1});
assert.deepStrictEqual(dogDef.limbHp,[150,150,150,150,150,150,150]);
assert.strictEqual(dogDef.skills['武术'],20);assert.strictEqual(dogDef.skills['躲闪'],20);
assert.strictEqual(dogDef.weapon,'赤手空拳');assert.deepStrictEqual(dogDef.armors,[]);
assert.strictEqual(dogDef.animalWeapon,'狗型武器');assert.strictEqual(dogDef.animalWeaponMaker,'古人');
assert.strictEqual(dogDef.profileSource,'worldbook-animal-stats');assert.deepStrictEqual(dogDef.sourceWorldbookIds,[1145]);
assert.strictEqual(dogDef.partLabels['左臂'],'左前肢');assert.strictEqual(dogDef.partLabels['右腿'],'右后肢');
const levDef=AC.buildEnemyDef({姓名:'利维坦',关系类型:'敌对野兽',位置:'枢纽城',健康:100,饱食:250},{relationIndex:0});
assert.strictEqual(levDef.attributes['力量'],80);assert.deepStrictEqual(levDef.limbHp,[3750,7050,7050,3750,3750,3750,3750]);
const beakDef=AC.buildEnemyDef({姓名:'喙嘴兽',关系类型:'敌对野兽',位置:'枢纽城',健康:100,饱食:250},{relationIndex:0});assert.strictEqual(beakDef.animalWeapon,'长颈鹿型');assert.strictEqual(beakDef.animalWeaponMaker,'古人');
const skimmerDef=AC.buildEnemyDef({姓名:'剪嘴鸥',关系类型:'敌对野兽',位置:'枢纽城',健康:100,饱食:250},{relationIndex:0});assert.strictEqual(skimmerDef.animalWeapon,'剪嘴鸥');assert.strictEqual(skimmerDef.animalWeaponMaker,'未知');
const wolfDef=AC.buildEnemyDef({姓名:'埋骨地狼',关系类型:'敌对野兽',位置:'枢纽城',健康:100,饱食:250},{relationIndex:0});assert.strictEqual(wolfDef.attributes['力量'],40);assert.deepStrictEqual(wolfDef.limbHp,[197,197,197,197,197,197,197]);assert.strictEqual(wolfDef.animalWeapon,'狗型武器');assert.strictEqual(wolfDef.animalWeaponMaker,'古人');assert.strictEqual(wolfDef.profileSource,'wiki-animal-stats');assert.strictEqual(wolfDef.sourceWikiRevision,'93843');
const fallbackDef=AC.buildEnemyDef({姓名:'未知魔兽',关系类型:'敌对野兽',位置:'枢纽城',健康:100,饱食:250},{relationIndex:0});
assert.strictEqual(fallbackDef.speciesId,'unknown_beast');assert.strictEqual(fallbackDef.profileSource,'local-estimated-beast');assert.deepStrictEqual(fallbackDef.limbHp,[150,150,150,150,150,150,150]);
for(const s of AC.SPECIES){const d=AC.buildEnemyDef({姓名:s.label,关系类型:'敌对野兽',健康:100,饱食:250},{relationIndex:0});assert.ok(AC.validateEnemyDef(d).ok,s.id+' valid');assert.strictEqual(d.limbHp.length,7);}
// build is pure: animal relation never receives a persistent humanoid combat profile or NPC类型.
const ensured = N.ensureRelationProfiles({角色信息:{种族:'绿原之子'},人际关系:[clone(dog)]});
assert.strictEqual(ensured['人际关系'][0]['战斗档案'],undefined,'hostile beast does not receive a fake humanoid combat档案');
assert.strictEqual(ensured['人际关系'][0]['类型'],undefined,'animal is not forced into human NPC role registry');

// Engine integration: local battle page can be created from the animalDef, real limbs and turn logs work.
const ps={角色信息:{姓名:'测试者',种族:'绿原之子'},身体部位状态:Object.fromEntries(C.PARTS.map(p=>[p,{value:100,max:100,status:'正常'}])),属性与技能:{基础属性:{力量:10,敏捷:10,韧性:10,感知:10,智力:5,魅力:5},战斗技能:{近战攻击:{value:10},近战防御:{value:10},躲闪:{value:10},武术:{value:10},奔跑:{value:10}},运动技能:{奔跑:{value:10}}},装备状态:{武器:{当前使用:'铁棒 · 生锈的兵刃'},护甲:{}},生命状态:{营养状态:'正常'},人际关系:[clone(dog)]};
let battle=C.createBattleWithEnemyDef(ps,dogDef,{seed:42});
assert.strictEqual(battle.status,'active');assert.strictEqual(battle.enemy.animal,true);assert.strictEqual(battle.enemy.race,'骨犬');
assert.deepStrictEqual(C.PARTS.map(p=>battle.enemy.limbs[p].max),[150,150,150,150,150,150,150]);
assert.strictEqual(battle.enemy.weaponRecord.id,'unarmed');assert.strictEqual(battle.enemy.weaponSkillName,'近战攻击');assert.ok(battle.enemy.skills['武术']>19&&battle.enemy.skills['武术']<=20,'base武术20 is adjusted by current hunger180');
// Original behavior: animals do not dodge. Their defence uses Melee Defence, not Dodge.
let beastDefenceDetail=C.hitChanceDetails(battle,'player','enemy',{aim:'random'});assert.strictEqual(beastDefenceDetail.defenderUnarmed,true);assert.strictEqual(beastDefenceDetail.defenderDodges,false);assert.strictEqual(beastDefenceDetail.defenseSkill,'无防守');assert.strictEqual(beastDefenceDetail.defenseValue,0);assert.strictEqual(beastDefenceDetail.defenderBlocks,false);assert.strictEqual(beastDefenceDetail.blockChance,0,'animal never blocks or dodges');
const turned=C.playerAction(battle,'attack','左臂');assert.strictEqual(turned.roundsPlayed,1);assert.ok(turned.log.some(e=>e.text.includes('骨犬的左前肢')),'player log uses animal part label');assert.ok(turned.log.some(e=>e.text.includes('骨犬扑咬「狗型武器」')),'animal turn uses its wiki natural-weapon type without human weapon');
let playerHitsVsAnimal=turned.log.filter(e=>e.actor==='player');assert.ok(playerHitsVsAnimal.length&&playerHitsVsAnimal.every(e=>e.text.includes('无防守')&&!e.text.includes('躲闪')&&!e.text.includes('被近战防御格挡')),'animal defender has no dodge or block route');let animalStrike=turned.log.filter(e=>e.actor==='enemy');assert.ok(animalStrike.length&&animalStrike.every(e=>!e.text.includes('武术')&&e.attackSkill==='近战攻击'),'animal attack never routes through Martial Arts'); 
assert.ok(C.formatReport(turned).includes('骨犬（骨犬）')&&C.formatReport(turned).includes('左前肢'));
const ended=clone(battle);ended.status='victory';ended.lethal=true;ended.lethalTarget='enemy';ended.enemy.defeated=true;ended.enemy.limbs['头部'].value=-151;ended.roundsPlayed=3;
let endedState=C.applyOutcomeToState(ps,ended);let deadAnimal=endedState['人际关系'][0];
assert.strictEqual(deadAnimal['健康'],0,'lethal animal victory writes死亡 health');assert.strictEqual(deadAnimal['战斗状态']['状态'],'死亡');assert.strictEqual(deadAnimal['战斗状态']['最近试炼'],'胜利');assert.ok(deadAnimal['战斗状态']['部位'].includes('左前肢'));assert.strictEqual(deadAnimal['战斗档案'],undefined,'animal outcome still no humanoid combat档案');
const fled=clone(battle);fled.status='fled';fled.enemy.limbs['头部'].value=120;const fledState=C.applyOutcomeToState(ps,fled);const hurtAnimal=fledState['人际关系'][0];assert.ok(hurtAnimal['健康']>0&&hurtAnimal['健康']<100,'nonlethal end writes actual reduced animal health: '+hurtAnimal['健康']);assert.strictEqual(hurtAnimal['战斗状态']['状态'],'作战中');assert.strictEqual(hurtAnimal['战斗档案'],undefined);

// Static wiring: button and handler launch the local battle page, not fill a prose action.
assert.ok(app.includes("var hostileAnimal = !!(isAnimal && Npc && Npc.isHostileAnimalRelation && Npc.isHostileAnimalRelation(r));"));
assert.ok(app.includes("hostileAnimal ? '<button type=\"button\" class=\"location-act-btn attack\"") && app.includes("onclick=\"ST.ui.attackLocationNpc(' + realIndex + ')\">攻击</button>'"));
assert.ok(app.includes('var animalDef = window.KenshiAnimalCombat.buildEnemyDef(rel, { relationIndex: index });')&&app.includes('await launchBattleFromDef(animalDef, undefined, buildSelectedAllyDef());'));
assert.ok(!app.includes('已填入对' + "' + beastName")&&!app.includes('发送后由主持人按物种、当前健康与饱食以剧情结算'));
assert.ok(html.indexOf('js/kenshi-animal-combat.js')>html.indexOf('js/kenshi-merchants.js')&&html.indexOf('js/kenshi-animal-combat.js')<html.indexOf('js/app.js'));
assert.ok(app.includes('天生武器')&&app.includes('动物天生武器近战攻击；不读取武术技能')&&app.includes('var displayAim = function(k)'));
assert.ok(html.includes('js/kenshi-animal-combat.js'));

(async()=>{
  const vc=new VirtualConsole();const errs=[];vc.on('jsdomError',e=>{if(!/IndexedDB|scrollTo/.test(e.message))errs.push(e.message)});vc.on('error',(...a)=>errs.push(a.join(' ')));
  const dom=new JSDOM(html.replace(/<script src="[^"]+"><\/script>\s*/g,''),{url:'http://localhost/',runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc});const w=dom.window,d=w.document;
  const scripts=[...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m=>m[1]);for(const f of scripts)w.eval(fs.readFileSync(path.join(root,f),'utf8'));
  await new Promise(r=>setTimeout(r,900));
  // In-memory IDB is enough for this real UI click; create an active session then replace its state.
  const stores={};Object.assign(w.ST.idb,{open:async()=>{},get:async(s,id)=>stores[s]&&stores[s].has(id)?clone(stores[s].get(id)):null,put:async(s,r)=>{if(!stores[s])stores[s]=new Map();stores[s].set(r.id,clone(r));return r;},del:async(s,id)=>{if(stores[s])stores[s].delete(id);},getAll:async s=>stores[s]?[...stores[s].values()].map(clone):[],clear:async s=>{if(stores[s])stores[s].clear();}});
  w.confirm=()=>true;w.scrollTo=()=>{};w.ST.loreEngine.loadDefault();
  await w.ST.chat.createFromOpening(w.KENSHI_OPENINGS.find(o=>o.id==='wanderer'),{name:'我去',gender:'男',race:'绿原之子',age:24});
  let st=clone(w.ST.varMgr.getState());st['角色信息']['位置']='枢纽城';st['人际关系']=[clone(dog),clone(pet)];
  w.ST.varMgr.setState(st,true);w.switchView('location');if(w.ST.ui.switchLocationTab)w.ST.ui.switchLocationTab('people');
  let cards=[...d.querySelectorAll('#locationContent .map-npc-card')];assert.strictEqual(cards.length,2,'renders dog + pet cards');
  let dogCard=cards.find(c=>c.textContent.includes('骨犬')&&c.textContent.includes('敌对野兽'));let petCard=cards.find(c=>c.textContent.includes('小骨犬'));assert.ok(dogCard&&petCard,'found both animal cards');
  let dogAttacks=[...dogCard.querySelectorAll('button')].map(b=>b.textContent.trim());assert.deepStrictEqual(dogAttacks,['攻击','观察'],'hostile beast shows 攻击 + 观察 only: '+dogAttacks);
  let petAttacks=[...petCard.querySelectorAll('button')].map(b=>b.textContent.trim());assert.deepStrictEqual(petAttacks,['观察'],'pet offers only观察: '+petAttacks);
  assert.ok(dogCard.textContent.includes('直接进入本地动物遭遇战')&&petCard.textContent.includes('非敌对动物仅可观察'));
  let input=d.getElementById('aiInput');input.value='原来的文字';await w.ST.ui.attackLocationNpc(1);assert.strictEqual(input.value,'原来的文字','pet cannot start battle');assert.ok(!d.getElementById('view-battle').classList.contains('active'),'pet click does not enter battle view');
  input.value='原文字';await w.ST.ui.attackLocationNpc(0);
  assert.strictEqual(d.getElementById('view-battle').classList.contains('active'),true,'clicking骨犬 directly enters local battle page');assert.strictEqual(input.value,'原文字','animal battle does not fill narrative input');
  let battleText=d.getElementById('battleContent').textContent.replace(/\s+/g,' ');let enemyCard=d.querySelector('#battleContent .battle-unit.enemy');assert.ok(enemyCard,'enemy animal card exists');let enemyText=enemyCard.textContent.replace(/\s+/g,' ');
  assert.ok(battleText.includes('ROUND 1')&&battleText.includes('骨犬')&&enemyText.includes('天生武器')&&enemyText.includes('狗型武器（本地天生武器公式）')&&enemyText.includes('武器制造者')&&enemyText.includes('古人')&&enemyText.includes('左前肢')&&enemyText.includes('左后肢')&&battleText.includes('当前攻击技能：近战攻击 19.7')&&battleText.includes('不读取武术技能'),'battle page renders species-specific limbs/natural weapon: '+battleText.slice(0,500));
  assert.ok(!enemyText.includes('武器 · 在线图鉴')&&!enemyText.includes('护甲 · 在线图鉴'),'animal enemy card does not show equipment lookup');
  assert.strictEqual(w.ST.varMgr.getState()['人际关系'][0]['战斗档案'],undefined,'clicking animal attack does not fabricate persistent humanoid combat档案');
  await w.ST.ui.combatAction('attack');let afterText=d.getElementById('battleContent').textContent.replace(/\s+/g,' ');assert.ok(afterText.includes('扑咬')||afterText.includes('左前肢')||afterText.includes('ROUND 2')||afterText.includes('胜利')||afterText.includes('战败'),'combatAction processes a local animal turn');assert.strictEqual(errs.length,0,'no runtime errors: '+errs.join('|'));
  console.log('HOSTILE ANIMAL DIRECT-BATTLE TESTS PASSED!');
  console.log(' - 18 worldbook animal profiles + Boneyard Wolf wiki profile + explicit generic fallback; bone dog20/limb150, natural weapon 狗型武器/古人');
  console.log(' - local engine creates animal battle with 7 species-specific limbs, unarmed martial formula, animal labels/report, health writeback');
  console.log(' - JSDOM click hostility/pet gating;骨犬 directly opens ROUND1 battle page (no AI input fill), turn resolves, pets rejected');
})().catch(e=>{console.error(e);process.exit(1)});
