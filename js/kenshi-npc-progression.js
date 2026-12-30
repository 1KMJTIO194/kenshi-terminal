/* KenshiNpcProgression — post-battle growth for non-player humanoid NPCs.
   Reuses the same schema-v3 XP formulas as the player: base 7.5 points per event,
   race multipliers, stronger-opponent factor, and ((101 - skill) / 101)^2 decay.
   Enemy and ally battle logs are remapped into a temporary player perspective, then
   the resulting skill/attribute gains are copied back to the numeric NPC profile.
   Dead NPCs, animals and missing participants never gain XP. */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./kenshi-skills.js'), require('./kenshi-progression.js'));
  else root.KenshiNpcProgression = factory(root.KenshiSkills, root.KenshiProgression);
})(typeof self !== 'undefined' ? self : this, function(Skills, Progression) {
  'use strict';
  var VERSION = 'npc-progression-0.1';
  var GROWTH_ATTRIBUTES = ['力量', '敏捷', '韧性'];
  function num(v, f) { var n = Number(v); return Number.isFinite(n) ? n : f; }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function round4(v) { return Math.round(v * 10000) / 10000; }
  function entryTotal(entry) { return clamp(num(entry && entry.value, 1) + num(entry && entry.xp, 0) / 100, 1, 100); }

  /** Convert the compact numeric NPC profile to a schema-v3 state accepted by Progression. */
  function profileToTrainingState(profile) {
    var state = Skills.migrateState({ '角色信息': { '种族': profile && profile.race || '' }, '属性与技能': {} });
    var attrs = profile && profile.attributes || {}, skills = profile && profile.skills || {};
    Object.keys(attrs).forEach(function(name) {
      var entry = Skills.findSkill(state, name); if (!entry) return;
      entry.value = clamp(num(attrs[name], 1), 1, 100); entry.xp = 0;
    });
    Object.keys(skills).forEach(function(name) {
      var entry = Skills.findSkill(state, name); if (!entry) return;
      entry.value = clamp(num(skills[name], 1), 1, 100); entry.xp = 0;
    });
    state['生命状态'] = { '负重状态': '0.0/35.0 kg' };
    return state;
  }

  /** Copy the trained schema-v3 numbers back into the numeric NPC profile. */
  function trainingStateToProfile(profile, state) {
    var next = clone(profile || {});
    next.attributes = next.attributes || {};
    next.skills = next.skills || {};
    GROWTH_ATTRIBUTES.forEach(function(name) {
      var entry = Skills.findSkill(state, name); if (!entry) return;
      next.attributes[name] = round4(entryTotal(entry));
    });
    Object.keys(next.skills).forEach(function(name) {
      var entry = Skills.findSkill(state, name); if (!entry) return;
      next.skills[name] = round4(entryTotal(entry));
    });
    return next;
  }

  /** Make a temporary "player trains vs enemy" battle for one NPC side. */
  function syntheticBattle(battle, side) {
    var subjectId = side === 'enemy' ? 'enemy' : 'ally';
    var subjectUnit = battle && battle[subjectId];
    var opponentUnit = side === 'enemy' ? battle.player : battle.enemy;
    if (!subjectUnit || !opponentUnit || subjectUnit.animal === true) return null;
    var logs = [];
    (battle.log || []).forEach(function(entry) {
      if (!entry || (entry.kind !== 'attack' && entry.kind !== 'power')) return;
      var out = null;
      if (entry.actor === subjectId) {
        out = Object.assign({}, entry, { actor: 'player', defender: 'enemy' });
      } else if (entry.defender === subjectId) {
        out = Object.assign({}, entry, { actor: 'enemy', defender: 'player' });
      }
      if (out) logs.push(out);
    });
    if (!logs.length) return null;
    return { player: subjectUnit, enemy: opponentUnit, log: logs };
  }

  function sideIsDead(battle, side, unit) {
    if (!unit) return true;
    if (unit.dead === true) return true;
    return side === 'enemy' && battle.lethal === true && battle.lethalTarget === 'enemy';
  }

  /**
   * Apply battle growth to humanoid enemy and/or ally. Pure with respect to state and battle;
   * the updated profiles are returned as enemyDef/allyDef for the caller to assign.
   */
  function applyBattleXP(inputState, battle, options) {
    options = options || {};
    if (!battle || !Array.isArray(battle.log) || !Progression) return { ok: false, error: '缺少已结算的战斗记录' };
    var next = clone(inputState || {});
    var sides = Array.isArray(options.sides) ? options.sides : ['enemy', 'ally'];
    var results = [], updatedDefs = {};
    sides.forEach(function(side) {
      if (side !== 'enemy' && side !== 'ally') return;
      var def = side === 'enemy' ? battle.enemyDef : battle.allyDef;
      var unit = side === 'enemy' ? battle.enemy : battle.ally;
      if (!def || def.animal === true || !unit || unit.animal === true) return;
      if (sideIsDead(battle, side, unit)) return;
      var syn = syntheticBattle(battle, side);
      if (!syn) return;
      var trainingState = profileToTrainingState(def);
      var xp = null;
      try { xp = Progression.applyBattleXP(trainingState, syn); } catch (e) { xp = null; }
      if (!xp || !xp.ok || !xp.awards || !xp.awards.length) return;
      var trained = trainingStateToProfile(def, xp.state);
      var relationIndex = Number.isInteger(def.relationIndex) ? def.relationIndex : null;
      if (relationIndex !== null && Array.isArray(next['人际关系']) && next['人际关系'][relationIndex]) {
        var relation = next['人际关系'][relationIndex];
        if (relation && relation['姓名'] === unit.name) relation['战斗档案'] = clone(trained);
      }
      updatedDefs[side] = trained;
      results.push({
        side: side, name: String(unit.name || def.name || (side === 'enemy' ? '对手' : '同伴')),
        relationIndex: relationIndex, awards: clone(xp.awards), levelUps: clone(xp.levelUps || []), summary: xp.summary
      });
    });
    if (!results.length) return { ok: true, state: next, results: [], summary: '', enemyDef: null, allyDef: null };
    var summary = results.map(function(r) { return (r.side === 'enemy' ? '对手' : '同伴') + ' ' + r.name + '：' + r.summary; }).join('；');
    return {
      ok: true, state: next, results: results, summary: summary,
      enemyDef: updatedDefs.enemy || null, allyDef: updatedDefs.ally || null
    };
  }

  return { VERSION: VERSION, GROWTH_ATTRIBUTES: GROWTH_ATTRIBUTES.slice(), profileToTrainingState: profileToTrainingState, trainingStateToProfile: trainingStateToProfile, syntheticBattle: syntheticBattle, applyBattleXP: applyBattleXP };
});
