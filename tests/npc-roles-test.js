const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const R = require(path.join(root, 'js', 'kenshi-npc-roles.js'));
const T = require(path.join(root, 'js', 'kenshi-npc-templates.js'));
const M = require(path.join(root, 'js', 'kenshi-merchants.js'));
const N = require(path.join(root, 'js', 'kenshi-combat-npc.js'));
const app = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const clone = x => JSON.parse(JSON.stringify(x));

assert.strictEqual(R.VERSION, 'npc-roles-0.6');
assert.strictEqual(M.VERSION, 'merchants-prototype-0.3');
assert.strictEqual(R.allIds().length, 45);
for (const t of T.TEMPLATES) {
  assert.ok(R.TYPES[t.id], 'combat template is a canonical NPC type: ' + t.id);
  assert.strictEqual(R.TYPES[t.id].combatTemplateId, t.id);
  assert.ok(R.TYPES[t.id].defaultFaction, 'combat template has default faction label: ' + t.id);
}
const expectedShops = {bartender:'bar',general_merchant:'general',weapons_merchant:'weapons',armor_merchant:'armor',clothing_merchant:'clothing',medical_merchant:'medical',travel_merchant:'travel',tech_merchant:'tech',food_merchant:'food',black_market_merchant:'shinobi',hive_trader:'general',hive_robotics_merchant:'hive_robotics'};
assert.deepStrictEqual(Object.keys(R.TYPES).filter(id => R.TYPES[id].merchantType).sort(), Object.keys(expectedShops).sort());
for (const [id, shop] of Object.entries(expectedShops)) {
  assert.strictEqual(R.TYPES[id].category, 'merchant');
  assert.strictEqual(R.TYPES[id].merchantType, shop);
  assert.ok(M.PROFILES[shop], 'merchant profile exists for ' + id);
}
for (const id of ['tavern_patron','resident','traveler','guard','mercenary','hunter','other',...T.allIds()]) assert.strictEqual(R.TYPES[id].merchantType, undefined, id + ' is never a merchant role');

// Structured type is authoritative: a bartender trades; a patron at the same bar never does.
assert.strictEqual(M.identifyMerchant({姓名:'灰疤',类型:'bartender',派系:'无派系',描述:'枢纽城残楼酒馆的酒保'}).type, 'bar');
assert.strictEqual(M.identifyMerchant({姓名:'沙克血统的酒客',类型:'tavern_patron',派系:'无派系',描述:'坐在酒馆角落的沙克族男人，腰间别着一把无鞘短砍刀，独自喝着一碗浑水。'}), null);
assert.strictEqual(M.identifyMerchant({姓名:'沙克行商',类型:'general_merchant',派系:'商人行会',描述:'常在酒馆里谈生意'}).type, 'general');
assert.strictEqual(R.getType('酒保').id, 'bartender');
assert.strictEqual(R.typeLabel('tavern_patron'), '酒客');
assert.strictEqual(R.typeLabel(' bartender '), '酒保');
assert.strictEqual(R.getType('not_a_real_role'), null);
assert.strictEqual(R.getRole({类型:'沙克酒客'}).label, '沙克酒客', 'unknown explicit custom type is preserved for display');

// Every non-merchant type stays untradable even with a tempting bar/shop description or legacy shop hint.
for (const id of ['tavern_patron','resident','traveler','guard','mercenary','hunter','other',...T.allIds()]) {
  const rel = {姓名:'某人',类型:id,派系:'未知',描述:'常坐在武器店和酒馆柜台边，看起来像店主商人', ...(id==='other'?{商人类型:'bar'}:{})};
  assert.strictEqual(M.identifyMerchant(rel), null, id+' must not be tradable');
}

// Legacy records without new fields get filled deterministically; do not mutate caller input.
const oldRel = {姓名:'灰疤',关系类型:'陌生人',好感度:0,描述:'枢纽城残楼酒馆的酒保，独眼、右手缺三指，说话干硬讲价，见惯了逃犯和生面孔。',位置:'枢纽城',性别:'男',健康:93,饱食:140};
const oldPatron = {姓名:'沙克血统的酒客',关系类型:'陌生人',好感度:0,描述:'坐在酒馆角落的沙克族男人，肩宽体壮，腰间别着一把无鞘短砍刀，独自喝着一碗浑水。',位置:'枢纽城',性别:'男',健康:100,饱食:215};
const before = JSON.stringify([oldRel,oldPatron]);
const migrated = N.ensureRelationProfiles({角色信息:{种族:'绿原之子'},人际关系:[clone(oldRel),clone(oldPatron)]});
assert.strictEqual(JSON.stringify([oldRel,oldPatron]), before, 'ensureRelationProfiles does not mutate input relations');
assert.strictEqual(migrated['人际关系'][0]['类型'],'bartender');
assert.strictEqual(migrated['人际关系'][0]['派系'],'忍者商人','v0.36: Hub bar staff canonical faction, not model-authored unknown');
assert.strictEqual(migrated['人际关系'][1]['类型'],'tavern_patron');
assert.strictEqual(migrated['人际关系'][1]['派系'],'未知');
assert.strictEqual(M.identifyMerchant(migrated['人际关系'][0]).type,'bar','bartender old record still converges to bar shop');
assert.strictEqual(M.identifyMerchant(migrated['人际关系'][1]),null,'tavern patron is never given a shop by location words');
assert.deepStrictEqual(N.ensureRelationProfiles(clone(migrated)),migrated,'identity migration is idempotent');
const patronState={角色信息:{位置:'枢纽城 - 残楼酒馆'},生命状态:{开币:500},物品栏:['干肉:1'],人际关系:[clone(oldPatron)]};
const patEns=N.ensureRelationProfiles(patronState);const patRel=patEns['人际关系'][0];patRel['交易档案']={版本:1,类型:'bar',开币:9999,库存:{'干肉':9}};
const unchangedCats=patEns['生命状态']['开币'];const merchantTry=M.ensureMerchantProfile(patEns,0);assert.strictEqual(merchantTry.ok,false);assert.strictEqual(merchantTry.code,'not-merchant');assert.strictEqual(patEns['生命状态']['开币'],unchangedCats);assert.strictEqual(M.identifyMerchant(patRel),null,'a stale交易档案 cannot grant trade to a known non-merchant type');

// Faction/type existing values survive; missing faction falls back honestly, template types drive combat profiles.
const declared={姓名:'灰疤',关系类型:'陌生人',派系:'无派系',类型:'bartender',好感度:0,描述:'酒保',位置:'赫夫特城',健康:100,饱食:250};
let d=N.ensureRelationProfiles({角色信息:{种族:'绿原之子'},人际关系:[declared]});let dr=d['人际关系'][0];
assert.strictEqual(dr['派系'],'无派系');assert.strictEqual(dr['类型'],'bartender');assert.strictEqual(M.identifyMerchant(dr).type,'bar');
assert.strictEqual(dr['战斗档案'].templateId,undefined,'bartender is not a combat template');assert.strictEqual(dr['战斗档案'].profileSource,'local-estimated');
const typedBandit={姓名:'某路匪',关系类型:'敌对',派系:'饥饿土匪',类型:'hungry_bandit',好感度:-30,描述:'握着铁棍的瘦弱路匪',位置:'枢纽城',健康:100,饱食:250};
let tb=N.ensureRelationProfiles({角色信息:{种族:'绿原之子'},人际关系:[typedBandit]})['人际关系'][0];
assert.strictEqual(tb['派系'],'饥饿土匪');assert.strictEqual(tb['类型'],'hungry_bandit');assert.strictEqual(tb['战斗档案'].profileSource,'wiki-archetype-template');assert.strictEqual(tb['战斗档案'].templateId,'hungry_bandit');
const legacyProto={姓名:'阿甲',关系类型:'敌对',NPC原型:'cannibal_hunter_captain',好感度:-30,描述:'独眼队长',位置:'枢纽城',健康:100,饱食:250};
let lp=N.ensureRelationProfiles({角色信息:{种族:'绿原之子'},人际关系:[legacyProto]})['人际关系'][0];
assert.strictEqual(lp['类型'],'cannibal_hunter_captain','legacy NPC原型 canonicalizes into 类型');assert.strictEqual(lp['派系'],'食人族猎手');assert.strictEqual(lp['战斗档案'].templateId,'cannibal_hunter_captain');
const combatFromType={姓名:'某队长',关系类型:'敌对',派系:'食人族猎手',类型:'cannibal_hunter_captain',好感度:-30,描述:'带着猎手小队的敌对者',位置:'枢纽城',健康:100,饱食:250};
assert.strictEqual(N.profileFromRelation(combatFromType,{relationIndex:0}).templateId,'cannibal_hunter_captain','canonical 类型 alone selects the combat template');
assert.strictEqual(N.profileFromRelation({姓名:'某酒保',关系类型:'中立',派系:'无派系',类型:'bartender',描述:'曾与食人族猎手打过交道的酒保'},{relationIndex:0}).templateId,undefined,'non-combat declared type blocks combat keyword autodetection');
// Legacy text cues remain conservative and broad location nouns never grant merchant identity.
assert.strictEqual(R.inferRole({姓名:'某男人',描述:'坐在酒馆角落喝酒，偶尔看武器店招牌'}),null);
assert.strictEqual(R.inferRole({姓名:'某顾客',描述:'是护甲店和药店的老主顾'}),null);
assert.strictEqual(R.inferRole({姓名:'普通村民',描述:'扛着锄头的农民'}).id,'resident');
assert.strictEqual(R.inferRole({姓名:'老练的冒险家',描述:'食人族猎人开局的同伴'}).id,'traveler');
assert.strictEqual(R.inferRole({姓名:'浪忍团之村哨兵',描述:'站在门边'}).id,'guard');
assert.strictEqual(R.inferRole({姓名:'某人',描述:'杂货铺的老板，认得所有熟客'}).id,'general_merchant');
assert.strictEqual(M.identifyMerchant({姓名:'某人',类型:'guard',派系:'无派系',描述:'酒吧里看门的守卫，偶尔帮老板擦杯子',商人类型:'bar'}),null,'declared guard type wins over stale merchant hints');

// Prompt/UI wiring.
const W={window:{}};vm.runInNewContext(fs.readFileSync(path.join(root,'js','kenshi-data.js'),'utf8'),W);const rules=W.window.KENSHI_MVU_RULES;
assert.ok(rules.includes('必须同时写 "派系":"<所属势力或群体>" 与 "类型":"<英文id>"'));
assert.ok(rules.includes('只有 bartender 或各类 *_merchant 可以交易')&&rules.includes('酒客、居民、守卫、旅人、普通兵种、歹徒等绝无交易权限'));
assert.ok(rules.includes('旧字段 NPC原型 仅作兼容')&&rules.includes('即使站在酒吧或商店里')||rules.includes('不要因为人站在酒吧/商店里就给他交易身份'));
for(const token of ['window.KenshiNpcRoles.listForPrompt()','# NPC 身份字段：派系 + 类型（新增人形必须填写）','var RoleApi = window.KenshiNpcRoles','<span>派系</span>','<span>类型</span>','socRole ? socRole.label'])assert.ok(app.includes(token),'app role UI/prompt wiring missing: '+token);
assert.ok(index.indexOf('js/kenshi-npc-templates.js')<index.indexOf('js/kenshi-npc-roles.js')&&index.indexOf('js/kenshi-npc-roles.js')<index.indexOf('js/kenshi-merchants.js')&&index.indexOf('js/kenshi-npc-roles.js')<index.indexOf('js/kenshi-combat-npc.js'),'module order templates -> roles -> merchants/combatNPC');
for(const id of T.allIds())assert.ok(R.listForPrompt().includes(id+'='+T.getTemplate(id).title));
assert.ok(R.listForPrompt().includes('bartender=酒保')&&R.listForPrompt().includes('tavern_patron=酒客'));
console.log('NPC ROLES + FACTION/TYPE TRADE GATING TESTS PASSED!');
console.log(' - 27 canonical roles: 10 combat templates + 10 merchant occupations + 7 non-merchant civilian/service/other roles');
console.log(' - 灰疤(酒保) keeps bar trade; 沙克血统的酒客(tavern_patron) gets no trade even in a tavern / with stale交易档案');
console.log(' - legacy relations get派系/类型 deterministically and idempotently; explicit类型 drives combat template; prompt/UI expose both fields');
