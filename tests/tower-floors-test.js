const assert = require('assert');
const path = require('path');
const root = path.join(__dirname, '..');
const T = require(path.join(root, 'js', 'kenshi-town-dynamics.js'));
const TG = require(path.join(root, 'js', 'kenshi-thieves-guild.js'));
const Sh = require(path.join(root, 'js', 'kenshi-shinobi-thieves.js'));
const clone = x => JSON.parse(JSON.stringify(x));

function baseState(opts) {
  opts = opts || {};
  return {
    '角色信息': { '姓名': '测试者', '种族': '绿原之子', '性别': '男', '年龄': 25, '位置': opts.location || '大沙漠 - 恒城', '时间': opts.time || '4676年07月12日 16:00', '天气': '晴' },
    '角色详情': { '当前外貌': '未填写' },
    '生命状态': { '健康值': '100.0/100.0', '开币': opts.cats === undefined ? 15000 : opts.cats, '饱食度': '250.0/250.0', '疲劳度': '0.0/100.0' },
    '身体部位状态': {
      '头部': { value: 100, max: 100, status: '正常', wounds: { cut: 0, blunt: 0, untyped: 0, treated: 0, stun: 0, splint: 0 } },
      '左臂': { value: 50, max: 100, status: '受伤', wounds: { cut: 50, blunt: 0, untyped: 0, treated: 25, stun: 0, splint: 0 } }
    },
    '属性与技能': { '战斗技能': { '近战攻击': { value: 10, xp: 0 } }, '潜行技能': { '暗杀': { value: 10, xp: 0 }, '开锁': { value: 10, xp: 0 } } },
    '物品栏': ['大麻制剂:2', '干肉:3'],
    '任务与声望': { '当前任务': '无进行中任务', '阵营声望': {} },
    '人际关系': [],
    '场景状态': opts.building === null ? {} : { '当前建筑': opts.building || '盗贼塔' }
  };
}

// 1. Data: floor furniture tables (reference counts vs local-prototype counts) and the placement table.
assert.strictEqual(Sh.VERSION, 'shinobi-thieves-data-0.3');
assert.strictEqual(T.VERSION, 'town-dynamics-0.6');
assert.strictEqual(TG.VERSION, 'thieves-guild-0.4');
const floors = Sh.TOWER.floors;
assert.deepStrictEqual(Array.from(floors, f => [f.level, f.label]), [[1, '第一层'], [2, '第二层'], [3, '第三层'], [4, '顶楼']]);
const furn = f => Array.from(f.furniture, x => [x.id, x.name, x.kind, x.count, x.countBasis]);
assert.deepStrictEqual(furn(floors[0]), [['table', '桌子', 'table', 2, 'local-prototype'], ['stool', '凳子', 'stool', 4, 'local-prototype']]);
assert.ok(floors[0].furniture.every(x => typeof x.countNote === 'string' && x.countNote.includes('本地原型')), 'fuzzy table/stool counts carry a local-prototype note');
assert.deepStrictEqual(furn(floors[1]), [
  ['assassination-dummy', '暗杀人形模型', 'training', 1, 'reference'],
  ['training-dummy', '训练模型', 'training', 2, 'reference'],
  ['lockpick-box', '锁匠训练盒', 'training', 2, 'reference']
]);
assert.deepStrictEqual(Array.from(floors[1].furniture, x => x.skill), ['暗杀', '近战攻击', '开锁']);
assert.deepStrictEqual(furn(floors[2]), [['bed', '床', 'bed', 3, 'reference']]);
assert.deepStrictEqual(furn(floors[3]), [['camp-bed', '露营床', 'camp-bed', 6, 'local-prototype']]);
assert.ok(floors[3].furniture[0].countNote.includes('本地原型'), 'the "many camp beds" count is a local-prototype number');
assert.ok(floors[0].features.includes('几张桌子和凳子') && floors[1].features.includes('暗杀人形模型 ×1') && floors[2].features.includes('床 ×3') && floors[3].features.includes('许多露营床'), 'original feature strings stay readable');

const P = Sh.TOWER_PLACEMENT;
assert.strictEqual(P.localPrototype, true);
assert.ok(P.note.includes('本地原型'));
assert.deepStrictEqual(P.serviceFloors, { membership: 1, shop: 1, training: 2, bed: 3, campBed: 4, surgery: 2 });
assert.strictEqual(P.stairsSpot, '楼梯口');
assert.deepStrictEqual(P.residents.thieves_leader, { floor: 1, furnitureId: 'table', furnitureName: '桌子', spot: '桌旁' });
assert.deepStrictEqual(P.residents.shinobi_trader, { floor: 1, furnitureId: 'table', furnitureName: '桌子', spot: '桌旁' });
assert.deepStrictEqual(P.residents.surgeon_guild, { floor: 2, furnitureId: null, furnitureName: '训练区旁', spot: '训练区旁' });
assert.deepStrictEqual(Array.from(P.residents.thief, x => [x.floor, x.furnitureId, x.furnitureName, x.spot]), [
  [1, 'stool', '凳子', '凳子上'], [1, 'table', '桌子', '桌旁'], [3, 'bed', '床', '床边'], [4, 'camp-bed', '露营床', '露营床边']
]);
assert.deepStrictEqual(Array.from(P.residents.ninja_guard, x => [x.floor, x.furnitureId, x.furnitureName, x.spot]), [
  [1, null, '楼梯口', '第一层楼梯口'], [2, null, '楼梯口', '第二层楼梯口'], [3, null, '楼梯口', '第三层楼梯口'], [4, null, '楼梯口', '顶楼楼梯口']
]);
for (const rule of [P.residents.thieves_leader, P.residents.shinobi_trader, P.residents.surgeon_guild].concat(P.residents.thief, P.residents.ninja_guard)) {
  const floor = floors.find(f => f.level === rule.floor);
  assert.ok(floor, 'placement floor ' + rule.floor + ' exists');
  if (rule.furnitureId) assert.ok(floor.furniture.some(x => x.id === rule.furnitureId && x.name === rule.furnitureName), 'placement references real floor furniture: ' + rule.furnitureId);
}

// 2. Guild floor helpers read the data tables (and hand out fresh copies).
assert.deepStrictEqual(Array.from(TG.floorList(), f => [f.level, f.label]), [[1, '第一层'], [2, '第二层'], [3, '第三层'], [4, '顶楼']]);
assert.deepStrictEqual(TG.serviceFloors(), P.serviceFloors);
assert.deepStrictEqual([1, 2, 3, 4].map(TG.floorLabel), ['第一层', '第二层', '第三层', '顶楼']);
assert.strictEqual(TG.floorLabel(9), '第9层');
assert.deepStrictEqual(Array.from(TG.floorList()[0].furniture, x => [x.id, x.count]), [['table', 2], ['stool', 4]]);
const mutatedList = TG.floorList(); mutatedList[0].furniture[0].count = 99;
assert.strictEqual(TG.floorList()[0].furniture[0].count, 2, 'floorList returns fresh copies');

// 3. Entering the tower spawns residents with local-prototype floor/furniture placement.
const tower = T.syncCurrentTown(baseState()).state;
assert.strictEqual(T.syncCurrentTown(tower).changed, false, 'floor fields are part of the generated records (second sync is a no-op)');
const towerNpcs = tower['人际关系'].filter(r => r['本地生成'] && r['本地生成']['种类'] === 'tower');
const placeId = T.currentPlace(tower).id;
const squadId = 'tower:' + placeId + ':static';
const byRole = id => towerNpcs.filter(r => r['类型'] === id);
assert.ok(towerNpcs.length >= 1 + 3 + 2 + 1 + 1);
for (const r of towerNpcs) {
  const meta = r['本地生成'];
  assert.ok(meta['楼层'] >= 1 && meta['楼层'] <= 4, 'every tower resident is bound to a real floor');
  assert.strictEqual(meta['楼层名称'], TG.floorLabel(meta['楼层']));
  assert.strictEqual(r['楼层'], meta['楼层名称'], 'relation 楼层 mirrors 本地生成.楼层名称');
  assert.strictEqual(meta['楼层分配'], '本地原型');
  assert.ok(meta['站位'] && meta['站位'].length > 0);
  assert.ok(meta['家具名称'] && meta['家具名称'].length > 0);
  assert.strictEqual(r['家具'], meta['家具名称'], 'relation 家具 mirrors 本地生成.家具名称');
  const floorDef = floors.find(f => f.level === meta['楼层']);
  if (meta['家具']) assert.ok(floorDef.furniture.some(x => x.id === meta['家具'] && x.name === meta['家具名称']), 'furniture id/name belong to the assigned floor');
  else assert.ok(['训练区旁', '楼梯口'].includes(meta['家具名称']), 'spot-only placements (no furniture) use the spot label');
}
const leader = byRole('thieves_leader')[0];
assert.deepStrictEqual([leader['楼层'], leader['家具'], leader['本地生成']['楼层'], leader['本地生成']['家具'], leader['本地生成']['家具名称'], leader['本地生成']['站位']], ['第一层', '桌子', 1, 'table', '桌子', '桌旁']);
const trader = byRole('shinobi_trader')[0];
assert.deepStrictEqual([trader['楼层'], trader['家具'], trader['本地生成']['楼层'], trader['本地生成']['家具'], trader['本地生成']['家具名称'], trader['本地生成']['站位']], ['第一层', '桌子', 1, 'table', '桌子', '桌旁']);
const surgeon = byRole('surgeon_guild')[0];
assert.deepStrictEqual([surgeon['楼层'], surgeon['家具'], surgeon['本地生成']['楼层'], surgeon['本地生成']['家具'], surgeon['本地生成']['家具名称'], surgeon['本地生成']['站位']], ['第二层', '训练区旁', 2, null, '训练区旁', '训练区旁']);
byRole('thief').forEach((r, i) => {
  const rule = P.residents.thief[i % P.residents.thief.length];
  assert.deepStrictEqual([r['本地生成']['楼层'], r['本地生成']['家具'], r['本地生成']['家具名称'], r['本地生成']['站位']], [rule.floor, rule.furnitureId, rule.furnitureName, rule.spot], 'thief #' + i + ' rotates through the placement table');
});
byRole('ninja_guard').forEach((r, i) => {
  const rule = P.residents.ninja_guard[i % P.residents.ninja_guard.length];
  assert.deepStrictEqual([r['本地生成']['楼层'], r['本地生成']['家具'], r['本地生成']['家具名称'], r['本地生成']['站位']], [rule.floor, null, rule.furnitureName, rule.spot], 'guard #' + i + ' watches the stairwell of its floor');
  assert.strictEqual(r['家具'], '楼梯口');
});

// Squad record carries the per-floor distribution of member ids.
const squad = tower['城镇动态']['小队'][squadId];
const dist = squad['楼层分布'];
let distTotal = 0;
for (const key of Object.keys(dist)) {
  assert.ok(['1', '2', '3', '4'].includes(key));
  for (const id of dist[key]) {
    distTotal += 1;
    const rel = towerNpcs.find(r => r['本地生成']['编号'] === id);
    assert.ok(rel, '楼层分布 lists a real squad member: ' + id);
    assert.strictEqual(String(rel['本地生成']['楼层']), key);
  }
}
assert.strictEqual(distTotal, towerNpcs.length, '楼层分布 covers every tower resident exactly once');
assert.deepStrictEqual(dist['1'].length, towerNpcs.filter(r => r['本地生成']['楼层'] === 1).length);

// towerResidentList / towerResidents view expose the placement fields.
const resView = T.towerResidents(tower);
assert.ok(resView.ok && resView.members.length === towerNpcs.length);
const leaderView = resView.members.find(m => m.roleId === 'thieves_leader');
assert.deepStrictEqual([leaderView.floor, leaderView.floorLabel, leaderView.furniture, leaderView.furnitureName, leaderView.spot, leaderView.placementLocalPrototype], [1, '第一层', 'table', '桌子', '桌旁', true]);
const guardView = resView.members.find(m => m.roleId === 'ninja_guard');
assert.ok(guardView.floor >= 1 && guardView.floor <= 4 && guardView.furniture === null && guardView.furnitureName === '楼梯口' && guardView.placementLocalPrototype === true);

// 4. Back-fill: an old save with tower residents but no floor fields gets them in place (no new NPCs, idempotent).
const old = clone(tower);
for (const r of old['人际关系']) {
  if (!(r['本地生成'] && r['本地生成']['种类'] === 'tower')) continue;
  delete r['楼层']; delete r['家具'];
  ['楼层', '楼层名称', '家具', '家具名称', '站位', '楼层分配'].forEach(k => delete r['本地生成'][k]);
}
delete old['城镇动态']['小队'][squadId]['楼层分布'];
const oldSnapshot = clone(old);
const back = T.ensureTowerResidents(old);
assert.deepStrictEqual(old, oldSnapshot, 'back-fill never mutates its input');
assert.strictEqual(back.ok, true);
assert.strictEqual(back.created, false, 'back-fill creates no new residents');
assert.strictEqual(back.changed, true);
assert.strictEqual(back.floorBackfilled, true);
const backNpcs = back.state['人际关系'].filter(r => r['本地生成'] && r['本地生成']['种类'] === 'tower');
assert.strictEqual(backNpcs.length, towerNpcs.length, 'same number of tower residents after back-fill');
assert.strictEqual(back.state['人际关系'].length, old['人际关系'].length);
const origByMeta = {};
for (const r of towerNpcs) origByMeta[r['本地生成']['编号']] = r;
for (const r of backNpcs) {
  const orig = origByMeta[r['本地生成']['编号']];
  assert.deepStrictEqual([r['楼层'], r['家具'], r['本地生成']['楼层'], r['本地生成']['楼层名称'], r['本地生成']['家具'], r['本地生成']['家具名称'], r['本地生成']['站位'], r['本地生成']['楼层分配']],
    [orig['楼层'], orig['家具'], orig['本地生成']['楼层'], orig['本地生成']['楼层名称'], orig['本地生成']['家具'], orig['本地生成']['家具名称'], orig['本地生成']['站位'], '本地原型'], 'back-filled fields match a fresh generation');
}
assert.deepStrictEqual(back.state['城镇动态']['小队'][squadId]['楼层分布'], dist, '楼层分布 is rebuilt for the existing squad');
assert.ok((back.state['城镇动态']['最近事件'] || []).some(t => t.includes('补齐楼层/家具绑定') && t.includes('本地原型')), 'back-fill is announced in town events');
const backAgain = T.ensureTowerResidents(back.state);
assert.strictEqual(backAgain.ok, true);
assert.strictEqual(backAgain.created, false);
assert.strictEqual(backAgain.changed, false, 'second back-fill is a no-op');
assert.strictEqual(backAgain.floorBackfilled, false);
assert.deepStrictEqual(backAgain.state['人际关系'], back.state['人际关系']);
assert.deepStrictEqual(backAgain.state['城镇动态']['最近事件'], back.state['城镇动态']['最近事件']);

// 5. floorView: tower-only, groups residents by floor, current floor defaults to the first floor.
const outside = baseState({ building: null });
const outView = TG.floorView(outside);
assert.strictEqual(outView.ok, false); assert.strictEqual(outView.reason, 'not-tower');
assert.deepStrictEqual([outView.floors.length, outView.current, outView.members.length], [0, null, 0]);
assert.strictEqual(TG.currentFloor(outside), null);
assert.strictEqual(TG.goFloor(outside, 2).reason, 'not-tower');
assert.strictEqual(TG.resetFloor(outside).ok, false);

const fv = TG.floorView(tower);
assert.strictEqual(fv.ok, true); assert.strictEqual(fv.inTower, true);
assert.strictEqual(fv.townName, '恒城');
assert.strictEqual(fv.localPrototype, true);
assert.ok(fv.localPrototypeNote.includes('本地原型'));
assert.deepStrictEqual(fv.serviceFloors, P.serviceFloors);
assert.strictEqual(fv.floors.length, 4);
assert.deepStrictEqual([fv.current.level, fv.current.label, fv.current.isCurrent], [1, '第一层', true]);
assert.ok(fv.floors.filter(f => f.level !== 1).every(f => !f.isCurrent));
assert.ok(fv.floors.filter(f => f.level === 1).every(f => f.isCurrent));
assert.strictEqual(fv.members.length, towerNpcs.length);
assert.deepStrictEqual(Array.from(fv.floors[0].furniture, x => [x.id, x.count]), [['table', 2], ['stool', 4]]);
const f1Names = fv.current.residents.map(r => r.name);
assert.ok(f1Names.includes(leader['姓名']) && f1Names.includes(trader['姓名']), 'floor 1 shows the leader and the trader');
assert.ok(!f1Names.includes(surgeon['姓名']), 'floor 1 does not show the floor-2 surgeon');
assert.deepStrictEqual(fv.current.unassignedResidents, []);
const floor2 = fv.floors.find(f => f.level === 2);
assert.ok(floor2.residents.some(r => r.roleId === 'surgeon_guild' && r.floor === 2 && r.floorLabel === '第二层' && r.furniture === null && r.furnitureName === '训练区旁' && r.spot === '训练区旁' && r.placementLocalPrototype === true), 'floor 2 lists the surgeon next to the training area');
const allFloorResidents = fv.floors.reduce((n, f) => n + f.residents.length, 0);
assert.strictEqual(allFloorResidents, towerNpcs.length, 'every resident appears on exactly one floor');

// 6. goFloor: up/down/level/label, boundary and invalid targets; no time or Cats change; pure.
assert.strictEqual(TG.currentFloor(tower), 1, 'a tower state without 当前楼层 defaults to floor 1');
const towerSnap = clone(tower);
const up1 = TG.goFloor(tower, 'up');
assert.deepStrictEqual(tower, towerSnap, 'goFloor never mutates its input');
assert.strictEqual(up1.ok, true); assert.strictEqual(up1.changed, true);
assert.deepStrictEqual(up1.floor, { level: 2, label: '第二层' });
assert.ok(up1.message.includes('第二层') && up1.message.includes('不推进时间'));
assert.strictEqual(TG.currentFloor(up1.state), 2);
assert.strictEqual(up1.state['盗贼塔']['城镇']['恒城']['当前楼层'], 2);
assert.strictEqual(up1.state['角色信息']['时间'], tower['角色信息']['时间']);
assert.strictEqual(up1.state['生命状态']['开币'], tower['生命状态']['开币']);
const same = TG.goFloor(up1.state, 2);
assert.deepStrictEqual([same.ok, same.changed, same.floor.level], [true, false, 2]);
assert.ok(same.message.includes('已经在第二层'));
const top = TG.goFloor(up1.state, '顶楼');
assert.strictEqual(top.ok, true); assert.deepStrictEqual(top.floor, { level: 4, label: '顶楼' });
const topAgain = TG.goFloor(top.state, 'up');
assert.deepStrictEqual([topAgain.ok, topAgain.reason], [false, 'boundary']);
assert.ok(topAgain.message.includes('顶楼'));
const downFromTop = TG.goFloor(top.state, 'down');
assert.strictEqual(downFromTop.ok, true); assert.strictEqual(downFromTop.floor.level, 3);
const firstFloor = TG.goFloor(tower, 'down');
assert.deepStrictEqual([firstFloor.ok, firstFloor.reason], [false, 'boundary']);
assert.ok(firstFloor.message.includes('第一层'));
const toLabel = TG.goFloor(tower, '第三层');
assert.strictEqual(toLabel.ok, true); assert.deepStrictEqual(toLabel.floor, { level: 3, label: '第三层' });
const toNumber = TG.goFloor(toLabel.state, 1);
assert.strictEqual(toNumber.ok, true); assert.strictEqual(toNumber.floor.level, 1);
const upAlias = TG.goFloor(toNumber.state, '上一层');
assert.strictEqual(upAlias.ok, true); assert.strictEqual(upAlias.floor.level, 2);
const downAlias = TG.goFloor(upAlias.state, '下一层');
assert.strictEqual(downAlias.ok, true); assert.strictEqual(downAlias.floor.level, 1);
const badFloor = TG.goFloor(tower, 5);
assert.deepStrictEqual([badFloor.ok, badFloor.reason], [false, 'floor']);
assert.strictEqual(badFloor.currentFloor, 1);
const badTarget = TG.goFloor(tower, '地下室');
assert.deepStrictEqual([badTarget.ok, badTarget.reason], [false, 'floor']);
const badFraction = TG.goFloor(tower, 1.5);
assert.deepStrictEqual([badFraction.ok, badFraction.reason], [false, 'floor']);
// floorView follows the switch.
const fv2 = TG.floorView(up1.state);
assert.deepStrictEqual([fv2.current.level, fv2.floors.find(f => f.level === 2).isCurrent, fv2.floors[0].isCurrent], [2, true, false]);
assert.ok(fv2.current.residents.some(r => r.roleId === 'surgeon_guild'), 'floor 2 view includes the surgeon');
assert.ok(!fv2.current.residents.some(r => r.roleId === 'thieves_leader'), 'floor 2 view does not include the floor-1 leader');

// 7. resetFloor: entering the tower always starts on the membership floor (floor 1).
const reset = TG.resetFloor(top.state);
assert.strictEqual(reset.ok, true); assert.strictEqual(reset.changed, true);
assert.deepStrictEqual(reset.floor, { level: 1, label: '第一层' });
assert.strictEqual(TG.currentFloor(reset.state), 1);
const resetAgain = TG.resetFloor(reset.state);
assert.deepStrictEqual([resetAgain.ok, resetAgain.changed, resetAgain.floor.level], [true, false, 1]);
const resetFresh = TG.resetFloor(tower);
assert.deepStrictEqual([resetFresh.ok, resetFresh.floor.level], [true, 1]);
assert.strictEqual(TG.currentFloor(resetFresh.state), 1);

// 8. Service floor gates: join/shop/training/bed/camp-bed/surgery only work on their floor.
const nonMemberUp = TG.goFloor(tower, 'up').state;
const joinUp = TG.join(nonMemberUp);
assert.deepStrictEqual([joinUp.ok, joinUp.reason], [false, 'floor'], 'membership is handled by the leader on floor 1');
assert.ok(joinUp.message.includes('第一层'));
const joined = TG.join(tower);
assert.strictEqual(joined.ok, true, joined.message);
const member = joined.state;
assert.strictEqual(TG.isMember(member), true);
assert.strictEqual(TG.currentFloor(member), 1);
assert.strictEqual(member['生命状态']['开币'], 5000);
const member2 = TG.goFloor(member, 2).state;
const member3 = TG.goFloor(member, 3).state;
const member4 = TG.goFloor(member, 4).state;
for (const st of [member2, member3, member4]) {
  assert.strictEqual(st['角色信息']['时间'], '4676年07月12日 16:00', 'floor switching never advances time');
  assert.strictEqual(st['生命状态']['开币'], 5000, 'floor switching never costs Cats');
}

// Membership floor: shop works on floor 1, not on floor 2.
const synced = TG.syncTower(member).state;
const shop1 = TG.shopView(synced);
assert.ok(shop1.ok && shop1.onFloor && shop1.floor === 1 && shop1.currentFloor === 1 && shop1.stock.length >= 12, 'trader shop is on floor 1');
const synced2 = TG.goFloor(synced, 2).state;
const shop2 = TG.shopView(synced2);
assert.strictEqual(shop2.floor, 1); assert.strictEqual(shop2.currentFloor, 2); assert.strictEqual(shop2.onFloor, false);
const cheapest = shop1.stock.slice().sort((a, b) => a.price - b.price)[0];
const buyUp = TG.buyItem(synced2, cheapest.name, 1);
assert.deepStrictEqual([buyUp.ok, buyUp.reason], [false, 'floor'], 'buying requires being on the shop floor');
assert.ok(buyUp.message.includes('第一层'));
const sellUp = TG.sellItem(synced2, '大麻制剂', 1);
assert.deepStrictEqual([sellUp.ok, sellUp.reason], [false, 'floor'], 'selling requires being on the shop floor');
const bought = TG.buyItem(synced, cheapest.name, 1);
assert.strictEqual(bought.ok, true, bought.message);
const catsAfterBuy = bought.state['生命状态']['开币'];
assert.strictEqual(catsAfterBuy, 5000 - cheapest.price);
const sold = TG.sellItem(bought.state, '大麻制剂', 1);
assert.strictEqual(sold.ok, true, sold.message);
assert.ok(sold.state['生命状态']['开币'] > catsAfterBuy && sold.state['物品栏'].includes('大麻制剂:1'), 'selling on floor 1 works and reduces the stack');

// Training floor: floor 2 only; invalid facility ids still report 'facility' first.
const train1 = TG.trainFacility(member, 'assassination-dummy');
assert.deepStrictEqual([train1.ok, train1.reason], [false, 'floor']);
assert.ok(train1.message.includes('第二层'));
assert.strictEqual(TG.trainFacility(member, 'no-such-dummy').reason, 'facility');
assert.strictEqual(TG.trainFacility(member3, 'assassination-dummy').reason, 'floor');
assert.strictEqual(TG.trainFacility(member4, 'training-dummy').reason, 'floor');
const trained2 = TG.trainFacility(member2, 'assassination-dummy');
assert.strictEqual(trained2.ok, true, trained2.message);
assert.strictEqual(trained2.state['属性与技能']['潜行技能']['暗杀'].xp > 0 || trained2.state['属性与技能']['潜行技能']['暗杀'].value > 10, true, 'training on floor 2 grants 暗杀 progress');
assert.strictEqual(TG.trainFacility(member2, 'training-dummy').ok, true);
assert.strictEqual(TG.trainFacility(member2, 'lockpick-box').ok, true);

// Bed floors: 床 on floor 3, 露营床 on floor 4; bed-type is validated before the floor gate.
assert.strictEqual(TG.sleepInTower(member, '床').reason, 'floor');
assert.strictEqual(TG.sleepInTower(member2, '床').reason, 'floor');
assert.strictEqual(TG.sleepInTower(member3, '露营床').reason, 'floor');
assert.strictEqual(TG.sleepInTower(member4, '床').reason, 'floor');
assert.ok(TG.sleepInTower(member, '床').message.includes('第三层'));
assert.ok(TG.sleepInTower(member3, '露营床').message.includes('顶楼'));
const sleep3 = TG.sleepInTower(member3, '床');
assert.strictEqual(sleep3.ok, true, sleep3.message);
assert.strictEqual(sleep3.state['角色信息']['时间'], '4676年7月12日 17:00');
assert.strictEqual(sleep3.state['生命状态']['开币'], 5000);
const sleep4 = TG.sleepInTower(member4, '露营床');
assert.strictEqual(sleep4.ok, true, sleep4.message);
assert.strictEqual(sleep4.state['角色信息']['时间'], '4676年7月12日 17:00');
assert.strictEqual(sleep4.state['生命状态']['开币'], 5000);
assert.strictEqual(TG.sleepInTower(member4, '骨人修理床').reason, 'bed-type', 'unknown bed type is rejected before the floor gate');

// Surgery floor: view exposes onFloor; reshape requires floor 2.
const sv1 = TG.surgeryView(member);
assert.deepStrictEqual([sv1.ok, sv1.allied, sv1.onFloor, sv1.floor, sv1.currentFloor], [false, true, false, 2, 1]);
assert.ok(sv1.surgeon && sv1.surgeon.name === surgeon['姓名'] && sv1.surgeon.roleLabel === '行会整形师');
const sv2 = TG.surgeryView(member2);
assert.deepStrictEqual([sv2.ok, sv2.allied, sv2.onFloor, sv2.floor, sv2.currentFloor], [true, true, true, 2, 2]);
const svUpNonMember = TG.surgeryView(nonMemberUp);
assert.deepStrictEqual([svUpNonMember.ok, svUpNonMember.allied, svUpNonMember.onFloor, svUpNonMember.currentFloor], [false, false, true, 2]);
const reshape1 = TG.reshape(member, { name: '未上二层' });
assert.deepStrictEqual([reshape1.ok, reshape1.reason], [false, 'floor']);
assert.ok(reshape1.message.includes('第二层'));
const reshape2 = TG.reshape(member2, { name: '二层整形', gender: '女', looks: '新外貌' });
assert.strictEqual(reshape2.ok, true, reshape2.message);
assert.strictEqual(reshape2.state['角色信息']['姓名'], '二层整形');
assert.strictEqual(reshape2.state['角色信息']['性别'], '女');
assert.strictEqual(reshape2.state['角色详情']['当前外貌'], '新外貌');
assert.strictEqual(reshape2.state['角色信息']['种族'], '绿原之子');
assert.strictEqual(reshape2.state['角色信息']['年龄'], 25);
assert.strictEqual(reshape2.state['生命状态']['开币'], 5000);
assert.strictEqual(reshape2.state['角色信息']['时间'], '4676年07月12日 16:00');

// 9. Resident floor access (v0.110): tower residents can only be interacted with inside the
// tower AND on their own floor; non-tower relations are never blocked.
const stranger = { '姓名': '路人甲', '类型': 'resident', '关系类型': '居民', '位置': '大沙漠 - 恒城' };
assert.deepStrictEqual(TG.residentAccess(tower, stranger), { ok: true, resident: false, reason: null, message: '' });
const outLeader = TG.residentAccess(outside, leader);
assert.deepStrictEqual([outLeader.ok, outLeader.resident, outLeader.reason, outLeader.inTower, outLeader.floor, outLeader.floorLabel, outLeader.currentFloor], [false, true, 'not-tower', false, 1, '第一层', null]);
assert.ok(outLeader.message.includes('盗贼塔第一层桌旁') && outLeader.message.includes('本地原型楼层/家具分配') && outLeader.message.includes('请先进入盗贼塔'), 'outside the tower the leader is announced at their tower spot');
const outSurgeon = TG.residentAccess(outside, surgeon);
assert.ok(outSurgeon.message.includes('盗贼塔第二层训练区旁'), 'outside the tower the surgeon is announced next to the second-floor training area');
const f1Leader = TG.residentAccess(member, leader);
assert.deepStrictEqual([f1Leader.ok, f1Leader.resident, f1Leader.reason, f1Leader.inTower, f1Leader.floor, f1Leader.floorLabel, f1Leader.furniture, f1Leader.furnitureName, f1Leader.spot, f1Leader.currentFloor, f1Leader.currentFloorLabel, f1Leader.placementLocalPrototype], [true, true, null, true, 1, '第一层', 'table', '桌子', '桌旁', 1, '第一层', true]);
assert.strictEqual(f1Leader.message, '');
const f1Surgeon = TG.residentAccess(member, surgeon);
assert.deepStrictEqual([f1Surgeon.ok, f1Surgeon.reason, f1Surgeon.floor, f1Surgeon.currentFloor], [false, 'floor', 2, 1]);
assert.ok(f1Surgeon.message.includes('盗贼塔第二层训练区旁') && f1Surgeon.message.includes('请先到第二层') && f1Surgeon.message.includes('当前在第一层'), 'wrong-floor message points to the resident floor and the current floor');
const guard1 = byRole('ninja_guard')[0];
const guard1On1 = TG.residentAccess(member, guard1);
assert.deepStrictEqual([guard1On1.ok, guard1On1.floor, guard1On1.floorLabel, guard1On1.furniture, guard1On1.furnitureName, guard1On1.spot], [true, 1, '第一层', null, '楼梯口', '第一层楼梯口']);
assert.strictEqual(TG.residentAccess(member, guard1).message, '');
const f2Guard1 = TG.residentAccess(member2, guard1);
assert.deepStrictEqual([f2Guard1.ok, f2Guard1.reason], [false, 'floor']);
assert.ok(f2Guard1.message.includes('盗贼塔第一层楼梯口'), 'guard message avoids a duplicated floor label');
const f2Surgeon = TG.residentAccess(member2, surgeon);
assert.deepStrictEqual([f2Surgeon.ok, f2Surgeon.reason, f2Surgeon.currentFloor], [true, null, 2]);
const f2Leader = TG.residentAccess(member2, leader);
assert.deepStrictEqual([f2Leader.ok, f2Leader.reason, f2Leader.currentFloor, f2Leader.currentFloorLabel], [false, 'floor', 2, '第二层']);
const f2Trader = TG.residentAccess(member2, trader);
assert.deepStrictEqual([f2Trader.ok, f2Trader.reason], [false, 'floor']);
// Thieves rotate over floors: each thief is accessible only on their assigned floor.
byRole('thief').forEach(r => {
  const level = r['本地生成']['楼层'];
  const floorState = level === 1 ? member : (level === 2 ? member2 : (level === 3 ? member3 : member4));
  assert.strictEqual(TG.residentAccess(floorState, r).ok, true, 'thief is accessible on floor ' + level);
  const other = level === 1 ? member2 : member;
  const otherAccess = TG.residentAccess(other, r);
  assert.deepStrictEqual([otherAccess.ok, otherAccess.reason], [false, 'floor'], 'thief is blocked on another floor');
});
// A resident without floor metadata (legacy / unknown role) is not blocked.
const noFloorLeader = clone(leader);
['楼层', '楼层名称', '家具', '家具名称', '站位', '楼层分配'].forEach(k => delete noFloorLeader['本地生成'][k]);
delete noFloorLeader['楼层']; delete noFloorLeader['家具'];
const legacyAccess = TG.residentAccess(member2, noFloorLeader);
assert.deepStrictEqual([legacyAccess.ok, legacyAccess.resident, legacyAccess.floor, legacyAccess.reason], [true, true, null, null], 'residents without floor metadata are never blocked');
// residentAccess is read-only.
const beforeAccess = clone(member2);
TG.residentAccess(member2, surgeon); TG.residentAccess(member2, leader);
assert.deepStrictEqual(member2, beforeAccess, 'residentAccess never mutates its input');

console.log('TOWER FLOORS TESTS PASSED! - 4 floors with structured furniture (reference vs local-prototype counts), local-prototype placement table for tower NPCs (leader/trader floor 1 table, surgeon floor 2, thieves rotate tables/stools/beds/camp beds, guards on each stairwell), squad 楼层分布, old-save back-fill without new NPCs, floorView/goFloor/resetFloor, residentAccess floor/tower gates, and floor gates for join/shop/training/beds/surgery');
