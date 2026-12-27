/* =================================================================================
   KenshiTradeCultures — read-only trade-culture resolver and price advisory.

   Primary rules/roster: E:\kenshi数据\贸易文化和物品价格.txt (249 lines, read 2026-12-27).
   Supplemental price/contraband overview (candidate data, not authoritative FCS):
   https://kenshi.zone/zh-CN/economy (game 1.0.68; page edited 2026-12-24; read 2026-12-27).

   This phase is advisory only: no transactions, no state writes, no base-value changes.
   Town culture supplies PRICE modifiers only. Faction culture supplies contraband.
   Unspawnable items / illegal buildings / shop stock / trader cash are NOT implemented.
   ================================================================================= */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./kenshi-world-data.js'), require('./kenshi-item-meta.js'));
  else root.KenshiTradeCultures = factory(root.KenshiWorldData, root.KenshiItemMeta);
})(typeof self !== 'undefined' ? self : this, function(World, ItemMeta) {
  'use strict';
  var VERSION = 'trade-cultures-0.1-advisory';
  var SOURCE = {
    file: { path: 'E:\\kenshi数据\\贸易文化和物品价格.txt', lines: 249, readAt: '2026-12-27' },
    supplement: { label: 'kenshi.zone 经济与贸易', url: 'https://kenshi.zone/zh-CN/economy', gameVersion: '1.0.68', edited: '2026-12-24', readAt: '2026-12-27', scope: '价格/违禁品概览（候选补充资料，不是完整FCS表）' }
  };

  // prices: percent of base value (1200 = ×12); only listed goods are modified.
  // contrabandStatus / priceStatus: 'reported' (published overview), 'reported-none', or 'unknown'.
  // Unknown is deliberately different from an empty verified list.
  var CULTURES = {
    swampers: {
      label: '沼泽居民', factionUsers: ['沼泽居民', '石鼠团', '黑色转换者', '格雷剥皮人帮', '猎犬', '掠夺者'], townUsers: [],
      prices: { '血色朗姆酒': 125, '仙人掌朗姆酒': 125, '面包': 125, '肉卷': 125, '食物立方': 125, '大麻制剂': 100, '大麻': 75, '清酒': 75, '米饭': 75, '水稻': 75, '麦秸': 20 }, priceStatus: 'reported',
      contraband: [], contrabandStatus: 'reported-none', notes: '沼泽城镇的价格表；大麻制剂原价，其他表内货有高有低。未列物品不等同于确认无价格修正。'
    },
    empire: {
      label: '帝国', factionUsers: ['联合城', '商人行会', '帝国平民'], townUsers: ['商人刃', '偷袭者营地'],
      prices: { '大麻制剂': 1200, '血色朗姆酒': 400, '大麻': 400, '清酒': 150 }, priceStatus: 'reported',
      contraband: ['大麻制剂', '血色朗姆酒', '大麻'], contrabandStatus: 'reported', knownIllegalBuildings: ['大麻农场（小/中/大）', '水培大麻', '大麻加工器', '大麻版生物燃料蒸馏间'], notes: '大麻制剂1200%但违禁；城镇自己的文化只影响价格，违禁按控制派系。'
    },
    empireSouthwest: {
      label: '西南覆盖的帝国', factionUsers: [], townUsers: ['洼地泻湖镇', '哀矿镇', '开顿城', '科隆斯城', '漂泊终地', '眼窝镇', '异教镇', '打渔村庄', '奴隶农场', '南部奴隶农场', '奴隶市场', '天狗的地牢', '猎人帮基地'],
      prices: { '大麻制剂': 500, '大麻': 300 }, priceStatus: 'reported', contraband: [], contrabandStatus: 'reported-none', notes: '只作为城镇价格文化；违禁、生成、非法建筑由控制派系文化决定。未列价格品项仍按派系表（若属于科技猎手则无视违禁）。'
    },
    holy: {
      label: '神圣的', factionUsers: ['圣国'], townUsers: [],
      prices: { '大麻制剂': 400 }, priceStatus: 'reported',
      contraband: ['大麻制剂', '古代科学书', '人工智能核心', '被禁止的同情', '文化分组与进化系列', '莫尔的演讲', '致莫尔的信'], contrabandStatus: 'reported-partial', notes: '公开概览只列出已收录违禁清单（概览称完整清单含3种货+5本书信）；未列项不能当合法保证。'
    },
    shek: {
      label: '沙克族', factionUsers: ['沙克王国'], townUsers: [],
      prices: { '大麻制剂': 350 }, priceStatus: 'reported', contraband: ['大麻制剂'], contrabandStatus: 'reported', notes: '大麻制剂350%且违禁；概览未列其他价格项。'
    },
    slaveTraders: {
      label: '奴隶主', factionUsers: ['奴隶商人'], townUsers: [],
      prices: { '大麻制剂': 600, '血色朗姆酒': 400, '大麻': 400, '清酒': 150, '石原料': 50, '建筑材料': 50, '铁板': 50, '铁原料': 50, '铜': 50, '麦秸': 40, '仙人掌': 40, '棉花': 40 }, priceStatus: 'reported',
      contraband: ['大麻制剂', '血色朗姆酒', '大麻'], contrabandStatus: 'reported', notes: '大麻制剂违禁，奴隶农场/市场/眼窝镇等城镇用西南覆盖帝国价格；此处是其派系文化表。'
    },
    empireLawless: {
      label: '没有法律的帝国', factionUsers: ['反蓄奴者', '食腐者', '机械师', '科技猎手', '喙嘴猩猩土匪帮'], townUsers: ['西蒙要塞', '薮田堡垒', '自由定居', '堡垒城'],
      prices: {}, priceStatus: 'reported-none', contraband: [], contrabandStatus: 'reported-none', notes: '概览确认没有价格倍率与违禁清单；城镇自己用此文化只影响价格，其他限制仍取控制派系。'
    },
    ashlands: {
      label: '灰烬之地', factionUsers: ['古代遗迹'], townUsers: ['狙击手之塔', '壁垒城'], prices: {}, priceStatus: 'unknown', contraband: [], contrabandStatus: 'unknown', notes: '本次可读概览没有完整价格/违禁品数据，不自动填0或认定合法。'
    },
    skeleton: {
      label: '骨人', factionUsers: ['骨人'], townUsers: ['旧控制塔'], prices: {}, priceStatus: 'unknown', contraband: [], contrabandStatus: 'unknown', notes: '概览只提及其未进货清单；价格/违禁品未补全，不声称没有。'
    },
    freeTraders: {
      label: '更世俗的帝国', factionUsers: ['自由商人'], townUsers: [],
      prices: { '大麻制剂': 1200, '血色朗姆酒': 400, '大麻': 400, '清酒': 150 }, priceStatus: 'reported',
      contraband: ['大麻制剂', '血色朗姆酒', '大麻'], contrabandStatus: 'reported', knownIllegalBuildings: ['大麻农场（小/中/大）', '水培大麻', '大麻加工器', '大麻版生物燃料蒸馏间'], notes: '自由商人的文化；概览称价格与违禁跟帝国一样。'
    },
    southeast: {
      label: '东南方', factionUsers: [], townUsers: ['螃蟹村', '螃蟹镇', '异教镇'], prices: {}, priceStatus: 'reported-none', contraband: [], contrabandStatus: 'reported-none', notes: '用户资料明确：无价格表、无派系使用；它只是城镇文化，其他三项不生效。异教镇的归属记录有冲突，本模块不自动选边。'
    }
  };
  // 城镇 -> culture ids. A town listed under multiple cultures is ambiguous until runtime occupation is known.
  var CULTURE_IDS = Object.keys(CULTURES);
  var FACTION_INDEX = {}, TOWN_INDEX = {};
  CULTURE_IDS.forEach(function(id) {
    var c = CULTURES[id];
    c.id = id;
    c.factionUsers.forEach(function(f) { (FACTION_INDEX[f] = FACTION_INDEX[f] || []).push(id); });
    c.townUsers.forEach(function(t) { var a = TOWN_INDEX[t] = TOWN_INDEX[t] || []; if (a.indexOf(id) === -1) a.push(id); });
  });
  // Names normalized from the source's prefixed entries like “奴隶商人占领的 异教镇”.
  // 异教镇 appears under both southwest and southeast in the source table: keep both and report ambiguity.

  // Base values mentioned in the supplied price page / kenshi.zone tables, for illustrative reference only.
  var REFERENCE_BASE_VALUES = {
    '大麻制剂': 144, '大麻': 19, '清酒': 428, '血色朗姆酒': 1328, '仙人掌朗姆酒': 520, '面包': 488,
    '麦秸': 40, '麦秸面粉': 400, '食物立方': 874, '石原料': 36, '铜': 180, '建筑材料': 108,
    '电气元件': 216, '格洛格酒': 1155, '利维坦宝珠': 12000, '人工智能核心': 25000, '古代科学书': 5000
  };

  function clean(v) { return String(v === undefined || v === null ? '' : v).replace(/\s+/g, ' ').trim(); }
  function same(a, b) { return clean(a).toLowerCase() === clean(b).toLowerCase(); }
  function hasOwn(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function culture(id) { return CULTURES[id] || null; }
  function formatPercent(percent) {
    var p = Number(percent); if (!Number.isFinite(p)) return '未知';
    var x = Math.round(p) / 100;
    return p + '%（×' + (String(Math.round(x * 1000) / 1000)) + '）';
  }
  function formatMultiplier(percent) { var p = Number(percent); if (!Number.isFinite(p)) return '未知'; return '×' + String(Math.round((p / 100) * 1000) / 1000); }
  function priceStatusText(status) { return status === 'reported' ? '已收录价格条目（公开概览，可能不完整）' : (status === 'reported-none' ? '概览称没有价格倍率' : '价格资料未知'); }
  function contrabandStatusText(status) { return status === 'reported' ? '已收录违禁清单（公开概览，可能不完整）' : (status === 'reported-partial' ? '公开概览列出的部分违禁品' : (status === 'reported-none' ? '概览称没有违禁清单' : '违禁资料未知')); }

  function ownerCultureIds(ownerFaction) { return FACTION_INDEX[clean(ownerFaction)] ? FACTION_INDEX[clean(ownerFaction)].slice() : []; }
  function townCultureIds(townName) { return TOWN_INDEX[clean(townName)] ? TOWN_INDEX[clean(townName)].slice() : []; }

  /**
   * Resolve local trade context. `stateOrLocation` may be a state object or a location string.
   * options.ownerFaction / options.townName can override the static snapshot after story occupation.
   */
  function resolveContext(stateOrLocation, options) {
    options = options || {};
    var rawLocation = typeof stateOrLocation === 'string' ? stateOrLocation : ((stateOrLocation && stateOrLocation['角色信息'] && stateOrLocation['角色信息']['位置']) || '');
    var facts = null;
    try { if (World && rawLocation) facts = World.sceneFacts(rawLocation); } catch (e) { facts = null; }
    var place = facts && facts.place ? facts.place : null;
    var townName = clean(options.townName || (place && place.name && place.name.zh) || '');
    var ownerFaction = clean(options.ownerFaction || (place && place.faction && place.faction.zh) || '');
    var tIds = townCultureIds(townName), fIds = ownerCultureIds(ownerFaction);
    var warnings = [];
    var townCulture = null, townCandidates = [];
    if (tIds.length === 1) townCulture = culture(tIds[0]);
    else if (tIds.length > 1) { townCandidates = tIds.slice(); warnings.push('城镇「' + townName + '」在资料中对应多个价格文化，无法确定城镇价格，未套用任何候选的城镇倍率。'); }
    var factionCulture = fIds.length === 1 ? culture(fIds[0]) : null;
    if (fIds.length > 1) warnings.push('派系「' + ownerFaction + '」对应多个文化，未自动选择。');
    if (options.ownerOverridden) warnings.push('控制派系由剧情覆盖：' + ownerFaction + '（只影响规则文化，不更改地图或存档）。');
    if (place && options.ownerFaction && ownerFaction !== clean(place.faction && place.faction.zh)) warnings.push('世界快照记录归属为「' + clean(place.faction && place.faction.zh) + '」，当前按剧情覆盖的「' + ownerFaction + '」判定。');
    var priceLayers = [];
    // Town overrides the faction per item. If town culture exists, town entries win; faction entries fill unlisted goods.
    if (townCulture) priceLayers.push({ culture: townCulture, role: 'town' });
    if (factionCulture && factionCulture !== townCulture) priceLayers.push({ culture: factionCulture, role: 'faction' });
    return {
      rawLocation: rawLocation, matchedPlace: !!place, townName: townName, ownerFaction: ownerFaction,
      townCulture: townCulture, townCandidates: townCandidates.map(function(id) { return culture(id); }),
      factionCulture: factionCulture, priceLayers: priceLayers, warnings: warnings,
      priceStatus: townCulture ? townCulture.priceStatus : (factionCulture ? factionCulture.priceStatus : (ownerFaction || townName ? 'no-culture' : 'unresolved')),
      restrictionStatus: !ownerFaction ? 'unresolved' : (factionCulture ? factionCulture.contrabandStatus : 'no-culture')
    };
  }

  /** Merged known price chart for a context. Town-layer entries override faction-layer entries of the same item. */
  function effectivePrices(ctx) {
    var out = {};
    if (!ctx) return out;
    // reverse order so higher-priority town wins
    for (var i = ctx.priceLayers.length - 1; i >= 0; i--) {
      var layer = ctx.priceLayers[i], prices = layer.culture.prices || {};
      Object.keys(prices).forEach(function(item) {
        var p = Number(prices[item]); if (!Number.isFinite(p)) return;
        out[item] = { item: item, percent: p, multiplier: formatMultiplier(p), label: formatPercent(p), cultureId: layer.culture.id, cultureLabel: layer.culture.label, layer: layer.role };
      });
    }
    return out;
  }
  function priceFor(ctx, itemName) {
    var n = clean(itemName); if (!ctx || !n) return { status: 'no-context', item:n, percent: null };
    for (var i = 0; i < ctx.priceLayers.length; i++) {
      var layer = ctx.priceLayers[i], prices = layer.culture.prices || {};
      if (hasOwn(prices, n)) { var p = Number(prices[n]); return { status: 'known', item: n, percent: p, multiplier: formatMultiplier(p), label: formatPercent(p), cultureId: layer.culture.id, cultureLabel: layer.culture.label, layer: layer.role }; }
    }
    return { status: 'not-listed', item: n, percent: null, note: '未收录在已知价格表；可能是原价，也可能资料缺失，不自动按100%下结论。' };
  }
  function contrabandFor(ctx, itemName) {
    var n = clean(itemName);
    if (!ctx || !ctx.factionCulture) return { status: 'no-culture', listed: false, culture: null, item: n };
    var c = ctx.factionCulture;
    if (c.contrabandStatus === 'unknown') return { status: 'unknown', listed: null, culture: c, item: n };
    var yes = (c.contraband || []).indexOf(n) !== -1;
    return { status: yes ? 'contraband' : 'not-listed', listed: yes, culture: c, item: n, completeness: c.contrabandStatus };
  }
  function contrabandHint(ctx) {
    var c = ctx && ctx.factionCulture;
    if (!c) return { status: ctx && ctx.ownerFaction ? 'no-culture' : 'unresolved', items: [], culture: null };
    return { status: c.contrabandStatus, items: (c.contraband || []).slice(), culture: c };
  }

  function referenceBase(itemName) {
    var n = clean(itemName);
    if (hasOwn(REFERENCE_BASE_VALUES, n)) return { value: REFERENCE_BASE_VALUES[n], source: 'reference-base' };
    if (ItemMeta && typeof ItemMeta.resolve === 'function') {
      try { var info = ItemMeta.resolve({}, n); if (info && Number.isFinite(Number(info.value))) return { value: Number(info.value), source: 'local-item-estimate' }; } catch (e) {}
    }
    return null;
  }
  /** Look up a reference price; read-only and never writes state. Reference base is not an in-game stock price. */
  function quote(ctx, itemName, state) {
    var rule = priceFor(ctx, itemName), n = clean(itemName);
    var ref = null;
    if (hasOwn(REFERENCE_BASE_VALUES, n)) ref = { value: REFERENCE_BASE_VALUES[n], source: 'reference-base' };
    if (!ref && state && ItemMeta) { try { var info = ItemMeta.resolve(state, n); if (info && Number.isFinite(Number(info.value))) ref = { value: Number(info.value), source: 'state-item-value' }; } catch (e) {} }
    var adjusted = rule.percent !== null && rule.percent !== undefined && ref ? Math.round(ref.value * rule.percent / 100) : null;
    return { item: n, rule: rule, baseValue: ref ? ref.value : null, baseSource: ref ? ref.source : null, adjustedValue: adjusted, currency: '开币', readOnly: true };
  }

  function formatPromptContext(ctx) {
    if (!ctx || !ctx.matchedPlace) return '';
    var lines = ['# 本地行情 · 贸易文化（只读提示，不是交易结算）'];
    lines.push('当前位置：' + ctx.rawLocation + '。识别城镇：' + (ctx.townName || '未识别') + '；地图快照控制派系：' + (ctx.ownerFaction || '无记录') + '。');
    lines.push('规则：城镇自己的贸易文化只影响价格；违禁品、不可生成物品、非法建筑只按当前控制派系的文化。价格先查城镇表，再按同品项回退派系表。跨占领/剧情变化以当前剧情为准，资料表不是动态世界状态的替代。');
    if (ctx.townCulture) lines.push('城镇价格文化：' + ctx.townCulture.label + '（' + priceStatusText(ctx.townCulture.priceStatus) + '）。');
    else if (ctx.townCandidates.length > 1) lines.push('城镇文化归属不明：资料中「' + ctx.townName + '」对应多个文化，不能确定城镇价格，不要套用候选倍率。');
    else lines.push('城镇没有单独指定贸易文化，价格文化取所属派系文化。');
    lines.push('控制派系规则文化：' + (ctx.factionCulture ? ctx.factionCulture.label + '（' + contrabandStatusText(ctx.factionCulture.contrabandStatus) + '）' : (ctx.restrictionStatus === 'no-culture' ? '未列入已知贸易文化' : '无法确定')));
    var prices = Object.keys(effectivePrices(ctx)).map(function(k) { var p = effectivePrices(ctx)[k]; return k + '：' + p.percent + '%（' + p.multiplier + '，来自' + (p.layer === 'town' ? '城镇' : '派系') + '文化）'; });
    lines.push(prices.length ? '已收录的价格倍率：' + prices.join('；') + '。仅这些商品；未列项可能无修正或资料未知。' : '已收录的价格倍率：无可用条目（' + priceStatusText(ctx.priceStatus) + '）。');
    var ch = contrabandHint(ctx);
    lines.push(ch.status === 'unknown' ? '违禁品：资料未知，不能断言合法或非法。' : ((ch.culture ? '违禁品（按控制派系文化' + (ch.status === 'reported-partial' ? '，已收录部分' : '') + '）：' + (ch.items.length ? ch.items.join('、') : '概览称无违禁品') + '。' : '违禁品：未列入已知派系文化。') + '普通城镇商人拒收违禁品，资料注明小偷塔的忍者商人例外；不要自动推定玩家被捕或扣开币。'));
    lines.push('本地已接入的贸易：所在地具名的酒保、店主或商人 NPC 的「交易」按钮由本地商户模块结算库存、现金、背包与买卖价格。你只负责叙事；不得自行决定成交、报价成交、扣除开币、增减物品或改写交易档案，也不要声称已经通过叙事完成交易。玩家点击交易后的最新程序状态才是真实结果。');
    lines.push('仍未接入本地规则的项目：不可生成物品过滤、非法建筑执行、商店自动补货，以及完整的原版城镇商户库存与随机浮动。不要编造缺失的官方倍率或违禁清单。');
    if (ctx.warnings.length) lines.push('资料警告：' + ctx.warnings.join(' '));
    var text = lines.join('\n');
    return text;
  }
  function buildPromptContext(state, options) { return formatPromptContext(resolveContext(state, options)); }

  return {
    VERSION: VERSION, SOURCE: SOURCE, CULTURES: CULTURES, FACTION_INDEX: FACTION_INDEX, TOWN_INDEX: TOWN_INDEX, REFERENCE_BASE_VALUES: REFERENCE_BASE_VALUES,
    culture: culture, ownerCultureIds: ownerCultureIds, townCultureIds: townCultureIds,
    resolveContext: resolveContext, effectivePrices: effectivePrices, priceFor: priceFor, contrabandFor: contrabandFor, contrabandHint: contrabandHint,
    quote: quote, formatPercent: formatPercent, formatMultiplier: formatMultiplier, priceStatusText: priceStatusText, contrabandStatusText: contrabandStatusText,
    formatPromptContext: formatPromptContext, buildPromptContext: buildPromptContext, referenceBase: referenceBase
  };
});
