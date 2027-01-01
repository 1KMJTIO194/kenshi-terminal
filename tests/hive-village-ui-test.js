// v0.122 UI: Western Hive village (蜂巢族之村) — building list, hive shop, robotics shop trade +
// skeleton repair bed, hive factory stock take, and read-only Spider Factory reference.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('D:/角色卡生成器/node_modules/jsdom');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const clone = x => JSON.parse(JSON.stringify(x));
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const vc = new VirtualConsole(); const errs = [];
  vc.on('jsdomError', e => { if (!/IndexedDB|scrollTo/.test(e.message)) errs.push(e.message); });
  vc.on('error', (...a) => errs.push(a.join(' ')));
  const dom = new JSDOM(html.replace(/<script src="[^"]+"><\/script>\s*/g, ''), { url: 'http://localhost/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc });
  const w = dom.window, d = w.document;
  for (const m of html.matchAll(/<script src="([^"]+)"><\/script>/g)) w.eval(fs.readFileSync(path.join(root, m[1]), 'utf8'));
  await sleep(900);
  const stores = {};
  Object.assign(w.ST.idb, {
    open: async () => {},
    get: async (s, id) => stores[s] && stores[s].has(id) ? clone(stores[s].get(id)) : null,
    put: async (s, r) => { if (!stores[s]) stores[s] = new Map(); stores[s].set(r.id, clone(r)); return r; },
    del: async (s, id) => { if (stores[s]) stores[s].delete(id); },
    getAll: async s => stores[s] ? [...stores[s].values()].map(clone) : [],
    clear: async s => { if (stores[s]) stores[s].clear(); }
  });
  w.confirm = () => true;
  w.scrollTo = () => {};
  w.ST.loreEngine.loadDefault();
  await w.ST.chat.createFromOpening(w.KENSHI_OPENINGS.find(o => o.id === 'wanderer'), { name: '蜂巢测试', gender: '男', race: '绿原之子', age: 24 });

  const panelText = () => {
    const panel = [...d.querySelectorAll('#locationContent .panel-card')].find(p => {
      const title = p.querySelector('.panel-title > span');
      return title && (/^当前城市建筑$/.test(title.textContent.trim()) || /^建筑 · /.test(title.textContent.trim()));
    });
    return panel ? panel.textContent.replace(/\s+/g, ' ') : '';
  };
  const locationText = () => d.getElementById('locationContent').textContent.replace(/\s+/g, ' ');
  const setState = s => { w.ST.varMgr.setState(s, true); w.switchView('location'); };

  let s = clone(w.ST.varMgr.getState());
  s['角色信息']['位置'] = '虚荣谷 - 蜂巢族之村';
  s['角色信息']['时间'] = '4676年07月12日 16:00';
  s['角色信息']['种族'] = '绿原之子';
  s['生命状态']['开币'] = 50000;
  s['物品栏'] = [];
  s['人际关系'] = [];
  s['场景状态'] = {};
  setState(s);
  await sleep(80);
  s = w.ST.varMgr.getState();

  // ---- 1. Hive village generates and lists the three open buildings + reference -------------------
  const rels = s['人际关系'];
  const count = type => rels.filter(r => r['类型'] === type).length;
  assert.strictEqual(count('hive_trader'), 1, 'hive trader generated');
  assert.strictEqual(count('hive_robotics_merchant'), 1, 'hive robotics merchant generated');
  assert.ok(count('hive_worker') >= 7 && count('hive_worker') <= 11, 'workers 7~11');
  assert.strictEqual(count('hive_soldier'), 9, '9 soldier roommates');
  assert.strictEqual(count('bartender'), 0, 'no bartender in hive village');
  let text = panelText();
  assert.ok(text.includes('蜂巢族之村 · 西部蜂巢族'), 'hive village panel shows town and faction: ' + text.slice(0, 120));
  for (const b of ['蜂巢族商店', '机器人商店', '蜂巢族工厂']) assert.ok(text.includes('进入' + b), 'hive village has an enter button for ' + b);
  assert.ok(!text.includes('进入酒吧') && !text.includes('进入小型住宅') && !text.includes('进入盗贼塔'), 'no generic bar/residence/tower buttons');
  assert.ok(text.includes('百科建筑与商店：蜂巢族商店、机器人商店、蜂巢族工厂、蜂巢族住房×2'), 'wiki reference lists hive buildings: ' + text.slice(-260));
  assert.ok(text.includes('服务型建筑已按本地规则适配为可进入建筑，其余仅资料记录'), 'reference marks service buildings as locally enterable');
  assert.ok(locationText().includes('蜂巢族之村（v0.122）'), 'town dynamics panel shows the hive village hint');

  // ---- 2. Hive shop: hive trader + trade modal ----------------------------------------------------
  w.ST.ui.hubService('enter', '蜂巢族商店');
  await sleep(40);
  text = panelText();
  const trader = w.ST.varMgr.getState()['人际关系'].find(r => r['类型'] === 'hive_trader');
  assert.ok(text.includes('建筑 · 蜂巢族商店'), 'entered hive shop');
  assert.ok(text.includes('店主：' + trader['姓名'] + '（蜂巢族交易员'), 'hive shop shows the hive trader');
  assert.ok(text.includes('与' + trader['姓名'] + '交易'), 'hive shop offers trade button');
  const traderBtn = [...d.querySelectorAll('#locationContent button')].find(b => b.textContent.indexOf('与' + trader['姓名'] + '交易') !== -1);
  assert.ok(traderBtn, 'hive shop trade button exists');
  traderBtn.click();
  await sleep(120);
  const modal = d.getElementById('stTradeModal');
  assert.ok(modal && modal.style.display === 'flex', 'hive shop trade modal opens');
  assert.ok(d.getElementById('stTradeTitle').textContent.includes('（杂货/综合商店）'), 'hive shop uses the local general-store prototype profile');
  w.ST.ui.closeTrade();
  w.ST.ui.hubService('leave');
  await sleep(30);

  // ---- 3. Robotics shop: hive robotics merchant, wiki stock trade, skeleton repair bed ------------
  w.ST.ui.hubService('enter', '机器人商店');
  await sleep(40);
  text = panelText();
  const robot = w.ST.varMgr.getState()['人际关系'].find(r => r['类型'] === 'hive_robotics_merchant');
  assert.ok(text.includes('建筑 · 机器人商店'), 'entered robotics shop');
  assert.ok(text.includes('店主：' + robot['姓名'] + '（蜂巢机器商人'), 'robotics shop shows the hive robotics merchant');
  assert.ok(text.includes('租骨人修理床 200/天×4'), 'robotics shop offers the skeleton repair bed at 200/day ×4');
  assert.ok(text.includes('与西部蜂巢族结盟（声望≥75'), 'robotics shop explains the Western Hive alliance free bed');
  const robotBtn = [...d.querySelectorAll('#locationContent button')].find(b => b.textContent.indexOf('与' + robot['姓名'] + '交易') !== -1);
  assert.ok(robotBtn, 'robotics shop trade button exists');
  robotBtn.click();
  await sleep(120);
  assert.ok(modal && modal.style.display === 'flex', 'robotics shop trade modal opens');
  const tradeTitle = d.getElementById('stTradeTitle').textContent;
  assert.ok(tradeTitle.includes('（蜂巢机器人商店）'), 'trade modal shows the hive robotics shop type: ' + tradeTitle);
  const tradeDetail = d.getElementById('stTradeDetail').textContent.replace(/\s+/g, ' ');
  assert.ok(tradeDetail.includes('正宗的骨架修理工具包') && /经济型之[腿臂]（[左右]）·(模本|赝品|标准|高|专家)/.test(tradeDetail), 'robotics stock shows repair kits and quality-graded economy limbs');
  assert.ok(tradeDetail.includes('25000'), 'robotics merchant cash 25000 is shown');
  const robotIndex = w.ST.varMgr.getState()['人际关系'].findIndex(r => r['类型'] === 'hive_robotics_merchant');
  const catsBefore = w.ST.varMgr.getState()['生命状态']['开币'];
  await w.ST.ui.tradeBuy(robotIndex, 0);
  await sleep(80);
  const afterBuy = w.ST.varMgr.getState();
  assert.ok(afterBuy['生命状态']['开币'] < catsBefore, 'buying from the robotics shop spends Cats');
  assert.ok(afterBuy['物品栏'].length > 0, 'bought prosthetic/kit enters the player inventory');
  assert.ok(afterBuy['人际关系'][robotIndex]['交易档案']['开币'] > 25000, 'robotics merchant cash increases after a sale');
  w.ST.ui.closeTrade();

  // Skeleton repair bed: human cannot use skeleton-only bed; 骨人 can rent for 200 (4x) then sleep.
  w.ST.ui.hubService('rent', '骨人修理床');
  await sleep(40);
  assert.strictEqual(w.ST.varMgr.getState()['场景状态']['住宿'], undefined, 'human cannot rent a skeleton repair bed');
  s = clone(w.ST.varMgr.getState());
  s['角色信息']['种族'] = '骨人';
  s['生命状态']['开币'] = 5000;
  setState(s);
  await sleep(60);
  const bedBtn = [...d.querySelectorAll('#locationContent button')].find(b => b.textContent.indexOf('租骨人修理床 200/天×4') !== -1);
  assert.ok(bedBtn, 'skeleton repair bed button exists in the robotics shop panel');
  bedBtn.click();
  await sleep(60);
  let afterRent = w.ST.varMgr.getState();
  assert.ok(afterRent['场景状态']['住宿'] && afterRent['场景状态']['住宿']['类型'] === '骨人修理床', 'skeleton repair bed rented');
  assert.strictEqual(afterRent['场景状态']['住宿']['倍率'], 4, 'skeleton repair bed multiplier 4');
  assert.strictEqual(afterRent['生命状态']['开币'], 4800, 'skeleton repair bed costs 200');
  assert.ok(panelText().includes('已租：骨人修理床'), 'panel shows the active bed rental');
  w.ST.ui.hubService('leave');
  await sleep(30);

  // ---- 4. Hive factory: residents + stock list + take item ----------------------------------------
  w.ST.ui.hubService('enter', '蜂巢族工厂');
  await sleep(40);
  text = panelText();
  const stateInFactory = w.ST.varMgr.getState();
  const workerCount = stateInFactory['人际关系'].filter(r => r['类型'] === 'hive_worker').length;
  assert.ok(text.includes('建筑 · 蜂巢族工厂'), 'entered hive factory');
  assert.ok(text.includes('驻留：工蜂 ' + workerCount + ' 名、兵蜂 9 名'), 'factory panel shows worker/soldier counts: ' + text.slice(0, 220));
  assert.ok(/库存 \d+ 件（基数 55，±20%；每 24 小时刷新；公共库存可直接拿取）/.test(text), 'factory panel explains stock total and 24h refresh');
  assert.ok(text.includes('资料护甲清单：生锈的蜂巢衬衫、皮革蜂巢背心、蜂巢锁链衬衫、装有金属片的流浪汉的皮裤、黑色锁链蜂巢衬衫'), 'factory panel lists reference-only armors');
  const takeBtn = [...d.querySelectorAll('#locationContent button')].find(b => /^拿取 /.test(b.textContent.trim()));
  assert.ok(takeBtn, 'factory stock rows expose take buttons');
  const takeLabel = takeBtn.textContent.trim();
  const itemName = takeLabel.replace(/^拿取 /, '').replace(/（\d+）$/, '');
  const beforeView = w.KenshiTownDynamics.hiveFactoryView(stateInFactory);
  const beforeQty = beforeView.stock.find(r => r.name === itemName).qty;
  takeBtn.click();
  await sleep(50);
  const afterTake = w.ST.varMgr.getState();
  assert.ok(afterTake['物品栏'].some(x => String(x).indexOf(itemName + ':') === 0), 'taken item enters player inventory');
  const afterView = w.KenshiTownDynamics.hiveFactoryView(afterTake);
  const afterQty = (afterView.stock.find(r => r.name === itemName) || { qty: 0 }).qty;
  assert.strictEqual(afterQty, beforeQty - 1, 'factory stock decreases by 1 after taking');
  assert.ok(panelText().includes('拿取 ' + itemName + '（' + afterQty + '）') || afterQty === 0, 'panel rerenders the reduced stock count');
  w.ST.ui.hubService('leave');
  await sleep(30);
  assert.ok(panelText().includes('当前城市建筑'), 'leaving the factory returns to the building list');

  // ---- 5. Spider Factory stays data-only (no UI generation, no enterable buildings) ---------------
  s = clone(w.ST.varMgr.getState());
  s['角色信息']['位置'] = '禁岛 - 蜘蛛工厂';
  s['人际关系'] = [];
  s['场景状态'] = {};
  setState(s);
  await sleep(80);
  s = w.ST.varMgr.getState();
  assert.strictEqual(s['人际关系'].length, 0, 'Spider Factory generates no NPCs in UI');
  assert.ok(!locationText().includes('进入蜂巢族工厂') && !locationText().includes('进入机器人商店'), 'Spider Factory exposes no hive buildings');

  assert.deepStrictEqual(errs, [], 'no script/UI errors: ' + errs.join(' | '));
  console.log('HIVE VILLAGE UI TESTS PASSED! - 蜂巢族之村 generates trader/merchant/workers/soldiers, panel opens hive shop + robotics shop + factory, hive shop uses general prototype trade, robotics shop sells wiki-derived prosthetics/kits with fixed 25000 cash, skeleton repair bed 200/day×4 works only for skeletons, factory stock can be taken and decrements, and Spider Factory stays data-only in the UI');
})().catch(e => { console.error(e); process.exit(1); });
