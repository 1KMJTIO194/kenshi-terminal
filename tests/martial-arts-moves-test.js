const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const {JSDOM, VirtualConsole} = require('D:/角色卡生成器/node_modules/jsdom');
const root = path.join(__dirname, '..');
const C = require(path.join(root,'js','kenshi-combat.js'));
const D = require(path.join(root,'js','kenshi-combat-data.js'));
const Skills = require(path.join(root,'js','kenshi-skills.js'));
const WM = require(path.join(root,'js','kenshi-weapon-moves.js'));
const YAML = require(path.join(root,'js','kenshi-yaml.js'));
const AC = require(path.join(root,'js','kenshi-animal-combat.js'));
const W = {window:{},globalThis:{}};vm.runInNewContext(fs.readFileSync(path.join(root,'js','kenshi-data.js'),'utf8'),W);
const app=fs.readFileSync(path.join(root,'js','app.js'),'utf8'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const clone=x=>JSON.parse(JSON.stringify(x));
function setSkill(s,name,value){const e=Skills.findSkill(s,name);assert.ok(e,'skill exists '+name);e.value=value;e.xp=0;}
function martialState(skill,loadKg){
  const s=Skills.migrateState(YAML.parse(W.window.KENSHI_INITVAR_YAML));s['角色信息']['种族']='绿原之子';s['角色信息']['姓名']='赤手拳师';
  for(const [k,v] of [['力量',20],['敏捷',20],['韧性',20],['感知',20],['智力',5],['魅力',5]])setSkill(s,k,v);
  for(const [k,v] of [['近战攻击',20],['近战防御',20],['躲闪',20],['武术',skill],['奔跑',20],['游泳',10]])setSkill(s,k,v);
  s['装备状态']['武器']['主武器']='赤手空拳';s['装备状态']['武器']['当前使用']='赤手空拳';
  s['装备状态']['护甲']={'头盔':'无','铠甲':'无','裤子':'无','衬衫':'无','鞋子':'无'};s['装备状态']['背包']='无';
  s['生命状态']['饱食度']='250.0/250.0';s['生命状态']['营养状态']='正常';
  // Moves are gated by automatically computed encumbrance, not the narrative 负重状态 text.
  s['物品栏']=[];s['物品资料']={'测试负重':{'类别':'杂物','单重':0,'基础价值':1,'描述':'测试'}};
  if(loadKg){s['物品资料']['测试负重']['单重']=loadKg;s['物品栏']=['测试负重:1'];}
  return s;
}
const names=(s)=>C.martialMovesForUnit(C.unitFromState(s)).map(m=>m.name);

// Original source table: all ten rows retained, two explicitly disabled rows never become actions.
assert.strictEqual(WM.VERSION,'weapon-moves-source-file-0.2');assert.strictEqual(WM.MARTIAL_ARTS.moves.length,10);
assert.deepStrictEqual(WM.allMartialMoves().filter(m=>!m.enabled).map(m=>m.name),['头槌','上段二连拳']);
const en=WM.allMartialMoves().filter(m=>m.enabled);assert.strictEqual(en.length,8);
const byName=n=>WM.allMartialMoves().find(m=>m.name===n);
assert.deepStrictEqual(byName('烂拳').damage,[50]);assert.deepStrictEqual(byName('低扫踢').damage,[70]);assert.deepStrictEqual(byName('二连击').damage,[60,100]);assert.deepStrictEqual(byName('中段二连拳').damage,[80,100]);assert.deepStrictEqual(byName('飞膝').damage,[100,150]);assert.ok(byName('低扫踢').noHead);
assert.strictEqual(byName('飞踢').maxWeight,50);assert.strictEqual(byName('超级踢').maxWeight,40);assert.strictEqual(byName('飞膝').maxWeight,0);assert.strictEqual(byName('飞膝').probability,0.15);assert.strictEqual(byName('飞踢').requiredSkill,'30~9,999');

// Unlock and discard by actual Martial Arts level, not an all-moves menu.
assert.deepStrictEqual(names(martialState(1)),['烂拳']);assert.deepStrictEqual(names(martialState(4)),['烂拳']);
assert.deepStrictEqual(names(martialState(5)),['烂拳','低扫踢']);assert.deepStrictEqual(names(martialState(15)),['烂拳','低扫踢','掌推']);
assert.deepStrictEqual(names(martialState(20)),['烂拳','低扫踢','掌推']);assert.deepStrictEqual(names(martialState(21)),['低扫踢','掌推'],'烂拳 discarded above武术20');
assert.deepStrictEqual(names(martialState(25)),['低扫踢','掌推','二连击']);assert.deepStrictEqual(names(martialState(30)),['低扫踢','掌推','二连击','飞踢']);
assert.deepStrictEqual(names(martialState(35)),['低扫踢','掌推','二连击','飞踢','中段二连拳']);assert.deepStrictEqual(names(martialState(45)),['低扫踢','掌推','二连击','飞踢','中段二连拳','超级踢']);
assert.deepStrictEqual(names(martialState(55)),['低扫踢','掌推','二连击','飞踢','中段二连拳','超级踢','飞膝']);
// Effective Strength 20 => capacity 39kg. Original encumbrance % = 100*(1-loadFactor):
// 飞踢 <=50%, 超级踢 <=40%, 飞膝 only at 0%; these are overload thresholds, not weight/capacity ratios.
assert.ok(names(martialState(35,74.0)).includes('飞踢'),'just below 50% encumbrance allows飞踢');assert.ok(!names(martialState(35,74.5)).includes('飞踢'),'above50% blocks飞踢');
assert.ok(names(martialState(45,62.5)).includes('超级踢'),'just below 40% encumbrance allows超级踢');assert.ok(!names(martialState(45,63.5)).includes('超级踢'),'above40% blocks超级踢');
assert.ok(!names(martialState(55,40)).includes('飞膝'),'above capacity creates encumbrance and blocks 飞膝');assert.ok(names(martialState(55,0)).includes('飞膝'));
// Required limbs: disabled/missing limbs make only dependent moves unavailable.
let sL= martialState(30);sL['身体部位状态']['左臂']={value:0,max:100,status:'残废'};assert.deepStrictEqual(names(sL),['低扫踢','飞踢'],'without left arm: no拳/掌/二连/中段; kicks remain');
let sLeg= martialState(5);sLeg['身体部位状态']['左腿']={value:0,max:100,status:'残废'};assert.deepStrictEqual(names(sLeg),['烂拳'],'without left leg low sweep unavailable');
let sL5=martialState(5);sL5['身体部位状态']['左臂']={value:0,max:100,status:'残废'};assert.deepStrictEqual(names(sL5),['低扫踢'],'without left arm at5: low sweep remains');
let sRL=martialState(45);sRL['身体部位状态']['右腿']={value:-10,max:100,status:'残废'};assert.ok(!names(sRL).includes('超级踢')&&!names(sRL).includes('飞膝'),'right leg needed for super kick/flying knee');

// Player can execute each unlocked move by official name; multi-strike moves create separate rolls with source percentages.
let s=martialState(35);let b=C.createBattle(s,'hungry_bandit',{seed:1});assert.strictEqual(b.player.weaponSkillName,'武术');assert.strictEqual(b.player.loadPercent,0);assert.strictEqual(b.player.loadFactor,1);assert.strictEqual(b.player.weightRatioPercent,0);
// v0.36 official independent Martial Arts base damage (not the generic unarmed prototype formula).
let officialParts=C.rawMartialDamageParts(b.player,b.enemy);let expectedBase=(0.25+0.0075*35)*(0.8*20+20+10);let expectedCut=expectedBase*3/500*35;
assert.ok(Math.abs(officialParts.baseBeforePenalty-expectedBase)<1e-10,'base=(0.25+0.0075×武术)×(0.8×韧性+力量+10)');assert.ok(Math.abs(officialParts.cut-expectedCut)<1e-10);assert.ok(Math.abs(officialParts.blunt-(expectedBase-expectedCut))<1e-10);assert.strictEqual(officialParts.mechanicalPenalty,1);
let boneParts=C.rawMartialDamageParts(b.player,{race:'骨人'});assert.ok(Math.abs(boneParts.raw-officialParts.raw*0.6)<1e-10,'flesh attacker vs skeleton gets40% penalty');let boneAttacker={race:'骨人',skills:{武术:35},attributes:{力量:20,韧性:20}};assert.ok(Math.abs(C.rawMartialDamageParts(boneAttacker,{race:'骨人'}).raw-expectedBase)<1e-10);assert.ok(Math.abs(C.rawMartialDamageParts(boneAttacker,{race:'绿原之子'}).raw-expectedBase)<1e-10,'same-stat skeleton vs flesh has no penalty');
let highMa=C.rawMartialDamageParts({race:'绿原之子',skills:{武术:200},attributes:{力量:20,韧性:20}},{race:'绿原之子'});assert.strictEqual(highMa.blunt,0);assert.strictEqual(highMa.cut,highMa.raw,'at武术≥500/3 no blunt remains');
let officialHit=C.playerAction(b,'move:低扫踢','躯干').log.find(e=>e.actor==='player'&&e.hit);assert.ok(officialHit&&officialHit.text.includes('全局 ×1 →')&&officialHit.text.includes('武术（独立基础公式）'),'official Martial Arts damage uses formula and is not reduced by global damage multiplier');
assert.deepStrictEqual(C.playerAction(b,'move:烂拳','躯干'),b,'discarded move cannot be used');assert.deepStrictEqual(C.playerAction(b,'move:飞膝','躯干'),b,'locked move cannot be used');assert.deepStrictEqual(C.playerAction(b,'move:头槌','躯干'),b,'disabled design move rejected');assert.deepStrictEqual(C.playerAction(b,'move:上段二连拳','躯干'),b,'disabled design move rejected');
let low=C.playerAction(b,'move:低扫踢','躯干').log.filter(e=>e.actor==='player'&&e.kind==='attack');assert.strictEqual(low.length,1);assert.strictEqual(low[0].moveCoefficient,70);assert.strictEqual(low[0].moveName,'低扫踢');
let palm=C.playerAction(b,'move:掌推','躯干').log.filter(e=>e.actor==='player'&&e.kind==='attack');assert.strictEqual(palm[0].moveCoefficient,100);
let double1=C.playerAction(b,'move:二连击','躯干').log.filter(e=>e.actor==='player'&&e.moveName==='二连击');assert.strictEqual(double1.length,2);assert.deepStrictEqual(double1.map(e=>e.moveCoefficient),[60,100]);assert.deepStrictEqual(double1.map(e=>e.strikeIndex),[1,2]);assert.ok(double1.every(e=>e.text.includes('本次伤害使用武器技能：武术 35')));
let fly=C.playerAction(b,'move:飞踢','躯干').log.filter(e=>e.actor==='player'&&e.kind==='attack');assert.strictEqual(fly.length,1);assert.strictEqual(fly[0].moveCoefficient,120);
let mid=C.playerAction(b,'move:中段二连拳','躯干').log.filter(e=>e.actor==='player'&&e.moveName==='中段二连拳');assert.strictEqual(mid.length,2);assert.deepStrictEqual(mid.map(e=>e.moveCoefficient),[80,100]);assert.ok(mid.every(e=>e.text.includes('段')));

// Low sweep is forbidden from hitting the head even when player aims there.
let lowParts=[];for(let seed=1;seed<=35;seed++){let bb=C.createBattle(s,'hungry_bandit',{seed});let rr=C.playerAction(bb,'move:低扫踢','头部');let ll=rr.log.filter(e=>e.actor==='player'&&e.moveName==='低扫踢');for(const x of ll)lowParts.push(x.part);}assert.ok(lowParts.length>=35);assert.ok(lowParts.every(p=>p!=='头部'),'低扫踢 never targets head: '+[...new Set(lowParts)]);
let s45=martialState(45);let b45=C.createBattle(s45,'hungry_bandit',{seed:2});let superKick=C.playerAction(b45,'move:超级踢','躯干').log.filter(e=>e.actor==='player'&&e.kind==='attack');assert.strictEqual(superKick.length,1);assert.strictEqual(superKick[0].moveCoefficient,180);
let s55=martialState(55);let b55=C.createBattle(s55,'hungry_bandit',{seed:2});let knee=C.playerAction(b55,'move:飞膝','躯干').log.filter(e=>e.actor==='player'&&e.kind==='attack');assert.strictEqual(knee.length,2);assert.deepStrictEqual(knee.map(e=>e.moveCoefficient),[100,150]);
assert.strictEqual(C.martialMovesForUnit(C.unitFromEnemy(AC.buildEnemyDef({姓名:'骨犬',关系类型:'敌对野兽',位置:'枢纽城',健康:100,饱食:250},{relationIndex:0}))).length,0,'animals keep their own natural-weapon path, not human Martial Arts moves');
assert.ok(app.includes('martialMovesForUnit(b.player)')&&app.includes('当前武术等级、负重占用或可用肢体没有符合的已启用招式'));assert.ok(!app.includes('徒手招式表未收录')&&!app.includes('本地普通攻击')&&!app.includes('本地重击原型'));

(async()=>{
 // Human unarmed NPC selects from the same legal Martial Arts moves, weighted by source probability.
 let enemyBattle=C.createBattle(martialState(6),'hungry_bandit',{seed:1});enemyBattle.enemy.weaponRecord=D.getWeapon('赤手空拳');enemyBattle.enemy.weaponName='赤手空拳';enemyBattle.enemy.weaponSkillName='武术';enemyBattle.enemy.skills['武术']=6;enemyBattle.enemy.loadPercent=0;enemyBattle.enemy.animal=false;enemyBattle.enemy.skills['闪避']=20;
 let seen={};for(let seed=1;seed<=80;seed++){let bb=clone(enemyBattle);bb.seed=seed;bb.rngState=seed|0;let rr=C.playerAction(bb,'move:烂拳','躯干');let el=rr.log.filter(e=>e.actor==='enemy'&&e.kind==='attack');if(el.length&&el.every(e=>e.moveName))seen[el[0].moveName]=el.map(e=>e.moveCoefficient);}
 assert.ok(seen['烂拳']&&seen['低扫踢'],'unarmed AI chooses among its currently unlocked Martial Arts moves: '+JSON.stringify(seen));assert.deepStrictEqual(seen['低扫踢'],[70]);assert.ok(Object.keys(seen).every(k=>['烂拳','低扫踢'].includes(k)),'AI never chooses locked moves below武术15');

 const vc=new VirtualConsole();const errs=[];vc.on('jsdomError',e=>{if(!/IndexedDB|scrollTo/.test(e.message))errs.push(e.message)});vc.on('error',(...a)=>errs.push(a.join(' ')));
 const dom=new JSDOM(html.replace(/<script src="[^"]+"><\/script>\s*/g,''),{url:'http://localhost/',runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc});const w=dom.window,d=w.document;
 const scripts=[...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m=>m[1]);for(const f of scripts)w.eval(fs.readFileSync(path.join(root,f),'utf8'));await new Promise(r=>setTimeout(r,900));
 const stores={};Object.assign(w.ST.idb,{open:async()=>{},get:async(s,id)=>stores[s]&&stores[s].has(id)?clone(stores[s].get(id)):null,put:async(s,r)=>{if(!stores[s])stores[s]=new Map();stores[s].set(r.id,clone(r));return r;},del:async(s,id)=>{if(stores[s])stores[s].delete(id);},getAll:async s=>stores[s]?[...stores[s].values()].map(clone):[],clear:async s=>{if(stores[s])stores[s].clear();}});w.confirm=()=>true;w.scrollTo=()=>{};w.ST.loreEngine.loadDefault();
 await w.ST.chat.createFromOpening(w.KENSHI_OPENINGS.find(o=>o.id==='wanderer'),{name:'赤手拳师',gender:'男',race:'绿原之子',age:24});
 let jsState=martialState(35);let spar=w.KenshiCombatNpc.generate({seed:4242,tier:2});spar.name='测试对手';spar.title='敌对';spar.generated=false;spar.generatedBy='relation-profile';spar.id='npc-test';jsState['角色信息']['位置']='枢纽城';jsState['人际关系']=[{姓名:'测试对手',关系类型:'敌对',好感度:-20,描述:'来挑战的剑士',位置:'枢纽城',健康:100,饱食:250,性别:'男',战斗档案:spar}];w.ST.varMgr.setState(jsState,true);await w.ST.ui.attackLocationNpc(0);assert.ok(d.getElementById('view-battle').classList.contains('active'),'JSDOM martial battle started');
 let buttons=[...d.querySelectorAll('#battleContent .battle-action-btn')];let titles=buttons.map(b=>b.querySelector('span').textContent.trim());assert.deepStrictEqual(titles,['低扫踢','掌推','二连击','飞踢','中段二连拳','撤离'],'MA35 unarmed buttons are only unlocked legal moves + flee: '+titles);
 let txt=d.getElementById('battleContent').textContent.replace(/\s+/g,' ');assert.ok(txt.includes('当前武术伤害技能：武术 35')&&txt.includes('官方倍率 70%')&&txt.includes('官方倍率 80% + 100%（2段独立命中）'),'martial skill/coeffs visible');assert.ok(txt.includes('需肢体：左腿')&&txt.includes('负重≤50%')&&txt.includes('《武术》招式随武术等级解锁')&&txt.includes('只显示当前可用的已启用招式'),'unlock/weight/limb caveats visible');assert.ok(!txt.includes('普通攻击')&&!txt.includes('重击原型')&&!txt.includes('徒手招式表未收录'),'no legacy unarmed generic buttons/labels');
 let targetBtn=buttons.find(b=>b.querySelector('span').textContent.trim()==='中段二连拳');assert.ok(targetBtn.getAttribute('onclick').includes("combatAction('move:中段二连拳')"));await w.ST.ui.combatAction('move:中段二连拳');let lines=[...d.querySelectorAll('#battleLog .battle-log-line.player.attack')].map(x=>x.textContent.replace(/\s+/g,' '));assert.ok(lines.some(x=>x.includes('中段二连拳')&&x.includes('第1/2段'))||lines.some(x=>x.includes('中段二连拳')&&x.includes('第2/2段')),'multi-hit Martial Arts click renders official strike logs: '+lines.slice(0,3).join(' | ').slice(0,350));assert.ok(d.getElementById('battleContent').textContent.includes('ROUND 2'));assert.strictEqual(errs.length,0,'no runtime errors: '+errs.join('|'));
 console.log('MARTIAL ARTS MOVES / LEVEL / WEIGHT / LIMB TESTS PASSED!');console.log(' - original table:10 rows,8 enabled; level ranges unlock/discard烂拳 etc; encumbrance50/40/0 and limb requirements enforced');console.log(' - unarmed player executes verified official moves incl 2-hit二连击[60,100],中段二连拳[80,100],飞膝[100,150], super kick; low sweep never hits head');console.log(' - unarmed AI uses currently available move weights; JSDOM MA35 shows only five legal moves + flee, no legacy UI; real click logs two strikes and ROUND2');console.log(' - v0.36 official independent MA base formula verified (skill/strength/toughness; cut/blunt; skeleton60% penalty; no global×0.65); range/attack-speed/recoil remain local simplifications');
})().catch(e=>{console.error(e);process.exit(1)});
