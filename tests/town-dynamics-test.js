const assert = require('assert');
const path = require('path');
const root = path.join(__dirname, '..');
const T = require(path.join(root, 'js', 'kenshi-town-dynamics.js'));
const N = require(path.join(root, 'js', 'kenshi-combat-npc.js'));
const M = require(path.join(root, 'js', 'kenshi-merchants.js'));
const D = require(path.join(root, 'js', 'kenshi-combat-data.js'));
const clone = x => JSON.parse(JSON.stringify(x));
const ALL_RACES = D.RACES;

assert.strictEqual(T.VERSION, 'town-dynamics-0.3');
assert.strictEqual(T.SCHEMA_VERSION, 2);
assert.deepStrictEqual(Array.from(T.SPECIAL_BAR_TOWNS), ['枢纽城', '叛军基地', '中继站']);
assert.ok(T.SHOPPER_RULES.drifter.categories.includes('splint') && T.SHOPPER_RULES.tavern_patron.categories.includes('food'));

function baseState(location, time) {
  return {
    '角色信息': { '姓名': '测试者', '种族': '绿原之子', '性别': '男', '位置': location || '边境之地 - 枢纽城', '时间': time || '4676年07月12日 16:00' },
    '生命状态': { '开币': 1000, '健康值': '100.0/100.0', '饱食度': '250.0/250.0', '疲劳度': '0.0/100.0', '身体状态': '正常', '负重状态': '5.0/35.0 kg', '血容量': '100.0/100.0', '营养状态': '正常' },
    '装备状态': { '武器': { '主武器': '铁棍 · 生锈的垃圾', '当前使用': '铁棍 · 生锈的垃圾' }, '护甲': { '头盔': '无', '铠甲': '无', '裤子': '无', '衬衫': '无', '鞋子': '无' } },
    '物品栏': ['标准急救包:1'], '人际关系': [], '当前状态效果': []
  };
}

// 1. Drifter 4% United Cities bounty roll, 2,000-4,000 Cats, persisted onto the relation.
let hit = null, hitCount = 0, n = 6000, min = Infinity, max = -Infinity;
for (let seed = 1; seed <= n; seed++) {
  const p = N.profileFromRelation({ 姓名: '命运测试' + seed, 关系类型: '中立', NPC原型: 'drifter' }, { relationIndex: 0, seed: seed * 7919 });
  if (p.bounty) { hitCount++; min = Math.min(min, p.bounty['金额']); max = Math.max(max, p.bounty['金额']); if (!hit) hit = { seed, profile: p, name: '命运测试' + seed }; }
}
assert.ok(hit, 'some seeded Drifters must roll the 4% bounty');
assert.ok(hitCount / n > 0.025 && hitCount / n < 0.055, 'seeded bounty rate matches the supplied 4%: ' + (hitCount / n));
assert.ok(min >= 2000 && max <= 4000, 'bounty amount stays in 2,000-4,000 Cats: ' + min + '-' + max);
assert.strictEqual(hit.profile.bounty['派系'], '联合城');
assert.strictEqual(hit.profile.bounty['状态'], 'active');
const bountyRel = { '姓名': hit.name, '关系类型': '中立', 'NPC原型': 'drifter', '战斗档案': clone(hit.profile), '位置': '枢纽城', '健康': 100, '饱食': 250, '性别': '男' };
const ensuredBounty = N.ensureRelationProfiles({ '角色信息': { '种族': '绿原之子' }, '人际关系': [bountyRel] })['人际关系'][0];
assert.deepStrictEqual(ensuredBounty['悬赏'], hit.profile.bounty, 'bounty is copied onto the persistent relationship');
let noBounty = true;
for (let seed = 1; seed <= 120; seed++) {
  const p = N.profileFromRelation({ 姓名: '赏金猎人' + seed, 关系类型: '中立', NPC原型: 'bar_bounty_hunter' }, { relationIndex: 0, seed: seed * 313 });
  if (p.bounty) noBounty = false;
}
assert.ok(noBounty, 'the 4% Drifter bounty is not applied to Bar Bounty Hunters');

// 2. Town auto-generation at Hub: shops, residents, guards and a 3-4 member Drifter bar squad.
const hubInit = baseState('边境之地 - 枢纽城');
const hubInitSnapshot = clone(hubInit);
const hubSync = T.syncCurrentTown(hubInit);
assert.deepStrictEqual(hubInit, hubInitSnapshot, 'town sync never mutates the input state');
assert.ok(hubSync.ok && hubSync.changed && hubSync.state['城镇动态'], 'Hub generates local town dynamics');
const hub = hubSync.state, hubRel = hub['人际关系'];
const hubSummary = T.summary(hub);
assert.ok(hubSummary.generated && hubSummary.supported && hubSummary.merchants.length >= 2, 'Hub has generated shopkeepers');
assert.deepStrictEqual(Array.from(hubSummary.merchants.map(m => m.roleId)).sort(), ['bartender', 'general_merchant'].sort());
const hubBartender = hubRel.find(r => r['类型'] === 'bartender'), hubGeneral = hubRel.find(r => r['类型'] === 'general_merchant');
assert.ok(hubBartender && hubBartender['派系'] === '忍者商人' && M.identifyMerchant(hubBartender).type === 'bar', 'Hub bartender is the canonical Ninja Trader bartender');
assert.ok(hubGeneral && M.identifyMerchant(hubGeneral).type === 'general', 'general merchant maps to the local general store');
assert.ok(hubSummary.guards.length >= 2 && hubSummary.guards.length <= 4, 'Hub generates 2-4 guards');
assert.ok(hubSummary.residents.length >= 1 && hubSummary.residents.length <= 3, 'Hub generates 1-3 residents');
assert.ok(hubSummary.guards.every(g => hubRel.find(r => r['姓名'] === g.name)['派系'] === '忍者商人'), 'Hub guards are Ninja Trader guards');
assert.strictEqual(hubSummary.bar.members.length >= 3 && hubSummary.bar.members.length <= 4, true, 'Drifter bar squad has 3-4 members');
assert.strictEqual(hubSummary.bar.faction, '漂流者');
assert.strictEqual(hubSummary.bar.members.filter(m => m.roleId === 'bar_bounty_hunter').length, 1, 'special town bar squad includes one Bar Bounty Hunter');
assert.strictEqual(hubSummary.bar.members.filter(m => m.roleId === 'drifter').length, hubSummary.bar.members.length - 1, 'remaining bar squad members are Drifters');
assert.ok(hubSummary.bar.initialFunds > 0 && hubSummary.bar.shoppingCount === 1, 'bar squad starts with shared funds and performs a cycle purchase');
assert.ok(hubRel.every(r => N.validate(r['战斗档案']).ok), 'all generated human NPCs have validated profiles');
assert.ok(hubRel.some(r => r['本地生成'] && r['本地生成']['种类'] === 'merchant'), 'merchant relations carry local-generation provenance');
assert.ok(T.syncCurrentTown(baseState('野外营地')).state['城镇动态'] && T.syncCurrentTown(baseState('野外营地')).state['人际关系'].length === 0, 'unsupported wilderness locations do not generate town NPCs');

// All three special towns use the same roster, while a regular UC town gets ordinary tavern patrons.
for (const location of ['边境之地 - 枢纽城', '边境之地 - 叛军基地', '边境之地 - 中继站']) {
  const s = T.syncCurrentTown(baseState(location)).state, view = T.summary(s);
  assert.ok(view.bar && view.bar.members.some(m => m.roleId === 'bar_bounty_hunter'), location + ' bar squad includes a Bar Bounty Hunter');
  assert.ok(view.bar.members.some(m => m.roleId === 'drifter'), location + ' bar squad includes a Drifter captain/member');
  assert.ok(view.bar.members.length === 3 || view.bar.members.length === 4, location + ' squad size 3-4');
}
const ucState = T.syncCurrentTown(baseState('大沙漠 - 恒城')).state;
const ucView = T.summary(ucState);
assert.ok(ucView.isUnitedCities && ucView.bar && ucView.bar.members.every(m => m.roleId !== 'bar_bounty_hunter') && ucView.bar.members.some(m => m.roleId === 'tavern_patron'), 'non-special UC town uses ordinary tavern patrons, not the unique bar bounty-hunter roster');

// 3. Same-cycle sync is idempotent; next day replaces refreshable bar members but preserves static town NPCs.
const hubAgain = T.syncCurrentTown(hub);
assert.strictEqual(hubAgain.changed, false, 'same location/day sync is a no-op');
assert.deepStrictEqual(hubAgain.state['人际关系'], hubRel, 'same-cycle NPC roster is stable');
// The template bounty must survive the complete town-generation path, not only direct profile creation.
let bountyTownState = clone(hub), generatedBounty = null;
for (let d = 1; d <= 30 && !generatedBounty; d++) {
  const dt = new Date(Date.UTC(4676, 6, 12 + d, 16, 0));
  const time = dt.getUTCFullYear() + '年' + String(dt.getUTCMonth() + 1).padStart(2, '0') + '月' + String(dt.getUTCDate()).padStart(2, '0') + '日 16:00';
  const dayState = clone(bountyTownState); dayState['角色信息']['时间'] = time;
  bountyTownState = T.syncCurrentTown(dayState).state;
  generatedBounty = bountyTownState['人际关系'].find(r => r['类型'] === 'drifter' && r['悬赏'] && r['悬赏']['状态'] === 'active');
}
assert.ok(generatedBounty && generatedBounty['悬赏']['派系'] === '联合城', 'a daily-generated Drifter can carry the 4% UC bounty');
assert.ok(generatedBounty['战斗档案'] && generatedBounty['战斗档案'].bounty && generatedBounty['战斗档案'].bounty['金额'] === generatedBounty['悬赏']['金额'], 'the rolled bounty exists on both the profile and relationship');
const nextDay = clone(hub); nextDay['角色信息']['时间'] = '4676年07月13日 16:00';
const oldBarId = hub['城镇动态']['城镇'][hubSummary.placeId]['酒吧小队'];
const oldBarNames = hubSummary.bar.members.map(m => m.name);
const nextDaySync = T.syncCurrentTown(nextDay), nextSummary = T.summary(nextDaySync.state);
assert.ok(nextDaySync.changed && nextSummary.bar.id !== oldBarId, 'a new game day creates a new bar squad');
assert.ok(oldBarNames.every(name => !nextDaySync.state['人际关系'].some(r => r['姓名'] === name)), 'old non-preserved bar members are retired on day refresh');
assert.strictEqual(nextSummary.merchants.length, hubSummary.merchants.length, 'static shopkeepers persist across the day refresh');
assert.strictEqual(nextSummary.guards.length, hubSummary.guards.length, 'static guards persist across the day refresh');
let forceState = clone(hub);
const oldSquadId = forceState['城镇动态']['城镇'][hubSummary.placeId]['酒吧小队'];
const oldMembers = forceState['人际关系'].filter(r => r['本地生成'] && r['本地生成']['小队'] === oldSquadId);
const companionOld = oldMembers[0], downedOld = oldMembers[1];
companionOld['关系类型'] = '同伴';
downedOld['健康'] = 0; downedOld['战斗状态'] = { '状态': '昏迷' };
const forced = T.syncCurrentTown(forceState, { force: true }).state;
assert.ok(forced['人际关系'].some(r => r['姓名'] === companionOld['姓名'] && r['关系类型'] === '同伴'), 'a generated bar member turned companion survives the refresh');
assert.ok(forced['人际关系'].some(r => r['姓名'] === downedOld['姓名'] && Number(r['健康']) === 0), 'a downed generated bar member survives the refresh');
assert.ok(T.summary(forced).bar.id !== oldSquadId, 'forced refresh creates a new bar squad');
// Downed special bar member with a bounty remains claimable in a UC town; this is the transport-simplified local rule.

// 4. NPC shopping makes real transactions against merchant stock, shared squad funds, cash, and member inventory.
let shopState = clone(hub);
const shopDyn = shopState['城镇动态'];
Object.keys(shopDyn['小队']).forEach(id => { shopDyn['小队'][id]['上次购物周期'] = null; shopDyn['小队'][id]['购物记录'] = []; });
const barSquadId = shopDyn['城镇'][hubSummary.placeId]['酒吧小队'];
shopDyn['小队'][barSquadId]['资金'] = 10000;
const barBefore = clone(shopDyn['小队'][barSquadId]);
function townMerchants(s) { return s['人际关系'].map((r, i) => ({ r, i })).filter(x => x.r['交易档案'] && M.identifyMerchant(x.r) && String(x.r['位置'] || '').includes('枢纽城')); }
function merchantSnapshot(s) {
  const out = {};
  townMerchants(s).forEach(x => {
    const p = x.r['交易档案'], stock = {};
    Object.keys(p['库存']).forEach(k => stock[k] = Number(p['库存'][k]) || 0);
    out[x.r['姓名']] = { cash: Number(p['开币']) || 0, stock };
  });
  return out;
}
const stockBefore = merchantSnapshot(shopState), playerCatsBefore = shopState['生命状态']['开币'], playerInvBefore = clone(shopState['物品栏']);
const shopStateBeforeCall = clone(shopState);
const shopping = T.runNpcShopping(shopState, { force: true });
assert.deepStrictEqual(shopState, shopStateBeforeCall, 'NPC shopping is pure with respect to its input state');
assert.ok(shopping.ok && shopping.processed > 0 && shopping.events.length > 0, 'NPC squads make at least one purchase');
const shopAfter = shopping.state, allPurchases = [];
Object.keys(shopAfter['城镇动态']['小队']).forEach(id => {
  const sq = shopAfter['城镇动态']['小队'][id];
  if (sq['城镇'] === hubSummary.placeId) allPurchases.push(...(sq['购物记录'] || []));
});
assert.ok(allPurchases.length > 0);
const stockAfter = merchantSnapshot(shopAfter);
const purchasesByMerchant = {};
allPurchases.forEach(p => {
  const key = p['商人'] + '|' + p['物品'];
  purchasesByMerchant[key] = (purchasesByMerchant[key] || 0) + p['数量'];
});
for (const key of Object.keys(purchasesByMerchant)) {
  const [merchant, item] = key.split('|');
  const beforeStock = stockBefore[merchant] && stockBefore[merchant].stock[item] || 0;
  const afterStock = stockAfter[merchant] && stockAfter[merchant].stock[item] || 0;
  assert.strictEqual(beforeStock - afterStock, purchasesByMerchant[key], 'merchant stock decreases exactly by NPC purchases for ' + key);
}
for (const merchant of Object.keys(stockBefore)) {
  const paid = allPurchases.filter(p => p['商人'] === merchant).reduce((sum, p) => sum + Number(p['价格']) * Number(p['数量']), 0);
  assert.strictEqual(Math.round((stockAfter[merchant].cash - stockBefore[merchant].cash) * 100) / 100, Math.round(paid * 100) / 100, 'merchant cash increases by the prices paid');
}
const barAfter = shopAfter['城镇动态']['小队'][barSquadId];
const barPurchases = (barAfter['购物记录'] || []);
const barSpend = barPurchases.reduce((sum, p) => sum + Number(p['价格']), 0);
assert.strictEqual(Math.round((barBefore['资金'] - barAfter['资金']) * 100) / 100, Math.round(barSpend * 100) / 100, 'bar squad money decreases by exactly its purchases');
assert.ok(barPurchases.length > 0 && barAfter['资金'] >= 0);
assert.deepStrictEqual(shopAfter['物品栏'], playerInvBefore, 'NPC shopping never touches the player inventory');
assert.strictEqual(shopAfter['生命状态']['开币'], playerCatsBefore, 'NPC shopping never touches player Cats');
const firstBuy = barPurchases[0];
const buyer = shopAfter['人际关系'].find(r => r['姓名'] === firstBuy['成员'] && r['本地生成'] && r['本地生成']['小队'] === barSquadId);
const buyerItems = (buyer['物品栏'] || []).map(x => M.parseInventoryItem(x));
assert.ok(buyerItems.some(x => x.name === firstBuy['物品'] && x.qty >= 1), 'purchased item is added to the NPC member inventory');
assert.ok(buyer['战斗档案'] && Number(buyer['战斗档案'].inventory[firstBuy['物品']]) >= 1, 'purchased item is mirrored on the member combat profile');
assert.ok(barBefore['资金'] < barBefore['初始资金'] || barPurchases.length > 0, 'shopping spends shared squad funds');
assert.ok(shopAfter['城镇动态'] && shopAfter['城镇动态']['版本'] === 2, 'shopping keeps the persistent town-dynamics state shape (schema v2)');
// NPC shopping does not invent money for residents: funds only go down.
for (const id of Object.keys(shopAfter['城镇动态']['小队'])) {
  const b = shopState['城镇动态']['小队'][id], a = shopAfter['城镇动态']['小队'][id];
  assert.ok(Number(a['资金']) <= Number(b['资金']) + 1e-9, 'squad funds never increase from shopping: ' + id);
}

// 5. United Cities bounty hand-in: only UC towns, only downed targets, full for live and half for dead, never companions.
function bountyTarget(name, amount, health, status) {
  return { '姓名': name, '关系类型': '中立', '派系': '联合城', '位置': '恒城', '健康': health, '饱食': 250, '性别': '男', '悬赏': { '派系': '联合城', '金额': amount, '状态': 'active', '来源': 'template-bounty' }, '战斗状态': { '状态': status } };
}
let claimState = T.syncCurrentTown(baseState('大沙漠 - 恒城')).state;
claimState['人际关系'].push(bountyTarget('活着的通缉犯', 3000, 72, '昏迷'));
claimState['人际关系'].push(bountyTarget('死去的通缉犯', 3001, 0, '死亡'));
claimState['人际关系'].push(bountyTarget('清醒的通缉犯', 2800, 100, '可行动'));
claimState['人际关系'].push(Object.assign(bountyTarget('同伴通缉犯', 2600, 60, '昏迷'), { '关系类型': '同伴' }));
const liveIdx = claimState['人际关系'].findIndex(r => r['姓名'] === '活着的通缉犯');
const deadIdx = claimState['人际关系'].findIndex(r => r['姓名'] === '死去的通缉犯');
const awakeIdx = claimState['人际关系'].findIndex(r => r['姓名'] === '清醒的通缉犯');
const compIdx = claimState['人际关系'].findIndex(r => r['姓名'] === '同伴通缉犯');
let claimable = T.claimableBounties(claimState);
assert.strictEqual(claimable.length, 2, 'only downed non-companion bounties are claimable');
assert.ok(claimable.find(x => x.name === '活着的通缉犯').payout === 3000 && !claimable.find(x => x.name === '活着的通缉犯').dead);
assert.ok(claimable.find(x => x.name === '死去的通缉犯').payout === 1500 && claimable.find(x => x.name === '死去的通缉犯').dead, 'dead bounty pays half');
assert.strictEqual(T.claimBounty(claimState, awakeIdx).ok, false, 'conscious bounty target cannot be handed in');
assert.strictEqual(T.claimBounty(claimState, compIdx).ok, false, 'companion cannot be handed in');
const catsBefore = claimState['生命状态']['开币'];
const claimStateBefore = clone(claimState);
const liveClaim = T.claimBounty(claimState, liveIdx);
assert.deepStrictEqual(claimState, claimStateBefore, 'bounty claim is pure with respect to its input state');
assert.ok(liveClaim.ok && liveClaim.payout === 3000 && liveClaim.state['生命状态']['开币'] === catsBefore + 3000, 'live hand-in pays full bounty');
assert.strictEqual(liveClaim.state['人际关系'][liveIdx]['悬赏']['状态'], 'claimed');
assert.strictEqual(liveClaim.state['人际关系'][liveIdx]['悬赏']['领取方式'], '活捉移交（全额）');
assert.strictEqual(liveClaim.state['人际关系'][liveIdx]['已移交'], true);
assert.strictEqual(liveClaim.state['人际关系'][liveIdx]['位置'], '联合城 - 已移交');
assert.strictEqual(T.claimBounty(liveClaim.state, liveIdx).ok, false, 'claimed bounty cannot be claimed twice');
const deadClaim = T.claimBounty(liveClaim.state, deadIdx);
assert.ok(deadClaim.ok && deadClaim.payout === 1500, 'dead hand-in pays half (floor(3001/2)=1500)');
assert.strictEqual(deadClaim.state['生命状态']['开币'], catsBefore + 4500);
assert.strictEqual(deadClaim.state['人际关系'][deadIdx]['悬赏']['领取方式'], '尸体移交（半额）');
const hubClaimState = T.syncCurrentTown(baseState('边境之地 - 枢纽城')).state;
hubClaimState['人际关系'].push(bountyTarget('枢纽通缉犯', 3000, 50, '昏迷'));
const hubIdx = hubClaimState['人际关系'].length - 1;
assert.strictEqual(T.claimBounty(hubClaimState, hubIdx).ok, false, 'Hub is not a United Cities-controlled hand-in town');
assert.strictEqual(T.claimBounty(claimState, deadIdx).payout, 1500);
assert.ok(deadClaim.state['城镇动态']['悬赏记录'].length === 2 && deadClaim.state['城镇动态']['悬赏记录'].every(x => x['地点'] === '恒城'));
const app = require('fs').readFileSync(path.join(root, 'js', 'app.js'), 'utf8');
assert.ok(app.includes('window.KenshiTownDynamics.syncCurrentTown(this.stat_data') && app.includes('bootstrapLocalTownState(initVars)') && app.includes('renderTownDynamicsPanel(s, facts)'));
assert.ok(app.includes('ST.ui.syncTown') && app.includes('ST.ui.claimBounty') && app.includes('本地城镇动态 · 自动生成') && app.includes('联合城悬赏'));

console.log('TOWN / BAR SQUAD / NPC SHOPPING / BOUNTY TESTS PASSED! - seeded 4% Drifter bounty, 3 special bar-squad rosters, daily refresh, shared-fund purchases against real merchant stock, and UC full/half hand-ins');
