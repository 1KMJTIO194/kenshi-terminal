const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('D:/角色卡生成器/node_modules/jsdom');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const clone = x => JSON.parse(JSON.stringify(x));

(async () => {
  const vc = new VirtualConsole(); const errs = [];
  vc.on('jsdomError', e => { if (!/IndexedDB|scrollTo/.test(e.message)) errs.push(e.message); });
  vc.on('error', (...a) => errs.push(a.join(' ')));
  const dom = new JSDOM(html.replace(/<script src="[^"]+"><\/script>\s*/g, ''), { url: 'http://localhost/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc });
  const w = dom.window, d = w.document;
  for (const m of html.matchAll(/<script src="([^"]+)"><\/script>/g)) w.eval(fs.readFileSync(path.join(root, m[1]), 'utf8'));
  await new Promise(r => setTimeout(r, 900));
  const stores = {};
  Object.assign(w.ST.idb, { open: async () => {}, get: async (s, id) => stores[s] && stores[s].has(id) ? clone(stores[s].get(id)) : null, put: async (s, r) => { if (!stores[s]) stores[s] = new Map(); stores[s].set(r.id, clone(r)); return r; }, del: async (s, id) => { if (stores[s]) stores[s].delete(id); }, getAll: async s => stores[s] ? [...stores[s].values()].map(clone) : [], clear: async s => { if (stores[s]) stores[s].clear(); } });
  w.confirm = () => true; w.scrollTo = () => {}; w.ST.loreEngine.loadDefault();
  await w.ST.chat.createFromOpening(w.KENSHI_OPENINGS.find(o => o.id === 'wanderer'), { name: '盗贼塔测试', gender: '男', race: '绿原之子', age: 24 });

  let s = clone(w.ST.varMgr.getState());
  s['角色信息']['位置'] = '大沙漠 - 恒城';
  s['角色信息']['时间'] = '2026年12月28日 13:00';
  s['生命状态']['开币'] = 12000;
  s['任务与声望'] = { '当前任务': '无进行中任务', '阵营声望': {} };
  s['场景状态'] = {};
  s['物品栏'] = ['大麻制剂:2', '干肉:3'];
  s['身体部位状态']['左臂'] = { value: 50, max: 100, status: '受伤', wounds: { cut: 50, blunt: 0, untyped: 0, treated: 25, stun: 0, splint: 0 } };
  delete s['盗贼塔']; delete s['赃物标记'];
  w.ST.varMgr.setState(s, true);
  w.switchView('location');

  const locationText = () => d.getElementById('locationContent').textContent.replace(/\s+/g, ' ');
  let text = locationText();
  assert.ok(text.includes('进入盗贼塔'), 'Heng tower building button appears in the location panel');

  // Entering the tower initializes the Ninja Trader shelf and shows the non-member join gate only.
  w.ST.ui.hubService('enter', '盗贼塔');
  let cur = w.ST.varMgr.getState();
  assert.strictEqual(cur['场景状态']['当前建筑'], '盗贼塔');
  assert.ok(cur['盗贼塔'] && cur['盗贼塔']['城镇']['恒城']['商店'], 'entering the tower initializes the persistent Ninja Trader shelf');
  // v0.104: entering the tower also spawns its resident NPCs once, bound to building thieves-tower.
  const towerNpcs = cur['人际关系'].filter(r => r['本地生成'] && r['本地生成']['种类'] === 'tower');
  const roleCount = id => towerNpcs.filter(r => r['类型'] === id).length;
  assert.strictEqual(roleCount('thieves_leader'), 1, 'tower has one 小偷头头');
  assert.ok(roleCount('thief') >= 3 && roleCount('thief') <= 5, 'tower has 3-5 小偷');
  assert.ok(roleCount('ninja_guard') >= 2 && roleCount('ninja_guard') <= 3, 'tower has 2-3 忍者警卫');
  assert.strictEqual(roleCount('shinobi_trader'), 1, 'tower has one 忍者商人');
  assert.strictEqual(roleCount('surgeon_guild'), 1, 'tower has one 整形外科医生行会');
  assert.ok(towerNpcs.every(r => r['派系'] === '忍者小偷' && r['位置'] === '恒城 · 盗贼塔' && r['本地生成']['绑定类型'] === 'building' && r['本地生成']['绑定对象'] === 'thieves-tower' && r['本地生成']['绑定对象名称'] === '盗贼塔' && r['本地生成']['可刷新'] === false), 'tower NPCs are building-bound static residents');
  const towerSquadId = 'tower:' + w.KenshiTownDynamics.currentPlace(cur).id + ':static';
  const towerSquad = cur['城镇动态']['小队'][towerSquadId];
  assert.ok(towerSquad && towerSquad['种类'] === 'tower' && towerSquad['绑定类型'] === 'building' && towerSquad['绑定建筑'] === 'thieves-tower' && towerSquad['绑定对象名称'] === '盗贼塔' && towerSquad['漫游'] === false && towerSquad['资金'] === 0, 'tower resident squad is bound to the tower building');
  text = locationText();
  assert.ok(text.includes('当前楼层：第一层') && text.includes('第一层设施：几张桌子和凳子。家具：桌子×2（本地原型数量）、凳子×4（本地原型数量）'), 'tower panel starts on floor 1 with its structured furniture (v0.108)');
  assert.ok(text.includes('上楼') && text.includes('第二层') && text.includes('第三层') && text.includes('顶楼'), 'tower panel exposes floor navigation buttons');
  assert.ok(towerNpcs.every(r => r['楼层'] && r['本地生成']['楼层'] >= 1 && r['本地生成']['楼层'] <= 4 && r['本地生成']['楼层分配'] === '本地原型'), 'tower NPCs carry floor/furniture bindings from the local prototype table');
  const leaderRel = towerNpcs.find(r => r['类型'] === 'thieves_leader');
  const traderRel = towerNpcs.find(r => r['类型'] === 'shinobi_trader');
  const surgeonRel = towerNpcs.find(r => r['类型'] === 'surgeon_guild');
  assert.strictEqual(leaderRel['楼层'], '第一层'); assert.strictEqual(leaderRel['家具'], '桌子'); assert.strictEqual(leaderRel['本地生成']['站位'], '桌旁');
  assert.strictEqual(traderRel['楼层'], '第一层'); assert.strictEqual(traderRel['家具'], '桌子');
  assert.strictEqual(surgeonRel['楼层'], '第二层'); assert.strictEqual(surgeonRel['本地生成']['站位'], '训练区旁');
  assert.ok(towerNpcs.filter(r => r['类型'] === 'ninja_guard').every(r => r['本地生成']['家具'] === null && r['本地生成']['家具名称'] === '楼梯口'), 'ninja guards stand at the stairs on their floors');
  const floorOneLine = (text.match(/本层驻塔人物（本地原型楼层\/家具分配）：([^。]+)。/) || [])[1] || '';
  assert.ok(floorOneLine.includes(leaderRel['姓名'] + '（小偷头头 · 桌旁）') && floorOneLine.includes(traderRel['姓名'] + '（忍者商人 · 桌旁）') && !floorOneLine.includes(surgeonRel['姓名']), 'floor 1 lists only its own residents (leader + trader + any thieves/guards on floor 1)');
  assert.ok(text.includes('入会费 10000 开币') && text.includes('向小偷头头缴纳 10000 开币入会'), 'non-member sees the 10,000 Cats join button on floor 1');
  assert.ok(!text.includes('在床上睡1小时') && !text.includes('训练暗杀') && !text.includes('买入 ') && !text.includes('在露营床上睡1小时（免费×4）'), 'floor 1 shows no bed/training/shop buttons');
  assert.ok(!d.getElementById('towerSurgeryName') && text.includes('未与忍者小偷结盟时不能使用塔内的床与训练设施，也不能获取忍者商人与整形外科医生行会的服务'), 'non-member sees no surgeon form and is told alliance is required');
  assert.ok(!text.includes('与' + surgeonRel['姓名'] + '（行会整形师）对话'), 'floor 1 does not show the floor-2 surgeon form');

  // v0.110: the general NPC roster (people tab) only lists tower residents on the current floor,
  // shows their floor/furniture placement, and blocks out-of-floor interactions.
  const relIndexOf = role => cur['人际关系'].findIndex(r => r['本地生成'] && r['本地生成']['种类'] === 'tower' && r['类型'] === role);
  assert.ok(text.includes('楼层 / 家具第一层 · 桌子 · 桌旁（本地原型）'), 'floor-1 leader card shows the local-prototype floor/furniture placement');
  assert.ok(!text.includes('楼层 / 家具第二层 · 训练区旁（本地原型）'), 'floor-2 surgeon is not listed as a current-floor NPC on floor 1');
  assert.strictEqual((text.match(/楼层 \/ 家具/g) || []).length, towerNpcs.filter(r => r['本地生成']['楼层'] === 1).length, 'people tab lists exactly the floor-1 tower residents');
  assert.ok(text.includes('恒城 · 盗贼塔 · 第二层'), 'tower residents on other floors remain traceable with their floor in 已知行踪');
  const aiInput = d.getElementById('aiInput');
  assert.strictEqual(aiInput.value, '');
  await w.ST.ui.locationNpcAction(relIndexOf('surgeon_guild'), 'talk');
  assert.strictEqual(aiInput.value, '', 'talking to the floor-2 surgeon from floor 1 is blocked');
  await w.ST.ui.attackLocationNpc(relIndexOf('surgeon_guild'));
  assert.strictEqual(w.ST.varMgr.getState()['角色信息']['时间'], '2026年12月28日 13:00', 'attacking a tower resident from another floor is blocked');
  assert.strictEqual(w.ST.varMgr.getState()['场景状态']['当前建筑'], '盗贼塔');

  // Join through the real UI handler: 10,000 Cats deducted, membership + reputation recorded.
  w.ST.ui.thievesGuild('join');
  cur = w.ST.varMgr.getState();
  assert.strictEqual(cur['生命状态']['开币'], 2000);
  assert.strictEqual(cur['任务与声望']['帮派会员']['忍者小偷']['加入'], true);
  assert.strictEqual(cur['任务与声望']['帮派会员']['忍者小偷']['已付'], 10000);
  assert.strictEqual(cur['任务与声望']['帮派会员']['忍者小偷']['入会时间'], '2026年12月28日 13:00');
  assert.strictEqual(JSON.stringify(cur['任务与声望']['阵营声望']['忍者小偷']), JSON.stringify({ value: 100, desc: '崇敬' }));
  text = locationText();
  assert.ok(text.includes('你已是忍者小偷会员') && text.includes('入会时间 2026年12月28日 13:00'), 'member panel shows membership details');
  assert.ok(text.includes('忍者商人（买/卖均为基准价×50%') && text.includes('买入 ') && text.includes('卖出 '), 'member on floor 1 sees the 50% Ninja Trader shop');
  assert.ok(text.includes('忍者商人的交易仍只走本面板的 50% 商店'), 'tower panel keeps the tower-only shop boundary');
  assert.ok(!text.includes('在床上睡1小时（免费×8）') && !text.includes('暗杀人形模型 ×1 · 训练暗杀（1小时）') && !d.getElementById('towerSurgeryName'), 'beds, training and surgeon are not offered on floor 1');

  // Go up to floor 2: training facilities and the surgeon form are both there.
  w.ST.ui.thievesGuild('floor', 'up');
  cur = w.ST.varMgr.getState();
  assert.strictEqual(cur['盗贼塔']['城镇']['恒城']['当前楼层'], 2, 'floor switch is stored in the tower town record');
  assert.strictEqual(cur['角色信息']['时间'], '2026年12月28日 13:00', 'floor switch does not advance time');
  assert.strictEqual(cur['生命状态']['开币'], 2000, 'floor switch costs no Cats');
  text = locationText();
  assert.ok(text.includes('当前楼层：第二层') && text.includes('第二层设施：暗杀人形模型 ×1；训练模型 ×2；锁匠训练盒 ×2。家具：暗杀人形模型×1、训练模型×2、锁匠训练盒×2'), 'floor 2 shows the training furniture from the data');
  assert.ok(text.includes('暗杀人形模型 ×1 · 训练暗杀（1小时）') && text.includes('训练模型 ×2 · 训练近战攻击（1小时）') && text.includes('锁匠训练盒 ×2 · 训练开锁（1小时）'), 'member training buttons list the three recorded facilities on floor 2');
  assert.ok(!text.includes('买入 ') && !text.includes('在床上睡1小时（免费×8）'), 'floor 2 hides the floor-1 shop and floor-3 beds');
  const floorTwoLine = (text.match(/本层驻塔人物（本地原型楼层\/家具分配）：([^。]+)。/) || [])[1] || '';
  assert.ok(floorTwoLine.includes(surgeonRel['姓名'] + '（整形外科医生行会 · 训练区旁）') && !floorTwoLine.includes(leaderRel['姓名']), 'floor 2 lists the surgeon and not the floor-1 leader');
  assert.ok(text.includes('与' + surgeonRel['姓名'] + '（行会整形师）对话：免费整形、改变性别与改名') && text.includes('当前：姓名 盗贼塔测试 · 性别 男 · 外貌 未填写'), 'member on floor 2 sees the free surgeon dialogue with current identity');
  assert.ok(text.includes('改造范围：外貌与性别，另可改名') && text.includes('不改变种族、年龄与属性') && text.includes('本地原型不推进时间'), 'surgeon panel states its scope and local-prototype boundaries');
  assert.ok(d.getElementById('towerSurgeryName') && d.getElementById('towerSurgeryGender') && d.getElementById('towerSurgeryLooks'), 'surgeon form controls exist for members on floor 2');
  assert.ok(!text.includes('整形外科医生行会的服务未接入'), 'old unimplemented surgery note is gone');
  assert.ok(text.includes('楼层 / 家具第二层 · 训练区旁（本地原型）'), 'floor 2 people tab lists the surgeon with their placement');
  assert.ok(!text.includes('楼层 / 家具第一层 · 桌子 · 桌旁（本地原型）'), 'floor-1 leader card is hidden while the player stands on floor 2');
  assert.strictEqual((text.match(/楼层 \/ 家具/g) || []).length, towerNpcs.filter(r => r['本地生成']['楼层'] === 2).length, 'people tab lists exactly the floor-2 tower residents');
  assert.ok(text.includes('恒城 · 盗贼塔 · 第一层'), 'floor-1 residents remain traceable under 已知行踪 while on floor 2');
  const aiInput2 = d.getElementById('aiInput');
  assert.strictEqual(aiInput2.value, '');
  await w.ST.ui.locationNpcAction(relIndexOf('thieves_leader'), 'talk');
  assert.strictEqual(aiInput2.value, '', 'talking to the floor-1 leader from floor 2 is blocked');

  // Training facility on floor 2: +1h, mapped skill gains XP, no Cats spent.
  const skillBefore = clone(w.KenshiSkills.findSkill(cur, '暗杀'));
  w.ST.ui.thievesGuild('train', 'assassination-dummy');
  cur = w.ST.varMgr.getState();
  assert.strictEqual(cur['角色信息']['时间'], '2026年12月28日 14:00', 'training advances 1 hour on floor 2');
  const skillAfter = w.KenshiSkills.findSkill(cur, '暗杀');
  assert.ok(skillAfter.value > skillBefore.value || skillAfter.xp > skillBefore.xp, 'assassination dummy trains 暗杀');
  assert.strictEqual(cur['生命状态']['开币'], 2000);

  // Real UI surgery on floor 2: free, no time advance, changes name/gender/looks only; race/age stay.
  const raceBefore = cur['角色信息']['种族'], ageBefore = cur['角色信息']['年龄'];
  d.getElementById('towerSurgeryName').value = '改头换面者';
  d.getElementById('towerSurgeryGender').value = '女';
  d.getElementById('towerSurgeryLooks').value = '深色短发，左眼下一道新疤';
  w.ST.ui.thievesGuild('reshape');
  cur = w.ST.varMgr.getState();
  assert.strictEqual(cur['角色信息']['姓名'], '改头换面者');
  assert.strictEqual(cur['角色信息']['性别'], '女');
  assert.strictEqual(cur['角色详情']['当前外貌'], '深色短发，左眼下一道新疤');
  assert.strictEqual(cur['角色信息']['种族'], raceBefore);
  assert.strictEqual(cur['角色信息']['年龄'], ageBefore);
  assert.strictEqual(cur['角色信息']['时间'], '2026年12月28日 14:00', 'free surgery does not advance time');
  assert.strictEqual(cur['生命状态']['开币'], 2000, 'free surgery costs no Cats');
  text = locationText();
  assert.ok(text.includes('当前：姓名 改头换面者 · 性别 女 · 外貌 深色短发，左眼下一道新疤') && d.getElementById('towerSurgeryName').value === '改头换面者' && d.getElementById('towerSurgeryGender').value === '女' && d.getElementById('towerSurgeryLooks').value === '深色短发，左眼下一道新疤', 'panel form refreshes with the new identity');

  // Repeat join is rejected without charging again (on floor 2 it reports the floor/membership boundary).
  w.ST.ui.thievesGuild('join');
  assert.strictEqual(w.ST.varMgr.getState()['生命状态']['开币'], 2000, 'repeat join does not charge again');

  // Floor 3: free member bed (床, x8), +1h, no Cats spent, treated cut recovers.
  w.ST.ui.thievesGuild('floor', 3);
  cur = w.ST.varMgr.getState();
  assert.strictEqual(w.KenshiThievesGuild.currentFloor(cur), 3);
  text = locationText();
  assert.ok(text.includes('当前楼层：第三层') && text.includes('在床上睡1小时（免费×8）') && !text.includes('在露营床上睡1小时（免费×4）'), 'floor 3 offers the 床 button only');
  w.ST.ui.thievesGuild('sleep', '床');
  cur = w.ST.varMgr.getState();
  assert.strictEqual(cur['角色信息']['时间'], '2026年12月28日 15:00');
  assert.strictEqual(cur['生命状态']['开币'], 2000);
  assert.ok(cur['身体部位状态']['左臂'].value > 50, 'tower bed restores treated cut damage');

  // Top floor (顶楼): free member camp bed (露营床, x4), +1h.
  w.ST.ui.thievesGuild('floor', 'up');
  cur = w.ST.varMgr.getState();
  assert.strictEqual(w.KenshiThievesGuild.currentFloor(cur), 4);
  text = locationText();
  assert.ok(text.includes('当前楼层：顶楼') && text.includes('在露营床上睡1小时（免费×4）') && !text.includes('在床上睡1小时（免费×8）'), 'top floor offers the 露营床 button only');
  w.ST.ui.thievesGuild('sleep', '露营床');
  cur = w.ST.varMgr.getState();
  assert.strictEqual(cur['角色信息']['时间'], '2026年12月28日 16:00');
  assert.strictEqual(cur['生命状态']['开币'], 2000);

  // Back down to floor 1 for the 50% Ninja Trader shop.
  w.ST.ui.thievesGuild('floor', 1);
  cur = w.ST.varMgr.getState();
  assert.strictEqual(w.KenshiThievesGuild.currentFloor(cur), 1);
  const TG = w.KenshiThievesGuild;
  let view = TG.shopView(cur);
  assert.ok(view.ok && view.onFloor && view.stock.length >= 12, 'shelf stock is viewable on floor 1');
  const cheapest = view.stock.slice().sort((a, b) => a.price - b.price)[0];
  const catsBeforeBuy = cur['生命状态']['开币'];
  w.ST.ui.thievesGuild('buy', cheapest.name);
  cur = w.ST.varMgr.getState();
  assert.strictEqual(cur['生命状态']['开币'], catsBeforeBuy - cheapest.price);
  assert.ok(cur['物品栏'].some(x => x.indexOf(cheapest.name + ':') === 0), 'bought item is added to the inventory');

  // Stolen + contraband sale at the tower fence: +72 Cats (base 144 x50%, not the local 1200% culture price).
  const withStolen = clone(cur);
  withStolen['赃物标记'] = { '大麻制剂': 1 };
  w.ST.varMgr.setState(withStolen, true);
  w.switchView('location');
  text = locationText();
  assert.ok(text.includes('卖出 大麻制剂 · 72 开币（持有2 · 赃物×1 · 违禁品）'), 'sell row shows 50% price plus stolen and contraband tags: ' + text.slice(0, 300));
  const catsBeforeSell = w.ST.varMgr.getState()['生命状态']['开币'];
  w.ST.ui.thievesGuild('sell', '大麻制剂');
  cur = w.ST.varMgr.getState();
  assert.strictEqual(cur['生命状态']['开币'], catsBeforeSell + 72);
  assert.strictEqual((cur['赃物标记'] || {})['大麻制剂'], undefined, 'selling to the tower clears the stolen mark');
  assert.ok(cur['物品栏'].includes('大麻制剂:1'), 'one unit sold leaves one in the bag');

  // 12h restock: the panel offers a restock button only once due.
  const later = clone(cur);
  later['角色信息']['时间'] = '2026年12月29日 03:00';
  w.ST.varMgr.setState(later, true);
  w.switchView('location');
  text = locationText();
  assert.ok(text.includes('忍者商人补货（已到补货时间）'), 'restock button appears after the 12h timer');
  w.ST.ui.thievesGuild('restock');
  cur = w.ST.varMgr.getState();
  assert.strictEqual(cur['盗贼塔']['城镇']['恒城']['商店']['补货次数'], 1);
  text = locationText();
  assert.ok(!text.includes('忍者商人补货（已到补货时间）'), 'restock button disappears after restocking');

  // v0.110: back on the same floor, talking to the floor-1 leader is allowed again.
  cur = w.ST.varMgr.getState();
  await w.ST.ui.locationNpcAction(relIndexOf('thieves_leader'), 'talk');
  assert.strictEqual(d.getElementById('aiInput').value, '与' + leaderRel['姓名'] + '交谈', 'same-floor interaction fills the story action');

  assert.deepStrictEqual(errs, [], 'no uncaught UI errors');
  dom.window.close();
  console.log('THIEVES GUILD UI TESTS PASSED! - tower panel gates non-members to the 10,000 Cats join button; members use free beds, local-prototype training, the 50% Ninja Trader shop (buy/sell, stolen+contraband) and the 12h restock button through real UI handlers; the people tab lists only same-floor tower residents with floor/furniture placement and blocks other-floor interactions');
})().catch(err => { console.error(err); process.exit(1); });
