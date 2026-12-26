const assert = require('assert');
const path = require('path');
const root = path.join(__dirname, '..');
const N = require(path.join(root, 'js', 'kenshi-combat-npc.js'));
const A = require(path.join(root, 'js', 'kenshi-combat-npc-ai.js'));
const D = require(path.join(root, 'js', 'kenshi-combat-data.js'));

const sampleState = {
  '角色信息': { '姓名': '林七', '种族': '绿原之子', '位置': '边境之地 - 枢纽城', '时间': '4676年07月12日 16:00', '天气': '晴朗' },
  '人际关系': [
    { '姓名': '酒保', '关系类型': '熟人', '描述': '枢纽城酒馆的老板，消息灵通。', '位置': '边境之地 - 枢纽城' },
    { '姓名': '某位旧识', '关系类型': '同伴', '描述': '一路同行的伙伴。', '位置': '边境之地 - 枢纽城' },
    { bad: true }
  ]
};
const messages = A.buildMessages(sampleState, '想要一个戴着旧铁面具的赏金猎人', 777);
assert.strictEqual(messages.length, 2);
assert.strictEqual(messages[0].role, 'system');
assert.strictEqual(messages[1].role, 'user');
assert.ok(messages[0].content.includes('只输出一个 JSON 对象') && messages[0].content.includes('availableArchetypes'));
const payload = JSON.parse(messages[1].content);
assert.strictEqual(payload.context.player.name, '林七');
assert.strictEqual(payload.context.location, '边境之地 - 枢纽城');
assert.strictEqual(payload.context.playerRequest, '想要一个戴着旧铁面具的赏金猎人');
assert.strictEqual(payload.context.relationships.length, 2);
assert.strictEqual(payload.context.relationships[0].name, '酒保');
assert.strictEqual(payload.availableArchetypes.length, 5);
assert.deepStrictEqual(payload.availableArchetypes.map(a => a.id).sort(), N.ARCHETYPES.map(a => a.id).sort());
assert.ok(messages[0].content.includes('不要写命中率') && messages[0].content.includes('不要改变当前存档'));

const raw = '这是模型的一些开场白：\n```json\n{"archetypeId":"shek_exile","name":"裂角·卡姆","title":"独眼流亡剑士","description":"他的一只眼藏在旧布条下，刀鞘磨得发亮。沙暴里走来的陌生人，正掂量你配不配做他的对手。"}\n```\n结束语';
const ok = A.parseResponse(raw, 777);
assert.strictEqual(ok.ok, true);
assert.strictEqual(ok.def.generatedBy, 'ai');
assert.strictEqual(ok.def.aiModel, undefined, 'model metadata is attached by the UI after parse');
assert.strictEqual(ok.def.name, '裂角·卡姆');
assert.strictEqual(ok.def.title, '独眼流亡剑士');
assert.ok(ok.def.description.includes('旧布条'));
assert.strictEqual(ok.def.archetypeId, 'shek_exile');
assert.strictEqual(ok.def.threat, 2);
assert.strictEqual(ok.def.grade, undefined);
assert.ok(ok.def.weapon.includes('·') && D.getWeapon(ok.def.weapon).missing === false);
assert.ok(ok.def.armors.every(a => D.hasArmor(a)));
assert.ok(N.validate(ok.def).ok);
assert.strictEqual(N.generate({ seed: 777, tier: 2, archetypeId: 'shek_exile' }).weapon, ok.def.weapon, 'gear is chosen by the same seeded local generator, not invented by the LLM');
assert.strictEqual(N.generate({ seed: 777, tier: 2, archetypeId: 'shek_exile' }).armors.join('|'), ok.def.armors.join('|'));
assert.strictEqual(A.parseResponse(JSON.stringify({ archetypeId: 'scrap_apprentice', name: '  阿砾  ', title: '', description: 'x'.repeat(300) }), 1).def.description.length, 240);

const badArchetype = A.parseResponse('{"archetypeId":"dragon_god","name":"神","title":"神","description":"随便写点足够长的描述随便写点足够长的描述。"}', 1);
assert.strictEqual(badArchetype.ok, false); assert.ok(/archetypeId/.test(badArchetype.error));
assert.strictEqual(A.parseResponse('not json', 1).ok, false);
assert.strictEqual(A.parseResponse('{"archetypeId":"shek_exile"}', 1).ok, false);
assert.strictEqual(A.parseResponse('{"archetypeId":"shek_exile","name":"","title":"x","description":"这是一段长度足够超过三十个字的中文氛围描述这是一段长度足够超过三十个字的中文氛围描述。"}', 1).ok, false);
assert.strictEqual(A.extractJson('{"a":1}').ok, true);
assert.strictEqual(A.extractJson('').ok, false);

console.log('COMBAT AI NPC ADAPTER TESTS PASSED!');
console.log(' - prompt includes current scene, existing relationships and allowed archetypes: OK');
console.log(' - fenced JSON parsing, text sanitization and invalid output rejection: OK');
console.log(' - LLM-written name/title/description + engine-chosen validated online gear: OK');
