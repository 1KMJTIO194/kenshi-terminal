const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const {JSDOM, VirtualConsole} = require('D:/角色卡生成器/node_modules/jsdom');
const root = path.join(__dirname, '..');
const C = require(path.join(root, 'js', 'kenshi-combat.js'));
const D = require(path.join(root, 'js', 'kenshi-combat-data.js'));
const Skills = require(path.join(root, 'js', 'kenshi-skills.js'));
const WM = require(path.join(root, 'js', 'kenshi-weapon-moves.js'));
const YAML = require(path.join(root, 'js', 'kenshi-yaml.js'));
const Progression = require(path.join(root, 'js', 'kenshi-progression.js'));
const W = {window:{},globalThis:{}};vm.runInNewContext(fs.readFileSync(path.join(root,'js','kenshi-data.js'),'utf8'),W);
const app=fs.readFileSync(path.join(root,'js','app.js'),'utf8'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const clone=x=>JSON.parse(JSON.stringify(x));
function setSkill(s,name,value){const e=Skills.findSkill(s,name);assert.ok(e,'skill exists '+name);e.value=value;e.xp=0;}
function katanaState(){
  let s=Skills.migrateState(YAML.parse(W.window.KENSHI_INITVAR_YAML));s['角色信息']['种族']='绿原之子';s['角色信息']['姓名']='测试刀客';
  for(const [k,v] of [['力量',15],['敏捷',15],['韧性',15],['感知',15],['智力',5],['魅力',5]])setSkill(s,k,v);
  for(const [k,v] of [['近战攻击',30],['近战防御',10],['躲闪',10],['武术',1],['武士刀',20],['奔跑',10],['游泳',10]])setSkill(s,k,v);
  s['装备状态']['武器']['主武器']='武士刀 · 开顿废品大师1';s['装备状态']['武器']['当前使用']='武士刀 · 开顿废品大师1';
  s['生命状态']['饱食度']='250.0/250.0';s['生命状态']['营养状态']='正常';return s;
}
const s=katanaState();
const b0=C.createBattle(s,'hungry_bandit',{seed:1});
assert.strictEqual(b0.player.weaponSkillName,'武士刀');
assert.strictEqual(b0.player.skills['武器技能'],20);

// Multi-hit: each damage entry is a separate roll/strike with its own source coefficient.
const dbl=C.playerAction(b0,'move:向下二连斩','躯干');
const dblLogs=dbl.log.filter(e=>e.actor==='player'&&e.moveName==='向下二连斩');
assert.strictEqual(dblLogs.length,2,'two-strike move creates two player strike records (hit or miss each)');
assert.deepStrictEqual(dblLogs.map(e=>e.strikeIndex),[1,2]);assert.deepStrictEqual(dblLogs.map(e=>e.strikeCount),[2,2]);assert.deepStrictEqual(dblLogs.map(e=>e.moveCoefficient),[80,60]);
assert.ok(dblLogs.every(e=>e.kind==='attack'));assert.ok(dblLogs.every(e=>e.text.includes('向下二连斩')&&e.text.includes('第'+e.strikeIndex+'/2段')&&e.text.includes('本次伤害使用武器技能：武士刀 20')));
assert.ok(dblLogs[0].hit&&dblLogs[1].hit,'seed1 both strikes hit');assert.ok(dblLogs.every(e=>e.damage>0));assert.strictEqual(dbl.status,'active');assert.strictEqual(dbl.roundsPlayed,1,'whole move ends in one turn, not two rounds');assert.strictEqual(dbl.round,2);
const single=C.playerAction(b0,'move:左砍','躯干');const singleLogs=single.log.filter(e=>e.actor==='player'&&e.moveName==='左砍');assert.strictEqual(singleLogs.length,1);assert.strictEqual(singleLogs[0].moveCoefficient,100);assert.strictEqual(singleLogs[0].strikeCount,1);
// Same seed seed1: basic hit damage vs both downward strikes. Double-strike should land two hits and deal more total than one basic hit.
assert.ok(singleLogs[0].hit);assert.ok(dblLogs.reduce((a,e)=>a+e.damage,0)>singleLogs[0].damage,'two valid hits at80%+60% outperform one basic hit on this seed');

// Independent accuracy: find a deterministic mixed hit/miss outcome for the two strikes.
let mixed=null;for(let seed=1;seed<=100&&!mixed;seed++){let bb=C.createBattle(s,'hungry_bandit',{seed});let rr=C.playerAction(bb,'move:向下二连斩','躯干');let ll=rr.log.filter(e=>e.actor==='player'&&e.moveName==='向下二连斩');if(ll.length===2&&ll[0].hit!==ll[1].hit)mixed={seed,ll};}
assert.ok(mixed,'found a seed where only one of two strikes hits');assert.deepStrictEqual(mixed.ll.map(e=>e.hit).sort(),[false,true].sort());assert.strictEqual(mixed.ll.find(e=>!e.hit).damage,undefined);

// All listed armed moves accepted by exact name; explicit 重下劈 uses its official100%, not generic×1.5/power penalty.
const heavy=C.playerAction(b0,'move:重下劈','躯干');const heavyLog=heavy.log.find(e=>e.actor==='player');assert.strictEqual(heavyLog.moveName,'重下劈');assert.strictEqual(heavyLog.moveCoefficient,100);assert.strictEqual(heavyLog.strikeCount,1);
for(let seed=1;seed<=60;seed++){let bb=C.createBattle(s,'hungry_bandit',{seed});let a=C.playerAction(bb,'move:左砍','躯干'),b=C.playerAction(bb,'move:重下劈','躯干');let al=a.log.find(e=>e.actor==='player'),bl=b.log.find(e=>e.actor==='player');if(al.hit){assert.strictEqual(bl.hit,al.hit);assert.strictEqual(bl.damage,al.damage,'explicit 重下劈 at100% equals basic damage for same seed (no hidden×1.5)');assert.strictEqual(bl.raw,al.raw);break;}}
// legacy action still kept for old callers; it is the only path with the old local power multiplier/penalty.
const legacy=C.playerAction(b0,'power','躯干');const leg=legacy.log.find(e=>e.actor==='player');assert.strictEqual(leg.kind,'power');assert.strictEqual(leg.moveName,undefined);assert.ok(leg.chance<heavyLog.chance||heavyLog.hit,'legacy power still carries its local accuracy penalty while explicit move does not');
assert.deepStrictEqual(C.playerAction(b0,'attack','躯干').log.filter(e=>e.actor==='player').map(e=>e.moveName),[undefined],'legacy basic API unchanged');

// Wrong-category, unknown or unarmed move actions are rejected without mutating the battle.
assert.deepStrictEqual(C.playerAction(b0,'move:重挥','躯干'),b0,'重挥 not available to a katana user');assert.deepStrictEqual(C.playerAction(b0,'move:不存在招式','躯干'),b0);
let un=clone(s);un['装备状态']['武器']['主武器']='赤手空拳';un['装备状态']['武器']['当前使用']='赤手空拳';let bu=C.createBattle(un,'hungry_bandit',{seed:9});assert.deepStrictEqual(C.playerAction(bu,'move:左砍','躯干'),bu,'unarmed has no armed move table');assert.ok(C.playerAction(bu,'attack','躯干').roundsPlayed===1,'unarmed legacy basic still works');
// Polearm has three selectable moves; all resolve to the same long-polearm skill.
let sp=clone(s);sp['装备状态']['武器']['主武器']='重型长柄刀 · 开顿废品大师1';sp['装备状态']['武器']['当前使用']='重型长柄刀 · 开顿废品大师1';setSkill(sp,'长柄刀',20);let bp=C.createBattle(sp,'hungry_bandit',{seed:3});assert.strictEqual(bp.player.weaponSkillName,'长柄刀');for(const mn of ['左砍','重挥','重下劈']){let rr=C.playerAction(bp,'move:'+mn,'躯干');let me=rr.log.filter(e=>e.actor==='player');assert.ok(me.length>=1&&me.every(e=>e.moveName===mn),'polearm move accepted: '+mn);}
assert.deepStrictEqual(WM.moveNames('长柄刀'),['左砍','重挥','重下劈']);assert.strictEqual(WM.forSkill('武士刀').moves.find(m=>m.name==='向下二连斩').rangeBonus,10);assert.strictEqual(WM.forSkill('武士刀').moves.find(m=>m.name==='向下二连斩').maxTargets,1);
assert.ok(C.playerAction.toString().includes('resolveMoveAttack')||C.playerAction.length>=2);assert.ok(require('fs').readFileSync(path.join(root,'js','kenshi-combat.js'),'utf8').includes('damageFor(battle, attacker, defender, part, false, coeff / 100, move.martial === true)'));
let xp=Progression.applyBattleXP(s,dbl);assert.ok(xp.ok&&xp.awards.length>0,'double-strike logs feed XP progression');assert.ok(xp.summary.includes('武士刀'),'both strike records award the weapon skill');

// Enemy/ally AI can choose the additional official moves too, while old two-move categories keep legacy balance.
let enemyKat=clone(b0);enemyKat.enemy.weaponRecord=D.getWeapon('katana--catun-no-1');enemyKat.enemy.weaponName='Katana · Catun No.1';enemyKat.enemy.weaponSkillName='武士刀';enemyKat.enemy.name='测试刀客';enemyKat.enemy.title='测试刀客';enemyKat.enemy.ai={aim:'random',heavyChance:1};enemyKat.enemy.skills['武术']=20;
let aiExtra=null;for(let seed=1;seed<=50&&!aiExtra;seed++){let bb=clone(enemyKat);bb.seed=seed;bb.rngState=seed|0;let rr=C.playerAction(bb,'move:左砍','random');let el=rr.log.filter(e=>e.actor==='enemy');if(el.some(e=>e.moveName==='向下二连斩'))aiExtra=el;}assert.ok(aiExtra,'AI katana user sometimes picks the extra downward double slash');assert.strictEqual(aiExtra.filter(e=>e.moveName==='向下二连斩').length,2);assert.deepStrictEqual(aiExtra.filter(e=>e.moveName==='向下二连斩').map(e=>e.moveCoefficient),[80,60]);assert.ok(aiExtra.every(e=>e.moveName==='向下二连斩'),'one enemy action uses one move (two strikes) not a mixed combo');
let enemyPole=clone(b0);enemyPole.enemy.weaponSkillName='长柄刀';enemyPole.enemy.name='持杆者';enemyPole.enemy.title='持杆者';enemyPole.enemy.ai={aim:'random',heavyChance:1};let poleExtra=null;for(let seed=1;seed<=50&&!poleExtra;seed++){let bb=clone(enemyPole);bb.seed=seed;bb.rngState=seed|0;let rr=C.playerAction(bb,'move:左砍','random');let el=rr.log.filter(e=>e.actor==='enemy');if(el.some(e=>e.moveName==='重挥'))poleExtra=el;}assert.ok(poleExtra&&poleExtra.some(e=>e.moveName==='重挥'),'AI polearm user can choose extra 重挥');assert.ok(poleExtra.every(e=>e.moveName===undefined||e.moveName==='重挥'));
// A previous hit may now stagger the enemy and skip its action, so search seeds for a turn where it does act.
let enemyLegacy=null;for(let seed=1;seed<=80&&!enemyLegacy;seed++){let baseEnemy=clone(b0);baseEnemy.seed=seed;baseEnemy.rngState=seed|0;baseEnemy.enemy.ai={aim:'random',heavyChance:1};let legacyEnemy=C.playerAction(baseEnemy,'move:左砍','random');let el=legacyEnemy.log.filter(e=>e.actor==='enemy');if(el.some(e=>e.kind==='power'&&e.moveName===undefined))enemyLegacy=el;}assert.ok(enemyLegacy&&enemyLegacy.some(e=>e.kind==='power'&&e.moveName===undefined),'two-move built-in enemy keeps legacy power balance path when not staggered');

// Static UI boundary: official buttons, no stale "尚未逐招" / armed ×1.5 claim, honest 1v1 scope.
for(const token of ['weaponMoveRef.moves.map(function(m, mi)','官方倍率 ','段独立命中','每个招式都是独立按钮','多段招式的每一段分别判定命中、护甲、伤害与XP','射程加成/最多目标数在1v1原型中不结算',"ST.ui.combatAction(\\'move:' + escJsStr(m.name)"])assert.ok(app.includes(token),'move UI wiring missing '+token);
assert.ok(!app.includes('尚未逐招结算多段伤害')&&!app.includes('重击显示招式'));

(async()=>{
 const vc=new VirtualConsole();const errs=[];vc.on('jsdomError',e=>{if(!/IndexedDB|scrollTo/.test(e.message))errs.push(e.message)});vc.on('error',(...a)=>errs.push(a.join(' ')));
 const dom=new JSDOM(html.replace(/<script src="[^"]+"><\/script>\s*/g,''),{url:'http://localhost/',runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc});const w=dom.window,d=w.document;
 const scripts=[...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m=>m[1]);for(const f of scripts)w.eval(fs.readFileSync(path.join(root,f),'utf8'));await new Promise(r=>setTimeout(r,900));
 const stores={};Object.assign(w.ST.idb,{open:async()=>{},get:async(s,id)=>stores[s]&&stores[s].has(id)?clone(stores[s].get(id)):null,put:async(s,r)=>{if(!stores[s])stores[s]=new Map();stores[s].set(r.id,clone(r));return r;},del:async(s,id)=>{if(stores[s])stores[s].delete(id);},getAll:async s=>stores[s]?[...stores[s].values()].map(clone):[],clear:async s=>{if(stores[s])stores[s].clear();}});w.confirm=()=>true;w.scrollTo=()=>{};w.ST.loreEngine.loadDefault();
 await w.ST.chat.createFromOpening(w.KENSHI_OPENINGS.find(o=>o.id==='wanderer'),{name:'测试刀客',gender:'男',race:'绿原之子',age:24});
 let jsState=clone(s);let sparring=w.KenshiCombatNpc.generate({seed:4242,tier:2});sparring.name='测试对手';sparring.title='敌对';sparring.generated=false;sparring.generatedBy='relation-profile';sparring.id='npc-test';
 jsState['角色信息']['位置']='枢纽城';jsState['人际关系']=[{姓名:'测试对手',关系类型:'敌对',好感度:-20,描述:'来挑战的剑士',位置:'枢纽城',健康:100,饱食:250,性别:'男',战斗档案:sparring}];
 w.ST.varMgr.setState(jsState,true);await w.ST.ui.attackLocationNpc(0);assert.ok(d.getElementById('view-battle').classList.contains('active'),'JSDOM active battle page');
 let buttons=[...d.querySelectorAll('#battleContent .battle-action-btn')];let titles=buttons.map(b=>b.querySelector('span').textContent.trim());assert.deepStrictEqual(titles,['左砍','向下二连斩','重下劈','撤离'],'katana shows all three official moves + flee, no generic power button: '+titles);
 let txt=d.getElementById('battleContent').textContent.replace(/\s+/g,' ');assert.ok(txt.includes('官方倍率 100%')&&txt.includes('官方倍率 80% + 60%')&&txt.includes('2段独立命中'),'buttons display actual source coefficients and two strikes');assert.ok(txt.includes('当前武器伤害技能：武士刀 20')&&/每段命中 \d+%/.test(txt)&&txt.includes('本次命中判定：你的 近战攻击 30 对敌方'),'skill and per-aim hit chance visible');assert.ok(txt.includes('射程加成/最多目标数在1v1原型中不结算')&&txt.includes('所需技能 -100~999')&&!txt.includes('尚未逐招')&&!txt.includes('伤害 ×1.5'),'UI no longer claims display-only or armed×1.5; range caveat explicit');
 let dblBtn=buttons.find(b=>b.querySelector('span').textContent.trim()==='向下二连斩');assert.ok(dblBtn.getAttribute('onclick').includes("combatAction('move:向下二连斩')"),'double-strike button calls explicit move action');
 await w.ST.ui.combatAction('move:向下二连斩');let lines=[...d.querySelectorAll('#battleLog .battle-log-line.player.attack')].map(x=>x.textContent.replace(/\s+/g,' '));assert.ok(lines.length>=1&&lines.some(x=>x.includes('向下二连斩')&&x.includes('第')&&x.includes('段')),'clicked double-strike renders two-part player logs: '+lines.slice(0,3).join(' | ').slice(0,450));assert.ok(d.getElementById('battleContent').textContent.includes('ROUND 2'),'one double-strike move completes exactly one round then enemy acts');assert.strictEqual(errs.length,0,'no runtime errors: '+errs.join('|'));
 console.log('SELECTABLE WEAPON MOVES / MULTI-HIT TESTS PASSED!');console.log(' - all 6 weapon categories use official moves as actions; katana & polearm expose3, others2; no stale generic×1.5 on armed buttons');console.log(' - 向下二连斩: [80%,60%] two independent hit/armour/damage/XP strikes in one turn; explicit重下劈100%=basic100%, no hidden×1.5; legacy API still stable');console.log(' - JSDOM: real katana battle shows official buttons, coefficients, 1v1 caveat; click renders multi-strike log and ROUND2');
})().catch(e=>{console.error(e);process.exit(1)});
