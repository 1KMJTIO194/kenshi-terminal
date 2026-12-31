/* =================================================================================
   KenshiCombatNpc — local procedural NPC challenger generator (prototype stage 2a)
   Pure, deterministic, data-validated. Every equipment choice resolves to the online
   wiki snapshot in kenshi-combat-data.js. This is NOT LLM-generated narrative yet;
   it is the local, reproducible baseline that future AI NPC generation can replace.
   ================================================================================= */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./kenshi-combat-data.js'), require('./kenshi-locale.js'), require('./kenshi-skills.js'), require('./kenshi-npc-templates.js'), require('./kenshi-npc-roles.js'), require('./kenshi-shinobi-thieves.js'), require('./kenshi-cannibals.js'));
  else root.KenshiCombatNpc = factory(root.KenshiCombatData, root.KenshiLocale, root.KenshiSkills, root.KenshiNpcTemplates, root.KenshiNpcRoles, root.KenshiShinobiThieves, root.KenshiCannibals);
})(typeof self !== 'undefined' ? self : this, function(Data, Locale, Skills, Templates, Roles, Shinobi, Cannibals) {
  'use strict';
  if (!Data) throw new Error('KenshiCombatNpc requires KenshiCombatData');
  if (!Skills) throw new Error('KenshiCombatNpc requires KenshiSkills');
  if (!Templates) throw new Error('KenshiCombatNpc requires KenshiNpcTemplates');
  if (!Roles) throw new Error('KenshiCombatNpc requires KenshiNpcRoles');
  var VERSION = 'npc-generator-0.2';
  var TIER_LABEL = { 1: '入门', 2: '有挑战', 3: '高难' };
  var WEAPON_NAMES = ['Iron Club', 'Iron Stick', 'Katana', 'Nodachi', 'Wakizashi', 'Ringed Sabre', 'Short-Cleaver', 'Mercenary Club', 'Staff'];
  // Base thievery profile per archetype. Other missing skills are derived below so
  // every detailed NPC profile has all 35 schema-v3 skills instead of only five.
  var THIEF_DEFAULTS = {
    scrap_apprentice: { '潜行': 2, '开锁': 1, '偷窃': 2, '暗杀': 1 },
    dust_nomad: { '潜行': 3, '开锁': 1, '偷窃': 1, '暗杀': 1 },
    shek_exile: { '潜行': 2, '开锁': 1, '偷窃': 1, '暗杀': 1 },
    hive_stalker: { '潜行': 8, '开锁': 4, '偷窃': 7, '暗杀': 5 },
    skeleton_watch: { '潜行': 1, '开锁': 1, '偷窃': 1, '暗杀': 1 }
  };
  var WEAPON_SKILLS = ['武士刀', '军刀', '砍刀', '重型武器', '钝器', '长柄刀'];
  var BASE_ATTRIBUTES = ['力量', '敏捷', '韧性', '感知', '智力', '魅力'];
  var DETAIL_SKILLS = Skills.ALL_SKILLS.filter(function(n) { return BASE_ATTRIBUTES.indexOf(n) === -1; });

  function numeric(v, fallback) { var n = Number(v); return Number.isFinite(n) ? n : fallback; }
  /** Fill all 35 skills deterministically, retaining provided values and adding derived defaults. */
  function completeSkills(baseSkills, attrs, archetypeId, weaponName) {
    var out = clone(baseSkills || {}), a = attrs || {};
    if (out['急救'] !== undefined && out['战地医生'] === undefined) out['战地医生'] = out['急救'];
    delete out['急救'];
    if (out['闪避'] !== undefined && out['躲闪'] === undefined) out['躲闪'] = out['闪避'];
    delete out['闪避'];
    var weapon = Data.getWeapon(weaponName);
    var activeWeaponSkill = weapon && weapon.slug ? Skills.weaponSkillForSlug(weapon.slug) : '';
    var atk = Math.max(1, numeric(out['近战攻击'], 1));
    var run = Math.max(1, numeric(out['奔跑'], 1));
    var perception = Math.max(1, numeric(a['感知'], 1));
    var intelligence = Math.max(1, numeric(a['智力'], 1));
    var thief = THIEF_DEFAULTS[archetypeId] || {};
    DETAIL_SKILLS.forEach(function(name) {
      if (Number.isFinite(Number(out[name])) && Number(out[name]) >= 1) { out[name] = Math.round(Number(out[name])); return; }
      var val = 1;
      if (WEAPON_SKILLS.indexOf(name) !== -1) val = Math.max(1, atk - (name === activeWeaponSkill ? 0 : 1));
      else if (thief[name] !== undefined) val = thief[name];
      else if (name === '游泳') val = Math.max(1, Math.round(run / 2));
      else if (name === '炮塔' || name === '十字弩' || name === '精准射击') val = Math.max(1, Math.round(perception / 2));
      else if (name === '战地医生') val = Math.max(1, Math.round(atk / 2));
      else if (name === '工程师' || name === '机器人学' || name === '科学') val = Math.max(1, Math.round(intelligence / 2));
      else if (['劳动', '耕作', '烹饪', '武器工匠', '盔甲工匠', '十字弩工匠'].indexOf(name) !== -1) val = Math.max(1, Math.round(intelligence / 3));
      out[name] = val;
    });
    return out;
  }

  // Gear entries are canonical online record ids. They are resolved to display names at generation time.
  var ARCHETYPES = [
    {
      id: 'scrap_apprentice', title: '拾荒学徒', names: ['灰耳·阿砾', '小疤·七斤', '沙眼·木棘', '瘦狼·阿麦'], tier: 1, race: '绿原之子',
      attrs: { '力量': 3, '敏捷': 3, '韧性': 2, '感知': 3, '智力': 2, '魅力': 2 }, skills: { '近战攻击': 2, '近战防御': 2, '闪避': 3, '奔跑': 4, '武术': 1, '急救': 1 },
      ai: { aim: 'random', heavyChance: 0.12 }, gear: [
        { weapon: 'iron-club--rusted-junk', armors: ['rag-shirt--shoddy'] },
        { weapon: 'short-cleaver--rusting-blade', armors: ['rag-shirt--shoddy'] },
        { weapon: 'wakizashi--old-refitted-blade', armors: ['dyed-robes--standard'] }
      ], flavor: ['刚从废墟里爬出来，满身尘土，只想抢走你手里的食物。', '饿得两眼发直，手里的破铁却握得很紧。', '在垃圾堆边上长大，知道怎样用最便宜的武器换命。']
    },
    {
      id: 'dust_nomad', title: '沙原游民', names: ['沙棘·褐袍', '砾沙·独眼', '枯麦·伊萨', '灰烬·阿图'], tier: 1, race: '焦土之子',
      attrs: { '力量': 3, '敏捷': 4, '韧性': 2, '感知': 3, '智力': 2, '魅力': 3 }, skills: { '近战攻击': 3, '近战防御': 2, '闪避': 3, '奔跑': 4, '武术': 1, '急救': 1 },
      ai: { aim: 'random', heavyChance: 0.15 }, gear: [
        { weapon: 'iron-stick--rusting-blade', armors: ['rag-shirt--shoddy'] },
        { weapon: 'short-cleaver--rusting-blade', armors: ['dyed-robes--standard'] },
        { weapon: 'iron-club--rusting-blade', armors: ['leather-vest--shoddy'] }
      ], flavor: ['沙暴里走散的旅人，把每位陌生人都当成追兵。', '在大沙漠靠拾荒活了下来，眼神比刀还冷。', '背着一只空水囊，开口前先掂量你的武器。']
    },
    {
      id: 'shek_exile', title: '沙克流亡剑士', names: ['裂角·拉兹', '断牙·格鲁', '红沙·乌拉', '铁颚·库克'], tier: 2, race: '沙克族',
      attrs: { '力量': 5, '敏捷': 3, '韧性': 5, '感知': 3, '智力': 3, '魅力': 3 }, skills: { '近战攻击': 3, '近战防御': 2, '闪避': 2, '奔跑': 3, '武术': 2, '急救': 1 },
      ai: { aim: '躯干', heavyChance: 0.20 }, gear: [
        { weapon: 'short-cleaver--refitted-blade', armors: ['armoured-rags--shoddy', 'samurai-clothpants--standard'] },
        { weapon: 'ringed-sabre--old-refitted-blade', armors: ['armoured-rags--shoddy', 'leather-vest--shoddy'] },
        { weapon: 'katana--catun-no-1', armors: ['leather-shirt--standard', 'samurai-clothpants--standard'] }
      ], flavor: ['在沙克王国输掉了一场决斗，从此不再提自己的氏族。', '盔甲上的漆早已磨掉，只剩一柄保养得很好的刀。', '背负屈辱的流亡者，把每一场试炼都当作洗刷耻辱的机会。']
    },
    {
      id: 'hive_stalker', title: '蜂巢流浪猎手', names: ['细足·喀', '灰翅·缇', '无声·伊克', '薄壳·莫'], tier: 2, race: '蜂巢族兵蜂',
      attrs: { '力量': 7, '敏捷': 6, '韧性': 4, '感知': 4, '智力': 2, '魅力': 2 }, skills: { '近战攻击': 6, '近战防御': 5, '闪避': 4, '奔跑': 4, '武术': 2, '急救': 1 },
      ai: { aim: 'random', heavyChance: 0.12 }, gear: [
        { weapon: 'wakizashi--old-refitted-blade', armors: ['assassins-rags--standard', 'leather-turtleneck--standard'] },
        { weapon: 'ninja-blade--refitted-blade', armors: ['assassins-rags--standard', 'leather-vest--standard'] },
        { weapon: 'short-cleaver--refitted-blade', armors: ['armoured-rags--standard', 'samurai-clothpants--standard'] }
      ], flavor: ['离开蜂巢的异类，动作轻得几乎听不见。', '避开了族群的视线，在废土上靠自己狩猎。', '薄甲之下是紧绷的肢体，出手快得像本能。']
    },
    {
      id: 'skeleton_watch', title: '锈骨巡哨', names: ['旧哨 MK-3', '锈钟-07', '灰骨·零九', '残灯·MK-2'], tier: 3, race: '骨人',
      attrs: { '力量': 8, '敏捷': 4, '韧性': 10, '感知': 6, '智力': 4, '魅力': 1 }, skills: { '近战攻击': 5, '近战防御': 5, '闪避': 2, '奔跑': 3, '武术': 2, '急救': 1 },
      ai: { aim: 'random', heavyChance: 0.20 }, gear: [
        { weapon: 'iron-club--catun-no-2', armors: ['samurai-armour--high', 'samurai-clothpants--standard'] },
        { weapon: 'mercenary-club--catun-no-1', armors: ['samurai-armour--high'] },
        { weapon: 'staff--catun-no-2', armors: ['dustcoat--specialist'] }
      ], flavor: ['被遗忘了几个世纪的哨兵，仍在执行早已失效的命令。', '关节锈得咯吱作响，铁盔下两点红光却从未熄灭。', '它不记得守卫谁，只知道不能让陌生人通过。']
    }
  ];

  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function rngFor(seed) {
    var state = (Number(seed) >>> 0) || 1;
    function next() { state = (state + 0x6D2B79F5) | 0; var t = state; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
    return { next: next, pick: function(arr) { return arr[Math.floor(next() * arr.length) % arr.length]; }, int: function(a, b) { return a + Math.floor(next() * (b - a + 1)); } };
  }
  function normalizeSeed(seed) { if (typeof seed === 'number' && Number.isFinite(seed)) return seed >>> 0; if (seed !== undefined && seed !== null) { var h = 2166136261; String(seed).split('').forEach(function(ch) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }); return h >>> 0; } return (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0; }
  function weaponName(id) { var w = Data.getWeapon(id); if (!w || w.missing) throw new Error('NPC 武器不在在线数据库：' + id); return Locale ? Locale.weaponName(w) : w.name; }
  function armorName(id) { var a = Data.getArmor(id); if (!a) throw new Error('NPC 护甲不在在线数据库：' + id); return Locale ? Locale.armorName(a) : a.name; }
  function jitter(rng, n, amount) { return Math.max(1, Math.round(n + (amount ? rng.int(-amount, amount) : 0))); }

  // v0.36 canonical town staff. The Hub's black-market bar is a Ninja Trader (忍者商人)
  // town-resident template, not a Holy Nation Outlaw or a random tier-1 archetype.
  // See the user-provided 部分酒吧信息.txt: Barman stats/gear and 黑市酒吧 (Bar blackmarket).
  var HUB_BARTENDER_TEMPLATE = 'hub-blackmarket-bar-bartender-v1';
  var HUB_BAR_FACTION = '忍者商人';
  var GUILD_SURGEON_TEMPLATE = 'guild-plastic-surgeon-v1';
  function isGuildSurgeon(relation) {
    if (!relation || typeof relation !== 'object') return false;
    var role = Roles.getRole(relation);
    return !!(role && role.id === 'surgeon_guild');
  }
  function isHubBarBartender(relation) {
    if (!relation || typeof relation !== 'object') return false;
    var place = String(relation['位置'] || relation['location'] || '');
    var role = Roles.getRole(relation);
    return /枢纽城|The\s+Hub/i.test(place) && !!(role && role.id === 'bartender');
  }

  /** Rebuild the Hub bartender from the published barman stat ranges and canonical gear. */
  function profileFromHubBartender(relation, index) {
    var seed = normalizeSeed(HUB_BARTENDER_TEMPLATE + '|' + clip(relation['姓名'] || '', 30));
    var rng = rngFor(seed);
    function roll(base) { return Math.max(1, Math.min(100, base + rng.int(-5, 5))); }
    var attrs = { '力量': roll(20), '敏捷': roll(20), '韧性': roll(1), '感知': roll(1), '智力': 3, '魅力': 3 };
    var baseSkills = {
      '近战攻击': roll(20), '近战防御': roll(20), '躲闪': roll(1), '武术': roll(1),
      '武士刀': roll(20), '军刀': roll(20), '砍刀': roll(20), '重型武器': roll(20), '钝器': roll(20), '长柄刀': roll(1),
      '炮塔': roll(1), '十字弩': roll(1), '精准射击': roll(1), '潜行': roll(1), '开锁': roll(1), '偷窃': roll(1), '暗杀': 1,
      '奔跑': roll(20), '游泳': roll(1), '战地医生': roll(5), '工程师': roll(1), '机器人学': roll(1), '科学': 1,
      '武器工匠': roll(1), '盔甲工匠': roll(1), '十字弩工匠': 1, '劳动': 1, '耕作': 1, '烹饪': 1
    };
    // 护甲品质[赝品]，5%概率[标准]；裤子固定破布紧身短裤。No weapon is listed on the barman table.
    var armorQuality = rng.next() < 0.05 ? 'standard' : 'shoddy';
    var armors = [armorName('traders-leathers--' + armorQuality), armorName('halfpants-ragged')];
    var weaponId = '赤手空拳', weapon = weaponName(weaponId);
    var skills = completeSkills(baseSkills, attrs, 'hub-bartender', weaponId);
    var def = {
      id: 'npc-' + seed.toString(36), name: clip(relation['姓名'], 30), title: '忍者商人酒保', race: '绿原之子',
      threat: 1, difficultyLabel: TIER_LABEL[1], weapon: weapon, armors: armors, attributes: attrs, skills: skills,
      ai: { aim: 'random', heavyChance: 0.05 }, profileVersion: 2,
      description: '枢纽城黑市酒吧的驻店酒保，隶属忍者商人。属性、装备与护甲品质由本地城镇驻员模板校准。',
      generated: false, generatedBy: 'relation-profile', relationIndex: index, generatorSeed: seed,
      stationedTemplate: HUB_BARTENDER_TEMPLATE, templateTitle: '忍者商人酒保', profileSource: 'wiki-hub-bar-staff'
    };
    var check = validate(def); if (!check.ok) throw new Error('枢纽城酒保模板无效：' + check.errors.join('；'));
    return def;
  }

  /** Guild Plastic Surgeon (行会整形师) — user-provided v0.106 tower-surgeon data.
   *  Stats/ranges, races, gender chance and gear come from KenshiShinobiThieves.SURGEON.
   *  The reference gives only the maker 古人 for the Ninja Blade, so the local prototype picks
   *  uniformly among the three Ancient-made Ninja Blade grades (same convention as the
   *  bar_bounty_hunter template). Armor quality is 赝品 (shoddy) with a 15% chance of 标准
   *  (standard) for graded pieces (locally only the Ninja Mask has grade variants). */
  function profileFromGuildSurgeon(relation, index) {
    var spec = (Shinobi && Shinobi.SURGEON) || {};
    var races = Array.isArray(spec.races) && spec.races.length ? spec.races : ['绿原之子'];
    var seed = normalizeSeed(GUILD_SURGEON_TEMPLATE + '|' + clip(relation && relation['姓名'] || '', 30));
    var rng = rngFor(seed);
    var relRace = relation && relation['种族'];
    var race = races.indexOf(relRace) !== -1 ? relRace : races[rng.int(0, races.length - 1)];
    if (!Data.RACES[race]) race = '绿原之子';
    var attrs = { '智力': 3, '魅力': 3 };
    ['力量', '敏捷', '韧性', '感知'].forEach(function(k) {
      attrs[k] = rollTemplateRange(rng, (spec.attributes && spec.attributes[k]) || [1, 1]);
    });
    var skillBase = {};
    DETAIL_SKILLS.forEach(function(k) {
      if (spec.skills && spec.skills[k]) skillBase[k] = rollTemplateRange(rng, spec.skills[k]);
    });
    var gear = spec.equipment || {};
    var weaponIds = Array.isArray(gear.weaponIds) && gear.weaponIds.length ? gear.weaponIds : ['ninja-blade--refitted-blade'];
    var weaponId = weaponIds[rng.int(0, weaponIds.length - 1)];
    var weapon = weaponName(weaponId);
    var quality = gear.armorQuality || {};
    var grade = rng.next() < numeric(quality.upgradeChance, 0) ? (quality.upgrade || 'standard') : (quality.base || 'shoddy');
    var armors = [];
    var headId = gear.head || 'ninja-mask';
    var head = Data.getArmor(headId + '--' + grade) || Data.getArmor(headId) || Data.getArmor(headId + '--' + (quality.base || 'shoddy'));
    if (head) armors.push(armorName(head.id));
    [].concat(gear.shirts || [], gear.armor || [], gear.pants || []).forEach(function(id) {
      var item = Data.getArmor(id);
      if (item) armors.push(armorName(item.id));
    });
    var skills = completeSkills(skillBase, attrs, '', weaponId);
    var relType = clip(relation && relation['关系类型'], 16) || '整形外科医生行会';
    var gender = relation && relation['性别'];
    if (gender !== '男' && gender !== '女') gender = rng.next() < numeric(spec.femaleChance, 0.5) ? '女' : '男';
    var def = {
      id: 'npc-' + seed.toString(36), name: clip(relation && relation['姓名'], 30), title: relType, race: race,
      threat: 2, difficultyLabel: TIER_LABEL[2], weapon: weapon, armors: armors,
      attributes: attrs, skills: skills, ai: { aim: 'random', heavyChance: 0.12 }, gender: gender,
      inventory: clone(spec.inventory || {}), profileVersion: 2,
      description: '盗贼塔的行会整形师（Guild Plastic Surgeon）。属性、种族与装备按用户提供的资料由本地模板校准；为忍者小偷会员免费整形、改变性别与改名。',
      generated: false, generatedBy: 'relation-profile', relationIndex: index, generatorSeed: seed,
      stationedTemplate: GUILD_SURGEON_TEMPLATE, templateTitle: spec.title || '行会整形师',
      profileSource: 'user-shinobi-surgeon'
    };
    var check = validate(def);
    if (!check.ok) throw new Error('行会整形师模板无效：' + check.errors.join('；'));
    return def;
  }

  /** Cannibals (食人族) — user-provided v0.112 faction/race/role data in KenshiCannibals.
   *  Six role ids (食人族 / 干瘦食人族 / 食人族领袖 / 大力士罐头人 / 肉大人 / 食人族大巫) are not
   *  NPC templates: their ranges, weapon pools, armor and bounties come straight from
   *  KenshiCannibals.ROLES. Ranges roll with rollTemplateRange (clamped 1..100, rounded);
   *  fractional fixed levels keep the reference value in the data module and round here
   *  (暗杀 8.5 -> 9, 4.5 -> 5); 智力/魅力 keep the local fallback 3. Weapon maker 古人 picks
   *  uniformly among the three Ancient-made grades of the listed blade; armor base + quality
   *  upgrade (base standard, 5% high when the reference gives [标准]/[高]) follows the
   *  same convention as the other templates. Draw order is fixed: attributes -> skills ->
   *  weapon -> armor quality -> gender (only when the role has no fixed gender) -> bounty. */
  function isCannibalRole(relation) {
    return !!cannibalRoleOf(relation);
  }
  function cannibalRoleOf(relation) {
    if (!Cannibals || !Cannibals.ROLES || !relation || typeof relation !== 'object') return '';
    var declared = clip(relation['类型'] || relation['NPC类型'] || relation['兵种模板'], 40);
    if (declared && Cannibals.ROLES[declared]) return declared;
    var explicit = clip(relation['NPC原型'] || relation['原型ID'] || relation['npcArchetype'], 40);
    if (explicit && Cannibals.ROLES[explicit]) return explicit;
    var generatedRole = relation['本地生成'] && relation['本地生成']['角色'] ? clip(relation['本地生成']['角色'], 40) : '';
    if (generatedRole && Cannibals.ROLES[generatedRole]) return generatedRole;
    if (declared || explicit) return ''; // an explicit non-cannibal identity wins over keyword inference
    var role = Roles && Roles.getRole ? Roles.getRole(relation) : null;
    return role && Cannibals.ROLES[role.id] ? role.id : '';
  }
  function profileFromCannibal(relation, roleId, index) {
    var role = Cannibals && Cannibals.ROLES ? Cannibals.ROLES[roleId] : null;
    if (!role) throw new Error('未知食人族角色：' + roleId);
    var templateId = Cannibals.templateIdFor(roleId);
    var seed = normalizeSeed(templateId + '|' + clip(relation && relation['姓名'] || '', 30));
    var rng = rngFor(seed);
    var attrs = { '智力': 3, '魅力': 3 };
    ['力量', '敏捷', '韧性', '感知'].forEach(function(k) {
      attrs[k] = rollTemplateRange(rng, (role.attributes && role.attributes[k]) || [1, 1]);
    });
    var skillBase = {};
    DETAIL_SKILLS.forEach(function(k) {
      if (role.skills && role.skills[k]) skillBase[k] = rollTemplateRange(rng, role.skills[k]);
    });
    var gear = role.equipment || {};
    var weaponIds = Array.isArray(gear.weaponIds) && gear.weaponIds.length ? gear.weaponIds : ['flesh-cleaver--refitted-blade'];
    var weaponId = weaponIds[rng.int(0, weaponIds.length - 1)];
    var weapon = weaponName(weaponId);
    var quality = gear.armorQuality || null;
    var armors = [];
    (gear.armors || []).forEach(function(baseId) {
      var id = String(baseId);
      if (quality) {
        var grade = rng.next() < numeric(quality.upgradeChance, 0) ? (quality.upgrade || 'standard') : (quality.base || 'standard');
        var graded = Data.getArmor(id + '--' + grade) || Data.getArmor(id);
        if (graded) { armors.push(armorName(graded.id)); return; }
      }
      var plain = Data.getArmor(id);
      if (plain) armors.push(armorName(plain.id));
    });
    var gender = relation && relation['性别'];
    if (gender !== '男' && gender !== '女') {
      if (role.gender === '男' || role.gender === '女') gender = role.gender;
      else gender = rng.next() < numeric(role.femaleChance, 0.5) ? '女' : '男';
    }
    var bounty = null;
    if (role.bounty) {
      var chance = clamp(numeric(role.bounty.chance, 0), 0, 1);
      var amount = Math.max(0, Math.round(numeric(role.bounty.amount, 0)));
      if (rng.next() < chance && amount > 0) {
        bounty = {
          '派系': String(role.bounty.claimFaction || '联合城'), '金额': amount, '状态': 'active',
          '来源': 'user-cannibal-data', '通缉派系': (role.bounty.factions || [role.bounty.claimFaction || '联合城']).slice()
        };
      }
    }
    var race = relation && Data.RACES[relation['种族']] ? relation['种族'] : role.race;
    if (!Data.RACES[race]) race = '食人族';
    var skills = completeSkills(skillBase, attrs, '', weaponId);
    var relType = clip(relation && relation['关系类型'], 16) || role.label;
    var def = {
      id: 'npc-' + seed.toString(36), name: clip(relation && relation['姓名'], 30) || role.label, title: relType, race: race,
      threat: role.threat, difficultyLabel: TIER_LABEL[role.threat], weapon: weapon, armors: armors,
      attributes: attrs, skills: skills, ai: { aim: 'random', heavyChance: role.threat === 1 ? 0.12 : (role.threat === 2 ? 0.18 : 0.22) },
      gender: gender, inventory: clone(role.inventory || {}), profileVersion: 2,
      description: clip('食人族派系（' + role.label + '）。' + (role.description || ''), 240),
      generated: false, generatedBy: 'relation-profile', relationIndex: index, generatorSeed: seed,
      stationedTemplate: templateId, templateTitle: role.label, templateVersion: Cannibals.VERSION,
      profileSource: 'user-cannibal-data'
    };
    if (bounty) def.bounty = bounty;
    var check = validate(def);
    if (!check.ok) throw new Error('食人族角色模板无效：' + check.errors.join('；'));
    return def;
  }

  function generate(options) {
    options = options || {};
    var seed = normalizeSeed(options.seed);
    var rng = rngFor(seed);
    var tier = options.tier === 1 || options.tier === 2 || options.tier === 3 ? Number(options.tier) : rng.int(1, 3);
    var pool = ARCHETYPES.filter(function(a) { return a.tier === tier; });
    var arche = options.archetypeId ? ARCHETYPES.filter(function(a) { return a.id === options.archetypeId; })[0] : rng.pick(pool);
    if (!arche || arche.tier !== tier) arche = rng.pick(pool);
    var gear = rng.pick(arche.gear);
    var variance = tier === 1 ? 1 : (tier === 2 ? 1 : 0);
    var attrs = {}, skills = {};
    Object.keys(arche.attrs).forEach(function(k) { attrs[k] = jitter(rng, arche.attrs[k], variance); });
    Object.keys(arche.skills).forEach(function(k) { skills[k] = jitter(rng, arche.skills[k], variance); });
    var armorDisplay = gear.armors.map(armorName);
    var weaponDisplay = weaponName(gear.weapon);
    skills = completeSkills(skills, attrs, arche.id, gear.weapon);
    var flavor = rng.pick(arche.flavor);
    var ai = clone(arche.ai);
    ai.heavyChance = Math.round(clamp(ai.heavyChance + (rng.next() - 0.5) * 0.06, 0.05, 0.35) * 100) / 100;
    var def = {
      id: 'gen-' + arche.id + '-' + seed.toString(36), name: rng.pick(arche.names), title: arche.title, race: arche.race,
      threat: tier, difficultyLabel: TIER_LABEL[tier], weapon: weaponDisplay, armors: armorDisplay,
      attributes: attrs, skills: skills, ai: ai, profileVersion: 2,
      description: flavor + ' 本地生成挑战者：' + weaponDisplay + '，护甲：' + (armorDisplay.join('、') || '无') + '。',
      generated: true, generatorVersion: VERSION, generatorSeed: seed, archetypeId: arche.id
    };
    var valid = validate(def);
    if (!valid.ok) throw new Error('生成的 NPC 未通过数据校验：' + valid.errors.join('；'));
    return def;
  }

  /** Roll a wiki-published [min,max] range into this engine's integer 1..100 domain. */
  function rollTemplateRange(rng, range) {
    var lo = Number(range && range[0]), hi = Number(range && range[1]);
    if (!Number.isFinite(lo) || !Number.isFinite(hi)) return 1;
    if (lo > hi) { var swap = lo; lo = hi; hi = swap; }
    return clamp(Math.round(lo + (hi - lo) * rng.next()), 1, 100);
  }

  /** New-relation MVP: stats/ranges and gear come only from the local wiki-source registry. */
  function profileFromTemplate(relation, template, seed, index) {
    var rng = rngFor(seed);
    var race = Array.isArray(template.races) && template.races.length
      ? template.races[Math.floor(rng.next() * template.races.length) % template.races.length]
      : template.race;
    if (relation && Data.RACES[relation['种族']]) race = relation['种族'];
    if (!Data.RACES[race]) race = template.race;
    var rolledGender = '';
    if (Number.isFinite(Number(template.genderChanceFemale))) {
      rolledGender = rng.next() < clamp(Number(template.genderChanceFemale), 0, 1) ? '女' : '男';
    }
    var attrs = {}, skillBase = {};
    BASE_ATTRIBUTES.forEach(function(k) {
      // The wiki tables list the four primary combat attributes; intelligence/charisma use a
      // documented local fallback so every profile still satisfies the 35-skill schema.
      attrs[k] = template.attributes[k] ? rollTemplateRange(rng, template.attributes[k]) : 3;
    });
    DETAIL_SKILLS.forEach(function(k) { if (template.skills[k]) skillBase[k] = rollTemplateRange(rng, template.skills[k]); });
    var weaponId = template.gear.weapons[Math.floor(rng.next() * template.gear.weapons.length) % template.gear.weapons.length];
    var armors = [];
    var armorBasePools = Array.isArray(template.gear.armorBase) ? template.gear.armorBase : template.gear.armor;
    var armorQuality = template.gear.armorQuality;
    armorBasePools.forEach(function(options) {
      var id = options[Math.floor(rng.next() * options.length) % options.length];
      var item = Data.getArmor(id);
      if (!item) return;
      if (armorQuality && item.gradeIndex !== null && item.gradeIndex !== undefined) {
        var targetGrade = armorQuality.base;
        if (rng.next() < numeric(armorQuality.upgradeChance, 0)) targetGrade = armorQuality.upgrade;
        var upgraded = Data.getArmor(String(id).split('--')[0] + '--' + targetGrade);
        if (upgraded) item = upgraded;
      }
      armors.push(armorName(item.id));
    });
    var weapon = weaponName(weaponId);
    var skills = completeSkills(skillBase, attrs, template.id, weaponId);
    // v0.82: Drifter has a 4% United Cities bounty of 2,000-4,000 Cats. Roll after every
    // other template draw so adding this feature does not shift existing stats/gear rolls.
    var bounty = null;
    if (template.bounty) {
      var spec = template.bounty;
      var chance = clamp(numeric(spec.chance, 0), 0, 1);
      var bountyMin = Math.max(0, Math.round(numeric(spec.min, 0)));
      var bountyMax = Math.max(bountyMin, Math.round(numeric(spec.max, bountyMin)));
      if (rng.next() < chance) {
        bounty = { '派系': String(spec.faction || '联合城'), '金额': bountyMin + Math.round(rng.next() * (bountyMax - bountyMin)), '状态': 'active', '来源': 'template-bounty' };
      }
    }
    var relType = clip(relation['关系类型'], 16) || '陌生人';
    var desc = String(relation['描述'] || '');
    var def = {
      id: 'npc-' + seed.toString(36), name: clip(relation['姓名'], 30), title: relType, race: race,
      threat: template.threat, difficultyLabel: TIER_LABEL[template.threat], weapon: weapon, armors: armors,
      attributes: attrs, skills: skills, ai: { aim: 'random', heavyChance: template.threat === 1 ? 0.12 : (template.threat === 2 ? 0.18 : 0.22) },
      gender: rolledGender, inventory: clone(template.inventory || {}),
      profileVersion: 2, description: clip('人际档案中的' + relType + '。' + (desc || '你在废土结识的人物。'), 240),
      generated: false, generatedBy: 'relation-profile', relationIndex: index, archetypeTitle: template.title,
      generatorSeed: seed, templateId: template.id, templateTitle: template.title, templateVersion: Templates.VERSION,
      profileSource: 'wiki-archetype-template'
    };
    if (bounty) def.bounty = bounty;
    applyRelationEquipment(def, relation);
    return def;
  }

  /** Add provenance to old profiles without changing any of their stats/equipment (v0.28 MVP migration policy). */
  function classifyProfileSource(profile, relation) {
    if (!profile || typeof profile !== 'object' || profile.profileSource) return profile;
    if (relation && relation['来源'] === '试炼场招募') profile.profileSource = 'trial-recruited';
    else if (profile.generatedBy === 'companion') profile.profileSource = 'companion';
    else if (profile.generatedBy === 'ai' || profile.generated === true) profile.profileSource = 'trial-generated';
    else if (profile.generatedBy === 'relation-profile') profile.profileSource = 'legacy-relation-heuristic';
    else profile.profileSource = 'legacy-relation-heuristic';
    return profile;
  }

  // ---- stage 2C bridge: turn an existing friendly relationship into an optional battle companion ----
  function companionCandidates(state) {
    var rels = state && Array.isArray(state['人际关系']) ? state['人际关系'] : [];
    var out = [];
    rels.forEach(function(r, index) {
      if (!r || typeof r !== 'object' || !r['姓名']) return;
      var type = String(r['关系类型'] || '');
      var text = String(r['姓名'] || '') + ' ' + String(r['描述'] || '').slice(0, 120);
      if (!/同伴|队友|伙伴/.test(type)) return;
      if (/宠物|骨犬|驮牛|驮兽|公牛|战犬|动物/.test(type + ' ' + text)) return;
      out.push({ index: index, name: String(r['姓名']), relationType: type, bio: clip(r['描述'], 90) });
    });
    return out;
  }

  function clip(s, max) { return String(s === undefined || s === null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, max); }

  function isAnimalRelation(relation) {
    if (!relation || typeof relation !== 'object') return false;
    var type = String(relation['关系类型'] || '');
    var text = String(relation['姓名'] || '') + ' ' + String(relation['描述'] || '').slice(0, 140);
    return /宠物|动物|野兽|野生|兽群|兽类/.test(type) || /骨犬|驮牛|驮兽|公牛|战犬|猎犬|动物|野兽|喙嘴兽|蜘蛛|螃蟹|迅猛龙|速龙|加鲁兽|利维坦|猩猩|山羊|野牛|野猪|荒原狼|狼群|巨兽|爬行兽|鱼人|飞掠虫|沼泽龟|陆地蝙蝠|蝙蝠|清洁组件/.test(text);
  }

  /** Hostile wild beasts may be attacked narratively; pets/friendly companions must never get an attack action. */
  function isHostileAnimalRelation(relation) {
    if (!isAnimalRelation(relation)) return false;
    var type = String(relation && relation['关系类型'] || '');
    if (/宠物|同伴|伙伴|坐骑|友好|友方|盟友|友善|温顺|非敌对/.test(type)) return false;
    return /敌对|野生|敌人|掠食|危险/.test(type) || Number(relation && relation['好感度']) < 0;
  }

  function inferRelationRace(relation, fallback) {
    var explicitRace = relation && relation['种族'];
    if (Data.RACES[explicitRace]) return explicitRace;
    var text = String(relation && relation['姓名'] || '') + ' ' + String(relation && relation['描述'] || '');
    if (/骨人|骷髅|skeleton|MK[-\s]?\d/i.test(text)) return '骨人';
    if (/干瘦食人族|食人族斯卡夫|scrawny\s*cannibal/i.test(text)) return '食人族斯卡夫';
    if (/食人族|cannibal/i.test(text) && !/食人族猎手|食人族猎人|cannibal\s*hunters?/i.test(text)) return '食人族';
    if (/蜂巢|蜂族/.test(text)) return /王子/.test(text) ? '蜂巢族王子' : (/兵蜂/.test(text) ? '蜂巢族兵蜂' : '蜂巢族工蜂');
    if (/沙克/.test(text)) return '沙克族';
    if (/焦土/.test(text)) return '焦土之子';
    if (/绿原/.test(text)) return '绿原之子';
    return Data.RACES[fallback] ? fallback : '绿原之子';
  }

  /** Upgrade old partial stored/generated battle profiles in place (on a clone): all 35 skills are filled. */
  function upgradeProfile(profile) {
    var next = clone(profile || {});
    next.skills = completeSkills(next.skills, next.attributes, next.archetypeId || '', next.weapon);
    next.profileVersion = 2;
    return next;
  }

  /** Current-location NPC vitals. Missing fields default to healthy/full; explicit values are clamped to schema ranges. */
  function ensureRelationVitals(relation) {
    if (!relation || typeof relation !== 'object') return relation;
    var health = Number(relation['健康']);
    if (!Number.isFinite(health)) health = 100;
    relation['健康'] = Math.max(0, Math.min(100, Math.round(health * 10) / 10));
    var hunger = Number(relation['饱食']);
    if (!Number.isFinite(hunger)) hunger = 250;
    relation['饱食'] = Math.max(0, Math.min(250, Math.round(hunger * 10) / 10));
    if (relation['饱食'] <= 0) relation['健康'] = 0;
    return relation;
  }

  function stableGenderHash(text) {
    var h = 2166136261, s = String(text || '');
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = (h * 16777619) >>> 0; }
    return h >>> 0;
  }
  /** Display sex for humanoids/animals; skeletons and other machine races always show 机械族. */
  function inferRelationGender(relation, race) {
    if (!relation || typeof relation !== 'object') return '未知';
    var raw = String(relation['性别'] || '').trim();
    var raceText = String(race || relation['种族'] || '') + ' ' + String(relation['关系类型'] || '');
    if (/骨人|机械|机器人|骷髅/.test(raceText) || /^(机械族|机械|无性别)$/.test(raw)) return '机械族';
    if (/^(男|男性|male|m)$/i.test(raw)) return '男';
    if (/^(女|女性|female|f)$/i.test(raw)) return '女';
    if (raw) return raw;
    var text = String(relation['姓名'] || '') + ' ' + String(relation['描述'] || '').slice(0, 140);
    if (isAnimalRelation(relation)) {
      if (/雌|母|女/.test(text)) return '雌性';
      if (/雄|公|男/.test(text)) return '雄性';
      return stableGenderHash(text) % 2 ? '雄性' : '雌性';
    }
    if (/女|她|姐|妹|母|妻|姑娘|女士|女王|女皇/.test(text)) return '女';
    if (/男|他|兄|弟|父|夫|国王|先生/.test(text)) return '男';
    return stableGenderHash(text) % 2 ? '男' : '女';
  }
  function ensureRelationGender(relation, race) {
    if (!relation || typeof relation !== 'object') return relation;
    relation['性别'] = inferRelationGender(relation, race);
    return relation;
  }

  /** A stable, shared combat profile for a relationship entry. Same object -> same attrs everywhere. */
  function profileFromRelation(relation, options) {
    options = options || {};
    if (!relation || typeof relation !== 'object' || !relation['姓名']) throw new Error('无效的人际关系人物');
    var index = Number.isInteger(options.relationIndex) ? options.relationIndex : 0;
    if (relation['战斗档案']) {
      var stored = upgradeProfile(relation['战斗档案']);
      if (!validate(stored).ok) stored = null;
      if (stored) {
      classifyProfileSource(stored, relation);
      stored.relationIndex = index; stored.name = clip(relation['姓名'], 30) || stored.name; stored.generated = false;
      applyRelationVitals(stored, relation);
      return stored;
      }
    }
    var name = clip(relation['姓名'], 30);
    var relType = clip(relation['关系类型'], 16) || '陌生人';
    var desc = String(relation['描述'] || '');
    var text = name + ' ' + desc;
    var tier = (/老兵|精锐|队长|赏金猎人|剑士|战士|能力约\s*20|20\s*[~～-]\s*25/.test(text)) ? 2 : 1;
    var seed = options.seed !== undefined ? normalizeSeed(options.seed) : normalizeSeed('profile:' + name + '|' + relType + '|' + clip(desc, 120));
    if (isGuildSurgeon(relation)) {
      var surgeonDef = profileFromGuildSurgeon(relation, index);
      applyRelationVitals(surgeonDef, relation);
      return surgeonDef;
    }
    var cannibalRoleId = cannibalRoleOf(relation);
    if (cannibalRoleId) {
      var cannibalDef = profileFromCannibal(relation, cannibalRoleId, index);
      applyRelationVitals(cannibalDef, relation);
      return cannibalDef;
    }
    if (isHubBarBartender(relation)) {
      var canonical = profileFromHubBartender(relation, index); canonical.name = name || canonical.name;
      applyRelationVitals(canonical, relation); return canonical;
    }
    // New NPCs only (stored legacy profiles returned above are never rebuilt): prefer an explicit
    // validated NPC原型, else a conservative name/role keyword. Never infer from narrative prose.
    var templateMatch = Templates ? Templates.resolve(relation) : { template: null, via: 'none' };
    if (templateMatch.template) {
      var templated = profileFromTemplate(relation, templateMatch.template, seed, index);
      applyRelationVitals(templated, relation);
      return templated;
    }
    var rng = rngFor(seed);
    var pool = ARCHETYPES.filter(function(a) { return a.tier === tier; });
    var chosen = /老兵/.test(text) ? (pool.filter(function(a) { return a.id === 'shek_exile'; })[0] || pool[0]) : pool[rng.int(0, pool.length - 1)];
    var def = generate({ seed: seed, tier: tier, archetypeId: chosen.id });
    def.id = 'npc-' + seed.toString(36);
    def.name = name;
    def.title = relType;
    def.race = inferRelationRace(relation, options.playerRace);
    def.description = clip('人际档案中的' + relType + '。' + (desc || '你在废土结识的人物。'), 240);
    def.generated = false;
    def.generatedBy = 'relation-profile';
    def.relationIndex = index;
    def.archetypeTitle = chosen.title;
    def.profileSource = 'local-estimated';
    def.templateResolution = templateMatch.via;
    if (templateMatch.warning) def.templateWarning = templateMatch.warning;
    applyRelationEquipment(def, relation);
    var carriedWeapon = Data.getWeapon(def.weapon);
    if (carriedWeapon && carriedWeapon.slug && Skills) def.weaponSkillName = Skills.weaponSkillForSlug(carriedWeapon.slug);
    else if (carriedWeapon && carriedWeapon.id === 'unarmed') def.weaponSkillName = '武术';
    applyRelationVitals(def, relation);
    return def;
  }

  function applyRelationVitals(def, relation) {
    var health = Number(relation && relation['健康']);
    var hunger = Number(relation && relation['饱食']);
    def.health = Number.isFinite(health) ? Math.max(0, Math.min(100, health)) : 100;
    def.hunger = Number.isFinite(hunger) ? Math.max(0, Math.min(250, hunger)) : 250;
    if (relation && relation['性别']) def.gender = String(relation['性别']);
    else if (!def.gender) def.gender = '';
    return def;
  }

  /** Starting/companion gear can be stored directly on a relationship; use it when building its profile. */
  function relationInventory(relation) {
    var list = relation && relation['物品栏'];
    if (!Array.isArray(list)) return null;
    var counts = {};
    list.forEach(function(entry) {
      var name = '', qty = 1;
      if (typeof entry === 'string') {
        var match = entry.match(/^(.*?)[:：]\s*(\d+)\s*$/);
        if (match) { name = match[1].trim(); qty = Number(match[2]); }
        else name = entry.trim();
      } else if (entry && typeof entry === 'object') {
        name = String(entry['名称'] || entry.name || '').trim();
        qty = Number(entry['数量'] !== undefined ? entry['数量'] : entry.qty);
      }
      if (!name || !Number.isFinite(qty) || qty <= 0) return;
      counts[name] = (counts[name] || 0) + qty;
    });
    return counts;
  }
  function applyRelationEquipment(def, relation) {
    if (!def || !relation || typeof relation !== 'object') return def;
    var equipment = relation['装备状态'];
    if (equipment && typeof equipment === 'object') {
      var weapons = equipment['武器'] || {};
      var weaponId = weapons['当前使用'] || weapons['主武器'];
      var weapon = weaponId ? Data.getWeapon(weaponId) : null;
      if (weapon && !weapon.missing) def.weapon = Locale ? Locale.weaponName(weapon) : weapon.name;
      var armor = equipment['护甲'] || {}, names = [];
      (Data.ARMOR_SLOTS || ['头盔', '铠甲', '裤子', '衬衫', '鞋子']).forEach(function(slot) {
        var name = armor[slot];
        if (name && !/^无/.test(name) && Data.hasArmor(name)) names.push(name);
      });
      if (names.length) def.armors = names;
    }
    var inventory = relationInventory(relation);
    if (inventory) def.inventory = inventory;
    return def;
  }

  /** Persist stable profiles on every non-animal relationship entry once. Returns a new state. */
  function ensureRelationProfiles(state) {
    var next = clone(state || {});
    var rels = Array.isArray(next['人际关系']) ? next['人际关系'] : [];
    var playerRace = next['角色信息'] && next['角色信息']['种族'];
    rels.forEach(function(r, i) {
      if (!r || typeof r !== 'object' || !r['姓名']) return;
      ensureRelationVitals(r);
      if (isAnimalRelation(r)) { ensureRelationGender(r, ''); return; }
      Roles.ensureRelationRole(r);
      var hubBartender = isHubBarBartender(r);
      if (hubBartender) {
        r['派系'] = HUB_BAR_FACTION; r['所属派系'] = HUB_BAR_FACTION;
        var keptCanonical = r['战斗档案'] && upgradeProfile(r['战斗档案']);
        if (!keptCanonical || !validate(keptCanonical).ok || keptCanonical.stationedTemplate !== HUB_BARTENDER_TEMPLATE) r['战斗档案'] = profileFromHubBartender(r, i);
      }
      var guildSurgeon = !hubBartender && isGuildSurgeon(r);
      if (guildSurgeon) {
        var keptSurgeon = r['战斗档案'] ? upgradeProfile(r['战斗档案']) : null;
        if (!keptSurgeon || !validate(keptSurgeon).ok || keptSurgeon.stationedTemplate !== GUILD_SURGEON_TEMPLATE) r['战斗档案'] = profileFromGuildSurgeon(r, i);
        if (r['战斗档案'] && r['战斗档案'].race) r['种族'] = r['战斗档案'].race;
      }
      var cannibalRoleId = !hubBartender && !guildSurgeon ? cannibalRoleOf(r) : '';
      if (cannibalRoleId) {
        var keptCannibal = r['战斗档案'] ? upgradeProfile(r['战斗档案']) : null;
        if (!keptCannibal || !validate(keptCannibal).ok || keptCannibal.stationedTemplate !== Cannibals.templateIdFor(cannibalRoleId)) r['战斗档案'] = profileFromCannibal(r, cannibalRoleId, i);
        if (r['战斗档案'] && r['战斗档案'].race) r['种族'] = r['战斗档案'].race;
      }
      var upgraded = r['战斗档案'] ? upgradeProfile(r['战斗档案']) : null;
      var valid = upgraded && validate(upgraded).ok;
      if (!valid) r['战斗档案'] = profileFromRelation(r, { relationIndex: i, playerRace: playerRace });
      else { classifyProfileSource(upgraded, r); r['战斗档案'] = upgraded; r['战斗档案'].relationIndex = i; r['战斗档案'].generated = false; }
      if (r['战斗档案'] && r['战斗档案'].bounty && !r['悬赏']) r['悬赏'] = clone(r['战斗档案'].bounty);
      if (hubBartender && r['战斗档案']) applyRelationVitals(r['战斗档案'], r);
      if (!r['性别'] && r['战斗档案'] && /^(男|女)$/.test(String(r['战斗档案'].gender || ''))) r['性别'] = r['战斗档案'].gender;
      ensureRelationGender(r, r['战斗档案'] && r['战斗档案'].race);
      if (r['战斗档案']) r['战斗档案'].gender = r['性别'];
    });
    return next;
  }

  function companionFromRelation(relation, options) {
    options = options || {};
    if (!relation || typeof relation !== 'object' || !relation['姓名']) throw new Error('无效的助战同伴关系');
    if (isAnimalRelation(relation)) throw new Error('动物类关系暂不能作为人形助战同伴');
    var index = Number.isInteger(options.relationIndex) ? options.relationIndex : 0;
    var relType = clip(relation['关系类型'], 16) || '同伴';
    var desc = String(relation['描述'] || '');
    var def = profileFromRelation(relation, options);
    def.id = 'ally-' + index + '-' + def.generatorSeed.toString(36);
    def.name = clip(relation['姓名'], 30);
    def.title = '助战 · ' + relType;
    def.description = '来自当前人际关系的助战同伴。' + (clip(desc, 180) || '与你并肩作战的可靠搭档。');
    def.generatedBy = 'companion';
    def.generated = false;
    def.relationIndex = index;
    def.originRelationType = relType;
    def.archetypeTitle = def.archetypeTitle || def.title;
    var valid = validate(def);
    if (!valid.ok) throw new Error('助战同伴定义未通过校验：' + valid.errors.join('；'));
    return def;
  }

  // ---- stage 2D: post-victory character interaction (recruit a defeated generated challenger) ----
  function recruitDefeatedEnemy(state, battle) {
    if (!battle || battle.status !== 'victory') return { ok: false, error: '只有赢下试炼后才能向对手发出同行邀请' };
    var def = battle.enemyDef;
    if (!def || !def.generated) return { ok: false, error: '这个预设对手没有可招揽的生成人物档案' };
    if (!def.name) return { ok: false, error: '对手缺少姓名，无法加入人际关系' };
    var next = clone(state || {});
    var rels = Array.isArray(next['人际关系']) ? next['人际关系'] : [];
    var exists = rels.some(function(r) { return r && r['姓名'] === def.name && r['来源'] === '试炼场招募'; });
    if (exists) return { ok: false, error: '这名对手已经是你招募的同伴了' };
    var info = next['角色信息'] || {};
    var rel = {
      '姓名': clip(def.name, 40), '关系类型': '同伴', '好感度': 35,
      '描述': clip('曾在试炼场败给你的' + (def.title || '对手') + '。' + (def.description || '如今愿意与你同行。'), 220),
      '位置': info['位置'] || '未知', '外貌': clip(def.title || def.race || '废土来客', 80),
      '想法': '在试炼中输给了你，决定暂时跟着你走一段路。', '来源': '试炼场招募'
    };
    var profile = clone(def); profile.generated = false; profile.relationIndex = rels.length; profile.title = '同伴';
    rel['战斗档案'] = profile;
    rel['种族'] = def.race;
    rels.push(rel);
    next['人际关系'] = rels;
    return { ok: true, state: next, relationIndex: rels.length - 1, relation: rel };
  }

  function validate(def) {
    var errors = [];
    if (!def || typeof def !== 'object') return { ok: false, errors: ['定义不是对象'] };
    if (!def.id) errors.push('缺少 id');
    if (!def.name) errors.push('缺少 name');
    if (!Data.RACES[def.race]) errors.push('未知种族：' + def.race);
    var w = Data.getWeapon(def.weapon);
    if (!w || w.missing) errors.push('武器无法解析：' + def.weapon);
    var a = Array.isArray(def.armors) ? def.armors : [];
    if (def.armors && !Array.isArray(def.armors)) errors.push('armors 必须是数组');
    a.forEach(function(name) { if (!Data.getArmor(name)) errors.push('护甲无法解析：' + name); });
    if (a.length > 7) errors.push('护甲槽过多');
    ['力量', '敏捷', '韧性', '感知', '智力', '魅力'].forEach(function(k) { if (!Number.isFinite(Number(def.attributes && def.attributes[k])) || Number(def.attributes[k]) < 1 || Number(def.attributes[k]) > 100) errors.push('属性无效：' + k); });
    DETAIL_SKILLS.forEach(function(k) { if (!Number.isFinite(Number(def.skills && def.skills[k])) || Number(def.skills[k]) < 1 || Number(def.skills[k]) > 100) errors.push('技能缺失或无效：' + k); });
    if ([1, 2, 3].indexOf(def.threat) === -1) errors.push('threat 必须为 1~3');
    var ai = def.ai || {};
    if (ai.aim && ai.aim !== 'random' && !Data.LIMB_ORDER.includes(ai.aim)) errors.push('AI aim 无效');
    ['heavyChance'].forEach(function(k) { if (ai[k] !== undefined && (!Number.isFinite(Number(ai[k])) || Number(ai[k]) < 0 || Number(ai[k]) > 1)) errors.push('AI 概率无效：' + k); });
    return { ok: errors.length === 0, errors: errors };
  }

  return { VERSION: VERSION, ARCHETYPES: clone(ARCHETYPES), NPC_TEMPLATES: Templates.TEMPLATES, TIER_LABEL: TIER_LABEL, GUILD_SURGEON_TEMPLATE: GUILD_SURGEON_TEMPLATE, generate: generate, validate: validate, upgradeProfile: upgradeProfile, ensureRelationVitals: ensureRelationVitals, ensureRelationGender: ensureRelationGender, inferRelationGender: inferRelationGender, normalizeSeed: normalizeSeed, companionCandidates: companionCandidates, companionFromRelation: companionFromRelation, recruitDefeatedEnemy: recruitDefeatedEnemy, profileFromRelation: profileFromRelation, profileFromGuildSurgeon: profileFromGuildSurgeon, profileFromCannibal: profileFromCannibal, isCannibalRole: isCannibalRole, ensureRelationProfiles: ensureRelationProfiles, isAnimalRelation: isAnimalRelation, isHostileAnimalRelation: isHostileAnimalRelation, inferRelationRace: inferRelationRace };
});
