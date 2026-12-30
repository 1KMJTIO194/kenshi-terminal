/* =================================================================================
   KenshiItemMeta — AI-generated metadata for homebrew / unknown inventory items.
   Official item/weapon/armor lookup in KenshiItems always wins. A state-level map
   `物品资料` supplies per-item unit weight and base value (plus weapon parameters).
   For old saves without generated metadata, deterministic local estimates fill the
   gap; they are explicitly labelled as estimates and never pretend to be Wiki data.
   ================================================================================= */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./kenshi-items.js'));
  else root.KenshiItemMeta = factory(root.KenshiItems);
})(typeof self !== 'undefined' ? self : this, function(Items) {
  'use strict';
  var VERSION = 'item-meta-0.1';
  var KIND_LABELS = { weapon: '武器', armor: '护甲', clothing: '衣物', backpack: '背包', food: '食物', material: '材料', medical: '医疗用品', tool: '工具', book: '书籍', misc: '杂物' };
  var WEAPON_SKILLS = ['武士刀', '军刀', '砍刀', '重型武器', '钝器', '长柄刀'];

  // Plausible local fallback values for examples seen in an existing save, plus common bar/trade
  // goods covered by kenshi.zone public price lists (v0.21). These are not FCS records;
  // AI-generated 物品资料 overrides them. Dried meat average 78 Cats from Flats Lagoon/Adventurer Bar.
  var CURATED = {
    '干肉': { '类别': '食物', '单重': 0.2, '基础价值': 78, '描述': '脱去水分的肉条，口感粗硬，但便于携带和保存。' },
    '风干肉': { '类别': '食物', '单重': 0.2, '基础价值': 78, '描述': '风干后的肉条，口感粗硬，但便于携带和保存。' },
    '绳索': { '类别': '工具', '单重': 0.5, '基础价值': 18, '描述': '粗糙但结实的纤维绳，可用于捆绑、攀爬或简易修理。' },
    '磨尖的骨刀': {
      '类别': '武器', '武器技能': '砍刀', '基础类型': '磨尖的骨刀', '品级': '粗制', '制造商': '未知',
      '伤害基值': 0.18, '切割': 0.12, '钝击': 0.06, '穿刺': 0, '攻击加成': -1, '防御加成': -1,
      '穿甲效果': 0, '出血倍率': '1.00x', '需求力量': 2.5, '单重': 0.8, '基础价值': 100,
      '描述': '把骨片磨出刃口的简陋短刀。轻便但刃口不齐，不适合硬碰重甲。', '副手可用': true
    },
    '残破的能量棒': { '类别': '食物', '单重': 0.25, '基础价值': 8, '描述': '干硬发酸的能量棒残段，味道糟糕，但仍能勉强充饥。' },
    '清酒': { '类别': '食物', '基础价值': 428, '描述': '清酒。酒馆和旅行商人经常囤积的贸易饮品。' },
    '仙人掌朗姆酒': { '类别': '食物', '基础价值': 520, '描述': '仙人掌酿制的朗姆酒，沙漠旅店常见的饮品。' },
    '血色朗姆酒': { '类别': '食物', '基础价值': 1328, '描述': '高价烈酒；在帝国等贸易文化里同时也是违禁品。' },
    '格洛格酒': { '类别': '食物', '基础价值': 1155, '描述': '格洛格酒，废土上常见的高价酒类。' },
    '面包': { '类别': '食物', '基础价值': 488, '描述': '烤制的面包，酒吧和食品商可能出售。' },
    '大麻': { '类别': '材料', '单重': 2, '基础价值': 19, '描述': '大麻原料。可以在帝国部分地区出售，但在当地可能被列为违禁品。' },
    '大麻制剂': { '类别': '药物', '单重': 1, '基础价值': 144, '描述': '大麻制剂。利润高但受各地贸易文化管制的违禁品。' }
  };

  function clean(value) { return String(value === undefined || value === null ? '' : value).trim(); }
  function toNumber(value, fallback) {
    if (typeof value === 'number') return Number.isFinite(value) ? value : fallback;
    if (typeof value === 'string') {
      var s = value.replace(/[−–—]/g, '-').replace(/[，,]/g, '').trim();
      var m = s.match(/[+-]?\d+(?:\.\d+)?/);
      if (m) { var n = Number(m[0]); if (Number.isFinite(n)) return n; }
    }
    return fallback;
  }
  function nonNeg(value, fallback) { var n = toNumber(value, fallback); return n !== undefined && Number.isFinite(n) && n >= 0 ? n : fallback; }
  function positive(value, fallback) { var n = toNumber(value, fallback); return n !== undefined && Number.isFinite(n) && n > 0 ? n : fallback; }
  function round(n, digits) { var m = Math.pow(10, digits === undefined ? 4 : digits); return Math.round(n * m) / m; }
  function stableHash(text) {
    var h = 2166136261, s = String(text || '');
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }
  function signed(n) { n = Number(n) || 0; return (n >= 0 ? '+' : '') + n; }

  function kindFromValue(value) {
    var s = clean(value).toLowerCase();
    if (!s) return null;
    if (/武器|weapon/.test(s)) return 'weapon';
    if (/护甲|防具|armor/.test(s)) return 'armor';
    if (/衣物|服装|clothing/.test(s)) return 'clothing';
    if (/背包|行囊|backpack/.test(s)) return 'backpack';
    if (/食物|食品|口粮|食物类|food/.test(s)) return 'food';
    if (/医疗|药品|药物|medical/.test(s)) return 'medical';
    if (/工具|tool/.test(s)) return 'tool';
    if (/材料|物资|建材|material/.test(s)) return 'material';
    if (/书籍|书|笔记|book/.test(s)) return 'book';
    if (/杂物|杂项|消耗品|其他|misc|item/.test(s)) return 'misc';
    return null;
  }
  function guessKind(name) {
    var n = clean(name);
    // Food words must win first: 能量棒/营养棒 are rations even though they contain 棒.
    if (/能量棒|营养棒|口粮棒|干肉|风干肉|肉干|熟肉|生肉|烤肉|肉块|肉排|干粮|口粮|饭|粥|汤|面包|饼干|烧饼|水果|野果|蘑菇|茶|酒|水袋|水壶|牛奶|羊奶/.test(n)) return 'food';
    if (/急救|绷带|药膏|药水|药丸|药品|血清|注射|夹板|医疗/.test(n)) return 'medical';
    if (/背包|行囊|货包/.test(n)) return 'backpack';
    if (/头盔|帽子|兜帽|头巾|面具|面罩|护目镜|铠甲|胸甲|护甲|皮甲|布甲|铁甲|护腿|腿甲|长裤|短裤|裤子|腰带|鞋|靴|衬衫|汗衫|背心|长袍|兜帽|外衣|大衣|夹克|上衣|布衣|粗衣/.test(n)) return 'armor';
    if (/剑|刀|斧|锤|棍|棒|矛|戟|匕首|钺|十手|胁差|长柄|武器/.test(n)) return 'weapon';
    if (/绳索|绳子|绳|工具|撬棍|火把|钉子|铁丝|零件|钳子|锯子|镐|锹|针线/.test(n)) return 'tool';
    if (/铁板|钢板|铁锭|铜锭|矿|皮革|兽皮|毛皮|木材|木头|布料|碎布|骨片|废铁|电子元件|金属零件|材料|建材/.test(n)) return 'material';
    if (/书|笔记|手册|地图|日志|卷轴/.test(n)) return 'book';
    return 'misc';
  }
  function guessWeaponSkill(name) {
    var n = clean(name);
    if (/长柄|长枪|长矛|矛|戟|薙刀|长刀|杖/.test(n)) return '长柄刀';
    if (/重型|巨剑|巨斧|大锤|战锤|落日|放逐/.test(n)) return '重型武器';
    if (/钝器|棒|棍|锤|十手|拐/.test(n)) return '钝器';
    if (/太刀|野太刀|武士刀|胁差|忍者刀/.test(n)) return '武士刀';
    if (/军刀|长剑|佩剑/.test(n)) return '军刀';
    if (/刀|剑|斧|匕首/.test(n)) return '砍刀';
    return '砍刀';
  }
  function normalizeBleed(value, fallback) {
    var n = toNumber(value, NaN);
    if (!Number.isFinite(n)) return fallback || '1.00x';
    if (n < 0) n = 0;
    return n.toFixed(2) + 'x';
  }
  function normalizeBool(value, fallback) {
    if (value === undefined || value === null || value === '') return !!fallback;
    if (value === true || value === 1 || value === '1') return true;
    if (value === false || value === 0 || value === '0') return false;
    if (/^(是|可|yes|true)$/i.test(clean(value))) return true;
    if (/^(否|不可|no|false)$/i.test(clean(value))) return false;
    return !!fallback;
  }

  /** Deterministic fallback estimate. Never authoritative; AI metadata overrides every field. */
  function makeEstimate(name, forcedKind) {
    var n = clean(name), h = stableHash(n);
    var kind = forcedKind || guessKind(n);
    var rec = { kind: kind, categoryLabel: KIND_LABELS[kind] || '杂物', generated: true };
    if (kind === 'food') {
      rec.weight = round(0.15 + (h % 25) / 100, 2); rec.value = 6 + (h % 30); rec.desc = '本地估算的应急口粮，具体口感和保质状况以剧情为准。';
    } else if (kind === 'medical') {
      rec.weight = round(0.2 + (h % 70) / 100, 2); rec.value = 40 + (h % 220); rec.desc = '本地估算的医疗补给，具体疗效以剧情为准。';
    } else if (kind === 'tool') {
      rec.weight = round(0.3 + (h % 170) / 100, 2); rec.value = 15 + (h % 110); rec.desc = '本地估算的废土工具。';
    } else if (kind === 'material' || kind === 'book') {
      rec.weight = round(0.4 + (h % 180) / 100, 2); rec.value = 10 + (h % 90); rec.desc = kind === 'book' ? '本地估算的旧书或笔记。' : '本地估算的废土材料。';
    } else if (kind === 'armor' || kind === 'clothing') {
      rec.weight = round(1 + (h % 500) / 100, 2); rec.value = 40 + (h % 260); rec.desc = '本地估算的简易护具，具体防护以剧情为准。';
    } else if (kind === 'backpack') {
      rec.weight = round(0.5 + (h % 150) / 100, 2); rec.value = 50 + (h % 200); rec.desc = '本地估算的简易背包。';
    } else if (kind === 'weapon') {
      var total = round(0.10 + (h % 16) / 100, 4);
      var pierce = /匕首|刺|针|锥/.test(n) ? round(total * 0.2, 4) : 0;
      var cutHeavy = /刀|剑|斧|刃|戟/.test(n) && !/锤|棒|棍|钝/.test(n);
      var cut = cutHeavy ? round((total - pierce) * 0.72, 4) : round((total - pierce) * 0.15, 4);
      var blunt = round(total - cut - pierce, 4);
      rec.weaponSkill = guessWeaponSkill(n);
      rec.baseType = n; rec.grade = '粗制'; rec.manufacturer = '未知';
      rec.cut = cut; rec.blunt = blunt; rec.pierce = pierce; rec.damage = round(cut + blunt + pierce, 4);
      rec.attackBonus = 0 - (h % 3); rec.defenceBonus = 0 - ((h >> 3) % 3);
      rec.armorPenetration = [-5, 0, 0, 5][h % 4];
      rec.bleed = cutHeavy ? '1.00x' : '0.80x';
      rec.strengthRequired = round(1.5 + (h % 25) / 10, 1);
      rec.weight = round(0.5 + total * 12, 2); rec.value = Math.round(30 + rec.weight * 45 + total * 120);
      rec.desc = '本地估算的自制冷兵器，参数仅供游戏平衡参考，可在物品资料中改写。';
      rec.offhandAllowed = !/重型|巨|长柄|双手|锤|棍|棒/.test(n) && rec.weight <= 2.5;
    } else {
      rec.weight = round(0.1 + (h % 110) / 100, 2); rec.value = 5 + (h % 60); rec.desc = '本地估算的废土杂物。';
    }
    return rec;
  }

  function rawFor(state, name) {
    var map = state && state['物品资料'];
    if (!map || typeof map !== 'object' || Array.isArray(map)) return null;
    if (Object.prototype.hasOwnProperty.call(map, name) && map[name] && typeof map[name] === 'object' && !Array.isArray(map[name])) return map[name];
    var target = name.replace(/\s+/g, ' ').trim();
    var keys = Object.keys(map);
    for (var i = 0; i < keys.length; i++) if (keys[i].replace(/\s+/g, ' ').trim() === target && map[keys[i]] && typeof map[keys[i]] === 'object') return map[keys[i]];
    return null;
  }

  /** Normalize one AI-written 物品资料 value to the same field names used by official records. */
  function normalizeRecord(raw, name) {
    raw = raw && typeof raw === 'object' ? raw : {};
    name = clean(name) || clean(raw['名称']) || '未命名物品';
    var kind = kindFromValue(raw['类别'] !== undefined ? raw['类别'] : (raw['类型'] !== undefined ? raw['类型'] : raw.kind)) || guessKind(name);
    var est = makeEstimate(name, kind);
    var rec = {
      kind: kind, categoryLabel: kind === 'weapon' ? '武器' : (KIND_LABELS[kind] || '杂物'),
      weight: positive(raw['单重'] !== undefined ? raw['单重'] : (raw['重量'] !== undefined ? raw['重量'] : raw.weight), est.weight),
      value: nonNeg(raw['基础价值'] !== undefined ? raw['基础价值'] : (raw['价值'] !== undefined ? raw['价值'] : (raw['单价'] !== undefined ? raw['单价'] : raw.value)), est.value),
      desc: clean(raw['描述'] !== undefined ? raw['描述'] : (raw['说明'] !== undefined ? raw['说明'] : raw.desc)) || est.desc || '',
      generated: true
    };
    if (kind === 'weapon') {
      var requestedSkill = clean(raw['武器技能'] !== undefined ? raw['武器技能'] : raw.weaponSkill);
      rec.weaponSkill = WEAPON_SKILLS.indexOf(requestedSkill) !== -1 ? requestedSkill : est.weaponSkill;
      rec.baseType = clean(raw['基础类型'] !== undefined ? raw['基础类型'] : raw.baseType) || name;
      rec.grade = clean(raw['品级'] !== undefined ? raw['品级'] : (raw['品质'] !== undefined ? raw['品质'] : (raw.grade !== undefined ? raw.grade : raw.quality))) || est.grade;
      rec.manufacturer = clean(raw['制造商'] !== undefined ? raw['制造商'] : raw.manufacturer) || '未知';
      var rawCut = raw['切割'] !== undefined ? raw['切割'] : raw.cut;
      var rawBlunt = raw['钝击'] !== undefined ? raw['钝击'] : raw.blunt;
      var rawPierce = raw['穿刺'] !== undefined ? raw['穿刺'] : raw.pierce;
      var rawDamage = raw['伤害基值'] !== undefined ? raw['伤害基值'] : raw.damage;
      var gaveParts = rawCut !== undefined || rawBlunt !== undefined || rawPierce !== undefined;
      rec.cut = nonNeg(rawCut, est.cut); rec.blunt = nonNeg(rawBlunt, est.blunt); rec.pierce = nonNeg(rawPierce, est.pierce);
      var parsedDamage = toNumber(rawDamage, NaN);
      if (!gaveParts && Number.isFinite(parsedDamage) && parsedDamage >= 0 && est.damage > 0) {
        var scale = parsedDamage / est.damage;
        rec.cut = round(est.cut * scale, 4); rec.blunt = round(est.blunt * scale, 4); rec.pierce = round(est.pierce * scale, 4);
      }
      rec.damage = Number.isFinite(parsedDamage) && parsedDamage >= 0 ? round(parsedDamage, 4) : round(rec.cut + rec.blunt + rec.pierce, 4);
      rec.attackBonus = toNumber(raw['攻击加成'] !== undefined ? raw['攻击加成'] : raw.attackBonus, est.attackBonus);
      rec.defenceBonus = toNumber(raw['防御加成'] !== undefined ? raw['防御加成'] : raw.defenceBonus, est.defenceBonus);
      rec.armorPenetration = toNumber(raw['穿甲效果'] !== undefined ? raw['穿甲效果'] : raw.armorPenetration, est.armorPenetration);
      rec.bleed = normalizeBleed(raw['出血倍率'] !== undefined ? raw['出血倍率'] : raw.bleed, est.bleed);
      rec.strengthRequired = nonNeg(raw['需求力量'] !== undefined ? raw['需求力量'] : raw.strengthRequired, est.strengthRequired);
      rec.offhandAllowed = normalizeBool(raw['副手可用'] !== undefined ? raw['副手可用'] : raw.offhandAllowed, est.offhandAllowed);
    }
    return rec;
  }

  function ensureState(state) {
    if (!state || typeof state !== 'object') return state;
    if (!state['物品资料'] || typeof state['物品资料'] !== 'object' || Array.isArray(state['物品资料'])) state['物品资料'] = {};
    return state;
  }

  /** Resolve authoritative item first, then AI metadata, then clearly-labelled local estimates. */
  function resolve(state, name) {
    var n = clean(name);
    if (!n) return null;
    var official = Items && Items.getItemInfo ? Items.getItemInfo(n) : null;
    if (official) {
      var out = Object.assign({}, official);
      out.source = 'official'; out.generated = false; out.sourceLabel = '官方资料';
      if (out.weight === null || out.weight === undefined || out.value === null || out.value === undefined) {
        var missingEst = makeEstimate(n, out.kind === 'weapon' || out.kind === 'armor' || out.kind === 'limb' || out.kind === 'backpack' ? 'misc' : out.kind);
        out.estimatedFields = [];
        if (out.weight === null || out.weight === undefined) { out.weight = missingEst.weight; out.estimatedFields.push('weight'); }
        if (out.value === null || out.value === undefined) { out.value = missingEst.value; out.estimatedFields.push('value'); }
        if (!out.desc) out.desc = missingEst.desc;
      }
      return out;
    }
    var raw = rawFor(state, n), rec, source;
    if (raw) { rec = normalizeRecord(raw, n); source = 'ai-generated'; }
    else if (CURATED[n]) { rec = normalizeRecord(CURATED[n], n); source = 'curated'; }
    else { rec = makeEstimate(n); source = 'estimated'; }
    var label = source === 'ai-generated' ? 'AI生成资料' : (source === 'curated' ? '本地示例估值' : '本地自动估算');
    return { kind: rec.kind, name: n, displayName: n, raw: n, weight: rec.weight, value: rec.value, desc: rec.desc, record: rec, generated: true, source: source, sourceLabel: label };
  }

  function totalWeight(state, name, qty) { var info = resolve(state, name); if (!info) return null; return round(Number(info.weight) * Math.max(0, Number(qty) || 0), 4); }
  function totalValue(state, name, qty) { var info = resolve(state, name); if (!info) return null; return round(Number(info.value) * Math.max(0, Number(qty) || 0), 4); }

  /** Parse the MVU inventory's supported entry shapes: "Name:qty", {name,qty}, {名称,数量}, or a name->qty map. */
  function parseInventoryEntries(input) {
    var out = [];
    function add(name, qty) {
      name = clean(name); qty = Number(qty);
      if (!name || !Number.isFinite(qty) || qty <= 0) return;
      out.push({ name: name, qty: qty });
    }
    if (Array.isArray(input)) {
      input.forEach(function(entry) {
        if (typeof entry === 'string') {
          var match = entry.match(/^(.*?)[:：]\s*(\d+(?:\.\d+)?)\s*$/);
          if (match) add(match[1], match[2]); else add(entry, 1);
        } else if (entry && typeof entry === 'object') {
          var key = Object.keys(entry)[0];
          add(entry.name || entry['名称'] || key, entry.qty !== undefined ? entry.qty : (entry['数量'] !== undefined ? entry['数量'] : entry[key]));
        }
      });
    } else if (input && typeof input === 'object') {
      Object.keys(input).forEach(function(k) {
        var v = input[k];
        if (typeof v === 'number') add(k, v);
        else if (v && typeof v === 'object') add(k, v.qty !== undefined ? v.qty : v['数量']);
      });
    }
    return out;
  }

  function usableEquipmentName(value) {
    var n = clean(value);
    if (!n || /^无/.test(n) || n === '赤手空拳' || n === '空手') return '';
    return n;
  }

  /**
   * Local automatic carried-weight estimate:
   * - equipped weapon(s), worn armour and worn backpack count at full item weight;
   * - the flat MVU 物品栏 is treated as inside the worn backpack when one exists;
   * - backpack weightReduction applies only to those inventory contents;
   * - a weapon carried in inventory has the documented 0.5 inventory weight multiplier.
   * Carried bodies and other unsupported containers are not represented by the current state.
   */
  function weightForParts(state, parts) {
    parts = parts || {};
    var weaponNames = Array.isArray(parts.weapons) ? parts.weapons : [];
    var armorNames = Array.isArray(parts.armors) ? parts.armors : [];
    var backpackName = usableEquipmentName(parts.backpack);
    var packInfo = backpackName ? resolve(state, backpackName) : null;
    var packRecord = packInfo && packInfo.record ? packInfo.record : null;
    var reduction = packRecord && Number.isFinite(Number(packRecord.weightReduction)) ? Math.max(0, Math.min(1, Number(packRecord.weightReduction))) : 0;
    var weights = { weapons: 0, armors: 0, backpack: 0, contentsRaw: 0, contentsEffective: 0 };
    var estimatedCount = 0;
    function addGear(name, kind) {
      var info = resolve(state, name);
      if (!info) return;
      var w = Number(info.weight);
      if (!Number.isFinite(w) || w < 0) w = 0;
      if (info.estimatedFields && info.estimatedFields.indexOf('weight') !== -1) estimatedCount++;
      if (kind === 'weapon') weights.weapons += w;
      else if (kind === 'armor') weights.armors += w;
      else if (kind === 'backpack') weights.backpack += w;
    }
    weaponNames.map(usableEquipmentName).filter(Boolean).forEach(function(name) { addGear(name, 'weapon'); });
    armorNames.map(usableEquipmentName).filter(Boolean).forEach(function(name) { addGear(name, 'armor'); });
    if (backpackName) addGear(backpackName, 'backpack');
    parseInventoryEntries(parts.inventory).forEach(function(entry) {
      var info = resolve(state, entry.name);
      if (!info) return;
      var w = Number(info.weight);
      if (!Number.isFinite(w) || w < 0) w = 0;
      if (info.estimatedFields && info.estimatedFields.indexOf('weight') !== -1) estimatedCount++;
      var raw = w * entry.qty;
      weights.contentsRaw += raw;
      weights.contentsEffective += raw * (info.kind === 'weapon' ? 0.5 : 1) * (1 - reduction);
    });
    var total = weights.weapons + weights.armors + weights.backpack + weights.contentsEffective;
    return {
      totalWeight: round(total, 4), weaponsWeight: round(weights.weapons, 4), armorWeight: round(weights.armors, 4),
      backpackWeight: round(weights.backpack, 4), backpackName: backpackName || '', weightReduction: round(reduction, 4),
      contentsRawWeight: round(weights.contentsRaw, 4), contentsEffectiveWeight: round(weights.contentsEffective, 4),
      estimatedWeightItems: estimatedCount, flatInventoryAssumption: true
    };
  }

  /** Automatic carried weight from an actual MVU character state. */
  function carriedWeight(state) {
    var eq = state && state['装备状态'] && typeof state['装备状态'] === 'object' ? state['装备状态'] : {};
    var weaponSlots = eq['武器'] && typeof eq['武器'] === 'object' ? eq['武器'] : {};
    var armorSlots = eq['护甲'] && typeof eq['护甲'] === 'object' ? eq['护甲'] : {};
    var weapons = [];
    ['主武器', '副武器'].forEach(function(slot) { var name = usableEquipmentName(weaponSlots[slot]); if (name) weapons.push(name); });
    var armors = [];
    ['头盔', '铠甲', '裤子', '衬衫', '鞋子'].forEach(function(slot) { var name = usableEquipmentName(armorSlots[slot]); if (name) armors.push(name); });
    return weightForParts(state, { weapons: weapons, armors: armors, backpack: eq['背包'], inventory: state && state['物品栏'] });
  }

  /** Automatic carried weight from a combat/NPC definition (weapon, armors, optional inventory). */
  function loadoutWeight(def) {
    def = def || {};
    return weightForParts(null, {
      weapons: def.weapon ? [def.weapon] : [], armors: Array.isArray(def.armors) ? def.armors : [],
      backpack: def.backpack || '', inventory: def.inventory
    });
  }

  /** Official-like record for combat. Returns null for official gear (Data.getWeapon/getArmor owns those). */
  function weaponRecord(state, name) {
    var info = resolve(state, name);
    if (!info || !info.generated || info.kind !== 'weapon') return null;
    var r = info.record || {}, id = 'generated-weapon-' + stableHash(info.name).toString(36);
    return {
      id: id, name: info.name, baseType: r.baseType || info.name, slug: id, quality: r.grade, grade: r.grade,
      manufacturer: r.manufacturer || '未知', category: 'melee', cut: r.cut, blunt: r.blunt, pierce: r.pierce, damage: r.damage,
      attackBonus: r.attackBonus, defenceBonus: r.defenceBonus, armorPenetration: r.armorPenetration, bleed: r.bleed,
      weight: r.weight, value: r.value, strengthRequired: r.strengthRequired, weaponSkill: r.weaponSkill, source: info.source,
      missing: false, generated: true
    };
  }

  function bleedRating(value) { var n = toNumber(value, NaN); if (!Number.isFinite(n)) return 0; if (n > 1) return 1; if (n < 1) return -1; return 0; }
  /** Numeric gains and penalties worth calling out separately on weapon cards. */
  function weaponModifiers(record) {
    var r = record || {};
    function item(label, value, rawText, tone, note) { return { label: label, value: rawText, tone: tone, note: note }; }
    return [
      item('攻击加成', r.attackBonus, signed(toNumber(r.attackBonus, 0)), toNumber(r.attackBonus, 0) > 0 ? 'buff' : (toNumber(r.attackBonus, 0) < 0 ? 'nerf' : 'neutral'), '命中率修正'),
      item('防御加成', r.defenceBonus, signed(toNumber(r.defenceBonus, 0)), toNumber(r.defenceBonus, 0) > 0 ? 'buff' : (toNumber(r.defenceBonus, 0) < 0 ? 'nerf' : 'neutral'), '被命中修正'),
      item('穿甲效果', r.armorPenetration, signed(toNumber(r.armorPenetration, 0)) + '%', toNumber(r.armorPenetration, 0) > 0 ? 'buff' : (toNumber(r.armorPenetration, 0) < 0 ? 'nerf' : 'neutral'), '抵消护甲抗性'),
      item('出血倍率', r.bleed, clean(r.bleed) || '—', bleedRating(r.bleed) > 0 ? 'buff' : (bleedRating(r.bleed) < 0 ? 'nerf' : 'neutral'), '低于1x为减益')
    ];
  }
  function armorModifiers(record) {
    var res = (record && record.resist) || {};
    function tone(v) { return v > 0 ? 'buff' : (v < 0 ? 'nerf' : 'neutral'); }
    return [
      { label: '切割抵抗', value: signed(Math.round(toNumber(res.cut, 0) * 1000) / 10) + '%', tone: tone(toNumber(res.cut, 0)), note: '' },
      { label: '钝击抵抗', value: signed(Math.round(toNumber(res.blunt, 0) * 1000) / 10) + '%', tone: tone(toNumber(res.blunt, 0)), note: '' },
      { label: '穿刺抵抗', value: signed(Math.round(toNumber(res.pierce, 0) * 1000) / 10) + '%', tone: tone(toNumber(res.pierce, 0)), note: '' }
    ];
  }

  return {
    VERSION: VERSION, KIND_LABELS: KIND_LABELS, WEAPON_SKILLS: WEAPON_SKILLS.slice(), CURATED: JSON.parse(JSON.stringify(CURATED)),
    ensureState: ensureState, resolve: resolve, normalizeRecord: normalizeRecord, makeEstimate: makeEstimate,
    totalWeight: totalWeight, totalValue: totalValue, parseInventoryEntries: parseInventoryEntries, weightForParts: weightForParts,
    carriedWeight: carriedWeight, loadoutWeight: loadoutWeight,
    weaponRecord: weaponRecord, weaponModifiers: weaponModifiers, armorModifiers: armorModifiers
  };
});
