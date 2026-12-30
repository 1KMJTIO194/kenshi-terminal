const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const root = path.join(__dirname, '..');
const C = require(path.join(root, 'js', 'kenshi-combat.js'));
const D = require(path.join(root, 'js', 'kenshi-combat-data.js'));
const Skills = require(path.join(root, 'js', 'kenshi-skills.js'));
const YAML = require(path.join(root, 'js', 'kenshi-yaml.js'));
const ctx = { window: {}, globalThis: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'js', 'kenshi-data.js'), 'utf8'), ctx);
const clone = x => JSON.parse(JSON.stringify(x));
const close = (a, b, eps = 1e-9, msg = '') => assert.ok(Math.abs(a - b) <= eps, (msg || 'close') + ': ' + a + ' vs ' + b);
function setSkill(s, name, value) { const e = Skills.findSkill(s, name); assert.ok(e, 'skill exists: ' + name); e.value = value; e.xp = 0; }

// 1. The pinned source pages expose "Fist injury" as a recoil multiplier, not a normal damage resistance.
const rags = D.getArmor('assassins-rags--prototype');
assert.strictEqual(rags.material, 'Leather'); assert.strictEqual(rags.fistInjuryMult, 0); assert.strictEqual(rags.fistProtection, 1);
const crab = D.getArmor('crab-armour--masterwork');
assert.strictEqual(crab.material, 'Plate'); assert.strictEqual(crab.fistInjuryMult, 0.1); assert.strictEqual(crab.fistProtection, 0.9);
const chain = D.getArmor('blackened-chain-shirt--prototype');
assert.strictEqual(chain.material, 'Chain'); assert.strictEqual(chain.fistInjuryMult, 1); assert.strictEqual(chain.fistProtection, 0);
const samurai = D.getArmor('samurai-armour--prototype');
assert.strictEqual(samurai.material, 'Plate'); assert.strictEqual(samurai.fistInjuryMult, 1, 'plate without Fist injury grants no fist protection');
for (const id of Object.keys(D.ARMORS)) {
  const a = D.ARMORS[id];
  assert.ok(Number.isFinite(a.fistInjuryMult) && a.fistInjuryMult >= 0 && a.fistInjuryMult <= 1, 'numeric fist injury multiplier ' + id);
  assert.ok(Number.isFinite(a.fistProtection) && a.fistProtection >= 0 && a.fistProtection <= 1, 'numeric fist protection ' + id);
  assert.strictEqual(typeof a.material, 'string', 'material field present ' + id);
}
for (const id of Object.keys(D.ARMORS).filter(id => D.ARMORS[id].slug === 'assassins-rags')) assert.strictEqual(D.ARMORS[id].fistInjuryMult, 0);
for (const id of Object.keys(D.ARMORS).filter(id => D.ARMORS[id].slug === 'crab-armour')) assert.strictEqual(D.ARMORS[id].fistInjuryMult, 0.1);

function attacker(armorNames, opts) {
  opts = opts || {};
  return { race: opts.race || '绿原之子', animal: false, armorNames: armorNames || [], skills: { '武术': opts.ma === undefined ? 0 : opts.ma }, attributes: { '韧性': opts.t === undefined ? 0 : opts.t }, prostheticLimbs: opts.prosthetic || {} };
}
function target(armorNames, opts) {
  opts = opts || {};
  return { race: opts.race || '绿原之子', animal: false, armorNames: armorNames || [], prostheticLimbs: opts.prosthetic || {} };
}

// 2. Official table at 0 Martial Arts + 0 Toughness: hit tiers, blocked, dodged.
let r = C.martialRecoilFor(attacker([]), target([]), '躯干', '左臂', 'hit');
assert.strictEqual(r.applies, true); assert.strictEqual(r.cut, 0); assert.strictEqual(r.stun, 1);
r = C.martialRecoilFor(attacker([]), target(['leather-shirt--prototype']), '躯干', '左臂', 'hit');
assert.strictEqual(r.targetTier, 0); assert.strictEqual(r.cut, 0); assert.strictEqual(r.stun, 1);
r = C.martialRecoilFor(attacker([]), target(['blackened-chain-shirt--prototype']), '躯干', '左臂', 'hit');
assert.strictEqual(r.targetTier, 1); assert.strictEqual(r.cut, 1); assert.strictEqual(r.stun, 1);
r = C.martialRecoilFor(attacker([]), target(['crab-armour--prototype']), '躯干', '左臂', 'hit');
assert.strictEqual(r.targetTier, 2); assert.strictEqual(r.cut, 2); assert.strictEqual(r.stun, 2);
r = C.martialRecoilFor(attacker([]), target([], { race: '骨人' }), '躯干', '左臂', 'hit');
assert.strictEqual(r.targetTier, 2); assert.strictEqual(r.cut, 2); assert.strictEqual(r.stun, 2);
r = C.martialRecoilFor(attacker([]), target([], { prosthetic: { '左臂': 'KLR系列臂' } }), '左臂', '左臂', 'hit');
assert.strictEqual(r.targetTier, 2); assert.strictEqual(r.cut, 2); assert.strictEqual(r.stun, 2, 'hitting a target robotic limb uses the metal-plate recoil tier');
r = C.martialRecoilFor(attacker([]), target(['crab-helmet--prototype']), '躯干', '左臂', 'hit');
assert.strictEqual(r.targetTier, 0, 'a plate helmet does not give metal-plate recoil when the torso is hit');
r = C.martialRecoilFor(attacker([]), target(['crab-armour--prototype']), '躯干', '左臂', 'blocked');
assert.strictEqual(r.outcome, 'blocked'); assert.strictEqual(r.cut, 5); assert.strictEqual(r.stun, 1);
r = C.martialRecoilFor(attacker([]), target(['crab-armour--prototype']), '躯干', '左臂', 'dodged');
assert.strictEqual(r.outcome, 'dodged'); assert.strictEqual(r.cut, 0); assert.strictEqual(r.stun, 1);

// 3. (Martial Arts + Toughness) removes 0.5% per point and reaches exactly zero at 200.
r = C.martialRecoilFor(attacker([], { ma: 50, t: 50 }), target(['crab-armour--prototype']), '躯干', '左臂', 'hit');
close(r.scale, 0.5); close(r.rawCut, 1); close(r.rawStun, 1);
r = C.martialRecoilFor(attacker([], { ma: 50, t: 50 }), target([]), '躯干', '左臂', 'blocked');
close(r.cut, 2.5); close(r.stun, 0.5);
r = C.martialRecoilFor(attacker([], { ma: 100, t: 100 }), target(['crab-armour--prototype']), '躯干', '左臂', 'blocked');
assert.strictEqual(r.scale, 0); assert.strictEqual(r.cut, 0); assert.strictEqual(r.stun, 0); assert.strictEqual(r.total, 0);
r = C.martialRecoilFor(attacker([], { ma: 199, t: 0 }), target([]), '躯干', '左臂', 'hit');
assert.strictEqual(r.scale, 0.005); assert.strictEqual(r.stun, 0.01);

// 4. Fist protection is a multiplier on recoil; it stacks and does not require the item to cover the striking limb.
r = C.martialRecoilFor(attacker(['assassins-rags--prototype']), target(['crab-armour--prototype']), '躯干', '左腿', 'blocked');
assert.strictEqual(r.fistInjuryMult, 0); assert.strictEqual(r.fistProtection, 1); assert.strictEqual(r.cut, 0); assert.strictEqual(r.stun, 0);
r = C.martialRecoilFor(attacker(['crab-armour--prototype']), target(['crab-armour--prototype']), '躯干', '左腿', 'hit');
close(r.fistInjuryMult, 0.1); close(r.cut, 0.2); close(r.stun, 0.2);
r = C.martialRecoilFor(attacker(['crab-armour--prototype']), target([]), '躯干', '左臂', 'blocked');
close(r.cut, 0.5); close(r.stun, 0.1);
assert.strictEqual(r.targetMaterialLabel.length > 0 && r.outcomeLabel === '被格挡', true);
r = C.martialRecoilFor(attacker(['samurai-armour--prototype']), target([]), '躯干', '左臂', 'hit');
assert.strictEqual(r.fistInjuryMult, 1, 'plain plate armor without Fist injury does not reduce recoil');
r = C.martialRecoilFor(attacker(['assassins-rags--prototype', 'crab-armour--prototype']), target([]), '躯干', '左臂', 'hit');
assert.strictEqual(r.fistInjuryMult, 0, 'worn Fist injury multipliers combine');

// 5. Skeleton attackers and a strike made with a prosthetic limb are immune; only the used limb matters.
r = C.martialRecoilFor(attacker(['assassins-rags--prototype'], { race: '骨人' }), target([]), '躯干', '左臂', 'hit');
assert.strictEqual(r.immune, true); assert.strictEqual(r.immuneReason, '骨人');
r = C.martialRecoilFor(attacker([], { prosthetic: { '左臂': 'KLR系列臂' } }), target([]), '躯干', '左臂', 'hit');
assert.strictEqual(r.immune, true); assert.strictEqual(r.immuneReason, '机械肢体');
r = C.martialRecoilFor(attacker([], { prosthetic: { '右臂': 'KLR系列臂' } }), target([]), '躯干', '左臂', 'hit');
assert.strictEqual(r.applies, true); assert.strictEqual(r.immune, false);

// 6. Real turn resolution: protection changes actual limb HP/wounds; stun stays temporary.
function fresh(armor, prosthetic) {
  const s = Skills.migrateState(YAML.parse(ctx.window.KENSHI_INITVAR_YAML));
  s['角色信息']['种族'] = '绿原之子';
  for (const a of ['力量', '敏捷', '韧性', '感知', '智力', '魅力']) setSkill(s, a, 10);
  for (const k of ['近战攻击', '近战防御', '闪避', '武术', '奔跑', '游泳']) setSkill(s, k, k === '武术' ? 10 : 1);
  s['装备状态']['武器']['主武器'] = '赤手空拳'; s['装备状态']['武器']['当前使用'] = '赤手空拳';
  for (const slot of Object.keys(s['装备状态']['护甲'])) s['装备状态']['护甲'][slot] = '无';
  if (armor) s['装备状态']['护甲']['铠甲'] = armor;
  s['装备状态']['机械假肢'] = prosthetic || {};
  s['生命状态']['饱食度'] = '250.0/250.0'; s['生命状态']['营养状态'] = '正常';
  return s;
}
const enemy = {
  id: 'test_dummy', name: '木桩', title: '训练木桩', race: '绿原之子', weapon: '铁棒 - 制造者未知', armors: ['crab-armour--prototype'],
  attributes: { '力量': 20, '敏捷': 1, '韧性': 10, '感知': 1, '智力': 1, '魅力': 1 },
  skills: { '近战攻击': 1, '近战防御': 0, '闪避': 0, '武术': 0, '奔跑': 0 }, health: 100, ai: { aim: '头部', heavyChance: 0 }
};
function strike(armor, prosthetic, seed) {
  const playerState = fresh(armor, prosthetic);
  const battle = C.createBattleWithEnemyDef(playerState, clone(enemy), { seed: seed || 1 });
  const before = battle.player.limbs['左臂'].value;
  const next = C.playerAction(battle, 'move:烂拳', '躯干');
  const recoil = next.log.filter(e => e.kind === 'recoil' && e.actor === 'player').slice(-1)[0] || null;
  return { next, before, recoil, limb: next.player.limbs['左臂'] };
}
let bare = strike(null, {}, 1);
assert.ok(bare.recoil && bare.recoil.outcome === 'blocked' && bare.recoil.targetId === 'enemy');
assert.strictEqual(bare.recoil.cut, 4.5); assert.strictEqual(bare.recoil.stun, 0.9);
assert.strictEqual(bare.limb.value, 95.5); assert.strictEqual(bare.limb.wounds.cut, 4.5); assert.strictEqual(bare.limb.wounds.stun, 0.9); assert.strictEqual(bare.limb.wounds.blunt, 0, 'recoil blunt/stun is tracked as temporary stun, not normal blunt HP loss');
assert.ok(bare.next.log.some(e => e.kind === 'recoil' && e.text.includes('拳头保护 0%')) && bare.next.log.some(e => e.kind === 'attack' && e.text.includes('被近战防御格挡')));
let crabWorn = strike('crab-armour--prototype', {}, 1);
assert.strictEqual(crabWorn.recoil.outcome, 'blocked');
assert.strictEqual(crabWorn.recoil.cut, 0.45); assert.strictEqual(crabWorn.recoil.stun, 0.09);
assert.strictEqual(crabWorn.limb.value, 99.55); assert.strictEqual(crabWorn.limb.wounds.cut, 0.45); assert.strictEqual(crabWorn.limb.wounds.stun, 0.09);
assert.ok(crabWorn.next.log.some(e => e.kind === 'recoil' && e.text.includes('拳头保护 90%') && e.text.includes('反伤系数×0.1') && e.text.includes('金属板')));
let ragsWorn = strike('assassins-rags--prototype', {}, 1);
assert.strictEqual(ragsWorn.recoil, null, '100% fist protection prevents the recoil entry entirely');
assert.strictEqual(ragsWorn.limb.value, 100); assert.deepStrictEqual(ragsWorn.limb.wounds, { cut: 0, blunt: 0, untyped: 0, treated: 0, stun: 0, splint: 0 });
let hitPlate = strike(null, {}, 7);
assert.strictEqual(hitPlate.recoil.outcome, 'hit'); assert.strictEqual(hitPlate.recoil.cut, 1.8); assert.strictEqual(hitPlate.recoil.stun, 1.8);
assert.strictEqual(hitPlate.limb.value, 98.2);
let mechArm = strike(null, { '左臂': 'KLR系列臂' }, 1);
assert.strictEqual(mechArm.recoil, null, 'a strike using a prosthetic limb produces no recoil');
assert.strictEqual(mechArm.limb.value, 100); assert.strictEqual(mechArm.limb.wounds.stun, 0);

console.log('FIST PROTECTION / MARTIAL RECOIL TESTS PASSED! - source multipliers, material tiers, hit/block/dodge table, MA+Toughness scaling, robot/prosthetic immunity and real limb HP/stun effects');
