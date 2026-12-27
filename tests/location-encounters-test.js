const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const N = require(path.join(root, 'js', 'kenshi-combat-npc.js'));
const MVU = require(path.join(root, 'js', 'kenshi-mvu.js'));
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');
const css = fs.readFileSync(path.join(root, 'css', 'style.css'), 'utf8');
const W = { window: {}, globalThis: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'js', 'kenshi-data.js'), 'utf8'), W);
const rules = W.window.KENSHI_MVU_RULES;

// The old section title is replaced by two real buttons inside #view-location.
assert.ok(!html.includes('[ 当前所在地 · 人物互动 ]'));
const viewLoc = html.slice(html.indexOf('id="view-location"'), html.indexOf('id="view-map"'));
assert.ok(viewLoc.includes('id="locationTabPeople"') && viewLoc.includes('>人物互动</button>'));
assert.ok(viewLoc.includes('id="locationTabEnvironment"') && viewLoc.includes('>环境互动</button>'));
assert.ok(viewLoc.indexOf('locationTabPeople') < viewLoc.indexOf('locationContent') && viewLoc.indexOf('locationTabEnvironment') < viewLoc.indexOf('locationContent'));
assert.ok(app.includes("var locationSubView = 'people'") && app.includes("switchLocationTab: function(tab)") && app.includes("locationSubView = tab;") && app.includes('showingEnvironment ? environmentModeHtml : peopleModeHtml'));
assert.ok(app.includes('locationEnvironmentAction') && app.includes('环境互动 · 观察与探索') && app.includes('环境、追踪、搜索和休整'));
assert.ok(css.includes('.location-mode-btn.active') && css.includes('.encounter-badge'));
assert.ok(app.includes('locationModeMeta') && app.includes("locationTabPeople") && app.includes("locationTabEnvironment"));
// NPC profile details start collapsed and their open/closed state is remembered per NPC across rerenders/page switches.
assert.ok(app.includes("var NPC_DETAIL_OPEN_STORAGE_KEY = STORAGE_PREFIX + 'npc_detail_open_v1'") && app.includes('npcDetailOpenMemory') && app.includes('npcDetailsShouldOpen'));
assert.ok(app.includes('data-npc-detail-key') && app.includes('ontoggle="ST.ui.rememberNpcDetailState(this)"') && app.includes('localStorage.setItem(NPC_DETAIL_OPEN_STORAGE_KEY'));
assert.ok(app.includes('renderNpcBattleProfile(profile, false, r)') && !app.includes('renderNpcBattleProfile(profile, true, r)'), 'location NPC details no longer force-open on every rerender');
assert.ok(app.includes('rememberNpcDetailState: function(detailsEl)') && app.includes("map-npc-detail\"><span>性别"));

// Encounter channels: temporary located enemy/animal records in the same MVU relationships list.
assert.ok(app.includes('isTempEncounter') && app.includes('临时遭遇') && app.includes("animalVitalsHtml"));
assert.ok(rules.includes('【当前遭遇必须进入本轮 stat_data】') && rules.includes('临时遭遇') && rules.includes('动物姓名写具体物种'));
assert.ok(rules.includes('每个可见或已交战的敌人/动物都要出现在所在地 NPC 列表'));
assert.ok(rules.includes('只清理 "临时遭遇":true 的条目'));
assert.ok(!N.isAnimalRelation({ '姓名': '断牙', '关系类型': '敌对', '描述': '手持铁棒的饥饿土匪头目' }), 'human enemy is not misclassified as an animal');
for (const animal of [
  { '姓名': '喙嘴兽', '关系类型': '敌对野兽', '描述': '在残骸旁徘徊' }, { '姓名': '大蜘蛛', '关系类型': '野兽', '描述': '' },
  { '姓名': '沼泽乌龟', '关系类型': '野生', '描述': '' }, { '姓名': '骨犬', '关系类型': '敌对', '描述': '' },
  { '姓名': '红甲', '关系类型': '宠物', '描述': '一只战犬' }
  , { '姓名': '沼泽龟', '关系类型': '敌对', '描述': '' }, { '姓名': '飞掠虫', '关系类型': '野兽', '描述': '' },
  { '姓名': '骸骨荒原狼', '关系类型': '敌对野兽', '描述': '' }, { '姓名': '陆地蝙蝠', '关系类型': '野生', '描述': '' }
]) assert.strictEqual(N.isAnimalRelation(animal), true, JSON.stringify(animal) + ' is an animal encounter');

let st = { '角色信息': { '种族': '绿原之子', '位置': '边境之地 - 枢纽城' }, '人际关系': [{ '姓名': '沙眼', '关系类型': '陌生人', '好感度': 0, '描述': '旧识', '位置': '边境之地 - 枢纽城' }] };
const update = [
  `_.assign('人际关系', {"姓名":"断牙","关系类型":"敌对","好感度":-60,"描述":"手持铁棒的饥饿土匪头目","位置":"边境之地 - 枢纽城","临时遭遇":true,"健康":80,"饱食":120});`,
  `_.assign('人际关系', {"姓名":"喙嘴兽","关系类型":"敌对野兽","好感度":-100,"描述":"两只在残骸旁徘徊的喙嘴兽","位置":"边境之地 - 枢纽城","临时遭遇":true,"健康":90,"饱食":160});`
].join('\n');
let rep = MVU.applyUpdate(st, update, { mutate: false });
assert.strictEqual(rep.errors.length, 0); assert.strictEqual(rep.applied.length, 2);
let full = N.ensureRelationProfiles(rep.data);
let rels = full['人际关系'];
assert.strictEqual(rels.length, 3);
const robber = rels.find(r => r['姓名'] === '断牙'), beast = rels.find(r => r['姓名'] === '喙嘴兽'), friend = rels.find(r => r['姓名'] === '沙眼');
assert.strictEqual(robber['临时遭遇'], true); assert.strictEqual(beast['临时遭遇'], true);
assert.ok(robber['战斗档案'] && N.validate(robber['战斗档案']).ok && robber['战斗档案'].hunger === 120 && robber['战斗档案'].health === 80, 'human enemy encounter gets a deterministic combat profile and carries health/hunger');
assert.ok(!beast['战斗档案'], 'animal encounter stays a visible animal record rather than a humanoid profile');
assert.ok(robber['临时遭遇'] === true && beast['临时遭遇'] === true && !friend['临时遭遇']);
assert.ok(['男', '女'].includes(friend['性别']) && ['男', '女'].includes(robber['性别']), 'humanoid relations get a stable binary display gender');
assert.ok(['雄性', '雌性'].includes(beast['性别']), 'animal encounters get 雄性/雌性');
assert.strictEqual(robber['战斗档案'].gender, robber['性别']);
assert.ok(rules.includes('另须维护字段 性别') && rules.includes('骨人等机械族写“机械族”') && rules.includes('"性别":"男"'), 'prompt tells the model to populate gender for new encounters');
const machineState = N.ensureRelationProfiles({ '角色信息': { '种族': '绿原之子' }, '人际关系': [{ '姓名': '旧哨卫 MK-7', '关系类型': '陌生人', '好感度': -20, '描述': '一具锈蚀的骨人守卫', '性别': '女' }] });
assert.strictEqual(machineState['人际关系'][0]['性别'], '机械族', 'machine race sex is always displayed 机械族 even if a stale human sex was supplied');
assert.strictEqual(machineState['人际关系'][0]['战斗档案'].gender, '机械族');
const womanState = N.ensureRelationProfiles({ '角色信息': { '种族': '绿原之子' }, '人际关系': [{ '姓名': '阿雅', '关系类型': '同伴', '好感度': 30, '描述': '她是一名拾荒者', '性别': '女' }] });
assert.strictEqual(womanState['人际关系'][0]['性别'], '女');
assert.strictEqual(robber['健康'], 80); assert.strictEqual(robber['饱食'], 120); assert.strictEqual(beast['健康'], 90); assert.strictEqual(beast['饱食'], 160);
assert.strictEqual(friend['健康'], 100); assert.strictEqual(friend['饱食'], 250, 'existing normal relationships also get NPC vitals defaults');
const removal = MVU.applyUpdate(full, "_.remove('人际关系', 2);", { mutate: false });
assert.strictEqual(removal.errors.length, 0); assert.deepStrictEqual(removal.data['人际关系'].map(r => r['姓名']), ['沙眼', '断牙'], 'only the ended temporary animal encounter is removed');
console.log('LOCATION MODE BUTTONS + TEMPORARY ENCOUNTERS TESTS PASSED!');
console.log(' - old title removed; 人物互动 and 环境互动 buttons live inside #view-location with mode-specific rendering: OK');
console.log(' - prompt/MVU contract adds visible enemies and species-named animals as located 临时遭遇 relations with health/hunger; humanoid gets profile, animal stays animal: OK');
