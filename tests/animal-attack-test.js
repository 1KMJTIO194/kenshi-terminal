const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {JSDOM, VirtualConsole} = require('D:/角色卡生成器/node_modules/jsdom');
const root = path.join(__dirname, '..');
const N = require(path.join(root, 'js', 'kenshi-combat-npc.js'));
const app = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

// Hostile beasts get narratively resolvable attacks; pets/friendly animals never do.
const dog = {姓名:'骨犬',关系类型:'敌对野兽',好感度:-50,描述:'矿坡土窝边的骨犬群，三只正围着残骸啃食。',位置:'枢纽城',健康:100,饱食:180,临时遭遇:true};
assert.strictEqual(N.isAnimalRelation(dog), true);
assert.strictEqual(N.isHostileAnimalRelation(dog), true, '敌对野兽 is attackable');
for (const type of ['野兽','野生','野生动物','敌对动物','敌对']) assert.strictEqual(N.isHostileAnimalRelation({姓名:'野兽',关系类型:type,好感度:-10}),true,'wild '+type);
for (const rel of [
  {姓名:'小骨犬',关系类型:'宠物',好感度:80,描述:'刚出生的骨犬，跟着你。'},
  {姓名:'战犬',关系类型:'同伴',好感度:60,描述:'骨犬'},
  {姓名:'友善的喙嘴兽',关系类型:'友善野兽',好感度:20,描述:'喙嘴兽'},
  {姓名:'中立野兽',关系类型:'野兽',好感度:5,描述:'骨犬'}
]) assert.strictEqual(N.isHostileAnimalRelation(rel),false,'friendly/neutral/pet animal must not get attack: '+JSON.stringify(rel));
assert.strictEqual(N.isHostileAnimalRelation({姓名:'断牙',关系类型:'敌对',好感度:-50,描述:'饥饿土匪头目'}),false,'human uses humanoid battle, not animal narrative path');

// Animals stay outside the humanoid seven-limb/equipment profile generator.
const ensured = N.ensureRelationProfiles({角色信息:{种族:'绿原之子'},人际关系:[dog]});
assert.strictEqual(ensured['人际关系'][0]['战斗档案'],undefined,'hostile beast does not receive a fake humanoid combat profile');
assert.strictEqual(ensured['人际关系'][0]['类型'],undefined,'animal is not forced into human NPC role registry');

// Static wiring: attack button is rendered only for hostile animals, and its handler fills an AI action instead of launching a human trial.
assert.ok(app.includes("var hostileAnimal = !!(isAnimal && Npc && Npc.isHostileAnimalRelation && Npc.isHostileAnimalRelation(r));"));
assert.ok(app.includes("hostileAnimal ? '<button type=\"button\" class=\"location-act-btn attack\"") && app.includes("onclick=\"ST.ui.attackLocationNpc(' + realIndex + ')\">攻击</button>'"));
assert.ok(app.includes("由主持人结合物种、健康与饱食按剧情结算") && app.includes("非敌对动物仅可观察"));
assert.ok(app.includes("已填入对' + beastName + '的攻击行动，发送后由主持人按物种、当前健康与饱食以剧情结算。"));
assert.ok(!app.includes('动物 / 驮兽类 NPC 暂不支持人形战斗档案'));

(async()=>{
  const vc=new VirtualConsole();const errs=[];vc.on('jsdomError',e=>{if(!/IndexedDB|scrollTo/.test(e.message))errs.push(e.message)});vc.on('error',(...a)=>errs.push(a.join(' ')));
  const dom=new JSDOM(html.replace(/<script src="[^"]+"><\/script>\s*/g,''),{url:'http://localhost/',runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc});const w=dom.window,d=w.document;
  const scripts=[...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m=>m[1]);for(const f of scripts)w.eval(fs.readFileSync(path.join(root,f),'utf8'));
  await new Promise(r=>setTimeout(r,900));
  let st=JSON.parse(JSON.stringify(w.ST.varMgr.getState()));st['角色信息']['位置']='枢纽城';
  st['人际关系']=[JSON.parse(JSON.stringify(dog)),{姓名:'小骨犬',关系类型:'宠物',好感度:80,描述:'跟着你的骨犬。',位置:'枢纽城',健康:100,饱食:250,性别:'雌性'}];
  w.ST.varMgr.setState(st,true);w.switchView('location');if(w.ST.ui.switchLocationTab)w.ST.ui.switchLocationTab('people');
  let cards=[...d.querySelectorAll('#locationContent .map-npc-card')];assert.strictEqual(cards.length,2,'renders dog + pet cards');
  let dogCard=cards.find(c=>c.textContent.includes('骨犬')&&c.textContent.includes('敌对野兽'));let petCard=cards.find(c=>c.textContent.includes('小骨犬'));
  assert.ok(dogCard&&petCard,'found both animal cards');
  let dogAttack=[...dogCard.querySelectorAll('button')].map(b=>b.textContent.trim());assert.deepStrictEqual(dogAttack,['攻击','观察'],'hostile beast shows 攻击 + 观察 only: '+dogAttack);
  let petAttack=[...petCard.querySelectorAll('button')].map(b=>b.textContent.trim());assert.deepStrictEqual(petAttack,['观察'],'pet offers only观察: '+petAttack);
  assert.ok(dogCard.textContent.includes('敌对野兽可点「攻击」')&&petCard.textContent.includes('非敌对动物仅可观察'));
  await w.ST.ui.attackLocationNpc(0);let input=d.getElementById('aiInput');assert.ok(input.value.startsWith('攻击骨犬（敌对野兽，健康 100/100，饱食 180/250）'),'attack click fills narrative action: '+input.value);assert.strictEqual(d.getElementById('view-story').classList.contains('active'),true,'fills action on story view like other narrative buttons');
  input.value='原来的文字';await w.ST.ui.attackLocationNpc(1);assert.strictEqual(input.value,'原来的文字','pet attack via stale handler is rejected and leaves input untouched');
  assert.strictEqual(w.ST.varMgr.getState()['人际关系'][0]['战斗档案'],undefined,'clicking animal attack does not fabricate humanoid profile');assert.strictEqual(errs.length,0,'no runtime errors: '+errs.join('|'));
  console.log('HOSTILE ANIMAL ATTACK TESTS PASSED!');console.log(' - hostile beasts/pets differentiated; pet/friendly/neutral animals never attackable');
  console.log(' - hostile骨犬 card gets 攻击+观察; clicking fills narrative action with species/vitals, pets rejected');
  console.log(' - no fake humanoid profile; humanoid local trial remains unchanged');
})().catch(e=>{console.error(e);process.exit(1)});
