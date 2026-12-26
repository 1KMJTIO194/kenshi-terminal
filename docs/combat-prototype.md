# 第一阶段：在线资料校准的数据库 + 1v1 回合制战斗原型

> 本地实验分支 `feature/combat-prototype`，尚未部署到线上。
> 目标：先用本地规则引擎验证“1v1 打起来是否有意思”，再决定是否接入 NPC 生成、多人队伍与更多交互。

## 怎么试玩

```powershell
cd "D:\kenshi-terminal - 交互游戏"
python -m http.server 8080
```

打开 `http://localhost:8080/` → 开始或新建一局 → 左侧 **战斗原型** → 选择对手 → 进入试炼。

- 对手是三个本地预设，不是 AI 生成 NPC。
- 战斗会真实写回当前存档的伤势，重要存档请先导出备份。
- 战斗进行中会锁定其他页面、AI 发送、重生成、回退、切换/删除存档、装备变更，避免两套状态分叉。请击败对手、被击败或选择撤离；结算后再离开。
- 每回合保存到 IndexedDB `battles`；刷新页面会恢复未完成战斗。结算后由结果页「返回剧情」清理。

### 试玩统计（本轮新增，帮助验证“好玩”）

- 战斗结算后，浏览器会在 `localStorage` 的 `kenshi_battle_stats_v1` 中记录一条本地统计：对手、胜/败/撤离、回合数、玩家各行动使用次数、造成/承受伤害。**不联网、不上传**。
- 回到「战斗原型」页会看到「试炼统计」面板：总场次、胜败撤离、平均回合、每个对手的战绩、玩家行动分布；可一键清除。
- 同一场战斗重复点击结算不会重复计数；最多保留最近 200 场（本机所有角色/存档合计）。
- 这些数据用于回答“哪些行动真的有人用、哪些对手卡住了节奏”；它不代替真人试玩，也不会自动反馈给开发者。

## 数据库：本次已改为在线资料快照

上一版直接整理本地世界书里的处理后数值，存在错配（例如把制造者当成品质、把野太刀/胁差人工派生）。本轮已替换为从公开在线 wiki 数据抓取、核对后生成的快照。

### 来源与许可

- 数据集：[mattresspad/kenshi-wiki](https://github.com/mattresspad/kenshi-wiki)（MIT 许可），固定 commit `83abc179fafa63b826d7f2662c4a18a134a9e6c1`。
- 武器逐项变体页与护甲逐项变体页：仓库 `src/content/wiki/*.md`，标注依据游戏 **1.0.68** 的无模组变体表。
- 机制参考页面：
  - [Weapons/Damage](https://github.com/mattresspad/kenshi-wiki/blob/83abc179fafa63b826d7f2662c4a18a134a9e6c1/src/content/wiki/weapons/damage.md)
  - [Weapons/Modifiers](https://github.com/mattresspad/kenshi-wiki/blob/83abc179fafa63b826d7f2662c4a18a134a9e6c1/src/content/wiki/weapons/modifiers.md)
  - [Resistances](https://github.com/mattresspad/kenshi-wiki/blob/83abc179fafa63b826d7f2662c4a18a134a9e6c1/src/content/wiki/resistances.md)
  - [Game Starts](https://github.com/mattresspad/kenshi-wiki/blob/83abc179fafa63b826d7f2662c4a18a134a9e6c1/src/content/wiki/game-starts.md)
- 中文装备名与英文物品名对应关系，另参考了中文社区 [kenshi.zone](https://kenshi.zone/zh-CN/) 和灰机 wiki 的公开装备资料（如九环刀 = Ringed Sabre、环首直刃刀 = Short-Cleaver、结实的麻布 = Stout Hessian 等），以及在线 Game Starts 页核对了若干开局装备。
- 抓取→归一化→写入的脚本未放进发布目录；产物 [kenshi-combat-data.js](../js/kenshi-combat-data.js) 内 `KenshiCombatData.SOURCE` 保存了 repo、commit、许可链接与机制参考 URL；试玩页也会显示来源。运行时不需要联网。

### 数据库规模（在线快照）

| 类别 | 条目 | 说明 |
|---|---:|---|
| 武器 | **480 条** | 32 个标准武器页 × 15 个厂商等级（Rusted Junk → Meitou），每条含 cut/blunt、攻击加成、防御加成、穿甲、需求力量、重量、价格、厂商、来源页与 revision |
| 护甲/衣物 | **238 条** | 48 个在线物品页；有成套品级的物品取 Prototype / Shoddy / Standard / High / Specialist / Masterwork 六档；纯衣物、背包为无品级零防护 |
| 种族受击数据 | 7 个 | 仍来自 `KENSHI_CODEX`（本轮在线校准重点是武器装备；种族七部位 HP 与受击权重不变） |
| 预设对手 | 3 个 | 本地调平衡的敌人模板，其武器装备均解析到在线记录 |

典型在线变体数值（已写入数据库）：

- `Iron Club · Rusted Junk`：cut 0.0385 + blunt 0.085，攻击 −1，需求力量 3.4，重 2.0 kg。
- `Nodachi · Edge Type 2`：cut 2.079，攻击 +4，防御 −4，穿甲 −20%，需求力量 8，重 8 kg。
- `Samurai Armour · High`：覆盖胸 100% / 腹 85% / 双臂 85%；钝抗 39%、割抗 55%（原始值，不采用上一版手填的 22% 钝抗）。
- `Armoured Rags · Shoddy`：覆盖胸 90% / 腹 20% / 双臂 80%；钝抗 10%、割抗 22%。

### 旧存档中文名如何解析

既有角色创建、存档和 UI 仍用中文显示名；为了兼容存档，`WEAPON_ALIASES` / `ARMOR_ALIASES` 把旧名确定性解析到**在线记录**。这不是运行时联网，而是把网页资料固化进数据快照。对信息不足的旧品质名做了代表档选择，统一记录在别名字典中并在此公开：

| 旧/中文显示名 | 解析到的在线记录 | 备注 |
|---|---|---|
| 铁棒 - 制造者未知 | Iron Club · Rusted Junk | 在线 Game Starts：Wanderer 为 Unknown 质量铁棒 |
| 铁棍 - 制造者未知 | Iron Stick · Rusted Junk | Guy with a Dog 起点 |
| 野太刀 - 刃行者 | Nodachi · Edge Type 2 | 原版起点是 Edge 1/2/3 随机；旧名未带具体型，取中间档 |
| 武士刀 - 开顿废品大师 | Katana · Catun No.2 | 原版起点是 Catun 1/2/3 随机；取中间档 |
| 九环刀 - 古人制造 | Ringed Sabre · Refitted Blade | Ancient 可出 3 档；取其中最高的 Refitted Blade |
| 胁差 - 制造者未知 | Wakizashi · Rusted Junk |  |
| 环首直刃刀 - 改装刀 | Short-Cleaver · Refitted Blade |  |
| 铁棒 - 开顿废品大师 | Iron Club · Catun No.2 | 骨人守卫的旧存档名 |
| 铁棍 - 改装刀 | Iron Stick · Refitted Blade |  |
| 破烂缠腰布 | Rag Loincloth（无品级） | 在线资料为零防护纯衣物 |
| 粗布衣 | Rag Shirt · Standard |  |
| 破旧布裤 | Halfpants (ragged)（无品级） |  |
| 轻皮甲 - 赝品 | Leather Vest · Shoddy | “赝品”按 Shoddy 处理 |
| 衬衫 - 赝品 | Leather Shirt · Shoddy |  |
| 染色长袍 | Dyed Robes · Standard |  |
| 染色裤 | Dyed Trousers（无品级） |  |
| 粗布护甲 - 赝品 | Armoured Rags · Shoddy |  |
| 圣民粗衣 | Holy Servant Rags · Standard | 近似映射，旧名并不等同于官方简体译名 |
| 结实的布裤 | Stout Hessian（无品级） |  |
| 武士盔甲 - 精良 | Samurai Armour · High | “精良”旧品质按 High 处理 |
| 刺客裹身布 - 专家 | Assassin's Rags · Specialist |  |
| 防尘外套 - 普通 | Dustcoat · Standard |  |
| 商人的木质背包 / 木质背包 | Trader's Wooden Backpack / Wooden Backpack | 背包，无战斗防护 |

说明：这些中文旧名来自此前的本地处理结果，不一定是官方简中译名；代表档选择是兼容性映射，不是声称旧字符串拥有唯一精确的英文品质。新的权威记录均可直接用英文名或 record id 访问（例如 `getArmor('Samurai Armour · High')`、`getWeapon('Nodachi · Edge Type 2')`）。后续若要彻底去掉旧名，应在角色/存档迁移时一起改显示名。

## 1v1 回合制引擎（规则参考在线资料后重新调参）

文件：[kenshi-combat.js](../js/kenshi-combat.js)，纯函数、可序列化、可复现随机。

1. 从当前 MVU 读种族、七部位、属性、近战技能、当前武器、七护甲槽。
2. `createBattle()` 使用在线数据库里的预设敌人；AI 不参与规则判定。未来 AI 生成 NPC 可用 `createBattleWithEnemyDef()`。
3. 玩家选择瞄准部位 + 普通攻击 / 重击 / 防守蓄势 / 撤离；随后敌方行动。
4. 头/躯干/腹部归零、四肢全毁、综合部位生命≤35% 或成功撤离时结束。

在线机制参考如何落地（原型简化，不等于完整复现原版）：

- **命中**：基础 66% + 战斗技能/闪避/近战防御/敏捷差；使用在线武器的 `attackBonus`（每点 ±0.9%）；目标武器的 `defenceBonus`（每点 ±0.4%）；力量低于在线 `requiredStrength` 时每缺 1 点 −0.5%；瞄准头部/四肢/重击/对方防御再修正。命中上限 95%、下限 8%。
- **伤害**：`24 + weapon.damage × 34 + 近战攻击 × 0.40 + 力量 × 0.30`，再乘重击 ×1.6 / 防守 ×0.42 / 反击蓄势 ×1.4 / 0.9~1.1 随机浮动。`weapon.damage = cut + blunt`，直接取在线变体表。
- **护甲**：参考在线 `coverage`、`Cut resistance`、`Blunt resistance` 与 `Armour penetration`。原型把 `coverage × 加权抗性 × (1 − 穿甲%)` 作为该层减伤，多层按 `1-(1-a)(1-b)` 叠加、封顶 80%；同一物品不同伤害类型按 cut/blunt 权重加权。武器 `armourPenetration` 为负时强化目标护甲，为正时削弱。
- **尚未按原版 1:1 的细节**：在线规则说 coverage 是“该部位受击时护甲生效的概率”，且有护甲层序、割伤→钝伤的 cut efficiency 转换、不同技能对各武器类别的差异、出血、对 humans/robots 的加成、室内外修正、攻击速度帧等。数据库保留了 cutEfficiency、bleed、manufacturer 等字段，但当前原型尚未全部进入公式；后续可以继续深化。
- **防守蓄势**：本回合不攻击；对方命中 −35%、伤害 ×0.42；自身下一次进攻命中 +20%、伤害 +40%（可配合重击）。它必须真的提高困难战斗的容错，而不是摆设。
- **撤离**：基准约 50%，按奔跑/敏捷差调整，范围 15%~90%；失败会白吃敌方一轮。
- **平衡参数**集中在 `KenshiCombat.TUNING`。预设对手数值可在数据文件 `ENEMIES` 里继续调。

## 写回与一致性

- 结束后把七部位 `value/status`、整体健康值、身体状态、`战斗伤势：…` 写回当前 MVU；战败会写 `战败昏迷：试炼失利，需要救治与休养`、整体健康 0。
- 在聊天记录追加 `generatedBy:'combat-engine'` 的 `【战斗记录 · 试炼场】` 文本和 `variablesAfter` 快照。
- `KENSHI_MVU_RULES` 要求后续 AI 把记录当既成事实，不得无代价复活/重掷。
- IndexedDB `battles`（DB_VERSION 2）逐回合持久化；`applied:true` 后结果不会重复应用；回剧情才清记录。

## 阶段 2A：本地 NPC 生成器（从固定三预设走向可变对手）

新增 [js/kenshi-combat-npc.js](../js/kenshi-combat-npc.js) 与大厅的「本地 NPC 生成器 · 原型 0.1」：

- **5 个原型模板**：拾荒学徒（入门）、沙原游民（入门）、沙克流亡剑士（有挑战）、蜂巢流浪猎手（有挑战）、锈骨巡哨（高难）。每个模板有独立种族、名字池、属性技能、AI 倾向、装备池与氛围描述。
- **确定性生成**：`generate({seed,tier})` 对同一种子/难度返回同一名 NPC；输出含 `generatorSeed`、`generatorVersion` 以便复现。
- **在线装备校验**：武器/护甲不是随机字符串，而是从 `kenshi-combat-data.js` 的在线快照按 record id 选择后再解析成标准名；`validate(def)` 校验种族、武器、护甲、六维属性、五项技能、威胁级与 AI 概率。非法定义不会开始战斗。
- **难度按钮**：大厅可分别生成「入门 / 有挑战 / 高难」新对手；当前候选保存在 localStorage `kenshi_generated_npc_v1`。点击「挑战这名生成对手」后通过 `createBattleWithEnemyDef` 开战；战斗记录同时保存完整 `enemyDef` 快照，因此**生成对手可以「再战此对手」**，刷新后也能恢复。
- **平衡抽样**（初始流浪者、固定种子 ×80 生成种子，仅为工程参照）：入门模板瞄准躯干约 89% 胜；有挑战层用防守蓄势→重击约 57% 胜；高难层同策略约 26%。不同模板是不同曲线：例如沙克流亡剑士偏硬、蜂巢猎手更脆更快。
- **测试**：[tests/combat-npc-test.js](../tests/combat-npc-test.js) 覆盖 3 级 × 240 个种子确定性/合法性/多样性、非法定义拒绝、引擎集成、战斗快照往返与难度抽样。

**边界**：这是“本地程序化 NPC 生成”，先为后续 AI 生成提供可验证的数据骨架、装备池与安全回退；阶段 2B 的 LLM 适配器见下。

## 阶段 2B：AI 剧情 NPC 适配器（混合式，数值仍受本地校验）

新增 [js/kenshi-combat-npc-ai.js](../js/kenshi-combat-npc-ai.js) 与大厅的「AI 剧情对手」输入条：

- 调用当前设置中的主 API（与剧情生成同一个 `ST.router.generate` 配置，非流式）。发送**最小场景摘要**：当前位置/时间/天气、玩家姓名/种族、最多 8 条已记录人际关系摘要，以及玩家自定义的 160 字风格要求；不发送完整聊天记录或 API Key。
- 要求模型只返回 JSON：`archetypeId`（必须从 5 个本地模板里选）、`name`、`title`、`description`。模型负责人物叙事与气质，**不能写装备、属性、技能、命中和伤害数值**。
- 本地先解析并清洗文本（去控制字符、折叠空白、限制长度），再从选定模板用同一随机种子调用本地生成器决定装备/属性/AI；最后经 `KenshiCombatNpc.validate` 校验。这样既保留模型创作空间，也不会因模型编造不存在的武器或离谱数值破坏平衡。
- 解析容忍 Markdown JSON 围栏/前后说明；格式错误、非法 archetypeId、缺少姓名或校验失败会提示错误，**不覆盖当前候选**。成功候选保存到 `kenshi_generated_npc_v1`，带 `generatedBy:'ai'`、`aiModel` 来源，仍可「挑战」「再战」和进入本地统计。
- 未配置 API 时可继续用本地按钮生成；AI 调用失败也不会破坏已有候选或存档。
- 测试：[tests/combat-npc-ai-test.js](../tests/combat-npc-ai-test.js) 覆盖提示词上下文、可用模板、关系过滤、JSON 围栏解析、非法输出拒绝、文本清洗以及“AI 只改名字/称谓/描述，装备仍由本地种子生成”。

**边界**：AI 现在能生成人物叙事与候选对手，但还没有让 LLM 自由组合武器/护甲数值（这是有意防护），也还没有把生成结果写回剧情或人际关系名单。

## 阶段 2C：可选助战同伴（首次 2v1 多人队伍原型）

大厅现在会读取当前 MVU 的 `人际关系`：若存在人类/人形友好同伴，会出现「多人队伍原型 · 助战同伴」选择条；默认仍是独自上阵的 1v1。

- **候选取舍**：关系类型为 `同伴 / 队友 / 伙伴`，且文本不含宠物/骨犬/驮牛/驮兽/公牛/战犬/动物等关键词。目的是避免把没有对应战斗数据的动物硬套人形模板（宠物/驮兽仍保留在剧情中，只是本原型暂不参战）。
- **同伴落到战斗数据**：`KenshiCombatNpc.companionFromRelation()` 根据关系描述把老兵等较强同伴映射到 tier-2 模板，普通同伴用 tier-1 模板；姓名、种族（沿用玩家种族）、称谓、描述来自关系条目，武器/护甲/属性/技能仍由在线装备快照和本地生成器决定，经过同一 `validate()`。同一关系的生成结果确定可复现。
- **引擎**：`createBattleWithEnemyDef` 新增可选 `opts.allyDef`。`battle.player` / `battle.enemy` 保持兼容，同时新增 `battle.ally` 与完整 `allyDef` 快照。回合顺序为 玩家 → 同伴 → 敌方；同伴使用简单自动策略（概率重击、优先瞄躯干），敌人会在玩家与存活的同伴之间随机选目标（45% 选同伴）。同伴倒下只记录其倒下，不会结束战斗；玩家倒下仍是战败。
- **写回**：胜利/战败/撤离后，玩家伤势照旧写回；若同伴关系条目仍在，会写入可选字段 `人际关系[*].战斗状态 = {健康值, 状态, 最近试炼, 部位}`；`KENSHI_MVU_RULES` 要求后续 AI 尊重它，不能随意删除或改写。原状态不会被就地修改。
- **报告/存档/再战**：战斗记录追加「助战同伴：…」与「同伴状态：…」行；battle 记录保存 `allyDef`，刷新恢复与「再战此对手」都会保持同一名同伴和其快照。战斗页显示第三张卡（玩家/同伴/敌方）。
- **验证**：[tests/combat-ally-test.js](../tests/combat-ally-test.js) 覆盖关系过滤、同伴定义校验、2v1 纯引擎（同伴自动行动、敌方选目标、同伴倒下不结束、胜利）、战斗状态写回、报告与固定种子胜率（入门对手 1v1 95% → 带老兵 100%）；浏览器 UI 冒烟测试也跑通了选择同伴、2v1、写回、再战。

**边界**：这是单同伴 + 单敌人的队伍原型，不是完整组队系统；暂不支持多同伴、多敌人、队友自己的技能选择/治疗/物品、同伴永久死亡或离队好感变化，也没有让 AI 自由生成队友叙事。队友相关 UI 已按可选设计，不影响原来的 1v1 流程。

## 阶段 2D：战后角色交互 · 招揽生成对手

击败试炼场生成的对手（本地程序化或 AI 叙事）后，结果页会出现「角色互动 · 战后招揽」：

- 可选「伸手拉起，收为同伴」或「放对方离开」；只有胜利且对手是生成人物（`enemyDef.generated`）时出现，固定三预设不可招揽。放走或直接返回剧情会错过机会，同一场不能重复招揽。
- 招揽由 `KenshiCombatNpc.recruitDefeatedEnemy(state, battle)` 纯函数完成：不改原状态，在 `人际关系` 追加一项 `{姓名, 关系类型:'同伴', 好感度:35, 描述, 位置:当前地点, 外貌, 想法, 来源:'试炼场招募'}`；回到大厅后该 NPC 会出现在「助战同伴」选择条，选上即可参加下一场 2v1。
- 选择会持久化到 battle 的 `recruitDecision` / `recruitedRelationIndex`，刷新结果页仍显示为已招揽或已放行；同时追加 `generatedBy:'combat-interaction'` 的 `【角色互动 · 试炼后招揽】` 剧情记录与 `variablesAfter` 快照，保证后续 AI 剧情知道新同伴是谁、在哪、怎么加入的。
- 该交互把前面几个阶段串成闭环：**生成 NPC → 击败对手 → 角色互动招揽 → 成为人际关系同伴 → 2v1 助战同伴**。
- 测试：[tests/combat-interaction-test.js](../tests/combat-interaction-test.js) 覆盖胜利招募、重复/战败/预设拒绝、原状态不可变、新同伴进入候选并生成合法 2v1 定义；浏览器 UI 冒烟测试覆盖结果页按钮、故事记录、badge/持久化与下一场助战。

**边界**：目前是单步战后招揽（固定好感 35），没有多轮对话、谈判筹码、阵营/性格拒绝条件、队友永久死亡或离队好感变化。

## 好玩性验证（固定种子模拟，仅工程指标）

测试：[tests/combat-test.js](../tests/combat-test.js)。下表为在线数据+最终调参后，以固定种子 ×120 局（初始流浪者：全属性 1，Iron Club · Rusted Junk，Rag Loincloth）：

| 对手 | 随机乱打 | 瞄准躯干普攻 | 防守蓄势→重击 |
|---|---:|---:|---:|
| 饥饿土匪·灰牙（入门） | 33% / 15.1回合 | 93% / 7.7回合 | 99% / 7.0回合 |
| 沙克剑士·拉格（有挑战） | 0% / 4.0回合 | 3% / 4.0回合 | 33% / 6.4回合 |
| 骨人守卫·MK-7（高难） | 0% / 8.4回合 | 0% / 8.9回合 | 28% / 14.9回合 |

其他开局对照（同一调参）：圣剑（Nodachi · Edge Type 2）对沙克剑士瞄准躯干约 71%、防守蓄势→重击约 93%，对骨人守卫瞄准头部约 55%、防守蓄势→重击约 76%；Son of a Captain 对沙克剑士防守蓄势→重击约 70%；食人族猎人对骨人守卫瞄准头部约 33%、防守蓄势→重击约 63%。说明装备和战术确实影响结果，入门稳定可过，高难需要利用蓄势或更强装备，不是纯随机。

这些数字只证明胜率、回合数和策略选择有差异，**“是否好玩”仍需真人试玩反馈**；尤其入门用随机乱打会拖到 15 回合，UI 默认选择“躯干”以避免这种低效体验。

人工试玩时可对照统计面板：如果几乎每场都只用普通攻击→说明瞄准/重击/防守的收益提示还不够；如果高难对手只有防御蓄势一种解→说明需要增加更多反制与装备差异；如果平均回合 >15→节奏偏慢。把这些观察反馈后再决定下一阶段的具体设计。

## 本轮刻意没做 / 后续

- 完全由 AI 自由组合装备/数值、把生成 NPC 写回剧情世界书与长期人际关系（当前是 3 固定预设 + 5 模板本地生成 + LLM 选模板写叙事的混合适配器）。
- 完整多人队伍：多同伴、多敌人、队友自己的技能选择/治疗/物品、永久死亡/离队/好感变化、NPC 背包经济。
- 多轮对话、交易、偷窃、威胁、比武等更多角色交互。
- 多轮对话/交易/谈判筹码/性格与阵营驱动的入队拒绝条件；当前只有单步的战后招揽生成对手。
- 原版 Kenshi 实时暂停、距离、攻击动作帧、完整武器技能类别、出血/感染/义肢/医疗。
- 完整精确的护甲概率模型与 cut efficiency 转换（见上）。
