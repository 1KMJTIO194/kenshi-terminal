const assert = require('assert');
const path = require('path');
const root = path.join(__dirname, '..');
const T = require(path.join(root, 'js', 'kenshi-town-dynamics.js'));
const R = require(path.join(root, 'js', 'kenshi-npc-roles.js'));
const N = require(path.join(root, 'js', 'kenshi-combat-npc.js'));
const M = require(path.join(root, 'js', 'kenshi-merchants.js'));
const Sh = require(path.join(root, 'js', 'kenshi-shinobi-thieves.js'));
const W = require(path.join(root, 'js', 'kenshi-world-data.js'));
const clone = x => JSON.parse(JSON.stringify(x));

function baseState(opts) {
  opts = opts || {};
  return {
    '角色信息': { '姓名': '测试者', '种族': opts.race || '绿原之子', '性别': '男', '位置': opts.location || '边境之地 - 枢纽城', '时间': opts.time || '4676年07月12日 16:00' },
    '生命状态': { '开币': 1000, '健康值': '100.0/100.0', '饱食度': '250.0/250.0', '疲劳度': '0.0/100.0', '身体状态': '正常', '负重状态': '5.0/35.0 kg', '血容量': '100.0/100.0', '营养状态': '正常' },
    '装备状态': { '武器': { '主武器': '铁棍 · 生锈的垃圾', '当前使用': '铁棍 · 生锈的垃圾' }, '护甲': { '头盔': '无', '铠甲': '无', '裤子': '无', '衬衫': '无', '鞋子': '无' } },
    '物品栏': ['标准急救包:1'], '人际关系': [], '当前状态效果': [], '场景状态': opts.building ? { '当前建筑': opts.building } : {}
  };
}
function fmtDay(dayOffset) {
  const d = new Date(Date.UTC(4676, 6, 12 + dayOffset, 16, 0));
  return d.getUTCFullYear() + '年' + String(d.getUTCMonth() + 1).padStart(2, '0') + '月' + String(d.getUTCDate()).padStart(2, '0') + '日 16:00';
}

// 1. Constants, roles and the "tower/ninja identities never grant generic merchant trade" boundary.
assert.strictEqual(T.VERSION, 'town-dynamics-0.7');
assert.strictEqual(T.SCHEMA_VERSION, 2, 'v0.104 is an additive extension on schema v2');
assert.strictEqual(T.TOWER_BUILDING_ID, 'thieves-tower');
assert.strictEqual(T.WILD_CHANCE, 0.35);
assert.deepStrictEqual(Array.from(T.WILD_SIZE), [2, 3]);
const roleExpect = { thieves_leader: '小偷头头', thief: '小偷', ninja_guard: '忍者警卫', shinobi_trader: '忍者商人', surgeon_guild: '整形外科医生行会', fence: '小偷销赃犯', ninja: '忍者', wandering_assassin: '流浪刺客' };
for (const id of Object.keys(roleExpect)) {
  assert.ok(R.getType(id) && R.getType(id).label === roleExpect[id], 'canonical role ' + id + ' = ' + roleExpect[id]);
  assert.strictEqual(R.getType(id).merchantType, undefined, id + ' is never a generic merchant role');
  assert.strictEqual(M.identifyMerchant({ 姓名: '某人', 类型: id, 派系: '忍者小偷', 描述: '常坐在酒馆柜台边，看起来像店主商人' }), null, id + ' gets no generic trade');
}
assert.strictEqual(R.getType('忍者商人').id, 'black_market_merchant', 'legacy 忍者商人 alias still resolves to the shinobi merchant occupation');
assert.strictEqual(M.identifyMerchant({ 姓名: '塔内商人', 类型: 'shinobi_trader', 派系: '忍者小偷', 描述: '盗贼塔的忍者商人' }), null, 'tower 忍者商人 uses the tower panel shop, not a generic merchant profile');

// 2. (A) Tower residents: spawn on entering the tower, building-bound, idempotent, never mutate input.
const towerStart = baseState({ location: '大沙漠 - 恒城', building: '盗贼塔' });
const towerStartSnap = clone(towerStart);
const towerSync = T.syncCurrentTown(towerStart);
assert.deepStrictEqual(towerStart, towerStartSnap, 'tower sync never mutates its input');
assert.ok(towerSync.ok && towerSync.changed, 'first sync inside the tower generates residents');
const ts = towerSync.state, tRels = ts['人际关系'];
const towerNpcs = tRels.filter(r => r['本地生成'] && r['本地生成']['种类'] === 'tower');
const byRole = id => towerNpcs.filter(r => r['类型'] === id);
assert.strictEqual(byRole('thieves_leader').length, 1, 'one 小偷头头');
assert.ok(byRole('thief').length >= 3 && byRole('thief').length <= 5, '3-5 小偷');
assert.ok(byRole('ninja_guard').length >= 2 && byRole('ninja_guard').length <= 3, '2-3 忍者警卫');
assert.strictEqual(byRole('shinobi_trader').length, 1, 'one 忍者商人');
assert.strictEqual(byRole('surgeon_guild').length, 1, 'one 整形外科医生行会');
assert.strictEqual(towerNpcs.length, 1 + byRole('thief').length + byRole('ninja_guard').length + 1 + 1, 'only the recorded tower roster is generated');
for (const r of towerNpcs) {
  const meta = r['本地生成'];
  assert.strictEqual(r['派系'], '忍者小偷');
  assert.strictEqual(r['位置'], '恒城 · 盗贼塔');
  assert.strictEqual(r['来源'], '盗贼塔生成');
  assert.strictEqual(r['健康'], 100); assert.strictEqual(r['饱食'], 250);
  assert.ok(r['姓名'] && r['战斗档案'] && N.validate(r['战斗档案']).ok, 'tower NPC has a valid combat profile');
  assert.strictEqual(r['交易档案'], undefined, 'tower NPCs do not get generic merchant profiles');
  assert.strictEqual(meta['绑定类型'], 'building');
  assert.strictEqual(meta['绑定对象'], 'thieves-tower');
  assert.strictEqual(meta['绑定对象名称'], '盗贼塔');
  assert.strictEqual(meta['可刷新'], false);
  assert.strictEqual(meta['城镇'], T.currentPlace(ts).id);
  assert.strictEqual(meta['小队'], 'tower:' + T.currentPlace(ts).id + ':static');
}
// Deterministic: a second fresh state in the same tower produces the same names/roles.
const towerAgainFresh = T.syncCurrentTown(baseState({ location: '大沙漠 - 恒城', building: '盗贼塔' })).state;
assert.deepStrictEqual(
  towerAgainFresh['人际关系'].filter(r => r['本地生成'] && r['本地生成']['种类'] === 'tower').map(r => r['姓名'] + ':' + r['类型']),
  towerNpcs.map(r => r['姓名'] + ':' + r['类型']), 'tower resident roster is deterministic');
const tPlaceId = T.currentPlace(ts).id;
const tDyn = ts['城镇动态'], tRec = tDyn['城镇'][tPlaceId], tSquad = tDyn['小队']['tower:' + tPlaceId + ':static'];
assert.ok(tSquad, 'tower squad record exists');
assert.strictEqual(tSquad['种类'], 'tower');
assert.strictEqual(tSquad['绑定类型'], 'building');
assert.strictEqual(tSquad['绑定对象'], 'thieves-tower');
assert.strictEqual(tSquad['绑定对象名称'], '盗贼塔');
assert.strictEqual(tSquad['绑定建筑'], 'thieves-tower');
assert.strictEqual(tSquad['漫游'], false);
assert.strictEqual(tSquad['随城镇刷新'], false);
assert.strictEqual(tSquad['区域卸载保留'], true);
assert.strictEqual(tSquad['资金'], 0);
assert.strictEqual(tSquad['成员'].length, towerNpcs.length);
assert.strictEqual(tRec['塔内小队'], tSquad['编号']);
assert.ok(tRec['常驻小队'].indexOf(tSquad['编号']) !== -1, 'tower squad is listed among the town resident squads');
const tView = T.summary(ts);
assert.ok(tView.towerResidents && tView.towerResidents.members.length === towerNpcs.length);
assert.ok(tView.residentSquads.some(q => q.id === tSquad['编号'] && q.binding.targetName === '盗贼塔' && q.binding.building === 'thieves-tower'));
assert.deepStrictEqual(Array.from(tView.merchants.map(m => m.roleId)).sort(), ['bartender', 'clothing_merchant', 'food_merchant', 'general_merchant', 'tech_merchant', 'weapons_merchant'], 'Heng shopkeepers come from its wiki service buildings; tower 忍者商人 is not a generic town merchant');
assert.strictEqual(tView.thievesBar && tView.thievesBar.members.length >= 3, true, 'Heng still gets its coexisting thieves bar squad');
const tSnapshot = JSON.stringify(towerNpcs);
assert.strictEqual(T.syncCurrentTown(ts).changed, false, 'second sync in the tower is a no-op');
assert.deepStrictEqual(T.syncCurrentTown(ts).state['人际关系'].filter(r => r['本地生成'] && r['本地生成']['种类'] === 'tower'), JSON.parse(tSnapshot), 'tower residents persist unchanged');
// Leaving the tower keeps them; re-entering does not duplicate them.
const leftState = clone(ts); leftState['场景状态'] = {};
const leftSync = T.syncCurrentTown(leftState);
assert.ok(!leftSync.state['人际关系'].every(r => r === undefined));
assert.strictEqual(leftSync.state['人际关系'].filter(r => r['本地生成'] && r['本地生成']['种类'] === 'tower').length, towerNpcs.length, 'leaving the tower keeps its generated residents');
const reEntered = clone(leftSync.state); reEntered['场景状态'] = { '当前建筑': '盗贼塔' };
const reEnterSync = T.syncCurrentTown(reEntered);
assert.strictEqual(reEnterSync.changed, false, 're-entering the tower does not regenerate residents');
assert.strictEqual(reEnterSync.state['人际关系'].filter(r => r['本地生成'] && r['本地生成']['种类'] === 'tower').length, towerNpcs.length);
// Old v0.102 save (no tower squad): residents are back-filled on entering; wrong building / non-tower town is refused.
const oldSave = T.syncCurrentTown(baseState({ location: '大沙漠 - 恒城' })).state;
assert.strictEqual(oldSave['人际关系'].filter(r => r['本地生成'] && r['本地生成']['种类'] === 'tower').length, 0, 'no tower NPCs before entering the tower');
const oldInTower = clone(oldSave); oldInTower['场景状态'] = { '当前建筑': '盗贼塔' };
const backfilled = T.syncCurrentTown(oldInTower);
assert.ok(backfilled.changed && backfilled.state['人际关系'].filter(r => r['本地生成'] && r['本地生成']['种类'] === 'tower').length === towerNpcs.length, 'old saves get tower residents on first entry');
const wrongBuilding = baseState({ location: '大沙漠 - 恒城', building: '酒吧' });
assert.strictEqual(T.ensureTowerResidents(wrongBuilding).ok, false);
assert.strictEqual(T.ensureTowerResidents(wrongBuilding).reason, 'not-tower');
const nonTowerTown = baseState({ location: '大沙漠 - 巴克镇', building: '盗贼塔' });
assert.strictEqual(T.ensureTowerResidents(nonTowerTown).ok, false, 'a town without a tower building does not spawn tower NPCs');
assert.strictEqual(T.towerResidents(ts).ok, true);

// 3. (B) Extra town-bound 「忍者小偷酒吧小队」 coexists with the default bar squad.
function townSync(location, time, building) { return T.syncCurrentTown(baseState({ location: location, time: time, building: building })); }
const hengSync = townSync('大沙漠 - 恒城');
const heng = hengSync.state, hView = T.summary(heng);
const hPlaceId = hView.placeId, hDyn = heng['城镇动态'], hRec = hDyn['城镇'][hPlaceId];
assert.strictEqual(hView.thievesBarEligible, true);
assert.ok(hRec['帮派酒吧小队'] && hRec['酒吧小队'], 'thieves bar squad and default bar squad both exist');
assert.notStrictEqual(hRec['帮派酒吧小队'], hRec['酒吧小队']);
const thSquad = hDyn['小队'][hRec['帮派酒吧小队']];
assert.strictEqual(thSquad['种类'], 'thieves-bar');
assert.strictEqual(thSquad['名称'], '恒城忍者小偷酒吧小队');
assert.strictEqual(thSquad['派系'], '忍者小偷');
assert.strictEqual(thSquad['绑定类型'], 'town');
assert.strictEqual(thSquad['绑定对象'], hPlaceId);
assert.strictEqual(thSquad['绑定对象名称'], '恒城');
assert.strictEqual(thSquad['绑定建筑'], null);
assert.strictEqual(thSquad['漫游'], true);
assert.strictEqual(thSquad['随城镇刷新'], true);
assert.strictEqual(thSquad['区域卸载保留'], true);
assert.strictEqual(thSquad['刷新语义'], '每日刷新原型');
assert.strictEqual(thSquad['资金'], 0);
const thMembers = heng['人际关系'].filter(r => r['本地生成'] && r['本地生成']['小队'] === thSquad['编号']);
assert.ok(thMembers.length === 3 || thMembers.length === 4, 'thieves bar squad has 3-4 members');
const thRoleIds = thMembers.map(r => r['类型']);
assert.strictEqual(thRoleIds.filter(id => id === 'fence').length, 1, 'one 小偷销赃犯');
assert.strictEqual(thRoleIds.filter(id => id === 'ninja').length, 1, 'one 忍者');
assert.ok(thRoleIds.filter(id => id === 'thief').length >= 1 && thRoleIds.filter(id => id === 'thief').length <= 2, 'one or two 小偷');
for (const r of thMembers) {
  const meta = r['本地生成'];
  assert.ok(R.getType(r['类型']) && R.getType(r['类型']).label === r['关系类型'], 'bar NPC type/relation type match: ' + r['类型']);
  assert.strictEqual(r['派系'], '忍者小偷');
  assert.strictEqual(r['位置'], '恒城');
  assert.strictEqual(r['来源'], '本地城镇生成');
  assert.ok(r['战斗档案'] && N.validate(r['战斗档案']).ok);
  assert.strictEqual(r['交易档案'], undefined, 'thieves bar members get no generic merchant storage/trade');
  assert.strictEqual(meta['种类'], 'thieves-bar');
  assert.strictEqual(meta['绑定类型'], 'town');
  assert.strictEqual(meta['绑定对象'], hPlaceId);
  assert.strictEqual(meta['绑定对象名称'], '恒城');
  assert.strictEqual(meta['可刷新'], true);
}
assert.ok(hView.bar && hView.bar.id === hRec['酒吧小队'] && hView.bar.members.some(m => m.roleId === 'tavern_patron'), 'default bar squad is unchanged');
assert.ok(hView.thievesBar && hView.thievesBar.id === thSquad['编号'] && hView.thievesBar.binding.type === 'town' && hView.thievesBar.binding.targetName === '恒城' && hView.thievesBar.binding.refreshWithTown === true, 'summary exposes the thieves bar squad with town binding');
assert.strictEqual(hView.thievesBar.members.length, thMembers.length);
assert.strictEqual(hView.residentSquads.length, 8, 'thieves bar squad is not mixed into the building-bound resident squads (Heng: 6 shopkeepers + guards + residents)');
// Same day idempotent.
const hengAgain = T.syncCurrentTown(heng);
assert.strictEqual(hengAgain.changed, false, 'same-cycle thieves bar sync is a no-op');
assert.strictEqual(T.summary(hengAgain.state).thievesBar.id, thSquad['编号']);
// Next day: thieves bar squad is replaced like the default bar squad.
const hengNextDay = clone(heng); hengNextDay['角色信息']['时间'] = '4676年07月13日 16:00';
const hengNext = T.syncCurrentTown(hengNextDay);
const hnView = T.summary(hengNext.state);
assert.ok(hengNext.changed && hnView.thievesBar.id !== thSquad['编号'], 'next day replaces the thieves bar squad');
assert.ok(thMembers.every(r => !hengNext.state['人际关系'].some(x => x['姓名'] === r['姓名'])), 'old non-preserved thieves bar members are retired');
const hnIds = hengNext.state['人际关系'].filter(r => r['本地生成'] && r['本地生成']['小队'] === hnView.thievesBar.id).map(r => r['类型']);
assert.ok(hnIds.includes('thief') && hnIds.includes('fence') && hnIds.includes('ninja'), 'refreshed squad keeps all three recorded roles');
// Companion / downed members survive a forced refresh.
const preserveState = clone(heng);
const preserveMembers = preserveState['人际关系'].filter(r => r['本地生成'] && r['本地生成']['小队'] === thSquad['编号']);
preserveMembers[0]['关系类型'] = '同伴';
preserveMembers[1]['健康'] = 0; preserveMembers[1]['战斗状态'] = { '状态': '昏迷' };
const preserved = T.syncCurrentTown(preserveState, { force: true }).state;
assert.ok(preserved['人际关系'].some(r => r['姓名'] === preserveMembers[0]['姓名'] && r['关系类型'] === '同伴'), 'companion thieves bar member survives refresh');
assert.ok(preserved['人际关系'].some(r => r['姓名'] === preserveMembers[1]['姓名'] && Number(r['健康']) === 0), 'downed thieves bar member survives refresh');
// Thieves bar members never shop (no SHOPPER_RULES; funds stay 0).
const shopTry = T.runNpcShopping(clone(heng), { force: true });
const thAfterShop = shopTry.state['城镇动态']['小队'][T.summary(shopTry.state).thievesBar.id];
assert.strictEqual(thAfterShop['资金'], 0);
assert.strictEqual((thAfterShop['购物记录'] || []).length, 0);
// Eligible & ineligible towns.
for (const loc of ['边境之地 - 斯昆镇', '奥克兰之傲 - 坏牙镇', '洼地泻湖 - 世界尽头']) {
  const v = T.summary(townSync(loc).state);
  assert.ok(v.thievesBar && v.thievesBarEligible, loc + ' (controller faction ' + v.controlFaction + ') gets a thieves bar squad');
  assert.ok(v.thievesBar.members.length >= 3 && v.thievesBar.members.length <= 4);
}
for (const loc of ['边境之地 - 枢纽城', '大沙漠 - 蒙格勒']) {
  const v = T.summary(townSync(loc).state);
  assert.ok(v.generated && !v.thievesBar && !v.thievesBarEligible, loc + ' (' + v.controlFaction + ', not a controller faction) gets no thieves bar squad');
}
// 死猫村 / 帝国平民 stay in the recorded controller list; no supported major town is controlled by them in this world snapshot.
assert.ok(Sh.isBarSquadController('死猫村') && Sh.isBarSquadController('帝国平民'));
assert.strictEqual(T.thievesBarEligible({ id: 'x', name: { zh: '测试' }, faction: { zh: '死猫村' } }), true);
assert.ok(W.PLACES.filter(p => T.isSupportedTown(p)).every(p => p.faction && p.faction.zh !== '死猫村' && p.faction.zh !== '帝国平民'));

// 4. (C) Wild 流浪刺客: daily per-region 35% roll at non-town places inside the 7 recorded regions.
function wild(location, time, state) {
  const st = state ? clone(state) : baseState({ location: location, time: time });
  st['角色信息']['位置'] = location; st['角色信息']['时间'] = time;
  return T.syncWilderness(st);
}
assert.strictEqual(wild('食人族平原 - 食人族之村', fmtDay(0)).reason, 'not-wild-region');
assert.strictEqual(wild('边境之地 - 荒野', fmtDay(0)).reason, 'not-wild-place', 'region-only location has no place to spawn at');
assert.strictEqual(wild('大沙漠 - 恒城', fmtDay(0)).reason, 'not-wild-place', 'major towns never host wild assassins');
const wildPlace = '恒 - 商人刃';
assert.strictEqual(wild(wildPlace, fmtDay(0)).changed, true, 'first roll of the region/day changes state (hit or miss)');
let hitRoll = null, missRoll = null;
for (let d = 0; d < 40 && (!hitRoll || !missRoll); d++) {
  const r = wild(wildPlace, fmtDay(d));
  if (r.hit && !hitRoll) hitRoll = { day: d, time: fmtDay(d), res: r };
  if (!r.hit && !missRoll) missRoll = { day: d, time: fmtDay(d), res: r };
}
assert.ok(hitRoll && missRoll, 'both hit and miss days exist within 40 days');
// Miss day: roll recorded, no NPC generated, idempotent same day.
const miss = missRoll.res;
assert.strictEqual(miss.reason, 'miss');
assert.strictEqual(miss.state['人际关系'].length, 0, 'a miss spawns nobody');
const missRec = miss.state['城镇动态']['野外'][miss.regionId];
assert.ok(missRec && missRec['区域'] === '恒城' && missRec['周期'] === miss.cycle && missRec['命中'] === false && missRec['小队'] === null);
const missAgain = wild(wildPlace, missRoll.time, miss.state);
assert.strictEqual(missAgain.reason, 'already-rolled');
assert.strictEqual(missAgain.changed, false);
// Same region, different place, same day: still one roll per region per day.
const missOtherPlace = wild('恒 - 奴隶农场', missRoll.time, miss.state);
assert.strictEqual(missOtherPlace.reason, 'already-rolled');
assert.strictEqual(missOtherPlace.changed, false);
// Hit day.
const hit = hitRoll.res, hs = hit.state;
assert.strictEqual(hit.reason, 'spawned');
assert.ok(hit.squadId && hs['城镇动态']['小队'][hit.squadId], 'hit creates a persistent wild squad record');
const wRec = hs['城镇动态']['野外'][hit.regionId];
assert.ok(wRec && wRec['区域'] === '恒城' && wRec['周期'] === hit.cycle && wRec['命中'] === true && wRec['小队'] === hit.squadId && wRec['代次'] === 1);
const wSquad = hs['城镇动态']['小队'][hit.squadId];
assert.strictEqual(wSquad['种类'], 'wild');
assert.strictEqual(wSquad['名称'], '恒城流浪刺客');
assert.strictEqual(wSquad['派系'], '忍者小偷');
assert.strictEqual(wSquad['绑定类型'], 'wilderness');
assert.strictEqual(wSquad['绑定对象'], '恒城');
assert.strictEqual(wSquad['绑定对象名称'], '恒城');
assert.strictEqual(wSquad['绑定建筑'], null);
assert.strictEqual(wSquad['漫游'], true);
assert.strictEqual(wSquad['随城镇刷新'], false);
assert.strictEqual(wSquad['区域卸载保留'], true);
assert.strictEqual(wSquad['刷新语义'], '每日概率刷新原型（35%）');
assert.strictEqual(wSquad['资金'], 0);
const wMembers = hs['人际关系'].filter(r => r['本地生成'] && r['本地生成']['小队'] === hit.squadId);
assert.ok(wMembers.length >= 2 && wMembers.length <= 3, '2-3 wandering assassins (local prototype size)');
assert.strictEqual(wSquad['成员'].length, wMembers.length);
for (const r of wMembers) {
  const meta = r['本地生成'];
  assert.strictEqual(r['类型'], 'wandering_assassin');
  assert.strictEqual(r['关系类型'], '流浪刺客');
  assert.strictEqual(r['派系'], '忍者小偷');
  assert.strictEqual(r['位置'], '商人刃');
  assert.strictEqual(r['来源'], '本地野外生成');
  assert.ok(r['战斗档案'] && N.validate(r['战斗档案']).ok, 'wild assassin has a valid combat profile');
  assert.strictEqual(meta['种类'], 'wild');
  assert.strictEqual(meta['绑定类型'], 'wilderness');
  assert.strictEqual(meta['绑定对象'], '恒城');
  assert.strictEqual(meta['绑定对象名称'], '恒城');
  assert.strictEqual(meta['可刷新'], true);
}
assert.strictEqual(T.summary(hs).ok, false, 'wild places are not towns; they generate no town record');
// Same day idempotent, including a different place in the same region.
const hitAgain = wild(wildPlace, hitRoll.time, hs);
assert.strictEqual(hitAgain.reason, 'already-rolled');
assert.strictEqual(hitAgain.changed, false);
assert.strictEqual(wild('恒 - 奴隶农场', hitRoll.time, hs).changed, false);
// Next hit day replaces old non-preserved members and keeps companion/downed ones.
let laterHit = null;
for (let d = hitRoll.day + 1; d < hitRoll.day + 60 && !laterHit; d++) {
  const r = wild(wildPlace, fmtDay(d), hs);
  if (r.changed && r.hit) laterHit = { day: d, time: fmtDay(d), res: r };
}
assert.ok(laterHit, 'another hit day exists within 60 days');
const later = laterHit.res, ls = later.state;
const oldNames = wMembers.map(r => r['姓名']);
assert.ok(oldNames.every(n => !ls['人际关系'].some(r => r['姓名'] === n)), 'previous non-preserved wild members are removed on the next hit day');
const laterSquad = ls['城镇动态']['小队'][later.squadId];
assert.ok(laterSquad && ls['城镇动态']['野外'][later.regionId]['代次'] === 2 && laterSquad['成员'].length >= 2);
// Preserved companion/downed members survive the next roll.
const preserveWild = clone(hs);
const wRelations = preserveWild['人际关系'].filter(r => r['本地生成'] && r['本地生成']['小队'] === hit.squadId);
wRelations[0]['关系类型'] = '同伴';
let nextRollState = null;
for (let d = hitRoll.day + 1; d < hitRoll.day + 80 && !nextRollState; d++) {
  const r = wild(wildPlace, fmtDay(d), preserveWild);
  if (r.changed) nextRollState = r;
}
assert.ok(nextRollState, 'a later day always triggers a new wild roll');
assert.ok(nextRollState.state['人际关系'].some(r => r['姓名'] === wRelations[0]['姓名'] && r['关系类型'] === '同伴'), 'a generated wild member turned companion survives the next roll');
// Probability rate over many days: 35% ± sampling noise.
let hits = 0, n = 400;
for (let d = 0; d < n; d++) if (wild(wildPlace, fmtDay(d)).hit) hits++;
assert.ok(hits / n > 0.27 && hits / n < 0.43, 'daily wild assassin roll rate is about 35%: ' + (hits / n).toFixed(3));

console.log('SHINOBI NPCS (A/B/C) TESTS PASSED! - tower residents spawn on entry and bind to thieves-tower; coexisting town-bound thieves bar squads follow controller factions and daily refresh; wild wandering assassins roll 35%/region/day at wilderness places with wilderness binding; all three reuse schema v2 squads and generated combat profiles');
