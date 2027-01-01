/* KenshiTravel v0.2 — 地图坐标与奔跑联动。
   尺度依据：FCS/Havok坐标换算及Athletics资料，1 Kenshi单位=0.1米；地图坐标按同一Kenshi空间单位处理。
   所以 meters = rawCoordDistance*0.1；run speed(input)=Kenshi units/sec；m/s=speed*0.1；
   直线奔跑秒数=rawDistance/speed（0.1约掉）。用户约定现实1秒≈游戏1分钟，故游戏分钟≈秒。
   v0.2：原版实际跑速 = 11 + (最高跑速 − 11) × 负重系数（其他倍率本地未接入，按1）。
   负重系数 = clamp((上限 − 0.05×当前重量) / (0.95×当前重量), 0, 1)，未超重为1；
   参考 kenshi.zone 定位与导航指南 / Meitou 反编译资料。负重的经验侧效果由到达结算另行按同系数计算。 */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./kenshi-skill-formulas.js'));
  else root.KenshiTravel = factory(root.KenshiSkillFormulas);
})(typeof self !== 'undefined' ? self : this, function(F) {
  'use strict';
  var VERSION = 'travel-run-link-0.2', COORD_METERS = 0.1, BASE_RUN_SPEED = 11;
  function round(v, digits) { var m = Math.pow(10, digits); return Math.round(v * m) / m; }
  function rawDistance(a, b) {
    var dx = Number(a && a.x) - Number(b && b.x), dz = Number(a && a.z) - Number(b && b.z);
    return Math.sqrt(dx * dx + dz * dz);
  }
  function distanceMeters(a, b) { return rawDistance(a, b) * COORD_METERS; }
  function runUnits(skill, race) { return F.runSpeed(race || '绿原之子', Number(skill) || 0); }
  function loadFreedom(state) {
    var text = state && state['生命状态'] && state['生命状态']['负重状态'];
    var m = String(text === undefined || text === null ? '' : text).match(/([0-9]+(?:\.[0-9]+)?)\s*\/\s*([0-9]+(?:\.[0-9]+)?)/);
    if (!m) return 1;
    var current = Number(m[1]), max = Number(m[2]);
    if (!Number.isFinite(current) || !Number.isFinite(max) || current <= 0 || max <= 0) return 1;
    return Math.max(0, Math.min(1, (max - 0.05 * current) / (0.95 * current)));
  }
  function effectiveRunUnits(baseUnits, freedom) {
    var f = Number.isFinite(Number(freedom)) ? Math.max(0, Math.min(1, Number(freedom))) : 1;
    return BASE_RUN_SPEED + (Number(baseUnits) - BASE_RUN_SPEED) * f;
  }
  function estimate(state, from, to) {
    var race = state && state['角色信息'] && state['角色信息']['种族'];
    var skill = F.valueOf(state, '奔跑');
    var baseUnits = runUnits(skill, race);
    var freedom = loadFreedom(state);
    var units = effectiveRunUnits(baseUnits, freedom);
    var raw = rawDistance(from, to), meters = raw * COORD_METERS;
    var seconds = units > 0 ? raw / units : Infinity;
    return {
      rawDistance: round(raw, 1), meters: round(meters, 1), race: race || '绿原之子', runSkill: skill,
      baseRunUnitsPerSec: round(baseUnits, 2), loadFreedom: round(freedom, 4),
      runUnitsPerSec: round(units, 2), metersPerSec: round(units * COORD_METERS, 3),
      realSeconds: isFinite(seconds) ? round(seconds, 1) : null,
      gameMinutes: isFinite(seconds) ? Math.max(1, Math.ceil(seconds)) : null
    };
  }
  return { VERSION: VERSION, COORDINATE_METERS: COORD_METERS, rawDistance: rawDistance, distanceMeters: distanceMeters,
    runUnits: runUnits, loadFreedom: loadFreedom, effectiveRunUnits: effectiveRunUnits, estimate: estimate };
});
