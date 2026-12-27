const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const S = require(path.join(root, 'js', 'kenshi-story-summary.js'));
const Y = require(path.join(root, 'js', 'kenshi-yaml.js'));
const app = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'css', 'style.css'), 'utf8');
const W = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'js', 'kenshi-data.js'), 'utf8'), W);
const clone = x => JSON.parse(JSON.stringify(x));
const init = Y.parse(W.window.KENSHI_INITVAR_YAML);
assert.ok(Array.isArray(init['剧情总结']) && init['剧情总结'].length === 0, 'new state has an empty persistent summary array');
assert.ok(W.window.KENSHI_MVU_RULES.includes('- 剧情总结：Array<string>') && W.window.KENSHI_MVU_RULES.includes('由本地程序在每次成功的主持人（assistant）回复后，根据本次 <sum> 自动追加一条'));
assert.ok(W.window.KENSHI_MVU_RULES.includes('禁止用 _.set / _.assign / _.remove 修改剧情总结') && W.window.KENSHI_MVU_RULES.includes('不要自行加编号'));
assert.ok(!W.window.KENSHI_MVU_RULES.includes("_.assign('剧情总结'"), 'rules give no AI-authored summary example');

// Formatting / pure append.
assert.strictEqual(S.normalizeEntry('  <sum> 1. 第一回合：\n抵达  枢纽城。 </sum> '), '第一回合： 抵达 枢纽城。');
let s = { '剧情总结': [], '角色信息': { '姓名': '测试者' } }; const original = clone(s);
let r = S.appendEntry(s, '第一回合：抵达枢纽城。'); assert.ok(r.ok && r.index === 1); assert.deepStrictEqual(s, original, 'appendEntry is pure');
s = r.state; s = S.appendEntry(s, '2. 第二回合：与酒保交谈。').state; s = S.appendEntry(s, '第三回合：买到干肉。').state;
assert.strictEqual(s['剧情总结'].length, 3); assert.strictEqual(S.numbered(s), '1. 第一回合：抵达枢纽城。\n2. 第二回合：与酒保交谈。\n3. 第三回合：买到干肉。');
assert.strictEqual(S.numbered([]), '');
assert.strictEqual(S.appendEntry(s, '   ').ok, false, 'empty summary is not appended');
assert.strictEqual(S.normalizeEntry('x'.repeat(900)).length, S.MAX_ENTRY_LENGTH, 'entry length bounded');
let broken = { '剧情总结': '旧字符串' }; S.ensureState(broken); assert.deepStrictEqual(broken['剧情总结'], [], 'invalid field type becomes array');
broken = { '剧情总结': ['  ', '有效条目'] }; S.ensureState(broken); assert.deepStrictEqual(broken['剧情总结'], ['有效条目']);
assert.strictEqual(S.entryTextForMessage({ role: 'assistant', sum: '正式摘要。', content: '正文' }), '正式摘要。');
assert.strictEqual(S.entryTextForMessage({ role: 'assistant', sum: '', content: '<zhengwen>AI没写摘要时的正文摘录，用作保底。</zhengwen>' }), 'AI没写摘要时的正文摘录，用作保底。');
assert.strictEqual(S.entryTextForMessage({ role: 'assistant', content: '……' }), '');
assert.strictEqual(S.entryTextForMessage({ role: 'assistant', content: '[请求失败] 网络错误', sum: '失败不该入列' }), '', 'failed reply not appended');
assert.strictEqual(S.entryTextForMessage({ role: 'assistant', content: '部分正文\n[已手动停止生成]', sum: '中断不该入列' }), '', 'aborted reply not appended');
assert.strictEqual(S.entryTextForMessage({ role: 'user', content: '玩家行动' }), '');

// Old-save migration replay in message order; snapshots get matching prefixes; idempotent.
const old = {
  stat_data: { '角色信息': { '姓名': '旧人' } },
  messages: [
    { role: 'assistant', content: '欢迎', sum: '开局：流浪者（枢纽城）', variablesAfter: { '角色信息': { '姓名': '旧人' } } },
    { role: 'user', content: '四处看看' },
    { role: 'assistant', content: '第一回正文。', sum: '第一回合摘要：抵达酒馆。', variablesAfter: { '角色信息': { '姓名': '旧人' } } },
    { role: 'user', content: '买肉' },
    { role: 'assistant', content: 'AI没写摘要的正文第二回，用于保底。', sum: '', variablesAfter: { '角色信息': { '姓名': '旧人' } } },
    { role: 'assistant', content: '[请求失败] timeout', variablesAfter: { '角色信息': { '姓名': '旧人' } } },
    { role: 'assistant', content: '第三回正文。', sum: '第三回合摘要：离开酒馆。', variablesAfter: { '角色信息': { '姓名': '旧人' } } }
  ]
};
assert.strictEqual(S.migrateSession(old), true);
assert.strictEqual(old.summaryVersion, S.VERSION);
assert.deepStrictEqual(old.stat_data['剧情总结'], ['开局：流浪者（枢纽城）', '第一回合摘要：抵达酒馆。', 'AI没写摘要的正文第二回，用于保底。', '第三回合摘要：离开酒馆。']);
assert.deepStrictEqual(old.messages[0].variablesAfter['剧情总结'], ['开局：流浪者（枢纽城）']);
assert.ok(old.messages[1].variablesAfter === undefined);
assert.deepStrictEqual(old.messages[2].variablesAfter['剧情总结'], ['开局：流浪者（枢纽城）', '第一回合摘要：抵达酒馆。']);
assert.deepStrictEqual(old.messages[4].variablesAfter['剧情总结'], ['开局：流浪者（枢纽城）', '第一回合摘要：抵达酒馆。', 'AI没写摘要的正文第二回，用于保底。']);
assert.strictEqual(old.messages[5].summaryRecorded, undefined, 'failed host message was not counted');
assert.deepStrictEqual(old.messages[6].variablesAfter['剧情总结'], old.stat_data['剧情总结']);
assert.strictEqual(old.messages[2].summaryRecorded, true); assert.strictEqual(old.messages[2].summaryIndex, 2); assert.strictEqual(old.messages[6].summaryIndex, 4);
const migratedSnapshot = clone(old); assert.strictEqual(S.migrateSession(old), false); assert.deepStrictEqual(old, migratedSnapshot, 'second migration does not add duplicates');

// Wiring: script registration, prompt numbering/removal from duplicate JSON, normal reply append + protection, local host messages, rollback, UI.
assert.ok(index.indexOf('js/kenshi-story-summary.js') > index.indexOf('js/kenshi-mvu.js') && index.indexOf('js/kenshi-story-summary.js') < index.indexOf('js/kenshi-data.js'));
assert.ok(index.includes('id="storySummaryLog"') && index.includes('id="storySummaryList"'));
assert.ok(css.includes('.story-summary-log') && css.includes('.story-summary-list'));
for (const token of [
  'if (window.KenshiStorySummary) base = window.KenshiStorySummary.ensureState(base);',
  'this.stat_data = window.KenshiStorySummary.ensureState(this.stat_data);',
  'window.KenshiStorySummary.entries(stat)',
  '# 剧情总结（本地维护的持久前情，按时间顺序编号）',
  'window.KenshiStorySummary.numbered(storySummaryEntries)',
  'delete promptStat[window.KenshiStorySummary.FIELD]',
  'window.KenshiStorySummary.migrateSession(session)',
  'var openingSummaryResult = window.KenshiStorySummary.appendEntry(initVars, openingSummary)',
  'summaryRecorded: true,',
  'summaryVersion: window.KenshiStorySummary ? window.KenshiStorySummary.VERSION : 0',
  'var summaryBeforeAi = window.KenshiStorySummary ? window.KenshiStorySummary.entries(varMgr.getState()) : null',
  'window.KenshiStorySummary.appendEntry(settledState, window.KenshiStorySummary.entryTextForMessage(aiMsg))',
  'aiMsg.summaryRecorded = true;',
  'report.blockedSummaryWrites = blockedSummaryWrites;',
  '剧情总结由本地程序维护；已忽略AI对该字段的 ',
  'var battleSummaryAppend = window.KenshiStorySummary ? window.KenshiStorySummary.appendEntry(newState, battleSummary)',
  'var recruitSummaryAppend = window.KenshiStorySummary ? window.KenshiStorySummary.appendEntry(newState, recruitSummary)',
  "summaryLogTitle.textContent = '剧情总结 · ' + summaryHistory.length + ' 条'",
  'summaryListEl.innerHTML = summaryHistory.map(function(entry) {',
  'await idb.put(\'chats\', summaryMigrated[smi]);'
]) assert.ok(app.includes(token), 'story-summary wiring missing: ' + token);
assert.ok(app.indexOf("var summaryBeforeAi =") < app.indexOf('var report = varMgr.applyMvuUpdate(updateText);', app.indexOf("var summaryBeforeAi =")), 'pre-update snapshot taken before AI MVU executes');
assert.ok(app.indexOf('if (summaryBeforeAi) settledState[window.KenshiStorySummary.FIELD] = summaryBeforeAi.slice();') > app.indexOf('if (updateText) {', app.indexOf("var summaryBeforeAi =")), 'local summary restored after AI MVU and before append');
console.log('STORY SUMMARY TESTS PASSED!');
console.log(' - state.剧情总结 = Array<string>; numbered output 1. 2. 3.; program appends one per successful host reply from <sum> with deterministic excerpt fallback');
console.log(' - opening/battle/recruit host messages count; failed/aborted do not; AI tampering discarded; rollback and old-save backfill use matching snapshot prefixes');
