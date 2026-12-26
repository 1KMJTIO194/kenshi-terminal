/* =================================================================================
   KenshiCombatNpcAi — prompt/parse layer for LLM-authored NPC challengers (stage 2B)
   The model may choose an archetype and write name/title/flavor. Numeric stats and
   equipment still come from the validated local generator + online wiki snapshot.
   That keeps AI narrative freedom from silently producing invalid/unbalanced gear.
   ================================================================================= */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./kenshi-combat-npc.js'));
  else root.KenshiCombatNpcAi = factory(root.KenshiCombatNpc);
})(typeof self !== 'undefined' ? self : this, function(Npc) {
  'use strict';
  if (!Npc) throw new Error('KenshiCombatNpcAi requires KenshiCombatNpc');
  var VERSION = 'npc-ai-adapter-0.1';

  var SYSTEM_PROMPT = [
    '你是《Kenshi（剑士）》废土文字 RPG 的挑战者设计器。你只负责给一名 1v1 试炼对手赋予姓名、称谓和贴合当前场景的氛围描述。',
    '只输出一个 JSON 对象，不要 Markdown 代码围栏，不要解释，不要提问。',
    '输出格式：{"archetypeId":"下面 availableArchetypes 中的一个 id","name":"姓名","title":"称谓","description":"30到110字的中文氛围描述"}。',
    '规则：',
    '1) archetypeId 必须从给定列表选择；数值、武器、护甲、技能由本地引擎按原型和种子生成，你不得输出或编造任何数值、装备名称或胜负。',
    '2) 结合 context.location、context.player 和 context.relationships 写出废土感；context.playerRequest 若有内容，应优先照它把握风格，但只能从可选原型里选最接近的。',
    '3) 不要改变当前存档、不要杜撰已经发生的剧情；这是战斗前的新挑战者。可以借鉴已记录人物的关系/气质，但除非玩家要求，不要把友好的现有同伴写成敌人。',
    '4) 姓名 1~14 个中文字符，称谓 1~16 字，描述 30~110 字。描述只写外貌、举止、动机和压迫感，不要写命中率、HP、伤害公式。',
    '5) 不要出现现代科技、网络梗或打破第四面墙的词语。'
  ].join('\n');

  function clip(s, max) { return String(s === undefined || s === null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max); }

  function buildMessages(state, playerRequest, seed) {
    var s = state && typeof state === 'object' ? state : {};
    var info = s['角色信息'] || {};
    var relationships = Array.isArray(s['人际关系']) ? s['人际关系'].filter(function(r) { return r && typeof r === 'object' && (r['姓名'] || r['关系类型'] || r['描述']); }).slice(0, 8).map(function(r) {
      return { name: clip(r['姓名'], 24), relation: clip(r['关系类型'], 16), description: clip(r['描述'], 100), location: clip(r['位置'], 60) };
    }) : [];
    var payload = {
      seed: Npc.normalizeSeed(seed),
      context: {
        game: 'Kenshi', location: clip(info['位置'], 80), time: clip(info['时间'], 40), weather: clip(info['天气'], 30),
        player: { name: clip(info['姓名'], 24), race: clip(info['种族'], 24) },
        relationships: relationships,
        playerRequest: clip(playerRequest, 320)
      },
      availableArchetypes: Npc.ARCHETYPES.map(function(a) { return { id: a.id, title: a.title, tier: a.tier, difficulty: Npc.TIER_LABEL[a.tier], race: a.race }; }),
      outputSchema: { archetypeId: 'string', name: 'string', title: 'string', description: 'string' }
    };
    return [{ role: 'system', content: SYSTEM_PROMPT }, { role: 'user', content: JSON.stringify(payload) }];
  }

  function extractJson(text) {
    var s = String(text === undefined || text === null ? '' : text).trim();
    if (!s) return { ok: false, error: '模型返回为空' };
    var fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fence) s = fence[1].trim();
    var start = s.indexOf('{'), end = s.lastIndexOf('}');
    if (start < 0 || end <= start) return { ok: false, error: '没有找到 JSON 对象' };
    try {
      var obj = JSON.parse(s.slice(start, end + 1));
      if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, error: '返回的 JSON 不是对象' };
      return { ok: true, obj: obj };
    } catch (e) { return { ok: false, error: 'JSON 解析失败：' + e.message }; }
  }

  function parseResponse(text, seed) {
    var ex = extractJson(text);
    if (!ex.ok) return ex;
    var obj = ex.obj;
    var archetypeId = clip(obj.archetypeId, 48);
    var archetype = Npc.ARCHETYPES.filter(function(a) { return a.id === archetypeId; })[0];
    if (!archetype) return { ok: false, error: 'archetypeId 不在可选列表中（收到：' + (archetypeId || '空') + '）' };
    var name = clip(obj.name, 24);
    if (!name) return { ok: false, error: '模型没有给出姓名 name' };
    var title = clip(obj.title, 30) || archetype.title;
    var description = clip(obj.description, 240) || archetype.flavor[0];
    var def;
    try { def = Npc.generate({ seed: seed, tier: archetype.tier, archetypeId: archetype.id }); }
    catch (e) { return { ok: false, error: e.message }; }
    def.name = name; def.title = title; def.description = description;
    def.generatedBy = 'ai';
    def.archetypeTitle = archetype.title;
    var valid = Npc.validate(def);
    if (!valid.ok) return { ok: false, error: '生成定义未通过本地校验：' + valid.errors.join('；') };
    return { ok: true, def: def, archetypeId: archetypeId };
  }

  return { VERSION: VERSION, SYSTEM_PROMPT: SYSTEM_PROMPT, buildMessages: buildMessages, extractJson: extractJson, parseResponse: parseResponse };
});
