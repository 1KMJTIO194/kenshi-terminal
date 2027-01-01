// v0.118 UI: wiki-derived service buildings, shopkeeper cards and trading through building panels.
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
  await w.ST.chat.createFromOpening(w.KENSHI_OPENINGS.find(o => o.id === 'wanderer'), { name: '城镇服务测试', gender: '男', race: '绿原之子', age: 24 });

  const panelText = () => {
    const panel = [...d.querySelectorAll('#locationContent .panel-card')].find(p => {
      const title = p.querySelector('.panel-title > span');
      return title && (/^当前城市建筑$/.test(title.textContent.trim()) || /^建筑 · /.test(title.textContent.trim()));
    });
    return panel ? panel.textContent.replace(/\s+/g, ' ') : '';
  };
  const locationText = () => d.getElementById('locationContent').textContent.replace(/\s+/g, ' ');
  const setState = s => { w.ST.varMgr.setState(s, true); w.switchView('location'); };

  // ---- 1. Bark (non-tower major town): wiki-derived service buildings are enterable ----------------
  let s = clone(w.ST.varMgr.getState());
  s['角色信息']['位置'] = '大沙漠 - 巴克镇';
  s['角色信息']['时间'] = '4676年07月12日 16:00';
  s['生命状态']['开币'] = 50000;
  s['物品栏'] = [];
  s['场景状态'] = {};
  s['人际关系'] = [];
  setState(s);
  let text = panelText();
  assert.ok(text.includes('巴克镇 · 联合城'), 'Bark building panel shows town/faction');
  for (const b of ['防具商店', '酒吧', '农场商店', '综合商店', '机械商店', '游侠商店']) assert.ok(text.includes('进入' + b), 'Bark has an enter button for ' + b);
  assert.ok(!text.includes('进入小型住宅') && !text.includes('进入盗贼塔') && !text.includes('进入小棚屋'), 'Bark has no generic small residence, tower or shack');
  assert.ok(text.includes('百科建筑与商店：防具商店、帝国酒吧、农场商店、综合商店、机械商店、贵族宅邸、发电站×2、游侠商店、奴隶商店'), 'wiki reference still lists every wiki building');
  assert.ok(text.includes('服务型建筑已按本地规则适配为可进入建筑，其余仅资料记录'), 'panel marks service buildings as enterable and others as reference only');

  // Enter the ranger shop (游侠商店); its weapons merchant is bound to this building.
  w.ST.ui.hubService('enter', '游侠商店');
  await sleep(30);
  text = panelText();
  assert.ok(text.includes('建筑 · 游侠商店'), 'entered the ranger shop');
  assert.ok(text.includes('游侠商店（弩具店）'), 'shop panel shows the local shop description');
  const weaponMerchant = w.ST.varMgr.getState()['人际关系'].find(r => r['本地生成'] && r['本地生成']['角色'] === 'weapons_merchant');
  assert.ok(weaponMerchant, 'Bark generated a weapons merchant');
  assert.ok(text.includes('店主：' + weaponMerchant['姓名'] + '（武器商人'), 'shop panel shows the generated weapons merchant');
  assert.ok(text.includes('与' + weaponMerchant['姓名'] + '交易'), 'shop panel offers a trade button for the shopkeeper');
  const tradeBtn = [...d.querySelectorAll('#locationContent button')].find(b => b.textContent.indexOf('与' + weaponMerchant['姓名'] + '交易') !== -1);
  assert.ok(tradeBtn, 'trade button exists in the building panel');

  // Open the trade modal through the building-panel button and buy the first item.
  tradeBtn.click();
  await sleep(120);
  const modal = d.getElementById('stTradeModal');
  assert.ok(modal && modal.style.display === 'flex', 'trade modal opens from the building panel');
  const tradeTitle = d.getElementById('stTradeTitle').textContent;
  const tradeDetail = d.getElementById('stTradeDetail').textContent.replace(/\s+/g, ' ');
  assert.ok(tradeTitle.includes('（武器店）'), 'trade modal title shows the weapons shop type: ' + tradeTitle);
  assert.ok(tradeDetail.includes('商店库存') && tradeDetail.includes('你的行囊'), 'trade modal renders stock and inventory sections');
  const wIndex = w.ST.varMgr.getState()['人际关系'].indexOf(weaponMerchant);
  assert.strictEqual(typeof wIndex, 'number');
  const catsBeforeBuy = w.ST.varMgr.getState()['生命状态']['开币'];
  await w.ST.ui.tradeBuy(wIndex, 0);
  await sleep(60);
  const afterBuy = w.ST.varMgr.getState();
  assert.ok(afterBuy['生命状态']['开币'] < catsBeforeBuy, 'buying from the weapons merchant spends Cats');
  assert.ok(afterBuy['物品栏'].length > 0, 'purchased item enters the player inventory');
  w.ST.ui.closeTrade();
  w.ST.ui.hubService('leave');
  await sleep(30);
  assert.ok(panelText().includes('当前城市建筑'), 'leaving the shop returns to the town building list');

  // ---- 2. Heng: numbered bars, bar shopkeeper and per-building trade buttons -----------------------
  s = clone(w.ST.varMgr.getState());
  s['角色信息']['位置'] = '大沙漠 - 恒城';
  s['角色信息']['时间'] = '4676年07月12日 16:00';
  s['场景状态'] = {};
  s['生命状态']['开币'] = 50000;
  s['物品栏'] = [];
  s['人际关系'] = [];
  setState(s);
  await sleep(60);
  text = panelText();
  for (const b of ['酒吧1', '酒吧2', '服装商店', '农场商店', '综合商店', '机械商店', '机器人工作坊', '盗贼塔', '武器商店']) assert.ok(text.includes('进入' + b), 'Heng has an enter button for ' + b);
  const hengButtons = [...d.querySelectorAll('#locationContent button')].map(b => b.textContent.trim());
  assert.ok(hengButtons.includes('进入酒吧1') && hengButtons.includes('进入酒吧2') && !hengButtons.includes('进入酒吧'), 'Heng bars are numbered 酒吧1/酒吧2 only, no unnumbered 酒吧 button');

  // Enter 酒吧2: the single bartender is bound to 酒吧1 and announced in the second bar too.
  w.ST.ui.hubService('enter', '酒吧2');
  await sleep(30);
  text = panelText();
  const hengBartender = w.ST.varMgr.getState()['人际关系'].find(r => r['本地生成'] && r['本地生成']['角色'] === 'bartender');
  assert.ok(hengBartender && hengBartender['本地生成']['绑定对象名称'] === '酒吧1', 'Heng bartender is bound to 酒吧1');
  assert.ok(text.includes('酒吧店主：' + hengBartender['姓名'] + '（酒保；本地原型每城 1 名酒保；绑定在「酒吧1」，进入同类酒吧都可找这位店主交易）'), 'second bar announces the shared bartender and binding');
  assert.ok(text.includes('租露营床 25/天×4') && text.includes('租床 50/天×8'), 'numbered bar keeps bed services');
  assert.ok(text.includes('与酒吧店主交易（' + hengBartender['姓名'] + '）'), 'bar panel offers the shopkeeper trade button');

  // Enter 武器商店: weapons merchant bound to this shop.
  w.ST.ui.hubService('leave');
  await sleep(20);
  w.ST.ui.hubService('enter', '武器商店');
  await sleep(30);
  text = panelText();
  const hengWeapons = w.ST.varMgr.getState()['人际关系'].find(r => r['本地生成'] && r['本地生成']['角色'] === 'weapons_merchant');
  assert.ok(text.includes('店主：' + hengWeapons['姓名'] + '（武器商人）'), 'weapons shop shows its merchant without a binding note when bound to itself');
  assert.ok(text.includes('与' + hengWeapons['姓名'] + '交易'), 'weapons shop offers the trade button');

  // Location panel shows the wiki-derived shopkeeper squads and the v0.118 footer note.
  const townText = locationText();
  assert.ok(townText.includes('恒城酒保小队 → 酒吧1') && townText.includes('恒城武器店小队 → 武器商店') && townText.includes('恒城杂货店小队 → 综合商店') && townText.includes('恒城服装店小队 → 服装商店') && townText.includes('恒城食品店小队 → 农场商店') && townText.includes('恒城科技商店小队 → 机械商店'), 'town dynamics panel shows the wiki-derived merchant squads and bindings');
  assert.ok(townText.includes('v0.118 起 27 座主要城镇的店主按 Kenshi Wiki 建筑清单生成'), 'town dynamics footer describes the v0.118 shopkeeper source');

  // ---- 3. v0.124: data-only POIs (侦查岗) expose no generic buildings; 叛军基地 has only one bar ----
  s = clone(w.ST.varMgr.getState());
  s['角色信息']['位置'] = '隐匿森林 - 侦查岗';
  s['角色信息']['时间'] = '4676年07月12日 16:00';
  s['场景状态'] = {};
  s['人际关系'] = [];
  setState(s);
  await sleep(60);
  text = panelText();
  assert.ok(text.includes('侦查岗 · 浪忍团'), 'Scout Post panel still labels the place and faction');
  assert.ok(text.includes('该地点没有开放的本地建筑'), 'Scout Post shows the empty building state');
  assert.ok(text.includes('该地点暂无本地建筑资料，不开放通用酒吧/商店/小型住宅（仅资料记录）'), 'Scout Post explains why there are no generic buildings');
  assert.ok(!text.includes('进入酒吧') && !text.includes('进入小型住宅'), 'Scout Post has no enter buttons for generic bar/residence');
  const scoutButtons = [...d.querySelectorAll('#locationContent button')].map(b => b.textContent.trim());
  assert.ok(!scoutButtons.includes('进入酒吧') && !scoutButtons.includes('进入小型住宅'), 'no enter buttons are rendered for the Scout Post');
  w.ST.ui.hubService('enter', '酒吧');
  await sleep(30);
  assert.strictEqual(w.ST.varMgr.getState()['场景状态'] && w.ST.varMgr.getState()['场景状态']['当前建筑'], undefined, 'Scout Post rejects entering the generic bar');
  assert.ok(panelText().includes('该地点没有开放的本地建筑'), 'panel stays on the empty building state after the rejected enter');

  s = clone(w.ST.varMgr.getState());
  s['角色信息']['位置'] = '边境之地 - 叛军基地';
  s['场景状态'] = {};
  setState(s);
  await sleep(60);
  text = panelText();
  assert.ok(text.includes('进入酒吧'), '叛军基地 keeps one enterable bar');
  assert.ok(!text.includes('进入小型住宅') && !text.includes('进入小棚屋'), '叛军基地 has no small residence or shack button');
  const rebelButtons = [...d.querySelectorAll('#locationContent button')].map(b => b.textContent.trim());
  assert.ok(rebelButtons.includes('进入酒吧') && !rebelButtons.includes('进入小型住宅'), '叛军基地 renders exactly the bar entry button');

  assert.deepStrictEqual(errs, [], 'no uncaught UI errors');
  dom.window.close();
  console.log('TOWN SERVICES UI TESTS PASSED! - wiki-derived service buildings are enterable, building panels show the generated shopkeeper and trade button, shopkeeper trade modal opens and trades, numbered bars share one bartender, the town panel lists wiki-derived merchant squads, and v0.124 data-only POIs hide generic buildings while 叛军基地 keeps a single bar');
})().catch(err => { console.error(err); process.exit(1); });
