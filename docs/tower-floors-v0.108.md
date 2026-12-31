# v0.108：盗贼塔楼层 / 家具绑定与楼层切换（本地原型）

> 应用版本：v0.108
> 关联资料：[shinobi-thieves-data-v0.95.md](shinobi-thieves-data-v0.95.md)、[thieves-guild-v0.100.md](thieves-guild-v0.100.md)、[thieves-npcs-v0.104.md](thieves-npcs-v0.104.md)、[surgeon-service-v0.106.md](surgeon-service-v0.106.md)
> 资料来源：用户资料中的盗贼塔楼层与设施，以及用户对楼层分配方式与交互方式的拍板（2026-12-31）
>
> **v0.110 后续**：楼层/家具绑定已延伸到地点页通用人物列表与 NPC 互动——新增 `KenshiThievesGuild.residentAccess`，塔内人物只在进入盗贼塔且同层时可交谈/观察/询问/偷窃/暗杀/攻击；「当前位置 NPC」只列当前楼层塔内人物并显示楼层/家具/站位，其他楼层人物在「已知行踪」标注楼层；模块升 `thieves-guild-0.4`，世界书升 `user-detailed-v19-tower-floor-access`。详见 [tower-floor-access-v0.110.md](tower-floor-access-v0.110.md)。

## 背景与拍板

v0.95 起数据档案已记录盗贼塔 4 层及每层设施，但 v0.104/v0.106 只把塔内 NPC 作为“整座塔”的常驻小队生成，没有楼层与家具绑定，也没有楼层切换：床、训练、商店、整形服务在任何情况下都在第一层面板上直接可用。

本轮用户要求“接入塔内楼层/家具绑定”，并通过选项确认两项设计口径：

1. **驻塔 NPC 的楼层/家具分配 → 本地原型固定分配**：资料只给楼层与设施，未给原版 NPC 楼层分布。按职责做固定本地映射（小偷头头/忍者商人→第一层桌旁、行会整形师→第二层训练区旁、忍者警卫→各层楼梯口、小偷→轮换桌凳/床铺/露营床），并在 UI、关系字段、世界书与文档中统一标注“本地原型”，不冒充原版。
2. **楼层交互方式 → 新增楼层切换**：塔面板增加楼层导航与“当前楼层”状态；训练只能在第二层、床在第三层、露营床在顶楼；非当前楼层的 NPC/家具不显示。

数量口径沿用“资料优先、不编造”原则：资料明确写出的数量（暗杀人形模型×1、训练模型×2、锁匠训练盒×2、床×3）标 `countBasis: 'reference'`；“几张桌子和凳子”“许多露营床”没有精确数量，取本地原型数量（桌子×2、凳子×4、露营床×6）并标 `countBasis: 'local-prototype'` + `countNote`，UI 显示“（本地原型数量）”。

## 楼层与家具数据（`KenshiShinobiThieves.TOWER.floors[].furniture`）

`TOWER.floors` 在原有 `{level, label, features}` 基础上新增结构化 `furniture` 数组（每项 `{id, name, kind, count, countBasis, skill?, countNote?}`）；原 `features` 文案保留原样供旧测试与提示词读取。

| 层 | label | 原 features | 家具（id / 名称 / kind / 数量 / 依据） |
| --- | --- | --- | --- |
| 1 | 第一层 | 几张桌子和凳子 | `table` 桌子 / `table` / ×2 / local-prototype（注：资料只说“几张桌子和凳子”，未给具体数量；本地原型取桌子×2）；`stool` 凳子 / `stool` / ×4 / local-prototype（注：同上，本地原型取凳子×4） |
| 2 | 第二层 | 暗杀人形模型 ×1；训练模型 ×2；锁匠训练盒 ×2 | `assassination-dummy` 暗杀人形模型 / `training` / ×1 / reference / `skill:'暗杀'`；`training-dummy` 训练模型 / `training` / ×2 / reference / `skill:'近战攻击'`；`lockpick-box` 锁匠训练盒 / `training` / ×2 / reference / `skill:'开锁'` |
| 3 | 第三层 | 床 ×3 | `bed` 床 / `bed` / ×3 / reference |
| 4 | 顶楼 | 许多露营床 | `camp-bed` 露营床 / `camp-bed` / ×6 / local-prototype（注：资料只说“许多露营床”，未给具体数量；本地原型取露营床×6） |

> 训练设施 id 与数量与 v0.100 `KenshiThievesGuild.trainingOptions()` 完全一致（该函数仍从 `TOWER.floors`/训练数据生成，本轮未改其返回值）。

## 服务楼层（`KenshiShinobiThieves.TOWER_PLACEMENT.serviceFloors`，本地原型）

| 服务 | 楼层（level） | 说明 |
| --- | --- | --- |
| 入会（`membership`） | 1 第一层 | 小偷头头在一层桌旁办理；进入盗贼塔默认回到本层 |
| 忍者商人商店（`shop`） | 1 第一层 | 50% 商店面板在（且仅在）第一层可用 |
| 训练设施（`training`） | 2 第二层 | 暗杀人形模型/训练模型/锁匠训练盒 |
| 行会整形师（`surgery`） | 2 第二层 | 在训练区旁；`surgeryView().onFloor` 与 `reshape` 门槛 |
| 床（`bed`） | 3 第三层 | 床×3，会员免费 ×8 |
| 露营床（`campBed`） | 4 顶楼 | 露营床×6（本地原型数量），会员免费 ×4 |

`KenshiThievesGuild.serviceFloors()` 读取 `TOWER_PLACEMENT.serviceFloors`；若某键缺失或指向不存在的楼层，则按数据回退（`training→withKind('training')`、`bed→withKind('bed','床')`、`campBed→withKind('camp-bed')`，其余回退到 1/2/3/4 层）。

## 驻塔人物楼层 / 家具分配（`TOWER_PLACEMENT`，本地原型）

`KenshiShinobiThieves.TOWER_PLACEMENT`：`{ localPrototype: true, note, serviceFloors, stairsSpot: '楼梯口', residents: {...} }`。

| 角色（roleId） | 规则 | 结果 |
| --- | --- | --- |
| `thieves_leader` 小偷头头 | 固定 | 第一层 · 桌子（`table`）· 站位 桌旁 |
| `shinobi_trader` 忍者商人 | 固定 | 第一层 · 桌子（`table`）· 站位 桌旁 |
| `surgeon_guild` 整形外科医生行会 | 固定 | 第二层 · 无家具（`null`）· 家具名称/站位 训练区旁 |
| `thief` 小偷 | 按同角色生成序号对 4 项数组取模轮换 | #0 第一层凳子（凳子上）→ #1 第一层桌子（桌旁）→ #2 第三层床（床边）→ #3 顶楼露营床（露营床边）→ 循环 |
| `ninja_guard` 忍者警卫 | 按同角色生成序号对 4 项数组取模轮换 | #0 第一层楼梯口 → #1 第二层楼梯口 → #2 第三层楼梯口 → #3 顶楼楼梯口（家具 `null`，家具名称/站位 `楼梯口` / `<层>楼梯口`） |

- 生成时按角色独立计数序号（`roleOrdinals`），与 `towerResidentSpecs(data, rng)` 的产出顺序一致；塔内当前编制小偷 3–5、忍者警卫 2–3，因此小偷会占到第三层/顶楼、警卫会覆盖 2–3 层楼梯口（例如恒城确定性生成 5 小偷 + 3 警卫：1 层 6 人、2 层 2 人、3 层 1 人、4 层 1 人）。
- 未在表中列出的角色（理论上的未来扩展）不倒填、不猜测：`floor` 为 `null`，归入当前层的 `unassignedResidents`。
- 关系字段（`js/kenshi-town-dynamics.js` `buildBaseRelation` / `applyPlacementToRelation`）：
  - 顶层可读字段：`楼层`（如 `第一层`）、`家具`（家具名称或站位标签，无家具时的 `楼梯口`/`训练区旁` 也写入）。
  - `本地生成` 元数据：`楼层`（数值 1–4）、`楼层名称`、`家具`（家具 id 或 `null`）、`家具名称`、`站位`、`楼层分配: '本地原型'`。
  - 仅当 `spec.floor !== undefined && spec.floor !== null` 时写入——酒保/杂货店主/警卫/居民/酒吧小队/野外流浪刺客等非塔内人物关系完全不变。
- 常驻小队记录 `城镇动态.小队['tower:<placeId>:static']` 新增 `楼层分布: { "<楼层>": ["<成员编号>", ...] }`（成员编号为 `本地生成.编号`），由 `towerFloorDistribution(state, squadId)` 生成。
- `towerResidentList` / `towerResidents` 视图成员新增：`floor`（数值或 `null`）、`floorLabel`、`furniture`（id 或 `null`）、`furnitureName`、`spot`、`placementLocalPrototype`（`本地生成.楼层分配 === '本地原型'`）。

## 模块与改动

| 文件 | 改动 |
| --- | --- |
| `js/kenshi-shinobi-thieves.js` | `VERSION` `shinobi-thieves-data-0.2` → `0.3`；`TOWER.floors` 每层新增结构化 `furniture`（含 `kind`/`count`/`countBasis`/`countNote`，训练项带 `skill`）；新增并导出 `TOWER_PLACEMENT`（本地原型分配表与服务楼层）。 |
| `js/kenshi-town-dynamics.js` | `VERSION` `town-dynamics-0.4` → `0.5`（schema 仍为 2，纯增量）；`buildBaseRelation` 写入关系 `楼层`/`家具` 与 `本地生成.楼层/楼层名称/家具/家具名称/站位/楼层分配`；新增 `towerFloorData`、`towerFloorLabel`、`towerPlacementFor`、`applyPlacementToRelation`、`towerFloorDistribution`、`backfillTowerFloorPlacement`；`towerResidentSpecs` 为每个 spec 并入 placement；`towerResidentList` 扩字段；`ensureTowerResidents` 新生成分支写小队 `楼层分布` 与成员 `floor`，已有关系分支执行回填并同步 `楼层分布`。 |
| `js/kenshi-thieves-guild.js` | `VERSION` `thieves-guild-0.2` → `0.3`；新增 `floorList`、`serviceFloors`、`floorLabel`、`currentFloor`、`resolveFloorTarget`（内部）、`goFloor`、`resetFloor`、`towerResidentsInState`（内部）、`floorView` 并导出（除 `resolveFloorTarget`/`towerResidentsInState`）；`surgeryView`/`shopView` 增 `onFloor`/`floor`/`currentFloor`；`join`/`reshape`/`sleepInTower`/`trainFacility`/`buyItem`/`sellItem` 增 `reason:'floor'` 门槛。 |
| `js/app.js` | `renderThievesTowerBody` 重写为按当前楼层渲染：楼层导航按钮（每层一个 + 上楼/下楼）、`当前楼层：<label>`、本层设施与家具（本地原型数量后缀）、本层驻塔人物（按层过滤）、按层显示入会/商店/训练/床位/整形表单；`ST.ui.thievesGuild` 新增 `floor` 动作；`ST.ui.hubService('enter')` 进入盗贼塔在 `ensureTowerResidents` 之后调用 `resetFloor`。 |
| `js/kenshi-town-profiles.js` | `BUILDINGS['thieves-tower'].description` 追加 v0.108 四层楼层/服务楼层与本地原型说明。 |
| `js/kenshi-lorebook-rolebook.js` | 版本 `user-detailed-v17-shinobi-surgeon` → `user-detailed-v18-tower-floors`；`建筑-忍者塔` 新增“塔内楼层与家具（已接入，v0.108）”“驻塔人物楼层/家具分配（本地原型，资料未给原版分布）”两段，并在原版/未接入段列出楼层/楼梯脚本、逐层巡逻、原版精确楼层分布、按楼层变化的对话未接入；条目总长 **175724**（原 175217，条目 166、开币 29 条不变）。 |
| `js/kenshi-npc-templates.js` | 两处 `source.version` 同步为 `user-detailed-v18-tower-floors`。 |
| `tests/tower-floors-test.js` | 新增（见“测试”）。 |
| `tests/thieves-guild-test.js`、`tests/surgeon-service-test.js`、`tests/thieves-guild-ui-test.js` | 适配楼层门槛：会员床/训练/整形先 `goFloor`；UI 测试改为按层断言（楼层导航、按层人物/设施、二层训练与整形、三层床、顶楼露营床、回一层商店）。 |
| `tests/town-dynamics-test.js`、`tests/town-binding-test.js`、`tests/thieves-npcs-test.js` | 只更新模块版本断言（`town-dynamics-0.5`）。 |
| `tests/lookup-lore-test.js`、`tests/npc-opening-expansion-test.js` | 世界书版本/总长断言更新，并新增楼层/家具/服务楼层/本地原型分配/未接入项的静态文案断言。 |

## 状态字段

| 位置 | 字段 | 说明 |
| --- | --- | --- |
| `state['盗贼塔']['城镇'][townName]` | `当前楼层` | 数值 1–4；与 `商店` 同级，由 `ensureTowerRecord` 惰性创建；缺失/非法时 `currentFloor` 回退到第一层（旧档兼容）；进入盗贼塔时由 `resetFloor` 设为第一层 |
| 塔内人物关系（顶层） | `楼层`、`家具` | 如 `第一层` / `桌子`；供提示词与 UI 直接读取 |
| 同关系 `本地生成` | `楼层`、`楼层名称`、`家具`、`家具名称`、`站位`、`楼层分配` | `楼层分配` 固定 `'本地原型'`；`家具` 为家具 id 或 `null` |
| 小队 `tower:<placeId>:static` | `楼层分布` | `{ "1": [...编号], "2": [...], "3": [...], "4": [...] }` |
| 通用商店 | 无新字段 | 商店记录结构未变，只增加楼层门槛 |

没有新增顶层 state 字段；`schema` 仍为 2。

## 楼层切换 API（`KenshiThievesGuild`）

- `floorList()`：返回 4 层 `{level, label, features, furniture:[{id,name,kind,count,skill,countBasis,countNote}]}` 的新副本（修改返回值不污染数据）。
- `serviceFloors()`：返回 `{membership, shop, training, bed, campBed, surgery}`（当前数据为 `{1,1,2,3,4,2}`）。
- `floorLabel(level)`：层名映射；未知层返回 `第N层`。
- `currentFloor(state)`：塔外或非塔返回 `null`；塔内读取 `盗贼塔.城镇.<城镇>.当前楼层`，缺失/非法回退到第一层。
- `goFloor(state, target)`：`target` 支持 `'up'|'next'|'上楼'|'上一层'`、`'down'|'prev'|'下楼'|'下一层'`、层数字（1–4）、层名（`第一层`/`第二层`/`第三层`/`顶楼`）。
  - 塔外 → `{ok:false, reason:'not-tower'}`；已在目标层 → `{ok:true, changed:false}`；到达 → `{ok:true, state, changed:true, floor:{level,label}, message}`，写 `当前楼层`。
  - 最顶层继续上楼 / 第一层继续下楼 → `reason:'boundary'`（消息：已经是顶楼/第一层）；不存在的层或不可识别目标 → `reason:'floor'`。
  - 不推进时间、不扣开币、输入 state 不被修改。
- `resetFloor(state)`：进入盗贼塔时调用，把 `当前楼层` 设为第一层（`serviceFloors().membership`）；塔外 `{ok:false, changed:false}`。
- `floorView(state)`：只读视图。塔外 `{ok:false, reason:'not-tower', floors:[], current:null, members:[]}`；塔内返回 `{ok:true, inTower:true, townName, current:{level,label,features,furniture,isCurrent,residents,unassignedResidents}, floors:[...每层同结构], members, serviceFloors, localPrototype:true, localPrototypeNote}`。
- `refresh`/时间相关逻辑未改：楼层切换本身不触发补货/休息/训练结算。

## 楼层门槛矩阵（`reason: 'floor'`）

| 动作 | 函数 | 允许楼层 | 检查顺序 / 备注 |
| --- | --- | --- | --- |
| 入会 | `join` | 第一层 | `not-tower` → `already-member` → `floor` → `cats`；消息“小偷头头在第一层入口；请先到第一层办理入会（当前在…）” |
| 买卖 | `buyItem` / `sellItem` | 第一层 | `not-tower` → `not-member` → `floor` → 原有校验；消息“忍者商人在第一层桌旁；请先到第一层再交易（当前在…）” |
| 训练 | `trainFacility` | 第二层 | `not-tower` → `not-member` → `facility`（无效设施 id 优先报 `facility`）→ `floor` |
| 睡床 | `sleepInTower('床')` | 第三层 | `not-tower` → `not-member` → `bed-type`（未知床型优先报 `bed-type`）→ `floor` → `skeleton-bed` → 休息结算 |
| 睡露营床 | `sleepInTower('露营床')` | 顶楼 | 同上；`floor` 门槛位于 `skeleton-bed` 之前 |
| 整形/改名 | `reshape` | 第二层 | `not-tower` → `not-member` → `no-surgeon` → `floor` → 字段校验 |
| 商店视图 | `shopView` | 第一层 | 不报错，返回 `floor`/`currentFloor`/`onFloor`；未在商店层时 `onFloor:false` |
| 整形视图 | `surgeryView` | 第二层 | 返回 `floor:2`、`currentFloor`、`onFloor`；`ok` 需 `inTower && allied && surgeon && onFloor` |

优先级说明：既有 `not-member`/`bed-type`/`facility`/`no-surgeon` 断言保持原顺序，新 `floor` 门槛插在这些检查之后，避免未入会或参数非法时先提示楼层。

## UI（`renderThievesTowerBody`）

- 顶部显示会员信息（已入会/未入会提示）与 `当前楼层：<label>（进入盗贼塔默认在第一层；上下楼为本地原型，不推进时间）。`
- 楼层导航：四个楼层按钮（`ST.ui.thievesGuild('floor', <level>)`，当前层 `disabled` 且带“（当前）”），非顶层显示“上楼”、非底层显示“下楼”。
- `设施：features.join('；')。家具：名称×数量、…`——`countBasis === 'local-prototype'` 的家具追加“（本地原型数量）”；无家具显示“无”。
- `本层驻塔人物（本地原型楼层/家具分配）：名（关系类型 · 站位）…` 或“本层没有驻塔人物。”——只列出当前层人物；非当前层的 NPC/家具不在本层显示。
- 按当前层决定可用服务：
  - 第一层：非会员显示入会按钮（10,000 开币）；会员显示忍者商人商店（库存/买入/卖出/补货）；
  - 第二层：会员显示训练设施按钮（标题注明“本地简化规则”）与行会整形师对话表单（`#towerSurgeryName` / `#towerSurgeryGender` / `#towerSurgeryLooks`）；非会员显示“行会整形师：<姓名> 在第二层训练区旁；未与忍者小偷结盟时不能获取服务。”；
  - 第三层：会员显示“在床上睡1小时（免费×8）”；
  - 顶楼：会员显示“在露营床上睡1小时（免费×4）”。
- 非会员在其他楼层提示“入会由第一层入口的小偷头头办理；请先回到第一层。”
- footer 写明楼层资料、本地原型数量、服务楼层（本地原型）与驻塔人物分配（本地原型）。
- `ST.ui.thievesGuild('floor', arg)`：调用 `TG.goFloor`；成功（含已在目标层的 `changed:false`）都走 `varMgr.setState`、receipt `盗贼塔.floor`、保存与重绘；失败（`boundary`/`floor`/`not-tower`）只 toast 错误。

## 旧档回填

- 触发：`ensureTowerResidents(state)`（进入盗贼塔、`syncCurrentTown`、`varMgr.setState`）发现已有塔内常驻关系但缺楼层字段时调用 `backfillTowerFloorPlacement(state, data, squadId)`。
- 行为：按关系在 `tower:<placeId>:static` 中的角色序号重新套用 `TOWER_PLACEMENT`，就地写入 `楼层/楼层名称/家具/家具名称/站位/楼层分配` 与顶层 `楼层/家具`，并重算小队 `楼层分布`；**不新增/不删除 NPC**，不改姓名/物品栏/战斗档案。
- 返回：`{ok:true, created:false, changed:true, floorBackfilled:true, ...}`；写入城镇事件“<城镇>：盗贼塔常驻小队已补齐楼层/家具绑定（本地原型，不新增人物）。”；再次调用为 `changed:false, floorBackfilled:false`（幂等）。
- 旧档没有 `当前楼层` 时 `currentFloor` 默认第一层，因此旧存档打开后仍直接在第一层看到入会/商店，保持兼容；进入盗贼塔时 `resetFloor` 也会把楼层归一到第一层。
- 注意：旧档回填产生的事件只在首次补齐时追加一次；新档生成时小队记录已含 `楼层分布`，第二次 `syncCurrentTown` 仍为 no-op。

## 测试

- 新增 `tests/tower-floors-test.js`（84 套之一）：
  - 数据表：4 层 label、家具 id/名称/kind/数量/`countBasis`、模糊项 `countNote`、原 `features` 保留、`TOWER_PLACEMENT`（`localPrototype`、`serviceFloors`、角色规则、引用家具存在于对应层）；
  - `floorList`/`serviceFloors`/`floorLabel` 与副本语义；
  - 塔内生成：每个驻塔关系都有合法楼层与 `楼层分配:'本地原型'`；头头/商人一层桌旁、整形师二层训练区旁、小偷轮换 4 项、警卫各层楼梯口；小队 `楼层分布` 恰覆盖所有成员；`towerResidents` 视图字段；
  - 旧档回填：剥离楼层字段与 `楼层分布` 后调用 `ensureTowerResidents` → `created:false`、`floorBackfilled:true`、人数不变、字段与新鲜生成一致、`楼层分布` 复原、事件记录、输入不可变、第二次 no-op；
  - `floorView`：塔外 `not-tower`；塔内 4 层、当前层默认第一层、一层含头头/商人且不含整形师、二层含整形师、每层居民合计等于驻塔人数；
  - `goFloor`：`up`/`down`/层名/数值/别名、同层 no-op、顶层 `boundary`、底层 `boundary`、不存在/非法目标 `floor`、时间与开币不变、输入不可变、`floorView` 跟随切换；
  - `resetFloor`：无论当前层均回到第一层，重复调用 `changed:false`；
  - 楼层门槛：加入/买卖/训练/床/露营床/整形的 `floor` 拒绝与对应楼层成功、`shopView.onFloor`、`surgeryView.onFloor`、`surgeryView.ok` 组合；
  - 输入 state 不可变与时间/开币不因切层变化。
- 适配的既有测试：`tests/thieves-guild-test.js`（会员床/训练/骨人床先 `goFloor`）、`tests/surgeon-service-test.js`（整形需在二层；`surgeryView.onFloor`）、`tests/thieves-guild-ui-test.js`（楼层 UI、二层训练与整形、三层床、顶楼露营床、回一层商店/买卖/补货）、`tests/town-dynamics-test.js`、`tests/town-binding-test.js`、`tests/thieves-npcs-test.js`（版本号 `town-dynamics-0.5`）、`tests/lookup-lore-test.js`、`tests/npc-opening-expansion-test.js`。
- 全量：**84 套全部通过**（原 83 套 + 新增 1 套）。

## 仍未接入 / 边界

- **原版楼层/楼梯脚本与逐层巡逻**：NPC 不会在楼层间移动或巡逻，不模拟原版楼梯/寻路；楼层只是关系元数据、服务门槛与面板过滤。
- **原版精确楼层分配**：`TOWER_PLACEMENT` 是本地原型规则（用户拍板）；资料未给驻塔 NPC 的原版楼层分布。
- **模糊数量**：桌子×2、凳子×4、露营床×6 为本地原型数量；资料只写“几张桌子和凳子”“许多露营床”。
- **按楼层变化的对话/战斗/敌意**：塔内人物不因楼层改变对话文本、不自动触发战斗；`Shinobi.RELATIONS` 仍未消费。
- **楼层动画/耗时**：切换楼层为即时切换，不推进时间、不扣开币、无动画或原版楼梯耗时。
- **非塔内人物**：酒保/杂货店主/居民/警卫、小偷酒吧小队、野外流浪刺客均不写楼层字段，不受楼层系统影响。
- **塔内人数概率与训练速率**：仍沿用 v0.104/v0.100 的本地原型（小偷 3–5、警卫 2–3；训练 1h、系数 0.5）。
- 其余 P0/P1/P2 余项见 [REMAINING_WORK.md](../REMAINING_WORK.md)。
