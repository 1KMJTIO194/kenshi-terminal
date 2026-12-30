/* KenshiBleeding v0.47 — independent bleeding/blood-volume tick, local prototype.
   Fresh untreated cut bleeds at cut*0.001 HP/sec multiplied by the weapon bleed factor;
   coagulation factor 0.99915/sec. Any treated cut stops this limb's bleeding.
   Blood volume is stored as "cur/max" in 生命状态.血容量 and may go negative:
   <= 0 is local blood-loss coma, <= -max is local blood-loss death.
   When no untreated bleeding remains, blood recovers locally at 0.05 per medical second
   (the existing game clock uses 1 game minute = 1 medical second). */
(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.KenshiBleeding = factory();
})(typeof self !== 'undefined' ? self : this, function() {
  'use strict';
  var VERSION = 'bleeding-local-0.2';
  var BLOOD_RECOVERY_PER_SECOND = 0.05;
  var COMA_TOKEN = '失血昏迷';
  var DEATH_TOKEN = '失血死亡';
  var EFFECT_COMA = '失血昏迷：血容量降至 0 以下，持续失血至负血容量上限会死亡；止血并等待血容量恢复后才能苏醒。';
  var EFFECT_DEATH = '失血死亡：血容量跌至负血容量上限，失血致死。';
  function num(v, f) { var n = Number(v); return Number.isFinite(n) ? n : f; }
  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function round4(v) { return Math.round(v * 10000) / 10000; }
  function splitBlood(raw) {
    var parts = String(raw === undefined || raw === null ? '100.0/100.0' : raw).split('/');
    var max = Math.max(1, num(parts[1], 100));
    return { cur: num(parts[0], max), max: max };
  }
  function bloodStatusOf(cur, max) {
    var c = num(cur, 0), m = Math.max(1, num(max, 100));
    if (c <= -m) return DEATH_TOKEN;
    if (c <= 0) return COMA_TOKEN;
    return '正常';
  }
  function bloodVolumeOf(state) {
    var blood = splitBlood(state && state['生命状态'] && state['生命状态']['血容量']);
    blood.status = bloodStatusOf(blood.cur, blood.max);
    return blood;
  }
  function bodyTokens(vit) {
    return String(vit && vit['身体状态'] || '').split(/\s*[\/、，,]\s*/).map(function(x) { return x.trim(); }).filter(Boolean);
  }
  /** Sync derived coma/death markers. Caller invokes this only when status or markers exist. */
  function updateBloodStatus(out, status) {
    var vit = out['生命状态'] || (out['生命状态'] = {});
    var tokens = bodyTokens(vit).filter(function(x) { return x !== COMA_TOKEN && x !== DEATH_TOKEN; });
    if (status === COMA_TOKEN) tokens.push(COMA_TOKEN);
    else if (status === DEATH_TOKEN) tokens.push(DEATH_TOKEN);
    vit['身体状态'] = tokens.length ? tokens.join('/') : '正常';
    var effects = Array.isArray(out['当前状态效果']) ? out['当前状态效果'] : [];
    effects = effects.filter(function(x) { return !/^失血昏迷：|^失血死亡：/.test(String(x)); });
    if (status === COMA_TOKEN) effects.push(EFFECT_COMA);
    else if (status === DEATH_TOKEN) effects.push(EFFECT_DEATH);
    if (effects.length || Array.isArray(out['当前状态效果'])) out['当前状态效果'] = effects;
    if (status === '正常') delete vit['失血状态'];
    else vit['失血状态'] = status;
  }
  function hasBloodMarkers(state) {
    var vit = state && state['生命状态'] || {};
    if (vit['失血状态']) return true;
    return bodyTokens(vit).some(function(x) { return x === COMA_TOKEN || x === DEATH_TOKEN; });
  }
  function tick(state, seconds) {
    var out = clone(state || {});
    var secs = Math.max(0, Number(seconds) || 0);
    if (!(secs > 0)) return out;
    if (out['角色信息'] && out['角色信息']['种族'] === '骨人') return out;
    var vit = out['生命状态'] || (out['生命状态'] = {});
    // Death from exsanguination is permanent in this local prototype.
    if (vit['失血状态'] === DEATH_TOKEN) return out;
    var lost = 0, recovered = 0;
    var parts = out['身体部位状态'] || {};
    Object.keys(parts).forEach(function(part) {
      var limb = parts[part], w = limb && limb.wounds;
      if (!w) return;
      var factor = Math.max(0, num(w.bleedFactor, 1));
      if (w.bleed === undefined) w.bleed = num(w.cut, 0) * 0.001 * factor;
      if (num(w.treated, 0) > 0) w.bleed = 0;
      if (num(w.bleed, 0) <= 0) return;
      var loss = num(w.bleed, 0) * Math.pow(0.99915, secs / 2) * secs; // midpoint integral approximation
      if (loss > 0) {
        var before = num(limb.value, 0), max = Math.max(1, num(limb.max, 100));
        var after = Math.max(-max, before - loss), actual = before - after;
        if (actual > 0) {
          lost += actual;
          limb.value = round4(after);
        }
      }
      w.bleed = round4(num(w.bleed, 0) * Math.pow(0.99915, secs));
      if (w.bleed < 0.00001) w.bleed = 0;
    });
    var blood = splitBlood(vit['血容量']);
    var status = bloodStatusOf(blood.cur, blood.max);
    if (lost > 0) {
      blood.cur = Math.max(-blood.max, blood.cur - lost);
    } else if (blood.cur < blood.max && bleedingRate(out) <= 0) {
      // No untreated bleeding remains: slow local recovery so blood-loss coma can end.
      recovered = Math.min(blood.max - blood.cur, secs * BLOOD_RECOVERY_PER_SECOND);
      if (recovered > 0) blood.cur = round4(blood.cur + recovered);
    }
    if (lost > 0 || recovered > 0) {
      status = bloodStatusOf(blood.cur, blood.max);
      vit['血容量'] = blood.cur.toFixed(2) + '/' + blood.max.toFixed(1);
      var log = Array.isArray(out['医疗记录']) ? out['医疗记录'] : [];
      if (lost > 0) {
        var record = { '时间': out['角色信息'] && out['角色信息']['时间'] || '', '操作': '流血', '失血': Math.round(lost * 100) / 100, '血容量': vit['血容量'] };
        if (status !== '正常') record['失血状态'] = status;
        log.push(record);
      }
      if (recovered > 0) log.push({ '时间': out['角色信息'] && out['角色信息']['时间'] || '', '操作': '血容量恢复', '恢复': Math.round(recovered * 100) / 100, '血容量': vit['血容量'] });
      out['医疗记录'] = log.slice(-30);
    }
    if (lost > 0 || recovered > 0 || status !== '正常' || hasBloodMarkers(out)) updateBloodStatus(out, status);
    return out;
  }
  function stopBleeding(state, part) {
    var out = clone(state || {});
    var limb = out['身体部位状态'] && out['身体部位状态'][part];
    if (limb && limb.wounds) limb.wounds.bleed = 0;
    return out;
  }
  function bleedingRate(state) {
    var total = 0, parts = state && state['身体部位状态'] || {};
    Object.keys(parts).forEach(function(p) {
      var w = parts[p] && parts[p].wounds;
      if (w && num(w.treated, 0) <= 0) total += num(w.bleed, 0);
    });
    return total;
  }
  return { VERSION: VERSION, tick: tick, stopBleeding: stopBleeding, bleedingRate: bleedingRate, bloodStatusOf: bloodStatusOf, bloodVolumeOf: bloodVolumeOf, BLOOD_RECOVERY_PER_SECOND: BLOOD_RECOVERY_PER_SECOND };
});
