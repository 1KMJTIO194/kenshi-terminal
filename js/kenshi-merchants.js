/* =================================================================================
   KenshiMerchants — local, program-driven trading prototype for named resident traders.

   This is the first real buy/sell layer after the read-only trade-culture advisory.
   - Since v0.31 trading is determined by canonical NPC 类型 (KenshiNpcRoles), not by being
     physically present in a bar/shop. A tavern patron or idle guard never receives a shop.
     Legacy relations without 类型 get a conservative inferred role; old 商人类型 remains
     accepted as an alias when the canonical type is missing.
   - Each merchant gets one persistent `交易档案` on the relation: deterministic starter
     stock and cash from the NPC identity. No AI is called to decide stock, prices or trades.
   - Buy/sell prices use existing item base values + KenshiTradeCultures local culture
     multiplier. Resale percentage is a simplified local rule: trade goods 100%, ordinary
     goods 50%, weapons/armour/limbs/backpacks 25%.
   - Contraband is refused by ordinary town merchants; a detected 忍者/黑市商人 buys it.
   - Stock/cash ranges and stock lists are a compact local prototype informed by public
     kenshi.zone pages (bars, general shop, travel gear). They are not full town/FCS shop data.
   - Stolen goods: 赃物标记 (top-level {物品名: 件数}) is written by KenshiThievery on a
     successful steal. Ordinary merchants refuse marked items; 忍者/黑市 (shinobi) merchants
     buy them and clear the mark. The 12h-restocking 50% shop of a Thieves' Tower lives in
     KenshiThievesGuild and is separate from these merchant profiles.
   - v0.122: the Western Hive Robotics Shop (hive_robotics, type id hive_robotics_merchant)
     gets a wiki-derived version-2 profile (stock 60±20%, weights robot limbs cheapest 100 /
     economy repair kit 10, limb qualities [模本]~[专家] mostly [标准], fixed cash 25000,
     24h refresh via refreshMerchant); all listed prosthetics/kits resolve via ItemMeta.
   - Hub bar 24h restock is done by refreshHubBar; other shops still do not restock except
     the v0.122 Hive Robotics Shop. */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./kenshi-trade-cultures.js'), require('./kenshi-item-meta.js'), require('./kenshi-npc-roles.js'), require('./kenshi-vendor-economy.js'), require('./kenshi-hive-data.js'));
  else root.KenshiMerchants = factory(root.KenshiTradeCultures, root.KenshiItemMeta, root.KenshiNpcRoles, root.KenshiVendorEconomy, root.KenshiHiveData);
})(typeof self !== 'undefined' ? self : this, function(TradeCultures, ItemMeta, Roles, VendorEconomy, HiveData) {
  'use strict';
  var VERSION = 'merchants-prototype-0.3';
  var SOURCE = {
    bar: 'https://kenshi.zone/en/adventurer-bar + /flats-lagoon-bar (stock/food examples)',
    general: 'https://kenshi.zone/en/general-shop',
    economy: 'https://kenshi.zone/zh-CN/economy (cash range, cultural price, resale classes)',
    note: '公开资料参考的本地精简商店原型，非完整城镇商户库存表'
  };
  // label: display type; aliases are also accepted in an explicit relation.商人类型/商店类型.
  var PROFILES = {
    bar: { label: '酒吧', aliases: ['bar', '酒吧', '酒馆', 'pub', 'tavern'], cash: [2500, 9000], stock: [['干肉', 2, 5], ['米饭', 1, 4], ['清酒', 2, 4], ['仙人掌朗姆酒', 1, 3], ['基础急救包', 1, 3], ['标准急救包', 1, 2]] },
    general: { label: '杂货/综合商店', aliases: ['general', 'store', 'shop', '杂货', '杂货店', '杂货铺', '综合商店', '综合商', '百货'], cash: [5000, 25000], stock: [['钢锯', 1, 3], ['基础急救包', 1, 3], ['标准急救包', 1, 2], ['夹板包', 1, 2], ['布料', 1, 3], ['铁板', 1, 3], ['建筑材料', 1, 4], ['米饭', 1, 4], ['奢侈品', 1, 2]] },
    weapons: { label: '武器店', aliases: ['weapons', 'weapon', '武器', '武器店', '武器商人', '铁匠'], cash: [10000, 25000], stock: [['铁棍 · 生锈的垃圾', 1, 2], ['铁棒 · 生锈的垃圾', 1, 2], ['九环刀 · 生锈的垃圾', 1, 1], ['长卷刀 · 生锈的垃圾', 1, 1], ['十手 · 生锈的垃圾', 1, 1]] },
    armor: { label: '护甲/防具店', aliases: ['armor', 'armour', '护甲', '护甲店', '护甲商人', '防具', '防具店', '铠甲店', '铠甲商人'], cash: [8000, 22000], stock: [['破烂缠腰布', 1, 3], ['粗布衣', 1, 2], ['破旧布裤', 1, 3], ['轻皮甲 · 赝品', 1, 1]] },
    clothing: { label: '衣物/服装店', aliases: ['clothing', 'clothes', '衣物', '衣物店', '服装店', '裁缝'], cash: [6000, 18000], stock: [['破烂缠腰布', 1, 4], ['粗布衣', 1, 3], ['破旧布裤', 1, 3]] },
    medical: { label: '医疗用品店', aliases: ['medical', '医疗', '医疗店', '药店', '医疗用品'], cash: [5000, 15000], stock: [['基础急救包', 2, 5], ['标准急救包', 1, 3], ['夹板包', 1, 2], ['高级急救包', 1, 2], ['骨人修理包', 1, 1]] },
    travel: { label: '旅行用品店', aliases: ['travel', '旅行', '旅行用品', '旅行装备', '旅行商店', '旅行和修理'], cash: [5000, 18000], stock: [['基础急救包', 2, 4], ['标准急救包', 1, 3], ['夹板包', 1, 2], ['高级夹板套件', 1, 1], ['绳索', 1, 3], ['钢锯', 1, 2]] },
    tech: { label: '科技/机械商店', aliases: ['tech', 'robotics', 'mechanical', '科技', '科技商店', '机械店', '机器人店', '科技猎人商店', '机器人技术车间'], cash: [9000, 25000], stock: [['骨人修理包', 1, 1], ['高级急救包', 1, 2], ['钢锯', 1, 2], ['铁板', 1, 2], ['高级夹板套件', 1, 1]] },
    food: { label: '食品/农牧商店', aliases: ['food', '食品', '食品店', '食物店', '食品商人', '农场商店', '面包店'], cash: [3000, 12000], stock: [['干肉', 2, 5], ['米饭', 2, 5], ['面包', 1, 3], ['清酒', 1, 3], ['仙人掌朗姆酒', 1, 3]] },
    shinobi: { label: '黑市/忍者商人', aliases: ['shinobi', 'ninja', '黑市', '黑市商人', '忍者商人', '小偷商人', '销赃贩子', '销赃商人'], cash: [6000, 25000], stock: [['大麻制剂', 1, 3], ['大麻', 2, 5], ['血色朗姆酒', 1, 2], ['清酒', 1, 3]] },
    // v0.122: Western Hive Robotics Shop (wiki stock builder below; cash fixed 25000).
    hive_robotics: { label: '蜂巢机器人商店', aliases: ['hive_robotics', 'hive robotics', '蜂巢机器人商店', '蜂巢机器商店'], cash: [25000, 25000], stock: [] }
  };
  var SALE_RATIO = { trade: 1.0, ordinary: 0.5, gear: 0.25 };
  var TRADE_GOOD_NAMES = ['大麻制剂', '大麻', '血色朗姆酒', '仙人掌朗姆酒', '清酒', '格洛格酒', '奢侈品'];

  function clean(v) { return String(v === undefined || v === null ? '' : v).replace(/\s+/g, ' ').trim(); }
  function num(v, f) { var n = Number(v); return Number.isFinite(n) ? n : f; }
  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function hash(text) { var h = 2166136261, s = String(text || ''); for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function noEquipment(v) { v = clean(v); return !v || v === '无' || v === '无装备' || v === '无使用装备' || v === '空'; }

  function typeFromExplicit(value) {
    var v = clean(value).toLowerCase(); if (!v) return '';
    for (var key in PROFILES) {
      var p = PROFILES[key];
      if (v === key.toLowerCase() || p.label === value || p.aliases.some(function(a) { return a.toLowerCase() === v || clean(value).indexOf(a) !== -1; })) return key;
    }
    return '';
  }
  var TYPE_RULES = [
    ['hive_robotics', /蜂巢机器商人|蜂巢机器人商人|蜂巢机械商人|蜂巢机器人商店|蜂巢机器商店/],
    ['shinobi', /忍者商人|忍者商贩|黑市商人|黑市商贩|小偷商人|盗贼商人|黑市交易员|销赃贩子|销赃商人|销赃人|收赃人|赃物贩子/],
    ['bar', /酒保|酒馆|酒吧|调酒师|酒侍|酒馆老板|酒吧老板/],
    ['weapons', /武器商|武器店|武器铺|武器贩|射弩商|铁匠|铸剑师|铸剑/],
    ['armor', /护甲商|护甲店|防具商|防具店|铠甲商|铠甲店|铠甲匠|盔甲商|盔甲店|盔甲匠|护甲匠/],
    ['clothing', /衣物商|衣物店|服装商|服装店|裁缝|成衣店|服装铺/],
    ['medical', /医疗用品商|医疗用品店|医疗用品店主|医疗商人|医疗店主|医疗店|药店|药房|药剂师|药商|医药商人|诊所老板|诊所店主|医院店主/],
    ['tech', /机器人商|机器人店|机械商|机械店|科技商店|科技店|科技商人|科技猎人商店|义肢商|电子商|零件商|废品大师|废料场|机器人技术/],
    ['travel', /旅行用品|旅行装备|旅行商|旅行者用品|旅行者装备|旅行杂货|远行用品|补给商|旅行和修理/],
    ['food', /食物商|食物店|食品商|食品店|农场商店|农场主|粮商|粮食商|面包店|面包师|餐馆|饭馆|餐馆老板|厨师/],
    ['general', /杂货商|杂货店|杂货铺|综合商店|综合商|综合商贩|百货|百货商|军火商|店主|掌柜|交易员|售货员|店员|商人|摊主|商贩|供应商|老板/]
  ];
  /** Identify a shopkeeper from explicit role fields or the name/relationship/description text. */
  function identifyMerchant(rel) {
    if (!rel || typeof rel !== 'object') return null;
    // v0.31: the structured NPC type is authoritative. Known non-merchant roles return null
    // immediately, even if their description mentions a bar/shop or an old merchant field.
    if (Roles) {
      var role = Roles.getRole(rel);
      if (role && role.merchantType && PROFILES[role.merchantType]) return { type: role.merchantType, label: PROFILES[role.merchantType].label, reason: 'type', roleType: role.id };
      return null;
    }
    // Fallback only for an incomplete page load without KenshiNpcRoles.
    var explicit = clean(rel['商人类型'] || rel['商店类型'] || rel['商户类型'] || rel['经营类型']);
    var byExplicit = typeFromExplicit(explicit);
    if (byExplicit) return { type: byExplicit, label: PROFILES[byExplicit].label, reason: 'explicit', explicit: explicit };
    var hay = [rel['姓名'], rel['关系类型'], rel['描述'], rel['职业'], rel['身份'], rel['头衔'], rel['商店类型'], rel['商人类型'], rel['战斗档案'] && rel['战斗档案'].title].map(clean).join(' ');
    for (var i = 0; i < TYPE_RULES.length; i++) if (TYPE_RULES[i][1].test(hay)) return { type: TYPE_RULES[i][0], label: PROFILES[TYPE_RULES[i][0]].label, reason: 'text' };
    return null;
  }
  function parseInventoryItem(item) {
    if (typeof item === 'string') { var idx = item.lastIndexOf(':'); if (idx > 0) return { name: item.slice(0, idx).trim(), qty: Math.max(0, parseInt(item.slice(idx + 1), 10) || 0) }; return { name: item.trim(), qty: 1 }; }
    if (item && typeof item === 'object') { var k = Object.keys(item)[0]; return { name: item.name || k || '物品', qty: Math.max(0, parseInt(item.qty || item[k] || 1, 10) || 0) }; }
    return null;
  }
  function inventoryList(state) { return state && Array.isArray(state['物品栏']) ? state['物品栏'] : []; }
  function stolenQty(state, name) { var marks = state && state['赃物标记']; if (!marks || typeof marks !== 'object') return 0; return Math.max(0, Math.floor(num(marks[clean(name)], 0))); }
  function reduceStolen(state, name, qty) { var marks = state && state['赃物标记']; if (!marks || typeof marks !== 'object') return; var key = clean(name), left = Math.max(0, Math.floor(num(marks[key], 0)) - qty); if (left > 0) marks[key] = left; else delete marks[key]; }
  function inventoryQty(inv, name) { return (Array.isArray(inv) ? inv : []).reduce(function(sum, item) { var p = parseInventoryItem(item); return sum + (p && p.name === name ? p.qty : 0); }, 0); }
  function addInventory(inv, name, qty) {
    if (!Array.isArray(inv) || !name || !(qty > 0)) return false;
    for (var i = 0; i < inv.length; i++) { var p = parseInventoryItem(inv[i]); if (p && p.name === name) { inv[i] = name + ':' + (p.qty + qty); return true; } }
    if (inv.length >= 20) return false;
    inv.push(name + ':' + qty); return true;
  }
  function removeInventory(inv, name, qty) {
    if (!Array.isArray(inv) || !name || !(qty > 0)) return false;
    for (var i = 0; i < inv.length; i++) { var p = parseInventoryItem(inv[i]); if (p && p.name === name) { if (p.qty < qty) return false; var left = p.qty - qty; if (left > 0) inv[i] = name + ':' + left; else inv.splice(i, 1); return true; } }
    return false;
  }
  function catsOf(state) { var n = Number(state && state['生命状态'] && state['生命状态']['开币']); return Number.isFinite(n) ? n : 0; }
  function setCats(state, value) { if (!state['生命状态'] || typeof state['生命状态'] !== 'object') state['生命状态'] = {}; state['生命状态']['开币'] = Math.round((Number(value) || 0) * 100) / 100; }
  function profileKey(rel, info) { return [clean(rel['姓名']), clean(rel['位置']), info.type].join('|'); }
  function buildProfile(rel, info) {
    var seed = hash(profileKey(rel, info)), def = PROFILES[info.type];
    var cash = def.cash[0] + seed % (def.cash[1] - def.cash[0] + 1); cash = Math.round(cash / 10) * 10;
    var stock = {};
    def.stock.forEach(function(s) { var q = s[1] + (hash(seed + '|' + s[0]) % (s[2] - s[1] + 1)); if (q > 0) stock[s[0]] = q; });
    return { '版本': 1, '类型': info.type, '开币': cash, '库存': stock };
  }
  function validProfile(raw, info) {
    return !!(raw && typeof raw === 'object' && (raw['版本'] === 1 || raw['版本'] === 2) && raw['类型'] === info.type && PROFILES[info.type] && Number.isFinite(Number(raw['开币'])) && raw['库存'] && typeof raw['库存'] === 'object' && !Array.isArray(raw['库存']));
  }
  function isHubBar(rel,info){return info&&info.type==='bar'&&/枢纽城|The\s+Hub/i.test(String(rel&&(rel['位置']||rel['location'])||''));}
  function isHiveRobotics(rel,info){return !!(info&&info.type==='hive_robotics');}
  function hubMinutes(text){var m=String(text||'').match(/(\d+)\s*年\s*(\d+)\s*月\s*(\d+)\s*日\s*(\d+)\s*[:：]\s*(\d+)/);return m?Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5])/60000:null;}
  // v0.122: Robotics Shop wiki stock — total 60 (±20%), weights robot limbs cheapest 100 /
  // economy repair kit 10, prosthetics quality [模本]~[专家] mostly [标准], cash fixed 25000.
  // The source gives no per-quality or per-limb split; deterministic local prototype: limbs
  // split evenly over the 4 economy limbs, each limb batch is 标准 unless a seeded roll picks
  // one of the other grades inside [模本]~[专家] (documented as local prototype).
  function buildHiveRobotics(rel,info,state,salt){
    var seed=hash(profileKey(rel,info)+(salt||'')),rng=VendorEconomy.rng(seed);
    var total=Math.max(1,VendorEconomy.rollTotal(60,rng));
    var kitQty=Math.max(total>1?1:0,Math.round(total*10/110)); if(kitQty>=total&&total>1)kitQty=total-1;
    var limbTotal=total-kitQty,stock={};
    var limbs=['经济型之腿（右）','经济型之腿（左）','经济型之臂（右）','经济型之臂（左）'];
    var base=Math.floor(limbTotal/limbs.length),rem=limbTotal%limbs.length;
    var others=['模本','赝品','高','专家'];
    for(var i=0;i<limbs.length;i++){
      var qty=base+(i<rem?1:0); if(qty<=0)continue;
      var q=(rng()<0.3)?others[Math.floor(rng()*others.length)%others.length]:'标准';
      var name=limbs[i]+'·'+q;
      stock[name]=(stock[name]||0)+qty;
    }
    if(kitQty>0)stock['正宗的骨架修理工具包']=(stock['正宗的骨架修理工具包']||0)+kitQty;
    var now=state?hubMinutes(state['角色信息']&&state['角色信息']['时间']):null;
    return {'版本':2,'类型':'hive_robotics','开币':25000,'库存':stock,'生成规则':'hive-robotics-wiki-v2','队伍资金依据':'资料固定 25000','库存基数':60,'刷新间隔小时':24,'已刷新':now,'下次刷新':now===null?null:now+1440,'刷新次数':salt?1:0,'假肢品质范围':'[模本]~[专家]，多为[标准]（本地原型分配）','库存权重':'robot limbs cheapest 100 / economy repair kit 10'};
  }
  function refreshMerchant(state,index){
    var out=clone(state||{}),rel=Array.isArray(out['人际关系'])?out['人际关系'][index]:null;
    if(!rel||typeof rel!=='object')return {ok:false,reason:'no-npc'};
    var info=identifyMerchant(rel);if(!info)return {ok:false,reason:'not-merchant'};
    if(isHubBar(rel,info))return refreshHubBar(out,index);
    if(isHiveRobotics(rel,info)){
      var p=rel['交易档案'];if(!p||p['版本']!==2||p['生成规则']!=='hive-robotics-wiki-v2')return {ok:true,state:out,refreshed:false};
      var now=hubMinutes(out['角色信息']&&out['角色信息']['时间']);if(now===null||p['下次刷新']===null||p['下次刷新']===undefined)return {ok:true,state:out,refreshed:false};
      if(now<Number(p['下次刷新']))return {ok:true,state:out,refreshed:false};
      var count=(Number(p['刷新次数'])||0)+1,np=buildHiveRobotics(rel,info,out,'cycle|'+now+'|'+count);np['刷新次数']=count;rel['交易档案']=np;
      return {ok:true,state:out,refreshed:true,message:'机器人商店已按24小时周期补充库存（现金固定 25000）。'};
    }
    return {ok:true,state:out,refreshed:false};
  }
  function buildHubBarV2(rel,info,state,salt){var seed=hash(profileKey(rel,info)+(salt||'')),rng=VendorEconomy.rng(seed),def=PROFILES.bar,total=VendorEconomy.rollTotal(70,rng),weights=def.stock.map(function(s){return Math.max(1,(s[2]||1));}),sum=weights.reduce(function(a,b){return a+b;},0),stock={},left=total;def.stock.forEach(function(s,i){var q=i===def.stock.length-1?left:Math.floor(total*weights[i]/sum);left-=q;if(q>0)stock[s[0]]=q;});var value=0;Object.keys(stock).forEach(function(n){var r=ItemMeta?ItemMeta.resolve(state||rel,n):null;value+=stock[n]*Math.max(0,Number(r&&r.value)||0);});var now=state?hubMinutes(state['角色信息']&&state['角色信息']['时间']):null;return {'版本':2,'类型':info.type,'开币':VendorEconomy.stockValueCash(value),'库存':stock,'生成规则':'hub-bar-wiki-v2','队伍资金依据':'库存价值/4，3000~25000','库存基数':70,'刷新间隔小时':24,'已刷新':now,'下次刷新':now===null?null:now+1440,'刷新次数':salt?1:0};}
  function refreshHubBar(state,index){var out=clone(state||{}),rel=Array.isArray(out['人际关系'])?out['人际关系'][index]:null;if(!rel||!isHubBar(rel,{type:'bar'}))return {ok:false,reason:'not-hub-bar'};var p=rel['交易档案'];if(!p||p['版本']!==2)return {ok:false,reason:'not-v2'};var now=hubMinutes(out['角色信息']&&out['角色信息']['时间']);if(now===null||p['下次刷新']===null||p['下次刷新']===undefined)return {ok:true,state:out,refreshed:false};if(now<Number(p['下次刷新']))return {ok:true,state:out,refreshed:false};var count=(Number(p['刷新次数'])||0)+1,np=buildHubBarV2(rel,identifyMerchant(rel),out,'cycle|'+now+'|'+count);np['刷新次数']=count;rel['交易档案']=np;return {ok:true,state:out,refreshed:true,message:'商铺已按24小时周期补充库存与队伍资金。'};}
  /** Return a clone with this relation's `交易档案` initialized if absent/invalid. Missing merchant → ok:false. */
  function ensureMerchantProfile(state, index) {
    var next = clone(state || {}); var rel = Array.isArray(next['人际关系']) ? next['人际关系'][index] : null;
    if (!rel || typeof rel !== 'object' || !rel['姓名']) return { ok: false, code: 'no-npc', message: '当前地点找不到这名人物。' };
    var info = identifyMerchant(rel); if (!info) return { ok: false, code: 'not-merchant', message: '这名人物没有酒保、店主或商人的交易身份。' };
    if (isHiveRobotics(rel, info)) {
      var hp = rel['交易档案'];
      if (!validProfile(hp, info) || hp['版本'] !== 2 || hp['生成规则'] !== 'hive-robotics-wiki-v2') { rel['交易档案'] = buildHiveRobotics(rel, info, next); return { ok: true, state: next, created: true, type: info.type, info: info }; }
      return { ok: true, state: next, created: false, type: hp['类型'], info: info };
    }
    if (!validProfile(rel['交易档案'], info) || (isHubBar(rel,info) && rel['交易档案']['版本']!==2)) { rel['交易档案'] = isHubBar(rel,info) ? buildHubBarV2(rel,info,next) : buildProfile(rel, info); return { ok: true, state: next, created: true, type: info.type, info: info }; }
    // Keep stored stock/cash on normal calls. If AI changes the role type explicitly, rebuild as a new shop type.
    return { ok: true, state: next, created: false, type: rel['交易档案']['类型'], info: info };
  }
  function getProfile(state, index) {
    var rel = state && Array.isArray(state['人际关系']) ? state['人际关系'][index] : null;
    if (!rel) return null; var info = identifyMerchant(rel); if (!info) return null; var p = rel['交易档案']; if (!validProfile(p, info)) return null; return p;
  }

  /** Trade-culture adjusted local values. Unlisted/unknown culture entries use 100% and are labelled as such. */
  function itemEconomics(state, name) {
    var ctx = TradeCultures ? TradeCultures.resolveContext(state) : null;
    var info = ItemMeta ? ItemMeta.resolve(state, name) : null;
    var q = TradeCultures && ctx ? TradeCultures.quote(ctx, name, state) : { baseValue: info ? Number(info.value) : null, rule: { status: 'no-culture', percent: null } };
    var base = q && Number.isFinite(Number(q.baseValue)) ? Number(q.baseValue) : null;
    var rule = q && q.rule ? q.rule : null;
    var listed = !!(rule && rule.status === 'known' && Number.isFinite(Number(rule.percent)));
    var percent = listed ? Number(rule.percent) : 100;
    var kind = info ? info.kind : 'misc';
    var gear = kind === 'weapon' || kind === 'armor' || kind === 'limb' || kind === 'backpack';
    var tradeGood = TRADE_GOOD_NAMES.indexOf(name) !== -1 || kind === 'trade';
    var saleClass = gear ? 'gear' : (tradeGood ? 'trade' : 'ordinary');
    var ratio = SALE_RATIO[saleClass];
    var local = base === null ? null : base * percent / 100;
    return { name: name, kind: kind, baseValue: base, percent: percent, cultureListed: listed, cultureRule: rule, localValue: local, buyPrice: local === null ? null : Math.max(1, Math.round(local)), sellPrice: local === null ? null : Math.max(1, Math.floor(local * ratio)), saleClass: saleClass, resaleRatio: ratio, culture: ctx };
  }
  function contrabandBlocked(state, merchantType, name) {
    if (merchantType === 'shinobi' || !TradeCultures) return false;
    var ctx = TradeCultures.resolveContext(state); var c = TradeCultures.contrabandFor(ctx, name);
    return !!(c && c.listed === true);
  }
  /** Read-only UI snapshot: persistent stock, per-row computed buy prices, player's sell offers and eligibility. */
  function tradeView(state, index) {
    var rel = state && Array.isArray(state['人际关系']) ? state['人际关系'][index] : null; var info = identifyMerchant(rel || {});
    if (!rel || !info) return { ok: false, code: 'not-merchant', message: '当前地点已找不到这名商人。' };
    var p = rel['交易档案']; if (!validProfile(p, info)) return { ok: false, code: 'not-initialized', message: '商人的交易档案尚未初始化。' };
    var cats = catsOf(state), inv = inventoryList(state), type = p['类型'];
    var stock = [];
    Object.keys(p['库存'] || {}).forEach(function(name) {
      var qty = Math.max(0, Math.floor(num(p['库存'][name], 0))); if (!qty) return;
      var eco = itemEconomics(state, name); if (eco.buyPrice === null) return;
      var existing = inventoryQty(inv, name) > 0;
      var hasRoom = existing || inv.length < 20;
      stock.push({ name: name, qty: qty, price: eco.buyPrice, baseValue: eco.baseValue, percent: eco.percent, cultureListed: eco.cultureListed, canAfford: cats >= eco.buyPrice, hasRoom: hasRoom, canBuy: cats >= eco.buyPrice && hasRoom, blockedReason: !hasRoom ? 'full' : (cats < eco.buyPrice ? 'poor' : '') });
    });
    var offers = [];
    inv.forEach(function(raw, i) {
      var it = parseInventoryItem(raw); if (!it || !(it.qty > 0)) return;
      var eco = itemEconomics(state, it.name); var blocked = contrabandBlocked(state, type, it.name);
      var stolen = stolenQty(state, it.name) > 0;
      var stolenRefused = stolen && type !== 'shinobi';
      var offer = eco.sellPrice;
      var can = !blocked && !stolenRefused && offer !== null && offer > 0 && num(p['开币'], 0) >= offer;
      var reason = (blocked ? 'contraband' : (stolenRefused ? 'stolen' : (offer === null ? 'no-value' : (num(p['开币'], 0) < offer ? 'no-cash' : ''))));
      offers.push({ index: i, name: it.name, qty: it.qty, unitOffer: offer, totalOffer: offer === null ? null : offer * it.qty, maxAffordable: offer > 0 ? Math.floor(num(p['开币'], 0) / offer) : 0, saleClass: eco.saleClass, resaleRatio: eco.resaleRatio, blocked: blocked || stolenRefused, blockedReason: reason, stolen: stolen, canSell: can, percent: eco.percent, cultureListed: eco.cultureListed });
    });
    return { ok: true, relationIndex: index, name: String(rel['姓名']), type: type, typeLabel: PROFILES[type].label, cash: num(p['开币'], 0), playerCats: cats, stock: stock, inventory: offers,
      context: TradeCultures ? TradeCultures.resolveContext(state) : null, source: SOURCE };
  }

  function validQty(qty) { var n = Number(qty); return Number.isFinite(n) && n >= 1 && Math.floor(n) === n ? n : null; }
  /** Pure atomic purchase: returns new state or ok:false; never relies on AI. */
  function buy(state, index, name, qty) {
    qty = validQty(qty); if (!qty) return { ok: false, code: 'bad-qty', message: '购买数量必须是正整数。' };
    var ens = ensureMerchantProfile(state, index); if (!ens.ok) return ens; var next = ens.state;
    var rel = next['人际关系'][index], p = rel['交易档案']; name = clean(name);
    if (!Object.prototype.hasOwnProperty.call(p['库存'], name) || Math.floor(num(p['库存'][name], 0)) < qty) return { ok: false, code: 'stock', message: '商人没有这么多「' + name + '」现货。', state: next };
    var eco = itemEconomics(next, name); if (eco.buyPrice === null) return { ok: false, code: 'no-value', message: '这件商品没有可用的本地基准价值。', state: next };
    var total = eco.buyPrice * qty, cats = catsOf(next);
    if (cats < total) return { ok: false, code: 'poor', message: '开币不足：需要 ' + total + '，只有 ' + cats + ' 开币。', state: next };
    var inv = inventoryList(next);
    if (inventoryQty(inv, name) <= 0 && inv.length >= 20) return { ok: false, code: 'full', message: '行囊已满（最多20种物品），无法放入新的商品。', state: next };
    if (!addInventory(inv, name, qty)) return { ok: false, code: 'full', message: '行囊已满，无法买入。', state: next };
    p['库存'][name] = Math.floor(num(p['库存'][name], 0)) - qty; p['开币'] = num(p['开币'], 0) + total; setCats(next, cats - total);
    return { ok: true, state: next, action: 'buy', item: name, qty: qty, unitPrice: eco.buyPrice, total: total, message: '买入 ' + name + ' ×' + qty + '，支付 ' + total + ' 开币。' };
  }
  /** Pure atomic sale: validates merchant cash, stock addition, contraband and inventory. */
  function sell(state, index, name, qty) {
    qty = validQty(qty); if (!qty) return { ok: false, code: 'bad-qty', message: '出售数量必须是正整数。' };
    var ens = ensureMerchantProfile(state, index); if (!ens.ok) return ens; var next = ens.state;
    var rel = next['人际关系'][index], p = rel['交易档案']; name = clean(name); var inv = inventoryList(next);
    if (inventoryQty(inv, name) < qty) return { ok: false, code: 'inventory', message: '行囊里的「' + name + '」不够 '+qty+' 件。', state: next };
    var info = identifyMerchant(rel); var type = p['类型'];
    if (contrabandBlocked(next, type, name)) return { ok: false, code: 'contraband', message: '「' + name + '」在当前控制派系的贸易文化里是违禁品，普通城镇商人拒收' + (info ? '；资料注明小偷塔忍者商人例外。' : '。'), state: next };
    if (type !== 'shinobi' && stolenQty(next, name) > 0) return { ok: false, code: 'stolen', message: '「' + name + '」带有赃物标记，普通城镇商人拒收；盗贼塔的忍者商人或黑市商人会收购。', state: next };
    var eco = itemEconomics(next, name); if (eco.sellPrice === null) return { ok: false, code: 'no-value', message: '这件物品没有可用的本地基准价值。', state: next };
    var total = eco.sellPrice * qty, cash = num(p['开币'], 0);
    if (cash < total) return { ok: false, code: 'merchant-cash', message: '商人开币不足：最多能收 ' + Math.floor(cash / eco.sellPrice) + ' 件，需 ' + total + '，只有 ' + cash + '。', state: next };
    if (!removeInventory(inv, name, qty)) return { ok: false, code: 'inventory', message: '行囊里找不到足够的「' + name + '」。', state: next };
    setCats(next, catsOf(next) + total); p['开币'] = cash - total; p['库存'][name] = Math.floor(num(p['库存'][name], 0)) + qty;
    if (type === 'shinobi') reduceStolen(next, name, qty);
    return { ok: true, state: next, action: 'sell', item: name, qty: qty, unitPrice: eco.sellPrice, total: total, message: '卖出 ' + name + ' ×' + qty + '，收到 ' + total + ' 开币。' };
  }

  return { VERSION: VERSION, SOURCE: SOURCE, PROFILES: PROFILES, SALE_RATIO: SALE_RATIO, TRADE_GOOD_NAMES: TRADE_GOOD_NAMES.slice(), identifyMerchant: identifyMerchant, ensureMerchantProfile: ensureMerchantProfile, refreshHubBar: refreshHubBar, refreshMerchant: refreshMerchant, getProfile: getProfile, itemEconomics: itemEconomics, tradeView: tradeView, buy: buy, sell: sell, parseInventoryItem: parseInventoryItem, inventoryQty: inventoryQty, stolenQty: stolenQty };
});
