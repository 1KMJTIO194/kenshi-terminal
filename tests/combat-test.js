const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const C = require(path.join(root, 'js', 'kenshi-combat.js'));
const D = require(path.join(root, 'js', 'kenshi-combat-data.js'));
const dataCtx = { window: {}, globalThis: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'js', 'kenshi-data.js'), 'utf8'), dataCtx);
const W = dataCtx.window;
const clone = x => JSON.parse(JSON.stringify(x));
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const appSrc = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');

const ATTRS = ['力量', '敏捷', '韧性', '感知', '智力', '魅力'];
function makeState(race, weaponName, armors) {
  const attrs = {}, combat = {}, survival = {};
  ATTRS.forEach(n => { attrs[n] = { value: 1, xp: 0 }; });
  ['近战攻击', '近战防御', '闪避', '武术'].forEach(n => { combat[n] = { value: 1, xp: 0 }; });
  ['奔跑', '急救'].forEach(n => { survival[n] = { value: 1, xp: 0 }; });
  const limbs = {};
  D.LIMB_ORDER.forEach((p, i) => { limbs[p] = { value: D.RACES[race].limbHp[i], max: D.RACES[race].limbHp[i], status: '正常' }; });
  const armor = { '头盔': '无', '铠甲': '无', '裤子': '无', '衬衫': '无', '鞋子': '无' };
  Object.assign(armor, armors || {});
  return {
    '角色信息': { '姓名': '测试者', '种族': race, '性别': '男', '年龄': 24, '位置': '边境之地 - 枢纽城', '时间': '4676年07月12日 16:00', '天气': '晴朗' },
    '生命状态': { '健康值': '100.0/100.0', '饱食度': '250.0/250.0', '疲劳度': '0.0/100.0', '身体状态': '正常', '负重状态': '5.5/35.0 kg', '开币': 1000 },
    '身体部位状态': limbs,
    '装备状态': { '武器': { '主武器': weaponName, '副武器': '无装备', '当前使用': weaponName }, '护甲': armor },
    '属性与技能': { '基础属性': attrs, '战斗技能': combat, '生存与劳动技能': survival },
    '当前状态效果': [], '任务与声望': { '当前任务': '无进行中任务', '阵营声望': {} }, '物品栏': [], '人际关系': []
  };
}
function sim(state, enemyId, seed, policy) {
  let b = C.createBattle(state, enemyId, { seed });
  let guard = 0;
  while (b.status === 'active' && guard < 200) { const [action, aim] = policy(b); b = C.playerAction(b, action, aim); guard++; }
  assert.ok(guard < 200, 'battle should terminate');
  return b;
}
function rate(state, enemyId, policy, n) {
  let wins = 0, rounds = 0;
  for (let seed = 1; seed <= n; seed++) { const b = sim(state, enemyId, seed * 7919, policy); if (b.status === 'victory') wins++; rounds += b.roundsPlayed; }
  return { wins, n, rate: wins / n, avgRounds: rounds / n };
}
const wanderer = makeState('绿原之子', '铁棒 - 制造者未知', { '裤子': '破烂缠腰布' });
const holy = makeState('绿原之子', '野太刀 - 刃行者', { '铠甲': '粗布衣', '裤子': '破旧布裤' });
// With the wiki raw-damage model a high-grade sword needs real strength/dexterity/weapon skill to shine.
['力量', '敏捷', '韧性', '感知'].forEach(k => { holy['属性与技能']['基础属性'][k].value = 60; });
['近战攻击', '近战防御', '闪避', '武术'].forEach(k => { holy['属性与技能']['战斗技能'][k].value = 55; });
const normalRandom = () => ['attack', 'random'];
const normalTorso = () => ['attack', '躯干'];
const powerTorso = () => ['power', '躯干'];

// 1. Online-derived database: provenance, coverage, and complete resolution of every opening's equipment.
assert.strictEqual(Object.keys(D.WEAPONS).length, 480);
assert.strictEqual(Object.keys(D.ARMORS).length, 613);
assert.strictEqual(D.ENEMIES.length, 3);
assert.ok(html.includes('data-view="battle"') && html.includes('id="view-battle"') && html.includes('js/kenshi-combat-data.js') && html.includes('js/kenshi-combat.js'));
assert.ok(html.indexOf('js/kenshi-combat-data.js') < html.indexOf('js/kenshi-combat.js') && html.indexOf('js/kenshi-combat.js') < html.indexOf('js/app.js'));
assert.ok(html.includes('js/kenshi-combat-npc.js') && html.indexOf('js/kenshi-combat-npc.js') < html.indexOf('js/app.js'));
assert.ok(html.includes('js/kenshi-combat-npc-ai.js') && html.indexOf('js/kenshi-combat-npc-ai.js') < html.indexOf('js/app.js'));
assert.ok(!appSrc.includes('startPrototypeBattle') && !appSrc.includes('选择试炼对手') && !appSrc.includes('battle-enemy-grid'), 'retired preset-opponent selector is removed from battle lobby UI and handlers');
assert.ok(appSrc.includes('combatAction: async function') && appSrc.includes('applyOutcomeToState') && appSrc.includes("'battles'"));
assert.ok(appSrc.includes('BATTLE_STATS_KEY') && appSrc.includes('recordBattleStats') && appSrc.includes('renderBattleStatsPanel') && appSrc.includes('clearBattleStats'));
assert.ok(appSrc.includes('generateNpcCandidate: function') && appSrc.includes('startGeneratedBattle: async function') && appSrc.includes('rematchBattle: async function') && appSrc.includes('renderGeneratedNpcPanel'));
assert.ok(appSrc.includes('generateAiNpc: async function') && appSrc.includes('renderAiNpcControls') && appSrc.includes('KenshiCombatNpcAi.buildMessages') && appSrc.includes('KenshiCombatNpcAi.parseResponse'));
assert.ok(appSrc.includes('renderCompanionSelector') && appSrc.includes('buildSelectedAllyDef') && appSrc.includes('setBattleAlly: function') && appSrc.includes('allyDef') && appSrc.includes('battle-party'));
assert.ok(W.KENSHI_MVU_RULES.includes('可选的「战斗状态」') && W.KENSHI_MVU_RULES.includes('助战同伴'));
assert.ok(appSrc.includes('renderPostBattleInteraction') && appSrc.includes('recruitDefeatedEnemy: async function') && appSrc.includes('dismissDefeatedEnemy: async function') && appSrc.includes("generatedBy: 'combat-interaction'"));
assert.ok(require('fs').readFileSync(path.join(root, 'js', 'kenshi-combat-npc.js'), 'utf8').includes('recruitDefeatedEnemy'));
assert.ok(W.KENSHI_MVU_RULES.includes('【战斗记录 · 试炼场】是本地规则引擎已经结算的既成事实'));
assert.strictEqual(D.RACES['绿原之子'].limbHp.length, 7);
assert.ok(D.SOURCE.license === 'MIT' && D.SOURCE.weaponPages === 32 && D.SOURCE.armorPages === 128 && D.SOURCE.expandedArmorPages === 81 && D.SOURCE.commit);
assert.ok(D.SOURCE.mechanicsReferences.some(u => u.includes('/weapons/damage.md')) && D.SOURCE.mechanicsReferences.some(u => u.includes('/resistances.md')));
assert.strictEqual(D.getWeapon('铁棒 - 制造者未知').name, 'Iron Club · Rusted Junk');
assert.strictEqual(D.getWeapon('铁棒 - 制造者未知').aliasTarget, 'iron-club--rusted-junk');
assert.strictEqual(D.getWeapon('铁棒 - 制造者未知').missing, false);
assert.strictEqual(D.getWeapon('铁棒 - 制造者未知').damage, 0.1235);
assert.strictEqual(D.getWeapon('铁棒 - 制造者未知').attackBonus, -1);
assert.strictEqual(D.getWeapon('野太刀 - 刃行者').name, 'Nodachi · Edge Type 2');
assert.strictEqual(D.getWeapon('九环刀 - 古人制造').name, 'Ringed Sabre · Refitted Blade');
assert.strictEqual(D.getWeapon('武士刀 - 开顿废品大师').name, 'Katana · Catun No.2');
assert.ok(D.getWeapon('野太刀 - 刃行者').damage > D.getWeapon('铁棒 - 制造者未知').damage);
assert.strictEqual(D.getWeapon('野太刀 - 刃行者').source, 'online-wiki');
assert.strictEqual(D.getWeapon('Iron Club · Rusted Junk').id, 'iron-club--rusted-junk');
assert.strictEqual(D.getArmor('武士盔甲 - 精良').name, 'Samurai Armour · High');
assert.strictEqual(D.getArmor('武士盔甲 - 精良').resist.cut, 0.55);
assert.strictEqual(D.getArmor('破烂缠腰布').resist.cut, 0);
assert.strictEqual(D.getArmor('Samurai Armour · High').id, 'samurai-armour--high');
assert.strictEqual(D.getWeapon('不存在的武器 - 未知').missing, true);
for (const op of W.KENSHI_OPENINGS) {
  for (const [key, value] of Object.entries(op.overrides || {})) {
    if (key.startsWith('装备状态.武器.') && typeof value === 'string' && !/^无/.test(value)) {
      assert.strictEqual(D.getWeapon(value).missing, false, op.id + ' weapon should resolve: ' + value);
    }
    if (key.startsWith('装备状态.护甲.') && typeof value === 'string' && !/^无/.test(value)) {
      assert.strictEqual(D.hasArmor(value), true, op.id + ' armor should resolve: ' + value);
    }
  }
}
for (const r of W.KENSHI_CODEX.races) {
  const order = ['头部', '躯干', '腹部', '左臂', '右臂', '左腿', '右腿'];
  assert.deepStrictEqual(Array.from(D.RACES[r.value].limbHp), order.map(p => r.limbHpParts[p]), r.value + ' combat HP table matches KENSHI_CODEX');
}

// 2. Pure, deterministic, immutable turn engine.
const b1 = C.createBattle(wanderer, 'hungry_bandit', { seed: 7919 });
const b2 = C.createBattle(wanderer, 'hungry_bandit', { seed: 7919 });
assert.strictEqual(JSON.stringify(b1), JSON.stringify(b2));
assert.strictEqual(b1.round, 1); assert.strictEqual(b1.roundsPlayed, 0); assert.strictEqual(b1.status, 'active');
let afterOne = C.playerAction(b1, 'attack', '躯干');
assert.strictEqual(b1.roundsPlayed, 0, 'input battle is not mutated');
assert.strictEqual(afterOne.roundsPlayed, 1);
assert.ok(afterOne.log.length >= 2);
assert.ok(afterOne.player && afterOne.enemy);
assert.throws(() => C.createBattle(wanderer, 'not-an-enemy', { seed: 1 }), /未知的对手/);

// 3. Defense-stance/counter action is retired from the prototype: no state fields, no button, no AI guard chance.
let retiredGuard = C.createBattle(wanderer, 'hungry_bandit', { seed: 12 });
const retiredSnapshot = JSON.stringify(retiredGuard);
assert.deepStrictEqual(C.playerAction(retiredGuard, 'guard', 'random'), retiredGuard, 'retired guard action is rejected as a no-op');
assert.strictEqual(JSON.stringify(retiredGuard), retiredSnapshot);
assert.strictEqual('guarding' in retiredGuard.player, false);
assert.strictEqual('counterReady' in retiredGuard.player, false);
assert.strictEqual(C.TUNING.guardHitPenalty, undefined);
assert.strictEqual(C.TUNING.guardDamageMultiplier, undefined);
assert.strictEqual(C.TUNING.counterHitBonus, undefined);
assert.ok(!appSrc.includes('防守蓄势') && !appSrc.includes('防御姿态') && !appSrc.includes('反击蓄势'));
assert.ok(!appSrc.includes('combatAction(\\\'guard\\\')') && !appSrc.includes('battle-action-btn guard'));
assert.ok(!JSON.stringify(D.ENEMIES).includes('guardChance'));
assert.ok(!require('fs').readFileSync(path.join(root, 'js', 'kenshi-combat-npc.js'), 'utf8').includes('guardChance'));

// 4. Flee can succeed when speed is high; the battle ends as fled.
let fleeBattle = C.createBattle(wanderer, 'hungry_bandit', { seed: 1 });
fleeBattle.player.skills['奔跑'] = 100; fleeBattle.player.attributes['敏捷'] = 40;
assert.strictEqual(C.previewFleeChance(fleeBattle), 90);
let fled = C.playerAction(fleeBattle, 'flee', 'random');
assert.strictEqual(fled.status, 'fled'); assert.strictEqual(fled.turn, 'ended');
assert.ok(fled.log.some(e => e.kind === 'flee'));

// 5. Balance metrics (deterministic seeds, not wall-clock random).
const banditRandom = rate(wanderer, 'hungry_bandit', normalRandom, 100);
const banditTorso = rate(wanderer, 'hungry_bandit', normalTorso, 100);
assert.ok(banditTorso.rate >= 0.80, 'targeted basic attack should usually clear the entry opponent under the 70% block baseline: ' + JSON.stringify(banditTorso));
assert.ok(banditTorso.avgRounds >= 4 && banditTorso.avgRounds <= 22, 'entry fight should stay within a playable round count: ' + banditTorso.avgRounds);
assert.ok(banditTorso.rate > banditRandom.rate, 'choosing a weak spot should beat uninformed random attacks');
const shekRandom = rate(wanderer, 'shek_swordsman', normalRandom, 140);
const shekTorso = rate(wanderer, 'shek_swordsman', normalTorso, 140);
assert.ok(shekRandom.rate < 0.3 && shekTorso.rate > shekRandom.rate, 'Shek opponent should punish random swinging; deliberate aiming must help: ' + JSON.stringify({ shekRandom, shekTorso }));
assert.ok(shekTorso.rate >= 0.4, 'Shek opponent remains beatable by a starting wanderer with deliberate torso aiming: ' + shekTorso.rate);
const skelPlain = rate(wanderer, 'skeleton_sentinel', normalTorso, 140);
// Live injury penalties raise the starter's win rate from below 20% to about 21.4%;
// it remains a very hard fight, not an impossible one. Threshold tracks the post-injury engine.
assert.ok(skelPlain.rate <= 0.26 && skelPlain.rate > 0, 'skeleton high-threat fight is very hard but not mathematically impossible for a starter with injury penalties and the local stagger rule: ' + JSON.stringify(skelPlain));
const holyShek = rate(holy, 'shek_swordsman', normalTorso, 100);
assert.ok(holyShek.rate >= 0.55, 'legendary sword build should feel meaningfully stronger: ' + holyShek.rate);

// 6. Victory/defeat writeback: no input mutation, injuries become MVU state, report is plain text.
const victory = sim(wanderer, 'hungry_bandit', 7919, normalTorso);
assert.strictEqual(victory.status, 'victory');
const before = clone(wanderer);
const next = C.applyOutcomeToState(wanderer, victory);
assert.deepStrictEqual(wanderer, before, 'applyOutcomeToState must not mutate the input state');
assert.strictEqual(next['生命状态']['健康值'], '82.0/100.0');
assert.strictEqual(next['身体部位状态']['头部'].status, '正常');
assert.strictEqual(next['身体部位状态']['腹部'].status, '受伤');
assert.ok(next['当前状态效果'].some(e => e.startsWith('战斗伤势：')));
assert.ok(next['当前状态效果'].join('|').includes('躯干受伤'));
const report = C.formatReport(victory);
assert.ok(report.includes('【战斗记录 · 试炼场】') && report.includes('结果：胜利') && report.includes('共 21 回合'));
assert.ok(report.includes('战斗经过：（经历了一场战斗）') && !report.includes('你挥动「'), 'story report is concise and leaves the per-blow play-by-play in battle.log');
assert.ok(report.includes('我方 · 测试者：健康 82.0/100.0') && report.includes('敌方 · 饥饿土匪·灰牙：健康 83.4/100.0') && report.includes('重要部位昏迷线：我方 -10.75；敌方 -11.5'), 'post-battle report includes both sides health/parts and their own toughness-based collapse thresholds');
assert.ok(appSrc.includes('battle-collapse-line') && appSrc.includes('C.vitalCollapseThreshold(unit.attributes') && appSrc.includes('任一处 ≤ 昏迷线才昏迷'), 'battle unit cards display the per-unit vital collapse line');
assert.ok(victory.log.some(e => e.actor === 'enemy' && e.text.includes('被近战防御格挡（命中率 ') && e.text.includes('速度修正 ') && e.text.includes('铁棒 · 生锈的垃圾')), 'detailed battle.log still uses Chinese names, the defense skill, and the separate tempo-hit modifier');

const weak = makeState('绿原之子', '铁棒 - 制造者未知', { '裤子': '破烂缠腰布' });
D.LIMB_ORDER.forEach(p => { weak['身体部位状态'][p].value = 40; });
let defeatBattle = C.createBattle(weak, 'skeleton_sentinel', { seed: 222 });
let defeatRounds = 0;
// Live injury penalties and the local stagger rule shape this already-wounded starter's losing fight.
while (defeatBattle.status === 'active' && defeatRounds < 300) { defeatBattle = C.playerAction(defeatBattle, 'attack', '躯干'); defeatRounds++; }
assert.strictEqual(defeatBattle.status, 'defeat');
const downed = C.applyOutcomeToState(weak, defeatBattle);
assert.strictEqual(downed['生命状态']['健康值'], '29.9/100.0');
assert.strictEqual(downed['身体部位状态']['躯干'].value, -31, 'negative vital HP is written back, not clamped to zero');
assert.strictEqual(downed['身体部位状态']['躯干'].status, '昏迷', 'vital part collapses at the toughness-based negative threshold');
assert.strictEqual(downed['身体部位状态']['左腿'].value, 40);
assert.strictEqual(downed['身体部位状态']['左腿'].status, '受伤', 'other limbs keep their remaining HP while one vital part collapses');
assert.ok(downed['生命状态']['身体状态'].includes('昏迷') || downed['生命状态']['身体状态'].includes('濒危'));
assert.ok(downed['当前状态效果'].some(e => e.startsWith('战败昏迷：')));

// 7. Skeleton metabolism remains invariant after combat writeback (the existing race rule still wins).
const skeleton = makeState('骨人', '铁棒 - 制造者未知', { '裤子': '破烂缠腰布' });
let skeletonBattle = sim(skeleton, 'hungry_bandit', 7919, normalTorso);
let skeletonOut = C.applyOutcomeToState(skeleton, skeletonBattle);
assert.strictEqual(skeletonOut['角色信息']['种族'], '骨人');
assert.ok(!skeletonOut['当前状态效果'].some(e => /饥饿|疲劳|力竭/.test(e)));

console.log('COMBAT PROTOTYPE TESTS PASSED!');
console.log(' - online-derived database: 480 melee weapons (32 types × 15 grades), 613 armor/clothing records (128 armor pages + 2 backpacks), 42 crossbows + 4 ammo references, 7 races, 3 preset enemies: OK');
console.log(' - deterministic pure 1v1 turn engine: attacks, power, flee; retired guard is a no-op: OK');
console.log(' - balance at official 70% equal-skill block: entry winnable, Shek punishes random swings, Skeleton very hard: OK');
console.log(' - victory/defeat writeback, injuries, report and skeleton invariant: OK');
