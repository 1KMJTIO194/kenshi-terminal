const assert = require('assert');
const path = require('path');
const root = path.join(__dirname, '..');
const C = require(path.join(root, 'js', 'kenshi-combat.js'));
const D = require(path.join(root, 'js', 'kenshi-combat-data.js'));
const N = require(path.join(root, 'js', 'kenshi-combat-npc.js'));
const S = require(path.join(root, 'js', 'kenshi-skills.js'));
const P = require(path.join(root, 'js', 'kenshi-progression.js'));
const clone = x => JSON.parse(JSON.stringify(x));

function legacyState(weapon, armor) {
  const attrs = {}, combat = {}, stealth = {}, survival = {}, limbs = {};
  ['力量', '敏捷', '韧性', '感知', '智力', '魅力'].forEach(n => { attrs[n] = { value: 1, xp: 0 }; });
  ['近战攻击', '近战防御', '远程攻击', '闪避', '武术'].forEach(n => { combat[n] = { value: 1, xp: 0 }; });
  ['潜行', '开锁', '偷窃', '暗杀'].forEach(n => { stealth[n] = { value: 1, xp: 0 }; });
  ['急救', '科技知识', '游泳', '奔跑', '综合劳动'].forEach(n => { survival[n] = { value: 1, xp: 0 }; });
  D.LIMB_ORDER.forEach((p, i) => { limbs[p] = { value: D.RACES['绿原之子'].limbHp[i], max: D.RACES['绿原之子'].limbHp[i], status: '正常' }; });
  return {
    '角色信息': { '姓名': '测试者', '种族': '绿原之子' }, '生命状态': { '健康值': '100.0/100.0', '负重状态': '5.5/35.0 kg' },
    '身体部位状态': limbs, '装备状态': { '武器': { '主武器': weapon, '副武器': '无装备', '当前使用': weapon }, '护甲': armor || { '头部': '无', '上半身': '无', '下半身': '破烂缠腰布', '鞋子': '无', '腰部': '无', '内衣': '无', '内裤': '无' } },
    '属性与技能': { '基础属性': attrs, '战斗技能': combat, '潜行技能': stealth, '生存与劳动技能': survival }, '物品栏': [], '当前状态效果': []
  };
}
function simulate(state, enemyId, seed, policy) {
  let b = C.createBattle(state, enemyId, { seed });
  let n = 0;
  while (b.status === 'active' && n < 120) { const [act, aim] = policy(b); b = C.playerAction(b, act, aim); n++; }
  assert.ok(n < 120, 'battle should terminate');
  return b;
}
const torso = () => ['attack', '躯干'];

// New log events include structured attacker/defender so XP never has to parse prose.
const legacy = legacyState('铁棒 - 制造者未知');
const state = S.migrateState(legacy);
const battle = simulate(state, 'hungry_bandit', 7919, torso);
assert.strictEqual(battle.status, 'victory');
const sampleLog = battle.log.find(e => e.actor === 'player' && e.kind === 'attack');
assert.ok(sampleLog.attacker === 'player' && sampleLog.defender === 'enemy' && sampleLog.kind === 'attack');
const before = JSON.stringify(state), battleBefore = JSON.stringify(battle);
const xp = P.applyBattleXP(state, battle);
assert.strictEqual(xp.ok, true);
assert.strictEqual(JSON.stringify(state), before, 'applyBattleXP must not mutate input state');
assert.strictEqual(JSON.stringify(battle), battleBefore, 'applyBattleXP must not mutate battle');
const award = Object.fromEntries(xp.awards.map(a => [a.skill, a.amount]));
assert.ok(award['近战攻击'] > 0 && award['近战防御'] > 0 && award['钝器'] > 0);
assert.ok(award['韧性'] > 0 && award['敏捷'] > 0 && award['力量'] > 0);
assert.ok(!award['躲闪'] && !award['武术'] && !award['武士刀'], 'armed iron-club fight trains blunt rather than other weapon skills');
// Swapping only the equipped weapon type switches the awarded weapon skill: katana -> 武士刀, never 钝器.
const katanaState = clone(state);
katanaState['装备状态']['武器']['主武器'] = '武士刀 - 开顿废品大师';
katanaState['装备状态']['武器']['当前使用'] = '武士刀 - 开顿废品大师';
const katanaBattle = C.playerAction(C.createBattle(katanaState, 'hungry_bandit', { seed: 7919 }), 'attack', '躯干');
const kx = P.applyBattleXP(katanaState, katanaBattle);
const ka = Object.fromEntries(kx.awards.map(a => [a.skill, a.amount]));
assert.ok(ka['武士刀'] > 0 && !ka['钝器'], 'weapon-category skill follows equipped weapon type: ' + JSON.stringify(ka));
assert.strictEqual(katanaBattle.player.weaponSkillName, '武士刀', 'battle unit exposes the active weapon-category skill');
assert.strictEqual(xp.state['属性与技能']['战斗技能']['近战攻击'].xp, award['近战攻击']);
assert.strictEqual(xp.state['属性与技能']['武器技能']['钝器'].xp, award['钝器']);
assert.ok(xp.summary.includes('近战攻击 +') && xp.summary.includes('钝器 +') && xp.summary.includes('力量 +'));
// Strength uses B × 0.55 × combat-weight clamped; xp is percentage points of one level (B×100).
assert.ok(award['力量'] > 0 && award['力量'] < 25, 'starter strength advances from attacks with the researched small coefficient');

// Race XP multiplier applies to the same battle result (沙克近战攻击 ×1.2, 力量 ×1.1, etc.).
const shekState = clone(state); shekState['角色信息']['种族'] = '沙克族';
const shekXp = P.applyBattleXP(shekState, battle);
const sa = Object.fromEntries(shekXp.awards.map(a => [a.skill, a.amount]));
// Continuous current-skill decay makes a faster race level slightly faster within the bar,
// so totals are very close to, but not bit-for-bit, the flat multiplier product.
assert.ok(Math.abs(sa['近战攻击'] / award['近战攻击'] - 1.2) < 0.02);
assert.ok(Math.abs(sa['力量'] / award['力量'] - 1.1) < 0.02);
assert.ok(Math.abs(sa['敏捷'] / award['敏捷'] - 0.8) < 0.02);
assert.ok(Math.abs(sa['韧性'] / award['韧性'] - 1.2) < 0.02);

// Relative-level factor: higher own attack vs weaker opponent is penalized; underdog is rewarded (caps 0.1 / 6).
assert.strictEqual(P.relativeFactor(12, 12), 1);
assert.ok(Math.abs(P.relativeFactor(22, 12) - 0.6) < 1e-9);
assert.ok(Math.abs(P.relativeFactor(60, 12) - 0.1) < 1e-9);
assert.ok(Math.abs(P.relativeFactor(2, 12) - 2) < 1e-9);
assert.ok(Math.abs(P.relativeFactor(1, 55) - 6) < 1e-9);
assert.strictEqual(P.relativeFactor(1, 200), 6, 'underdog bonus caps at 600%');
// Researched decreasing level multiplier: same event at level 10 gives ~68× the XP of level 90.
const closeTo=(a,b,eps=1e-12)=>assert.ok(Math.abs(a-b)<eps,a+' != '+b);
closeTo(P.levelMultiplier(10), Math.pow(91 / 101, 2));
closeTo(P.levelMultiplier(90), Math.pow(11 / 101, 2));
closeTo(P.levelMultiplier(10) / P.levelMultiplier(90), Math.pow(91 / 11, 2), 1e-9);
assert.ok(P.levelMultiplier(10) / P.levelMultiplier(90) > 68 && P.levelMultiplier(10) / P.levelMultiplier(90) < 69);
closeTo(P.levelMultiplier(100), Math.pow(1 / 101, 2));
assert.strictEqual(P.TUNING.xpBase, 0.075);
assert.strictEqual(P.TUNING.xpScale, 100);
// Verify the multiplier is actually applied by applyBattleXP: same battle/reply, only attack level differs.
const level10State = clone(state), level90State = clone(state);
level10State['属性与技能']['战斗技能']['近战攻击'].value = 10;
level90State['属性与技能']['战斗技能']['近战攻击'].value = 90;
const lv10Xp = P.applyBattleXP(level10State, battle), lv90Xp = P.applyBattleXP(level90State, battle);
const lv10Award = lv10Xp.awards.find(a => a.skill === '近战攻击').amount;
const lv90Award = lv90Xp.awards.find(a => a.skill === '近战攻击').amount;
// Within the same bar the level-10 fraction rises and decays a little further, so the
// whole-battle ratio can differ slightly from the exact zero-fraction ratio (68.44).
assert.ok(lv10Award / lv90Award > 67.9 && lv10Award / lv90Award < 68.44, 'real battle awards use the continuous level multiplier: ' + (lv10Award / lv90Award));
assert.ok(lv10Award > 0 && lv90Award > 0);
closeTo(P.strengthCoefficient({ attributes: { '力量': 1 } }, D.getWeapon('铁棒 - 制造者未知'), false, 1), 0.22);
closeTo(P.strengthCoefficient({ attributes: { '力量': 1 } }, D.getWeapon('赤手空拳'), true, 0.25), 0.75);
closeTo(P.parseLoadFreedom('5.5/35.0 kg'), 1);
assert.ok(P.parseLoadFreedom('100/35.0 kg') < 1 && P.parseLoadFreedom('100/35.0 kg') > 0);
// At 10↔10 equal skills, level 10 gets 0.8119× the base; at 90↔90 level 90 gets 0.01186×.
assert.ok(P.levelMultiplier(10) > 0.8 && P.levelMultiplier(90) < 0.012);

// Level-up loop: near-threshold XP gains a level and carries remainder; level 100 gets no XP.
const near = clone(state); near['属性与技能']['战斗技能']['近战攻击'].xp = 99.5;
const burst = P.applyBattleXP(near, battle);
const la = burst.state['属性与技能']['战斗技能']['近战攻击'];
assert.ok(la.value >= 2 && burst.levelUps.some(u => u.skill === '近战攻击' && u.from === 1 && u.to === 2));
assert.ok(la.xp < S.requiredXP(la.value) && la.xp >= 0);
const maxed = clone(state); maxed['属性与技能']['战斗技能']['近战攻击'].value = 100; maxed['属性与技能']['战斗技能']['近战攻击'].xp = 99;
const maxXp = P.applyBattleXP(maxed, battle);
assert.strictEqual(maxXp.state['属性与技能']['战斗技能']['近战攻击'].value, 100);
assert.strictEqual(maxXp.state['属性与技能']['战斗技能']['近战攻击'].xp, 0);

// Unarmed: martial arts/dodge path, no weapon-skill XP.
const unarmedState = S.migrateState(legacyState('赤手空拳'));
let unarmedBattle = null;
for (let seed = 1; seed <= 30 && !unarmedBattle; seed++) { const b = simulate(unarmedState, 'hungry_bandit', seed * 7919, torso); if (b.log.some(e => e.actor === 'player' && e.kind === 'attack')) unarmedBattle = b; }
assert.ok(unarmedBattle);
const ux = P.applyBattleXP(unarmedState, unarmedBattle);
const ua = Object.fromEntries(ux.awards.map(a => [a.skill, a.amount]));
assert.ok(ua['武术'] > 0 && ua['敏捷'] > 0 && (ua['躲闪'] > 0 || ua['力量'] > 0));
assert.ok(!ua['近战攻击'] && !ua['钝器'] && !ua['武士刀']);

// No log / no state fails safely; pre-upgrade battle logs without defender still award offensive XP only.
assert.strictEqual(P.applyBattleXP(state, null).ok, false);
const oldLogBattle = clone(battle); oldLogBattle.log.forEach(e => { delete e.defender; delete e.attacker; });
const oldLogXp = P.applyBattleXP(state, oldLogBattle);
assert.ok(oldLogXp.ok && Object.fromEntries(oldLogXp.awards.map(a => [a.skill, a.amount]))['近战攻击'] > 0);
assert.ok(!Object.fromEntries(oldLogXp.awards.map(a => [a.skill, a.amount]))['近战防御'], 'old logs without structured defender do not guess defensive awards');

// Integration contract in app.js.
const fs = require('fs'), html = fs.readFileSync(path.join(root, 'index.html'), 'utf8'), app = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');
assert.ok(html.indexOf('js/kenshi-skills.js') < html.indexOf('js/kenshi-progression.js') && html.indexOf('js/kenshi-progression.js') < html.indexOf('js/app.js'));
assert.ok(app.includes('KenshiProgression.applyBattleXP') && app.includes('battle.xpSummary') && app.includes('【技能成长】') && app.includes('battle.xpSummary ?'));

console.log('BATTLE XP PROGRESSION TESTS PASSED!');
console.log(' - armed victory awards 近战攻击/钝器/近战防御/韧性/敏捷/力量 (researched event/strength coefficients), input immutable: OK');
console.log(' - race multipliers, relative-level factor caps, level-ups and level-100 cap: OK');
console.log(' - unarmed awards 武术/敏捷/躲闪 path only; old logs without defender fail safe: OK');
