# v0.106：行会整形师接入 —— 盗贼塔免费整形、改变性别与改名

> 应用版本：v0.106
> 关联资料：[shinobi-thieves-data-v0.95.md](shinobi-thieves-data-v0.95.md)、[thieves-guild-v0.100.md](thieves-guild-v0.100.md)、[thieves-npcs-v0.104.md](thieves-npcs-v0.104.md)、[tower-floors-v0.108.md](tower-floors-v0.108.md)
> 资料来源：用户提供的 Guild Plastic Surgeon（行会整形师）详细数据与规则（2026-12-31）
> **v0.108 后续**：塔内新增楼层切换后，行会整形师被分配在第二层训练区旁（本地原型）；会员需先到第二层再与他对话，`reshape` 新增 `floor` 门槛（在第二层之前调用返回 `reason:'floor'`），`surgeryView` 新增 `onFloor`/`floor:2`/`currentFloor` 且 `ok` 需在第二层。其余服务规则不变，详见 [tower-floors-v0.108.md](tower-floors-v0.108.md)。

## 背景与规则

上一版（v0.104）已把整形外科医生行会作为盗贼塔常驻 NPC 生成，但服务标注“未接入”。本轮用户给出该角色的完整数据与服务规则：

1. **身份**：整形外科医生行会（行会整形师，英文 Guild Plastic Surgeon）是忍者小偷派系的一般角色，待在盗贼塔内。
2. **服务条件**：玩家与忍者小偷结盟后可以在塔内与他对话；未结盟或不在塔内不能使用。
3. **服务内容**：**免费整形和改名**；**改造范围是外貌和性别**。改名为同一免费服务的一部分。
4. **角色数据**：按下表录入；资料未给的内容继续明确标注为本地适配。

### 行会整形师资料（用户提供）

| 项目 | 资料值 | 本地位移/说明 |
| --- | --- | --- |
| 英文名 | Guild Plastic Surgeon | 角色标题使用“行会整形师”，所属身份仍为 `surgeon_guild`（整形外科医生行会） |
| 派系 / 类型 | 忍者小偷 / `OT_ADVENTURER` | `SURGEON.fcsType = 'OT_ADVENTURER'`；角色分类仍为 `service`，不带 `merchantType` |
| 种族 | 绿原之子、焦土之子、蜂巢族王子、蜂巢族工蜂、蜂巢族兵蜂 | 与旧 `RACE_WEIGHTS` 的 5 个种族一致；塔内生成仍按 `RACE_WEIGHTS` 加权 |
| 性别 | 50% 为女 | 普通关系生成时按 50/50 掷 `男`/`女`；profile 优先使用关系上已明示的性别 |
| 基本属性 | 力量 20±3、韧性 20±3、灵巧性 50±3、知觉 1±3 | 本引擎 schema 用 `敏捷` 对应“灵巧性”、`感知` 对应“知觉”；`1±3` 夹到 `[1,4]`；`智力`/`魅力` 资料未给，沿用模板本地回退值 3 |
| 战斗技能 | 近战攻击 15±3、近战防御 40±3、躲闪 1±3、武术 1±3 | 范围 `[12,18]`、`[37,43]`、`[1,4]`、`[1,4]` |
| 武器技能 | 武士刀 20±3、其余 1±3 | `武士刀 [17,23]`，其他 `[1,4]` |
| 远程技能 | 炮塔/十字弩/精准射击 1±3 | `[1,4]`；远程战斗本身仍未接入 |
| 隐秘技能 | 潜行 60±3、撬锁 1±3、偷窃 60±3、暗杀 1 | “撬锁”在 schema 中为 `开锁`；`潜行/偷窃 [57,63]`，`暗杀` 固定 1 |
| 运动技能 | 奔跑 70±3、游泳 1±3 | `奔跑 [67,73]`、`游泳 [1,4]` |
| 科学技能 | 战地医生 15±3、工程师 1±3、机器人学 1±3、科学 1.2 | `战地医生 [12,18]`；`科学 1.2` 按整数 schema 取 1 |
| 贸易技能 | 武器工匠 1±3、盔甲工匠 1±3、十字弩工匠 1、劳动 1、耕作 1.2、烹饪 1.2 | `武器工匠/盔甲工匠 [1,4]`；其余固定 1 |
| 装备 | 武器制造者 古人；近战武器 忍者之刃 | 资料只给制造者。本地在 `Ancient` 制造的 3 档忍者之刃（中级救助/旧改装刀/改装刀）中等概率选取，与 `bar_bounty_hunter` 模板同一约定 |
| 护甲品质 | [赝品]（15% 概率为 [标准]） | 本地 `赝品 = shoddy`、`标准 = standard`；每个有品级的护甲件独立判定。本地快照中只有忍者面具有这两档，其余为无品级固定件 |
| 头盔/衬衫/铠甲/裤子 | 忍者面具 / 武术家绑带、圆翻领衬衫 / 忍者军用衬衫 / 忍者裤 | 五件全部写入 `armors`；两件衬衫都按资料列出 |
| 物品栏 | 基础急救包 ×1 | 关系 `物品栏: ['基础急救包:1']`，profile `inventory` 同值 |

> 本地适配原则：资料未给原版概率、品级分布、智力/魅力、武器具体档位时，不编造“原版”数值；以上取值均写明为本地规则。

## 模块与改动

| 文件 | 改动 |
| --- | --- |
| `js/kenshi-shinobi-thieves.js` | `VERSION` `shinobi-thieves-data-0.1` → `shinobi-thieves-data-0.2`；新增并导出 `SURGEON` 数据（种族、性别概率、属性/技能范围、装备、物品栏、服务范围与本地适配注记）。 |
| `js/kenshi-npc-roles.js` | `VERSION` `npc-roles-0.3` → `npc-roles-0.4`；`surgeon_guild` 别名加入 `行会整形师`、`Guild Plastic Surgeon`、`guild plastic surgeon`；仍无 `merchantType`，不走通用商人交易。 |
| `js/kenshi-combat-npc.js` | `VERSION` `npc-generator-0.1` → `npc-generator-0.2`；新增对 `KenshiShinobiThieves` 的只读依赖；新增 `GUILD_SURGEON_TEMPLATE: 'guild-plastic-surgeon-v1'`、`profileFromGuildSurgeon(relation, index)` 并导出。`profileFromRelation` 与 `ensureRelationProfiles` 对 `类型 === 'surgeon_guild'` 的关系使用该模板；旧档中缺失或非本模板的已存档案会被重建。 |
| `js/kenshi-thieves-guild.js` | `VERSION` `thieves-guild-0.1` → `thieves-guild-0.2`；新增 `surgeonRelation(state)`、`surgeryView(state)`、`reshape(state, changes)`，导出 `NAME_MAX:24`、`APPEARANCE_MAX:200`。头注释更新，不再写“整形服务未接入”。 |
| `js/kenshi-town-dynamics.js` | `VERSION` `town-dynamics-0.3` → `town-dynamics-0.4`；塔内行会整形师的 `描述`/`想法` 改为服务已接入口径；生成 `整形外科医生行会` 时把 `SURGEON.inventory` 写入关系 `物品栏`。schema 仍为 v2，无新状态字段。 |
| `js/app.js` | `renderThievesTowerBody` 会员区新增“与<姓名>（行会整形师）对话”表单（新姓名/性别/外貌输入与提交按钮）；`ST.ui.thievesGuild` 新增 `reshape` 动作（从表单或对象参数取值）；`hubService('enter')` 进入盗贼塔时额外调用 `KenshiTownDynamics.ensureTowerResidents`，保证旧档/无城镇动态状态也生成塔内人物；footer 文案更新。 |
| `js/kenshi-town-profiles.js` | `thieves-tower` 建筑描述追加 v0.106 免费整形/改名（改造范围仅外貌与性别，另可改名）。 |
| `js/kenshi-lorebook-rolebook.js` | 版本 `user-detailed-v17-shinobi-surgeon`（原 v16）；`建筑-忍者塔` 条目改写整形外科医生行会段（服务条件、免费范围、本地原型边界、角色资料）；条目总长 **175217**（原 174839），条目数仍 166，开币条目仍 29。 |
| `tests/surgeon-service-test.js` | 新增：数据/角色别名、行会整形师 profile（属性/技能范围、装备、物品栏、旧档重建）、15% 护甲升档与 50% 女性抽样、服务门槛与免费改名/整形。 |
| `tests/thieves-guild-ui-test.js` | 新增会员表单与 `ST.ui.thievesGuild('reshape')` 的真实 DOM 交互断言；更新原“服务未接入”文案断言。 |
| `tests/npc-roles-test.js`、`tests/town-dynamics-test.js`、`tests/town-binding-test.js`、`tests/thieves-npcs-test.js` | 只更新模块版本断言（`npc-roles-0.4`、`town-dynamics-0.4`）。 |
| `tests/lookup-lore-test.js`、`tests/npc-opening-expansion-test.js`、`js/kenshi-npc-templates.js` | 世界书版本字符串更新为 `user-detailed-v17-shinobi-surgeon`；总长断言更新为 175217；`建筑-忍者塔` 断言改为“已接入 + 范围 + 资料”。 |

## 行会整形师 NPC 档案

- 生成时机：沿用 v0.104——进入盗贼塔时（`ensureTowerResidents` / `syncCurrentTown` / `app.js` 进入建筑）生成，`tower:<placeId>:static` 小队、`building` 绑定 `thieves-tower`、不刷新、离开保留、旧档首次进入补生成。
- 关系字段：`类型: 'surgeon_guild'`、`关系类型: '整形外科医生行会'`、`派系: '忍者小偷'`、`种族` ∈ 5 个资料种族、`性别` 男/女、`物品栏: ['基础急救包:1']`；仍**不**建 `交易档案`，`KenshiMerchants.identifyMerchant` 返回 `null`，没有通用“交易”按钮。
- `战斗档案`：`N.validate` 通过；`profileSource: 'user-shinobi-surgeon'`、`stationedTemplate: 'guild-plastic-surgeon-v1'`、`templateTitle: '行会整形师'`、`threat: 2`（本地展示分级，非资料值）、`gender` 与关系一致、`race` 与关系一致。
- 旧档修复：`KenshiCombatNpc.ensureRelationProfiles` 若发现 `surgeon_guild` 关系没有 `战斗档案`，或 `stationedTemplate` 不是 `guild-plastic-surgeon-v1`，会按 `SURGEON` 重建；`app.js` 的 `varMgr.setState` 每次都会走这一步，所以旧档读入即升级。

## 服务规则

入口：`KenshiThievesGuild.surgeryView(state)` 与 `KenshiThievesGuild.reshape(state, changes)`；UI 只给会员显示表单。

- **门槛**（按顺序）：
  1. 当前必须在盗贼塔建筑内（`场景状态.当前建筑` 解析为 `kind === 'thieves-guild'` 且有塔城镇），否则 `reason: 'not-tower'`；
  2. 必须已入会：`任务与声望.帮派会员.忍者小偷.加入 === true`，否则 `reason: 'not-member'`。源码注释与文档把“结盟”对应当前项目的会员/结盟模型（`join` 同时把 `阵营声望.忍者小偷` 写为崇敬 100）；只有声望没有会员字段仍拒绝；
  3. 塔内必须已有 `类型 === 'surgeon_guild'` 的行会整形师（本地生成 `种类` 为 `tower` 或旧式无 `本地生成` 的该类型关系），否则 `reason: 'no-surgeon'`。
- **可改字段**：
  - `姓名`（`角色信息.姓名`）：去首尾/合并空白后不能为空；最多 24 个字符（与角色创建一致）。
  - `性别`（`角色信息.性别`）：只接受 `男` 或 `女`。
  - `外貌`（`角色详情.当前外貌`）：字符串，最多 200 个字符（本地输入上限）；缺 `角色详情` 时惰性创建；允许清空。
  - 没有改动的字段不会出现在 `changed` 中；全部没变返回 `no-change`；任何校验失败整次请求不落地（不部分生效）。
- **费用与时间**：免费。不扣开币、不推进游戏时间（资料只说免费，没有给耗时；本地明确为原型规则）。
- **绝不改动**：种族、年龄、属性与技能、物品栏、装备、人际关系、塔内 NPC、其他状态字段。成功返回 `{ ok:true, state, changed:['姓名'|'性别'|'外貌'], free:true, message }`，输入 state 不被修改。
- **改名生效范围**：`角色信息.姓名` 是 AI 提示词/角色面板/游戏内称谓读取的来源；下次生成立即使用新姓名。`角色详情.当前外貌` 与 `角色信息.性别` 同样随 `stat_data` 进入叙事上下文。
- **UI**：`ST.ui.thievesGuild('reshape')` 从 `#towerSurgeryName` / `#towerSurgeryGender` / `#towerSurgeryLooks` 读取表单（也接受对象参数）；成功后 `varMgr.setState`、写 receipt、保存会话、`renderAll()`，面板回填新值。安全路径：非会员不渲染表单；会员但塔内无行会整形师时只显示“尚未生成”；错误通过 toast 示出。

## 测试

- 新增 `tests/surgeon-service-test.js`：
  - `SURGEON` 数据核对（版本、种族、50% 女性、属性/技能范围、古人制造的 3 档忍者之刃、护甲品质 base/upgrade/15%、五件防具、基础急救包×1）；
  - 塔内行会整形师 canonical profile（属性/技能落在资料范围，智力/魅力=3，武器为三档之一，护甲含忍者面具赝品/标准，物品栏，验证通过，幂等，旧档缺失/旧模板重建）；
  - 400 个确定性样本：标准面具比例约 15%，女性比例约 50%，未指定种族时能覆盖 ≥4 个资料种族；
  - 服务门槛（塔外/错误建筑/未入会/只有声望无会员/无医生）；
  - 整形 + 改名（只改姓名/性别/外貌，不扣费、不推进时间、不动种族/年龄/属性/人际关系，部分修改、no-op、空名、超长姓名、无效性别、超长外貌、24/200 边界）。
- 更新 `tests/thieves-guild-ui-test.js`：未入会无表单；入会后显示当前身份与表单；真实修改 `#towerSurgeryName` / `#towerSurgeryGender` / `#towerSurgeryLooks` 后点击 handler，断言状态、费用、时间、面板回填；确认旧“未接入”字样消失。
- 全量：**83 套全部通过**（原 82 套 + 新增 1 套）。

## 仍未接入 / 边界

- **原版外貌贴图/角色外观系统**：本游戏没有贴图/立绘，外貌仍是文字字段 `角色详情.当前外貌`；整形不改变任何图像，只改叙事用文字。
- **原版耗时/动画/对话树**：资料只说“免费”，没有提供对话分支或耗时；当前为单次表单 + 本地即时生效，不推进时间。没有独立对话脚本系统。
- **其他改造**：种族、年龄、属性、技能、肢体/假体、装备外观都不在改造范围；没有“整容失败/感染”等原版可能机制（资料未给，未编造）。
- **行会整形师的其他互动**：不参与战斗敌意/自动对话；仍无通用交易档案；其 `战斗档案` 只用于本地战斗/检定，非服务条件。
- **原版装备品级分布**：武器在 3 个 `Ancient` 档位间等概率；护甲 15% 升档按每个有品级件独立判定；资料未给更细分布，属本地适配。
- **`Shinobi.RELATIONS`**、原版人数/概率、逐城覆盖数据等 P0/P1 余项仍未接入，见 [REMAINING_WORK.md](../REMAINING_WORK.md)。
