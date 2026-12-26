# 阶段 3C：地图点击修复、NPC 交互档案、物品重量/装备详情与 Wiki 伤害模型

> **历史记录 · 阶段 3H 已取代其中命中/防守调参。** 当前为 70% 等技能格挡基准，防守蓄势、反击、guardChance 全部删除，装备显示中文化，经验改用公开资料公式。当前总览见 [hit-weapon-xp-localization.md](hit-weapon-xp-localization.md)。

> 本地分支 `feature/world-map-xp`。本轮根据用户试玩反馈与提供的 Wiki 伤害计算器说明落地；未上传 GitHub。

## 1. 地图地点点击无反应修复

定位到的两个真实浏览器问题：

1. **地点名称文字 `pointer-events:none`**：城镇标签不可点，点到标签下方时被当作区域点击；小圆点又太小。现在 `.atlas-place-label` 与 `.atlas-region-label` 都恢复 `pointer-events:auto` 并带 `cursor:pointer`，区域文字补上 `data-region-id`，点击标签通过最近祖先正确选地点/区域。
2. **拖动后遗留 `state.dragMoved=true`**：拖完地图像素移出5px后浏览器通常不派发 click，但我们的 `dragMoved` 标记只在「被抑制的下一次 click」里清零；于是拖拽后的第一次正常点击会被吞掉。现在改为 `suppressClickUntil = Date.now()+150ms`，仅抑制紧跟拖拽的误点击；150ms 后普通点击立刻恢复。拖动阈值从3px调到5px，减少手抖误拖。

验证：JSDOM 冒烟先点「斯昆镇」的 `<text>` 标签成功选中；模拟 pointerdown/move/up 拖动后立即点「枢纽城」不切换（防误触）；等180ms再点即选中 `枢纽城`。全部测试通过且无 console error。

## 2. 当前 NPC 交互、详细档案与同一人一致性

### 同一份数据源

`KenshiCombatNpc` 新增：

- `profileFromRelation(relation,{relationIndex,playerRace})`：由关系姓名、关系类型、描述确定性生成/返回人形战斗档案（种族推断：描述含沙克→沙克族、蜂巢→相应蜂巢族、骨人→骨人，否则玩家种族；老兵/精锐等描述→tier2）。包括六项属性、近战等技能、根据在线装备库解析的武器与护甲（带品级/伤害/重量/抵抗数据）。
- `ensureRelationProfiles(state)`：对每个非动物关系补齐并持久化 `人际关系[i].战斗档案`，并写 `relationIndex`；旧关系自动补齐，重复调用幂等、不改调用者入参。已接入 `ST_VariableManager.setState`，所以读档/应用更新时都会确保。
- `companionFromRelation` 改用这份同一档案（不再重新掷另一套属性）；`recruitDefeatedEnemy` 把战败对手原始 enemyDef 存为同伴关系的 `战斗档案`，之后助战/详情/再次战斗仍是同一套数据。
- 动物/宠物/驮兽类（类型/描述匹配宠物、骨犬、驮牛等）不伪造人形档案，也不得作为人形助战。

### UI 统一

- 所在地 NPC 卡、人际关系档案卡都调用同一个 `renderNpcBattleProfile(profile, …)`，默认所在地展开、人际档案折叠。
- 展示：力量/敏捷/韧性/感知/智力/魅力；近战攻击/近战防御/闪避/武术/奔跑；武器名、品级、制造商、伤害基值、切割/钝击、攻防加成、穿甲、需求力量、重量；每件护甲的品级、切割/钝击抵抗、覆盖率、重量。
- 当前 NPC 新增 **攻击 / 偷窃 / 暗杀**：
  - **攻击**：`ST.ui.attackLocationNpc(index)` 用同一 `战斗档案` 启动本地试炼战斗；`enemyDef.generated=false`（不触发试炼招募滚动），战斗快照中的姓名、属性、技能、武器、护甲与卡片完全一致。JSDOM 冒烟验证可实际打完、结算、退出战斗。
  - **偷窃 / 暗杀**：`locationNpcAction(index,'steal'|'assassinate')` 填入带目标姓名、意图和判定提示的剧情行动，切回剧情供 AI 按当前潜行/偷窃/暗杀等技能与目标感知/韧性/装备推演。**目前不是本地确定性偷窃/暗杀判定，不会直接生成战利品或改关系/死亡状态**。
  - 原交谈/观察/询问去向保留。
- 战斗结束后的关系档案、面板不丢失；当前 NPC 与关系档案是同一 `人际关系[i].战斗档案` 对象来源。

### Prompt token 控制

完整 `战斗档案`（含每件护甲的 coverage/resist 等）只留本地 UI/引擎。`ST_PromptAssembler.buildMessages` 现在构造 `promptStat` 副本：把每个人际关系的 `战斗档案` 替换成一行 `战斗档案摘要`（六维、核心技能、武器名、护甲名），删除完整记录，再塞进 `stat_data`。原 state 不被修改。MVU 规则新增：`人际关系[*].战斗档案` 由本地系统维护，是所在地/人际档案/助战/攻击共用的只读数据，AI 不得创建、改写、删除，也不得用缺字段的整条覆盖；摘要只是压缩显示。

## 3. 物品重量与武器装备详情

新增 `js/kenshi-items.js`（Node 可 require，浏览器 `KenshiItems`）：

- 装备优先解析 `KenshiCombatData`（在线装备库 480武器/238护甲记录，带 weight/value等）。
- 当前开局的杂项重量来自 `mattresspad/kenshi-wiki` 固定 commit `83abc179fafa63b826d7f2662c4a18a134a9e6c1` 的在线 Wiki 物品页，**不是估算**：钢锯1kg、奢侈品1kg、米饭1kg、基础急救包1kg、标准急救包2kg、夹板包2kg、建筑材料2kg、铁板2kg、布料1kg、麦秸1kg、《圣火》1kg。重量/基础价值字段：Hacksaw 120、Luxury Goods 400、Gohan 150、Basic First Aid Kit 200、Standard First Aid Kit 500、Splint Kit 600、Iron Plates 250、Fabrics 300、Wheatstraw 40、The Holy Flame 150 等；无权威数据的蓝图等返回 `null`，UI 明确显示「重量未知」，不编造。
- 物品栏每格显示「单重 X kg · 总重 N kg · 值 Z 开币」（价值无则省略）；装备格显示单位/总重与值。
- 武器与护甲物品栏卡片新增 **详细信息**按钮；个人状态页已装备槽也有 **详情** 按钮。点击打开 `#stEquipmentModal`：
  - 武器：基础类型、制造商、品级、伤害基值、切割/钝击/穿刺、攻击/防御加成、穿甲、出血倍率、需求力量、重量、价值、Wiki源页面/revision。
  - 护甲：部位、类型、切割/钝击/穿刺抵抗、切割抵抗效率（未显示按 wiki 约定标100%）、覆盖部位、重量、价值、来源/revision。
  - 未知物品/缺字段安全降级，不报错。

## 4. 根据用户提供的 Wiki 伤害计算器内容更新战斗伤害模型

参考阅读：
- 用户提供的 Wiki「伤害计算器」说明：初始伤害→最终伤害；武器增伤对人类/动物/机械种族叠乘；招式倍率；护甲攻击伤害效果；各输入约定；切抗/切割抵抗效率默认。
- [Damage · mattresspad/kenshi-wiki](https://github.com/mattresspad/kenshi-wiki/blob/83abc179fafa63b826d7f2662c4a18a134a9e6c1/src/content/wiki/damage.md)、[Weapons (FCS)](https://github.com/mattresspad/kenshi-wiki/blob/83abc179fafa63b826d7f2662c4a18a134a9e6c1/src/content/wiki/weapons-fcs.md)、[Resistances](https://github.com/mattresspad/kenshi-wiki/blob/83abc179fafa63b826d7f2662c4a18a134a9e6c1/src/content/wiki/resistances.md)（同一 Wiki 镜像固定 commit）
- [《剑士》数据分析：伤害与护甲减伤](https://playgame.wiki/kenshi/gonglue/28e99e606c)：初始伤害主/副成分公式。

### 已替换进本地引擎的部分（`js/kenshi-combat.js`）

- **初始伤害（持械）**，按武器面板切割/钝击系数与属性/武器技能：
  - 切割为主：主伤害 `20 + 0.4×cut×(敏捷+武器技能)`；副钝击 `0.5×blunt×(力量+武器技能)`。
  - 钝击为主：主伤害 `20 + 0.4×blunt×(力量+武器技能)`；副切割 `8 + 0.46×cut×(敏捷+武器技能)`。
  - 主/副都参与，避免旧的 `24 + 34×damage总和` 线性放大；标准武器类型技能来自 `KenshiSkills` 的六类映射（玩家状态读 `武器技能`；旧 fixtures/无技能时回退近战攻击值）。
- **护甲逐层**：穿透 `armorPenetration` 调整每件有效抗性（正穿甲降低，负穿甲升高；单件抵抗 clamp 0~90%）；每层按 coverage×resistance 减伤；被格挡的切割伤害按 `(1-cutEfficiency)` 转为额外钝击（stun），不再次被护甲抵抗（`ArmorDamageParts`）。**覆盖率当前用期望值（coverage相乘）而非逐层骰检定**，写入文档的近似。
- **韧性减伤**：`DR = clamp(-0.65 + 0.013×韧性, -0.65, 0.65)`，0韧性-65%、50=0%、100=+65%，最终乘 `(1-DR)`，且只应用一次。
- 保留招式：蓄力重击 ×1.6、反击蓄势 ×1.4、防御减伤 ×0.42、±10%伤害浮动；全局伤害倍率 `TUNING.globalDamageMultiplier=0.65` 用于原型平衡（不是原版设置）。
- 战斗日志命中行追加可审计的「伤害拆分」：初始切/钝 → 护甲后切/钝（含转钝击）→ 韧性倍率 → 全局倍率 → 最终伤害；日志条目也带 raw/armorCut/armorBlunt/toughnessFactor 字段。
- 未覆盖：武器对人类/动物/机械与具体种族增伤（当前快照未存这两组倍率字段，默认1）；各招式不同倍率（仅保留蓄力等原型动作）；护甲攻击伤害效果词条（快照未存）；随机逐层覆盖率/多部位命中链；出血/昏迷等完整机制。上述部件保持明确边界，不伪称已完全复刻游戏。

### 平衡回归

按新公式重新跑确定性平衡模拟：入门饥饿土匪（瞄准躯干）胜率95%、平均7.45回合；沙克剑士普通策略44%、守势节奏86%；骨人哨兵普通13%、战术66%。阈值测试通过。原测试中所谓「传奇剑客」仅有一把好刀但属性全1，按新公式不再碾压；fixture 已改成真正的高属性/高技能持刀流派，避免用「低属性神兵」的旧简化假设。一场确定性胜利写回的健康从78.3%变为78.4%，已更新该断言。其他测试的实质规则未放松。

## 5. 新增/修改测试

- 新增 `tests/damage-test.js`：初始切/钝公式（铁棒、野太刀、高属性成长）、coverage×resistance、CRE转钝击、穿甲正负、未覆盖部位、韧性DR边界/公式、日志拆分与全局倍率常量。
- 新增 `tests/location-npc-test.js`：`ensureRelationProfiles` 持久化/幂等/不改入参、同人跨所在地/社会/助战/战斗属性一致、招募保存原战斗档案、动物跳过；11项物品重量与未知项null、装备详情字段、地图点击修复与UI接线静态检查。
- 原 `tests/combat-test.js` 调整上述高属性剑客 fixture/一个确定性健康值；其余12套回归保持通过。
- 共 **14套永久测试全部通过**；JSDOM 冒烟新增验证：地图文字标签点击、拖动后不吞下一次点击、NPC攻击/偷窃/暗杀、同人属性跨页一致、实际对战同一档案、战斗完成退出、物品重量显示、详情弹窗、Prompt仅含摘要。
