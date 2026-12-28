/* KenshiMedical v0.38 stage 2: discrete limb bandaging. One kit item is consumed per
   click and dresses all currently unbandaged CUT damage on that limb. This is a local
   playable slice, not the original per-second bandage speed/durability model. */
(function(root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else root.KenshiMedical = factory(); })(typeof self !== 'undefined' ? self : this, function() {
  'use strict';
  var VERSION = 'medical-bandage-stage2-0.1';
  var KITS = ['基础急救包', '标准急救包', '高级急救包'];
  function num(v, f) { var n = Number(v); return Number.isFinite(n) ? n : f; }
  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function splitItem(text) { var s = String(text || ''), i = s.lastIndexOf(':'), qty = i < 0 ? 1 : parseInt(s.slice(i + 1), 10); return { name: i < 0 ? s : s.slice(0, i), qty: Number.isFinite(qty) && qty > 0 ? qty : 0 }; }
  function canBandage(state, part) {
    if (!state || state['角色信息'] && state['角色信息']['种族'] === '骨人') return { ok:false, reason:'skeleton', message:'骨人的机械部位不能用血肉急救包包扎，需要骨人修理包/修理床。' };
    var limb = state && state['身体部位状态'] && state['身体部位状态'][part]; if (!limb) return { ok:false, reason:'no-limb', message:'没有这个身体部位。' };
    var w = limb.wounds || {}; var untreated = Math.max(0, num(w.cut, 0) - num(w.treated, 0)); if (!untreated) return { ok:false, reason:'nothing', message:'该部位没有未包扎的切割伤。' };
    var inv = Array.isArray(state['物品栏']) ? state['物品栏'] : []; var kit = null; for (var i=0;i<KITS.length&&!kit;i++) if (inv.some(function(x){ var a=splitItem(typeof x==='string'?x:(x&&x.name)); return a.name===KITS[i]&&a.qty>0; })) kit=KITS[i];
    if (!kit) return { ok:false, reason:'no-kit', message:'行囊里没有可用的血肉急救包（基础/标准/高级）；骨人修理包不能包扎血肉。' };
    return { ok:true, part:part, untreated:untreated, kit:kit };
  }
  function bandage(state, part) {
    var check = canBandage(state, part); if (!check.ok) return check;
    var next = clone(state), limb = next['身体部位状态'][part], w = limb.wounds, inv = next['物品栏']; var removed=false;
    for (var i=0;i<inv.length&&!removed;i++) { if (typeof inv[i]!=='string') continue; var a=splitItem(inv[i]); if (a.name===check.kit) { if(a.qty>1) inv[i]=a.name+':'+(a.qty-1); else inv.splice(i,1); removed=true; } }
    w.treated = Math.round(num(w.cut,0)*100)/100;
    var log=Array.isArray(next['医疗记录'])?next['医疗记录']:[]; log.push({ '时间': next['角色信息'] && next['角色信息']['时间'] || '', '操作':'包扎', '部位':part, '消耗':check.kit, '已处置切割伤':check.untreated }); next['医疗记录']=log.slice(-30);
    return { ok:true, state:next, part:part, kit:check.kit, treatedAdded:check.untreated, message:'已用「'+check.kit+'」包扎'+part+'：处置切割伤 '+check.untreated+' 点（消耗1件）。' };
  }
  return { VERSION:VERSION, KITS:KITS, splitItem:splitItem, canBandage:canBandage, bandage:bandage };
});
