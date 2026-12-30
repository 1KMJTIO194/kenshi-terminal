/* KenshiMedical v0.38 stage 2: discrete limb bandaging. One kit item is consumed per
   click and dresses all currently unbandaged CUT damage on that limb. This is a local
   playable slice, not the original per-second bandage speed/durability model. */
(function(root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else root.KenshiMedical = factory(); })(typeof self !== 'undefined' ? self : this, function() {
  'use strict';
  var VERSION = 'medical-bandage-stage2-0.1';
  var KITS = ['基础急救包', '标准急救包', '高级急救包'];
  var MEDICAL_ITEMS = {
    '基础急救包': { charges:150, price:76, quality:5, size:'1x2', kind:'first-aid' }, '标准急救包': { charges:400, price:147, quality:40, size:'2x2', kind:'first-aid' }, '高级急救包': { charges:1000, price:265, quality:100, size:'2x3', kind:'first-aid' },
    '夹板包': { charges:100, price:212, quality:25, size:'2x2', kind:'splint' }, '高级夹板套件': { charges:100, price:311, quality:50, size:'3x3', kind:'splint' },
    '正宗的骨架修理工具包': { charges:100, price:1865, quality:20, size:'2x3', kind:'robotic' }, '骨人修理包': { charges:500, price:4341, quality:50, size:'2x3', kind:'robotic' }
  };
  var KIT_CAP = { '基础急救包':5, '标准急救包':40, '高级急救包':100 };
  var KIT_DUR = { '基础急救包':150, '标准急救包':400, '高级急救包':1000 };
  function num(v, f) { var n = Number(v); return Number.isFinite(n) ? n : f; }
  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function splitItem(text) { var s = String(text || ''), i = s.lastIndexOf(':'), qty = i < 0 ? 1 : parseInt(s.slice(i + 1), 10); return { name: i < 0 ? s : s.slice(0, i), qty: Number.isFinite(qty) && qty > 0 ? qty : 0 }; }
  function canBandage(state, part, preferredKit) {
    if (!state || state['角色信息'] && state['角色信息']['种族'] === '骨人') return { ok:false, reason:'skeleton', message:'骨人的机械部位不能用血肉急救包包扎，需要骨人修理包/修理床。' };
    var limb = state && state['身体部位状态'] && state['身体部位状态'][part]; if (!limb) return { ok:false, reason:'no-limb', message:'没有这个身体部位。' };
    var w = limb.wounds || {}; var untreated = Math.max(0, num(w.cut, 0) - num(w.treated, 0)); if (!untreated) return { ok:false, reason:'nothing', message:'该部位没有未包扎的切割伤。' };
    var inv = Array.isArray(state['物品栏']) ? state['物品栏'] : []; var kit = null; if(preferredKit&&KITS.indexOf(preferredKit)>=0&&inv.some(function(x){var a=splitItem(typeof x==='string'?x:(x&&x.name));return a.name===preferredKit&&a.qty>0;}))kit=preferredKit; for (var i=0;i<KITS.length&&!kit;i++) if (inv.some(function(x){ var a=splitItem(typeof x==='string'?x:(x&&x.name)); return a.name===KITS[i]&&a.qty>0; })) kit=KITS[i];
    if (!kit) return { ok:false, reason:'no-kit', message:'行囊里没有可用的血肉急救包（基础/标准/高级）；骨人修理包不能包扎血肉。' };
    return { ok:true, part:part, untreated:untreated, kit:kit };
  }
  function medicSkill(state) { var root=state&&state['属性与技能']||{}, groups=Object.keys(root); for(var i=0;i<groups.length;i++){var g=root[groups[i]];if(g&&g['战地医生']&&Number.isFinite(Number(g['战地医生'].value)))return Number(g['战地医生'].value);}return 0; }
  function kitPool(state) { var pool=state['医疗物资']&&typeof state['医疗物资']==='object'?state['医疗物资']:null; if(!pool){pool={};state['医疗物资']=pool;} var inv=Array.isArray(state['物品栏'])?state['物品栏']:[]; KITS.concat(Object.keys(REPAIR_KITS)).forEach(function(k){if(!Number.isFinite(Number(pool[k]))){var qty=0;inv.forEach(function(it){if(typeof it==='string'){var a=splitItem(it);if(a.name===k)qty+=a.qty;}});pool[k]=qty*KIT_DUR[k];}});return pool; }
  function syncKitInventory(inv,kit,pool){var max=KIT_DUR[kit],remaining=Math.max(0,Number(pool[kit])||0),count=Math.ceil(remaining/max-1e-9);for(var i=inv.length-1;i>=0;i--){if(typeof inv[i]!=='string')continue;var a=splitItem(inv[i]);if(a.name===kit){if(count>0)inv[i]=kit+':'+count;else inv.splice(i,1);return;}}}
  function bandage(state, part, preferredKit) {
    var check = canBandage(state, part, preferredKit); if (!check.ok) return check;
    var next = clone(state), limb = next['身体部位状态'][part], w = limb.wounds, inv = next['物品栏'];
    var skill = Math.max(0, Math.min(100, medicSkill(next))), effective = Math.min(skill, KIT_CAP[check.kit]);
    var rate = (3 + 0.42 * effective) * 0.8; // player is treating themselves: self-heal factor 0.8
    var added = Math.min(check.untreated, Math.round(rate * 10000) / 10000);
    var cost = Math.min(num(kitPool(next)[check.kit],0), 2.0 + (0.1 - 2.0) * skill / 100);
    if (cost < 1e-6) return { ok:false, reason:'no-kit', message:'「'+check.kit+'」耐久不足，无法继续包扎。' };
    kitPool(next)[check.kit] = Math.max(0, Math.round((num(next['医疗物资'][check.kit],0) - cost) * 10000) / 10000);
    syncKitInventory(inv, check.kit, next['医疗物资']);
    w.treated = Math.round((num(w.treated,0) + added) * 10000) / 10000;
    var log=Array.isArray(next['医疗记录'])?next['医疗记录']:[]; log.push({ '时间': next['角色信息'] && next['角色信息']['时间'] || '', '操作':'包扎1秒', '部位':part, '消耗':check.kit, '耗耐久':Math.round(cost * 100) / 100, '已处置切割伤':Math.round(added * 100) / 100 }); next['医疗记录']=log.slice(-30);
    return { ok:true, state:next, part:part, kit:check.kit, treatedAdded:added, durabilityUsed:cost, rate:rate, message:'已用「'+check.kit+'」包扎'+part+' 1秒：处置切割伤 '+Math.round(added * 100) / 100+' 点（战地医生 '+skill+'，自疗×0.8；耗耐久 '+Math.round(cost * 100) / 100+'）。' };
  }
  /** Recompute stored health bar from per-limb HP after every medical/time change. */
  function syncVitals(state) { if(!state||!state['身体部位状态'])return state; var parts=state['身体部位状态'],sum=0,total=0,worst=''; Object.keys(parts).forEach(function(p){var l=parts[p];if(!l)return;var max=Math.max(1,num(l.max,100)),v=Math.max(0,Math.min(max,num(l.value,max)));sum+=v;total+=max;}); var health=total?sum/total*100:0;state['生命状态']=state['生命状态']||{};state['生命状态']['健康值']=health.toFixed(1)+'/100.0';var vit=state['生命状态'];if(vit['血容量']===undefined)vit['血容量']='100.0/100.0';return state; }
  function parseTimeMinutes(text) {
    var m = String(text || '').match(/(\d+)\s*年\s*(\d+)\s*月\s*(\d+)\s*日\s*(\d+)\s*[:：]\s*(\d+)/);
    if (!m) return null; return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5])) / 60000;
  }
  function raceHealing(race) {
    var r = String(race || '绿原之子'); if (r === '焦土之子') return 1.1; if (r === '沙克族') return 0.8;
    if (/^蜂巢族/.test(r)) return 1.0; return 1.0;
  }
  /** Wound degeneration speed D = 1.7 - toughness*0.0167; deliberately no min/max clamp.
   *  NPCs above ~101.8 toughness get negative D, which reverses untreated-cut deterioration into healing. */
  function woundDegenerationSpeed(toughness) {
    var t = Number(toughness); if (!Number.isFinite(t)) t = 50;
    return 1.7 - 0.0167 * t;
  }
  /** Time-based healing/deterioration. Natural healing of treated cut and blunt damage uses
   *  kenshi.zone (FCS-derived) P=raceHeal×bed×maxHP/100; treated/blunt→HP each medical second
   *  =0.05×0.25×P. Untreated cut uses the signed wound-degeneration term below; negative D
   *  above ~101.8 toughness heals it without bandages. Mechanical limbs and bed rest skip it. */
  function applyTimePassage(previous, next, options) {
    var ptime = parseTimeMinutes(previous && previous['角色信息'] && previous['角色信息']['时间']);
    var ntime = parseTimeMinutes(next && next['角色信息'] && next['角色信息']['时间']);
    if (ptime === null || ntime === null) return next;
    var minutes = ntime - ptime; if (!(minutes > 0)) return next;
    var bedMultiplier = options && Number(options.bedMultiplier) > 0 ? Number(options.bedMultiplier) : 1;
    var race = next['角色信息'] && next['角色信息']['种族'];
    var out = clone(next), healed = 0, worsened = 0, selfHealed = 0, changed = false, parts = out['身体部位状态'] || {};
    // A skeleton repair bed directly restores mechanical cut damage. It is still a bed, so D=0 below.
    if (race === '骨人' && options && options.mechanicalBed) {
      var repaired = 0, msecs = minutes;
      Object.keys(parts).forEach(function(part) { var l = parts[part], w = l && l.wounds; if (!w) return; var amount = Math.min(num(w.cut, 0), Math.max(0, num(l.max, 100) - num(l.value, 100))); if (amount <= 0) return; var Pm = 2 * bedMultiplier * num(l.max, 100) / 100; var x = Math.min(amount, msecs * 0.05 * 0.25 * Pm * 250); if (x <= 0) return; x = Math.round(x * 10000) / 10000; w.cut = Math.max(0, Math.round((num(w.cut, 0) - x) * 10000) / 10000); l.value = Math.round((num(l.value, 100) + x) * 10000) / 10000; if (w.cut === 0) { w.bleed = 0; w.stun = 0; } repaired += x; });
      if (repaired > 0) { out['医疗记录'] = Array.isArray(out['医疗记录']) ? out['医疗记录'] : []; out['医疗记录'].push({ '时间': out['角色信息']['时间'], '操作': '骨人修理床维修', '机械修复': Math.round(repaired * 100) / 100, '床倍率': bedMultiplier }); out['医疗记录'] = out['医疗记录'].slice(-30); }
    }
    if (race !== '骨人') {
      // Treated cut damage heals first; first aid itself never heals, this is time passage.
      Object.keys(parts).forEach(function(part) { var l = parts[part]; if (!l || !l.wounds || isMechanicalPart(out,part)) return; var w = l.wounds;
        var amount = Math.min(num(w.treated, 0), Math.max(0, num(l.max, 100) - num(l.value, 100)));
        if (amount <= 0) return;
        var P = raceHealing(race) * bedMultiplier * num(l.max, 100) / 100;
        var canHeal = minutes * 0.05 * 0.25 * P; var x = Math.min(amount, canHeal); if (x <= 0) return;
        x = Math.round(x * 10000) / 10000; w.treated = Math.max(0, Math.round((num(w.treated, 0) - x) * 10000) / 10000); w.cut = Math.max(0, Math.round((num(w.cut, 0) - x) * 10000) / 10000);
        l.value = Math.min(num(l.max, 100), Math.round((num(l.value, 100) + x) * 10000) / 10000); healed += x; changed = true;
      });
      // Blunt damage does not need bandages and recovers naturally (same P/80 rate, boosted by bed multiplier).
      Object.keys(parts).forEach(function(part) { var l=parts[part], w=l&&l.wounds; if(!w||num(w.blunt,0)<=0||isMechanicalPart(out,part))return; var amount=Math.min(num(w.blunt,0),Math.max(0,num(l.max,100)-num(l.value,100))); if(amount<=0)return; var P=raceHealing(race)*bedMultiplier*num(l.max,100)/100; var x=Math.min(amount,minutes*0.05*0.25*P); if(x<=0)return; x=Math.round(x*10000)/10000; w.blunt=Math.max(0,Math.round((num(w.blunt,0)-x)*10000)/10000); l.value=Math.min(num(l.max,100),Math.round((num(l.value,100)+x)*10000)/10000); healed+=x; changed=true; });
    }
    // Untreated-cut deterioration: m=(max-health-treated)/max, s=clamp((m-20%)/70%,0,1),
    // then x0.25 while health+treated>0. D=1.7-0.0167*Toughness has no clamp; negative D
    // reverses the flow and self-heals only down to 20% missing (s reaches zero).
    // D=0 in any bed, for mechanical/prosthetic limbs and for mechanical races' limbs;
    // a skeleton's head/chest/stomach are NOT exempt and still deteriorate or self-heal.
    var rootAttrs=out['属性与技能']&&out['属性与技能']['基础属性']; var toughness=rootAttrs&&rootAttrs['韧性']?Number(rootAttrs['韧性'].value):50; if(!Number.isFinite(toughness))toughness=50;
    var degenerationSpeed=woundDegenerationSpeed(toughness);
    Object.keys(parts).forEach(function(part){
      var l=parts[part]; if(!l||!l.wounds||!Number.isFinite(Number(l.max)))return;
      var w=l.wounds, untreated=num(w.cut,0)-num(w.treated,0);
      if(untreated<=0||isMechanicalLimbPart(out,part)||(options&&options.inBed)||bedMultiplier>1||(options&&options.mechanicalBed))return;
      var max=Math.max(1,num(l.max,100));
      var lossPct=(max-num(l.value,100)-num(w.treated,0))/max*100;
      var s=Math.max(0,Math.min(1,(lossPct-20)/70)); if(s<=0)return;
      if(num(l.value,0)+num(w.treated,0)>0)s*=.25;
      var perSec=.05*1.5*degenerationSpeed*s*1.2; var delta=perSec*minutes;
      if(!Number.isFinite(delta))return; var amount=Math.round(Math.abs(delta)*10000)/10000; if(amount<=0)return;
      if(delta>0){
        var minValue=-3*max, current=num(l.value,0); if(current<=minValue)return;
        var loss=Math.round(Math.min(amount,current-minValue)*10000)/10000; if(loss<=0)return;
        l.value=Math.round((current-loss)*10000)/10000; w.cut=Math.round((num(w.cut,0)+loss)*10000)/10000; worsened+=loss; changed=true;
        if(l.value<=0)l.status='残废';
        if(l.value < -max && ['头部','躯干','腹部'].indexOf(part)!==-1 && out['生命状态'])out['生命状态']['身体状态']='死亡';
        return;
      }
      // Negative D cannot revive a part already below -max; it stops when the missing share reaches 20%.
      if(num(l.value,0) < -max)return;
      var healCap=Math.max(0,0.8*max-num(l.value,0)-num(w.treated,0));
      var heal=Math.min(amount,untreated,healCap); if(heal<=0)return;
      heal=Math.round(heal*10000)/10000; l.value=Math.round((num(l.value,0)+heal)*10000)/10000; w.cut=Math.max(0,Math.round((num(w.cut,0)-heal)*10000)/10000);
      selfHealed+=heal; changed=true;
      if(l.value>0){ var ratio=l.value/max; l.status=ratio>=.75?'正常':(ratio>=.25?'受伤':'重伤'); }
    });
    if (race !== '骨人') Object.keys(parts).forEach(function(part){var l=parts[part],w=l&&l.wounds;if(!w||num(w.stun,0)<=0)return;var Pstun=raceHealing(race)*bedMultiplier*num(l.max,100)/100;var rec=Math.min(num(w.stun,0),minutes*0.05*0.25*Pstun);rec=Math.round(rec*10000)/10000;w.stun=Math.max(0,Math.round((num(w.stun,0)-rec)*10000)/10000);if(rec>0)changed=true;});
    if (changed) {
      out['医疗记录'] = Array.isArray(out['医疗记录']) ? out['医疗记录'] : [];
      var op = healed>0 ? (worsened>0 ? '自然恢复/伤口恶化' : (selfHealed>0 ? '自然恢复/伤口自愈' : '自然恢复')) : (worsened>0 ? '未包扎伤口恶化' : (selfHealed>0 ? '伤口自愈' : '自然恢复'));
      var record = { '时间': out['角色信息']['时间'], '操作': op, '已包扎转生命': Math.round(healed * 100) / 100, '恶化损失': Math.round(worsened * 100) / 100, '床倍率': bedMultiplier };
      if (selfHealed>0) record['自愈恢复'] = Math.round(selfHealed * 100) / 100;
      out['医疗记录'].push(record); out['医疗记录'] = out['医疗记录'].slice(-30);
    }
    return out;
  }
  var SPLINTS={'夹板包':25,'夹板套件':25,'高级夹板包':50,'高级夹板套件':50};
  function applySplint(state,part,preferredKit){var limb=state&&state['身体部位状态']&&state['身体部位状态'][part];if(!limb||!limb.wounds)return {ok:false,reason:'no-limb',message:'没有这个身体部位。'};if(state['角色信息']&&state['角色信息']['种族']==='骨人')return {ok:false,reason:'skeleton',message:'骨人机械部位不使用夹板。'};var w=limb.wounds,u=Math.max(0,num(w.cut,0)-num(w.treated,0));if(u<=0)return {ok:false,reason:'nothing',message:'该部位没有需要固定的伤。'};var inv=Array.isArray(state['物品栏'])?state['物品栏']:[],kit=null,cap=0;for(var i=0;i<inv.length;i++){if(typeof inv[i]!=='string')continue;var a=splitItem(inv[i]);if(a.qty>0&&SPLINTS[a.name]&&(!preferredKit||a.name===preferredKit)){kit=a.name;cap=SPLINTS[kit];break;}}if(!kit)return {ok:false,reason:'no-kit',message:preferredKit?('行囊里没有'+preferredKit+'。'):'行囊里没有夹板包/夹板套件。'};var target=Math.min(u,1+cap);if(num(w.splint,0)>=target)return {ok:false,reason:'already',message:'该部位已有足够夹板量。'};var next=clone(state),nw=next['身体部位状态'][part].wounds,ni=next['物品栏'];for(var j=0;j<ni.length;j++){if(typeof ni[j]!=='string')continue;var b=splitItem(ni[j]);if(b.name===kit){if(b.qty>1)ni[j]=kit+':'+(b.qty-1);else ni.splice(j,1);break;}}nw.splint=Math.round(target*100)/100;var log=Array.isArray(next['医疗记录'])?next['医疗记录']:[];log.push({'时间':next['角色信息']&&next['角色信息']['时间']||'','操作':'上夹板','部位':part,'消耗':kit,'夹板量':nw.splint});next['医疗记录']=log.slice(-30);return {ok:true,state:next,part:part,kit:kit,splint:nw.splint,message:'已用「'+kit+'」为'+part+'上夹板 '+nw.splint+' 点。'};}
  var REPAIR_KITS = { '正宗的骨架修理工具包': { quality:20, charges:100 }, '骨人修理包': { quality:50, charges:500 } };
  Object.keys(REPAIR_KITS).forEach(function(k) { KIT_DUR[k] = REPAIR_KITS[k].charges; });
  function roboticsSkill(state) { var root=state&&state['属性与技能']||{}, groups=Object.keys(root); for(var i=0;i<groups.length;i++){var g=root[groups[i]];if(g&&g['机器人学']&&Number.isFinite(Number(g['机器人学'].value)))return Number(g['机器人学'].value);}return 0; }
  function isMechanicalPart(state, part) { if(state['角色信息']&&state['角色信息']['种族']==='骨人')return true; var installed=state['装备状态']&&state['装备状态']['机械假肢']; return !!(installed&&installed[part]); }
  /** Recoil/deterioration D=0 applies only to prosthetic/mechanical limb slots, not skeleton core parts. */
  function isMechanicalLimbPart(state, part) {
    if(['左臂','右臂','左腿','右腿'].indexOf(part)===-1)return false;
    if(state['角色信息']&&state['角色信息']['种族']==='骨人')return true;
    var installed=state['装备状态']&&state['装备状态']['机械假肢']; return !!(installed&&installed[part]);
  }
  /** Local one-click=one-second robotic repair. The supplied wiki gives kit quality caps20/50 but no explicit per-second numeric formula; local rate mirrors the medical base 3+0.42*min(robotics,quality), without the organic self-treatment discount. */
  function repairWithKit(state, part, preferredKit) {
    var limb=state&&state['身体部位状态']&&state['身体部位状态'][part]; if(!limb||!limb.wounds)return {ok:false,reason:'no-limb',message:'没有这个身体部位。'};
    if(!isMechanicalPart(state,part))return {ok:false,reason:'organic',message:'该部位不是机械部位，不能用骨人修理包；血肉伤请用急救包。'};
    var w=limb.wounds; if(num(w.cut,0)<=0)return {ok:false,reason:'nothing',message:'该机械部位没有待修复的切割损伤。'};
    var inv=Array.isArray(state['物品栏'])?state['物品栏']:[],kit=null; for(var i=0;i<inv.length;i++){if(typeof inv[i]!=='string')continue;var a=splitItem(inv[i]);if(a.qty>0&&REPAIR_KITS[a.name]&&(!preferredKit||a.name===preferredKit)){kit=a.name;break;}}
    if(!kit)return {ok:false,reason:'no-kit',message:preferredKit?('行囊里没有'+preferredKit+'。'):'行囊里没有骨人修理包或正宗骨架修理工具包。'};
    var def=REPAIR_KITS[kit],skill=Math.max(0,Math.min(100,roboticsSkill(state))),effective=Math.min(skill,def.quality),rate=3+0.42*effective,added=Math.min(num(w.cut,0),rate); if(added<=0)return {ok:false,reason:'nothing',message:'没有可修复的损伤。'};
    var next=clone(state),nw=next['身体部位状态'][part].wounds,nl=next['身体部位状态'][part],pool=kitPool(next); var cost=Math.min(num(pool[kit],0),2.0+(0.1-2.0)*skill/100); if(cost<1e-6)return {ok:false,reason:'no-kit',message:'「'+kit+'」耐久不足，无法继续维修。'};
    pool[kit]=Math.max(0,Math.round((num(pool[kit],0)-cost)*10000)/10000); syncKitInventory(next['物品栏'],kit,pool);
    nw.cut=Math.max(0,Math.round((num(nw.cut,0)-added)*10000)/10000); if(nw.cut===0){nw.bleed=0;nw.stun=0;} nl.value=Math.round((num(nl.value,0)+added)*10000)/10000;
    var log=Array.isArray(next['医疗记录'])?next['医疗记录']:[]; log.push({'时间':next['角色信息']&&next['角色信息']['时间']||'','操作':'骨人修理包维修','部位':part,'消耗':kit,'耗耐久':Math.round(cost*100)/100,'机械修复':Math.round(added*100)/100}); next['医疗记录']=log.slice(-30);
    return {ok:true,state:next,part:part,kit:kit,repaired:added,durabilityUsed:cost,rate:rate,effectiveRobotics:effective,message:'已用「'+kit+'」维修'+part+' 1秒：恢复机械生命 '+Math.round(added*100)/100+' 点（机器人学'+skill+'，质量上限'+def.quality+'；耗耐久 '+Math.round(cost*100)/100+'）。'};
  }
  function sleepHours(state, hours, bedMultiplier, mechanicalBed) {
    var h=Number(hours); if(!Number.isFinite(h)||h<=0)return null;
    var advanced=advanceClock(state,Math.round(h*60)); if(!advanced)return null;
    var slept=applyTimePassage(state,advanced,{bedMultiplier:Number(bedMultiplier)>0?Number(bedMultiplier):1,mechanicalBed:!!mechanicalBed,inBed:true}); if(slept&&typeof slept==='object'){slept.timeSettled=true; var sv=slept['生命状态']; if(sv&&sv['疲劳度']!==undefined){var fa=String(sv['疲劳度']).split('/'),cur=Number(fa[0]),mx=Number(fa[1]||100); if(Number.isFinite(cur)){if(!Number.isFinite(mx)||mx<=0)mx=100;sv['疲劳度']=Math.max(0,Math.min(mx,Math.round((cur-h*4*(Number(bedMultiplier)>0?Number(bedMultiplier):1))*10)/10)).toFixed(1)+'/'+mx.toFixed(1);}} slept=syncVitals(slept);} return slept;
  }
  function formatTimeMinutes(total) {
    var d=new Date(total*60000), y=d.getUTCFullYear(), m=String(d.getUTCMonth()+1).padStart(2,'0'), day=String(d.getUTCDate()).padStart(2,'0'), hh=String(d.getUTCHours()).padStart(2,'0'), mm=String(d.getUTCMinutes()).padStart(2,'0');
    return y+'年'+(d.getUTCMonth()+1)+'月'+(d.getUTCDate())+'日 '+hh+':'+mm;
  }
  function advanceClock(state, minutes) {
    var out=clone(state), text=out['角色信息']&&out['角色信息']['时间'], t=parseTimeMinutes(text); if(t===null)return null;
    out['角色信息']['时间']=formatTimeMinutes(t+(Number.isFinite(Number(minutes))?Number(minutes):1)); return out;
  }
  /** One UI bandage click = one real/medical second; the corresponding game clock advances one minute. */
  function bandageAndAdvance(state, part, preferredKit) {
    var r=bandage(state,part,preferredKit); if(!r.ok)return r;
    var before=r.state, advanced=advanceClock(before,1); if(!advanced)return {ok:false,reason:'no-time',message:'角色信息.时间格式无法识别，不能推进游戏时间。'};
    var after=applyTimePassage(before,advanced);
    return {ok:true,state:after,part:part,kit:r.kit,treatedAdded:r.treatedAdded,durabilityUsed:r.durabilityUsed,rate:r.rate,advancedMinutes:1,timeSettled:true,remainingTreated:after['身体部位状态'][part].wounds.treated,message:r.message+' 游戏时间前进1分钟（现实1秒≈游戏1分钟），并按1分钟结算自然恢复。'};
  }
  return { VERSION:VERSION, syncVitals:syncVitals, woundDegenerationSpeed:woundDegenerationSpeed, MEDICAL_ITEMS:MEDICAL_ITEMS, REPAIR_KITS:REPAIR_KITS, roboticsSkill:roboticsSkill, isMechanicalPart:isMechanicalPart, isMechanicalLimbPart:isMechanicalLimbPart, repairWithKit:repairWithKit, KITS:KITS, KIT_CAP:KIT_CAP, KIT_DUR:KIT_DUR, splitItem:splitItem, canBandage:canBandage, medicSkill:medicSkill, bandage:bandage, parseTimeMinutes:parseTimeMinutes, formatTimeMinutes:formatTimeMinutes, advanceClock:advanceClock, bandageAndAdvance:bandageAndAdvance, raceHealing:raceHealing, applyTimePassage:applyTimePassage, SPLINTS:SPLINTS,applySplint:applySplint,sleepHours:sleepHours };
});
