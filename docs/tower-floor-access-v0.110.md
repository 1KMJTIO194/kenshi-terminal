# v0.110：塔内人物楼层互动门槛与人物列表（本地原型）

> 应用版本：v0.110
> 关联资料：[tower-floors-v0.108.md](tower-floors-v0.108.md)、[thieves-guild-v0.100.md](thieves-guild-v0.100.md)、[thieves-npcs-v0.104.md](thieves-npcs-v0.104.md)、[surgeon-service-v0.106.md](surgeon-service-v0.106.md)
> 资料来源：v0.108 已拍板的“本地原型固定分配 + 新增楼层切换”，以及用户继续要求“继续接入塔内楼层和家具绑定”

## 背景

v0.108 把盗贼塔面板、服务动作与驻塔人物关系绑定到了楼层与家具，但绑定只覆盖塔面板本身：

- 地点页通用人物列表（`renderLocation` 的「当前位置 NPC」）仍把塔内人物当成普通同城镇 NPC——玩家站在恒城街上（尚未进入盗贼塔）或站在第一层时，塔内全部楼层的 NPC 都会出现在当前地点；人物卡不显示楼层/家具/站位。
- 交谈、观察、询问去向、偷窃、暗杀、攻击等通用 NPC 互动没有楼层检查：可以在街上或隔层对行会整形师、小偷头头等直接发起操作；`attemptLocalStealth` 选择目标时也一样。
- 「已知行踪」只显示 `恒城 · 盗贼塔`，不区分楼层。

本轮把同一套楼层/家具绑定继续接到通用人物列表与 NPC 互动上，作为 v0.108 的延续；不引入新数据、不冒充原版。

## 本轮改动

### 1. 新增 `KenshiThievesGuild.residentAccess(state, relation)`（v0.110）

`js/kenshi-thieves-guild.js` 版本 `thieves-guild-0.3` → `thieves-guild-0.4`，新增并导出：

- 内部 `residentMeta(relation)`：仅当关系 `本地生成.种类 === 'tower'` 时返回
  `{ floor（合法楼层数或 null）, floorLabel, furniture（家具 id 或 null）, furnitureName, spot, placementLocalPrototype }`；缺楼层字段的旧档/未知角色返回 `floor: null`。
- 内部 `residentSpotText(meta)`：拼接“楼层 + 站位”，如头头 `第一层桌旁`、整形师 `第二层训练区旁`；警卫的站位本身已以楼层名开头时直接使用 `第一层楼梯口`，避免重复。
- **`residentAccess(state, relation)`**（只读，不修改输入）：
  - 非塔内人物 → `{ ok: true, resident: false, reason: null, message: '' }`（镇上酒保/居民/酒吧小队/野外刺客等完全不受影响）。
  - 塔内人物：
    - 不在盗贼塔建筑内 → `{ ok:false, resident:true, reason:'not-tower', inTower:false, currentFloor:null, message:'<姓名>在盗贼塔<楼层站位>（本地原型楼层/家具分配）；请先进入盗贼塔。' }`。
    - 在塔内但不在人物所在楼层 → `{ ok:false, reason:'floor', currentFloor, currentFloorLabel, message:'<姓名>在盗贼塔<楼层站位>（本地原型楼层/家具分配）；请先到<楼层>再与他互动（当前在<当前层>）。' }`。
    - 在塔内且同层 → `{ ok:true, reason:null, message:'' }`。
    - 没有楼层字段的塔内人物（旧档未回填或未知角色）→ 不拦截（`ok:true, floor:null`），进入盗贼塔时仍会由 `ensureTowerResidents` 回填。
  - 返回对象同时带 `floor / floorLabel / furniture / furnitureName / spot / placementLocalPrototype / currentFloor / currentFloorLabel / inTower`，供 UI 展示。

### 2. 地点页人物列表（`js/app.js`）

- 新增模块内辅助 `towerResidentAccess(state, rel)`：调用 `KenshiThievesGuild.residentAccess`，模块未加载时返回 `null`（不改变孤立测试的旧行为）。
- **「当前位置 NPC」过滤**：先按原有 `npcLocationMatches` 匹配位置，再要求 `residentAccess(r).ok` 为真；即只有进入盗贼塔且在当前楼层的塔内人物才会列为当前地点 NPC。塔外（在城镇里但未进塔）或位于其他楼层的塔内人物不再出现在当前地点列表。
- **人物卡新增一行**：`楼层 / 家具：<楼层> · <家具> · <站位>（本地原型）`；站位已含楼层名（警卫）时显示 `第一层楼梯口（本地原型）`；无家具时跳过家具名（整形师显示 `第二层 · 训练区旁（本地原型）`）。
- **「已知行踪」**：塔内人物的位置后追加楼层，如 `恒城 · 盗贼塔 · 第二层`，方便玩家知道该上哪一层找人。
- **互动拦截**：
  - `ST.ui.locationNpcAction(index, kind)`（`talk` / `observe` / `ask` / `steal` / `assassinate`）：在读取人物后先执行 `residentAccess`，不通过则 toast 提示并直接返回——不切换视图、不填行动输入框、不掷潜行骰、不修改状态。
  - `ST.ui.attackLocationNpc(index)`：非动物人物在进入战斗前检查 `residentAccess`，不通过则 toast 提示并返回——不启动战斗。
  - `ST.ui.attemptLocalStealth()`：选择“当前目标”时同样跳过 `residentAccess` 不通过的人物，避免隔空对非当前楼层塔内人物做潜行检定。
- 塔面板本身（`renderThievesTowerBody`）与 `ST.ui.thievesGuild` 未改动，仍按 v0.108 的楼层视图渲染。

### 3. 数据与文案

| 文件 | 改动 |
| --- | --- |
| `js/kenshi-thieves-guild.js` | `VERSION` `thieves-guild-0.3` → `0.4`；新增 `residentMeta`、`residentSpotText`（内部）与导出 `residentAccess`。 |
| `js/app.js` | 新增 `towerResidentAccess` 辅助；人物列表过滤、人物卡楼层/家具行、已知行踪楼层、互动拦截、潜行目标过滤。 |
| `js/kenshi-town-profiles.js` | `thieves-tower` 建筑描述追加 v0.110 人物列表与同层互动门槛说明。 |
| `js/kenshi-lorebook-rolebook.js` | 版本 `user-detailed-v18-tower-floors` → `user-detailed-v19-tower-floor-access`；`建筑-忍者塔` 在“驻塔人物楼层/家具分配”段追加同层互动与人物列表说明；条目总长 **175847**（原 175724，条目 166、开币 29 条不变）。 |
| `js/kenshi-npc-templates.js` | 两处 `source.version` 同步为 `user-detailed-v19-tower-floor-access`。 |
| `tests/tower-floors-test.js` | 模块版本改 `thieves-guild-0.4`；新增第 9 节 `residentAccess` 覆盖。 |
| `tests/thieves-guild-ui-test.js` | 新增地点页人物列表/人物卡/已知行踪与同层/跨层互动拦截的 DOM 断言。 |
| `tests/lookup-lore-test.js`、`tests/npc-opening-expansion-test.js` | 世界书版本/总长与新文案断言。 |

## 行为矩阵

| 玩家位置 | 目标 | 是否列为「当前位置 NPC」 | 人物卡 / 已知行踪 | 交谈/观察/询问/偷窃/暗杀/攻击 |
| --- | --- | --- | --- | --- |
| 城镇里，未进入盗贼塔 | 任意塔内人物 | 否 | 已知行踪：`恒城 · 盗贼塔 · <楼层>` | `not-tower` 拦截 |
| 塔内，与该人物同层 | 该层塔内人物 | 是 | 人物卡显示 `楼层 / 家具：…（本地原型）` | 允许（潜行/攻击公式不变） |
| 塔内，不同层 | 其他层塔内人物 | 否 | 已知行踪：`恒城 · 盗贼塔 · <楼层>` | `floor` 拦截 |
| 任意位置 | 非塔内人物（酒保/居民/酒吧小队/野外刺客等） | 与原逻辑一致 | 不变 | 不受影响 |

## 界面示例（恒城，塔内）

- 第一层：人物卡显示 `小偷头头` / `楼层 / 家具：第一层 · 桌子 · 桌旁（本地原型）`，`忍者商人` 同为第一层桌旁；行会整形师不在「当前位置 NPC」中，只在「已知行踪」显示 `恒城 · 盗贼塔 · 第二层`。
- 第二层：行会整形师出现在「当前位置 NPC」，人物卡为 `楼层 / 家具：第二层 · 训练区旁（本地原型）`；第一层的小偷头头与商人转入「已知行踪」，带 `· 第一层`。
- 同层交谈会通过原有 `fillAction` 把 `与<姓名>交谈` 填入剧情输入框；跨层/塔外交谈只弹出错误提示，输入框与状态不变。

## 测试

- `tests/tower-floors-test.js` 第 9 节：
  - 非塔内人物 `residentAccess` 恒为 `ok:true, resident:false`；
  - 塔外 → `not-tower`，消息包含 `盗贼塔第一层桌旁` / `盗贼塔第二层训练区旁` 与“请先进入盗贼塔”；
  - 塔内同层 → `ok:true` 且返回楼层/家具/站位与 `currentFloor/currentFloorLabel/placementLocalPrototype`；
  - 跨层 → `reason:'floor'`，消息含人物所在层与“当前在…”；警卫消息不重复楼层名；
  - 小偷按轮换楼层逐层可访问、在其他层被拦截；
  - 无楼层字段的旧档人物不被拦截；`residentAccess` 不修改输入。
- `tests/thieves-guild-ui-test.js`：
  - 一层：人物卡出现 `楼层 / 家具第一层 · 桌子 · 桌旁（本地原型）`，`楼层 / 家具` 行数等于一层塔内人物数，整形师不在当前列表（已知行踪含 `恒城 · 盗贼塔 · 第二层`）；对整形师执行 `talk` 与 `attackLocationNpc` 均被拦截（输入框为空、时间不变、仍在盗贼塔）。
  - 二层：整形师人物卡为 `第二层 · 训练区旁（本地原型）`，头头人物卡消失、其行踪显示 `恒城 · 盗贼塔 · 第一层`；对头头 `talk` 被拦截。
  - 回到一层后与头头同层交谈成功，输入框填入 `与<姓名>交谈`。
- `tests/lookup-lore-test.js`：世界书版本 `user-detailed-v19-tower-floor-access`、总长 175847、新增段落片段断言；`tests/npc-opening-expansion-test.js` 两处模板版本同步。
- 全量：**84 套全部通过**（本轮未新增测试文件）。

## 仍未接入 / 边界

- **原版楼层/楼梯脚本与逐层巡逻**：NPC 不移动、不巡逻；本次只是把已有的本地原型楼层分配用于列表过滤与互动门槛。
- **原版精确楼层分配**：人物楼层仍来自 v0.108 的 `TOWER_PLACEMENT` 本地原型；资料未给原版分布。
- **按楼层变化的对话/战斗**：同层互动的文本、公式、战斗流程与之前完全一致；不因楼层改变对话内容或战斗行为，`Shinobi.RELATIONS` 仍未消费。
- **塔外/非当前楼层的可见性**：塔内人物在塔外或非当前楼层不再列为「当前位置 NPC」、也不可互动，这是本轮采用的本机原型交互口径；他们的关系、物品栏、战斗档案仍保留在存档中。
- **服务动作**：入会、商店、训练、床位、整形的楼层门槛仍由 v0.108 的 `join/buyItem/sellItem/trainFacility/sleepInTower/reshape` 处理，本轮未改。
- **非塔内人物**：酒保、杂货店主、居民、警卫、小偷酒吧小队、野外流浪刺客与普通临时遭遇不写楼层字段，也不受 `residentAccess` 影响。
- 其余 P0/P1/P2 余项见 [REMAINING_WORK.md](../REMAINING_WORK.md)。
