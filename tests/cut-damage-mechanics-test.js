const assert = require('assert');
const path = require('path');
const root = path.join(__dirname, '..');
const M = require(path.join(root, 'js', 'kenshi-medical.js'));
const B = require(path.join(root, 'js', 'kenshi-bleeding.js'));
const clone = x => JSON.parse(JSON.stringify(x));
const close = (a, b, eps = 1e-9, msg = '') => assert.ok(Math.abs(a - b) <= eps, (msg || 'close') + ': ' + a + ' vs ' + b);

function state(part, opts) {
  opts = opts || {};
  const max = opts.max || 100, value = opts.value === undefined ? 50 : opts.value, cut = opts.cut === undefined ? 50 : opts.cut;
  return {
    '角色信息': { '种族': opts.race || '绿原之子', '时间': '2026年12月28日 13:00' },
    '属性与技能': { '基础属性': { '韧性': { value: opts.toughness === undefined ? 50 : opts.toughness } }, '科学技能': { '战地医生': { value: 0 } } },
    '装备状态': { '机械假肢': opts.prosthetic || {} },
    '生命状态': { '身体状态': '受伤', '血容量': '100.0/100.0' },
    '身体部位状态': { [part]: { value, max, status: opts.status || '受伤', wounds: { cut, blunt: opts.blunt || 0, untyped: 0, treated: opts.treated || 0, stun: opts.stun || 0, splint: 0 } } },
    '物品栏': opts.kit ? [opts.kit + ':1'] : []
  };
}
function advance(s, minutes) {
  const n = clone(s);
  n['角色信息']['时间'] = M.formatTimeMinutes(M.parseTimeMinutes(n['角色信息']['时间']) + minutes);
  return M.applyTimePassage(s, n);
}

// 1. Threshold is 20% of the part's maximum, not 20 absolute points.
let exact20 = advance(state('左臂', { value: 80, cut: 20, toughness: 0 }), 60);
assert.strictEqual(exact20['身体部位状态']['左臂'].value, 80, 'exactly 20% missing has s=0');
assert.strictEqual(exact20['身体部位状态']['左臂'].wounds.cut, 20);
let above20 = advance(state('左臂', { value: 79, cut: 21, toughness: 0 }), 60);
assert.ok(above20['身体部位状态']['左臂'].value < 79 && above20['身体部位状态']['左臂'].wounds.cut > 21, 'just over 20% missing starts worsening');
let shekArm = advance(state('左臂', { max: 125, value: 104, cut: 21, toughness: 0 }), 60);
assert.strictEqual(shekArm['身体部位状态']['左臂'].value, 104, '21 points on a 125 HP limb is only 16.8% missing and does not worsen');
assert.strictEqual(shekArm['身体部位状态']['左臂'].wounds.cut, 21);

// 2. Untreated cut remains until healing/repair; first aid itself restores no HP and stops bleeding.
let wound = state('左臂', { value: 70, cut: 30, kit: '基础急救包' });
let bled = B.tick(wound, 5);
assert.ok(bled['身体部位状态']['左臂'].value < 70, 'untreated cut bleeds and lowers HP');
assert.strictEqual(bled['身体部位状态']['左臂'].wounds.cut, 30, 'bleeding tick does not bandage or erase the cut');
let banned = M.bandage(bled, '左臂');
assert.ok(banned.ok);
assert.strictEqual(banned.state['身体部位状态']['左臂'].value, bled['身体部位状态']['左臂'].value, 'using a first aid kit does not directly restore HP');
assert.strictEqual(banned.state['身体部位状态']['左臂'].wounds.treated, banned.treatedAdded);
let afterBandageTick = B.tick(banned.state, 5);
assert.strictEqual(afterBandageTick['身体部位状态']['左臂'].value, banned.state['身体部位状态']['左臂'].value, 'any treated cut stops this limb bleeding');
assert.strictEqual(afterBandageTick['身体部位状态']['左臂'].wounds.cut, banned.state['身体部位状态']['左臂'].wounds.cut);

// 3. Humanoids do not naturally regenerate an untreated cut without bandaging.
let fragile = advance(state('左臂', { value: 70, cut: 30, toughness: 50 }), 1);
assert.ok(fragile['身体部位状态']['左臂'].value < 70, 'below the negative-D threshold an untreated cut worsens instead of healing');
let shallow = advance(state('左臂', { value: 90, cut: 10, toughness: 50 }), 600);
assert.strictEqual(shallow['身体部位状态']['左臂'].value, 90, 'below the worsening threshold the untreated cut neither worsens nor heals');
assert.strictEqual(shallow['身体部位状态']['左臂'].wounds.cut, 10);

// 4. Toughness above ~101.8 reverses D, but recovery stops at 20% missing; the rest still needs bandaging.
let high = advance(state('左臂', { value: 50, cut: 50, toughness: 150 }), 100000);
let hl = high['身体部位状态']['左臂'];
close(hl.value, 80, 1e-6, 'self-heal stops at 80 HP');
close(hl.wounds.cut, 20, 1e-6, '20 untreated cut remains for bandaging');
assert.strictEqual(hl.wounds.treated, 0);
assert.ok(hl.value > 0 && hl.status === '正常');
assert.ok(high['医疗记录'].slice(-1)[0]['自愈恢复'] > 0);
let highStable = advance(high, 10000);
assert.strictEqual(highStable['身体部位状态']['左臂'].value, 80, 'no self-heal below 20% missing');
assert.strictEqual(highStable['身体部位状态']['左臂'].wounds.cut, 20);

// 5. Mechanical limb slots are exempt; a skeleton's vital core still uses the same deterioration formula.
let boneArm = advance(state('左臂', { race: '骨人', value: 50, cut: 50, toughness: 50 }), 60);
assert.strictEqual(boneArm['身体部位状态']['左臂'].value, 50, 'skeleton arm D=0');
assert.strictEqual(boneArm['身体部位状态']['左臂'].wounds.cut, 50);
let boneTorso = advance(state('躯干', { race: '骨人', value: 50, cut: 50, toughness: 50 }), 60);
assert.ok(boneTorso['身体部位状态']['躯干'].value < 50, 'skeleton torso still deteriorates');
assert.ok(boneTorso['身体部位状态']['躯干'].wounds.cut > 50);
let boneHead = advance(state('头部', { race: '骨人', value: 50, cut: 50, toughness: 50 }), 60);
assert.ok(boneHead['身体部位状态']['头部'].value < 50, 'skeleton head still deteriorates');
let boneAbdomen = advance(state('腹部', { race: '骨人', value: 50, cut: 50, toughness: 50 }), 60);
assert.ok(boneAbdomen['身体部位状态']['腹部'].value < 50, 'skeleton abdomen still deteriorates');
let boneBed = M.sleepHours(state('躯干', { race: '骨人', value: 50, cut: 50, toughness: 50 }), 0.1, 8, true);
assert.ok(boneBed['身体部位状态']['躯干'].value > 50, 'skeleton repair bed directly repairs vital cut damage');
assert.strictEqual(boneBed['医疗记录'].slice(-1)[0]['操作'], '骨人修理床维修');
let fleshProsthetic = advance(state('左臂', { value: 50, cut: 50, toughness: 50, prosthetic: { '左臂': 'KLR系列臂' } }), 60);
assert.strictEqual(fleshProsthetic['身体部位状态']['左臂'].value, 50, 'a prosthetic limb ignores organic D');

// 6. Worsening stops at the floor of -3x maximum health.
let floorState = state('左臂', { value: -295, cut: 395, toughness: 50 });
let floored = advance(floorState, 100000);
assert.strictEqual(floored['身体部位状态']['左臂'].value, -300, 'deterioration clamps at -3x max health');
assert.strictEqual(floored['身体部位状态']['左臂'].wounds.cut, 400);
let floorRecord = floored['医疗记录'].slice(-1)[0];
close(floorRecord['恶化损失'], 5, 1e-6);
let floorStable = advance(floored, 1000);
assert.strictEqual(floorStable['身体部位状态']['左臂'].value, -300, 'no further loss below the floor');
assert.strictEqual(floorStable['医疗记录'].length, floored['医疗记录'].length, 'reaching the floor creates no extra deterioration record');

console.log('CUT DAMAGE MECHANICS TESTS PASSED! - 20% share threshold, no first-aid direct healing, bleeding stops on treatment, no natural untreated healing, high-toughness self-heal stops at 20%, mechanical limb exemption vs skeleton core, and -3x floor');
