/* KenshiHubServices v0.2 — 建筑/酒吧床位本地交互
   Hub small shack: free ordinary bed, x8 recovery, no Cats or lease required.
   Hub black-market bar: a player allied with the resident Ninja Traders (忍者商人, reputation >=75)
   may rent its beds for free; otherwise the existing local day prices apply. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./kenshi-medical.js'));else root.KenshiHubServices=factory(root.KenshiMedical);})(typeof self!=='undefined'?self:this,function(M){
  'use strict';
  var VERSION='hub-services-0.2';
  var BUILDINGS=['酒吧','盗贼塔','小型住宅','小棚屋'];
  var HUB_ONLY_BUILDINGS={'小棚屋':/枢纽城|The\s+Hub/i};
  var BEDS={'露营床':{price:25,multiplier:4},'床':{price:50,multiplier:8},'骨人修理床':{price:200,multiplier:8}};
  var HUB_BAR_OWNER_FACTION='忍者商人';
  var ALLIED_REPUTATION=75;
  function clone(v){return JSON.parse(JSON.stringify(v));}
  function num(v,f){var n=Number(v);return Number.isFinite(n)?n:f;}
  function locationOf(state){return String(state&&state['角色信息']&&state['角色信息']['位置']||'').trim();}
  function inHub(state){return !!locationOf(state);}
  function availableBuildings(state){
    var loc=locationOf(state);
    return BUILDINGS.filter(function(name){var rule=HUB_ONLY_BUILDINGS[name];return !rule||rule.test(loc);});
  }
  function enter(state,name){
    var out=clone(state||{});if(!inHub(out))return {ok:false,reason:'not-hub',message:'当前不在可交互地点。'};
    if(BUILDINGS.indexOf(name)<0)return {ok:false,reason:'building',message:'这里没有可交互的该建筑。'};
    var only=HUB_ONLY_BUILDINGS[name];if(only&&!only.test(locationOf(out)))return {ok:false,reason:'location',message:'小棚屋只在枢纽城开放本地交互。'};
    out['场景状态']=out['场景状态']&&typeof out['场景状态']==='object'?out['场景状态']:{};out['场景状态']['当前建筑']=name;
    return {ok:true,state:out,message:'已进入'+name+'。'};
  }
  function leave(state){var out=clone(state||{});if(out['场景状态'])delete out['场景状态']['当前建筑'];return out;}
  function nowMin(state){return M.parseTimeMinutes(state&&state['角色信息']&&state['角色信息']['时间']);}
  /** The Hub bar is the black-market bar owned by the resident Ninja Trader squad. */
  function alliedWithBarOwner(state){
    if(!/枢纽城|The\s+Hub/i.test(locationOf(state)))return false;
    var rep=state&&state['任务与声望']&&state['任务与声望']['阵营声望'];var entry=rep&&rep[HUB_BAR_OWNER_FACTION];
    var value=entry&&typeof entry==='object'?entry.value:entry;return Number.isFinite(Number(value))&&Number(value)>=ALLIED_REPUTATION;
  }
  function rentBed(state,type){
    var out=clone(state||{}),def=BEDS[type];if(!def)return {ok:false,reason:'bed-type',message:'未知床位类型。'};
    if(!inHub(out)||!out['场景状态']||out['场景状态']['当前建筑']!=='酒吧')return {ok:false,reason:'not-bar',message:'要先进入酒吧才能租床。'};
    var now=nowMin(out);if(now===null)return {ok:false,reason:'time',message:'时间格式无法识别。'};
    var skeleton=out['角色信息']&&out['角色信息']['种族']==='骨人';
    if(skeleton&&type!=='骨人修理床')return {ok:false,reason:'skeleton-bed',message:'骨人需要骨人修理床。'};
    if(!skeleton&&type==='骨人修理床')return {ok:false,reason:'meat-bed',message:'骨人修理床只对骨人/机械部位有效。'};
    var existing=out['场景状态']['住宿'];if(existing&&now<num(existing['租到'],-1))return {ok:false,reason:'already-rented',message:'已有未到期床位（'+existing['类型']+'，到期时间 '+M.formatTimeMinutes(existing['租到'])+'）；租期内不能重复租用或重复扣费。'};
    var free=alliedWithBarOwner(out),cats=num(out['生命状态']&&out['生命状态']['开币'],0);
    if(!free&&cats<def.price)return {ok:false,reason:'cats',message:'开币不足：'+type+'一天需要 '+def.price+' 开币。'};
    if(!free){out['生命状态']=out['生命状态']||{};out['生命状态']['开币']=Math.round((cats-def.price)*100)/100;}
    out['场景状态']['住宿']={'类型':type,'倍率':def.multiplier,'租到':now+1440,'租用开始':now,'已付':free?0:def.price,'免费':free};
    return {ok:true,state:out,message:(free?'与'+HUB_BAR_OWNER_FACTION+'结盟，免费使用':'租下')+type+'24小时'+(free?'（已付 0 开币）。':'，支付 '+def.price+' 开币。')+'每小时可点「睡觉1小时」。'};
  }
  function sleepOneHour(state){
    var out=clone(state||{});var room=out['场景状态']&&out['场景状态']['住宿'];if(!room)return {ok:false,reason:'no-bed',message:'尚未租用床位。'};
    var now=nowMin(out);if(now===null||now>=num(room['租到'],-1))return {ok:false,reason:'expired',message:'床位租期已到期，需要重新租用。'};
    var next=M.sleepHours(out,1,room['倍率'],room['类型']==='骨人修理床');if(!next)return {ok:false,reason:'time',message:'时间推进失败。'};
    return {ok:true,state:next,message:'在'+room['类型']+'睡了1小时（恢复倍率×'+room['倍率']+(room['免费']?'，免费':'')+'），时间前进1小时。'};
  }
  /** Hub-only undestroyed shack: its ordinary bed is free and heals at the normal bed x8 rate. */
  function sleepShackBed(state){
    var out=clone(state||{});if(!inHub(out)||!/枢纽城|The\s+Hub/i.test(locationOf(out))||!out['场景状态']||out['场景状态']['当前建筑']!=='小棚屋')return {ok:false,reason:'not-shack',message:'要先进入枢纽城的小棚屋才能使用里面的床。'};
    if(out['角色信息']&&out['角色信息']['种族']==='骨人')return {ok:false,reason:'skeleton-bed',message:'小棚屋是普通床，不能修复骨人；骨人需要骨人修理床。'};
    var next=M.sleepHours(out,1,8,false);if(!next)return {ok:false,reason:'time',message:'时间推进失败。'};
    return {ok:true,state:next,message:'在枢纽城小棚屋的床上睡了1小时（免费，普通床恢复倍率×8），时间前进1小时。'};
  }
  return {VERSION:VERSION,BUILDINGS:BUILDINGS,BEDS:BEDS,availableBuildings:availableBuildings,enter:enter,leave:leave,rentBed:rentBed,sleepOneHour:sleepOneHour,sleepShackBed:sleepShackBed};
});
