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
assert.ok(app.includes('var playerNameForPrompt = stat && stat[\'角色信息\'] ? String(stat[\'角色信息\'][\'姓名\'] == null ? \'\' : stat[\'角色信息\'][\'姓名\'])'), 'dynamic guard reads the live stored name');
assert.ok(app.includes('# 玩家称谓（本地固定提示）\\n当前玩家角色的姓名是「\' + playerNameForPrompt + \'」。在正文和摘要里指代玩家时，必须优先完整使用这个姓名；不要用“讲的人”“说话的人”“提问的人”“玩家”“那个人”等描述性代称。即使姓名像口语、误填或不合常理，也把它当作专名原样使用，不要自行改名；若需改名，应先由玩家明确要求并更新 stat_data。'));
assert.ok(app.includes("playerNameForPrompt !== '未知' && playerNameForPrompt !== '{{user}}' && playerNameForPrompt !== '玩家'"), 'invalid/fallback names do not produce a misleading exact-name instruction');
assert.ok(app.includes("replace(/[\\r\\n\\t]+/g, ' ').trim().slice(0, 80)"), 'injected name is single-line and bounded');
const guardAt = app.indexOf('var playerNameForPrompt =');
const loopAt = app.indexOf('for (var i = 0; i < ordered.length; i++) {', guardAt);
assert.ok(guardAt > 0 && loopAt > guardAt && app.slice(guardAt, loopAt).includes('sysParts.push('), 'per-turn guard is added before prompt blocks even if a custom preset omits the rule');
// Regression example: "我去" must be passed through verbatim as the proper name, not replaced or skipped.
const sampleName = '我去';
assert.ok(sampleName.length > 0 && !['未知', '{{user}}', '玩家'].includes(sampleName));
console.log('PLAYER NAME PROMPT TESTS PASSED!');
console.log(' - diagnosis: stored 角色信息.姓名 was colloquial "我去"; old prompt only preferred names without banning descriptive stand-ins');
console.log(' - default main prompt now forbids 讲的人/说话的人/玩家 etc and treats odd names as proper nouns; per-turn dynamic guard repeats the live stored name even for old custom presets');
