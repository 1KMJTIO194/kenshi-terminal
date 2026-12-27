/* =================================================================================
   KenshiWeaponMoves — weapon categories / move names transcribed from the user-supplied
   E:\kenshi数据\武器技能.txt (read 2026-12-27; 359 lines).

   The six armed weapon skills all state: "影响使用<类别>攻击造成的伤害"
   (only damage; the file explicitly says armed weapon skill does NOT unlock new attack
   moves as it levels up — that is a Martial Arts-only progression). All listed armed
   moves have required skill range -100~999 and max weight 999, i.e. they are available
   from the start for every character able to use that weapon class.

   This module is the source-move registry used by combat. Since v0.34 all listed armed
   moves are selectable player actions and use their listed damage arrays:
     [100]    -> one strike at ×1.00 raw damage
     [80,60]  -> two independent strikes at ×0.80 and ×0.60 (向下二连斩)
   Each strike rolls hit/dodge separately and goes through armour/toughness/XP.
   rangeBonus and maxTargets remain reference-only metadata in this 1v1 prototype.
   The legacy API action 'power' still keeps its old local ×1.5 balance multiplier for
   old callers and two-move NPC AI; explicit armed move buttons never use that multiplier.
   Full move sets are shown so the UI never invents a "军刀攻击" move name.
   ================================================================================= */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KenshiWeaponMoves = factory();
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';
  var VERSION = 'weapon-moves-source-file-0.2';
  var SOURCE = { file: 'E:\\kenshi数据\\武器技能.txt', lines: 359, readAt: '2026-12-27' };
  function move(name, rangeBonus, damage, maxTargets, description) {
    return { name: name, requiredSkill: '-100~999', maxWeight: 999, rangeBonus: rangeBonus, probability: 1, damage: damage.slice(), maxTargets: maxTargets, description: description || '' };
  }
  var BY_SKILL = {
    '武士刀': {
      description: '影响使用武士刀攻击造成的伤害。', weapons: ['长卷刀', '忍者之刃', '无锷武士刀', '武士刀', '胁差', '野太刀'],
      basic: '左砍', heavy: '重下劈', moves: [move('左砍', 0, [100], 3, '从右向左砍。'), move('向下二连斩', 10, [80, 60], 1, '先从右向左砍一刀，紧接着竖直向下砍一刀。'), move('重下劈', 25, [100], 99, '')]
    },
    '军刀': {
      description: '影响使用军刀攻击造成的伤害。', weapons: ['长剑', '九环刀', '开孔军刀', '沙漠军刀', '异域军刀', '斩马军刀'],
      basic: '左砍', heavy: '重下劈', moves: [move('左砍', 0, [100], 3, '从右向左砍。'), move('重下劈', 25, [100], 99, '')]
    },
    '砍刀': {
      description: '影响使用砍刀攻击造成的伤害。', weapons: ['环首直刃刀', '圣骑士十字', '血肉砍刀', '月刃刀', '战斗砍刀', '长砍刀'],
      basic: '重挥', heavy: '重下劈', moves: [move('重挥', 0, [100], 99, ''), move('重下劈', 25, [100], 99, '')]
    },
    '重型武器': {
      description: '影响使用重型武器攻击造成的伤害。', weapons: ['放逐平板剑', '分段斧', '落日', '牛角斧', '平板剑'],
      basic: '重挥', heavy: '重下劈', moves: [move('重挥', 0, [100], 99, ''), move('重下劈', 25, [100], 99, '')]
    },
    '钝器': {
      description: '影响使用钝器攻击造成的伤害。', weapons: ['钉头棒', '雇佣兵棍棒', '十手', '铁棒', '铁棍', '重型十手'],
      basic: '重挥', heavy: '重下劈', moves: [move('重挥', 0, [100], 99, ''), move('重下劈', 25, [100], 99, '')]
    },
    '长柄刀': {
      description: '影响使用长柄刀攻击造成的伤害。', weapons: ['长柄刀', '长刀', '长柄武士刀', '杖', '重型长柄刀'],
      basic: '左砍', heavy: '重下劈', moves: [move('左砍', 0, [100], 3, '从右向左砍。'), move('重挥', 0, [100], 99, ''), move('重下劈', 25, [100], 99, '')]
    }
  };
  // 武术 has its own progression: unlike the six armed skills, moves unlock and some
  // are discarded as 武术 rises. Transcribed from the same user file, columns:
  // 名称 / 是否启用 / 所需武术范围 / 最大负重(%) / 范围加成 / 出招概率乘数 / 使用肢体 / 伤害% / 最多目标 / 描述.
  // 头槌 and 上段二连拳 are explicitly disabled ("否"/"未启用") and are kept only as reference.
  var MARTIAL_ARTS = { skill: '武术', sourceLines: [332, 342], moves: [
    move('头槌', 4, [70], 99, '废案，未在游戏中启用。'),
    move('烂拳', -4, [50], 1, '角色的初始出拳动作。烂而弱的一拳。'),
    move('低扫踢', 2, [70], 99, '不会踢中敌人头部。'),
    move('掌推', 7, [100], 99, '手掌向前推击。'),
    move('二连击', 3, [60,100], 99, '先用左手进行一次较低伤害攻击，再用右手完成更高的打击。'),
    move('上段二连拳', 3, [80,100], 99, '未启用。'),
    move('飞踢', 9, [120], 99, '跳起后在空中踢向敌人。'),
    move('中段二连拳', 3, [80,100], 99, '先用左手、再用右手的中段二连拳。'),
    move('超级踢', 7, [180], 99, '空中侧身回旋踢。'),
    move('飞膝', 13, [100,150], 99, '跳起用膝盖撞击，紧接着向下打出一记伤害更高的掌击。')
  ] };
  var MARTIAL_META = {
    '头槌': { enabled:false, min: -100, max: 6, maxWeight:999, limbs:[], probability:1 },
    '烂拳': { enabled:true, min: -1000, max:20, maxWeight:999, limbs:['左臂'], probability:1 },
    '低扫踢': { enabled:true, min:5, max:999, maxWeight:999, limbs:['左腿'], probability:0.5, noHead:true },
    '掌推': { enabled:true, min:15, max:999, maxWeight:999, limbs:['左臂'], probability:1 },
    '二连击': { enabled:true, min:25, max:999, maxWeight:999, limbs:['左臂','右臂'], probability:1 },
    '上段二连拳': { enabled:false, min:25, max:999, maxWeight:999, limbs:['左臂','右臂'], probability:1 },
    '飞踢': { enabled:true, min:30, max:9999, maxWeight:50, limbs:['左腿'], probability:0.4 },
    '中段二连拳': { enabled:true, min:35, max:999, maxWeight:999, limbs:['左臂','右臂'], probability:1 },
    '超级踢': { enabled:true, min:45, max:999, maxWeight:40, limbs:['右腿','左腿'], probability:1.5 },
    '飞膝': { enabled:true, min:55, max:999, maxWeight:0, limbs:['右腿','右臂'], probability:0.15 }
  };
  MARTIAL_ARTS.moves.forEach(function(m) {
    var x = MARTIAL_META[m.name]; m.enabled = x.enabled; m.minSkill = x.min; m.maxSkill = x.max; m.maxWeight = x.maxWeight;
    m.limbs = x.limbs.slice(); m.probability = x.probability; if (x.noHead) m.noHead = true;
    m.requiredSkill = x.min + '~' + (x.max === 9999 ? '9,999' : x.max); m.martial = true;
  });
  function allMartialMoves() { return JSON.parse(JSON.stringify(MARTIAL_ARTS.moves)); }
  function forSkill(name) { var r = BY_SKILL[name]; return r ? JSON.parse(JSON.stringify(r)) : null; }
  function moveNames(name) { var r = BY_SKILL[name]; return r ? r.moves.map(function(m) { return m.name; }) : []; }
  function labels(name) { var r = BY_SKILL[name]; return r ? { basic: r.basic, heavy: r.heavy } : { basic: (name || '徒手') + '攻击', heavy: (name || '徒手') + '重击' }; }
  return { VERSION: VERSION, SOURCE: SOURCE, BY_SKILL: BY_SKILL, MARTIAL_ARTS: MARTIAL_ARTS, forSkill: forSkill, moveNames: moveNames, labels: labels, allMartialMoves: allMartialMoves };
});
