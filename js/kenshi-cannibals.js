/* =================================================================================
   KenshiCannibals — reference data archive for the Cannibals faction (食人族).

   Source: user-provided Kenshi Chinese wiki pages (2027-01-01): 食人族（派系）、
   食人族（种族）、食人族（一般角色）、干瘦食人族、食人族之村, plus the follow-up
   pages for 食人族领袖 / 大力士罐头人 / 肉大人 / 食人族大巫 and the 食人族斯卡夫
   （Cannibal Skav）race page (v0.114) for the 干瘦食人族-exclusive race.
   v0.120: the 食人族之都（Cannibal Capital）page paragraph — it is a cannibal-controlled
   town where 食人族大巫 lives, with many 食人族 / 干瘦食人族 and at least four 食人族领袖
   (two guarding the 大巫), and 玩家可以在食人族大巫的小屋内找到俘虏日记. The first two
   facts were already recorded in v0.112; v0.120 adds the 食人族大巫的小屋 landmark and the
   俘虏日记 item clue as READ-ONLY reference data (no pickup/inventory/journals system).
   This module is DATA ONLY (plus read-only helpers). Combat profiles are built in
   KenshiCombatNpc, the 食人族之都 stronghold roster in KenshiTownDynamics, and the
   faction profile in KenshiTownProfiles.

   Local schema mapping (same convention as the v0.106 surgeon data):
     · 灵巧性 -> 敏捷, 知觉 -> 感知, 撬锁 -> 开锁.
     · "base±dev" is stored as [max(1, base-dev), base+dev]; rolls clamp to 1..100.
     · 智力/魅力 are not listed in the reference; the profile builder keeps the
       existing local template fallback value 3.
     · Fixed fractional levels 1.2 / 0.8 clamp to the integer schema value 1.
     · 暗杀 8.5 / 4.5 keep the reference value; the integer profile roll rounds
       8.5 -> 9 and 4.5 -> 5 (documented in skillNotes).
     · Weapon maker 古人 uses the three Ancient-made local grades (Mid-Grade Salvage /
       Old Refitted Blade / Refitted Blade), the same local convention as the
       bar_bounty_hunter and Guild Plastic Surgeon data. Maker 未知 uses the low-tier
       grades (Rusted Junk / Rusting Blade), the same convention as hungry_bandit.
   ================================================================================= */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KenshiCannibals = factory();
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';
  var VERSION = 'cannibals-data-0.3';

  function clean(v) { return String(v === undefined || v === null ? '' : v).replace(/\s+/g, ' ').trim(); }
  function clone(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }
  function round1(n) { return Math.round(n * 10) / 10; }
  /** base±dev -> [max(1, base-dev), base+dev] in the local integer-ish schema. */
  function r(base, dev) { return [round1(Math.max(1, base - dev)), round1(base + dev)]; }
  function fx(n) { return [n, n]; }

  // ---- Faction relations -----------------------------------------------------------
  // The reference states the faction's default relation to every other faction is -100,
  // and lists the specific values below (all also -100). 警察 is a cut/deprecated faction.
  var RELATIONS = {
    default: -100,
    specific: {
      '反蓄奴者': -100,
      '警察': -100,
      '食人族猎手': -100,
      '死猫村': -100
    },
    deprecated: ['警察'],
    note: '该派系对其他派系的关系为默认值 -100；以下派系列出特定关系值（均 -100）。警察为废案派系。'
  };

  var BEHAVIOR = {
    hostileToAll: true,
    attacksEveryoneEncountered: true,
    kidnapsUnconsciousEdible: true,
    edibleExcludesSkeletons: true,
    attacksSkeletons: true,
    actuallyEatsInGame: false,
    killsPrisonersPeriodically: true,
    corpseDisposal: '烹饪坑',
    specialCharacterEvents: ['大力士罐头人（事件）'],
    scrawnyKidnapRule: '如果附近有食人族营地，干瘦食人族会把昏迷的角色囚禁到营地里；如果离营地不够近，则会把昏迷的角色留在地上。',
    notes: [
      '食人族会攻击遇到的其他所有人，并绑架无意识的可食用人物。',
      '他们会不时地杀死俘虏，然后将尸体投入烹饪坑。技术上在游戏中他们不存在“吃”这一行为。',
      '他们不会吃骨人，但是依然会攻击骨人。',
      '干瘦食人族是食人族派系中最弱小的单位；外观颜料为黄绿色而非红色，身材矮小、体态佝偻。'
    ]
  };

  var REGIONS = {
    factionRegions: ['食人族平原', '黑暗之指', '隐匿森林'],
    cannibalWildRegions: ['巴斯特', '狂战士之国', '食人族平原', '黑暗之指', '隐匿森林', '北部海岸', '紫色沙漠'],
    scrawnyWildRegions: ['食人族平原', '黑暗之指', '渣滓'],
    notes: [
      '以下地区可能生成该派系的野外小队：食人族平原、黑暗之指、隐匿森林。',
      '食人族（一般角色）以 6~25 人规模的野外小队出现在巴斯特、狂战士之国、食人族平原、黑暗之指、隐匿森林、北部海岸、紫色沙漠。',
      '干瘦食人族分布在食人族平原、黑暗之指、渣滓等地。'
    ]
  };

  // ---- Race data -------------------------------------------------------------------
  // Body-part hit weights from the reference table: 头部 80 / 胸部 140 / 腹部 140 /
  // 右臂 40 / 左臂 80 / 右腿 80 / 左腿 80; every part has 100 HP. The local combat
  // schema orders limbs as 头部、躯干、腹部、左臂、右臂、左腿、右腿 (胸部 maps to 躯干).
  var CANNIBAL_HIT_WEIGHTS = { '头部': 80, '躯干': 140, '腹部': 140, '左臂': 80, '右臂': 40, '左腿': 80, '右腿': 80 };
  var CANNIBAL_LIMB_HP = [100, 100, 100, 100, 100, 100, 100];
  // 食人族斯卡夫（Cannibal Skav）race page (v0.114): 头部 100 HP, 胸部/腹部/双臂/双腿 80 HP;
  // same hit-weight row as 食人族 (右臂 40, rest 80/140). Run speed formula from the page:
  // {[70 + (120 - 70) × 奔跑 / 100] × 2.237 / 10} mph -> 15.659 at 奔跑 0, 26.844 at 奔跑 100.
  var SKAV_LIMB_HP = [100, 80, 80, 80, 80, 80, 80];
  var RACES = {
    '食人族': {
      name: '食人族',
      englishName: 'Cannibal',
      faction: '食人族',
      playable: false,
      exclusiveToFaction: true,
      speedMph: { max: 27, min: 16 },
      hungerRate: '1x',
      sightMultiplier: '1x',
      combatMoveSpeed: 1,
      health: { bloodMin: 75, bloodMax: 150, bleedRate: '1x', healRate: '1x' },
      limbOrder: ['头部', '躯干', '腹部', '左臂', '右臂', '左腿', '右腿'],
      limbHp: CANNIBAL_LIMB_HP.slice(),
      hitWeights: clone(CANNIBAL_HIT_WEIGHTS),
      bodyParts: [
        { part: '头部', hp: 100, hitWeight: 80, cutLimb: null },
        { part: '胸部', hp: 100, hitWeight: 140, cutLimb: null },
        { part: '腹部', hp: 100, hitWeight: 140, cutLimb: null },
        { part: '右臂', hp: 100, hitWeight: 40, cutLimb: '食人族右臂残肢' },
        { part: '左臂', hp: 100, hitWeight: 80, cutLimb: '食人族左臂残肢' },
        { part: '右腿', hp: 100, hitWeight: 80, cutLimb: '食人族右腿残肢' },
        { part: '左腿', hp: 100, hitWeight: 80, cutLimb: '食人族左腿残肢' }
      ],
      weather: {
        immune: ['酸性地面', '酸雨', '在酸液中游泳'],
        notImmune: ['燃烧', '沙尘暴', '毒气']
      },
      equipmentSlots: ['铠甲', '裤子', '头盔', '衬衫', '靴子'],
      equipmentSlotNote: '资料列出的槽位为 铠甲/裤子/头盔/衬衫/靴子；本地战斗护甲槽“鞋子”对应资料“靴子”。',
      xp: {
        bonuses: [{ skill: '烹饪', multiplier: 1.2, note: '获取经验速率略微加快 +20%' }],
        penalties: [{ skill: '耕作', note: '减益；资料未给具体倍率' }],
        note: '资料：烹饪经验 +20%；耕作减益（未给数值）。本地只录入资料，不改既有技能经验表。'
      },
      cutLimbNote: '资料列出各肢体断肢种类（食人族右/左臂残肢、右/左腿残肢）；本地断肢没有分种族残肢物品，仅录入数据。'
    },
    '食人族斯卡夫': {
      name: '食人族斯卡夫',
      englishName: 'Cannibal Skav',
      faction: '食人族',
      exclusiveTo: '干瘦食人族',
      playable: false,
      exclusiveToFaction: true,
      specialRecruit: false,
      speedMph: { formula: '{[70 + (120 - 70) × 奔跑 / 100] × 2.237 / 10}', run0: 15.659, run100: 26.844 },
      hungerRate: '0.6x',
      sightMultiplier: '1',
      combatMoveSpeed: 1,
      health: { bloodMin: 75, bloodMax: 150, bleedRate: '1x', healRate: '1x' },
      limbOrder: ['头部', '躯干', '腹部', '左臂', '右臂', '左腿', '右腿'],
      limbHp: SKAV_LIMB_HP.slice(),
      hitWeights: clone(CANNIBAL_HIT_WEIGHTS),
      bodyParts: [
        { part: '头部', hp: 100, hitWeight: 80, cutLimb: null },
        { part: '胸部', hp: 80, hitWeight: 140, cutLimb: null },
        { part: '腹部', hp: 80, hitWeight: 140, cutLimb: null },
        { part: '右臂', hp: 80, hitWeight: 40, cutLimb: '食人族斯卡夫的右臂残肢' },
        { part: '左臂', hp: 80, hitWeight: 80, cutLimb: '食人族斯卡夫的左臂残肢' },
        { part: '右腿', hp: 80, hitWeight: 80, cutLimb: '食人族斯卡夫的右腿残肢' },
        { part: '左腿', hp: 80, hitWeight: 80, cutLimb: '食人族斯卡夫的左腿残肢' }
      ],
      weather: {
        immune: ['酸'],
        notImmune: ['燃烧', '沙尘暴', '毒气'],
        note: '资料原文免疫项为“酸”（与食人族页的酸性地面/酸雨/在酸液中游泳同属酸类）；本项仅记录，本地未接入天气系统。'
      },
      equipmentSlots: ['铠甲', '裤子', '头盔', '衬衫', '靴子'],
      equipmentSlotNote: '资料列出的槽位为 铠甲/裤子/头盔/衬衫/靴子；本地战斗护甲槽“鞋子”对应资料“靴子”。',
      xp: {
        bonuses: [{ skill: '烹饪', multiplier: 1.2, note: '获取经验速率略微加快 +20%' }],
        penalties: [{ skill: '耕作', note: '减益；资料未给具体倍率' }],
        note: '资料：烹饪经验 +20%；耕作减益（未给数值）。本地只录入资料，不改既有技能经验表。'
      },
      detail: '与其他食人族相比，它们的身体要小得多。',
      cutLimbNote: '资料列出各肢体断肢种类（食人族斯卡夫的右/左臂残肢、右/左腿残肢）；本地断肢没有分种族残肢物品，仅录入数据。',
      note: '食人族斯卡夫（Cannibal Skav）为干瘦食人族独有的种族；玩家不能在开局中选择该种族，也没有任何特殊招募角色属于这个种族。'
    }
  };

  // ---- Village buildings -----------------------------------------------------------
  // Reference wording: 小屋(3个) 小帐篷（4个） 中型帐篷（8-10个） 篝火 烹饪坑 屠宰桌
  // 尖顶笼子(26-30个) 食人族储具 临时墙. Items without a stated count keep count: null.
  var VILLAGE_BUILDINGS = [
    { id: 'hut', name: '小屋', count: 3, countBasis: 'reference' },
    { id: 'small-tent', name: '小帐篷', count: 4, countBasis: 'reference' },
    { id: 'medium-tent', name: '中型帐篷', count: { min: 8, max: 10 }, countBasis: 'reference' },
    { id: 'campfire', name: '篝火', count: null, countBasis: 'reference-unstated' },
    { id: 'cooking-pit', name: '烹饪坑', count: null, countBasis: 'reference-unstated' },
    { id: 'butcher-table', name: '屠宰桌', count: null, countBasis: 'reference-unstated' },
    { id: 'spike-cage', name: '尖顶笼子', count: { min: 26, max: 30 }, countBasis: 'reference' },
    { id: 'cannibal-storage', name: '食人族储具', count: null, countBasis: 'reference-unstated' },
    { id: 'makeshift-wall', name: '临时墙', englishName: 'Makeshift Wall', count: null, countBasis: 'reference-unstated', note: '这些墙壁由废金属板组成，顶部有倒钩铁丝网。这种墙上面不能行走，也不能放置炮塔。' }
  ];

  var VILLAGE_NOTES = [
    '食人族之村是食人族的城镇，是食人族们的集结地和休息区；主要由帐篷、露营床、临时金属棚和囚笼组成。',
    '食人族的多个小队通常在村庄附近巡逻。',
    '食人族平原上有三个食人族之村：其中两个在食人族之都的西南，还有一个在食人族之都的东南；黑暗之指也有两个食人族之村。',
    '由于食人族平原与紫色沙漠接壤，玩家在附近时经常能遇见尖叫土匪帮与食人族发生冲突，因此该地区的食人族之村的囚笼里通常会关押着尖叫土匪。',
    '食人族猎人开局会随机出生在一个食人族之村中。'
  ];

  // ---- 食人族之都 landmarks & documented item clues (v0.120) ------------------------
  // Source wording (2027-01-01 食人族之都 page): "玩家可以在食人族大巫的小屋内找到俘虏日记。"
  // The reference gives no English name, no count, no pickup rules and no description of the
  // diaries; keep this as read-only reference data. No building entry, no loot container and
  // no journal/inventory item is generated by the local prototype.
  var CAPITAL_LANDMARKS = [
    {
      id: 'grand_wizard_hut',
      name: '食人族大巫的小屋',
      place: '食人族之都',
      kind: 'hut',
      items: ['俘虏日记'],
      enterable: false,
      note: '食人族之都内的一处小屋，食人族大巫在此居住；世界书：玩家可以在食人族大巫的小屋内找到俘虏日记。资料未给小屋数量、外观或进入规则，本地仅作资料记录，不开放为可进入建筑。'
    }
  ];
  var SPECIAL_ITEMS = {
    '俘虏日记': {
      id: 'captive_diaries',
      name: '俘虏日记',
      place: '食人族之都',
      landmark: '食人族大巫的小屋',
      note: '世界书：玩家可以在食人族大巫的小屋内找到俘虏日记。资料未给数量、内容、可读文本或拾取规则，本地仅记录来源地点，不生成物品、不接入日志/阅读界面。'
    }
  };

  function capitalLandmarks(placeName) {
    var key = clean(placeName || '食人族之都');
    return clone(CAPITAL_LANDMARKS.filter(function(l) { return l.place === key; }));
  }

  var TOWNS = [
    { name: '食人族之都', englishName: 'Cannibal Capital', type: 'town', region: '食人族平原', controlled: true, notable: ['食人族大巫'], landmarks: CAPITAL_LANDMARKS.map(function(l) { return l.name; }), note: '食人族控制的城镇；食人族大巫居住于此。世界书：这里有许多食人族（角色）和干瘦食人族，此外至少有四个食人族领袖，其中两个会护卫食人族大巫；玩家可以在食人族大巫的小屋内找到俘虏日记（小屋与俘虏日记仅作资料记录）。' },
    { name: '食人族之村', englishName: 'Cannibal Villages', type: 'village', regions: ['食人族平原', '黑暗之指'], worldCount: 5, controlled: true, note: '食人族平原三座、黑暗之指两座（世界地图快照共 5 处）。' },
    { name: '第一村庄', englishName: 'First Village', type: 'village', region: '黑暗之指', controlled: true, notable: ['肉大人'], note: '黑暗之指极北处的偏僻食人族村庄；肉大人和他的副手们住在这里（世界书：由铁皮棚屋和帐篷围着中央的一片囚笼组成）。' },
    { name: '疑惧实验室', englishName: 'Suspicious Lab', type: 'ruin', region: '洪泛地', controlled: true, note: '洪泛地的古代实验室，如今被一大群食人族占据。' },
    { name: '食人族（巢穴）', englishName: 'Cannibal Nest', type: 'nest', region: '', controlled: true, note: '资料列出的食人族控制地点之一；世界地图快照未单列同名地点。' }
  ];

  // ---- Role stats ------------------------------------------------------------------
  var ATTRIBUTE_NOTES = {
    '敏捷': '资料原文「灵巧性」',
    '感知': '资料原文「知觉」',
    '智力': '资料未给，本地沿用模板回退值 3',
    '魅力': '资料未给，本地沿用模板回退值 3'
  };
  var COMMON_SKILL_NOTES = {
    '开锁': '资料原文「撬锁」',
    '科学': '资料固定 1；本地整数 schema 取 1',
    '耕作': '资料固定 0.8；本地整数 schema 取 1',
    '烹饪': '资料固定 1.2；本地整数 schema 取 1'
  };

  /** Build the six weapon skills with the same range, as listed by every cannibal role table. */
  function makeSkills(p) {
    return {
      '近战攻击': p.attack, '近战防御': p.defense, '躲闪': p.dodge, '武术': p.martial,
      '武士刀': p.weapon, '军刀': p.weapon, '砍刀': p.weapon, '重型武器': p.weapon, '钝器': p.weapon, '长柄刀': p.weapon,
      '炮塔': p.turret, '十字弩': p.crossbow, '精准射击': p.marksman,
      '潜行': p.stealth, '开锁': p.lockpick, '偷窃': p.steal, '暗杀': p.assassination,
      '奔跑': p.run, '游泳': p.swim,
      '战地医生': p.medic, '工程师': p.engineer, '机器人学': p.robotics, '科学': p.science,
      '武器工匠': p.weaponsmith, '盔甲工匠': p.armorsmith, '十字弩工匠': p.crossbowSmith, '劳动': p.labor,
      '耕作': p.farming, '烹饪': p.cooking
    };
  }

  var ANCIENT_GRADES = ['mid-grade-salvage', 'old-refitted-blade', 'refitted-blade'];
  function ancientWeapon(slug) { return ANCIENT_GRADES.map(function(g) { return slug + '--' + g; }); }
  var LOW_GRADES = ['rusted-junk', 'rusting-blade'];
  function lowWeapon(slug) { return LOW_GRADES.map(function(g) { return slug + '--' + g; }); }

  var ROLES = {
    cannibal: {
      id: 'cannibal',
      kind: 'generic',
      label: '食人族',
      englishName: 'Cannibal',
      aliases: ['食人族', 'Cannibal', 'cannibal'],
      faction: '食人族',
      race: '食人族',
      fcsType: 'OT_BANDIT',
      femaleChance: 0.5,
      gender: null,
      threat: 2,
      description: '食人族派系的一般角色，最常见的食人族战士；身体涂着红色颜料，是食人族巡逻队和营地守卫的主力。',
      thought: '盯着外来者，像在估量一块会走路的肉。',
      location: null,
      attributes: { '力量': r(17, 5), '韧性': r(17, 5), '敏捷': r(17, 5), '感知': r(1, 5) },
      attributeNotes: clone(ATTRIBUTE_NOTES),
      skills: makeSkills({
        attack: r(17, 5), defense: r(17, 5), dodge: r(1.7, 5), martial: r(1.7, 5), weapon: r(17, 5),
        turret: r(17, 5), crossbow: r(1, 5), marksman: r(17, 5),
        stealth: r(1, 5), lockpick: r(1, 5), steal: r(1, 5), assassination: fx(8.5),
        run: r(17, 5), swim: r(17, 5), medic: r(17, 5), engineer: r(1, 5), robotics: r(1, 5), science: fx(1),
        weaponsmith: r(1, 5), armorsmith: r(1, 5), crossbowSmith: fx(1), labor: fx(1), farming: fx(1), cooking: fx(1)
      }),
      skillNotes: Object.assign({ '暗杀': '资料固定 8.5；本地整数 schema 取整为 9' }, COMMON_SKILL_NOTES),
      equipment: { weaponMaker: '古人', weaponBase: '血肉砍刀', weaponIds: ancientWeapon('flesh-cleaver'), armors: [], armorQuality: null },
      inventory: { '基础急救包': 1 },
      bounty: null,
      spawn: { towns: true, raidEvents: true, wild: { regions: ['巴斯特', '狂战士之国', '食人族平原', '黑暗之指', '隐匿森林', '北部海岸', '紫色沙漠'], size: [6, 25] } },
      notes: ['出现在食人族控制的城镇内、参与食人族偷袭事件；野外以 6~25 人规模小队出现在 7 个区域。', '武器制造者 古人，近战武器 血肉砍刀；物品栏 基础急救包×1；性别 50% 为女。']
    },
    scrawny_cannibal: {
      id: 'scrawny_cannibal',
      kind: 'generic',
      label: '干瘦食人族',
      englishName: 'Scrawny Cannibal',
      aliases: ['干瘦食人族', 'Scrawny Cannibal', 'scrawny cannibal'],
      faction: '食人族',
      race: '食人族斯卡夫',
      fcsType: 'OT_BANDIT',
      femaleChance: 0.5,
      gender: null,
      threat: 1,
      description: '食人族派系中最弱小的单位，身材矮小、体态佝偻，身上涂着黄绿色颜料而非红色。',
      thought: '弓着背，躲在同族身后，眼睛却一直盯着倒下的人。',
      location: null,
      attributes: { '力量': r(9, 3), '韧性': r(9, 3), '敏捷': r(9, 3), '感知': r(1, 3) },
      attributeNotes: clone(ATTRIBUTE_NOTES),
      skills: makeSkills({
        attack: r(9, 3), defense: r(9, 3), dodge: r(0.9, 3), martial: r(0.9, 3), weapon: r(9, 3),
        turret: r(9, 3), crossbow: r(1, 3), marksman: r(9, 3),
        stealth: r(1, 3), lockpick: r(1, 3), steal: r(1, 3), assassination: fx(4.5),
        run: r(9, 3), swim: r(9, 3), medic: r(9, 3), engineer: r(1, 3), robotics: r(1, 3), science: fx(1),
        weaponsmith: r(1, 3), armorsmith: r(1, 3), crossbowSmith: fx(1), labor: fx(1), farming: fx(1), cooking: fx(1)
      }),
      skillNotes: Object.assign({ '暗杀': '资料固定 4.5；本地整数 schema 取整为 5' }, COMMON_SKILL_NOTES),
      equipment: { weaponMaker: '未知', weaponBase: '铁棍', weaponIds: lowWeapon('iron-stick'), armors: [], armorQuality: null },
      inventory: { '基础急救包': 1 },
      inventoryNote: '资料只写“基础急救包”未写数量，本地取 1。',
      bounty: null,
      spawn: { towns: true, raidEvents: false, wild: { regions: ['食人族平原', '黑暗之指', '渣滓'], size: null } },
      notes: ['分布在食人族平原、黑暗之指、渣滓等地。', '如果附近有食人族营地，会把昏迷的角色囚禁到营地里；离营地不够近则留在原地（资料行为，本地未接入）。', '武器制造者 未知，近战武器 铁棍；物品栏 基础急救包；性别 50% 为女。']
    },
    cannibal_chief: {
      id: 'cannibal_chief',
      kind: 'generic',
      label: '食人族领袖',
      englishName: 'Cannibal Chief',
      aliases: ['食人族领袖', 'Cannibal Chief', 'cannibal chief'],
      faction: '食人族',
      race: '食人族',
      fcsType: 'OT_BANDIT',
      femaleChance: 0,
      gender: '男',
      threat: 3,
      description: '比普通食人族强大的食人族领袖；只会出现在食人族控制的城镇内。',
      thought: '站在营地中央发号施令，盘算着下一批猎物。',
      location: null,
      attributes: { '力量': r(40, 6), '韧性': r(30, 6), '敏捷': r(30, 6), '感知': r(1, 6) },
      attributeNotes: clone(ATTRIBUTE_NOTES),
      skills: makeSkills({
        attack: r(30, 6), defense: r(30, 6), dodge: r(3, 6), martial: r(3, 6), weapon: r(30, 6),
        turret: r(30, 6), crossbow: r(1, 6), marksman: r(30, 6),
        stealth: r(1, 6), lockpick: r(1, 6), steal: r(1, 6), assassination: fx(15),
        run: r(30, 6), swim: r(30, 6), medic: r(30, 6), engineer: r(1, 6), robotics: r(1, 6), science: fx(1),
        weaponsmith: r(1, 6), armorsmith: r(1, 6), crossbowSmith: fx(1), labor: fx(1), farming: fx(1), cooking: fx(1)
      }),
      skillNotes: Object.assign({}, COMMON_SKILL_NOTES),
      equipment: { weaponMaker: '古人', weaponBase: '血肉砍刀', weaponIds: ancientWeapon('flesh-cleaver'), armors: [], armorQuality: null },
      inventory: { '基础急救包': 1 },
      bounty: { chance: 0.5, amount: 10000, factions: ['联合城', '圣国'], claimFaction: '联合城', note: '50% 概率被联合城和圣国悬赏 10,000 开币；本地仅联合城悬赏可移交，圣国悬赏只记录。' },
      spawn: { towns: true, raidEvents: false, wild: null },
      notes: ['只会出现在食人族控制的城镇内。', '有 50% 概率被联合城和圣国悬赏 10,000 开币。', '武器制造者 古人，近战武器 血肉砍刀；物品栏 基础急救包×1；性别 男。']
    },

    // ---- Special characters --------------------------------------------------------
    mighty_canhead: {
      id: 'mighty_canhead',
      kind: 'special',
      label: '大力士罐头人',
      englishName: 'Mighty Canhead',
      aliases: ['大力士罐头人', '大力罐头人', 'Mighty Canhead', 'mighty canhead'],
      faction: '食人族',
      race: '食人族',
      fcsType: 'OT_BANDIT',
      femaleChance: 0,
      gender: '男',
      threat: 3,
      description: '食人族派系的特殊角色，会在“大力士罐头人（事件）”中出现；被圣国、沙克王国和联合城悬赏 20,000 开币。',
      thought: '啊啊啊啊啊啊啊！ 大力罐头人！ 给罐头人的肉！',
      quotes: ['啊啊啊啊啊啊啊！ 大力罐头人！ 给罐头人的肉！'],
      location: null,
      event: '大力士罐头人（事件）',
      attributes: { '力量': r(60, 6), '韧性': r(30, 6), '敏捷': r(30, 6), '感知': r(1, 6) },
      attributeNotes: clone(ATTRIBUTE_NOTES),
      skills: makeSkills({
        attack: r(30, 6), defense: r(30, 6), dodge: r(3, 6), martial: r(3, 6), weapon: r(30, 6),
        turret: r(30, 6), crossbow: r(1, 6), marksman: r(30, 6),
        stealth: r(1, 6), lockpick: r(1, 6), steal: r(1, 6), assassination: fx(15),
        run: r(30, 6), swim: r(30, 6), medic: r(30, 6), engineer: r(1, 6), robotics: r(1, 6), science: fx(1),
        weaponsmith: r(1, 6), armorsmith: r(1, 6), crossbowSmith: fx(1), labor: fx(1), farming: fx(1), cooking: fx(1)
      }),
      skillNotes: Object.assign({}, COMMON_SKILL_NOTES),
      equipment: {
        weaponMaker: '古人', weaponBase: '月刃刀', weaponIds: ancientWeapon('moon-cleaver'),
        armorQuality: { base: 'standard', upgrade: 'high', upgradeChance: 0.05 },
        armors: ['tin-can'], armorBaseNames: { 'tin-can': '锡罐（头盔）' }
      },
      inventory: { '基础急救包': 1 },
      inventoryNote: '资料只写“基础急救包”未写数量，本地取 1。',
      bounty: { chance: 1, amount: 20000, factions: ['圣国', '沙克王国', '联合城'], claimFaction: '联合城', note: '被圣国、沙克王国和联合城悬赏 20,000 开币；本地仅联合城悬赏可移交，其余派系悬赏只记录。' },
      spawn: { towns: false, raidEvents: false, wild: null, event: '大力士罐头人（事件）' },
      notes: ['在“大力士罐头人（事件）”中出现（事件本身未接入）。', '武器制造者 古人，近战武器 月刃刀；护甲品质 [标准]（5% 概率为 [高]）；头盔 锡罐；物品栏 基础急救包；性别 男。']
    },
    meat_lord: {
      id: 'meat_lord',
      kind: 'special',
      label: '肉大人',
      englishName: 'Meat Lord',
      aliases: ['肉大人', 'Meat Lord', 'meat lord'],
      faction: '食人族',
      race: '食人族',
      fcsType: 'OT_BANDIT',
      femaleChance: 0,
      gender: '男',
      threat: 3,
      description: '食人族的头目之一，位于黑暗之指的第一村庄；被圣国、联合城和沙克王国通缉 30,000 开币。',
      thought: '好多肉。',
      quotes: ['肉？有嚼劲的肉。真的，真的有嚼劲。可能会很好吃，呃。', '好多肉。'],
      location: '黑暗之指 - 第一村庄',
      locationNote: '位于黑暗之指的第一村庄；肉大人的屋子里存有大量肉原料（容器掉落本地未接入）。',
      attributes: { '力量': r(80, 6), '韧性': r(40, 6), '敏捷': r(40, 6), '感知': r(1, 6) },
      attributeNotes: clone(ATTRIBUTE_NOTES),
      skills: makeSkills({
        attack: r(40, 6), defense: r(40, 6), dodge: r(4, 6), martial: r(4, 6), weapon: r(40, 6),
        turret: r(40, 6), crossbow: r(1, 6), marksman: r(40, 6),
        stealth: r(1, 6), lockpick: r(1, 6), steal: r(1, 6), assassination: fx(20),
        run: r(40, 6), swim: r(40, 6), medic: r(40, 6), engineer: r(1, 6), robotics: r(1, 6), science: fx(1),
        weaponsmith: r(1, 6), armorsmith: r(1, 6), crossbowSmith: fx(1), labor: fx(1), farming: fx(1), cooking: fx(1)
      }),
      skillNotes: Object.assign({}, COMMON_SKILL_NOTES),
      equipment: { weaponMaker: '古人', weaponBase: '长砍刀', weaponIds: ancientWeapon('long-cleaver'), armors: [], armorQuality: null },
      inventory: { '基础急救包': 1 },
      inventoryNote: '资料只写“基础急救包”未写数量，本地取 1。',
      bounty: { chance: 1, amount: 30000, factions: ['圣国', '联合城', '沙克王国'], claimFaction: '联合城', note: '被圣国、联合城和沙克王国通缉 30,000 开币；本地仅联合城悬赏可移交，其余派系悬赏只记录。' },
      spawn: { towns: false, raidEvents: false, wild: null, place: '第一村庄' },
      notes: ['位于黑暗之指的第一村庄。', '武器制造者 古人，近战武器 长砍刀；物品栏 基础急救包；性别 男。', '肉大人含糊不清的发音似乎证明了芬奇的猜想：食人族是退化的人类。']
    },
    cannibal_grand_wizard: {
      id: 'cannibal_grand_wizard',
      kind: 'special',
      label: '食人族大巫',
      englishName: 'Cannibal Grand Wizard',
      aliases: ['食人族大巫', '食人族大巫师', 'Cannibal Grand Wizard', 'cannibal grand wizard'],
      faction: '食人族',
      race: '食人族',
      fcsType: 'OT_BANDIT',
      femaleChance: 0,
      gender: '男',
      threat: 3,
      description: '食人族派系的头目，位于食人族之都；被圣国、沙克王国和联合城悬赏 40,000 开币。',
      thought: '端坐在食人族之都的营地深处，等着猎物被拖到面前。',
      quotes: ['食人族的领袖。具体魔法力量未知。'],
      location: '食人族之都',
      locationNote: '位于食人族之都；世界书：这里有许多食人族和干瘦食人族，至少有四个食人族领袖，其中两个护卫食人族大巫（本地原型编制取 4 名领袖并固定 1 名大巫）；玩家可以在食人族大巫的小屋内找到俘虏日记（资料记录，未接入拾取/物品系统）。',
      attributes: { '力量': r(50, 6), '韧性': r(50, 6), '敏捷': r(50, 6), '感知': r(1, 6) },
      attributeNotes: clone(ATTRIBUTE_NOTES),
      skills: makeSkills({
        attack: r(50, 6), defense: r(50, 6), dodge: r(5, 6), martial: r(5, 6), weapon: r(50, 6),
        turret: r(50, 6), crossbow: r(1, 6), marksman: r(50, 6),
        stealth: r(1, 6), lockpick: r(1, 6), steal: r(1, 6), assassination: fx(25),
        run: r(50, 6), swim: r(50, 6), medic: r(50, 6), engineer: r(1, 6), robotics: r(1, 6), science: fx(1),
        weaponsmith: r(1, 6), armorsmith: r(1, 6), crossbowSmith: fx(1), labor: fx(1), farming: fx(1), cooking: fx(1)
      }),
      skillNotes: Object.assign({}, COMMON_SKILL_NOTES),
      equipment: {
        weaponMaker: '古人', weaponBase: '月刃刀', weaponIds: ancientWeapon('moon-cleaver'),
        armorQuality: { base: 'standard', upgrade: 'high', upgradeChance: 0.05 },
        armors: ['holy-chest-plate'], armorBaseNames: { 'holy-chest-plate': '神圣胸甲（铠甲）' }
      },
      inventory: { '基础急救包': 1 },
      bounty: { chance: 1, amount: 40000, factions: ['圣国', '沙克王国', '联合城'], claimFaction: '联合城', note: '被圣国、沙克王国和联合城悬赏 40,000 开币；本地仅联合城悬赏可移交，其余派系悬赏只记录。' },
      spawn: { towns: true, raidEvents: false, wild: null, place: '食人族之都' },
      notes: ['位于食人族之都。', '武器制造者 古人，近战武器 月刃刀；护甲品质 [标准]（5% 概率为 [高]）；铠甲 神圣胸甲；物品栏 基础急救包×1；性别 男。', '资料注：数据已考虑种族经验乘数；NPC 也可以在战斗中升级。', '世界书：食人族大巫的小屋内有俘虏日记（资料只记录位置，未接入拾取/物品栏/日志系统）。']
    }
  };

  var SPECIAL_ROLE_IDS = ['mighty_canhead', 'meat_lord', 'cannibal_grand_wizard'];
  var GENERIC_ROLE_IDS = ['cannibal', 'scrawny_cannibal', 'cannibal_chief'];

  // ---- Local-prototype stronghold rosters -------------------------------------------
  // 食人族之都 is the only cannibal place inside the default major-town generation scope.
  // The reference gives 食人族大巫's location (食人族之都), 肉大人's location (第一村庄) and
  // the 食人族 role's presence in cannibal towns, but no exact town roster. Counts below are
  // a LOCAL PROTOTYPE; the worldbook remark "至少四个食人族领袖，其中两个护卫大巫" is used
  // for the four chiefs. Villages/ruin remain data-only and are not auto-generated by default.
  var TOWN_ROSTERS = {
    localPrototype: true,
    note: '资料未给逐城驻留人数；以下为本地原型编制。食人族之都：食人族大巫×1（资料位置）、食人族领袖×4（世界书“至少四个”）、食人族×6、干瘦食人族×4（本地原型数量）。食人族之村/第一村庄/疑惧实验室等次要地点默认不自动生成，仅显式开启时按表生成。',
    places: {
      '食人族之都': [
        { roleId: 'cannibal_grand_wizard', count: 1, fixedName: '食人族大巫', basis: 'reference: 食人族大巫位于食人族之都' },
        { roleId: 'cannibal_chief', count: 4, basis: 'reference-lore: 世界书“至少四个食人族领袖，其中两个护卫食人族大巫”；本地取 4' },
        { roleId: 'cannibal', count: 6, basis: 'local-prototype' },
        { roleId: 'scrawny_cannibal', count: 4, basis: 'local-prototype' }
      ],
      '第一村庄': [
        { roleId: 'meat_lord', count: 1, fixedName: '肉大人', basis: 'reference: 肉大人位于黑暗之指的第一村庄' },
        { roleId: 'cannibal_chief', count: 1, basis: 'local-prototype' },
        { roleId: 'cannibal', count: 4, basis: 'local-prototype' },
        { roleId: 'scrawny_cannibal', count: 2, basis: 'local-prototype' }
      ],
      '食人族之村': [
        { roleId: 'cannibal_chief', count: 1, basis: 'local-prototype' },
        { roleId: 'cannibal', count: 4, basis: 'local-prototype' },
        { roleId: 'scrawny_cannibal', count: 2, basis: 'local-prototype' }
      ],
      '疑惧实验室': [
        { roleId: 'cannibal', count: 4, basis: 'local-prototype' },
        { roleId: 'scrawny_cannibal', count: 2, basis: 'local-prototype' }
      ],
      '食人族（巢穴）': [
        { roleId: 'cannibal', count: 4, basis: 'local-prototype' },
        { roleId: 'scrawny_cannibal', count: 2, basis: 'local-prototype' }
      ]
    },
    default: [
      { roleId: 'cannibal', count: 4, basis: 'local-prototype' },
      { roleId: 'scrawny_cannibal', count: 2, basis: 'local-prototype' }
    ]
  };

  var FACTION = {
    id: 'cannibals',
    name: '食人族',
    englishName: 'Cannibals',
    aliases: ['Cannibals', 'Cannibal'],
    description: '食人族（Cannibals）是一群生活在食人族平原、黑暗之指及其周边区域的敌对派系。',
    factionRegions: REGIONS.factionRegions.slice(),
    towns: TOWNS.map(function(t) { return t.name; }),
    specialRoles: SPECIAL_ROLE_IDS.slice(),
    genericRoles: GENERIC_ROLE_IDS.slice(),
    relations: clone(RELATIONS)
  };

  function isRoleId(id) { return Object.prototype.hasOwnProperty.call(ROLES, id); }
  function roleById(id) { return isRoleId(id) ? clone(ROLES[id]) : null; }
  function roleLabel(id) { return isRoleId(id) ? ROLES[id].label : ''; }
  function templateIdFor(id) { return 'cannibal-role-' + clean(id) + '-v1'; }
  function isCannibalFaction(name) {
    var n = clean(name).toLowerCase();
    return n === '食人族' || n === 'cannibals' || n === 'cannibal';
  }
  function isCannibalPlace(place) {
    if (!place || typeof place !== 'object') return false;
    var f = place.faction || {};
    return isCannibalFaction(f.zh) || isCannibalFaction(f.en) || isCannibalFaction(place.factionName);
  }
  function townRoster(placeName) {
    var key = clean(placeName);
    return clone(TOWN_ROSTERS.places[key] || TOWN_ROSTERS.default);
  }
  function factionProfile() {
    return {
      id: FACTION.id,
      label: FACTION.name,
      englishName: FACTION.englishName,
      aliases: FACTION.aliases.slice(),
      buildings: [],
      relations: clone(RELATIONS),
      towns: FACTION.towns.slice(),
      notes: '食人族派系档案（食人族之都等食人族控制地点不开放通用酒吧/商店/小型住宅建筑）；食人族之都按食人族据点生成驻留成员（本地原型编制），食人族大巫的小屋与俘虏日记仅作资料记录（不开放为可进入建筑或拾取物品），食人族之村等次要地点默认不自动生成。资料见 KenshiCannibals。'
    };
  }

  var SPECIALS = {};
  SPECIAL_ROLE_IDS.forEach(function(id) { SPECIALS[id] = clone(ROLES[id]); });

  return {
    VERSION: VERSION,
    FACTION: clone(FACTION),
    RELATIONS: clone(RELATIONS),
    BEHAVIOR: clone(BEHAVIOR),
    REGIONS: clone(REGIONS),
    RACES: clone(RACES),
    TOWNS: clone(TOWNS),
    VILLAGE_BUILDINGS: clone(VILLAGE_BUILDINGS),
    VILLAGE_NOTES: VILLAGE_NOTES.slice(),
    CAPITAL_LANDMARKS: clone(CAPITAL_LANDMARKS),
    SPECIAL_ITEMS: clone(SPECIAL_ITEMS),
    capitalLandmarks: capitalLandmarks,
    ROLES: clone(ROLES),
    SPECIALS: clone(SPECIALS),
    GENERIC_ROLE_IDS: GENERIC_ROLE_IDS.slice(),
    SPECIAL_ROLE_IDS: SPECIAL_ROLE_IDS.slice(),
    TOWN_ROSTERS: clone(TOWN_ROSTERS),
    isRoleId: isRoleId,
    roleById: roleById,
    roleLabel: roleLabel,
    templateIdFor: templateIdFor,
    isCannibalFaction: isCannibalFaction,
    isCannibalPlace: isCannibalPlace,
    townRoster: townRoster,
    factionProfile: factionProfile
  };
});
