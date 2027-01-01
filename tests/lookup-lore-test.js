const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const root = path.join(__dirname, '..');
const D = require(path.join(root, 'js', 'kenshi-combat-data.js'));
const Trade = require(path.join(root, 'js', 'kenshi-trade-cultures.js'));
const W = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, 'js', 'kenshi-data.js'), 'utf8'), W);
vm.runInNewContext(fs.readFileSync(path.join(root, 'js', 'kenshi-lorebook-rolebook.js'), 'utf8'), W);
const app = fs.readFileSync(path.join(root, 'js', 'app.js'), 'utf8');
const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

// AI-written weapon names with different separators / old quality wording / missing quality number must resolve.
const cases = {
  '铁棒 - 生锈的垃圾': 'iron-club--rusted-junk', '铁棒·生锈的垃圾': 'iron-club--rusted-junk',
  '铁棒 — 生锈的垃圾': 'iron-club--rusted-junk', '铁棒 - 制造者未知': 'iron-club--rusted-junk',
  '铁棒 - 生锈兵刃': 'iron-club--rusting-blade', '铁棒 - 未知': 'iron-club--rusted-junk',
  '野太刀 - 刃行者': 'nodachi--edge-type-2', '野太刀 - 刃行者2型': 'nodachi--edge-type-2',
  '野太刀 · 刃行者 2 型': 'nodachi--edge-type-2', '野太刀 · 骨人铁匠二型': 'nodachi--mk-ii',
  '铁棍-开顿城2': 'iron-stick--catun-no-2', '铁棍 - 开顿废品大师3': 'iron-stick--catun-no-3',
  '圣骑士十字 - 铭刃': 'paladins-cross--meitou', '九环刀 - 改装刀': 'ringed-sabre--refitted-blade',
  '短砍刀 - 改装刀': 'short-cleaver--refitted-blade', '铁棒 - 开顿废品大师': 'iron-club--catun-no-2'
};
for (const [name, id] of Object.entries(cases)) {
  const w = D.getWeapon(name);
  assert.strictEqual(w.missing, false, name + ' should resolve');
  assert.strictEqual(w.id, id, name + ' → ' + id + ', got ' + w.id);
  assert.strictEqual(w.quality, w.grade);
}
const baseOnly = D.getWeapon('铁棒');
assert.strictEqual(baseOnly.missing, false);
assert.strictEqual(baseOnly.fuzzyBaseOnly, true, 'base-only alias falls back to a real weapon record and flags the fuzzy match');
assert.strictEqual(D.getWeapon('完全不存在的武器').missing, true);
assert.strictEqual(D.getArmor('皮革背心 · 赝品').id, 'leather-vest--shoddy');
assert.strictEqual(D.getArmor('轻皮甲 - 赝品').id, 'leather-vest--shoddy');
assert.strictEqual(D.getArmor('武士盔甲—高').id, 'samurai-armour--high');
assert.strictEqual(D.getArmor('武士盔甲').fuzzyBaseOnly, true);
assert.strictEqual(D.getArmor('不存在的护甲'), null);
for (const id of ['nodachi--edge-type-1', 'nodachi--edge-type-2', 'nodachi--edge-type-3', 'katana--catun-no-1', 'katana--catun-no-2', 'katana--catun-no-3']) {
  const w = D.getWeapon(id);
  assert.strictEqual(w.missing, false);
  assert.strictEqual(w.id, id);
}
assert.ok(app.includes('OPENING_WEAPON_ROLLS') && app.includes("nodachi--edge-type-1") && app.includes("katana--catun-no-1"), 'official equal-odds weapon-quality rolls are wired into new-game construction');

// v0.19 default: the user's edited detailed export by itself (no merged core summaries), with its verbose race entry
// replaced by the concise 种族核心设定（摘要）; the other bundled core summaries stay only as legacy fallback data.
const RB = W.window.KENSHI_LOREBOOK_ROLEBOOK;
assert.strictEqual(RB.length, 166);
assert.strictEqual(RB.filter(e => e.enabled).length, 145);
assert.strictEqual(RB.filter(e => e.isHeavyRef).length, 1);
assert.strictEqual(W.window.KENSHI_LOREBOOK_ROLEBOOK_VERSION, 'user-detailed-v24-hive-village');
// v0.30: the obsolete Python armor-code draft is not lore or runtime data. Remove it
// permanently from the bundled book and let default-book version refresh delete the stored copy.
assert.strictEqual(RB.some(e => e.id === 1125 || e.comment === '世界细节-装备'), false, 'obsolete armor-code worldbook entry removed');
assert.strictEqual(RB.some(e => String(e.content || '').includes('class KenshiArmorData')), false, 'stale Python armor-code text no longer bundled');
assert.strictEqual(RB.filter(e => !e.enabled).length, 21);
assert.strictEqual(RB.filter(e => e.constant).length, 3);
assert.strictEqual(RB.filter(e => e.excludeRecursion).length, 149, 'user export exclude_recursion flags preserved plus enabled Drifter/Bar Bounty Hunter entries');
assert.strictEqual(RB.filter(e => e.preventRecursion).length, 149, 'user export prevent_recursion flags preserved plus enabled Drifter/Bar Bounty Hunter entries');
assert.strictEqual(RB.filter(e => e.delayUntilRecursion).length, 0);
assert.strictEqual(RB.find(e => e.comment === '物品-假肢').excludeRecursion, true);
assert.strictEqual(RB.find(e => e.comment === 'kenshi武器和装备的数据').preventRecursion, true);
assert.strictEqual(RB.length, new Set(RB.map(e => e.comment)).size, 'no duplicate entry titles in the default detailed worldbook');
assert.strictEqual(RB.reduce((s, e) => s + e.content.length, 0), 178778, 'detailed rolebook text length after the v0.118 major town services update');
const byName = c => RB.find(e => e.comment === c);
// v0.22: the 建筑-酒吧 entry now describes the actual local merchant rules and marks
// unsupported tavern services as narrative-only instead of promising fake mechanics.
const barEntry = byName('建筑-酒吧');
assert.strictEqual(barEntry.id, 1007);
assert.strictEqual(barEntry.keys.join('|'), '酒馆|酒肆|酒吧|酒保|吧台', 'bar aliases now actually trigger the entry');
assert.strictEqual(barEntry.enabled, true); assert.strictEqual(barEntry.order, 100); assert.strictEqual(barEntry.probability, 100); assert.strictEqual(barEntry.position, 'after_char');
assert.ok(barEntry.content.includes('已接入《废土终端》本地程序') && barEntry.content.includes('金色「交易」按钮') && barEntry.content.includes('全程不经过AI'));
assert.ok(barEntry.content.includes('干肉、米饭、清酒、仙人掌朗姆酒、基础急救包、标准急救包'));
assert.ok(barEntry.content.includes('普通城镇酒保拒收违禁品') && barEntry.content.includes('shinobi') && barEntry.content.includes('本地程序使用“赃物标记”') && barEntry.content.includes('普通城镇酒保拒收带赃物标记的物品'));
assert.ok(!barEntry.content.includes('这里没有“赃物”标记'), 'bar entry no longer claims stolen marking is absent');
assert.ok(barEntry.content.includes('仅背景/叙事，未接入本地结算'));
assert.ok(barEntry.content.includes('黑市酒吧模板（Bar blackmarket）') && barEntry.content.includes('忍者商人声望达到结盟（≥75）时租床自动免单') && barEntry.content.includes('当前枢纽城库存仍按精简酒吧现货生成'));
assert.ok(byName('城市-枢纽城').content.includes('小棚屋是枢纽城专属的可进入建筑') && byName('城市-枢纽城').content.includes('普通床×8恢复倍率') && byName('城市-枢纽城').content.includes('骨人不能靠这张普通床修复机械部位'));
assert.ok(!barEntry.content.includes('高偷窃技能可以显著提高销赃的成功率和收益'), 'old unsupported thievery fencing bonus removed');
assert.ok(!barEntry.content.includes('花费50开币租用一张床，可以让受伤的角色安全地休息'), 'old bed auto-heal promise removed');
assert.ok(!barEntry.content.includes('标准价格约为2000/天') || barEntry.content.includes('尚未接入') || barEntry.content.includes('当前没有本地雇佣'), 'mercenary prices only appear with narrative-only caveat');
assert.ok(byName('势力格局-忍者').content.includes('与忍者交易') || byName('势力格局-忍者').enabled, 'other user entries remain intact');
const fallbackBar = W.window.KENSHI_LOREBOOK_ENTRIES.find(e => e.comment === '建筑-酒吧与雇佣');
assert.ok(fallbackBar && fallbackBar.content.includes('本地程序') && fallbackBar.content.includes('尚未接入本地结算'), 'legacy fallback summary also kept consistent');
// v0.22 follow-up audit: other enabled lore entries that promised original-game trade
// discounts / provenance immunity / training must yield to the actual local program.
const factionRules = byName('世界规则（派系）');
assert.ok(factionRules.constant && factionRules.content.startsWith('【本地程序与旧世界书冲突时】'), 'constant faction rules state local program precedence');
assert.ok(factionRules.content.includes('不按阵营声望、魅力或交易技能给予折扣或抬价') && !factionRules.content.includes('声望值越高，你在该阵营的商店中购买商品的价格就越低'));
const ninjaTower = byName('建筑-忍者塔');
assert.ok(ninjaTower.content.includes('缴纳 10,000 开币加入忍者小偷') && ninjaTower.content.includes('任务与声望.帮派会员.忍者小偷'));
assert.ok(ninjaTower.content.includes('只对会员免费开放') && ninjaTower.content.includes('普通床×8、露营床×4'));
assert.ok(ninjaTower.content.includes('暗杀人形模型×1 训练暗杀') && ninjaTower.content.includes('本地明确采用简化规则：每次1小时、事件系数0.5'));
assert.ok(ninjaTower.content.includes('买价与卖价均为物品基准价值的50%') && ninjaTower.content.includes('每12小时补货一次') && ninjaTower.content.includes('清除相应赃物标记'));
assert.ok(ninjaTower.content.includes('进入盗贼塔时由本地程序生成小偷头头×1、小偷3~5、忍者警卫2~3、忍者商人×1、整形外科医生行会×1') && ninjaTower.content.includes('绑定建筑「盗贼塔」（thieves-tower）') && ninjaTower.content.includes('整形外科医生行会'), 'tower entry marks resident NPCs as locally generated and building-bound');
assert.ok(ninjaTower.content.includes('忍者商人与整形外科医生行会仅作为塔内人物存在') && ninjaTower.content.includes('不建立交易档案') && !ninjaTower.content.includes('整形外科医生行会的服务未接入'), 'tower entry keeps trader/surgeon on tower-only boundaries');
assert.ok(ninjaTower.content.includes('整形外科医生行会（行会整形师，Guild Plastic Surgeon，资料已接入）') && ninjaTower.content.includes('与忍者小偷结盟') && ninjaTower.content.includes('免费整形、改变性别与改名') && ninjaTower.content.includes('改造范围仅限外貌') && ninjaTower.content.includes('本地原型：免费、不推进时间、不扣开币'), 'tower entry documents the free surgeon service and its scope');
assert.ok(ninjaTower.content.includes('种族可为绿原之子、焦土之子、蜂巢族王子、蜂巢族工蜂、蜂巢族兵蜂，50%为女') && ninjaTower.content.includes('力量20±3、韧性20±3、灵巧性(敏捷)50±3、知觉(感知)1±3') && ninjaTower.content.includes('古人制造的忍者之刃、忍者面具（护甲品质赝品，15%概率标准）') && ninjaTower.content.includes('基础急救包×1'), 'tower entry records the user-provided Guild Plastic Surgeon data');
assert.ok(ninjaTower.content.includes('塔内楼层与家具（已接入，v0.108）') && ninjaTower.content.includes('第一层有几张桌子和凳子（本地原型取桌子×2、凳子×4）') && ninjaTower.content.includes('第二层有暗杀人形模型×1、训练模型×2、锁匠训练盒×2') && ninjaTower.content.includes('第三层有床×3') && ninjaTower.content.includes('顶楼有许多露营床（本地原型取露营床×6）'), 'tower entry documents the 4 floors and their furniture counts (reference vs local prototype)');
assert.ok(ninjaTower.content.includes('服务楼层（本地原型）：入会与忍者商人商店在第一层，训练设施与行会整形师在第二层，床在第三层，露营床在顶楼') && ninjaTower.content.includes('切换楼层不推进时间也不扣开币') && ninjaTower.content.includes('不在对应楼层时不能办理入会、买卖、训练、睡床或找行会整形师'), 'tower entry documents service floors and the floor switching prototype');
assert.ok(ninjaTower.content.includes('驻塔人物楼层/家具分配（本地原型，资料未给原版分布）') && ninjaTower.content.includes('小偷头头与忍者商人在第一层桌旁') && ninjaTower.content.includes('行会整形师在第二层训练区旁') && ninjaTower.content.includes('已有驻塔人物的旧档在进入盗贼塔时就地补齐楼层字段，不新增人物'), 'tower entry marks NPC floor/furniture placement as a local prototype');
assert.ok(ninjaTower.content.includes('原版楼层/楼梯脚本、NPC 逐层巡逻、原版精确楼层分布与按楼层变化的对话也未接入'), 'tower entry lists unimplemented original floor systems');
assert.ok(ninjaTower.content.includes('塔内驻留人物的交谈、观察、询问去向、偷窃、暗杀与攻击也按「本地原型」绑定楼层') && ninjaTower.content.includes('只有进入盗贼塔且位于该人物所在楼层时才能进行') && ninjaTower.content.includes('地点页「当前位置 NPC」只列出当前楼层的塔内人物并显示其楼层/家具/站位'), 'tower entry documents same-floor resident interaction gating and the people-tab floor display');
assert.ok(ninjaTower.content.includes('忍者小偷酒吧小队（已接入）') && ninjaTower.content.includes('共3~4人（本地原型，资料未给人数与概率）') && ninjaTower.content.includes('绑定城镇整体、每日刷新'), 'tower entry documents the coexisting thieves bar squad prototype');
assert.ok(ninjaTower.content.includes('野外流浪刺客（已接入）') && ninjaTower.content.includes('每日每区域按35%概率（本地原型、确定性种子）') && ninjaTower.content.includes('绑定区域（wilderness）'), 'tower entry documents the 35%/region/day wilderness assassin prototype');
assert.ok(barEntry.content.includes('小偷酒吧小队（已接入）') && barEntry.content.includes('不占用通用商人档案'), 'bar entry documents the extra thieves bar squad');
assert.ok(barEntry.content.includes('本地程序接入（v0.118，27 座主要城镇的服务型建筑与店主）') && barEntry.content.includes('数量按资料展开为编号建筑（如 酒吧×2 → 酒吧1、酒吧2') && barEntry.content.includes('警察局、发电站、兵营、贵族宅邸、神殿、王座、仓库、农场/矿机、奴隶商店、派系总部、囚笼与废墟等非服务建筑只作百科资料显示，不开放进入'), 'bar entry documents the v0.118 major town service buildings');
assert.ok(barEntry.content.includes('每类商店每城 1 名店主（本地原型），绑定该类第一间可进入建筑') && barEntry.content.includes('恒城的酒保绑定酒吧1') && barEntry.content.includes('鲨鱼村的鱼与毒品贩子由黑市商人经营') && barEntry.content.includes('没有城镇档案的地点（如叛军基地、中继站）仍沿用 1 酒保 + 1 杂货店主') && barEntry.content.includes('建筑面板会显示店主姓名与「与店主交易」按钮'), 'bar entry documents shopkeeper generation and building trade entry');
assert.ok(!ninjaTower.content.includes('本地原型没有赃物标记') && !ninjaTower.content.includes('训练箱、暗杀训练假人、免费床位、绝对中立庇护所、守卫不入塔、隐秘整容医生等均属背景设定'), 'stale tower boundary text removed');
assert.ok(ninjaTower.content.includes('原版/剧情背景（未接入本地结算）') && ninjaTower.content.includes('训练不按原版逐帧动作'));
const robotEntry = byName('建筑-机器人技术车间');
assert.ok(robotEntry.content.includes('本地程序接入（v0.118）') && robotEntry.content.includes('27 座主要城镇的科技类商店（机械商店、机器人商店、机器人工作坊、科技工坊、科技猎人商店）已作为可进入的服务建筑开放') && robotEntry.content.includes('蒙格勒绑定机器人工作坊'), 'robotics workshop entry documents the v0.118 tech service buildings');
const hubCity = byName('城市-枢纽城');
assert.ok(hubCity.content.includes('本地程序接入（v0.118）：') && hubCity.content.includes('酒吧（黑市酒吧）、盗贼塔、小棚屋') && hubCity.content.includes('只生成 1 名酒保（不再额外生成通用杂货店主）'), 'Hub city entry documents its v0.118 derived buildings and single bartender');
const cannibalFaction = byName('势力格局-食人族');
assert.ok(cannibalFaction.content.includes('本地程序接入（v0.112，按用户提供的资料；行为未接入）'), 'cannibal faction entry documents the local data accession');
assert.ok(cannibalFaction.content.includes('食人族（一般角色，红色颜料，6~25 人野外小队，出没 7 个区域）') && cannibalFaction.content.includes('干瘦食人族（黄绿色颜料，最弱小单位；专属种族「食人族斯卡夫 / Cannibal Skav」：头部 100、其余六部位 80 生命') && cannibalFaction.content.includes('奔跑速度 {[70 + (120 - 70) × 奔跑 / 100] × 2.237 / 10} 英里/小时（奔跑 0 级 15.659、100 级 26.844）') && cannibalFaction.content.includes('饥饿率 0.6x') && cannibalFaction.content.includes('免疫酸，不免疫燃烧/沙尘暴/毒气'), 'cannibal faction entry documents both cannibal roles and the full Cannibal Skav race data');
assert.ok(!cannibalFaction.content.includes('无独立种族页') && !cannibalFaction.content.includes('沿用食人族身体数据'), 'old scrawny local-prototype race wording removed');
assert.ok(cannibalFaction.content.includes('食人族领袖（只在食人族控制的城镇出现；50% 概率被联合城和圣国悬赏 10,000 开币）') && cannibalFaction.content.includes('大力士罐头人（“大力士罐头人（事件）”，被圣国/沙克王国/联合城悬赏 20,000 开币；事件未接入）') && cannibalFaction.content.includes('肉大人（位于第一村庄，被悬赏 30,000 开币）') && cannibalFaction.content.includes('食人族大巫（位于食人族之都，被悬赏 40,000 开币）'), 'cannibal faction entry documents the four special characters with reference bounties');
assert.ok(cannibalFaction.content.includes('食人族之都（本地原型据点）：不再生成酒保、杂货店主、守卫、居民与酒馆小队；进入时按本地原型编制生成食人族大巫×1、食人族领袖×4') && cannibalFaction.content.includes('食人族×6、干瘦食人族×4（资料未给逐城人数'), 'cannibal faction entry documents the stronghold roster prototype');
assert.ok(cannibalFaction.content.includes('未接入：食人族野外小队') && cannibalFaction.content.includes('绑架无意识的可食用角色（骨人不吃但仍攻击）') && cannibalFaction.content.includes('不定期杀死俘虏投入烹饪坑') && cannibalFaction.content.includes('大力士罐头人事件'), 'cannibal faction entry lists unimplemented behaviours');
const cannibalPlain = byName('食人族平原');
assert.ok(cannibalPlain.content.includes('本地程序接入（v0.112）：食人族之都按敌对派系据点生成本地原型驻留成员') && cannibalPlain.content.includes('食人族之村、第一村庄、疑惧实验室默认不自动生成'), 'cannibal plains entry documents the stronghold-only generation');
assert.ok(cannibalPlain.content.includes('尖顶笼子×26~30、食人族储具、临时墙') && cannibalPlain.content.includes('绑架/囚笼/烹饪坑处决与大力士罐头人事件尚未接入'), 'cannibal plains entry records village buildings as data only');
assert.ok(cannibalPlain.content.includes('玩家可以在食人族大巫的小屋内找到俘虏日记'), 'cannibal plains entry records the 俘虏日记 clue');
assert.ok(cannibalPlain.content.includes('本地程序接入（v0.120）：食人族大巫的小屋与其中的俘虏日记仅作为百科资料记录') && cannibalPlain.content.includes('不开放为可进入建筑，也未接入物品拾取、物品栏或日志阅读'), 'cannibal plains entry marks the hut / diaries as read-only data');
const hiveFaction = RB.find(e => e.id === 1121);
assert.ok(hiveFaction.content.includes('本地程序接入（v0.122，按用户提供的 Wiki 页面）') && hiveFaction.content.includes('世界地图共 8 座（虚荣谷 5、渣滓 3）') && hiveFaction.content.includes('蜂巢族交易员×1、蜂巢机器商人×1、工蜂 7~11 名、兵蜂 9 名'), 'hive faction entry documents the v0.122 hive village generation');
assert.ok(hiveFaction.content.includes('库存 60（±20%）、现金固定 25000、24 小时刷新') && hiveFaction.content.includes('骨人修理床 200/天×4') && hiveFaction.content.includes('库存 55（±20%）、24 小时刷新，公共可取用'), 'hive faction entry documents robotics shop and factory stock');
const forbiddenIsle = byName('禁岛');
assert.ok(forbiddenIsle.content.includes('本地程序接入（v0.122）：蜘蛛工厂（旧机器，FCS spider factory）按用户指定仅作资料记录') && forbiddenIsle.content.includes('10 只安全蜘蛛、5 只铁之蜘蛛') && forbiddenIsle.content.includes('古代科学书×4、工程研究×2') && forbiddenIsle.content.includes('人工智能核心×3'), 'forbidden isle entry records the data-only Spider Factory');
const botShop = byName('建筑-机器人技术车间');
assert.ok(botShop.content.includes('骨人修理包、高级急救包、钢锯、铁板、高级夹板套件') && botShop.content.includes('偷窃所得物品会写入赃物标记，普通科技商人拒收带标记的物品') && !botShop.content.includes('没有赃物标记或来源检查'));
assert.ok(!botShop.content.includes('通常为 25,000左右') && !botShop.content.includes('他会收购任何来源的赃物'));
const ninjaFaction = byName('势力格局-忍者');
assert.ok(ninjaFaction.content.includes('当前本地原型把身份明确为忍者商人、黑市商人或销赃贩子') && ninjaFaction.content.includes('没有“略高于官方市场”或关系亲密度优惠规则'));
assert.ok(!ninjaFaction.content.includes('价格可能会 略高于官方市场'));
assert.ok(!ninjaFaction.content.includes('支付10000开币会员费或者完成任务的方式加入'));
assert.ok(ninjaFaction.content.includes('尚无入会按钮'));
assert.ok(byName('城市-蒙格勒').content.includes('本地原型尚未接入训练箱或半价折扣'));
// The hashish and hemp lore tables agree with the trade-culture resolver for all towns they name.
const hashbook = byName('物品 - 大麻制剂').content, hempbook = byName('物品 - 大麻').content;
const named = { '阿德马克':[350,true,'大麻制剂'], '斯昆镇':[350,true,'大麻制剂'], '终极要塞':[350,true,'大麻制剂'], '眼窝镇':[500,true,'大麻制剂'], '奴隶市场':[500,true,'大麻制剂'], '科隆斯城':[500,true,'大麻制剂'], '漂泊终地':[500,true,'大麻制剂'], '开顿城':[500,true,'大麻制剂'], '哀矿镇':[500,false,'大麻制剂'], '洼地泻湖镇':[500,false,'大麻制剂'], '坏牙镇':[400,true,'大麻制剂'], '水泡山丘':[400,true,'大麻制剂'], '斯塔克镇':[400,true,'大麻制剂'], '巴克镇':[1200,true,'大麻制剂'], '赫夫特城':[1200,true,'大麻制剂'], '恒城':[1200,true,'大麻制剂'], '小巴泰镇':[1200,true,'大麻制剂'], '白鼬镇':[1200,true,'大麻制剂'], '边缘镇':[1200,true,'大麻制剂'] };
for (const [town, exp] of Object.entries(named)) { const ctx=Trade.resolveContext(town); assert.strictEqual(Trade.priceFor(ctx,exp[2]).percent, exp[0], 'hashish lore price '+town); assert.strictEqual(Trade.contrabandFor(ctx,exp[2]).listed, exp[1], 'hashish lore ban '+town); assert.ok(hashbook.includes(town)); }
for (const [town, exp] of Object.entries({ '泥镇':[75,false], '鲨鱼村':[75,false], '巴克镇':[400,true], '赫夫特城':[400,true], '恒城':[400,true], '科隆斯城':[300,true], '漂泊终地':[300,true], '眼窝镇':[300,true], '奴隶市场':[300,true], '北部港口':[400,true], '南部港口':[400,true] })) { const ctx=Trade.resolveContext(town); assert.strictEqual(Trade.priceFor(ctx,'大麻').percent, exp[0], 'hemp lore price '+town); assert.strictEqual(Trade.contrabandFor(ctx,'大麻').listed, exp[1], 'hemp lore ban '+town); assert.ok(hempbook.includes(town)); }
assert.ok(hempbook.includes('西南覆盖的帝国（城镇价，控制派系仍为奴隶商人）') && hempbook.includes('城镇自己的价格文化优先'), 'hemp lore now explains town-price override for Eye/Slave Market');
assert.ok(byName('势力格局-三大国家（圣国）').content.length > 3000, 'full faction detail, not a one-sentence summary');
assert.ok(byName('城市-枢纽城').content.length > 2000);
assert.ok(byName('角色 - 奴隶阿飞').content.length > 5000);const afei=byName('角色 - 奴隶阿飞');for(const bad of ['枢纽城','联合城','斯昆城'])assert.ok(!afei.keys.includes(bad)&&!(afei.secondaryKeys||[]).includes(bad),'阿飞条目移除城市触发词 '+bad);assert.deepStrictEqual(Array.from(afei.keys),['奴隶阿飞','阿飞','飞哥瑜伽会所']);
const drifter = byName('角色 - 漂流者（Drifter）');
assert.strictEqual(drifter.id, 1165);
assert.strictEqual(drifter.enabled, true);
assert.deepStrictEqual(Array.from(drifter.keys), ['漂流者', 'Drifter', 'OT_ADVENTURER']);
assert.deepStrictEqual(Array.from(drifter.secondaryKeys), []);
assert.ok(drifter.content.includes('实力孱弱的漂流者会停留在圣国、联合城和沙克王国的酒吧内'));
assert.ok(drifter.content.includes('4%概率被联合城悬赏2000～4000开币'));
assert.ok(drifter.content.includes('种族：不固定') && drifter.content.includes('P4单体'));
assert.ok(drifter.content.includes('力量48±20、韧性48±20、敏捷（灵巧性）48±20、感知（知觉）40±20'));
assert.ok(drifter.content.includes('武士刀71%') && drifter.content.includes('射弩25%、牙签弩4%'));
assert.ok(drifter.content.includes('护甲品质：[标准]，8%概率为[高]'));
assert.ok(drifter.content.includes('本地现已收录「drifter」随机试炼NPC模板') && drifter.content.includes('7个本地可用种族') && drifter.content.includes('P4单体无本地数据') && drifter.content.includes('射弩/牙签弩远程战斗') && drifter.content.includes('4%概率被联合城悬赏2000～4000开币') && drifter.content.includes('悬赏随人物档案持久化') && drifter.content.includes('活捉全额、尸体半额') && drifter.content.includes('NPC战斗成长和本地队伍共享资金购物已接入'), 'Drifter boundary matches local runtime and names remaining gaps');
const barBountyHunter = byName('角色 - 酒吧赏金猎人（Bar bounty hunter）');
assert.strictEqual(barBountyHunter.id, 1166);
assert.strictEqual(barBountyHunter.enabled, true);
assert.deepStrictEqual(Array.from(barBountyHunter.keys), ['酒吧赏金猎人', 'Bar bounty hunter', '酒馆赏金猎人']);
assert.ok(barBountyHunter.content.includes('漂流者派系中随机命名的一般角色'));
assert.ok(barBountyHunter.content.includes('叛军基地、枢纽城、中继站'));
assert.ok(barBountyHunter.content.includes('65%概率为女') && barBountyHunter.content.includes('P4单体'));
assert.ok(barBountyHunter.content.includes('武器制造者：古人') && barBountyHunter.content.includes('护甲品质：[高]，5%概率为[专家]') && barBountyHunter.content.includes('标准急救包×2'));
assert.ok(barBountyHunter.content.includes('力量15±4、韧性15±4、敏捷（灵巧性）15±4、感知（知觉）1±4'));
assert.ok(barBountyHunter.content.includes('近战攻击15±4') && barBountyHunter.content.includes('暗杀7.5（固定）') && barBountyHunter.content.includes('科学1.2（固定）'));
assert.ok(barBountyHunter.content.includes('本地现已将「bar_bounty_hunter」加入随机试炼NPC模板') && barBountyHunter.content.includes('7个本地可用种族') && barBountyHunter.content.includes('每日自动生成的酒吧小队采用本地3～4人编制') && barBountyHunter.content.includes('成员随机命名，队伍共享资金向本地商铺实际采购') && barBountyHunter.content.includes('仍未接入：P4单体、原版小队规模乘数与逐城生成概率'), 'Bar Bounty Hunter boundary matches local runtime and names remaining gaps');
assert.ok(byName('废品屋角色').content.length > 5000);
assert.ok(byName('kenshi武器和装备的数据').isHeavyRef && !byName('kenshi武器和装备的数据').enabled, '73k equipment table is included as disabled heavy reference');
const coreSummary = W.window.KENSHI_LOREBOOK_ENTRIES.find(e => e.comment === '种族核心设定（摘要）');
assert.ok(!byName('种族数据'), 'verbose standalone race data is replaced, not left alongside the summary');
assert.ok(coreSummary && coreSummary.content.length === 161);
assert.strictEqual(byName('种族核心设定（摘要）').content, coreSummary.content, 'the core race summary overrides the user file race data');
assert.strictEqual(byName('种族核心设定（摘要）').content.length, 161);
assert.strictEqual(byName('种族核心设定（摘要）').keys.join('|'), '种族|绿原之子|焦土之子|沙克|蜂巢|骨人');
assert.strictEqual(byName('种族核心设定（摘要）').constant, true);
assert.strictEqual(byName('种族核心设定（摘要）').enabled, true);
assert.strictEqual(byName('种族核心设定（摘要）').order, 30);
assert.strictEqual(byName('种族核心设定（摘要）').id, 1000, 'summary occupies the old race entry slot');
assert.strictEqual(RB.filter(e => e.constant).map(e => e.comment).sort().join('|'), ['世界规则（派系）', '社会生活', '种族核心设定（摘要）'].sort().join('|'), 'only the three detailed constants remain in the default; no duplicated core summary entries');
assert.strictEqual(byName('社会生活').order, 13);
assert.strictEqual(byName('社会生活').keys.join('|'), '货币体系|开币|UC');
assert.strictEqual(byName('势力格局-雇佣兵行会').probability, 80, 'user export probability values preserved');
assert.ok(!byName('阿拉克').content.includes('推荐等级') && !byName('阿拉克').content.includes('危险等级'), 'user manual region-entry trimming preserved instead of regenerating from old rolecard');
for (const region of ['阿拉克', '复仇之谷', '利维坦海岸', '绿色海岸', '南方湿地']) assert.strictEqual(byName(region).keys.join('|'), region, 'missing trigger keyword filled from the region title: ' + region);
assert.strictEqual(RB.filter(e => e.enabled && !e.isHeavyRef && !e.constant && e.content.trim() && !e.keys.length).length, 0, 'no reachable enabled lore entry is left without trigger keys');
assert.ok(!byName('假肢-经济型假肢') && !byName('审美叙事'), 'user removed the eleven old entries; conversion must not resurrect them');
assert.ok(byName('物品-假肢') && byName('物品-假肢').enabled, 'remaining prosthetic item entry still present');
assert.ok(!RB.some(e => /^MVU变量/.test(e.comment)), 'outdated rolecard technical MVU docs are excluded in favour of current schema rules');
assert.ok(!JSON.stringify(RB).includes('信用点'), 'all credit strings replaced in bundled content and keys');
assert.ok(RB.filter(e => JSON.stringify(e).includes('开币')).length === 30, 'local-program precedence note added to constant faction rules; 30 entries mention 开币 after the v0.112 cannibals update');
assert.ok(RB.some(e => e.position === 'before_char') && RB.some(e => e.position === 'after_char'));
assert.ok(index.indexOf('js/kenshi-lorebook-rolebook.js') > index.indexOf('js/kenshi-data.js') && index.indexOf('js/kenshi-lorebook-rolebook.js') < index.indexOf('js/app.js'));
assert.ok(app.includes('this.entries = rolebook.length ? rolebook : core;') && app.includes("this.name = rolebook.length ? 'kenshi大陆 · 完整世界书（手改详细版）'") && !app.includes('core.concat(rolebook)'), 'default loads only the hand-edited detailed worldbook, with core only as fallback');
assert.ok(app.includes('oldConciseDefault') && app.includes('bundledFullNames') && app.includes("'kenshi大陆 · 完整世界书（手改详细版）'"), 'old merged default names and new standalone name participate in one-time refresh');
assert.ok(app.includes("// v0.19: the user's edited detailed worldbook is the default by itself."), 'loadDefault documents why core summaries are no longer merged');
assert.ok(app.includes('queryText') && app.includes('qHits * 10000'), 'keyword hits ranked by relevance to current player input');
assert.ok(app.includes("boolFlag('excludeRecursion', 'exclude_recursion')") && app.includes("boolFlag('preventRecursion', 'prevent_recursion')") && app.includes("boolFlag('delayUntilRecursion', 'delay_until_recursion')"), 'worldbook importer reads both normalized and ST extension recursion fields');
assert.ok(app.includes('if (re.excludeRecursion) continue;') && app.includes('if (tryAdd(e) && !e.preventRecursion) extraText') && app.includes('!keywordHits[ki].entry.preventRecursion') && app.includes('!e.delayUntilRecursion && activatedByKeywords'), 'lore matcher honors exclude/prevent/delay recursion flags');
assert.ok(app.includes('excludeRecursion: !!e.excludeRecursion') && app.includes('exclude_recursion: !!e.excludeRecursion'), 'worldbook export includes recursion flags');
assert.ok(app.includes('updateLoreEntrySetting') && app.includes('rememberLoreDetailState') && app.includes('lore-settings-toggles') && app.includes('不可递归（不会被其他条目激活）') && app.includes('阻止进一步递归'), 'lorebook expanded settings can persist recursion flags');
assert.ok(!app.includes('lore-recursion-line') && !app.includes('lore-flag-chip'), 'collapsed row stays clean: recursion flags live only in expanded settings');
assert.ok(app.includes('needsBundledRefresh') && app.includes('contentVersion !== rolebookVersion'), 'saved bundled lorebook refreshes from v1 entries to v2 recursion-aware bundle');
assert.ok(app.includes('loreBudget: 12000'));
assert.ok(fs.readFileSync(path.join(root, 'js', 'kenshi-presets.js'), 'utf8').includes('loreBudget: 12000'));
const rules = W.window.KENSHI_MVU_RULES;
assert.ok(rules.includes('允许溢出（例如 −103）') && rules.includes('严格低于 −max') && rules.includes('恰好 −max 尚未死'), 'MVU prompt teaches strict below -max overflow thresholds');
assert.ok(rules.includes('≤ −(10 + 0.75×角色韧性)') && rules.includes('−10/−28.75/−47.5/−66.25/−85'), 'MVU prompt contains toughness-based collapse thresholds');
assert.ok(rules.includes('只有四肢部位的 value 严格低于 −max') && rules.includes('普通0、恰好−max、负值但未低于−max的天然肢体不能装'), 'MVU prompt uses strict prosthetic eligibility');
assert.ok(!rules.includes('≤0残废') && !rules.includes('归零进入濒死/昏迷') && !rules.includes('value=0（肢体缺失/残废）时'), 'old zero-HP/disabled instructions are gone from the prompt');
console.log('WEAPON LOOKUP + FULL ROLEBOOK TESTS PASSED!');
console.log(' - dash/whitespace/legacy quality aliases resolve to canonical weapon records; unknown names still fail honestly');
console.log(' - detailed worldbook has 166 entries (145 enabled, 21 disabled); v0.100 bump uses v15, all 166 entries preserved with updated stolen-mark/Thieves Guild tower boundaries');
