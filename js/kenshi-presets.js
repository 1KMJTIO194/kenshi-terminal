/* =================================================================================
   KenshiPresets — SillyTavern 风格预设模型
   - 一个预设 = 可启停/排序/编辑的提示词块 + 采样参数
   - 动态块：worldInfoBefore / worldInfoAfter / state / chatHistory
   - 支持保存副本、旧版预设迁移、ST Chat Completion 预设 JSON 导入导出
   ================================================================================= */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KenshiPresets = factory();
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';

  var VERSION = 1;
  var MARKERS = ['worldInfoBefore', 'worldInfoAfter', 'state', 'chatHistory'];
  var ROLES = ['system', 'user', 'assistant'];

  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function newId(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }
  function finite(v, fallback) {
    if (v === '' || v === null || v === undefined) return fallback;
    var n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  }
  function text(v) { return typeof v === 'string' ? v : (v === undefined || v === null ? '' : String(v)); }

  function defaultParameters(overrides) {
    return Object.assign({
      temperature: 0.85,
      topP: 1,
      frequencyPenalty: 0,
      presencePenalty: 0,
      maxTokens: 4000,
      loreBudget: 12000,
      historyTurns: 12
    }, overrides || {});
  }

  function makePrompt(id, identifier, name, order, opts) {
    opts = opts || {};
    return {
      id: id,
      identifier: identifier,
      name: name,
      role: opts.role || 'system',
      order: order,
      enabled: opts.enabled !== false,
      builtin: !!opts.builtin,
      deletable: opts.deletable !== undefined ? !!opts.deletable : !opts.builtin,
      marker: opts.marker || '',
      content: text(opts.content)
    };
  }

  function defaultPrompts(cardMeta, rules) {
    return [
      makePrompt('prompt_main', 'main', '主提示词（Main Prompt）', 10, {
        content: text(cardMeta && cardMeta.description), builtin: true, deletable: false
      }),
      makePrompt('prompt_world_after', 'worldInfoAfter', '世界书（World Info · after）', 20, {
        builtin: true, deletable: false, marker: 'worldInfoAfter'
      }),
      makePrompt('prompt_state', 'state', '当前状态 stat_data（实时注入）', 30, {
        builtin: true, deletable: false, marker: 'state'
      }),
      makePrompt('prompt_rules', 'mvuRules', 'MVU 变量与输出协议', 40, {
        content: text(rules), builtin: true, deletable: false
      }),
      makePrompt('prompt_custom', 'custom', '导演追加指令（Custom）', 50, {
        builtin: false, deletable: true, content: ''
      }),
      makePrompt('prompt_history', 'chatHistory', '对话历史（Chat History）', 60, {
        builtin: true, deletable: false, marker: 'chatHistory'
      })
    ];
  }

  function createDefaultPreset(cardMeta, rules) {
    return {
      id: 'builtin_wasteland',
      name: '废土主持 · 标准',
      description: '参考 SillyTavern 提示词管理：主提示词、世界书、实时状态、MVU规则、自定义指令、对话历史分块管理。',
      builtin: true,
      version: VERSION,
      prompts: defaultPrompts(cardMeta, rules),
      parameters: defaultParameters()
    };
  }

  function normalizePrompt(raw, index) {
    raw = raw && typeof raw === 'object' ? raw : {};
    var marker = text(raw.marker);
    if (marker && MARKERS.indexOf(marker) === -1) marker = '';
    var role = ROLES.indexOf(raw.role) !== -1 ? raw.role : 'system';
    var order = finite(raw.order, (index + 1) * 10);
    var builtin = !!raw.builtin;
    return {
      id: text(raw.id) || newId('prompt'),
      identifier: text(raw.identifier || raw.id) || newId('identifier'),
      name: text(raw.name) || ('提示词 ' + (index + 1)),
      role: role,
      order: order,
      enabled: raw.enabled !== false,
      builtin: builtin,
      deletable: raw.deletable !== undefined ? !!raw.deletable : (!builtin && !marker),
      marker: marker,
      content: text(raw.content)
    };
  }

  function normalizeParameters(raw, fallback) {
    raw = raw && typeof raw === 'object' ? raw : {};
    var base = defaultParameters(fallback || {});
    var nested = raw.kenshi_preset && typeof raw.kenshi_preset === 'object' ? raw.kenshi_preset : {};
    return {
      temperature: finite(raw.temperature, base.temperature),
      topP: finite(raw.topP !== undefined ? raw.topP : raw.top_p, base.topP),
      frequencyPenalty: finite(raw.frequencyPenalty !== undefined ? raw.frequencyPenalty : raw.frequency_penalty, base.frequencyPenalty),
      presencePenalty: finite(raw.presencePenalty !== undefined ? raw.presencePenalty : raw.presence_penalty, base.presencePenalty),
      maxTokens: finite(raw.maxTokens !== undefined ? raw.maxTokens : raw.max_tokens, base.maxTokens),
      loreBudget: finite(raw.loreBudget !== undefined ? raw.loreBudget : nested.loreBudget, base.loreBudget),
      historyTurns: finite(raw.historyTurns !== undefined ? raw.historyTurns : nested.historyTurns, base.historyTurns)
    };
  }

  /** Normalize current records and migrate the v0 flat records from the first prototype. */
  function normalizePreset(raw, cardMeta, rules) {
    if (!raw || typeof raw !== 'object') return createDefaultPreset(cardMeta, rules);
    var defaults = createDefaultPreset(cardMeta, rules);
    if (!Array.isArray(raw.prompts)) {
      // Legacy prototype record: flat sampling fields + one customSystemPrompt.
      var legacy = defaults;
      legacy.id = text(raw.id) || newId('preset');
      legacy.name = text(raw.name) || '自定义预设';
      legacy.description = text(raw.description) || '由旧版预设迁移。';
      legacy.builtin = false;
      legacy.parameters = normalizeParameters(raw, defaults.parameters);
      var custom = legacy.prompts.find(function(p) { return p.id === 'prompt_custom'; });
      if (custom) {
        custom.content = text(raw.customSystemPrompt);
        custom.enabled = raw.customSystemPrompt ? true : custom.enabled;
      }
      return legacy;
    }
    var out = normalizeParameters(raw.parameters || raw, defaults.parameters);
    var prompts = raw.prompts.map(normalizePrompt).filter(function(p) { return p && p.identifier; });
    var ids = {};
    prompts.forEach(function(p) { while (ids[p.id]) p.id = newId('prompt'); ids[p.id] = true; });
    return {
      id: text(raw.id) || newId('preset'),
      name: text(raw.name) || '未命名预设',
      description: text(raw.description),
      builtin: !!raw.builtin,
      version: VERSION,
      prompts: prompts,
      parameters: out
    };
  }

  function sortedPrompts(preset) {
    return (preset.prompts || []).map(function(p, i) { return { p: p, i: i }; })
      .sort(function(a, b) { return (Number(a.p.order) || 0) - (Number(b.p.order) || 0) || a.i - b.i; })
      .map(function(x) { return x.p; });
  }

  /** Export in a SillyTavern Chat Completion–shaped structure. */
  function toSTPreset(preset) {
    var p = preset.parameters || {};
    var ordered = sortedPrompts(preset);
    return {
      name: preset.name || '未命名预设',
      description: preset.description || '',
      temperature: p.temperature,
      top_p: p.topP,
      frequency_penalty: p.frequencyPenalty,
      presence_penalty: p.presencePenalty,
      max_tokens: p.maxTokens,
      prompts: ordered.map(function(x) {
        return {
          identifier: x.identifier,
          name: x.name,
          role: x.role || 'system',
          content: x.marker ? '' : (x.content || ''),
          marker: x.marker ? true : undefined,
          enabled: x.enabled !== false
        };
      }),
      prompt_order: [{
        character_id: 100001,
        order: ordered.map(function(x) { return { identifier: x.identifier, enabled: x.enabled !== false }; })
      }],
      kenshi_preset: {
        version: VERSION,
        loreBudget: p.loreBudget,
        historyTurns: p.historyTurns
      }
    };
  }

  /**
   * Import a SillyTavern Chat Completion preset (or our ST-shaped export).
   * Existing prompts are preserved; game-critical dynamic blocks are added if absent.
   */
  function fromSTPreset(raw, cardMeta, rules) {
    var src = raw;
    if (raw && raw.data) {
      if (raw.data.settings && Array.isArray(raw.data.settings.prompts)) src = raw.data.settings;
      else if (Array.isArray(raw.data.prompts)) src = raw.data;
    }
    if (!src || !Array.isArray(src.prompts)) throw new Error('不是有效的 ST 预设：找不到 prompts 数组');
    var base = createDefaultPreset(cardMeta, rules);
    var warnings = [];
    var orderList = [];
    if (Array.isArray(src.prompt_order)) {
      if (src.prompt_order.length && src.prompt_order[0] && Array.isArray(src.prompt_order[0].order)) orderList = src.prompt_order[0].order;
      else if (src.prompt_order.length && typeof src.prompt_order[0] === 'string') orderList = src.prompt_order.map(function(id) { return { identifier: id, enabled: true }; });
    }
    var orderIndex = {}; var enabledById = {};
    orderList.forEach(function(o, i) {
      if (!o || !o.identifier) return;
      orderIndex[o.identifier] = i;
      enabledById[o.identifier] = o.enabled !== false;
    });
    var list = src.prompts.filter(function(x) { return x && typeof x === 'object'; }).slice();
    list.sort(function(a, b) {
      var ai = orderIndex[a.identifier]; var bi = orderIndex[b.identifier];
      if (ai === undefined && bi === undefined) return 0;
      if (ai === undefined) return 1;
      if (bi === undefined) return -1;
      return ai - bi;
    });
    var prompts = [];
    var existingMarkers = {};
    var skippedUnknownMarkers = 0;
    for (var i = 0; i < list.length; i++) {
      var sp = list[i];
      var ident = text(sp.identifier || sp.id) || ('imported_' + i);
      var marker = MARKERS.indexOf(ident) !== -1 ? ident : '';
      if (!marker && sp.marker === true) {
        // ST built-in markers not used by this standalone terminal (charDescription etc.).
        if (typeof sp.content === 'string' && sp.content.trim() !== '') {
          prompts.push(makePrompt(newId('stprompt'), ident, text(sp.name) || ident, (prompts.length + 1) * 10, {
            role: 'system', enabled: enabledById[ident] !== undefined ? enabledById[ident] : sp.enabled !== false, content: sp.content
          }));
        } else {
          skippedUnknownMarkers++;
        }
        continue;
      }
      if (marker && existingMarkers[marker]) {
        warnings.push('忽略重复的 ' + marker + ' 条目');
        continue;
      }
      if (marker) existingMarkers[marker] = true;
      prompts.push(makePrompt(newId('stprompt'), ident, text(sp.name) || ident, (prompts.length + 1) * 10, {
        role: marker ? 'system' : (ROLES.indexOf(sp.role) !== -1 ? sp.role : 'system'),
        enabled: enabledById[ident] !== undefined ? enabledById[ident] : sp.enabled !== false,
        content: marker ? '' : text(sp.content),
        marker: marker
      }));
    }
    function hasIdentifier(id) { return prompts.some(function(x) { return x.identifier === id; }); }
    function ensureMarker(id, name, order) {
      if (hasIdentifier(id)) return;
      prompts.push(makePrompt(newId('stmarker'), id, name, order, { builtin: true, deletable: false, marker: id }));
      warnings.push('已自动补齐 ' + id + ' 动态块');
    }
    ensureMarker('worldInfoAfter', '世界书（World Info · after）', 20);
    ensureMarker('state', '当前状态 stat_data（实时注入）', 30);
    ensureMarker('chatHistory', '对话历史（Chat History）', 60);
    if (!hasIdentifier('mvuRules')) {
      prompts.push(makePrompt(newId('strules'), 'mvuRules', 'MVU 变量与输出协议', 40, {
        content: text(rules), builtin: true, deletable: false
      }));
      warnings.push('原 ST 预设没有 Kenshi 网页协议，已自动附加 MVU 变量与输出协议');
    }
    if (skippedUnknownMarkers) warnings.push('跳过 ' + skippedUnknownMarkers + ' 个未适配的 ST 内置 marker');
    var preset = normalizePreset({
      id: newId('st_preset'), name: text(src.name || raw.preset_name || raw.name) || '导入的 ST 预设',
      description: text(src.description || raw.description || '由 SillyTavern 预设导入（已适配 Kenshi 终端）'),
      builtin: false,
      prompts: prompts,
      parameters: normalizeParameters(src, defaultParameters())
    }, cardMeta, rules);
    return { preset: preset, warnings: warnings };
  }

  return {
    VERSION: VERSION,
    MARKERS: MARKERS.slice(),
    ROLES: ROLES.slice(),
    clone: clone,
    newId: newId,
    defaultParameters: defaultParameters,
    defaultPrompts: defaultPrompts,
    createDefaultPreset: createDefaultPreset,
    normalizePrompt: normalizePrompt,
    normalizeParameters: normalizeParameters,
    normalizePreset: normalizePreset,
    sortedPrompts: sortedPrompts,
    toSTPreset: toSTPreset,
    fromSTPreset: fromSTPreset
  };
});
