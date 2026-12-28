/* KenshiSkillFormulas v0.1 — 运动/科学技能资料适配，来源 E:\kenshi数据\运动技能和科学技能.txt。纯计算，不修改技能经验规则。 */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.KenshiSkillFormulas=factory();})(typeof self!=='undefined'?self:this,function(){'use strict';var VERSION='skill-formulas-source-0.1';
var RUN={'蜂巢族工蜂':{base:80,step:.6},'蜂巢族王子':{base:70,step:.7},'蜂巢族兵蜂':{base:70,step:.6},'焦土之子':{base:80,step:.4},'绿原之子':{base:70,step:.5},'沙克族':{base:70,step:.4},'骨人':{base:70,step:.4}};
var SWIM={'绿原之子':1,'焦土之子':1,'沙克族':.5,'蜂巢族王子':1,'蜂巢族兵蜂':1,'蜂巢族工蜂':1};
function lv(n){n=Number(n);return Number.isFinite(n)?Math.max(0,Math.min(100,n)):0;}
function runSpeed(race,skill){var r=RUN[race]||RUN['绿原之子'],s=lv(skill);return r.base+r.step*s;}
function swimSpeed(race,skill){if(race==='骨人')return null;return (6+lv(skill)*(SWIM[race]||1)*.38)*.2237;}
function medicRate(skill){return 3+.42*lv(skill);}
function medicDuration(amount,skill,self){var a=Math.max(0,Number(amount)||0),r=medicRate(skill);return r>0?a/(r*(self?0.8:1)):Infinity;}
function researchMultiplier(science){return .5+.009*lv(science);}
function explorationMeters(science){return 400+12*lv(science);}
function roboticsQuality(skill){var s=lv(skill);if(s<20)return {quality:'模本',upgrade:'赝品',chance:(s/20)*.3};if(s<40)return {quality:'赝品',upgrade:'标准',chance:((s-20)/20)*.4};if(s<60)return {quality:'标准',upgrade:'高',chance:((s-40)/20)*.4};if(s<80)return {quality:'高',upgrade:'专家',chance:((s-60)/20)*.4};return {quality:'专家',upgrade:'杰作',chance:Math.min(1,(s-80)/50)};}
function valueOf(state,name){var root=state&&state['属性与技能']||{};for(var gi in root){var g=root[gi];if(g&&g[name]&&Number.isFinite(Number(g[name].value)))return Number(g[name].value);}return 0;}
function describe(state,name){var v=valueOf(state,name),race=state&&state['角色信息']&&state['角色信息']['种族'];if(name==='奔跑')return '最大奔跑速度 '+runSpeed(race,v).toFixed(1)+' Kenshi单位/秒';if(name==='游泳'){var s=swimSpeed(race,v);return s===null?'骨人在水下行走，不按水面游泳公式':('游泳速度 '+s.toFixed(2)+' mph');}if(name==='战地医生')return '包扎速度 '+medicRate(v).toFixed(2)+' 点/秒（自疗×0.8）';if(name==='科学')return '研究速度×'+researchMultiplier(v).toFixed(2)+'；勘探范围 '+explorationMeters(v).toFixed(0)+' 米';if(name==='机器人学'){var q=roboticsQuality(v);return '制造主品质 '+q.quality+'，'+Math.round(q.chance*100)+'%概率升为'+q.upgrade;}if(name==='工程师')return '影响建造/修复建筑速度；资料未给数值公式';return '';}
return {VERSION:VERSION,RUN_TABLE:RUN,valueOf:valueOf,describe:describe,raceNames:Object.keys(RUN),runSpeed:runSpeed,swimSpeed:swimSpeed,medicRate:medicRate,medicDuration:medicDuration,researchMultiplier:researchMultiplier,explorationMeters:explorationMeters,roboticsQuality:roboticsQuality};
});
