/* =================================================================================
   KenshiTownData — reference archive of the 27 Major Towns from the Kenshi Wiki.

   Source: kenshi.fandom.com "Major Towns" page + each town's wiki page
   ("Buildings and Shops" / "Buildings" / "Unique Buildings" sections), fetched
   2027-01-01. Chinese town names, factions and regions are aligned with the local
   WorldData (js/kenshi-world-data.js); building/shop lists keep both a Chinese
   display label and the original wiki English name (plus counts where listed).

   This module is DATA ONLY (plus read-only helpers). It does not change local
   enterable buildings or services: those remain driven by KenshiTownProfiles.
   Buildings listed here are reference records, not new enterable local buildings.
   ================================================================================= */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KenshiTownData = factory();
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';
  var VERSION = 'town-data-0.1';
  var SOURCE = {
    wiki: 'Kenshi Wiki (Fandom)',
    baseUrl: 'https://kenshi.fandom.com/wiki/',
    pages: ['Major Towns'],
    fetchedAt: '2027-01-01',
    note: '城镇英文名、派系、区域、简介与建筑/商店清单来自 Kenshi Wiki 的 Major Towns 页面及各城镇页面（Buildings and Shops / Buildings / Unique Buildings）。中文城镇名、控制派系与区域中文名与本地 WorldData 对齐；建筑清单仅作资料记录，本地可进入建筑与服务仍由 KenshiTownProfiles 决定。'
  };

  function clean(v) { return String(v === undefined || v === null ? '' : v).replace(/\s+/g, ' ').trim(); }
  function clone(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }
  function b(name, nameEn, count, extra) {
    var o = { name: name, nameEn: nameEn, count: count || 1 };
    if (extra) Object.keys(extra).forEach(function(k) { o[k] = extra[k]; });
    return o;
  }

  var TOWNS = {
    '阿德马克': {
      name: '阿德马克',
      englishName: 'Admag',
      faction: '沙克王国',
      factionEnglish: 'Shek Kingdom',
      region: '斯坦沙漠',
      regionEnglish: 'Stenn Desert',
      description: '沙克王国首都，位于斯坦沙漠的山顶，仅有一个入口。石魔、巴彦与濑户驻守于此，另有沙克王国最强战士“无敌五人组”。',
      buildings: [
        b('防具商店', 'Armour Shop'), b('酒吧', 'Bar', 2), b('派系总部', 'Faction HQ'), b('综合商店', 'General Shop'),
        b('警察局', 'Police Station', 3), b('盗贼塔', 'Thieves Guild'), b('旅行装备', 'Travel Gear'), b('武器商店', 'Weapon Shop')
      ],
      source: 'https://kenshi.fandom.com/wiki/Admag'
    },
    '斯昆镇': {
      name: '斯昆镇',
      englishName: 'Squin',
      faction: '沙克王国',
      factionEnglish: 'Shek Kingdom',
      region: '边境之地',
      regionEnglish: 'Border Zone',
      description: '沙克王国城镇，位于边境之地一条狭窄峡谷中。附近有优质铁矿与铜矿，镇内有酒吧×2、警察局与基础商店，风能供电偶尔中断。',
      buildings: [
        b('防具商店', 'Armour Shop'), b('酒吧', 'Bar', 2), b('综合商店', 'General Shop'), b('警察局', 'Police Station'),
        b('旅行装备', 'Travel Gear'), b('武器商店', 'Weapon Shop')
      ],
      source: 'https://kenshi.fandom.com/wiki/Squin'
    },
    '坏牙镇': {
      name: '坏牙镇',
      englishName: 'Bad Teeth',
      faction: '圣国',
      factionEnglish: 'The Holy Nation',
      region: '奥克兰之傲',
      regionEnglish: "Okran's Pride",
      description: '圣国主要城镇，扼守奥克兰之傲与剥皮者漫游地之间的山口，没有本城独有建筑。有酒吧×3、兵营×2、神殿、面包房、军械库与武器/防具商店。',
      buildings: [
        b('防具商店', 'Armour Shop'), b('军械库', 'Armory'), b('面包房', 'Bakery'), b('酒吧', 'Bar', 3), b('兵营', 'Barracks', 2),
        b('综合仓库', 'General Storage'), b('发电站', 'Power Station'), b('神殿', 'Temple'), b('水井 III', 'Well III'), b('武器商店', 'Weapon Shop')
      ],
      source: 'https://kenshi.fandom.com/wiki/Bad_Teeth'
    },
    '水泡山丘': {
      name: '水泡山丘',
      englishName: 'Blister Hill',
      faction: '圣国',
      factionEnglish: 'The Holy Nation',
      region: '奥克兰之傲',
      regionEnglish: "Okran's Pride",
      description: '圣国首都，位于奥克兰之傲北部，是圣主菲尼克斯的王座所在。城镇分为内城与外城，有神殿×2、兵营×2、王座与多种商店。',
      buildings: [
        b('防具商店', 'Armour Shop'), b('军械库', 'Armory'), b('面包房', 'Bakery'), b('酒吧', 'Bar', 3), b('兵营', 'Barracks', 2),
        b('靴子商店', 'Boot Shop'), b('服装商店', 'Clothes Shop'), b('综合仓库', 'Holy General Storage'), b('头部装备商店', 'Headgear Shop'),
        b('机械商店', 'Mechanical Shop'), b('警察局', 'Police Station'), b('发电站', 'Power Station'), b('神殿', 'Temple', 2),
        b('王座', 'Throne'), b('武器商店', 'Weapon Shop')
      ],
      source: 'https://kenshi.fandom.com/wiki/Blister_Hill'
    },
    '斯塔克镇': {
      name: '斯塔克镇',
      englishName: 'Stack',
      faction: '圣国',
      factionEnglish: 'The Holy Nation',
      region: '奥克兰之湾',
      regionEnglish: "Okran's Gulf",
      description: '圣国边境重镇，位于奥克兰之湾，是高审判官塞塔的驻地。商店种类较全；周边常有饥饿土匪、沙匪与骨犬。',
      buildings: [
        b('防具商店', 'Armour Shop'), b('军械库', 'Armory'), b('面包房', 'Bakery'), b('酒吧', 'Bar', 3), b('兵营', 'Barracks', 2),
        b('靴子商店', 'Boot Shop'), b('服装商店', 'Clothes Shop'), b('综合商店', 'Holy General Shop'), b('综合仓库', 'General Storage'),
        b('头部装备商店', 'Headgear Shop'), b('机械商店', 'Mechanical Shop'), b('警察局王座', 'Police Station Throne'),
        b('发电站', 'Power Station'), b('水井 III', 'Well III')
      ],
      source: 'https://kenshi.fandom.com/wiki/Stack'
    },
    '漂泊终地': {
      name: '漂泊终地',
      englishName: "Drifter's Last",
      faction: '联合城',
      factionEnglish: 'United Cities',
      region: '钩子海滨',
      regionEnglish: 'The Hook',
      description: '联合城城镇，位于钩子海滨，城外有农场，常遭叛农袭击。有贵族梅林宅邸、兵营、两处综合商店、机械/游侠商店与住宅小棚屋。',
      buildings: [
        b('防具商店', 'Armour Shop'), b('酒吧', 'Bar'), b('兵营', 'Barracks'), b('综合商店', 'General Shop'),
        b('漂泊终地综合商店', "Drifter's Last General Shop"), b('机械商店', 'Mechanical Shop'), b('游侠商店', 'Ranger Shop'),
        b('贵族宅邸', 'Noble House'), b('发电站', 'Power Station', 2), b('小棚屋（住宅）', 'Small Shack (Residential)', 4)
      ],
      source: 'https://kenshi.fandom.com/wiki/Drifter%27s_Last'
    },
    '开顿城': {
      name: '开顿城',
      englishName: 'Catun',
      faction: '联合城',
      factionEnglish: 'United Cities',
      region: '骸骨荒原',
      regionEnglish: 'Bonefields',
      description: '联合城较孤立的小城，位于骸骨荒原的高原上，四周常有敌对野兽；有贵族宅邸、开顿碎铁匠（Catun Scrapmasters）武器店与盗贼塔。',
      buildings: [
        b('酒吧', 'Bar'), b('帝国酒吧', 'Empire Bar'), b('开顿碎铁匠', 'Catun Scrapmasters'), b('综合商店', 'General Shop'),
        b('机械商店', 'Empire Mechanical Shop'), b('贵族宅邸', 'Noble House'), b('矿石加工机', 'Ore Processor'), b('警察局', 'Police Station'),
        b('发电站', 'Power Station'), b('游侠商店', 'Empire Ranger Shop'), b('盗贼塔', 'Shinobi Thieves Watchtower')
      ],
      source: 'https://kenshi.fandom.com/wiki/Catun'
    },
    '科隆斯城': {
      name: '科隆斯城',
      englishName: 'Clownsteady',
      faction: '联合城',
      factionEnglish: 'United Cities',
      region: '钩子海滨',
      regionEnglish: 'The Hook',
      description: '联合城紧凑城镇，位于钩子海滨，经济依赖南部奴隶农场与奴隶市场。有盗贼公会、警察局×2，以及清酒与仙人掌朗姆酒的酒类贸易路线。',
      buildings: [
        b('酒吧', 'Empire Bar'), b('综合商店', 'General Shop'), b('机械商店', 'Empire Mechanical Shop'), b('警察局', 'Police Station', 2),
        b('发电站', 'Power Station', 2), b('游侠商店', 'Empire Ranger Shop'), b('盗贼塔', 'Thieves Guild'), b('武器商店', 'Small Empire Weapon Shop')
      ],
      source: 'https://kenshi.fandom.com/wiki/Clownsteady'
    },
    '巴克镇': {
      name: '巴克镇',
      englishName: 'Bark',
      faction: '联合城',
      factionEnglish: 'United Cities',
      region: '大沙漠',
      regionEnglish: 'The Great Desert',
      description: '联合城港口城镇，位于大沙漠东北海岸，依靠北部港口与南部港口补给。有贵族桑达宅邸、奴隶商店与农场商店；因没有警察局，被捕者会被直接送入奴隶商店。',
      buildings: [
        b('防具商店', 'Empire Armour Shop'), b('帝国酒吧', 'Empire Bar'), b('农场商店', 'Farm Shop'), b('综合商店', 'General Shop'),
        b('机械商店', 'Empire Mechanical Shop'), b('贵族宅邸', 'Noble House'), b('发电站', 'Power Station', 2),
        b('游侠商店', 'Empire Ranger Shop'), b('奴隶商店', 'Slave Shop')
      ],
      source: 'https://kenshi.fandom.com/wiki/Bark'
    },
    '边缘镇': {
      name: '边缘镇',
      englishName: 'Brink',
      faction: '联合城',
      factionEnglish: 'United Cities',
      region: '风暴口海岸',
      regionEnglish: 'Stormgap Coast',
      description: '联合城城镇，位于风暴口海岸，经济依赖眼窝镇（Eyesocket）补给，由贵族辻（Tsugi）治理。周围常见掠夺者巡逻队。',
      buildings: [
        b('酒吧', 'Bar', 2), b('服装商店', 'Clothing Shop'), b('农场商店', 'Farm Shop'), b('综合仓库', 'General Storage', 2),
        b('贵族宅邸', 'Noble House'), b('旧风暴屋（倒塌）', 'Old Storm House (Collapsed)', 4), b('旧风暴屋', 'Old Storm House', 5),
        b('警察局', 'Police Station'), b('小棚屋', 'Small Shack'), b('武器商店', 'Small Empire Weapon Shop')
      ],
      source: 'https://kenshi.fandom.com/wiki/Brink'
    },
    '小巴泰镇': {
      name: '小巴泰镇',
      englishName: 'Sho-Battai',
      faction: '联合城',
      factionEnglish: 'United Cities',
      region: '大沙漠',
      regionEnglish: 'The Great Desert',
      description: '联合城城镇，位于大沙漠中部，由贵族长田（Nagata）治理。拥有联合城唯一的头部装备商店与盗贼公会，另有奴隶商店、面包房、尸体焚化炉等。',
      buildings: [
        b('兵营', 'Barracks'), b('面包房', 'Empire Bakery'), b('酒吧', 'Bar', 2), b('尸体焚化炉', 'Corpse Furnace'),
        b('综合商店', 'Empire General Shop'), b('综合仓库', 'Empire General Storage'), b('头部装备商店', 'Sho-Battai Headgear Shop'),
        b('机械商店', 'Empire Mechanical Shop'), b('贵族宅邸', 'Noble House'), b('警察局', 'Police Station'), b('发电站', 'Power Station', 2),
        b('游侠商店', 'Empire Ranger Shop'), b('奴隶商店', 'Slave Markets'), b('盗贼塔', 'Thieves Guild'), b('旅行装备', 'Travel Gear')
      ],
      source: 'https://kenshi.fandom.com/wiki/Sho-Battai'
    },
    '白鼬镇': {
      name: '白鼬镇',
      englishName: 'Stoat',
      faction: '联合城',
      factionEnglish: 'United Cities',
      region: '大沙漠',
      regionEnglish: 'The Great Desert',
      description: '联合城城镇，位于大沙漠西南部，经济依赖石营地与奴隶农场。由贵族稻叶（Inaba）治理，有四座防御门与多间商店、奴隶商店。',
      buildings: [
        b('酒吧', 'Bar'), b('兵营', 'Barrack'), b('面包房', 'Empire Bakery'), b('服装商店', 'Clothing Shop'), b('农场商店', 'Farm Shop'),
        b('综合商店', 'Empire General Shop'), b('综合仓库', 'Empire General Storage'), b('机械商店', 'Empire Mechanical Shop'),
        b('贵族宅邸', 'Noble House'), b('警察局', 'Police Station', 2), b('发电站', 'Power Station'), b('游侠商店', 'Empire Ranger Shop'),
        b('奴隶商店', 'Slave Shop'), b('武器商店', 'Small Empire Weapon Shop')
      ],
      source: 'https://kenshi.fandom.com/wiki/Stoat'
    },
    '赫夫特城': {
      name: '赫夫特城',
      englishName: 'Heft',
      faction: '联合城',
      factionEnglish: 'United Cities',
      region: '大沙漠',
      regionEnglish: 'The Great Desert',
      description: '联合城首都，位于大沙漠南部，是天狗皇帝与贵族太田（Ohta）的驻地。有天狗宫殿、盗贼公会、机器人工作坊，以及出售联合城最好防具的赫夫特军械店（Heft Armory）。',
      buildings: [
        b('天狗宫殿', "Tengu's Palace"), b('发电站', 'Power Station', 2), b('贵族宅邸', 'Noble House'), b('警察局', 'Police Station'),
        b('奴隶商店', 'Slave Shop'), b('军械库', 'Armory (Heft Armory)'), b('面包房', 'Empire Bakery'), b('酒吧', 'Bar', 2),
        b('服装商店', 'Clothing Shop'), b('农场商店', 'Farm Shop'), b('综合商店', 'Empire General Shop'), b('机械商店', 'Empire Mechanical Shop'),
        b('游侠商店', 'Empire Ranger Shop'), b('机器人工作坊', 'Robotics Workshop'), b('盗贼塔', 'Thieves Guild'), b('旅行装备', 'Travel Gear')
      ],
      source: 'https://kenshi.fandom.com/wiki/Heft'
    },
    '恒城': {
      name: '恒城',
      englishName: 'Heng',
      faction: '联合城',
      factionEnglish: 'United Cities',
      region: '恒城',
      regionEnglish: 'Heng',
      description: '联合城重要贸易城镇，建于恒城地区的岩石高原上，通过金属桥连接商人刃与商人行会总部。有盗贼公会、机器人工作坊、贵族吉永（Yoshinaga）宅邸与稳定补给。',
      buildings: [
        b('酒吧', 'Bar', 2), b('服装商店', 'Clothing Shop'), b('农场商店', 'Farm Shop'), b('综合商店', 'Empire General Shop'),
        b('机械商店', 'Empire Mechanical Shop'), b('贵族宅邸', 'Noble House'), b('警察局', 'Police Station'), b('机器人工作坊', 'Robotics Workshop'),
        b('盗贼塔', 'Thieves Guild'), b('武器商店', 'Empire Weapon Shop')
      ],
      source: 'https://kenshi.fandom.com/wiki/Heng'
    },
    '黑色划痕镇': {
      name: '黑色划痕镇',
      englishName: 'Black Scratch',
      faction: '科技猎手',
      factionEnglish: 'Tech Hunters',
      region: '偏远之地',
      regionEnglish: 'The Outlands',
      description: '科技猎手城镇，位于偏远之地，依古代高塔而建。拥有收藏蓝图与传说书籍的大图书馆、科技猎人酒吧（派系总部）及游侠、机械、机器人等商店。',
      buildings: [
        b('尸体焚化炉', 'Corpse Furnace', 2), b('农场商店', 'Farm Shop'), b('头部装备商店', 'Headgear Shop'),
        b('机械商店', 'Adventurer Mechanical Shop'), b('游侠商店', 'Adventurer Ranger Shop'), b('机器人工作坊', 'Robotics Workshop'),
        b('科技猎人商店', 'Tech Hunter Shop'), b('中继站', 'Waystation'),
        b('科技猎人酒吧', 'Tech Hunter Bar', 1, { unique: true }), b('大图书馆', 'The Great Library', 1, { unique: true })
      ],
      source: 'https://kenshi.fandom.com/wiki/Black_Scratch'
    },
    '洼地泻湖镇': {
      name: '洼地泻湖镇',
      englishName: 'Flats Lagoon',
      faction: '科技猎手',
      factionEnglish: 'Tech Hunters',
      region: '洼地泻湖镇',
      regionEnglish: 'Flats Lagoon',
      description: '科技猎手城镇，位于洼地泻湖，由废弃海上平台改建而成。有酒吧×2、防具/头部装备/游侠/旅行维修等商店，以及大量背包选择；不受世界状态影响。',
      buildings: [
        b('防具商店', 'Ronin Armor Shop'), b('酒吧', 'Flats Lagoon Bar', 2), b('头部装备商店', 'Headgear Shop'),
        b('游侠商店', 'Adventurer Ranger Shop'), b('旅行与维修', 'Travel and Repairs Shop'), b('电池站', 'Battery Station', 2)
      ],
      source: 'https://kenshi.fandom.com/wiki/Flats_Lagoon'
    },
    '哀矿镇': {
      name: '哀矿镇',
      englishName: 'Mourn',
      faction: '科技猎手',
      factionEnglish: 'Tech Hunters',
      region: '骸骨荒原',
      regionEnglish: 'Bonefields',
      description: '科技猎手城镇，位于骸骨荒原，曾是被奴隶叛乱摧毁的联合城采矿城镇。没有门卫、多数建筑残破；有哀矿酒吧、科技猎人商店与关着大白猩猩的废弃总部。',
      buildings: [
        b('废弃总部', 'Abandoned HQ'), b('酒吧', 'Bar of Mourn'), b('囚笼', 'Cages'), b('采矿机 III', 'Ore Drill III', 4),
        b('矿石加工机', 'Ore Processor', 5), b('前哨站 IV（倒塌）', 'Outpost s-IV (Collapsed)'), b('科技猎人商店', 'Tech Hunter Shop'),
        b('瞭望塔（倒塌）', 'Watchtower (Collapsed)'), b('Y形屋（倒塌）', 'Y-House (Collapsed)')
      ],
      source: 'https://kenshi.fandom.com/wiki/Mourn'
    },
    '世界尽头': {
      name: '世界尽头',
      englishName: "World's End",
      faction: '科技猎手',
      factionEnglish: 'Tech Hunters',
      region: '奥克兰之臂',
      regionEnglish: 'Arm of Okran',
      description: '科技猎手与机械师城镇，位于奥克兰之臂山顶，机械师大学（科学总部）所在地。拥有大量商店、酒吧/中继站×4，是圣国境内少数出售机器人肢体的地方。',
      buildings: [
        b('防具商店', 'Ronin Armor Shop'), b('酒吧/中继站', 'Adventurer Bar/Waystation', 4), b('电池站', 'Battery Station'),
        b('头部装备商店', 'Headgear Shop'), b('水培农场', 'Hydroponics', 2), b('机械商店', 'Adventurer Mechanical Shop'),
        b('游侠商店', 'Adventurer Ranger Shop'), b('科学总部', 'Science HQ'), b('旅行与维修', 'Travel and Repairs Shop'), b('武器商店', 'Ronin Weapon Shop')
      ],
      source: 'https://kenshi.fandom.com/wiki/World%27s_End'
    },
    '枢纽城': {
      name: '枢纽城',
      englishName: 'The Hub',
      faction: '圣国逃犯',
      factionEnglish: 'Holy Nation Outlaws',
      region: '边境之地',
      regionEnglish: 'Border Zone',
      description: '圣国逃犯城镇，位于边境之地中部，大部分是废墟。酒吧由贸易忍者经营，另有盗贼塔与住宅小棚屋；是流浪者等开局的起始地点。',
      buildings: [
        b('黑市酒吧', 'Black Market Bar'), b('盗贼塔', 'Thieves Guild'), b('小棚屋（住宅）', 'Small Shack (Residential)')
      ],
      source: 'https://kenshi.fandom.com/wiki/The_Hub'
    },
    '蒙格勒': {
      name: '蒙格勒',
      englishName: 'Mongrel',
      faction: '蒙格勒',
      factionEnglish: 'Mongrel',
      region: '雾岛',
      regionEnglish: 'Fog Islands',
      description: '蒙格勒派系唯一城镇，位于雾岛中部，被雾人与浓雾包围。城内有强力守卫、3 家酒吧、盗贼塔、机器人工作坊与多种商店。',
      buildings: [
        b('防具商店', 'Mongrel Armor Shop'), b('酒吧', 'Mongrel Bar', 3), b('兵营', 'Barracks'), b('靴子商店', 'Boot Shop'),
        b('服装商店', 'Mongrel Clothes Shop'), b('尸体焚化炉', 'Corpse Furnace', 8), b('派系总部', 'Mongrel HQ'), b('综合商店', 'General Shop'),
        b('采矿机 III（自动）', 'Ore Drill III (Automated)'), b('游侠商店', 'Adventurer Ranger Shop'), b('机器人工作坊', 'Mongrel Robotics Workshop'),
        b('盗贼塔', 'Shinobi Thieves Watchtower'), b('科技工坊', 'Mongrel Tech Workshop'), b('武器商店', 'Mongrel Weapon Shop')
      ],
      source: 'https://kenshi.fandom.com/wiki/Mongrel'
    },
    '鲨鱼村': {
      name: '鲨鱼村',
      englishName: 'Shark',
      faction: '沼泽居民',
      factionEnglish: 'Swampers',
      region: '沼泽地',
      regionEnglish: 'The Swamp',
      description: '沼泽居民城镇，位于沼泽中心，实际由猎犬帮控制，各帮派在此盘踞。有黑移者赌场酒吧、跳舞骷髅、猎犬帮总部、商店与农场等。',
      buildings: [
        b('黑移者赌场酒吧', 'Blackshifter Casino Bar'), b('黑移者藏身处', 'Blackshifter Hideout'), b('沼泽综合商店', 'Swamp General Shop'),
        b('鲨鱼旅行商店', 'Shark Travel Shop'), b('鲨鱼铁匠铺', 'Shark Smithy'), b('鲨鱼机械商店', 'Shark Mechanical Shop'),
        b('鱼与毒品贩子', 'Fish and Drugs Seller'), b('大麻农场(L)', 'Hemp Farm (L)', 6), b('水稻农场(L)', 'Riceweed Farm (L)', 3),
        b('跳舞骷髅', 'The Dancing Skeleton', 1, { unique: true }), b('猎犬帮总部', 'Hounds HQ', 1, { unique: true })
      ],
      source: 'https://kenshi.fandom.com/wiki/Shark'
    },
    '泉眼镇': {
      name: '泉眼镇',
      englishName: 'Spring',
      faction: '反蓄奴者',
      factionEnglish: 'Anti-Slavers',
      region: '斯托伯的冒险',
      regionEnglish: "Stobe's Gamble",
      description: '反蓄奴者基地，位于斯托伯的冒险西南部山顶，提灯（Tinfist）驻守在派系总部。有游侠商店、科技猎人商店、水培农场×2、炼钢厂与沼泽穹顶。',
      buildings: [
        b('水培农场', 'Hydroponics', 2), b('游侠商店', 'Adventurer Ranger Shop'), b('炼钢厂 III', 'Steel Refinery III'),
        b('科技猎人商店', 'Tech Hunter Shop'), b('沼泽穹顶（派系总部与囚笼）', 'Swamp Dome (Faction HQ Cages)', 1, { unique: true })
      ],
      source: 'https://kenshi.fandom.com/wiki/Spring'
    },
    '黑色沙漠城': {
      name: '黑色沙漠城',
      englishName: 'Black Desert City',
      faction: '骨人',
      factionEnglish: 'Skeletons',
      region: '死亡之地',
      regionEnglish: 'Deadlands',
      description: '骨人城镇，位于死亡之地，被酸雨与酸液包围，没有人类居民与食物供应。有酒吧（二层有普通床与骨人修理床）、机器人商店、军械库与大仓库。',
      buildings: [
        b('军械库', 'Armory'), b('大仓库', 'Large Storage'), b('机器人商店', 'Robotics Shop'), b('酒吧', 'Bar'),
        b('金属墙屋（骨人仓库）', 'Metal Wallhouse (Skeleton Storage)', 7)
      ],
      source: 'https://kenshi.fandom.com/wiki/Black_Desert_City'
    },
    '食人族之都': {
      name: '食人族之都',
      englishName: 'Cannibal Capital',
      faction: '食人族',
      factionEnglish: 'Cannibals',
      region: '食人族平原',
      regionEnglish: 'Cannibal Plains',
      description: '食人族最大的据点，原为死猫村，现被食人族占据。区域内有大量食人族与干瘦食人族，以及至少四名食人族领袖（其中两名护卫食人族大巫）与食人族大巫；玩家可以在食人族大巫的小屋内找到俘虏日记。',
      buildings: [],
      buildingsNote: '百科页面未列出商店或可进入建筑；本地按食人族据点处理（不开放通用建筑）。食人族大巫的小屋（内有俘虏日记线索）仅作资料记录，不开放为可进入建筑或拾取物品。',
      source: 'https://kenshi.fandom.com/wiki/Cannibal_Capital'
    },
    '卡特龙流亡者': {
      name: '卡特龙流亡者',
      englishName: "Cat-Lon's Exile",
      faction: '第二帝国流亡者',
      factionEnglish: 'Second Empire Exile',
      region: '灰烬之地',
      regionEnglish: 'Ashlands',
      description: '第二帝国流亡者控制，位于灰烬之地深处，是疯狂皇帝卡特龙的居所。由两个穹顶组成：一个最多容纳 120 名风暴奴（Stormthralls），另一个是卡特龙本人；无商店。',
      buildings: [],
      buildingsNote: '百科页面未列出商店或可进入建筑；为敌对废墟据点。',
      source: 'https://kenshi.fandom.com/wiki/Cat-Lon%27s_Exile'
    },
    '鱼岛': {
      name: '鱼岛',
      englishName: 'Fish Isle',
      faction: '鱼形人',
      factionEnglish: 'Fishmen',
      region: '鱼形人之岛',
      regionEnglish: 'Fishman Island',
      description: '鱼形人控制的岛屿城镇，位于鱼形人之岛，完全沦为废墟；岛上与城镇内均有鱼形人。',
      buildings: [],
      buildingsNote: '百科页面未列出商店或可进入建筑；为鱼形人占据的废墟。',
      source: 'https://kenshi.fandom.com/wiki/Fish_Isle'
    },
    '南部蜂巢族': {
      name: '南部蜂巢族',
      englishName: 'Southern Hive',
      faction: '南部蜂巢族',
      factionEnglish: 'Southern Hive',
      region: '皇家山谷',
      regionEnglish: 'Royal Valley',
      description: '南部蜂巢族聚落，位于皇家山谷南部，有南部蜂后、精英禁卫与特殊的蜂巢之王；建筑为蜂巢王座与蜂巢公社屋×5。',
      buildings: [
        b('蜂巢王座', 'Hive Throne'), b('蜂巢公社屋', 'Hive Commune Hut', 5)
      ],
      source: 'https://kenshi.fandom.com/wiki/Southern_Hive_(Location)'
    }
  };

  function names() { return Object.keys(TOWNS); }
  function byName(name) {
    var key = clean(name);
    return TOWNS[key] ? clone(TOWNS[key]) : null;
  }
  function byEnglishName(englishName) {
    var target = clean(englishName).toLowerCase();
    if (!target) return null;
    var keys = Object.keys(TOWNS);
    for (var i = 0; i < keys.length; i++) {
      if (clean(TOWNS[keys[i]].englishName).toLowerCase() === target) return clone(TOWNS[keys[i]]);
    }
    return null;
  }

  return {
    VERSION: VERSION,
    SOURCE: clone(SOURCE),
    TOWNS: clone(TOWNS),
    names: names,
    byName: byName,
    byEnglishName: byEnglishName
  };
});
