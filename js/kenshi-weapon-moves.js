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
  var VERSION = 'weapon-moves-source-file-0.1';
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
  function forSkill(name) { var r = BY_SKILL[name]; return r ? JSON.parse(JSON.stringify(r)) : null; }
  function moveNames(name) { var r = BY_SKILL[name]; return r ? r.moves.map(function(m) { return m.name; }) : []; }
  function labels(name) { var r = BY_SKILL[name]; return r ? { basic: r.basic, heavy: r.heavy } : { basic: (name || '徒手') + '攻击', heavy: (name || '徒手') + '重击' }; }
  return { VERSION: VERSION, SOURCE: SOURCE, BY_SKILL: BY_SKILL, forSkill: forSkill, moveNames: moveNames, labels: labels };
});
