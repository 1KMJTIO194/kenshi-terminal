/* KenshiTravel v0.1 — 地图坐标与奔跑联动。
   尺度依据：FCS/Havok坐标换算及Athletics资料，1 Kenshi单位=0.1米；地图坐标按同一Kenshi空间单位处理。
   所以 meters = rawCoordDistance*0.1；run speed(input)=Kenshi units/sec；m/s=speed*0.1；
   直线奔跑秒数=rawDistance/speed（0.1约掉）。用户约定现实1秒≈游戏1分钟，故游戏分钟≈秒。 */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./kenshi-skill-formulas.js'));else root.KenshiTravel=factory(root.KenshiSkillFormulas);})(typeof self!=='undefined'?self:this,function(F){'use strict';var VERSION='travel-run-link-0.1',COORD_METERS=0.1;
function rawDistance(a,b){var dx=Number(a&&a.x)-Number(b&&b.x),dz=Number(a&&a.z)-Number(b&&b.z);return Math.sqrt(dx*dx+dz*dz);}
function distanceMeters(a,b){return rawDistance(a,b)*COORD_METERS;}
function runUnits(skill,race){return F.runSpeed(race||'绿原之子',Number(skill)||0);}
function estimate(state,from,to){var race=state&&state['角色信息']&&state['角色信息']['种族'],skill=F.valueOf(state,'奔跑'),units=runUnits(skill,race),raw=rawDistance(from,to),meters=raw*COORD_METERS,seconds=units>0?raw/units:Infinity;return {rawDistance:Math.round(raw*10)/10,meters:Math.round(meters*10)/10,race:race||'绿原之子',runSkill:skill,runUnitsPerSec:Math.round(units*100)/100,metersPerSec:Math.round(units*COORD_METERS*1000)/1000,realSeconds:isFinite(seconds)?Math.round(seconds*10)/10:null,gameMinutes:isFinite(seconds)?Math.max(1,Math.ceil(seconds)):null};}
return {VERSION:VERSION,COORDINATE_METERS:COORD_METERS,rawDistance:rawDistance,distanceMeters:distanceMeters,runUnits:runUnits,estimate:estimate};});
