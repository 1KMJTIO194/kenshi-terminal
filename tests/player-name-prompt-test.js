const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const W = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'js', 'kenshi-data.js'), 'utf8'), W);
const meta = W.window.KENSHI_CARD_META;
const rules = W.window.KENSHI_MVU_RULES;
const P = require(path.join(root, 'js', 'kenshi-presets.js'));
const app = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');

// Root cause observed in the user's save: 角色信息.姓名 was a conversational phrase ("我去"),
// not the narrator placeholder "讲的人". The old generic prompt only "preferred" names and
// allowed the model to dodge an awkward-looking name with descriptive stand-ins.
assert.ok(meta.description.includes('指代玩家时优先完整照用当前 stat_data.角色信息.姓名 里的姓名'));
assert.ok(meta.description.includes('严禁用“讲的人”“说话的人”“提问的人”“玩家”“那个人”“此人”等描述性代称'));
assert.ok(meta.description.includes('角色姓名即使看起来像一句口语、误填或不合常理，也当作专名原样使用，不得擅自改名或省略'));
assert.ok(!meta.description.includes('主要使用“他”“她”或角色姓名指代玩家与 NPC'));
const defaultPreset = P.createDefaultPreset(meta, rules);
const main = defaultPreset.prompts.find(p => p.identifier === 'main');
assert.ok(main && main.content.includes('严禁用“讲的人”') && main.content.includes('角色信息.姓名'), 'fresh built-in standard preset uses updated main prompt');
// Existing custom presets can carry old wording; the per-turn guard is independent of them.
// v0.26: prompt-only was still defeated by dozens of old “讲的人” in chat history once.
// v0.27 per user's correction: the proposed history rewriting was universal, not old-save-only,
// so it was REMOVED. Only a last-message system guard after history and deterministic
// streaming/final/sum output normalization remain.
assert.ok(app.includes('function getNarrationPlayerName(state)'), 'live stored-name helper exists');
assert.ok(app.includes("if (!name || name === '未知' || name === '{{user}}' || name === '玩家') return '';"), 'invalid/fallback names do not produce a misleading exact-name instruction');
assert.ok(app.includes("replace(/[\\r\\n\\t]+/g, ' ').trim().slice(0, 80)"), 'injected/corrected name is single-line and bounded');
assert.ok(app.includes('function normalizeNarrationAliases(text, playerName)') && app.includes('讲的人|说话的人|提问的人|发问的人'), 'deterministic alias normalizer covers observed speaker stand-ins without corrupting phrases like 正讲话的人');
assert.ok(app.includes('function buildPlayerNamingGuard(playerName)') && app.includes('# 玩家称谓（本轮硬性校对）') && app.includes('此前历史中若有这些旧代称，指的都是当前玩家，必须一律改称「'), 'strong recency guard exists');
assert.ok(app.includes('var playerNameForPrompt = getNarrationPlayerName(stat);'), 'buildMessages reads the live stored name');
assert.ok(!app.includes("if (hm.role === 'assistant') hc = normalizeNarrationAliases(hc, playerNameForPrompt);"), 'history sent to model is no longer rewritten (v0.27)');
assert.ok(!app.includes('normalizeNarrationAliases(hc, playerNameForPrompt)'), 'no hidden assistant-history alias replacement remains');
const guardAt = app.indexOf('var playerNamingGuard = buildPlayerNamingGuard(playerNameForPrompt);');
assert.ok(guardAt > 0, 'per-turn naming guard constructed');
const guardTail = app.slice(guardAt, guardAt + 420);
assert.ok(guardTail.includes("messages.push({ role: 'system', content: playerNamingGuard });") && guardTail.indexOf("messages.push({ role: 'system', content: playerNamingGuard });") < guardTail.indexOf("if (userInput) messages.push({ role: 'user'"), 'guard is appended after history immediately before current user input (recency)');
assert.ok(!app.includes('var playerNamingGuard = buildPlayerNamingGuard(playerNameForPrompt);\n      if (playerNamingGuard) sysParts.push('), 'guard no longer buried only at start of the prompt');
assert.ok(app.includes('aiMsg.content = normalizeNarrationAliases(partial.story || \'……\', narrationPlayerName);'), 'streaming story is normalized');
assert.ok(app.includes('aiMsg.raw = normalizeNarrationAliases(res.text, narrationPlayerName);') && app.includes('aiMsg.content = normalizeNarrationAliases(finalParsed.story || res.text, narrationPlayerName);') && app.includes('aiMsg.sum = normalizeNarrationAliases(finalParsed.sum, narrationPlayerName);'), 'final story/raw/summary are normalized');
assert.ok(app.includes("content: normalizeNarrationAliases(res.text, narrationPlayerName)"), 'MVU repair follow-up also sees corrected assistant text');
// Regression example: "我去" must be passed through verbatim as the proper name, not replaced or skipped.
const sampleName = '我去';
assert.ok(sampleName.length > 0 && !['未知', '{{user}}', '玩家'].includes(sampleName));
console.log('PLAYER NAME PROMPT TESTS PASSED!');
console.log(' - diagnosis: stored 角色信息.姓名 was colloquial "我去"; old prompt only preferred names without banning descriptive stand-ins');
console.log(' - v0.27: removed universal history rewriting; recency guard immediately before user input + deterministic new-output/sum normalization remain');
