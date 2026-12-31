# v0.114：食人族斯卡夫（Cannibal Skav）独立种族数据

> 应用版本：v0.114
> 关联资料：[cannibals-v0.112.md](cannibals-v0.112.md)、[shinobi-thieves-data-v0.95.md](shinobi-thieves-data-v0.95.md)
> 资料来源：用户提供的食人族斯卡夫（Cannibal Skav）Wiki 种族页（2027-01-01）

## 背景

v0.112 首次接入食人族时，用户只贴出食人族（种族）页与干瘦食人族角色页；干瘦食人族所属的「食人族斯卡夫」只有种族名，没有独立种族页。当时在 `KenshiCannibals.RACES['食人族斯卡夫']` 与 `KenshiCombatData.RACES['食人族斯卡夫']` 中临时沿用食人族身体数据（标记 `localPrototype: true, bodyFrom: '食人族'`），并在文档、世界书与测试中标注为本地原型。

本轮用户补充了「食人族斯卡夫（Cannibal Skav）」Wiki 种族页，是干瘦食人族独有的种族。据此把占位数据替换为完整资料，移除本地原型标记，干瘦食人族进入战斗后使用斯卡夫自己的部位生命。

## 种族数据（资料）

| 项目 | 食人族斯卡夫（Cannibal Skav） |
| --- | --- |
| 所属 | 食人族派系；干瘦食人族独有（「这些派系包含该种族的角色：食人族」） |
| 开局 | 玩家不能在开局中选择该种族 |
| 特殊招募 | 没有任何特殊招募角色属于这个种族 |
| 最大奔跑速度 | `{[70 + (120 − 70) × 奔跑 / 100] × 2.237 / 10}` 英里/小时；奔跑 0 级 **15.659**、100 级 **26.844** |
| 饥饿率 | 0.6x |
| 视距 | 1 |
| 战斗移动速度 | 1 |
| 血量 / 流血 / 恢复 | 75~150 / 1x / 1x |
| 天气免疫 | 免疫：酸；不免疫：燃烧、沙尘暴、毒气 |
| 装备槽 | 铠甲、裤子、头盔、衬衫、靴子（任意种类装备） |
| 经验 | 加成：烹饪 +20%；减益：耕作（资料未给倍率） |
| 细节 | 与其他食人族相比，它们的身体要小得多 |

身体部位（资料表）：

| 身体部位 | 总生命值 | 相对受击率 | 断肢种类 |
| --- | --- | --- | --- |
| 头部 | 100 | 80 | — |
| 胸部 | 80 | 140 | — |
| 腹部 | 80 | 140 | — |
| 右臂 | 80 | 40 | 食人族斯卡夫的右臂残肢 |
| 左臂 | 80 | 80 | 食人族斯卡夫的左臂残肢 |
| 右腿 | 80 | 80 | 食人族斯卡夫的右腿残肢 |
| 左腿 | 80 | 80 | 食人族斯卡夫的左腿残肢 |

本地顺序为 头部 / 躯干 / 腹部 / 左臂 / 右臂 / 左腿 / 右腿，对应 `limbHp: [100, 80, 80, 80, 80, 80, 80]`，`hitWeights: { 头部: 80, 躯干: 140, 腹部: 140, 左臂: 80, 右臂: 40, 左腿: 80, 右腿: 80 }`（与食人族同一受击权重行，仅部位生命不同）。

## 代码改动

### `js/kenshi-cannibals.js`（`cannibals-data-0.1` → `cannibals-data-0.2`）

- 文件头资料来源补充「食人族斯卡夫（Cannibal Skav）race page (v0.114)」。
- `RACES['食人族斯卡夫']` 改为完整资料：
  - `englishName: 'Cannibal Skav'`（原占位误用角色英文名 `Scrawny Cannibal`）、`exclusiveTo: '干瘦食人族'`、`playable: false`、`specialRecruit: false`；
  - `speedMph: { formula, run0: 15.659, run100: 26.844 }`、`hungerRate: '0.6x'`、`sightMultiplier: '1'`、`combatMoveSpeed: 1`；
  - `health: { bloodMin: 75, bloodMax: 150, bleedRate: '1x', healRate: '1x' }`；
  - `limbHp: [100, 80, 80, 80, 80, 80, 80]`、`hitWeights` 同食人族、7 项 `bodyParts`（含斯卡夫残肢名）；
  - `weather: { immune: ['酸'], notImmune: ['燃烧', '沙尘暴', '毒气'], note }`（资料原文为「酸」，与食人族页的酸性地面/酸雨/在酸液中游泳同属酸类；仅记录，本地未接入天气系统）；
  - `equipmentSlots`、`xp`（烹饪 +20%、耕作减益）、`detail`、`cutLimbNote`；
  - 移除 `localPrototype: true` 与 `bodyFrom: '食人族'`。
- 其余派系/角色/据点编制数据不变（食人族角色 `scrawny_cannibal.race` 仍为 `食人族斯卡夫`）。

### `js/kenshi-combat-data.js`（`combat-prototype-0.4-cannibal-race` → `combat-prototype-0.5-cannibal-skav-race`）

- `DATA.races['食人族斯卡夫']`：`limbHp` 由 `[100 × 7]` 改为 `[100, 80, 80, 80, 80, 80, 80]`；`weights` / `hitWeights` 保持 `[80, 140, 140, 80, 40, 80, 80]`；移除 `localPrototype` / `bodyFrom`。
- `DATA.source.cannibalRaces` 更新来源说明（加入斯卡夫种族页，`skav` 字段记录部位生命与受击权重）。
- `js/kenshi-combat.js` 本就按 `Data.getRace(def.race).limbHp` 初始化敌人部位生命，因此干瘦食人族（`scrawny_cannibal` → 种族 `食人族斯卡夫`）进入战斗后自动使用新生命值，无需改战斗引擎。
- 两个食人族种族仍不在 `KENSHI_PLAYABLE_RACES`，角色创建界面不变。

### 世界书

- `势力格局-食人族`（id 1010）v0.112 段落中干瘦食人族的本地原型说明替换为斯卡夫完整种族数据（Cannibal Skav、头部 100 / 其余 80、受击权重、速度公式与 0/100 级数值、饥饿 0.6x、视距/战斗移动、血量 75~150、流血/恢复、免疫酸、不免疫燃烧/沙尘暴/毒气、烹饪 +20%、耕作减益、身体更小、不可开局、无特殊招募）。
- 版本 `user-detailed-v20-cannibals` → `user-detailed-v21-cannibal-skav-race`，总长 **177183**（原 176957；条目 166、开币 30 条不变）。
- `js/kenshi-npc-templates.js` 两处 `source.version` 同步为 `user-detailed-v21-cannibal-skav-race`。

## 测试

- `tests/cannibals-test.js`：
  - 数据模块版本改为 `cannibals-data-0.2`；新增斯卡夫档案断言（英文名、`exclusiveTo`、不可开局/无特殊招募、`limbHp`、7 项 `bodyParts` 的 HP/受击/残肢、速度公式与 15.659/26.844、饥饿 0.6x、视距/战斗移动、血量 75~150、天气免疫与不免疫、装备槽、经验、`detail`、不再含 `localPrototype`/`bodyFrom`）。
  - 战斗数据版本改为 `combat-prototype-0.5-cannibal-skav-race`；断言斯卡夫 `limbHp: [100,80,80,80,80,80,80]`、`weights` 与 `hitWeights`、来源记录 `skav`；并用 `Combat.createBattleWithEnemyDef` 让一个干瘦食人族战斗档案实际进入战斗，断言敌方 `头部 100`、其余六部位 `80`。
- `tests/equipment-expansion-test.js`、`tests/turn-based-speed-hit-test.js`：战斗数据版本字符串同步。
- `tests/lookup-lore-test.js`：世界书版本 `user-detailed-v21-cannibal-skav-race`、总长 177183、`势力格局-食人族` 新文案断言（并断言旧“无独立种族页/沿用食人族身体数据”字样已移除）。
- `tests/npc-opening-expansion-test.js`：两处 `source.version` 同步。
- 全量 **86 套通过**（未新增测试文件）。

## 仍未接入 / 边界

- 种族速度公式、饥饿率 0.6x、视距、战斗移动速度、血量 75~150、流血/恢复、天气免疫、经验倍率（烹饪 +20%、耕作减益）仍只在档案中记录，未接入本地移动/饥饿/天气/经验系统。
- 分种族残肢（食人族斯卡夫的右/左臂残肢、右/左腿残肢）只录入数据，本地断肢没有分种族残肢物品。
- 食人族行为（攻击路人、绑架、囚笼、烹饪坑处决、干瘦食人族就近囚禁规则）、野外小队与大力士罐头人事件仍未接入（沿用 v0.112 边界）。
- 其余 P0/P1/P2 余项见 [REMAINING_WORK.md](../REMAINING_WORK.md)。
