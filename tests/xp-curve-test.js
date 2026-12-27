const assert = require('assert');
const path = require('path');
const root = path.join(__dirname, '..');
const S = require(path.join(root, 'js', 'kenshi-skills.js'));
const P = require(path.join(root, 'js', 'kenshi-progression.js'));

// Schema 3: one fixed 100-point bar per level; xp is the fractional part of the skill.
assert.strictEqual(S.VERSION, 'skills-schema-3');
assert.strictEqual(S.XP_PER_LEVEL, 100);
assert.strictEqual(S.requiredXP(1), 100);
assert.strictEqual(S.requiredXP(50), 100);
assert.strictEqual(S.requiredXP(90), 100);
assert.strictEqual(P.TUNING.xpBase, 0.075);
assert.strictEqual(P.TUNING.xpScale, 100);

function baseState() {
  return S.migrateState({
    '角色信息': { '种族': '绿原之子' },
    '生命状态': { '负重状态': '5.5/35.0 kg' },
    '属性与技能': { schemaVersion: 3, '基础属性': { '力量': { value: 100, xp: 0 } }, '战斗技能': { '近战攻击': { value: 0, xp: 0 } } }
  });
}
// A minimal resolved battle containing only player offensive hits. Every hit uses an equal-skill
// armed attacker with coefficient 1 for 近战攻击, race 1, no SOL bonus and no damage multiplier.
const battle = {
  player: { weaponName: '铁棒 - 制造者未知', skills: { '近战攻击': 1, '近战防御': 1, '闪避': 1, '武术': 1, '武器技能': 1 }, attributes: { '力量': 100, '敏捷': 10, '韧性': 1 } },
  enemy: { weaponName: '铁棒 - 制造者未知', skills: { '近战攻击': 1, '近战防御': 1, '闪避': 1, '武术': 1, '武器技能': 1 }, attributes: { '力量': 1, '敏捷': 1, '韧性': 1 } },
  log: []
};
function hitLog(n) { return Array.from({ length: n }, () => ({ kind: 'attack', actor: 'player', hit: true, blocked: false })); }
function applyHits(count) { return P.applyBattleXP(baseState(), Object.assign({}, battle, { log: hitLog(count) })); }

// User-supplied anchors from X(L)=101L/(101−L). Because every whole level is 100 points and
// decay uses value+xp/100, real applyBattleXP runs hit these levels at exactly these hit counts.
const anchors = [[148, 10, 0.724644], [333, 20, 3.427692], [569, 30, 1.25488], [1320, 50, 0.80724], [3041, 70, 0.933408], [5130, 80, 0.457836], [11018, 90, 0.181088], [66660, 99, 0.011552]];
for (const [hits, lv, expectedXp] of anchors) {
  const r = applyHits(hits);
  const a = r.state['属性与技能']['战斗技能']['近战攻击'];
  assert.strictEqual(a.value, lv, hits + ' coefficient-1 equal hits should reach Lv' + lv + ': ' + JSON.stringify(a));
  assert.ok(Math.abs(a.xp - expectedXp) < 1e-6, 'remaining bar at Lv' + lv + ': ' + a.xp);
  assert.ok(a.xp >= 0 && a.xp < 100);
}
// Actual first arrival in our discrete 6-decimal implementation. It equals the rounded
// supplied table through Lv50 and is only 1–3 hits earlier at 70/80/90/99.
const firstArrival = [[10, 148], [20, 333], [30, 569], [50, 1320], [70, 3040], [80, 5129], [90, 11016], [99, 66657]];
for (const [lv, hits] of firstArrival) {
  assert.strictEqual(levelAfter(hits, 0), lv, 'first arrival at Lv' + lv + ' is ' + hits + ' hits');
  assert.strictEqual(levelAfter(hits - 1, 0), lv - 1, 'one hit before first arrival at Lv' + lv + ' is still Lv' + (lv - 1));
}
// One hit at the bottom of two levels: expected = 7.5 × ((101 − (L + xp/100))/101)².
function attackAward(level, xp) {
  const s = baseState(); s['属性与技能']['战斗技能']['近战攻击'] = { value: level, xp: xp };
  const r = P.applyBattleXP(s, Object.assign({}, battle, { log: hitLog(1) }));
  return { a: r.awards.find(x => x.skill === '近战攻击').amount, state: r.state['属性与技能']['战斗技能']['近战攻击'] };
}
const a10 = attackAward(10, 0), a90 = attackAward(90, 0), a10half = attackAward(10, 50);
assert.ok(Math.abs(a10.a - 7.5 * Math.pow(91 / 101, 2)) < 1e-5, 'first hit at Lv10 is 6.0884 points, not 60.88');
assert.ok(Math.abs(a90.a - 7.5 * Math.pow(11 / 101, 2)) < 1e-5, 'first hit at Lv90 is 0.08896 points');
assert.ok(a10half.a < a10.a && Math.abs(a10half.a - 7.5 * Math.pow(90.5 / 101, 2)) < 1e-5, 'decay uses continuous skill value 10.50 inside the bar');
assert.ok(a10.state.xp < 100 && a90.state.xp < 100);
// Fixed 100 points per level does NOT make progression linear: higher levels need many more hits
// because each hit is multiplied by a smaller decay before it reaches the bar.
assert.ok(a10.a / a90.a > 68 && a10.a / a90.a < 69);
// Rounded actual hits needed to cross the next level boundary from value+xp=integer.
const nextBoundaries = [[10, 17], [50, 54], [80, 324], [90, 1237], [99, 68006]];
function levelAfter(hits, startLevel = 0) {
  const s = baseState();
  s['属性与技能']['战斗技能']['近战攻击'] = { value: startLevel, xp: 0 };
  const r = P.applyBattleXP(s, Object.assign({}, battle, { log: hitLog(hits) }));
  return r.state['属性与技能']['战斗技能']['近战攻击'].value;
}
for (const [start, hits] of nextBoundaries) {
  assert.strictEqual(levelAfter(hits - 1, start), start, 'one hit below Lv' + start + '→' + (start + 1) + ' boundary stays at ' + start);
  assert.strictEqual(levelAfter(hits, start), start + 1, hits + ' hits at Lv' + start + ' crosses to ' + (start + 1));
}
console.log('XP CURVE / CUMULATIVE TABLE TESTS PASSED!');
console.log(' - actual first-arrival hits: Lv10=148, Lv20=333, Lv30=569, Lv50=1320, Lv70=3040, Lv80=5129, Lv90=11016, Lv99=66657');
console.log(' - one fixed 100-point bar; decay evaluated at continuous value (value + xp/100); Lv10 hit=6.088 points, Lv90 hit=0.08896 points');
