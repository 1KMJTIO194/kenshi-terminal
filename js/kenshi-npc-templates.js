/* =================================================================================
   KenshiNpcTemplates — wiki-sourced archetype ranges for newly created relation NPCs.

   Source: mattresspad/kenshi-wiki pinned commit 83abc179... (community wiki, FCS-derived).
   Stats are the published level ranges, clamped to this engine's 1..100 integer schema
   when rolled. Wiki omits Intelligence/Charisma -> local fallback 3 (derivedAttributes).
   Gear IDs must exist in the local KenshiCombatData snapshot. Wiki gear whose base item
   is absent locally is listed in unmappedWikiGear and not generated. Equipment weights are
   simplified to uniform choices from the allowed list (MVP); do not claim exact spawn odds.
   ================================================================================= */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KenshiNpcTemplates = factory();
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';
  var VERSION = 'npc-templates-0.2-worldbook-expanded';
  var COMMIT = '83abc179fafa63b826d7f2662c4a18a134a9e6c1';
  var TEMPLATES = [
  {
    "id": "cannibal_hunter",
    "title": "食人族猎手",
    "aliases": [
      "食人族猎手",
      "食人族猎人",
      "cannibal hunter",
      "cannibal hunters"
    ],
    "race": "绿原之子",
    "threat": 3,
    "source": {
      "page": "https://github.com/mattresspad/kenshi-wiki/blob/83abc179fafa63b826d7f2662c4a18a134a9e6c1/src/content/wiki/cannibal-hunter.md",
      "title": "Cannibal Hunter",
      "revision": "93646",
      "commit": "83abc179fafa63b826d7f2662c4a18a134a9e6c1"
    },
    "attributes": {
      "力量": [
        39,
        51
      ],
      "韧性": [
        39,
        51
      ],
      "敏捷": [
        44,
        56
      ],
      "感知": [
        49,
        61
      ]
    },
    "skills": {
      "武士刀": [
        39,
        51
      ],
      "军刀": [
        39,
        51
      ],
      "砍刀": [
        39,
        51
      ],
      "重型武器": [
        39,
        51
      ],
      "钝器": [
        39,
        51
      ],
      "长柄刀": [
        39,
        51
      ],
      "近战攻击": [
        39,
        51
      ],
      "近战防御": [
        39,
        51
      ],
      "躲闪": [
        19,
        31
      ],
      "武术": [
        19,
        31
      ],
      "炮塔": [
        49,
        61
      ],
      "十字弩": [
        49,
        61
      ],
      "精准射击": [
        49,
        61
      ],
      "潜行": [
        44,
        56
      ],
      "开锁": [
        44,
        56
      ],
      "偷窃": [
        44,
        56
      ],
      "暗杀": [
        50,
        50
      ],
      "奔跑": [
        39,
        51
      ],
      "游泳": [
        39,
        51
      ],
      "战地医生": [
        44,
        56
      ],
      "工程师": [
        -5,
        7
      ],
      "机器人学": [
        -5,
        7
      ],
      "科学": [
        1.2,
        1.2
      ],
      "武器工匠": [
        -5,
        7
      ],
      "盔甲工匠": [
        -5,
        7
      ],
      "十字弩工匠": [
        1,
        1
      ],
      "劳动": [
        1,
        1
      ],
      "耕作": [
        1.2,
        1.2
      ],
      "烹饪": [
        1.2,
        1.2
      ]
    },
    "gear": {
      "weapons": [
        "desert-sabre--mid-grade-salvage",
        "desert-sabre--old-refitted-blade",
        "desert-sabre--refitted-blade",
        "desert-sabre--catun-no-1",
        "desert-sabre--catun-no-2",
        "desert-sabre--catun-no-3"
      ],
      "armor": [
        [
          "armoured-hood--standard",
          "armoured-hood--high"
        ],
        [
          "armoured-rags--standard",
          "armoured-rags--high"
        ],
        [
          "chain-shirt--standard",
          "chain-shirt--high",
          "blackened-chain-shirt--standard",
          "blackened-chain-shirt--high"
        ],
        [
          "drifters-leather-pants--standard",
          "drifters-leather-pants--high"
        ],
        [
          "drifters-boots--standard",
          "drifters-boots--high"
        ]
      ]
    },
    "gradeAssumption": "wiki gear tables used; Tagelmust variant omitted because absent from local armor snapshot",
    "unmappedWikiGear": [
      "Tagelmust（兜帽备选，本地护甲快照缺该基础款）"
    ],
    "derivedAttributes": [
      "智力",
      "魅力"
    ]
  },
  {
    "id": "cannibal_hunter_captain",
    "title": "食人族猎手队长",
    "aliases": [
      "食人族猎手队长",
      "食人族猎人队长",
      "食人族猎手首领",
      "食人族猎手头目",
      "cannibal hunter captain"
    ],
    "race": "绿原之子",
    "threat": 3,
    "source": {
      "page": "https://github.com/mattresspad/kenshi-wiki/blob/83abc179fafa63b826d7f2662c4a18a134a9e6c1/src/content/wiki/cannibal-hunter-captain.md",
      "title": "Cannibal Hunter Captain",
      "revision": "88830",
      "commit": "83abc179fafa63b826d7f2662c4a18a134a9e6c1"
    },
    "attributes": {
      "力量": [
        54,
        66
      ],
      "韧性": [
        54,
        66
      ],
      "敏捷": [
        54,
        66
      ],
      "感知": [
        -5,
        7
      ]
    },
    "skills": {
      "武士刀": [
        54,
        66
      ],
      "军刀": [
        54,
        66
      ],
      "砍刀": [
        54,
        66
      ],
      "重型武器": [
        54,
        66
      ],
      "钝器": [
        54,
        66
      ],
      "长柄刀": [
        54,
        66
      ],
      "近战攻击": [
        54,
        66
      ],
      "近战防御": [
        54,
        66
      ],
      "躲闪": [
        29,
        41
      ],
      "武术": [
        29,
        41
      ],
      "炮塔": [
        54,
        66
      ],
      "十字弩": [
        -5,
        7
      ],
      "精准射击": [
        54,
        66
      ],
      "潜行": [
        54,
        66
      ],
      "开锁": [
        54,
        66
      ],
      "偷窃": [
        54,
        66
      ],
      "暗杀": [
        60,
        60
      ],
      "奔跑": [
        54,
        66
      ],
      "游泳": [
        54,
        66
      ],
      "战地医生": [
        54,
        66
      ],
      "工程师": [
        -5,
        7
      ],
      "机器人学": [
        -5,
        7
      ],
      "科学": [
        1.2,
        1.2
      ],
      "武器工匠": [
        -5,
        7
      ],
      "盔甲工匠": [
        -5,
        7
      ],
      "十字弩工匠": [
        1,
        1
      ],
      "劳动": [
        1,
        1
      ],
      "耕作": [
        1.2,
        1.2
      ],
      "烹饪": [
        1.2,
        1.2
      ]
    },
    "gear": {
      "weapons": [
        "desert-sabre--catun-no-1",
        "desert-sabre--catun-no-2",
        "desert-sabre--catun-no-3",
        "desert-sabre--mk-i",
        "desert-sabre--mk-ii",
        "desert-sabre--mk-iii"
      ],
      "armor": [
        [
          "armoured-hood--standard",
          "armoured-hood--high"
        ],
        [
          "samurai-armour--standard",
          "samurai-armour--high"
        ],
        [
          "chain-shirt--standard",
          "chain-shirt--high",
          "blackened-chain-shirt--standard",
          "blackened-chain-shirt--high"
        ],
        [
          "drifters-leather-pants--standard",
          "drifters-leather-pants--high"
        ],
        [
          "drifters-boots--standard",
          "drifters-boots--high"
        ]
      ]
    },
    "gradeAssumption": "wiki gear tables used; Tagelmust variant omitted because absent from local armor snapshot",
    "unmappedWikiGear": [
      "Tagelmust（兜帽备选，本地护甲快照缺该基础款）"
    ],
    "derivedAttributes": [
      "智力",
      "魅力"
    ]
  },
  {
    "id": "hungry_bandit",
    "title": "饥饿土匪",
    "aliases": [
      "饥饿土匪",
      "hungry bandit"
    ],
    "race": "绿原之子",
    "threat": 1,
    "source": {
      "page": "https://github.com/mattresspad/kenshi-wiki/blob/83abc179fafa63b826d7f2662c4a18a134a9e6c1/src/content/wiki/hungry-bandit.md",
      "title": "Hungry Bandit",
      "revision": "94806",
      "commit": "83abc179fafa63b826d7f2662c4a18a134a9e6c1"
    },
    "attributes": {
      "力量": [
        3,
        7
      ],
      "韧性": [
        3,
        7
      ],
      "敏捷": [
        3,
        7
      ],
      "感知": [
        -1,
        3
      ]
    },
    "skills": {
      "武士刀": [
        3,
        7
      ],
      "军刀": [
        3,
        7
      ],
      "砍刀": [
        3,
        7
      ],
      "重型武器": [
        3,
        7
      ],
      "钝器": [
        3,
        7
      ],
      "长柄刀": [
        3,
        7
      ],
      "近战攻击": [
        3,
        7
      ],
      "近战防御": [
        3,
        7
      ],
      "躲闪": [
        -1.5,
        2.5
      ],
      "武术": [
        -1.5,
        2.5
      ],
      "炮塔": [
        3,
        7
      ],
      "十字弩": [
        -1,
        3
      ],
      "精准射击": [
        3,
        7
      ],
      "潜行": [
        -1,
        3
      ],
      "开锁": [
        -1,
        3
      ],
      "偷窃": [
        -1,
        3
      ],
      "暗杀": [
        2.5,
        2.5
      ],
      "奔跑": [
        3,
        7
      ],
      "游泳": [
        3,
        7
      ],
      "战地医生": [
        3,
        7
      ],
      "工程师": [
        -1,
        3
      ],
      "机器人学": [
        -1,
        3
      ],
      "科学": [
        1.2,
        1.2
      ],
      "武器工匠": [
        -1,
        3
      ],
      "盔甲工匠": [
        -1,
        3
      ],
      "十字弩工匠": [
        1,
        1
      ],
      "劳动": [
        1,
        1
      ],
      "耕作": [
        1.2,
        1.2
      ],
      "烹饪": [
        1.2,
        1.2
      ]
    },
    "gear": {
      "weapons": [
        "iron-club--rusted-junk",
        "iron-club--rusting-blade"
      ],
      "armor": [
        [
          "rag-shirt--shoddy"
        ],
        [
          "halfpants-ragged",
          "rag-loincloth"
        ]
      ]
    },
    "gradeAssumption": "wiki infobox names equipment but does not state grades; MVP uses low-tier local grades",
    "unmappedWikiGear": [],
    "derivedAttributes": [
      "智力",
      "魅力"
    ]
  },
  {
    "id": "hungry_bandit_leader",
    "title": "饥饿土匪头目",
    "aliases": [
      "饥饿土匪头目",
      "饥饿土匪头领",
      "饥饿土匪首领",
      "饥饿土匪头头",
      "hungry bandit leader"
    ],
    "race": "绿原之子",
    "threat": 1,
    "source": {
      "page": "https://github.com/mattresspad/kenshi-wiki/blob/83abc179fafa63b826d7f2662c4a18a134a9e6c1/src/content/wiki/hungry-bandit-leader.md",
      "title": "Hungry Bandit Leader",
      "revision": "94807",
      "commit": "83abc179fafa63b826d7f2662c4a18a134a9e6c1"
    },
    "attributes": {
      "力量": [
        4,
        12
      ],
      "韧性": [
        4,
        12
      ],
      "敏捷": [
        4,
        12
      ],
      "感知": [
        -3,
        5
      ]
    },
    "skills": {
      "武士刀": [
        4,
        12
      ],
      "军刀": [
        4,
        12
      ],
      "砍刀": [
        4,
        12
      ],
      "重型武器": [
        4,
        12
      ],
      "钝器": [
        4,
        12
      ],
      "长柄刀": [
        4,
        12
      ],
      "近战攻击": [
        4,
        12
      ],
      "近战防御": [
        4,
        12
      ],
      "躲闪": [
        -3.2,
        4.8
      ],
      "武术": [
        -3.2,
        4.8
      ],
      "炮塔": [
        4,
        12
      ],
      "十字弩": [
        -3,
        5
      ],
      "精准射击": [
        4,
        12
      ],
      "潜行": [
        -3,
        5
      ],
      "开锁": [
        -3,
        5
      ],
      "偷窃": [
        -3,
        5
      ],
      "暗杀": [
        4,
        4
      ],
      "奔跑": [
        4,
        12
      ],
      "游泳": [
        4,
        12
      ],
      "战地医生": [
        4,
        12
      ],
      "工程师": [
        -3,
        5
      ],
      "机器人学": [
        -3,
        5
      ],
      "科学": [
        1.2,
        1.2
      ],
      "武器工匠": [
        -3,
        5
      ],
      "盔甲工匠": [
        -3,
        5
      ],
      "十字弩工匠": [
        1,
        1
      ],
      "劳动": [
        1,
        1
      ],
      "耕作": [
        1.2,
        1.2
      ],
      "烹饪": [
        1.2,
        1.2
      ]
    },
    "gear": {
      "weapons": [
        "horse-chopper--rusted-junk",
        "horse-chopper--rusting-blade"
      ],
      "armor": [
        [
          "halfpants-ragged"
        ],
        [
          "wooden-sandals"
        ]
      ]
    },
    "gradeAssumption": "wiki infobox names equipment but does not state grades; MVP uses low-tier local grades",
    "unmappedWikiGear": [],
    "derivedAttributes": [
      "智力",
      "魅力"
    ]
  },
  {
    "id": "empire_recruit",
    "title": "帝国新兵",
    "aliases": [
      "帝国新兵",
      "帝国招募兵",
      "empire recruit"
    ],
    "race": "绿原之子",
    "threat": 1,
    "source": {
      "page": "https://github.com/mattresspad/kenshi-wiki/blob/83abc179fafa63b826d7f2662c4a18a134a9e6c1/src/content/wiki/empire-recruit.md",
      "title": "Empire Recruit",
      "revision": "94043",
      "commit": "83abc179fafa63b826d7f2662c4a18a134a9e6c1"
    },
    "attributes": {
      "力量": [
        1,
        1
      ],
      "韧性": [
        1,
        1
      ],
      "敏捷": [
        1,
        1
      ],
      "感知": [
        1,
        1
      ]
    },
    "skills": {
      "武士刀": [
        1,
        1
      ],
      "军刀": [
        1,
        1
      ],
      "砍刀": [
        1,
        1
      ],
      "重型武器": [
        1,
        1
      ],
      "钝器": [
        1,
        1
      ],
      "长柄刀": [
        1,
        1
      ],
      "近战攻击": [
        1,
        1
      ],
      "近战防御": [
        1,
        1
      ],
      "躲闪": [
        1,
        1
      ],
      "武术": [
        1,
        1
      ],
      "炮塔": [
        1,
        1
      ],
      "十字弩": [
        1,
        1
      ],
      "精准射击": [
        1,
        1
      ],
      "潜行": [
        1,
        1
      ],
      "开锁": [
        1,
        1
      ],
      "偷窃": [
        1,
        1
      ],
      "暗杀": [
        1,
        1
      ],
      "奔跑": [
        1,
        1
      ],
      "游泳": [
        1,
        1
      ],
      "战地医生": [
        1,
        1
      ],
      "工程师": [
        1,
        1
      ],
      "机器人学": [
        1,
        1
      ],
      "科学": [
        1.2,
        1.2
      ],
      "武器工匠": [
        1,
        1
      ],
      "盔甲工匠": [
        1,
        1
      ],
      "十字弩工匠": [
        1,
        1
      ],
      "劳动": [
        1,
        1
      ],
      "耕作": [
        1.2,
        1.2
      ],
      "烹饪": [
        1.2,
        1.2
      ]
    },
    "gear": {
      "weapons": [
        "katana--rusted-junk",
        "katana--rusting-blade"
      ],
      "armor": [
        [
          "halfpants-ragged"
        ]
      ]
    },
    "gradeAssumption": "wiki weapon grades used; Halfpants have no grade",
    "unmappedWikiGear": [],
    "derivedAttributes": [
      "智力",
      "魅力"
    ]
  },
  {
    "id": "dust_bandit",
    "title": "沙尘土匪",
    "aliases": [
      "沙尘土匪",
      "砂之土匪",
      "沙之土匪",
      "dust bandit"
    ],
    "race": "绿原之子",
    "threat": 2,
    "source": {
      "page": "https://github.com/mattresspad/kenshi-wiki/blob/83abc179fafa63b826d7f2662c4a18a134a9e6c1/src/content/wiki/dust-bandit.md",
      "title": "Dust Bandit",
      "revision": "89205",
      "commit": "83abc179fafa63b826d7f2662c4a18a134a9e6c1"
    },
    "attributes": {
      "力量": [
        12,
        18
      ],
      "韧性": [
        12,
        18
      ],
      "敏捷": [
        12,
        18
      ],
      "感知": [
        12,
        18
      ]
    },
    "skills": {
      "武士刀": [
        12,
        18
      ],
      "军刀": [
        12,
        18
      ],
      "砍刀": [
        12,
        18
      ],
      "重型武器": [
        12,
        18
      ],
      "钝器": [
        12,
        18
      ],
      "长柄刀": [
        12,
        18
      ],
      "近战攻击": [
        12,
        18
      ],
      "近战防御": [
        12,
        18
      ],
      "躲闪": [
        -1.5,
        4.5
      ],
      "武术": [
        -1.5,
        4.5
      ],
      "炮塔": [
        12,
        18
      ],
      "十字弩": [
        12,
        18
      ],
      "精准射击": [
        12,
        18
      ],
      "潜行": [
        -2,
        4
      ],
      "开锁": [
        -2,
        4
      ],
      "偷窃": [
        -2,
        4
      ],
      "暗杀": [
        7.5,
        7.5
      ],
      "奔跑": [
        12,
        18
      ],
      "游泳": [
        12,
        18
      ],
      "战地医生": [
        12,
        18
      ],
      "工程师": [
        -2,
        4
      ],
      "机器人学": [
        -2,
        4
      ],
      "科学": [
        1.2,
        1.2
      ],
      "武器工匠": [
        -2,
        4
      ],
      "盔甲工匠": [
        -2,
        4
      ],
      "十字弩工匠": [
        1,
        1
      ],
      "劳动": [
        1,
        1
      ],
      "耕作": [
        1.2,
        1.2
      ],
      "烹饪": [
        1.2,
        1.2
      ]
    },
    "gear": {
      "weapons": [
        "horse-chopper--rusted-junk",
        "horse-chopper--rusting-blade"
      ],
      "armor": [
        [
          "armoured-rag-skirt--shoddy",
          "armoured-rag-skirt--standard"
        ]
      ]
    },
    "gradeAssumption": "wiki weapon/apparel grades used; only locally present armor pieces are generated",
    "unmappedWikiGear": [
      "Spiked Helmet",
      "Heart Protector",
      "Samurai Boots"
    ],
    "derivedAttributes": [
      "智力",
      "魅力"
    ]
  },
  {
    "id": "slave_hunter",
    "title": "奴隶猎人",
    "aliases": [
      "奴隶猎人",
      "slave hunter"
    ],
    "race": "绿原之子",
    "threat": 2,
    "source": {
      "page": "https://github.com/mattresspad/kenshi-wiki/blob/83abc179fafa63b826d7f2662c4a18a134a9e6c1/src/content/wiki/slave-hunter.md",
      "title": "Slave Hunter",
      "revision": "91159",
      "commit": "83abc179fafa63b826d7f2662c4a18a134a9e6c1"
    },
    "attributes": {
      "力量": [
        9,
        15
      ],
      "韧性": [
        9,
        15
      ],
      "敏捷": [
        9,
        15
      ],
      "感知": [
        -2,
        4
      ]
    },
    "skills": {
      "武士刀": [
        9,
        15
      ],
      "军刀": [
        9,
        15
      ],
      "砍刀": [
        9,
        15
      ],
      "重型武器": [
        9,
        15
      ],
      "钝器": [
        9,
        15
      ],
      "长柄刀": [
        9,
        15
      ],
      "近战攻击": [
        9,
        15
      ],
      "近战防御": [
        9,
        15
      ],
      "躲闪": [
        -1.8,
        4.2
      ],
      "武术": [
        -1.8,
        4.2
      ],
      "炮塔": [
        9,
        15
      ],
      "十字弩": [
        -2,
        4
      ],
      "精准射击": [
        9,
        15
      ],
      "潜行": [
        -2,
        4
      ],
      "开锁": [
        -2,
        4
      ],
      "偷窃": [
        -2,
        4
      ],
      "暗杀": [
        6,
        6
      ],
      "奔跑": [
        9,
        15
      ],
      "游泳": [
        9,
        15
      ],
      "战地医生": [
        9,
        15
      ],
      "工程师": [
        -2,
        4
      ],
      "机器人学": [
        -2,
        4
      ],
      "科学": [
        1.2,
        1.2
      ],
      "武器工匠": [
        -2,
        4
      ],
      "盔甲工匠": [
        -2,
        4
      ],
      "十字弩工匠": [
        1,
        1
      ],
      "劳动": [
        1,
        1
      ],
      "耕作": [
        1.2,
        1.2
      ],
      "烹饪": [
        1.2,
        1.2
      ]
    },
    "gear": {
      "weapons": [
        "iron-club--rusted-junk",
        "iron-club--rusting-blade"
      ],
      "armor": [
        [
          "armoured-face-plates--shoddy",
          "armoured-face-plates--standard"
        ],
        [
          "wooden-sandals"
        ]
      ]
    },
    "gradeAssumption": "wiki infobox names equipment but does not state grades; MVP uses low-tier local grades",
    "unmappedWikiGear": [
      "Worn-out Shorts"
    ],
    "derivedAttributes": [
      "智力",
      "魅力"
    ]
  },
  {
    "id": "droneguard",
    "title": "Droneguard 兵蜂守卫",
    "aliases": [
      "droneguard",
      "兵蜂守卫",
      "南部蜂巢守卫"
    ],
    "race": "蜂巢族兵蜂",
    "threat": 3,
    "source": {
      "page": "https://github.com/mattresspad/kenshi-wiki/blob/83abc179fafa63b826d7f2662c4a18a134a9e6c1/src/content/wiki/droneguard.md",
      "title": "Droneguard",
      "revision": "89151",
      "commit": "83abc179fafa63b826d7f2662c4a18a134a9e6c1"
    },
    "attributes": {
      "力量": [
        22,
        28
      ],
      "韧性": [
        44.4,
        51.6
      ],
      "敏捷": [
        37,
        43
      ],
      "感知": [
        -2,
        4
      ]
    },
    "skills": {
      "武士刀": [
        37,
        43
      ],
      "军刀": [
        37,
        43
      ],
      "砍刀": [
        37,
        43
      ],
      "重型武器": [
        37,
        43
      ],
      "钝器": [
        37,
        43
      ],
      "长柄刀": [
        37,
        43
      ],
      "近战攻击": [
        44.4,
        51.6
      ],
      "近战防御": [
        37,
        43
      ],
      "躲闪": [
        1,
        7
      ],
      "武术": [
        1,
        7
      ],
      "炮塔": [
        37,
        43
      ],
      "十字弩": [
        -2,
        4
      ],
      "精准射击": [
        37,
        43
      ],
      "潜行": [
        37,
        43
      ],
      "开锁": [
        37,
        43
      ],
      "偷窃": [
        37,
        43
      ],
      "暗杀": [
        40,
        40
      ],
      "奔跑": [
        37,
        43
      ],
      "游泳": [
        37,
        43
      ],
      "战地医生": [
        29.6,
        34.4
      ],
      "工程师": [
        -1.6,
        3.2
      ],
      "机器人学": [
        -1.6,
        3.2
      ],
      "科学": [
        0.8,
        0.8
      ],
      "武器工匠": [
        -1.6,
        3.2
      ],
      "盔甲工匠": [
        -1.6,
        3.2
      ],
      "十字弩工匠": [
        1,
        1
      ],
      "劳动": [
        1,
        1
      ],
      "耕作": [
        0.8,
        0.8
      ],
      "烹饪": [
        0.8,
        0.8
      ]
    },
    "gear": {
      "weapons": [
        "polearm--mid-grade-salvage",
        "polearm--old-refitted-blade",
        "polearm--refitted-blade"
      ],
      "armor": [
        [
          "armoured-rags--shoddy",
          "armoured-rags--standard"
        ],
        [
          "leather-hive-vest--shoddy",
          "leather-hive-vest--standard"
        ],
        [
          "armoured-rag-skirt--shoddy",
          "armoured-rag-skirt--standard"
        ]
      ]
    },
    "gradeAssumption": "wiki weapon/apparel grades used; colored rag variants mapped to uncolored local records (cosmetic color-only difference)",
    "unmappedWikiGear": [],
    "derivedAttributes": [
      "智力",
      "魅力"
    ],
    "mappedVariants": [
      "Armoured Rags (colored) → local Armoured Rags",
      "Armoured Rag Skirt (colored) → local Armoured Rag Skirt"
    ]
  },
  {
    "id": "drifter",
    "title": "漂流者",
    "aliases": [
      "漂流者",
      "drifter"
    ],
    "races": [
      "绿原之子",
      "焦土之子",
      "沙克族",
      "蜂巢族王子",
      "蜂巢族兵蜂",
      "蜂巢族工蜂",
      "骨人"
    ],
    "unsupportedRaces": [
      "P4单体"
    ],
    "threat": 3,
    "source": {
      "kind": "local-worldbook",
      "page": "js/kenshi-lorebook-rolebook.js#entry-1165",
      "title": "角色 - 漂流者（Drifter）",
      "entryId": 1165,
      "version": "user-detailed-v23-cannibal-capital-hut"
    },
    "fcsType": "OT_ADVENTURER",
    "genderChanceFemale": 0.5,
    "factions": [
      "漂流者",
      "科技猎手",
      "蒙格勒",
      "浪忍团",
      "圣国逃犯",
      "流浪者",
      "联合城",
      "帝国平民",
      "反蓄奴者",
      "雇佣兵行会"
    ],
    "attributes": {
      "力量": [
        28,
        68
      ],
      "韧性": [
        28,
        68
      ],
      "敏捷": [
        28,
        68
      ],
      "感知": [
        20,
        60
      ]
    },
    "skills": {
      "武士刀": [
        28,
        68
      ],
      "军刀": [
        28,
        68
      ],
      "砍刀": [
        28,
        68
      ],
      "重型武器": [
        28,
        68
      ],
      "钝器": [
        28,
        68
      ],
      "长柄刀": [
        28,
        68
      ],
      "近战攻击": [
        28,
        68
      ],
      "近战防御": [
        28,
        68
      ],
      "躲闪": [
        -15.2,
        24.8
      ],
      "武术": [
        -15.2,
        24.8
      ],
      "炮塔": [
        20,
        60
      ],
      "十字弩": [
        20,
        60
      ],
      "精准射击": [
        20,
        60
      ],
      "潜行": [
        -19,
        21
      ],
      "开锁": [
        -19,
        21
      ],
      "偷窃": [
        -19,
        21
      ],
      "暗杀": [
        24,
        24
      ],
      "奔跑": [
        28,
        68
      ],
      "游泳": [
        28,
        68
      ],
      "战地医生": [
        28,
        68
      ],
      "工程师": [
        -19,
        21
      ],
      "机器人学": [
        -19,
        21
      ],
      "科学": [
        1,
        1
      ],
      "武器工匠": [
        -19,
        21
      ],
      "盔甲工匠": [
        -19,
        21
      ],
      "十字弩工匠": [
        1,
        1
      ],
      "劳动": [
        1,
        1
      ],
      "耕作": [
        1,
        1
      ],
      "烹饪": [
        1,
        1
      ]
    },
    "gear": {
      "armor": [
        [
          "straw-hat",
          "rattan-hat--standard",
          "rattan-hat--high",
          "armoured-hood--standard",
          "armoured-hood--high",
          "wool-hat",
          "cap",
          "turban--standard",
          "turban--high",
          "tagelmust--standard",
          "tagelmust--high",
          "ninja-mask--standard",
          "ninja-mask--high",
          "bandana--standard",
          "bandana--high",
          "side-angle-hachigane--standard",
          "side-angle-hachigane--high",
          "hachigane--standard",
          "hachigane--high",
          "iron-hat--standard",
          "iron-hat--high",
          "tricorn-hat--standard",
          "tricorn-hat--high",
          "square-goggles"
        ],
        [
          "leather-vest--standard",
          "leather-vest--high"
        ],
        [
          "mercenary-plate--standard",
          "mercenary-plate--high",
          "assassins-rags--standard",
          "assassins-rags--high",
          "heart-protector--standard",
          "heart-protector--high",
          "traders-leathers--standard",
          "traders-leathers--high",
          "mercenary-leather-armour--standard",
          "mercenary-leather-armour--high",
          "armoured-rags--standard",
          "armoured-rags--high",
          "sleeveless-longcoat--standard",
          "sleeveless-longcoat--high",
          "longcoat--standard",
          "longcoat--high"
        ],
        [
          "cargopants",
          "halfpants-ragged",
          "samurai-clothpants--standard",
          "samurai-clothpants--high",
          "ninja-pants",
          "stout-hessian-uniform"
        ],
        [
          "samurai-boots--standard",
          "samurai-boots--high",
          "wooden-sandals",
          "plated-longboots--standard",
          "plated-longboots--high"
        ]
      ],
      "armorBase": [
        [
          "straw-hat",
          "rattan-hat--prototype",
          "armoured-hood--prototype",
          "wool-hat",
          "cap",
          "turban--prototype",
          "tagelmust--prototype",
          "ninja-mask--prototype",
          "bandana--prototype",
          "side-angle-hachigane--prototype",
          "hachigane--prototype",
          "iron-hat--prototype",
          "tricorn-hat--prototype",
          "square-goggles"
        ],
        [
          "leather-vest--prototype"
        ],
        [
          "mercenary-plate--prototype",
          "assassins-rags--prototype",
          "heart-protector--prototype",
          "traders-leathers--prototype",
          "mercenary-leather-armour--prototype",
          "armoured-rags--prototype",
          "sleeveless-longcoat--prototype",
          "longcoat--prototype"
        ],
        [
          "cargopants",
          "halfpants-ragged",
          "samurai-clothpants--prototype",
          "ninja-pants",
          "stout-hessian-uniform"
        ],
        [
          "samurai-boots--prototype",
          "wooden-sandals",
          "plated-longboots--prototype"
        ]
      ],
      "armorQuality": {
        "base": "standard",
        "upgrade": "high",
        "upgradeChance": 0.08
      },
      "weapons": [
        "katana--catun-no-1",
        "katana--catun-no-2",
        "katana--catun-no-3"
      ]
    },
    "inventory": {
      "标准急救包": 1
    },
    "rangedGear": [
      {
        "name": "Ranger",
        "nameZh": "射弩",
        "chance": 0.25
      },
      {
        "name": "Toothpick",
        "nameZh": "牙签弩",
        "chance": 0.04
      }
    ],
    "bounty": {
      "faction": "联合城",
      "chance": 0.04,
      "min": 2000,
      "max": 4000
    },
    "gradeAssumption": "护甲以[标准]为基准，8%概率升为[高]（本地按每个有品级护甲槽逐件判定；原资料未给出各槽独立概率，属适配）。武器制造者为开顿废品大师，本地在开顿废品大师1/2/3型之间等概率选取，不代表原版精确档位分布。",
    "unmappedWikiGear": [
      "Ranger（射弩，25%；远程战斗未接入，不放入近战武器池）",
      "Tooth Pick（牙签弩，4%；远程战斗未接入，不放入近战武器池）"
    ],
    "mappedVariants": [
      "漂流者角色资料来自用户补充世界书条目1165，不是按在线Wiki页面推断"
    ],
    "derivedAttributes": [
      "智力",
      "魅力"
    ],
    "localBoundaries": [
      "P4单体无本地种族数据，不生成",
      "4%联合城悬赏已由模板掷骰并持久化；活捉全额、尸体半额，仅可在联合城控制城镇移交（本地原型省略押送）",
      "NPC战斗成长与本地队伍共享资金购物已接入；酒吧小队雇佣未接入",
      "五件套护甲槽为本地装备池；无品级衣物沿用原记录"
    ]
  },
  {
    "id": "bar_bounty_hunter",
    "title": "酒吧赏金猎人",
    "aliases": [
      "酒吧赏金猎人",
      "酒馆赏金猎人",
      "bar bounty hunter",
      "bar_bounty_hunter"
    ],
    "races": [
      "绿原之子",
      "焦土之子",
      "沙克族",
      "蜂巢族王子",
      "蜂巢族兵蜂",
      "蜂巢族工蜂",
      "骨人"
    ],
    "unsupportedRaces": [
      "P4单体"
    ],
    "threat": 2,
    "source": {
      "kind": "local-worldbook",
      "page": "js/kenshi-lorebook-rolebook.js#entry-1166",
      "title": "角色 - 酒吧赏金猎人（Bar bounty hunter）",
      "entryId": 1166,
      "version": "user-detailed-v23-cannibal-capital-hut"
    },
    "fcsType": "OT_ADVENTURER",
    "genderChanceFemale": 0.65,
    "factions": [
      "漂流者"
    ],
    "spawnLocations": [
      "叛军基地",
      "枢纽城",
      "中继站"
    ],
    "attributes": {
      "力量": [
        11,
        19
      ],
      "韧性": [
        11,
        19
      ],
      "敏捷": [
        11,
        19
      ],
      "感知": [
        -3,
        5
      ]
    },
    "skills": {
      "武士刀": [
        11,
        19
      ],
      "军刀": [
        11,
        19
      ],
      "砍刀": [
        11,
        19
      ],
      "重型武器": [
        11,
        19
      ],
      "钝器": [
        11,
        19
      ],
      "长柄刀": [
        11,
        19
      ],
      "近战攻击": [
        11,
        19
      ],
      "近战防御": [
        11,
        19
      ],
      "躲闪": [
        -2.5,
        5.5
      ],
      "武术": [
        -2.5,
        5.5
      ],
      "炮塔": [
        11,
        19
      ],
      "十字弩": [
        -3,
        5
      ],
      "精准射击": [
        11,
        19
      ],
      "潜行": [
        -3,
        5
      ],
      "开锁": [
        -3,
        5
      ],
      "偷窃": [
        -3,
        5
      ],
      "暗杀": [
        7.5,
        7.5
      ],
      "奔跑": [
        11,
        19
      ],
      "游泳": [
        11,
        19
      ],
      "战地医生": [
        11,
        19
      ],
      "工程师": [
        -3,
        5
      ],
      "机器人学": [
        -3,
        5
      ],
      "科学": [
        1.2,
        1.2
      ],
      "武器工匠": [
        -3,
        5
      ],
      "盔甲工匠": [
        -3,
        5
      ],
      "十字弩工匠": [
        1,
        1
      ],
      "劳动": [
        1,
        1
      ],
      "耕作": [
        1.2,
        1.2
      ],
      "烹饪": [
        1.2,
        1.2
      ]
    },
    "gear": {
      "armor": [
        [
          "straw-hat"
        ],
        [
          "leather-shirt--high",
          "leather-shirt--specialist",
          "turtleneck",
          "chain-shirt--high",
          "chain-shirt--specialist",
          "leather-vest--high",
          "leather-vest--specialist"
        ],
        [
          "sleeveless-longcoat--high",
          "sleeveless-longcoat--specialist",
          "dustcoat--high",
          "dustcoat--specialist",
          "longcoat--high",
          "longcoat--specialist"
        ],
        [
          "halfpants-ragged",
          "samurai-clothpants--high",
          "samurai-clothpants--specialist"
        ],
        [
          "wooden-sandals",
          "samurai-boots--high",
          "samurai-boots--specialist"
        ]
      ],
      "armorBase": [
        [
          "straw-hat"
        ],
        [
          "leather-shirt--prototype",
          "turtleneck",
          "chain-shirt--prototype",
          "leather-vest--prototype"
        ],
        [
          "sleeveless-longcoat--prototype",
          "dustcoat--prototype",
          "longcoat--prototype"
        ],
        [
          "halfpants-ragged",
          "samurai-clothpants--prototype"
        ],
        [
          "wooden-sandals",
          "samurai-boots--prototype"
        ]
      ],
      "armorQuality": {
        "base": "high",
        "upgrade": "specialist",
        "upgradeChance": 0.05
      },
      "weapons": [
        "katana--mid-grade-salvage",
        "katana--old-refitted-blade",
        "katana--refitted-blade"
      ]
    },
    "inventory": {
      "标准急救包": 2
    },
    "gradeAssumption": "护甲以[高]为基准，5%概率升为[专家]（本地按每个有品级护甲槽逐件判定；原资料未给出各槽独立概率，属适配）。武器制造者为古人，本地在古人的中级救助/旧改装刀/改装刀之间等概率选取，不代表原版精确档位分布。",
    "unmappedWikiGear": [],
    "mappedVariants": [
      "酒吧赏金猎人角色资料来自用户补充世界书条目1166，不是按在线Wiki页面推断"
    ],
    "derivedAttributes": [
      "智力",
      "魅力"
    ],
    "localBoundaries": [
      "P4单体无本地种族数据，不生成",
      "65%女性只在本模板首次生成角色档案时使用；有明示性别则优先明示",
      "已纳入城镇动态酒馆小队编制（枢纽城、叛军基地、中继站，3～4人，每日刷新）；NPC战斗成长已接入",
      "五件套护甲槽为本地装备池；无品级衣物沿用原记录"
    ]
  }
];
  var BY_ID = {}; TEMPLATES.forEach(function(t) { BY_ID[t.id] = t; });
  function clean(v) { return String(v === undefined || v === null ? '' : v).trim(); }
  function getTemplate(idOrLabel) {
    var raw = clean(idOrLabel); if (!raw) return null;
    if (BY_ID[raw]) return BY_ID[raw];
    var low = raw.toLowerCase();
    for (var i = 0; i < TEMPLATES.length; i++) if (TEMPLATES[i].id.toLowerCase() === low || TEMPLATES[i].title === raw) return TEMPLATES[i];
    return null;
  }
  /** Explicit NPC原型 first; otherwise conservative name/role keyword matching only (never narrative description). */
  function resolve(relation) {
    if (!relation || typeof relation !== 'object') return { template: null, via: 'none' };
    var explicit = clean(relation['NPC原型'] || relation['原型ID'] || relation['npcArchetype']);
    if (explicit) {
      var found = getTemplate(explicit);
      if (found) return { template: found, via: 'explicit' };
      return { template: null, via: 'invalid-explicit', warning: '未知 NPC原型「' + explicit + '」，已回退本地推定。' };
    }
    var declaredType = clean(relation['类型'] || relation['NPC类型'] || relation['兵种模板']);
    if (declaredType) { var typed = getTemplate(declaredType); if (typed) return { template: typed, via: 'explicit' }; return { template: null, via: 'role-type' }; }
    var hay = [relation['姓名'], relation['关系类型'], relation['职业'], relation['身份'], relation['头衔'], relation['战斗档案'] && relation['战斗档案'].title].map(clean).join(' ').toLowerCase();
    var best = null, bestLen = 0, bestAt = Infinity;
    for (var i = 0; i < TEMPLATES.length; i++) {
      var t = TEMPLATES[i];
      for (var ai = 0; ai < t.aliases.length; ai++) {
        var alias = String(t.aliases[ai]).toLowerCase(), at = hay.indexOf(alias);
        if (at !== -1 && (best === null || alias.length > bestLen || (alias.length === bestLen && at < bestAt))) { best = t; bestLen = alias.length; bestAt = at; }
      }
    }
    if (best) return { template: best, via: 'keyword' };
    return { template: null, via: 'none' };
  }
  function listForPrompt() {
    return TEMPLATES.map(function(t) { return t.id + '=' + t.title; }).join('；');
  }
  function allIds() { return TEMPLATES.map(function(t) { return t.id; }); }
  return { VERSION: VERSION, COMMIT: COMMIT, TEMPLATES: TEMPLATES, getTemplate: getTemplate, resolve: resolve, listForPrompt: listForPrompt, allIds: allIds };
});
