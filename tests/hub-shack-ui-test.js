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
  await w.ST.chat.createFromOpening(w.KENSHI_OPENINGS.find(o => o.id === 'wanderer'), { name: '棚屋测试', gender: '男', race: '绿原之子', age: 24 });
  let s = clone(w.ST.varMgr.getState());
  s['角色信息']['位置'] = '枢纽城'; s['角色信息']['时间'] = '2026年12月28日 13:00';
  s['生命状态']['开币'] = 300;
  s['任务与声望'] = { '当前任务': '无进行中任务', '阵营声望': {} };
  s['场景状态'] = {};
  s['身体部位状态']['左臂'] = { value: 50, max: 100, status: '受伤', wounds: { cut: 50, blunt: 0, untyped: 0, treated: 25, stun: 0, splint: 0 } };
  w.ST.varMgr.setState(s, true);
  w.switchView('location');
  const buildingPanelText = () => {
    const panel = [...d.querySelectorAll('#locationContent .panel-card')].find(p => {
      const title = p.querySelector('.panel-title > span');
      return title && (/^当前城市建筑$/.test(title.textContent.trim()) || /^建筑 · /.test(title.textContent.trim()));
    });
    return panel ? panel.textContent.replace(/\s+/g, ' ') : '';
  };
  let text = d.getElementById('locationContent').textContent.replace(/\s+/g, ' ');
  assert.ok(text.includes('进入小棚屋') && text.includes('进入酒吧'), 'Hub building list includes the small shack: ' + text.slice(0, 500));
  assert.ok(buildingPanelText().includes('枢纽城 · 圣国逃犯'), 'Hub building panel shows its own town and controlling faction');
  assert.ok(buildingPanelText().includes('进入小棚屋') && !buildingPanelText().includes('进入小型住宅'), 'Hub panel keeps the small shack and removes the small residence');
  w.ST.ui.hubService('enter', '小棚屋');
  text = d.getElementById('locationContent').textContent.replace(/\s+/g, ' ');
  assert.ok(text.includes('小棚屋里的普通床可免费使用') && text.includes('睡棚屋床1小时（免费×8）'), 'shack panel offers the free x8 bed');
  w.ST.ui.hubService('shackSleep');
  let after = clone(w.ST.varMgr.getState());
  assert.strictEqual(after['角色信息']['时间'], '2026年12月28日 14:00');
  assert.strictEqual(after['生命状态']['开币'], 300, 'shack sleep spends no Cats');
  assert.ok(after['身体部位状态']['左臂'].value > 50, 'shack sleep restores treated cut');

  // Allied Ninja Trader reputation waives Hub bar rent through the actual UI handler.
  s = clone(after); s['角色信息']['位置'] = '枢纽城'; s['角色信息']['时间'] = '2026年12月28日 15:00';
  s['场景状态'] = {}; s['生命状态']['开币'] = 0; s['任务与声望']['阵营声望'] = { '忍者商人': { value: 75, desc: '结盟' } };
  w.ST.varMgr.setState(s, true); w.switchView('location');
  w.ST.ui.hubService('enter', '酒吧'); w.ST.ui.hubService('rent', '床');
  after = clone(w.ST.varMgr.getState());
  assert.ok(after['场景状态']['住宿'] && after['场景状态']['住宿']['免费'] === true && after['场景状态']['住宿']['已付'] === 0, 'allied bar bed is free');
  assert.strictEqual(after['生命状态']['开币'], 0);
  text = d.getElementById('locationContent').textContent.replace(/\s+/g, ' ');
  assert.ok(text.includes('床位免费') && text.includes('睡觉1小时') && text.includes('· 免费'), 'location panel shows the allied free lease');
  assert.ok(buildingPanelText().includes('与酒吧所属忍者商人结盟（声望≥75）时床位免费'), 'Hub bar alliance hint comes from the bar-owner faction profile');

  // Non-Hub, non-tower town: generic building list and generic bar services, no Hub shack or alliance hint.
  s = clone(w.ST.varMgr.getState());
  s['角色信息']['位置'] = '巴克镇';
  s['角色信息']['时间'] = '2026年12月28日 16:00';
  s['场景状态'] = {};
  s['生命状态']['开币'] = 300;
  s['任务与声望']['阵营声望'] = { '忍者商人': { value: 75, desc: '结盟' } };
  w.ST.varMgr.setState(s, true); w.switchView('location');
  let panelText = buildingPanelText();
  assert.ok(panelText.includes('巴克镇 · 联合城'), 'generic non-tower building panel shows its own town and controlling faction');
  assert.ok(panelText.includes('进入酒吧') && panelText.includes('进入小型住宅'), 'generic non-tower town keeps the shared building buttons');
  assert.ok(!panelText.includes('进入小棚屋') && !panelText.includes('进入盗贼塔') && panelText.includes('通用建筑与服务'), 'generic non-tower town has neither the Hub shack nor a thieves tower');
  w.ST.ui.hubService('enter', '酒吧');
  panelText = buildingPanelText();
  assert.ok(panelText.includes('租露营床 25/天×4') && panelText.includes('租床 50/天×8') && panelText.includes('租骨人修理床 200/天×8'), 'bar beds and prices come from the resolved profile');
  assert.ok(!panelText.includes('床位免费') && !panelText.includes('忍者商人'), 'non-Hub bar does not show the Hub-only free-bed alliance hint even with Ninja Trader reputation');
  assert.deepStrictEqual(errs, [], 'no uncaught UI errors');
  dom.window.close();
  console.log('HUB SHACK UI TESTS PASSED! - profile-driven building panel: Hub shack and Ninja Trader alliance data, generic non-Hub/non-tower fallback without the Hub shack, tower or alliance hint');
})().catch(err => { console.error(err); process.exit(1); });
