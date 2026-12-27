const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
const P = require(path.join(root, 'js/kenshi-presets.js'));
const dataCtx = { window: {}, globalThis: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'js/kenshi-data.js'), 'utf8'), dataCtx);
const meta = dataCtx.window.KENSHI_CARD_META;
const rules = dataCtx.window.KENSHI_MVU_RULES;

// 1. Default preset is modular, ordered and covers the full request contract.
const def = P.createDefaultPreset(meta, rules);
assert.strictEqual(def.builtin, true);
assert.deepStrictEqual(def.prompts.map(p => p.identifier), ['main', 'worldInfoAfter', 'state', 'mvuRules', 'custom', 'chatHistory']);
assert.ok(def.prompts[0].content.includes('文字 RPG 主持人'));
assert.ok(def.prompts.find(p => p.identifier === 'mvuRules').content.includes('<update>'));
assert.ok(rules.includes('<zhengwen>') && rules.includes('<sum>') && rules.includes('_.assign'));
assert.strictEqual(def.parameters.loreBudget, 12000);
assert.strictEqual(def.parameters.topP, 1);

// 2. Old flat preset records migrate into prompt-stack presets without losing the custom prompt/params.
const legacy = P.normalizePreset({
  id: 'preset_old', name: '旧版覆盖存档', temperature: 0.6, maxTokens: 2200, loreBudget: 1500, historyTurns: 6,
  customSystemPrompt: '避免现代网络烂梗，多写废土环境给人的压迫感。'
}, meta, rules);
assert.strictEqual(legacy.id, 'preset_old');
assert.strictEqual(legacy.builtin, false);
assert.strictEqual(legacy.parameters.temperature, 0.6);
assert.strictEqual(legacy.parameters.maxTokens, 2200);
assert.strictEqual(legacy.parameters.loreBudget, 1500);
assert.strictEqual(legacy.parameters.historyTurns, 6);
const migratedCustom = legacy.prompts.find(p => p.id === 'prompt_custom');
assert.strictEqual(migratedCustom.enabled, true);
assert.ok(migratedCustom.content.includes('现代网络烂梗'));

// 3. Ordering is numeric and stable; enable flags survive normalize.
const edit = P.clone(def);
edit.prompts.find(p => p.identifier === 'state').order = 5;
edit.prompts.find(p => p.identifier === 'chatHistory').enabled = false;
edit.prompts.push({ id: 'custom_x', identifier: 'custom_x', name: '额外导演指令', role: 'user', order: 35, enabled: true, content: '先列出环境细节。' });
const norm = P.normalizePreset(edit, meta, rules);
const ordered = P.sortedPrompts(norm);
assert.strictEqual(ordered[0].identifier, 'state');
assert.strictEqual(ordered.find(p => p.identifier === 'chatHistory').enabled, false);
assert.strictEqual(ordered.find(p => p.identifier === 'custom_x').role, 'user');
norm.prompts.find(p => p.identifier === 'state').enabled = false; // prove roundtrip preserves a disabled dynamic block

// 4. ST-shaped export -> import roundtrip preserves prompts, order, roles, enable flags and sampling fields.
const exp = P.toSTPreset(norm);
assert.strictEqual(exp.top_p, 1);
assert.strictEqual(exp.max_tokens, 4000);
assert.ok(Array.isArray(exp.prompts) && Array.isArray(exp.prompt_order));
assert.strictEqual(exp.prompt_order[0].order[0].identifier, 'state');
const round = P.fromSTPreset(JSON.parse(JSON.stringify(exp)), meta, rules);
assert.strictEqual(round.preset.name, norm.name);
assert.strictEqual(round.preset.parameters.loreBudget, norm.parameters.loreBudget);
assert.strictEqual(round.preset.parameters.historyTurns, norm.parameters.historyTurns);
assert.strictEqual(round.preset.prompts.find(p => p.identifier === 'chatHistory').enabled, false);
assert.strictEqual(round.preset.prompts.find(p => p.identifier === 'state').enabled, false);
assert.strictEqual(round.preset.prompts.find(p => p.identifier === 'state').order <= round.preset.prompts.find(p => p.identifier === 'main').order, true);
assert.ok(round.preset.prompts.find(p => p.identifier === 'custom_x').content.includes('先列出环境细节'));
assert.ok(round.preset.prompts.find(p => p.identifier === 'mvuRules').content.includes('<update>'));
assert.strictEqual(round.preset.prompts.filter(p => p.identifier === 'state').length, 1);
assert.ok(!round.warnings.some(w => w.includes('自动附加 MVU')));

// 5. A generic SillyTavern preset receives game-critical dynamic blocks + Kenshi MVU output protocol.
const stLike = {
  name: '通用小说 ST 预设', temperature: 0.9, top_p: 0.92, frequency_penalty: 0.1, presence_penalty: 0.05, max_tokens: 2500,
  prompts: [
    { identifier: 'main', name: 'Main Prompt', role: 'system', content: '你是一个小说作者。' },
    { identifier: 'worldInfoBefore', name: 'World Info (before)', marker: true, content: '' },
    { identifier: 'charDescription', name: 'Char Description', marker: true, content: '' },
    { identifier: 'jailbreak', name: 'Jailbreak', role: 'system', content: '保持角色一致性。' },
    { identifier: 'chatHistory', name: 'Chat History', marker: true, content: '' }
  ],
  prompt_order: [{ character_id: 100001, order: [
    { identifier: 'main', enabled: true }, { identifier: 'worldInfoBefore', enabled: true },
    { identifier: 'charDescription', enabled: true }, { identifier: 'jailbreak', enabled: false }, { identifier: 'chatHistory', enabled: true }
  ] }]
};
const imp = P.fromSTPreset(stLike, meta, rules);
assert.ok(imp.preset.prompts.find(p => p.identifier === 'main').content === '你是一个小说作者。');
assert.ok(imp.preset.prompts.find(p => p.identifier === 'worldInfoBefore').marker === 'worldInfoBefore');
assert.ok(imp.preset.prompts.find(p => p.identifier === 'jailbreak').enabled === false);
assert.ok(imp.preset.prompts.some(p => p.identifier === 'state' && p.marker === 'state'));
assert.ok(imp.preset.prompts.some(p => p.identifier === 'worldInfoAfter'));
assert.ok(imp.preset.prompts.find(p => p.identifier === 'mvuRules').content.includes('Kenshi 废土终端'));
assert.strictEqual(imp.preset.parameters.temperature, 0.9);
assert.strictEqual(imp.preset.parameters.topP, 0.92);
assert.strictEqual(imp.preset.parameters.frequencyPenalty, 0.1);
assert.strictEqual(imp.preset.parameters.presencePenalty, 0.05);
assert.strictEqual(imp.preset.parameters.maxTokens, 2500);
assert.ok(imp.warnings.length >= 2);
assert.throws(() => P.fromSTPreset({ foo: 1 }, meta, rules));
console.log('PRESET TESTS PASSED!');
console.log(' - default SillyTavern-style prompt stack: OK');
console.log(' - legacy flat preset migration: OK');
console.log(' - ordering / enabled / roles normalization: OK');
console.log(' - ST-shaped export/import roundtrip: OK');
console.log(' - generic ST preset auto-adaptation + warnings: OK');
