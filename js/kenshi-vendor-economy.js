/* KenshiVendorEconomy v0.1 — 依据用户提供库存生成/队伍资金 wiki 资料的本地计算层。
   仅有公式，不伪造具体 vendor 物品表；生成数量、资金、补充时刻由调用者传入来源数据。 */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.KenshiVendorEconomy=factory();})(typeof self!=='undefined'?self:this,function(){'use strict';var VERSION='vendor-economy-wiki-0.1';
function rng(seed){var s=(Number(seed)>>>0)||1;return function(){s=(s+0x6D2B79F5)|0;var t=s;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296;};}
/** fillTotalAmount为0取100；随机上下20%；四舍五入取整。 */
function rollTotal(fillTotalAmount,random){var base=Number(fillTotalAmount);if(!Number.isFinite(base)||base===0)base=100;return Math.max(0,Math.round(base*(0.8+0.4*random())));}
/** itemsCount决定模式：items count为0取40，每个动物背包分别生成，每清单每包最多items count。 */
function rollPerPack(itemsCount,packCount,random){var n=Number(itemsCount);if(!Number.isFinite(n)||n===0)n=40;var out=[];for(var i=0;i<Math.max(0,packCount|0);i++)out.push(Math.max(0,Math.round(n*(0.8+0.4*random()))));return out;}
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function stockValueCash(stockValue){return clamp(Math.round(Number(stockValue)/4),3000,25000);}
/** rules: {source:'town'|'trader'|'animal-only'|'none', vendorMoney, stockValue, wages:[{leader,wage}]}. */
function teamFunds(o,random){o=o||{};var source=o.source;if(source==='none')return 0;if(source==='animal-only')return 0;if(source==='town'){var vm=Number(o.vendorMoney)||0;if(vm!==0){var roll=typeof random==='function'?random():0.5;return Math.max(0,Math.round(vm*(0.8+0.4*roll))); // wiki只说上下浮动,取±20%为本地范围
}return stockValueCash(o.stockValue);}if(source==='trader')return stockValueCash(o.stockValue);return 0;}
function wagesFunds(noStock,wages,hasAnimals){if(hasAnimals)return 0;if(noStock&&Array.isArray(wages)){if(wages.length===1)return Math.max(0,Number(wages[0].wage)||0);var non=wages.filter(function(x){return !x.leader;});var pool=non.length?non:wages;return pool.reduce(function(m,x){return Math.max(m,Number(x.wage)||0);},0);}return 0;}
function restockAt(nowMinutes,intervalHours,isTownResident){var interval=Number(intervalHours);if(!(interval>0))interval=24;return {nextAt:nowMinutes+interval*60,intervalHours:interval,elapsedEnough:true};}
return {VERSION:VERSION,rng:rng,rollTotal:rollTotal,rollPerPack:rollPerPack,stockValueCash:stockValueCash,teamFunds:teamFunds,wagesFunds:wagesFunds,restockAt:restockAt};});
