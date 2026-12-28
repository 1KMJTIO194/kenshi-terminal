/* =================================================================================
   KenshiAnimalCombat — local animal encounter profiles for the existing battle page.

   Eighteen baselines come from the bundled worldbook v7 animal entries (骨犬、喙嘴兽、
   利维坦、蜘蛛、迅猛龙、螃蟹、野牛、乌龟、蝙蝠、猩猩、剪嘴鸥); Boneyard Wolf uses
   pinned wiki stats/revision 93843. Natural-weapon type/manufacturer metadata follows
   the user's wiki equipment tables for Beak Thing, Skimmer, Bonedog and Boneyard Wolf.
   No network at runtime, no AI, no
   persistent humanoid 战斗档案: buildEnemyDef() produces a temporary enemyDef for
   one local battle. The seven combat slot keys are an engine compatibility mapping:
     头部/躯干/腹部 + 左臂=左前肢 + 右臂=右前肢 + 左腿=左后肢 + 右腿=右后肢.
   Worldbook does not publish animal dodge or a martial-arts skill; for this local
   prototype 躲闪 uses the listed 近战防御 and 武术 uses the listed 近战攻击. Perception
   uses the higher of those two ratings, intelligence/charisma default to1. These are
   explicit local approximations, not vanilla exact formulas. Unknown species get a
   transparent generic fallback (20 ratings, 150 HP), never pretend to be exact.
   ================================================================================= */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KenshiAnimalCombat = factory();
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';
  var VERSION = 'animal-combat-0.1';
  var LIMB_LABELS = { '头部':'头部', '躯干':'躯干', '腹部':'腹部', '左臂':'左前肢', '右臂':'右前肢', '左腿':'左后肢', '右腿':'右后肢' };
  var SPECIES = [];
  function add(id, label, aliases, rating, limbHp, opts) {
    opts = opts || {};
    var atk=rating.attack!==undefined?rating.attack:rating, def=rating.defence!==undefined?rating.defence:rating, str=rating.strength!==undefined?rating.strength:rating, agi=rating.agility!==undefined?rating.agility:rating, tou=rating.toughness!==undefined?rating.toughness:rating, run=rating.run!==undefined?rating.run:rating, swim=rating.swim!==undefined?rating.swim:rating;
    var attributes={ '力量':str,'敏捷':agi,'韧性':tou,'感知':opts.perception!==undefined?opts.perception:Math.max(atk,agi),'智力':1,'魅力':1 };
    var skills={ '近战攻击':atk,'近战防御':def,'武术':atk,'躲闪':def,'奔跑':run,'游泳':swim };
    SPECIES.push({ id:id,label:label,aliases:aliases,rating:rating,attributes:attributes,skills:skills,limbHp:limbHp.slice(),threat:opts.threat||2,sourceId:opts.sourceId||null,sourceWikiRevision:opts.sourceWikiRevision||null,naturalWeapon:opts.naturalWeapon||'爪牙/撞击',naturalWeaponMaker:opts.weaponMaker||'未知',notes:opts.notes||'' });
  }
  // Source: bundled worldbook v7 animal entries. Values are the published adult baseline ratings/部位生命.
  add('bone_dog','骨犬',['骨犬','骨狗','bonedog','bone dog'],20,[150,150,150,150,150,150,150],{sourceId:1145,naturalWeapon:'狗型武器',weaponMaker:'古人',notes:'属性约20；七部位生命150。Wiki装备栏：制造者古人，近战武器狗型武器。'});
  add('beak_thing','喙嘴兽',['喙嘴兽','长颈鹿','beak thing','beakthing'],35,[250,400,400,400,400,400,400],{threat:3,sourceId:1142,naturalWeapon:'长颈鹿型',weaponMaker:'古人',notes:'属性35；头250，胸腹四肢400。Wiki装备栏：制造者古人，近战武器长颈鹿型。'});
  add('leviathan','利维坦',['利维坦','leviathan'],{attack:50,defence:50,strength:80,agility:40,toughness:50,run:60,swim:1},[3750,7050,7050,3750,3750,3750,3750],{threat:3,sourceId:1149,notes:'成体利维坦：攻防50、力80、敏40、韧50、奔跑60；巨型部位生命。'});
  add('iron_spider','铁之蜘蛛',['铁之蜘蛛','铁蜘蛛','铁之蜘蛛 2级','iron spider'],40,[200,200,200,200,200,200,200],{sourceId:1014,notes:'属性40；七部位生命200。'});
  add('security_spider','安全蜘蛛',['安全蜘蛛','安保蜘蛛','security spider'],60,[120,120,120,120,120,120,120],{threat:3,sourceId:1150,notes:'成体安全蜘蛛：属性60，七部位生命120。'});
  add('security_spider_ii','2级安全蜘蛛',['2级安全蜘蛛','2级安保蜘蛛','安保蜘蛛II型','安保蜘蛛 II型','安全蜘蛛II型','安全蜘蛛 II型'],60,[60,60,60,60,60,60,60],{threat:2,sourceId:1150,notes:'小号安全蜘蛛II型：属性60，七部位生命60。'});
  add('skin_spider','人皮蜘蛛',['人皮蜘蛛','skin spider'],40,[255,340,340,340,340,160,160],{threat:2,sourceId:1159,notes:'属性40；头255胸腹及前肢340，后肢160。'});
  add('blood_spider','血之蜘蛛',['血之蜘蛛','血蜘蛛','blood spider'],{attack:40,defence:40,strength:27,agility:40,toughness:40,run:40,swim:40},[23,23,23,23,23,23,23],{threat:2,sourceId:1160,notes:'世界书只给七部位生命范围15–31；本地用中点23。力量27，其余战斗等级40。高流血未单独模拟。'});
  add('wild_bull','野牛',['野牛','wild bull','野牛群'],20,[200,200,200,100,100,100,100],{sourceId:1143,notes:'属性20；头胸腹200，四肢100。'});
  add('goat','山羊',['山羊','goat'],10,[150,150,100,100,100,100,100],{sourceId:1143,notes:'属性10；头胸150，腹及其余部位100。'});
  add('garru','加鲁兽',['加鲁兽','garru'],30,[250,250,250,150,150,150,150],{sourceId:1143,notes:'属性30；头胸腹250，四肢150。驮兽友好不参战。'});
  add('river_raptor','河之迅猛龙',['河之迅猛龙','河迅龙','river raptor'],10,[100,100,100,100,100,100,100],{sourceId:1144,notes:'属性10；七部位生命100。'});
  add('giant_swamp_raptor','巨型沼泽速龙',['巨型沼泽速龙','giant swamp raptor'],{attack:60,defence:60,strength:80,agility:60,toughness:60,run:60,swim:60},[1000,1000,1000,1000,1000,1000,1000],{threat:3,sourceId:1146,notes:'攻防60、力80、敏60、韧60；七部位生命1000。'});
  add('crab','螃蟹',['螃蟹','crab'],{attack:35,defence:35,strength:35,agility:35,toughness:35,run:15,swim:35},[200,200,200,100,100,100,100],{sourceId:1147,notes:'普通螃蟹：攻防力敏韧35，奔跑15；头胸腹200，其余四足100。'});
  add('swamp_turtle','沼泽乌龟',['沼泽乌龟','swamp turtle'],10,[180,200,200,180,180,180,180],{sourceId:1148,notes:'属性10；头180，胸腹及其余部位180～200。'});
  add('landbat','陆地蝙蝠',['陆地蝙蝠','landbat','地蝙蝠'],30,[300,500,300,300,300,300,300],{sourceId:1153,notes:'属性30；头300，胸500，腹及四肢300。'});
  add('beak_gorilla','喙嘴猩猩',['喙嘴猩猩','猩猩','gorillo'],60,[255,340,340,340,340,160,160],{threat:3,sourceId:1154,notes:'属性60；头255胸腹及前肢340，后肢160。'});
  add('skimmer','剪嘴鸥',['裂口鸥','剪嘴鸥','skimmer','gull'],35,[170,170,170,170,170,170,170],{threat:2,sourceId:1117,naturalWeapon:'剪嘴鸥',weaponMaker:'未知',notes:'属性35；七部位生命170。Wiki装备栏：Skimmer，制造者未知，近战武器剪嘴鸥。'});
  add('boneyard_wolf','埋骨地狼',['埋骨地狼','骸骨荒原狼','boneyard wolf'],{attack:40,defence:40,strength:40,agility:40,toughness:40,run:40,swim:1},[197,197,197,197,197,197,197],{threat:3,sourceWikiRevision:'93843',naturalWeapon:'狗型武器',weaponMaker:'古人',notes:'Wiki pinned revision93843：攻防40、力40、敏40、韧40、Athletics40；身体部位生命范围70–323，本地用中点197（近似），非世界书v7条目。Wiki Martial Arts列为4，本引擎对动物天生攻击统一用近战攻击评级映射武术。装备栏：制造者古人，近战武器狗型武器。'});

  var FALLBACK={id:'unknown_beast',label:'通用野兽',rating:20,attributes:{'力量':20,'敏捷':20,'韧性':20,'感知':20,'智力':1,'魅力':1},skills:{'近战攻击':20,'近战防御':20,'武术':20,'躲闪':20,'奔跑':20,'游泳':20},limbHp:[150,150,150,150,150,150,150],threat:2,sourceId:null,sourceWikiRevision:null,naturalWeapon:'爪牙/撞击',naturalWeaponMaker:'未知',notes:'无该物种详细数据：使用通用野兽本地估算（属性20，七部位150），不代表原版精确值。'};
  var ALIASES=[];SPECIES.forEach(function(s){s.aliases.forEach(function(a){ALIASES.push({species:s,alias:String(a).toLowerCase()});});});ALIASES.sort(function(a,b){return b.alias.length-a.alias.length;});
  function clean(v){return String(v===undefined||v===null?'':v).replace(/\s+/g,' ').trim();}
  function num(v,f){var n=Number(v);return Number.isFinite(n)?n:f;}
  function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
  /** Species detection uses displayed name first, then narrative description; longest alias wins (base before variants). */
  function resolveSpecies(rel){
    var name=clean(rel&&rel['姓名']).toLowerCase(),desc=clean(rel&&rel['描述']).toLowerCase();
    for(var pass=0;pass<2;pass++){var hay=pass===0?name:desc;if(!hay)continue;for(var i=0;i<ALIASES.length;i++){if(hay.indexOf(ALIASES[i].alias)!==-1)return ALIASES[i].species;}}
    return FALLBACK;
  }
  function validateEnemyDef(def){
    var errors=[];if(!def||typeof def!=='object')return{ok:false,errors:['缺少动物对手定义']};if(def.animal!==true)errors.push('不是动物遭遇定义');if(!clean(def.name))errors.push('缺少动物名称');if(!Array.isArray(def.limbHp)||def.limbHp.length!==7||def.limbHp.some(function(x){return!(Number(x)>0);}))errors.push('动物七部位生命不合法');
    ['力量','敏捷','韧性','感知','智力','魅力'].forEach(function(n){if(!Number.isFinite(Number(def.attributes&&def.attributes[n])))errors.push('缺少属性 '+n);});['近战攻击','近战防御','武术','躲闪','奔跑'].forEach(function(n){if(!Number.isFinite(Number(def.skills&&def.skills[n])))errors.push('缺少技能 '+n);});
    if(!Number.isInteger(def.relationIndex)||def.relationIndex<0)errors.push('缺少关系索引');return{ok:errors.length===0,errors:errors};
  }
  /** Build a temporary engine-compatible opponent for a hostile animal. Does not mutate/write a humanoid profile. */
  var AGE_STAGES = { '幼崽': 0.4, '青年': 0.7, '成年': 1.0, '长者': 1.1 };
  /** Age multiplies effective animal attributes/skills; missing age keeps adult baseline×1.0. */
  function ageProfile(rel) {
    var explicit = clean([rel['年龄阶段'], rel['年龄']].filter(Boolean).join(' '));
    var text = explicit || clean(rel['描述'] || '');
    if (/长者|老年|elder/i.test(text)) return { stage: '长者', multiplier: AGE_STAGES['长者'] };
    if (/幼崽|幼年|幼体|小狗|小兽|pup|baby/i.test(text)) return { stage: '幼崽', multiplier: AGE_STAGES['幼崽'] };
    if (/青年|亚成体|juvenile|adolescent/i.test(text)) return { stage: '青年', multiplier: AGE_STAGES['青年'] };
    if (/成年|成体|adult/i.test(text)) return { stage: '成年', multiplier: AGE_STAGES['成年'] };
    return { stage: '未注明（按成年基准）', multiplier: 1 };
  }
  function buildEnemyDef(rel, options){
    options=options||{};if(!rel||typeof rel!=='object'||!clean(rel['姓名']))throw new Error('缺少动物遭遇记录');
    var species=resolveSpecies(rel),idx=Number.isInteger(options.relationIndex)?options.relationIndex:null;if(idx===null||idx<0)throw new Error('缺少动物关系索引');
    var hunger=clamp(num(rel['饱食'],250),0,250),health=clamp(num(rel['健康'],100),0,100);if(hunger<=0||health<=0)throw new Error('这只动物已经死亡，无法开战');
    var attrs={};Object.keys(species.attributes).forEach(function(k){attrs[k]=species.attributes[k];});var skills={};Object.keys(species.skills).forEach(function(k){skills[k]=species.skills[k];});
var age=ageProfile(rel);if(age.multiplier!==1){Object.keys(attrs).forEach(function(k){attrs[k]=Math.round(attrs[k]*age.multiplier*100)/100;});Object.keys(skills).forEach(function(k){skills[k]=Math.round(skills[k]*age.multiplier*100)/100;});} 
    var def={ id:'animal-rel-'+idx+'-'+species.id,animal:true,speciesId:species.id,speciesLabel:species.label,relationIndex:idx,name:clean(rel['姓名']),title:'敌对野兽 · '+species.label,race:species.label,threat:species.threat||2,difficultyLabel:species.threat>=3?'高难':(species.threat===2?'有挑战':'入门'),weapon:'赤手空拳',animalWeapon:species.naturalWeapon,animalWeaponMaker:species.naturalWeaponMaker,armors:[],attributes:attrs,skills:skills,limbHp:species.limbHp.slice(),partLabels:Object.assign({},LIMB_LABELS),health:health,hunger:hunger,limbStates:(rel['战斗状态']&&rel['战斗状态']['部位生命'])?JSON.parse(JSON.stringify(rel['战斗状态']['部位生命'])):null,ai:{aim:'random',heavyChance:0.15},description:clean(rel['描述']),generated:false,generatedBy:'animal-combat',profileSource:species.sourceId?'worldbook-animal-stats':(species.sourceWikiRevision?'wiki-animal-stats':'local-estimated-beast'),sourceWorldbookIds:species.sourceId?[species.sourceId]:[],sourceWikiRevision:species.sourceWikiRevision||null,notes:species.notes };
    def.ageStage=age.stage;def.ageMultiplier=age.multiplier; var v=validateEnemyDef(def);if(!v.ok)throw new Error(v.errors.join('；'));return def;
  }
  return {VERSION:VERSION,SPECIES:SPECIES,FALLBACK:FALLBACK,LIMB_LABELS:LIMB_LABELS,resolveSpecies:resolveSpecies,buildEnemyDef:buildEnemyDef,validateEnemyDef:validateEnemyDef};
});
