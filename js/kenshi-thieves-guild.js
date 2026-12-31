/* =================================================================================
   KenshiThievesGuild v0.1 — local mechanics for Shinobi Thieves / Thieves' Guild towers.

   Data source: js/kenshi-shinobi-thieves.js (user-provided reference archive).
   Implemented here (verified data unless marked as a local prototype rule):
     - Membership: 10,000 Cats paid to 小偷头头 inside a Thieves' Tower. State is stored
       in 任务与声望.帮派会员.忍者小偷 = {加入, 入会时间, 已付, 办理人, 地点}; joining also
       records 阵营声望.忍者小偷 = {value:100, desc:'崇敬'}. No discrimination checks.
     - Tower beds: free for members only, never rented. Local prototype rule: reuse the
       existing local bed multipliers 床×8 / 露营床×4 (resource data gives bed names and
       counts but no recovery numbers). Ordinary beds cannot repair skeletons.
     - Training facilities: 暗杀人形模型×1, 训练模型×2, 锁匠训练盒×2. The reference gives
       no training rate/time, so this is an explicit LOCAL PROTOTYPE rule: 1 hour per use,
       event coefficient 0.5 through KenshiProgression.applyEventXp, mapped to
       暗杀 / 近战攻击 / 开锁 respectively, with the normal v3 100-point decay curve.
     - 忍者商人 tower shop: buy and sell price = floor/round(base value × 0.5); buys
       stolen goods and contraband; stock count 15 ±20%; restock every 12 hours; merchant
       cash = clamp(stock total base value / 4, 3000, 25000); stock pool = the recorded
       TOWER.stock weapon / armor / backpack lists. The two generation tables in the data
       ('shinobi gear' 100%, 'shinobi thief guild special items' 50%) do not list their
       sub-items, so the prototype draws uniformly from the recorded pool instead of
       inventing sub-lists.
     - Stolen goods marking: top-level state.赃物标记 = {物品名: 件数}; KenshiThievery adds a
       mark on a successful steal. Ordinary merchants refuse marked items; the tower shop
       (and existing 黑市/忍者商人 relations) buy them and clear the mark.
     - Guild Plastic Surgeon (v0.106): after joining (结盟 = 帮派会员.忍者小偷), talking to the
       tower's 行会整形师 allows free 整形 and 改名. Scope: 外貌 (角色详情.当前外貌), 性别
       (角色信息.性别) and 姓名 (角色信息.姓名); race/age/attributes are untouched. Local
       prototype: no Cats cost, no time advance. The surgeon's own stats/gear come from
       user-provided data (KenshiShinobiThieves.SURGEON) via KenshiCombatNpc.

   v0.108: tower floors & furniture binding. Floors/furniture come from Shinobi.TOWER.floors
   (structured furniture per floor; vague counts flagged local). Service floors and resident
   placement come from Shinobi.TOWER_PLACEMENT (local prototype, user-confirmed):
   membership + 忍者商人 shop on floor 1, training + 行会整形师 on floor 2, 床 on floor 3,
   露营床 on the top floor (4). goFloor() switches the current floor (no time/cost); each
   service action checks the player is on the matching floor.
   v0.110: residentAccess(state, relation) extends the floor binding to the general NPC
   roster/interactions: a tower resident can only be talked to, observed, stolen from,
   assassinated or attacked while the player is inside the tower AND on that resident's
   floor. Same-floor access inside the tower is the only "ok" case; no original dialogue
   tree or patrol is implied.
   Not implemented here: original floor/stairs scripts, NPC floor patrols, exact original
   floor assignment (the reference does not give one), and floor-dependent combat/dialogue.
   ================================================================================= */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(
    require('./kenshi-medical.js'), require('./kenshi-town-profiles.js'), require('./kenshi-shinobi-thieves.js'),
    require('./kenshi-progression.js'), require('./kenshi-item-meta.js'), require('./kenshi-vendor-economy.js'),
    require('./kenshi-trade-cultures.js'));
  else root.KenshiThievesGuild = factory(root.KenshiMedical, root.KenshiTownProfiles, root.KenshiShinobiThieves,
    root.KenshiProgression, root.KenshiItemMeta, root.KenshiVendorEconomy, root.KenshiTradeCultures);
})(typeof self !== 'undefined' ? self : this, function(M, P, Shinobi, Progression, ItemMeta, VendorEconomy, TradeCultures) {
  'use strict';
  var VERSION = 'thieves-guild-0.4';
  var STATE_KEY = '盗贼塔';
  var FACTION_NAME = '忍者小偷';
  var MEMBERSHIP_KEY = '帮派会员';
  var STOLEN_KEY = '赃物标记';
  var TOWER_BUILDING_NAME = '盗贼塔';

  // Local prototype rule: the reference names the beds but gives no recovery multiplier.
  var BED_MULTIPLIERS = { '床': 8, '露营床': 4 };
  // Local prototype rule: the reference gives facilities/counts but no training rate/time.
  var TRAINING_RULE = { hours: 1, coefficient: 0.5 };
  var TRAINING = [
    { id: 'assassination-dummy', name: '暗杀人形模型', count: 1, skill: '暗杀', hours: 1, coefficient: 0.5 },
    { id: 'training-dummy', name: '训练模型', count: 2, skill: '近战攻击', hours: 1, coefficient: 0.5 },
    { id: 'lockpick-box', name: '锁匠训练盒', count: 2, skill: '开锁', hours: 1, coefficient: 0.5 }
  ];
  var TRADE = (Shinobi && Shinobi.TOWER && Shinobi.TOWER.trade) || {};
  var SHOP_RULES = {
    priceMultiplier: num(TRADE.priceMultiplier, 0.5),
    restockHours: num(TRADE.restockHours, 12),
    stockBase: num(TRADE.stockCount && TRADE.stockCount.base, 15),
    stockVariancePercent: num(TRADE.stockCount && TRADE.stockCount.variancePercent, 20),
    cashMin: num(TRADE.cash && TRADE.cash.min, 3000),
    cashMax: num(TRADE.cash && TRADE.cash.max, 25000)
  };

  function clean(v) { return String(v === undefined || v === null ? '' : v).replace(/\s+/g, ' ').trim(); }
  function num(v, f) { var n = Number(v); return Number.isFinite(n) ? n : f; }
  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function isObj(v) { return !!(v && typeof v === 'object' && !Array.isArray(v)); }
  function obj(v) { return isObj(v) ? v : {}; }
  function round2(v) { return Math.round(v * 100) / 100; }
  function hash(text) { var h = 2166136261, s = String(text || ''); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function fmtAmount(v) { return v >= 0.1 ? Number(v).toFixed(2) : Number(v).toFixed(3); }
  function timeOf(state) { return state && state['角色信息'] && state['角色信息']['时间'] || ''; }
  function raceOf(state) { return state && state['角色信息'] && state['角色信息']['种族'] || ''; }
  function catsOf(state) { var n = Number(state && state['生命状态'] && state['生命状态']['开币']); return Number.isFinite(n) ? n : 0; }
  function setCats(state, value) { if (!isObj(state['生命状态'])) state['生命状态'] = {}; state['生命状态']['开币'] = round2(value); }
  function parseInventoryItem(item) {
    if (typeof item === 'string') { var idx = item.lastIndexOf(':'); if (idx > 0) return { name: item.slice(0, idx).trim(), qty: Math.max(0, parseInt(item.slice(idx + 1), 10) || 0) }; return { name: item.trim(), qty: 1 }; }
    if (item && typeof item === 'object') { var k = Object.keys(item)[0]; return { name: item.name || k || '物品', qty: Math.max(0, parseInt(item.qty || item[k] || 1, 10) || 0) }; }
    return null;
  }
  function inventoryList(state) { return state && Array.isArray(state['物品栏']) ? state['物品栏'] : []; }
  function inventoryQty(state, name) {
    return inventoryList(state).reduce(function(sum, item) { var p = parseInventoryItem(item); return sum + (p && p.name === name ? p.qty : 0); }, 0);
  }
  function addInventoryItem(state, name, qty) {
    if (!Array.isArray(state['物品栏'])) state['物品栏'] = [];
    var inv = state['物品栏'];
    for (var i = 0; i < inv.length; i++) { var p = parseInventoryItem(inv[i]); if (p && p.name === name) { inv[i] = name + ':' + (p.qty + qty); return true; } }
    if (inv.length >= 20) return false;
    inv.push(name + ':' + qty); return true;
  }
  function removeInventoryItem(state, name, qty) {
    var inv = state && Array.isArray(state['物品栏']) ? state['物品栏'] : [];
    for (var i = 0; i < inv.length; i++) { var p = parseInventoryItem(inv[i]); if (p && p.name === name) { if (p.qty < qty) return false; var left = p.qty - qty; if (left > 0) inv[i] = name + ':' + left; else inv.splice(i, 1); return true; } }
    return false;
  }
  function validQty(qty) { var n = Number(qty); return Number.isFinite(n) && n >= 1 && Math.floor(n) === n ? n : null; }

  // ---- membership ---------------------------------------------------------------
  function membershipFee() { return num(Shinobi && Shinobi.MEMBERSHIP && Shinobi.MEMBERSHIP.fee, 0); }
  function membershipOf(state) {
    var group = obj(obj(state && state['任务与声望'])[MEMBERSHIP_KEY]);
    var entry = group[FACTION_NAME];
    return isObj(entry) && entry['加入'] === true ? entry : null;
  }
  function isMember(state) { return !!membershipOf(state); }

  // ---- building / tower context -------------------------------------------------
  function towerContext(state) {
    if (!P || typeof P.resolve !== 'function') return null;
    var ctx = P.resolve(state);
    var scene = state && state['场景状态'];
    var roomName = scene && scene['当前建筑'];
    if (!roomName) return null;
    var building = null;
    (ctx.buildings || []).forEach(function(b) { if (b && b.name === roomName) building = b; });
    if (!building || building.kind !== 'thieves-guild') return null;
    return { ctx: ctx, building: building, townName: clean(ctx.townName) || '未知地点' };
  }
  function isInTower(state) { return !!towerContext(state); }

  // ---- tower floors / furniture (v0.108, local prototype placement) -----------------
  function floorList() {
    var src = Shinobi && Shinobi.TOWER && Array.isArray(Shinobi.TOWER.floors) ? Shinobi.TOWER.floors : [];
    return src.map(function(f) {
      return {
        level: Number(f.level), label: clean(f.label) || ('第' + f.level + '层'),
        features: Array.isArray(f.features) ? f.features.slice() : [],
        furniture: (Array.isArray(f.furniture) ? f.furniture : []).map(function(x) {
          return {
            id: clean(x.id), name: clean(x.name), kind: clean(x.kind), count: Math.max(0, Math.floor(num(x.count, 0))),
            skill: clean(x.skill), countBasis: clean(x.countBasis), countNote: clean(x.countNote)
          };
        })
      };
    });
  }
  function serviceFloors() {
    var p = Shinobi && Shinobi.TOWER_PLACEMENT && Shinobi.TOWER_PLACEMENT.serviceFloors || {};
    var list = floorList();
    var levels = list.map(function(f) { return f.level; });
    function has(level) { return levels.indexOf(Number(level)) !== -1; }
    function withKind(kind, name) {
      for (var i = 0; i < list.length; i++) {
        if (list[i].furniture.some(function(x) { return x.kind === kind && (name === undefined || x.name === name); })) return list[i].level;
      }
      return null;
    }
    function pick(key, fallbackLevel, dynamicLevel) {
      if (has(p[key])) return Number(p[key]);
      if (dynamicLevel !== null && dynamicLevel !== undefined) return dynamicLevel;
      return has(fallbackLevel) ? fallbackLevel : fallbackLevel;
    }
    return {
      membership: pick('membership', 1, null),
      shop: pick('shop', 1, null),
      training: pick('training', 2, withKind('training')),
      bed: pick('bed', 3, withKind('bed', '床')),
      campBed: pick('campBed', 4, withKind('camp-bed')),
      surgery: pick('surgery', 2, null)
    };
  }
  function floorLabel(level) {
    var list = floorList();
    for (var i = 0; i < list.length; i++) if (list[i].level === Number(level)) return list[i].label;
    return '第' + Number(level) + '层';
  }
  function currentFloor(state) {
    var tc = towerContext(state);
    var list = floorList();
    if (!tc || !list.length) return null;
    var d = state && state[STATE_KEY];
    var rec = isObj(d) && isObj(d['城镇']) ? d['城镇'][tc.townName] : null;
    var level = rec ? Number(rec['当前楼层']) : NaN;
    if (Number.isFinite(level) && list.some(function(f) { return f.level === level; })) return level;
    return list[0].level;
  }
  function resolveFloorTarget(target, current) {
    var list = floorList();
    var levels = list.map(function(f) { return f.level; });
    if (target === 'up' || target === 'next' || target === '上楼' || target === '上一层') {
      var i = levels.indexOf(current);
      if (i < 0 || i >= levels.length - 1) return { error: 'boundary', message: '已经是顶楼，无法再上楼。' };
      return { level: levels[i + 1] };
    }
    if (target === 'down' || target === 'prev' || target === '下楼' || target === '下一层') {
      var j = levels.indexOf(current);
      if (j <= 0) return { error: 'boundary', message: '已经是第一层，无法再下楼。' };
      return { level: levels[j - 1] };
    }
    var key = clean(target);
    var n = Number(key);
    if (Number.isFinite(n) && Math.floor(n) === n) return levels.indexOf(n) !== -1 ? { level: n } : { error: 'floor', message: '盗贼塔没有这一层。' };
    for (var k = 0; k < list.length; k++) if (list[k].label === key) return { level: list[k].level };
    return { error: 'floor', message: '无法识别要前往的楼层。' };
  }
  /** Switch the current tower floor (target: 'up' | 'down' | level number | floor label).
   *  Local prototype: no time advance, no cost. Stored in 盗贼塔.城镇.<城镇>.当前楼层. */
  function goFloor(inputState, target) {
    var out = clone(inputState || {});
    var tc = towerContext(out);
    if (!tc) return { ok: false, reason: 'not-tower', message: '要先进入盗贼塔才能上下楼。' };
    var current = currentFloor(out);
    var resolved = resolveFloorTarget(target, current);
    if (resolved.error) return { ok: false, reason: resolved.error, message: resolved.message, currentFloor: current, currentLabel: floorLabel(current) };
    if (resolved.level === current) return { ok: true, state: out, changed: false, floor: { level: current, label: floorLabel(current) }, message: '你已经在' + floorLabel(current) + '。' };
    var rec = ensureTowerRecord(out, tc.townName);
    rec['当前楼层'] = resolved.level;
    var label = floorLabel(resolved.level);
    return { ok: true, state: out, changed: true, floor: { level: resolved.level, label: label }, message: '来到盗贼塔的' + label + '（本地原型楼层切换，不推进时间）。' };
  }
  /** Called when entering the tower: always start on the entry floor (membership floor). */
  function resetFloor(inputState) {
    var out = clone(inputState || {});
    var tc = towerContext(out);
    if (!tc) return { ok: false, state: out, changed: false };
    var rec = ensureTowerRecord(out, tc.townName);
    var entry = serviceFloors().membership || 1;
    var changed = rec['当前楼层'] !== entry;
    rec['当前楼层'] = entry;
    return { ok: true, state: out, changed: changed, floor: { level: entry, label: floorLabel(entry) } };
  }
  function towerResidentsInState(state, tc) {
    var rels = state && Array.isArray(state['人际关系']) ? state['人际关系'] : [];
    var pid = tc && tc.ctx && tc.ctx.place && tc.ctx.place.id;
    var levels = floorList().map(function(f) { return f.level; });
    var out = [];
    rels.forEach(function(r) {
      if (!r || typeof r !== 'object') return;
      var meta = r['本地生成'];
      if (!meta || meta['种类'] !== 'tower') return;
      if (pid ? meta['城镇'] !== pid : meta['城镇名'] !== tc.townName) return;
      var level = Number(meta['楼层']);
      var valid = Number.isFinite(level) && levels.indexOf(level) !== -1;
      out.push({
        name: clean(r['姓名']), roleId: clean(meta['角色'] || r['类型']), roleLabel: clean(r['关系类型'] || meta['角色'] || r['类型']),
        floor: valid ? level : null, floorLabel: valid ? clean(meta['楼层名称']) || floorLabel(level) : '',
        furniture: meta['家具'] || null, furnitureName: clean(meta['家具名称'] || r['家具'] || ''),
        spot: clean(meta['站位'] || ''), placementLocalPrototype: meta['楼层分配'] === '本地原型'
      });
    });
    return out;
  }
  /** Read-only floor view: floors + furniture, current floor, and residents grouped by floor. */
  function floorView(state) {
    var tc = towerContext(state);
    if (!tc) return { ok: false, reason: 'not-tower', message: '当前不在盗贼塔内。', floors: [], current: null, members: [] };
    var levels = floorList(), currentLevel = currentFloor(state);
    var members = towerResidentsInState(state, tc);
    var currentView = null;
    var floors = levels.map(function(f) {
      var item = {
        level: f.level, label: f.label, features: f.features, furniture: f.furniture, isCurrent: f.level === currentLevel,
        residents: members.filter(function(m) { return m.floor === f.level; }),
        unassignedResidents: f.level === currentLevel ? members.filter(function(m) { return m.floor === null; }) : []
      };
      if (item.isCurrent) currentView = item;
      return item;
    });
    if (!currentView && floors.length) currentView = floors[0];
    return {
      ok: true, inTower: true, townName: tc.townName, current: currentView, floors: floors, members: members,
      serviceFloors: serviceFloors(), localPrototype: true,
      localPrototypeNote: '楼层家具数量（模糊处）与驻塔人物的楼层/家具分配为本地原型规则；资料只给出楼层与设施。'
    };
  }

  // ---- tower resident floor access (v0.110) -----------------------------------------
  // Tower residents are bound to a floor (local prototype placement). In the general
  // location roster and NPC actions they can only be interacted with while the player is
  // inside the tower AND on the same floor. Non-tower relations are never blocked.
  function residentMeta(relation) {
    if (!relation || typeof relation !== 'object') return null;
    var meta = relation['本地生成'];
    if (!meta || typeof meta !== 'object' || meta['种类'] !== 'tower') return null;
    var level = Number(meta['楼层']);
    var valid = Number.isFinite(level) && floorList().some(function(f) { return f.level === level; });
    return {
      floor: valid ? level : null,
      floorLabel: valid ? (clean(meta['楼层名称']) || floorLabel(level)) : '',
      furniture: meta['家具'] || null,
      furnitureName: clean(meta['家具名称'] || relation['家具'] || ''),
      spot: clean(meta['站位'] || ''),
      placementLocalPrototype: meta['楼层分配'] === '本地原型'
    };
  }
  function residentSpotText(meta) {
    if (!meta) return '';
    if (meta.spot && meta.floorLabel && meta.spot.indexOf(meta.floorLabel) === 0) return meta.spot;
    return (meta.floorLabel || '') + (meta.spot || meta.furnitureName || '');
  }
  /** Can the player interact with this relation right now?
   *  Non-tower relations: {ok:true, resident:false}.
   *  Tower residents: ok only when inside the tower on the resident's floor;
   *  outside the tower => reason 'not-tower'; other floor => reason 'floor'. */
  function residentAccess(state, relation) {
    var meta = residentMeta(relation);
    if (!meta) return { ok: true, resident: false, reason: null, message: '' };
    var name = clean(relation && relation['姓名']) || '这名人物';
    var tc = towerContext(state);
    var cf = tc ? currentFloor(state) : null;
    var base = {
      resident: true, inTower: !!tc, floor: meta.floor, floorLabel: meta.floorLabel,
      furniture: meta.furniture, furnitureName: meta.furnitureName, spot: meta.spot,
      placementLocalPrototype: meta.placementLocalPrototype,
      currentFloor: cf, currentFloorLabel: cf === null ? '' : floorLabel(cf)
    };
    var where = '盗贼塔' + residentSpotText(meta);
    if (!tc) return Object.assign(base, { ok: false, reason: 'not-tower', message: name + '在' + where + '（本地原型楼层/家具分配）；请先进入盗贼塔。' });
    if (meta.floor === null) return Object.assign(base, { ok: true, reason: null, message: '' });
    if (cf !== meta.floor) return Object.assign(base, { ok: false, reason: 'floor', message: name + '在' + where + '（本地原型楼层/家具分配）；请先到' + meta.floorLabel + '再与他互动（当前在' + floorLabel(cf) + '）。' });
    return Object.assign(base, { ok: true, reason: null, message: '' });
  }

  // ---- Guild Plastic Surgeon: free surgery + rename for allied members (v0.106) ----
  // 结盟 uses the existing Shinobi Thieves membership (join also sets 阵营声望.忍者小偷 崇敬).
  // Scope is limited to 角色信息.姓名 / 角色信息.性别 / 角色详情.当前外貌. Local prototype: free,
  // no time advance, race/age/attributes untouched.
  var NAME_MAX = 24;
  var APPEARANCE_MAX = 200;
  function surgeonRelation(state) {
    var rels = state && Array.isArray(state['人际关系']) ? state['人际关系'] : [];
    for (var i = 0; i < rels.length; i++) {
      var r = rels[i];
      if (!r || r['类型'] !== 'surgeon_guild') continue;
      var meta = r['本地生成'];
      if (!meta || meta['种类'] === 'tower') return r;
    }
    return null;
  }
  function surgeryView(state) {
    var tc = towerContext(state);
    var allied = isMember(state);
    var surgeon = surgeonRelation(state);
    var info = obj(state && state['角色信息']);
    var detail = obj(state && state['角色详情']);
    var sf = serviceFloors().surgery;
    var cf = tc ? currentFloor(state) : null;
    var onFloor = !!tc && cf === sf;
    return {
      ok: !!(tc && allied && surgeon && onFloor), inTower: !!tc, allied: allied, member: allied,
      onFloor: onFloor, floor: sf, currentFloor: cf,
      surgeon: surgeon ? { name: clean(surgeon['姓名']), roleLabel: '行会整形师', relationType: clean(surgeon['关系类型']) } : null,
      current: { name: clean(info['姓名']), gender: clean(info['性别']), looks: clean(detail['当前外貌']) },
      free: true, scope: ['外貌', '性别', '姓名'], localPrototype: true
    };
  }
  function reshape(inputState, changes) {
    changes = changes || {};
    var out = clone(inputState || {});
    if (!towerContext(out)) return { ok: false, reason: 'not-tower', message: '要先进入盗贼塔，才能与整形外科医生行会对话。' };
    if (!isMember(out)) return { ok: false, reason: 'not-member', message: '未与忍者小偷结盟时不能获取整形外科医生行会的服务；请先入会。' };
    if (!surgeonRelation(out)) return { ok: false, reason: 'no-surgeon', message: '塔内的整形外科医生行会尚未生成，无法对话。' };
    var sf = serviceFloors().surgery;
    if (currentFloor(out) !== sf) return { ok: false, reason: 'floor', message: '行会整形师在' + floorLabel(sf) + '训练区旁；请先到' + floorLabel(sf) + '再与他对话（当前在' + floorLabel(currentFloor(out)) + '）。' };
    if (!isObj(out['角色信息'])) out['角色信息'] = {};
    var info = out['角色信息'];
    var changed = [];
    if (changes.name !== undefined && changes.name !== null) {
      var newName = clean(changes.name);
      if (!newName) return { ok: false, reason: 'name-empty', message: '新姓名不能为空。' };
      if (Array.from(newName).length > NAME_MAX) return { ok: false, reason: 'name-long', message: '新姓名过长（最多 ' + NAME_MAX + ' 个字符）。' };
      if (newName !== clean(info['姓名'])) { info['姓名'] = newName; changed.push('姓名'); }
    }
    if (changes.gender !== undefined && changes.gender !== null) {
      var newGender = clean(changes.gender);
      if (newGender !== '男' && newGender !== '女') return { ok: false, reason: 'gender', message: '性别只能选择「男」或「女」。' };
      if (newGender !== clean(info['性别'])) { info['性别'] = newGender; changed.push('性别'); }
    }
    if (changes.looks !== undefined && changes.looks !== null) {
      var newLooks = clean(changes.looks);
      if (Array.from(newLooks).length > APPEARANCE_MAX) return { ok: false, reason: 'looks-long', message: '外貌描述过长（最多 ' + APPEARANCE_MAX + ' 个字符）。' };
      if (!isObj(out['角色详情'])) out['角色详情'] = {};
      if (newLooks !== clean(out['角色详情']['当前外貌'])) { out['角色详情']['当前外貌'] = newLooks; changed.push('外貌'); }
    }
    if (!changed.length) return { ok: false, reason: 'no-change', message: '外貌、性别和姓名都没有变化，行会整形师没有动手。' };
    return {
      ok: true, state: out, changed: changed, free: true,
      message: '行会整形师免费为你完成了' + changed.join('、') + '（改造范围：外貌与性别，另可改名；本地原型不推进时间，不改变种族、年龄与属性）。'
    };
  }

  function join(inputState) {
    var out = clone(inputState || {});
    var tc = towerContext(out);
    if (!tc) return { ok: false, reason: 'not-tower', message: '要先进入盗贼塔，才能向小偷头头缴纳会费入会。' };
    if (isMember(out)) return { ok: false, reason: 'already-member', message: '你已经是忍者小偷的会员，无需重复缴纳会费。' };
    var mf = serviceFloors().membership;
    if (currentFloor(out) !== mf) return { ok: false, reason: 'floor', message: '小偷头头在' + floorLabel(mf) + '入口；请先到' + floorLabel(mf) + '办理入会（当前在' + floorLabel(currentFloor(out)) + '）。' };
    var fee = membershipFee();
    var cats = catsOf(out);
    if (cats < fee) return { ok: false, reason: 'cats', message: '开币不足：加入忍者小偷需要 ' + fee + ' 开币，当前只有 ' + cats + ' 开币。' };
    setCats(out, cats - fee);
    out['任务与声望'] = obj(out['任务与声望']);
    out['任务与声望'][MEMBERSHIP_KEY] = obj(out['任务与声望'][MEMBERSHIP_KEY]);
    out['任务与声望'][MEMBERSHIP_KEY][FACTION_NAME] = {
      '加入': true, '入会时间': timeOf(out), '已付': fee,
      '办理人': (Shinobi && Shinobi.MEMBERSHIP && Shinobi.MEMBERSHIP.joinedBy) || '小偷头头', '地点': tc.townName
    };
    out['任务与声望']['阵营声望'] = obj(out['任务与声望']['阵营声望']);
    out['任务与声望']['阵营声望'][FACTION_NAME] = { value: 100, desc: '崇敬' };
    return {
      ok: true, state: out, fee: fee, townName: tc.townName,
      message: '已向小偷头头缴纳 ' + fee + ' 开币加入忍者小偷（阵营声望记为崇敬）。你现在可以免费使用盗贼塔的床与训练设施，接受忍者商人的服务，也可以找行会整形师免费整形、改变性别与改名。'
    };
  }

  // ---- free beds ------------------------------------------------------------------
  function bedOptions() {
    var names = (Shinobi && Shinobi.TOWER && Shinobi.TOWER.services && Shinobi.TOWER.services.beds) || [];
    return names.map(function(type) { return { type: type, multiplier: num(BED_MULTIPLIERS[type], 1), free: true }; });
  }
  function sleepInTower(inputState, bedType) {
    var out = clone(inputState || {});
    var tc = towerContext(out);
    if (!tc) return { ok: false, reason: 'not-tower', message: '要先进入盗贼塔才能使用塔内的床。' };
    if (!isMember(out)) return { ok: false, reason: 'not-member', message: '盗贼塔的床只对忍者小偷会员开放；未与忍者小偷结盟时不能使用，需先缴纳 ' + membershipFee() + ' 开币入会。' };
    var type = clean(bedType);
    var option = bedOptions().filter(function(b) { return b.type === type; })[0];
    if (!option) return { ok: false, reason: 'bed-type', message: '盗贼塔里没有这种床位。' };
    var bedFloor = type === '床' ? serviceFloors().bed : (type === '露营床' ? serviceFloors().campBed : null);
    if (bedFloor !== null && currentFloor(out) !== bedFloor) return { ok: false, reason: 'floor', message: type + '在' + floorLabel(bedFloor) + '；请先到' + floorLabel(bedFloor) + '再休息（当前在' + floorLabel(currentFloor(out)) + '）。' };
    if (raceOf(out) === '骨人') return { ok: false, reason: 'skeleton-bed', message: '塔内的床和露营床都是普通床，无法修复骨人；骨人需要骨人修理床。' };
    var next = M.sleepHours(out, 1, option.multiplier, false);
    if (!next) return { ok: false, reason: 'time', message: '时间格式无法识别，无法在塔内休息。' };
    return {
      ok: true, state: next, bedType: type, multiplier: option.multiplier,
      message: '在盗贼塔的' + type + '上睡了1小时（会员免费，恢复倍率×' + option.multiplier + '；本地原型沿用普通床/露营床倍率），时间前进1小时。'
    };
  }

  // ---- training facilities ---------------------------------------------------------
  function trainingOptions() {
    return TRAINING.map(function(t) { return { id: t.id, name: t.name, count: t.count, skill: t.skill, hours: t.hours, coefficient: t.coefficient, localPrototype: true }; });
  }
  function trainFacility(inputState, facilityId) {
    var out = clone(inputState || {});
    var tc = towerContext(out);
    if (!tc) return { ok: false, reason: 'not-tower', message: '要先进入盗贼塔才能使用训练设施。' };
    if (!isMember(out)) return { ok: false, reason: 'not-member', message: '盗贼塔的训练设施只对忍者小偷会员开放；未与忍者小偷结盟时不能使用。' };
    var key = clean(facilityId);
    var def = TRAINING.filter(function(t) { return t.id === key || t.name === key; })[0];
    if (!def) return { ok: false, reason: 'facility', message: '盗贼塔里没有这种训练设施。' };
    var tf = serviceFloors().training;
    if (currentFloor(out) !== tf) return { ok: false, reason: 'floor', message: '训练设施都在' + floorLabel(tf) + '；请先到' + floorLabel(tf) + '再训练（当前在' + floorLabel(currentFloor(out)) + '）。' };
    var advanced = M.advanceClock(out, def.hours * 60);
    if (!advanced) return { ok: false, reason: 'time', message: '时间格式无法识别，无法推进训练时间。' };
    var settled = M.applyTimePassage(out, advanced, { bedMultiplier: 1, inBed: false });
    if (M.syncVitals) settled = M.syncVitals(settled);
    var xp = Progression.applyEventXp(settled, def.skill, def.coefficient, {});
    if (!xp || !xp.ok || !xp.state) return { ok: false, reason: 'xp', message: '技能经验结算失败。' };
    var next = xp.state; next.timeSettled = true;
    var amount = xp.awards && xp.awards[0] ? num(xp.awards[0].amount, 0) : 0;
    var message = '在盗贼塔的' + def.name + '上训练了' + def.hours + '小时：' + def.skill + ' +' + fmtAmount(amount) +
      '（本地简化训练规则：每次' + def.hours + '小时、事件系数' + def.coefficient + '，资料未提供原版训练速率），时间前进' + def.hours + '小时。';
    if (xp.levelUps && xp.levelUps.length) message += ' 升级：' + xp.levelUps.map(function(u) { return u.skill + ' ' + u.from + '→' + u.to; }).join('、') + '。';
    return { ok: true, state: next, facility: def, awards: xp.awards || [], levelUps: xp.levelUps || [], advancedMinutes: def.hours * 60, message: message };
  }

  // ---- stolen goods marks ----------------------------------------------------------
  function stolenCount(state, name) {
    var marks = state && state[STOLEN_KEY];
    return isObj(marks) ? Math.max(0, Math.floor(num(marks[clean(name)], 0))) : 0;
  }
  function reduceStolen(state, name, qty) {
    if (!state || !isObj(state[STOLEN_KEY])) return;
    var key = clean(name), marks = state[STOLEN_KEY];
    var left = Math.max(0, Math.floor(num(marks[key], 0)) - Math.max(0, Math.floor(num(qty, 0))));
    if (left > 0) marks[key] = left; else delete marks[key];
  }
  function isContraband(state, name) {
    try {
      if (!TradeCultures || typeof TradeCultures.resolveContext !== 'function') return false;
      var ctx = TradeCultures.resolveContext(state);
      var c = TradeCultures.contrabandFor(ctx, name);
      return !!(c && c.listed === true);
    } catch (e) { return false; }
  }

  // ---- tower shop (忍者商人) ---------------------------------------------------------
  function towerPool() {
    var stock = (Shinobi && Shinobi.TOWER && Shinobi.TOWER.stock) || {};
    var out = [], seen = {};
    [].concat(stock.weapons || [], stock.armors || [], stock.backpacks || []).forEach(function(name) {
      var key = clean(name);
      if (key && !seen[key]) { seen[key] = true; out.push(key); }
    });
    return out;
  }
  function baseValue(state, name) {
    try {
      var r = ItemMeta && typeof ItemMeta.resolve === 'function' ? ItemMeta.resolve(state || {}, name) : null;
      var v = r ? Number(r.value) : NaN;
      return Number.isFinite(v) && v > 0 ? v : null;
    } catch (e) { return null; }
  }
  function buyPrice(state, name) {
    var b = baseValue(state, name);
    return b === null ? null : Math.max(1, Math.round(b * SHOP_RULES.priceMultiplier));
  }
  function sellPrice(state, name) {
    var b = baseValue(state, name);
    return b === null ? null : Math.max(1, Math.floor(b * SHOP_RULES.priceMultiplier));
  }
  function ensureTowerRecord(state, townName) {
    var d = state[STATE_KEY];
    if (!isObj(d)) d = state[STATE_KEY] = {};
    if (!d['版本']) d['版本'] = 1;
    if (!isObj(d['城镇'])) d['城镇'] = {};
    var rec = d['城镇'][townName];
    if (!isObj(rec)) rec = d['城镇'][townName] = {};
    return rec;
  }
  function buildShop(state, townName, cycle, seedExtra) {
    var rng = VendorEconomy.rng(hash('thieves-shop|' + townName + '|' + cycle + '|' + (seedExtra || '')));
    var total = VendorEconomy.rollTotal(SHOP_RULES.stockBase, rng);
    var pool = towerPool();
    var order = pool.map(function(name) { return { name: name, roll: rng() }; });
    order.sort(function(a, b) { return a.roll - b.roll || String(a.name).localeCompare(String(b.name), 'zh-CN'); });
    var stock = {};
    for (var i = 0; i < total && order.length; i++) {
      var name = order[i % order.length].name;
      stock[name] = num(stock[name], 0) + 1;
    }
    var value = 0;
    Object.keys(stock).forEach(function(n) { var b = baseValue(state, n); value += stock[n] * (b || 0); });
    var cash = VendorEconomy.stockValueCash(value);
    var now = M.parseTimeMinutes(timeOf(state));
    return {
      '版本': 1, '库存': stock, '开币': cash, '生成规则': 'thieves-guild-v1',
      '库存基数': SHOP_RULES.stockBase, '刷新间隔小时': SHOP_RULES.restockHours, '价格倍率': SHOP_RULES.priceMultiplier,
      '上次补货': now, '下次补货': now === null ? null : now + SHOP_RULES.restockHours * 60, '补货次数': cycle
    };
  }
  function shopOf(state, townName) {
    var d = state && state[STATE_KEY];
    var rec = isObj(d) && isObj(d['城镇']) ? d['城镇'][townName] : null;
    var shop = rec && rec['商店'];
    return isObj(shop) && isObj(shop['库存']) ? shop : null;
  }
  function restockShop(inputState, options) {
    options = options || {};
    var out = clone(inputState || {});
    var tc = towerContext(out);
    if (!tc) return { ok: false, reason: 'not-tower', message: '当前不在盗贼塔内。', state: out };
    var townName = tc.townName;
    var rec = ensureTowerRecord(out, townName);
    var shop = rec['商店'];
    if (!isObj(shop) || !isObj(shop['库存'])) {
      rec['商店'] = buildShop(out, townName, 0, 'init');
      return { ok: true, state: out, restocked: true, created: true, message: '忍者商人的货架已就绪。' };
    }
    var now = M.parseTimeMinutes(timeOf(out));
    var next = shop['下次补货'];
    var due = now !== null && next !== null && next !== undefined && now >= Number(next);
    if (!due && options.force !== true) {
      return { ok: true, state: out, restocked: false, message: '忍者商人的货架尚未到补货时间（每 ' + SHOP_RULES.restockHours + ' 小时补货一次）。' };
    }
    var count = Math.max(0, Math.floor(num(shop['补货次数'], 0))) + 1;
    rec['商店'] = buildShop(out, townName, count, 'restock|' + (now === null ? 'notime' : now));
    return { ok: true, state: out, restocked: true, created: false, message: '忍者商人已补货（第 ' + count + ' 次）：按 ' + SHOP_RULES.restockHours + ' 小时周期重新生成库存与开币。' };
  }
  /** Entering the tower calls this: create the shop on first visit, restock when due. Pure. */
  function syncTower(inputState) {
    var out = clone(inputState || {});
    var tc = towerContext(out);
    if (!tc) return { ok: false, reason: 'not-tower', message: '当前不在盗贼塔内。', state: out };
    var townName = tc.townName;
    var rec = ensureTowerRecord(out, townName);
    if (!isObj(rec['商店']) || !isObj(rec['商店']['库存'])) {
      var createRes = restockShop(out, {});
      return { ok: true, state: createRes.state, created: true, restocked: true, townName: townName, message: '忍者商人的货架已就绪。' };
    }
    var res = restockShop(out, {});
    if (!res.ok) return res;
    return { ok: true, state: res.state, created: false, restocked: !!res.restocked, townName: townName, message: res.message };
  }
  function shopView(state) {
    var tc = towerContext(state);
    if (!tc) return { ok: false, reason: 'not-tower', message: '当前不在盗贼塔内。', onFloor: false, floor: serviceFloors().shop, currentFloor: null };
    var shop = shopOf(state, tc.townName);
    if (!shop) { var cfNo = currentFloor(state), sfNo = serviceFloors().shop; return { ok: false, reason: 'no-shop', message: '盗贼塔的忍者商人货架尚未初始化（进入盗贼塔时自动生成）。', floor: sfNo, currentFloor: cfNo, onFloor: cfNo === sfNo }; }
    var cats = catsOf(state), invLen = inventoryList(state).length;
    var stock = [];
    Object.keys(shop['库存'] || {}).forEach(function(name) {
      var qty = Math.max(0, Math.floor(num(shop['库存'][name], 0)));
      if (!qty) return;
      var price = buyPrice(state, name);
      if (price === null) return;
      var hasRoom = inventoryQty(state, name) > 0 || invLen < 20;
      stock.push({
        name: name, qty: qty, price: price, baseValue: baseValue(state, name),
        canBuy: cats >= price && hasRoom, blockedReason: !hasRoom ? 'full' : (cats < price ? 'poor' : '')
      });
    });
    stock.sort(function(a, b) { return String(a.name).localeCompare(String(b.name), 'zh-CN'); });
    var offers = [];
    inventoryList(state).forEach(function(raw) {
      var p = parseInventoryItem(raw);
      if (!p || !(p.qty > 0)) return;
      var price = sellPrice(state, p.name);
      var cash = num(shop['开币'], 0);
      var stolen = Math.min(p.qty, stolenCount(state, p.name));
      var canSell = price !== null && price > 0 && cash >= price;
      offers.push({
        name: p.name, qty: p.qty, unitPrice: price, baseValue: baseValue(state, p.name),
        stolen: stolen, contraband: isContraband(state, p.name), canSell: canSell,
        blockedReason: price === null ? 'no-value' : (cash < price ? 'merchant-cash' : '')
      });
    });
    var now = M.parseTimeMinutes(timeOf(state));
    var next = shop['下次补货'];
    var due = now !== null && next !== null && next !== undefined && now >= Number(next);
    var sf = serviceFloors().shop, cf = currentFloor(state);
    return {
      ok: true, townName: tc.townName, name: '忍者商人', cash: num(shop['开币'], 0), playerCats: cats,
      stock: stock, offers: offers, restockHours: SHOP_RULES.restockHours, nextRestock: next === null || next === undefined ? null : Number(next),
      restockDue: due, priceMultiplier: SHOP_RULES.priceMultiplier, restockCount: Math.floor(num(shop['补货次数'], 0)),
      member: isMember(state), floor: sf, currentFloor: cf, onFloor: cf === sf
    };
  }
  function buyItem(inputState, name, qty) {
    var q = validQty(qty === undefined ? 1 : qty);
    if (!q) return { ok: false, reason: 'bad-qty', message: '购买数量必须是正整数。' };
    var key = clean(name);
    var out = clone(inputState || {});
    if (!towerContext(out)) return { ok: false, reason: 'not-tower', message: '要先进入盗贼塔才能向忍者商人购买物品。' };
    if (!isMember(out)) return { ok: false, reason: 'not-member', message: '未与忍者小偷结盟时不能获取忍者商人的服务；请先入会。' };
    var sf = serviceFloors().shop;
    if (currentFloor(out) !== sf) return { ok: false, reason: 'floor', message: '忍者商人在' + floorLabel(sf) + '桌旁；请先到' + floorLabel(sf) + '再交易（当前在' + floorLabel(currentFloor(out)) + '）。' };
    var synced = syncTower(out); if (synced.ok) out = synced.state;
    var tc = towerContext(out), shop = shopOf(out, tc.townName);
    if (!shop) return { ok: false, reason: 'no-shop', message: '忍者商人的货架尚未就绪。' };
    var held = Math.floor(num(shop['库存'][key], 0));
    if (!Object.prototype.hasOwnProperty.call(shop['库存'], key) || held < q) return { ok: false, reason: 'stock', message: '忍者商人没有这么多「' + key + '」现货。' };
    var price = buyPrice(out, key);
    if (price === null) return { ok: false, reason: 'no-value', message: '这件商品没有可用的本地基准价值。' };
    var total = price * q, cats = catsOf(out);
    if (cats < total) return { ok: false, reason: 'cats', message: '开币不足：需要 ' + total + '，只有 ' + cats + ' 开币。' };
    if (inventoryQty(out, key) <= 0 && inventoryList(out).length >= 20) return { ok: false, reason: 'full', message: '行囊已满（最多20种物品），无法放入新的商品。' };
    if (!addInventoryItem(out, key, q)) return { ok: false, reason: 'full', message: '行囊已满，无法买入。' };
    shop['库存'][key] = held - q; if (shop['库存'][key] <= 0) delete shop['库存'][key];
    shop['开币'] = round2(num(shop['开币'], 0) + total);
    setCats(out, cats - total);
    return {
      ok: true, state: out, item: key, qty: q, unitPrice: price, total: total,
      message: '从忍者商人处买入「' + key + '」×' + q + '，支付 ' + total + ' 开币（基准价×' + Math.round(SHOP_RULES.priceMultiplier * 100) + '%）。'
    };
  }
  function sellItem(inputState, name, qty) {
    var q = validQty(qty === undefined ? 1 : qty);
    if (!q) return { ok: false, reason: 'bad-qty', message: '出售数量必须是正整数。' };
    var key = clean(name);
    var out = clone(inputState || {});
    if (!towerContext(out)) return { ok: false, reason: 'not-tower', message: '要先进入盗贼塔才能向忍者商人出售物品。' };
    if (!isMember(out)) return { ok: false, reason: 'not-member', message: '未与忍者小偷结盟时不能获取忍者商人的服务；请先入会。' };
    var sf = serviceFloors().shop;
    if (currentFloor(out) !== sf) return { ok: false, reason: 'floor', message: '忍者商人在' + floorLabel(sf) + '桌旁；请先到' + floorLabel(sf) + '再交易（当前在' + floorLabel(currentFloor(out)) + '）。' };
    var synced = syncTower(out); if (synced.ok) out = synced.state;
    var tc = towerContext(out), shop = shopOf(out, tc.townName);
    if (!shop) return { ok: false, reason: 'no-shop', message: '忍者商人的货架尚未就绪。' };
    if (inventoryQty(out, key) < q) return { ok: false, reason: 'inventory', message: '行囊里的「' + key + '」不够 ' + q + ' 件。' };
    var price = sellPrice(out, key);
    if (price === null) return { ok: false, reason: 'no-value', message: '这件物品没有可用的本地基准价值。' };
    var total = price * q, cash = num(shop['开币'], 0);
    if (cash < total) return { ok: false, reason: 'merchant-cash', message: '忍者商人开币不足：最多能收 ' + Math.floor(cash / price) + ' 件，需 ' + total + '，只有 ' + cash + '。' };
    if (!removeInventoryItem(out, key, q)) return { ok: false, reason: 'inventory', message: '行囊里找不到足够的「' + key + '」。' };
    var wasStolen = stolenCount(out, key) > 0, wasContraband = isContraband(out, key);
    reduceStolen(out, key, q);
    setCats(out, catsOf(out) + total);
    shop['开币'] = round2(cash - total);
    shop['库存'][key] = Math.floor(num(shop['库存'][key], 0)) + q;
    var tags = [];
    if (wasStolen) tags.push('含赃物，已销赃去标记');
    if (wasContraband) tags.push('违禁品照收');
    return {
      ok: true, state: out, item: key, qty: q, unitPrice: price, total: total,
      message: '向忍者商人卖出「' + key + '」×' + q + '，获得 ' + total + ' 开币（基准价×' + Math.round(SHOP_RULES.priceMultiplier * 100) + '%' + (tags.length ? '；' + tags.join('、') : '') + '）。'
    };
  }

  return {
    VERSION: VERSION, STATE_KEY: STATE_KEY, FACTION_NAME: FACTION_NAME, MEMBERSHIP_KEY: MEMBERSHIP_KEY, STOLEN_KEY: STOLEN_KEY,
    TOWER_BUILDING_NAME: TOWER_BUILDING_NAME, BED_MULTIPLIERS: clone(BED_MULTIPLIERS), TRAINING_RULE: clone(TRAINING_RULE),
    TRAINING: clone(TRAINING), SHOP_RULES: clone(SHOP_RULES),
    membershipFee: membershipFee, membershipOf: membershipOf, isMember: isMember, towerContext: towerContext, isInTower: isInTower,
    floorList: floorList, serviceFloors: serviceFloors, floorLabel: floorLabel, currentFloor: currentFloor,
    goFloor: goFloor, resetFloor: resetFloor, floorView: floorView, residentAccess: residentAccess,
    join: join, bedOptions: bedOptions, sleepInTower: sleepInTower, trainingOptions: trainingOptions, trainFacility: trainFacility,
    NAME_MAX: NAME_MAX, APPEARANCE_MAX: APPEARANCE_MAX, surgeonRelation: surgeonRelation, surgeryView: surgeryView, reshape: reshape,
    stolenCount: stolenCount, reduceStolen: reduceStolen, isContraband: isContraband,
    towerPool: towerPool, baseValue: baseValue, buyPrice: buyPrice, sellPrice: sellPrice,
    syncTower: syncTower, shopView: shopView, restockShop: restockShop, buyItem: buyItem, sellItem: sellItem
  };
});
