/* =================================================================================
   KenshiNpcRoles — canonical NPC faction / type identity layer (v0.31).

   Every humanoid relation gets two structured fields:
     · 派系: narrative faction label written by AI (or 未知 for legacy entries)
     · 类型: canonical role / unit-template id. Combat ids are the same ids as
       KenshiNpcTemplates (cannibal_hunter, ...); civilian/service roles cover
       bartender, patrons, shopkeepers, guards, etc.

   Only an explicit merchant occupational TYPE grants trading access through
   KenshiMerchants. Location words and incidental mentions of a tavern/shop never do.
   Legacy relations without 类型 are classified conservatively from name/role fields
   and unambiguous occupational words; ambiguous humans become 'other' (no trade).
   ================================================================================= */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./kenshi-npc-templates.js'), require('./kenshi-cannibals.js'));
  else root.KenshiNpcRoles = factory(root.KenshiNpcTemplates, root.KenshiCannibals);
})(typeof self !== 'undefined' ? self : this, function(Templates, Cannibals) {
  'use strict';
  var VERSION = 'npc-roles-0.6';
  var TYPES = {};
  function add(def) { TYPES[def.id] = def; return def; }

  // ——— Service / merchant roles: their type (not the scene location) grants trade. ———
  add({ id: 'bartender', label: '酒保', category: 'merchant', merchantType: 'bar', aliases: ['酒保','酒馆老板','酒吧老板','酒馆掌柜','酒吧掌柜','调酒师','酒侍','bartender','barkeeper'], shopKeys: ['bar','酒吧','酒馆','pub','tavern'] });
  add({ id: 'general_merchant', label: '杂货店主', category: 'merchant', merchantType: 'general', aliases: ['杂货商','杂货店主','杂货店老板','杂货铺老板','杂货铺的老板','综合商店老板','综合商店店主','百货商','军火商','店主','掌柜','商人','商贩','摊主','售货员','店员','交易员','供应商'], shopKeys: ['general','store','shop','杂货','杂货店','杂货铺','综合商店','综合商','百货'] });
  add({ id: 'weapons_merchant', label: '武器商人', category: 'merchant', merchantType: 'weapons', aliases: ['武器商人','武器商','武器店老板','武器店主','武器铺老板','射弩商','铁匠','铸剑师','铸剑','weapons merchant','weaponsmith'], shopKeys: ['weapons','weapon','武器','武器店','武器商人','铁匠'] });
  add({ id: 'armor_merchant', label: '护甲商人', category: 'merchant', merchantType: 'armor', aliases: ['护甲商人','护甲商','护甲店老板','护甲店主','护甲匠','护甲师傅','防具商人','防具商','防具店主','防具店老板','铠甲商','铠甲商人','铠甲店老板','铠甲匠','盔甲商','盔甲店老板','盔甲匠','armor merchant','armourer'], shopKeys: ['armor','armour','护甲','护甲店','护甲商人','防具','防具店','铠甲店','铠甲商人'] });
  add({ id: 'clothing_merchant', label: '衣物商人', category: 'merchant', merchantType: 'clothing', aliases: ['衣物商','衣物商人','衣物店老板','衣物店主','服装商','服装商人','服装店老板','服装店主','裁缝','成衣店老板','服装铺老板','tailor'], shopKeys: ['clothing','clothes','衣物','衣物店','服装店','裁缝'] });
  add({ id: 'medical_merchant', label: '医疗用品商人', category: 'merchant', merchantType: 'medical', aliases: ['医疗用品商','医疗用品商人','医疗用品店老板','医疗用品店主','医疗商人','医疗店主','医疗店老板','药店老板','药店店主','药房老板','药剂师','药商','医药商人','诊所老板','诊所店主','医院店主'], shopKeys: ['medical','医疗','医疗店','药店','医疗用品'] });
  add({ id: 'travel_merchant', label: '旅行用品商人', category: 'merchant', merchantType: 'travel', aliases: ['旅行用品商','旅行用品商人','旅行用品店老板','旅行用品店主','旅行装备商','旅行商','旅行者用品商','远行用品商','补给商'], shopKeys: ['travel','旅行','旅行用品','旅行装备','旅行商店','旅行和修理'] });
  add({ id: 'tech_merchant', label: '科技机械商人', category: 'merchant', merchantType: 'tech', aliases: ['科技商人','科技商店老板','科技店老板','科技猎人商店老板','机械商人','机械店老板','机器人商人','机器人店老板','机器人商店老板','机器人商店售货员','义肢商','电子商','零件商','废品大师','废料场老板'], shopKeys: ['tech','robotics','mechanical','科技','科技商店','机械店','机器人店','科技猎人商店','机器人技术车间'] });
  add({ id: 'food_merchant', label: '食品农牧商人', category: 'merchant', merchantType: 'food', aliases: ['食物商','食物商人','食物店老板','食品商','食品商人','食品店老板','食品店主','农场商店老板','农场主','粮商','粮食商','面包店老板','面包店主','面包师','餐馆老板','饭馆老板','餐馆店主','厨师'], shopKeys: ['food','食品','食品店','食物店','食品商人','农场商店','面包店'] });
  add({ id: 'black_market_merchant', label: '黑市商人', category: 'merchant', merchantType: 'shinobi', aliases: ['黑市商人','黑市老板','黑市商贩','忍者商人','忍者商贩','黑市交易员','销赃贩子','销赃商人','销赃人','收赃人','赃物贩子','小偷商人','盗贼商人'], shopKeys: ['shinobi','ninja','黑市','黑市商人','忍者商人','小偷商人','销赃贩子','销赃商人'] });
  // v0.122: Western Hive roles (user-provided Hive Village / Robotics Shop pages).
  add({ id: 'hive_trader', label: '蜂巢族交易员', category: 'merchant', merchantType: 'general', defaultFaction: '西部蜂巢族', aliases: ['蜂巢族交易员','蜂巢交易员','hive trader'], shopKeys: ['hive-shop','蜂巢族商店','蜂巢商店'] });
  add({ id: 'hive_robotics_merchant', label: '蜂巢机器商人', category: 'merchant', merchantType: 'hive_robotics', defaultFaction: '西部蜂巢族', aliases: ['蜂巢机器商人','蜂巢机器人商人','蜂巢机械商人','hive robotics trader','hive trader robotics'], shopKeys: ['hive_robotics','hive robotics','蜂巢机器人商店','蜂巢机器商店'] });
  add({ id: 'hive_worker', label: '工蜂', category: 'civilian', defaultFaction: '西部蜂巢族', aliases: ['工蜂','蜂巢族工蜂','worker drone'] });
  add({ id: 'hive_soldier', label: '兵蜂', category: 'service', defaultFaction: '西部蜂巢族', aliases: ['兵蜂','蜂巢族兵蜂','soldier drone'] });

  // ——— Non-merchant civilian and service identities. These explicitly do NOT get trade. ———
  add({ id: 'tavern_patron', label: '酒客', category: 'civilian', aliases: ['酒客','酒馆客人','酒吧客人','酒馆顾客','酒吧顾客','酒馆常客','酒吧常客','酒徒','tavern patron'] });
  add({ id: 'resident', label: '居民', category: 'civilian', aliases: ['居民','村民','镇民','平民','百姓','市民','当地人','原住民','老妇人','妇人','老人','小孩','孩子'] });
  add({ id: 'traveler', label: '流浪者/冒险家', category: 'civilian', aliases: ['流浪者','冒险家','冒险者','旅行者','旅人','过客','流民','拾荒者','逃犯','漂泊者'] });
  add({ id: 'guard', label: '守卫', category: 'service', aliases: ['守卫','哨兵','警卫','门卫','巡逻兵','保安','守卫者','村哨'] });
  add({ id: 'mercenary', label: '雇佣兵', category: 'service', aliases: ['雇佣兵','佣兵','保镖','自由佣兵'] });
  add({ id: 'hunter', label: '猎人', category: 'civilian', aliases: ['猎人','猎手','猎户','赏金猎人'] });
  add({ id: 'other', label: '未分类', category: 'unknown', aliases: [] });

  // ——— Shinobi Thieves / Thieves Guild identities (v0.104 local prototype).
  // Added after the generic roles so longer/older aliases (e.g. 忍者商人 -> black_market_merchant)
  // keep their meaning. These roles never grant generic merchant trade: the tower shop is a
  // dedicated panel service in KenshiThievesGuild, not a per-NPC 交易档案. ———
  add({ id: 'thieves_leader', label: '小偷头头', category: 'service', aliases: ['小偷头头','盗贼头目','盗贼头子','thieves guild leader'] });
  add({ id: 'thief', label: '小偷', category: 'civilian', aliases: ['小偷','扒手','thief'] });
  add({ id: 'ninja_guard', label: '忍者警卫', category: 'service', aliases: ['忍者警卫','盗贼塔警卫','忍者守卫','ninja guard'] });
  add({ id: 'shinobi_trader', label: '忍者商人', category: 'service', aliases: ['塔内忍者商人','盗贼塔忍者商人','shinobi trader'] });
  add({ id: 'surgeon_guild', label: '整形外科医生行会', category: 'service', aliases: ['整形外科医生行会','整形外科医生','行会整形师','整形医生','Guild Plastic Surgeon','guild plastic surgeon','surgeon guild'] });
  add({ id: 'fence', label: '小偷销赃犯', category: 'civilian', aliases: ['小偷销赃犯','销赃犯','酒吧销赃犯','thief fence'] });
  add({ id: 'ninja', label: '忍者', category: 'combat', aliases: ['忍者'] });
  add({ id: 'wandering_assassin', label: '流浪刺客', category: 'combat', aliases: ['流浪刺客','流浪忍者','wandering assassin'] });

  // ——— Cannibals faction identities (v0.112, user-provided data in KenshiCannibals).
  // These ids are NOT in KenshiNpcTemplates; their combat profiles are built directly from
  // KenshiCannibals.ROLES by KenshiCombatNpc.profileFromCannibal. Longest-alias-first matching
  // keeps 食人族猎手/食人族猎人 (cannibal_hunter templates) distinct from 食人族/干瘦食人族/食人族领袖/食人族大巫.
  if (Cannibals && Cannibals.ROLES) Object.keys(Cannibals.ROLES).forEach(function(id) {
    var r = Cannibals.ROLES[id];
    add({ id: id, label: r.label, category: 'combat', combatRoleId: id, defaultFaction: r.faction || '食人族', aliases: (r.aliases || []).slice() });
  });

  // ——— Combat unit templates use the exact same ids as KenshiNpcTemplates. ———
  var COMBAT_FACTION = { cannibal_hunter:'食人族猎手', cannibal_hunter_captain:'食人族猎手', hungry_bandit:'饥饿土匪', hungry_bandit_leader:'饥饿土匪', dust_bandit:'沙尘土匪', slave_hunter:'奴隶猎人', empire_recruit:'联合城', droneguard:'南部蜂巢', drifter:'科技猎手', bar_bounty_hunter:'漂流者' };
  if (Templates && Array.isArray(Templates.TEMPLATES)) Templates.TEMPLATES.forEach(function(t) {
    add({ id: t.id, label: t.title, category: 'combat', combatTemplateId: t.id, defaultFaction: COMBAT_FACTION[t.id] || '', aliases: t.aliases.slice() });
  });

  // Generic merchant words are only evidence in a primary role field (姓名/职业/身份/头衔),
  // not from arbitrary narrative prose. This is what prevents "坐在酒馆里的酒客" becoming staff.
  var AMBIGUOUS_DESCRIPTION_WORDS = ['商人','店主','掌柜','老板','商贩','摊主','售货员','店员','交易员','供应商'];
  var ALIAS_INDEX = [];
  Object.keys(TYPES).forEach(function(id) { TYPES[id].aliases.forEach(function(a) { ALIAS_INDEX.push({ id:id, alias:String(a).toLowerCase() }); }); });
  ALIAS_INDEX.sort(function(a,b) { return b.alias.length-a.alias.length || a.alias.localeCompare(b.alias); });

  function clean(v) { return String(v === undefined || v === null ? '' : v).replace(/\s+/g, ' ').trim(); }
  function low(v) { return clean(v).toLowerCase(); }
  /** Exact canonical/label/alias lookup for an explicit structured value. */
  function getType(value) {
    var raw = clean(value); if (!raw) return null;
    if (TYPES[raw] && raw !== '__proto__' && raw !== 'constructor' && raw !== 'toString') return TYPES[raw];
    var l = raw.toLowerCase();
    for (var id in TYPES) {
      if (!Object.prototype.hasOwnProperty.call(TYPES, id)) continue;
      var t = TYPES[id];
      if (id.toLowerCase() === l || t.label === raw) return t;
      if (t.aliases.some(function(a) { return String(a).toLowerCase() === l; })) return t;
      if (t.shopKeys && t.shopKeys.some(function(a) { return String(a).toLowerCase() === l; })) return t;
    }
    return null;
  }
  function declaredValue(rel) { return clean(rel && (rel['类型'] || rel['NPC类型'] || rel['兵种模板'])); }
  function roleFromTemplate(rel) {
    if (!Templates) return null;
    var direct = clean(rel['NPC原型'] || rel['原型ID'] || rel['npcArchetype'] || (rel['战斗档案'] && rel['战斗档案'].templateId));
    if (!direct) return null;
    var t = Templates.getTemplate(direct); return t ? (TYPES[t.id] || null) : null;
  }
  function roleFromExplicitMerchant(rel) {
    var raw = clean(rel['商人类型'] || rel['商店类型'] || rel['商户类型'] || rel['经营类型']); if (!raw) return null;
    var direct = getType(raw); if (direct && direct.merchantType) return direct;
    var l = low(raw);
    for (var id in TYPES) {
      var t = TYPES[id]; if (!t.merchantType || !t.shopKeys) continue;
      if (t.shopKeys.some(function(a) { var k=String(a).toLowerCase(); return l === k || l.indexOf(k) !== -1 || k.indexOf(l) !== -1; })) return t;
    }
    return null;
  }
  /** Infer only when 类型 is absent. Explicit unknown/custom types are kept verbatim and never grant trade. */
  function inferRole(rel) {
    if (!rel || typeof rel !== 'object') return null;
    var declared = declaredValue(rel);
    if (declared) { var known = getType(declared); return known || { id:declared, label:declared, category:'custom' }; }
    var templateRole = roleFromTemplate(rel); if (templateRole) return templateRole;
    var explicitMerchant = roleFromExplicitMerchant(rel); if (explicitMerchant) return explicitMerchant;
    var primary = [rel['姓名'], rel['关系类型'], rel['职业'], rel['身份'], rel['头衔'], rel['战斗档案'] && rel['战斗档案'].title].map(clean).join(' ').toLowerCase();
    function scan(hay, skipAmbiguous) {
      for (var i=0;i<ALIAS_INDEX.length;i++) {
        var c=ALIAS_INDEX[i]; if (skipAmbiguous && AMBIGUOUS_DESCRIPTION_WORDS.indexOf(c.alias)!==-1) continue;
        if (hay.indexOf(c.alias)!==-1) return TYPES[c.id];
      }
      return null;
    }
    var hit=scan(primary,false); if (hit) return hit;
    var desc=low(rel['描述']); if (!desc) return null;
    hit=scan(desc,true); if (hit) return hit;
    // The generic "X 的老板" pattern needs a business noun next to the owner word.
    if (/(杂货铺|杂货店|综合商店|百货店|店铺|商行|商店|军火行)[^，。；,.;]{0,3}(老板|店主|掌柜)/.test(desc)) return TYPES.general_merchant;
    return null;
  }
  function getRole(rel) { return inferRole(rel); }
  function typeLabel(value) {
    var t = value && typeof value === 'object' ? value : getType(value);
    return t ? t.label : clean(value) || '未分类';
  }
  /** Add/preserve explicit 类型 and 派系 on a cloned relation. Returns true when fields changed. */
  function ensureRelationRole(rel) {
    if (!rel || typeof rel !== 'object') return false;
    var before = JSON.stringify([rel['派系'], rel['类型']]);
    var raw = clean(rel['类型']);
    if (!raw) {
      var inferred = inferRole(rel);
      rel['类型'] = inferred ? inferred.id : 'other';
    } else {
      var known = getType(raw); if (known) rel['类型'] = known.id;
    }
    if (!clean(rel['派系'])) {
      var role = getType(rel['类型']);
      rel['派系'] = role && role.defaultFaction ? role.defaultFaction : (clean(rel['所属派系']) || '未知');
    }
    return before !== JSON.stringify([rel['派系'], rel['类型']]);
  }
  function listForPrompt() {
    var combat = Object.keys(TYPES).filter(function(k) { return TYPES[k].category === 'combat'; }).map(function(k) { return k+'='+TYPES[k].label; });
    var other = Object.keys(TYPES).filter(function(k) { return TYPES[k].category !== 'combat'; }).map(function(k) { return k+'='+TYPES[k].label; });
    return '兵种模板：' + combat.join('；') + '。普通/职业身份：' + other.join('；');
  }
  function allIds() { return Object.keys(TYPES); }
  return { VERSION: VERSION, TYPES: TYPES, getType: getType, getRole: getRole, inferRole: inferRole, ensureRelationRole: ensureRelationRole, typeLabel: typeLabel, listForPrompt: listForPrompt, allIds: allIds };
});
