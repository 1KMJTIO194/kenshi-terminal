const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('D:/角色卡生成器/node_modules/jsdom');
const root = path.join(__dirname, '..');
const P = require(path.join(root, 'js', 'kenshi-progression.js'));
const S = require(path.join(root, 'js', 'kenshi-skills.js'));
const T = require(path.join(root, 'js', 'kenshi-travel.js'));
const W = require(path.join(root, 'js', 'kenshi-world-data.js'));
const clone = x => JSON.parse(JSON.stringify(x));
const near = (actual, expected, eps, msg) => assert.ok(Math.abs(actual - expected) <= eps, (msg || '') + ' actual=' + actual + ' expected=' + expected);

function timedState(race, running, load) {
  return {
    '角色信息': { '姓名': '测试者', '种族': race || '绿原之子' },
    '生命状态': { '负重状态': load || '5.5/35.0 kg' },
    '属性与技能': {
      schemaVersion: 3, '基础属性': {}, '战斗技能': {}, '武器技能': {}, '远程技能': {},
      '潜行技能': {}, '运动技能': { '奔跑': { value: running === undefined ? 1 : running, xp: 0 } },
      '科学技能': {}, '贸易技能': {}
    }
  };
}

// ---- 1. Original time-XP constants and per-minute athletics gain ----------------------------
assert.strictEqual(P.VERSION, 'progression-source-0.5');
assert.strictEqual(T.VERSION, 'travel-run-link-0.2');
assert.strictEqual(P.TUNING.timeXpConstant, 0.02);
assert.strictEqual(P.TUNING.timeXpGainMultiplier, 0.75);
near(P.TUNING.gameDtSecondsPerMinute, 20 / 11, 1e-12);
assert.strictEqual(P.TUNING.athleticsBaseRate, 0.5);
assert.strictEqual(P.TUNING.athleticsFullSpeedMultiplier, 1.5);
assert.strictEqual(typeof P.applyTimedXp, 'function');

const level1Decay = Math.pow((101 - 1) / 101, 2);
// 0.02 is in level units; xpScale=100 converts it to the local 100-point bar.
const perMinuteFullSpeed = 0.02 * (20 / 11) * 0.75 * 100 * 0.5 * 1.5 * level1Decay;
near(perMinuteFullSpeed, 2.005151, 0.00001);

const input = timedState('绿原之子', 1);
const inputBefore = clone(input);
const oneMinute = P.applyTimedXp(input, '奔跑', 1, 0.5 * 1.5, {});
assert.deepStrictEqual(input, inputBefore, 'applyTimedXp must not mutate its input');
assert.strictEqual(oneMinute.ok, true);
assert.strictEqual(oneMinute.levelUps.length, 0);
near(oneMinute.awards[0].amount, perMinuteFullSpeed, 0.00001);
near(oneMinute.state['属性与技能']['运动技能']['奔跑'].xp, perMinuteFullSpeed, 0.00001);
assert.strictEqual(oneMinute.state['属性与技能']['运动技能']['奔跑'].value, 1);

// Level 1 full-speed running: about +2% (2 points on the 100-point bar) per game minute.
assert.ok(oneMinute.awards[0].amount > 2.0 && oneMinute.awards[0].amount < 2.01, 'level 1 full-speed running gains about 2% per game minute');
assert.ok(oneMinute.awards[0].amount > 2, 'the old v0.126 value (~0.02 points/min) is fixed by applying xpScale');
const threeMinutes = P.applyTimedXp(input, '奔跑', 3, 0.75, {});
near(threeMinutes.awards[0].amount, 6.013041, 0.00001);
const sixtyMinutes = P.applyTimedXp(input, '奔跑', 60, 0.75, {});
const oneSixtySix = P.applyTimedXp(input, '奔跑', 166, 0.75, {});
const threeNinetyFour = P.applyTimedXp(input, '奔跑', 394, 0.75, {});
near(sixtyMinutes.awards[0].amount, 118.90226, 0.00001);
near(oneSixtySix.awards[0].amount, 322.194224, 0.00001);
near(threeNinetyFour.awards[0].amount, 732.315727, 0.00001);
assert.strictEqual(sixtyMinutes.state['属性与技能']['运动技能']['奔跑'].value, 2);
near(sixtyMinutes.state['属性与技能']['运动技能']['奔跑'].xp, 18.90226, 0.00001);
near(oneSixtySix.state['属性与技能']['运动技能']['奔跑'].xp, 22.194224, 0.00001);

// One 60-minute call must equal sixty one-minute calls (same per-minute decay / rounding).
let looped = timedState('绿原之子', 1), loopedTotal = 0;
for (let i = 0; i < 60; i++) {
  const step = P.applyTimedXp(looped, '奔跑', 1, 0.75, {});
  looped = step.state; loopedTotal += step.awards[0].amount;
}
assert.deepStrictEqual(looped['属性与技能']['运动技能']['奔跑'], sixtyMinutes.state['属性与技能']['运动技能']['奔跑']);
near(loopedTotal, sixtyMinutes.awards[0].amount, 0.000001);

// Long trip: decay is recalculated after each minute, including after mid-trip level-ups.
assert.strictEqual(sixtyMinutes.levelUps.length, 1);
assert.deepStrictEqual(sixtyMinutes.levelUps[0], { skill: '奔跑', from: 1, to: 2 });
assert.strictEqual(oneSixtySix.levelUps.length, 3, '166 minutes levels up three times while decay keeps changing');
assert.strictEqual(oneSixtySix.state['属性与技能']['运动技能']['奔跑'].value, 4);

// Fractional minutes work without changing the integral-minute result.
const twoMinutes = P.applyTimedXp(input, '奔跑', 2, 0.75, {});
const splitMinutes = P.applyTimedXp(P.applyTimedXp(input, '奔跑', 1, 0.75, {}).state, '奔跑', 1, 0.75, {});
assert.deepStrictEqual(splitMinutes.state['属性与技能']['运动技能']['奔跑'], twoMinutes.state['属性与技能']['运动技能']['奔跑']);

// ---- 2. Encumbrance freedom and running race multipliers ------------------------------------
assert.strictEqual(P.parseLoadFreedom('35.0/35.0 kg'), 1, 'no penalty at exactly full capacity');
assert.strictEqual(P.parseLoadFreedom('0.0/35.0 kg'), 1);
near(P.parseLoadFreedom('70.0/35.0 kg'), 31.5 / 66.5, 1e-12);
near(P.parseLoadFreedom('105.0/35.0 kg'), 29.75 / 99.75, 1e-12);
assert.strictEqual(P.parseLoadFreedom('invalid'), 1);
assert.strictEqual(T.loadFreedom(timedState('绿原之子', 1, '70.0/35.0 kg')), P.parseLoadFreedom('70.0/35.0 kg'));
assert.strictEqual(T.loadFreedom(timedState('绿原之子', 1, '35.0/35.0 kg')), 1);

const freedom = P.parseLoadFreedom('70.0/35.0 kg');
const overloaded = P.applyTimedXp(timedState('绿原之子', 1, '70.0/35.0 kg'), '奔跑', 1, 0.75 * freedom, {});
near(overloaded.awards[0].amount, oneMinute.awards[0].amount * freedom, 0.0001);
const overloadedSixty = P.applyTimedXp(timedState('绿原之子', 1, '70.0/35.0 kg'), '奔跑', 60, 0.75 * freedom, {});
near(overloadedSixty.awards[0].amount, 56.67091, 0.00001);
assert.strictEqual(overloadedSixty.state['属性与技能']['运动技能']['奔跑'].value, 1, 'overloaded 60 minutes does not level up yet');

const races = [
  ['绿原之子', 1], ['焦土之子', 1.2], ['沙克族', 0.8], ['蜂巢族王子', 1.2],
  ['蜂巢族工蜂', 1.2], ['蜂巢族兵蜂', 1], ['骨人', 1]
];
for (const [race, mult] of races) {
  assert.strictEqual(S.getRaceXpMultiplier(race, '奔跑'), mult, race + ' athletics race multiplier');
  const result = P.applyTimedXp(timedState(race, 1), '奔跑', 1, 0.75, {});
  near(result.awards[0].amount, oneMinute.awards[0].amount * mult, 0.00001, race + ' timed award');
}
assert.strictEqual(S.getRaceXpMultiplier('沙克族', '奔跑'), 0.8);
assert.strictEqual(S.getRaceXpMultiplier('焦土之子', '力量'), 0.9, 'existing strength multiplier is unchanged');

// ---- 3. Travel time: original encumbrance speed factor --------------------------------------
const hub = W.getPlace('18919-Newwworld.mod'), squin = W.getPlace('1079-gamedata.base');
assert.ok(hub && squin);
function travelState(load, running) {
  return { '角色信息': { '种族': '绿原之子' }, '生命状态': { '负重状态': load }, '属性与技能': { '运动技能': { '奔跑': { value: running, xp: 0 } } } };
}
const unloadedTravel = T.estimate(travelState('5.5/35.0 kg', 70), hub, squin);
const loadedTravel = T.estimate(travelState('70.0/35.0 kg', 70), hub, squin);
assert.strictEqual(unloadedTravel.loadFreedom, 1);
assert.strictEqual(unloadedTravel.runUnitsPerSec, 105);
assert.strictEqual(unloadedTravel.baseRunUnitsPerSec, 105);
near(unloadedTravel.metersPerSec, 10.5, 1e-9);
near(loadedTravel.loadFreedom, 0.4737, 0.00001);
assert.strictEqual(loadedTravel.baseRunUnitsPerSec, 105);
near(loadedTravel.runUnitsPerSec, 11 + (105 - 11) * (31.5 / 66.5), 0.01);
near(loadedTravel.metersPerSec, (11 + (105 - 11) * (31.5 / 66.5)) * 0.1, 0.001);
assert.ok(loadedTravel.runUnitsPerSec < unloadedTravel.runUnitsPerSec && loadedTravel.gameMinutes > unloadedTravel.gameMinutes, 'encumbrance slows the arrival estimate');
near(loadedTravel.rawDistance, unloadedTravel.rawDistance, 1e-9);
assert.strictEqual(T.runUnits(70, '绿原之子'), 105, 'runUnits keeps exposing the unencumbered maximum');
assert.strictEqual(T.estimate({ '角色信息': { '种族': '绿原之子' } }, hub, squin).loadFreedom, 1, 'missing load text falls back to no penalty');

// ---- 4. app.js wiring: local arrival uses timed XP, fixed sprint, and freedom ----------------
const app = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');
assert.ok(app.includes("Progression.TUNING.athleticsBaseRate*Progression.TUNING.athleticsFullSpeedMultiplier"), 'local arrival counts as full-speed sprint (1.5)');
assert.ok(app.includes("Progression.applyTimedXp(next,'奔跑',est.gameMinutes,runRate,{})"), 'local arrival uses per-minute timed XP');
assert.ok(app.includes("Progression.parseLoadFreedom(state['生命状态']&&state['生命状态']['负重状态'])"), 'running XP uses the encumbrance freedom');
assert.ok(!app.includes('Math.max(0.05,travelHrs'), 'old hourly/lump-sum coefficient floor removed');
assert.ok(!app.includes("applyEventXp(next,'奔跑'"), 'old running event XP call removed');

// ---- 5. Real UI handler: localArrive integration with load-adjusted time and XP -------------
(async () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const vc = new VirtualConsole(); const errs = [];
  vc.on('jsdomError', e => { if (!/IndexedDB|scrollTo/.test(e.message)) errs.push(e.message); });
  vc.on('error', (...a) => errs.push(a.join(' ')));
  const dom = new JSDOM(html.replace(/<script src="[^"]+"><\/script>\s*/g, ''), { url: 'http://localhost/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc });
  const w = dom.window;
  for (const m of html.matchAll(/<script src="([^"]+)"><\/script>/g)) w.eval(fs.readFileSync(path.join(root, m[1]), 'utf8'));
  await new Promise(r => setTimeout(r, 900));
  const stores = {};
  Object.assign(w.ST.idb, { open: async () => {}, get: async (s, id) => stores[s] && stores[s].has(id) ? clone(stores[s].get(id)) : null, put: async (s, r) => { if (!stores[s]) stores[s] = new Map(); stores[s].set(r.id, clone(r)); return r; }, del: async (s, id) => { if (stores[s]) stores[s].delete(id); }, getAll: async s => stores[s] ? [...stores[s].values()].map(clone) : [], clear: async s => { if (stores[s]) stores[s].clear(); } });
  w.confirm = () => true; w.scrollTo = () => {}; w.ST.loreEngine.loadDefault();
  await w.ST.chat.createFromOpening(w.KENSHI_OPENINGS.find(o => o.id === 'wanderer'), { name: '奔跑测试', gender: '男', race: '绿原之子', age: 24 });
  const origin = w.KenshiWorldData.findPlaceForLocation('大沙漠 - 小巴泰镇').place;
  const target = w.KenshiWorldData.getPlace('1785-gamedata.base');
  assert.ok(origin && target && target.name.zh === '石头营地');
  const base = clone(w.ST.varMgr.getState());
  function prepare(load) {
    const s = clone(base);
    s['角色信息']['位置'] = '大沙漠 - 小巴泰镇'; s['角色信息']['种族'] = '绿原之子'; s['角色信息']['时间'] = '2027年01月01日 10:00';
    s['属性与技能']['运动技能']['奔跑'] = { value: 1, xp: 0 };
    s['生命状态']['负重状态'] = load;
    s['生命状态']['饱食度'] = '250.0/250.0'; s['生命状态']['疲劳度'] = '0.0/100.0';
    s['场景状态'] = {};
    w.ST.varMgr.setState(s, true);
    return clone(w.ST.varMgr.getState());
  }
  function expected(before) {
    const est = w.KenshiTravel.estimate(before, origin, target);
    const freedom = w.KenshiProgression.parseLoadFreedom(before['生命状态']['负重状态']);
    const rate = w.KenshiProgression.TUNING.athleticsBaseRate * w.KenshiProgression.TUNING.athleticsFullSpeedMultiplier * freedom;
    const xp = w.KenshiProgression.applyTimedXp(before, '奔跑', est.gameMinutes, rate, {});
    const time = w.KenshiMedical.advanceClock(before, est.gameMinutes)['角色信息']['时间'];
    return { est, freedom, rate, xp, time };
  }

  const beforeLoaded = prepare('5.5/35.0 kg');
  const expLoaded = expected(beforeLoaded);
  assert.strictEqual(expLoaded.freedom, 1);
  w.ST.varMgr.setState(beforeLoaded, true);
  await w.ST.ui.localArrive(target.id);
  let after = clone(w.ST.varMgr.getState());
  assert.strictEqual(after['角色信息']['位置'], '石头营地');
  assert.strictEqual(after['角色信息']['时间'], expLoaded.time, 'unloaded arrival advances the expected time');
  near(after['属性与技能']['运动技能']['奔跑'].xp, expLoaded.xp.state['属性与技能']['运动技能']['奔跑'].xp, 1e-6, 'unloaded arrival running xp');
  assert.strictEqual(after['属性与技能']['运动技能']['奔跑'].value, expLoaded.xp.state['属性与技能']['运动技能']['奔跑'].value);
  assert.ok(after['属性与技能']['运动技能']['奔跑'].value > 1, 'the unloaded long trip levels up under the corrected rate');
  assert.ok(expLoaded.xp.awards[0].amount > 100 && expLoaded.xp.levelUps.length >= 1, 'a 165-minute trip levels up under the corrected ~2%/minute rate');

  const beforeLoadedHeavy = prepare('70.0/35.0 kg');
  const expHeavy = expected(beforeLoadedHeavy);
  assert.ok(expHeavy.est.loadFreedom < 1 && expHeavy.est.gameMinutes > expLoaded.est.gameMinutes, 'loaded estimate is slower');
  assert.ok(expHeavy.rate < expLoaded.rate, 'loaded rate is lower');
  w.ST.varMgr.setState(beforeLoadedHeavy, true);
  await w.ST.ui.localArrive(target.id);
  after = clone(w.ST.varMgr.getState());
  assert.strictEqual(after['角色信息']['位置'], '石头营地');
  assert.strictEqual(after['角色信息']['时间'], expHeavy.time, 'overloaded arrival advances the longer expected time');
  near(after['属性与技能']['运动技能']['奔跑'].xp, expHeavy.xp.state['属性与技能']['运动技能']['奔跑'].xp, 1e-6, 'overloaded arrival running xp');
  assert.ok(expHeavy.xp.awards[0].amount < expLoaded.xp.awards[0].amount, 'overloaded arrival awards less running XP');
  assert.ok(expHeavy.est.gameMinutes > expLoaded.est.gameMinutes, 'overloaded arrival takes more game minutes');
  assert.deepStrictEqual(errs, [], 'no uncaught UI errors');
  dom.window.close();
  console.log('RUNNING XP TESTS PASSED! - original per-minute time formula with xpScale 100 (~2% per game minute at level 1), no 0.05 floor, 1.5 full-speed sprint, encumbrance freedom, race multipliers, level decay per minute, load-adjusted travel time, and real localArrive UI settlement');
})().catch(err => { console.error(err); process.exit(1); });
