/* KenshiHubServices v0.4 — 建筑/酒吧床位本地交互（城镇档案驱动）
   Building lists come from KenshiTownProfiles. The default profile keeps the previous
   generic behaviour (bar / thieves' tower / small residence); a town profile can expose
   additional buildings and bar/shack service data without changing this module.
   v0.118: building names may be numbered instances (酒吧1/酒吧2) resolved through
   KenshiTownProfiles.buildingByName.
   v0.122: profile.services.bedRooms[buildingId] lets a non-bar building rent beds (Hive
   Robotics Shop's skeleton repair bed 200/day ×4, free with Western Hive alliance at the
   local reputation ≥75 prototype threshold). */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./kenshi-medical.js'),require('./kenshi-town-profiles.js'));else root.KenshiHubServices=factory(root.KenshiMedical,root.KenshiTownProfiles);})(typeof self!=='undefined'?self:this,function(M,P){
  'use strict';
  var VERSION='hub-services-0.5';
  var BUILDINGS=Object.keys(P.BUILDINGS).map(function(id){return P.BUILDINGS[id].name;});
  var BEDS={};P.DEFAULT_PROFILE.services.bar.beds.forEach(function(b){BEDS[b.type]={price:b.price,multiplier:b.multiplier};});
  function clone(v){return JSON.parse(JSON.stringify(v));}
  function num(v,f){var n=Number(v);return Number.isFinite(n)?n:f;}
  function locationOf(state){return String(state&&state['角色信息']&&state['角色信息']['位置']||'').trim();}
  function hasLocation(state){return !!locationOf(state);}
  function availableBuildings(state,options){
    return P.resolve(state,options).buildings.map(function(b){return b.name;});
  }
  function enter(state,name,options){
    var out=clone(state||{});if(!hasLocation(out))return {ok:false,reason:'not-hub',message:'当前不在可交互地点。'};
    var ctx=P.resolve(out,options),allowed=ctx.buildings.some(function(b){return b.name===name;});
    if(!allowed){
      if(BUILDINGS.indexOf(name)<0&&!P.buildingByName(name))return {ok:false,reason:'building',message:'这里没有可交互的该建筑。'};
      return {ok:false,reason:'location',message:'当前城镇未开放该建筑的本地交互。'};
    }
    out['场景状态']=out['场景状态']&&typeof out['场景状态']==='object'?out['场景状态']:{};out['场景状态']['当前建筑']=name;
    return {ok:true,state:out,message:'已进入'+name+'。'};
  }
  function leave(state){var out=clone(state||{});if(out['场景状态'])delete out['场景状态']['当前建筑'];return out;}
  function nowMin(state){return M.parseTimeMinutes(state&&state['角色信息']&&state['角色信息']['时间']);}
  function freeBedAlliance(profile){var a=profile&&profile.services&&profile.services.bar&&profile.services.bar.freeBedAlliance;return a&&a.faction?a:null;}
  // v0.122: rentable beds can also live in a non-bar room (e.g. Hive Robotics Shop's
  // skeleton repair bed) through profile.services.bedRooms[buildingId].
  function bedServiceFor(profile,room){
    if(!room)return null;
    if(room.kind==='bar')return profile&&profile.services&&profile.services.bar||null;
    var map=profile&&profile.services&&profile.services.bedRooms;
    var key=room.baseId||room.id;
    return map&&map[key]?map[key]:null;
  }
  function alliedWithBarOwner(state,alliance){
    if(!alliance)return false;
    var rep=state&&state['任务与声望']&&state['任务与声望']['阵营声望'];var entry=rep&&rep[alliance.faction];var value=entry&&typeof entry==='object'?entry.value:entry;
    return Number.isFinite(Number(value))&&Number.isFinite(Number(alliance.reputation))&&Number(value)>=Number(alliance.reputation);
  }
  function currentBuilding(ctx,state){
    var name=state&&state['场景状态']&&state['场景状态']['当前建筑'];if(!name)return null;
    for(var i=0;i<ctx.buildings.length;i++)if(ctx.buildings[i].name===name)return ctx.buildings[i];
    return null;
  }
  function rentBed(state,type,options){
    var out=clone(state||{}),ctx=P.resolve(out,options),profile=ctx.profile;
    var room=currentBuilding(ctx,out),service=bedServiceFor(profile,room);
    var beds=service&&Array.isArray(service.beds)?service.beds:[];
    if(!beds.length&&profile&&profile.services&&profile.services.bar&&Array.isArray(profile.services.bar.beds))beds=profile.services.bar.beds;
    var def=null;
    for(var i=0;i<beds.length;i++)if(beds[i].type===type){def=beds[i];break;}
    if(!def)return {ok:false,reason:'bed-type',message:'未知床位类型。'};
    if(!hasLocation(out)||!room||!service)return {ok:false,reason:'not-bar',message:'要先进入提供床位的建筑才能租床。'};
    var now=nowMin(out);if(now===null)return {ok:false,reason:'time',message:'时间格式无法识别。'};
    var skeleton=out['角色信息']&&out['角色信息']['种族']==='骨人';
    var allowedRace=def.race==='skeleton'?skeleton:(def.race==='organic'?!skeleton:true);
    if(!allowedRace){
      if(skeleton)return {ok:false,reason:'skeleton-bed',message:'骨人需要骨人修理床。'};
      return {ok:false,reason:'meat-bed',message:'骨人修理床只对骨人/机械部位有效。'};
    }
    var price=Number(def.price),multiplier=Number(def.multiplier);
    if(!Number.isFinite(price)||price<0||!Number.isFinite(multiplier)||multiplier<=0)return {ok:false,reason:'bed-data',message:'床位资料无效。'};
    var existing=out['场景状态']['住宿'];if(existing&&now<num(existing['租到'],-1))return {ok:false,reason:'already-rented',message:'已有未到期床位（'+existing['类型']+'，到期时间 '+M.formatTimeMinutes(existing['租到'])+'）；租期内不能重复租用或重复扣费。'};
    var alliance=(service&&service.freeBedAlliance)||freeBedAlliance(profile),free=alliedWithBarOwner(out,alliance),cats=num(out['生命状态']&&out['生命状态']['开币'],0);
    if(!free&&cats<price)return {ok:false,reason:'cats',message:'开币不足：'+type+'一天需要 '+price+' 开币。'};
    if(!free){out['生命状态']=out['生命状态']||{};out['生命状态']['开币']=Math.round((cats-price)*100)/100;}
    out['场景状态']['住宿']={'类型':type,'倍率':multiplier,'租到':now+1440,'租用开始':now,'已付':free?0:price,'免费':free,'机械床':def.race==='skeleton'};
    return {ok:true,state:out,message:(free?'与'+alliance.faction+'结盟，免费使用':'租下')+type+'24小时'+(free?'（已付 0 开币）。':'，支付 '+price+' 开币。')+'每小时可点「睡觉1小时」。'};
  }
  function sleepOneHour(state){
    var out=clone(state||{});var room=out['场景状态']&&out['场景状态']['住宿'];if(!room)return {ok:false,reason:'no-bed',message:'尚未租用床位。'};
    var now=nowMin(out);if(now===null||now>=num(room['租到'],-1))return {ok:false,reason:'expired',message:'床位租期已到期，需要重新租用。'};
    var mechanical=room['机械床']===true||(room['机械床']===undefined&&room['类型']==='骨人修理床');
    var next=M.sleepHours(out,1,room['倍率'],mechanical);if(!next)return {ok:false,reason:'time',message:'时间推进失败。'};
    return {ok:true,state:next,message:'在'+room['类型']+'睡了1小时（恢复倍率×'+room['倍率']+(room['免费']?'，免费':'')+'），时间前进1小时。'};
  }
  /** Free ordinary bed in an open town shack. The building kind and multiplier are profile data. */
  function sleepShackBed(state,options){
    var out=clone(state||{}),ctx=P.resolve(out,options),room=currentBuilding(ctx,out);
    if(!hasLocation(out)||!room||room.kind!=='shack')return {ok:false,reason:'not-shack',message:'要先进入当前城镇开放的小棚屋才能使用里面的床。'};
    if(out['角色信息']&&out['角色信息']['种族']==='骨人')return {ok:false,reason:'skeleton-bed',message:'小棚屋是普通床，不能修复骨人；骨人需要骨人修理床。'};
    var shack=ctx.profile.services&&ctx.profile.services.shack,mult=shack&&Number(shack.freeBedMultiplier)>0?Number(shack.freeBedMultiplier):8;
    var next=M.sleepHours(out,1,mult,false);if(!next)return {ok:false,reason:'time',message:'时间推进失败。'};
    return {ok:true,state:next,message:'在'+(ctx.townName||'当地')+'小棚屋的床上睡了1小时（免费，普通床恢复倍率×'+mult+'），时间前进1小时。'};
  }
  return {VERSION:VERSION,BUILDINGS:BUILDINGS,BEDS:BEDS,availableBuildings:availableBuildings,enter:enter,leave:leave,bedServiceFor:bedServiceFor,rentBed:rentBed,sleepOneHour:sleepOneHour,sleepShackBed:sleepShackBed};
});
